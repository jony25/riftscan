// Config plugin: limita la longitud de las rutas de objetos C++ que genera CMake.
//
// En Windows, ninja no puede crear carpetas de más de 248 caracteres y las de
// codegen de react-native-gesture-handler / reanimated las superan. Con
// CMAKE_OBJECT_PATH_MAX, CMake sustituye la parte larga por un hash. En Linux/macOS
// (EAS) no cambia nada visible.
const { withAppBuildGradle } = require('@expo/config-plugins');

const MARKER = '-DCMAKE_OBJECT_PATH_MAX=';
const OBJECT_PATH_MAX = 240;

module.exports = function withShortCmakeObjectPaths(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withShortCmakeObjectPaths: solo soporta android/app/build.gradle en Groovy');
    }
    const contents = cfg.modResults.contents;
    if (contents.includes(MARKER)) return cfg;
    const anchor = /defaultConfig\s*\{/;
    if (!anchor.test(contents)) {
      throw new Error('withShortCmakeObjectPaths: no se encontró defaultConfig en app/build.gradle');
    }
    cfg.modResults.contents = contents.replace(
      anchor,
      (m) =>
        `${m}\n        externalNativeBuild {\n            cmake {\n                arguments "${MARKER}${OBJECT_PATH_MAX}"\n            }\n        }`,
    );
    return cfg;
  });
};
