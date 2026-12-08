# Estado del desarrollo y próximos pasos

Documento de traspaso para retomar el proyecto (en otro PC, otra persona u otra sesión de Claude Code).
Las reglas de arquitectura y convenciones están en [CLAUDE.md](CLAUDE.md); la instalación y compilación, en [README.md](README.md).
Este archivo cuenta **dónde estamos, qué falta y qué hemos aprendido**. Mantenlo al día al cerrar cada bloque de trabajo.

_Última actualización: 2026-12-08._

---

## 1. Dónde estamos

MVP completo en código. **Primer APK release instalado en un móvil real (2026-12-08)**: arrancaba, pero la cámara fallaba por R8 (ver lecciones); corregido y recompilado. Falta la checklist de la sección 3.

| Área | Estado |
|---|---|
| Proyecto Expo SDK 58 / RN 0.88 / TS strict, rutas con expo-router | ✅ |
| SQLite: migraciones `001_init`, `002_promo_secondary_domain` y `003_prices`, repositorios | ✅ con tests |
| **Catálogo real**: 1320 cartas, 8 sets (OGN, OGS, SFD, UNL, VEN + promos OPP, PR, JDG) importadas de Riftcodex | ✅ con tests |
| Parser OCR, matcher (código/nombre), estabilizador 3 de 5 | ✅ con tests |
| pHash (DCT, Hamming, recorte de ilustración), geometría del marco guía | ✅ con tests |
| Pantalla Escáner: OCR en vivo (frame output), captura manual, respaldo pHash automático | ✅ sin probar en dispositivo |
| Bottom sheet de ficha + «+ Añadir a colección» + «¿Es esta carta?» | ✅ sin probar en dispositivo |
| Colección: cuadrícula/lista, buscador, filtros set/rareza/dominio, orden, valor total | ✅ sin probar en dispositivo |
| Ficha completa `card/[id]` (editar/quitar copias) | ✅ sin probar en dispositivo |
| Imágenes | ✅ URL remota de Riot (sin copiar al repo) |
| **Precios TCGplayer (USD)** vía TCGCSV: línea base en el seed (1197 cartas) + descarga diaria en la app + historial | ✅ con tests (2026-12-09) |
| **Inicio**: buscador por nombre/código con alta rápida, valor de la colección, tendencias (suben/bajan), más valiosas | ✅ con tests de repos |
| Interfaz rediseñada: tokens de tema, iconos `expo-symbols`, pestañas Inicio/Escanear/Colección, filtros plegables, gráfico de precio | ✅ |
| `art_phash` del catálogo | ❌ (todo `null`) |
| iOS | ❌ nunca compilado |

Verificación actual: `npm test` (59 tests), `npm run typecheck`, `npm run lint` y `npx expo export --platform android` pasan limpios.

### Recursos

- **Repositorio:** https://github.com/jony25/riftscan (privado, rama `main`).
- **Expo / EAS:** proyecto `@withjony/riftscan` (projectId en `app.json`). Keystore Android de desarrollo guardado en EAS («Build Credentials … (default)»).
- **APK de desarrollo** (EAS, 2026-12-07, arm64-v8a): https://expo.dev/artifacts/eas/LVuKTg4E92VLJnDSiCAoC3-2n256W4Z4palUgclcEDk.apk
  Válido mientras no cambien dependencias nativas ni `app.json`; los cambios de JS/TS se cargan con `npm start`.

### Versiones clave

`expo ~58.1.1` · `react-native 0.88.1` · `react 19.3.0` · `typescript ~6.0.3` · `react-native-vision-camera ^5.2.5` · `react-native-vision-camera-mlkit ^2.0.1` · `react-native-worklets 0.13.0` · `react-native-nitro-modules ^0.37.2` · `expo-sqlite ~58.0.18` · `jpeg-js ^0.4.4`.

---

## 2. Cómo retomar

```powershell
git clone https://github.com/jony25/riftscan
cd riftscan
npm install
npm test
```

Luego **una** de estas:

