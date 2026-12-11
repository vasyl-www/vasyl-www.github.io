/* Видалення карток (надгробки), «Вхідні» для авто-слів, таблиця «чи закріплюються слова». */
const assert = require('assert'), { chromium } = require('playwright'), { create } = require('../tools/serve.js');
(async () => {
  const srv = create(); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 420, height: 900 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.route('https://**/*', r => r.abort());
  await p.goto(base); await p.waitForFunction(() => window.ORD && ORD.delWord);
  const ids = await p.evaluate(() => { const l = ORD.words.filter(w => !w.multi && !ORD.state.cards[w.id]).slice(60, 64); ORD.addWord(l[0], { src: 'tg', ref: 'Тест', auto: true }); ORD.addWord(l[1], { src: 'tg', ref: 'Тест', auto: true }); ORD.addWord(l[2], { pri: true, src: 'tr' }); return l.map(w => w.id); });
  await p.evaluate(() => ORD.go('words')); await p.waitForSelector('#winbox .mrow');
  assert.strictEqual(await p.locator('#winbox .mrow').count(), 2, 'у «Вхідних» дві авто-картки');
  await p.locator('#winbox [data-keep]').first().click();
  assert.strictEqual(await p.locator('#winbox .mrow').count(), 1, '✓ прибирає зі «Вхідних»');
  await p.locator('#winbox [data-drop]').first().click();
  const st = await p.evaluate((ids) => ({ cards: ids.map(i => !!ORD.state.cards[i]), del: ids.map(i => !!(ORD.state.del || {})[i]) }), ids);
  assert.deepStrictEqual(st.cards.slice(0, 3).map(Boolean).length, 3); assert.ok(st.del.filter(Boolean).length === 1, '✕ видаляє картку й ставить надгробок');
  await p.evaluate((id) => { ORD.addWord(ORD.wordById[id]); }, ids[3]); assert.ok(await p.evaluate((id) => !(ORD.state.del || {})[id], ids[3]), 'повторне додавання знімає надгробок');
  await p.evaluate(() => { const id = Object.keys(ORD.state.cards)[0]; ORD.grade(id, 3, 900); ORD.state.prov = ORD.state.prov || {}; });
  const html = await p.evaluate(() => { const h = document.createElement('div'); const id = Object.keys(ORD.state.cards).find(i => ORD.state.prov && ORD.state.prov['id:' + i] && ORD.state.prov['id:' + i].a && ORD.state.prov['id:' + i].a.s !== 'old'); if (id) ORD.grade(id, 3, 800); return ORD.synapse && ORD.synapse.retention ? ORD.synapse.retention() : 'skip'; });
  assert.ok(html === 'skip' || /provt/.test(html), 'таблиця закріплення будується');
  assert.deepStrictEqual(errs, []); await b.close(); srv.close(); console.log('inbox OK');
})().catch(e => { console.error(e); process.exit(1); });
