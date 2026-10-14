const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

/**
 * Android: the image shown on local notifications (the welcome notification - lib/push.ts).
 * expo-notifications reads it from the `expo.modules.notifications.large_notification_icon`
 * meta-data, which its own config plugin cannot set yet, so this copies the image into
 * res/drawable and adds that entry. Pushes from the server are not affected.
 */
const META_DATA_KEY = 'expo.modules.notifications.large_notification_icon';
const RESOURCE_NAME = 'notification_large_icon';

function withNotificationLargeIcon(config, { image }) {
  config = withDangerousMod(config, [
    'android',
    async (config) => {
      const drawable = path.join(config.modRequest.platformProjectRoot, 'app/src/main/res/drawable');
      fs.mkdirSync(drawable, { recursive: true });
      fs.copyFileSync(
        path.resolve(config.modRequest.projectRoot, image),
        path.join(drawable, `${RESOURCE_NAME}${path.extname(image)}`),
      );
      return config;
    },
  ]);

  return withAndroidManifest(config, (config) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      application,
      META_DATA_KEY,
      `@drawable/${RESOURCE_NAME}`,
      'resource',
    );
    return config;
  });
}

module.exports = withNotificationLargeIcon;
