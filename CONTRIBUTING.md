# Contributing to RiftScan

Thanks for helping! Bug reports, card recognition problems, translations and code are all welcome.

## Reporting a problem

Open an [issue](https://github.com/jony25/riftscan/issues/new/choose). For scanning problems, say which card (set and number, e.g. `OGN-042`), whether it's foil, and your phone model: recognition depends a lot on the camera and the light.

## Setting up

RiftScan is an Expo app that needs a **development build** (Vision Camera and ML Kit don't run in Expo Go). The README's [Build it yourself](README.md#build-it-yourself) section covers the Android SDK, the first build and day-to-day development.

```powershell
npm install
npx expo run:android   # first build, phone connected over USB
npm start              # afterwards: Metro for the dev build
```

Add dependencies with `npx expo install <package>` so the version matches the Expo SDK. Think twice before adding one with native C++ code: the free EAS plan stops builds at 45 minutes.

## Before sending a change

```powershell
npm run check   # format, types, lint and tests: what CI runs
```

`npm run format` fixes the formatting.

## How the code is organized

- `app/` holds the expo-router routes; they only compose screens from `src/features/*`.
- SQL lives only in `src/db/repositories`, always with `?` parameters. Repositories take a `Db` interface, so their tests run on an in-memory `node:sqlite` database (`__tests__/helpers/nodeDb.ts`).
- Schema changes go in a new migration (`src/db/migrations/NNN_name.ts`); never edit a published one.
- Recognition logic (OCR parser, pHash, matcher, stabilizer) stays in pure functions with tests.
- UI text goes in `src/i18n/en.ts` and `src/i18n/es.ts`, never inline. A key missing from `es.ts` is a type error.
- Prices are USD cents (integers); format them with `src/utils/currency.ts`.
- Everything in the repository (code, comments, docs, commits) is in English.

## Catalog and prices

Don't edit `src/db/seed/cards.seed.json` by hand: `npm run catalog:import`, `npm run prices:import` and `npm run phash:catalog` regenerate it and bump `catalogVersion`, which makes the app update its catalog on the next start without touching anyone's collection.

## Commits and pull requests

Write commit messages in the imperative (“Add the catalog tab”, not “Added…”), one logical change per commit. In the pull request, say what changed and how you tested it; screenshots help for UI changes. Add a line to the *Unreleased* section of [CHANGELOG.md](CHANGELOG.md) for anything users will notice.
