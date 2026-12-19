# Changelog

All notable changes to RiftScan. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the app uses [semantic versioning](https://semver.org/).

## [Unreleased]

## [1.5.1] - 2026-12-19

### Changed

- **Official card text from Riot.** Rules text, rarities and costs now come from Riot's Riftbound content API: 47 cards get Riot's current text: corrected wording (like Falling Star: _Do this 2 times: Deal 3 to a unit_), typos, and the lines some gear and signed cards were missing, like the effect a gear gives the unit it's attached to. 118 alternate-art and overnumbered cards from Unleashed and Vendetta are now Showcase, as in the other sets, and Whirlwind (OGN-187) gets its right cost.

### Added

- The Packed Amphitheater promo (PR-RAD-164a).

## [1.5.0] - 2026-12-14

### Added

- **Export the collection as a list.** _Backup_ on the Collection tab has a new option, _Export as text_: it saves a `.txt` with each card and how many copies you have (all printings, foils and conditions added up), as two columns (`Quantity,Name`) that card collection sites can import. Champions are written as those sites name them (_Akali, Rogue Assassin_). It's a list, not a backup: it can't be restored.

### Changed

- **Sorting the collection by value** uses the price of one copy: six $1 copies no longer come before a $3 card. The list view shows that price too, like the grid.

### Fixed

- **The scanner picks the right printing of reprinted cards.** When it could only read a card's name (rune codes are tiny), it opened the first card with that name, so an alternate-art Vendetta _Chaos Rune_ opened as the Origins one. It now compares the artwork with every printing of that name: it opens the closest when it's clearly that one, and otherwise asks _Is this the card?_ with the closest first.

## [1.4.1] - 2026-12-13

### Fixed

- The update check no longer misses new versions when GitHub's API limit is reached (60 requests an hour, shared by every phone behind the same mobile network address): it then reads the latest release from the website.

## [1.4.0] - 2026-12-13

### Added

- **Updates from the app.** The app checks this repository's releases a few times a day and, when there's a newer version, Home shows it: _Update_ downloads it inside the app and opens Android's installer, so you only confirm the install (the first time, Android asks to allow RiftScan to install apps). _What's new_ opens the release notes. Hide the notice and it won't come back until the next version.
- **Home** shows the cards you added last and, at the bottom, how your three latest decks are going (owned of total).
- **Plated Legends.** The organized-play metal legends are named as at Riot's events: the Prize Wall one is _Plated Legend_ and the Best Of one _Foil Plated Legend_ (86 cards, like the $7000 Akali). They still count as their legend in your decks.

### Fixed

- Jarvan IV's signed Radiance legend took the place of Aphelios's (TCGplayer files both as 179\*): Jarvan is now RAD-176\*, with his own image, and RAD-179\* is Aphelios, now 1762 cards.
- The Origins token cards were named "Recruit (271) // Buff": now "Recruit // Buff".
- The Lux metal promo (OGS-021-m) was marked Rare instead of Promo.

## [1.3.2] - 2026-12-12

### Added

- **222 printings the catalog was missing**, now 1761 cards: alternate-art runes (like _Chaos Rune_ VEN R05a and _Order Rune_ SFD R06a), the Gift of the Rift promo runes (RAD R01c–R06c), the basic runes of Spiritforged and Unleashed, signed legends (197\*), Metal and tournament promos, and the Unleashed and Vendetta tokens. The scanner reads rune codes, which print no total ("VEN • R05a • EN").

### Fixed

- 96 Vendetta cards had no price: the catalog lacked their TCGplayer id.
- The Vendetta Kennen legend was named "Yordle, Kennen - Heart of the Tempest", so decklists didn't recognize it, and Jayce's legend was missing "Jayce". Champion cards are now all named the same way ("Kennen - Storm of Shuriken").
- Promo printings that only TCGplayer lists (like the $7000 prize-wall metal Akali on Home) had no image and a regular rarity: they now show the art of the card they reprint and are marked Promo.
- Four-figure prices no longer wrap onto two lines on the card page.

## [1.3.1] - 2026-12-10

### Fixed

- Home search: only the first letter got through, because the search box was rebuilt when the results appeared.
- The deck editor took more than 10 seconds to show what it recognized (and to let you save).
- 23 Radiance cards had the wrong type (gear listed as units, spells as gear…), so the type filter missed them and some "units" showed no might. Riot's gallery mislabels them; the catalog now reads the type printed on the card.
- Battlefields show the whole card, turned sideways like the printed card, instead of a cropped middle.

## [1.3.0] - 2026-12-10

### Added

- **Radiance**: the 219 cards of the latest set (including showcase variants), with prices and artwork recognition. The catalog now has 1539 cards.

### Changed

- Card descriptions use Riftbound's own icons, the ones printed on the cards: energy numbers, domain runes, might and exhaust. They load like the card images and fall back to simple symbols if they can't. Keywords with a number (_Assault 2_, _Level 6_) are highlighted too.
- **A more polished look.** The app now uses the Inter typeface with a consistent type scale, and every tab opens with the same large title. Content fades out under the status bar instead of running into the clock. Prices are shown in plain white and gold is kept for buttons, selections and progress, so it stands out where it matters. Card art has rounded corners in proportion to its size and a soft shadow.
- The card page leads with a large image over a glow in the card's domain color, followed by its name, set, rarity and stats.
- Quieter Home: section titles without icons, a calmer "trends on the way" notice, and the collection value card with a faint gold light.
- Smaller details: a compact "+ New" button on Decks, sharper segmented controls, readable filter chips and a subtle sheen on primary buttons.
- Tab bar icons are outlined, and the selected one turns solid gold. A clearer set (a book for the card catalog, a stack for the collection, a viewfinder for the scanner) and a solid scan button.

### Fixed

- Card descriptions keep their line breaks and lists ("Choose one —" options on their own lines) instead of running everything together, and no longer show stray codes like "&gt;" or "[NO TEXT]".
- New prices show up as soon as TCGplayer publishes them (around 20:00 UTC) instead of up to 12 hours later, also when the app was left open in the background. Home says "Today's prices" or "Yesterday's prices" instead of a bare date.

## [1.2.0] - 2026-12-10

### Added

- **Cards tab**: browse the whole catalog (1320 cards) by scrolling, not only by searching. Sort by set number, name or price (high or low), filter by set, rarity, domain, type and owned or missing cards, in a grid or a list. A completion bar shows how much of the catalog, a set or the current filter you own, and each card shows how many copies you have. Long-press a card (or tap “+” in the list) to add it.
- **Artwork recognition for foils and glare**: the catalog now carries artwork hashes, so when the text can't be read the scanner matches the card by its picture, even when the card doesn't fill the guide frame exactly.
- “See all” on Home's _Most valuable_ opens the catalog sorted by price.

### Changed

- The scanner reads the artwork from the live camera frames instead of taking photos: no shutter sound on any phone (some play it even when the app turns it off), and no extra camera work.
- Card images are requested at the size they're shown (WebP thumbnails of ~16 KB instead of ~860 KB PNGs): grids and carousels load much faster and use far less data.
- Smoother feel: cards sink slightly when pressed, light haptics on tabs, sorts and filters, skeletons while the catalog loads, a back-to-top button, and tapping a tab again scrolls it to the top. The scanner is the gold button in the middle of the tab bar.

### Removed

- `expo-image-manipulator` (no longer needed without photos): a smaller app and a shorter native build.

## [1.1.0] - 2026-12-09

### Added

- Collection backup: export the collection and decks to a JSON file in a folder you choose, and restore it on the same phone or a new one.
- New app icon and splash screen.

### Changed

- The capture button asks the camera not to play the shutter sound, vibrates instead, and “not recognized” hints hide by themselves.

## [1.0.0] - 2026-12-09

First public release.

### Added

- Scanner with on-device OCR (ML Kit) of the collector code or the card name, a 3-of-5 stabilizer and “Is this the card?” for doubtful matches, plus scan history and manual search.
- Home: search by name or code with quick add, collection value, rising and falling prices, most valuable cards.
- Collection: grid or list, filters by set, rarity and domain, sorting and total value.
- Decks: paste a decklist and see owned and missing cards, the cost to complete it and a shareable missing list.
- TCGplayer prices (USD) via TCGCSV, refreshed daily when online, with price history.
- Real catalog of 1320 cards from Riftcodex, fully offline except prices and images.
- English UI, or Spanish when the phone is in Spanish.

[Unreleased]: https://github.com/jony25/riftscan/compare/v1.4.1...HEAD
[1.4.1]: https://github.com/jony25/riftscan/compare/v1.4.0...v1.4.1
[1.4.0]: https://github.com/jony25/riftscan/compare/v1.3.2...v1.4.0
[1.3.2]: https://github.com/jony25/riftscan/compare/v1.3.1...v1.3.2
[1.3.1]: https://github.com/jony25/riftscan/compare/v1.3.0...v1.3.1
[1.3.0]: https://github.com/jony25/riftscan/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/jony25/riftscan/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/jony25/riftscan/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/jony25/riftscan/releases/tag/v1.0.0
