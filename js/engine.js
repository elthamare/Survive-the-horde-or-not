// ¡Que vienen! 4.0 — motor narrativo (elige tu propia aventura).
// Genérico por origen: el contenido (escenas como datos, NPC, lugares,
// finales) vive en js/content-*.js y se registra en ORIGINS. Añadir
// meteorito o grimorio = añadir otro archivo de contenido, sin tocar esto.
(function (root) {
  'use strict';

  var ORIGINS = {};
  function registerOrigin(def) { ORIGINS[def.id] = def; return def; }
  function originDef(state) { return ORIGINS[state.origin]; }

  // RNG determinista por semilla (mulberry32) guardado en el estado.
  function rngNext(state) {
    state.rng = (state.rng + 0x6D2B79F5) >>> 0;
    var t = state.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function pick(state, arr) { return arr[Math.floor(rngNext(state) * arr.length)]; }

  var PHASES = ['mañana', 'mediodía', 'tarde', 'anochecer', 'noche'];
  function phaseOf(state) {
    var spent = state.actionsPerDay - state.actionsLeft;
    var f = state.actionsPerDay ? spent / state.actionsPerDay : 1;
    if (f < 0.22) return 'mañana';
    if (f < 0.45) return 'mediodía';
    if (f < 0.68) return 'tarde';
    if (f < 0.88) return 'anochecer';
    return 'noche';
  }
  // Hora exacta solo con reloj (o si la escena la muestra: flag horaVista).
  function clockText(state) {
    if (!state.items.includes('reloj') && !state.flags.horaVista) return null;
    var spent = state.actionsPerDay - state.actionsLeft;
    var mins = 7 * 60 + Math.round(spent * (15 * 60 / state.actionsPerDay));
    var h = Math.floor(mins / 60) % 24, m = mins % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  var PROFESSIONS = {
    enfermera: { name: 'Enfermera', desc: 'Sabes estabilizar, curar y leer un parte médico. La gente herida te cree antes.', tags: ['medicina', 'calma'] },
    repartidor: { name: 'Repartidor', desc: 'Conoces cada callejuela y cada portal. Moverte por la ciudad te cuesta menos y huir, también.', tags: ['barrio', 'huida'] },
    mecanico: { name: 'Mecánico', desc: 'Manos de taller: forzar, barricar y apañar máquinas es lo tuyo.', tags: ['manitas', 'fuerza'] },
    profesora: { name: 'Profesora', desc: 'Sabes hablar a una sala en pánico y que te escuchen. Persuades y calmas.', tags: ['persuasion', 'calma'] },
  };
  var TRAITS = {
    negociadora: { name: 'Buena negociadora', desc: '+12 a persuasión.', tags: ['persuasion'] },
    manos_firmes: { name: 'Manos firmes', desc: 'Ventana de ritmo más ancha y +1 a cuerpo a cuerpo.', tags: ['ritmo', 'fuerza'] },
    oido_fino: { name: 'Oído fino', desc: 'Oyes indicios y peligros antes que nadie.', tags: ['percepcion'] },
    conoce_barrio: { name: 'Conoce el barrio', desc: 'Sabes dónde mirar y a quién evitar. Menos ruido al registrar.', tags: ['barrio', 'percepcion'] },
    sangre_fria: { name: 'Sangre fría', desc: 'El miedo sube la mitad y baja el doble al descansar.', tags: ['calma'] },
    piernas: { name: 'Piernas de corredor', desc: '+2 a huida y esquiva en combate.', tags: ['huida'] },
  };
  function hasTag(state, tag) {
    var p = PROFESSIONS[state.profession];
    if (p && p.tags.includes(tag)) return true;
    return state.traits.some(function (t) { return TRAITS[t] && TRAITS[t].tags.includes(tag); });
  }

  function newGame(opts) {
    opts = opts || {};
    // Origen aleatorio y secreto si no se fuerza (tests): se deduce de la semilla.
    var origin = opts.origin || Object.keys(ORIGINS)[Math.abs(opts.seed || 1) % Object.keys(ORIGINS).length];
    var def = ORIGINS[origin];
    if (!def) throw new Error('Origen no registrado: ' + origin);
    var profession = opts.profession || 'repartidor';
    var traits = (opts.traits || []).slice(0, 2);
    if (!PROFESSIONS[profession]) throw new Error('Profesión desconocida');
    if (traits.length !== 2 || traits[0] === traits[1] ||
        traits.some(function (t) { return !TRAITS[t]; })) {
      throw new Error('Elige exactamente dos rasgos distintos');
    }
    var state = {
      v: 4, origin: origin, seed: opts.seed || 1, rng: (opts.seed || 1) >>> 0,
      profession: profession, traits: traits,
      day: 0, actionsPerDay: 14, actionsLeft: 14,
      health: 100, fear: 10, tired: 15,
      items: [], flags: {}, clues: [], log: [],
      npcs: {}, places: {}, clocks: { infeccion: 0, cerco: 0, horda: 0 },
      companion: null, place: def.startPlace, sceneId: def.startScene, outcome: null, pendingOutcome: null, prevOutcome: null,
      returnTo: null, ending: null, dead: false, finished: false,
      stats: { ayudaste: [], robaste: [], promesas: [], combates: 0, escenas: 0, decisiones: [] }, sinceCombat: 0,
      cure: { verdad: false, muestra: false, cuaderno: false, cientifica: false, alternativa: false, laboratorio: false, sintetizada: false },
      beatsDone: {}, nightPending: false,
    };
    Object.keys(def.npcs).forEach(function (id) {
      var n = def.npcs[id];
      state.npcs[id] = { trust: n.trust0 || 40, stage: 0, alive: true, met: false, infected: !!n.infected0, companion: false };
    });
    Object.keys(def.places).forEach(function (id) {
      state.places[id] = { visits: 0, noise: 0, looted: 0, known: !!def.places[id].known0, danger: 0 };
    });
    addLog(state, 'info', 'Día 0. Origen desconocido. Profesión: ' + PROFESSIONS[profession].name +
      '; rasgos: ' + traits.map(function (t) { return TRAITS[t].name; }).join(', ') + '.');
    enterScene(state, state.sceneId, true);
    return state;
  }

  function addLog(state, type, text) {
    state.log.push({ type: type, text: text, day: state.day, phase: phaseOf(state) });
    if (state.log.length > 220) state.log.splice(0, state.log.length - 220);
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function applyEffect(state, ef) {
    if (!ef) return;
    var k = ef[0];
    if (k === 'flag') state.flags[ef[1]] = ef.length > 2 ? ef[2] : true;
    else if (k === 'item') { if (!state.items.includes(ef[1])) { state.items.push(ef[1]); addLog(state, 'info', 'A la mochila: ' + itemName(state, ef[1]) + '.'); } }
    else if (k === 'removeItem') state.items = state.items.filter(function (i) { return i !== ef[1]; });
    else if (k === 'trust') { var n = state.npcs[ef[1]]; if (n) { n.trust = clamp(n.trust + ef[2], 0, 100); addLog(state, 'mech', 'Confianza de ' + npcName(state, ef[1]) + ' ' + (ef[2] >= 0 ? '+' : '') + ef[2] + ' → ' + n.trust + '.'); } }
    else if (k === 'fear') { var d = ef[1] > 0 && hasTag(state, 'calma') && state.traits.includes('sangre_fria') ? Math.ceil(ef[1] / 2) : ef[1]; state.fear = clamp(state.fear + d, 0, 100); addLog(state, 'mech', 'Miedo ' + (d >= 0 ? '+' : '') + d + ' → ' + state.fear + (d !== ef[1] ? ' (sangre fría: era +' + ef[1] + ')' : '') + '.'); }
    else if (k === 'health') { state.health = clamp(state.health + ef[1], 0, 100); addLog(state, ef[1] < 0 ? 'danger' : 'mech', 'Salud ' + (ef[1] >= 0 ? '+' : '') + ef[1] + ' → ' + state.health + '.'); if (state.health <= 0) die(state, ef[2] || 'Las heridas te vencieron.'); }
    else if (k === 'tired') { state.tired = clamp(state.tired + ef[1], 0, 100); addLog(state, 'mech', 'Cansancio ' + (ef[1] >= 0 ? '+' : '') + ef[1] + ' → ' + state.tired + '.'); }
    else if (k === 'noise') { var p = state.places[ef[1]]; if (p) { p.noise += ef[2]; addLog(state, 'mech', 'Ruido en ' + placeName(state, ef[1]) + ': +' + ef[2] + ' → ' + p.noise + '. La horda derivará hacia allí.'); } }
    else if (k === 'clock') { state.clocks[ef[1]] = (state.clocks[ef[1]] || 0) + ef[2]; addLog(state, 'mech', 'Reloj «' + ef[1] + '» +' + ef[2] + ' → ' + state.clocks[ef[1]] + '.'); }
    else if (k === 'clue') { if (!state.clues.includes(ef[1])) { state.clues.push(ef[1]); addLog(state, 'info', 'Indicio del origen registrado: ' + ef[1] + ' (' + state.clues.length + ' en total).'); } }
    else if (k === 'npcStage') { if (state.npcs[ef[1]]) state.npcs[ef[1]].stage = ef[2]; }
    else if (k === 'npcAlive') { if (state.npcs[ef[1]]) { state.npcs[ef[1]].alive = !!ef[2]; if (!ef[2]) addLog(state, 'danger', npcName(state, ef[1]) + ' ha muerto. Su hilo no desaparece: cambia.'); } }
    else if (k === 'npcInfected') { if (state.npcs[ef[1]]) state.npcs[ef[1]].infected = !!ef[2]; }
    else if (k === 'met') { if (state.npcs[ef[1]]) state.npcs[ef[1]].met = true; }
    else if (k === 'companion') setCompanion(state, ef[1]);
    else if (k === 'cure') { state.cure[ef[1]] = ef.length > 2 ? ef[2] : true;
      var th = (originDef(state).thread || []).find(function (x) { return x[0] === ef[1]; });
      addLog(state, 'mech', 'Hilo principal: «' + (th ? th[1] : ef[1]) + '» conseguido.'); }
    else if (k === 'stat') { var arr = state.stats[ef[1]]; if (Array.isArray(arr) && !arr.includes(ef[2])) arr.push(ef[2]); }
    else if (k === 'log') addLog(state, ef[1], ef[2]);
    else if (k === 'place') { state.place = ef[1]; if (state.places[ef[1]]) state.places[ef[1]].known = true; }
    else if (k === 'loot') { var lp = state.places[ef[1]]; if (lp) { lp.looted++; addLog(state, 'mech', 'Registro nº ' + lp.looted + ' en ' + placeName(state, ef[1]) + ': ' + (lp.looted >= 3 ? 'ya no queda casi nada útil.' : 'cada vez queda menos.')); } }
    else if (k === 'sleep') sleep(state, ef[1]);
    else if (k === 'actions') { state.actionsLeft += ef[1]; addLog(state, 'mech', 'Acciones +' + ef[1] + ' → quedan ' + state.actionsLeft + ' (robadas a la noche).'); }
    else if (k === 'finish') finish(state, ef[1]);
  }
  function applyEffects(state, list) { (list || []).forEach(function (ef) { applyEffect(state, ef); }); }

  function setCompanion(state, npcId) {
    if (state.companion && state.companion !== npcId) {
      addLog(state, 'info', npcName(state, state.companion) + ' deja de acompañarte: solo cabe una persona a tu lado.');
      if (state.npcs[state.companion]) state.npcs[state.companion].companion = false;
    }
    state.companion = npcId || null;
    if (npcId && state.npcs[npcId]) {
      state.npcs[npcId].companion = true; state.npcs[npcId].met = true;
      addLog(state, 'info', npcName(state, npcId) + ' te acompaña ahora. Tiene opinión propia y puede aportar opciones.');
    }
  }

  function npcName(state, id) { var d = originDef(state).npcs[id]; return d ? d.name : id; }
  function placeName(state, id) { var d = originDef(state).places[id]; return d ? d.name : id; }
  function itemName(state, id) { var d = (originDef(state).items || {})[id]; return d ? d.name : id; }

  function sceneDef(state, id) {
    var def = originDef(state);
    var sc = def.scenes[id];
    if (!sc) throw new Error('Escena desconocida: ' + id);
    return sc;
  }
  function enterScene(state, id, silent) {
    state.sceneId = id;
    var sc = sceneDef(state, id);
    if (sc.place) {
      state.place = sc.place;
      var p = state.places[sc.place];
      if (p) { p.visits++; p.known = true; }
    }
    state.stats.escenas++;
    if (sc.onEnter) applyEffects(state, typeof sc.onEnter === 'function' ? sc.onEnter(state) : sc.onEnter);
    if (!silent) addLog(state, 'narr', '— ' + (typeof sc.title === 'function' ? sc.title(state) : sc.title) + ' (día ' + state.day + ', ' + phaseOf(state) + ')');
  }

  // Render de la escena actual: texto, arte y opciones visibles (3-5).
  function currentScene(state) {
    var sc = sceneDef(state, state.sceneId);
    var text = typeof sc.text === 'function' ? sc.text(state) : sc.text;
    // La consecuencia de la última decisión se lee en la escena, no solo en el log.
    if (state.outcome) text = state.outcome + '\n\n' + text;
    var opts = (typeof sc.options === 'function' ? sc.options(state) : sc.options) || [];
    opts = opts.filter(function (o) { return !o.if || o.if(state); });
    var art = typeof sc.art === 'function' ? sc.art(state) : (sc.art || {});
    return {
      id: state.sceneId,
      title: typeof sc.title === 'function' ? sc.title(state) : sc.title,
      text: text, outcome: state.outcome || null,
      art: Object.assign({ place: sc.place || state.place, priority: 'estancia', actors: [], ono: null, bubble: null }, art),
      options: opts.map(function (o, i) {
        return { index: i, id: o.id || ('opt' + i), label: o.label, cost: optionCost(state, o), hint: o.hint || null };
      }),
      _raw: opts,
    };
  }
  function optionCost(state, o) {
    var c = o.cost == null ? 1 : o.cost;
    if (o.move && hasTag(state, 'barrio') && state.profession === 'repartidor' && c > 1) c -= 1;
    return c;
  }

  // Persuasión y chequeos sociales con números en el log.
  function runCheck(state, check) {
    var parts = [], total = check.base || 0;
    parts.push('base ' + total);
    if (check.npc && state.npcs[check.npc]) {
      var tr = state.npcs[check.npc].trust;
      var tv = Math.round((tr - 40) / 2);
      total += tv; parts.push('confianza ' + tr + ' (' + (tv >= 0 ? '+' : '') + tv + ')');
    }
    (check.bonuses || []).forEach(function (b) {
      var applies = b.flag ? !!state.flags[b.flag] : b.tag ? hasTag(state, b.tag) : b.item ? state.items.includes(b.item) : true;
      if (applies) { total += b.value; parts.push(b.label + ' +' + b.value); }
    });
    if (state.fear >= 60) { total -= 8; parts.push('miedo alto −8'); }
    var ok = total >= check.threshold;
    addLog(state, 'mech', (check.label || 'Persuasión') + (ok ? ' éxito' : ' fallida') + ': ' +
      parts.join(' + ').replace(/\+ -/g, '− ') + ' = ' + total + (ok ? ' ≥ ' : ' < ') +
      'umbral ' + check.threshold + (ok ? ' (por ' + (total - check.threshold) + ').' : ' (faltaron ' + (check.threshold - total) + ').'));
    return ok;
  }

  // Director: cartas de escena que interceptan según banderas/relojes/día.
  // Esquema «por lo tanto» (consecuencia) o «pero» (complicación).
  function directorIntercept(state) {
    if (state.finished || state.dead) return null;
    var def = originDef(state);
    var cards = def.director || [];
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.once && state.beatsDone[c.id]) continue;
      if (c.when && c.when(state)) {
        state.beatsDone[c.id] = true;
        addLog(state, 'mech', 'Director (' + (c.kind === 'pero' ? 'pero…' : 'por lo tanto…') + '): ' + c.why);
        return c.scene;
      }
    }
    return null;
  }

  function advanceTime(state, cost) {
    state.actionsLeft = Math.max(0, state.actionsLeft - cost);
    state.tired = clamp(state.tired + cost * 3, 0, 100);
    state.clocks.infeccion += cost;
    state.sinceCombat = (state.sinceCombat || 0) + cost;
    if (state.day >= 2) state.clocks.cerco += cost;
    if (state.actionsLeft <= 0 && !state.finished) state.nightPending = true;
    addLog(state, 'mech', 'Tiempo: −' + cost + ' acción(es); quedan ' + state.actionsLeft + ' hoy. Fase: ' + phaseOf(state) +
      (clockText(state) ? ' (' + clockText(state) + ')' : ' (sin reloj: hora exacta desconocida)') + '.');
  }

  // Consecuencia visible: líneas narrativas/info/peligro que la decisión
  // añadió al log, para mostrarlas al principio del texto de escena.
  function outcomeLines(state, beforeSet) {
    return state.log.filter(function (e) {
      return !beforeSet.has(e) && ['narr', 'info', 'danger'].includes(e.type) &&
        !/^▸/.test(e.text) && !/^—/.test(e.text) && !/^Combate:/.test(e.text) &&
        !/^Salud [+-]/.test(e.text) && !/^Desenlace:/.test(e.text) && !/^Mueres el día/.test(e.text);
    }).map(function (e) { return e.text; });
  }
  function outcomeFallback(opt) {
    var id = opt.id || '';
    if (id.indexOf('registrar_') === 0) return 'Registras a fondo. Lo útil que queda ya lo llevas o no compensa el ruido de seguir revolviendo; cada registro deja el sitio más vacío y más oído.';
    if (id === 'descansar') return 'Descansas un rato. El cuerpo afloja, el miedo baja un poco y la ciudad sigue moviéndose sin ti.';
    if (id.indexOf('barricar') === 0) return 'Barricas la puerta. El martilleo se oye en todo el bloque, pero dormir detrás de tablones es otra cosa.';
    if (id.indexOf('observar') === 0) return 'Observas con calma. Nada nuevo que no supieras ya, pero confirmarlo también es información.';
    return 'Lo haces. A simple vista nada cambia, pero el tiempo ha pasado y eso también es una consecuencia.';
  }
  function setOutcome(state, beforeSet, fallback, extraLines) {
    var lines = (extraLines || []).concat(outcomeLines(state, beforeSet));
    state.outcome = lines.length ? lines.join('\n\n') : (fallback || null);
    // Repetir la misma decisión no debe dejar el texto idéntico:
    // se nota que el tiempo ha pasado otra vez.
    if (state.outcome && state.outcome === state.prevOutcome && !state.finished) {
      state.outcome += '\n\nOtra vez. El día sigue corriendo: quedan ' +
        state.actionsLeft + ' acciones (' + phaseOf(state) + ').';
    }
  }

  // Elegir una opción de la escena actual. Devuelve {scene} o {combat}.
  function choose(state, optionIndex) {
    if (state.finished) throw new Error('La partida ya terminó');
    var cur = currentScene(state);
    var opt = cur._raw[optionIndex];
    if (!opt) throw new Error('Opción inválida');
    var cost = optionCost(state, opt);
    var beforeSceneId = state.sceneId;
    var beforeSet = new Set(state.log);
    state.prevOutcome = state.outcome;
    state.outcome = null; state.pendingOutcome = null;
    addLog(state, 'narr', '▸ ' + opt.label);
    if (!state.stats.decisiones) state.stats.decisiones = [];
    state.stats.decisiones.push({ day: state.day, label: opt.label });
    var goto = opt.goto;
    if (opt.check) {
      var ok = runCheck(state, opt.check);
      applyEffects(state, ok ? opt.check.successEffects : opt.check.failEffects);
      goto = ok ? opt.check.successGoto : opt.check.failGoto;
    }
    applyEffects(state, opt.effects);
    if (state.dead) { setOutcome(state, beforeSet, null); return { scene: currentScene(state) }; }
    advanceTime(state, cost);
    if (opt.combat) {
      var combat = createCombat(state, opt.combat);
      state.pendingCombat = { spec: opt.combat, returnGoto: goto };
      state.pendingOutcome = outcomeLines(state, beforeSet);
      return { combat: combat };
    }
    var moved = moveTo(state, goto);
    // Si la escena no cambia (o cambia pero hubo consecuencia narrada),
    // la consecuencia encabeza el texto; si te mueves sin más, la nueva
    // escena ya es la consecuencia.
    setOutcome(state, beforeSet,
      state.sceneId === beforeSceneId ? outcomeFallback(opt) : null);
    return { scene: currentScene(state) };
  }

  function moveTo(state, goto) {
    if (state.finished || state.dead) return { scene: currentScene(state) };
    if (goto === '__return__') return returnFromBeat(state, state.place);
    if (state.day >= 5 && ['amanecer_final', 'sintesis', 'final_cura', 'final'].indexOf(goto) < 0) { enterScene(state, 'amanecer_final'); return { scene: currentScene(state) }; }
    // La noche manda: si se acabaron las acciones, escena de dormir.
    if (state.nightPending && goto !== 'noche' && state.day < 5) {
      state.returnTo = goto || state.sceneId;
      state.nightPending = false;
      enterScene(state, 'noche');
      return { scene: currentScene(state) };
    }
    var def = originDef(state);
    if (state.day >= 1 && state.day < 5 && (state.sinceCombat || 0) >= 12 &&
        def.scenes.encuentro && goto !== 'encuentro' && goto !== 'noche' &&
        ['amanecer_final', 'sintesis', 'final_cura', 'final'].indexOf(goto) < 0) {
      state.returnTo = goto || state.sceneId;
      state.sinceCombat = 0; // huir también cuenta: sin bucle de encuentros
      addLog(state, 'danger', 'La calle lleva demasiado rato en silencio. Algo te ha olido: combate.');
      enterScene(state, 'encuentro');
      return { scene: currentScene(state) };
    }
    var beat = directorIntercept(state);
    if (beat && beat !== goto) {
      state.returnTo = goto || state.sceneId;
      enterScene(state, beat);
      return { scene: currentScene(state) };
    }
    enterScene(state, goto || state.sceneId);
    return { scene: currentScene(state) };
  }
  // Salida de una escena interceptada / nocturna: vuelve a donde ibas.
  function returnFromBeat(state, fallback) {
    var dest = state.returnTo || fallback;
    state.returnTo = null;
    return moveTo(state, dest);
  }

  function sleep(state, quality) {
    // quality: 'seguro' | 'regular' | 'intemperie'
    var fearDelta = quality === 'seguro' ? -18 : quality === 'regular' ? -8 : 8;
    if (state.traits.includes('sangre_fria') && fearDelta < 0) fearDelta *= 2;
    state.fear = clamp(state.fear + fearDelta, 0, 100);
    state.tired = clamp(state.tired - (quality === 'seguro' ? 70 : quality === 'regular' ? 50 : 30), 0, 100);
    if (quality !== 'intemperie') state.health = clamp(state.health + 6, 0, 100);
    state.day += 1;
    state.actionsLeft = state.actionsPerDay;
    state.flags.horaVista = false;
    // El ruido se enfría un poco; la infección, no.
    Object.keys(state.places).forEach(function (id) { state.places[id].noise = Math.max(0, state.places[id].noise - 2); });
    addLog(state, 'mech', 'Duermes (' + quality + '): miedo ' + (fearDelta >= 0 ? '+' : '') + fearDelta +
      ' → ' + state.fear + ', cansancio → ' + state.tired + '. Amanece el día ' + state.day + '.');
  }

  // ---- Combate por ritmo con medidores ----
  var COMBAT_ACTIONS = {
    disparo: { name: 'Disparo', ono: '¡PUM!' },
    empujon: { name: 'Empujón', ono: '¡ZAS!' },
    cuerpo: { name: 'Cuerpo a cuerpo', ono: '¡CRAC!' },
    esquiva: { name: 'Esquiva', ono: '¡FIIU!' },
    huida: { name: 'Huida', ono: '¡A CORRER!' },
    objeto: { name: 'Usar objeto', ono: '¡AHÍ VA!' },
  };
  function createCombat(state, spec) {
    var meters = {};
    spec.actions.forEach(function (a) {
      var perHit = a.perHit || 2, perPerfect = a.perPerfect || 3;
      var notes = [];
      if (a.id === 'cuerpo' && state.items.includes('sarten')) { perHit += 1; notes.push('sartén +1/pulso'); }
      if (a.id === 'cuerpo' && hasTag(state, 'fuerza')) { perHit += 1; notes.push('fuerza +1/pulso'); }
      if ((a.id === 'huida' || a.id === 'esquiva') && hasTag(state, 'huida')) { perHit += 1; notes.push('piernas/barrio +1/pulso'); }
      if (a.id === 'disparo' && hasTag(state, 'ritmo')) { perPerfect += 1; notes.push('manos firmes: perfecto +1'); }
      if (state.companion && (a.id === 'esquiva' || a.id === 'huida')) { perHit += 1; notes.push('acompañante cubre +1/pulso'); }
      meters[a.id] = { value: 0, partial: a.partial, total: a.total, perHit: perHit, perPerfect: perPerfect, notes: notes };
    });
    var threatThreshold = spec.threatThreshold || 6;
    if (state.fear >= 60) threatThreshold -= 1;
    var combat = {
      enemy: spec.enemy, pulses: spec.pulses, pulse: 0,
      meters: meters, threat: 0, threatThreshold: threatThreshold,
      spec: spec, history: [],
    };
    state.stats.combates++;
    state.sinceCombat = 0;
    addLog(state, 'danger', 'Combate: ' + spec.enemy + ' — ' + spec.pulses + ' pulsos de ritmo. Medidores: ' +
      spec.actions.map(function (a) {
        var m = meters[a.id];
        return COMBAT_ACTIONS[a.id].name + ' parcial ' + m.partial + '/total ' + m.total +
          ' (+' + m.perHit + ' acierto, +' + m.perPerfect + ' perfecto' + (m.notes.length ? '; ' + m.notes.join(', ') : '') + ')';
      }).join(' · ') + '. Amenaza enemiga: umbral ' + threatThreshold + '. Miedo ' + state.fear + '.');
    return combat;
  }
  // quality: 'perfect' | 'good' | 'miss' | 'pass'
  function combatPulse(state, combat, actionId, quality) {
    if (combat.pulse >= combat.pulses) throw new Error('Combate ya resuelto');
    combat.pulse++;
    var line = 'Pulso ' + combat.pulse + '/' + combat.pulses + ': ';
    if (!actionId || quality === 'pass') {
      combat.threat += 1;
      line += 'dejas pasar. Amenaza +1 → ' + combat.threat + '.';
    } else if (quality === 'miss') {
      combat.threat += 2;
      state.fear = clamp(state.fear + 4, 0, 100);
      line += COMBAT_ACTIONS[actionId].name + ' a destiempo. Amenaza +2 → ' + combat.threat + ', miedo +4 → ' + state.fear + '.';
    } else {
      var m = combat.meters[actionId];
      var gain = quality === 'perfect' ? m.perPerfect : m.perHit;
      m.value += gain;
      line += COMBAT_ACTIONS[actionId].name + ' ' + (quality === 'perfect' ? '¡perfecto!' : 'acierto') +
        ' +' + gain + ' → ' + m.value + ' (parcial ' + m.partial + ', total ' + m.total + ').';
    }
    combat.lastFeedback = { action: actionId, quality: quality, line: line,
      gain: actionId && quality !== 'miss' && quality !== 'pass' ? combat.meters[actionId].value : null };
    combat.history.push(line);
    addLog(state, 'mech', line);
    return combat;
  }
  function resolveCombat(state, combat) {
    var beforeSet = new Set(state.log);
    var pending = state.pendingOutcome || [];
    state.pendingOutcome = null;
    while (combat.pulse < combat.pulses) combatPulse(state, combat, null, 'pass');
    var ranked = Object.keys(combat.meters).map(function (id) {
      var m = combat.meters[id];
      return { id: id, value: m.value, partial: m.partial, total: m.total,
        level: m.value >= m.total ? 'total' : m.value >= m.partial ? 'parcial' : 'nada' };
    }).sort(function (a, b) { return (b.value - b.partial) - (a.value - a.partial); });
    var main = ranked.find(function (r) { return r.level !== 'nada'; }) || null;
    var second = ranked.find(function (r) { return main && r.id !== main.id && r.level !== 'nada'; }) || null;
    var threatWins = !main || combat.threat >= combat.threatThreshold + 3;
    var outcome = {
      main: main, second: second, threat: combat.threat,
      threatThreshold: combat.threatThreshold,
      result: !main ? 'derrota' : main.level === 'total' ? 'victoria' : 'parcial',
    };
    addLog(state, 'mech', 'Resolución: ' + ranked.map(function (r) {
      return COMBAT_ACTIONS[r.id].name + ' ' + r.value + ' (' + r.level + ')';
    }).join(' · ') + ' · Amenaza ' + combat.threat + '/' + combat.threatThreshold + ' → ' +
      (main ? 'acción principal: ' + COMBAT_ACTIONS[main.id].name + ' ' + main.level +
        (second ? ', combinada con ' + COMBAT_ACTIONS[second.id].name + ' ' + second.level : '') : 'manda la amenaza') + '.');
    // Consecuencias genéricas; la escena afina con sus goto por resultado.
    var spec = combat.spec;
    if (outcome.result === 'derrota') {
      applyEffects(state, spec.loseEffects || [['health', -18, 'El zombi te alcanzó.'], ['fear', 12]]);
    } else if (outcome.result === 'parcial') {
      applyEffects(state, spec.partialEffects || [['fear', 6]]);
    } else {
      applyEffects(state, spec.winEffects || [['fear', -4]]);
    }
    if (second) applyEffects(state, (spec.secondEffects || {})[second.id] || []);
    if (threatWins && main) applyEffects(state, [['fear', 6], ['log', 'danger', 'Aun así, la amenaza era alta: sales tocado del encuentro.']]);
    if (spec.noisePlace) applyEffect(state, ['noise', spec.noisePlace, spec.noise || 2]);
    if (main && main.id === 'disparo') {
      if (state.items.includes('balas')) applyEffect(state, ['log', 'mech', 'Gastas una bala. Ruido de disparo: el barrio lo ha oído.']);
    }
    var goto = outcome.result === 'victoria' ? spec.winGoto :
      outcome.result === 'parcial' ? (spec.partialGoto || spec.winGoto) : spec.loseGoto;
    state.pendingCombat = null;
    if (state.dead || state.finished) {
      setOutcome(state, beforeSet, null, pending);
      return { outcome: outcome, scene: currentScene(state) };
    }
    var moved = moveTo(state, goto);
    setOutcome(state, beforeSet,
      outcome.result === 'victoria' ? 'Sales del encuentro entero. El corazón tarda en enterarse.' :
      outcome.result === 'parcial' ? 'Sales de esta, tocado. No es una victoria: es una prórroga.' :
      'Te alcanza. Sales como puedes, que ya es decir.', pending);
    return { outcome: outcome, scene: currentScene(state) };
  }

  function die(state, cause) {
    if (state.finished) return;
    state.dead = true; state.finished = true;
    state.ending = { id: 'muerte', title: 'Última página', cause: cause };
    addLog(state, 'danger', 'Mueres el día ' + state.day + '. ' + cause);
    state.sceneId = 'final';
  }
  function finish(state, ending) {
    state.finished = true;
    state.ending = ending;
    addLog(state, 'info', 'Desenlace: ' + ending.title + '.');
    state.sceneId = 'final';
  }
  function summary(state) {
    var def = originDef(state);
    var lines = [];
    lines.push('Sobreviviste ' + state.day + ' día(s) como ' + PROFESSIONS[state.profession].name.toLowerCase() + '.');
    if (state.stats.ayudaste.length) lines.push('Ayudaste a: ' + state.stats.ayudaste.join(', ') + '.');
    if (state.stats.robaste.length) lines.push('Robaste o forzaste: ' + state.stats.robaste.join(', ') + '. El barrio lo recuerda.');
    if (state.companion) lines.push('A tu lado, hasta el final: ' + npcName(state, state.companion) + '.');
    lines.push('Indicios del origen que reuniste: ' + state.clues.length + '. Combates: ' + state.stats.combates + '.');
    lines.push('El origen era: ' + (def.name || state.origin) + '.');
    var dec = state.stats.decisiones || [];
    if (dec.length) lines.push('Decisiones que te trajeron aquí: ' +
      dec.slice(-5).map(function (d) { return 'día ' + d.day + ', «' + d.label + '»'; }).join('; ') + '.');
    Object.keys(def.npcs).forEach(function (id) {
      var n = state.npcs[id];
      if (n.met) lines.push(npcName(state, id) + ': ' + (!n.alive ? 'murió' : n.infected ? 'quedó infectado/a' : 'seguía en pie') +
        ' (confianza ' + n.trust + ').');
    });
    return lines;
  }

  // Diario de indicios e hilos + relaciones, para la interfaz.
  function diary(state) {
    var def = originDef(state);
    var thread = (def.thread || [['verdad','Saber la verdad'],['muestra','La pieza clave'],
      ['cuaderno','Los datos'],['cientifica','Aliada comprometida'],['alternativa','Vía alternativa'],
      ['sintetizada','Desenlace preparado']]).map(function (x) {
        return { key: x[0], label: x[1], done: !!state.cure[x[0]] };
      });
    var relations = Object.keys(def.npcs).filter(function (id) { return state.npcs[id].met; })
      .map(function (id) {
        var n = state.npcs[id];
        return { id: id, name: npcName(state, id), trust: n.trust, alive: n.alive,
          infected: n.infected, companion: state.companion === id,
          look: def.npcs[id].look || '', fear: def.npcs[id].fear || '' };
      });
    return { clues: state.clues.slice(), thread: thread,
      routes: (Array.isArray(def.routes) ? def.routes : Object.values(def.routes || {})).map(function (r) {
        return typeof r === 'string' ? r : (r.title ? r.title + ': ' : '') + (r.text || '');
      }),
      relations: relations, decisions: (state.stats.decisiones || []).slice(-8) };
  }
  function serialize(state) { return JSON.stringify(state); }
  function deserialize(json) {
    var s = JSON.parse(json);
    if (!s || s.v !== 4) throw new Error('Guardado no válido para la 4.0');
    if (s.outcome === undefined) s.outcome = null;
    if (s.pendingOutcome === undefined) s.pendingOutcome = null;
    if (s.prevOutcome === undefined) s.prevOutcome = null;
    if (s.sinceCombat === undefined) s.sinceCombat = 0;
    if (s.stats && !s.stats.decisiones) s.stats.decisiones = [];
    return s;
  }

  var api = {
    ORIGINS: ORIGINS, registerOrigin: registerOrigin, PROFESSIONS: PROFESSIONS, TRAITS: TRAITS,
    COMBAT_ACTIONS: COMBAT_ACTIONS, PHASES: PHASES,
    newGame: newGame, currentScene: currentScene, choose: choose, moveTo: moveTo,
    returnFromBeat: returnFromBeat, phaseOf: phaseOf, clockText: clockText,
    createCombat: createCombat, combatPulse: combatPulse, resolveCombat: resolveCombat,
    sleep: sleep, die: die, finish: finish, summary: summary,
    serialize: serialize, deserialize: deserialize, addLog: addLog,
    applyEffects: applyEffects, hasTag: hasTag, rngNext: rngNext, pick: pick,
    npcName: npcName, placeName: placeName, itemName: itemName, diary: diary,
  };
  root.QueVienen4 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
