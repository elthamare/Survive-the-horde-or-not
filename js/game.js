// ¡Que vienen! 4.0 — interfaz: elige tu propia aventura en cómic de horror.
// Viñeta arriba, texto de escena, 3-5 decisiones, log plegable con mecánicas,
// combate por ritmo con medidores. Motor en js/engine.js, contenido en
// js/content-lab.js, arte en js/art.js, sonido en js/audio.js.
(function () {
  'use strict';
  var E = window.QueVienen4, Art = window.QueVienenArt, Audio = window.QueVienenAudio;
  var SAVE_KEY = 'que-vienen-4-save';
  var $ = function (id) { return document.getElementById(id); };
  var state = null, combat = null, combatRaf = null, combatStart = 0, combatLastFrame = 0;
  var practice = false, practiceState = null;
  var exportFallbackVisible = false, exportFeedback = '', exportSummary = false;
  var settings = { textSize: 1, wideWindow: false, sound: true, vibrate: true };
  try { Object.assign(settings, JSON.parse(localStorage.getItem('qv4-settings') || '{}')); } catch (e) {}
  if (settings.textBig) settings.textSize = 2;
  // El guardado 3.0 se retira sin migración.
  try { localStorage.removeItem('que-vienen-3-save'); } catch (e) {}

  function recordEnding() {
    if (!state || !state.finished || !state.ending) return;
    try {
      var list = JSON.parse(localStorage.getItem('qv4-endings') || '[]');
      var key = state.seed + '|' + state.origin + '|' + state.ending.id;
      if (!list.some(function (x) { return x.key === key; })) {
        list.push({ key: key, id: state.ending.id, title: state.ending.title,
          origin: state.origin, day: state.day, date: new Date().toISOString().slice(0, 10) });
        localStorage.setItem('qv4-endings', JSON.stringify(list));
      }
    } catch (e) {}
  }
  function save() {
    if (!state) return;
    recordEnding();
    try {
      if (state.finished) {
        // El save se borra al terminar, pero el log en crudo sobrevive en
        // su propia clave: cerrar en la pantalla final no debe perderlo.
        try { localStorage.setItem('qv4-last-log', E.exportLog(state, {
          exportedAt: new Date().toISOString(), settings: settings })); } catch (e2) {}
        try { localStorage.setItem('qv4-last-log-summary', E.exportSummaryLog(state, {
          exportedAt: new Date().toISOString(), settings: settings })); } catch (e3) {}
        localStorage.removeItem(SAVE_KEY);
      } else localStorage.setItem(SAVE_KEY, E.serialize(state));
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
  function vibrate(ms) { if (settings.vibrate && navigator.vibrate) navigator.vibrate(ms); }
  function sfx(name) { if (settings.sound && Audio) Audio.event(name); }

  // ---------- creación de personaje ----------
  var chosenProfession = null, chosenTraits = [], chosenBond = 'hermana', lastCreationDesc = '';
  // Muestra aleatoria: mismo número de opciones que siempre, elegidas al
  // azar del repertorio completo en cada visita / nueva partida.
  var creationOffer = E.sampleCreation();
  function rerollCreation() {
    creationOffer = E.sampleCreation();
    if (chosenProfession && !creationOffer.professions.includes(chosenProfession)) chosenProfession = null;
    chosenTraits = chosenTraits.filter(function (t) { return creationOffer.traits.includes(t); });
  }
  function renderCreation() {
    var prof = $('professions'); prof.innerHTML = '';
    creationOffer.professions.forEach(function (id) {
      var p = E.PROFESSIONS[id];
      var b = document.createElement('button');
      b.innerHTML = '<b>' + esc(p.name) + '</b><small>' + esc(p.desc) + '</small>';
      b.className = chosenProfession === id ? 'sel' : '';
      b.onclick = function () { chosenProfession = id; lastCreationDesc = p.desc; sfx('recoger'); renderCreation(); };
      prof.appendChild(b);
    });
    var tr = $('traits'); tr.innerHTML = '';
    creationOffer.traits.forEach(function (id) {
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
    var bd = $('bonds'); if (bd) { bd.innerHTML = '';
      Object.keys(E.BONDS).forEach(function (id) {
        var b = document.createElement('button');
        b.innerHTML = '<b>' + esc(E.BONDS[id].name) + '</b><small>' + esc(E.BONDS[id].desc) + '</small>';
        b.className = chosenBond === id ? 'sel' : '';
        b.onclick = function () { chosenBond = id; lastCreationDesc = E.BONDS[id].desc; sfx('recoger'); renderCreation(); };
        bd.appendChild(b);
      });
    }
    var ready = chosenProfession && chosenTraits.length === 2;
    $('btn-play').disabled = !ready;
    $('creation-note').textContent = ready
      ? E.PROFESSIONS[chosenProfession].name + ' · ' + chosenTraits.map(function (t) { return E.TRAITS[t].name; }).join(' · ') + '.'
      : lastCreationDesc || 'Elige una profesión y dos rasgos. Toca una opción para ver qué aporta.';
  }

  function startGame(newState) {
    state = newState;
    exportFallbackVisible = false; exportFeedback = '';
    $('cover').classList.add('hidden');
    ['hud', 'panel-wrap', 'scene-text', 'options', 'log'].forEach(function (id) { $(id).classList.remove('hidden'); });
    if (Audio) { Audio.start(); Audio.ambience({ daylight: 0.8, inside: true, danger: 0 }); }
    save(); render();
  }

  // ---------- opciones: tooltip de bloqueo y scroll ----------
  var OPTION_COLORS = ['#e01e26', '#2470ff', '#2f9e44', '#7b2ff7', '#ff7a00'];
  function closeBlockedTips() {
    var list = $('options-list');
    if (!list || !list.querySelectorAll) return;
    list.querySelectorAll('.blocked-tip').forEach(function (t) { t.classList.add('hidden'); });
    list.querySelectorAll('.blocked-help').forEach(function (h) { h.setAttribute('aria-expanded', 'false'); });
    list.querySelectorAll('.opt-row').forEach(function (r) { r.classList.remove('tip-open'); });
  }
  // Indicador de que la lista de decisiones sigue por debajo: visible
  // solo si hay opciones fuera de la zona visible y aún no llegaste al
  // final del scroll. Sin él, una opción fuera de pantalla parece no
  // existir en un móvil bajo.
  function updateOptionsMore() {
    var list = $('options-list'), more = $('options-more');
    if (!list || !more) return;
    requestAnimationFrame(function () {
      // Solo si de verdad quedan opciones fuera de la zona visible: se
      // mide la última opción real contra el borde de la lista. Medir
      // scrollHeight incluía el padding inferior y la sombra, y el aviso
      // aparecía con la última opción ya visible entera (y al aparecer
      // encogía la lista, perpetuándose).
      var hayMas;
      var last = list.children && list.children.length
        ? list.children[list.children.length - 1] : null;
      if (last && last.getBoundingClientRect && list.getBoundingClientRect) {
        hayMas = last.getBoundingClientRect().bottom >
          list.getBoundingClientRect().bottom + 2;
      } else {
        hayMas = list.scrollHeight - list.clientHeight - list.scrollTop > 2;
      }
      more.classList.toggle('hidden', !hayMas);
    });
  }
  document.addEventListener('click', function (ev) {
    var list = $('options-list');
    if (list && ev.target && !list.contains(ev.target)) closeBlockedTips();
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') closeBlockedTips();
  });
  $('options-list').addEventListener('scroll', updateOptionsMore, { passive: true });

  // ---------- log en crudo para pegar y revisar ----------
  function copyTextToClipboard(text, done) {
    function fallback() {
      exportFallbackVisible = true;
      exportFeedback = 'Seleccionado abajo: mantén pulsado para copiarlo a mano.';
      render();
      var ta = $('export-log-text');
      if (ta) {
        ta.focus(); ta.select();
        try { ta.setSelectionRange(0, ta.value.length); } catch (e) {}
        try {
          if (document.execCommand && document.execCommand('copy')) {
            exportFeedback = 'Copiado ✓ (también queda visible abajo por si acaso)';
            render();
          }
        } catch (e) {}
      }
      if (done) done(false);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        exportFeedback = 'Copiado ✓ Pégalo en el chat y cuéntame qué te chirría.';
        render();
        if (done) done(true);
      }).catch(fallback);
    } else fallback();
  }
  function copyRunLog(summary) {
    if (!state) return;
    exportSummary = !!summary;
    var text = summary
      ? E.exportSummaryLog(state, { exportedAt: new Date().toISOString(), settings: settings })
      : E.exportLog(state, { exportedAt: new Date().toISOString(), settings: settings });
    copyTextToClipboard(text);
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
    var sceneKey = sc.id + '|' + state.day + '|' + state.place + '|' +
      (sc.outcome || '') + '|' + (sc.text || '');
    var isNewScene = sceneKey !== render._sceneKey;
    if (isNewScene) render._sceneKey = sceneKey;
    render._scene = sc;
    // En pantalla queda la franja resumen; el texto completo se lee en un
    // modal delante, con todo el foco (se abre solo al llegar a la escena).
    // La franja muestra solo lo último que ha pasado o, si no hay
    // consecuencia, el arranque de la escena: nunca las dos descripciones
    // pegadas como si fueran una sola.
    $('scene-text-body').textContent = sc.outcome || sc.text;
    $('scene-text-body').scrollTop = 0;
    $('scene-text-kicker').textContent = E.sceneHeading(
      sc.outcome ? 'Lo que acaba de pasar' : 'Ahora', sc.title,
      sc.placeName || state.place, 'día ' + state.day + ', ' + phase);
    $('scene-text-chev').textContent = '▸ leer en grande';
    txt.classList.add('compact');
    txt.setAttribute('aria-expanded', 'false');
    txt.className = txt.className.replace(/\bfs[0-2]\b/g, '').trim() + ' fs' + settings.textSize;
    $('app').classList.add('text-compact');
    var opts = $('options-list'); opts.innerHTML = ''; opts.scrollTop = 0;
    if (state.finished) {
      var b = document.createElement('button');
      b.className = 'opt-btn';
      b.innerHTML = '<span class="num">↻</span>Nueva partida: otra ciudad, otro origen posible';
      b.onclick = function () {
        try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
        state = null;
        ['hud', 'panel-wrap', 'scene-text', 'options', 'log'].forEach(function (id) { $(id).classList.add('hidden'); });
        $('cover').classList.remove('hidden');
        $('btn-continue').classList.add('hidden');
        rerollCreation();
        renderCreation();
      };
      opts.appendChild(b);
      var copyBtn = document.createElement('button');
      copyBtn.id = 'btn-copy-log';
      copyBtn.className = 'opt-btn copy-log-btn';
      copyBtn.innerHTML = '<span class="num">📋</span>Copiar log de la partida';
      copyBtn.onclick = function () { sfx('recoger'); vibrate(15); copyRunLog(false); };
      opts.appendChild(copyBtn);
      var copySummaryBtn = document.createElement('button');
      copySummaryBtn.id = 'btn-copy-log-summary';
      copySummaryBtn.className = 'opt-btn copy-log-btn';
      copySummaryBtn.innerHTML = '<span class="num">🧾</span>Copiar log resumido (para pegar en un mensaje)';
      copySummaryBtn.onclick = function () { sfx('recoger'); vibrate(15); copyRunLog(true); };
      opts.appendChild(copySummaryBtn);
      if (exportFeedback) {
        var fb = document.createElement('div');
        fb.className = 'export-feedback';
        fb.textContent = exportFeedback;
        opts.appendChild(fb);
      }
      if (exportFallbackVisible) {
        var ta = document.createElement('textarea');
        ta.id = 'export-log-text';
        ta.className = 'export-log-text';
        ta.readOnly = true;
        ta.value = exportSummary
          ? E.exportSummaryLog(state, { exportedAt: new Date().toISOString(), settings: settings })
          : E.exportLog(state, { exportedAt: new Date().toISOString(), settings: settings });
        ta.setAttribute('aria-label', exportSummary
          ? 'Log resumido de la partida, listo para copiar'
          : 'Log de la partida en crudo, listo para copiar');
        opts.appendChild(ta);
      }
    } else {
      sc.options.forEach(function (o) {
        var btn = document.createElement('button');
        btn.className = 'opt-btn';
        btn.style.borderLeftColor = OPTION_COLORS[o.index % OPTION_COLORS.length];
        var riskTxt = o.risk && o.risk.shown > 0
          ? '<span class="risk" title="' + esc(o.risk.label + (o.risk.exact ? '' : ' (estimación: tu percepción no da para más)')) + '">' +
            '🧟'.repeat(o.risk.shown) + (o.risk.exact ? '' : '?') + '</span>' : '';
        btn.innerHTML = '<span class="num">' + (o.index + 1) + '</span>' +
          (o.icon ? '<span class="key-icon" aria-hidden="true">' + o.icon + '</span>' : '') +
          esc(o.label) + riskTxt +
          (o.cost > 1 ? '<span class="cost">te llevará un buen rato</span>' : '');
        if (!o.blocked) {
          btn.onclick = function () { chooseOption(o.index, btn); };
          opts.appendChild(btn);
          return;
        }
        // Bloqueada: el motivo no va en rojo siempre visible. La opción
        // lleva un «?» de ayuda y el porqué aparece como tooltip al
        // tocarlo (o al tocar la propia opción), y se cierra tocando
        // fuera, de nuevo o con Escape. El motivo solo nombra lo que el
        // personaje ya conoce: el gating no cambia.
        btn.classList.add('blocked');
        btn.setAttribute('aria-disabled', 'true');
        var row = document.createElement('div');
        row.className = 'opt-row';
        var tip = document.createElement('div');
        tip.className = 'blocked-tip hidden';
        tip.id = 'blocked-tip-' + o.index;
        tip.setAttribute('role', 'tooltip');
        tip.textContent = '🔒 ' + o.blocked;
        var help = document.createElement('button');
        help.type = 'button';
        help.className = 'blocked-help';
        help.textContent = '?';
        help.setAttribute('aria-label', 'Por qué aún no puedes: ' + o.label);
        help.setAttribute('aria-expanded', 'false');
        help.setAttribute('aria-controls', tip.id);
        btn.setAttribute('aria-describedby', tip.id);
        var toggle = function (ev) {
          if (ev) ev.stopPropagation();
          var open = tip.classList.contains('hidden');
          closeBlockedTips();
          if (open) {
            tip.classList.remove('hidden');
            help.setAttribute('aria-expanded', 'true');
            row.classList.add('tip-open');
            sfx('paso'); vibrate(12);
          }
          updateOptionsMore();
        };
        help.onclick = toggle;
        btn.onclick = toggle;
        row.appendChild(btn);
        row.appendChild(help);
        opts.appendChild(row);
        opts.appendChild(tip);
      });
    }
    updateOptionsMore();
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
    if (isNewScene && !combat) openSceneModal(sc);
    if (Audio && settings.sound) Audio.ambience({
      daylight: phase === 'noche' ? 0 : phase === 'anochecer' ? 0.25 : 0.8,
      inside: state.place !== 'calle' && state.place !== 'cerco' && state.place !== 'poligono',
      danger: sc.art.priority === 'peligro' ? 1 : state.day >= 5 ? 3 : state.day >= 3 ? 1 : 0,
    });
  }
  function renderLog() {
    var open = $('log').classList.contains('open');
    var entries = state.log.slice(open ? -90 : -2);
    $('log-title').textContent = '📜 Registro · ' + state.log.length + ' entradas';
    $('log-chev').textContent = open ? '▾ reducir' : '▸ ampliar';
    $('log').setAttribute('aria-expanded', open ? 'true' : 'false');
    $('log-body').innerHTML = entries.map(function (e) {
      return '<div class="log-entry ' + e.type + '">' + esc(E.conceal(state, e.text)) + '</div>';
    }).join('');
    if (open) $('log-body').scrollTop = $('log-body').scrollHeight;
  }
  $('scene-text').addEventListener('click', function () {
    if (render._scene) { sfx('puerta'); openSceneModal(render._scene); }
  });
  $('scene-text').addEventListener('keydown', function (ev) {
    if ((ev.key === 'Enter' || ev.key === ' ') && render._scene) {
      ev.preventDefault(); openSceneModal(render._scene);
    }
  });
  $('log').addEventListener('click', function () {
    $('log').classList.toggle('open'); sfx('puerta'); renderLog();
  });

  function chooseOption(index, btn) {
    if (!state || combat) return;
    if (btn) { btn.classList.add('pressed'); vibrate(18); }
    sfx('paso');
    var result;
    try { result = E.choose(state, index, { wideWindow: settings.wideWindow }); }
    catch (err) { console.error(err); return; }
    save();
    if (result.combat) startCombat(result.combat);
    else {
      if (state.finished) sfx(state.ending && ['cura','ritual','helicoptero','cerco','vehiculo','refugio','militares','fragmento'].includes(state.ending.id) ? 'amanecer' : 'muerte');
      render();
    }
  }
  document.addEventListener('keydown', function (ev) {
    if (!state || combat || !$('modal').classList.contains('hidden')) return;
    var n = parseInt(ev.key, 10);
    if (n >= 1 && n <= 9) {
      var btns = $('options-list').querySelectorAll('.opt-btn');
      if (btns[n - 1]) btns[n - 1].click();
    }
  });
  window.addEventListener('resize', function () { if (state && !combat) render(); });

  // ---------- combate: círculos simultáneos con medidores ----------
  // Varios círculos se cierran a la vez, cada uno en su acción, saliendo
  // con una diferencia pequeña entre ellos. Se dibujan con
  // requestAnimationFrame según el horario del motor (nada de transiciones
  // CSS de un solo anillo, que era lo que dejaba solo el primer círculo).
  function startCombat(c, isPractice) {
    combat = c;
    practice = !!isPractice;
    $('combat').classList.remove('hidden', 'combat-done');
    $('combat-result').classList.add('hidden');
    $('combat-title').textContent = (practice ? '🥊 Práctica: ' : '🧟 ') + c.enemy;
    var first = practice || !state || !state.flags.combateVisto;
    if (state && !practice) { state.flags.combateVisto = true; save(); }
    $('combat-hint').innerHTML = (first
      ? '<b>Así funciona:</b> <b>varios círculos cerrándose a la vez</b>, cada uno en su acción. ' +
        'Cuando un círculo entra en la <b>zona verde</b> ya suma: cuanto más cerca del centro, más puntos (hasta +4). ' +
        'No hace falta ser ultra preciso ni atenderlos todos: elige y suma.'
      : 'Varios círculos a la vez. En la zona verde ya suma; cerca del centro, más puntos. No hace falta atenderlos todos.');
    if (c.companionLine) $('combat-hint').innerHTML += '<br><b>' + esc(c.companionLine) + '</b>';
    $('combat-feedback').textContent = 'Prepárate…';
    $('combat-feedback').className = '';
    buildMeters();
    updateMeters();
    var canvas = $('combat-panel');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(canvas.clientWidth * dpr) || 640;
    canvas.height = Math.round(canvas.clientHeight * dpr) || 300;
    Art.drawPanel(canvas, { place: practice ? 'calle' : state.place, priority: 'peligro', actors: ['zombi'], ono: '¡GRRR!' },
      { phase: practice ? 'noche' : E.phaseOf(state), seedKey: 'combat' + (practice ? 'practice' : state.stats.combates) });
    if (Audio && settings.sound) Audio.groan(0, 0);
    combatStart = performance.now();
    combatLastFrame = combatStart;
    cancelAnimationFrame(combatRaf);
    combatRaf = requestAnimationFrame(combatFrame);
  }
  function combatState() { return practice ? practiceState : state; }
  function buildMeters() {
    var box = $('meters'); box.innerHTML = '';
    Object.keys(combat.meters).forEach(function (id) {
      var b = document.createElement('button');
      b.className = 'meter-btn'; b.dataset.action = id;
      b.setAttribute('aria-label', E.COMBAT_ACTIONS[id].name);
      b.innerHTML =
        '<span class="ring-zone" aria-hidden="true"><span class="ring-score"></span><span class="ring-target"></span></span>' +
        '<span class="meter-name">' + esc(E.COMBAT_ACTIONS[id].name) + '<span class="val">0</span></span>' +
        '<span class="thresholds"></span>' +
        '<span class="bar"><span class="fill"></span>' +
        '<span class="mark"></span><span class="mark total"></span></span>';
      b.onclick = function () { pressAction(id, b); };
      box.appendChild(b);
    });
    var t = document.createElement('div');
    t.className = 'meter-btn threat';
    t.innerHTML = '<span class="meter-name">Amenaza enemiga<span class="val"></span></span>' +
      '<span class="bar"><span class="fill"></span></span>';
    box.appendChild(t);
  }
  function meterBtn(id) { return $('meters').querySelector('[data-action="' + id + '"]'); }
  function updateMeters() {
    if (!combat) return;
    Object.keys(combat.meters).forEach(function (id) {
      var m = combat.meters[id], b = meterBtn(id);
      if (!b) return;
      b.querySelector('.val').textContent = m.value;
      b.querySelector('.thresholds').textContent =
        'parcial ' + m.partial + ' · total ' + m.total + '\nhasta +' + combat.timing.maxGain +
        ' por círculo · cerca ya suma' + (m.bonus ? ' · bonus +' + m.bonus : '');
      b.querySelector('.fill').style.width = Math.min(100, m.value / m.total * 100) + '%';
      b.querySelector('.mark').style.left = (m.partial / m.total * 100) + '%';
      b.classList.toggle('reached-partial', m.value >= m.partial && m.value < m.total);
      b.classList.toggle('reached-total', m.value >= m.total);
    });
    var t = $('meters').querySelector('.threat');
    if (t) {
      t.querySelector('.val').textContent = combat.threat + ' / ' + combat.threatThreshold;
      t.querySelector('.fill').style.width =
        Math.min(100, combat.threat / combat.threatThreshold * 100) + '%';
    }
    var left = combat.circles.filter(function (c) { return c.state === 'pending'; }).length;
    $('pulse-count').textContent = left
      ? 'Quedan ' + left + ' círculo(s) · ' + combat.circles.length + ' en total'
      : '✓ Círculos terminados';
  }
  function combatFrame(now) {
    if (!combat) return;
    // Si la pestaña se duerme, el reloj del combate se pausa con ella:
    // nadie pierde círculos por cambiar de app un segundo.
    var gap = now - combatLastFrame;
    if (gap > 400) combatStart += gap - 16;
    combatLastFrame = now;
    var at = now - combatStart;
    var expired = E.combatTick(combatState(), combat, at);
    expired.forEach(function (c) {
      removeRing(c);
      showFeedback(c.action, 'expired', 0);
      flashBtn(c.action, 'miss');
      sfx('latido'); vibrate(40);
    });
    if (expired.length) updateMeters();
    // Dibujar cada círculo activo: anillo que se cierra sobre el centro.
    combat.circles.forEach(function (c) {
      if (c.state !== 'pending') return;
      if (at < c.startAt) return;
      var btn = meterBtn(c.action);
      if (!btn) return;
      var zone = btn.querySelector('.ring-zone');
      var ring = zone.querySelector('[data-circle="' + c.id + '"]');
      if (!ring) {
        ring = document.createElement('span');
        ring.className = 'ring-move';
        ring.dataset.circle = String(c.id);
        zone.appendChild(ring);
      }
      var progress = Math.min(1.15, (at - c.startAt) / c.duration);
      // De grande (2.6× el objetivo) a coincidir con el centro (1×) y seguir
      // encogiéndose un poco en la ventana de «tarde».
      var scale = 2.6 - 1.6 * progress;
      ring.style.transform = 'translate(-50%,-50%) scale(' + Math.max(0.55, scale) + ')';
      ring.classList.toggle('in-window', at - c.targetAt >= -combat.timing.scoreWin && at - c.targetAt <= combat.timing.lateWin);
      ring.classList.toggle('perfect-window', Math.abs(at - c.targetAt) <= combat.timing.perfectWin);
    });
    if (E.combatDone(combat)) { finishCombat(); return; }
    combatRaf = requestAnimationFrame(combatFrame);
  }
  function removeRing(circle) {
    var btn = meterBtn(circle.action);
    if (!btn) return;
    var ring = btn.querySelector('[data-circle="' + circle.id + '"]');
    if (ring) ring.remove();
  }
  function flashBtn(id, quality) {
    var btn = meterBtn(id);
    if (!btn) return;
    btn.classList.remove('flash-perfect', 'flash-good', 'flash-late', 'flash-miss');
    void btn.offsetWidth;
    btn.classList.add('flash-' + (quality === 'expired' || quality === 'miss' ? 'miss'
      : quality === 'great' ? 'good' : quality === 'close' ? 'late' : quality));
    setTimeout(function () { btn.classList.remove('flash-perfect', 'flash-good', 'flash-late', 'flash-miss'); }, 260);
  }
  function pressAction(id, btn) {
    if (!combat) return;
    var at = performance.now() - combatStart;
    var circle = E.combatPressAction(combatState(), combat, id, at);
    if (!circle) {
      // Tocar una acción sin círculo activo no castiga: solo avisa.
      $('combat-feedback').textContent = 'Ahí no hay círculo ahora: espera a que salga uno en ' +
        E.COMBAT_ACTIONS[id].name.toLowerCase() + '.';
      $('combat-feedback').className = 'pass';
      return;
    }
    removeRing(circle);
    showFeedback(id, circle.quality, circle.gain);
    flashBtn(id, circle.quality);
    vibrate(circle.quality === 'miss' ? 60 : 25);
    sfx(circle.quality === 'perfect' ? 'perfecto' : circle.quality === 'miss' ? 'fallo' : 'golpe');
    updateMeters();
  }
  function showFeedback(id, quality, gain) {
    var fb = $('combat-feedback');
    var left = combat ? combat.circles.filter(function (c) { return c.state === 'pending'; }).length : 0;
    var tail = left ? ' · quedan ' + left + ' círculo(s)' : ' · era el último';
    var name = E.COMBAT_ACTIONS[id].name;
    if (quality === 'expired') {
      fb.textContent = 'Se cerró el círculo de ' + name.toLowerCase() + ' sin tocarlo: amenaza +1' + tail;
      fb.className = 'miss';
    } else if (quality === 'miss') {
      fb.textContent = 'Demasiado pronto, aún no sumaba: ' + name + ' · amenaza +1' + tail;
      fb.className = 'miss';
    } else {
      var m = combat.meters[id];
      fb.textContent = (quality === 'perfect' ? '¡PERFECTO! ' : quality === 'great' ? '¡Muy bien! '
          : quality === 'close' ? 'Raspando, pero suma: ' : '¡Bien! ') +
        name + ' +' + gain + ' → ' + m.value + ' (parcial ' + m.partial + ' · total ' + m.total + ')' + tail;
      fb.className = quality === 'perfect' ? 'perfect' : 'good';
    }
  }
  // Qué habría pasado en una partida real con este resultado, en lenguaje
  // claro: veredicto, escena y consecuencias, sin mecánicas crípticas.
  function combatStory(outcome) {
    var main = outcome.main, second = outcome.second;
    var scene = {
      empujon: ['Lo empujas con todo el cuerpo y el muerto cae de espaldas entre los contenedores, pataleando sobre la basura mientras tú ganas los segundos que necesitabas para salir entero.',
        'Lo apartas solo a medias, de modo que trastabilla, te araña la manga con unas uñas rotas y aun así consigues salir de su alcance tocado, pero vivo.'],
      cuerpo: ['Le plantas cara entre el hedor de su boca abierta y lo dejas en el suelo, quieto por fin, mientras tus manos siguen temblando mucho después de soltarlo.',
        'Forcejeas con él cuerpo a cuerpo y consigues zafarte de sus manos frías, pero te llevas los golpes y un susto que tardará días en irse.'],
      esquiva: ['Te apartas en el último instante y sus manos se cierran sobre el aire donde estabas. Tan cerca, que notas el roce frío de sus dedos y tardas un segundo en creerte que no te ha tocado.',
        'Esquivas lo peor, pero su hombro te roza, pierdes el equilibrio contra una pared y sales tocado, sin aliento y con el gemido pegado a la oreja.'],
      huida: ['Echas a correr calle abajo y lo dejas atrás, gruñendo a la nada entre coches abandonados. La horda todavía no sabe hacia dónde mirar, y ese no saber es todo tu botín.',
        'Corres y escapas, pero te sigue unos metros con ese paso torpe e incansable, y el corazón te golpea tan fuerte que temes que lo oiga toda la manzana.'],
      disparo: ['El disparo lo tumba antes de que te alcance y el eco rebota entre las fachadas, porque en una ciudad en silencio un tiro es una invitación para la horda.',
        'Disparas y consigues frenarlo, pero no tumbarlo, así que sales tocado mientras todo el barrio, vivo y muerto, mira hacia el lugar del ruido.'],
      objeto: ['Lo que llevabas encima hace su trabajo y deja al muerto fuera de combate el tiempo suficiente para que te alejes entero, sin mirar atrás.',
        'Lo que llevabas lo distrae apenas unos segundos, los justos para zafarte de sus manos y salir tocado, con su gemido siguiéndote calle abajo.'],
    };
    var verdict, story, real;
    if (!main) {
      verdict = '😖 Mal: te habría alcanzado.';
      story = 'Ninguna acción llegó a cuajar y el zombi se te echó encima con todo su peso muerto, sin prisa y sin dudar. Saliste como pudiste, arañado y temblando, que en esta ciudad ya es decir mucho.';
      real = 'En una partida real habrías salido con una herida seria y mucho más miedo, y la historia habría seguido por el camino malo.';
    } else if (main.level === 'total') {
      verdict = '🏆 ¡Muy bien! Acción total: ' + E.COMBAT_ACTIONS[main.id].name + '.';
      story = (scene[main.id] || scene.empujon)[0];
      real = 'En una partida real habrías salido entero, con el miedo aflojando un poco al comprobar que todavía puedes con ellos.';
    } else {
      verdict = '😐 Regular, pero sales: ' + E.COMBAT_ACTIONS[main.id].name + ' a medias.';
      story = (scene[main.id] || scene.empujon)[1];
      real = 'En una partida real habrías salido tocado y con más miedo, pero la historia seguiría por el camino bueno.';
    }
    if (second) {
      story += ' Y además, ' + E.COMBAT_ACTIONS[second.id].name.toLowerCase() +
        (second.level === 'total' ? ' te salió redondo' : ' te echó una mano') + ', de modo que la combinación de ambas acciones te salvó el pellejo.';
    }
    if (main && outcome.threat >= outcome.threatThreshold + 3) {
      real += ' Eso sí, la amenaza era alta: aun ganando habrías salido tocado del encuentro.';
    } else if (main && outcome.threat >= outcome.threatThreshold) {
      real += ' La amenaza quedó alta: en la partida real, tanto ruido y forcejeo atraerían miradas.';
    }
    var meters = outcome.ranked.map(function (r) {
      var lvl = r.level === 'total' ? '<span class="lvl-total">✅ total</span>'
        : r.level === 'parcial' ? '<span class="lvl-parcial">◐ parcial</span>'
        : '<span class="lvl-nada">✕ no llegó</span>';
      var falta = r.level === 'nada' ? ' · te faltaron ' + (r.partial - r.value) + ' para el parcial'
        : r.level === 'parcial' ? ' · te faltaron ' + (r.total - r.value) + ' para el total' : '';
      return '<li><span>' + esc(E.COMBAT_ACTIONS[r.id].name) + ' <b>' + r.value + '</b>' +
        ' <small>(parcial ' + r.partial + ' · total ' + r.total + ')' + falta + '</small></span>' + lvl + '</li>';
    }).join('');
    return '<div class="result-verdict">' + esc(verdict) + '</div>' +
      '<p style="margin:6px 0 0">' + esc(story) + '</p>' +
      '<p style="margin:6px 0 0">' + esc(real) + '</p>' +
      '<ul class="result-meters">' + meters +
      '<li><span>Amenaza enemiga <b>' + outcome.threat + '/' + outcome.threatThreshold + '</b></span>' +
      (outcome.threat >= outcome.threatThreshold
        ? '<span class="lvl-nada">⚠️ alta</span>' : '<span class="lvl-total">contenida</span>') + '</li></ul>';
  }
  function resultButtons(box, buttons) {
    var row = document.createElement('div');
    row.className = 'result-btns';
    buttons.forEach(function (cfg) {
      var b = document.createElement('button');
      b.id = cfg.id;
      b.type = 'button';
      if (cfg.secondary) b.className = 'secondary';
      b.textContent = cfg.label;
      b.onclick = cfg.onClick;
      row.appendChild(b);
    });
    box.appendChild(row);
  }
  function finishCombat() {
    cancelAnimationFrame(combatRaf);
    $('combat').classList.add('combat-done');
    var box = $('combat-result');
    if (practice) {
      var outcomeP = E.combatOutcome(combat);
      combat = null; practice = false;
      box.innerHTML = '<b>Fin de la práctica.</b> Así se habría dado este combate en una partida real:' +
        combatStory(outcomeP) +
        '<p style="margin:6px 0 0">Sin consecuencias: era solo para cogerle el ritmo.</p>';
      box.classList.remove('hidden');
      $('pulse-count').textContent = '✓ Práctica terminada';
      updateMetersAfterEnd();
      resultButtons(box, [
        { id: 'combat-repeat', label: '↻ Repetir práctica', secondary: true,
          onClick: function () { sfx('puerta'); vibrate(20); startPractice(); } },
        { id: 'combat-continue', label: 'Volver a la selección ▸',
          onClick: function () {
            $('combat').classList.add('hidden');
            $('cover').classList.remove('hidden');
          } },
      ]);
      return;
    }
    var res = E.resolveCombat(state, combat);
    var outcome = res.outcome;
    combat = null;
    save();
    var mainTxt = outcome.main
      ? E.COMBAT_ACTIONS[outcome.main.id].name + ' ' + outcome.main.level +
        (outcome.second ? ' + ' + E.COMBAT_ACTIONS[outcome.second.id].name + ' ' + outcome.second.level : '')
      : 'manda la amenaza';
    box.innerHTML = '<b>' + (outcome.result === 'victoria' ? '¡Lo consigues!' :
      outcome.result === 'parcial' ? 'Sales de esta, tocado.' : 'Te alcanza.') + '</b> ' +
      esc(mainTxt) + '. Amenaza ' + outcome.threat + '/' + outcome.threatThreshold +
      '. El registro 📜 cuenta los números círculo a círculo.';
    box.classList.remove('hidden');
    $('pulse-count').textContent = '✓ Círculos terminados';
    updateMetersAfterEnd();
    if (outcome.result === 'derrota') sfx('fallo'); else sfx('perfecto');
    resultButtons(box, [
      { id: 'combat-continue', label: 'Seguir la historia ▸',
        onClick: function () {
          $('combat').classList.add('hidden');
          if (state.finished) sfx(state.ending && ['cura','ritual','helicoptero','cerco','vehiculo','refugio','militares','fragmento'].includes(state.ending.id) ? 'amanecer' : 'muerte');
          render();
        } },
    ]);
  }
  function updateMetersAfterEnd() {
    // Los medidores finales quedan visibles junto al resultado.
    document.querySelectorAll('#meters .ring-move').forEach(function (r) { r.remove(); });
  }
  // Práctica desde la portada: mismo combate, sin partida ni consecuencias.
  function startPractice() {
    practiceState = E.newGame({
      seed: 12345, origin: 'laboratorio',
      profession: chosenProfession || 'enfermera',
      traits: chosenTraits.length === 2 ? chosenTraits.slice() : ['manos_firmes', 'piernas'],
    });
    practiceState.items.push('sarten');
    var spec = {
      enemy: 'Un zombi de práctica', pulses: 8, noisePlace: 'calle', noise: 0,
      actions: [
        { id: 'empujon', partial: 4, total: 7 },
        { id: 'cuerpo', partial: 5, total: 9 },
        { id: 'esquiva', partial: 4, total: 8 },
        { id: 'huida', partial: 4, total: 8 },
      ],
      winGoto: 'calle', partialGoto: 'calle', loseGoto: 'calle',
    };
    var c = E.createCombat(practiceState, spec, { wideWindow: settings.wideWindow, practice: true });
    if (Audio && settings.sound) Audio.start();
    startCombat(c, true);
  }

  // ---------- modales: descripción, mochila, mapa, ayuda/ajustes ----------
  var modalOnClose = null, modalReturnFocus = null;
  function openModal(title, html, opts) {
    opts = opts || {};
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = html;
    $('modal-body').className = opts.bodyClass || '';
    $('modal-body').scrollTop = 0;
    var actions = $('modal-actions'); actions.innerHTML = '';
    (opts.actions || []).forEach(function (a) {
      var b = document.createElement('button');
      b.textContent = a.label;
      b.className = 'modal-action' + (a.primary ? ' primary' : '');
      b.onclick = function () { closeModal(); if (a.onClick) a.onClick(); };
      actions.appendChild(b);
    });
    $('modal-close').textContent = opts.closeLabel || 'Cerrar';
    modalOnClose = opts.onClose || null;
    modalReturnFocus = document.activeElement;
    $('modal').classList.remove('hidden');
    // Todo el foco para el modal: el botón de cierre recibe el foco y el
    // fondo queda atenuado e inerte a la vista.
    setTimeout(function () { $('modal-close').focus(); }, 30);
  }
  function closeModal() {
    if ($('modal').classList.contains('hidden')) return;
    $('modal').classList.add('hidden');
    var cb = modalOnClose; modalOnClose = null;
    if (modalReturnFocus && modalReturnFocus.focus) modalReturnFocus.focus();
    if (cb) cb();
  }
  $('modal-close').onclick = closeModal;
  $('modal').addEventListener('click', function (ev) { if (ev.target === $('modal')) closeModal(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !$('modal').classList.contains('hidden')) closeModal();
  });
  // Párrafos de la escena: la primera frase sensorial se destaca y los
  // diálogos (guion o comillas) se marcan para que se sepa quién habla.
  function sceneParagraphs(text, lead) {
    return String(text || '').split(/\n\s*\n/).filter(Boolean).map(function (para, i) {
      var clean = para.replace(/\s+/g, ' ').trim();
      var cls = 'scene-para' + (/^[—«"]/.test(clean) ? ' dialogue' : '');
      if (lead && i === 0) {
        var m = clean.match(/^[^.!?…]+[.!?…]+[»”"]?\s*/);
        if (m && m[0].trim().length < clean.length) {
          return '<p class="' + cls + '"><strong class="scene-lead">' + esc(m[0].trim()) +
            '</strong> ' + esc(clean.slice(m[0].length).trim()) + '</p>';
        }
        return '<p class="' + cls + '"><strong class="scene-lead">' + esc(clean) + '</strong></p>';
      }
      return '<p class="' + cls + '">' + esc(clean) + '</p>';
    }).join('');
  }
  // Descripción del evento en modal: consecuencia y escena vigente en
  // primer plano, separadas; lo anterior, si se conserva, en gris y
  // plegado como «Antes», nunca mezclado con la descripción actual.
  function openSceneModal(sc) {
    var html = '<div class="scene-modal-text fs' + settings.textSize + '">';
    if (state && state.chapterSeenDay !== state.day && sc.chapter) {
      html += '<div class="chapter-card"><div class="chapter-kicker">Día ' + sc.chapter.day +
        '</div><div class="chapter-title">' + esc(sc.chapter.title) + '</div>' +
        '<p>' + esc(sc.chapter.line) + '</p></div>';
      state.chapterSeenDay = state.day;
      save();
    }
    if (sc.outcome) {
      html += '<section class="scene-block outcome"><h3>Lo que acaba de pasar</h3>' +
        sceneParagraphs(sc.outcome, false) + '</section>';
    }
    html += '<section class="scene-block now"><h3>' + esc(E.sceneHeading('Ahora',
      sc.title, sc.placeName || state.place,
      'día ' + state.day + ', ' + (sc.phase || E.phaseOf(state)))) + '</h3>' +
      sceneParagraphs(sc.text, true) + '</section>';
    if (sc.previous && sc.previous.text) {
      html += '<details class="scene-previous"><summary>' + esc(E.sceneHeading('Antes',
        sc.previous.title, sc.previous.placeName,
        sc.previous.day != null ? 'día ' + sc.previous.day : null)) +
        ' (descripción anterior)</summary><div class="scene-previous-text">' +
        sceneParagraphs(sc.previous.text, false) + '</div></details>';
    }
    html += '</div>';
    openModal(sc.title, html,
      { closeLabel: 'Seguir ▸', bodyClass: 'scene-modal' });
    $('scene-text').setAttribute('aria-expanded', 'true');
  }
  function confirmModal(title, html, confirmLabel, onConfirm) {
    openModal(title, html, {
      closeLabel: 'Cancelar',
      actions: [{ label: confirmLabel, primary: true, onClick: onConfirm }],
    });
  }

  $('btn-inv').onclick = function () {
    if (!state) return;
    var def = E.ORIGINS[state.origin];
    var cureLines = E.diary(state).thread.map(function (x) {
      return (x.done ? '☑' : '☐') + ' ' + esc(x.label);
    }).join('<br>');
    openModal('🎒 Mochila', (state.items.length
      ? state.items.map(function (id) {
          var it = def.items[id] || { name: id, desc: '' };
          return '<div class="inv-item"><b>' + esc(E.itemName(state, id)) + '</b>' + esc(E.conceal(state, it.desc)) + '</div>';
        }).join('')
      : '<p>La mochila está vacía y pesa menos que el miedo. Todo lo que metas en ella servirá para algo cuando la horda apriete, así que elige como si ya estuviera apretando.</p>') +
      (cureLines ? '<h3>Lo que buscas</h3><p>' + cureLines + '</p>' : '') +
      '<p><b>Señales que has notado:</b> ' + (state.clues.length ? esc(E.diary(state).clues.join(' · ')) : 'ninguna todavía') + '</p>');
  };
  $('btn-diary').onclick = function () {
    if (!state) return;
    var d = E.diary(state);
    var thread = d.thread.map(function (x) { return (x.done ? '☑' : '☐') + ' ' + esc(x.label); }).join('<br>');
    var routes = d.routes.length
      ? '<h3>Salidas que conoces</h3>' + d.routes.map(function (r) { return '<p>▸ ' + esc(r) + '</p>'; }).join('')
      : '';
    var enMarcha = d.enMarcha && d.enMarcha.length
      ? '<h3>En marcha</h3>' + d.enMarcha.map(function (r) { return '<p>◐ ' + esc(r) + '</p>'; }).join('')
      : '';
    var rel = d.relations.length ? d.relations.map(function (r) {
      return '<div class="rel-item"><b>' + esc(r.name) + (r.companion ? ' 🤝 te acompaña' : '') + '</b>' +
        esc(r.look) + (r.alive ? (r.infected ? ' · infectado/a' : '') : ' · murió') +
        (r.fear && r.fear !== '—' ? '<br>Le da miedo: ' + esc(r.fear) : '') +
        '<span class="trustbar"><span style="width:' + r.trust + '%"></span></span>' +
        'Confianza ' + r.trust + '/100</div>';
    }).join('') : '<p>Todavía no conoces a nadie en esta ciudad cercada. Sal a la calle y habla con la gente antes de que el pánico la vuelva irreconocible, que luego cada nombre cuesta el doble.</p>';
    var comp = d.companion
      ? '<h3>Tu acompañante</h3><p>🤝 <b>' + esc(d.companion.name) + '</b> — aporta ' + esc(d.companion.skill) +
        '. Te ha echado una mano <b>' + d.companion.helps + ' vez/veces</b>' +
        (d.companion.lastHelp ? ': ' + esc(d.companion.lastHelp) : '.') +
        '<br>Su asunto pendiente: ' + esc(d.companion.hook) + '.</p>'
      : '<h3>Tu acompañante</h3><p>Nadie, de momento, y se nota en cada esquina. La gente que te acompaña ayuda de verdad: vigila, opina, cubre en combate y tiene su propia historia, que a veces pesa más que la tuya.</p>';
    var rep = d.reputation
      ? '<h3>Reputación</h3><p>En el barrio <b>' + esc(d.reputation.vecinosLabel) + '</b>; en el cerco, <b>' +
        esc(d.reputation.militaresLabel) + '</b>. Lo que haces vuelve: a veces como favor, a veces como puerta cerrada.</p>' : '';
    var weather = d.weather ? '<h3>El día</h3><p>Hoy manda el <b>' + esc(d.weather.name) + '</b>. ' + esc(d.weather.line) + '</p>' : '';
    var bond = d.bond ? '<h3>A quién buscas</h3><p><b>' + esc(d.bond.name) + '.</b> ' + esc(d.bond.desc) + '</p>' : '';
    var rumors = d.rumors && d.rumors.length
      ? '<h3>Rumores (sin confirmar: alguno es falso)</h3>' +
        d.rumors.map(function (r) { return '<p>🗣️ ' + esc(r.text) + '</p>'; }).join('') : '';
    openModal('📓 Diario', weather + bond + comp + rep + rumors +
      '<h3>Señales que has notado (' + d.clues.length + ')</h3><p>' +
      (d.clues.length ? esc(d.clues.join(' · ')) : 'Ninguno todavía. El día 0 está lleno de señales.') + '</p>' +
      (thread ? '<h3>Qué buscas</h3><p>' + thread + '</p>' : '') + enMarcha + routes +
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
        esc(p.known ? E.placeName(state, id) : '¿?') + (p.noise >= 4 ? '<br>ruido ' + p.noise : '') + '</div>';
    }).join('');
    openModal('🗺️ Mapa de memoria', '<div class="map-grid">' + places + '</div>' +
      '<p>Garabateado por ti, a tinta y de memoria, como todo lo que importa en esta ciudad. El mapa informa; no se juega sobre él. ' +
      'Los lugares con ruido alto atraen a la horda.</p>');
  };
  function helpHtml() {
    return '<p><b>El texto manda.</b> Lee la escena y elige una de las 3-5 decisiones. ' +
      'Cada acción gasta tiempo del día (14 acciones; las largas cuestan 2). Sin reloj solo sabrás la fase: mañana, mediodía, tarde, anochecer, noche.</p>' +
      '<p><b>La gente es gente.</b> Con el dueño dentro no se registra su casa: llama, pide, negocia… o fuerza y asume el precio. ' +
      'Registrar hace ruido y agota los lugares; dar vueltas en círculo mata.</p>' +
      '<p><b>Combate de círculos.</b> Aparecen varios círculos cerrándose a la vez, cada uno en una acción, ' +
      'saliendo con poca diferencia entre ellos. Cuando un círculo entra en la zona verde ya suma puntos, ' +
      'y cuantos más cerca del centro lo toques, más suma (hasta +4): no hace falta ser ultra preciso. ' +
      'Si se cierra sin tocarlo, la amenaza crece un poco. No hace falta atenderlos todos. ' +
      'Cada medidor tiene marca parcial y total; al acabarse los círculos se resuelve la acción principal y, si da, una segunda combinada. ' +
      'Puedes practicarlo desde la portada, sin consecuencias.</p>' +
      '<p><b>Iconos, riesgo y opciones bloqueadas.</b> Si una decisión aún no se puede tomar, lleva un «?» amarillo: tócalo y te dirá qué falta, sin gritarlo en rojo todo el rato. ' +
      'Y si hay más opciones de las que caben, la lista se desplaza con el dedo: el aviso rojo de abajo te dice que sigue. ' +
      'Las opciones ligadas a un objeto o paso que ya conoces llevan icono, ' +
      'para que se entienda el motivo. Y el riesgo de encuentro se marca con zombis: 🧟 probabilidad baja, 🧟🧟 media, 🧟🧟🧟 casi seguro. ' +
      'Con buena percepción la estimación es exacta; sin ella lleva «?» y puede irse un nivel. El ruido, la noche y el día que sea lo mueven.</p>' +
      '<p><b>Compañía.</b> Quien te acompaña ayuda de verdad: vigila mientras registras, te respalda al negociar, cubre en combate, ' +
      'hace guardia de noche y tiene un asunto personal que, llegado el momento, te pedirá resolver. El diario 📓 cuenta en qué te está ayudando.</p>' +
      '<p><b>Cada partida, otro reparto.</b> Los personajes cambian de nombre y a veces de oficio: la farmacéutica puede ser veterinaria, dentista o tendera, ' +
      'con su local y sus manías. La historia se adapta; la memoria, también.</p>' +
      '<p><b>Siete días.</b> Desenlace al amanecer del octavo, o antes si completas una salida. Nadie te contará de qué va esto: lo descubrirás por las señales, la gente y lo que encuentres. Cada partida reparte las salidas de otra manera —alguien tarda en aparecer, un evento no ocurre, una pieza está rota—, así que conocer un camino no garantiza que esta vez esté abierto. Puedes perder una salida por no conseguir lo que pedía, y aun así terminar de la manera que puedas: el diario 📓 guarda solo lo que tu personaje sabe.</p>' +
      '<p><b>Texto del evento.</b> Al llegar a cada escena, la descripción se abre en grande, delante de todo, para leerla con calma: ' +
      'primero lo que acaba de pasar y después dónde estás ahora, sin mezclar la descripción anterior, que queda plegada en gris como «Antes». ' +
      'Al cerrarla queda una franja resumen bajo la viñeta; tócala para volver a leerla en grande. El registro 📜 guarda los números.</p>' +
      '<div class="set-row"><b>Tamaño de texto:</b>' +
      [0, 1, 2].map(function (v) {
        return '<button data-set="textSize" data-val="' + v + '" class="' +
          (settings.textSize === v ? 'sel' : '') + '">' + ['Pequeño', 'Normal', 'Grande'][v] + '</button>';
      }).join('') + '</div>' +
      '<div class="set-row"><b>Ventana de ritmo:</b>' +
      '<button data-set="wideWindow" data-val="0" class="' + (!settings.wideWindow ? 'sel' : '') + '">Normal</button>' +
      '<button data-set="wideWindow" data-val="1" class="' + (settings.wideWindow ? 'sel' : '') + '">Amplia</button></div>' +
      '<div class="set-row"><b>Sonido:</b>' +
      '<button data-set="sound" data-val="1" class="' + (settings.sound ? 'sel' : '') + '">Sí</button>' +
      '<button data-set="sound" data-val="0" class="' + (!settings.sound ? 'sel' : '') + '">No</button></div>' +
      '<div class="set-row"><b>Vibración:</b>' +
      '<button data-set="vibrate" data-val="1" class="' + (settings.vibrate ? 'sel' : '') + '">Sí</button>' +
      '<button data-set="vibrate" data-val="0" class="' + (!settings.vibrate ? 'sel' : '') + '">No</button></div>' +
      '<p>Al terminar, sea como sea, podrás <b>copiar el log de la partida</b> para pegarlo y revisarlo: el resumido cabe en un mensaje y el crudo lo guarda todo. Si algo te chirría, ese log es la mejor forma de contármelo.</p>' +
      '<p>Lo que no sabes todavía no aparece en ningún sitio: ni en las opciones, ni en el diario, ni aquí.</p>';
  }
  function bindSettings() {
    $('modal-body').querySelectorAll('[data-set]').forEach(function (b) {
      b.onclick = function () {
        settings[b.dataset.set] = b.dataset.set === 'textSize'
          ? parseInt(b.dataset.val, 10) : b.dataset.val === '1';
        try { localStorage.setItem('qv4-settings', JSON.stringify(settings)); } catch (e) {}
        if (Audio) Audio.setMuted(!settings.sound);
        $('btn-sound').textContent = settings.sound ? '🔊' : '🔇';
        openModal('Cómo se juega y ajustes', helpHtml()); bindSettings();
      };
    });
  }
  $('btn-help').onclick = function () { openModal('Cómo se juega y ajustes', helpHtml()); bindSettings(); };
  $('btn-cover-help').onclick = function () { openModal('Cómo se juega y ajustes', helpHtml()); bindSettings(); };
  $('btn-sound').onclick = function () {
    settings.sound = !settings.sound;
    try { localStorage.setItem('qv4-settings', JSON.stringify(settings)); } catch (e) {}
    if (Audio) Audio.setMuted(!settings.sound);
    $('btn-sound').textContent = settings.sound ? '🔊' : '🔇';
    if (settings.sound) sfx('recoger');
  };
  if (Audio) Audio.setMuted(!settings.sound);
  $('btn-sound').textContent = settings.sound ? '🔊' : '🔇';
  $('btn-practice').onclick = function () { sfx('puerta'); vibrate(20); startPractice(); };
  $('btn-endings').onclick = function () {
    var list = [];
    try { list = JSON.parse(localStorage.getItem('qv4-endings') || '[]'); } catch (e) {}
    var originName = { laboratorio: 'Laboratorio', meteorito: 'Meteorito', grimorio: 'Grimorio' };
    openModal('🏁 Finales descubiertos', list.length
      ? '<p>Has llegado a <b>' + list.length + ' desenlace(s)</b>. Cada origen esconde los suyos: rejugar es la única forma de verlos todos.</p>' +
        list.slice().reverse().map(function (x) {
          return '<div class="inv-item"><b>' + esc(x.title) + '</b>' +
            esc(originName[x.origin] || x.origin) + ' · día ' + x.day + ' · ' + esc(x.date || '') + '</div>';
        }).join('')
      : '<p>Todavía no has descubierto ningún final. Sobrevive a los siete días —o no lo hagas— y tu primer desenlace quedará guardado aquí, esperándote en las próximas partidas como una deuda.</p>');
  };

  // ---------- arranque ----------
  function beginNewGame() {
    sfx('puerta'); vibrate(30);
    startGame(E.newGame({
      seed: Math.floor(Math.random() * 1e9) + 1,
      profession: chosenProfession, traits: chosenTraits.slice(), bond: chosenBond,
    }));
  }
  $('btn-play').onclick = function () {
    if (!chosenProfession || chosenTraits.length !== 2) return;
    var existing = loadSave();
    if (existing && !existing.finished) {
      confirmModal('¿Empezar otra partida?',
        '<p>Hay una partida en curso (día ' + existing.day + '). Empezar otra la sustituye y esa historia se pierde.</p>',
        'Sí, empezar de nuevo', beginNewGame);
      return;
    }
    beginNewGame();
  };
  try {
    var lastLog = localStorage.getItem('qv4-last-log');
    var lastSummary = localStorage.getItem('qv4-last-log-summary');
    if (lastSummary && $('btn-last-log-summary')) {
      $('btn-last-log-summary').classList.remove('hidden');
      $('btn-last-log-summary').onclick = function () {
        var text = localStorage.getItem('qv4-last-log-summary') || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            $('btn-last-log-summary').textContent = '🧾 Log resumido copiado ✓';
          }).catch(function () {
            openModal('Log resumido de la última partida',
              '<p>Selecciona el texto y cópialo a mano:</p>' +
              '<textarea class="export-log-text" readonly>' + esc(text) + '</textarea>');
          });
        } else {
          openModal('Log resumido de la última partida',
            '<p>Selecciona el texto y cópialo a mano:</p>' +
            '<textarea class="export-log-text" readonly>' + esc(text) + '</textarea>');
        }
      };
    }
    if (lastLog) {
      $('btn-last-log').classList.remove('hidden');
      $('btn-last-log').onclick = function () {
        var text = localStorage.getItem('qv4-last-log') || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            $('btn-last-log').textContent = '📋 Log copiado ✓';
          }).catch(function () {
            openModal('Log de la última partida',
              '<p>Selecciona el texto y cópialo a mano:</p>' +
              '<textarea class="export-log-text" readonly>' + esc(text) + '</textarea>');
          });
        } else {
          openModal('Log de la última partida',
            '<p>Selecciona el texto y cópialo a mano:</p>' +
            '<textarea class="export-log-text" readonly>' + esc(text) + '</textarea>');
        }
      };
    }
  } catch (e) {}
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