- Instalar el APK de arriba en el móvil y ejecutar `npm start` (misma Wi-Fi).
- `npx expo run:android` con el móvil por USB (requiere Android Studio + NDK + CMake; ver README).
- `npx eas-cli build --profile development --platform android` (nube; ~12 min de compilación + cola).
- **APK release local en Windows** (sin Metro, se instala y funciona solo). Compilar desde una ruta corta (p.ej. `C:\rs`, clon del repo):
  ```powershell
  npx expo prebuild --platform android --no-install
  cd android; .\gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
  adb install -r app\build\outputs\apk\release\app-release.apk
  ```
  `android/local.properties` con `sdk.dir=C:/Users/<usuario>/AppData/Local/Android/sdk` (barras `/`: con `\` sin escapar Gradle lee mal la ruta). Firmado con la keystore de debug (solo para pruebas). ~15 min la primera vez, ~3 min las siguientes.

Con Claude Code: abre la carpeta clonada; `CLAUDE.md` se carga solo. Pídele que lea este archivo para ponerse al día.

---

## 3. Siguiente paso inmediato: prueba en dispositivo

Checklist (anotar resultados aquí o en issues):

- [ ] La app arranca, pide permiso de cámara y muestra la previsualización.
- [ ] El marco guía queda centrado y proporcionado (63×88) en el área de la pestaña.
> El catálogo ya es el real: se prueba con **cartas físicas** de Riftbound (o fotos en otra pantalla).
> Si el móvil tenía instalada la versión con el seed demo, borrar los datos de la app (las cartas AWK/SHF no se eliminan solas).

- [ ] **OCR en vivo:** con una carta real, la barra de progreso avanza y se abre su ficha. Anotar **cómo se imprime el código** (¿`OGN · 042/298`? ¿la firmada lleva `*` o `★`?) y ajustar `CODE_RE` si difiere. Si no detecta nada, revisar `outputOrientation: 'portrait'` en `ScannerScreen.tsx` y loguear `result.text`.
- [ ] **Por nombre:** tapar el código. Ojo con los campeones: el nombre guardado es `Vi - Piltover Enforcer`, pero en la carta «VI» y «PILTOVER ENFORCER» pueden ir en líneas separadas (ver pendiente 4).
- [ ] **Confianza baja / variantes:** una carta con arte alternativo comparte nombre con la normal → debería preguntar «¿Es esta carta?».
- [ ] **Promos (OPP/PR/JDG):** comprobar qué código llevan impreso. Hoy se guardan como `OPP-OGN-137`; si el código impreso es el del set base, el OCR abrirá la carta base (aceptable, pero apuntarlo).
- [ ] Botón de captura: con texto válido abre la ficha; sin texto muestra el aviso.
- [ ] Bottom sheet: se abre/cierra con animación, arrastrar el asa lo cierra, botón atrás de Android lo cierra.
- [ ] «+ Añadir a colección» suma cantidades (mismo estado/foil/idioma) y la pestaña Colección se actualiza al volver.
- [ ] Filtros, buscador, orden y cambio cuadrícula/lista funcionan; el valor total cuadra (foil usa precio foil).
- [ ] Ficha completa: el stepper a 0 pide confirmación y quita la fila.
- [ ] Rendimiento: la cámara no se calienta en exceso; la UI no se bloquea mientras el OCR trabaja.

---

## 4. Pendientes (por prioridad)

### Alta
1. **Resultados de la prueba en dispositivo** (sección 3) y correcciones.
2. ~~Catálogo real~~ ✅ (2026-12-08, `npm run catalog:import`). Queda: comprobar en cartas físicas el formato del código impreso (sección 3).
3. **`art_phash` del catálogo real:** descargar imágenes a una carpeta local (fuera del repo) y ejecutar `npm run phash:catalog -- <carpeta> --write`. Calibrar `ART_REGION` en `phash/phash.ts` con cartas reales y validar la distancia ≤ 10 con fotos de foils.

### Media
4. ~~Nombres de campeón en dos líneas~~ ✅ `parseCardText` añade como candidato la unión de dos líneas consecutivas («VI» + «Piltover Enforcer»). Confirmar en dispositivo.
4b. ~~Iconos en el texto de reglas~~ ✅ `utils/rulesText.ts` + `RulesText.tsx` (energía, runas por dominio, fuerza, agotar, `[Palabras clave]`). Queda: el texto de Riftcodex pierde saltos de línea (`…)As this…`).
4c. ~~Arranque con 1320 cartas~~ ✅ el seed inserta en lotes de 50 filas por `INSERT` (27 llamadas en lugar de 1320). Medir el tiempo real en el móvil.
4d. **Orientación de la foto en el pHash** (`hashPhoto.ts`, `needsRotation` + `rotate(90)`): verificar el sentido con EXIF real de Vision Camera v5; añadir test si se cambia la lógica.
5. **OCR solo en el marco guía:** `react-native-vision-camera-mlkit` acepta `roi`; limitarlo al rectángulo de `guideFrame` reduce ruido y CPU. Requiere convertir coordenadas de vista a frame (similar a `viewRectToPhoto`).
6. ~~Precios reales~~ ✅ TCGplayer vía TCGCSV (USD). Queda: precios en EUR (Cardmarket no tiene API pública gratuita) y el set RAD (Radiance), que está en TCGCSV pero aún no en Riftcodex.
7. ~~Búsqueda manual~~ ✅ en Inicio (nombre en cualquier orden o código «OGN-012»). Queda: acceso desde el escáner cuando no reconoce la carta, registrando `method = 'manual'`.
8. **Historial de escaneos:** la tabla `scan_history` se rellena pero no se muestra.

### Baja
9. iOS: `eas build -p ios --profile development` (necesita cuenta de Apple Developer para instalar en dispositivo).
10. Exportar/importar colección (CSV/JSON) y copia de seguridad.
11. Tests de componentes con `@testing-library/react-native` (CardSheet, AddToCollectionForm, filtros).
12. CI en GitHub Actions: `npm ci && npm run typecheck && npm run lint && npm test`.
13. Iconos/splash propios (los actuales son los de la plantilla de Expo).
14. Elegir licencia definitiva si se publica (ahora MIT; alternativa AGPL como OpenRift/Binderbase) y decidir si el repo pasa a público.

---

## 5. Decisiones y lecciones aprendidas

- **Catálogo (Riftcodex):** `scripts/import-catalog.mjs` descarga `/cards` (paginado) y `/sets` y reescribe `cards.seed.json` (una carta por línea; sube `catalogVersion` solo si cambia algo; conserva `artPhash` y precios por id). Particularidades de la API:
  - **Registros duplicados**: la API devuelve versiones antiguas de algunas cartas (sin `tcgplayer_id`, a veces con nombre sin campeón). Se descartan si hay una con `tcgplayer_id` para el mismo `riftbound_id` + imagen.
  - **Número de coleccionista** = parte central de `riftbound_id`: `042a` (arte alternativo), `229*` (firmada), `t03`/`r03`/`sp4` (tokens, runas, especiales). Las versiones *Overnumbered* tienen número > total del set.
  - **Sets de promos** (OPP, PR, JDG) reimprimen cartas con el número del set original: su número lleva el set de origen (`OPP-OGN-137`). Las versiones *Metal* comparten `riftbound_id` e imagen con la normal: sufijo `-m` (`OPP-OGN-259-m`).
  - El nombre se guarda sin la etiqueta de variante (`(Signature)`, `(Alternate Art)`, `(Metal)`…).
  - 241 cartas son **bicolor**: `domain` = primero, `domain_secondary` = segundo. El filtro por dominio mira ambos.
- **Migración 002 (reconstruir `cards`)**: SQLite no permite cambiar un `CHECK`. Con `foreign_keys = ON` dentro de la transacción, `DROP TABLE cards` hace un DELETE implícito con cascada: las tablas hijas nuevas deben apuntar a `cards_new` (el RENAME las reescribe). El primer intento, con las hijas apuntando a `cards`, **vaciaba la colección**; lo detectó el test de migración. Para futuras reconstrucciones, seguir el mismo patrón y el mismo test.
- **Tests:** el seed demo vive en `__tests__/fixtures/demo.seed.json`; los tests de repos lo pasan explícitamente a `seedCatalog`. El seed real se valida en su propio `describe`.

- **R8 rompe ML Kit en release (2026-12-08).** Expo SDK 58 activa `android.enableMinifyInReleaseBuilds=true` por defecto. Con R8, al abrir la cámara: `NullPointerException … HybridTextRecognizer.<init>` (ML Kit no encuentra su componente interno de texto). Se desactiva minify y shrink de recursos con `expo-build-properties` en `app.json`. Para diagnosticar otro crash ofuscado: `android/app/build/outputs/mapping/release/mapping.txt` traduce los nombres (`b17` → `com.google.mlkit…zzo`). Si algún día se quiere R8, añadir reglas `-keep` para ML Kit y probarlo en dispositivo.
- **Rutas largas en Windows (build local).** ninja (CMake 3.22 del SDK) no crea carpetas de más de 248 caracteres; reanimated y gesture-handler las superan con codegen. `subst` no sirve (CMake resuelve la ruta real). Solución: compilar desde una ruta corta **y** el config plugin `plugins/withShortCmakeObjectPaths.js` (`-DCMAKE_OBJECT_PATH_MAX=240`, CMake acorta con hash). Ojo: con un valor menor que la longitud de la carpeta de objetos (p.ej. 128) CMake no acorta nada.
- **El escáner tiene su propio error boundary**: si la cámara/OCR fallan al iniciar, se muestra el mensaje con «Reintentar» en la pestaña en lugar de tumbar la app. La cámara se pausa mientras la ficha está abierta.
- **Límite de 45 min en EAS gratuito.** La compilación C++ es el cuello de botella. Las dos primeras builds se cortaron por tiempo. Lo que lo arregló:
  - Perfil `development` solo `arm64-v8a` (`ORG_GRADLE_PROJECT_reactNativeArchitectures` en `eas.json`).
  - Quitar `@shopify/react-native-skia`, `react-native-reanimated` y `@gorhom/bottom-sheet` (no se usaban aún). Bottom sheet propio con `Modal` + `Animated`; pHash con `expo-image-manipulator` + `jpeg-js` en vez de Skia.
  - Resultado: ~12 min. **Antes de añadir una dependencia con `android/CMakeLists.txt`, valorar el coste.** La cola gratuita puede añadir 30–60 min de espera (no cuenta para el límite).
- **`react-native-vision-camera-mlkit` declara `@expo/config-plugins ^57`.** Se fuerza la v58 con `overrides` en `package.json`. `expo-doctor` avisa de que está instalado directamente: es intencionado.
- **Plugin OCR:** `react-native-vision-camera-text-recognition` está abandonado y solo soporta VC v4; usamos `react-native-vision-camera-mlkit` v2.
- **TypeScript 6** no carga tipos globales por defecto: `tsconfig.json` lista `"types": ["jest", "node"]`.
- **expo-router** exporta `DarkTheme`/`Theme`; `@react-navigation/native` no es resoluble directamente.
- **Lint (React Compiler):** prohíbe leer/escribir refs durante el render y `setState` síncrono en efectos. Patrones usados: valores animados con `useState(() => new Animated.Value(...))`, recarga con contador `version`, reinicio de formularios con `key={card.id}`, estado derivado en render (`if (visible && !mounted) setMounted(true)`).
- **Tests de BD** con `node:sqlite` en memoria (`__tests__/helpers/nodeDb.ts`) a través de la interfaz `Db`; los repositorios nunca reciben `SQLiteDatabase` directamente.
- **pHash:** se omiten los factores de normalización de la DCT; es consistente porque catálogo (`scripts/compute-art-phash.mjs`) y app usan la misma `hashCardArt`. No cambiar una sin regenerar los `art_phash`.
- **Precios (TCGCSV, 2026-12-09).** TCGCSV publica cada día los precios de TCGplayer en JSON sin clave: Riftbound es la categoría 89; `/tcgplayer/89/groups`, `/tcgplayer/89/{groupId}/prices`, y `/last-updated.txt`. El `tcgplayer_id` de Riftcodex es el `productId`. Cada producto trae una fila por `subTypeName` (`Normal`/`Foil`); se usa `marketPrice`, si falta `midPrice`, si falta `lowPrice`. Todo en **USD** (la convención anterior de EUR se cambió). `features/prices/tcgcsv.ts` no puede tener imports: Node 26 lo importa directamente desde `scripts/import-prices.mjs`.
- **Tendencias** necesitan dos días de precios: el seed aporta la línea base y la app suma un día cada vez que descarga. Hasta entonces Inicio muestra «Tendencias en camino» y las más valiosas.
- **Pestañas:** el escáner ya no es la ruta `/` sino `/scan`; Inicio es `/`. La cámara solo se activa con la pestaña enfocada.
- **Política de Riot:** herramienta de fans permitida; debe ser gratuita, llevar el aviso legal (README y pie de Colección) y no redistribuir imágenes oficiales en el repo.

---

## 6. Proyectos y fuentes relacionadas

- Riftcodex — API JSON abierta del catálogo de Riftbound.
- OpenRift — gestor de colección (AGPL). Binderbase — escáner genérico de cartas (AGPL).
- No había (a 2026-12) un escáner open source específico de Riftbound consolidado.
