# RiftScan — Escáner de cartas Riftbound

App móvil offline-first para escanear cartas de Riftbound, consultar su ficha y precio estimado, y gestionar una colección personal.

> **Estado actual, pendientes y lecciones aprendidas:** ver [DESARROLLO.md](DESARROLLO.md). Léelo al empezar una sesión y actualízalo al terminar un bloque de trabajo.

## Stack (decisión)

**React Native 0.88 + Expo SDK 58 (TypeScript) con Development Build** — no Expo Go.

Por qué no Flutter: el rendimiento de cámara + ML Kit es equivalente en ambos (los dos llaman a las mismas SDK nativas de ML Kit). La diferencia real está en el ecosistema: `react-native-vision-camera` v5 (Nitro) ofrece *frame outputs* en worklets (JS ejecutado en el hilo de cámara, sin cruzar el bridge), y plugins de OCR ya existentes. Con Expo obtenemos además config plugins (permisos, ML Kit) y EAS Build para compilar iOS desde Windows.

| Área | Librería |
|---|---|
| Navegación | `expo-router` (tabs + rutas tipadas) |
| Cámara | `react-native-vision-camera` v5 + `react-native-nitro-modules` + `react-native-nitro-image` + `react-native-vision-camera-worklets` (sobre `react-native-worklets`) |
| OCR | `react-native-vision-camera-mlkit` v2: `useTextRecognition` en vivo dentro de `useFrameOutput`, y procesado de imagen estática para el fallback |
| pHash | `expo-image-manipulator` (recortar + escalar a 32×32, JPEG base64) + `jpeg-js` (decodificar) + DCT en TS puro |
| Recorte de imagen | `expo-image-manipulator` |
| Base de datos | `expo-sqlite` (API async moderna, `SQLiteProvider`) |
| Bottom sheet | Componente propio (`Modal` + `Animated` de RN). Sin Reanimated ni Skia: ver «Presupuesto de build nativo» |
| Imágenes | `expo-image` |
| Feedback | `expo-haptics` |
| Tests | `jest-expo` + `@testing-library/react-native` |

> Requiere Development Build (`npx expo run:android` o `eas build --profile development`). Vision Camera y ML Kit **no** funcionan en Expo Go.

## Estructura de carpetas

```
app/                          # Rutas expo-router (solo composición, sin lógica)
  _layout.tsx                 # Providers: GestureHandler, SQLiteProvider, ThemeProvider + Stack
  (tabs)/
    _layout.tsx               # Tabs: Inicio / Escanear / Colección (sin cabecera: cada pantalla pinta la suya)
    index.tsx                 # Pantalla Inicio
    scan.tsx                  # Pantalla Escáner
    collection.tsx            # Pantalla Colección
  card/[id].tsx               # Ficha completa (desde colección o desde el escáner)
src/
  db/
    client.ts                 # initDatabase: migraciones + seed (onInit de SQLiteProvider)
    migrate.ts                # runMigrations (PRAGMA user_version)
    migrations/               # 001_init.ts, 002_*.ts … (array ordenado en index.ts)
    repositories/             # cards.repo.ts, collection.repo.ts, prices.repo.ts, scans.repo.ts, mappers.ts
    seed/
      cards.seed.json         # Catálogo real (generado por scripts/import-catalog.mjs; no editar a mano)
      seed.ts                 # Upsert de sets + cartas si sube catalogVersion
  features/
    home/
      HomeScreen.tsx          # Buscador (nombre o código) con alta rápida, valor de la colección, tendencias, más valiosas
      components/             # PortfolioCard, CardCarousel
      hooks/                  # useHomeData (recarga al enfocar y con precios nuevos), useCardSearch
    prices/
      tcgcsv.ts               # URLs y parseo de TCGCSV (SIN imports: lo usan también los scripts de Node)
      refreshPrices.ts        # Descarga diaria en la app (máx. cada 12 h, falla en silencio sin red)
      usePriceRefresh.ts      # Estado global de la descarga (useSyncExternalStore) + `version`
    scanner/
      ScannerScreen.tsx       # Cámara + frame output (OCR en vivo) + captura + respaldo pHash
      components/             # ScanOverlay (marco guía + estado)
      hooks/useCardScanner.ts # OCR → matcher → estabilizador → bloqueo; captura OCR + pHash
      ocr/parseCardText.ts    # Texto OCR → { code: {setCode, number}, nameCandidates }
      phash/phash.ts          # pHash 64 bits (DCT 32×32 → 8×8), hamming, recorte de ilustración (TS puro)
      phash/hashPhoto.ts      # Foto → recorte del marco → JPEG pequeño → jpeg-js → pHash
      matching/matchCard.ts   # matchCard (OCR), matchByPHash, combineMatches, rankCandidates
      geometry.ts             # Marco guía y conversión vista → píxeles de foto
      stabilizer.ts           # Exige N lecturas consistentes antes de confirmar
    card-detail/
      CardSheet.tsx           # Bottom sheet del escáner: «¿Es esta carta?», ficha, «+ Añadir»
      QuickAddSheet.tsx       # Alta rápida desde Inicio (buscador/tendencias)
      PriceHistoryChart.tsx   # Evolución del precio (barras con Views, sin SVG)
      CardDetails.tsx         # Imagen, datos, reglas y precios (compartido)
      AddToCollectionForm.tsx # Cantidad, estado, foil/normal
      CardDetailScreen.tsx    # Ficha completa: copias que tienes (editar/quitar) + añadir
      useOwnedCount.ts
    collection/
      CollectionScreen.tsx
      components/             # CollectionGrid (cuadrícula/lista), CollectionFilters, TotalValueHeader
      hooks/useCollection.ts  # Filtros + totales, recarga al enfocar la pestaña
  components/
    CardImage.tsx             # Imagen 63×88 o marcador si no hay image_url
    CardTile.tsx, CardListRow.tsx, LegalNotice.tsx
    ui/                       # Button, Chip, Stepper, BottomSheet (Modal + Animated), Icon (expo-symbols),
                              # SearchField, SectionHeader, SegmentedControl, PriceChangeBadge, Skeleton
  theme/                      # colores, espaciado, tipografía, colores de rareza/dominio, labels ES
  types/                      # Tipos de dominio (Card, CollectionItem…)
  utils/                      # normalize.ts, levenshtein.ts, currency.ts, date.ts, rulesText.ts
scripts/
  import-catalog.mjs          # Descarga el catálogo de Riftcodex → cards.seed.json
  import-prices.mjs           # Precios TCGplayer de TCGCSV → cards.seed.json (línea base del seed)
  lib/seedFile.mjs            # Lectura/escritura compartida de cards.seed.json
  compute-art-phash.mjs       # Calcula art_phash del catálogo a partir de imágenes (mismo código que la app)
__tests__/                    # Tests de lógica pura (parser, pHash, geometría, matcher, repos)
```

