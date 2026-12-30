// Expo's default Metro config, plus .riv so Rive character files can be bundled with require().
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('riv');

// expo-secure-store does nothing on web; swap in a dev-only browser stand-in.
config.resolver.resolveRequest = (context, moduleName, platform) =>
  platform === 'web' && moduleName === 'expo-secure-store'
    ? { type: 'sourceFile', filePath: require('path').join(__dirname, 'utils/secureStore.web-dev.ts') }
    : context.resolveRequest(context, moduleName, platform);

module.exports = config;
