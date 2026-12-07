/* Автословник з перекладу (без карток) і пріоритет карток, які користувач додав сам. */
const assert = require('assert'), { chromium } = require('playwright'), { create } = require('../tools/serve.js');
(async () => {
  const srv = create(); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 420, height: 900 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.route('https://**/*', r => r.abort());
  await p.goto(base); await p.waitForFunction(() => window.ORD && ORD.dictFromTr);
  const r1 = await p.evaluate(() => {
    const loc = ORD.words.filter(w => !w.multi && w.no.length > 4 && !ORD.state.cards[w.id]).slice(0, 3); window.__loc = loc.map(w => w.id);
    const item = ORD.trRecord(loc.map(w => w.no).join(' '), { src: 'no', translation: 'тест', literal: '', note: '', idioms: [], words: loc.map(w => w.no), entry: null });
    return { ad: item.ad, cards: loc.map(w => !!ORD.state.cards[w.id]), seen: loc.map(w => !!ORD.state.seenW[w.id]), known: ORD.textgen.knownList().list };
  });
  assert.ok(r1.ad >= 1 && r1.cards.every(c => !c) && r1.seen.every(Boolean), 'слова з перекладу в словнику без карток');
  assert.ok(r1.known.length >= 1, 'автослова враховуються при генерації текстів');
  await p.evaluate(() => { ORD.state.settings.autoDict = false; const w = ORD.words.filter(w => !w.multi && !ORD.state.seenW[w.id] && !ORD.state.cards[w.id])[0]; window.__off = w.id; ORD.trRecord(w.no, { src: 'no', translation: 'x', literal: '', note: '', idioms: [], words: [w.no], entry: null }); });
  assert.strictEqual(await p.evaluate(() => !!ORD.state.seenW[window.__off]), false, 'вимкнений автословник нічого не додає');
  const pri = await p.evaluate(() => {
    ORD.state.settings.autoDict = true; const a = ORD.wordById[window.__loc[1]]; ORD.addWord(a, { pri: true });
    ORD.words.filter(w => !w.multi && !ORD.state.cards[w.id]).slice(40, 46).forEach(w => ORD.addWord(w));
    const el = document.createElement('div'); document.body.appendChild(el); ORD.startSession(el, {}); return { first: ORD.currentWord() && ORD.currentWord().id, want: a.id, pri: !!ORD.state.cards[a.id].pri };
  });
  assert.ok(pri.pri && pri.first === pri.want, 'додане вручну слово першим у повторенні');
  const cl = await p.evaluate(() => { const id = window.__loc[1]; ORD.grade(id, 3, 1000); return !!ORD.state.cards[id].pri; });
  assert.strictEqual(cl, false, 'після вдалого повторення пріоритет знімається');
  assert.deepStrictEqual(errs, []); await b.close(); srv.close(); console.log('dict OK');
})().catch(e => { console.error(e); process.exit(1); });
