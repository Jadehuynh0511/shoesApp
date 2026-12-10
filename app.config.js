const base = require("./app.json").expo;

const facebookAppId = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID;
const facebookClientToken = process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN;
const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
const googleIosScheme = googleIosClientId?.endsWith(".apps.googleusercontent.com")
  ? `com.googleusercontent.apps.${googleIosClientId.slice(0, -".apps.googleusercontent.com".length)}`
  : null;

module.exports = {
  expo: {
    ...base,
    scheme: "shoesapp",
    ios: { ...base.ios, bundleIdentifier: "com.shoesapp.mobile" },
    android: { ...base.android, package: "com.shoesapp.mobile" },
    plugins: [
      ...base.plugins,
      ...(googleIosScheme ? [[
        "react-native-nitro-google-signin",
        { iosUrlScheme: googleIosScheme }
      ]] : []),
      ...(process.platform === "win32" ? [[
        "expo-build-properties",
        { android: { cmakeVersion: "3.31.6" } }
      ]] : []),
      ...(facebookAppId && facebookClientToken ? [[
        "react-native-fbsdk-next",
        {
          appID: facebookAppId,
          clientToken: facebookClientToken,
          displayName: base.name,
          scheme: `fb${facebookAppId}`,
          advertiserIDCollectionEnabled: false,
          autoLogAppEventsEnabled: false
        }
      ]] : [])
    ]
  }
};
