const fs = require('node:fs');
const path = require('node:path');
const { withAppDelegate } = require('expo/config-plugins');

module.exports = config => withAppDelegate(config, config => {
  config.modResults.contents = fs.readFileSync(path.join(__dirname, 'AppDelegate.swift'), 'utf8');
  return config;
});
