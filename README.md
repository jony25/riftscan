# RiftScan

Escáner de cartas de **Riftbound** para Android/iOS: apunta con la cámara, reconoce la carta sin conexión, muestra su ficha y precio estimado y la añade a tu colección.

> Proyecto de fans, gratuito y sin ánimo de lucro. Ver [Aviso legal](#aviso-legal).

## Funciones

- **Inicio**: busca cualquier carta por nombre (palabras en cualquier orden) o código (`OGN-012`), mira sus precios y añádela a tu colección con «+». Muestra el valor de tu colección, las cartas que más **suben y bajan** de precio y las más valiosas.
- **Escáner** a pantalla completa con marco guía en proporción de carta (63 × 88 mm).
  - OCR en vivo (ML Kit, en el móvil) del código de coleccionista (`AWK · 007/120`) o del nombre.
  - Estabilizador: confirma cuando la misma carta aparece en 3 de las últimas 5 lecturas → vibración y ficha.
  - Respaldo por **pHash** de la ilustración para foils y reflejos (si el catálogo tiene `art_phash`).
  - Confianza baja → «¿Es esta carta?» con las 3 candidatas más probables.
- **Ficha** en bottom sheet: imagen, datos, reglas, precio normal/foil y **+ Añadir a colección** (cantidad, estado NM–DMG, foil/normal).
- **Colección** en cuadrícula o lista, con buscador, filtros por set, rareza y dominio, orden y **valor total**.
- **Precios de TCGplayer** (USD, precio de mercado) vía [TCGCSV](https://tcgcsv.com): el catálogo trae una línea base y la app descarga los precios del día cuando hay conexión (tira hacia abajo en Inicio para forzarlo). La ficha muestra la evolución del precio.
- Todo offline salvo la descarga de precios: SQLite local. Incluye el **catálogo real** de Riftbound (1320 cartas, importado de [Riftcodex](https://riftcodex.com)); las imágenes se cargan desde los servidores de Riot.

## Stack

React Native 0.88 + Expo SDK 58 (TypeScript, expo-router) · react-native-vision-camera v5 · ML Kit (react-native-vision-camera-mlkit) · expo-sqlite · jpeg-js. Detalles y decisiones en [CLAUDE.md](CLAUDE.md); estado y próximos pasos en [DESARROLLO.md](DESARROLLO.md).

Necesita un **Development Build** (no funciona en Expo Go).

## Compilar en tu PC (Android, Windows)

Requisitos (una vez):

1. **Node.js** ≥ 22 (`winget install OpenJS.NodeJS`).
2. **Android Studio** (`winget install Google.AndroidStudio`). Al abrirlo, en *SDK Manager* instala:
   *Android SDK Platform* (la última), *Android SDK Build-Tools*, *NDK (Side by side)* y *CMake*.
3. **JDK 17**: Android Studio trae uno (*jbr*). Configura las variables de entorno:
   ```powershell
   setx JAVA_HOME "C:\Program Files\Android\Android Studio\jbr"
   setx ANDROID_HOME "$env:LOCALAPPDATA\Android\Sdk"
   ```
   y añade `%ANDROID_HOME%\platform-tools` al `PATH`. Cierra y abre la terminal.
4. En el móvil: *Opciones de desarrollador* → **Depuración USB**. Conéctalo y comprueba con `adb devices`.

Compilar e instalar:

```powershell
npm install
npx expo run:android
```

La primera compilación tarda (C++ de Vision Camera, ML Kit, Nitro…); las siguientes son incrementales. `run:android` compila solo la arquitectura del móvil conectado.

Después, para desarrollar, basta con:

```powershell
npm start
```

y abrir la app en el móvil (misma Wi-Fi). Los cambios de JS/TS se recargan al momento; solo hay que recompilar si cambian dependencias nativas o `app.json`.

### Alternativa: EAS Build (nube)

```powershell
npx eas-cli build --profile development --platform android
```

En el plan gratuito las builds se cortan a los 45 min; el perfil `development` compila solo `arm64-v8a` para caber. iOS solo se puede compilar así desde Windows.

## Probar el escáner

Apunta la cámara a una carta física de Riftbound (o a una foto en otra pantalla). Sin cartas a mano, sirve un texto escrito con el código, por ejemplo:

| Texto | Carta |
|---|---|
| `UNL · 121/219` | Bewitching Spirit |
| `UNL · 229*/219` | Vi - Piltover Enforcer (firmada) |
| `Bewitching Spirit` | por nombre |

## Desarrollo

```powershell
npm test            # jest (parser, pHash, geometría, matcher, repositorios SQLite)
npm run typecheck   # tsc --noEmit
npm run lint        # expo lint
```

- **Actualizar el catálogo** (sets nuevos, erratas): `npm run catalog:import` (o `-- --dry-run` para ver los cambios). Regenera `src/db/seed/cards.seed.json` desde Riftcodex y sube `catalogVersion`; la app lo aplica al arrancar sin tocar la colección. No incluyas imágenes de cartas en el repositorio: se usa `imageUrl`.
- **Actualizar los precios del catálogo**: `npm run prices:import` (o `-- --dry-run`). Descarga los precios de TCGplayer desde TCGCSV y sube `catalogVersion`; la app ya descarga los del día por su cuenta, esto solo renueva la línea base.
- Para el respaldo pHash: `npm run phash:catalog -- <carpeta-con-jpg> --write` (imágenes `OGN-007.jpg` de la carta completa, fuera del repo).

## Aviso legal

RiftScan isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

Datos de cartas: [Riftcodex](https://riftcodex.com). Precios: TCGplayer vía [TCGCSV](https://tcgcsv.com); son estimaciones orientativas en USD.

## Licencia

[MIT](LICENSE)
