/**
 * Riot's official card gallery (riftbound.leagueoflegends.com) as a second catalog source, for the
 * sets Riftcodex doesn't have yet. The page embeds every card as JSON (`__NEXT_DATA__`); each card
 * is turned into the shape of a Riftcodex item so `import-catalog.mjs` maps both the same way.
 */

export const GALLERY_URL = 'https://riftbound.leagueoflegends.com/en-us/card-gallery/';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/**
 * Rules text HTML → plain text that keeps the card's line breaks: paragraphs and `<br />` become
 * new lines and list items "• " lines. Riot's and Riftcodex's HTML use the same `:rb_…:` icon tokens.
 */
export function htmlToText(html) {
  if (typeof html !== 'string') return null;
  const text = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\/(p|ul|ol|li)>\s*<(p|ul|ol)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
      if (e[0] !== '#') return ENTITIES[e.toLowerCase()] ?? m;
      return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
    })
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
  return text || null;
}

/** The card list inside the gallery page's `__NEXT_DATA__`, wherever the page puts it. */
export function parseGalleryHtml(html) {
  const m = /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error('Official gallery: no __NEXT_DATA__ in the page');
  const stack = [JSON.parse(m[1])];
  while (stack.length) {
    const node = stack.pop();
    if (Array.isArray(node)) {
      if (
        node.length &&
        node[0] &&
        typeof node[0] === 'object' &&
        'collectorNumber' in node[0] &&
        'publicCode' in node[0]
      )
        return node;
      stack.push(...node);
    } else if (node && typeof node === 'object') {
      stack.push(...Object.values(node));
    }
  }
  throw new Error('Official gallery: no card list in __NEXT_DATA__');
}

const labels = (field) => (Array.isArray(field?.values) ? field.values.map((v) => v.label).filter(Boolean) : []);
const valueId = (field) => (Number.isInteger(field?.value?.id) ? field.value.id : null);

/**
 * The image's alt text names the type ('Riftbound Spell: Fanfare. …') and matches the printed card. The `cardType`
 * field is only a fallback: on RAD it was wrong for 23 of 219 cards (gear listed as units, spells as gear…).
 */
function cardType(card) {
  const fromAlt = /^Riftbound (\w+):/.exec(card.cardImage?.accessibilityText ?? '')?.[1];
  return fromAlt ?? card.cardType?.type?.[0]?.label ?? null;
}

/** Champion names: the cards with a subtitle ('Ahri' + 'Inquisitive') are champion units. */
export function championNames(cards) {
  return new Set(cards.filter((c) => c.subtitle).map((c) => c.name));
}

/**
 * Same format as the Riftcodex catalog: champion units 'Ahri - Inquisitive' (name and subtitle) and
 * legends 'Lee Sin - Blind Monk' (the gallery only names the title; the champion is among its tags,
 * next to others like 'Yordle').
 */
function cardName(card, type, champions) {
  if (card.subtitle) return `${card.name} - ${card.subtitle}`;
  const champion = card.tags?.tags?.find((tag) => champions.has(tag));
  if (type === 'Legend' && champion && !card.name.startsWith(champion)) return `${champion} - ${card.name}`;
  return card.name;
}

/** Official gallery card → the fields of a Riftcodex item that `import-catalog.mjs` reads. */
export function officialToItem(card, champions) {
  const type = cardType(card);
  const text = [card.text, card.effect]
    .map((f) => htmlToText(f?.richText?.body))
    .filter(Boolean)
    .join('\n');
  return {
    riftbound_id: card.id,
    collector_number: card.collectorNumber,
    name: cardName(card, type, champions),
    set: { set_id: card.set?.value?.id, name: card.set?.value?.label },
    classification: { type, rarity: card.rarity?.value?.label, domain: labels(card.domain) },
    attributes: { energy: valueId(card.energy), power: valueId(card.power), might: valueId(card.might) },
    text: { plain: text || null },
    media: { artist: labels(card.illustrator).join(', ') || null, image_url: card.cardImage?.url ?? null },
    tcgplayer_id: null,
    publicCode: card.publicCode,
  };
}
