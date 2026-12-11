/* «Розпакуй дієслово»: замінюємо «ледачі» дієслова (å lage, å gjøre, å slappe av…) точними мікродіями.
   Сценарій = послідовність кроків; кожен крок вчить одну лексичну одиницю (дієслово з формами), яка стає карткою SRS.
   Формат вправи залежить від стадії картки: вибір → конструктор фрази → введення з пропуском → фраза з підказки.
   Фінал: переписати «бідне» речення без табу-форм. Нові слова (дієслова, інгредієнти, фрази) йдуть у картки з джерелом «dc».
   Механіка «sequence» (послідовний процес). Механіка «nuance_matrix» з опису поки не реалізована. */
(function () {
  var O = window.ORD, LAZY = [
    { id: 'lage', inf: 'å lage', uk: 'робити, готувати', taboo: ['lage', 'lager', 'lagde', 'laget'], themes: 'вечеря за рецептом, ремонт, майстрування' },
    { id: 'gjore', inf: 'å gjøre', uk: 'робити', taboo: ['gjøre', 'gjør', 'gjorde', 'gjort'], themes: 'робочий день, прибирання, справи' },
    { id: 'slappe', inf: 'å slappe av', uk: 'відпочивати', taboo: ['slappe', 'slapper', 'slappet'], themes: 'вихідні, відпустка, вечір після роботи' },
    { id: 'ta', inf: 'å ta', uk: 'брати', taboo: ['ta', 'tar', 'tok', 'tatt'], themes: 'дорога, покупки, робота' },
    { id: 'fa', inf: 'å få', uk: 'отримувати', taboo: ['få', 'får', 'fikk', 'fått'], themes: 'пошта, робота, подарунки' },
    { id: 'ha', inf: 'å ha', uk: 'мати', taboo: ['ha', 'har', 'hadde', 'hatt'], themes: 'побут, господарство, сім’я' }
  ];
  /* Вбудований сценарій без ШІ (з опису) */
  var BUILTIN = [{
    id: 'b_laks', core: 'lage', mechanic: 'sequence', title: 'Laks med ovnsbakte grønnsaker', boring: 'I går lagde jeg middag.', tense: 'preteritum',
    ingredients: [{ art: 'en', no: 'laks', uk: 'лосось' }, { art: 'en', no: 'gulrot', uk: 'морква' }, { art: 'en', no: 'rømme', uk: 'сметана' }],
    steps: [
      { hint: 'Очистити моркву', lex: { inf: 'å skrelle', uk: 'чистити (шкірку)', pres: 'skreller', past: 'skrelte', perf: 'har skrelt' }, phrase: 'skrelte gulrøtter', distractors: ['kokte gulrøtter', 'stekte gulrøtter'] },
      { hint: 'Нарізати овочі кубиками', lex: { inf: 'å kutte', uk: 'різати', pres: 'kutter', past: 'kuttet', perf: 'har kuttet' }, phrase: 'kuttet grønnsakene i terninger', distractors: ['smakte på grønnsakene', 'rørte i grønnsakene'] },
      { hint: 'Запекти лосось у духовці', lex: { inf: 'å steke', uk: 'смажити, запікати', pres: 'steker', past: 'stekte', perf: 'har stekt' }, phrase: 'stekte laksen i ovnen', distractors: ['kokte laksen i ovnen', 'skrelte laksen'] }
    ],
    upgraded: 'I går skrelte jeg gulrøtter, kuttet grønnsakene i terninger og stekte laksen i ovnen.', upgradedUk: 'Учора я почистив моркву, нарізав овочі кубиками й запік лосося в духовці.'
  }];
  function U() { return O.state.unpack = O.state.unpack || { sc: [], done: {}, tab: {}, n: 0 }; }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function core(id) { return LAZY.filter(function (c) { return c.id === id; })[0] || LAZY[0]; }
  function norm(s) { return O.fold(String(s || '').replace(/[.,!?;:]+/g, ' ')).replace(/\s+/g, ' ').trim(); }
  function bare(inf) { return String(inf || '').replace(/^å\s+/i, '').trim(); }
  function lexId(lx) { return 'dc:v:' + hash(bare(lx.inf).toLowerCase()); }
  function lexWord(lx, st) {
    var f = [lx.pres && 'presens ' + lx.pres, lx.past && 'preteritum ' + lx.past, lx.perf && 'perfektum ' + lx.perf].filter(Boolean).join(' · ');
    return { id: lexId(lx), deck: 'mine', cat: 'Verb', art: '', no: bare(lx.inf), uk: lx.uk, ex: 'Jeg ' + st.phrase + '.', exUk: '', fact: f, multi: false, forms: f };
  }
  /* Стадія володіння = стан картки: 0 нове, 1 вчу, 2 закріплюю, 3 знаю */
  function stage(id) { var c = O.card(id); if (!c || !c.reps) return 0; if (c.st === 'learn' || c.ivl < 3) return 1; if (c.ivl < 10) return 2; return 3; }

  /* ---- Генерація й перевірка сценарію ---- */
  function cleanScen(j, cr) {
    if (!j || !Array.isArray(j.steps)) throw new Error('ШІ не повернув кроки');
    var taboo = cr.taboo, bad = function (s) { return String(s || '').toLowerCase().split(/[^a-zæøåéèü'’-]+/).some(function (w) { return taboo.indexOf(w) >= 0; }); };
    var steps = j.steps.map(function (s) {
      var lx = s.lex || {}, ph = String(s.phrase || s.expected_phrase || '').trim().replace(/[.!?]+$/, '');
      if (!lx.inf || !lx.past || !lx.uk || !ph || !s.hint) return null;
      if (bad(ph) || ph.toLowerCase().indexOf(String(lx.past).toLowerCase()) < 0) return null;
      var ds = (s.distractors || []).map(String).filter(function (d) { return d && !bad(d) && norm(d) !== norm(ph); }).slice(0, 3); if (ds.length < 2) return null;
      return { hint: String(s.hint).slice(0, 80), lex: { inf: /^å /i.test(lx.inf) ? lx.inf : 'å ' + lx.inf, uk: String(lx.uk).slice(0, 60), pres: lx.pres || '', past: lx.past, perf: lx.perf || '' }, phrase: ph.slice(0, 70), distractors: ds };
    }).filter(Boolean).slice(0, 5);
    if (steps.length < 3) throw new Error('Замало коректних кроків (' + steps.length + ')');
    var up = String(j.upgraded || j.upgraded_example || '').trim();
    return { id: 'a_' + hash(cr.id + Date.now()), core: cr.id, mechanic: 'sequence', title: String(j.title || 'Сценарій').slice(0, 60), boring: String(j.boring || j.boring_prompt || ('I går ' + (cr.inf === 'å lage' ? 'lagde jeg middag.' : 'gjorde jeg noe.'))).slice(0, 90), tense: 'preteritum',
      ingredients: (j.ingredients || []).slice(0, 6).map(function (i) { return { art: i.art || '', no: String(i.no || '').toLowerCase(), uk: String(i.uk || '') }; }).filter(function (i) { return i.no && i.uk; }), steps: steps, upgraded: up, upgradedUk: String(j.upgradedUk || j.upgraded_uk || ''), t: Date.now() };
  }
  function generate(cr, theme) {
    var kn = O.textgen ? O.textgen.knownList() : { list: [] };
    var sys = 'Ти методист норвезької (букмол) для україномовного учня рівня A2→B1. Заміни «ледаче» дієслово ' + cr.inf + ' (' + cr.uk + ') на 3–4 точні дієслова-мікродії у сценарії. ' +
      'Сценарій: ' + (theme || cr.themes) + '. Дії — у минулому часі (preteritum), послідовні й конкретні. Поле phrase — дієслівна фраза БЕЗ підмета (напр. "stekte laksen i ovnen"), у ній має бути форма past цього дієслова. ' +
      'ЖОДНА фраза, підказка чи дистрактор не повинні містити табу-форм: ' + cr.taboo.join(', ') + '. distractors — по 2 правдоподібні, але неправильні за змістом фрази з іншими дієсловами. ingredients — 3–5 іменників/предметів сценарію. ' +
      'Слова, які учень уже знає, використовуй у фразах де можливо: ' + kn.list.slice(0, 80).join(', ') + '. Лише валідний JSON без пояснень і без подвійних лапок усередині текстових значень. Формат: {"title":"","boring":"бідне речення з ' + cr.inf + ' у preteritum","ingredients":[{"art":"en/ei/et","no":"","uk":""}],' +
      '"steps":[{"hint":"що зробити українською","lex":{"inf":"å ...","uk":"","pres":"","past":"","perf":"har ..."},"phrase":"","distractors":["",""]}],"upgraded":"одне детальне речення з усіма діями","upgradedUk":""}';
    function once() { return O.aiJson(sys, [{ role: 'user', content: 'Згенеруй сценарій.' }], 2200).then(function (j) { return cleanScen(j, cr); }); }
    /* ШІ іноді повертає зламаний JSON або сценарій з табу: одна повторна спроба */
    return once().catch(function (e) { if (/ключ|key|мереж|network|429|quota|ліміт/i.test(String(e && e.message))) throw e; return once(); });
  }

  /* ---- Інтерфейс ---- */
  function intro(box, back) {
    var u = U(), h = '<h3>🧱 Розпакуй дієслово</h3><p class="dim small">Замість «lage», «gjøre», «slappe av» — точні дієслова. Кожен сценарій дає нові слова: дієслова, предмети й готові фрази йдуть у картки.</p><div class="row" id="upc">' +
      LAZY.map(function (c, i) { return '<button class="chip' + (i === 0 ? ' on' : '') + '" data-c="' + c.id + '">' + O.esc(c.inf) + '</button>'; }).join('') + '</div>' +
      '<input id="upt" class="inp" placeholder="Тема (необов’язково): тако, лосось, ремонт, вихідні…"><div class="row"><button class="btn" id="upg">✨ Новий сценарій (ШІ)</button><button class="btn ghost" id="upb">Приклад без ШІ</button></div><div class="dim small" id="ups"></div>';
    if (u.sc.length) h += '<h4>Збережені сценарії</h4>' + u.sc.map(function (s, i) { var d = u.done[s.id]; return '<button class="srow" data-i="' + i + '"><b>' + O.esc(s.title) + '</b><span class="dim small">' + O.esc(core(s.core).inf) + ' · ' + s.steps.length + ' кроки' + (d ? ' · ✓ ' + d.ok + '/' + d.n : '') + '</span></button>'; }).join('');
    box.innerHTML = h; var cur = LAZY[0].id;
    O.$$('#upc .chip', box).forEach(function (b) { b.onclick = function () { cur = b.getAttribute('data-c'); O.$$('#upc .chip', box).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    box.querySelector('#upb').onclick = function () { run(box, BUILTIN[0]); };
    box.querySelector('#upg').onclick = function () {
      var st = box.querySelector('#ups'), b = this; b.disabled = true; st.textContent = 'Генерую сценарій…';
      generate(core(cur), box.querySelector('#upt').value.trim()).then(function (s) { u.sc = [s].concat(u.sc).slice(0, 30); O.save(); run(box, s); }).catch(function (e) { b.disabled = false; st.textContent = 'Не вдалося: ' + (e && e.message || 'помилка ШІ') + '. Спробуй ще раз або відкрий приклад без ШІ.'; });
    };
    O.$$('.srow', box).forEach(function (b) { b.onclick = function () { run(box, u.sc[+b.getAttribute('data-i')]); }; });
  }
  var R = null;
  function run(box, sc) {
    var cr = core(sc.core);
    R = { sc: sc, cr: cr, i: 0, ok: 0, first: 0, n: sc.steps.length, t0: Date.now(), newV: 0 };
    /* Усе, що зустрілось у сценарії, одразу в словнику (для читання й генерації текстів), без карток */
    var ref = sc.title; sc.steps.forEach(function (s) { O.dictAdd(lexWord(s.lex, s), { src: 'dc', ref: ref }); }); sc.ingredients.forEach(function (g) { O.dictAdd(ingWord(g), { src: 'dc', ref: ref }); });
    box.innerHTML = '<h3>🧱 ' + O.esc(sc.title) + '</h3><div class="panel"><div class="dim small">Бідне речення</div><div class="big no">' + O.esc(sc.boring) + '</div><div class="dim small">Ми замінимо ' + O.esc(cr.inf) + ' на ' + R.n + ' точні дії. Нові слова:</div><div class="row">' +
      sc.ingredients.map(function (g) { return '<span class="tag">' + O.esc((g.art ? g.art + ' ' : '') + g.no) + ' — ' + O.esc(g.uk) + '</span>'; }).join('') + '</div></div><div id="upx"></div>';
    step(box);
  }
  function ingWord(g) { return { id: 'dc:n:' + hash(g.no), deck: 'mine', cat: 'Mine', art: g.art || '', no: g.no, uk: g.uk, ex: '', exUk: '', fact: '', multi: false }; }
  function step(box) {
    var x = box.querySelector('#upx'), sc = R.sc;
    if (R.i >= R.n) return final(box, x);
    var st = sc.steps[R.i], w = lexWord(st.lex, st); if (!O.card(w.id)) { O.addWord(w, { src: 'dc', ref: sc.title, auto: true }); R.newV++; } var sg = stage(w.id), t0 = Date.now(), tries = 0;
    var head = '<div class="dim small">Крок ' + (R.i + 1) + ' з ' + R.n + ' · стадія ' + sg + '</div><div class="panel"><div class="big">' + O.esc(st.hint) + '</div><div class="dim small">Дієслово: <b class="no">' + O.esc(st.lex.inf) + '</b> — ' + O.esc(st.lex.uk) + (sg <= 1 ? ' (' + O.esc(st.lex.past) + ')' : '') + '</div><div id="upa"></div><div id="upm" class="dim small"></div></div>';
    x.innerHTML = head; var a = x.querySelector('#upa'), m = x.querySelector('#upm');
    function done(ok, usedHint) {
      var g = ok ? (tries === 0 && !usedHint ? 3 : 2) : 1; R.i++; if (ok) { R.ok++; if (tries === 0) R.first++; } var nc = O.grade(w.id, g, Date.now() - t0, sg >= 2 ? 'type' : 'recog');
      m.innerHTML = (ok ? '✓ ' : '✗ ') + '<b class="no">Jeg ' + O.esc(st.phrase) + '.</b> ' + O.esc(st.lex.inf) + ': ' + O.esc(w.fact); O.sfx && O.sfx(ok ? 'ok' : 'bad');
      var nb = O.el('button', 'btn', R.i >= R.n ? 'Фінал →' : 'Далі →'); nb.onclick = function () { step(box); }; m.appendChild(O.el('div')); m.lastChild.appendChild(nb);
    }
    function check(ans) { return norm(ans) === norm(st.phrase); }
    if (sg === 0) {
      var opts = O.shuffle([st.phrase].concat(st.distractors)); a.innerHTML = opts.map(function (o, i) { return '<button class="btn ghost opt" data-i="' + i + '">' + O.esc(o) + '</button>'; }).join('');
      O.$$('.opt', a).forEach(function (b) { b.onclick = function () { var ok = check(opts[+b.getAttribute('data-i')]); O.$$('.opt', a).forEach(function (z) { z.disabled = true; z.classList.toggle('ok', check(opts[+z.getAttribute('data-i')])); }); if (!ok) { tries++; b.classList.add('bad'); } done(ok); }; });
    } else if (sg === 1) {
      var parts = O.shuffle(st.phrase.split(/\s+/)), picked = []; a.innerHTML = '<div class="row" id="upo" style="min-height:2.4em"></div><div class="row" id="upp"></div><div class="row"><button class="btn ghost" id="upu">↺ Скинути</button><button class="btn" id="upk">Перевірити</button></div>';
      function paint() { a.querySelector('#upo').innerHTML = picked.map(function (p) { return '<span class="tag">' + O.esc(p) + '</span>'; }).join(' '); a.querySelector('#upp').innerHTML = parts.map(function (p, i) { return picked.indexOf(i) >= 0 ? '' : '<button class="chip" data-i="' + i + '">' + O.esc(p) + '</button>'; }).join(''); O.$$('#upp .chip', a).forEach(function (b) { b.onclick = function () { picked.push(+b.getAttribute('data-i')); paint(); }; }); a.querySelector('#upo').innerHTML = picked.map(function (i) { return '<span class="tag">' + O.esc(parts[i]) + '</span>'; }).join(' '); }
      paint(); a.querySelector('#upu').onclick = function () { picked = []; paint(); };
      a.querySelector('#upk').onclick = function () { var ans = picked.map(function (i) { return parts[i]; }).join(' '); if (picked.length < parts.length) { m.textContent = 'Збери всю фразу.'; return; } if (check(ans)) done(true); else { tries++; if (tries >= 2) done(false); else { m.textContent = 'Не зовсім. Спробуй ще раз.'; picked = []; paint(); } } };
    } else {
      var cloze = sg === 2, rx = new RegExp('\\b' + st.lex.past.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i'), shown = cloze && rx.test(st.phrase) ? st.phrase.replace(rx, '_____') : '';
      a.innerHTML = (shown ? '<div class="big no">Jeg ' + O.esc(shown) + '.</div>' : '') + '<input class="inp" id="upi" autocomplete="off" autocapitalize="off" placeholder="' + (shown ? 'Пропущене слово (preteritum)' : 'Фраза норвезькою без підмета') + '"><div class="row"><button class="btn" id="upk">Перевірити</button><button class="btn ghost" id="upr">Не знаю</button></div>';
      var inp = a.querySelector('#upi'); inp.focus();
      function submit() { var v = inp.value.trim(); if (!v) return; var ok = shown ? norm(v) === norm(st.lex.past) : check(v); if (ok) done(true); else { tries++; if (tries >= 2) done(false); else m.textContent = 'Не зовсім. Підказка: ' + st.lex.past.charAt(0) + '…'; } }
      a.querySelector('#upk').onclick = submit; inp.onkeydown = function (e) { if (e.key === 'Enter') submit(); }; a.querySelector('#upr').onclick = function () { tries = 2; done(false); };
    }
  }
  function final(box, x) {
    var sc = R.sc, cr = R.cr, u = U(), added = 0, phraseN = 0;
    /* нові слова в картки: інгредієнти й короткі фрази (довгий текст у картки не йде) */
    sc.ingredients.forEach(function (g) { if (O.addWord(ingWord(g), { src: 'dc', ref: sc.title, auto: true })) added++; });
    sc.steps.forEach(function (s) { var ph = 'Jeg ' + s.phrase; if (ph.length <= 44 && O.addWord({ id: 'dc:p:' + hash(ph.toLowerCase()), deck: 'mine', cat: 'Mine', art: '', no: ph, uk: s.hint, ex: '', exUk: '', fact: 'Фраза зі сценарію «' + sc.title + '»', multi: true }, { src: 'dc', ref: sc.title, auto: true })) { phraseN++; } });
    u.done[sc.id] = { t: Date.now(), ok: R.ok, n: R.n }; u.n++; O.state.xp += 10 + R.ok * 3; O.save();
    x.innerHTML = '<div class="panel"><h4>Апгрейд: перепиши бідне речення</h4><div class="big no">' + O.esc(sc.boring) + '</div><div class="dim small">Напиши одне детальне речення (preteritum) з 2+ дієсловами зі сценарію. Табу: <b>' + O.esc(cr.taboo.join(', ')) + '</b></div>' +
      '<textarea id="upw" rows="3" class="inp" placeholder="I går …"></textarea><div class="row"><button class="btn" id="upk">Перевірити</button><button class="btn ghost" id="ups">Показати зразок</button></div><div id="upm" class="small"></div></div>' +
      '<div class="dim small">Кроків: ' + R.ok + '/' + R.n + ' (з першої спроби: ' + R.first + '). Нових карток: ' + (R.newV + added + phraseN) + ' (дієслова: ' + R.newV + ', предмети: ' + added + ', фрази: ' + phraseN + ').</div>';
    var m = x.querySelector('#upm'), tries = 0;
    x.querySelector('#ups').onclick = function () { m.innerHTML = '<b class="no">' + O.esc(sc.upgraded) + '</b><div class="dim">' + O.esc(sc.upgradedUk) + '</div>'; save(m); };
    x.querySelector('#upk').onclick = function () {
      var v = x.querySelector('#upw').value.trim(); if (!v) return; var viol = [], low = v.toLowerCase().split(/[^a-zæøåéèü'’-]+/).filter(Boolean);
      low.forEach(function (w) { if (cr.taboo.indexOf(w) >= 0 && viol.indexOf(w) < 0) viol.push(w); });
      var used = sc.steps.filter(function (s) { return [s.lex.past, s.lex.pres, bare(s.lex.inf)].some(function (f) { return f && low.indexOf(String(f).toLowerCase()) >= 0; }); });
      if (viol.length) { u.tab[cr.id] = (u.tab[cr.id] || 0) + 1; O.save(); tries++; m.innerHTML = '<span class="bad">✗ Табу: <b>' + O.esc(viol.join(', ')) + '</b>.</span> Заміни на точне дієслово зі сценарію: ' + sc.steps.map(function (s) { return '<b>' + O.esc(s.lex.past) + '</b>'; }).join(', ') + '.'; return; }
      if (used.length < 2) { m.innerHTML = 'Використано дієслів зі сценарію: ' + used.length + '. Потрібно щонайменше 2: ' + sc.steps.map(function (s) { return '<b>' + O.esc(s.lex.past) + '</b>'; }).join(', ') + '.'; return; }
      if (O.mind && O.mind.used) O.mind.used(v, []); O.state.xp += 15; O.save(); O.sfx && O.sfx('done');
      m.innerHTML = '<span class="ok">✓ Без табу, дієслів зі сценарію: ' + used.length + '.</span> Зразок: <b class="no">' + O.esc(sc.upgraded) + '</b>'; save(m, v); 
    };
    function save(host, mine) {
      var b = O.el('button', 'btn ghost', '📖 Зберегти як текст для читання'); host.appendChild(O.el('div')); host.lastChild.appendChild(b);
      b.onclick = function () { var pairs = [[sc.upgraded, sc.upgradedUk || '—']]; if (mine) pairs.push([mine, '(твій варіант)']); O.state.myStories = [{ id: 'dcs_' + hash(sc.id), title: sc.title, lvl: 'B1', s: pairs, no: pairs.map(function (p) { return p[0]; }).join(' '), uk: pairs.map(function (p) { return p[1]; }).join(' '), mine: true }].concat((O.state.myStories || []).filter(function (s) { return s.id !== 'dcs_' + hash(sc.id); })).slice(0, 200); O.save(); b.disabled = true; b.textContent = '✓ У «Історіях»'; };
    }
    var again = O.el('div', 'row'); again.innerHTML = '<button class="btn ghost" id="upn">Інший сценарій</button>'; x.appendChild(again); again.querySelector('#upn').onclick = function () { intro(box); };
  }
  O.renderUnpack = function (box) { intro(box); };
  O.unpack = { LAZY: LAZY, BUILTIN: BUILTIN, generate: generate, clean: cleanScen, cur: function () { return R; }, stage: stage };
})();
