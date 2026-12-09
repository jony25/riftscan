# RiftScan

[![CI](https://github.com/jony25/riftscan/actions/workflows/ci.yml/badge.svg)](https://github.com/jony25/riftscan/actions/workflows/ci.yml)

**Offline card scanner and collection manager for Riftbound, the League of Legends TCG.** Point your phone at a card: RiftScan recognizes it on the device, shows its details and TCGplayer price, and adds it to your collection. Paste a decklist to see which cards you already own and which ones you still need.

> Free, non-commercial fan project. See the [legal notice](#legal-notice).

## Download

Android APKs are attached to each [release](https://github.com/jony25/riftscan/releases) (64-bit ARM phones, Android 7+). Download `RiftScan-<version>.apk` on the phone, open it and allow installing from that source. It isn't on the Play Store, and there's no iOS build yet.

## Features

- **Scanner.** Full-screen camera with a card-shaped guide frame (63 × 88 mm).
  - Live on-device OCR (Google ML Kit) of the collector code (`OGN · 042/298`) or, if it's hidden, the card name.
  - A stabilizer confirms when the same card shows up in 3 of the last 5 readings → haptic feedback and the card sheet opens.
  - Artwork **perceptual hash (pHash)** fallback for foils and glare.
  - Low confidence → "Is this the card?" with the 3 most likely candidates.
- **Home.** Search any card by name (words in any order) or code (`OGN-012`) and add it with one tap. Shows your collection value, the cards whose price is **rising and falling**, and the most valuable ones.
- **Collection.** Grid or list, search, filters by set, rarity and domain, sorting and **total value** (foil copies use the foil price).
- **Decks.** Paste a decklist from Cardmarket, Piltover Archive or any deckbuilder (`3 Card name`, `3x Card name`, section headers, `OGN-012` codes…). RiftScan matches every line against the catalog (it tolerates typos) and shows, card by card, **how many you own and how many are missing**, which printings you have (set, number, foil) so you can find them in your binder, the cost to complete the deck, and a "Share missing" list ready to paste into a store's wants list. Tap a card to add the copies you just got.
- **Scan history and manual search.** Buttons beside the shutter open everything you've scanned, or let you find a card by name when the camera can't read it.
- **Card page.** Image, stats, rules text with icons, normal/foil price, price history chart and the copies you own (condition, foil, quantity).
- **Prices.** TCGplayer market prices in USD via [TCGCSV](https://tcgcsv.com). The catalog ships with a baseline and the app downloads the day's prices when online (pull to refresh on Home).
- **Offline first.** Everything lives in a local SQLite database, including the **real Riftbound catalog** (1320 cards, from [Riftcodex](https://riftcodex.com)). Only price updates and card images need a connection.
- **Bilingual UI.** Spanish when the device language is Spanish, English otherwise.

## Stack

| Area | Choice |
|---|---|
| App | React Native 0.88 + Expo SDK 58, TypeScript (strict), expo-router |
| Camera | react-native-vision-camera v5 (Nitro, frame outputs in worklets) |
| OCR | Google ML Kit via react-native-vision-camera-mlkit |
| Image hashing | expo-image-manipulator + jpeg-js + a pure-TS DCT |
| Storage | expo-sqlite with versioned migrations |
| Tests | Jest (jest-expo) with an in-memory `node:sqlite` adapter for the repositories |

Current status, the device test checklist, the to-do list and lessons learned are in [DEVELOPMENT.md](DEVELOPMENT.md).

RiftScan needs a **development build**: Vision Camera and ML Kit don't run in Expo Go.

## Getting started (Android on Windows)

One-time setup:

1. **Node.js** ≥ 22 (`winget install OpenJS.NodeJS`).
2. **Android Studio** (`winget install Google.AndroidStudio`). In *SDK Manager* install the latest *Android SDK Platform*, *Android SDK Build-Tools*, *NDK (Side by side)* and *CMake*.
3. **JDK 17**: Android Studio ships one (*jbr*). Set the environment variables:
   ```powershell
   setx JAVA_HOME "C:\Program Files\Android\Android Studio\jbr"
   setx ANDROID_HOME "$env:LOCALAPPDATA\Android\Sdk"
   ```
   and add `%ANDROID_HOME%\platform-tools` to `PATH`. Reopen the terminal.
4. On the phone: *Developer options* → **USB debugging**. Plug it in and check it with `adb devices`.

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

### Cloud builds (EAS)

```powershell
npx eas-cli build --profile development --platform android
```

The free plan stops builds at 45 minutes; the `development` profile only builds `arm64-v8a` to fit. From Windows, this is also the only way to build for iOS.

## Trying the scanner

Point the camera at a physical Riftbound card (or a photo on another screen). Without cards at hand, written text with a code also works:

| Text | Card |
|---|---|
| `UNL · 121/219` | Bewitching Spirit |
| `UNL · 229*/219` | Vi - Piltover Enforcer (signed) |
| `Bewitching Spirit` | by name |

## Development

```powershell
npm test            # Jest: OCR parser, pHash, geometry, matchers, decklists, SQLite repositories, i18n
npm run typecheck   # tsc --noEmit
npm run lint        # expo lint (includes React Compiler rules)
```

- **Update the catalog** (new sets, errata): `npm run catalog:import` (add `-- --dry-run` to preview). It regenerates `src/db/seed/cards.seed.json` from Riftcodex and bumps `catalogVersion`; the app applies it on startup without touching the collection or the decks. Card images are never committed: the app loads them from `imageUrl`.
- **Refresh the baseline prices**: `npm run prices:import` (or `-- --dry-run`). The app already downloads the day's prices by itself; this only renews the baseline shipped with the catalog.
- **pHash fallback**: `npm run phash:catalog -- <folder-with-jpgs> --write` (full-card images named like `OGN-007.jpg`, kept outside the repo).
- **UI text** lives in `src/i18n/en.ts` and `src/i18n/es.ts`; never inline strings in components. A key missing from `es.ts` is a type error.

## Legal notice

RiftScan isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

Card data: [Riftcodex](https://riftcodex.com). Prices: TCGplayer via [TCGCSV](https://tcgcsv.com); they are indicative estimates in USD.

## License

[MIT](LICENSE)
