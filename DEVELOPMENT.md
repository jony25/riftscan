# Development status and next steps

Notes for picking the project back up (on another PC or by another person). Setup and builds are in [README.md](README.md).
This file says **where we are, what's missing and what we've learned**. Keep it up to date when you finish a block of work.

_Last updated: 2026-12-10._

---

## 1. Where we are

MVP complete in code. **First release APK installed on a real phone (2026-12-08)**: it started, but the camera crashed because of R8 (see lessons); fixed and rebuilt. Prices from TCGplayer verified on the device (2026-12-09). The checklist in section 3 is still pending.

| Area                                                                                                                                                                                                                                        | Status                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Expo SDK 58 / RN 0.88 / strict TS project, expo-router routes                                                                                                                                                                               | ✅                                                                |
| SQLite: migrations `001_init` … `004_decks`, repositories                                                                                                                                                                                   | ✅ with tests                                                     |
| **Real catalog**: 1539 cards, 9 sets (OGN, OGS, SFD, UNL, VEN, RAD + promos OPP, PR, JDG) from Riftcodex, plus Riot's official gallery for sets Riftcodex lacks (RAD)                                                                       | ✅ with tests                                                     |
| OCR parser, matcher (code/name), 3-of-5 stabilizer                                                                                                                                                                                          | ✅ with tests                                                     |
| pHash (DCT, Hamming, artwork crop), guide frame geometry                                                                                                                                                                                    | ✅ with tests                                                     |
| Scanner screen: live OCR (frame output), capture button and automatic pHash fallback, both read from the camera frames (no photos)                                                                                                          | ✅ partly tested on device                                        |
| Card bottom sheet + "+ Add to collection" + "Is this the card?"                                                                                                                                                                             | ✅                                                                |
| Collection: grid/list, search, set/rarity/domain filters, sorting, total value                                                                                                                                                              | ✅                                                                |
| **Cards tab** (`features/catalog`): whole catalog paged 60 at a time, sort by set number/name/price, filters by set/rarity/domain/type/owned/missing, completion bar, owned badges, long-press quick add                                    | ✅ with repo tests (`catalog.test.ts`)                            |
| Card images sized for their slot (`utils/imageUrl.ts`: CDN `w=240/372/744&fm=webp`)                                                                                                                                                         | ✅ with tests                                                     |
| Full card page `card/[id]` (edit/remove copies)                                                                                                                                                                                             | ✅                                                                |
| Images                                                                                                                                                                                                                                      | ✅ remote Riot URLs (never copied into the repo)                  |
| **TCGplayer prices (USD)** via TCGCSV: baseline in the seed (1197 cards) + daily in-app download + history                                                                                                                                  | ✅ with tests, verified on device                                 |
| **Home**: search by name/code with quick add, collection value, trends (rising/falling), most valuable                                                                                                                                      | ✅ with repo tests                                                |
| UI redesign: theme tokens, `expo-symbols` icons, tabs Home/Cards/Scan (gold, centre)/Collection/Decks, collapsible filters, price chart, press-scale and haptics on taps                                                                    | ✅                                                                |
| **Bilingual UI** (English, or Spanish when the device language is Spanish) via `src/i18n`                                                                                                                                                   | ✅ with tests                                                     |
| **Decks** (migration `004_decks`): paste a decklist, owned vs missing per card, owned printings, cost to complete, share missing, quick add from a deck card                                                                                | ✅ with tests, tested on device (2026-12-10)                      |
| Scanner extras: manual search (saved as a `manual` scan) and scan history screen                                                                                                                                                            | ✅ with repo tests, tested on device (2026-12-10)                 |
| Scanner on device: live OCR recognizes real cards (user test, 2026-12-09). The shutter sound is gone since 1.2.0: no photos are taken (see lessons)                                                                                         | ✅                                                                |
| **Backup** (Collection → backup button): JSON export to a folder picked with `expo-file-system`, restore replaces collection + decks in one transaction                                                                                     | ✅ with tests, export and restore verified on device (2026-12-09) |
| App icon and splash: own design (`assets/images`, dark background, gold card in scanner brackets)                                                                                                                                           | ✅                                                                |
| GitHub Actions CI (Prettier check, typecheck, lint, tests on Node 24); Dependabot for the actions; issue/PR templates, CONTRIBUTING.md, CHANGELOG.md                                                                                        | ✅                                                                |
| Releases: APK attached to GitHub releases (`v1.0.0` and `v1.1.0` on 2026-12-09, `v1.2.0`, `v1.3.0` and `v1.3.1` on 2026-12-10, `v1.3.2` on 2026-12-12, `v1.4.0` and `v1.4.1` on 2026-12-13, `v1.5.0` on 2026-12-14, `v1.5.1` on 2026-12-19; only the latest is public, the rest are drafts) | ✅                                                                |
| Catalog `art_phash`: 1663 cards (all but the landscape Battlefields and the 19 printings without an image), from JPEGs of the catalog images                                                                                                | ✅ simulated, not yet tested on device                            |
| pHash search over 36 card placements in the guide frame (`CARD_PLACEMENTS`), ambiguous matches ask "Is this the card?"; input is a 128 px gray sample of the frame's luma plane (`phash/frameSample.ts`)                                    | ✅ with tests, not yet tested with real foils                     |
| iOS                                                                                                                                                                                                                                         | ❌ never built                                                    |

