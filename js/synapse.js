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

  /* ---- Граф «звідки слова» ----
     Ліворуч джерела (де слово зустрілось), праворуч слова. Лінія джерело → слово: скільки разів слово прийшло звідти (товщина).
     Дуги справа: слова зустрічались в одному контексті. Тап по джерелу або слову підсвічує його зв'язки. */
  var SRC = [['tr', '🌐', 'Переклад', ['translate']], ['rd', '👁', 'Читання', ['lookup']], ['ai', '💬', 'Чат з ШІ', ['text']], ['pr', '🎯', 'Вправи', ['answer', 'game']]];
  function graph(host) {
    var T = O.mind.TR(), L = O.mind.LK(), now = Date.now(), sel = null;
    var keys = Object.keys(T).sort(function (a, b) { var sa = T[a].n + (now - T[a].t < 864e5 ? 2 : 0), sb = T[b].n + (now - T[b].t < 864e5 ? 2 : 0); return sb - sa || T[b].t - T[a].t; }).slice(0, 12);
    if (keys.length < 2) { host.innerHTML = '<div class="dim small">Граф з’явиться, коли ти перекладатимеш і читатимеш: кожне слово лишає слід, навіть якщо ти його не додав.</div>'; return; }
    function label(k) { if (k.indexOf('id:') === 0) { var w = O.wordById[k.slice(3)]; return w ? w.no : k; } return k.slice(2); }
    function state(k) { if (k.indexOf('id:') !== 0) return 'trace'; var id = k.slice(3); return O.card(id) ? 'card' : ((O.state.seenW || {})[id] ? 'dict' : 'trace'); }
    function cnt(k, src) { var n = 0; src[3].forEach(function (x) { n += (T[k].s || {})[x] || 0; }); return n; }
    var W = 340, top = 28, step = 26, H = top + keys.length * step + 6, sy = {}, wy = {}, srcs = SRC.filter(function (x) { return keys.some(function (k) { return cnt(k, x) > 0; }); });
    var gap = (H - 20) / Math.max(1, srcs.length); srcs.forEach(function (x, i) { sy[x[0]] = 18 + gap * (i + 0.5); });
    keys.forEach(function (k, i) { wy[k] = top + i * step + 8; });
    var arcs = []; Object.keys(L).forEach(function (k) { var p = k.split('|'); if (wy[p[0]] != null && wy[p[1]] != null && L[k].n >= 1) arcs.push([p[0], p[1], L[k].n]); });
    arcs.sort(function (a, b) { return b[2] - a[2]; }); arcs = arcs.slice(0, 10);
    function draw() {
      var rel = {}, relS = {};
      if (sel) { if (sel.t === 'w') { rel[sel.k] = 1; srcs.forEach(function (x) { if (cnt(sel.k, x) > 0) relS[x[0]] = 1; }); arcs.forEach(function (a) { if (a[0] === sel.k) rel[a[1]] = 1; if (a[1] === sel.k) rel[a[0]] = 1; }); } else { relS[sel.k] = 1; keys.forEach(function (k) { var x = srcs.filter(function (y) { return y[0] === sel.k; })[0]; if (x && cnt(k, x) > 0) rel[k] = 1; }); } }
      var o = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Звідки слова: джерела зліва, слова справа, дуги — слова з одного контексту">';
      arcs.forEach(function (a) { var y1 = wy[a[0]], y2 = wy[a[1]], bx = 312 + Math.min(22, Math.abs(y2 - y1) / 6), on = !sel || (sel.t === 'w' && (a[0] === sel.k || a[1] === sel.k)); o += '<path class="arc' + (on ? '' : ' off') + '" d="M298 ' + y1 + ' C' + bx + ' ' + y1 + ' ' + bx + ' ' + y2 + ' 298 ' + y2 + '" style="stroke-width:' + Math.min(3, 0.8 + a[2] * 0.5).toFixed(1) + '"/>'; });
      keys.forEach(function (k) { srcs.forEach(function (x) { var n = cnt(k, x); if (!n) return; var on = !sel || (sel.t === 'w' ? sel.k === k : sel.k === x[0]); o += '<line class="se s-' + x[0] + (on ? '' : ' off') + '" x1="104" y1="' + sy[x[0]] + '" x2="186" y2="' + wy[k] + '" style="stroke-width:' + Math.min(4, 0.8 + n * 0.6).toFixed(1) + '"/>'; }); });
      srcs.forEach(function (x) { var tot = keys.reduce(function (n, k) { return n + cnt(k, x); }, 0), on = !sel || relS[x[0]]; o += '<g class="sn s-' + x[0] + (on ? '' : ' off') + (sel && sel.t === 's' && sel.k === x[0] ? ' sel' : '') + '" data-s="' + x[0] + '"><rect x="6" y="' + (sy[x[0]] - 15) + '" width="98" height="30" rx="8"/><text x="14" y="' + (sy[x[0]] + 4) + '">' + x[1] + ' ' + x[2] + '</text><text class="c" x="98" y="' + (sy[x[0]] + 4) + '" text-anchor="end">' + tot + '</text></g>'; });
      keys.forEach(function (k) { var st = state(k), on = !sel || rel[k], pri = k.indexOf('id:') === 0 && O.card(k.slice(3)) && O.card(k.slice(3)).pri; o += '<g class="wd ' + st + (on ? '' : ' off') + (sel && sel.t === 'w' && sel.k === k ? ' sel' : '') + '" data-k="' + O.esc(k) + '"><circle cx="190" cy="' + wy[k] + '" r="5.5"/>' + (st === 'dict' ? '<path d="M190 ' + (wy[k] - 5.5) + ' a5.5 5.5 0 0 1 0 11z"/>' : '') + '<text x="201" y="' + (wy[k] + 4) + '">' + O.esc(label(k)) + (pri ? ' ★' : '') + '</text></g>'; });
      host.firstChild.innerHTML = o + '</svg>';
      var info = host.querySelector('.syi'), t = '';
      if (sel && sel.t === 'w') { var near = arcs.filter(function (a) { return a[0] === sel.k || a[1] === sel.k; }).map(function (a) { return label(a[0] === sel.k ? a[1] : a[0]); }); t = '<b>' + O.esc(label(sel.k)) + '</b>: ' + srcs.filter(function (x) { return cnt(sel.k, x) > 0; }).map(function (x) { return x[1] + ' ' + x[2] + ' ×' + cnt(sel.k, x); }).join(' · ') + (near.length ? ' · разом із: ' + near.map(O.esc).join(', ') : ' · спільного контексту ще не було'); }
      else if (sel) { var xx = srcs.filter(function (y) { return y[0] === sel.k; })[0]; t = '<b>' + xx[1] + ' ' + xx[2] + '</b>: ' + keys.filter(function (k) { return cnt(k, xx) > 0; }).map(function (k) { return O.esc(label(k)) + ' ×' + cnt(k, xx); }).join(', '); }
      else t = 'Тапни джерело або слово, щоб побачити зв’язки.';
      info.innerHTML = t;
    }
    host.innerHTML = '<div class="sv"></div><div class="syi small"></div><div class="dim small sleg">Коло: повністю залите — у картках, наполовину — у словнику без картки, порожнє — лише слід. ★ — пріоритет у повторенні.<br>Лінії: звідки слово прийшло (товщина — скільки разів). Дуги справа: слова з одного контексту. Показано до 12 слів.</div>';
    host.firstChild.onclick = function (e) { var el = e.target.closest && e.target.closest('[data-s],[data-k]'); if (!el) { sel = null; return draw(); } var n = el.hasAttribute('data-s') ? { t: 's', k: el.getAttribute('data-s') } : { t: 'w', k: el.getAttribute('data-k') }; sel = sel && sel.t === n.t && sel.k === n.k ? null : n; draw(); };
    draw();
  }
  function panel(el) {
    var h = O.el('div'); el.appendChild(h);
    h.innerHTML = '<div class="panel"><b>🕸 Зв’язки</b><div class="syng"></div><div class="synf"></div></div>';
    graph(h.querySelector('.syng'));
    var f = O.mind.feed.slice(0, 5); h.querySelector('.synf').innerHTML = f.length ? '<div class="dim small">Останні реакції:</div>' + f.map(function (r) { return '<div class="small">' + ({ lookup: '👁', translate: '🌐', add: '✨', answer: '🎯', game: '🎮' }[r.type] || '•') + ' ' + O.esc(String((r.info && (r.info.word || (O.wordById[r.info.id] || {}).no)) || r.type)) + '</div>'; }).join('') : '';
    if (O.rewards) { var rb = O.el('div'); el.insertBefore(rb, h); O.rewards.panel(rb); }
  }
  O.synapse = { chip: chip, graph: graph, panel: panel };
})();
