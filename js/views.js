/* Екрани «Слова» (бібліотека) і «Налаштування». */
(function () {
  var O = window.ORD;
  var STATE_UK = { new: 'нове', learn: 'навчання', young: 'молоде', mature: 'зріле' };
  O.renderWords = function (root) {
    var f = { q: '', deck: 'all', st: 'all' };
    root.innerHTML = '<h2>Слова</h2><div id="winbox"></div><div class="row"><input id="wq" placeholder="Пошук (норвезькою чи українською)"><select id="wd"><option value="all">Усі колоди</option><option value="core">Основа (142)</option><option value="life">Життя</option><option value="work">Робота й побут</option><option value="mine">Мої</option></select><select id="ws"><option value="all">Усі стани</option><option value="none">Не в картках</option><option value="new">Нові</option><option value="learn">Навчання</option><option value="young">Молоді</option><option value="mature">Зрілі</option></select></div><div class="dim small" id="wc"></div><div id="wl"></div>';
    /* Вхідні: картки, які додалися самі (генерація текстів, «Розпакуй»). Залишити або прибрати. */
    function inbox() {
      var box = root.querySelector('#winbox'), ids = Object.keys(O.state.cards).filter(function (id) { return O.state.cards[id].auto && O.wordById[id]; }).sort(function (a, b) { return O.state.cards[b].auto - O.state.cards[a].auto; });
      if (!ids.length) { box.innerHTML = ''; return; }
      box.innerHTML = '<div class="panel"><b>📥 Вхідні: ' + ids.length + '</b> <span class="dim small">слова, що додались самі. ✓ залишити, ✕ прибрати.</span><div id="wib">' + ids.slice(0, 15).map(function (id) { var w = O.wordById[id], p = (O.state.prov || {})['id:' + id], a = p && p.a; return '<div class="mrow" data-id="' + O.esc(id) + '"><span><b>' + O.esc(O.label(w)) + '</b> — ' + O.esc(w.uk) + (a && a.r ? ' <small class="dim">«' + O.esc(a.r) + '»</small>' : '') + '</span><span><button class="btn ghost" data-keep>✓</button> <button class="btn ghost" data-drop>✕</button></span></div>'; }).join('') + '</div><div class="row"><button class="btn ghost" id="wik">✓ Залишити всі</button></div></div>';
      box.querySelector('#wib').onclick = function (e) { var row = e.target.closest('.mrow'); if (!row) return; var id = row.getAttribute('data-id'); if (e.target.hasAttribute('data-keep')) { delete O.state.cards[id].auto; O.save(); } else if (e.target.hasAttribute('data-drop')) O.delWord(id); else return; inbox(); draw(); };
      box.querySelector('#wik').onclick = function () { ids.forEach(function (id) { delete O.state.cards[id].auto; }); O.save(); inbox(); };
    }
    function draw() {
      var q = f.q.toLowerCase(), now = Date.now(), list = O.words.filter(function (w) {
        if (f.deck !== 'all' && w.deck !== f.deck) return false;
        var c = O.card(w.id), st = c ? O.srs.maturity(c) : 'none'; if (f.st !== 'all' && st !== f.st) return false;
        return !q || w.no.toLowerCase().indexOf(q) >= 0 || w.uk.toLowerCase().indexOf(q) >= 0;
      });
      root.querySelector('#wc').textContent = 'Показано ' + Math.min(list.length, 150) + ' із ' + list.length;
      root.querySelector('#wl').innerHTML = list.slice(0, 150).map(function (w) {
        var c = O.card(w.id), st = c ? O.srs.maturity(c) : 'none', due = c && O.srs.isDue(c, now);
        return '<div class="mrow" data-id="' + O.esc(w.id) + '"><span><b>' + O.esc(O.label(w)) + '</b> — ' + O.esc(w.uk) + ' <small class="dim">' + O.esc(O.catName(w.cat)) + '</small></span><span class="tag ' + (due ? 'warn' : '') + '">' + (st === 'none' ? '—' : STATE_UK[st] + (c.susp ? ', відкладено' : '') + (due ? ', до повтор.' : '')) + '</span><button class="icon" data-say>🔊</button>' + (c ? '<button class="btn ghost" data-susp>' + (c.susp ? 'Повернути' : 'Відкласти') + '</button> <button class="btn ghost" data-del title="Видалити картку">✕</button>' : '<button class="btn ghost" data-add>+ вчити</button>') + '</div>';
      }).join('');
    }
    root.querySelector('#wq').oninput = function (e) { f.q = e.target.value; draw(); }; root.querySelector('#wd').onchange = function (e) { f.deck = e.target.value; draw(); }; root.querySelector('#ws').onchange = function (e) { f.st = e.target.value; draw(); };
    root.querySelector('#wl').onclick = function (e) {
      var row = e.target.closest('.mrow'); if (!row) return; var w = O.wordById[row.getAttribute('data-id')];
      if (e.target.hasAttribute('data-say')) O.speak(w.no); else if (e.target.hasAttribute('data-add')) { O.addWord(w, { pri: true }); draw(); } else if (e.target.hasAttribute('data-susp')) { var c = O.card(w.id); c.susp = !c.susp; O.save(); draw(); } else if (e.target.hasAttribute('data-del')) { if (e.target.getAttribute('data-sure')) { O.delWord(w.id); inbox(); draw(); } else { e.target.setAttribute('data-sure', '1'); e.target.textContent = 'Точно?'; } }
    };
    inbox(); draw();
  };
  O.renderSettings = function (root) {
    var s = O.state.settings, vs = O.norwegianVoices();
    root.innerHTML = '<h2>Налаштування</h2><div class="form">' +
      '<label>Нових слів на день <input type="number" id="sn" min="0" max="60" value="' + s.newPerDay + '"></label>' +
      '<label>Довжина сесії, хв (≈3 вправи за хвилину) <input type="number" id="sl" min="3" max="90" value="' + s.sessionLen + '"></label>' +
      '<label>Голос <select id="sv"><option value="">авто</option>' + vs.map(function (v) { return '<option' + (v.name === s.voice ? ' selected' : '') + ' value="' + O.esc(v.name) + '">' + O.esc(v.name + ' (' + v.lang + ')') + '</option>'; }).join('') + '</select></label>' +
      (vs.length ? '' : '<p class="warn small">Норвезького голосу в системі не знайдено. На Mac: Системні налаштування → Спеціальні можливості → Промовляти вміст → Системний голос → Керувати голосами → Norsk (Nora, Henrik), потім перезапусти браузер.</p>') +
      '<label>Швидкість мови <input type="range" id="sr" min="0.5" max="1.2" step="0.05" value="' + s.rate + '"> <span id="srv">' + s.rate + '</span></label>' +
      '<label><input type="checkbox" id="sa"' + (s.autoSpeak ? ' checked' : '') + '> Озвучувати автоматично</label><label><input type="checkbox" id="sf"' + (s.sfx ? ' checked' : '') + '> Звукові ефекти</label>' +
      '<div class="row"><button class="btn ghost" id="stest">🔊 Тест голосу</button></div>' +
      '<h3>Голос Gemini</h3><p class="dim small">Озвучує твоїм ключем Gemini замість системного голосу. Кожне нове слово чи речення — один платний запит, повторне береться з кешу на пристрої. Ціну запиту дивись у Google AI Studio; тут рахується лише кількість запитів. Якщо щось не вийшло, говорить системний голос.</p>' +
      '<label><input type="checkbox" id="sg"' + (s.gTts ? ' checked' : '') + '> Озвучувати голосом Gemini</label>' +
      '<label>Голос <select id="sgv">' + (O.gtts ? O.gtts.VOICES : ['Kore']).map(function (v) { return '<option' + ((s.gVoice || 'Kore') === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select></label>' +
      '<label>Нових запитів на день, максимум <input type="number" id="sgc" min="10" max="2000" value="' + (s.gCap || 150) + '"></label>' +
      '<div class="row"><button class="btn ghost" id="sgt">🔊 Тест голосу Gemini</button></div><div class="dim small" id="sgo">Сьогодні запитів: ' + (O.gtts ? O.gtts.used() : 0) + '</div>' +
      '<h3>Асоціації для важких слів</h3><p class="dim small">Для слів, які не запам’ятовуються (2+ провали), у відповіді з’являється кнопка «Придумати асоціацію»: ШІ підбирає схоже за звучанням слово й сцену. Малює Gemini: кожне зображення — платний запит, зберігається лише на цьому пристрої.</p>' +
      '<label><input type="checkbox" id="smn"' + (s.mnPic === false ? '' : ' checked') + '> Малювати зображення (Gemini)</label><label>Зображень на день, максимум <input type="number" id="smc" min="1" max="100" value="' + (s.mnCap || 10) + '"></label></div>' +
      '<h3>Дані</h3><p class="dim small">Прогрес зберігається в цьому браузері (localStorage). Нижче можна зберегти копію у файл і відновити її. Ключі ШІ у файл не потрапляють. Імпорт додає відсутнє й не стирає наявне.</p><div class="row"><button class="btn ghost" id="sx">Експорт JSON</button><label class="btn ghost">Імпорт JSON<input type="file" id="si" accept="application/json" hidden></label></div>' +
      '<p class="dim small">Картки: ' + Object.keys(O.state.cards).length + ', повторень у журналі: ' + O.state.log.length + ', слів із тексту: ' + Object.keys(O.state.userWords).length + '. Дані зберігаються в цьому браузері.</p>';
    function bind(id, fn) { root.querySelector(id).onchange = function (e) { fn(e.target); O.save(); }; }
    bind('#sn', function (t) { s.newPerDay = Math.max(0, +t.value || 0); }); bind('#sl', function (t) { s.sessionLen = Math.max(3, +t.value || 20); }); bind('#sv', function (t) { s.voice = t.value; }); bind('#sg', function (t) { s.gTts = t.checked; }); bind('#smn', function (t) { s.mnPic = t.checked; }); bind('#smc', function (t) { s.mnCap = Math.max(1, Math.min(100, +t.value || 10)); }); bind('#sgv', function (t) { s.gVoice = t.value; }); bind('#sgc', function (t) { s.gCap = Math.max(10, Math.min(2000, +t.value || 150)); });
    root.querySelector('#sgt').onclick = function () { var o = root.querySelector('#sgo'); o.textContent = 'Пробую…'; if (!(O.gem && O.gem.has())) { o.textContent = 'Немає ключа Gemini (Профіль → Ключі ШІ).'; return; } O.gtts.test().then(function (r) { o.textContent = r.ok ? '✓ Працює, звучить у наступному запиті. Запитів сьогодні: ' + O.gtts.used() : 'Не вийшло: ' + (r.status || r.code || '') + ' ' + (r.msg || ''); if (r.ok) { var was = s.gTts; s.gTts = true; O.speak('Hei! Dette er en test av stemmen.'); s.gTts = was; } }); };
    bind('#sa', function (t) { s.autoSpeak = t.checked; }); bind('#sf', function (t) { s.sfx = t.checked; });
    root.querySelector('#sr').oninput = function (e) { s.rate = +e.target.value; root.querySelector('#srv').textContent = s.rate; O.save(); };
    root.querySelector('#stest').onclick = function () { O.speak('Hei, jeg heter Vasyl, og jeg lærer norsk.'); };
    root.querySelector('#sx').onclick = function () { var a = O.el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(O.state, null, 1)], { type: 'application/json' })); a.download = 'ord-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); };
    root.querySelector('#si').onchange = function (e) {
      var fl = e.target.files[0]; if (!fl) return; var r = new FileReader(); r.onload = function () {
        try { var o = JSON.parse(r.result), n = 0; Object.keys(o.cards || {}).forEach(function (k) { if (!O.state.cards[k]) { O.state.cards[k] = o.cards[k]; n++; } });
          Object.keys(o.userWords || {}).forEach(function (k) { if (!O.state.userWords[k]) O.state.userWords[k] = o.userWords[k]; });
          var have = {}; O.state.log.forEach(function (x) { have[x.t + ':' + x.id] = 1; }); (o.log || []).forEach(function (x) { if (!have[x.t + ':' + x.id]) O.state.log.push(x); }); O.state.log.sort(function (a, b) { return a.t - b.t; });
          Object.keys(o.known || {}).forEach(function (k) { O.state.known[k] = 1; }); O.registerWords(); O.save(); O.toast('Додано карток: ' + n); O.renderSettings(root); } catch (x) { O.toast('Невірний JSON'); }
      }; r.readAsText(fl);
    };
  };
})();
