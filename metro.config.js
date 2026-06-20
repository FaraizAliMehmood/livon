const { getDefaultConfig } = require('@react-native/metro-config');

const config = getDefaultConfig(__dirname);

if (!config.resolver.assetExts.includes('svga')) {
  config.resolver.assetExts.push('svga');
}

module.exports = config;
