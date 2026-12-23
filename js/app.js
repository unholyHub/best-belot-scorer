/* Best Belot Scorer – интерфейс. Всичко се пази в localStorage. */
(function () {
  'use strict';
  var B = window.Belot;
  var KEY = 'belot-scorer-v1';
  var SKEY = 'belot-scorer-draft-v1';   // недовършеното раздаване (оцелява при рефреш)
  var VERSION = 'v31';
  var SHARE_URL = 'https://unholyhub.github.io/best-belot-scorer/';
  var DEV = {
    name: 'Живко Кабаиванов',
    github: 'https://github.com/unholyHub',
    repo: 'https://github.com/unholyHub/best-belot-scorer'
  };
  var app = document.getElementById('app');
  var dialog = document.getElementById('dialog');

  var TARGETS = [101, 151, 301, 501];   // до колко точки може да се играе
  var DEFAULTS = { target: 151, capoNoExit: true, ntCapoDouble: false, wakeLock: true, theme: 'auto' };
  var store = load();
  var view = { name: 'home' };
  var draft = null;       // раздаването, което се въвежда
  var installEvent = null;
  var storageOk = true;
  var splash = document.getElementById('splash');   // заставка при стартиране (докосване я затваря)
  var wide = matchMedia('(min-width: 820px)');

  /* ---------- данни ---------- */
  function load() {
    var data = null;
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* повредени/недостъпни данни */ }
    data = data && Array.isArray(data.games) ? data : { games: [], currentId: null };
    data.settings = Object.assign({}, DEFAULTS, data.settings);
    // имената се пазят отделно от игрите, за да остават и след изтриването им
    if (!Array.isArray(data.names)) {
      if (data.games[0]) data.lastSetup = { teams: data.games[0].teams.slice(), players: data.games[0].players.slice() };
      data.names = [];
      data.games.slice().reverse().forEach(function (g) { rememberNames(data, g.players); });
    }
    return data;
  }
  function rememberNames(data, names) { // най-скоро използваните са отпред
    names.slice().reverse().forEach(function (n) {
      if (typeof n !== 'string' || !n) return;
      data.names = [n].concat(data.names.filter(function (x) { return x !== n; })).slice(0, 30);
    });
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); storageOk = true; }
    catch (e) { storageOk = false; toast('Грешка: данните не могат да се запазят на това устройство.'); }
  }
  function game() { return store.games.find(function (g) { return g.id === store.currentId; }) || null; }
  function state(g) { return B.replay(g.deals, g); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- помощни ---------- */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) child.forEach(function (c) { append(el, c); });
    else el.appendChild(typeof child === 'object' ? child : document.createTextNode(String(child)));
  }
  function btn(label, cls, onclick, attrs) {
    return h('button', Object.assign({ type: 'button', class: cls, onclick: onclick }, attrs), label);
  }
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3000);
  }
  function ask(title, text, okLabel, onOk) {
    dialog.replaceChildren(
      h('h3', {}, title),
      h('p', {}, text),
      h('div', { class: 'row' },
        btn('Отказ', 'btn', function () { dialog.close(); }),
        btn(okLabel, 'btn primary', function () { dialog.close(); onOk(); }))
    );
    dialog.showModal();
  }
  function go(name, extra) {
    view = Object.assign({ name: name }, extra);
    render();
    window.scrollTo(0, 0);
  }
  function suitIcon(id) {
    return h('img', { src: 'img/' + id + '.svg', alt: '', draggable: 'false' });
  }
  function suitSpan(id) {
    return h('span', { class: 'suit suit-' + id, title: B.CONTRACTS[id].label }, suitIcon(id));
  }
  // Свои икони за менютата: линейни, 24×24, наследяват цвета на текста
  var ICONS = {
    play: '<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/>',
    plus: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
    cards: '<rect x="3.5" y="7" width="11" height="14" rx="2.2"/><path d="M8 7V5.7A2.2 2.2 0 0 1 10.2 3.5h8.1a2.2 2.2 0 0 1 2.2 2.2v9.6a2.2 2.2 0 0 1-2.2 2.2H15"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    book: '<path d="M5 4.5h10.5A3.5 3.5 0 0 1 19 8v11.5H8.5A3.5 3.5 0 0 1 5 16z"/><path d="M5 16a3.5 3.5 0 0 1 3.5-3.5H19M9 8h6"/>',
    qr: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.3"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.3"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.3"/><path d="M14 14h2.5v2.5M20 14v.01M14 20h.01M17 20h3v-2"/>',
    trash: '<path d="M4 7h16M9.5 7V4.8c0-.7.5-1.3 1.2-1.3h2.6c.7 0 1.2.6 1.2 1.3V7M6.5 7l.8 12.2c.1 1 .9 1.8 1.9 1.8h5.6c1 0 1.8-.8 1.9-1.8L17.5 7M10 11v6M14 11v6"/>',
    pencil: '<path d="M4 20l1-4.2L16.6 4.2a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.2 19 4 20zM14.5 6.3l3.2 3.2"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    swap: '<path d="M4 8h14M14.5 4.5 18 8l-3.5 3.5M20 16H6M9.5 12.5 6 16l3.5 3.5"/>',
    deal: '<rect x="3.5" y="6" width="10.5" height="14" rx="2.2" transform="rotate(-10 8.7 13)"/><path d="M15.5 5.5a4.5 4.5 0 0 1 4.5 4.5M15.5 2.8A7.2 7.2 0 0 1 22.7 10"/>',
    undo: '<path d="M9 7 4.5 11.5 9 16M4.5 11.5H15a4.5 4.5 0 0 1 0 9h-3"/>',
    turn: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4 3.8v3.7h3.7"/>',
    back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    install: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M12 7.5v6.5M9.2 11.5 12 14.3l2.8-2.8M10.5 18.5h3"/>'
  };
  function icon(name, size) {
    var span = h('span', { class: 'ico', 'aria-hidden': 'true' });
    size = size || 24;
    span.innerHTML = '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ICONS[name] + '</svg>';
    return span;
  }
  var currentBack = null;   // какво прави „Назад“ на текущия екран (null = начален екран)
  function header(title, back, right) {
    currentBack = back || null;
    return h('header', { class: 'top' },
      back ? btn(icon('back', 26), 'icon nav', back, { 'aria-label': 'Назад' }) : h('span', { class: 'icon ghost' }),
      h('h1', {}, title),
      right || h('span', { class: 'icon ghost' }));
  }
  function playerOrder(g) { // реда на раздаване (обратно на часовника): A1, B1, A2, B2
    var p = g.players;
    return [p[0] || g.teams[0] + ' 1', p[1] || g.teams[1] + ' 1', p[2] || g.teams[0] + ' 2', p[3] || g.teams[1] + ' 2'];
  }
  function dealerName(g) { return playerOrder(g)[(g.firstDealer + g.deals.length) % 4]; }

  /* ---------- начален екран ---------- */
  function homeScreen() {
    var cur = game();
    var finished = store.games.filter(function (g) { return state(g).winner !== null; });
    var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    return [
      h('div', { class: splash ? 'hero' : 'hero play' },
        h('div', { class: 'logo' }, ['spades', 'hearts', 'diamonds', 'clubs'].map(suitSpan)),
        h('h1', {}, 'Best Belot Scorer')),
      h('main', {},
        cur && state(cur).winner === null ? btn([icon('play'), 'Продължи: ' + cur.teams.join(' – ') + '  ' + state(cur).totals.join(':')], 'btn primary big ic', function () { go('game'); }) : null,
        btn([icon('plus'), 'Нова игра'], 'btn big ic' + (cur && state(cur).winner === null ? '' : ' primary'), function () { go('new'); }),
        btn([icon('cards'), 'Запазени игри (' + store.games.length + ')'], 'btn big ic', function () { go('games'); }),
        btn([icon('sliders'), 'Настройки'], 'btn big ic', function () { go('settings'); }),
        btn([icon('book'), 'Правила на точкуването'], 'btn big ic', function () { go('rules'); }),
        btn([icon('qr'), 'Сподели приложението'], 'btn big ic', function () { go('share'); }),
        !standalone ? btn([icon('install'), 'Инсталирай приложението'], 'btn big accent ic', install) : null,
        finished.length ? h('p', { class: 'muted center' }, 'Изиграни игри: ' + finished.length) : null,
        !storageOk ? h('p', { class: 'warn' }, 'Браузърът не позволява запазване на данни.') : null)
    ];
  }

  function install() {
    if (installEvent) {
      installEvent.prompt();
      installEvent.userChoice.finally(function () { installEvent = null; render(); });
      return;
    }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    ask('Инсталиране',
      !window.isSecureContext ? 'Инсталацията изисква HTTPS адрес (или localhost).'
        : ios ? 'В Safari натисни „Сподели“ и после „Към началния екран“.'
          : 'Отвори менюто на браузъра и избери „Инсталиране на приложението“ или „Добавяне към началния екран“. Ако вече е инсталирано, отвори го от иконата.',
      'Добре', function () { });
  }

  /* ---------- маса с четирима играчи на кръст (нова игра и редакция на имената) ---------- */
  // Места обратно на часовника: 0 долу, 1 вдясно, 2 горе, 3 вляво.
  // 0 и 2 са партньори (отбор 1), 1 и 3 – отбор 2. Редът съвпада с playerOrder().
  var SEAT_POS = ['bottom', 'right', 'top', 'left'];

  function seatPicker(model, dealerLabel) {
    var seats = [];
    var swapFrom = null;
    var hint = h('div', { class: 'hint' });
    var dealerName = h('b', {});

    function teamName(t) { return model.teams[t] || (t ? 'Вие' : 'Ние'); }
    function fallback(i) { return teamName(i % 2) + ' ' + (i < 2 ? 1 : 2); }

    function refresh(force) {
      seats.forEach(function (s, i) {
        if (force || s.input !== document.activeElement) s.input.value = model.players[i] || '';
        s.input.placeholder = fallback(i);
        s.tag.textContent = teamName(i % 2);
        s.el.classList.toggle('is-dealer', model.dealer === i);
        s.el.classList.toggle('picked', swapFrom === i);
        s.dealerBtn.setAttribute('aria-pressed', String(model.dealer === i));
        s.swapBtn.setAttribute('aria-pressed', String(swapFrom === i));
      });
      dealerName.textContent = model.players[model.dealer] || fallback(model.dealer);
      hint.textContent = swapFrom === null ? 'Плъзни играч върху друг или натисни бутона „Размени“' : 'Избери с кого да размениш „' + (model.players[swapFrom] || fallback(swapFrom)) + '“';
    }

    function swap(a, b) {
      var t = model.players[a];
      model.players[a] = model.players[b];
      model.players[b] = t;
      // маркерът за раздаващия следва човека, не мястото
      if (model.dealer === a) model.dealer = b; else if (model.dealer === b) model.dealer = a;
      swapFrom = null;
      refresh(true);
    }

    function onSwapButton(i) {
      if (swapFrom === null) swapFrom = i;
      else if (swapFrom === i) swapFrom = null;
      else { swap(swapFrom, i); return; }
      refresh();
    }

    function seatAt(x, y, except) {
      for (var j = 0; j < 4; j++) {
        if (j === except) continue;
        var r = seats[j].el.getBoundingClientRect();
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return j;
      }
      return null;
    }

    // Цялата карта се влачи, откъдето и да е хваната. Обикновено докосване на поле или бутон работи нормално:
    // влаченето започва едва след преместване с няколко пиксела.
    var suppressClick = false;
    function startDrag(e, i) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var t = e.target;
      if (t.closest && t.closest('input') === document.activeElement) return; // в момента се пише – не пречим на курсора
      var el = seats[i].el;
      var sx = e.clientX, sy = e.clientY, over = null, moved = false, id = e.pointerId;
      function move(ev) {
        if (ev.pointerId !== id) return;
        var dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moved) {
          if (Math.abs(dx) + Math.abs(dy) < 8) return;
          moved = true;
          try { el.setPointerCapture(id); } catch (err) { /* не е критично */ }
          if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
          if (window.getSelection) window.getSelection().removeAllRanges();
          el.classList.add('dragging');
        }
        ev.preventDefault();
        el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
        var j = seatAt(ev.clientX, ev.clientY, i);
        if (j !== over) {
          if (over !== null) seats[over].el.classList.remove('drop');
          over = j;
          if (j !== null) seats[j].el.classList.add('drop');
        }
      }
      function end(ev) {
        if (ev.pointerId !== id) return;
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', end);
        el.removeEventListener('pointercancel', end);
        if (!moved) return;
        el.classList.remove('dragging');
        el.style.transform = '';
        if (over !== null) seats[over].el.classList.remove('drop');
        suppressClick = true;                       // пускането не бива да натисне бутон
        setTimeout(function () { suppressClick = false; }, 0);
        if (ev.type === 'pointerup' && over !== null) swap(i, over);
      }
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    }

    function makeSeat(i) {
      var input = h('input', {
        type: 'text', maxlength: 18, list: 'player-names', autocomplete: 'off', 'aria-label': 'Име на играч, място ' + (i + 1),
        oninput: function (e) { model.players[i] = e.target.value.trim(); refresh(); }
      });
      var dealerBtn = btn(icon('deal', 20), 'seat-btn dealer', function () { model.dealer = i; refresh(); }, { 'aria-label': dealerLabel, title: dealerLabel });
      var swapBtn = btn(icon('swap', 20), 'seat-btn swap', function () { onSwapButton(i); }, { 'aria-label': 'Размени с друг играч', title: 'Размени' });
      var tag = h('span', { class: 'tag' });
      var drag = h('div', { class: 'drag' }, h('span', { class: 'grip', 'aria-hidden': 'true' }, '⠿'), tag);
      var el = h('div', {
        class: 'seat team' + (i % 2) + ' pos-' + SEAT_POS[i], title: 'Плъзни към друго място, за да размените', onpointerdown: function (e) { startDrag(e, i); },
        onclick: function (e) { if (suppressClick) { e.stopPropagation(); e.preventDefault(); } }
      },
        h('span', { class: 'badge' }, dealerLabel),
        h('div', { class: 'seat-btns' }, dealerBtn, swapBtn), input, drag);
      seats[i] = { el: el, input: input, tag: tag, drag: drag, dealerBtn: dealerBtn, swapBtn: swapBtn };
      return el;
    }

    var teamInputs = [0, 1].map(function (t) {
      return h('input', {
        type: 'text', maxlength: 18, value: model.teams[t], placeholder: t ? 'Вие' : 'Ние', 'aria-label': 'Име на отбор ' + (t + 1),
        oninput: function (e) { model.teams[t] = e.target.value.trim(); refresh(); }
      });
    });

    var table = h('div', { class: 'table' },
      [2, 3, 1, 0].map(makeSeat),
      h('div', { class: 'table-center', title: dealerLabel + ' (играта върви обратно на часовника)' }, h('span', { class: 'turn' }, icon('turn', 44)), icon('deal', 22), dealerName));
    var el = h('div', { class: 'picker' },
      h('datalist', { id: 'player-names' }, store.names.map(function (n) { return h('option', { value: n }); })),
      h('div', { class: 'team-names' },
        h('label', { class: 'team0' }, 'Отбор 1', teamInputs[0]),
        h('label', { class: 'team1' }, 'Отбор 2', teamInputs[1])),
      table, hint);
    refresh(true);
    return el;
  }

  /* ---------- избор до колко точки се играе (нова игра и текущата игра) ---------- */
  function targetPicker(current, onPick) {
    return h('div', { class: 'seg' }, TARGETS.map(function (t) {
      return btn(t, t === current ? 'on' : '', function (e) {
        e.currentTarget.parentNode.querySelectorAll('button').forEach(function (b) {
          b.classList.toggle('on', b === e.currentTarget);
          b.setAttribute('aria-pressed', String(b === e.currentTarget));
        });
        onPick(t);
      }, { 'aria-pressed': String(t === current) });
    }));
  }

  /* ---------- нова игра ---------- */
  function newScreen() {
    var last = store.lastSetup;
    var model = {
      teams: last ? last.teams.slice() : ['Ние', 'Вие'],
      players: last ? [0, 1, 2, 3].map(function (i) { return last.players[i] || ''; }) : ['', '', '', ''],
      dealer: 0
    };
    var target = store.settings.target;
    var targetRow = targetPicker(target, function (t) { target = t; });

    return [header('Нова игра', function () { go('home'); }),
    h('main', {},
      h('section', { class: 'card' }, h('h2', {}, 'Играчи на масата'), seatPicker(model, 'Първи раздава')),
      h('section', { class: 'card' }, h('h2', {}, 'Играе се до'), targetRow),
      btn('Започни', 'btn primary big', function () {
        var teams = [model.teams[0] || 'Ние', model.teams[1] || 'Вие'];
        var g = {
          id: uid(), created: Date.now(), teams: teams, players: model.players.slice(),
          target: target, capoNoExit: store.settings.capoNoExit, ntCapoDouble: store.settings.ntCapoDouble, firstDealer: model.dealer, deals: []
        };
        store.games.unshift(g);
        store.currentId = g.id;
        store.lastSetup = { teams: g.teams.slice(), players: g.players.slice() };
        rememberNames(store, g.players);
        save();
        go('game');
      }))];
  }

  /* ---------- игра ---------- */
  var OUTCOMES = { made: 'изкарана', inside: 'вътре', hanging: 'висяща', pass: 'всички пас', manual: 'ръчно' };

  // Отборът се разпознава по играчите си, без значение кой е „играч 1“ или „2“ и на кое място седят.
  // Ако отборът няма въведени играчи, разпознава се по името му.
  function norm(s) { return String(s || '').trim().toLowerCase(); }
  function teamKey(g, t) {
    var names = [g.players[t], g.players[t + 2]].map(norm).filter(Boolean).sort();
    return names.length ? 'p:' + names.join('|') : 't:' + norm(g.teams[t]);
  }
  // Победи в завършени игри само между същите два отбора (в която и да е посока).
  function seriesFor(g) {
    var k = [teamKey(g, 0), teamKey(g, 1)], res = [0, 0];
    if (k[0] === k[1]) return res;
    store.games.forEach(function (x) {
      var w = state(x).winner;
      if (w === null) return;
      var xk = [teamKey(x, 0), teamKey(x, 1)];
      if (xk[0] === k[0] && xk[1] === k[1]) res[w]++;
      else if (xk[0] === k[1] && xk[1] === k[0]) res[1 - w]++;
    });
    return res;
  }

  function gameScreen() {
    var g = game();
    if (!g) return homeScreen();
    var s = state(g);
    var finished = s.winner !== null;
    var series = seriesFor(g);

    var board = h('div', { class: 'board' }, [0, 1].map(function (t) {
      return h('div', { class: 'side team' + t + (s.winner === t ? ' winner' : '') },
        h('div', { class: 'name' }, g.teams[t]),
        h('div', { class: 'total' }, s.totals[t]),
        h('div', { class: 'bar' }, h('i', { style: 'width:' + Math.min(100, s.totals[t] / g.target * 100) + '%' })),
        h('div', { class: 'muted' }, finished ? '' : 'още ' + Math.max(0, g.target - s.totals[t])));
    }));

    var rows = g.deals.map(function (d, i) {
      var r = s.rows[i];
      var what = d.type === 'normal'
        ? [suitSpan(d.contract), d.double ? h('b', {}, d.double === 1 ? ' ×2' : ' ×4') : null,
        h('small', {}, ' ' + g.teams[d.declarer])]
        : h('small', {}, d.type === 'pass' ? 'пас' : 'ръчно');
      var tags = [];
      if (r.outcome === 'inside' || r.outcome === 'hanging') tags.push(OUTCOMES[r.outcome]);
      if (d.capo === 0 || d.capo === 1) tags.push('капо');
      if (r.collected) tags.push('+' + r.collected + ' висящи');
      return h('li', {}, btn([
        h('span', { class: 'pts team0' }, d.type === 'pass' ? '–' : r.score[0]),
        h('span', { class: 'mid' }, h('span', {}, what), tags.length ? h('em', {}, tags.join(' · ')) : null),
        h('span', { class: 'pts team1' }, d.type === 'pass' ? '–' : r.score[1])
      ], 'deal', function () { go('detail', { index: i }); }));
    }).reverse();

    var status = null;
    if (finished) status = h('div', { class: 'banner win' }, '🏆 Победител: ' + g.teams[s.winner]);
    else if (s.waiting === 'capo') status = h('div', { class: 'banner' }, 'С капо не се излиза – играе се още едно раздаване.');
    else if (s.waiting === 'tie') status = h('div', { class: 'banner' }, 'Равенство над ' + g.target + ' – играе се още.');

    return [
      header('До ' + g.target, function () { go('home'); },
        btn(icon('undo', 24), 'icon nav', undo, { 'aria-label': 'Отмени последното раздаване', disabled: !g.deals.length })),
      board,
      h('div', { class: 'info' },
        finished ? null : h('span', { class: 'dealer-line' }, icon('deal', 18), ' Раздава: ', h('b', {}, dealerName(g))),
        s.hanging ? h('span', { class: 'hang' }, 'Висящи: ' + s.hanging) : null,
        series[0] + series[1] ? h('span', {}, 'Победи: ' + series.join(' : ')) : null,
        btn([icon('pencil', 16), 'Имена'], 'link ic-link', function () { go('names'); }),
        btn([icon('close', 16), 'Прекрати'], 'link danger-link ic-link', endGame)),
      status,
      h('main', { class: 'has-footer' },
        rows.length ? h('ul', { class: 'history' }, rows) : h('p', { class: 'muted center' }, 'Още няма раздавания.')),
      h('footer', {},
        finished
          ? btn('Реванш', 'btn primary big', rematch)
          : [btn('Пас', 'btn', function () { g.deals.push({ type: 'pass' }); save(); render(); toast('Всички пас – раздава следващият.'); }),
          btn('Ръчно', 'btn', function () { go('manual', { index: null }); }),
          btn('+ Раздаване', 'btn primary grow', function () { startDeal(null); })])
    ];
  }

  // Прекратяване на играта: или се запазва в „Запазени игри“ за по-късно, или се изтрива
  function endGame() {
    var g = game();
    var s = state(g);
    dialog.replaceChildren(
      h('h3', {}, 'Прекратяване на играта'),
      h('p', {}, g.teams[0] + ' ' + s.totals[0] + ' : ' + s.totals[1] + ' ' + g.teams[1]),
      h('div', { class: 'col' },
        btn('Запази и излез', 'btn primary', function () {
          dialog.close();
          store.currentId = null; save(); go('home');
          toast('Играта е запазена в „Запазени игри“.');
        }),
        btn('Изтрий играта', 'btn danger', function () {
          dialog.close();
          store.games = store.games.filter(function (x) { return x.id !== g.id; });
          store.currentId = null; save(); go('home');
          toast('Играта е изтрита.');
        }),
        btn('Отказ', 'btn', function () { dialog.close(); })));
    dialog.showModal();
  }

  function undo() {
    ask('Отмяна', 'Да изтрия ли последното раздаване?', 'Изтрий', function () {
      game().deals.pop(); save(); render();
    });
  }
  function rematch() {
    var old = game();
    var g = Object.assign({}, old, { id: uid(), created: Date.now(), deals: [], firstDealer: (old.firstDealer + old.deals.length) % 4, ntCapoDouble: store.settings.ntCapoDouble });
    store.games.unshift(g);
    store.currentId = g.id;
    save();
    go('game');
  }

  /* ---------- редакция на имената и целта в текущата игра ---------- */
  function namesScreen() {
    var g = game();
    var model = {
      teams: g.teams.slice(),
      players: [0, 1, 2, 3].map(function (i) { return g.players[i] || ''; }),
      dealer: (g.firstDealer + g.deals.length) % 4 // кой раздава следващото раздаване
    };
    // Смяната на целта не пипа раздаванията, само се преценява наново има ли победител:
    // по-ниска цел може да приключи играта веднага, а по-висока – да продължи вече приключила.
    var target = g.target;
    var wasFinished = state(g).winner !== null;
    var note = h('p', { class: 'muted', 'aria-live': 'polite' });
    function refreshNote() {
      var w = B.replay(g.deals, Object.assign({}, g, { target: target })).winner;
      note.textContent = w !== null && !wasFinished ? 'Играта ще приключи веднага с победител ' + (model.teams[w] || (w ? 'Вие' : 'Ние')) + '.'
        : w === null && wasFinished ? 'Играта ще продължи.'
          : 'Записаните точки не се променят.';
    }
    refreshNote();
    function back() { go('game'); }
    return [header('Имена и места', back),
    h('main', { oninput: refreshNote },
      h('section', { class: 'card' }, seatPicker(model, 'Раздава')),
      h('p', { class: 'muted center' }, 'Точките остават при отборите. Разменен играч минава в другия отбор.'),
      h('section', { class: 'card' }, h('h2', {}, 'Играе се до'),
        targetPicker(target, function (t) { target = t; refreshNote(); }), note),
      btn('Запази', 'btn primary big', function () {
        g.teams = [model.teams[0] || 'Ние', model.teams[1] || 'Вие'];
        g.players = model.players.slice();
        g.target = target;
        g.firstDealer = (((model.dealer - g.deals.length) % 4) + 4) % 4;
        store.lastSetup = { teams: g.teams.slice(), players: g.players.slice() };
        rememberNames(store, g.players);
        save();
        back();
      }),
      btn('Отказ', 'btn big', back))];
  }

  /* ---------- въвеждане на раздаване ---------- */
  function startDeal(index) {
    var d = index === null ? null : game().deals[index];
    draft = d ? JSON.parse(JSON.stringify(d)) : {
      type: 'normal', contract: null, declarer: null, double: 0, cardPoints: null, capo: null, announces: [{}, {}]
    };
    draft.entryTeam = 0;
    draft.entry = d && d.capo === null ? String(Math.round(d.cardPoints)) : '';
    // анонсите са отделна стъпка: по подразбиране „Няма“ (при редакция – според записаното)
    draft.annMode = d && annCount() ? 'some' : 'none';
    go('deal', { index: index, stage: dealSteps().stage });
  }

  var ANN_ORDER = ['belot', 'terca'].map(function (id) { return B.ANNOUNCES.filter(function (a) { return a.id === id; })[0]; })
    .concat(B.ANNOUNCES.filter(function (a) { return a.id !== 'belot' && a.id !== 'terca'; }));

  function annCount() {
    return [0, 1].reduce(function (n, t) { return n + Object.keys(draft.announces[t] || {}).length; }, 0);
  }

  // стъпки на въвеждането: всяка се отключва, когато предишната е попълнена
  function dealSteps() {
    var k = draft.contract ? B.CONTRACTS[draft.contract] : null;
    var s = { s1: draft.declarer !== null };
    s.s2 = s.s1 && !!k;
    s.s3 = s.s2 && (draft.capo !== null || draft.cardPoints !== null);
    s.hasAnn = !k || !!k.announces;
    s.s4 = s.s3 && (!s.hasAnn || draft.annMode === 'none' || (draft.annMode === 'some' && annCount() > 0));
    s.stage = s.s4 ? 4 : s.s3 ? 3 : s.s2 ? 2 : s.s1 ? 1 : 0;
    return s;
  }

  function syncPoints() {
    if (!draft.contract || draft.entry === '') { draft.cardPoints = null; return; }
    var max = B.CONTRACTS[draft.contract].cards;
    var v = Math.min(+draft.entry, max);
    draft.cardPoints = draft.entryTeam === 0 ? v : max - v;
  }

  function dealReady() { return dealSteps().s4; }

  function dealScreen() {
    var g = game();
    var c = draft.contract ? B.CONTRACTS[draft.contract] : null;

    function seg(items, current, pick, cls) {
      return h('div', { class: 'seg ' + (cls || '') }, items.map(function (it) {
        return btn(it[1], current === it[0] ? 'on' : '', function () { pick(it[0]); render(); }, { 'aria-pressed': current === it[0] });
      }));
    }
    var teamItems = [[0, g.teams[0]], [1, g.teams[1]]];

    var contracts = h('div', { class: 'contracts' }, Object.keys(B.CONTRACTS).map(function (id) {
      var k = B.CONTRACTS[id];
      return btn([suitSpan(id), h('small', {}, k.label)], draft.contract === id ? 'on' : '', function () {
        draft.contract = id;
        if (draft.entry !== '' && +draft.entry > k.cards) draft.entry = '';
        syncPoints();
        // белотите зависят от договора: ако вече са повече от позволеното, се нулират
        var belots = (draft.announces[0].belot || 0) + (draft.announces[1].belot || 0);
        if (belots > k.belots) { delete draft.announces[0].belot; delete draft.announces[1].belot; }
        render();
      }, { 'aria-pressed': draft.contract === id });
    }));

    var points = null;
    if (c) {
      var mine = draft.entry === '' ? null : Math.min(+draft.entry, c.cards);
      var shown = [0, 1].map(function (t) {
        if (draft.capo !== null) return draft.capo === t ? c.cards : 0;
        if (mine === null) return null;
        return t === draft.entryTeam ? mine : c.cards - mine;
      });
      points = h('section', { class: 'card', id: 'step3' },
        h('h2', {}, '3. Точки от картите ', h('small', {}, '(с последно 10, общо ' + c.cards + (c.factor === 2 ? ', удвояват се автоматично' : '') + ')')),
        h('div', { class: 'split' }, [0, 1].map(function (t) {
          return btn([h('span', {}, g.teams[t]), h('b', {}, shown[t] === null ? '?' : shown[t])],
            'team' + t + (draft.entryTeam === t && draft.capo === null ? ' on' : ''), function () {
              if (draft.capo !== null) return;
              draft.entryTeam = t; draft.entry = ''; draft.cardPoints = null; render();
            });
        })),
        draft.capo === null ? h('div', { class: 'pad' },
          ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map(function (k) {
            return btn(k, '', function () { press(k); });
          })) : null,
        h('h3', {}, 'Капо (всички взятки, +' + (draft.contract === 'nt' && g.ntCapoDouble ? 180 : 90) + ')'),
        seg([[null, 'Няма'], [0, g.teams[0]], [1, g.teams[1]]], draft.capo, function (v) {
          draft.capo = v;
          if (v !== null) { draft.entry = ''; draft.cardPoints = null; }
        }));
    }

    var st = dealSteps();
    var announces = null;
    if (c && c.announces) {
      var sum = [0, 1].map(function (t) { return B.announcePoints(draft.announces[t], draft.contract); });
      var warnings = [];
      ['seq', 'kare'].forEach(function (group) {
        var both = [0, 1].every(function (t) {
          return B.ANNOUNCES.some(function (a) { return a.group === group && draft.announces[t][a.id]; });
        });
        if (both) warnings.push(group === 'seq'
          ? 'Поредни карти записва само отборът с най-силната. Провери избора.'
          : 'Карета записва само отборът с най-силното. Провери избора.');
      });
      if (draft.annMode === 'some' && !annCount()) warnings.push('Добави поне един анонс или избери „Няма анонси“.');
      announces = h('section', { class: 'card announces', id: 'step4' },
        h('h2', {}, '4. Анонси и белот', draft.annMode === 'some' && sum[0] + sum[1] ? h('small', {}, '  ' + sum[0] + ' : ' + sum[1]) : null),
        seg([['none', 'Няма анонси'], ['some', 'Има анонси']], draft.annMode, function (v) {
          draft.annMode = v;
          if (v === 'none') draft.announces = [{}, {}];
        }),
        draft.annMode === 'some' ? [
          h('div', { class: 'ann head' }, h('b', { class: 'team0' }, g.teams[0]), h('span', {}), h('b', { class: 'team1' }, g.teams[1])),
          // белотът и терцата са най-чести – показват се най-отгоре
          ANN_ORDER.map(function (a, i) {
            var max = B.announceMax(a, draft.contract);
            var used = (draft.announces[0][a.id] || 0) + (draft.announces[1][a.id] || 0);
            function stepper(t) {
              var n = draft.announces[t][a.id] || 0;
              return h('div', { class: 'step' },
                btn('−', '', function () {
                  if (n <= 1) delete draft.announces[t][a.id]; else draft.announces[t][a.id] = n - 1;
                  render();
                }, { disabled: !n, 'aria-label': 'Махни ' + a.label + ' – ' + g.teams[t] }),
                h('b', { class: n ? 'set' : '' }, n),
                btn('+', '', function () { draft.announces[t][a.id] = n + 1; render(); },
                  { disabled: used >= max, 'aria-label': 'Добави ' + a.label + ' – ' + g.teams[t] }));
            }
            return h('div', { class: 'ann row-' + (i % 2 ? 'b' : 'a') }, stepper(0), h('span', {}, a.label, h('small', {}, a.points)), stepper(1));
          }),
          warnings.map(function (w) { return h('p', { class: 'warn' }, w); })] : null);
    } else if (c) {
      announces = h('p', { class: 'card muted center announces', id: 'step4' }, 'На без коз няма анонси и белот.');
    }

    // новоотключената стъпка се показва на екрана, но само за стъпки 2 и 3.
    // След като започне въвеждането на точки, страницата не се мести повече,
    // за да може да се въведат точките, капото и анонсите без скролиране.
    if (st.stage > (view.stage || 0) && st.stage <= 2) {
      var target = 'step' + (st.stage + 1);
      setTimeout(function () { var el = document.getElementById(target); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 0);
    }
    view.stage = st.stage;

    var labels = [['Кой', st.s1], ['Какво', st.s2], ['Точки', st.s3]].concat(st.hasAnn ? [['Анонси', st.s4]] : []);
    var current = labels.findIndex(function (x) { return !x[1]; });
    var bar = h('ol', { class: 'steps', 'aria-label': 'Стъпки' }, labels.map(function (x, n) {
      return h('li', { class: x[1] ? 'done' : n === current ? 'now' : '' }, (n + 1) + '. ' + x[0]);
    }));

    return [
      header(view.index === null ? 'Ново раздаване' : 'Редакция на раздаване ' + (view.index + 1),
        function () { go(view.index === null ? 'game' : 'detail', { index: view.index }); }),
      h('main', { class: 'has-footer' },
        bar,
        h('section', { class: 'card', id: 'step1' },
          h('h2', {}, '1. Кой обяви?'), seg(teamItems, draft.declarer, function (v) { draft.declarer = v; }, 'teams')),
        st.s1 ? h('section', { class: 'card', id: 'step2' },
          h('h2', {}, '2. Какво?'), contracts,
          seg([[0, 'Без контра'], [1, 'Контра ×2'], [2, 'Реконтра ×4']], draft.double, function (v) { draft.double = v; })) : null,
        points ? h('div', { class: 'calc' }, points, st.s3 ? announces : null) : null),
      h('footer', { class: 'stack' }, preview(g),
        btn('Запиши', 'btn primary big', saveDeal, { disabled: !dealReady() }))
    ];
  }

  function press(k) {
    var max = B.CONTRACTS[draft.contract].cards;
    if (k === 'C') draft.entry = '';
    else if (k === '⌫') draft.entry = draft.entry.slice(0, -1);
    else {
      var next = String(+(draft.entry + k));
      if (+next > max) { toast('Най-много ' + max + ' точки.'); return; }
      draft.entry = next;
    }
    syncPoints();
    render();
  }

  function hangingBefore(g, index) {
    return index === null ? state(g).hanging : (index ? state(g).rows[index - 1].hanging : 0);
  }

  function preview(g) {
    if (!dealReady()) {
      var missing = draft.declarer === null ? 'кой обяви' : !draft.contract ? 'какво е обявено' : (draft.capo === null && draft.cardPoints === null) ? 'точките от картите' : 'анонсите – „Няма“ или „Има“';
      return h('div', { class: 'preview muted' }, 'Избери ' + missing);
    }
    var r = B.scoreDeal(draft, hangingBefore(g, view.index), g);
    return h('div', { class: 'preview' },
      h('b', { class: 'team0' }, r.score[0]),
      h('span', {}, OUTCOMES[r.outcome], r.outcome === 'hanging' ? ' (висят ' + r.hanging + ')' : ''),
      h('b', { class: 'team1' }, r.score[1]));
  }

  function cleanDraft() {
    return {
      type: 'normal', contract: draft.contract, declarer: draft.declarer, double: draft.double,
      cardPoints: draft.capo === null ? draft.cardPoints : null, capo: draft.capo,
      announces: B.CONTRACTS[draft.contract].announces && draft.annMode === 'some' ? draft.announces : [{}, {}]
    };
  }

  function saveDeal() {
    var g = game();
    if (!dealReady()) { toast('Попълни всички стъпки.'); return; }
    if (view.index === null) g.deals.push(cleanDraft());
    else g.deals[view.index] = cleanDraft();
    save();
    go('game');
  }

  /* ---------- ръчно въвеждане ---------- */
  function manualScreen() {
    var g = game();
    var old = view.index === null ? null : g.deals[view.index];
    var inputs = [0, 1].map(function (t) {
      return h('input', { type: 'number', inputmode: 'numeric', min: -999, max: 999, step: 1, value: old ? old.score[t] : '', placeholder: '0' });
    });
    return [header('Ръчен запис', function () { go('game'); }),
    h('main', {},
      h('p', { class: 'muted' }, 'Въведи директно точките за таблото (напр. 16 и 0). Висящите точки не се променят.'),
      h('section', { class: 'card row' }, [0, 1].map(function (t) { return h('label', { class: 'team' + t }, g.teams[t], inputs[t]); })),
      btn('Запиши', 'btn primary big', function () {
        var score = inputs.map(function (i) { return Math.trunc(+i.value || 0); });
        if (!score[0] && !score[1]) { toast('Въведи поне един резултат.'); return; }
        var d = { type: 'manual', score: score };
        if (view.index === null) g.deals.push(d); else g.deals[view.index] = d;
        save();
        go('game');
      }))];
  }

  /* ---------- детайли за раздаване ---------- */
  function detailScreen() {
    var g = game(), i = view.index, d = g.deals[i], s = state(g), r = s.rows[i];
    var body = [];
    if (d.type === 'normal') {
      body.push(h('p', { class: 'center' }, suitSpan(d.contract), ' ' + B.CONTRACTS[d.contract].label + ' – обяви ' + g.teams[d.declarer] +
        (d.double ? (d.double === 1 ? ', контра' : ', реконтра') : '')));
      body.push(h('table', {},
        h('tr', {}, h('th', {}), h('th', {}, g.teams[0]), h('th', {}, g.teams[1])),
        [['Карти', 'cards'], ['Анонси', 'announces'], ['Капо', 'capo'], ['Общо', 'total']].map(function (row) {
          return h('tr', {}, h('td', {}, row[0]), h('td', {}, r.raw[0][row[1]]), h('td', {}, r.raw[1][row[1]]));
        }),
        h('tr', { class: 'sum' }, h('td', {}, 'Записани'), h('td', {}, r.score[0]), h('td', {}, r.score[1]))));
    } else {
      body.push(h('p', { class: 'center' }, d.type === 'pass' ? 'Всички пас' : 'Ръчен запис: ' + d.score.join(' : ')));
    }
    body.push(h('p', { class: 'center muted' }, OUTCOMES[r.outcome] + (r.collected ? ' · прибрани висящи: ' + r.collected : '') + ' · резултат след него: ' + r.totals.join(' : ')));

    return [header('Раздаване ' + (i + 1), function () { go('game'); }),
    h('main', {},
      h('section', { class: 'card' }, body),
      d.type === 'pass' ? null : btn('Редактирай', 'btn primary big', function () {
        if (d.type === 'manual') go('manual', { index: i }); else startDeal(i);
      }),
      btn('Изтрий', 'btn danger big', function () {
        ask('Изтриване', 'Раздаването ще бъде изтрито и резултатът преизчислен.', 'Изтрий', function () {
          g.deals.splice(i, 1); save(); go('game');
        });
      }))];
  }

  /* ---------- запазени игри ---------- */
  function gamesScreen() {
    return [header('Запазени игри', function () { go('home'); }),
    h('main', {},
      store.games.length ? store.games.map(function (g) {
        var s = state(g);
        return h('div', { class: 'card saved' },
          btn([
            h('b', {}, g.teams[0] + '  ' + s.totals[0] + ' : ' + s.totals[1] + '  ' + g.teams[1]),
            h('small', { class: 'muted' }, new Date(g.created).toLocaleString('bg-BG', { dateStyle: 'medium', timeStyle: 'short' }) +
              ' · ' + (s.winner !== null ? 'победа за ' + g.teams[s.winner] : 'незавършена'))
          ], 'open', function () { store.currentId = g.id; save(); go('game'); }),
          btn(icon('trash', 22), 'icon', function () {
            ask('Изтриване на игра', g.teams.join(' – ') + ' ' + s.totals.join(':'), 'Изтрий', function () {
              store.games = store.games.filter(function (x) { return x.id !== g.id; });
              save(); render();
            });
          }, { 'aria-label': 'Изтрий играта' }));
      }) : h('p', { class: 'muted center' }, 'Няма запазени игри.'),
      store.games.length ? btn('Изтрий всички', 'btn danger', function () {
        ask('Изтриване', 'Всички игри ще бъдат изтрити безвъзвратно.', 'Изтрий всички', function () {
          store.games = []; store.currentId = null; save(); render();
        });
      }) : null)];
  }

  /* ---------- настройки ---------- */
  function settingsScreen() {
    var st = store.settings;
    function toggle(key, label) {
      return h('label', { class: 'check' }, h('input', {
        type: 'checkbox', checked: st[key], onchange: function (e) { st[key] = e.target.checked; save(); applySettings(); }
      }), label);
    }
    var file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: importData });
    return [header('Настройки', function () { go('home'); }),
    h('main', {},
      h('section', { class: 'card' },
        toggle('capoNoExit', 'С капо не се излиза (за нови игри)'),
        h('label', {}, 'Капо на без коз (за нови и текущата игра)', h('select', {
          onchange: function (e) {
            st.ntCapoDouble = e.target.value === '44';
            var g = game();
            if (g && state(g).winner === null) g.ntCapoDouble = st.ntCapoDouble;
            save();
          }
        }, [['35', '35 точки (капото не се удвоява)'], ['44', '44 точки (капото се удвоява)']].map(function (o) {
          return h('option', { value: o[0], selected: (o[0] === '44') === st.ntCapoDouble }, o[1]);
        }))),
        toggle('wakeLock', 'Екранът да не изгасва'),
        h('label', {}, 'Тема', h('select', { onchange: function (e) { st.theme = e.target.value; save(); applySettings(); } },
          [['auto', 'Като на устройството'], ['light', 'Светла'], ['dark', 'Тъмна']].map(function (o) {
            return h('option', { value: o[0], selected: st.theme === o[0] }, o[1]);
          })))),
      h('section', { class: 'card' },
        h('h2', {}, 'Имена на играчи'),
        h('p', { class: 'muted' }, store.names.length ? store.names.join(', ') : 'Няма запазени имена.'),
        store.names.length ? btn('Изчисти имената', 'btn danger', function () {
          ask('Изчистване', 'Запазените имена ще бъдат изтрити. Игрите остават.', 'Изчисти', function () {
            store.names = []; delete store.lastSetup; save(); render();
          });
        }) : null),
      h('section', { class: 'card' },
        h('h2', {}, 'Архив'),
        h('p', { class: 'muted' }, 'Данните са само на това устройство. Свали копие, за да ги прехвърлиш или възстановиш.'),
        h('div', { class: 'row' }, btn('Свали архив', 'btn', exportData), btn('Възстанови', 'btn', function () { file.click(); })),
        file))];
  }

  function exportData() {
    var url = URL.createObjectURL(new Blob([JSON.stringify(store)], { type: 'application/json' }));
    var a = h('a', { href: url, download: 'belot-archive.json' });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function validGame(g) {
    if (!g || typeof g.id !== 'string' || !Array.isArray(g.teams) || !Array.isArray(g.players) || !Array.isArray(g.deals)) return false;
    try { B.replay(g.deals, g); return true; } catch (e) { return false; }
  }
  function importData(e) {
    var f = e.target.files[0];
    if (!f) return;
    f.text().then(function (text) {
      var data = JSON.parse(text);
      if (!data || !Array.isArray(data.games) || !data.games.every(validGame)) throw new Error('bad');
      var have = {};
      store.games.forEach(function (g) { have[g.id] = true; });
      var added = data.games.filter(function (g) { return !have[g.id]; });
      store.games = store.games.concat(added).sort(function (a, b) { return b.created - a.created; });
      added.forEach(function (g) { rememberNames(store, g.players); });
      save();
      toast('Добавени игри: ' + added.length);
    }).catch(function () { toast('Файлът не е валиден архив.'); });
    e.target.value = '';
  }

  /* ---------- правила ---------- */
  function rulesScreen() {
    function sec(title, items) {
      return h('section', { class: 'card' }, h('h2', {}, title), h('ul', {}, items.map(function (t) { return h('li', {}, t); })));
    }
    return [header('Точкуване', function () { go('home'); }),
    h('main', {},
      sec('Точки в раздаване', ['Боя: 162 (16)', 'Всичко коз: 258 (26)', 'Без коз: 130 × 2 = 260 (26)', 'Капо: +90; на без коз общо 35 или 44 (избира се в Настройки)']),
      sec('Анонси', ['Терца 20, Кварта 50, Квинта 100', 'Каре 10/Q/K/A 100, каре 9 – 150, каре J – 200', 'Белот (K+Q коз) 20', 'На без коз няма анонси', 'Поредни и карета записва само отборът с най-силните']),
      sec('Изход', ['Изкарана: всеки записва своите точки', 'Вътре: противникът записва всичко', 'Висяща: противникът записва своите, другите остават за победителя в следващото раздаване', 'Контра ×2 / Реконтра ×4: по-силният взима всичко; при равенство всичко виси']),
      sec('Закръгляне', ['Боя: нагоре от 6', 'Всичко коз: нагоре от 4', 'Без коз: нагоре от 5', 'Ако и двата отбора са точно на границата, нагоре отива само по-слабият']),
      h('p', { class: 'muted' }, 'Правилата на различните компании се различават. При друг резултат използвай „Ръчно“.'))];
  }

  /* ---------- споделяне (QR код) и информация ---------- */
  function copyLink() {
    function fallback() { window.prompt('Копирай линка:', SHARE_URL); }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(SHARE_URL).then(function () { toast('Линкът е копиран.'); }, fallback);
    } else fallback();
  }
  function shareLink() {
    navigator.share({ title: 'Best Belot Scorer', text: 'Отчитане на резултата при белот', url: SHARE_URL }).catch(function () { /* отказано */ });
  }
  function shareScreen() {
    return [header('Сподели', function () { go('home'); }),
    h('main', {},
      h('section', { class: 'card share' },
        h('h2', {}, 'Покани приятели'),
        h('p', { class: 'muted center' }, 'Нека насочат камерата на телефона си към кода, за да отворят приложението.'),
        h('img', { class: 'qr', src: 'img/qr.svg', alt: 'QR код за ' + SHARE_URL, width: 260, height: 260, draggable: 'false' }),
        h('a', { class: 'share-url', href: SHARE_URL, target: '_blank', rel: 'noopener' }, SHARE_URL),
        h('div', { class: 'row' },
          navigator.share ? btn('Изпрати линк', 'btn primary', shareLink) : null,
          btn('Копирай линка', navigator.share ? 'btn' : 'btn primary', copyLink)),
        h('a', { class: 'btn', href: 'img/qr.png', download: 'best-belot-scorer-qr.png' }, 'Свали QR кода (PNG)')),
      h('section', { class: 'card' },
        h('h2', {}, 'Как се инсталира'),
        h('ul', {},
          h('li', {}, 'Android (Chrome): менюто ⋮ → „Инсталиране на приложението“.'),
          h('li', {}, 'iPhone (Safari): „Сподели“ → „Към началния екран“.'),
          h('li', {}, 'Компютър (Chrome/Edge): иконата за инсталиране в адресната лента.')),
        h('p', { class: 'muted' }, 'След първото отваряне работи и без интернет. Резултатите се пазят само на устройството.')),
      h('section', { class: 'card' },
        h('h2', {}, 'За приложението'),
        h('p', {}, 'Best Belot Scorer ' + VERSION),
        h('p', {}, 'Разработчик: ', h('b', {}, DEV.name)),
        h('p', {}, h('a', { href: DEV.github, target: '_blank', rel: 'noopener' }, 'GitHub профил'), ' · ',
          h('a', { href: DEV.repo, target: '_blank', rel: 'noopener' }, 'Изходен код'))))];
  }

  /* ---------- незавършено раздаване: запазва се при всяка промяна ---------- */
  function persistDraft() {
    try {
      if (view.name === 'deal' && draft && store.currentId) {
        localStorage.setItem(SKEY, JSON.stringify({ gameId: store.currentId, index: view.index, draft: draft }));
      } else localStorage.removeItem(SKEY);
    } catch (e) { /* без място за запис – пропускаме */ }
  }
  function restoreDraft() {
    try {
      var s = JSON.parse(localStorage.getItem(SKEY));
      var g = game();
      if (!s || !g || s.gameId !== g.id || state(g).winner !== null) return false;
      var d = s.draft, idx = s.index;
      if (!d || !Array.isArray(d.announces) || d.announces.length !== 2 || (d.contract && !B.CONTRACTS[d.contract])) return false;
      if (idx !== null && !(Number.isInteger(idx) && g.deals[idx] && g.deals[idx].type === 'normal')) return false;
      draft = d;
      view = { name: 'deal', index: idx, stage: dealSteps().stage };
      return true;
    } catch (e) { return false; }
  }

  /* ---------- тема, екран, рендер ---------- */
  var lock = null, lockPending = false;
  function applyWake() {
    var want = store.settings.wakeLock && view.name !== 'home' && document.visibilityState === 'visible';
    if (!('wakeLock' in navigator)) return;
    if (want && !lock && !lockPending) {
      lockPending = true;
      navigator.wakeLock.request('screen').then(function (l) {
        lock = l;
        l.addEventListener('release', function () { lock = null; });
      }).catch(function () { }).finally(function () { lockPending = false; });
    } else if (!want && lock) {
      lock.release().catch(function () { });
      lock = null;
    }
  }
  function applySettings() {
    var t = store.settings.theme;
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
    applyWake();
  }

  var SCREENS = {
    home: homeScreen, new: newScreen, game: gameScreen, names: namesScreen, deal: dealScreen, manual: manualScreen,
    detail: detailScreen, games: gamesScreen, settings: settingsScreen, rules: rulesScreen, share: shareScreen
  };
  function render() {
    var y = window.scrollY;
    var nodes = [];
    currentBack = null;
    append({ appendChild: function (n) { nodes.push(n); } }, SCREENS[view.name]());
    app.replaceChildren.apply(app, nodes);
    app.classList.toggle('dealing', view.name === 'deal');
    window.scrollTo(0, y);
    persistDraft();
    applyWake();
  }

  /* физическа клавиатура при въвеждане на точки */
  document.addEventListener('keydown', function (e) {
    if (view.name !== 'deal' || !draft.contract || draft.capo !== null || dialog.open) return;
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') press('⌫');
  });
  document.addEventListener('visibilitychange', applyWake);
  wide.addEventListener('change', function () { if (view.name === 'deal') render(); });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvent = e; });
  window.addEventListener('appinstalled', function () { installEvent = null; toast('Инсталирано!'); });

  applySettings();
  var cur = game();
  if (cur && state(cur).winner === null) view = { name: 'game' };
  var restored = restoreDraft();
  render();
  if (restored) toast('Върнах недовършеното раздаване.');

  /* Бутонът „Назад“ на телефона и жестът за връщане (плъзгане от края) не затварят приложението,
     а връщат към предишния екран – като стрелката „‹“. На началния екран не правят нищо.
     Допълнителен запис в историята се добавя след първото докосване (иначе Chrome го прескача). */
  var guardArmed = false;
  function armGuard() {
    if (guardArmed) return;
    guardArmed = true;
    try { history.replaceState({ belot: 'base' }, ''); history.pushState({ belot: 'top' }, ''); } catch (e) { guardArmed = false; }
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, armGuard, { capture: true, passive: true });
  });
  window.addEventListener('popstate', function () {
    if (!guardArmed) return;
    try { history.pushState({ belot: 'top' }, ''); } catch (e) { /* ignore */ }
    if (splash) { hideSplash(); return; }
    if (dialog.open) { dialog.close(); return; }
    if (currentBack) currentBack();
    else toast('Това е началният екран. За изход използвай бутона „Начало“.');
  });

  function hideSplash() {
    if (!splash) return;
    var el = splash;
    splash = null;
    el.classList.add('hide');
    setTimeout(function () { el.remove(); }, 600);
  }
  if (splash) {
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    splash.addEventListener('click', hideSplash);
    setTimeout(hideSplash, still ? 500 : 1500);
  }

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { });
})();
