import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';

import { getMatchIndex } from '@/db/repositories/cards.repo';
import { createDeck, getDeck, updateDeck } from '@/db/repositories/decks.repo';
import { t } from '@/i18n';

import { createDeckMatcher, formatDecklist, resolveDecklist, type DeckMatcher } from '../matchDecklist';
import { parseDecklist } from '../parseDecklist';

/**
 * State of the deck editor: name, pasted list and a live preview of what was recognized.
 * With `deckId` it loads that deck and saving replaces it; without it saving creates a new one.
 */
export function useDeckEditor(deckId: number | null) {
  const db = useSQLiteContext();
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [matcher, setMatcher] = useState<DeckMatcher | null>(null);
  const [loaded, setLoaded] = useState(deckId == null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMatchIndex(db)
      .then((index) => {
        if (!cancelled) setMatcher(createDeckMatcher(index));
      })
      .catch((e: unknown) => console.warn('[deck-editor] catalog failed', e));
    if (deckId != null) {
      getDeck(db, deckId)
        .then((deck) => {
          if (cancelled || !deck) return;
          setName(deck.deck.name);
          setText(
            formatDecklist(
              deck.entries.map((e) => ({ section: e.section, quantity: e.quantity, name: e.card?.name ?? e.rawName })),
            ),
          );
          setLoaded(true);
        })
        .catch((e: unknown) => console.warn('[deck-editor] load failed', e));
    }
    return () => {
      cancelled = true;
    };
  }, [db, deckId]);

  const resolved = useMemo(() => (matcher ? resolveDecklist(parseDecklist(text), matcher) : []), [matcher, text]);

  const preview = useMemo(() => {
    const cards = resolved.reduce((sum, l) => sum + l.quantity, 0);
    const unresolved = resolved.filter((l) => l.cardId == null);
    return { cards, lines: resolved.length, recognized: resolved.length - unresolved.length, unresolved };
  }, [resolved]);

  /** Saves and returns the deck id. */
  const save = async (): Promise<number> => {
    setSaving(true);
    try {
      const deckName = name.trim() || t.decks.untitled;
      if (deckId != null) {
        await updateDeck(db, deckId, deckName, resolved);
        return deckId;
      }
      return await createDeck(db, deckName, resolved);
    } finally {
      setSaving(false);
    }
  };

  return {
    name,
    setName,
    text,
    setText,
    ready: matcher != null && loaded,
    preview,
    canSave: matcher != null && loaded && resolved.length > 0 && !saving,
    saving,
    save,
  };
}