Current checks: `npm run check` (Prettier, typecheck, lint and `npm test`: 12 suites, 124 tests) passes cleanly, locally and in CI.

### Resources

- **Releases:** https://github.com/jony25/riftscan/releases. The APK is the local release build (arm64-v8a, signed with the debug keystore: fine for sideloading, not for the Play Store). Before tagging the next one: bump `version` in `app.json`, `package.json` and both entries at the top of `package-lock.json`, bump `android.versionCode` in `app.json`, and move the changelog's _Unreleased_ notes under the new version. Only the latest release is public: after publishing a new one, turn the previous one into a draft (`gh release edit vX.Y.Z --draft=true`). Drafts keep their APK and tag but only collaborators see them. Building the APK in CI would sign it with another key, so users couldn't update over a local build: keep building it locally.
- **README images** (`docs/images/`): screenshots from a 1080×2400 phone with the status and gesture bars cropped, rounded corners, 540 px wide; `banner.png` is 1280×640, which also fits GitHub's social preview. Take them in English without changing the phone's language: `adb shell cmd locale set-app-locales com.riftscan.app --locales en-US` (Android 13+), then `--locales '""'` to undo it.

- **Repository:** https://github.com/jony25/riftscan (public, `main` branch).
- **Expo / EAS:** project `@withjony/riftscan` (projectId in `app.json`). Android development keystore stored in EAS ("Build Credentials … (default)").

### Key versions

`expo ~58.1.1` · `react-native 0.88.1` · `react 19.3.0` · `typescript ~6.0.3` · `react-native-vision-camera ^5.2.5` · `react-native-vision-camera-mlkit ^2.0.1` · `react-native-worklets 0.13.0` · `react-native-nitro-modules ^0.37.2` · `expo-sqlite ~58.0.18` · `jpeg-js ^0.4.4` (dev, catalog script only) · `prettier ^3.10.2` (dev).

---

## 2. How to resume

```powershell
git clone https://github.com/jony25/riftscan
cd riftscan
npm install
npm test
```

Then **one** of these:

