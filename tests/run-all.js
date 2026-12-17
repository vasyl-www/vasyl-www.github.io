/* Запускає всі тести: node tests/run-all.js (потрібен Playwright із Chromium: npx playwright install chromium) */
const { spawnSync } = require('child_process'), path = require('path');
let bad = 0;
['srs', 'app', 'web', 'translator', 'forum', 'ui', 'sync', 'feed', 'poems', 'errors', 'mind', 'rewards', 'phrases', 'chat', 'api', 'tele', 'sounds', 'vsrs', 'gtts', 'mnemo', 'diary', 'textgen', 'shake', 'dict', 'prov', 'unpack', 'unit', 'inbox', 'audit', 'cut'].forEach((n) => { const r = spawnSync('node', [path.join(__dirname, n + '.test.js')], { stdio: 'inherit' }); if (r.status !== 0) bad++; });
process.exit(bad ? 1 : 0);
