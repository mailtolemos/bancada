const { withDangerousMod } = require('expo/config-plugins');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

module.exports = config => withDangerousMod(config, ['ios', async config => {
  const script = path.join(config.modRequest.projectRoot, 'native/Favourites/integrate.rb');
  execFileSync('ruby', [script], { stdio: 'inherit' });
  return config;
}]);
