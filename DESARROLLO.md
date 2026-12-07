# Estado del desarrollo y próximos pasos

Documento de traspaso para retomar el proyecto (en otro PC, otra persona u otra sesión de Claude Code).
Las reglas de arquitectura y convenciones están en [CLAUDE.md](CLAUDE.md); la instalación y compilación, en [README.md](README.md).
Este archivo cuenta **dónde estamos, qué falta y qué hemos aprendido**. Mantenlo al día al cerrar cada bloque de trabajo.

_Última actualización: 2026-12-07._

---

## 1. Dónde estamos

MVP completo en código. **Aún no se ha probado en un móvil real.**

| Área | Estado |
|---|---|
| Proyecto Expo SDK 58 / RN 0.88 / TS strict, rutas con expo-router | ✅ |
| SQLite: migración `001_init`, seed de 14 cartas ficticias (AWK, SHF), repositorios | ✅ con tests |
| Parser OCR, matcher (código/nombre), estabilizador 3 de 5 | ✅ con tests |
| pHash (DCT, Hamming, recorte de ilustración), geometría del marco guía | ✅ con tests |
| Pantalla Escáner: OCR en vivo (frame output), captura manual, respaldo pHash automático | ✅ sin probar en dispositivo |
| Bottom sheet de ficha + «+ Añadir a colección» + «¿Es esta carta?» | ✅ sin probar en dispositivo |
| Colección: cuadrícula/lista, buscador, filtros set/rareza/dominio, orden, valor total | ✅ sin probar en dispositivo |
| Ficha completa `card/[id]` (editar/quitar copias) | ✅ sin probar en dispositivo |
| Catálogo real, precios reales, imágenes | ❌ (seed demo) |
| iOS | ❌ nunca compilado |

Verificación actual: `npm test` (35 tests), `npm run typecheck`, `npm run lint` y `npx expo export --platform android` pasan limpios.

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

Con Claude Code: abre la carpeta clonada; `CLAUDE.md` se carga solo. Pídele que lea este archivo para ponerse al día.

---

## 3. Siguiente paso inmediato: prueba en dispositivo

Checklist (anotar resultados aquí o en issues):

- [ ] La app arranca, pide permiso de cámara y muestra la previsualización.
- [ ] El marco guía queda centrado y proporcionado (63×88) en el área de la pestaña.
- [ ] **OCR en vivo:** con `AWK · 007/120` en papel o en otra pantalla, la barra de progreso avanza y se abre la ficha de *Cinderborn Warlord*. Si no detecta nada, revisar `outputOrientation: 'portrait'` en `ScannerScreen.tsx` (probar sin la opción o con otra orientación) y loguear `result.text`.
- [ ] **Por nombre:** `Tidewhisper Sage` → AWK-014.
- [ ] **Confianza baja:** `Cinderborn Warlord` sin código → debería preguntar «¿Es esta carta?» (dos cartas comparten nombre: AWK-007 y SHF-100a).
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
2. **Catálogo real.** Importar desde [Riftcodex](https://riftcodex.com) (API JSON gratuita, sin clave) u otra fuente abierta (`riftbound-tcg-data`, dataset de Hugging Face).
   - Escribir `scripts/import-catalog.mjs` que genere `cards.seed.json` con el mismo formato (validado por `parseSeedFile`) y suba `catalogVersion`.
   - Mapear tipos, dominios y rarezas a los enums de `src/types/domain.ts`. Si la fuente tiene valores nuevos (p.ej. otra rareza), añadir **migración 002** que amplíe los `CHECK` (no editar la 001).
   - Usar `imageUrl` remota; **no** subir imágenes de cartas al repo (política de Riot).
   - Comprobar el formato real del código impreso en las cartas y ajustar `CODE_RE` en `parseCardText.ts` si difiere de `SET · 000/000`.
3. **`art_phash` del catálogo real:** descargar imágenes a una carpeta local (fuera del repo) y ejecutar `npm run phash:catalog -- <carpeta> --write`. Calibrar `ART_REGION` en `phash/phash.ts` con cartas reales y validar la distancia ≤ 10 con fotos de foils.

### Media
4. **Orientación de la foto en el pHash** (`hashPhoto.ts`, `needsRotation` + `rotate(90)`): verificar el sentido con EXIF real de Vision Camera v5; añadir test si se cambia la lógica.
5. **OCR solo en el marco guía:** `react-native-vision-camera-mlkit` acepta `roi`; limitarlo al rectángulo de `guideFrame` reduce ruido y CPU. Requiere convertir coordenadas de vista a frame (similar a `viewRectToPhoto`).
6. **Precios reales:** fuente de precios (Cardmarket/TCGplayer u otra) con actualización periódica; guardar en `price_*_cents` + `price_updated_at`. Valorar si requiere red (romper offline-first solo para refrescar precios).
7. **Búsqueda manual** de cartas (cuando el escáner falla): `searchCardsByName` ya existe en el repo; falta la UI (p.ej. botón «Buscar» en el escáner que abra una lista y registre `method = 'manual'`).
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
- **Política de Riot:** herramienta de fans permitida; debe ser gratuita, llevar el aviso legal (README y pie de Colección) y no redistribuir imágenes oficiales en el repo.

---

## 6. Proyectos y fuentes relacionadas

- Riftcodex — API JSON abierta del catálogo de Riftbound.
- OpenRift — gestor de colección (AGPL). Binderbase — escáner genérico de cartas (AGPL).
- No había (a 2026-12) un escáner open source específico de Riftbound consolidado.
