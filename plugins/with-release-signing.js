// Signs release builds with Crada's own keystore. Paths and passwords come from env at build time
// (CRADA_KEYSTORE, CRADA_KEY_ALIAS, CRADA_KEYSTORE_PASSWORD), never from the repo.
const { withAppBuildGradle } = require('expo/config-plugins')

module.exports = (config) =>
  withAppBuildGradle(config, (c) => {
    let g = c.modResults.contents
    if (g.includes('signingConfigs.crada')) return c
    g = g.replace(
      /signingConfigs \{\n(\s+)debug \{/,
      `signingConfigs {
$1crada {
$1    storeFile System.getenv('CRADA_KEYSTORE') ? file(System.getenv('CRADA_KEYSTORE')) : null
$1    storePassword System.getenv('CRADA_KEYSTORE_PASSWORD')
$1    keyAlias System.getenv('CRADA_KEY_ALIAS')
$1    keyPassword System.getenv('CRADA_KEY_PASSWORD') ?: System.getenv('CRADA_KEYSTORE_PASSWORD')
$1}
$1debug {`,
    )
    g = g.replace(
      /(release \{\n(?:.*\n){0,3}?\s+)signingConfig signingConfigs\.debug/,
      "$1signingConfig System.getenv('CRADA_KEYSTORE') ? signingConfigs.crada : signingConfigs.debug",
    )
    c.modResults.contents = g
    return c
  })