- `npx expo run:android` with the phone on USB (needs Android Studio + NDK + CMake; see README), then `npm start`.
- `npx eas-cli build --profile development --platform android` (cloud; ~12 min build + queue).
- **Local release APK on Windows** (no Metro, installs and runs standalone). Build from a short path (e.g. `C:\rs`, a clone of the repo):
  ```powershell
  npx expo prebuild --platform android --no-install
  cd android; .\gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
  adb install -r app\build\outputs\apk\release\app-release.apk
  ```
  `android/local.properties` with `sdk.dir=C:/Users/<user>/AppData/Local/Android/sdk` (forward slashes: with unescaped `\` Gradle misreads the path). Signed with the debug keystore (testing only). ~15 min the first time, ~3 min afterwards.

---

## 3. Immediate next step: device testing

Checklist (write results here or in issues):

- [ ] The app starts, asks for camera permission and shows the preview.
- [ ] The guide frame is centered and proportioned (63×88) inside the tab area.

> The catalog is the real one: test with **physical** Riftbound cards (or photos on another screen).
> If the phone had the build with the demo seed, clear the app data (the AWK/SHF cards are not removed automatically).

- [ ] **Live OCR:** with a real card, the progress bar advances and the card opens. Note **how the code is printed** (`OGN · 042/298`? does the signed version use `*` or `★`?) and adjust `CODE_RE` if it differs. If nothing is detected, check `outputOrientation: 'portrait'` in `ScannerScreen.tsx` and log `result.text`.
- [ ] **By name:** cover the code. Watch out for champions: the stored name is `Vi - Piltover Enforcer`, but on the card "VI" and "PILTOVER ENFORCER" may be on separate lines (see item 4).
- [ ] **Low confidence / variants:** an alternate-art card shares its name with the normal one → it should ask "Is this the card?".
- [ ] **Promos (OPP/PR/JDG):** check which code is printed. Today they're stored as `OPP-OGN-137`; if the printed code is the base set's, OCR will open the base card (acceptable, but note it).
- [ ] Capture button: with valid text it opens the card; without text it shows the notice. No shutter sound on any phone (no photo is taken).
- [ ] **Artwork (pHash) from frames:** hold a foil card (or cover its code and name) inside the frame: after ~1.5 s it should open, and the scan history shows the `phash` method. If it never does, `adb logcat -s ReactNativeJS` shows `no artwork sample` with the frame orientation when the frame couldn't be read.
- [ ] **Cards tab:** scrolls smoothly to the end of the catalog (pages load as you go), sorts by price both ways, set chips filter, owned badges and the completion bar update after adding a card (long press).
- [ ] Bottom sheet: opens/closes with animation, dragging the handle closes it, Android back closes it.
- [ ] "+ Add to collection" adds quantities (same condition/foil/language) and the Collection tab updates when you go back.
- [ ] Filters, search, sorting and grid/list switch work; the total value adds up (foil uses the foil price).
- [ ] Full card page: the stepper at 0 asks for confirmation and removes the row.
- [ ] **Decks:** paste a real list from Cardmarket / Piltover Archive (copy as text). Check that the lines are recognized (note any format the parser misses), that owned/missing counts change after adding a card from the deck, that "Share missing" opens the share sheet, and that editing and deleting work. Check the Decks tab icon on Android (`style`).
- [ ] Scanner side buttons: the history button opens the list (tap a row → card page, "Clear" empties it); the search button finds a card by name/code and opens it, and it then appears in the history as "your choice".
- [ ] Language: with the phone in Spanish the UI is in Spanish; in any other language it's in English.
- [ ] Performance: the phone doesn't overheat; the UI doesn't freeze while OCR runs.

---

## 4. To do (by priority)

### High

1. **Device test results** (section 3) and fixes.
2. ~~Real catalog~~ ✅ (2026-12-08, `npm run catalog:import`). Left: check the printed code format on physical cards (section 3).
3. ~~`art_phash` for the real catalog~~ ✅ (2026-12-09). Left: confirm with real foil photos on the device (scan history shows the `phash` method), and Battlefields (landscape: would need a rotated hash).

### Medium

4. ~~Champion names on two lines~~ ✅ `parseCardText` adds the join of two consecutive lines as a candidate ("VI" + "Piltover Enforcer"). Confirm on device.
   4b. ~~Icons in rules text~~ ✅ `utils/rulesText.ts` + `RulesText.tsx`: Riot's official glyphs (energy, runes per domain, might, exhaust) and `[Keywords]`; line breaks come from the HTML. Left: check on device how the inline glyphs line up with the text, and keywords as the printed colored tags.
   4c. ~~Startup with 1539 cards~~ ✅ the seed inserts in batches of rows per `INSERT`. Measure the real time on the phone.
   4d. ~~Photo orientation in pHash~~ ✅ obsolete: the artwork is read from frames that CameraX rotates upright (`enablePhysicalBufferRotation`).
5. **OCR only inside the guide frame:** `react-native-vision-camera-mlkit` accepts `roi`; limiting it to the `guideFrame` rectangle reduces noise and CPU. The view → frame conversion now exists (`viewRectToImage`, already used for the artwork sample).
6. ~~Real prices~~ ✅ TCGplayer via TCGCSV (USD). Left: EUR prices (Cardmarket has no free public API). ~~RAD (Radiance)~~ ✅ from the official gallery.
7. ~~Manual search~~ ✅ on Home and from the scanner (search button beside the shutter, recorded as `method = 'manual'`).
8. ~~Scan history~~ ✅ `scan-history` screen (history button beside the shutter).

### Low

9. iOS: `eas build -p ios --profile development` (needs an Apple Developer account to install on a device).
10. ~~Backups~~ ✅ JSON export/restore (`src/features/backup`, format version `BACKUP_FORMAT`). Left: CSV export for spreadsheets or other apps.
11. Component tests with `@testing-library/react-native` (CardSheet, AddToCollectionForm, filters).
12. ~~GitHub Actions CI~~ ✅ `.github/workflows/ci.yml`. Left: build the APK in CI and attach it to releases automatically, which needs a real release keystore as a CI secret (and one last manual reinstall for users, since the signature changes).
13. ~~Custom icons/splash~~ ✅ (2026-12-09). The generator script lives outside the repo; the PNGs in `assets/images` are the source of truth.
14. Decks: ~~add cards from a deck row~~ ✅ (quick add sheet). Left: import from a deck URL; legality checks (deck size, champion/legend rules).
15. More UI languages: add a dictionary in `src/i18n` and extend `detectLanguage`.

---

## 5. Decisions and lessons learned

- **Update check (2026-12-13).** `useAppUpdate` asks `api.github.com/repos/jony25/riftscan/releases/latest` (drafts and prereleases are not returned, so only the public release counts) at most every 6 h and when the app returns to the foreground, stores the answer in `app_meta` so the Home notice also shows offline, and compares the tag with `Constants.expoConfig.version`. _Update_ downloads the APK into the cache with `File.downloadFileAsync` (expo-file-system, with progress) and opens Android's installer with `expo-intent-launcher` (`ACTION_VIEW` on `file.contentUri`, MIME `application/vnd.android.package-archive`, `FLAG_GRANT_READ_URI_PERMISSION`); it needs `REQUEST_INSTALL_PACKAGES` (app.json), and Android asks once to allow RiftScan to install apps and then to confirm each update. Silent installs aren't possible for a sideloaded app. If that fails it falls back to the browser: it follows the `browser_download_url` redirect (HEAD) and opens the signed `release-assets.githubusercontent.com` URL, because the GitHub app verifies `github.com` links and would take the original one. The APK of the installed version is deleted from the cache on start. If the API refuses (60 unauthenticated requests an hour per IP, and mobile carriers put many phones behind one IP), `fetchLatestRelease` reads `github.com/…/releases/latest` with a HEAD: it redirects to `/releases/tag/vX.Y.Z`, and `releaseFromPageUrl` builds the APK link from the naming every release uses (`RiftScan-X.Y.Z.apk`); if that APK is missing (404) the browser fallback opens the release page. The tag must be `vX.Y.Z` and the release must carry `RiftScan-X.Y.Z.apk`. Adding a native module or permission needs `npx expo prebuild` in C:\\rs, which regenerates `android/` and drops `android/local.properties` (write it again).
- **Plated Legends (2026-12-13).** Riot's events call the organized-play metal legends _Plated Legend_ (Prize Wall, non-foil) and _Foil Plated Legend_ (Best Of). The import appends that to the name from the TCGplayer product name (`(Metal) (Prize Wall)` / `(Metal) (Best Of)`, `labelPlatedLegends`), but `name_normalized` (search, decks, scanner) and the deck screens use `normalizeCardName`, which strips it: a Plated Legend still counts as its legend.
- **Wrong TCGplayer numbers (2026-12-13).** TCGplayer filed Jarvan IV's signed Radiance legend as 179\*/167, the number of Aphelios's signed card, so the import gave RAD-179\* to whichever came first. A signed card is its card's overnumbered printing plus `*`: `signedNumber` (`scripts/lib/tcgplayerCatalog.mjs`) moves it to that number (RAD-176\*) when the unsigned number belongs to another card, and the import only keeps old data (art_phash, prices) for an id whose name hasn't changed.
- **Design system (2026-12-10).** Inter is bundled with the `expo-font` config plugin (`app.json`, files from `@expo-google-fonts/inter`). On Android the plugin's object syntax (`fontFamily` + `fontDefinitions` with weights) builds an xml font family, so `fontFamily: 'Inter'` plus `fontWeight` picks the right face; a plain list of files would register each weight as its own family. React 19 ignores `defaultProps` on function components, so the font comes from our own `Text` (`src/components/ui/Text.tsx`): never import `Text` from `react-native`. `TextInput` sets `fontFamily` itself and no `lineHeight` (Android clips it). RN 0.88 draws `boxShadow` and `backgroundImage` (linear and radial gradients) natively: no expo-linear-gradient. Rules: gold only for actions, selection and progress (amounts use `colors.amount`); every tab uses `ScreenHeader` and `StatusBarScrim`; card art radius comes from `cardCornerRadius(width)`.
- **Filled icons (2026-12-10).** On Android `expo-symbols` draws Material Symbols with a font per weight; `@expo-google-fonts/material-symbols` also ships `*_Filled` fonts, passed as `weight={{ android: { name, font } }}` (`Icon filled`). `SymbolView` loads its font when it **mounts**, not when the weight changes, so `Icon.tsx` preloads the filled font at import; otherwise a tab switching to filled would draw a missing glyph.
- **Price schedule (2026-12-10).** TCGCSV publishes once a day a few minutes after 20:00 UTC, dated that UTC day. A flat 12 h interval could miss the evening update until the next morning, so `shouldCheckPrices` waits for the next expected publication (day after the latest price, 20:00 UTC), then retries hourly until it's out, with a 12 h fallback. `usePriceRefresh` also runs when the app returns to the foreground.
- **No photos in the scanner (2026-12-10).** Vision Camera's Android photo output plays `MediaActionSound` when `enableShutterSound` is true **or** `CameraInfo.mustPlayShutterSound()`; phones sold in some regions (the test Xiaomi) force it, so `enableShutterSound: false` wasn't enough, and the automatic pHash fallback made it click every 1.5 s. Now both the button and the fallback set a `createSynchronizable` flag (react-native-worklets) that the next frame answers on the camera thread: it samples the Y plane inside the guide frame into a 128 px gray image (`sampleLuma`) and sends it to JS for `hashGrayArtPlacements`. The frame output uses `enablePhysicalBufferRotation` so frames arrive upright (`orientation === 'up'`), and the view → frame mapping (`viewRectToImage`) holds because the 4:3 preview and the 16:9 analysis stream share the sensor's long side, which is vertical in portrait, and both are scaled by height to cover the view. Worklet functions are compiled to constants: define helpers like `clamp` before their first use.
- **Card images (2026-12-10):** Riot's CDN (Sanity) resizes on request. `cardImageUrl` asks for the smallest of 240/372/744 px that covers the slot, as WebP: ~16 KB per grid thumbnail instead of the ~860 KB PNG. `CardImage` passes `recyclingKey` so recycled list rows don't flash the previous card.
- **Catalog paging (2026-12-10):** the list loads 60 cards per query with `LIMIT/OFFSET` and a stable `ORDER BY … , c.id`; a generation counter drops answers to an older query. Owned counts come from a separate `getOwnedCounts` map refreshed on focus, so returning from a card page doesn't reload the list or lose the scroll position.

- **pHash and framing (2026-12-09):** simulated on 200 catalog cards, a single hash of the whole guide frame misses most real-looking photos (card at 92% of the frame or 3% off-centre is already > 10 bits away), while different cards stay ≥ 12 bits apart. Hashing 36 placements (`CARD_PLACEMENTS`) recognizes them all with no false matches, and non-card images stay ≥ 14 bits away. Heavy glare is still the weak case. To redo the catalog: download the images with the CDN resize (`?w=372&fm=jpg`, ~80 MB instead of ~1 GB), name them by card id with `*` written as `_`, and run `npm run phash:catalog -- <folder> --write`.

- **Catalog (Riftcodex):** `scripts/import-catalog.mjs` downloads `/cards` (paginated) and `/sets` and rewrites `cards.seed.json` (one card per line; bumps `catalogVersion` only when something changes; keeps `artPhash` and prices by id). API quirks:
  - **Duplicate records**: the API returns old versions of some cards (no `tcgplayer_id`, sometimes with the champion missing from the name). They're dropped when there's one with a `tcgplayer_id` for the same `riftbound_id` + image.
  - **Collector number** = middle part of `riftbound_id`: `042a` (alternate art), `229*` (signed), `t03`/`r03`/`sp4` (tokens, runes, specials). _Overnumbered_ versions have a number > the set total.
  - **Promo sets** (OPP, PR, JDG) reprint cards with the original set's number: their number carries the origin set (`OPP-OGN-137`). _Metal_ versions share `riftbound_id` and image with the normal one: suffix `-m` (`OPP-OGN-259-m`).
  - The name is stored without the variant tag (`(Signature)`, `(Alternate Art)`, `(Metal)`…).
  - 241 cards are **dual-domain**: `domain` = first, `domain_secondary` = second. The domain filter checks both.
- **Migration 002 (rebuilding `cards`)**: SQLite can't change a `CHECK`. With `foreign_keys = ON` inside the transaction, `DROP TABLE cards` runs an implicit cascading DELETE: the new child tables must point to `cards_new` (the RENAME rewrites them). The first attempt, with children pointing to `cards`, **emptied the collection**; the migration test caught it. Follow the same pattern and test for future rebuilds.
- **Tests:** the demo seed lives in `__tests__/fixtures/demo.seed.json`; repo tests pass it explicitly to `seedCatalog`. The real seed is validated in its own `describe`.
- **R8 breaks ML Kit in release (2026-12-08).** Expo SDK 58 enables `android.enableMinifyInReleaseBuilds=true` by default. With R8, opening the camera throws `NullPointerException … HybridTextRecognizer.<init>` (ML Kit can't find its internal text component). Minify and resource shrinking are disabled with `expo-build-properties` in `app.json`. To decode another obfuscated crash: `android/app/build/outputs/mapping/release/mapping.txt` maps the names (`b17` → `com.google.mlkit…zzo`). To use R8 some day, add `-keep` rules for ML Kit and test on a device.
- **Long paths on Windows (local build).** ninja (the SDK's CMake 3.22) can't create folders longer than 248 characters; reanimated and gesture-handler exceed it with codegen. `subst` doesn't help (CMake resolves the real path). Fix: build from a short path **and** the config plugin `plugins/withShortCmakeObjectPaths.js` (`-DCMAKE_OBJECT_PATH_MAX=240`, CMake shortens with a hash). Note: with a value lower than the object folder length (e.g. 128) CMake shortens nothing.
- **TCGCSV needs a User-Agent (2026-12-09).** CloudFront answers 401 to Android's default `okhttp/…` UA (and to an empty one). Every request sends `TCGCSV_HEADERS` from `features/prices/tcgcsv.ts`; the refresh test fails if it's missing.
- **The scanner has its own error boundary**: if the camera/OCR fail to start, the message shows in the tab with "Retry" instead of crashing the app. The camera pauses while the card sheet is open.
- **45 min limit on free EAS.** C++ compilation is the bottleneck. The first two builds timed out. What fixed it:
  - `development` profile with `arm64-v8a` only (`ORG_GRADLE_PROJECT_reactNativeArchitectures` in `eas.json`).
  - Dropping `@shopify/react-native-skia`, `react-native-reanimated` and `@gorhom/bottom-sheet` (not used yet). Own bottom sheet with `Modal` + `Animated`; pHash with `expo-image-manipulator` + `jpeg-js` instead of Skia.
  - Result: ~12 min. **Before adding a dependency with `android/CMakeLists.txt`, weigh the cost.** The free queue can add 30–60 min of waiting (it doesn't count toward the limit).
- **`react-native-vision-camera-mlkit` declares `@expo/config-plugins ^57`.** v58 is forced with `overrides` in `package.json`. `expo-doctor` warns that it's installed directly: that's intended.
- **OCR plugin:** `react-native-vision-camera-text-recognition` is abandoned and only supports VC v4; we use `react-native-vision-camera-mlkit` v2.
- **TypeScript 6** doesn't load global types by default: `tsconfig.json` lists `"types": ["jest", "node"]`.
- **expo-router** exports `DarkTheme`/`Theme`; `@react-navigation/native` isn't directly resolvable.
- **Lint (React Compiler):** forbids reading/writing refs during render and synchronous `setState` in effects. Patterns used: animated values with `useState(() => new Animated.Value(...))`, reloads with a `version` counter, form resets with `key={card.id}`, state derived during render (`if (visible && !mounted) setMounted(true)`).
- **DB tests** use in-memory `node:sqlite` (`__tests__/helpers/nodeDb.ts`) through the `Db` interface; repositories never receive `SQLiteDatabase` directly.
- **pHash:** the DCT normalization factors are omitted; it's consistent because the catalog (`scripts/compute-art-phash.mjs`) and the app use the same `hashCardArt`. Don't change one without regenerating the `art_phash` values.
- **Official gallery as a second source (2026-12-10).** Riftcodex lagged a whole set behind (no RAD, released 2026-10-23). `riftbound.leagueoflegends.com/en-us/card-gallery/` embeds every card as JSON in `__NEXT_DATA__` (rules HTML with the same `:rb_…:` tokens, image on the same Sanity CDN). `scripts/lib/officialGallery.mjs` turns those cards into Riftcodex-shaped items for the sets Riftcodex doesn't have; `tcgplayerId` comes from the TCGCSV group with the same abbreviation, matched by printed number (`175/167`, `R01a`, `SP1/005`). Gallery quirks: a few cards have no type/domain (TCGplayer's `Card Type`/`Domain` fill them; `DOMAIN_FIXES` for the two neither has), champion units are `name` + `subtitle`, legends only carry the title with the champion among the tags (next to e.g. `Yordle`), and alt-art showcases are rarity `Showcase` (Riftcodex says so for every set but VEN). Validated on the 1180 cards both sources share: only Riftcodex's own slips differ.
- **Rules text from HTML (2026-12-10).** Riftcodex's `text.plain` drops `<br />` and list items (`…resolve.)Choose one —Draw 1.`) and keeps `&gt;`; the importer now converts `text.rich` (`htmlToText`: new lines, `• ` items, decoded entities). `[>]` after a keyword is the arrow end of its printed tag (`[Empowered][>]`). Rules glyphs are Riot's SVGs from `assetcdn.rgpub.io/…/riot-glyphs/rb/latest/` (`energy_0`…`energy_12`, `rune_<domain>`, `rune_rainbow`, `might`, `exhaust`), drawn inline with expo-image; Android puts inline views on the baseline, so they're nudged down 18% of their size.
- **Prices (TCGCSV, 2026-12-09).** TCGCSV publishes TCGplayer prices daily as keyless JSON: Riftbound is category 89; `/tcgplayer/89/groups`, `/tcgplayer/89/{groupId}/prices` and `/last-updated.txt`. Riftcodex's `tcgplayer_id` is the `productId`. Each product has one row per `subTypeName` (`Normal`/`Foil`); `marketPrice` is used, else `midPrice`, else `lowPrice`. Everything in **USD**. `features/prices/tcgcsv.ts` can't have imports: Node 26 imports it directly from `scripts/import-prices.mjs`.
- **Trends** need two days of prices: the seed provides the baseline and the app adds a day each time it downloads. Until then Home shows "Trends on the way" and the most valuable cards.
- **Tabs:** the scanner is `/scan`, Home is `/`. The camera only runs while its tab is focused.
- **i18n (2026-12-09):** no native dependency. The language is read once at startup from `Intl.DateTimeFormat().resolvedOptions().locale` (Hermes reports the device locale): Spanish if it starts with `es`, otherwise English. `src/i18n/en.ts` is the reference dictionary; `es.ts` must satisfy its type, so a missing key is a type error. Formatters (`formatCents`, `formatShortDate`…) take an optional language for tests.
- **Decks (2026-12-09):** decklists are parsed by a pure function (`parseDecklist`) that accepts the formats of the usual sites (`3 Name`, `3x Name`, `Name x3`, `(OGN) 12`, `OGN-012/298`, English or Spanish section headers) and ignores comments. Matching tries the code first (only if the name agrees), then the exact normalized name, then Levenshtein ≥ 0.85, preferring the regular printing over promos and alternate art. Ownership is by name because a deck doesn't care which printing you play.
- **Riot's policy:** fan tools are allowed; it must be free, carry the legal notice (README and the Collection footer) and not redistribute official images in the repo.

- **TCGplayer as a third catalog source (2026-12-12).** A user's alternate runes (VEN R05a, SFD R06a) weren't in the app and 96 VEN cards had no price: Riftcodex had no `tcgplayer_id` for them and neither source lists alternate runes, the SFD/UNL basic runes or most signed legends. `scripts/lib/tcgplayerCatalog.mjs` reads every TCGCSV group with the same code as a catalog set: it fills missing ids (same printed number and name, a tag before the name or a missing champion allowed), fixes names from it (`Yordle, Kennen - Heart of the Tempest`, `Defender of Tomorrow`), and adds the printings nobody else has with the rules of another printing of the same card and TCGplayer's image (`_in_1000x1000.jpg`, 471×658; 73 products have none: they borrow the image of the printing with the same art — the unsigned one for signed cards, the reprinted one for promos and prize-wall metals, not for alternate art — and 19 runes keep the placeholder). Promo-set printings are always `Promo` (TCGplayer gave a $7000 prize-wall Akali the original's `Rare`, and it showed on Home without an image). Bundle groups whose cards carry a set's code are read as that set (`BUNDLE_SETS`: GRFT, the Gift of the Rift runes `RAD • R01c • P`, as Promo). Skipped: tokens, oversized battlefields, serial-numbered copies and the other bundle-only groups (RXK/DA, T12025, SGN, RWB, LGC: 18 cards whose printed codes are unknown). Promo numbers that two products share get a tag suffix (`OPP-SFD-139-c` Champion, `-t8` Top 8, `-mpw` Metal Prize Wall vs Riftcodex's `-m` Metal Best Of). The gallery also fills printings of Riftcodex's sets (VEN signed legends: ids `ven-197-star-166`). Champion names are unified to `Champion - Title` (Riftcodex wrote VEN as `Champion, Title`). The scanner now reads rune codes (`VEN • R05a • EN`, no total).
- **Riot's content API (2026-12-19).** Riot approved a production key (app 922666, `riftbound-content-v1`: `GET https://americas.api.riotgames.com/riftbound/content/v1/contents`, header `X-Riot-Token`, 100 requests every 2 min). `?locale=en_US` gives 404: leave `locale` out (the docs say `en`, the only one during the beta). The key lives in `.env.local` (`RIOT_API_KEY=…`, gitignored) and is only read by `scripts/lib/riotContent.mjs`; it must never reach the app (Riot forbids keys in a distributed binary). The response (content version 1.5.23) doesn't match the documented DTOs: cards carry `description`/`effect`, `rarityId`, `cardTypeIds`, `domainIds`, `stats` {energy, might, power as rune letters 'CC'}, `illustratorIds` (ids, not names) and `media` with relative paths (`media/en/…png`, no host: no usable images). It lists 1415 cards of OGN, OGS, RAD, SFD, UNL and VEN (no promo sets, no RAD signed legends or b/c runes, no VEN R05a). Compared with the catalog it is better for rules text (Riot's current wording, gear effects Riftcodex dropped), rarities (UNL/VEN alt arts and overnumbers are Showcase) and one cost (OGN-187), but worse for types (the same 23 wrong RAD types as the gallery, 13 empty), domains (11 empty), artists, token and signature spell names. So the importer only takes rules text, rarity and costs from it; the user chose to keep the 356 printings the API lacks. Text symbols: `[n]` energy, `[A]` any rune, `[C]` the card's own domain rune (any on dual-domain cards), `[R]`/`[G]`/`[B]`/`[O]`/`[P]`/`[Y]` fury/calm/mind/body/chaos/order, `[S]`/`[M]` might, `[T]`/`[E]` exhaust, `* `/`- ` list items; an unknown symbol keeps the other source's text and is logged.
- **Reprints need the art to pick the printing (2026-12-13).** A VEN R05a alternate Chaos Rune in a sleeve scanned as OGN-166: the rune code is tiny and the OCR only read "Chaos Rune", which 17 printings share. The name tie took the lowest id at 0.63 (0.9 × 0.7), above the 0.6 asking threshold, so it locked before the pHash fallback ran; the blurry photo was 18 bits from its art (no global pHash match) but still the closest of the 17. Now a shared name is `ambiguous` (≤ 0.55): the live OCR waits up to 4 s for the artwork capture, `resolvePrintingByArt` compares the photo only with the printings of that name (confident if ≤ 10 bits and 3 clear of the rest, otherwise it asks with the closest first), and a global pHash match with another printing within 3 bits asks too.
- **Gallery types (2026-12-10).** The gallery's `cardType` field was wrong for 23 of the 219 RAD cards (gear as units, spells as gear…); the image alt text (`Riftbound Gear: Runeblade Anvil. …`) matched TCGplayer's `Card Type` on all 219. `officialGallery.mjs` reads the alt text first, and `import-catalog.mjs` warns when the gallery and TCGplayer disagree. A real-catalog test checks that no unit lacks might.
- **No `localeCompare` in hot paths (2026-12-10).** On Android, Hermes builds a Java `Collator` for every `localeCompare(…, locale, options)` call: sorting the 1539-card match index with it kept the deck editor's preview waiting 10–16 s (Node is instant, so tests can't catch it). Compare with `<`/`>` and `parseInt` (`compareCollectorNumbers`); sort lists in SQL.
- **Don't swap the scroller under a TextInput (2026-12-10).** Home used to render a `ScrollView` and switch to a `FlatList` once the query had text; the switch remounted the `SearchField`, the keyboard kept its connection to the dead view and only the first letter got through. One `FlatList` for both modes, with the dashboard in its header and `RefreshControl enabled={!search.active}` (toggling `refreshControl` itself also remounts on Android).
- **Battlefields are landscape images (1039×744).** `CardImage` turns them a quarter so they fill the 63×88 frame like the printed card instead of being cropped.

---

## 6. Related projects and sources

- Riftcodex — open JSON API for the Riftbound catalog.
- OpenRift — collection manager (AGPL). Binderbase — generic card scanner (AGPL).
- As of 2026-12 there was no established open source scanner specific to Riftbound.
