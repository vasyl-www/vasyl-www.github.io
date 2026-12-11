/* Стимул → реакція: кожна дія в додатку лишає слід у ядрі (O.mind.ev), ядро відповідає короткою реакцією-підказкою.
   Тут же граф «зв'язків» на Сьогодні. Це прозора евристика на лічильниках, не нейромережа. */
(function () {
  var O = window.ORD = window.ORD || {};
  var box = null, timer = null, shown = 0;

  function chip(html, act) {
    if (!box) { box = O.el('div', 'syn'); document.body.appendChild(box); }
    var c = O.el('div', 'synchip', html); box.appendChild(c); shown++;
    while (box.children.length > 2) box.removeChild(box.firstChild);
    if (act) { c.classList.add('act'); c.onclick = function () { try { act(); } catch (e) { /* ok */ } c.remove(); }; }
    setTimeout(function () { c.classList.add('out'); setTimeout(function () { if (c.parentNode) c.remove(); }, 400); }, act ? 6000 : 3000);
  }
  function nm(rec) { return O.esc(String((rec.info && (rec.info.word || (O.wordById[rec.info.id] || {}).no)) || '')); }

  function react(rec) {
    var i = rec.info, t = rec.type, r = rec.r;
    if (t === 'lookup' && r) {
      var inDeck = r.key.indexOf('id:') === 0 && O.card(r.key.slice(3)), links = 0;
      Object.keys(O.mind.LK()).forEach(function (k) { if (k.split('|').indexOf(r.key) >= 0) links++; });
      if (!inDeck && r.n >= 2) chip('🔗 «' + nm(rec) + '» — ' + r.n + '-й раз. Додати у словник?', function () { var w = O.localLookup(i.word); if (w) { O.addWord(w); O.toast('Додано: ' + w.no, 1200); } else O.go('translate'); });
      else chip('🧠 «' + nm(rec) + '» залишило слід' + (links ? ' · зв\'язків: ' + links : '') + (inDeck ? ' · уже у словнику' : ''));
    } else if (t === 'translate') {
      var n = (i.tokens || []).length; if (n) chip('🧠 ' + n + ' ' + (n === 1 ? 'слово' : 'слів') + ' лишили слід — навіть без додавання');
    } else if (t === 'add') {
      var w = O.wordById[i.id], k = w && O.ex ? O.ex.enrichLocal(i.id) : 0;
      chip('✨ Нове слово' + (w ? ' «' + O.esc(w.no) + '»' : '') + (k > 1 ? ' · прикладів: ' + k : ''), null);
      if (w && O.ex && k < 3 && O.state.settings.exAI) O.ex.enrichAI([i.id], function (m) { if (m) chip('📝 ШІ додав ' + m + ' прикл. до «' + O.esc(w.no) + '» (неперевірені)'); });
    } else if (t === 'answer' && i.ok === false) {
      var nb = 0; Object.keys(O.mind.LK()).forEach(function (k2) { if (k2.indexOf('id:' + i.id) >= 0) nb++; });
      if (nb) chip('⚡ Помилка активує ' + nb + ' пов\'язаних слів — вони підуть у активацію');
    }
  }
  window.addEventListener('ord:mind', function (e) { react(e.detail); });
  window.addEventListener('ord:reward', function (e) { var d = e.detail; if (d.rankUp) { chip('⬆ Новий ранг: «' + O.esc(d.rankUp) + '»'); O.sfx && O.sfx('done'); } else if (d.questDone) { chip('🎯 Ціль дня виконана'); O.sfx && O.sfx('done'); } });

  /* ---- Звідки слова: журнал походження O.state.prov (див. O.prov у core.js) ----
     Ліворуч джерела, праворуч слова; лінія джерело → слово, товщина = скільки подій звідти. Дуги: слова з одного контексту. */
  var LAB = { tr: ['🌐', 'Переклад'], rd: ['👁', 'Читалка'], tg: ['✨', 'Згенеровані тексти', 'Генерація'], ai: ['💬', 'Чат і репетитор', 'Чат / ШІ'], gm: ['🎯', 'Ігри й вправи', 'Ігри, вправи'], df: ['✍', 'Щоденник, помилки', 'Щоденник'], fr: ['👥', 'Форум'], pm: ['📜', 'Вірші'], ph: ['🗣', 'Фрази'], sy: ['🔗', 'Підказки'], sm: ['🧩', 'Семантика'], dc: ['🧱', 'Розпакуй дієслово', 'Розпакуй'], old: ['📦', 'До обліку'], other: ['•', 'Інше'] };
  var KIND = { card: 'додано в картки', dict: 'у словнику без картки', seen: 'слід (клік, переклад, відповідь)' };
  function lab(s) { return LAB[s] || LAB.other; }
  function dstr(t) { return new Date(t).toLocaleDateString('uk', { day: 'numeric', month: 'short' }) + ' ' + new Date(t).toLocaleTimeString('uk', { hour: '2-digit', minute: '2-digit' }); }
  /* Один раз для слів, що з'явились до обліку: картки без журналу → джерело «до обліку»; сліди зі старого лічильника → відповідні джерела */
  function backfill() {
    var st = O.state; if (st.provBf) return; var P = st.prov = st.prov || {}, M = { translate: 'tr', lookup: 'rd', text: 'ai', answer: 'gm', game: 'gm' };
    Object.keys(st.cards || {}).forEach(function (id) { var k = 'id:' + id; if (P[k] && P[k].a) return; var c = st.cards[id], ev = { t: c.added || 0, k: 'card', s: 'old', r: '' }; var e = P[k] = P[k] || { c: {}, l: [], t: c.added || 0 }; e.c['old:card'] = 1; e.f = e.f || ev; e.a = ev; });
    var T = O.mind.TR(); Object.keys(T).forEach(function (k) { if (P[k] && P[k].f) return; var e = P[k] = P[k] || { c: {}, l: [], t: T[k].t }; Object.keys(T[k].s || {}).forEach(function (x) { var s = M[x] || 'other'; e.c[s + ':seen'] = (e.c[s + ':seen'] || 0) + T[k].s[x]; }); e.t = Math.max(e.t, T[k].t); e.f = e.f || { t: T[k].t, k: 'seen', s: 'old', r: '' }; });
    st.provBf = 1; O.save();
  }
  function inCards(k) { return k.indexOf('id:') === 0 && !!O.card(k.slice(3)); }
  function stats() {
    var P = O.state.prov || {}, now = Date.now(), R = {}, tot = 0;
    function row(s) { return R[s] = R[s] || { w: 0, card: 0, dict: 0, d7: 0, seen: 0 }; }
    Object.keys(P).forEach(function (k) { var e = P[k]; if (e.a) { var r = row(e.a.s); r.w++; tot++; if (inCards(k)) r.card++; else r.dict++; if (now - e.a.t < 7 * 864e5 && e.a.s !== 'old') r.d7++; }
      Object.keys(e.c || {}).forEach(function (x) { if (/:seen$/.test(x)) row(x.split(':')[0]).seen += e.c[x]; }); });
    var ks = Object.keys(R).sort(function (a, b) { return R[b].w - R[a].w || R[b].seen - R[a].seen; });
    var h = '<table class="provt"><tr><th>Звідки</th><th>слів</th><th>картки</th><th>словник</th><th>7 дн</th><th>слідів</th></tr>' + ks.map(function (s) { var r = R[s]; return '<tr><td>' + lab(s)[0] + ' ' + lab(s)[1] + '</td><td><b>' + r.w + '</b></td><td>' + r.card + '</td><td>' + r.dict + '</td><td>' + r.d7 + '</td><td>' + r.seen + '</td></tr>'; }).join('') + '</table>';
    return '<div class="dim small">«Слів» — скільки слів уперше потрапили у словник саме звідти. Картки / словник — де вони тепер. «Слідів» — кліки, переклади, відповіді без додавання. Ті, що були до обліку, зведені в «До обліку»: їхнє справжнє джерело невідоме.</div>' + (ks.length ? h : '<div class="dim small">Облік почнеться з наступних додавань.</div>') + '<div class="dim small">Усього слів із записаним входом: ' + tot + '.</div>';
  }
  /* Чи закріплюються слова залежно від джерела входу: частка правильних повторень (оцінка 3–4) і зрілих карток */
  function retention() {
    var P = O.state.prov || {}, R = {}; function row(s) { return R[s] = R[s] || { cards: 0, mature: 0, n: 0, ok: 0 }; }
    Object.keys(O.state.cards || {}).forEach(function (id) { var e = P['id:' + id]; if (!e || !e.a || e.a.s === 'old') return; var r = row(e.a.s); r.cards++; if (O.srs.maturity(O.state.cards[id]) === 'mature') r.mature++; });
    (O.state.log || []).forEach(function (l) { var e = P['id:' + l.id]; if (!e || !e.a || e.a.s === 'old') return; var r = row(e.a.s); r.n++; if (l.g >= 3) r.ok++; });
    var ks = Object.keys(R).filter(function (s) { return R[s].cards; }).sort(function (a, b) { return R[b].n - R[a].n; });
    if (!ks.length) return '';
    return '<div class="dim small" style="margin-top:10px">Чи закріплюються слова залежно від джерела (лише слова з відомим входом, без «До обліку»):</div><table class="provt"><tr><th>Звідки</th><th>карток</th><th>повторень</th><th>правильно</th><th>зрілі</th></tr>' + ks.map(function (s) { var r = R[s], few = r.n < 20; return '<tr><td>' + lab(s)[0] + ' ' + lab(s)[1] + '</td><td>' + r.cards + '</td><td>' + r.n + '</td><td>' + (r.n ? Math.round(100 * r.ok / r.n) + '%' : '–') + (few && r.n ? '*' : '') + '</td><td>' + Math.round(100 * r.mature / r.cards) + '%</td></tr>'; }).join('') + '</table><div class="dim small">* менше 20 повторень: висновків робити рано. «Правильно» — оцінки «добре» та «легко». Різниця між джерелами може йти від різної складності слів, а не від самого джерела.</div>';
  }
  function graph(host) {
    backfill(); var P = O.state.prov || {}, now = Date.now(), sel = null;
    var keys = Object.keys(P).filter(function (k) { return P[k].f && P[k].f.s !== 'old' || (P[k].l && P[k].l.length); }).sort(function (a, b) { return P[b].t - P[a].t; }).slice(0, 12);
    if (keys.length < 2) { host.innerHTML = '<div class="dim small">Граф з’явиться, коли ти додаватимеш слова з перекладу, читалки чи згенерованих текстів.</div>'; return; }
    function label(k) { if (k.indexOf('id:') === 0) { var w = O.wordById[k.slice(3)]; return w ? w.no : k; } return k.slice(2); }
    function state(k) { if (k.indexOf('id:') !== 0) return 'trace'; var id = k.slice(3); return O.card(id) ? 'card' : ((O.state.seenW || {})[id] ? 'dict' : 'trace'); }
    function cnt(k, s) { var n = 0, c = P[k].c || {}; Object.keys(c).forEach(function (x) { if (x.split(':')[0] === s) n += c[x]; }); return n; }
    var used = {}; keys.forEach(function (k) { Object.keys(P[k].c).forEach(function (x) { used[x.split(':')[0]] = 1; }); });
    var srcs = Object.keys(LAB).filter(function (s) { return used[s]; });
    var W = 340, top = 28, step = 26, H = Math.max(top + keys.length * step + 6, srcs.length * 40 + 24), sy = {}, wy = {};
    var gap = (H - 20) / Math.max(1, srcs.length); srcs.forEach(function (s, i) { sy[s] = 18 + gap * (i + 0.5); });
    keys.forEach(function (k, i) { wy[k] = top + i * step + 8; });
    var arcs = []; var L = O.mind.LK(); Object.keys(L).forEach(function (k) { var p = k.split('|'); if (wy[p[0]] != null && wy[p[1]] != null) arcs.push([p[0], p[1], L[k].n]); }); arcs.sort(function (a, b) { return b[2] - a[2]; }); arcs = arcs.slice(0, 10);
    function draw() {
      var rel = {}, relS = {};
      if (sel) { if (sel.t === 'w') { rel[sel.k] = 1; srcs.forEach(function (s) { if (cnt(sel.k, s) > 0) relS[s] = 1; }); arcs.forEach(function (a) { if (a[0] === sel.k) rel[a[1]] = 1; if (a[1] === sel.k) rel[a[0]] = 1; }); } else { relS[sel.k] = 1; keys.forEach(function (k) { if (cnt(k, sel.k) > 0) rel[k] = 1; }); } }
      var o = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Звідки слова: джерела зліва, слова справа">';
      arcs.forEach(function (a) { var y1 = wy[a[0]], y2 = wy[a[1]], bx = 312 + Math.min(22, Math.abs(y2 - y1) / 6), on = !sel || (sel.t === 'w' && (a[0] === sel.k || a[1] === sel.k)); o += '<path class="arc' + (on ? '' : ' off') + '" d="M298 ' + y1 + ' C' + bx + ' ' + y1 + ' ' + bx + ' ' + y2 + ' 298 ' + y2 + '"/>'; });
      keys.forEach(function (k) { srcs.forEach(function (s) { var n = cnt(k, s); if (!n) return; var on = !sel || (sel.t === 'w' ? sel.k === k : sel.k === s); o += '<line class="se s-' + s + (on ? '' : ' off') + '" x1="124" y1="' + sy[s] + '" x2="186" y2="' + wy[k] + '" style="stroke-width:' + Math.min(4, 0.8 + n * 0.6).toFixed(1) + '"/>'; }); });
      srcs.forEach(function (s) { var tot = 0; keys.forEach(function (k) { tot += cnt(k, s); }); var on = !sel || relS[s]; o += '<g class="sn s-' + s + (on ? '' : ' off') + (sel && sel.t === 's' && sel.k === s ? ' sel' : '') + '" data-s="' + s + '"><rect x="4" y="' + (sy[s] - 15) + '" width="120" height="30" rx="8"/><text x="10" y="' + (sy[s] + 4) + '">' + lab(s)[0] + ' ' + (lab(s)[2] || lab(s)[1]) + '</text></g>'; });
      keys.forEach(function (k) { var st = state(k), on = !sel || rel[k], pri = inCards(k) && O.card(k.slice(3)).pri; o += '<g class="wd ' + st + (on ? '' : ' off') + (sel && sel.t === 'w' && sel.k === k ? ' sel' : '') + '" data-k="' + O.esc(k) + '"><circle cx="190" cy="' + wy[k] + '" r="5.5"/>' + (st === 'dict' ? '<path d="M190 ' + (wy[k] - 5.5) + ' a5.5 5.5 0 0 1 0 11z"/>' : '') + '<text x="201" y="' + (wy[k] + 4) + '">' + O.esc(label(k)) + (pri ? ' ★' : '') + '</text></g>'; });
      host.firstChild.innerHTML = o + '</svg>';
      var info = host.querySelector('.syi'), t = '';
      if (sel && sel.t === 'w') { var e = P[sel.k], near = arcs.filter(function (a) { return a[0] === sel.k || a[1] === sel.k; }).map(function (a) { return label(a[0] === sel.k ? a[1] : a[0]); });
        t = '<b>' + O.esc(label(sel.k)) + '</b>' + (e.a ? '<br>Вхід: ' + dstr(e.a.t) + ' · ' + lab(e.a.s)[0] + ' ' + lab(e.a.s)[1] + (e.a.r ? ' «' + O.esc(e.a.r) + '»' : '') + ' (' + KIND[e.a.k] + ')' : '<br>У словник не додавалось: лише сліди') + '<br>Події: ' + e.l.slice().reverse().map(function (v) { return dstr(v.t) + ' ' + lab(v.s)[0] + ' ' + (v.k === 'card' ? 'картка' : v.k === 'dict' ? 'словник' : 'слід') + (v.r ? ' «' + O.esc(v.r) + '»' : ''); }).join('; ') + (near.length ? '<br>Разом із: ' + near.map(O.esc).join(', ') : ''); }
      else if (sel) { var ws = keys.filter(function (k) { return cnt(k, sel.k) > 0; }); t = '<b>' + lab(sel.k)[0] + ' ' + lab(sel.k)[1] + '</b>: ' + ws.map(function (k) { return O.esc(label(k)) + ' ×' + cnt(k, sel.k); }).join(', '); }
      else t = 'Тапни джерело або слово: побачиш звідки воно, коли й чому потрапило.';
      info.innerHTML = t;
    }
    host.innerHTML = '<div class="sv"></div><div class="syi small"></div><div class="dim small sleg">Коло: залите — у картках, наполовину — у словнику без картки, порожнє — лише слід. ★ — пріоритет. Лінії: звідки слово прийшло (товщина — скільки подій). Дуги: слова з одного контексту. Показано 12 останніх слів.</div>';
    host.firstChild.onclick = function (e) { var el = e.target.closest && e.target.closest('[data-s],[data-k]'); if (!el) { sel = null; return draw(); } var n = el.hasAttribute('data-s') ? { t: 's', k: el.getAttribute('data-s') } : { t: 'w', k: el.getAttribute('data-k') }; sel = sel && sel.t === n.t && sel.k === n.k ? null : n; draw(); };
    draw();
  }
  function panel(el) {
    var h = O.el('div'); el.appendChild(h);
    h.innerHTML = '<div class="panel"><b>🕸 Звідки слова</b><div class="syst"></div><div class="syng"></div><div class="synf"></div></div>';
    backfill(); h.querySelector('.syst').innerHTML = stats() + retention(); graph(h.querySelector('.syng'));
    var f = O.mind.feed.slice(0, 5); h.querySelector('.synf').innerHTML = f.length ? '<div class="dim small">Останні реакції:</div>' + f.map(function (r) { return '<div class="small">' + ({ lookup: '👁', translate: '🌐', add: '✨', answer: '🎯', game: '🎮' }[r.type] || '•') + ' ' + O.esc(String((r.info && (r.info.word || (O.wordById[r.info.id] || {}).no)) || r.type)) + '</div>'; }).join('') : '';
    if (O.rewards) { var rb = O.el('div'); el.insertBefore(rb, h); O.rewards.panel(rb); }
  }
  O.synapse = { chip: chip, graph: graph, panel: panel, retention: retention };
})();
