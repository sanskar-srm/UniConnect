/**
 * app.json stays the source of truth for the whole config. This file exists for the one value
 * that cannot be a constant: the iOS APNs environment.
 *
 * `aps-environment` has to match the provisioning profile the build is signed with, or the app
 * registers against the wrong APNs environment and every push is silently dropped:
 *   - a local `expo run:ios` / dev-client build is signed with a development profile -> "development"
 *   - any EAS build (internal / ad hoc, TestFlight, App Store) is a distribution build -> "production"
 *
 * The expo-notifications config plugin only fills `aps-environment` in when it is not already set
 * (`withNotificationsIOS`), so setting it here wins without fighting the plugin. EAS builds get
 * APS_ENVIRONMENT=production from eas.json's `base` profile; a dev-client profile added later must
 * set it back to "development".
 */
module.exports = ({ config }) => ({
  ...config,
  ios: {
    ...config.ios,
    entitlements: {
      ...config.ios?.entitlements,
      'aps-environment': process.env.APS_ENVIRONMENT === 'production' ? 'production' : 'development',
    },
  },
});
