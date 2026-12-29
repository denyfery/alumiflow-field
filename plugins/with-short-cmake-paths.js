const { withAppBuildGradle } = require('@expo/config-plugins');

module.exports = function withShortCmakePaths(config) {
  return withAppBuildGradle(config, config => {
    const marker = '    defaultConfig {';
    if (!config.modResults.contents.includes('CMAKE_OBJECT_PATH_MAX')) {
      config.modResults.contents = config.modResults.contents.replace(marker,
        marker + '\n        externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=248" } }');
    }
    if (!config.modResults.contents.includes('buildStagingDirectory')) {
      config.modResults.contents = config.modResults.contents.replace('android {',
        "android {\n    externalNativeBuild { cmake { buildStagingDirectory new File(rootProject.projectDir.parentFile, '.cxx') } }");
    }
    return config;
  });
};
