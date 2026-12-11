/* Чисті функції без браузера: злиття станів (надгробки видалених карток, журнал походження), лагодження JSON від ШІ, повнота index.html. */
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path'), root = path.join(__dirname, '..');
function load(file) { const W = { ORD: { state: {}, $: () => null, toast() {}, save() {} }, addEventListener() {}, location: { hash: '' }, console }; W.window = W; W.self = W; vm.runInNewContext(fs.readFileSync(path.join(root, 'js', file), 'utf8'), Object.assign(W, { document: { addEventListener() {}, getElementById: () => null, querySelector: () => null }, localStorage: { getItem: () => null, setItem() {} }, navigator: {}, fetch: () => Promise.reject(new Error('net')), setTimeout, clearTimeout, setInterval, clearInterval, crypto: {}, TextEncoder, TextDecoder })); return W.ORD; }
const eq = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const day = 864e5, now = 1.7e12;
/* 1. злиття: видалена картка не воскресає, повторно додана пізніше — лишається */
const S = load('sync.js').sync, c = (id, added) => ({ id, st: 'new', ease: 2.5, ivl: 0, due: added, reps: 0, lapses: 0, step: 0, added, last: 0, susp: false });
const A = { cards: { x: c('x', now - 5 * day), y: c('y', now - 5 * day) }, seenW: { x: now }, userWords: { x: { id: 'x', no: 'x' } }, cache: { x: { id: 'x' } }, del: { x: now - day }, prov: {}, xp: 0 };
const B = { cards: { x: c('x', now - 5 * day), y: c('y', now - 5 * day), z: c('z', now - 2 * day) }, seenW: {}, userWords: {}, cache: {}, del: { z: now - 3 * day }, prov: {}, xp: 0 };
const M = S.mergeStates(A, B);
assert.ok(!M.cards.x && !M.seenW.x && !M.userWords.x && !M.cache.x, 'видалена картка (x) не воскресає з іншого пристрою');
assert.ok(M.cards.y && M.cards.z, 'інші картки та картка, додана ПІСЛЯ видалення (z), лишаються');
eq(Object.keys(M.del).sort(), ['x', 'z'], 'надгробки об’єднуються');
/* 2. злиття журналу походження */
const p1 = { 'id:a': { c: { 'tr:card': 1 }, t: 10, f: { t: 5, k: 'dict', s: 'tr', r: '' }, a: { t: 5, k: 'dict', s: 'tr', r: '' }, l: [{ t: 5, k: 'dict', s: 'tr', r: '' }] } }, p2 = { 'id:a': { c: { 'tr:card': 3, 'rd:seen': 2 }, t: 20, f: { t: 2, k: 'seen', s: 'rd', r: '' }, a: { t: 8, k: 'card', s: 'rd', r: 'q' }, l: [{ t: 20, k: 'seen', s: 'rd', r: '' }] }, 'id:b': { c: {}, t: 1, l: [] } };
const PM = S.mergeStates({ cards: {}, prov: p1 }, { cards: {}, prov: p2 }).prov;
assert.strictEqual(PM['id:a'].c['tr:card'], 3, 'лічильники — максимум'); assert.strictEqual(PM['id:a'].a.s, 'tr', 'вхід — найраніший'); assert.strictEqual(PM['id:a'].l.length, 2, 'події зливаються'); assert.ok(PM['id:b'], 'ключі з одного боку зберігаються');
/* 3. лагодження JSON від ШІ */
const J = load('providers.js').parseJson; assert.strictEqual(typeof J, 'function', 'parseJson експортовано');
eq(J('```json\n{"a":["x","y"],"b":1,}\n```'), { a: ['x', 'y'], b: 1 }); eq(J('{"d":["k"\n"s"],"n":2}'), { d: ['k', 's'], n: 2 }); eq(J('{"s":[{"h":"a"},{"h":"b","d":["z"'), { s: [{ h: 'a' }, { h: 'b', d: ['z'] }] }); assert.throws(() => J('нічого'), 'без JSON — помилка');
/* 4. кожен js-файл підключено в index.html (щоб нова фіча не лишилась без скрипта) і core.js іде першим серед модулів */
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), tags = [...html.matchAll(/src="(js\/[^"?]+)/g)].map(m => m[1]);
const files = fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f); const missing = files.filter(f => tags.indexOf(f) < 0);
eq(missing, [], 'не підключені в index.html: ' + missing.join(', ')); assert.ok(tags.indexOf('js/core.js') < tags.indexOf('js/app.js'), 'core.js раніше app.js');
console.log('unit OK'); process.exit(0);
