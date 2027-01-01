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
  var settings = { textSize: 1, wideWindow: false };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('qv4-settings') || '{}')); } catch (e) {}
  if (settings.textBig) settings.textSize = 2;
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
    var txt = $('scene-text');
    var sceneKey = sc.id + '|' + state.day + '|' + (sc.outcome || '');
    if (sceneKey !== render._sceneKey) { render._sceneKey = sceneKey; render._textOpen = true; }
    $('scene-text-body').textContent = sc.text;
    $('scene-text-body').scrollTop = 0;
    $('scene-text-kicker').textContent = 'Evento · ' + sc.title;
    $('scene-text-chev').textContent = render._textOpen ? '▾ encoger' : '▸ ampliar';
    txt.classList.toggle('compact', !render._textOpen);
    txt.setAttribute('aria-expanded', render._textOpen ? 'true' : 'false');
    txt.className = txt.className.replace(/\bfs[0-2]\b/g, '').trim() + ' fs' + settings.textSize;
    $('app').classList.toggle('text-compact', !render._textOpen);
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
    // La viñeta se dibuja tras aplicar texto/opciones: su altura depende de
    // cuánto ocupe el evento (ampliado ajustado al contenido o encogido),
    // y medirla antes la dejaba estirada o con el bocadillo recortado.
    if (render._panelRaf) cancelAnimationFrame(render._panelRaf);
    render._panelRaf = requestAnimationFrame(function () {
      render._panelRaf = null;
      var canvas = $('panel'), wrap = $('panel-wrap');
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(wrap.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(wrap.clientHeight * dpr));
      Art.drawPanel(canvas, sc.art, { phase: phase, seedKey: sc.id + state.day });
    });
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
  $('scene-text').addEventListener('click', function () {
    render._textOpen = !render._textOpen; sfx('puerta'); render();
  });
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
      if (state.finished) sfx(state.ending && ['cura','ritual','helicoptero','cerco'].includes(state.ending.id) ? 'amanecer' : 'muerte');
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
    var first = !state.flags.combateVisto;
    state.flags.combateVisto = true; save();
    $('combat-hint').innerHTML = (first
      ? '<b>Así funciona:</b> salen varios pulsadores a la vez —atacar, empujar, esquivar, huir…—. ' +
        'En cada pulso, toca uno cuando el anillo llegue al círculo: cuanto más cerca del centro, ' +
        'más sube su medidor (perfecto sube más que acierto; fallar sube la amenaza). ' +
        'No hace falta pulsarlos todos: elige dónde gastas tus aciertos. ' +
        'Al acabarse los pulsos se resuelve la acción que haya pasado su marca.'
      : 'Pulsa cada acción al ritmo: cuanto más cerca del centro, más sube su medidor. No hace falta pulsarlas todas.');
    $('combat-feedback').textContent = '';
    $('combat-feedback').className = '';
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
        '<span class="val">' + m.value + '</span>' +
        '<span class="thresholds">marca parcial ' + m.partial + ' · marca total ' + m.total +
        ' · acierto +' + m.perHit + ', perfecto +' + m.perPerfect + '</span>' +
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
    $('combat-feedback').dataset.pulsesLeft = Math.max(0, combat.pulses - combat.pulse);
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
      showFeedback(null, 'pass');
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
    var beforeVal = combat.meters[id].value;
    E.combatPulse(state, combat, id, quality);
    showFeedback(id, quality, combat.meters[id].value - beforeVal);
    btn.classList.add('hit', 'flash-' + quality); vibrate(quality === 'miss' ? 60 : 25);
    sfx(quality === 'perfect' ? 'perfecto' : quality === 'good' ? 'golpe' : 'fallo');
    renderMeters();
    setTimeout(nextPulse, 130);
  }
  function showFeedback(id, quality, gain) {
    var fb = $('combat-feedback');
    var left = combat ? Math.max(0, combat.pulses - combat.pulse) : 0;
    var tail = left ? ' · quedan ' + left + ' pulso(s)' : ' · último pulso';
    if (quality === 'pass') { fb.textContent = 'Dejas pasar: amenaza +1' + tail; fb.className = 'pass'; }
    else if (quality === 'miss') { fb.textContent = '¡Fallo! ' + E.COMBAT_ACTIONS[id].name + ' a destiempo: amenaza +2, miedo +4' + tail; fb.className = 'miss'; }
    else {
      var m = combat.meters[id];
      fb.textContent = (quality === 'perfect' ? '¡PERFECTO! ' : '¡Bien! ') + E.COMBAT_ACTIONS[id].name +
        ' +' + gain + ' → ' + m.value + ' (parcial ' + m.partial + ' · total ' + m.total + ')' + tail;
      fb.className = quality;
    }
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
      if (state.finished) sfx(state.ending && ['cura','ritual','helicoptero','cerco'].includes(state.ending.id) ? 'amanecer' : 'muerte');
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
    var cureLines = E.diary(state).thread.map(function (x) {
      return (x.done ? '☑' : '☐') + ' ' + esc(x.label);
    }).join('<br>');
    openModal('🎒 Mochila', (state.items.length
      ? state.items.map(function (id) {
          var it = def.items[id] || { name: id, desc: '' };
          return '<div class="inv-item"><b>' + esc(it.name) + '</b>' + esc(it.desc) + '</div>';
        }).join('')
      : '<p>Vacía. Todo lo que lleves tendrá una mecánica; nada decorativo.</p>') +
      '<h3>Hilo principal</h3><p>' + cureLines + '</p>' +
      '<p><b>Indicios del origen:</b> ' + (state.clues.length ? esc(state.clues.join(' · ')) : 'ninguno todavía') + '</p>');
  };
  $('btn-diary').onclick = function () {
    if (!state) return;
    var d = E.diary(state);
    var thread = d.thread.map(function (x) { return (x.done ? '☑' : '☐') + ' ' + esc(x.label); }).join('<br>');
    var routes = d.routes.length
      ? '<h3>Vías de final que conoces</h3>' + d.routes.map(function (r) { return '<p>▸ ' + esc(r) + '</p>'; }).join('')
      : '';
    var rel = d.relations.length ? d.relations.map(function (r) {
      return '<div class="rel-item"><b>' + esc(r.name) + (r.companion ? ' 🤝 te acompaña' : '') + '</b>' +
        esc(r.look) + (r.alive ? (r.infected ? ' · infectado/a' : '') : ' · murió') +
        (r.fear && r.fear !== '—' ? '<br>Le da miedo: ' + esc(r.fear) : '') +
        '<span class="trustbar"><span style="width:' + r.trust + '%"></span></span>' +
        'Confianza ' + r.trust + '/100</div>';
    }).join('') : '<p>Todavía no conoces a nadie. Sal y habla con la gente.</p>';
    openModal('📓 Diario', '<h3>Indicios del origen (' + d.clues.length + ')</h3><p>' +
      (d.clues.length ? esc(d.clues.join(' · ')) : 'Ninguno todavía. El día 0 está lleno de señales.') + '</p>' +
      '<h3>Qué buscas</h3><p>' + thread + '</p>' + routes +
      '<h3>Gente que conoces</h3>' + rel +
      (d.decisions.length ? '<h3>Últimas decisiones</h3><p>' +
        d.decisions.map(function (x) { return 'Día ' + x.day + ': ' + esc(x.label); }).join('<br>') + '</p>' : ''));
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
      '<p><b>Final garantizado.</b> Cinco días y desenlace al amanecer del sexto. El origen es secreto: laboratorio, meteorito o grimorio, cada uno con sus indicios el día 0 y sus vías de final (cura, helicóptero, cruzar el cerco, ritual inverso). Si alguien clave muere, la vía se encarece, no se cierra. El diario 📓 guarda indicios, hilos y relaciones.</p>' +
      '<p><b>Texto del evento.</b> Toca el recuadro de texto para encogerlo y ver la viñeta grande; tócalo otra vez para ampliarlo. Igual que el registro 📜.</p>' +
      '<div class="set-row"><b>Tamaño de texto:</b>' +
      [0, 1, 2].map(function (v) {
        return '<button data-set="textSize" data-val="' + v + '" class="' +
          (settings.textSize === v ? 'sel' : '') + '">' + ['Pequeño', 'Normal', 'Grande'][v] + '</button>';
      }).join('') + '</div>' +
      '<div class="set-row"><b>Ventana de ritmo:</b>' +
      '<button data-set="wideWindow" data-val="0" class="' + (!settings.wideWindow ? 'sel' : '') + '">Normal</button>' +
      '<button data-set="wideWindow" data-val="1" class="' + (settings.wideWindow ? 'sel' : '') + '">Amplia</button></div>' +
      '<p>Tres orígenes posibles, uno por partida y en secreto. Lo descubrirás por los indicios del día 0… o por las malas.</p>';
  }
  function bindSettings() {
    $('modal-body').querySelectorAll('[data-set]').forEach(function (b) {
      b.onclick = function () {
        settings[b.dataset.set] = b.dataset.set === 'textSize'
          ? parseInt(b.dataset.val, 10) : b.dataset.val === '1';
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
  if (window.QueVienenImages && window.QueVienenImages.zombi1) {
    $('cover-img').src = window.QueVienenImages.zombi1;
  }
  renderCreation();
})();
