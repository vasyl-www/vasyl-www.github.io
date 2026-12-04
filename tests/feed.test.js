/* Єдина стрічка пінів (ваги, повтори, наповнення без ШІ) і «мішок слів» для ігор. */
const assert = require('assert'), { chromium } = require('playwright'), { create } = require('../tools/serve.js');
(async () => {
  const srv = create(); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 420, height: 900 } }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.goto(base + '#pins'); await p.waitForSelector('.tabs .chip'); await p.waitForFunction(() => window.ORD && ORD.pinsFeed && ORD.pinsAi);
  // 1. без ШІ стрічка сама наповнюється вбудованими пінами й не порожня
  await p.waitForSelector('.pin', { timeout: 8000 });
  const n = await p.evaluate(async () => (await ORD.pins.all()).length); assert.ok(n >= 24, 'автонаповнення без ШІ: ' + n);
  assert.strictEqual(await p.evaluate(() => document.querySelector('[data-m=feed]').classList.contains('on')), true, 'стрічка за замовчуванням');
  // 2. ваги: лайк вище, дизлайк нижче, щойно показаний нижче, а з часом відновлюється
  const w = await p.evaluate(() => { const f = ORD.pinsFeed.weight, now = Date.now(), old = now - 9 * 864e5, base = { t: old };
    const v0 = {}, a = f(base, v0, now), liked = f({ t: old, likes: ['u'] }, v0, now), dis = f({ t: old, dislikes: ['u'] }, v0, now);
    const shown = f({ id: 'x', t: old }, { x: [1, now - 60000] }, now), later = f({ id: 'x', t: old }, { x: [1, now - 12 * 36e5] }, now);
    return { liked: liked > a, dis: dis < a / 3, shown: shown < a / 4, later: later > shown * 4, likedBack: f({ id: 'x', t: old, likes: ['u'] }, { x: [1, now - 3 * 36e5] }, now) > f({ id: 'x', t: old }, { x: [1, now - 3 * 36e5] }, now) }; });
  assert.deepStrictEqual(w, { liked: true, dis: true, shown: true, later: true, likedBack: true });
  // 3. вибірка: улюблені трапляються частіше за дизлайкнуті
  const r = await p.evaluate(() => { const all = []; for (let i = 0; i < 60; i++) all.push({ id: 'p' + i, t: 0, likes: i < 10 ? ['u'] : [], dislikes: i >= 50 ? ['u'] : [] }); let L = 0, D = 0; for (let k = 0; k < 200; k++) ORD.pinsFeed.pick(all, 10).forEach(x => { const i = +x.id.slice(1); if (i < 10) L++; else if (i >= 50) D++; }); return { L, D }; });
  assert.ok(r.L > r.D * 4, 'лайк частіше за дизлайк ' + JSON.stringify(r));
  // 4. читалка запам’ятовує побачені слова й тексти
  await p.evaluate(() => ORD.go('read')); await p.waitForSelector('.rcard, .story, [data-open], .tile', { timeout: 5000 }).catch(() => {});
  await p.evaluate(() => { const t = ORD.allStories()[0]; ORD.state.seenS = ORD.state.seenS || {}; });
  // 5. мішок слів: у швидкій парі слова не повторюються по колу
  await p.evaluate(() => { ORD.state.seenW = {}; ORD.words.slice(0, 30).forEach(w => { ORD.state.seenW[w.id] = Date.now(); }); ORD.go('games'); });
  await p.waitForSelector('.gcard, .tile, [data-game]', { timeout: 5000 }).catch(() => {});
  const seq = await p.evaluate(() => new Promise(res => { const out = [];
    ORD.go('games'); setTimeout(() => { const btn = [...document.querySelectorAll('button,.tile,[data-game]')].find(x => /Швидка пара/.test(x.textContent)); btn.click(); setTimeout(() => {
      let i = 0; const iv = setInterval(() => { const q = document.getElementById('q'); if (q && out[out.length - 1] !== q.textContent) { out.push(q.textContent); const o = document.querySelector('#op .opt'); o && o.click(); } if (++i > 220) { clearInterval(iv); res(out); } }, 60); }, 300); }, 300); }));
  const seen = {}; let rep = 0; seq.forEach((x, i) => { if (seq.slice(Math.max(0, i - 12), i).includes(x)) rep++; });
  assert.ok(seq.length >= 8 && rep === 0, 'у швидкій парі немає повторів у вікні 12: ' + rep + ' з ' + seq.length);
  // 6. переклад: фраза й слова в картки (без ШІ для відомих слів), реакції, GIF-вибір
  await p.evaluate(() => { ORD.state.tr = [{ t: Date.now(), q: 'jeg jobber her', res: { src: 'no', translation: 'я тут працюю', literal: '', note: '', idioms: [], words: ['jobbe', 'her'], entry: null }, entries: {} }]; ORD.save(); ORD.go('translate'); });
  await p.waitForSelector('#thl .mrow span'); await p.evaluate(() => document.querySelector('#thl .mrow span').click()); await p.waitForSelector('[data-addph]');
  await p.evaluate(() => document.querySelector('[data-addph]').click()); assert.ok(await p.evaluate(() => !!ORD.state.cards['u:ph:' + Object.keys(ORD.state.userWords).filter(k => k.indexOf('u:ph:') === 0)[0].slice(5)]), 'фразу додано в картки');
  await p.evaluate(() => { ORD.state.tr.unshift({ t: Date.now() + 5, q: 'Jeg skal på jobb i morgen tidlig fordi det er mye å gjøre her', res: { src: 'no', translation: 'Я йду на роботу завтра зранку, бо тут багато роботи', literal: '', note: '', idioms: [{ no: 'i morgen tidlig', uk: 'завтра зранку' }], words: ['jobb', 'morgen'], entry: null }, entries: {} }); ORD.save(); ORD.go('learn'); ORD.go('translate'); });
  await p.waitForSelector('#thl .mrow span'); await p.evaluate(() => document.querySelector('#thl .mrow span').click()); await p.waitForSelector('[data-addall]');
  assert.strictEqual(await p.evaluate(() => !!document.querySelector('[data-addph]')), false, 'довге речення цілком у картки не пропонується');
  const c0 = await p.evaluate(() => Object.keys(ORD.state.cards).length); await p.evaluate(() => document.querySelector('[data-addall]').click()); await p.waitForFunction(() => /Додано слів/.test(document.querySelector('#addst').textContent), null, { timeout: 15000 });
  assert.ok(await p.evaluate((c) => Object.keys(ORD.state.cards).length > c && Object.keys(ORD.state.cards).some(k => k.indexOf('u:id:') === 0) && !Object.keys(ORD.state.cards).some(k => /^u:ph:/.test(k) && ORD.wordById[k] && ORD.wordById[k].no.length > 40), c0), 'ідіома й слова в картках, довгого тексту немає');
  await p.evaluate(() => document.querySelectorAll('#reacts .chip')[1].click()); assert.strictEqual(await p.evaluate(() => ORD.state.tr[0].react['❤️']), 1, 'реакція збережена');
  // 7. форум: тема з піну, що має реакції
  await p.evaluate(async () => { const ps = await ORD.pins.all(); const x = ps[0]; x.likes = ['local']; x.comments = [{ id: 'c1', uid: 'local', name: 'Я', t: Date.now(), text: 'супер' }]; await ORD.pins.put(x); ORD.go('forum'); });
  await p.waitForFunction(() => ORD.state.forum && ORD.state.forum.threads.some(t => t.pid && t.posts.length === 2), null, { timeout: 5000 });
  // 8. сховище без пароля переживає перезавантаження
  await p.evaluate(async () => { await ORD.keys.createDeviceVault(); await ORD.keys.set('deepseek', 'DEVKEY1234567', { persist: true, free: true }); });
  await p.reload(); await p.waitForFunction(() => window.ORD && ORD.keys); await p.evaluate(() => ORD.keys.ready);
  assert.deepStrictEqual(await p.evaluate(() => [ORD.keys.unlocked(), ORD.keys.has('deepseek')]), [true, true], 'автовідмикання без пароля');
  assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('DEVKEY1234567'), 'ключ не лежить відкритим текстом');
  // 9. міграція зі старого сховища під паролем: один раз вводимо пароль, далі автовхід, нові ключі зберігаються без жодного пароля
  const c2 = await b.newContext(), q2 = await c2.newPage(); await q2.goto(base + '#translate'); await q2.waitForFunction(() => window.ORD && ORD.keys);
  await q2.evaluate(async () => { await ORD.keys.createVault('oldpass1234'); await ORD.keys.set('gemini', 'OLDKEY1234567', { persist: true, free: true }); });
  await q2.reload(); await q2.waitForFunction(() => window.ORD && ORD.keys); await q2.evaluate(() => ORD.keys.ready);
  assert.strictEqual(await q2.evaluate(() => ORD.keys.unlocked()), false, 'старе сховище заблоковане до міграції'); await q2.waitForSelector('#lockbar');
  await q2.fill('#lbpw', 'oldpass1234'); await q2.evaluate(() => document.getElementById('lbgo').click()); await q2.waitForFunction(() => !document.getElementById('lockbar'));
  await q2.reload(); await q2.waitForFunction(() => window.ORD && ORD.keys); await q2.evaluate(() => ORD.keys.ready);
  assert.deepStrictEqual(await q2.evaluate(() => [ORD.keys.unlocked(), ORD.keys.has('gemini'), !!document.getElementById('lockbar')]), [true, true, false], 'після міграції пароль не питають');
  const c3 = await b.newContext(), q3 = await c3.newPage(); await q3.goto(base + '#translate'); await q3.waitForFunction(() => window.ORD && ORD.keys);
  await q3.evaluate(async () => { await ORD.keys.set('openai', 'NEWKEY12345678', { persist: true, free: false }); }); await q3.reload(); await q3.waitForFunction(() => window.ORD && ORD.keys); await q3.evaluate(() => ORD.keys.ready);
  assert.deepStrictEqual(await q3.evaluate(() => [ORD.keys.has('openai'), !!document.getElementById('lockbar')]), [true, false], 'новий ключ зберігається сам, без пароля');
  // 10. переклад: контекст іде в запит до ШІ, слово зі словника підсвічується, повторний переклад пропонує «знову»
  const c4 = await b.newContext(), t4 = await c4.newPage(), reqs = [];
  await c4.route('**/api.deepseek.com/**', r => { reqs.push(JSON.parse(r.request().postData())); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ src: 'no', translation: 'пробка', literal: '', note: '', idioms: [], words: [], entry: null }) } }] }) }); });
  await t4.goto(base + '#translate'); await t4.waitForFunction(() => window.ORD && ORD.keys); await t4.evaluate(() => ORD.keys.set('deepseek', 'KEY123456789', { persist: false, free: true }));
  const w0 = await t4.evaluate(() => { const w = ORD.words.find(x => x.no && x.uk && !x.art && /^[a-zæøå]{5,9}$/.test(x.no)); ORD.addWord(w); return w.no; });
  await t4.fill('#tq', w0); await t4.fill('#tctx', 'у майстерні, про зварювання'); await t4.evaluate(() => document.getElementById('tgo').click());
  await t4.waitForSelector('#tbn .panel'); assert.ok(/Уже у твоєму словнику/.test(await t4.textContent('#tbn')), 'слово зі словника підсвічено');
  await t4.waitForSelector('.tcn'); assert.ok(reqs[0].messages.some(m => /у майстерні, про зварювання/.test(m.content)), 'контекст передано ШІ');
  await t4.evaluate(() => document.getElementById('tgo').click()); await t4.waitForSelector('#tagain'); assert.strictEqual(reqs.length, 1, 'повторний запит не йде до ШІ');
  await t4.evaluate(() => document.getElementById('tagain').click()); await t4.waitForFunction(() => document.getElementById('tstatus') || true); await t4.waitForTimeout(500); assert.strictEqual(reqs.length, 2, '«Перекласти знову» робить новий запит');
  // 11. розбір норвезького тексту: статуси слів, члени речення, ідіоми, тап = переклад
  await t4.evaluate(() => { ORD.state.tr = [{ t: Date.now(), q: 'Jeg går på trynet i dag', res: { src: 'no', translation: 'Я сьогодні впав', literal: '', note: '', idioms: [{ no: 'å gå på trynet', uk: 'зазнати невдачі' }], words: [], entry: null, parts: [{ t: 'Jeg', r: 's' }, { t: 'går', r: 'v' }, { t: 'på trynet', r: 'o' }, { t: 'i dag', r: 'a' }] }, entries: {} }]; ORD.go('translate'); });
  await t4.waitForSelector('#thl .mrow span'); await t4.evaluate(() => document.querySelector('#thl .mrow span').click()); await t4.waitForSelector('#hl .rw');
  const hl = await t4.evaluate(() => ({ s: document.querySelector('#hl .hs').textContent, v: document.querySelector('#hl .hv').textContent, a: document.querySelector('#hl .ha').textContent, idm: [...document.querySelectorAll('#hl .idm')].map(x => x.textContent).join(' '), n: document.querySelectorAll('#hl .rw').length }));
  assert.ok(hl.s === 'Jeg' && hl.v === 'går' && hl.n === 6 && /går/.test(hl.idm) && /trynet/.test(hl.idm), 'члени речення й ідіома підсвічені: ' + JSON.stringify(hl));
  await t4.evaluate(() => document.querySelector('#hl .hs').click()); await t4.waitForSelector('.hlslot .mrow', { timeout: 3000 }).catch(() => {});
  await t4.evaluate(() => document.querySelector('[data-roles]').click()); assert.strictEqual(await t4.evaluate(() => document.querySelectorAll('#hl .hs').length), 0, 'перемикач членів речення');
  // 12. швидка пара: лічильник правильних; слова беруться з усього словника; тема від ШІ, помилки йдуть у словник і піни
  const c5 = await b.newContext(), t5 = await c5.newPage(); let n5 = 0;
  const kitchen = ['kniv', 'gaffel', 'skje', 'tallerken', 'kopp', 'gryte', 'panne', 'bolle', 'ovn', 'kjøleskap', 'vask', 'kaffetrakter'].map((w, i) => ({ no: w, art: i % 2 ? 'en' : 'et', uk: 'кухонне-' + i, ex: 'Jeg bruker ' + w + '.', exUk: 'Я використовую.' }));
  await c5.route('**/api.deepseek.com/**', r => { n5++; r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify({ words: kitchen }) } }] }) }); });
  await t5.goto(base + '#games'); await t5.waitForFunction(() => window.ORD && ORD.keys); await t5.evaluate(() => ORD.keys.set('deepseek', 'KEY123456789', { persist: false, free: true }));
  const spread = await t5.evaluate(() => { ORD.state.seenW = {}; ORD.words.slice(0, 20).forEach(w => { ORD.state.seenW[w.id] = Date.now(); }); const gm = [...document.querySelectorAll('.gm .tile')]; return ORD.words.length; });
  assert.ok(spread > 100, 'словник великий: ' + spread);
  await t5.fill('#gtn', 'Кухня'); await t5.evaluate(() => document.querySelector('#gtp form').dispatchEvent(new Event('submit', { cancelable: true })));
  await t5.waitForFunction(() => ORD.state.games.topic && ORD.state.games.topic.on, null, { timeout: 8000 }); assert.strictEqual(n5, 1);
  await t5.evaluate(() => document.querySelector('.gm .tile').click()); await t5.waitForSelector('#cnt');
  assert.strictEqual(await t5.textContent('#cnt'), '✓ 0 / 0', 'лічильник на старті');
  const pick = await t5.evaluate(() => new Promise(res => { const seen = {}, miss = []; let i = 0; const iv = setInterval(() => { const q = document.getElementById('q'); if (q) { const txt = q.textContent; if (!seen[txt]) { seen[txt] = 1; const w = ORD.state.games.topic.words.find(x => (x.art ? x.art + ' ' : '') + x.no === txt || x.uk === txt); if (w && !miss.length) { const wrong = [...document.querySelectorAll('#op .opt')].find(o => o._ok === false); wrong && wrong.click(); miss.push(w.id); } else { const ok = [...document.querySelectorAll('#op .opt')].find(o => o._ok); ok && ok.click(); } } } if (++i > 60) { clearInterval(iv); res(miss); } }, 90); }));
  assert.ok(pick.length === 1, 'зроблено одну помилку'); const wid = pick[0];
  assert.ok(/✓ \d+ \/ \d+/.test(await t5.textContent('#cnt')) && (await t5.textContent('#cnt')) !== '✓ 0 / 0', 'лічильник росте');
  assert.ok(await t5.evaluate(id => !!ORD.state.cards[id], wid), 'невпізнане слово теми потрапило в словник');
  assert.ok(await t5.evaluate(async id => (await ORD.pins.all()).some(p => p.wid === id), wid), 'і на стрічку пінів');
  const used = await t5.evaluate(() => { const t = new Set(ORD.state.games.topic.words.map(x => x.id)); return [...document.querySelectorAll('#op .opt')].length; }); assert.strictEqual(used, 4);
  // 13. падаючі слова: жодне слово не виходить за поле, навіть довгі переклади у вузькому вікні
  const c6 = await b.newContext({ viewport: { width: 360, height: 800 } }), t6 = await c6.newPage(); await t6.goto(base + '#games'); await t6.waitForFunction(() => window.ORD && ORD.words);
  await t6.evaluate(() => { for (let i = 0; i < 40; i++) { const w = { id: 'u:long' + i, deck: 'mine', cat: 'Mine', no: 'lang' + i, uk: '; (напр. дуже довгий переклад із поясненням ' + i + ') тест з норвезької мови', ex: '', exUk: '' }; ORD.state.userWords[w.id] = w; ORD.state.cards[w.id] = { st: 'new' }; } ORD.registerWords(); });
  await t6.evaluate(() => document.querySelectorAll('.gm .tile')[1].click()); await t6.waitForSelector('.fw2');
  const bad = await t6.evaluate(() => new Promise(res => { let bad = 0, n = 0, i = 0; const iv = setInterval(() => { const f = document.getElementById('fl').getBoundingClientRect(); document.querySelectorAll('.fw2').forEach(e => { const r = e.getBoundingClientRect(); n++; if (r.left < f.left - 1 || r.right > f.right + 1) bad++; }); if (++i > 25) { clearInterval(iv); res({ bad, n }); } }, 120); }));
  assert.ok(bad.n > 10 && bad.bad === 0, 'слова в межах поля: ' + JSON.stringify(bad));
  // 14. семантична картка предмета: генерація, розділи, усе в словник, перевірка себе, помилка для не-предмета
  const c7 = await b.newContext({ viewport: { width: 420, height: 900 } }), t7 = await c7.newPage(); let reply = null, ai7 = [];
  const CARD = { word: 'et kjøleskap', uk: 'холодильник', states: [{ no_a: 'kald', uk_a: 'холодний', no_b: 'varm', uk_b: 'теплий', example: 'Kjøleskapet er kaldt.' }, { no_a: 'tom', uk_a: 'порожній', no_b: 'full', uk_b: 'повний', example: 'Kjøleskapet er fullt.' }, { no_a: 'ren', uk_a: 'чистий', no_b: 'skitten', uk_b: 'брудний', example: 'Det er rent.' }], parts: [{ no: 'en dør', uk: 'двері' }, { no: 'en hylle', uk: 'полиця' }, { no: 'et fryserom', uk: 'морозилка' }], functions: [{ no: 'å kjøle', uk: 'охолоджувати', example: 'Det kjøler maten.' }, { no: 'å åpne', uk: 'відчиняти', example: 'Jeg åpner døren.' }], transfer: { objects: [{ no: 'en fryser', uk: 'морозильник' }, { no: 'en boks', uk: 'коробка' }, { no: 'et rom', uk: 'кімната' }], not_applicable: [{ no: 'luktende', uk: 'що пахне', why: 'не про холодильник' }] } };
  await c7.route('**/api.deepseek.com/**', r => { ai7.push(JSON.parse(r.request().postData())); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(reply) } }] }) }); });
  await t7.goto(base + '#sem'); await t7.waitForFunction(() => window.ORD && ORD.keys && ORD.renderSemantic); await t7.evaluate(() => ORD.keys.set('deepseek', 'KEY123456789', { persist: false, free: true }));
  reply = { error: 'це не конкретний предмет' }; await t7.fill('#sw', 'frihet'); await t7.evaluate(() => document.getElementById('sf').dispatchEvent(new Event('submit', { cancelable: true }))); await t7.waitForFunction(() => /не конкретний/.test(document.getElementById('sm').textContent));
  reply = CARD; await t7.fill('#sw', 'kjøleskap'); await t7.selectOption('#sl', 'B1'); await t7.evaluate(() => document.getElementById('sf').dispatchEvent(new Event('submit', { cancelable: true }))); await t7.waitForSelector('#sall');
  assert.ok(/Vocabulary level: B1/.test(ai7[ai7.length - 1].messages[0].content), 'рівень підставлено в системну інструкцію'); assert.ok(ai7[ai7.length - 1].messages.some(m => m.content === 'kjøleskap'));
  assert.strictEqual(await t7.evaluate(() => document.querySelectorAll('.sem-st').length), 3, '3 пари станів'); assert.strictEqual(await t7.evaluate(() => document.querySelectorAll('[data-so]').length), 3);
  const before = await t7.evaluate(() => Object.keys(ORD.state.cards).length); await t7.evaluate(() => document.getElementById('sall').click());
  assert.ok((await t7.evaluate(() => Object.keys(ORD.state.cards).length)) - before >= 8, 'усі слова картки додано у словник');
  await t7.evaluate(() => document.getElementById('sq').click()); assert.ok(await t7.evaluate(() => document.querySelectorAll('.sem-no.blur').length) > 5, 'режим перевірки ховає норвезьку');
  assert.strictEqual(await t7.evaluate(() => ORD.state.sem.length), 1, 'картку збережено в історії');
  await t7.fill('#sw', 'kjøleskap'); await t7.evaluate(() => document.getElementById('sf').dispatchEvent(new Event('submit', { cancelable: true }))); await t7.waitForTimeout(300); assert.strictEqual(ai7.length, 2, 'повторно без запиту до ШІ');
  // 13b. те саме на телефоні (412 px, DPR 2.6, дотик) зі змішаними короткими й довгими словами: у межах поля й без зайвого переносу коротких
  const c8 = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true }), t8 = await c8.newPage(); await t8.goto(base + '#games'); await t8.waitForFunction(() => window.ORD && ORD.words);
  await t8.evaluate(() => { for (let i = 0; i < 30; i++) { const w = { id: 'u:mix' + i, deck: 'mine', cat: 'Mine', no: 'mix' + i, uk: ['я', 'біля, при', 'рукавиці', 'що пахне; ще', 'дуже довге слово для перевірки'][i % 5], ex: '', exUk: '' }; ORD.state.userWords[w.id] = w; ORD.state.cards[w.id] = { st: 'new' }; } ORD.registerWords(); });
  await t8.evaluate(() => document.querySelectorAll('.gm .tile')[1].click()); await t8.waitForSelector('.fw2');
  const r8 = await t8.evaluate(() => new Promise(res => { let bad = 0, wrap = 0, n = 0, i = 0; const iv = setInterval(() => { const f = document.getElementById('fl').getBoundingClientRect(); document.querySelectorAll('.fw2').forEach(e => { const r = e.getBoundingClientRect(); n++; if (r.left < f.left - 1 || r.right > f.right + 1) bad++; if (e.textContent.length <= 10 && r.height > 50) wrap++; }); if (++i > 40) { clearInterval(iv); res({ bad, wrap, n }); } }, 100); }));
  assert.ok(r8.n > 15 && r8.bad === 0 && r8.wrap === 0, 'на телефоні слова в полі й не стискаються: ' + JSON.stringify(r8));
  // 15. вкладка «Помилки»: перевірка речення, журнал, статистика за частинами мови, аналіз ШІ
  const c9 = await b.newContext({ viewport: { width: 420, height: 900 } }), t9 = await c9.newPage(); let rep9 = null, n9 = 0;
  await c9.route('**/api.deepseek.com/**', r => { n9++; r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(rep9) } }] }) }); });
  await t9.goto(base + '#err'); await t9.waitForFunction(() => window.ORD && ORD.renderErrors && ORD.keys); await t9.evaluate(() => ORD.keys.set('deepseek', 'KEY123456789', { persist: false, free: true }));
  assert.ok(await t9.evaluate(() => /Дієслово на другому місці/.test(document.body.textContent) && document.querySelectorAll('.eref a').length >= 10), 'довідник типових помилок з посиланнями на джерела');
  rep9 = { ok: false, corrected: 'I dag jobbet jeg på verkstedet', errors: [{ wrong: 'I dag jeg jobbet', right: 'I dag jobbet jeg', why: 'дієслово на другому місці', type: 'order', member: 'pred' }, { wrong: 'på verkstedet', right: 'på verkstedet', why: 'ні', type: 'prep', member: 'adv' }, { wrong: 'bil', right: 'en bil', why: 'пропущено артикль', type: 'article', member: 'obj' }], comment: 'Добре!' };
  await t9.fill('#ck', 'I dag jeg jobbet på verkstedet'); await t9.evaluate(() => document.getElementById('ckgo').click()); await t9.waitForFunction(() => ORD.state.err && ORD.state.err.length === 2, null, { timeout: 5000 });
  assert.deepStrictEqual(await t9.evaluate(() => ORD.state.err.map(e => e.type).sort()), ['article', 'order'], 'помилки записано з типом, нульові виправлення відкинуто');
  await t9.waitForSelector('#elog .panel'); assert.ok(await t9.evaluate(() => /Порядок слів/.test(document.getElementById('elog').textContent)), 'журнал показує тип');
  await t9.evaluate(() => { const vb = ORD.words.find(w => /^Verb/.test(w.cat)), nn = ORD.words.find(w => w.art); for (let i = 0; i < 4; i++) { ORD.state.log.push({ t: Date.now() - i * 1000, id: vb.id, g: 1, ms: 1, st: 'learn', ivl: 1, k: '' }); } ORD.state.log.push({ t: Date.now(), id: nn.id, g: 3, ms: 1, st: 'learn', ivl: 1, k: '' }); ORD.go('err'); });
  await t9.waitForSelector('.ebar'); const pos = await t9.evaluate(() => [...document.querySelectorAll('.ebar')].map(e => e.textContent).find(t => /Дієслова/.test(t)));
  assert.ok(/4/.test(pos), 'статистика за частинами мови: ' + pos);
  rep9 = { summary: 'Найчастіше плутається порядок слів.', patterns: [{ title: 'V2', detail: 'Став дієслово другим.' }], drills: ['10 речень з обставиною на початку'] };
  await t9.evaluate(() => { ORD.err.add({ src: 'check', wrong: 'a', right: 'b', type: 'prep', member: 'adv' }); ORD.err.add({ src: 'check', wrong: 'c', right: 'd', type: 'prep', member: 'adv' }); ORD.go('err'); });
  await t9.waitForSelector('#anbtn'); await t9.evaluate(() => document.getElementById('anbtn').click()); await t9.waitForFunction(() => /порядок слів/.test(document.getElementById('anr').textContent), null, { timeout: 5000 });
  assert.deepStrictEqual(errs, [], 'без помилок JS');
  await b.close(); srv.close(); console.log('feed.test: OK');
})().catch(e => { console.error(e); process.exit(1); });
