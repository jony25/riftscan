<div align="center">

<img src="docs/images/banner.png" alt="RiftScan: scan your Riftbound cards" width="100%">

<h3>Offline card scanner and collection manager for Riftbound, the League of Legends TCG</h3>

Point your phone at a card: RiftScan recognizes it on the device, shows its details and TCGplayer price,
and adds it to your collection. Paste a decklist to see which cards you already own and which ones you still need.

<br>

<a href="https://github.com/jony25/riftscan/releases/latest"><img src="https://img.shields.io/badge/Download%20APK-Android%207%2B-D6B46C?style=for-the-badge&logo=android&logoColor=white&labelColor=11151C" alt="Download the APK for Android 7+" height="36"></a>

[![Latest release](https://img.shields.io/github/v/release/jony25/riftscan?style=flat-square&label=release&color=D6B46C&labelColor=11151C)](https://github.com/jony25/riftscan/releases/latest)
[![CI](https://img.shields.io/github/actions/workflow/status/jony25/riftscan/ci.yml?branch=main&style=flat-square&label=CI&labelColor=11151C)](https://github.com/jony25/riftscan/actions/workflows/ci.yml)
[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-F3F5F8?style=flat-square&logo=expo&logoColor=white&labelColor=11151C)](https://expo.dev)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white&labelColor=11151C)](tsconfig.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-34D399?style=flat-square&labelColor=11151C)](LICENSE)

[Screenshots](#screenshots) · [Features](#features) · [Catalog](#catalog) · [How it works](#how-it-works) · [Install](#install) · [Privacy](#privacy) · [Build it yourself](#build-it-yourself) · [Development](#development)

</div>

## Screenshots

<table>
  <tr>
    <td align="center" width="20%"><img src="docs/images/screen-home.png" alt="Home screen" width="100%"></td>
    <td align="center" width="20%"><img src="docs/images/screen-cards.png" alt="Card catalog sorted by price" width="100%"></td>
    <td align="center" width="20%"><img src="docs/images/screen-card.png" alt="Card page" width="100%"></td>
    <td align="center" width="20%"><img src="docs/images/screen-deck.png" alt="Deck with owned and missing cards" width="100%"></td>
    <td align="center" width="20%"><img src="docs/images/screen-collection.png" alt="Collection" width="100%"></td>
  </tr>
  <tr>
    <td align="center"><b>Home</b><br><sub>Search, collection value, price trends</sub></td>
    <td align="center"><b>Cards</b><br><sub>The whole catalog, sorted and filtered</sub></td>
    <td align="center"><b>Card page</b><br><sub>Rules text with the game's icons, prices</sub></td>
    <td align="center"><b>Decks</b><br><sub>Owned vs missing, cost to complete</sub></td>
    <td align="center"><b>Collection</b><br><sub>Grid or list, filters, total value</sub></td>
  </tr>
</table>

## Features

### Scan

- **On-device recognition.** A full-screen camera with a card-shaped guide frame (63 × 88 mm). Google ML Kit reads the collector code (`OGN · 042/298`) or, if it's hidden, the card name. When the same card shows up in 3 of the last 5 readings, the phone vibrates and the card sheet opens.
- **A second opinion when in doubt.** Doubtful reads ask _"Is this the card?"_ with the 3 most likely candidates.
- **Foils and glare.** When the text can't be read, the scanner recognizes the card by its artwork, straight from the camera feed: no photo, no shutter sound.
- **History and manual search.** Beside the shutter, the scan history lists everything you've scanned, and manual search finds the card when the camera can't read it.

### Collect

- **Home.** Search any card by name (words in any order) or code (`OGN-012`) and add it with one tap. See your collection value, the cards you added last, how your decks are going, the cards whose price is rising and falling, and the most valuable ones.
- **Cards.** Scroll through the whole catalog, sorted by set number, name or price, and filtered by set, rarity, domain, type or the cards you own or still miss. A completion bar shows how much of each set you have. Long-press a card to add it.
- **Collection.** Grid or list, search, filters by set, rarity and domain, sorting and total value. Foil copies count at the foil price.
- **Backup.** Export your collection and decks to a JSON file (Downloads, Google Drive…) and restore it on the same phone or a new one, or export your collection as a list (`Quantity,Name`) that card sites can import.
- **Card page.** Image, stats, rules text drawn with the same icons printed on the cards (energy, domain runes, might, exhaust), normal and foil price, price history and the copies you own (condition, foil, quantity).
- **Prices.** TCGplayer market prices in USD via [TCGCSV](https://tcgcsv.com). The catalog ships with a baseline; when the phone is online the app downloads the day's prices and adds them to each card's history. Pull down on Home to refresh.

### Build decks

- **Paste any decklist.** From Cardmarket, Piltover Archive or any deckbuilder (`3 Card name`, `3x Card name`, section headers, `OGN-012` codes…). Every line is matched against the catalog, typos included.
- **Owned vs missing.** Card by card, how many you own and how many you still need, plus which printings you have (set, number, foil) so you can find them in your binder. Tap a card to add the copies you just got.
- **Cost to complete.** The price of what's missing, and a _Share missing_ list ready to paste into a store's wants list.

### Everywhere

- **Offline first.** Everything lives in a local SQLite database, including the real Riftbound catalog (1763 cards, with the official rules text and rarities from Riot's Riftbound content API, completed with [Riftcodex](https://riftcodex.com), Riot's official card gallery and TCGplayer). Only price updates and card images need a connection.
- **English and Spanish.** The app speaks Spanish when the phone is set to Spanish, and English otherwise. Dates and prices are formatted to match.

## Catalog

Every Riftbound card released so far ships with the app, so search, browse and recognition work without a connection.

| Set                                                  | Code             | Released | Cards in the app |
| ---------------------------------------------------- | ---------------- | -------- | ---------------: |
| Radiance                                             | `RAD`            | Oct 2026 |              246 |
| Vendetta                                             | `VEN`            | Jul 2026 |              249 |
| Unleashed                                            | `UNL`            | May 2026 |              310 |
| Spiritforged                                         | `SFD`            | Feb 2026 |              306 |
| Origins                                              | `OGN`            | Oct 2025 |              352 |
| Origins: Proving Grounds                             | `OGS`            | Oct 2025 |               24 |
| Promotional cards (organized play, judge and others) | `OPP` `PR` `JDG` | 2025     |              276 |

The counts include showcase and signed variants, which share a collector number with the base card (`OGN-303*`). New sets arrive with app updates: see [updating the catalog](#development).

## How it works

Recognition runs entirely on the phone. About four times per second, a Vision Camera frame output runs OCR on the area inside the guide frame:

```mermaid
flowchart LR
    cam["Camera frame<br/>~4 per second"] --> ocr["ML Kit OCR<br/>inside the guide frame"]
    ocr --> match["Match<br/>code → exact lookup<br/>name → fuzzy ≥ 0.8"]
    match --> stable["Stabilizer<br/>3 of the last 5 reads"]
    stable --> sheet["Card sheet<br/>+ haptic feedback"]
```

- The collector code (`OGN · 042/298`) gives an exact match with 95 % confidence. Without it, the top lines are compared with every card name (normalized Levenshtein similarity ≥ 0.8).
- Matches below 60 % confidence open _"Is this the card?"_ with the three best candidates.
- **Perceptual hash (pHash) fallback** for foils and glare: if nothing is stable after ~1.5 s, the next camera frame's luma (Y) plane is sampled inside the guide frame, and the artwork is hashed at 36 slightly different card placements (the card rarely fills the frame exactly). The closest catalog hash wins if it's within 10 bits (Hamming distance) and no card with another name is within 3 bits of it. No photo is taken, so no phone plays a shutter sound.
- Ownership in decks is counted **by card name**, so any printing counts (normal or foil, any set).

### Stack

| Area          | Choice                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------ |
| App           | React Native 0.88 + Expo SDK 58, TypeScript (strict), expo-router                          |
| Camera        | react-native-vision-camera v5 (Nitro, frame outputs in worklets)                           |
| OCR           | Google ML Kit via react-native-vision-camera-mlkit                                         |
| Image hashing | Luma plane of the camera frames + a pure-TS DCT (catalog hashes: jpeg-js in a Node script) |
| Storage       | expo-sqlite with versioned migrations                                                      |
| Tests         | Jest (jest-expo) with an in-memory `node:sqlite` adapter for the repositories              |

## Install

1. On your Android phone, download `RiftScan-<version>.apk` from the **[latest release](https://github.com/jony25/riftscan/releases/latest)**.
2. Open it and allow installing apps from that source.
3. Open RiftScan and allow camera access when it asks.

When a new version comes out, Home shows a notice: tap **Update** and confirm the install (the first time, Android asks you to allow RiftScan to install apps). Your collection and decks stay.

Needs Android 7 or newer on a 64-bit ARM phone (practically every phone from the last few years).

> [!NOTE]
> RiftScan isn't on the Play Store, and there's no iOS build yet. The APK is signed with a development key: if you installed a RiftScan build from somewhere else, uninstall it first.

## Privacy

No account, no ads, no analytics. Your collection and decks live only in the app's database on your phone and leave it only when you export a backup or a list. The app connects to the internet for three things: the day's prices from [TCGCSV](https://tcgcsv.com), the card images and icons from Riot's servers, and a check for new versions on this repository's GitHub releases (a few times a day at most).

## Build it yourself

> [!IMPORTANT]
> RiftScan needs a **development build**: Vision Camera and ML Kit don't run in Expo Go.

<details>
<summary><b>Android on Windows</b>: one-time setup, build and day-to-day development</summary>

<br>

One-time setup:

1. **Node.js** ≥ 22 (`winget install OpenJS.NodeJS`).
2. **Android Studio** (`winget install Google.AndroidStudio`). In _SDK Manager_ install the latest _Android SDK Platform_, _Android SDK Build-Tools_, _NDK (Side by side)_ and _CMake_.
3. **JDK 17**: Android Studio ships one (_jbr_). Set the environment variables:
   ```powershell
   setx JAVA_HOME "C:\Program Files\Android\Android Studio\jbr"
   setx ANDROID_HOME "$env:LOCALAPPDATA\Android\Sdk"
   ```
   and add `%ANDROID_HOME%\platform-tools` to `PATH`. Reopen the terminal.
4. On the phone: _Developer options_ → **USB debugging**. Plug it in and check it with `adb devices`.

Build and install:

```powershell
npm install
npx expo run:android
```

The first build is slow (C++ from Vision Camera, ML Kit, Nitro…); later ones are incremental. `run:android` only builds the connected phone's architecture. Build from a short path (e.g. `C:\rs`) to stay under the Windows path limit.

Then, for day-to-day development:

```powershell
npm start
```

and open the app on the phone (same Wi-Fi). JS/TS changes reload instantly; you only need to rebuild when native dependencies or `app.json` change.

A standalone release APK and other options are described in [DEVELOPMENT.md](DEVELOPMENT.md#2-how-to-resume).

</details>

<details>
<summary><b>Cloud builds (EAS)</b>: also the only way to build for iOS from Windows</summary>

<br>

```powershell
npx eas-cli build --profile development --platform android
```

The free plan stops builds at 45 minutes; the `development` profile only builds `arm64-v8a` to fit.

</details>

<details>
<summary><b>Try the scanner without cards</b></summary>

<br>

Point the camera at a physical Riftbound card or a photo on another screen. Written text with a code also works:

| Text                | Card                            |
| ------------------- | ------------------------------- |
| `UNL · 121/219`     | Bewitching Spirit               |
| `UNL · 229*/219`    | Vi - Piltover Enforcer (signed) |
| `Bewitching Spirit` | by name                         |

</details>

## Development

```powershell
npm run check       # everything CI runs: format, types, lint and tests
npm test            # Jest: OCR parser, pHash, geometry, matchers, catalog, decklists, SQLite repositories, i18n
npm run typecheck   # tsc --noEmit
npm run lint        # expo lint (includes React Compiler rules)
npm run format      # Prettier
```

- **Update the catalog** (new sets, errata): `npm run catalog:import` (add `-- --dry-run` to preview). It regenerates `src/db/seed/cards.seed.json` from Riftcodex, Riot's official card gallery (for what Riftcodex lacks) and TCGplayer's product lists (for printings neither has), takes the official rules text, rarity and costs from Riot's content API when `.env.local` has a `RIOT_API_KEY` (a Riot developer key: never commit it, and the app never sees it) and bumps `catalogVersion`; the app applies it on startup without touching the collection or the decks. Card images are never committed: the app loads them from `imageUrl`.
- **Refresh the baseline prices**: `npm run prices:import` (or `-- --dry-run`). The app already downloads the day's prices by itself; this only renews the baseline shipped with the catalog.
- **Artwork hashes**: `npm run phash:catalog -- <folder-with-jpgs> --write` recomputes them after a catalog update (full-card images named like `OGN-007.jpg`, `*` written as `_`, kept outside the repo).
- **UI text** lives in `src/i18n/en.ts` and `src/i18n/es.ts`; never inline strings in components. A key missing from `es.ts` is a type error.

<details>
<summary><b>Project structure</b></summary>

<br>

```
app/            expo-router routes (they only compose screens)
src/
  db/           SQLite client, migrations, repositories and the catalog seed
  features/     home, catalog, scanner, card-detail, collection, decks, backup, prices
  components/   shared UI: CardImage, BottomSheet, Icon, SearchField…
  i18n/         en.ts and es.ts dictionaries
  theme/        colors, spacing, typography
  utils/        normalization, Levenshtein, currency and date formatting
scripts/        catalog, price and pHash import tools
__tests__/      Jest tests for the pure logic and the repositories
```

</details>

Current status, the device test checklist, the to-do list and lessons learned are in [DEVELOPMENT.md](DEVELOPMENT.md). What changed in each version is in the [changelog](CHANGELOG.md), and [CONTRIBUTING.md](CONTRIBUTING.md) explains how to send a change.

## Legal notice

RiftScan isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

Card data: [Riftcodex](https://riftcodex.com), the official [Riftbound card gallery](https://riftbound.leagueoflegends.com/en-us/card-gallery/) and TCGplayer. Prices: TCGplayer via [TCGCSV](https://tcgcsv.com); they are indicative estimates in USD.

## License

[MIT](LICENSE). A free, non-commercial fan project.