## Convenciones de código

- TypeScript `strict`. Sin `any`; usar `unknown` + narrowing.
- Alias de import `@/` → `src/` (tsconfig `paths`).
- Componentes: función + export nombrado, `PascalCase.tsx`. Hooks: `useX.ts`. Resto: `camelCase.ts`.
- Las pantallas en `app/` solo componen; la lógica vive en `src/features/*`.
- **Acceso a SQLite solo desde `src/db/repositories`.** Los componentes nunca escriben SQL.
- Consultas siempre parametrizadas (`?`), nunca interpolar strings.
- Columnas en `snake_case` en SQL; los repos mapean a `camelCase` en TS.
- Código de worklets (frame outputs de Vision Camera v5) marcado con `'worklet'`, sin closures sobre objetos JS pesados; pasar resultados al hilo JS con `scheduleOnRN` de `react-native-worklets`. `babel-preset-expo` ya incluye el plugin de worklets: no hace falta `babel.config.js`.
- Las APIs de Expo/Vision Camera cambian entre versiones: consultar la documentación de la versión instalada antes de usarlas (ver `AGENTS.md`).
- Lógica de reconocimiento (parser, pHash, matcher, estabilizador) como **funciones puras** con tests.
- Precios en **céntimos (INTEGER) de USD**: vienen de TCGplayer vía TCGCSV (precio de mercado → medio → bajo). Formatear siempre con `utils/currency.ts`.
- Iconos con `components/ui/Icon` (nombres de SF Symbols y Material Symbols comprobados en `expo-symbols`); añadir los nuevos allí.
- Textos de UI en español; identificadores de código en inglés.
- Estilos con `StyleSheet.create` y tokens de `src/theme`.

## Esquema SQLite

Versionado con `PRAGMA user_version`; cada migración incrementa la versión. `PRAGMA foreign_keys = ON` y `journal_mode = WAL` al abrir.

