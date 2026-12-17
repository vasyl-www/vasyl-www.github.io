/* Обірвана відповідь ШІ: адаптери повертають cut, чат показує позначку й «Продовжити»; ліміт чату збільшено. */
const assert = require('assert'), { chromium } = require('playwright'), { create } = require('../tools/serve.js');
(async () => {
  const srv = create(); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 420, height: 900 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.goto(base); await p.waitForSelector('#nav button');
  await p.evaluate(() => { window.__n = 0; window.__max = []; ORD.aiG = (sys, msgs, max) => { window.__max.push(max); window.__n++; return Promise.resolve({ text: window.__n === 1 ? 'Lære er om навичку, а studere про' : 'Ferdig.', cut: window.__n === 1, gen: { provider: 'x', model: 'm', tier: 'free' } }); }; ORD.openAsk(); document.querySelector('.aipop').hidden = false; });
  await p.fill('#aiq', 'lære чи studere?'); await p.press('#aiq', 'Enter');
  await p.waitForSelector('[data-cont]');
  assert.ok((await p.evaluate(() => window.__max[0])) >= 1200, 'ліміт токенів чату збільшено');
  await p.click('[data-cont]'); await p.waitForFunction(() => window.__n === 2);
  assert.strictEqual(await p.locator('[data-cont]').count(), 0, 'після продовження позначки немає');
  assert.deepStrictEqual(errs, []); await b.close(); srv.close(); console.log('cut OK');
})().catch(e => { console.error(e); process.exit(1); });
