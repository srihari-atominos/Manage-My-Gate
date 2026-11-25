const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Expo Config Plugin to ensure non-essential hardware features
 * (portrait orientation and wifi) are marked as required="false"
 * so Google Play does not restrict app availability.
 */
module.exports = function withHardwareFeatures(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;
    if (!manifest['uses-feature']) {
      manifest['uses-feature'] = [];
    }

    const featuresToAdd = [
      'android.hardware.screen.portrait',
      'android.hardware.wifi',
    ];

    for (const name of featuresToAdd) {
      const existing = manifest['uses-feature'].find(
        (f) => f.$ && f.$['android:name'] === name
      );
      if (existing) {
        existing.$['android:required'] = 'false';
      } else {
        manifest['uses-feature'].push({
          $: {
            'android:name': name,
            'android:required': 'false',
          },
        });
      }
    }

    return config;
  });
};