```sql
CREATE TABLE sets (
  code          TEXT PRIMARY KEY,           -- p.ej. 'ORG'
  name          TEXT NOT NULL,
  release_date  TEXT,                       -- ISO 8601
  total_cards   INTEGER NOT NULL
);

CREATE TABLE cards (
  id                TEXT PRIMARY KEY,       -- '<set_code>-<collector_number>' p.ej. 'ORG-001'
  set_code          TEXT NOT NULL REFERENCES sets(code),
  collector_number  TEXT NOT NULL,          -- '001' (texto, conserva ceros y sufijos tipo '001a')
  name              TEXT NOT NULL,
  name_normalized   TEXT NOT NULL,          -- minúsculas, sin tildes ni signos (búsqueda/fuzzy)
  type              TEXT NOT NULL CHECK (type IN ('Unit','Spell','Gear','Rune','Legend','Battlefield')),
  domain            TEXT NOT NULL,          -- facción: Fury, Calm, Mind, Body, Chaos, Order, Colorless
  domain_secondary  TEXT,                   -- segunda facción de las cartas bicolor (migración 002)
  rarity            TEXT NOT NULL CHECK (rarity IN ('Common','Uncommon','Rare','Epic','Showcase','Promo')),
  energy_cost       INTEGER,
  power_cost        INTEGER,
  might             INTEGER,
  rules_text        TEXT,
  artist            TEXT,
  image_url         TEXT,
  art_phash         TEXT,                   -- 16 hex (64 bits) del recorte de ilustración
  price_normal_cents INTEGER,
  price_foil_cents   INTEGER,
  price_updated_at   TEXT,
  tcgplayer_id       INTEGER,               -- productId de TCGplayer (migración 003)
  UNIQUE (set_code, collector_number)
);

CREATE TABLE price_history (      -- una foto de precios por carta y día (migración 003)
  card_id      TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  date         TEXT NOT NULL,     -- YYYY-MM-DD de TCGCSV
  normal_cents INTEGER,
  foil_cents   INTEGER,
  PRIMARY KEY (card_id, date)
) WITHOUT ROWID;
CREATE INDEX idx_cards_name_norm ON cards(name_normalized);
CREATE INDEX idx_cards_filters   ON cards(set_code, rarity, domain);

CREATE TABLE collection_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id     TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  quantity    INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  condition   TEXT NOT NULL DEFAULT 'NM' CHECK (condition IN ('NM','LP','MP','HP','DMG')),
  is_foil     INTEGER NOT NULL DEFAULT 0 CHECK (is_foil IN (0,1)),
  language    TEXT NOT NULL DEFAULT 'EN',
  added_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (card_id, condition, is_foil, language)
);
CREATE INDEX idx_collection_card ON collection_items(card_id);

CREATE TABLE scan_history (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id     TEXT REFERENCES cards(id) ON DELETE SET NULL,
  method      TEXT NOT NULL CHECK (method IN ('ocr_code','ocr_name','phash','manual')),
  confidence  REAL NOT NULL,
  raw_text    TEXT,
  scanned_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE app_meta (           -- clave/valor: 'catalog_version' controla el re-seed
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
```

- Migraciones en `src/db/migrations/NNN_nombre.ts`, registradas en orden en `migrations/index.ts`. Nunca editar una ya publicada.
- El seed (`seedCatalog`) hace upsert de sets/cartas solo si `catalogVersion` del JSON > `app_meta.catalog_version`. Nunca toca `collection_items`. Para actualizar el catálogo: subir `catalogVersion`.
- Los repositorios reciben `Db` (`src/db/types.ts`), no `SQLiteDatabase`: en tests se usa un adaptador sobre `node:sqlite` en memoria (`__tests__/helpers/nodeDb.ts`). Las consultas pasan los parámetros siempre como array.

- Añadir a la colección = `INSERT … ON CONFLICT(card_id, condition, is_foil, language) DO UPDATE SET quantity = quantity + excluded.quantity, updated_at = datetime('now')`.
- Valor total = `SUM(quantity * CASE is_foil WHEN 1 THEN COALESCE(price_foil_cents, price_normal_cents) ELSE price_normal_cents END)`.
- Precio de referencia de una carta (tendencias, más valiosas, histórico) = `COALESCE(normal, foil)` (`referencePriceCents`).
- Precios: el seed trae una línea base (`npm run prices:import`) y la app descarga cada día el precio nuevo (`refreshPrices` → `applyPriceSnapshot`: historial + precio actual). El seed solo pisa un precio si su fecha es igual o más reciente. Tendencias = última foto frente a la de hace ≥ 7 días (o la más antigua); necesitan dos días distintos.

## Reconocimiento de cartas (offline-first)

Pipeline por frame (frame output de Vision Camera, limitado a ~4 fps):

1. **OCR (primario)** sobre la región del marco guía. `parseCardText` busca:
   - Código de coleccionista: regex `\b([A-Z]{3})\s*[-·]?\s*(\d{1,3}[a-z]?)\s*/\s*(\d{1,3})\b` → lookup exacto por `(set_code, collector_number)`. Confianza 0.95.
   - Si no hay código: nombre (líneas superiores) → `name_normalized` con Levenshtein normalizado ≥ 0.8. Confianza = similitud × 0.9.
