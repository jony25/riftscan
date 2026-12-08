// Config plugin: limits the length of the C++ object paths CMake generates.
//
// On Windows, ninja can't create folders longer than 248 characters, and the
// codegen folders of react-native-gesture-handler / reanimated exceed it. With
// CMAKE_OBJECT_PATH_MAX, CMake replaces the long part with a hash. On Linux/macOS
// (EAS) nothing visible changes.
const { withAppBuildGradle } = require('@expo/config-plugins');

const MARKER = '-DCMAKE_OBJECT_PATH_MAX=';
const OBJECT_PATH_MAX = 240;

module.exports = function withShortCmakeObjectPaths(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language !== 'groovy') {
      throw new Error('withShortCmakeObjectPaths: only supports a Groovy android/app/build.gradle');
    }
    const contents = cfg.modResults.contents;
    if (contents.includes(MARKER)) return cfg;
    const anchor = /defaultConfig\s*\{/;
    if (!anchor.test(contents)) {
      throw new Error('withShortCmakeObjectPaths: defaultConfig not found in app/build.gradle');
    }
    cfg.modResults.contents = contents.replace(
      anchor,
      (m) =>
        `${m}\n        externalNativeBuild {\n            cmake {\n                arguments "${MARKER}${OBJECT_PATH_MAX}"\n            }\n        }`,
    );
    return cfg;
  });
};
