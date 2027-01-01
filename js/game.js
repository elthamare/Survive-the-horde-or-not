// ¡Que vienen! 4.0 — interfaz: elige tu propia aventura en cómic de horror.
// Viñeta arriba, texto de escena, 3-5 decisiones, log plegable con mecánicas,
// combate por ritmo con medidores. Motor en js/engine.js, contenido en
// js/content-lab.js, arte en js/art.js, sonido en js/audio.js.
(function () {
  'use strict';
  var E = window.QueVienen4, Art = window.QueVienenArt, Audio = window.QueVienenAudio;
  var SAVE_KEY = 'que-vienen-4-save';
  var $ = function (id) { return document.getElementById(id); };
  var state = null, combat = null, combatTimer = null, pulseStart = 0, pulseDur = 1500;
  var settings = { textBig: false, wideWindow: false };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('qv4-settings') || '{}')); } catch (e) {}
  // El guardado 3.0 se retira sin migración.
  try { localStorage.removeItem('que-vienen-3-save'); } catch (e) {}

  function save() {
    if (!state) return;
    try {
      if (state.finished) localStorage.removeItem(SAVE_KEY);
      else localStorage.setItem(SAVE_KEY, E.serialize(state));
    } catch (e) {}
  }
  function loadSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      return raw ? E.deserialize(raw) : null;
    } catch (e) { return null; }
  }
  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function vibrate(ms) { if (navigator.vibrate) navigator.vibrate(ms); }
  function sfx(name) { if (Audio) Audio.event(name); }

  // ---------- creación de personaje ----------
  var chosenProfession = null, chosenTraits = [], lastCreationDesc = '';
  function renderCreation() {
    var prof = $('professions'); prof.innerHTML = '';
    Object.keys(E.PROFESSIONS).forEach(function (id) {
      var p = E.PROFESSIONS[id];
      var b = document.createElement('button');
      b.innerHTML = '<b>' + esc(p.name) + '</b><small>' + esc(p.desc) + '</small>';
      b.className = chosenProfession === id ? 'sel' : '';
      b.onclick = function () { chosenProfession = id; lastCreationDesc = p.desc; sfx('recoger'); renderCreation(); };
      prof.appendChild(b);
    });
    var tr = $('traits'); tr.innerHTML = '';
    Object.keys(E.TRAITS).forEach(function (id) {
      var t = E.TRAITS[id];
      var b = document.createElement('button');
      b.innerHTML = '<b>' + esc(t.name) + '</b><small>' + esc(t.desc) + '</small>';
      b.className = chosenTraits.includes(id) ? 'sel' : '';
      b.onclick = function () {
        var i = chosenTraits.indexOf(id);
        if (i >= 0) chosenTraits.splice(i, 1);
        else if (chosenTraits.length < 2) chosenTraits.push(id);
        else chosenTraits = [chosenTraits[1], id];
        lastCreationDesc = t.desc;
        sfx('recoger'); renderCreation();
      };
      tr.appendChild(b);
    });
    var ready = chosenProfession && chosenTraits.length === 2;
    $('btn-play').disabled = !ready;
    $('creation-note').textContent = ready
      ? E.PROFESSIONS[chosenProfession].name + ' · ' + chosenTraits.map(function (t) { return E.TRAITS[t].name; }).join(' · ') + '.'
      : lastCreationDesc || 'Elige una profesión y dos rasgos. Toca una opción para ver qué aporta.';
  }

  function startGame(newState) {
    state = newState;
    $('cover').classList.add('hidden');
    ['hud', 'panel-wrap', 'scene-text', 'options', 'log'].forEach(function (id) { $(id).classList.remove('hidden'); });
    if (Audio) { Audio.start(); Audio.ambience({ daylight: 0.8, inside: true, danger: 0 }); }
    save(); render();
  }

  // ---------- render principal ----------
  function render() {
    if (!state) return;
    var sc = E.currentScene(state);
    var phase = E.phaseOf(state);
    var clock = E.clockText(state);
    var left = Math.max(0, Math.min(state.actionsPerDay, state.actionsLeft));
    var marks = '<span class="marks" aria-hidden="true"><span class="on">' + '●'.repeat(left) +
      '</span><span class="off">' + '○'.repeat(state.actionsPerDay - left) + '</span></span>';
    $('stats').innerHTML =
      'Día ' + state.day + ' · ' + phase + (clock ? ' · ' + clock : '') +
      ' · Acciones ' + left + '/' + state.actionsPerDay + ' ' + marks + '<br>' +
      '<span class="dim">❤️ ' + state.health + ' · 😱 miedo ' + state.fear + ' · 🥱 ' + state.tired +
      (state.companion ? ' · 🤝 ' + esc(E.npcName(state, state.companion).split(',')[0]) : '') +
      ' · 🎒 ' + state.items.length + '</span>';
    $('scene-title').textContent = sc.title;
    var canvas = $('panel');
    var wrap = $('panel-wrap');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(wrap.clientWidth * dpr);
    canvas.height = Math.round(wrap.clientHeight * dpr);
    Art.drawPanel(canvas, sc.art, { phase: phase, seedKey: sc.id + state.day });
    var txt = $('scene-text');
    txt.textContent = sc.text;
    txt.classList.toggle('big', settings.textBig);
    txt.scrollTop = 0;
    var opts = $('options'); opts.innerHTML = '';
    if (state.finished) {
      var b = document.createElement('button');
      b.innerHTML = '<span class="num">↻</span>Nueva partida: otra ciudad, otro origen posible';
      b.onclick = function () {
        try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
        state = null;
        ['hud', 'panel-wrap', 'scene-text', 'options', 'log'].forEach(function (id) { $(id).classList.add('hidden'); });
        $('cover').classList.remove('hidden');
        $('btn-continue').classList.add('hidden');
        renderCreation();
      };
      opts.appendChild(b);
    } else {
      sc.options.forEach(function (o) {
        var btn = document.createElement('button');
        btn.innerHTML = '<span class="num">' + (o.index + 1) + '</span>' + esc(o.label) +
          (o.cost > 1 ? '<span class="cost">' + o.cost + ' acciones</span>' : o.cost === 0 ? '<span class="cost">sin coste</span>' : '');
        btn.onclick = function () { chooseOption(o.index, btn); };
        opts.appendChild(btn);
      });
    }
    renderLog();
    if (Audio) Audio.ambience({
      daylight: phase === 'noche' ? 0 : phase === 'anochecer' ? 0.25 : 0.8,
      inside: state.place !== 'calle' && state.place !== 'cerco' && state.place !== 'poligono',
      danger: sc.art.priority === 'peligro' ? 1 : state.day >= 3 ? 3 : 0,
    });
  }
  function renderLog() {
    var open = $('log').classList.contains('open');
    var entries = state.log.slice(open ? -90 : -2);
    $('log-title').textContent = '📜 Registro · ' + state.log.length + ' entradas';
    $('log-chev').textContent = open ? '▾ reducir' : '▸ ampliar';
    $('log').setAttribute('aria-expanded', open ? 'true' : 'false');
    $('log-body').innerHTML = entries.map(function (e) {
      return '<div class="log-entry ' + e.type + '">' + esc(e.text) + '</div>';
    }).join('');
    if (open) $('log-body').scrollTop = $('log-body').scrollHeight;
  }
  $('log').addEventListener('click', function () {
    $('log').classList.toggle('open'); sfx('puerta'); renderLog();
  });

  function chooseOption(index, btn) {
    if (!state || combat) return;
    if (btn) { btn.classList.add('pressed'); vibrate(18); }
    sfx('paso');
    var result;
    try { result = E.choose(state, index); }
    catch (err) { console.error(err); return; }
    save();
    if (result.combat) startCombat(result.combat);
    else {
      if (state.finished) sfx(state.ending && state.ending.id === 'cura' ? 'amanecer' : 'muerte');
      render();
    }
  }
  document.addEventListener('keydown', function (ev) {
    if (!state || combat || !$('modal').classList.contains('hidden')) return;
    var n = parseInt(ev.key, 10);
    if (n >= 1 && n <= 5) {
      var btns = $('options').querySelectorAll('button');
      if (btns[n - 1]) btns[n - 1].click();
    }
  });
  window.addEventListener('resize', function () { if (state && !combat) render(); });

  // ---------- combate por ritmo con medidores ----------
  function startCombat(c) {
    combat = c;
    $('combat').classList.remove('hidden');
    $('combat-result').classList.add('hidden');
    $('combat-title').textContent = '🧟 ' + c.enemy;
    var canvas = $('combat-panel');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * dpr) || 640;
    canvas.height = Math.round(canvas.clientHeight * dpr) || 300;
    Art.drawPanel(canvas, { place: state.place, priority: 'peligro', actors: ['zombi'], ono: '¡GRRR!' },
      { phase: E.phaseOf(state), seedKey: 'combat' + state.stats.combates });
    if (Audio) Audio.groan(0, 0);
    renderMeters();
    nextPulse();
  }
  function renderMeters() {
    var box = $('meters'); box.innerHTML = '';
    Object.keys(combat.meters).forEach(function (id) {
      var m = combat.meters[id];
      var b = document.createElement('button');
      b.className = 'meter-btn'; b.dataset.action = id;
      var pct = Math.min(100, m.value / m.total * 100);
      var pPct = Math.min(100, m.partial / m.total * 100);
      b.innerHTML = esc(E.COMBAT_ACTIONS[id].name) +
        '<span class="val">' + m.value + ' / ' + m.partial + '·' + m.total + '</span>' +
        '<span class="bar"><span class="fill" style="width:' + pct + '%"></span>' +
        '<span class="mark" style="left:' + pPct + '%" title="éxito parcial"></span>' +
        '<span class="mark total" style="left:calc(100% - 5px)" title="éxito total"></span></span>';
      b.onclick = function () { pressMeter(id, b); };
      box.appendChild(b);
    });
    var t = document.createElement('div');
    t.className = 'meter-btn threat';
    t.innerHTML = 'Amenaza enemiga<span class="val">' + combat.threat + ' / ' + combat.threatThreshold + '</span>' +
      '<span class="bar"><span class="fill" style="width:' + Math.min(100, combat.threat / combat.threatThreshold * 100) + '%"></span></span>';
    box.appendChild(t);
    $('pulse-count').textContent = Math.min(combat.pulse + 1, combat.pulses) + '/' + combat.pulses;
  }
  function nextPulse() {
    if (!combat) return;
    if (combat.pulse >= combat.pulses) return finishCombat();
    var base = settings.wideWindow ? 2100 : 1550;
    if (E.hasTag(state, 'ritmo')) base += 180;
    base -= Math.min(350, state.fear * 3.5);
    pulseDur = Math.max(950, base);
    pulseStart = performance.now();
    var ring = $('ring-move');
    ring.style.transition = 'none';
    ring.setAttribute('r', '92');
    requestAnimationFrame(function () {
      ring.style.transition = 'r ' + pulseDur + 'ms linear';
      ring.setAttribute('r', '36');
    });
    clearTimeout(combatTimer);
    combatTimer = setTimeout(function () {
      if (!combat) return;
      E.combatPulse(state, combat, null, 'pass');
      sfx('latido'); renderMeters(); nextPulse();
    }, pulseDur + 60);
  }
  function pressMeter(id, btn) {
    if (!combat || combat.pulse >= combat.pulses) return;
    clearTimeout(combatTimer);
    var t = (performance.now() - pulseStart) / pulseDur; // 1 = anillo en el círculo
    var dist = Math.abs(1 - t);
    var goodWin = settings.wideWindow ? 0.30 : 0.22;
    if (E.hasTag(state, 'ritmo')) goodWin += 0.05;
    var quality = dist <= goodWin * 0.42 ? 'perfect' : dist <= goodWin ? 'good' : 'miss';
    E.combatPulse(state, combat, id, quality);
    btn.classList.add('hit'); vibrate(quality === 'miss' ? 60 : 25);
    sfx(quality === 'perfect' ? 'perfecto' : quality === 'good' ? 'golpe' : 'fallo');
    renderMeters();
    setTimeout(nextPulse, 130);
  }
  function finishCombat() {
    var res = E.resolveCombat(state, combat);
    var outcome = res.outcome;
    combat = null;
    save();
    var mainTxt = outcome.main
      ? E.COMBAT_ACTIONS[outcome.main.id].name + ' ' + outcome.main.level +
        (outcome.second ? ' + ' + E.COMBAT_ACTIONS[outcome.second.id].name + ' ' + outcome.second.level : '')
      : 'manda la amenaza';
    var box = $('combat-result');
    box.innerHTML = '<b>' + (outcome.result === 'victoria' ? '¡Lo consigues!' :
      outcome.result === 'parcial' ? 'Sales de esta, tocado.' : 'Te alcanza.') + '</b> ' +
      esc(mainTxt) + '. Amenaza ' + outcome.threat + '/' + outcome.threatThreshold +
      '. El registro 📜 cuenta los números pulso a pulso.' +
      '<button id="combat-continue">Seguir la historia ▸</button>';
    box.classList.remove('hidden');
    $('meters').innerHTML = '';
    $('pulse-count').textContent = '✓';
    if (outcome.result === 'derrota') sfx('fallo'); else sfx('perfecto');
    $('combat-continue').onclick = function () {
      $('combat').classList.add('hidden');
      if (state.finished) sfx(state.ending && state.ending.id === 'cura' ? 'amanecer' : 'muerte');
      render();
    };
  }

  // ---------- modales: mochila, mapa, ayuda/ajustes ----------
  function openModal(title, html) {
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = html;
    $('modal').classList.remove('hidden');
  }
  $('modal-close').onclick = function () { $('modal').classList.add('hidden'); };
  $('modal').addEventListener('click', function (ev) { if (ev.target === $('modal')) $('modal').classList.add('hidden'); });

  $('btn-inv').onclick = function () {
    if (!state) return;
    var def = E.ORIGINS[state.origin];
    var cure = state.cure;
    var cureLines = [
      ['verdad', 'Saber la verdad'], ['muestra', 'La muestra'], ['cuaderno', 'El cuaderno de Elena'],
      ['cientifica', 'Elena comprometida'], ['alternativa', 'Vía alternativa (Lucía)'], ['sintetizada', 'Cura sintetizada'],
    ].map(function (x) { return (cure[x[0]] ? '☑' : '☐') + ' ' + x[1]; }).join('<br>');
    openModal('🎒 Mochila', (state.items.length
      ? state.items.map(function (id) {
          var it = def.items[id] || { name: id, desc: '' };
          return '<div class="inv-item"><b>' + esc(it.name) + '</b>' + esc(it.desc) + '</div>';
        }).join('')
      : '<p>Vacía. Todo lo que lleves tendrá una mecánica; nada decorativo.</p>') +
      '<h3>Hilo de la cura</h3><p>' + cureLines + '</p>' +
      '<p><b>Indicios del origen:</b> ' + (state.clues.length ? esc(state.clues.join(' · ')) : 'ninguno todavía') + '</p>');
  };
  $('btn-map').onclick = function () {
    if (!state) return;
    var def = E.ORIGINS[state.origin];
    var places = Object.keys(def.places).map(function (id) {
      var d = def.places[id], p = state.places[id];
      var here = state.place === id;
      return '<div class="map-place' + (p.known ? '' : ' unknown') + (p.noise >= 4 ? ' danger' : '') +
        '" style="left:' + (12 + d.x * 19) + '%;top:' + (16 + d.y * 32) + '%">' +
        '<span class="dot">' + (here ? '📍' : p.known ? '✕' : '?') + '</span>' +
        esc(p.known ? d.name : '¿?') + (p.noise >= 4 ? '<br>ruido ' + p.noise : '') + '</div>';
    }).join('');
    openModal('🗺️ Mapa de memoria', '<div class="map-grid">' + places + '</div>' +
      '<p>Garabateado por ti, a tinta. El mapa informa; no se juega sobre él. ' +
      'Los lugares con ruido alto atraen a la horda.</p>');
  };
  function helpHtml() {
    return '<p><b>El texto manda.</b> Lee la escena y elige una de las 3-5 decisiones. ' +
      'Cada acción gasta tiempo del día (14 acciones; las largas cuestan 2). Sin reloj solo sabrás la fase: mañana, mediodía, tarde, anochecer, noche.</p>' +
      '<p><b>La gente es gente.</b> Con el dueño dentro no se registra su casa: llama, pide, negocia… o fuerza y asume el precio. ' +
      'Registrar hace ruido y agota los lugares; dar vueltas en círculo mata.</p>' +
      '<p><b>Combate por ritmo.</b> Llegan pulsos: pulsa un pulsador cuando el anillo toque el círculo rojo. ' +
      'No hace falta pulsarlos todos. Cada medidor tiene marca de éxito parcial y total; al final se resuelve la acción principal y, si da, una segunda combinada. Fallar sube el miedo y la amenaza.</p>' +
      '<p><b>Final garantizado.</b> Cinco días y desenlace al amanecer del sexto. La cura necesita muestra o cuaderno, alguien que sepa (Elena, o Lucía por la vía cara) y el laboratorio. Si alguien clave muere, la vía se encarece, no se cierra.</p>' +
      '<div class="set-row"><b>Texto:</b>' +
      '<button data-set="textBig" data-val="0" class="' + (!settings.textBig ? 'sel' : '') + '">Normal</button>' +
      '<button data-set="textBig" data-val="1" class="' + (settings.textBig ? 'sel' : '') + '">Grande</button></div>' +
      '<div class="set-row"><b>Ventana de ritmo:</b>' +
      '<button data-set="wideWindow" data-val="0" class="' + (!settings.wideWindow ? 'sel' : '') + '">Normal</button>' +
      '<button data-set="wideWindow" data-val="1" class="' + (settings.wideWindow ? 'sel' : '') + '">Amplia</button></div>' +
      '<p>Origen de esta versión: <b>laboratorio</b>, final de cura. Meteorito y grimorio vendrán después; el motor ya está preparado.</p>';
  }
  function bindSettings() {
    $('modal-body').querySelectorAll('[data-set]').forEach(function (b) {
      b.onclick = function () {
        settings[b.dataset.set] = b.dataset.val === '1';
        try { localStorage.setItem('qv4-settings', JSON.stringify(settings)); } catch (e) {}
        openModal('Cómo se juega y ajustes', helpHtml()); bindSettings();
        if (state) render();
      };
    });
  }
  $('btn-help').onclick = function () { openModal('Cómo se juega y ajustes', helpHtml()); bindSettings(); };
  $('btn-cover-help').onclick = function () { openModal('Cómo se juega y ajustes', helpHtml()); bindSettings(); };
  $('btn-sound').onclick = function () {
    if (!Audio) return;
    var muted = Audio.setMuted(!Audio.isMuted());
    $('btn-sound').textContent = muted ? '🔇' : '🔊';
  };
  if (Audio && Audio.isMuted()) $('btn-sound').textContent = '🔇';

  // ---------- arranque ----------
  $('btn-play').onclick = function () {
    if (!chosenProfession || chosenTraits.length !== 2) return;
    var existing = loadSave();
    if (existing && !existing.finished &&
        !window.confirm('Hay una partida en curso (día ' + existing.day + '). Empezar otra la sustituye. ¿Seguro?')) return;
    sfx('puerta'); vibrate(30);
    startGame(E.newGame({
      seed: Math.floor(Math.random() * 1e9) + 1,
      profession: chosenProfession, traits: chosenTraits.slice(),
    }));
  };
  var saved = loadSave();
  if (saved && !saved.finished) {
    $('btn-continue').classList.remove('hidden');
    $('btn-continue').textContent = 'Continuar partida (día ' + saved.day + ')';
    $('btn-continue').onclick = function () { sfx('puerta'); startGame(saved); };
  }
  renderCreation();
})();
