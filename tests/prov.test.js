/* Облік походження слів: звідки слово потрапило у словник (переклад, читалка, згенерований текст) і статистика на «Сьогодні». */
const assert = require('assert'), { chromium } = require('playwright'), { create } = require('../tools/serve.js');
(async () => {
  const srv = create(); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 420, height: 900 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.stack.split('\n').slice(0,3).join('|'))); await p.route('https://**/*', r => r.abort());
  await p.goto(base); await p.waitForFunction(() => window.ORD && ORD.prov);
  const ws = await p.evaluate(() => { const l = ORD.words.filter(w => !w.multi && w.no.length > 4 && /^[a-zæøå]+$/.test(w.no) && !ORD.state.cards[w.id]).slice(0, 6); window.__w = l.map(w => ({ id: w.id, no: w.no })); return window.__w; });
  /* 1. згенерований текст: слово додане з попапу читалки */
  await p.evaluate((w) => { ORD.state.myStories = [{ id: 'gT1', title: 'Тест генерації', lvl: 'A1', s: [[w[0].no + ' ' + w[1].no + '.', 'x']], no: w[0].no + ' ' + w[1].no + '.', uk: 'x', mine: true, tg: { cov: { target: 0.04 }, n: 1 } }]; ORD.save(); ORD.go('read'); }, ws);
  await p.waitForSelector('#lgrid .srow'); await p.evaluate(() => document.querySelector('#lgrid .srow').click()); await p.waitForSelector('.rtext .rw');
  await p.evaluate(() => [...document.querySelectorAll('.rtext .rw')][0].click()); await p.waitForSelector('.popover [data-add]'); await p.evaluate(() => document.querySelector('.popover [data-add]').click());
  const a = await p.evaluate((id) => ORD.state.prov['id:' + id], ws[0].id);
  assert.ok(a && a.a && a.a.s === 'tg' && a.a.k === 'card' && /Тест генерації/.test(a.a.r), 'слово з згенерованого тексту: джерело tg і назва тексту');
  /* 2. переклад: автословник, потім ручне додавання */
  await p.evaluate((w) => { ORD.go('translate'); ORD.trRecord(w[2].no + ' ' + w[3].no, { src: 'no', translation: 'тест', literal: '', note: '', idioms: [], words: [w[2].no, w[3].no], entry: null }); ORD.addWord(ORD.wordById[w[3].id], { src: 'tr', ref: w[2].no + ' ' + w[3].no }); }, ws);
  const d = await p.evaluate((w) => [ORD.state.prov['id:' + w[2].id], ORD.state.prov['id:' + w[3].id]], ws);
  assert.ok(d[0].a.s === 'tr' && d[0].a.k === 'dict', 'автословник з перекладу'); assert.ok(d[1].a.s === 'tr' && d[1].a.k === 'dict' && d[1].c['tr:card'] === 1, 'перший вхід залишається dict, подальше ручне додавання зараховано');
  /* 3. статистика й граф на головній */
  await p.evaluate(() => ORD.go('home')); await p.waitForSelector('.provt');
  const t = await p.textContent('.provt'); assert.ok(/Згенеровані тексти/.test(t) && /Переклад/.test(t), 'у таблиці обидва джерела');
  await p.waitForSelector('.syng .wd'); await p.evaluate(() => document.querySelector('.syng .wd').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  assert.ok(/Вхід:/.test(await p.textContent('.syi')), 'деталі слова: вхід');
  assert.deepStrictEqual(errs, []); await b.close(); srv.close(); console.log('prov OK');
})().catch(e => { console.error(e); process.exit(1); });
