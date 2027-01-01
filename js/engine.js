// ¡Que vienen! 4.0 — motor narrativo (elige tu propia aventura).
// Genérico por origen: el contenido (escenas como datos, NPC, lugares,
// finales) vive en js/content-*.js y se registra en ORIGINS. Añadir
// meteorito o grimorio = añadir otro archivo de contenido, sin tocar esto.
(function (root) {
  'use strict';

  var BUILD = '4.0-v58-ritmo';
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

  // ---- Conocimiento como estado propio (cierre de historias, 1 ene 2027) ----
  // Saber no es tener: niveles 0 nada, 1 rumor, 2 confirmado, 3 comprendido.
  // Lo no descubierto se oculta en opciones, textos, diario e iconos; lo
  // conocido pero incompleto puede mostrarse bloqueado con su motivo.
  function knowLevel(state, concept) {
    return (state.knowledge && state.knowledge[concept]) || 0;
  }
  function know(state, concept, min) { return knowLevel(state, concept) >= (min || 1); }
  function learn(state, concept, level, opts) {
    if (!state.knowledge) state.knowledge = {};
    if (!state.knowledgeDay) state.knowledgeDay = {};
    var before = knowLevel(state, concept);
    // Ritmo (log de Ithmn, semilla 14185841): en juego normal ningún
    // conocimiento salta más de un nivel por decisión, y comprender del
    // todo (nivel 3) exige haber dormido sobre lo confirmado: el rumor
    // se oye, la confirmación se ve y la comprensión llega al amanecer
    // siguiente, no en la misma conversación. learn() sin opts queda
    // como herramienta interna de preparación/migración.
    if (opts && opts.step) {
      level = Math.min(level, before + 1);
      if (level >= 3 && before === 2 &&
          state.knowledgeDay[concept] != null &&
          state.knowledgeDay[concept] >= state.day) {
        level = 2;
      }
    }
    if (level > before) {
      state.knowledge[concept] = level;
      state.knowledgeDay[concept] = state.day;
      addLog(state, 'mech', 'Conocimiento: «' + concept + '» pasa a ' +
        ['nada', 'rumor', 'confirmado', 'comprendido'][level] + '.');
    }
    return state.knowledge[concept];
  }
  // Azar de rutas por partida: 1-2 vías directas y el resto tardías
  // (un personaje tarda, un evento no ocurre, una pieza está rota).
  // Ninguna vía se cierra del todo; saber el camino ya no basta porque
  // el camino cambia de partida en partida.
  function routeIdsOf(def) {
    if (def.routeIds && def.routeIds.length) return def.routeIds.slice();
    if (Array.isArray(def.routes)) return def.routes.map(function (r) { return r.id; }).filter(Boolean);
    return Object.keys(def.routes || {});
  }
  function generateRoutePlan(state) {
    var def = originDef(state);
    var ids = routeIdsOf(def);
    for (var i = ids.length - 1; i > 0; i--) {
      var j = Math.floor(rngNext(state) * (i + 1));
      var t = ids[i]; ids[i] = ids[j]; ids[j] = t;
    }
    var directCount = Math.min(ids.length, rngNext(state) < 0.5 ? 1 : 2);
    var plan = {};
    ids.forEach(function (id, idx) {
      plan[id] = idx < directCount
        ? { mode: 'directa', day: 0 }
        : { mode: 'tardia', day: 3 + Math.floor(rngNext(state) * 3) };
    });
    state.routePlan = plan;
    return plan;
  }
  function routeMode(state, id) {
    if (!state.routePlan) generateRoutePlan(state);
    return state.routePlan[id] ? state.routePlan[id].mode : 'tardia';
  }
  function routeDirect(state, id) { return routeMode(state, id) === 'directa'; }
  function routeDay(state, id) {
    if (!state.routePlan) generateRoutePlan(state);
    return state.routePlan[id] ? state.routePlan[id].day : 4;
  }
  // ---- Maduración diegética del desenlace (ritmo, 1 ene 2027) ----
  // Ithmn cerró el contrahechizo el día 3 jugando bien la ruta directa, y
  // la auditoría encontró cierres óptimos el día 1-2 en los tres orígenes.
  // Sin ventana arbitraria pelada: cada desenlace madura en la ficción y
  // el personaje lo ve venir en el diario y en el motivo de bloqueo. La
  // llamada crece noche a noche hasta poder leerse contra ella; el cultivo
  // de la cura incuba; el pulso del fragmento se estabiliza; la patrulla
  // rota hasta que el relevo flojo o el oficial que escucha están de
  // guardia; la ruta de Mateo y la guardia de Clara necesitan sus noches
  // de prueba y relevo. Ruta directa bien jugada: cierra hacia el día 5-6.
  // Ruta tardía: su paso extra empuja la maduración al día 6 y el cierre
  // al 6-7. Preparar pronto da ventaja (subtramas, matices, gente a
  // salvo), no saltarse la semana.
  var MATURATION = {
    cura: { concept: 'verdad',
      early: 'el cultivo de la cura aún es un caldo turbio que Elena mira contra la luz sin atreverse a nombrarlo',
      mid: 'el cultivo aclara por capas y cada amanecer huele menos a planta y más a medicina',
      ready: 'el cultivo ha incubado lo bastante: la síntesis ya puede intentarse sin quemar la única muestra',
      blocked: 'la síntesis quemaría la muestra si se intentara hoy, porque el cultivo aún no ha incubado: necesita amaneceres, no prisa' },
    ritual: { concept: 'ritual',
      early: 'la llamada aún es un murmullo que se aprende durmiendo, demasiado débil y cambiante para leer contra ella',
      mid: 'la llamada crece cada noche y las campanas contestan un poco antes, como si el hechizo ensayara su última frase',
      ready: 'la llamada ha madurado y suena entera: el contrahechizo ya tiene contra qué leerse',
      blocked: 'leer hoy sería pronunciar la última página contra un murmullo que aún cambia de forma cada noche: la llamada tiene que madurar, y eso lo hacen los amaneceres, no las prisas' },
    fragmento: { concept: 'fragmento',
      early: 'el pulso de lo que cayó late irregular, a tirones, y nadie sabe aún en qué instante se le puede meter mano',
      mid: 'el pulso se ordena noche a noche y los muertos llegan al bosque cada vez más puntuales a su llamada',
      ready: 'el pulso se ha estabilizado en un latido regular: ya se puede bajar a apagarlo sin que te arrastre',
      blocked: 'bajar hoy sería meter las manos en un latido que aún se rompe a tirones: el pulso tiene que estabilizarse, y eso lo hacen las noches de observación, no la prisa' },
    helicoptero: { concept: 'helicoptero',
      early: 'el aparato del tejado duerme bajo una lona y la patrulla de la valla aún no ha aprendido a mirar hacia otro lado',
      mid: 'cada noche el viento limpia un poco más el tejado y los relevos de la valla se vuelven predecibles',
      ready: 'el viento, el tejado y el relevo de la valla por fin coinciden: despegar ya es un plan y no un suicidio con hélices',
      blocked: 'despegar hoy sería hacerlo contra el viento y contra el relevo equivocado: el tejado necesita sus noches de viento y de turnos observados' },
    cerco: { concept: 'cerco',
      early: 'los turnos de la valla aún son un rumor de soldados que cambian sin patrón que puedas usar',
      mid: 'los relevos de la valla empiezan a repetirse y el hueco flojo aparece cada noche un poco más claro',
      ready: 'el relevo flojo de la valla ya tiene hora y costumbre: cruzar es seguir un plan, no rezar',
      blocked: 'cruzar hoy sería hacerlo contra un relevo que aún no conoces: los turnos de la valla se aprenden noche a noche, observando' },
    vehiculo: { concept: 'vehiculo',
      early: 'la ruta de Mateo aún es un dibujo y un motor que tose: nadie ha probado de noche por dónde se sale',
      mid: 'Mateo prueba el motor en voz baja cada noche y la ruta dibujada gana cruces donde antes solo había esperanza',
      ready: 'el motor, la ruta probada de noche y la lista de nombres coinciden por fin: la última ruta puede salir',
      blocked: 'arrancar hoy sería estrellar la lista de nombres contra un motor sin probar y una ruta sin caminar de noche' },
    refugio: { concept: 'refugio',
      early: 'la guardia del refugio aún son promesas de vecinos que se duermen en la primera silla',
      mid: 'los relevos de la guardia se cumplen noche a noche y la barricada aprende dónde la golpean',
      ready: 'la guardia ha aguantado sus noches de prueba y la casa sabe defenderse: quedarse ya es un final, no una espera',
      blocked: 'defender hoy la última noche sería hacerlo con una guardia sin probar: los relevos necesitan sus noches para ser de verdad' },
    militares: { concept: 'militares',
      early: 'el oficial de la valla aún firma partes que no entiende y no escucha a nadie de dentro',
      mid: 'la patrulla empieza a deber favores y el oficial pregunta, por fin, qué es exactamente lo que se oye de noche',
      ready: 'el oficial que puede escucharte está de guardia y su parte ya tiene hueco para tu verdad o tu prueba',
      blocked: 'el oficial de hoy no puede comprar nada: su relevo, el que escucha, aún no ha tomado la valla, y los partes tardan noches en subir' },
  };
  function maturationOf(state, routeId) {
    return MATURATION[routeId] || null;
  }
  function maturationDay(state, routeId) {
    // Directa: madura el día 5. Tardía: su complicación empuja al día 6.
    return routeDirect(state, routeId) ? 5 : 6;
  }
  function maturationReady(state, routeId) {
    if (!maturationOf(state, routeId)) return true;
    return state.day >= maturationDay(state, routeId);
  }
  function maturationStage(state, routeId) {
    var m = maturationOf(state, routeId);
    if (!m) return null;
    if (maturationReady(state, routeId)) return m.ready;
    return state.day <= 2 ? m.early : m.mid;
  }
  function maturationReason(state, routeId) {
    var m = maturationOf(state, routeId);
    if (!m || maturationReady(state, routeId)) return null;
    return m.blocked + ' (' + maturationStage(state, routeId) + ').';
  }
  // Línea de diario: solo si el personaje ya conoce el concepto; el diario
  // es memoria, no índice de la solución.
  function maturationLine(state, routeId) {
    var m = maturationOf(state, routeId);
    if (!m || !know(state, m.concept, 1)) return null;
    return conceal(state, narrate(state, maturationStage(state, routeId)));
  }
  // Oculta los términos de conceptos aún no revelados: el personaje no
  // puede nombrar lo que no sabe que existe.
  function conceal(state, text) {
    if (text == null) return text;
    var out = String(text);
    var def = originDef(state);
    var concepts = (def && def.concepts) || {};
    Object.keys(concepts).forEach(function (id) {
      var c = concepts[id];
      if (knowLevel(state, id) >= (c.revealAt == null ? 2 : c.revealAt)) return;
      (c.terms || []).forEach(function (pair) {
        try { out = out.replace(new RegExp(pair[0], 'gi'), pair[1]); } catch (e) {}
      });
    });
    return out;
  }
  function blockedReason(state, o) {
    if (!o) return null;
    if (typeof o.blockedWhen === 'function') return o.blockedWhen(state) || null;
    return o.blocked || null;
  }

  // ---- Traza de partida para revisión (log en crudo, 1 ene 2027) ----
  // Ithmn pidió poder pegar un log que Muse entienda: por dónde pasó, qué
  // opciones se le ofrecieron (incluidas las bloqueadas y su motivo), qué
  // eligió, qué sabía antes y qué cambió después. La traza se registra
  // durante la partida y viaja con el guardado; generarla solo al final
  // perdería justo lo que hay que diagnosticar (una opción que apareció
  // sin conocimiento previo o sin motivación narrada en la escena).
  function traceClone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function traceEnsure(state, migrated) {
    if (!Array.isArray(state.trace)) state.trace = [];
    if (migrated && !state.trace.length) {
      state.tracePartial = true;
      state.trace.push({ seq: 1, t: 'inicio_migrado', day: state.day,
        note: 'Partida anterior al log en crudo: la traza empieza al cargar esta build; antes solo quedan el registro interno y las decisiones guardadas.',
        snapshot: traceSnapshot(state),
        decisionesPrevias: traceClone((state.stats && state.stats.decisiones) || []),
        registroPrevio: traceClone(state.log || []) });
    }
    return state.trace;
  }
  function traceSnapshot(state) {
    var npcs = {};
    Object.keys(state.npcs || {}).forEach(function (id) {
      var n = state.npcs[id];
      npcs[id] = { met: !!n.met, alive: n.alive !== false, infected: !!n.infected,
        trust: n.trust, stage: n.stage || 0, companion: state.companion === id };
    });
    return { day: state.day, actionsLeft: state.actionsLeft, phase: phaseOf(state),
      health: state.health, fear: state.fear, tired: state.tired,
      place: state.place, sceneId: state.sceneId, items: (state.items || []).slice(),
      knowledge: traceClone(state.knowledge || {}), flags: traceClone(state.flags || {}),
      prepared: traceClone(state.prepared || {}), cure: traceClone(state.cure || {}),
      attempts: traceClone(state.attempts || {}), clocks: traceClone(state.clocks || {}),
      clues: (state.clues || []).slice(), companion: state.companion || null,
      beatsDone: Object.keys(state.beatsDone || {}).filter(function (k) { return state.beatsDone[k]; }),
      rng: state.rng, places: traceClone(state.places || {}),
      npcs: npcs, ending: state.ending ? traceClone(state.ending) : null,
      dead: !!state.dead, finished: !!state.finished };
  }
  function traceDiff(before, after) {
    var d = {};
    ['day', 'actionsLeft', 'health', 'fear', 'tired', 'place', 'sceneId', 'companion', 'dead', 'finished', 'rng']
      .forEach(function (k) { if (before[k] !== after[k]) d[k] = [before[k], after[k]]; });
    var gained = after.items.filter(function (i) { return !before.items.includes(i); });
    var lost = before.items.filter(function (i) { return !after.items.includes(i); });
    if (gained.length) d.itemsGained = gained;
    if (lost.length) d.itemsLost = lost;
    ['knowledge', 'flags', 'prepared', 'cure', 'attempts', 'clocks'].forEach(function (k) {
      var changes = {};
      var keys = {};
      Object.keys(before[k] || {}).forEach(function (x) { keys[x] = true; });
      Object.keys(after[k] || {}).forEach(function (x) { keys[x] = true; });
      Object.keys(keys).forEach(function (x) {
        var a = before[k] ? before[k][x] : undefined;
        var b = after[k] ? after[k][x] : undefined;
        if (JSON.stringify(a) !== JSON.stringify(b)) {
          changes[x] = [a === undefined ? null : a, b === undefined ? null : b];
        }
      });
      if (Object.keys(changes).length) d[k] = changes;
    });
    var cluesNew = after.clues.filter(function (c) { return !before.clues.includes(c); });
    if (cluesNew.length) d.cluesGained = cluesNew;
    var beatsNew = after.beatsDone.filter(function (c) { return !before.beatsDone.includes(c); });
    if (beatsNew.length) d.beatsDone = beatsNew;
    var placeChanges = {};
    Object.keys(after.places || {}).forEach(function (id) {
      var a = (before.places || {})[id] || {}, b = after.places[id], ch = {};
      ['visits', 'noise', 'looted', 'known', 'danger'].forEach(function (k) {
        if (a[k] !== b[k]) ch[k] = [a[k] === undefined ? null : a[k], b[k]];
      });
      if (Object.keys(ch).length) placeChanges[id] = ch;
    });
    if (Object.keys(placeChanges).length) d.places = placeChanges;
    var npcChanges = {};
    Object.keys(after.npcs).forEach(function (id) {
      var a = before.npcs[id] || {}, b = after.npcs[id], ch = {};
      ['met', 'alive', 'infected', 'trust', 'stage', 'companion'].forEach(function (k) {
        if (a[k] !== b[k]) ch[k] = [a[k] === undefined ? null : a[k], b[k]];
      });
      if (Object.keys(ch).length) npcChanges[id] = ch;
    });
    if (Object.keys(npcChanges).length) d.npcs = npcChanges;
    if (JSON.stringify(before.ending) !== JSON.stringify(after.ending)) d.ending = after.ending;
    return d;
  }
  function tracePush(state, event) {
    var trace = traceEnsure(state);
    event.seq = trace.length + 1;
    trace.push(event);
    return event;
  }
  function traceLogAdded(state, beforeSet) {
    // Las líneas narrativas duplican la consecuencia; se quedan las
    // mecánicas y de peligro, que son las que diagnostican.
    return state.log.filter(function (e) { return !beforeSet.has(e) && e.type !== 'narr'; })
      .slice(0, 8)
      .map(function (e) { return { type: e.type, text: String(e.text || '').slice(0, 260) }; });
  }
  function traceFinish(state, event, beforeSnap, beforeSet, extra) {
    var after = traceSnapshot(state);
    event.diff = traceDiff(beforeSnap, after);
    event.logAdded = traceLogAdded(state, beforeSet);
    event.outcome = state.outcome ? String(state.outcome).slice(0, 800) : null;
    event.sceneAfter = { id: state.sceneId, place: state.place, day: state.day,
      phase: phaseOf(state), actionsLeft: state.actionsLeft };
    event.ending = state.ending ? traceClone(state.ending) : null;
    if (extra) Object.keys(extra).forEach(function (k) { event[k] = extra[k]; });
    return tracePush(state, event);
  }
  function traceOption(state, rendered, raw) {
    return { index: rendered.index, id: rendered.id, label: rendered.label,
      cost: rendered.cost, goto: raw && raw.goto ? raw.goto : null,
      blocked: rendered.blocked || null,
      requiresKnowledge: raw && raw.requiresKnowledge ? traceClone(raw.requiresKnowledge) : null,
      icon: rendered.icon || null,
      risk: rendered.risk ? { level: rendered.risk.level, shown: rendered.risk.shown,
        exact: !!rendered.risk.exact } : null,
      check: raw && raw.check ? { label: raw.check.label || 'Persuasión',
        npc: raw.check.npc || null, threshold: raw.check.threshold } : null,
      combat: raw && raw.combat ? { enemy: raw.combat.enemy || null,
        actions: (raw.combat.actions || []).map(function (a) { return a.id; }) } : null };
  }

  var PHASES = ['mañana', 'mediodía', 'tarde', 'anochecer', 'noche'];
  // Acciones gastadas hoy contando las robadas a la noche: seguir
  // despierto da acciones extra, pero no devuelve la tarde. Sin esto,
  // actionsLeft 0→4 hacía retroceder la fase a anochecer (17:43).
  function spentActions(state) {
    return state.actionsPerDay - (state.dayDebt || 0) - state.actionsLeft + (state.nightBonus || 0);
  }
  function phaseOf(state) {
    var spent = spentActions(state);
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
    var spent = spentActions(state);
    var mins = 7 * 60 + Math.round(spent * (15 * 60 / state.actionsPerDay));
    var h = Math.floor(mins / 60) % 24, m = mins % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  // Tarjeta de capítulo al cambiar de día: una línea de tono que marca
  // el acto antes de que la escena hable.
  // Siete días jugables (0-6) y desenlace al amanecer del octavo. Los dos
  // días añadidos son convivencia y preparación: las subtramas respiran
  // antes de la fractura y de la cuenta atrás.
  var LAST_DAY = 6, DAWN_DAY = 7;
  var CHAPTERS = [
    { title: 'Los indicios', line: 'Todavía hay quien riega las plantas y quien pone la radio, pero bajo el olor del café la ciudad ya huele a otra cosa.' },
    { title: 'El brote', line: 'Los muertos han dejado de ser un rumor. Ahora la horda aprende las calles, gemido a gemido, y las aprende deprisa.' },
    { title: 'El cerco', line: 'El ejército cierra la ciudad con vallas y focos, mientras dentro cada barricada cuenta una historia distinta.' },
    { title: 'La convivencia', line: 'Los refugios aprenden a repartir comida, guardias y silencios. En esa vida prestada aparecen, sin avisar, las personas que importan.' },
    { title: 'La fractura', line: 'Los vecinos se agrupan, se esconden o protegen a los suyos, y el pánico empieza a tomar decisiones por ellos.' },
    { title: 'La preparación', line: 'Cada grupo afila su plan entre trueques, favores y despedidas que nadie quiere nombrar como tales.' },
    { title: 'La cuenta atrás', line: 'Queda una noche. Al amanecer, el cerco, la horda o la llamada decidirán por ti si tú no has decidido antes.' },
    { title: 'El amanecer', line: 'La luz vuelve a la ciudad, pero no promete que la ciudad vuelva con ella.' },
  ];
  // Clima por días: cambia escenas, ruido y riesgo sin convertirse en otro
  // medidor. Determinista por semilla para que una partida sea coherente.
  var WEATHERS = [
    { id:'despejado', name:'cielo despejado', line:'El cielo está limpio, sin una nube donde esconder el ruido, y cada gemido viaja demasiado lejos entre las fachadas.' },
    { id:'lluvia', name:'lluvia fina', line:'La lluvia fina apaga pasos y olores, pero convierte cada acera en un espejo resbaladizo donde todo se mueve dos veces.' },
    { id:'viento', name:'viento de cerco', line:'El viento arrastra papeles, humo y sonidos que parecen venir de todas partes, y por eso no vienen de ninguna que puedas vigilar.' },
    { id:'calor', name:'calor pesado', line:'El calor aprieta sobre las barricadas y el hedor de la carne muerta se pega a la garganta.' },
    { id:'tormenta', name:'tormenta cercana', line:'La tormenta golpea los tejados y tapa algunos ruidos, mientras otros suenan como si llamaran a tu puerta.' },
  ];
  function weatherOf(state) {
    if (state.day === 0) return WEATHERS[0];
    var idx = Math.abs((state.seed || 1) * 7 + state.day * 3) % WEATHERS.length;
    return WEATHERS[idx];
  }
  function chapterOf(state) {
    var day = Math.max(0, Math.min(state.day, CHAPTERS.length - 1));
    return { day: day, title: CHAPTERS[day].title, line: CHAPTERS[day].line };
  }

  // Repertorio amplio; en la pantalla inicial solo se ofrece una muestra
  // aleatoria (ver CREATION_COUNTS / sampleCreation), para que cada partida
  // empiece con combinaciones distintas. Las descripciones son narrativas:
  // las cifras viven en el registro, no en la ficción.
  var PROFESSIONS = {
    enfermera: { name: 'Enfermera', desc: 'Sabes estabilizar, curar y leer un parte médico sin que te tiemble la voz. La gente herida te cree antes que a nadie.', tags: ['medicina', 'calma'] },
    repartidor: { name: 'Repartidor', desc: 'Conoces cada callejuela y cada portal. La ciudad, para ti, tiene atajos.', tags: ['barrio', 'huida'] },
    mecanico: { name: 'Mecánico', desc: 'Tienes manos de taller y sabes forzar una puerta, levantar una barricada o devolverle la vida a una máquina que ya se rendía.', tags: ['manitas', 'fuerza'] },
    profesora: { name: 'Profesora', desc: 'Sabes hablarle a una sala presa del pánico y conseguir que, por un momento, todos respiren a tu ritmo.', tags: ['persuasion', 'calma'] },
    bibliotecaria: { name: 'Bibliotecaria', desc: 'Recuerdas dónde está cada cosa y, sobre todo, notas lo que falta en una estantería antes de saber por qué importa.', tags: ['percepcion', 'persuasion'] },
    bombero: { name: 'Bombero', desc: 'Tu trabajo era entrar por puertas que escupían humo mientras la gente salía corriendo, y eso te enseñó a no perder la cabeza.', tags: ['fuerza', 'calma'] },
    cocinera: { name: 'Cocinera', desc: 'Con cuatro latas eres capaz de improvisar una cena, y con una cena caliente has hecho amigos en sitios peores que este.', tags: ['persuasion', 'calma'] },
    taxista: { name: 'Taxista', desc: 'Has llevado a media ciudad a casa de madrugada. Sabes qué calles evitan hasta los borrachos, y por qué.', tags: ['barrio', 'huida'] },
    electricista: { name: 'Electricista', desc: 'Los cuadros eléctricos, los cables pelados y las cerraduras con motor no te imponen, porque llevas años metiendo las manos donde otros ni miran.', tags: ['manitas', 'percepcion'] },
    guarda_forestal: { name: 'Guarda forestal', desc: 'Lees las huellas en el barro, el viento entre los pinos y los silencios que no deberían estar ahí, porque el bosque rara vez consigue esconderte algo.', tags: ['percepcion', 'huida'] },
    periodista: { name: 'Periodista', desc: 'Preguntas hasta que la verdad se cansa de esconderse, y sabes escuchar el silencio que viene justo antes de la respuesta.', tags: ['persuasion', 'percepcion'] },
    albanil: { name: 'Albañil', desc: 'Sabes qué muro aguantará un empujón de la horda, qué puerta cederá al primer golpe y cómo apuntalar todo lo demás con lo que haya.', tags: ['manitas', 'fuerza'] },
    veterinaria: { name: 'Veterinaria', desc: 'Has cosido heridas de todo tipo y calmado a animales que mordían de puro miedo, y también a sus dueños, que a veces mordían más.', tags: ['medicina', 'calma'] },
    cartero: { name: 'Cartero', desc: 'Cada portal, cada vecino y cada perro del barrio te conoce, y tú recuerdas quién vive detrás de cada puerta.', tags: ['barrio', 'persuasion'] },
  };
  var TRAITS = {
    negociadora: { name: 'Buena negociadora', desc: 'La gente acaba diciendo que sí sin saber muy bien por qué, convencida de que la idea fue suya desde el principio.', tags: ['persuasion'] },
    manos_firmes: { name: 'Manos firmes', desc: 'Ni el pulso ni el ánimo te tiemblan cuando importa.', tags: ['ritmo', 'fuerza'] },
    oido_fino: { name: 'Oído fino', desc: 'Oyes lo que otros solo notan cuando ya es tarde: una respiración de más, un arrastre de pies, un silencio mal puesto.', tags: ['percepcion'] },
    conoce_barrio: { name: 'Conoce el barrio', desc: 'Sabes dónde mirar, qué atajo tomar y a quién evitar.', tags: ['barrio', 'percepcion'] },
    sangre_fria: { name: 'Sangre fría', desc: 'El pánico te llega tarde, como una carta que nadie firmó, y se te pasa antes de que los demás noten que estuvo ahí.', tags: ['calma'] },
    piernas: { name: 'Piernas de corredor', desc: 'Correr no es tu plan B. Es tu plan A, lo has ensayado toda la vida y, de momento, funciona.', tags: ['huida'] },
    vista_aguda: { name: 'Vista aguda', desc: 'Ves el detalle que no encaja antes de saber por qué no encaja.', tags: ['percepcion'] },
    espalda_fuerte: { name: 'Espalda fuerte', desc: 'Cargas, empujas y aguantas más que la media.', tags: ['fuerza'] },
    manoso: { name: 'Mañoso', desc: 'Con un trozo de alambre, cinta adhesiva y una paciencia que parece inagotable, eres capaz de arreglar casi cualquier cosa.', tags: ['manitas'] },
    voz_serena: { name: 'Voz serena', desc: 'Tu tono baja las pulsaciones de quien te escucha.', tags: ['calma', 'persuasion'] },
    instinto: { name: 'Instinto', desc: 'A veces ya estás corriendo antes de saber de qué, y casi siempre aciertas en la dirección.', tags: ['percepcion', 'huida'] },
    primeros_auxilios: { name: 'Primeros auxilios', desc: 'Sabes vendar una herida, apretar un torniquete y mantener la calma mientras la sangre convierte cualquier suelo en una mala noticia.', tags: ['medicina'] },
    memoria: { name: 'Memoria fotográfica', desc: 'Lo que ves una vez, lo recuerdas tal cual era.', tags: ['percepcion', 'barrio'] },
    bailarin: { name: 'Bailarín', desc: 'El ritmo se te da solo, de modo que esquivar unas manos muertas es, para ti, casi bailar con la música equivocada.', tags: ['ritmo', 'huida'] },
    cazador: { name: 'Cazador', desc: 'Tienes paciencia para esperar, puntería para no desperdiciar un tiro y respeto por todo lo que se mueve entre los árboles sin hacer ruido.', tags: ['percepcion', 'fuerza'] },
  };
  // Cuántas opciones se muestran en la creación (como hasta ahora); salen
  // al azar del repertorio completo en cada visita / nueva partida.
  var CREATION_COUNTS = { professions: 4, traits: 6 };
  function sampleCreation(rand) {
    rand = rand || Math.random;
    function sample(obj, count) {
      var ids = Object.keys(obj).slice();
      for (var i = ids.length - 1; i > 0; i--) {
        var j = Math.floor(rand() * (i + 1));
        var t = ids[i]; ids[i] = ids[j]; ids[j] = t;
      }
      return ids.slice(0, Math.min(count, ids.length));
    }
    return {
      professions: sample(PROFESSIONS, CREATION_COUNTS.professions),
      traits: sample(TRAITS, CREATION_COUNTS.traits),
    };
  }
  function hasTag(state, tag) {
    var p = PROFESSIONS[state.profession];
    if (p && p.tags.includes(tag)) return true;
    return state.traits.some(function (t) { return TRAITS[t] && TRAITS[t].tags.includes(tag); });
  }


  // ---- Reparto variable: nombres y variantes «iguales pero diferentes» ----
  // Cada partida, los personajes reciben nombres al azar (sin duplicados) y
  // varios roles clave salen en una variante distinta: la farmacéutica puede
  // ser veterinaria, dentista o tendera de ultramarinos, con su local, su
  // imagen y sus líneas propias, haciendo la misma función mecánica.
  // Los textos de contenido usan los nombres canónicos (Lucía, Marta…) y el
  // motor los reescribe al renderizar/loguear según el reparto de la partida.
  var NAME_POOLS = {
    f: ['Lucía','Carmen','Ana','Elena','Marta','Sara','Noa','Inés','Beatriz','Clara','Dolores','Fernanda','Gloria','Irene','Julia','Laura','Mercedes','Nuria','Olga','Pilar','Rosa','Silvia','Teresa','Valeria'],
    m: ['Tomás','Andrés','Bruno','Héctor','Iván','Darío','Alejandro','Carlos','Diego','Emilio','Fernando','Gabriel','Hugo','Javier','Luis','Manuel','Óscar','Pablo','Rafael','Sergio','Víctor','Álvaro','Marcos','Raúl'],
  };
  var SURNAMES = ['Ruiz','Sanz','Mora','Vega','Cano','Ríos','Pardo','Luna','Ferrer','Quintana'];
  var NPC_GENDER = { lucia:'f', marta:'f', elena:'f', noa:'f', ines:'f', sara:'f', vera:'f', clara:'f',
    tomas:'m', andres:'m', bruno:'m', hector:'m', ivan:'m', dario:'m', ruiz:'m', mateo:'m' };
  var CANONICAL = { lucia:'Lucía', marta:'Marta', elena:'Elena', noa:'Noa', ines:'Inés',
    sara:'Sara', tomas:'Tomás', andres:'Andrés', bruno:'Bruno', hector:'Héctor',
    ivan:'Iván', dario:'Darío', ruiz:'Ruiz', vera:'Vera', mateo:'Mateo', clara:'Clara' };
  // hook: asunto personal del personaje (momento propio si te acompaña).
  var ROLE_VARIANTS = {
    lucia: [
      { id:'farmacia', job:'la farmacéutica', image:'lucia', placeImage:'farmacia',
        look:'gafas, bata, pelo recogido', hook:'quiere cerrar la farmacia por última vez con sus propias manos',
        line:'{name} ordena las cajas por fecha de caducidad, como si el orden pudiera con todo. «Si esto se acaba, que me pille con la farmacia en orden.»', repl:[] },
      { id:'veterinaria', job:'la veterinaria', image:'lucia_vet', placeImage:'veterinaria',
        look:'bata, estetoscopio, un transportín con un gato que no se calla',
        hook:'quiere soltar a los animales de las jaulas antes de que sea tarde',
        line:'Entre las jaulas, un gato te mira como si supiera algo. {name} le habla bajito mientras te habla a ti: «Los animales lo notaron antes que nosotros. Ellos siempre lo notan antes.»',
        repl:[['Farmacia de Lucía','Clínica veterinaria de {name}'],['la farmacia','la clínica veterinaria'],
          ['La farmacia','La clínica veterinaria'],['farmacia','clínica veterinaria'],
          ['la farmacéutica','la veterinaria'],['Farmacéutica','Veterinaria'],
          ['estanterías','jaulas y estanterías'],['el mostrador','la mesa de exploración'],
          ['mostrador','mesa de exploración']] },
      { id:'dentista', job:'la dentista', image:'lucia_dentista', placeImage:'dentista',
        look:'moño gris, mascarilla bajada, unas tenazas que imponen respeto',
        hook:'quiere terminar el tratamiento de su último paciente, pase lo que pase',
        line:'El sillón dental sigue encendido y la lámpara apunta a la puerta, como un foco de interrogatorio. {name} deja las tenazas sobre la bandeja, en fila, con un orden que da miedo.',
        repl:[['Farmacia de Lucía','Clínica dental de {name}'],['la farmacia','la clínica dental'],
          ['La farmacia','La clínica dental'],['farmacia','clínica dental'],
          ['la farmacéutica','la dentista'],['Farmacéutica','Dentista'],
          ['estanterías','vitrinas'],['el mostrador','el sillón dental'],['mostrador','sillón dental']] },
      { id:'ultramarinos', job:'la tendera', image:'lucia_tienda', placeImage:'ultramarinos',
        look:'delantal, pelo rizado, un cuchillo de charcutería que no suelta',
        hook:'quiere repartir la tienda entre los vecinos antes de que la saqueen',
        line:'La tienda huele a conservas y a lejía. {name} ha puesto la báscula junto a la caja, como si pesar las cosas pudiera mantener el mundo en orden un día más.',
        repl:[['Farmacia de Lucía','Ultramarinos de {name}'],['la farmacia','la tienda'],
          ['La farmacia','La tienda'],['farmacia','tienda'],
          ['la farmacéutica','la tendera'],['Farmacéutica','Tendera'],
          ['antibióticos','medicinas guardadas'],['Antibióticos','Medicinas guardadas'],
          ['la caja de antibióticos','la caja de medicinas'],['una caja de antibióticos','una caja de medicinas'],
          ['el mostrador','el mostrador de la tienda']] },
    ],
    marta: [
      { id:'bar', job:'la del bar', image:'marta', placeImage:'bar',
        look:'moño, delantal, voz de sargento', hook:'quiere dar una última cena en condiciones a su gente',
        line:'{name} seca el mismo vaso tres veces mirando la puerta. «Aquí entra quien entra. Y quien no entra, también me preocupa.»', repl:[] },
      { id:'panaderia', job:'la panadera', image:'marta_panadera', placeImage:'panaderia',
        look:'pañuelo rojo, brazos de harina, rodillo en la mano',
        hook:'quiere hornear pan para todo el refugio una última mañana',
        line:'La panadería huele a horno y a harina caliente. {name} amasa como quien firma un tratado: «Mientras haya pan, hay barrio. Y mientras haya barrio, no nos comen.»',
        repl:[['Bar de Marta','Panadería de {name}'],['el bar de Marta','la panadería de {name}'],
          ['el bar','la panadería'],['El bar','La panadería'],['bar','panadería'],
          ['la del bar','la panadera'],['Ir al panadería','Ir a la panadería'],['al panadería','a la panadería'],['la cuchara','el rodillo'],['una cuchara','un rodillo'],
          ['la barra','el mostrador de pan'],['golpea la barra','golpea el mostrador']] },
      { id:'cafeteria', job:'la de la cafetería', image:'marta', placeImage:'bar',
        look:'moño, delantal, voz de sargento', hook:'quiere mantener la cafetera encendida hasta el final',
        line:'La cafetería tiene las mesas puestas como si fuera a entrar gente normal. {name} limpia la misma taza tres veces: «Aquí se desayuna aunque se acabe el mundo. Es la norma.»',
        repl:[['Bar de Marta','Cafetería de {name}'],['el bar de Marta','la cafetería de {name}'],
          ['el bar','la cafetería'],['El bar','La cafetería'],['bar','cafetería'],['Ir al cafetería','Ir a la cafetería'],['al cafetería','a la cafetería'],['la del bar','la de la cafetería']] },
    ],
    tomas: [
      { id:'vecino', job:'tu vecino', image:'tomas', look:'chaleco de bolsillos, linterna en la frente',
        hook:'quiere asegurarse de que su mujer, fuera de la ciudad, sabe que está bien', line:null, repl:[] },
      { id:'portero', job:'el portero de tu bloque', image:'tomas', look:'llavero enorme, chaleco, linterna en la frente',
        hook:'quiere cerrar el portal por última vez sabiendo que no queda nadie dentro',
        line:'{name} conoce cada puerta, cada ruido y cada vecino por el paso. «Este bloque lo cierro yo», dice, «y lo abro yo. Que conste.»',
        repl:[['tu vecino','el portero de tu bloque'],['Casa de Tomás','Portería de {name}']] },
      { id:'jubilado', job:'el jubilado del huerto', image:'tomas', look:'gorra, manos de tierra, linterna en la frente',
        hook:'quiere recoger la última cosecha de su huerto y repartirla',
        line:'{name} habla de tomates en pleno apocalipsis, y no es locura: es método. «La tierra sigue. Nosotros, ya veremos.»',
        repl:[['tu vecino','el jubilado del huerto'],['Casa de Tomás','Casa de {name}']] },
    ],
    elena: [
      { id:'tecnica', job:'técnica de laboratorio', image:'elena', look:'gorra roja inconfundible, ojeras',
        hook:'quiere que su nombre quede limpio cuando esto se cuente', line:null, repl:[] },
      { id:'epidemiologa', job:'epidemióloga', image:'elena', look:'gorra roja, libreta de contactos, ojeras',
        hook:'quiere terminar el mapa de contagios aunque ya no sirva de nada',
        line:'{name} dibuja flechas entre nombres como quien ordena una batalla perdida. «Si entiendo cómo se movió, igual entiendo cómo pararlo.»',
        repl:[['técnica de laboratorio','epidemióloga'],['la técnica','la epidemióloga']] },
      { id:'quimica', job:'química forense', image:'elena', look:'gorra roja, guantes en el bolsillo, ojeras',
        hook:'quiere una prueba que nadie pueda tapar con un comunicado',
        line:'{name} huele un vial, lo etiqueta y lo guarda como una prueba judicial. «Esto, en un juicio, vale más que mil comunicados.»',
        repl:[['técnica de laboratorio','química forense'],['la técnica','la química']] },
    ],
    noa: [
      { id:'astronoma', job:'astrónoma aficionada', image:'noa', look:'gorro de lana amarillo, telescopio al hombro',
        hook:'quiere que alguien diga en voz alta que ella tenía razón', line:null, repl:[] },
      { id:'profesora_fisica', job:'profesora de física', image:'noa', look:'gorro de lana amarillo, pizarra portátil, tiza en los dedos',
        hook:'quiere dar su última clase, aunque sea a una sola persona',
        line:'{name} explica el pulso con ecuaciones en una servilleta. «No es magia. Es frecuencia. Y la frecuencia se apaga.»',
        repl:[['astrónoma aficionada','profesora de física'],['la astrónoma','la profesora'],['la del telescopio','la de la pizarra']] },
      { id:'radioaficionada', job:'radioaficionada', image:'noa', look:'gorro de lana amarillo, auriculares enormes, antena casera',
        hook:'quiere que su señal llegue fuera del cerco una última vez',
        line:'{name} escucha el pulso por los auriculares y marca el ritmo con un dedo. «Lo oigo. Late. Y todo lo que late se puede desafinar.»',
        repl:[['astrónoma aficionada','radioaficionada'],['la astrónoma','la radioaficionada'],['la del telescopio','la de los auriculares']] },
    ],
    ines: [
      { id:'bibliotecaria', job:'la bibliotecaria', image:'ines', look:'gafas de media luna, moño con un lápiz clavado',
        hook:'quiere devolver cada libro a su sitio antes del final', line:null, repl:[] },
      { id:'archivera', job:'la archivera municipal', image:'ines', look:'gafas de media luna, guantes de algodón, moño con un lápiz',
        hook:'quiere que el archivo cuente la verdad cuando nadie quede para contarla',
        line:'{name} ordena legajos como quien apuntala una casa. «Si esto se acaba, que quede escrito cómo fue. Sin comunicados.»',
        repl:[['la bibliotecaria','la archivera'],['Bibliotecaria','Archivera']] },
      { id:'librera', job:'la librera de viejo', image:'ines', look:'gafas de media luna, chal, moño con un lápiz clavado',
        hook:'quiere salvar tres libros. Solo tres. Ya sabe cuáles',
        line:'{name} acaricia los lomos como quien cuenta cabezas en un refugio. «Cada libro que se pierde es una persona que deja de hablar.»',
        repl:[['la bibliotecaria','la librera'],['Bibliotecaria','Librera']] },
    ],
    hector: [
      { id:'guarda', job:'guarda forestal', image:'hector', look:'uniforme verde, hacha al cinturón, barba canosa',
        hook:'quiere que el bosque sobreviva aunque la ciudad no', line:null, repl:[] },
      { id:'bombero_forestal', job:'bombero forestal', image:'hector', look:'uniforme chamuscado, hacha al cinturón, barba canosa',
        hook:'quiere apagar el último fuego del bosque con sus manos',
        line:'{name} mira el humo como un parte meteorológico. «El fuego avisa. Los muertos, no. Por eso prefiero el fuego.»',
        repl:[['guarda forestal','bombero forestal'],['el guarda','el bombero']] },
    ],
    dario: [
      { id:'piloto', job:'piloto sanitario', image:'dario', look:'mono de vuelo, pierna vendada, gafas de sol en la frente',
        hook:'quiere sacar a su hermana de la ciudad cueste lo que cueste', line:null, repl:[] },
      { id:'lector', job:'el que leyó el hechizo', image:'dario', look:'joven, ojeras de tres noches, manos manchadas de tinta',
        hook:'quiere deshacer lo que hizo aunque le cueste el nombre', line:null, repl:[] },
    ],
    ruiz: [
      { id:'cura', job:'el cura', image:'casa_vieja', look:'sotana remangada, manos de albañil',
        hook:'quiere creer una última vez, pero de verdad', line:null, repl:[] },
    ],
    sara: [
      { id:'periodista', job:'periodista', image:'bar', look:'grabadora, libreta, ojeras de guardia',
        hook:'quiere publicar la historia aunque la lea una sola persona', line:null, repl:[] },
      { id:'fotografa', job:'fotógrafa de prensa', image:'bar', look:'cámara al cuello, libreta, ojeras de guardia',
        hook:'quiere una foto que nadie pueda desmentir',
        line:'{name} dispara la cámara sin flash, por costumbre y por respeto. «Si no hay foto, dirán que no pasó.»',
        repl:[['periodista','fotógrafa de prensa'],['la periodista','la fotógrafa']] },
    ],
    bruno: [
      { id:'guardia', job:'guardia de seguridad', image:'cerco', look:'uniforme arrugado, porra',
        hook:'quiere terminar su turno como si nada, una última vez', line:null, repl:[] },
    ],
    andres: [
      { id:'marido', job:'marido de Lucía', image:'zombi2', look:'gorra de la planta, barba de tres días',
        hook:'—', line:null, repl:[] },
    ],
    ivan: [
      { id:'cazador', job:'cazador', image:'zombi1', look:'chaqueta de camuflaje, mano vendada con un trapo',
        hook:'quiere que su perro lo reconozca una última vez', line:null, repl:[] },
      { id:'setero', job:'setero', image:'zombi1', look:'cesta al brazo, mano vendada con un trapo',
        hook:'quiere volver al bosque sin que el bosque lo llame',
        line:'{name} conoce cada rincón húmedo del bosque. «Entré a por setas. Salí con un pulso en la cabeza. Mal cambio.»',
        repl:[['cazador','setero'],['el cazador','el setero']] },
    ],
    vera: [
      { id:'subestacion', job:'la electricista de la subestación', image:'vera', placeImage:'subestacion',
        look:'chaleco naranja, linterna frontal, alicates aislados en la mano',
        hook:'quiere devolver la luz al refugio una última noche entera',
        line:'{name} escucha el zumbido de los transformadores como quien escucha un corazón. «Mientras esto suene, la ciudad todavía tiene pulso», dice, y aprieta los alicates.',
        repl:[] },
      { id:'deposito', job:'la fontanera del depósito', image:'vera', placeImage:'deposito',
        look:'botas de agua, chaleco naranja, una llave inglesa enorme',
        hook:'quiere que ningún refugio se quede sin agua antes del final',
        line:'El depósito huele a hierro mojado y a cloro. {name} gira una válvula con todo el cuerpo y escucha la tubería: «El agua también sabe huir, si le abres el camino correcto».',
        repl:[['Subestación de Vera','Depósito de agua de {name}'],['la subestación','el depósito de agua'],['La subestación','El depósito de agua'],['subestación','depósito de agua'],['la electricista','la fontanera'],['los transformadores','las tuberías']] },
      { id:'centralita', job:'la operadora de la centralita', image:'vera', placeImage:'subestacion',
        look:'auriculares enormes, chaleco naranja, libreta de frecuencias',
        hook:'quiere que una voz de dentro salga fuera del cerco una última vez',
        line:'{name} se quita un auricular y te hace escuchar la estática. «Entre tanto ruido hay gente llamando», susurra. «Solo hay que saber en qué frecuencia lloran».',
        repl:[['Subestación de Vera','Centralita de {name}'],['la subestación','la centralita'],['La subestación','La centralita'],['subestación','centralita'],['la electricista','la operadora']] },
    ],
    mateo: [
      { id:'cochera', job:'el conductor de autobús', image:'mateo', placeImage:'cochera',
        look:'barba canosa, mono azul, una llave inglesa que parece una espada corta',
        hook:'quiere hacer una última ruta y no dejar a nadie en la parada',
        line:'{name} acaricia el volante del autobús como quien saluda a un animal viejo. «Este trasto conoce la ciudad mejor que el ejército», dice. «Solo necesita que lo dejen salir».',
        repl:[] },
      { id:'estacion', job:'el maquinista de cercanías', image:'mateo', placeImage:'estacion',
        look:'barba canosa, gorra de maquinista, linterna de señales',
        hook:'quiere poner el tren en marcha aunque sea solo hasta la siguiente estación',
        line:'En el andén, {name} mira las vías como quien lee una carta que ya conoce de memoria. «Un tren no necesita permiso para seguir recto», murmura. «Necesita corriente y valor».',
        repl:[['Cochera de Mateo','Estación de {name}'],['la cochera','la estación'],['La cochera','La estación'],['cochera','estación'],['el conductor de autobús','el maquinista'],['el autobús','el tren'],['un autobús','un tren']] },
      { id:'gasolinera', job:'el de la gasolinera', image:'mateo', placeImage:'cochera',
        look:'barba canosa, mono azul manchado de combustible, guantes gruesos',
        hook:'quiere repartir el último combustible entre quien de verdad lo necesite',
        line:'{name} huele el aire junto a los surtidores y niega con la cabeza. «Aquí el combustible vale más que el dinero y menos que una promesa», dice, cerrando la garrafa con cuidado.',
        repl:[['Cochera de Mateo','Gasolinera de {name}'],['la cochera','la gasolinera'],['La cochera','La gasolinera'],['cochera','gasolinera'],['el conductor de autobús','el de la gasolinera']] },
    ],
    clara: [
      { id:'residencia', job:'la cuidadora de la residencia', image:'clara', placeImage:'residencia',
        look:'pelo rizado, bufanda roja, manos que calman solo con tocar',
        hook:'quiere que sus mayores duerman una noche sin escuchar la horda',
        line:'{name} arropa a una anciana y le habla como si fuera una tarde cualquiera. «Ellos ya sobrevivieron a una guerra», te dice después. «No pienso dejar que esta los encuentre solos».',
        repl:[] },
      { id:'polideportivo', job:'la entrenadora del polideportivo', image:'clara', placeImage:'polideportivo',
        look:'pelo rizado, bufanda roja, silbato y una lista de turnos',
        hook:'quiere que el polideportivo sea refugio y no una trampa',
        line:'{name} organiza colchonetas, agua y guardias con voz de entrenadora antes de un partido imposible. «Aquí nadie duerme solo», dice. «Esa es la primera norma y la última».',
        repl:[['Residencia de Clara','Polideportivo de {name}'],['la residencia','el polideportivo'],['La residencia','El polideportivo'],['residencia','polideportivo'],['la cuidadora','la entrenadora']] },
      { id:'centro_civico', job:'la voluntaria del centro cívico', image:'clara', placeImage:'residencia',
        look:'pelo rizado, bufanda roja, chaleco de voluntaria lleno de bolsillos',
        hook:'quiere encontrar a cada niño perdido de su lista',
        line:'{name} repasa una lista de nombres con el dedo y tacha uno con una sonrisa cansada. «Cada nombre que aparece es una noche que se gana», dice, guardando el papel junto al corazón.',
        repl:[['Residencia de Clara','Centro cívico de {name}'],['la residencia','el centro cívico'],['La residencia','El centro cívico'],['residencia','centro cívico'],['la cuidadora','la voluntaria']] },
    ],
  };
  // En grimorio, Darío es el lector y Héctor cabo del cerco; en meteorito,
  // Darío pilota y Héctor guarda el bosque. La variante se elige entre las
  // que encajan con el origen para no romper la historia.
  var VARIANT_BY_ORIGIN = {
    grimorio: { dario: 'lector', hector: null },
    meteorito: { dario: 'piloto' },
    laboratorio: {},
  };
  function assignCast(state) {
    var def = originDef(state);
    var used = {};
    state.cast = state.cast || {};
    Object.keys(state.cast).forEach(function (id) {
      if (state.cast[id] && state.cast[id].name) used[state.cast[id].name.replace(/^Padre /, '')] = true;
    });
    Object.keys(def.npcs).forEach(function (id) {
      if (state.cast[id]) return; // migración: no renombrar a quien ya conoces
      var gender = NPC_GENDER[id] || 'f';
      var pool = NAME_POOLS[gender].filter(function (n) { return !used[n]; });
      var name = pool[Math.floor(rngNext(state) * pool.length)] || CANONICAL[id] || id;
      used[name] = true;
      if (id === 'ruiz') name = 'Padre ' + SURNAMES[Math.floor(rngNext(state) * SURNAMES.length)];
      var variants = ROLE_VARIANTS[id] || [{ id:'base', job:'', image:null, look:def.npcs[id].look || '', hook:'', line:null, repl:[] }];
      var forced = (VARIANT_BY_ORIGIN[state.origin] || {})[id];
      var variant = forced ? (variants.find(function (v) { return v.id === forced; }) || variants[0])
        : variants[Math.floor(rngNext(state) * variants.length)];
      // Héctor en grimorio es cabo del cerco: variante propia sin renombrar rol.
      if (state.origin === 'grimorio' && id === 'hector') {
        variant = { id:'cabo', job:'cabo del cerco', image:'cerco',
          look:'uniforme arrugado, barba de guardia larga',
          hook:'quiere no tener que disparar a un vecino',
          line:'{name} lleva el uniforme como quien lleva una deuda. «Órdenes», dice, y suena a disculpa.',
          repl:[['guarda forestal','cabo del cerco']] };
      }
      if (state.origin === 'grimorio' && id === 'noa') {
        variant = { id:'mensajera', job:'la mensajera', image:'noa',
          look:'quince años, mochila enorme, zapatillas rotas',
          hook:'quiere que los adultos la escuchen una vez entera',
          line:'{name} llega sin aliento, con la mochila golpeándole la espalda. «Sé un camino que no sale en vuestros mapas. Escuchadme esta vez.»',
          repl:[['astrónoma aficionada','mensajera'],['la astrónoma','la mensajera']] };
      }
      state.cast[id] = { name: name, variant: variant.id, job: variant.job,
        image: variant.image, placeImage: variant.placeImage || null,
        look: variant.look, hook: variant.hook, line: variant.line, repl: variant.repl || [] };
    });
    return state.cast;
  }
  function castOf(state, id) {
    if (!state.cast) assignCast(state);
    return state.cast[id] || null;
  }
  function firstName(state, id) {
    var c = castOf(state, id);
    return c ? c.name.replace(/^Padre /, '') : (CANONICAL[id] || id);
  }
  // Reescribe un texto canónico con el reparto de esta partida: primero las
  // frases de variante (farmacia→clínica veterinaria…) y luego los nombres.
  function narrate(state, text) {
    if (text == null) return text;
    var out = String(text);
    if (!state.cast) return out;
    Object.keys(state.cast).forEach(function (id) {
      var c = state.cast[id];
      (c.repl || []).forEach(function (pair) {
        // Por palabra/frase completa: «bar» no debe tocar «barrio» ni
        // «barricada» al convertirse en panadería.
        var escRe = pair[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        var re = new RegExp('(?<![A-Za-zÁÉÍÓÚÜÑáéíóúüñ])' + escRe +
          '(?![A-Za-zÁÉÍÓÚÜÑáéíóúüñ])', 'g');
        out = out.replace(re, pair[1].split('{name}').join(firstName(state, id)));
      });
    });
    // Dos pasadas con marcadores: si el nuevo Héctor se llama Darío y el
    // nuevo Darío se llama Pablo, no deben pisarse entre sí.
    Object.keys(state.cast).forEach(function (id) {
      var canon = CANONICAL[id];
      if (canon) out = out.split(canon).join('\u0001' + id + '\u0002');
    });
    Object.keys(state.cast).forEach(function (id) {
      out = out.split('\u0001' + id + '\u0002').join(firstName(state, id));
    });
    // «Padre Ruiz» con apellido nuevo, y «marido de X» ya resuelto arriba.
    if (state.cast.ruiz) out = out.split('Padre ' + firstName(state, 'ruiz')).join(state.cast.ruiz.name);
    return out;
  }

  // Vínculo personal del protagonista: alguien a quien buscar o proteger.
  var BONDS = {
    hermana: { name: 'Tu hermana, al otro lado del cerco', desc: 'Ella está fuera del cerco y tú estás dentro, y cada día que pasa sin noticias pesa más que el propio miedo a la horda.',
      line: 'En la oscuridad piensas en tu hermana, al otro lado del cerco, mirando las vallas desde fuera mientras los focos barren la calle. Su imagen te sirve de brújula cuando el miedo intenta decidir por ti.' },
    hijo: { name: 'Tu hijo, con su abuela en el barrio alto', desc: 'No sabes si el barrio alto sigue en pie ni si tu hijo sigue a salvo con su abuela, y necesitas averiguarlo antes de que sea tarde.',
      line: 'En la oscuridad piensas en tu hijo, dormido quizá en casa de su abuela mientras los gemidos suben desde las calles bajas. Cada decisión que tomas pasa primero por esa puerta.' },
    madre: { name: 'Tu madre, que no quiso evacuar', desc: '«De mi casa no me echa ni el ejército», dijo. Y era verdad.',
      line: 'En la oscuridad piensas en tu madre, atrincherada en su casa con la radio encendida y el orgullo haciendo de barricada. Salvarla también forma parte de salir de aquí.' },
    pareja: { name: 'Tu pareja, de guardia la noche del brote', desc: 'No volvió del turno la noche en que empezó el brote, y nadie ha sabido decirte si se escondió, si la evacuaron o si la mordida la alcanzó.',
      line: 'En la oscuridad piensas en tu pareja, que no volvió del turno la noche del brote, y te preguntas si estará escondida o vagando entre la carne muerta. Buscar una respuesta también es una forma de seguir vivo.' },
  };


  // ---- Acompañante que aporta y se nota ----
  var COMPANION_SKILLS = {
    marta: { skill: 'cocina y refugio', combat: 'cubre tu espalda con lo que tenga a mano',
      registrar: 'vigila la puerta mientras registras y tose si viene alguien',
      social: 'conoce a todo el barrio y eso abre bocas',
      noche: 'hace el primer turno de guardia sin que se lo pidas' },
    lucia: { skill: 'medicina y calma', combat: 'te aparta de un tirón cuando el zombi se abalanza',
      registrar: 'distingue qué medicinas valen y cuáles son peso muerto',
      social: 'su bata y su libreta imponen respeto',
      noche: 'te revisa las heridas antes de dormir, sin hacer drama' },
    tomas: { skill: 'barrio y despensa', combat: 'grita el aviso justo antes de que te agarren',
      registrar: 'sabe qué cajón mirar primero en cada casa del barrio',
      social: 'todo el mundo le debe o le ha debido algo',
      noche: 'atranca la puerta con muebles y con método' },
    hector: { skill: 'bosque y fuerza', combat: 'mete el hacha entre tú y el zombi',
      registrar: 'escucha el bosque mientras tú revuelves',
      social: 'su uniforme abre controles y cierra discusiones',
      noche: 'duerme con un ojo abierto, como los guardas de verdad' },
    noa: { skill: 'percepción y datos', combat: 'cuenta el ritmo del pulso y te avisa del agarre',
      registrar: 'nota el detalle que no encaja antes que tú',
      social: 'dice la verdad con datos, y eso desarma',
      noche: 'escucha la noche y distingue qué ruidos son gente' },
    elena: { skill: 'ciencia', combat: 'sabe dónde no hay que tocar a un infectado',
      registrar: 'reconoce reactivos y muestras al primer vistazo',
      social: 'habla el idioma de la planta y de los comunicados',
      noche: 'revisa notas hasta que se le cierran los ojos' },
    ines: { skill: 'saber y memoria', combat: 'recita la frase que hace dudar a lo que sea que te ataca',
      registrar: 'recuerda en qué estantería estaba cada cosa',
      social: 'cita de memoria y la gente escucha',
      noche: 'lee en voz baja y la noche parece menos noche' },
    dario: { skill: 'pilotaje y nervio', combat: 'se mueve como quien ha salido de sitios peores',
      registrar: 'revisa salidas y tejados mientras tú buscas',
      social: 'su mono de vuelo hace que le crean lo imposible',
      noche: 'duerme a ratos, como en los turnos de guardia' },
    sara: { skill: 'preguntas y contactos', combat: 'grita y graba: hasta un zombi duda un segundo',
      registrar: 'fotografía lo importante y descarta lo demás',
      social: 'pregunta hasta que la verdad se cansa',
      noche: 'transcribe notas y te cuenta lo que ha oído' },
    ruiz: { skill: 'calma y manos', combat: 'se interpone con una serenidad que descoloca',
      registrar: 'apuntala y ordena mientras tú buscas',
      social: 'la gente le confiesa cosas sin darse cuenta',
      noche: 'reza en voz baja, por si acaso, y duermes mejor' },
    ivan: { skill: 'bosque y sigilo', combat: 'conoce cómo se mueven los que siguen el pulso',
      registrar: 'huele el peligro antes de oírlo',
      social: 'los del refugio le escuchan porque volvió de allí',
      noche: 'escucha el pulso y avisa si cambia' },
    bruno: { skill: 'fuerza y control', combat: 'pone la porra donde tiene que estar',
      registrar: 'cubre la puerta con el cuerpo entero',
      social: 'su uniforme todavía significa algo para algunos',
      noche: 'hace rondas como si siguiera de servicio' },
    vera: { skill: 'luz, agua y máquinas', combat: 'apaga o enciende lo justo para que el muerto pierda tu silueta',
      registrar: 'sabe qué cuadro tocar sin que salte media calle',
      social: 'todo refugio le debe luz, agua o una radio que funciona',
      noche: 'deja una luz pequeña encendida y duermes sin sobresaltos' },
    mateo: { skill: 'rutas y motores', combat: 'te mete tras una puerta de vehículo en el momento exacto',
      registrar: 'revisa salidas, combustible y ruedas mientras tú buscas',
      social: 'conoce a cada conductor, vigilante y portero de la ruta',
      noche: 'duerme sentado, listo para arrancar si la horda aprieta' },
    clara: { skill: 'cuidado y calma', combat: 'te aparta con una firmeza que no parece de su tamaño',
      registrar: 'distingue qué medicinas y mantas merecen sitio en la mochila',
      social: 'la gente le confía a sus mayores y a sus niños, y eso abre puertas',
      noche: 'pasa lista en voz baja y el miedo se ordena un poco' },
    andres: { skill: '—', combat: '—', registrar: '—', social: '—', noche: '—' },
  };
  function companionInfo(state) {
    if (!state.companion) return null;
    var id = state.companion;
    var info = COMPANION_SKILLS[id] || { skill: 'compañía', combat: 'te cubre', registrar: 'vigila', social: 'te respalda', noche: 'hace guardia' };
    return { id: id, name: firstName(state, id), skill: info.skill, info: info,
      hook: (castOf(state, id) || {}).hook || '' };
  }
  function noteHelp(state, line) {
    if (!state.stats.companionHelps) state.stats.companionHelps = 0;
    state.stats.companionHelps++;
    state.stats.lastHelp = line;
    addLog(state, 'mech', 'Acompañante: ' + line + ' (ayudas registradas: ' + state.stats.companionHelps + ').');
    return line;
  }
  // Intervención visible del acompañante según la acción elegida.
  function companionIntervene(state, opt) {
    var c = companionInfo(state);
    if (!c || !opt) return null;
    var id = opt.id || '';
    if (id.indexOf('registrar_') === 0) {
      var place = state.place;
      if (state.places[place]) state.places[place].noise = Math.max(0, state.places[place].noise - 1);
      return noteHelp(state, c.name + ' ' + c.info.registrar + ', y gracias a esa vigilancia puedes registrar sin que cada cajón suene como una alarma.');
    }
    if (/barricar|descansar|comer|sopa/.test(id)) {
      state.fear = clamp(state.fear - 3, 0, 100);
      return noteHelp(state, c.name + ' se sienta a tu lado y, sin decir gran cosa, consigue que el miedo afloje lo bastante para que vuelvas a pensar con claridad.');
    }
    if (opt.move && optionRisk(state, opt).level >= 2) {
      return noteHelp(state, c.name + ' te agarra del brazo antes de salir y susurra: «Espera, escucha un momento». Entonces oyes el arrastre de unos pies que no deberían estar caminando.');
    }
    if (optionIcon(state, opt) && state.stats.escenas % 3 === 0) {
      return noteHelp(state, c.name + ' mira lo que estás a punto de hacer y asiente con gravedad: «Eso nos acerca a salir de aquí, así que no lo dejemos para mañana».');
    }
    return null;
  }

  // ---- Iconos de paso clave y riesgo de la decisión ----
  var KEY_ICONS = [
    [/bater[ií]a/, '🔋'], [/contenedor/, '🧰'], [/combustible|garrafa/, '⛽'],
    [/helic[oó]ptero|despeg|pilote|piloto/, '🚁'], [/llave/, '🔑'],
    [/muestra|vial/, '🧪'], [/cuaderno|datos|transcrip/, '📓'],
    [/grimorio/, '📕'], [/ritual|contrahechizo|velas|sal gruesa|c[ií]rculo/, '🕯️'],
    [/fragmento|meteorito|cr[aá]ter/, '☄️'], [/guantes/, '🧤'],
    [/cura|ant[ií]doto|sintetiz|neutralizar/, '💊'], [/cerco|convoy|pase/, '🪖'],
    [/t[uú]nel/, '🕳️'], [/campana/, '🔔'], [/reactivos|laboratorio/, '⚗️'],
    [/antibi[oó]ticos|medicinas|vendas/, '🩹'], [/pistola|balas/, '🔫'],
    [/radio|locuci/, '📻'], [/mapa/, '🗺️'],
  ];
  function optionIcon(state, o) {
    // Sin conocimiento no hay icono que filtre el paso clave.
    if (o.label && conceal(state, o.label) !== o.label) return null;
    if (o.icon) return o.icon;
    var hay = ((o.id || '') + ' ' + (o.label || '')).toLowerCase();
    var fx = JSON.stringify(o.effects || []) + JSON.stringify(o.check || {});
    for (var i = 0; i < KEY_ICONS.length; i++) {
      if (KEY_ICONS[i][0].test(hay)) return KEY_ICONS[i][1];
    }
    // Objeto clave que la opción entrega o exige.
    var keyItems = { bateria:'🔋', contenedor:'🧰', combustible:'⛽', llave:'🔑',
      llave_biblioteca:'🔑', muestra:'🧪', cuaderno:'📓', datos:'📓', grimorio:'📕',
      transcripcion:'📓', guantes:'🧤', reactivos:'⚗️', pase_convoy:'🪖',
      mapa_tunel:'🗺️', campana:'🔔', fragmento:'☄️' };
    var ids = Object.keys(keyItems);
    for (var j = 0; j < ids.length; j++) {
      if (fx.indexOf('"' + ids[j] + '"') >= 0 || fx.indexOf("'" + ids[j] + "'") >= 0) return keyItems[ids[j]];
    }
    return null;
  }
  var RISK_PROB = [0, 0.12, 0.32, 0.75];
  // Nivel 0-3: 🧟 baja, 🧟🧟 media, 🧟🧟🧟 casi seguro. La percepción
  // (propia o del acompañante) da la estimación exacta; sin ella, la
  // estimación puede irse un nivel y se marca con «?».
  function optionRisk(state, o) {
    var level = 0, id = o.id || '', label = (o.label || '').toLowerCase();
    if (o.combat || o.goto === 'encuentro') level = 3;
    else if (/colarse|forzar|despeg|cruzar|neutralizar|sintesis|ritual/.test(id) ||
             /colarte|forzar|cruzar el cerco|despegar/.test(label)) level = 2;
    else if (id.indexOf('registrar_') === 0) {
      level = state.day >= 4 ? 2 : state.day >= 1 ? 1 : 0;
      var p = state.places[state.place];
      if (p && p.noise >= 4) level = Math.min(3, level + 1);
    } else if (o.move) {
      var dest = state.places[o.goto];
      level = state.day >= 5 ? 2 : state.day >= 1 ? 1 : 0;
      if (dest && dest.noise >= 4) level = Math.min(3, level + 1);
      if (o.goto === 'cerco' || o.goto === 'crater' || o.goto === 'bosque') level = Math.max(level, state.day >= 1 ? 2 : 1);
    } else if (/pelea|defender|cruzar/.test(id)) level = 3;
    if (phaseOf(state) === 'noche' && level > 0) level = Math.min(3, level + 1);
    if (state.day === 0 && !o.combat) level = Math.min(level, 1);
    var c = companionInfo(state);
    var exact = hasTag(state, 'percepcion') || (c && /percepción|bosque|sigilo/.test(c.skill));
    var shown = level;
    if (!exact && level > 0) {
      // Estimación borrosa determinista: puede quedarse corta o pasarse.
      var h = 0, key = state.sceneId + '|' + id + '|' + state.day;
      for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
      shown = clamp(level + (h % 3) - 1, 1, 3);
    }
    return { level: level, shown: shown, prob: o.combat ? 1 : RISK_PROB[level],
      exact: !!exact, label: ['sin riesgo','riesgo bajo','riesgo medio','casi seguro'][level] };
  }

  // ---- Rumores, reputación y consecuencias retardadas ----
  function makeRumors(state) {
    var byOrigin = {
      laboratorio: [
        { text: 'Dicen que la planta tiene una segunda salida por el polígono, una puerta de servicio que nadie ha visto abierta desde que empezó el contagio.', true: true },
        { text: 'Corre la voz de que el ejército evacuará el barrio alto mañana, porque un soldado se lo ha contado a su prima entre susurros.', true: false },
        { text: 'Se dice que la periodista guarda grabaciones de una fuente que trabajaba dentro de la planta y que vio la primera mordida.', true: true },
      ],
      meteorito: [
        { text: 'Dicen que el fragmento llama con más fuerza cuando cae la noche y que los muertos lo siguen como polillas alrededor de una lámpara.', true: true },
        { text: 'Alguien jura que hay otro fragmento hundido en el río y que quien lo toque se curará del contagio, aunque nadie ha vuelto para contarlo.', true: false },
        { text: 'Se dice que el helicóptero del hospital todavía puede volar si alguien consigue combustible, una batería y el valor de despegar sobre la horda.', true: true },
      ],
      grimorio: [
        { text: 'Dicen que las campanas suenan solas cuando la llamada anda buscando un nombre nuevo entre los vivos.', true: true },
        { text: 'Corre el rumor de que, si cruzas el cerco recitando el hechizo al revés, los muertos pasarán a tu lado sin verte.', true: false },
        { text: 'Se dice que el túnel del colegio sigue abierto bajo el colector y que por él se puede salir sin cruzar las vallas del ejército.', true: true },
      ],
    };
    return (byOrigin[state.origin] || []).map(function (r) {
      return { text: r.text, true: r.true, known: false };
    });
  }
  function reputation(state) {
    var vecinos = (state.stats.ayudaste.length * 2) - (state.stats.robaste.length * 3);
    var trustAvg = 0, met = 0;
    Object.keys(state.npcs).forEach(function (id) {
      if (state.npcs[id].met) { trustAvg += state.npcs[id].trust; met++; }
    });
    if (met) vecinos += Math.round((trustAvg / met - 45) / 10);
    var militares = (state.flags.oficialTeDebe ? 2 : 0) - (state.stats.robaste.some(function (x) { return /cerco|vehículo/.test(x); }) ? 3 : 0);
    function label(v) { return v >= 4 ? 'te deben favores' : v >= 1 ? 'hablan bien de ti' : v <= -4 ? 'te tienen marcado' : v <= -1 ? 'desconfían de ti' : 'aún no saben qué pensar de ti'; }
    return { vecinos: vecinos, militares: militares,
      vecinosLabel: label(vecinos), militaresLabel: label(militares) };
  }
  function scheduleDelayed(state, kind, what) {
    if (!state.pending) state.pending = [];
    var key = kind + '|' + what;
    if (state.pending.some(function (x) { return x.key === key; })) return;
    if (kind === 'ayudaste') {
      state.pending.push({ key: key, day: state.day + 1, kind: kind, what: what,
        text: 'Al amanecer descubres que el favor que hiciste (' + what + ') ha vuelto en silencio, porque alguien ha dejado comida y vendas junto a tu puerta con una nota que solo dice «gracias».',
        effects: [['item', 'comida'], ['item', 'vendas'], ['fear', -6]] });
    } else if (kind === 'robaste') {
      state.pending.push({ key: key, day: state.day + 1, kind: kind, what: what,
        text: 'Al amanecer notas que lo de ' + what + ' ya se sabe en todo el barrio, porque las miradas duran un segundo más de lo normal y una puerta que ayer se abría hoy permanece cerrada.',
        effects: [['fear', 8]] });
    }
  }
  function processDelayed(state) {
    if (!state.pending) return;
    var due = state.pending.filter(function (x) { return x.day <= state.day; });
    state.pending = state.pending.filter(function (x) { return x.day > state.day; });
    due.forEach(function (x) {
      addLog(state, x.kind === 'ayudaste' ? 'info' : 'danger', x.text);
      applyEffects(state, x.effects);
    });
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
      day: 0, calendar: 7, actionsPerDay: 14, actionsLeft: 14,
      health: 100, fear: 10, tired: 15,
      items: [], flags: {}, clues: [], log: [],
      npcs: {}, places: {}, clocks: { infeccion: 0, cerco: 0, horda: 0 },
      companion: null, place: def.startPlace, sceneId: def.startScene, outcome: null, pendingOutcome: null, prevOutcome: null, prevScene: null, chapterSeenDay: null,
      returnTo: null, ending: null, dead: false, finished: false,
      stats: { ayudaste: [], robaste: [], promesas: [], combates: 0, escenas: 0, decisiones: [],
        companionHelps: 0, lastHelp: null },
      bond: opts.bond && BONDS[opts.bond] ? opts.bond
        : Object.keys(BONDS)[Math.abs(opts.seed || 1) % Object.keys(BONDS).length],
      reputation: { vecinos: 0, militares: 0 }, pending: [], rumors: [], optionUse: {}, sinceCombat: 0,
      cure: { verdad: false, muestra: false, cuaderno: false, cientifica: false, alternativa: false, laboratorio: false, sintetizada: false },
      knowledge: {}, knowledgeDay: {}, routePlan: null, prepared: {}, attempts: {},
      beatsDone: {}, nightPending: false, nightBonus: 0, aftermath: null,
      cluesNarrated: true, trace: [], tracePartial: false, returnStack: [],
    };
    Object.keys(def.npcs).forEach(function (id) {
      var n = def.npcs[id];
      state.npcs[id] = { trust: n.trust0 || 40, stage: 0, alive: true, met: false, infected: !!n.infected0, companion: false };
    });
    Object.keys(def.places).forEach(function (id) {
      state.places[id] = { visits: 0, noise: 0, looted: 0, known: !!def.places[id].known0, danger: 0 };
    });
    assignCast(state);
    generateRoutePlan(state);
    tracePush(state, { t: 'inicio', day: 0, build: BUILD, seed: state.seed,
      origin: origin, profession: profession, traits: traits.slice(), bond: state.bond,
      routePlan: traceClone(state.routePlan), cast: traceClone(state.cast),
      snapshot: traceSnapshot(state) });
    addLog(state, 'info', 'Día 0. Origen desconocido. Profesión: ' + PROFESSIONS[profession].name +
      '; rasgos: ' + traits.map(function (t) { return TRAITS[t].name; }).join(', ') + '.');
    state.rumors = makeRumors(state);
    enterScene(state, state.sceneId, true);
    return state;
  }

  function addLog(state, type, text) {
    state.log.push({ type: type, text: narrate(state, text), day: state.day, phase: phaseOf(state) });
    if (state.log.length > 220) state.log.splice(0, state.log.length - 220);
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function applyEffect(state, ef) {
    if (!ef) return;
    var k = ef[0];
    if (k === 'flag') state.flags[ef[1]] = ef.length > 2 ? ef[2] : true;
    else if (k === 'item') { if (!state.items.includes(ef[1])) { state.items.push(ef[1]); addLog(state, 'info', 'Guardas ' + itemName(state, ef[1]).toLowerCase() + ' en la mochila, con el cuidado de quien sabe que cualquier objeto puede marcar la diferencia entre salir o quedarse.'); } }
    else if (k === 'removeItem') state.items = state.items.filter(function (i) { return i !== ef[1]; });
    else if (k === 'trust') { var n = state.npcs[ef[1]]; if (n) { n.trust = clamp(n.trust + ef[2], 0, 100); addLog(state, 'mech', 'Confianza de ' + npcName(state, ef[1]) + ' ' + (ef[2] >= 0 ? '+' : '') + ef[2] + ' → ' + n.trust + '.'); } }
    else if (k === 'fear') { var d = ef[1] > 0 && hasTag(state, 'calma') && state.traits.includes('sangre_fria') ? Math.ceil(ef[1] / 2) : ef[1]; state.fear = clamp(state.fear + d, 0, 100); addLog(state, 'mech', 'Miedo ' + (d >= 0 ? '+' : '') + d + ' → ' + state.fear + (d !== ef[1] ? ' (sangre fría: era +' + ef[1] + ')' : '') + '.'); }
    else if (k === 'health') { state.health = clamp(state.health + ef[1], 0, 100); addLog(state, ef[1] < 0 ? 'danger' : 'mech', 'Salud ' + (ef[1] >= 0 ? '+' : '') + ef[1] + ' → ' + state.health + '.'); if (state.health <= 0) die(state, ef[2] || 'Las heridas te vencieron.'); }
    else if (k === 'tired') { state.tired = clamp(state.tired + ef[1], 0, 100); addLog(state, 'mech', 'Cansancio ' + (ef[1] >= 0 ? '+' : '') + ef[1] + ' → ' + state.tired + '.'); }
    else if (k === 'noise') { var p = state.places[ef[1]]; if (p) { p.noise += ef[2]; addLog(state, 'mech', 'Ruido en ' + placeName(state, ef[1]) + ': +' + ef[2] + ' → ' + p.noise + '. La horda derivará hacia allí.'); } }
    else if (k === 'clock') { state.clocks[ef[1]] = (state.clocks[ef[1]] || 0) + ef[2]; addLog(state, 'mech', 'Reloj «' + ef[1] + '» +' + ef[2] + ' → ' + state.clocks[ef[1]] + '.'); }
    else if (k === 'clue') { var clueText = narrate(state, ef[1]); if (!state.clues.includes(clueText)) { state.clues.push(clueText); addLog(state, 'mech', 'Indicio del origen registrado: ' + clueText + ' (' + state.clues.length + ' en total).'); } }
    else if (k === 'npcStage') { if (state.npcs[ef[1]]) state.npcs[ef[1]].stage = ef[2]; }
    else if (k === 'npcAlive') { if (state.npcs[ef[1]]) { state.npcs[ef[1]].alive = !!ef[2]; if (!ef[2]) addLog(state, 'danger', npcName(state, ef[1]) + ' ha muerto, y el silencio que deja atrás pesa más que los gemidos que se oyen en la calle.'); } }
    else if (k === 'npcInfected') { if (state.npcs[ef[1]]) state.npcs[ef[1]].infected = !!ef[2]; }
    else if (k === 'met') { if (state.npcs[ef[1]]) state.npcs[ef[1]].met = true; }
    else if (k === 'companion') setCompanion(state, ef[1]);
    else if (k === 'cure') { state.cure[ef[1]] = ef.length > 2 ? ef[2] : true;
      var th = (originDef(state).thread || []).find(function (x) { return x[0] === ef[1]; });
      addLog(state, 'mech', 'Hilo principal: «' + (th ? th[1] : ef[1]) + '» conseguido.'); }
    else if (k === 'stat') { var arr = state.stats[ef[1]];
      if (Array.isArray(arr) && !arr.includes(ef[2])) { arr.push(ef[2]);
        if (ef[1] === 'ayudaste' || ef[1] === 'robaste') scheduleDelayed(state, ef[1], ef[2]); } }
    else if (k === 'log') addLog(state, ef[1], ef[2]);
    else if (k === 'place') { state.place = ef[1]; if (state.places[ef[1]]) state.places[ef[1]].known = true; }
    else if (k === 'loot') { var lp = state.places[ef[1]]; if (lp) { lp.looted++; addLog(state, 'mech', 'Registro nº ' + lp.looted + ' en ' + placeName(state, ef[1]) + ': ' + (lp.looted >= 3 ? 'ya no queda casi nada útil.' : 'cada vez queda menos.')); } }
    else if (k === 'sleep') sleep(state, ef[1]);
    else if (k === 'actions') { state.actionsLeft += ef[1]; state.nightBonus = (state.nightBonus || 0) + ef[1]; state.flags.nocheRobada = state.day; addLog(state, 'mech', 'Acciones +' + ef[1] + ' → quedan ' + state.actionsLeft + ' (robadas a la noche; sigue siendo de noche).'); }
    else if (k === 'know') learn(state, ef[1], ef[2] == null ? 2 : ef[2], { step: true });
    else if (k === 'rumor') { var r = (state.rumors || [])[ef[1]]; if (r && !r.known) { r.known = true; addLog(state, 'info', 'Rumores que has oído: ' + r.text); } }
    else if (k === 'prepared') { if (!state.prepared) state.prepared = {}; state.prepared[ef[1]] = ef.length > 2 ? ef[2] : true; }
    else if (k === 'attempt') { if (!state.attempts) state.attempts = {}; state.attempts[ef[1]] = (state.attempts[ef[1]] || 0) + 1; addLog(state, 'mech', 'Intento consumido: ' + ef[1] + ' (' + state.attempts[ef[1]] + '). No hay reintento gratis.'); }
    else if (k === 'finish') finish(state, ef[1]);
  }
  function applyEffects(state, list) { (list || []).forEach(function (ef) { applyEffect(state, ef); }); }

  function setCompanion(state, npcId) {
    if (state.companion && state.companion !== npcId) {
      addLog(state, 'info', npcName(state, state.companion) + ' se queda atrás mirándote desde la puerta, porque ni siquiera tú puedes cargar con todo el mundo cuando la horda aprieta.');
      if (state.npcs[state.companion]) state.npcs[state.companion].companion = false;
    }
    state.companion = npcId || null;
    if (npcId) { state.flags.companionSinceDay = state.day; state.flags.companionMoment = false; }
    if (npcId && state.npcs[npcId]) {
      state.npcs[npcId].companion = true; state.npcs[npcId].met = true;
      addLog(state, 'info', npcName(state, npcId) + ' se queda a tu lado y ajusta el paso al tuyo, porque a partir de ahora lo que os pase a uno os pasará a los dos.');
    }
  }

  function npcName(state, id) {
    var d = originDef(state).npcs[id]; if (!d) return id;
    var c = castOf(state, id);
    if (!c) return d.name;
    return c.name + (c.job ? ', ' + c.job : '');
  }
  var PLACE_PHRASE = { hospital: 'el hospital', colegio: 'el colegio refugio',
    poligono: 'el polígono', laboratorio: 'el sótano del hospital',
    mercado: 'el mercado de trueque', barrio: 'las calles del barrio',
    crater: 'la zona acordonada del bosque', tejado: 'el tejado del hospital',
    subestacion: 'la subestación', cochera: 'la cochera', residencia: 'la residencia' };
  function placePhrase(state, id) {
    if (PLACE_PHRASE[id]) return narrate(state, PLACE_PHRASE[id]);
    var name = placeName(state, id);
    return /^(La|El|Las|Los|Tu) /.test(name)
      ? name.charAt(0).toLowerCase() + name.slice(1) : name;
  }
  function placeName(state, id) {
    var d = originDef(state).places[id]; if (!d) return id;
    return narrate(state, d.name);
  }
  // Encabezado de escena sin duplicar el lugar: cuando el título de la
  // escena y el nombre del lugar son el mismo («La calle» en La calle),
  // se imprime una sola vez en cartel, franja resumen y modal.
  function headingKey(x) {
    return String(x || '').toLowerCase().normalize('NFD')
      .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function sceneHeading(prefix, title, place, suffix) {
    var parts = [];
    if (prefix) parts.push(prefix);
    if (title) parts.push(title);
    if (place && headingKey(place) !== headingKey(title)) parts.push(place);
    if (suffix) parts.push(suffix);
    return parts.join(' · ');
  }
  function itemName(state, id) {
    var d = (originDef(state).items || {})[id];
    return d ? conceal(state, narrate(state, d.name)) : id;
  }

  function sceneDef(state, id) {
    var def = originDef(state);
    var sc = def.scenes[id];
    if (!sc && id === 'companero_momento') return companionMomentScene(state);
    if (!sc) throw new Error('Escena desconocida: ' + id);
    return sc;
  }
  // Momento personal del acompañante: su mini-historia, una vez por partida.
  function companionMomentScene(state) {
    var c = companionInfo(state) || { name: 'Tu acompañante', skill: 'compañía', hook: 'tiene algo pendiente que no ha contado' };
    return {
      title: 'Un momento con ' + c.name, place: state.place,
      art: { priority: 'npc', actors: state.companion ? [state.companion] : [], ono: null,
        bubble: '¿Tienes un minuto? Es importante.' },
      text: c.name + ' te aparta un momento del ruido, de los planes y del olor a humo que se pega a la ropa. —Antes de que esto siga tengo algo pendiente: ' +
        c.hook + '. No te lo pido como estrategia, te lo pido como persona.\n\nNo forma parte del plan de escape ni de ninguna cura, pero es lo último que le queda de su vida de antes, y ha decidido confiártelo a ti.',
      options: [
        { id: 'companero_ayudar', label: 'Ayudarle con eso, aunque cueste tiempo', cost: 2, goto: '__return__',
          effects: [['flag', 'companionMoment'], ['fear', -8],
            ['log', 'narr', 'Lo hacéis juntos, sin prisa y sin testigos, mientras la ciudad contiene la respiración al otro lado de la puerta. ' + c.name + ' respira como no respiraba desde el día 0 y te dice: «Vale, ahora sí, a por tu final, que también es el mío».']] },
        { id: 'companero_escuchar', label: 'Escucharle y prometerle que, si salís, lo haréis', cost: 1, goto: '__return__',
          effects: [['flag', 'companionMoment'], ['stat', 'promesas', 'lo pendiente de ' + c.name], ['fear', -4],
            ['log', 'narr', '—Prometido queda —dice ' + c.name + ', y en una ciudad cercada por el ejército y recorrida por la horda, una promesa sincera puede sostener tanto como una barricada.']] },
        { id: 'companero_posponer', label: 'Posponerlo: primero sobrevivir', cost: 1, goto: '__return__',
          effects: [['flag', 'companionMoment'], ['fear', 6],
            ['log', 'narr', c.name + ' asiente demasiado rápido y murmura: «Claro, primero sobrevivir». Lo dice como quien guarda algo querido en un cajón que sabe que ya no volverá a abrir.']] },
      ],
    };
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
  // Opciones repetibles que, repetidas el mismo día, solo dan vueltas:
  // se retiran tras el primer uso del día (descansar, si estás agotado, no).
  var REPEAT_LIMIT = { sopa_bar: 1, observar_fragmento: 1, observar_ciudad: 1,
    mirar_bosque_cerco: 1, descansar: 1, descansar_caseta: 1, descansar_colegio: 1,
    atajo_callejon: 1, preguntar_ruiz_precio: 1, ruiz_alternativa: 1 };
  // Primera frase de una descripción: sirve de resumen cuando sigues en
  // el mismo sitio y repetir la escena entera solo arrastraría la anterior.
  function firstSentence(text) {
    var clean = String(text || '').replace(/\s+/g, ' ').trim();
    var m = clean.match(/^[^.!?…]+[.!?…]+[»”"]?/);
    return m ? m[0].trim() : clean;
  }
  function rememberScene(state, scene) {
    if (!scene) return;
    state.prevScene = { id: scene.id, title: scene.title,
      place: scene.place || state.place, day: state.day, phase: phaseOf(state),
      text: scene.sceneText || scene.text || '' };
  }
  function splitSentences(text) {
    return String(text || '').replace(/\s+/g, ' ').trim()
      .match(/[^.!?…]+[.!?…]+[»”"]?/g) || [];
  }
  function currentScene(state) {
    var sc = sceneDef(state, state.sceneId);
    var text = typeof sc.text === 'function' ? sc.text(state) : sc.text;
    // Línea propia de la variante del rol en su local, la primera visita:
    // la veterinaria no suena como la farmacéutica aunque haga lo mismo.
    var place = sc.place || state.place;
    var roleByPlace = { farmacia: 'lucia', bar: 'marta', subestacion: 'vera', cochera: 'mateo', residencia: 'clara' };
    var role = roleByPlace[place];
    var variantLine = null;
    if (role && castOf(state, role) && castOf(state, role).line &&
        state.places[place] && state.places[place].visits <= 1) {
      variantLine = castOf(state, role).line.split('{name}').join(firstName(state, role));
    }
    var keySceneRole = { elena_escena: 'elena', noa_escena: 'noa', ines_escena: 'ines' }[state.sceneId];
    if (keySceneRole && castOf(state, keySceneRole) && castOf(state, keySceneRole).line &&
        !state.flags['variantLine_' + state.sceneId]) {
      variantLine = castOf(state, keySceneRole).line.split('{name}').join(firstName(state, keySceneRole));
    }
    // La consecuencia de la última decisión se lee en la escena, no solo en
    // el log. Ya viene renombrada (sale del log), así que se antepone tal
    // cual: renombrarla otra vez pisaría nombres que coinciden con el
    // canónico de otro personaje. La línea de variante, igual.
    var opts = (typeof sc.options === 'function' ? sc.options(state) : sc.options) || [];
    opts = opts.filter(function (o) { return !o.if || o.if(state); });
    opts = opts.filter(function (o) {
      if (!o.requiresKnowledge) return true;
      return Object.keys(o.requiresKnowledge).every(function (c) {
        return know(state, c, o.requiresKnowledge[c]);
      });
    });
    // Auditoría de opciones: sin duplicados de etiqueta+destino ni dos
    // salidas al mismo sitio; cada opción debe aportar algo distinto.
    var seen = {};
    opts = opts.filter(function (o) {
      var key = o.move ? 'move|' + o.goto : (o.label || '') + '|' + (o.goto || '');
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
    opts = opts.filter(function (o) {
      // Una persuasión ya conseguida no se repite para farmear confianza.
      if ((state.doneOptions || {})[state.sceneId + '|' + (o.id || '')]) return false;
      // Pedir/negociar/convencer: una vez al día por persona y asunto.
      // También las vías alternativas y preguntas de precio: repetirlas
      // el mismo día solo daba vueltas con el texto idéntico (log de
      // Ithmn: ruiz_alternativa dos veces seguidas).
      if ((/^(pedir_|negociar_|convencer_|comprometer_|intercambio_|preguntar_)/.test(o.id || '') ||
          /_alternativa$/.test(o.id || '')) &&
          (state.optionUse || {})[state.sceneId + '|' + o.id] === state.day) return false;
      if (!REPEAT_LIMIT[o.id]) return true;
      var used = (state.optionUse || {})[state.sceneId + '|' + o.id];
      if (used !== state.day) return true;
      return o.id.indexOf('descansar') === 0 && state.tired >= 55;
    });
    var art = typeof sc.art === 'function' ? sc.art(state) : (sc.art || {});
    art = Object.assign({ place: place, priority: 'estancia', actors: [], ono: null, bubble: null }, art);
    // Imagen de la variante: la veterinaria no sale con foto de farmacia.
    if (role && castOf(state, role)) {
      var c = castOf(state, role);
      if (art.image === role || art.image === place) art.image = c.image || art.image;
      if (!art.image && art.priority === 'npc') art.image = c.image;
      if (art.priority === 'estancia' && c.placeImage) art.image = c.placeImage;
    }
    if (art.bubble) art.bubble = conceal(state, narrate(state, art.bubble));
    var sceneText = conceal(state, narrate(state, text)) + (variantLine ? '\n\n' + conceal(state, variantLine) : '');
    // «Ahora» se regenera siempre desde el estado real (lugar, día y fase
    // tras la acción), nunca desde la descripción anterior. Si sigues en
    // la misma escena el mismo día, se muestran las frases que han
    // cambiado respecto a antes de actuar —el después, no el antes— y,
    // si nada cambió en el texto, la primera frase como resumen situado.
    var prev = state.prevScene;
    var sameScene = !!(prev && prev.id === state.sceneId && state.outcome &&
      (prev.day == null || prev.day === state.day) &&
      (!prev.place || prev.place === state.place));
    var displayText = sceneText;
    if (sameScene) {
      var beforeSentences = splitSentences(prev.text).map(function (x) { return x.trim(); });
      var changed = splitSentences(sceneText).map(function (x) { return x.trim(); })
        .filter(function (x) { return x && beforeSentences.indexOf(x) < 0; });
      displayText = changed.length ? changed.slice(0, 3).join(' ') : firstSentence(sceneText);
    }
    // Tras un combate, «Ahora» sitúa el después en el lugar real: si te
    // desplazó, lo dice; si sigues ahí, no repite la descripción de antes
    // como si nada hubiera pasado.
    var after = state.aftermath;
    if (after && after.sceneId === state.sceneId && after.day === state.day && state.outcome) {
      var here = placePhrase(state, state.place);
      var afterLine = after.result === 'victoria'
        ? 'Sigues en ' + here + ', con el silencio de después pegado a las paredes y el cuerpo todavía esperando otro golpe.'
        : after.result === 'parcial'
          ? 'Sigues en ' + here + ', tocado y sin aliento, mientras el sitio recupera su ruido de siempre como si no te debiera nada.'
          : 'Estás en ' + here + ', arañado y temblando, y el lugar ya no parece el mismo que antes del encuentro.';
      if (displayText.indexOf(afterLine) < 0) displayText += '\n\n' + afterLine;
    }
    return {
      id: state.sceneId,
      place: state.place, placeName: placeName(state, state.place),
      day: state.day, phase: phaseOf(state),
      title: conceal(state, narrate(state, typeof sc.title === 'function' ? sc.title(state) : sc.title)),
      text: displayText,
      sceneText: sceneText,
      outcome: state.outcome ? conceal(state, state.outcome) : null,
      previous: prev && (state.outcome || prev.id !== state.sceneId)
        ? { id: prev.id, title: conceal(state, prev.title), place: prev.place || null,
            placeName: prev.place ? placeName(state, prev.place) : null,
            day: prev.day == null ? null : prev.day, phase: prev.phase || null,
            text: conceal(state, prev.text) } : null,
      chapter: chapterOf(state),
      art: art,
      options: opts.map(function (o, i) {
        var blocked = blockedReason(state, o);
        return { index: i, id: o.id || ('opt' + i), label: conceal(state, narrate(state, o.label)),
          cost: optionCost(state, o), hint: o.hint ? conceal(state, narrate(state, o.hint)) : null,
          blocked: blocked ? conceal(state, narrate(state, blocked)) : null,
          icon: blocked ? null : optionIcon(state, o), risk: optionRisk(state, o),
          requiresKnowledge: o.requiresKnowledge ? Object.assign({}, o.requiresKnowledge) : null };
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
    var comp = companionInfo(state);
    if (comp && check.npc !== state.companion) {
      total += 6; parts.push(comp.name + ' te respalda +6');
      noteHelp(state, comp.name + ' ' + comp.info.social + ': persuasión +6.');
    }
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
  // Ojo: el guion largo NO es sistema en general, es diálogo («—Estás
  // viendo demasiadas series, cariño —dice Lucía…»). Excluirlo dejaba
  // acciones con nombre propio sin consecuencia narrada y caían en la
  // plantilla genérica. Solo se excluye el marcador de entrada de escena
  // «— Título (día N, fase)», que sí es sistema.
  var SYSTEM_LOG = /^(▸|— .+ \(día \d+,|Combate:|Salud [+-]|Desenlace:|Mueres el día|Indicio|Director|Tiempo:|Conocimiento:|Confianza de |Miedo [+-]|Cansancio [+-]|Ruido en |Registro nº|Reloj «|Hilo principal:|Persuasión|Resolución:|Círculo \d|Acciones [+-]|Intento consumido:|Duermes \(|Gastas una bala)/;
  function outcomeLines(state, beforeSet) {
    var lines = state.log.filter(function (e) {
      if (beforeSet.has(e) || SYSTEM_LOG.test(e.text)) return false;
      if (['narr', 'info', 'danger'].includes(e.type)) return true;
      // Parte del contenido guarda su consecuencia narrativa como 'mech':
      // excluirla dejaba el cartel amarillo vacío o genérico mientras el
      // texto inferior contaba otra cosa. Las líneas de sistema, fuera;
      // la narrativa larga, dentro.
      return e.type === 'mech' && e.text.length > 80;
    }).map(function (e) { return e.text; });
    // Objetos ganados: la plantilla por objeto se repite y luego el
    // resumen narrativo la duplica. Con narrativa, la plantilla sobra;
    // sin narrativa, varios objetos se colapsan en una sola línea.
    var itemRe = /^Guardas (.+) en la mochila, con el cuidado de quien sabe/;
    var items = lines.filter(function (l) { return itemRe.test(l); });
    if (items.length) {
      var hasNarrative = lines.some(function (l) { return !itemRe.test(l); });
      lines = lines.filter(function (l) { return !itemRe.test(l); });
      if (!hasNarrative) {
        var names = items.map(function (l) { return l.match(itemRe)[1]; });
        lines.unshift(names.length === 1 ? items[0]
          : 'Guardas en la mochila ' + names.slice(0, -1).join(', ') +
            ' y ' + names[names.length - 1] +
            ', con el cuidado de quien sabe que cualquier objeto puede marcar la diferencia entre salir o quedarse.');
      }
    }
    return lines;
  }
  // Desplazamiento que el jugador no eligió (beat, noche, encuentro,
  // momento del acompañante o vuelta de una intercepción): se narra en el
  // cartel de consecuencia para que «Ahora» no parezca un teletransporte.
  function displacementLine(state, moved, beforePlace, intendedGoto) {
    if (!moved || state.finished || state.dead) return null;
    var here = placePhrase(state, state.place);
    var before = beforePlace ? placePhrase(state, beforePlace) : null;
    function de(x) { return /^el /.test(x) ? 'del ' + x.slice(3) : 'de ' + x; }
    function a(x) { return /^el /.test(x) ? 'al ' + x.slice(3) : 'a ' + x; }
    if (moved.intercepted === 'beat') {
      return state.place === beforePlace
        ? 'No llegas a salir ' + de(here) + ': algo te retiene ahí antes de que puedas seguir tu camino.'
        : 'Antes de llegar a donde ibas, el día te desvía y acabas en ' + here + '.';
    }
    if (moved.intercepted === 'noche') {
      return 'La noche te alcanza en ' + here + ' y ya no hay camino que valga hasta decidir dónde cerrar los ojos.';
    }
    if (moved.intercepted === 'encuentro') {
      return 'El encuentro te corta el paso en ' + here + ', antes de que puedas llegar a donde ibas.';
    }
    if (moved.intercepted === 'companero') {
      return 'Te apartan un momento en ' + here + ' antes de que sigas tu camino.';
    }
    if (intendedGoto === '__return__' && beforePlace && state.place !== beforePlace) {
      return 'Retomas el camino y llegas ' + a(here) + '.';
    }
    return null;
  }
  function outcomeFallback(state, opt) {
    var id = opt.id || '';
    if (id.indexOf('registrar_') === 0) return 'Revuelves cajones y estanterías con las manos temblando, pero lo que merecía la pena ya lo llevas encima y seguir haciendo ruido solo serviría para llamar a la horda.';
    if (id.indexOf('descansar') === 0) return 'Descansas un rato con la espalda contra la pared, escuchando cómo la ciudad cercada sigue moviéndose sin ti entre gemidos lejanos y sirenas que ya no vienen.';
    if (id.indexOf('barricar') === 0) return 'Barricas la puerta tablón a tablón, consciente de que el martilleo se oye en todo el bloque, pero también de que dormir detrás de una barricada es otra cosa.';
    if (id.indexOf('observar') === 0) return 'Observas la calle con calma, contando sombras y escuchando el arrastre de la carne muerta, y aunque no descubres nada nuevo, confirmar que sigue ahí también es información.';
    // Última red, nunca plantilla ciega: nombra la acción elegida y el
    // lugar real. Una acción con nombre propio debe traer su consecuencia
    // narrada en el contenido; si alguna se escapa, esto al menos cuenta
    // qué hiciste y dónde, no que «nada cambia en la habitación».
    var label = narrate(state, opt.label || 'seguir');
    label = label.charAt(0).toLowerCase() + label.slice(1);
    return 'Te decides a ' + label + ', y en ' + placePhrase(state, state.place) +
      ' el tiempo pasa de otra manera desde que lo has hecho, aunque la ciudad cercada no se detenga a celebrarlo.';
  }
  function setOutcome(state, beforeSet, fallback, extraLines, afterLines) {
    var lines = (extraLines || []).concat(outcomeLines(state, beforeSet))
      .concat(afterLines || []);
    state.outcome = lines.length ? lines.join('\n\n') : (fallback || null);
    // Repetir la misma decisión no debe dejar el texto idéntico:
    // se nota que el tiempo ha pasado otra vez.
    if (state.outcome && state.outcome === state.prevOutcome && !state.finished) {
      state.outcome += '\n\nLo repites una vez más, pero fuera la luz ya no es la misma y la ciudad, cercada y hambrienta, no ha esperado a que terminaras.';
    }
  }

  // Elegir una opción de la escena actual. Devuelve {scene} o {combat}.
  function choose(state, optionIndex, opts) {
    if (state.finished) throw new Error('La partida ya terminó');
    var cur = currentScene(state);
    var opt = cur._raw[optionIndex];
    if (!opt) throw new Error('Opción inválida');
    var blocked = blockedReason(state, opt);
    if (blocked) throw new Error('Opción bloqueada: ' + blocked);
    var cost = optionCost(state, opt);
    var beforeSceneId = state.sceneId;
    var beforePlace = state.place;
    state.aftermath = null;
    rememberScene(state, cur);
    var beforeSet = new Set(state.log);
    var beforeSnap = traceSnapshot(state);
    var traceEvent = { t: 'decision', day: state.day, phase: phaseOf(state),
      actionsLeftBefore: state.actionsLeft,
      scene: { id: cur.id, title: cur.title, place: state.place,
        text: String(cur.sceneText || cur.text || '').slice(0, state.sceneId === 'trato_militares' ? 1400 : 420) },
      knowledgeBefore: traceClone(state.knowledge || {}),
      itemsBefore: (state.items || []).slice(),
      offered: cur.options.map(function (o, i) { return traceOption(state, o, cur._raw[i]); }),
      chosen: { index: optionIndex, id: opt.id || null,
        label: cur.options[optionIndex] ? cur.options[optionIndex].label : opt.label,
        blocked: cur.options[optionIndex] ? cur.options[optionIndex].blocked : null,
        requiresKnowledge: opt.requiresKnowledge ? traceClone(opt.requiresKnowledge) : null } };
    state.prevOutcome = state.outcome;
    state.outcome = null; state.pendingOutcome = null;
    addLog(state, 'narr', '▸ ' + opt.label);
    if (!state.optionUse) state.optionUse = {};
    state.optionUse[state.sceneId + '|' + (opt.id || '')] = state.day;
    var riskBefore = optionRisk(state, opt);
    if (!state.stats.decisiones) state.stats.decisiones = [];
    state.stats.decisiones.push({ day: state.day, label: opt.label });
    var goto = opt.goto;
    // El efecto «place» de una salida no se aplica hasta llegar: si la
    // noche, un encuentro o un beat te interceptan, sigues donde estabas
    // y el texto de la intercepción te sitúa en el lugar real.
    var deferredPlace = null;
    function applyDeferred(effects) {
      if (!effects) return;
      var rest = [];
      effects.forEach(function (ef) {
        if (ef[0] === 'place') deferredPlace = ef[1]; else rest.push(ef);
      });
      applyEffects(state, rest);
    }
    if (opt.check) {
      var ok = runCheck(state, opt.check);
      if (ok) { if (!state.doneOptions) state.doneOptions = {};
        state.doneOptions[beforeSceneId + '|' + (opt.id || '')] = true; }
      applyDeferred(ok ? opt.check.successEffects : opt.check.failEffects);
      goto = ok ? opt.check.successGoto : opt.check.failGoto;
      traceEvent.checkResult = ok ? 'exito' : 'fallo';
    }
    applyDeferred(opt.effects);
    if (goto === 'encuentro') pushReturn(state, beforeSceneId);
    if (state.dead) { setOutcome(state, beforeSet, null); traceFinish(state, traceEvent, beforeSnap, beforeSet, { result: 'muerte' }); return { scene: currentScene(state) }; }
    var helpLine = companionIntervene(state, opt);
    advanceTime(state, cost);
    if (opt.combat) {
      var combat = createCombat(state, opt.combat, opts);
      state.pendingCombat = { spec: opt.combat, returnGoto: goto };
      state.pendingOutcome = outcomeLines(state, beforeSet);
      traceFinish(state, traceEvent, beforeSnap, beforeSet, { result: 'combate_pendiente',
        combatEnemy: combat.enemy || null });
      return { combat: combat };
    }
    // Riesgo real de encuentro: el indicador 🧟 no es decoración. Con
    // percepción ves las señales; sin ella, la sorpresa es sorpresa.
    var specialGoto = ['noche','encuentro','sintesis','final_cura','final','amanecer_final','__return__','salida_mateo','defensa_refugio','trato_militares','ritual_parcial','ritual_fallido','sintesis_fallida','cura_parcial','datos_sin_cura'];
    if (!opt.combat && state.day >= 1 && state.day < DAWN_DAY && riskBefore.level >= 2 &&
        specialGoto.indexOf(goto) < 0 && !state.nightPending && !(state.nightBonus > 0) &&
        rngNext(state) < riskBefore.prob * (weatherOf(state).id === 'lluvia' ? 0.75 : weatherOf(state).id === 'tormenta' ? 1.15 : 1)) {
      pushReturn(state, goto);
      state.sinceCombat = 0;
      var warned = riskBefore.exact;
      addLog(state, 'danger', warned
        ? 'Lo habías visto venir en las señales —el silencio de los pájaros, el hedor dulzón, una sombra que no encajaba—, pero aun así no ha bastado, porque el muerto ya te ha olido.'
        : 'No ha habido aviso que valga: el ruido te ha delatado y algo sale de las sombras con las manos por delante y la boca abierta.');
      if (warned) state.fear = clamp(state.fear - 4, 0, 100);
      enterScene(state, 'encuentro');
      setOutcome(state, beforeSet, null, helpLine ? [helpLine] : [], [
        'Te corta el paso en ' + placePhrase(state, state.place) +
        ', de camino a donde ibas, y ya no hay manera de fingir que no te ha visto.']);
      traceFinish(state, traceEvent, beforeSnap, beforeSet, { result: 'encuentro_riesgo',
        risk: { level: riskBefore.level, prob: riskBefore.prob, exact: !!riskBefore.exact } });
      return { scene: currentScene(state) };
    }
    var moved = moveTo(state, goto);
    if (!moved.intercepted && deferredPlace) state.place = deferredPlace;
    if (!moved.intercepted && goto && goto !== '__return__' && goto !== 'encuentro') clearReturns(state);
    // Si la escena no cambia (o cambia pero hubo consecuencia narrada),
    // la consecuencia encabeza el texto; si te mueves sin más, la nueva
    // escena ya es la consecuencia. Si algo te desvía de tu destino
    // (beat, noche, encuentro), el desvío se narra: «Ahora» nunca debe
    // situarte en un sitio sin que el cartel explique cómo llegaste.
    var disp = displacementLine(state, moved, beforePlace, goto);
    setOutcome(state, beforeSet,
      state.sceneId === beforeSceneId ? outcomeFallback(state, opt) : null,
      helpLine ? [helpLine] : [], disp ? [disp] : []);
    traceFinish(state, traceEvent, beforeSnap, beforeSet,
      { result: state.finished ? 'final' : 'escena', goto: goto || null });
    return { scene: currentScene(state) };
  }

  // Pila de retornos: una intercepción dentro de otra no debe perder el
  // destino original, y salir por un goto fijo limpia lo obsoleto.
  function pushReturn(state, goto) {
    if (!state.returnStack) state.returnStack = [];
    state.returnStack.push(goto || state.sceneId);
    state.returnTo = state.returnStack[state.returnStack.length - 1];
  }
  function clearReturns(state) { state.returnStack = []; state.returnTo = null; }
  function moveTo(state, goto) {
    if (state.finished || state.dead) return { scene: currentScene(state), intercepted: null };
    if (goto === '__return__') return returnFromBeat(state, state.place);
    if (state.day >= DAWN_DAY && ['amanecer_final', 'sintesis', 'final_cura', 'final', 'salida_mateo', 'defensa_refugio', 'trato_militares', 'ritual_parcial', 'ritual_fallido', 'sintesis_fallida', 'cura_parcial', 'datos_sin_cura'].indexOf(goto) < 0) { enterScene(state, 'amanecer_final'); return { scene: currentScene(state), intercepted: null }; }
    // La noche manda: si se acabaron las acciones, escena de dormir.
    if (state.nightPending && goto !== 'noche' && state.day < DAWN_DAY) {
      pushReturn(state, goto);
      state.nightPending = false;
      enterScene(state, 'noche');
      return { scene: currentScene(state), intercepted: 'noche' };
    }
    var def = originDef(state);
    if (state.day >= 1 && state.day < DAWN_DAY && (state.sinceCombat || 0) >= 14 &&
        !(state.nightBonus > 0) &&
        def.scenes.encuentro && goto !== 'encuentro' && goto !== 'noche' &&
        ['amanecer_final', 'sintesis', 'final_cura', 'final', 'salida_mateo', 'defensa_refugio', 'trato_militares', 'ritual_parcial', 'ritual_fallido', 'sintesis_fallida', 'cura_parcial', 'datos_sin_cura'].indexOf(goto) < 0) {
      pushReturn(state, goto);
      state.sinceCombat = 0; // huir también cuenta: sin bucle de encuentros
      addLog(state, 'danger', 'La calle lleva demasiado rato en silencio, ese silencio espeso que precede a los gemidos, y de pronto entiendes que algo te ha olido.');
      enterScene(state, 'encuentro');
      return { scene: currentScene(state), intercepted: 'encuentro' };
    }
    if (state.companion && !state.flags.companionMoment && state.day >= 1 && state.day < DAWN_DAY &&
        state.day > (state.flags.companionSinceDay || 0) &&
        ['noche','encuentro','sintesis','final_cura','final','amanecer_final'].indexOf(goto) < 0) {
      pushReturn(state, goto);
      enterScene(state, 'companero_momento');
      return { scene: currentScene(state), intercepted: 'companero' };
    }
    var beat = directorIntercept(state);
    if (beat && beat !== goto) {
      pushReturn(state, goto);
      enterScene(state, beat);
      return { scene: currentScene(state), intercepted: 'beat' };
    }
    enterScene(state, goto || state.sceneId);
    return { scene: currentScene(state), intercepted: null };
  }
  // Salida de una escena interceptada / nocturna: vuelve a donde ibas.
  function returnFromBeat(state, fallback) {
    var stack = state.returnStack || [];
    var dest = stack.length ? stack.pop() : (state.returnTo || fallback || state.place);
    state.returnStack = stack;
    state.returnTo = stack.length ? stack[stack.length - 1] : null;
    var moved = moveTo(state, dest);
    // Si al volver intercepta otra cosa, esa intercepción manda y su
    // destino queda en la pila; si no, el retorno se ha consumido.
    return moved;
  }

  function sleep(state, quality) {
    // quality: 'seguro' | 'regular' | 'intemperie'
    var fearDelta = quality === 'seguro' ? -18 : quality === 'regular' ? -8 : 8;
    if (state.traits.includes('sangre_fria') && fearDelta < 0) fearDelta *= 2;
    state.fear = clamp(state.fear + fearDelta, 0, 100);
    state.tired = clamp(state.tired - (quality === 'seguro' ? 70 : quality === 'regular' ? 50 : 30), 0, 100);
    if (quality !== 'intemperie') state.health = clamp(state.health + 6, 0, 100);
    var nocheRobadaAyer = state.flags.nocheRobada === state.day;
    state.day += 1;
    // Robar horas a la noche se paga al amanecer: el día siguiente tiene
    // menos acciones y las manos tiemblan. Sin deuda, seguir despierto
    // era farmear acciones y encuentros cada noche.
    state.dayDebt = nocheRobadaAyer ? 4 : 0;
    state.actionsLeft = state.actionsPerDay - state.dayDebt;
    state.nightBonus = 0;
    state.nightPending = false;
    state.flags.horaVista = false;
    // El ruido se enfría un poco; la infección, no.
    Object.keys(state.places).forEach(function (id) { state.places[id].noise = Math.max(0, state.places[id].noise - 2); });
    var comp = companionInfo(state);
    if (comp) {
      state.fear = clamp(state.fear - 6, 0, 100);
      noteHelp(state, comp.name + ' ' + comp.info.noche + ': miedo −6.');
    }
    addLog(state, 'mech', 'Duermes (' + quality + '): miedo ' + (fearDelta >= 0 ? '+' : '') + fearDelta +
      ' → ' + state.fear + ', cansancio → ' + state.tired + '. Amanece el día ' + state.day + '.');
    if (state.bond && BONDS[state.bond] && state.day === 3) {
      addLog(state, 'narr', BONDS[state.bond].line);
    }
    if (state.day <= LAST_DAY) addLog(state, 'info', 'Amanece con ' + weatherOf(state).name + '. ' + weatherOf(state).line);
    if (nocheRobadaAyer) {
      addLog(state, 'narr', 'Las horas robadas a la noche se cobran al amanecer: hoy el cuerpo va más lento, las manos tiemblan al atar un cordón y el día se te quedará corto antes de que caiga la luz.');
    }
    // Maduración al amanecer: solo lo que el personaje ya conoce. El
    // desenlace se acerca en la ficción, no en una cuenta atrás oculta.
    routeIdsOf(originDef(state)).forEach(function (id) {
      var line = maturationLine(state, id);
      if (line && state.day <= LAST_DAY) {
        addLog(state, 'info', 'Al amanecer notas que ' + line + '.');
      }
    });
    processDelayed(state);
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
  // Combate de círculos simultáneos (idea de Ithmn, 1 ene 2027): aparecen
  // VARIOS círculos cerrándose a la vez, cada uno atado a una acción
  // concreta y subiendo su medidor. Salen con una diferencia pequeña entre
  // ellos, solapados, para tener que pulsar repetidamente y elegir a cuál
  // atender. Cuanto más duro el enemigo, más círculos y más rápido se
  // cierran; el miedo acelera, el ritmo (rasgo) y la ventana amplia dan aire.
  // El motor lleva el horario en milisegundos relativos al inicio del
  // combate; la interfaz solo dibuja y pasa el instante de cada toque.
  function combatTiming(state, spec, opts) {
    opts = opts || {};
    var difficulty = spec.pulses || 8; // 7 fácil … 10 duro, según contenido
    var count = difficulty + (state.fear >= 75 ? 1 : 0);
    var duration = 2750 - (difficulty - 7) * 240 - Math.min(320, state.fear * 3.2);
    if (hasTag(state, 'ritmo')) duration += 260;
    if (opts.wideWindow) duration *= 1.35;
    duration = Math.round(clamp(duration, 1500, 3400));
    // Diferencia pequeña entre círculos: se solapan 3-4 a la vez y hay
    // que pulsar repetidamente, eligiendo a cuál atender.
    var interval = Math.round(clamp(duration * 0.25, 420, 720));
    // Margen gradual (feedback de Ithmn, 1 ene 2027): no hace falta ser
    // ultra preciso. Cada círculo suma según lo cerca que esté del momento
    // exacto al tocarlo, con una curva gaussiana generosa: desde ~0,8 s
    // antes ya suma algo, razonablemente cerca suma puntos útiles y el
    // centro da el máximo (+4). Solo tocar muchísimo antes castiga.
  // Curva calibrada por simulación de perfiles (preciso/normal/torpe):
  // el jugador normal consigue acción positiva casi siempre y total a
  // menudo; el torpe rasca parciales; pulsar a lo loco no gana.
    var ritmo = hasTag(state, 'ritmo');
    var perfectWin = (opts.wideWindow ? 180 : 140) + (ritmo ? 40 : 0);
    var sigma = (opts.wideWindow ? 600 : 500) + (ritmo ? 45 : 0);
    var scoreWin = (opts.wideWindow ? 980 : 820) + (ritmo ? 60 : 0);
    var lateWin = (opts.wideWindow ? 680 : 540) + (ritmo ? 60 : 0);
    return { count: count, duration: duration, interval: interval,
      perfectWin: perfectWin, goodWin: 560, sigma: sigma, scoreWin: scoreWin,
      lateWin: lateWin, maxGain: 4, leadIn: 850 };
  }
  // Puntos de un círculo tocado a distMs del momento exacto (negativo =
  // antes de que se cierre). Curva gradual y monótona al acercarse:
  // centro +4, ~250 ms +4, ~450 ms +3, ~600 ms +2, ~800 ms +1.
  function combatGain(distMs, timing) {
    if (distMs < -timing.scoreWin) return { gain: 0, quality: 'miss' };
    if (distMs > timing.lateWin) return { gain: 0, quality: 'expired' };
    var raw = timing.maxGain * Math.exp(-0.5 * Math.pow(distMs / timing.sigma, 2));
    var gain = Math.max(1, Math.round(raw));
    var ad = Math.abs(distMs);
    var quality = ad <= timing.perfectWin ? 'perfect'
      : ad <= 320 ? 'great' : ad <= 560 ? 'good' : 'close';
    return { gain: gain, quality: quality };
  }
  function createCombat(state, spec, opts) {
    var meters = {};
    spec.actions.forEach(function (a) {
      // Bonus de objeto/rasgo/compañante: +1 extra cuando el círculo ya
      // suma bien (≥3), para que ayude sin sustituir al ritmo.
      var bonus = 0;
      var notes = [];
      if (a.id === 'cuerpo' && state.items.includes('sarten')) { bonus += 1; notes.push('sartén +1 si sumas bien'); }
      if (a.id === 'cuerpo' && hasTag(state, 'fuerza')) { bonus += 1; notes.push('fuerza +1 si sumas bien'); }
      if ((a.id === 'huida' || a.id === 'esquiva') && hasTag(state, 'huida')) { bonus += 1; notes.push('piernas/barrio +1 si sumas bien'); }
      if (a.id === 'disparo' && hasTag(state, 'ritmo')) { bonus += 1; notes.push('ritmo +1 si sumas bien'); }
      if (state.companion && (a.id === 'esquiva' || a.id === 'huida')) {
        bonus += 1;
        var ci = companionInfo(state);
        notes.push((ci ? ci.name : 'acompañante') + ' cubre +1 si sumas bien');
      }
      meters[a.id] = { value: 0, partial: a.partial, total: a.total, bonus: bonus, notes: notes };
    });
    var threatThreshold = spec.threatThreshold || 6;
    if (state.fear >= 60) threatThreshold -= 1;
    var timing = combatTiming(state, spec, opts);
    // Reparto de círculos entre acciones: equilibrado, sin repetir la misma
    // acción dos veces seguidas si hay alternativa, orden por semilla.
    var actionIds = spec.actions.map(function (a) { return a.id; });
    var bag = [];
    while (bag.length < timing.count) bag = bag.concat(actionIds);
    bag = bag.slice(0, timing.count);
    for (var i = bag.length - 1; i > 0; i--) {
      var j = Math.floor(rngNext(state) * (i + 1));
      var t = bag[i]; bag[i] = bag[j]; bag[j] = t;
    }
    for (var k = 1; k < bag.length; k++) {
      if (bag[k] === bag[k - 1]) {
        var swap = bag.findIndex(function (x, idx) { return idx > k && x !== bag[k - 1]; });
        if (swap > k) { var t2 = bag[k]; bag[k] = bag[swap]; bag[swap] = t2; }
      }
    }
    var circles = bag.map(function (action, idx) {
      var startAt = timing.leadIn + idx * timing.interval;
      return { id: idx, action: action, startAt: startAt,
        targetAt: startAt + timing.duration,
        expiresAt: startAt + timing.duration + timing.lateWin,
        duration: timing.duration, state: 'pending', quality: null, gain: 0 };
    });
    var combat = {
      enemy: spec.enemy, pulses: timing.count, pulse: 0,
      meters: meters, threat: 0, threatThreshold: threatThreshold,
      spec: spec, history: [], circles: circles, timing: timing,
      practice: !!(opts && opts.practice),
    };
    if (!combat.practice) { state.stats.combates++; state.sinceCombat = 0; }
    var compC = companionInfo(state);
    if (compC && !combat.practice) {
      combat.companionLine = compC.name + ' ' + compC.info.combat + '.';
      noteHelp(state, combat.companionLine + ' Esquiva y huida suman más si aciertas bien.');
    }
    addLog(state, 'danger', 'Combate: ' + spec.enemy + ' — ' + timing.count +
      ' círculos cerrándose a la vez (cada uno tarda ' + (timing.duration / 1000).toFixed(1) +
      ' s y sale ' + Math.round(timing.interval) + ' ms después del anterior). Medidores: ' +
      spec.actions.map(function (a) {
        var m = meters[a.id];
        return COMBAT_ACTIONS[a.id].name + ' parcial ' + m.partial + '/total ' + m.total +
          ' (hasta +' + timing.maxGain + ' por círculo según cercanía al centro' +
          (m.notes.length ? '; ' + m.notes.join(', ') : '') + ')';
      }).join(' · ') + '. Amenaza enemiga: umbral ' + threatThreshold + '. Miedo ' + state.fear + '.');
    return combat;
  }
  function combatDone(combat) {
    return combat.circles.every(function (c) { return c.state === 'hit' || c.state === 'missed' || c.state === 'expired'; });
  }
  function combatActiveAt(combat, atMs) {
    return combat.circles.filter(function (c) {
      return c.state === 'pending' && atMs >= c.startAt && atMs <= c.expiresAt;
    });
  }
  var QUALITY_LABEL = { perfect: '¡perfecto!', great: 'muy bien', good: 'bien', close: 'raspando, pero suma' };
  function applyCircleResult(state, combat, circle, quality, baseGain) {
    circle.state = quality === 'expired' ? 'expired' : quality === 'miss' ? 'missed' : 'hit';
    circle.quality = quality;
    combat.pulse++;
    var name = COMBAT_ACTIONS[circle.action].name;
    var line = 'Círculo ' + (circle.id + 1) + '/' + combat.circles.length + ' (' + name + '): ';
    if (quality === 'expired') {
      combat.threat += 1;
      state.fear = clamp(state.fear + 2, 0, 100);
      circle.gain = 0;
      line += 'se cierra sin tocarlo. Amenaza +1 → ' + combat.threat + ', miedo +2 → ' + state.fear + '.';
    } else if (quality === 'miss') {
      // Tocar muchísimo antes ya no es un castigo duro: pierdes el círculo
      // y la amenaza sube un poco, igual que si lo dejaras pasar.
      combat.threat += 1;
      state.fear = clamp(state.fear + 2, 0, 100);
      circle.gain = 0;
      line += 'demasiado pronto, aún no sumaba. Amenaza +1 → ' + combat.threat + ', miedo +2 → ' + state.fear + '.';
    } else {
      var m = combat.meters[circle.action];
      if (baseGain === undefined) {
        baseGain = quality === 'perfect' ? combat.timing.maxGain
          : quality === 'great' || quality === 'good' ? 4 : 2;
      }
      var gain = baseGain + (baseGain >= 3 ? m.bonus : 0);
      m.value += gain;
      circle.gain = gain;
      line += (circle.dist !== undefined && circle.dist !== null
          ? 'a ' + Math.abs(Math.round(circle.dist)) + ' ms del centro: ' : '') +
        (QUALITY_LABEL[quality] || quality) +
        ' +' + gain + ' → ' + m.value + ' (parcial ' + m.partial + ', total ' + m.total + ').';
    }
    combat.lastFeedback = { action: circle.action, quality: quality, line: line, gain: circle.gain, circle: circle.id };
    combat.history.push(line);
    addLog(state, 'mech', line);
    return circle;
  }
  // Tocar un círculo concreto en el instante atMs (relativo al inicio).
  function combatPressCircle(state, combat, circleId, atMs) {
    var circle = combat.circles[circleId];
    if (!circle || circle.state !== 'pending') return null;
    if (atMs < circle.startAt) return null;
    var dist = atMs - circle.targetAt;
    circle.dist = dist;
    var scored = combatGain(dist, combat.timing);
    return applyCircleResult(state, combat, circle, scored.quality, scored.gain);
  }
  // Tocar una acción: atiende su círculo activo más urgente (el que antes
  // se cierra). Si no hay ninguno activo, no pasa nada.
  function combatPressAction(state, combat, actionId, atMs) {
    var actives = combatActiveAt(combat, atMs).filter(function (c) { return c.action === actionId; });
    if (!actives.length) return null;
    actives.sort(function (a, b) { return a.targetAt - b.targetAt; });
    return combatPressCircle(state, combat, actives[0].id, atMs);
  }
  // Avanza el reloj: expira los círculos que se cerraron sin tocar.
  // Devuelve los círculos resueltos en este tick (para feedback visual).
  function combatTick(state, combat, atMs) {
    var resolved = [];
    combat.circles.forEach(function (c) {
      if (c.state === 'pending' && atMs > c.expiresAt) {
        resolved.push(applyCircleResult(state, combat, c, 'expired'));
      }
    });
    return resolved;
  }
  // Compatibilidad con tests/fuzz antiguos: resuelve el siguiente círculo
  // pendiente con la calidad indicada ('perfect'|'good'|'late'|'miss'|'pass').
  function combatPulse(state, combat, actionId, quality) {
    var circle = combat.circles.find(function (c) { return c.state === 'pending'; });
    if (!circle) throw new Error('Combate ya resuelto');
    if (actionId && combat.meters[actionId]) circle.action = actionId;
    applyCircleResult(state, combat, circle,
      !actionId || quality === 'pass' ? 'expired' : quality === 'late' ? 'close' : quality);
    return combat;
  }
  function combatOutcome(combat) {
    var ranked = Object.keys(combat.meters).map(function (id) {
      var m = combat.meters[id];
      return { id: id, value: m.value, partial: m.partial, total: m.total,
        level: m.value >= m.total ? 'total' : m.value >= m.partial ? 'parcial' : 'nada' };
    }).sort(function (a, b) { return (b.value - b.partial) - (a.value - a.partial); });
    var main = ranked.find(function (r) { return r.level !== 'nada'; }) || null;
    var second = ranked.find(function (r) { return main && r.id !== main.id && r.level !== 'nada'; }) || null;
    return {
      ranked: ranked, main: main, second: second, threat: combat.threat,
      threatThreshold: combat.threatThreshold,
      result: !main ? 'derrota' : main.level === 'total' ? 'victoria' : 'parcial',
    };
  }
  function resolveCombat(state, combat) {
    var beforePlace = state.place;
    var beforeSet = new Set(state.log);
    var beforeSnap = traceSnapshot(state);
    var traceEvent = { t: 'combate', day: state.day, phase: phaseOf(state),
      scene: { id: state.sceneId, place: state.place }, enemy: combat.enemy || null,
      knowledgeBefore: traceClone(state.knowledge || {}), itemsBefore: (state.items || []).slice() };
    var pending = state.pendingOutcome || [];
    state.pendingOutcome = null;
    combat.circles.forEach(function (c) {
      if (c.state === 'pending') applyCircleResult(state, combat, c, 'expired');
    });
    var outcome = combatOutcome(combat);
    var ranked = outcome.ranked, main = outcome.main, second = outcome.second;
    var threatWins = !main || combat.threat >= combat.threatThreshold + 3;
    addLog(state, 'mech', 'Resolución: ' + ranked.map(function (r) {
      return COMBAT_ACTIONS[r.id].name + ' ' + r.value + ' (' + r.level + ')';
    }).join(' · ') + ' · Amenaza ' + combat.threat + '/' + combat.threatThreshold + ' → ' +
      (main ? 'acción principal: ' + COMBAT_ACTIONS[main.id].name + ' ' + main.level +
        (second ? ', combinada con ' + COMBAT_ACTIONS[second.id].name + ' ' + second.level : '') : 'manda la amenaza') + '.');
    // Consecuencias genéricas; la escena afina con sus goto por resultado.
    var spec = combat.spec;
    if (outcome.result === 'derrota') {
      applyEffects(state, spec.loseEffects || [['health', -18, 'El zombi te alcanzó antes de que pudieras apartarte y sus manos frías se cerraron sobre ti.'], ['fear', 12]]);
    } else if (outcome.result === 'parcial') {
      applyEffects(state, spec.partialEffects || [['fear', 6]]);
    } else {
      applyEffects(state, spec.winEffects || [['fear', -4]]);
    }
    if (second) applyEffects(state, (spec.secondEffects || {})[second.id] || []);
    if (threatWins && main) applyEffects(state, [['fear', 6], ['log', 'danger', 'Aun así, la amenaza era tan alta que sales tocado del encuentro, con el corazón golpeándote las costillas y el hedor del muerto pegado a la ropa.']]);
    if (spec.noisePlace) applyEffect(state, ['noise', spec.noisePlace, spec.noise || 2]);
    if (main && main.id === 'disparo') {
      if (state.items.includes('balas')) applyEffect(state, ['log', 'mech', 'Gastas una bala. Ruido de disparo: el barrio lo ha oído.']);
    }
    var goto = outcome.result === 'victoria' ? spec.winGoto :
      outcome.result === 'parcial' ? (spec.partialGoto || spec.winGoto) : spec.loseGoto;
    state.pendingCombat = null;
    if (state.dead || state.finished) {
      setOutcome(state, beforeSet, null, pending);
      traceFinish(state, traceEvent, beforeSnap, beforeSet, { result: outcome.result,
        meters: traceClone(combat.meters), threat: combat.threat,
        threatThreshold: combat.threatThreshold,
        main: outcome.main ? { id: outcome.main.id, value: outcome.main.value, level: outcome.main.level } : null,
        second: outcome.second ? { id: outcome.second.id, value: outcome.second.value, level: outcome.second.level } : null,
        history: (combat.history || []).slice() });
      return { outcome: outcome, scene: currentScene(state) };
    }
    var moved = moveTo(state, goto);
    if (!moved.intercepted && goto && goto !== '__return__') clearReturns(state);
    state.aftermath = { sceneId: state.sceneId, place: state.place, day: state.day,
      result: outcome.result, main: main ? main.id : null };
    var afterCombat = [];
    var dispCombat = displacementLine(state, moved, beforePlace, goto);
    if (dispCombat) afterCombat.push(dispCombat);
    else if (state.place !== beforePlace) {
      afterCombat.push('Sales de ' + placePhrase(state, beforePlace) +
        ' y acabas en ' + placePhrase(state, state.place) +
        ', con el encuentro todavía zumbándote en los oídos.');
    }
    setOutcome(state, beforeSet,
      outcome.result === 'victoria' ? 'Sales del encuentro entero. El corazón, en cambio, tarda un buen rato en enterarse de que el peligro ya ha pasado y sigue golpeando como si el muerto siguiera delante.' :
      outcome.result === 'parcial' ? 'Sales de esta tocado y sin aliento, porque no ha sido una victoria, sino una prórroga que la horda te ha concedido sin querer.' :
      'El muerto te alcanza. Sales como puedes, arañado y temblando, que en esta ciudad ya es decir mucho, y su gemido te sigue media calle más de lo que debería.', pending, afterCombat);
    traceFinish(state, traceEvent, beforeSnap, beforeSet, { result: outcome.result,
      meters: traceClone(combat.meters), threat: combat.threat,
      threatThreshold: combat.threatThreshold,
      main: outcome.main ? { id: outcome.main.id, value: outcome.main.value, level: outcome.main.level } : null,
      second: outcome.second ? { id: outcome.second.id, value: outcome.second.value, level: outcome.second.level } : null,
      history: (combat.history || []).slice(), goto: goto || null });
    return { outcome: outcome, scene: currentScene(state) };
  }

  function die(state, cause) {
    if (state.finished) return;
    state.dead = true; state.finished = true;
    state.ending = { id: 'muerte', title: 'Última página', cause: cause };
    addLog(state, 'danger', 'Mueres el día ' + state.day + ', mientras la ciudad sigue gimiendo al otro lado de las barricadas. ' + cause);
    state.sceneId = 'final';
  }
  function finish(state, ending) {
    state.finished = true;
    state.ending = ending;
    addLog(state, 'info', 'La historia llega a su desenlace: ' + ending.title + ', y la ciudad, por fin, guarda un silencio distinto.');
    state.sceneId = 'final';
  }
  function summary(state) {
    var def = originDef(state);
    var lines = [];
    lines.push(state.dead
      ? 'Tu historia se apagó el día ' + state.day + ', cuando la ciudad cercada ya olía a humo, a lejía y a carne muerta, y nadie tuvo tiempo de cerrar tu página con cuidado.'
      : 'Sobreviviste ' + state.day + ' días como ' + PROFESSIONS[state.profession].name.toLowerCase() +
        ', cruzando calles donde la horda aprendía tu olor un poco mejor cada día y durmiendo detrás de barricadas que crujían en la oscuridad como si también tuvieran miedo.');
    if (state.stats.ayudaste.length) lines.push('Por el camino ayudaste a quien pudiste (' + state.stats.ayudaste.join(', ') +
      '), y en una ciudad que se desmoronaba eso también fue una forma de resistir.');
    if (state.stats.robaste.length) lines.push('También robaste o forzaste lo que necesitaste (' + state.stats.robaste.join(', ') +
      '), y el barrio, que lo recuerda todo, aprendió a mirarte de otra manera.');
    if (state.companion) lines.push('A tu lado, hasta el final, caminó ' + npcName(state, state.companion) +
      (state.stats.companionHelps ? ', que te echó una mano ' + state.stats.companionHelps +
        ' veces entre registros, negociaciones, guardias nocturnas y manos que se cerraban sobre ti.' : '.'));
    if (state.bond && BONDS[state.bond]) lines.push('Y en tu cabeza, hasta el último amanecer, siguió presente ' +
      BONDS[state.bond].name.toLowerCase() + ', como una promesa que ni el cerco consiguió callar.');
    var rep = reputation(state);
    lines.push('Al final, en el barrio ' + rep.vecinosLabel + ', mientras que en el cerco los militares ' + rep.militaresLabel + '.');
    lines.push(state.clues.length
      ? 'Fuiste juntando señales —campanas sin viento, rumores a media voz, hedores y silencios mal puestos— hasta que el dibujo de lo que pasaba se vio entero, y ya no hubo manera de desverlo.'
      : 'Nunca llegaste a juntar todas las señales, y la ciudad se guardó parte de su secreto hasta el final.');
    if (know(state, def.truthConcept || 'verdad', 2) || knowLevel(state, 'cura') >= 3 ||
        knowLevel(state, 'ritual') >= 3 || knowLevel(state, 'fragmento') >= 3) {
      lines.push('El origen de todo aquello era, como sospechabas demasiado tarde, ' + (def.name || state.origin) + '.');
    } else {
      lines.push('Nunca llegaste a saber qué había empezado todo aquello, y la ciudad se guardó su secreto hasta el último amanecer.');
    }
    var dec = state.stats.decisiones || [];
    if (dec.length) lines.push('Las decisiones que te trajeron hasta aquí fueron estas: ' +
      dec.slice(-5).map(function (d) { return 'el día ' + d.day + ' elegiste «' + conceal(state, d.label) + '»'; }).join('; ') + '.');
    Object.keys(def.npcs).forEach(function (id) {
      var n = state.npcs[id];
      if (!n.met) return;
      lines.push(!n.alive
        ? npcName(state, id) + ' murió por el camino. Su ausencia siguió caminando contigo mucho después de que dejaras de nombrarla en voz alta.'
        : n.infected
          ? npcName(state, id) + ' quedó infectado, atrapado entre la persona que fue y el gemido que empezaba a salirle de la garganta.'
          : npcName(state, id) + ' seguía en pie al final, con la mirada cansada de quien ha visto a la horda pasar demasiado cerca y aun así se quedó a mirar.');
    });
    return lines.map(function (l) { return narrate(state, l); });
  }

  // ---- Auditoría de finales y exportación del log en crudo ----
  var ROUTE_REASONS = {
    cura: 'la técnica tarda en aparecer o su cuaderno cambia de sitio',
    fragmento: 'la persona que entiende lo que cayó tarda en aparecer o los datos llegan dañados',
    helicoptero: 'una pieza del aparato está rota o el piloto tarda en comprometerse',
    ritual: 'la voz que puede leerlo tarda en aparecer o una página está dañada',
    cerco: 'los turnos de la valla cambian o el hueco se cierra unos días',
    vehiculo: 'falta una pieza del motor que hay que buscar',
    refugio: 'faltan vecinos para relevar la guardia',
    militares: 'el oficial que podría escucharte tarda en tomar el mando o la patrulla aún no te debe un favor',
  };
  function routeReason(state, id) {
    var plan = state.routePlan && state.routePlan[id];
    if (!plan) return 'sin plan registrado';
    return plan.mode === 'directa'
      ? 'directa en esta partida: la vía se abre sin paso extra'
      : 'tardía en esta partida (se abre del todo el día ' + plan.day + '): ' +
        (ROUTE_REASONS[id] || 'un personaje o evento tarda en llegar');
  }
  function auditRoutes(state) {
    var def = originDef(state);
    var routes = (Array.isArray(def.routes) ? def.routes : [])
      .filter(function (r) { return r && r.id; });
    var seen = {};
    routes.forEach(function (r) { seen[r.id] = true; });
    routeIdsOf(def).forEach(function (id) {
      if (!seen[id]) routes.push({ id: id, title: id, concept: id, level: 1 });
    });
    return routes.map(function (r) {
      var falta = null;
      var fn = def.routeAudit && def.routeAudit[r.id];
      if (typeof fn === 'function') {
        try { falta = fn(state) || []; } catch (e) { falta = ['auditoría no disponible: ' + e.message]; }
      }
      var concept = r.concept || r.id;
      var level = knowLevel(state, concept);
      var matReason = maturationReason(state, r.id);
      if (matReason && !(falta || []).some(function (f) { return f.indexOf(matReason) >= 0; })) {
        falta = (falta || []).concat(['maduración: ' + matReason]);
      }
      var reached = !!(state.ending && (state.ending.id === r.id ||
        (r.id === 'cerco' && ['huida', 'huida_amarga'].includes(state.ending.id)) ||
        (r.id === 'ritual' && state.ending.id === 'contrahechizo')));
      var status;
      if (reached) status = 'alcanzada';
      else if (falta && falta.length === 0) status = 'disponible_al_cierre';
      else if (level < (r.level || 1) && !(state.flags && state.flags.oficialTeDebe && r.id === 'militares')) {
        status = 'no_conocida';
      } else status = 'bloqueada';
      return { id: r.id, title: r.title || r.id, status: status,
        concept: concept, knowledge: level, knowledgeNeeded: r.level || 1,
        plan: state.routePlan && state.routePlan[r.id]
          ? traceClone(state.routePlan[r.id]) : null,
        reason: routeReason(state, r.id),
        falta: reached ? [] : falta,
        attempts: (state.attempts && state.attempts[r.id]) || 0 };
    });
  }
  function traceAnomalies(state) {
    var out = [];
    (state.trace || []).forEach(function (ev) {
      if (ev.t !== 'decision' || !ev.chosen) return;
      var tag = '#' + ev.seq + ' día ' + ev.day + ' escena ' +
        (ev.scene && ev.scene.id) + ' opción ' + ev.chosen.id;
      if (ev.chosen.blocked) {
        out.push(tag + ': NO debería haber podido elegirse, estaba bloqueada («' +
          ev.chosen.blocked + '»).');
      }
      var req = ev.chosen.requiresKnowledge || {};
      Object.keys(req).forEach(function (c) {
        var had = (ev.knowledgeBefore && ev.knowledgeBefore[c]) || 0;
        if (had < req[c]) {
          out.push(tag + ': NO debería haber aparecido; exigía conocimiento «' + c +
            '» nivel ' + req[c] + ' y el personaje tenía nivel ' + had + '.');
        }
      });
      (ev.offered || []).forEach(function (o) {
        var r = o.requiresKnowledge || {};
        Object.keys(r).forEach(function (c) {
          var had = (ev.knowledgeBefore && ev.knowledgeBefore[c]) || 0;
          if (had < r[c]) {
            out.push(tag + ': la opción ofrecida «' + o.id + '» exigía «' + c +
              '» nivel ' + r[c] + ' con nivel ' + had + ' del personaje; no debería haberse ofrecido.');
          }
        });
      });
      if (ev.chosen.id === 'entregar_objeto' || ev.chosen.id === 'entregar_conocimiento') {
        var text = (ev.scene && ev.scene.text) || '';
        if (!/oficial|valla|prueba|papeles|cuaderno|grimorio|fragmento|libreta|datos|muestra|vial/i.test(text)) {
          out.push(tag + ': entrega a militares sin motivación visible en el texto de la escena; revisar si la escena explica por qué el oficial quiere eso y qué pierde el jugador.');
        } else {
          out.push(tag + ': entrega a militares; comprobar en el TEXTO de la escena si la motivación del oficial y el coste para el jugador se entienden antes de elegir.');
        }
      }
      var kd = ev.diff && ev.diff.knowledge;
      if (kd) Object.keys(kd).forEach(function (c) {
        if (kd[c][1] - kd[c][0] > 1) {
          out.push(tag + ': conocimiento «' + c + '» salta de ' + kd[c][0] + ' a ' +
            kd[c][1] + ' en una decisión; revisar si se saltó un paso de descubrimiento.');
        }
      });
    });
    if (state.finished && state.day < 3 && state.ending &&
        ['cura', 'ritual', 'contrahechizo', 'fragmento', 'helicoptero', 'militares', 'vehiculo'].includes(state.ending.id)) {
      out.push('Final «' + state.ending.id + '» alcanzado el día ' + state.day +
        ': revisar si la cadena completa y el azar de rutas justifican cerrar tan pronto.');
    }
    return out;
  }
  function exportLog(state, meta) {
    meta = meta || {};
    traceEnsure(state);
    var def = originDef(state);
    var L = [];
    function line(s) { L.push(s == null ? '' : String(s)); }
    function json(x) { return JSON.stringify(x == null ? null : x); }
    line('QUE VIENEN - LOG DE PARTIDA EN CRUDO v1');
    line('build=' + BUILD + ' | semilla=' + state.seed + ' | origen_real=' + state.origin +
      ' | final=' + (state.ending ? state.ending.id + ' («' + state.ending.title + '»)' : 'sin_final') +
      ' | dia_final=' + state.day + ' | muerto=' + !!state.dead +
      ' | traza_parcial=' + !!state.tracePartial);
    if (meta.exportedAt) line('exportado=' + meta.exportedAt);
    if (meta.settings) line('ajustes=' + json(meta.settings));
    line('');
    line('[PERSONAJE]');
    line('profesion=' + state.profession + ' (' + (PROFESSIONS[state.profession] || {}).name + ')' +
      ' | rasgos=' + state.traits.map(function (t) {
        return t + ' (' + (TRAITS[t] || {}).name + ')';
      }).join(', ') +
      ' | vinculo=' + state.bond + ' (' + ((BONDS[state.bond] || {}).name || '') + ')' +
      ' | acompanante_final=' + (state.companion || 'ninguno'));
    line('');
    line('[REPARTO]');
    Object.keys(def.npcs).forEach(function (id) {
      var c = castOf(state, id) || {};
      var n = state.npcs[id] || {};
      line(id + ' = ' + npcName(state, id) +
        (c.variant ? ' | variante=' + c.variant : '') +
        ' | conocido=' + !!n.met + ' vivo=' + (n.alive !== false) +
        ' infectado=' + !!n.infected + ' confianza=' + n.trust);
    });
    line('');
    line('[PLAN_DE_RUTAS]');
    routeIdsOf(def).forEach(function (id) {
      var p = state.routePlan && state.routePlan[id];
      line(id + ': modo=' + (p ? p.mode : '?') + ' abre_dia=' + (p ? p.day : '?') +
        ' | ' + routeReason(state, id));
    });
    line('');
    line('[TRAZA]');
    if (state.tracePartial) {
      line('AVISO: partida migrada; la traza completa empieza cuando se cargó esta build. Antes solo hay registro interno y decisiones guardadas.');
    }
    var seenText = {}, seenLabel = {}, lastKnowledge = null, lastItems = null;
    (state.trace || []).forEach(function (ev) {
      if (ev.t === 'inicio') {
        line('#' + ev.seq + ' INICIO dia=0 escena=' + (ev.snapshot && ev.snapshot.sceneId) +
          ' lugar=' + (ev.snapshot && ev.snapshot.place));
        return;
      }
      if (ev.t === 'inicio_migrado') {
        line('#' + ev.seq + ' INICIO_MIGRADO dia=' + ev.day + ' | ' + ev.note);
        line('  DECISIONES_PREVIAS: ' + json(ev.decisionesPrevias));
        line('  REGISTRO_PREVIO:');
        (ev.registroPrevio || []).forEach(function (e) {
          line('    [dia ' + e.day + ' ' + e.phase + ' ' + e.type + '] ' + e.text);
        });
        return;
      }
      if (ev.t === 'combate') {
        line('#' + ev.seq + ' COMBATE dia=' + ev.day + ' ' + ev.phase +
          ' escena=' + (ev.scene && ev.scene.id) + ' lugar=' + (ev.scene && ev.scene.place) +
          ' enemigo=' + json(ev.enemy) + ' resultado=' + ev.result);
        if (json(ev.knowledgeBefore) !== lastKnowledge) {
          line('  CONOCIMIENTO_ANTES: ' + json(ev.knowledgeBefore));
          lastKnowledge = json(ev.knowledgeBefore);
        }
        if (json(ev.itemsBefore) !== lastItems) {
          line('  OBJETOS_ANTES: ' + json(ev.itemsBefore));
          lastItems = json(ev.itemsBefore);
        }
        line('  MEDIDORES: ' + json(ev.meters) + ' | amenaza=' + ev.threat + '/' + ev.threatThreshold +
          ' | principal=' + json(ev.main) + ' | secundaria=' + json(ev.second));
        (ev.history || []).forEach(function (h) { line('  CIRCULO: ' + h); });
      } else {
        line('#' + ev.seq + ' DECISION dia=' + ev.day + ' ' + ev.phase +
          ' acciones_antes=' + ev.actionsLeftBefore +
          ' escena=' + (ev.scene && ev.scene.id) + ' («' + (ev.scene && ev.scene.title) + '»)' +
          ' lugar=' + (ev.scene && ev.scene.place) + ' resultado=' + (ev.result || ''));
        var sceneText = String((ev.scene && ev.scene.text) || '').replace(/\s+/g, ' ');
        if (seenText[sceneText]) line('  TEXTO: (igual que en #' + seenText[sceneText] + ')');
        else { seenText[sceneText] = ev.seq; line('  TEXTO: ' + sceneText); }
        line('  CONOCIMIENTO_ANTES: ' + json(ev.knowledgeBefore));
        line('  OBJETOS_ANTES: ' + json(ev.itemsBefore));
        line('  OPCIONES_OFRECIDAS:');
        (ev.offered || []).forEach(function (o) {
          var labelKey = o.id + '|' + o.label;
          var labelPart = seenLabel[labelKey] ? '' : ' "' + o.label + '"';
          seenLabel[labelKey] = true;
          line('    ' + (o.index + 1) + ') id=' + o.id + labelPart +
            ' coste=' + o.cost + ' goto=' + o.goto +
            (o.blocked ? ' BLOQUEADA="' + o.blocked + '"' : '') +
            (o.requiresKnowledge ? ' requiere_conocimiento=' + json(o.requiresKnowledge) : '') +
            (o.risk && o.risk.shown ? ' riesgo_nivel=' + o.risk.level + ' mostrado=' + o.risk.shown +
              ' exacto=' + o.risk.exact : '') +
            (o.check ? ' chequeo=' + json(o.check) : '') +
            (o.combat ? ' combate=' + json(o.combat) : ''));
        });
        line('  ELEGIDA: id=' + (ev.chosen && ev.chosen.id) + ' "' +
          (ev.chosen && ev.chosen.label) + '"' +
          (ev.checkResult ? ' chequeo=' + ev.checkResult : ''));
      }
      line('  CAMBIOS: ' + json(ev.diff || {}));
      if (ev.outcome) line('  CONSECUENCIA: ' + String(ev.outcome).replace(/\s+/g, ' '));
      (ev.logAdded || []).forEach(function (e) {
        line('  REGISTRO [' + e.type + ']: ' + String(e.text).replace(/\s+/g, ' '));
      });
      line('  ESCENA_DESPUES: ' + json(ev.sceneAfter) +
        (ev.ending ? ' | FINAL=' + json(ev.ending) : ''));
    });
    line('');
    line('[CIERRE]');
    var snap = traceSnapshot(state);
    line('dia=' + snap.day + ' salud=' + snap.health + ' miedo=' + snap.fear +
      ' cansancio=' + snap.tired + ' lugar=' + snap.place + ' escena=' + snap.sceneId);
    line('objetos_finales=' + json(snap.items));
    line('conocimiento_final=' + json(snap.knowledge));
    line('flags=' + json(snap.flags));
    line('preparado=' + json(snap.prepared) + ' | hilo_cure=' + json(snap.cure) +
      ' | intentos=' + json(snap.attempts));
    line('relojes=' + json(snap.clocks) + ' | indicios=' + json(snap.clues));
    line('npcs_final=' + json(snap.npcs));
    if (state.ending) line('final_detalle=' + json(state.ending));
    line('');
    line('[AUDITORIA_FINALES]');
    auditRoutes(state).forEach(function (r) {
      line(r.id + ' («' + r.title + '»): estado=' + r.status +
        ' | concepto=' + r.concept + ' conocimiento=' + r.knowledge + '/' + r.knowledgeNeeded +
        ' | plan=' + json(r.plan) + ' | intentos=' + r.attempts +
        ' | falta=' + (r.falta == null ? 'sin_auditoria_especifica' : json(r.falta)) +
        ' | ' + r.reason);
    });
    line('');
    line('[QUE_DEBERIA_O_NO_HABER_PODIDO_HACER]');
    var anomalies = traceAnomalies(state);
    if (!anomalies.length) {
      line('Sin anomalías automáticas: ninguna opción elegida estaba bloqueada ni exigía conocimiento que el personaje no tuviera, y ningún conocimiento saltó más de un nivel en una decisión. La motivación narrada se revisa en el TEXTO de cada decisión.');
    } else {
      anomalies.forEach(function (a) { line('- ' + a); });
    }
    line('');
    line('[FIN_DEL_LOG]');
    return L.join('\n');
  }


  // Log resumido para pegar entero en un mensaje: misma auditoría que el
  // crudo, una línea por decisión. El crudo puede pasar de 250 KB y
  // WhatsApp lo corta; este debe caber sin perder lo diagnosticable.
  function exportSummaryLog(state, meta) {
    meta = meta || {};
    traceEnsure(state);
    var def = originDef(state);
    var L = [];
    function line(x) { L.push(x == null ? '' : String(x)); }
    function short(x, n) {
      var t = String(x == null ? '' : x).replace(/\s+/g, ' ').trim();
      return t.length > (n || 70) ? t.slice(0, (n || 70) - 1) + '…' : t;
    }
    function changes(diff) {
      diff = diff || {};
      var parts = [];
      if (diff.day) parts.push('día ' + diff.day[0] + '→' + diff.day[1]);
      if (diff.place) parts.push('lugar ' + diff.place[0] + '→' + diff.place[1]);
      if (diff.sceneId) parts.push('escena→' + diff.sceneId[1]);
      if (diff.itemsGained) parts.push('+' + diff.itemsGained.join(',+'));
      if (diff.itemsLost) parts.push('-' + diff.itemsLost.join(',-'));
      if (diff.knowledge) Object.keys(diff.knowledge).forEach(function (k) {
        parts.push('sabe:' + k + ' ' + (diff.knowledge[k][0] || 0) + '→' + diff.knowledge[k][1]);
      });
      if (diff.prepared) Object.keys(diff.prepared).forEach(function (k) {
        if (diff.prepared[k][1]) parts.push('preparado:' + k);
      });
      if (diff.cure) Object.keys(diff.cure).forEach(function (k) {
        if (diff.cure[k][1]) parts.push('hilo:' + k);
      });
      if (diff.npcs) Object.keys(diff.npcs).forEach(function (id) {
        var c = diff.npcs[id];
        if (c.alive && c.alive[1] === false) parts.push('muere:' + id);
        if (c.met && c.met[1]) parts.push('conoce:' + id);
        if (c.companion && c.companion[1]) parts.push('acompaña:' + id);
      });
      if (diff.health) parts.push('salud ' + diff.health[0] + '→' + diff.health[1]);
      if (diff.ending) parts.push('FINAL ' + diff.ending.id);
      return parts.length ? ' | ' + parts.join(' · ') : '';
    }
    line('QUE VIENEN - LOG RESUMIDO v1');
    line('build=' + BUILD + ' | semilla=' + state.seed + ' | origen=' + state.origin +
      ' | final=' + (state.ending ? state.ending.id + ' («' + state.ending.title + '»)' : 'sin_final') +
      ' | dia_final=' + state.day + ' | muerto=' + !!state.dead +
      ' | traza_parcial=' + !!state.tracePartial);
    line('personaje=' + state.profession + ' | rasgos=' + state.traits.join(',') +
      ' | vinculo=' + state.bond + ' | acompanante=' + (state.companion || 'ninguno'));
    line('rutas: ' + routeIdsOf(def).map(function (id) {
      var plan = state.routePlan && state.routePlan[id];
      return id + '=' + (plan ? plan.mode + '(día ' + plan.day + ')' : '?');
    }).join(' · '));
    if (state.tracePartial) line('AVISO: traza parcial (partida migrada).');
    line('[TRAZA RESUMIDA]');
    (state.trace || []).forEach(function (ev) {
      if (ev.t === 'inicio') { line('#' + ev.seq + ' INICIO día 0 ' + (ev.snapshot && ev.snapshot.sceneId)); return; }
      if (ev.t === 'inicio_migrado') {
        line('#' + ev.seq + ' INICIO_MIGRADO día ' + ev.day + ' | decisiones previas: ' +
          (ev.decisionesPrevias || []).map(function (d) { return 'd' + d.day + ' ' + short(d.label, 40); }).join(' · '));
        return;
      }
      if (ev.t === 'combate') {
        line('#' + ev.seq + ' d' + ev.day + ' ' + ev.phase + ' COMBATE ' +
          (ev.scene && ev.scene.id) + '@' + (ev.scene && ev.scene.place) +
          ' «' + short(ev.enemy, 40) + '» → ' + ev.result +
          (ev.main ? ' (' + ev.main.id + ' ' + ev.main.level + ')' : '') +
          ' amenaza ' + ev.threat + '/' + ev.threatThreshold +
          ' → ' + (ev.sceneAfter ? ev.sceneAfter.id + '@' + ev.sceneAfter.place : '?') +
          changes(ev.diff));
        return;
      }
      var blocked = (ev.offered || []).filter(function (o) { return o.blocked; })
        .map(function (o) { return o.id; });
      line('#' + ev.seq + ' d' + ev.day + ' ' + ev.phase + ' ' +
        (ev.scene && ev.scene.id) + '@' + (ev.scene && ev.scene.place) +
        ' → ' + (ev.chosen && ev.chosen.id) + ' «' + short(ev.chosen && ev.chosen.label, 55) + '»' +
        (ev.checkResult ? ' chequeo=' + ev.checkResult : '') +
        ' [' + (ev.result || '') + ']' +
        (blocked.length ? ' bloqueadas:' + blocked.join(',') : '') +
        ' → ' + (ev.sceneAfter ? ev.sceneAfter.id + '@' + ev.sceneAfter.place +
          ' d' + ev.sceneAfter.day + ' ' + ev.sceneAfter.phase : '?') +
        changes(ev.diff));
    });
    line('[AUDITORIA_FINALES]');
    auditRoutes(state).forEach(function (r) {
      line(r.id + ': ' + r.status + ' | conocimiento ' + r.knowledge + '/' + r.knowledgeNeeded +
        ' | falta=' + (r.falta == null ? 'sin_auditoria' : JSON.stringify(r.falta)));
    });
    line('[ANOMALIAS]');
    var anomalies = traceAnomalies(state);
    if (!anomalies.length) line('Sin anomalías automáticas.');
    else anomalies.forEach(function (a) { line('- ' + a); });
    line('[FIN_DEL_LOG_RESUMIDO]');
    return L.join('\n');
  }

  // Diario de indicios e hilos + relaciones, para la interfaz.
  function diary(state) {
    var def = originDef(state);
    // Diario = memoria del personaje: solo lo descubierto. Nada futuro,
    // ni rutas ni objetivos que aún no conoce.
    var thread = (def.thread || []).filter(function (x) {
        return !x[2] || know(state, x[2], x[3] || 1);
      }).map(function (x) {
        return { key: x[0], label: conceal(state, narrate(state, x[1])), done: !!state.cure[x[0]] };
      });
    var relations = Object.keys(def.npcs).filter(function (id) { return state.npcs[id].met; })
      .map(function (id) {
        var n = state.npcs[id];
        var cast = castOf(state, id) || {};
        return { id: id, name: npcName(state, id), trust: n.trust, alive: n.alive,
          infected: n.infected, companion: state.companion === id,
          look: conceal(state, cast.look || def.npcs[id].look || ''), fear: state.npcs[id].trust >= 60 ? conceal(state, narrate(state, def.npcs[id].fear || '')) : '' };
      });
    var comp = companionInfo(state);
    return { weather: weatherOf(state), clues: state.clues.map(function (c) { return conceal(state, c); }), thread: thread,
      bond: state.bond && BONDS[state.bond] ? BONDS[state.bond] : null,
      reputation: reputation(state),
      rumors: (state.rumors || []).filter(function (r) { return r.known; }).map(function (r) { return { text: conceal(state, narrate(state, r.text)), known: true }; }),
      companion: comp ? { id: comp.id, name: comp.name, skill: comp.skill, hook: (state.flags.companionMoment || (state.npcs[comp.id] && state.npcs[comp.id].trust >= 65)) ? comp.hook : 'Aún no te lo ha contado.',
        helps: state.stats.companionHelps || 0, lastHelp: state.stats.lastHelp || null } : null,
      routes: (Array.isArray(def.routes) ? def.routes : Object.values(def.routes || {}))
        .filter(function (r) { return typeof r !== 'string' && (!r.concept || know(state, r.concept, r.level || 2)); })
        .map(function (r) {
          var line = maturationLine(state, r.id);
          return conceal(state, narrate(state, (r.title ? r.title + ': ' : '') + (r.text || ''))) +
            (line ? ' Ahora mismo, ' + line + '.' : '');
        }),
      // Lo que ya pusiste en marcha y madura con los amaneceres: memoria
      // del personaje, nunca objetivos futuros sin descubrir.
      enMarcha: routeIdsOf(def).map(function (id) {
        var line = maturationLine(state, id);
        return line ? line.charAt(0).toUpperCase() + line.slice(1) + '.' : null;
      }).filter(Boolean),
      relations: relations,
      decisions: (state.stats.decisiones || []).slice(-8).map(function (d) {
        return { day: d.day, label: conceal(state, narrate(state, d.label)) };
      }) };
  }
  function serialize(state) { return JSON.stringify(state); }
  function deserialize(json) {
    var s = JSON.parse(json);
    if (!s || s.v !== 4) throw new Error('Guardado no válido para la 4.0');
    if (s.outcome === undefined) s.outcome = null;
    if (s.pendingOutcome === undefined) s.pendingOutcome = null;
    if (s.prevOutcome === undefined) s.prevOutcome = null;
    if (s.prevScene === undefined) s.prevScene = null;
    if (s.nightBonus === undefined) s.nightBonus = 0;
    if (s.aftermath === undefined) s.aftermath = null;
    if (!Array.isArray(s.returnStack)) s.returnStack = s.returnTo ? [s.returnTo] : [];
    if (s.chapterSeenDay === undefined) s.chapterSeenDay = null;
    if (s.sinceCombat === undefined) s.sinceCombat = 0;
    if (s.stats && !s.stats.decisiones) s.stats.decisiones = [];
    if (!s.pending) s.pending = [];
    if (!s.optionUse) s.optionUse = {};
    if (!s.doneOptions) s.doneOptions = {};
    if (!s.reputation) s.reputation = { vecinos: 0, militares: 0 };
    if (!s.rumors) s.rumors = makeRumors(s);
    if (!s.knowledge) {
      // Migración: lo ya conseguido implica conocimiento; lo demás, no.
      s.knowledge = {};
      if (s.cure && s.cure.verdad) s.knowledge.verdad = 2;
      if (s.cure && (s.cure.muestra || s.cure.cuaderno)) { s.knowledge.verdad = Math.max(s.knowledge.verdad || 0, 2); }
      if (s.flags && s.flags.mateoConocido) s.knowledge.vehiculo = 2;
      if (s.flags && s.flags.claraConocida) s.knowledge.refugio = 2;
      if (s.flags && s.flags.oficialTeDebe) s.knowledge.militares = 2;
    }
    if (!s.knowledgeDay) s.knowledgeDay = {};
    if (!s.prepared) s.prepared = {};
    if (!s.attempts) s.attempts = {};
    if (!s.bond) s.bond = Object.keys(BONDS)[Math.abs(s.seed || 1) % Object.keys(BONDS).length];
    // Migración de partidas de 5 días a la estructura de 7: nadie pierde su
    // partida; quien estaba en el amanecer final antiguo despierta en el
    // día de preparación y conserva objetos, relaciones y finales vistos.
    if (!s.calendar) {
      s.calendar = 7;
      if (!s.finished && s.day >= 5) { s.day = 5; s.nightPending = false; if (s.sceneId === 'amanecer_final') s.sceneId = 'calle'; }
      if (s.beatsDone) { delete s.beatsDone.cuenta_atras; }
    }
    var defM = originDef(s);
    if (defM && !s.routePlan) generateRoutePlan(s);
    if (defM) {
      Object.keys(defM.npcs).forEach(function (id) {
        if (!s.npcs[id]) { var nn = defM.npcs[id];
          s.npcs[id] = { trust: nn.trust0 || 40, stage: 0, alive: true, met: false, infected: !!nn.infected0, companion: false }; }
      });
      Object.keys(defM.places).forEach(function (id) {
        if (!s.places[id]) s.places[id] = { visits: 0, noise: 0, looted: 0, known: !!defM.places[id].known0, danger: 0 };
      });
      if (s.cast && Object.keys(defM.npcs).some(function (id) { return !s.cast[id]; })) assignCast(s);
    }
    if (!s.cast) {
      // Guardado anterior al reparto de nombres: el registro y demás textos
      // ya escritos guardan los nombres canónicos («Farmacia de Lucía»)
      // mientras la escena ya usa los nuevos (Dolores). Se reescriben una
      // sola vez al cargar, con el reparto recién asignado, para que no
      // convivan dos nombres del mismo personaje. Los rumores y las
      // consecuencias pendientes no se tocan: se renombran al mostrarse.
      assignCast(s);
      (s.log || []).forEach(function (e) { if (e && e.text) e.text = narrate(s, e.text); });
      ['outcome', 'prevOutcome'].forEach(function (k) {
        if (typeof s[k] === 'string') s[k] = narrate(s, s[k]);
      });
      if (Array.isArray(s.pendingOutcome)) {
        s.pendingOutcome = s.pendingOutcome.map(function (l) { return narrate(s, l); });
      }
      if (s.prevScene) {
        if (s.prevScene.title) s.prevScene.title = narrate(s, s.prevScene.title);
        if (s.prevScene.text) s.prevScene.text = narrate(s, s.prevScene.text);
      }
      if (s.stats && typeof s.stats.lastHelp === 'string') {
        s.stats.lastHelp = narrate(s, s.stats.lastHelp);
      }
    }
    if (!s.cluesNarrated) {
      // Indicios antiguos guardados con nombres canónicos: se reescriben
      // una sola vez con el reparto de esta partida.
      s.clues = (s.clues || []).map(function (c) { return narrate(s, c); });
      s.cluesNarrated = true;
    }
    traceEnsure(s, true);
    return s;
  }

  var api = {
    ORIGINS: ORIGINS, registerOrigin: registerOrigin, PROFESSIONS: PROFESSIONS, TRAITS: TRAITS,
    COMBAT_ACTIONS: COMBAT_ACTIONS, PHASES: PHASES,
    newGame: newGame, currentScene: currentScene, choose: choose, moveTo: moveTo,
    returnFromBeat: returnFromBeat, phaseOf: phaseOf, clockText: clockText,
    createCombat: createCombat, combatPulse: combatPulse, resolveCombat: resolveCombat,
    combatPressCircle: combatPressCircle, combatPressAction: combatPressAction,
    combatTick: combatTick, combatDone: combatDone, combatActiveAt: combatActiveAt,
    combatOutcome: combatOutcome, combatTiming: combatTiming, combatGain: combatGain,
    CREATION_COUNTS: CREATION_COUNTS, sampleCreation: sampleCreation,
    sleep: sleep, die: die, finish: finish, summary: summary,
    serialize: serialize, deserialize: deserialize, addLog: addLog,
    applyEffects: applyEffects, setCompanion: setCompanion, hasTag: hasTag, rngNext: rngNext, pick: pick,
    npcName: npcName, placeName: placeName, placePhrase: placePhrase, sceneHeading: sceneHeading,
    itemName: itemName, diary: diary,
    BONDS: BONDS, ROLE_VARIANTS: ROLE_VARIANTS, narrate: narrate, castOf: castOf,
    firstName: firstName, companionInfo: companionInfo, optionIcon: optionIcon,
    optionRisk: optionRisk, RISK_PROB: RISK_PROB, reputation: reputation, chapterOf: chapterOf, CHAPTERS: CHAPTERS,
    LAST_DAY: LAST_DAY, DAWN_DAY: DAWN_DAY, weatherOf: weatherOf, WEATHERS: WEATHERS,
    know: know, knowLevel: knowLevel, learn: learn, conceal: conceal,
    routeMode: routeMode, routeDirect: routeDirect, routeDay: routeDay, generateRoutePlan: generateRoutePlan,
    maturationDay: maturationDay, maturationReady: maturationReady,
    maturationReason: maturationReason, maturationLine: maturationLine, maturationStage: maturationStage,
    BUILD: BUILD, exportLog: exportLog, exportSummaryLog: exportSummaryLog,
    auditRoutes: auditRoutes, traceAnomalies: traceAnomalies,
  };
  root.QueVienen4 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