2. **Estabilizador**: confirma cuando el mismo `card_id` aparece en ≥ 3 de las últimas 5 lecturas. Al confirmar: háptica + abrir `CardSheet` + pausar el procesamiento.
3. **pHash (respaldo, foil/brillos)**: si tras ~1.5 s no hay match estable, `takePhoto` → recorte de la zona de ilustración (proporción fija dentro de la carta) → escala 32×32 gris → DCT → 64 bits. Comparar por distancia de Hamming contra `cards.art_phash` (catálogo en memoria). Match si distancia ≤ 10; confianza = 1 − d/64.
4. Si OCR y pHash discrepan, gana la mayor confianza; < 0.6 → mostrar «¿Es esta carta?» con los 3 mejores candidatos.

- El respaldo pHash solo se activa si algún `art_phash` del catálogo es válido (`indexHasArtHashes`). La zona de ilustración es `ART_REGION` en `phash/phash.ts`; catálogo (`scripts/compute-art-phash.mjs`) y app usan la misma función `hashCardArt`.
- **Pendiente de verificar en dispositivo:** orientación de la foto de Vision Camera (`needsRotation` + `rotate(90)` en `hashPhoto.ts`) y `outputOrientation` del OCR en vivo.

Marco guía: proporción de carta TCG estándar **63 × 88 mm (≈ 0.716)**, centrado, 80 % del ancho de pantalla.

## Comandos

```bash
npm install                  # dependencias
npx expo run:android         # dev build local (requiere Android Studio/SDK + JDK 17)
eas build -p ios --profile development   # iOS desde Windows (EAS en la nube)
npm start                    # Metro para el dev build (expo start --dev-client)
npm test                     # jest (preset jest-expo)
npm run typecheck            # tsc --noEmit
npm run lint                 # expo lint (eslint-config-expo, incluye reglas del React Compiler)
npm run catalog:import [-- --dry-run]         # catálogo real desde Riftcodex (sube catalogVersion)
npm run prices:import [-- --dry-run]          # precios TCGplayer (TCGCSV) en el seed (sube catalogVersion)
npm run phash:catalog -- <carpeta> [--write]   # art_phash desde imágenes de cartas
npx expo install <pkg>       # SIEMPRE en lugar de npm install <pkg>
```

## Notas de dependencias

- **Presupuesto de build nativo:** el plan gratuito de EAS corta las builds a los 45 min y la compilación C++ es el cuello de botella. Por eso no usamos `@shopify/react-native-skia` ni `react-native-reanimated` (ni `@gorhom/bottom-sheet`, que depende de él), y el perfil `development` compila solo `arm64-v8a`. Antes de añadir una dependencia con código C++ (`android/CMakeLists.txt`), valorar si compensa el tiempo de build.

- `package.json` tiene un `overrides` que fuerza `@expo/config-plugins` v58 para `react-native-vision-camera-mlkit` (declara `^57`). `expo-doctor` avisa de que `@expo/config-plugins` está instalado directamente: es intencionado, porque el config plugin de ML Kit lo necesita.
- El config plugin de ML Kit (`app.json`) solo activa el OCR latino; el resto de idiomas y el escáner de códigos de barras están desactivados para reducir el tamaño del binario.
- **R8 desactivado en release** (`expo-build-properties`: `enableMinifyInReleaseBuilds: false`): con R8, ML Kit falla al crear el reconocedor de texto (NPE en `HybridTextRecognizer.<init>`). No reactivarlo sin reglas `-keep` y prueba en dispositivo.
- `plugins/withShortCmakeObjectPaths.js` pasa `-DCMAKE_OBJECT_PATH_MAX=240` a CMake para que la build local en Windows no supere el límite de rutas. Compilar además desde una ruta corta (ver DESARROLLO.md).
- Permiso de cámara: `ios.infoPlist.NSCameraUsageDescription` y `android.permissions` en `app.json`.

## Datos de prueba

`src/db/seed/cards.seed.json` es el **catálogo real** importado de Riftcodex (`npm run catalog:import`); `image_url` apunta a los servidores de Riot. Los precios vienen de `npm run prices:import` (algunas cartas no tienen). `art_phash` es `null` hasta calcularlo; el pipeline debe tolerarlo y depender solo del OCR.

Los tests de repositorios usan cartas **ficticias** de `__tests__/fixtures/demo.seed.json` (AWK, SHF), pasadas explícitamente a `seedCatalog`.
