/* «Розпакуй дієслово»: сценарій без ШІ, стадії вправ, табу у фіналі, нові картки з джерелом dc, відсів поганих відповідей ШІ. */
const assert = require('assert'), { chromium } = require('playwright'), { create } = require('../tools/serve.js');
(async () => {
  const srv = create(); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 420, height: 900 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.route('https://**/*', r => r.abort());
  await p.goto(base); await p.waitForFunction(() => window.ORD && ORD.unpack);
  /* 1. чистильник відповіді ШІ */
  const cl = await p.evaluate(() => {
    const cr = ORD.unpack.LAZY[0], mk = (ph, ds) => ({ title: 'T', boring: 'I går lagde jeg middag.', ingredients: [{ art: 'en', no: 'laks', uk: 'лосось' }], upgraded: 'x', steps: [1, 2, 3].map(i => ({ hint: 'h' + i, lex: { inf: 'å steke', uk: 'смажити', past: 'stekte' }, phrase: ph, distractors: ds })) });
    const res = {}; try { ORD.unpack.clean(mk('lagde laksen', ['kokte laksen', 'skrelte laksen']), cr); res.taboo = 'accepted'; } catch (e) { res.taboo = 'rejected'; }
    try { ORD.unpack.clean(mk('stekte laksen', ['kokte laksen']), cr); res.few = 'accepted'; } catch (e) { res.few = 'rejected'; }
    res.ok = !!ORD.unpack.clean(mk('stekte laksen', ['kokte laksen', 'skrelte laksen']), cr).steps.length; return res;
  });
  assert.deepStrictEqual(cl, { taboo: 'rejected', few: 'rejected', ok: true }, 'відсів табу, мало дистракторів');
  const pj = await p.evaluate(() => ['```json\n{"a":["x","y"],"b":1,}\n```', '{"d":["kokte laksen"\n"skrelte laksen"],"n":2}', '{"steps":[{"h":"a","d":["x","y"]},{"h":"b","d":["z"'].map(s => { try { return JSON.stringify(ORD.parseJson(s)); } catch (e) { return 'FAIL'; } }));
  assert.deepStrictEqual(pj, ['{"a":["x","y"],"b":1}', '{"d":["kokte laksen","skrelte laksen"],"n":2}', '{"steps":[{"h":"a","d":["x","y"]},{"h":"b","d":["z"]}]}'], 'лагодження зламаного JSON від ШІ');
  /* 2. вправа з вбудованим сценарієм */
  await p.evaluate(() => ORD.go('unpack')); await p.waitForSelector('#upb'); await p.click('#upb'); await p.waitForSelector('#upx .panel');
  for (let i = 0; i < 3; i++) {
    await p.waitForSelector('#upa'); const info = await p.evaluate(() => { const R = ORD.unpack.cur(); return { ph: R.sc.steps[R.i].phrase, past: R.sc.steps[R.i].lex.past }; });
    if (await p.$('#upa .opt')) { await p.evaluate(ph => [...document.querySelectorAll('#upa .opt')].find(e => e.textContent === ph).click(), info.ph); }
    else if (await p.$('#upp .chip')) { for (const w of info.ph.split(' ')) { await p.evaluate(w => [...document.querySelectorAll('#upp .chip')].find(e => e.textContent === w).click(), w); } await p.click('#upk'); }
    else { const cloze = await p.evaluate(() => !!document.querySelector('#upa .big')); await p.fill('#upi', cloze ? info.past : info.ph); await p.click('#upk'); }
    await p.waitForSelector('#upm .btn'); await p.click('#upm .btn');
  }
  await p.waitForSelector('#upw');
  const cards = await p.evaluate(() => ({ v: Object.keys(ORD.state.cards).filter(k => k.indexOf('dc:v:') === 0).length, n: Object.keys(ORD.state.cards).filter(k => k.indexOf('dc:n:') === 0).length, ph: Object.keys(ORD.state.cards).filter(k => k.indexOf('dc:p:') === 0).length, prov: ORD.state.prov['id:' + Object.keys(ORD.state.cards).find(k => k.indexOf('dc:v:') === 0)], keys: Object.keys(ORD.state.prov || {}).slice(0, 4) }));
  assert.ok(cards.v === 3 && cards.n === 3 && cards.ph === 3, 'у картках дієслова, предмети й фрази: ' + JSON.stringify(cards)); assert.ok(cards.prov && cards.prov.a.s === 'dc', 'джерело походження dc');
  /* 3. фінал: табу → відмова, без табу → прийнято */
  await p.fill('#upw', 'I går lagde jeg middag, skrelte gulrøtter.'); await p.click('#upk'); assert.ok(/Табу/.test(await p.textContent('#upm')), 'табу-форма відхилена');
  assert.ok(await p.evaluate(() => ORD.state.unpack.tab.lage === 1), 'порушення табу пораховано');
  await p.fill('#upw', 'I går skrelte jeg gulrøtter og stekte laksen.'); await p.click('#upk'); assert.ok(/Без табу/.test(await p.textContent('#upm')), 'правильне речення прийнято');
  await p.evaluate(() => document.querySelector('#upm .btn').click()); assert.ok(await p.evaluate(() => ORD.state.myStories.some(s => /dcs_/.test(s.id))), 'збережено як текст');
  assert.deepStrictEqual(errs, []); await b.close(); srv.close(); console.log('unpack OK');
})().catch(e => { console.error(e); process.exit(1); });
