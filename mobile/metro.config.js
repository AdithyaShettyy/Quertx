// metro.config.js - Custom Metro configuration for web compatibility
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Don't prioritize web.js extensions - let Metro handle platform resolution automatically
// The default resolver will use .web.js only when building for web
// config.resolver.sourceExts already handles this correctly by default

module.exports = config;
