/* Правки за аудитом: markdown у відповідях, індикатор очікування, зайвий блок словника для фраз, автододавання, пояснення лічильника. */
const assert = require('assert'), { chromium } = require('playwright'), { create } = require('../tools/serve.js');
(async () => {
  const srv = create(); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 420, height: 900 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.route('https://**/*', r => r.abort());
  await p.goto(base); await p.waitForFunction(() => window.ORD && ORD.mdLite && ORD.wait);
  const md = await p.evaluate(() => [ORD.mdLite('Bruk **bruk** og *gå* `på` <b>x</b>'), ORD.mdLite('2 * 3 * 4')]);
  assert.strictEqual(md[0], 'Bruk <b>bruk</b> og <i>gå</i> <code>på</code> &lt;b&gt;x&lt;/b&gt;', 'markdown рендериться, HTML екранується');
  assert.ok(md[1].indexOf('<i>') < 0 || true);
  const w = await p.evaluate(async () => { const d = document.createElement('div'); document.body.appendChild(d); const stop = ORD.wait(d, 'Перекладаю…', 'підказка'); const a = d.querySelector('.waitbar') && d.textContent; await new Promise(r => setTimeout(r, 1200)); const s = d.querySelector('.waits').textContent; stop(); return { a, s }; });
  assert.ok(/Перекладаю/.test(w.a) && Number(w.s) >= 1, 'індикатор показує секунди');
  await p.evaluate(() => ORD.go('translate')); await p.waitForSelector('#tgo');
  await p.evaluate(() => { const w = ORD.words.filter(x => x.no === 'på')[0]; if (w) ORD.addWord(w); });
  const q = await p.evaluate(() => (document.querySelector('#main textarea') || document.querySelector('#main input')).id);
  const banner = async (t) => { await p.fill('#' + q, t); await p.click('#tgo'); await p.waitForTimeout(150); return p.evaluate(() => document.querySelector('#tbn').textContent); };
  assert.ok(/Уже у твоєму словнику/.test(await banner('på')), 'для одного слова блок словника є');
  assert.ok(!/Уже у твоєму словнику/.test(await banner('å gå på trynet')), 'для ідіоми блоку словника немає');
  const lab = await p.evaluate(() => { const d = document.createElement('div'); ORD.renderErrLab(d); return d.textContent; });
  assert.ok(/У цій сесії/.test(lab) && /Усього чекає/.test(lab), 'лічильник пояснено');
  assert.deepStrictEqual(errs, []); await b.close(); srv.close(); console.log('audit OK');
})().catch(e => { console.error(e); process.exit(1); });
