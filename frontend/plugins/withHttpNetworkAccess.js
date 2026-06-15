const { AndroidConfig, withAndroidManifest, withInfoPlist } = require('expo/config-plugins');

function withAndroidCleartextTraffic(config) {
  return withAndroidManifest(config, (config) => {
    const mainApplication = AndroidConfig.Manifest.getMainApplicationOrThrow(
      config.modResults
    );

    mainApplication.$['android:usesCleartextTraffic'] = 'true';
    return config;
  });
}

function withIosHttpLoads(config) {
  return withInfoPlist(config, (config) => {
    config.modResults.NSAppTransportSecurity = {
      ...(config.modResults.NSAppTransportSecurity || {}),
      NSAllowsArbitraryLoads: true,
    };

    return config;
  });
}

module.exports = function withHttpNetworkAccess(config) {
  config = withAndroidCleartextTraffic(config);
  config = withIosHttpLoads(config);
  return config;
};
