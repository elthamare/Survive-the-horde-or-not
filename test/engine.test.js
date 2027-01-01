// Tests del motor narrativo 4.0: node test/engine.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const E = require('../js/engine.js');
require('../js/content-lab.js');
require('../js/content-meteorito.js');
require('../js/content-grimorio.js');
require('../js/content-ampliacion.js');
let n = 0;
function ok(c, m) { assert(c, m); n++; }
function eq(a, b, m) { assert.strictEqual(a, b, m + ' (' + a + ' !== ' + b + ')'); n++; }

function newState(seed) {
  return E.newGame({ seed: seed || 7, origin: 'laboratorio', profession: 'enfermera', traits: ['negociadora', 'oido_fino'] });
}
function resolveCombatWin(s, combat) {
  const ids = Object.keys(combat.meters);
  let i = 0;
  while (combat.pulse < combat.pulses) {
    E.combatPulse(s, combat, ids[Math.min(i, ids.length - 1)], 'perfect');
    if (combat.meters[ids[Math.min(i, ids.length - 1)]].value >= combat.meters[ids[Math.min(i, ids.length - 1)]].total) i++;
  }
  return E.resolveCombat(s, combat);
}
const SAFE_BEAT = ['dormir', 'ignorar_furgonetas', 'mirar_brote', 'organizar_beat', 'buscar_falta', 'aceptar_sara', 'pelea_encuentro',
  'convivencia_turno', 'preparacion_refugio', 'ayudar_cena', 'organizar_vecinos_preparacion',
  'normas_convivencia', 'seguir_preparando', 'aceptar_hector', 'aceptar_ruiz'];
function chooseId(s, id) {
  for (let step = 0; step < 12; step++) {
    if (s.finished) throw new Error('partida terminada buscando ' + id);
    const sc = E.currentScene(s);
    const idx = sc.options.findIndex(o => o.id === id);
    if (idx >= 0) {
      const r = E.choose(s, idx);
      if (r.combat) return resolveCombatWin(s, r.combat);
      return r;
    }
    const safe = sc.options.find(o => SAFE_BEAT.includes(o.id));
    if (!safe) throw new Error('sin opción ' + id + ' en ' + sc.id + ': ' + sc.options.map(o => o.id).join(','));
    const r = E.choose(s, safe.index);
    if (r.combat) resolveCombatWin(s, r.combat);
  }
  throw new Error('demasiados pasos buscando ' + id);
}

// --- creación y validación ---
assert.throws(() => E.newGame({ profession: 'enfermera', traits: ['negociadora'] }), /dos rasgos/); n++;
assert.throws(() => E.newGame({ profession: 'enfermera', traits: ['negociadora', 'negociadora'] }), /dos rasgos/); n++;
assert.throws(() => E.newGame({ profession: 'astronauta', traits: ['negociadora', 'piernas'] }), /Profesión/); n++;
{
  const s = newState();
  eq(s.day, 0, 'empieza día 0');
  eq(s.actionsLeft, 14, '14 acciones el día 0');
  eq(E.phaseOf(s), 'mañana', 'fase inicial');
  eq(E.clockText(s), null, 'sin reloj no hay hora exacta');
  chooseId(s, 'preparar');
  ok(s.items.includes('reloj'), 'preparar da reloj');
  ok(/^\d\d:\d\d$/.test(E.clockText(s)), 'con reloj hay hora exacta: ' + E.clockText(s));
}

// --- ruta completa a la cura con Elena ---
{
  const s = newState(11);
  chooseId(s, 'escuchar');
  chooseId(s, 'tomas0');
  chooseId(s, 'ir_farmacia');
  chooseId(s, 'avisar_lucia');
  ok(s.flags.avisasteLucia, 'avisaste a Lucía');
  ok(s.log.some(e => /Persuasión.*umbral/.test(e.text)), 'log de persuasión con umbral');
  chooseId(s, 'pedir_antibioticos');
  ok(s.cure.verdad, 'verdad de la cura por Lucía');
  ok(s.clues.length >= 2, 'indicios día 0: ' + s.clues.join(' | '));
  chooseId(s, 'ir_calle');
  chooseId(s, 'poligono_ir'); // beat furgonetas puede interceptar
  chooseId(s, 'elena_poligono');
  chooseId(s, 'creer_elena');
  chooseId(s, 'forzar_almacen');
  chooseId(s, 'coger_muestra'); // noche + brote interceptan; el helper duerme y resuelve
  ok(s.cure.muestra && s.items.includes('muestra'), 'muestra conseguida');
  if (s.sceneId === 'almacen') chooseId(s, 'salir_almacen');
  chooseId(s, 'ir_calle');
  chooseId(s, 'ir_farmacia');
  chooseId(s, 'hospital_ir');
  chooseId(s, 'taquilla_elena');
  ok(s.cure.cuaderno, 'cuaderno conseguido');
  chooseId(s, 'elena_hospital');
  chooseId(s, 'comprometer_elena');
  ok(s.cure.cientifica, 'Elena comprometida');
  chooseId(s, 'laboratorio_ir');
  chooseId(s, 'sintetizar');
  chooseId(s, 'defender_lab');
  ok(s.cure.sintetizada, 'cura sintetizada');
  chooseId(s, 'cerrar_cura');
  ok(s.finished && s.ending.id === 'cura', 'final de cura alcanzado');
  ok(E.summary(s).length >= 3, 'resumen final con historia');
}

// --- garantía: Elena muere (día 4) y la cura sigue por Lucía ---
{
  const s = newState(23);
  // avanzar ignorando casi todo hasta la fractura del día 4
  let guard = 0;
  while (s.sceneId !== 'beat_fractura' && !s.finished && guard++ < 200) {
    const sc = E.currentScene(s);
    const pref = ['dormir', 'ignorar_furgonetas', 'huir_brote', 'organizar_beat', 'convivencia_turno', 'ir_calle', 'salir'];
    const opt = sc.options.find(o => pref.includes(o.id)) || sc.options[sc.options.length - 1];
    const r = E.choose(s, opt.index);
    if (r.combat) resolveCombatWin(s, r.combat);
  }
  eq(s.sceneId, 'beat_fractura', 'la fractura llega el día 4 aunque ignores el hilo');
  chooseId(s, 'cuaderno_beat');
  ok(!s.npcs.elena.alive, 'Elena muere en esta ruta');
  ok(s.cure.cuaderno, 'el cuaderno sobrevive a Elena');
  chooseId(s, 'laboratorio_ir');
  chooseId(s, 'registrar_laboratorio'); // reactivos
  ok(s.items.includes('reactivos'), 'reactivos para la vía alternativa');
  chooseId(s, 'subir_hospital');
  chooseId(s, 'volver_calle_hosp');
  chooseId(s, 'poligono_ir');
  if (!s.flags.almacenAbierto) chooseId(s, 'forzar_almacen');
  chooseId(s, 'coger_muestra');
  if (s.sceneId === 'almacen') chooseId(s, 'salir_almacen');
  chooseId(s, 'ir_calle');
  chooseId(s, 'ir_farmacia');
  chooseId(s, 'hospital_ir');
  chooseId(s, 'laboratorio_ir');
  chooseId(s, 'lucia_alternativa');
  ok(s.cure.alternativa, 'vía alternativa de Lucía activada sin Elena');
  chooseId(s, 'sintetizar');
  chooseId(s, 'defender_lab');
  if (s.sceneId === 'final_cura') chooseId(s, 'cerrar_cura');
  ok(s.finished && s.ending.id === 'cura', 'cura alcanzable aunque muera Elena');
}

// --- jugador que ignora todo: desenlace forzado, nunca sin fin ---
{
  const s = newState(31);
  let guard = 0;
  while (!s.finished && guard++ < 300) {
    const sc = E.currentScene(s);
    ok(sc.options.length >= 1 && sc.options.length <= 5, 'opciones 1-5 en ' + sc.id);
    const pref = ['dormir', 'ignorar_furgonetas', 'huir_brote', 'convivencia_apartado', 'cerrar_verja', 'echar_anciano', 'preparacion_refugio', 'organizar_vecinos_preparacion', 'seguir_preparando', 'rechazar_sara', 'rechazar_hector', 'rechazar_ruiz', 'quedarse_final', 'ir_calle', 'salir'];
    const opt = sc.options.find(o => pref.includes(o.id)) || sc.options[sc.options.length - 1];
    const r = E.choose(s, opt.index);
    if (r.combat) { // ni siquiera pelea: deja pasar todos los pulsos
      while (r.combat.pulse < r.combat.pulses) E.combatPulse(s, r.combat, null, 'pass');
      E.resolveCombat(s, r.combat);
    }
  }
  ok(s.finished && s.ending, 'desenlace forzado para el jugador pasivo: ' + (s.ending && s.ending.id));
  ok(s.day <= 7, 'termina a más tardar al amanecer del día 7');
}

// --- presión anti-bucle: registrar agota y hace ruido ---
{
  const s = newState(41);
  chooseId(s, 'salir');
  chooseId(s, 'ir_casa');
  const noise0 = s.places.casa.noise;
  chooseId(s, 'registrar_casa');
  ok(s.items.includes('sarten'), 'primer registro rinde');
  chooseId(s, 'registrar_casa');
  chooseId(s, 'registrar_casa');
  eq(s.places.casa.looted, 3, 'tres registros agotan la casa');
  ok(s.places.casa.noise > noise0, 'registrar hace ruido acumulado: ' + s.places.casa.noise);
  ok(!E.currentScene(s).options.some(o => o.id === 'registrar_casa'), 'agotado: ya no se puede registrar');
  ok(s.log.some(e => /ya no queda casi nada/.test(e.text)), 'log de agotamiento');
}

// --- propiedad social: con el dueño dentro no se registra ---
{
  const s = newState(43);
  chooseId(s, 'escuchar');
  chooseId(s, 'tomas0');
  chooseId(s, 'ir_casa_tomas');
  const opts = E.currentScene(s).options.map(o => o.id);
  ok(!opts.some(id => id.startsWith('registrar')), 'sin opción de registrar con Tomás dentro: ' + opts.join(','));
  ok(opts.includes('llamar_tomas') && opts.includes('forzar_tomas'), 'opciones sociales y forzar, con precio');
  const trust0 = s.npcs.tomas.trust;
  chooseId(s, 'llamar_tomas');
  if (s.sceneId === 'tomas_interior') {
    const t1 = s.npcs.tomas.trust;
    chooseId(s, 'registrar_delante_tomas');
    ok(s.npcs.tomas.trust < t1 - 20, 'registrar delante rompe la confianza');
    eq(s.sceneId, 'casa_tomas', 'te echa de su casa');
  } else {
    ok(s.npcs.tomas.trust <= trust0, 'si no abre, no hay registro posible');
  }
  const s2 = newState(47);
  chooseId(s2, 'salir');
  chooseId(s2, 'ir_casa_tomas');
  const tt = s2.npcs.tomas.trust;
  chooseId(s2, 'forzar_tomas');
  ok(s2.npcs.tomas.trust < tt - 20, 'forzar la puerta de un vecino se cobra en confianza');
  ok(s2.places.casa_tomas.noise >= 4, 'forzar hace ruido en el barrio');
}

// --- combate por medidores: umbrales, combinación, fallo ---
{
  const s = newState(53);
  s.items.push('sarten');
  const spec = {
    enemy: 'Zombi de prueba', pulses: 8, noisePlace: 'calle', noise: 2,
    actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
      { id: 'huida', partial: 4, total: 8 }],
    winGoto: 'calle', partialGoto: 'calle', loseGoto: 'casa',
  };
  const c = E.createCombat(s, spec);
  E.combatPulse(s, c, 'empujon', 'good');    // +4 (margen gradual)
  E.combatPulse(s, c, 'empujon', 'perfect'); // +4
  E.combatPulse(s, c, null, 'pass');         // amenaza +1
  E.combatPulse(s, c, 'cuerpo', 'good');     // +4 +1 sartén
  const fear0 = s.fear;
  E.combatPulse(s, c, 'cuerpo', 'miss');     // amenaza +1, miedo +2
  ok(s.fear > fear0, 'fallar sube el miedo');
  E.combatPulse(s, c, 'huida', 'good');      // +4
  E.combatPulse(s, c, 'empujon', 'good');    // total de sobra
  E.combatPulse(s, c, 'huida', 'perfect');   // +4
  ok(c.meters.empujon.value >= c.meters.empujon.total, 'empujón llega a total');
  const res = E.resolveCombat(s, c);
  eq(res.outcome.result, 'victoria', 'resolución victoria');
  eq(res.outcome.main.id, 'empujon', 'acción principal empujón');
  ok(res.outcome.second && res.outcome.second.id === 'huida', 'segunda acción combinada: huida parcial');
  ok(s.log.some(e => /Resolución:/.test(e.text)), 'log de resolución con números');
  // derrota: dejar pasar todo
  const c2 = E.createCombat(s, spec);
  while (c2.pulse < c2.pulses) E.combatPulse(s, c2, null, 'pass');
  const res2 = E.resolveCombat(s, c2);
  eq(res2.outcome.result, 'derrota', 'sin pulsar manda la amenaza');
  ok(s.health < 100, 'la derrota hiere, no mata al instante');
}

// --- acompañante: máximo uno ---
{
  const s = newState(59);
  E.applyEffects(s, [['companion', 'marta']]);
  E.applyEffects(s, [['companion', 'lucia']]);
  eq(s.companion, 'lucia', 'solo un acompañante estable');
  ok(!s.npcs.marta.companion, 'la anterior deja de acompañar');
}

// --- guardado v4 ---
{
  const s = newState(61);
  chooseId(s, 'escuchar');
  const back = E.deserialize(E.serialize(s));
  eq(back.sceneId, s.sceneId, 'guardado v4 ida y vuelta');
  eq(back.v, 4, 'versión 4');
  assert.throws(() => E.deserialize(JSON.stringify({ v: 3 })), /no válido/); n++;
}

// --- correcciones de presentación: consecuencia visible, contracciones, HUD, portada ---
{
  const s = newState(67);
  chooseId(s, 'escuchar');
  const antes = E.currentScene(s).text;
  chooseId(s, 'tomas0');
  const despues = E.currentScene(s);
  ok(despues.text !== antes, 'preguntar a Tomás cambia el texto de escena');
  ok(despues.outcome && despues.outcome.includes('El marido de ' + E.firstName(s, 'lucia') + ' trabaja en la planta'),
    'la consecuencia se lee separada, no solo en el log (con el nombre del reparto)');
  ok(despues.outcome && !despues.text.includes(despues.outcome),
    'la descripción vigente no arrastra la consecuencia pegada');
  ok(despues.previous && despues.previous.text && !despues.text.includes(despues.previous.text),
    'la descripción anterior va aparte, en el bloque «Antes»');
  ok(despues.art.bubble.includes('no volvió'), 'la viñeta también refleja la conversación');
  chooseId(s, 'ir_farmacia');
  const labels = E.currentScene(s).options.map(o => o.label);
  const localMarta = { bar: 'Ir al bar de ', panaderia: 'Ir a la panadería de ', cafeteria: 'Ir a la cafetería de ' }[s.cast.marta.variant];
  ok(labels.includes(localMarta + E.firstName(s, 'marta')), 'salida al local de la variante: ' + labels.join(' | '));
  ok(!labels.some(l => /\ba el\b/.test(l)), 'ninguna opción con «a el»');
  // decisión sin línea narrativa en el log: consecuencia de reserva visible
  const s2 = newState(71);
  chooseId(s2, 'salir');
  chooseId(s2, 'ir_casa');
  const t0 = E.currentScene(s2).text;
  chooseId(s2, 'descansar');
  const trasDescansar = E.currentScene(s2);
  ok(trasDescansar.outcome && trasDescansar.outcome.startsWith('Descansas un rato'),
    'descansar muestra su consecuencia separada de la escena');
  ok(trasDescansar.text.length < trasDescansar.sceneText.length,
    'si sigues en el mismo sitio, la escena se resume y no se repite entera');
  ok(trasDescansar.previous && trasDescansar.previous.text === trasDescansar.sceneText,
    'la descripción completa anterior queda en el bloque «Antes»');
  // HUD y portada (comprobación estática de la interfaz)
  const gameSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  const contentSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'content-lab.js'), 'utf8');
  ok(gameSrc.includes("' · Acciones ' + left + '/' + state.actionsPerDay"), 'HUD con acciones n/total');
  ok(gameSrc.includes("'●'.repeat(left)") && gameSrc.includes("'○'.repeat(state.actionsPerDay - left)"),
    'marcas llenas/vacías de acciones');
  ok(!gameSrc.includes("'✕'.repeat"), 'sin fila de ✕ para las acciones');
  ok(!/(?<![a-záéíóúüñ])(a|de) el(?![a-záéíóúüñ])/.test(contentSrc), 'contenido sin contracciones mal hechas');
  ok(/#cover\{[^}]*overflow:hidden/.test(cssSrc), 'portada sin desplazamiento de página');
  ok(/\.cover-card\{[^}]*height:100%[^}]*display:flex/.test(cssSrc), 'tarjeta de creación a altura completa');
  ok(cssSrc.includes('@media (max-width:560px),(max-height:780px)'), 'portada compacta en móvil vertical');
  // Con la sección de vínculo, la creación se compacta en móvil para que
  // «Empezar el día 0», práctica y demás botones no queden recortados.
  const mobileCss = cssSrc.slice(cssSrc.indexOf('@media (max-width:560px),(max-height:780px)'));
  ok(/\.chips button\{padding:5px 7px/.test(mobileCss), 'chips compactos en móvil (con vínculo)');
  ok(/#btn-play\{margin-top:6px;padding:10px/.test(mobileCss), 'botón de empezar compacto en móvil');
  ok(/\.cover-row button\{padding:6px/.test(mobileCss), 'botones inferiores compactos en móvil');
  ok(gameSrc.includes('E.placeName(state, id)'), 'el mapa usa el nombre del reparto, no el canónico');
}

// --- integridad del contenido: goto existentes ---
{
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'content-lab.js'), 'utf8');
  const sceneIds = new Set([...src.matchAll(/SCENES\.(\w+)\s*=/g)].map(m => m[1]));
  const gotos = [...src.matchAll(/(?:goto|successGoto|failGoto|winGoto|partialGoto|loseGoto):\s*'(\w+|__return__)'/g)].map(m => m[1]);
  ok(gotos.length > 40, 'muchos goto que comprobar: ' + gotos.length);
  gotos.forEach(g => ok(g === '__return__' || sceneIds.has(g), 'goto existe: ' + g));
  ok(sceneIds.size >= 25, 'escenas suficientes: ' + sceneIds.size);
}

// --- tres orígenes: integridad, diario, encuentro y origen secreto ---
{
  ok(Object.keys(E.ORIGINS).sort().join(',') === 'grimorio,laboratorio,meteorito', 'tres orígenes registrados');
  const seen = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    seen.add(E.newGame({ seed, profession: 'enfermera', traits: ['negociadora', 'oido_fino'] }).origin);
  }
  ok(seen.size === 3, 'origen aleatorio según semilla: ' + [...seen].join(','));
  for (const origin of ['laboratorio', 'meteorito', 'grimorio']) {
    const def = E.ORIGINS[origin];
    ok(def.thread && def.thread.length >= 5, origin + ' hilo del diario');
    ok(def.routes && Object.keys(def.routes).length >= 2, origin + ' dos vías de final');
    ok(def.scenes.encuentro && def.scenes.amanecer_final && def.scenes.final && def.scenes.noche && def.scenes.sintesis,
      origin + ' escenas obligatorias');
    const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'content-' +
      (origin === 'laboratorio' ? 'lab' : origin) + '.js'), 'utf8');
    const sceneIds = new Set([...src.matchAll(/SCENES\.(\w+)\s*=/g)].map(m => m[1]));
    const gotos = [...src.matchAll(/(?:goto|successGoto|failGoto|winGoto|partialGoto|loseGoto):\s*'(\w+|__return__)'/g)].map(m => m[1]);
    gotos.forEach(g => ok(g === '__return__' || sceneIds.has(g), origin + ' goto existe: ' + g));
    ok(!/(?<![a-záéíóúüñ])(a|de) el(?![a-záéíóúüñ])/.test(src.replace(/'Ir a ' \+ x\[1\]/g, '')), origin + ' sin contracciones mal hechas');
    const s = E.newGame({ seed: 5, origin, profession: 'profesora', traits: ['negociadora', 'sangre_fria'] });
    const d = E.diary(s);
    ok(d.thread.length >= 5 && d.routes.length >= 2, origin + ' diario con hilo y vías');
    // encuentro por presión: tras el brote, ~9 acciones sin combate fuerzan uno
    s.day = 2; s.sinceCombat = 14; s.beatsDone = { senal: true, furgonetas: true, brote: true, cerco: true };
    const r = E.moveTo(s, def.startPlace === 'casa' ? 'calle' : def.startPlace);
    ok(s.sceneId === 'encuentro', origin + ' encuentro forzado por presión (escena ' + s.sceneId + ')');
  }
  // feedback de combate pulso a pulso
  const s = newState(21);
  const combat = E.createCombat(s, { enemy: 'Zombi de prueba', pulses: 3,
    actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
    winGoto: 'calle', loseGoto: 'casa' });
  E.combatPulse(s, combat, 'empujon', 'perfect');
  ok(combat.lastFeedback && combat.lastFeedback.quality === 'perfect', 'feedback perfecto registrado');
  ok(combat.meters.empujon.value >= 3, 'perfecto sube más que acierto');
  // interfaz: toggle de texto, diario, sin beige
  const gameSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  const indexSrc = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ok(gameSrc.includes("scene-text').addEventListener('click'") && gameSrc.includes('openSceneModal'), 'texto de evento en modal');
  // evento ampliado ajustado al contenido (sin hueco muerto) y viñeta que
  // absorbe el sobrante; el canvas se mide tras aplicar el layout
  ok(/#scene-text\{flex:0 1 auto;[^}]*max-height:min\(36dvh,340px\)/.test(cssSrc),
    'texto de evento con altura al contenido y máximo');
  ok(/#panel-wrap\{[^}]*flex:1 1 auto/.test(cssSrc), 'la viñeta crece con el sobrante');
  ok(!cssSrc.includes('text-compact #panel-wrap{flex-basis:42dvh}'), 'sin altura fija al encoger');
  ok(gameSrc.includes('requestAnimationFrame') && gameSrc.indexOf('renderLog();') <
     gameSrc.indexOf('Art.drawPanel(canvas, sc.art'), 'viñeta dibujada tras el layout');
  ok(gameSrc.includes('btn-diary') && indexSrc.includes('btn-diary'), 'diario en la interfaz');
  ok(gameSrc.includes('Lo que acaba de pasar') && gameSrc.includes('scene-previous') &&
     gameSrc.includes('Antes · '), 'modal separa consecuencia, escena y anterior en gris');
  ok(gameSrc.includes('chapter-card') && cssSrc.includes('.scene-previous{') &&
     cssSrc.includes('color:#6b7280'), 'tarjeta de capítulo y anterior atenuada');
  ok(gameSrc.includes('sc.outcome || sc.text'), 'la franja resumen no pega las dos descripciones');
  ok(gameSrc.includes('varios círculos cerrándose a la vez'), 'combate de círculos explicado en pantalla');
  ok(gameSrc.includes('showFeedback'), 'feedback inmediato de combate');
  ok(!/#e8dcc0|#f4ecd8|#fff8e6/.test(cssSrc), 'fuera beige años 20');
  ok(cssSrc.includes('--blood:#e01e26') && cssSrc.includes('--gold:#ffd21f'), 'paleta cómic saturada');
  ok(indexSrc.includes('content-meteorito.js') && indexSrc.includes('content-grimorio.js') &&
     indexSrc.includes('images.js'), 'index carga orígenes e imágenes');
}

// --- fuzz: ninguna ruta se queda sin opciones ni sin final ---
{
  const profs = Object.keys(E.PROFESSIONS), traits = Object.keys(E.TRAITS);
  let endings = {};
  for (const origin of ['laboratorio', 'meteorito', 'grimorio'])
  for (let seed = 1; seed <= 40; seed++) {
    const s = E.newGame({
      seed: seed * 977 + 13, origin,
      profession: profs[seed % profs.length],
      traits: [traits[seed % traits.length], traits[(seed + 2) % traits.length]],
    });
    let guard = 0;
    while (!s.finished && guard++ < 400) {
      const sc = E.currentScene(s);
      assert(sc.options.length >= 1 && sc.options.length <= 5,
        'opciones fuera de rango en ' + origin + '/' + sc.id + ' semilla ' + seed + ': ' + sc.options.length);
      assert(sc.text && sc.text.length > 20, 'texto de escena en ' + sc.id);
      const idx = Math.floor(E.rngNext(s) * sc.options.length);
      const r = E.choose(s, idx);
      if (r.combat) {
        const ids = Object.keys(r.combat.meters);
        while (r.combat.pulse < r.combat.pulses) {
          const a = ids[Math.floor(E.rngNext(s) * ids.length)];
          const q = ['perfect', 'good', 'good', 'miss', 'pass'][Math.floor(E.rngNext(s) * 5)];
          E.combatPulse(s, r.combat, q === 'pass' ? null : a, q);
        }
        E.resolveCombat(s, r.combat);
      }
    }
    assert(s.finished && s.ending, origin + ' semilla ' + seed + ' llega a un final (día ' + s.day + ', escena ' + s.sceneId + ')');
    endings[origin + ':' + s.ending.id] = (endings[origin + ':' + s.ending.id] || 0) + 1;
    n++;
  }
  console.log('  finales del fuzz:', JSON.stringify(endings));
}


// --- feedback 1 ene 2027: textos sin mecánicas, círculos simultáneos,
//     repertorio aleatorio, práctica y modal ---
{
  // 1) En descripciones, consecuencias y diálogos no salen mecánicas directas.
  const BANNED = [
    /\+\d/, /[−-]\d+\s*(a|de|en)\b/, /umbral\s*\d/, /\bmedidor(es)?\b/i,
    /\bacciones\b/i, /\bdirector\b/i, /\bbanderas?\s+(de estado|del juego)\b/i, /\bchequeo\b/i,
    /\bmecánica/i, /\bconfianza\s*\d/i, /\bmiedo\s*[+−-]\s*\d/i,
    /por pulso/i, /pulsador/i, /se encarece/i, /vía alternativa/i,
    /hilo de (la|el|Lucía)/i, /cuarta opción/i, /cuarta pared/i,
  ];
  function scanText(t, where) {
    if (!t || typeof t !== 'string') return;
    for (const re of BANNED) {
      assert(!re.test(t), 'mecánica directa en ' + where + ' [' + re + ']: ' + t.slice(0, 120));
    }
    n++;
  }
  for (const origin of ['laboratorio', 'meteorito', 'grimorio']) {
    const def = E.ORIGINS[origin];
    Object.values(def.items).forEach(it => scanText(it.desc, origin + ' objeto ' + it.name));
    Object.values(def.npcs).forEach(npc => { scanText(npc.look, origin + ' npc'); scanText(npc.fear, origin + ' npc miedo'); });
    for (let day = 0; day <= 7; day++) {
      const s = E.newGame({ seed: 99, origin, profession: 'enfermera', traits: ['negociadora', 'oido_fino'] });
      s.day = day;
      for (const [id, sc] of Object.entries(def.scenes)) {
        try {
          const text = typeof sc.text === 'function' ? sc.text(s) : sc.text;
          scanText(text, origin + '/' + id + ' día ' + day);
          const opts = typeof sc.options === 'function' ? sc.options(s) : (sc.options || []);
          opts.forEach(o => scanText(o.label, origin + '/' + id + ' opción'));
        } catch (e) {
          if (String(e.message).startsWith('mecánica directa')) throw e;
          // escenas que exigen estado concreto: su texto literal se escanea abajo
        }
      }
    }
    // Consecuencias narrativas literales en el código (log narr/info/danger).
    const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'content-' +
      (origin === 'laboratorio' ? 'lab' : origin) + '.js'), 'utf8');
    for (const m of src.matchAll(/\['log', '(?:narr|info|danger)', '((?:[^'\\]|\\.)*)'\]/g)) {
      scanText(m[1], origin + ' consecuencia');
    }
  }
  Object.values(E.PROFESSIONS).forEach(pr => scanText(pr.desc, 'profesión ' + pr.name));
  Object.values(E.TRAITS).forEach(tr => scanText(tr.desc, 'rasgo ' + tr.name));
  // La consecuencia repetida tampoco habla de acciones.
  const sRep = newState(73);
  chooseId(sRep, 'salir'); chooseId(sRep, 'ir_casa'); chooseId(sRep, 'descansar');
  const out1 = E.currentScene(sRep).outcome;
  ok(!E.currentScene(sRep).options.some(o => o.id === 'descansar'),
    'descansar no se repite el mismo día si no estás agotado (sin vueltas)');
  sRep.tired = 80;
  chooseId(sRep, 'descansar');
  ok(E.currentScene(sRep).outcome !== out1, 'repetir decisión cambia la consecuencia');
  scanText(E.currentScene(sRep).outcome, 'consecuencia repetida');

  // 2) Combate: varios círculos a la vez, todos aparecen y se resuelven.
  const s = newState(79);
  const spec = { enemy: 'Zombi de prueba', pulses: 9, noisePlace: 'calle', noise: 2,
    actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
      { id: 'esquiva', partial: 4, total: 8 }, { id: 'huida', partial: 4, total: 8 }],
    winGoto: 'calle', partialGoto: 'calle', loseGoto: 'casa' };
  const c = E.createCombat(s, spec);
  eq(c.circles.length, 9, 'círculos según enemigo duro');
  ok(c.circles.every((x, i) => i === 0 || x.startAt > c.circles[i - 1].startAt),
    'círculos salen con diferencia pequeña, en orden');
  const gap = c.circles[1].startAt - c.circles[0].startAt;
  ok(gap > 0 && gap < c.timing.duration / 2, 'diferencia pequeña entre círculos: ' + gap + ' ms');
  // En un instante dado hay varios activos a la vez (no solo el primero).
  const midAt = c.circles[2].startAt + 50;
  const actives = E.combatActiveAt(c, midAt);
  ok(actives.length >= 3, 'varios círculos activos simultáneamente: ' + actives.length);
  ok(new Set(actives.map(x => x.action)).size >= 2, 'círculos simultáneos de acciones distintas');
  // Ciclo completo con temporizadores simulados: tocar al centro, tarde,
  // demasiado pronto y dejar expirar; todos se resuelven.
  const c0 = c.circles[0];
  const hit0 = E.combatPressCircle(s, c, c0.id, c0.targetAt);
  eq(hit0.quality, 'perfect', 'tocar en el centro es perfecto');
  ok(c.meters[c0.action].value >= 3, 'perfecto sube el medidor de su acción');
  const c1 = c.circles[1];
  const hit1 = E.combatPressCircle(s, c, c1.id, c1.targetAt + 200);
  ok(hit1.quality === 'great' && hit1.gain >= 4, 'cerca del centro suma mucho: +' + hit1.gain);
  const c2 = c.circles[2];
  const hit2 = E.combatPressCircle(s, c, c2.id, c2.targetAt + 480);
  ok(hit2.gain >= 2, 'pasado el centro pero dentro del margen suma: +' + hit2.gain);
  const c3 = c.circles[3];
  const threat0 = c.threat;
  eq(E.combatPressCircle(s, c, c3.id, c3.startAt + 10).quality, 'miss', 'demasiado pronto es fallo');
  ok(c.threat > threat0, 'fallar sube la amenaza');
  // Concentrar el resto de aciertos en una acción y dejar expirar el último.
  c.circles.slice(4, -1).forEach(x => { x.action = 'empujon'; E.combatPressCircle(s, c, x.id, x.targetAt); });
  const expired = E.combatTick(s, c, c.circles[c.circles.length - 1].expiresAt + 1);
  ok(expired.length >= 1, 'los no tocados expiran: ' + expired.length);
  ok(E.combatDone(c), 'todos los círculos se resuelven, no solo el primero');
  eq(c.pulse, c.circles.length, 'contador de círculos completo');
  const outcome = E.combatOutcome(c);
  ok(outcome.main && outcome.result !== 'derrota', 'con aciertos hay acción principal');
  // Dificultad: enemigo duro = más círculos y cierre más rápido.
  const easy = E.combatTiming(s, { pulses: 7 }, {});
  const hard = E.combatTiming(s, { pulses: 10 }, {});
  ok(hard.count > easy.count && hard.duration < easy.duration,
    'más duro: más círculos (' + hard.count + '>' + easy.count + ') y más rápido (' +
    hard.duration + '<' + easy.duration + ' ms)');
  const wide = E.combatTiming(s, { pulses: 9 }, { wideWindow: true });
  ok(wide.duration > E.combatTiming(s, { pulses: 9 }, {}).duration, 'ventana amplia da más tiempo');
  // Práctica: mismo combate, sin tocar estadísticas de partida.
  const combates0 = s.stats.combates;
  const pc = E.createCombat(s, spec, { practice: true });
  eq(s.stats.combates, combates0, 'la práctica no cuenta como combate de partida');
  ok(pc.circles.length >= 7 && E.combatActiveAt(pc, pc.circles[2].startAt + 10).length >= 3,
    'la práctica también tiene círculos simultáneos');

  // 3) Repertorio amplio, muestra aleatoria del mismo tamaño, sin duplicados.
  ok(Object.keys(E.PROFESSIONS).length >= 12, 'profesiones ampliadas: ' + Object.keys(E.PROFESSIONS).length);
  ok(Object.keys(E.TRAITS).length >= 12, 'rasgos ampliados: ' + Object.keys(E.TRAITS).length);
  eq(E.CREATION_COUNTS.professions, 4, 'se muestran las profesiones de siempre');
  eq(E.CREATION_COUNTS.traits, 6, 'se muestran los rasgos de siempre');
  const offers = new Set();
  for (let i = 0; i < 60; i++) {
    const offer = E.sampleCreation();
    eq(offer.professions.length, 4, 'muestra de profesiones');
    eq(offer.traits.length, 6, 'muestra de rasgos');
    eq(new Set(offer.professions).size, 4, 'sin profesiones duplicadas');
    eq(new Set(offer.traits).size, 6, 'sin rasgos duplicados');
    offer.professions.forEach(id => ok(E.PROFESSIONS[id], 'profesión válida ' + id));
    offer.traits.forEach(id => ok(E.TRAITS[id], 'rasgo válido ' + id));
    offers.add(offer.professions.join(',') + '|' + offer.traits.join(','));
  }
  ok(offers.size > 30, 'la muestra varía entre visitas: ' + offers.size + ' combinaciones');
  // Toda profesión/rasgo nuevo tiene efecto (etiquetas que el motor usa).
  const USED_TAGS = ['medicina', 'calma', 'barrio', 'huida', 'manitas', 'fuerza', 'persuasion', 'percepcion', 'ritmo'];
  Object.values(E.PROFESSIONS).concat(Object.values(E.TRAITS)).forEach(x => {
    ok(x.tags.length >= 1 && x.tags.every(t => USED_TAGS.includes(t)),
      x.name + ' con etiquetas con efecto: ' + x.tags.join(','));
  });
  // Y una partida con profesión/rasgos nuevos funciona.
  const sNew = E.newGame({ seed: 3, origin: 'grimorio', profession: 'bombero', traits: ['bailarin', 'instinto'] });
  ok(E.currentScene(sNew).options.length >= 1, 'partida con repertorio nuevo');

  // 4) Interfaz: modal de descripción, práctica, confirmación propia, extras.
  const gameSrc2 = fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8');
  const indexSrc2 = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const cssSrc2 = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  ok(gameSrc2.includes('openSceneModal') && gameSrc2.includes("closeLabel: 'Seguir ▸'"),
    'descripción en modal con foco');
  ok(gameSrc2.includes('if (isNewScene && !combat) openSceneModal(sc)'),
    'el modal se abre al llegar a la escena');
  ok(!gameSrc2.includes('window.confirm'), 'sin diálogo del navegador');
  ok(gameSrc2.includes('confirmModal('), 'confirmación de nueva partida propia');
  ok(indexSrc2.includes('btn-practice') && gameSrc2.includes('startPractice'),
    'botón de probar el combate en la portada');
  ok(indexSrc2.includes('btn-endings') && gameSrc2.includes('qv4-endings'),
    'galería de finales descubiertos');
  ok(gameSrc2.includes("data-set=\"sound\"") && gameSrc2.includes("data-set=\"vibrate\""),
    'ajustes de sonido y vibración');
  ok(gameSrc2.includes('requestAnimationFrame(combatFrame)') && gameSrc2.includes('combatPressAction'),
    'círculos dibujados por rAF según horario del motor');
  ok(!indexSrc2.includes('ring-svg'), 'fuera el anillo único secuencial');
  ok(cssSrc2.includes('.ring-move') && cssSrc2.includes('#meters{display:grid'),
    'arena de círculos por acción');
  // Modal de combate entero sin desplazamiento: altura completa en flex,
  // ilustración encogible, medidores horizontales y estado de resultado
  // compacto (sin explicación, círculos pequeños) con el botón visible.
  ok(/#combat\{overflow:hidden/.test(cssSrc2), 'combate sin desplazamiento interno');
  ok(/\.combat-card\{height:100%;display:flex;flex-direction:column;overflow:hidden/.test(cssSrc2),
    'tarjeta de combate a altura completa en flex');
  ok(/#combat-panel\{flex:0 1 13dvh;min-height:44px/.test(cssSrc2),
    'ilustración de combate encogible si falta sitio');
  ok(/\.meter-btn\{display:grid;grid-template-columns:54px 1fr/.test(cssSrc2),
    'medidores horizontales compactos');
  ok(cssSrc2.includes('#combat.combat-done #combat-hint{display:none}'),
    'al terminar se retira la explicación para que quepa el resultado');
  ok(gameSrc2.includes("classList.add('combat-done')") &&
     gameSrc2.includes("classList.remove('hidden', 'combat-done')"),
    'estado compacto de resultado al acabar el combate');
  ok(!gameSrc2.includes("' acciones</span>'"), 'coste de opción sin cifras');
}

// --- margen gradual de combate (feedback 1 ene 2027: demasiado estricto) ---
{
  const s = newState(83);
  const timing = E.combatTiming(s, { pulses: 8 }, {});
  // Curva gradual y monótona al acercarse al momento exacto, por ambos lados.
  const dists = [0, 120, 250, 350, 450, 600, 750];
  const gains = dists.map(d => E.combatGain(d, timing).gain);
  ok(gains.every((g, i) => i === 0 || g <= gains[i - 1]), 'puntos monótonos al alejarse: ' + gains.join(','));
  ok([0, 120, 250, 350, 450].every(d => E.combatGain(-d, timing).gain === E.combatGain(d, timing).gain),
    'el margen vale antes y después del centro');
  eq(E.combatGain(0, timing).gain, 4, 'centro exacto: +4');
  ok(E.combatGain(250, timing).gain >= 4, 'error típico de móvil (250 ms) suma puntos útiles');
  ok(E.combatGain(450, timing).gain >= 3, 'a 450 ms sigue sumando bien');
  ok(E.combatGain(-750, timing).gain >= 1, 'raspando el margen por delante suma algo');
  eq(E.combatGain(-timing.scoreWin - 200, timing).gain, 0, 'muchísimo antes no suma');
  eq(E.combatGain(-timing.scoreWin - 200, timing).quality, 'miss', 'muchísimo antes es fallo suave');
  // Jugador normal: atiende los círculos con error típico de móvil
  // (±200 ms) y consigue acción positiva, con total en su favorita.
  const spec = { enemy: 'Zombi normal', pulses: 8, noisePlace: 'calle', noise: 2,
    actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
      { id: 'esquiva', partial: 4, total: 8 }, { id: 'huida', partial: 4, total: 8 }],
    winGoto: 'calle', partialGoto: 'calle', loseGoto: 'casa' };
  const cN = E.createCombat(s, spec);
  cN.circles.forEach((x, i) => E.combatPressCircle(s, cN, x.id, x.targetAt + (i % 2 ? 200 : -200)));
  const outN = E.combatOutcome(cN);
  ok(outN.main && outN.result !== 'derrota', 'jugador normal consigue acción positiva');
  ok(outN.main.level === 'total', 'jugador normal llega a total en su acción favorita: ' +
    outN.main.id + ' ' + outN.main.value);
  eq(cN.threat, 0, 'atender los círculos no genera amenaza');
  // Jugador torpe: error grande (±520 ms) aún rasca un parcial.
  const cT = E.createCombat(s, spec);
  cT.circles.forEach((x, i) => E.combatPressCircle(s, cT, x.id, x.targetAt + (i % 2 ? 520 : -520)));
  ok(E.combatOutcome(cT).main, 'jugador torpe aún consigue un parcial');
  // Pulsar a lo loco al salir cada círculo no gana: todo demasiado pronto.
  const cS = E.createCombat(s, spec);
  cS.circles.forEach(x => E.combatPressCircle(s, cS, x.id, x.startAt + 30));
  eq(E.combatOutcome(cS).result, 'derrota', 'pulsar a lo loco desde el primer instante no gana');
  // La práctica usa la misma curva y la zona de puntuación se ve en pantalla.
  const gameSrc3 = fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8');
  const cssSrc3 = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  ok(gameSrc3.includes('ring-score') && cssSrc3.includes('.ring-score'),
    'zona de puntuación visible alrededor del objetivo');
  ok(gameSrc3.includes('zona verde') && gameSrc3.includes('No hace falta ser ultra preciso'),
    'el margen gradual se explica en pantalla');
  ok(gameSrc3.includes('Raspando, pero suma'), 'feedback con calidad en lenguaje claro');
}


// --- feedback 1 ene 2027: nombres, variantes, riesgo, acompañante, profundidad ---
{
  // Nombres aleatorios sin duplicados, consistentes y guardados.
  const seenNames = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const s = E.newGame({ seed, profession: 'repartidor', traits: ['piernas', 'oido_fino'] });
    const names = Object.values(s.cast).map(c => c.name);
    eq(new Set(names).size, names.length, 'sin nombres duplicados (seed ' + seed + ')');
    names.forEach(x => seenNames.add(x));
    const back = E.deserialize(E.serialize(s));
    eq(JSON.stringify(back.cast), JSON.stringify(s.cast), 'el reparto se guarda en la partida');
  }
  ok(seenNames.size > 30, 'repertorio amplio de nombres: ' + seenNames.size);
  ok([...Array(20)].some((_, i) => {
    const s = E.newGame({ seed: 100 + i, origin: 'laboratorio', profession: 'repartidor', traits: ['piernas', 'oido_fino'] });
    return E.firstName(s, 'tomas') !== 'Tomás';
  }), 'Tomás no siempre es Tomás');
  // Variantes por rol en varios orígenes, con imagen y línea propias.
  const luciaVariants = new Set(), martaVariants = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const s = E.newGame({ seed, profession: 'repartidor', traits: ['piernas', 'oido_fino'] });
    luciaVariants.add(s.cast.lucia.variant); martaVariants.add(s.cast.marta.variant);
    ok(s.cast.lucia.line.includes('{name}'), 'la variante de Lucía trae línea propia');
  }
  ok(luciaVariants.size >= 3, 'Lucía varía de oficio: ' + [...luciaVariants].join(','));
  ok(martaVariants.size >= 2, 'Marta varía de oficio: ' + [...martaVariants].join(','));
  // La variante se ve: local, imagen y texto adaptados.
  let vet = null;
  for (let seed = 1; seed < 200 && !vet; seed++) {
    const s = E.newGame({ seed, origin: 'laboratorio', profession: 'repartidor', traits: ['piernas', 'oido_fino'] });
    if (s.cast.lucia.variant === 'veterinaria') vet = s;
  }
  ok(vet, 'sale una veterinaria en alguna semilla');
  E.moveTo(vet, 'farmacia');
  const vetScene = E.currentScene(vet);
  ok(vetScene.title.includes('veterinaria') || vetScene.title.includes('Veterinaria'), 'título del local variante: ' + vetScene.title);
  eq(vetScene.art.image, 'lucia_vet', 'imagen de la veterinaria, no de farmacia');
  ok(!/\bfarmacia\b/i.test(vetScene.text), 'el texto no habla de farmacia siendo veterinaria');
  ok(vetScene.text.includes(E.firstName(vet, 'lucia')), 'la línea de variante usa su nombre');
  // Riesgo coherente con la probabilidad real y percepción exacta/borrosa.
  const s = E.newGame({ seed: 9, origin: 'meteorito', profession: 'repartidor', traits: ['piernas', 'manoso'] });
  s.day = 3;
  const riskMove = E.optionRisk(s, { id: 'ir_bosque', label: 'Ir al bosque', move: true, goto: 'bosque' });
  ok(riskMove.level >= 2 && riskMove.prob === E.RISK_PROB[riskMove.level], 'riesgo con probabilidad real asociada');
  ok(!riskMove.exact && riskMove.shown >= 1, 'sin percepción, estimación borrosa marcada');
  const s2 = E.newGame({ seed: 9, origin: 'meteorito', profession: 'repartidor', traits: ['oido_fino', 'piernas'] });
  s2.day = 3;
  const riskExact = E.optionRisk(s2, { id: 'ir_bosque', label: 'Ir al bosque', move: true, goto: 'bosque' });
  ok(riskExact.exact && riskExact.shown === riskExact.level, 'con percepción, riesgo exacto');
  eq(E.optionRisk(s2, { id: 'pelea', label: 'Pelear', combat: {} }).level, 3, 'combate = 🧟🧟🧟');
  eq(E.optionRisk(s2, { id: 'escuchar', label: 'Escuchar la radio' }).level, 0, 'acción segura sin zombis');
  // Iconos de paso clave.
  eq(E.optionIcon(s, { id: 'buscar_bateria', label: 'Buscar una batería de arranque' }), '🔋', 'icono batería');
  eq(E.optionIcon(s, { id: 'despegar', label: 'Despegar en el helicóptero' }), '🚁', 'icono helicóptero');
  eq(E.optionIcon(s, { id: 'registrar_taller', label: 'Registrar el taller buscando un contenedor' }), '🧰', 'icono contenedor');
  // Acompañante que interviene: registrar, negociar, noche, combate y diario.
  const sc3 = E.newGame({ seed: 11, origin: 'laboratorio', profession: 'enfermera', traits: ['negociadora', 'piernas'], bond: 'hijo' });
  eq(sc3.bond, 'hijo', 'vínculo elegido al crear personaje');
  E.setCompanion(sc3, 'marta');
  sc3.day = 1; sc3.sceneId = 'calle'; sc3.place = 'calle';
  const before = sc3.stats.companionHelps || 0;
  E.choose(sc3, E.currentScene(sc3).options.findIndex(o => o.id === 'registrar_calle'));
  ok((sc3.stats.companionHelps || 0) > before, 'la acompañante ayuda al registrar y queda registrado');
  ok(sc3.log.some(l => /Acompañante:/.test(l.text)), 'la ayuda se refleja en el log');
  const d = E.diary(sc3);
  ok(d.companion && d.companion.helps >= 1 && d.companion.skill, 'el diario cuenta qué aporta la acompañante');
  ok(d.bond && d.reputation && d.rumors.length === 3, 'diario con vínculo, reputación y rumores');
  // Momento personal del acompañante al día siguiente de unirse.
  sc3.day = 2; sc3.flags.companionMoment = false; sc3.flags.companionSinceDay = 1;
  E.moveTo(sc3, 'calle');
  eq(sc3.sceneId, 'companero_momento', 'momento personal del acompañante');
  ok(E.currentScene(sc3).text.includes(E.firstName(sc3, 'marta')), 'el momento habla de ella por su nombre');
  E.choose(sc3, 0);
  ok(sc3.sceneId !== 'companero_momento', 'tras el momento se vuelve a la historia');
  // Consecuencias retardadas y reputación.
  const s4 = newState(123);
  E.applyEffects(s4, [['stat', 'ayudaste', 'a una vecina']]);
  eq(s4.pending.length, 1, 'ayudar programa consecuencia retardada');
  s4.day += 1;
  E.applyEffects(s4, [['stat', 'robaste', 'la despensa de un vecino']]);
  ok(E.reputation(s4).vecinos !== 0, 'la reputación se mueve con lo que haces');
  // Opciones sin duplicados de destino/etiqueta en escenas auditadas (3 orígenes).
  for (const origin of Object.keys(E.ORIGINS)) {
    const def = E.ORIGINS[origin];
    for (const sceneId of Object.keys(def.scenes)) {
      const st = E.newGame({ seed: 7, origin, profession: 'repartidor', traits: ['oido_fino', 'piernas'] });
      st.day = 3; st.sceneId = sceneId; st.place = def.scenes[sceneId].place || 'calle';
      st.items = Object.keys(def.items);
      Object.values(st.npcs).forEach(x => { x.trust = 90; x.met = true; });
      const opts = E.currentScene(st).options;
      ok(opts.length <= 5, origin + '/' + sceneId + ': máximo 5 opciones (' + opts.length + ')');
      eq(new Set(opts.map(o => o.label)).size, opts.length, origin + '/' + sceneId + ': sin etiquetas duplicadas');
      const moves = opts.filter(o => o.id.startsWith('ir_')).map(o => o.label);
      eq(new Set(moves).size, moves.length, origin + '/' + sceneId + ': sin salidas duplicadas');
    }
  }
  // Repetir no farmea: la sopa y el descanso se retiran tras usarlos el día.
  const s5 = E.newGame({ seed: 5, origin: 'meteorito', profession: 'repartidor', traits: ['piernas', 'oido_fino'] });
  s5.day = 1; E.moveTo(s5, 'bar');
  const sopa = E.currentScene(s5).options.findIndex(o => o.id === 'sopa_bar');
  if (sopa >= 0) {
    E.choose(s5, sopa);
    ok(!E.currentScene(s5).options.some(o => o.id === 'sopa_bar'), 'la sopa no se repite el mismo día');
  }
  // Guardado antiguo sin reparto: se asigna al cargar.
  const old = JSON.parse(E.serialize(newState(77)));
  delete old.cast; delete old.bond; delete old.rumors;
  // Textos ya escritos con nombres canónicos, como en un guardado anterior
  // al reparto: el registro decía «Farmacia de Lucía» y la escena, Dolores.
  old.log = [{ type: 'narr', text: '▸ Ir a la farmacia de Lucía', day: 0, phase: 'mañana' },
    { type: 'info', text: 'Farmacia de Lucía: Lucía te guarda una caja.', day: 0, phase: 'mañana' }];
  old.outcome = 'Lucía cierra la persiana de la farmacia.';
  old.prevOutcome = 'Tomás riega plantas ya regadas.';
  old.pendingOutcome = ['Marta te deja sopa en la puerta del bar.'];
  old.clues = ['brillos en el bosque, según Noa'];
  old.stats.decisiones = [{ day: 0, label: 'Ir a la farmacia de Lucía' }];
  old.stats.lastHelp = 'Marta vigila la puerta mientras registras.';
  const loaded = E.deserialize(JSON.stringify(old));
  ok(loaded.cast && loaded.bond && loaded.rumors.length, 'guardado antiguo gana reparto, vínculo y rumores');
  // Continuidad: ningún texto guardado conserva el nombre canónico si el
  // reparto le dio otro, y el registro coincide con el renombrado actual.
  eq(loaded.log[1].text, E.narrate(loaded, 'Farmacia de Lucía: Lucía te guarda una caja.'),
    'el registro antiguo se reescribe con el reparto nuevo');
  if (E.firstName(loaded, 'lucia') !== 'Lucía') {
    ok(!loaded.log.some(l => l.text.includes('Lucía')), 'el registro ya no dice Lucía si ahora es ' + E.firstName(loaded, 'lucia'));
    ok(!loaded.outcome.includes('Lucía'), 'la consecuencia guardada tampoco conserva Lucía');
  }
  eq(loaded.outcome, E.narrate(loaded, 'Lucía cierra la persiana de la farmacia.'), 'outcome antiguo renombrado');
  eq(loaded.pendingOutcome[0], E.narrate(loaded, 'Marta te deja sopa en la puerta del bar.'), 'pendingOutcome antiguo renombrado');
  eq(loaded.stats.lastHelp, E.narrate(loaded, 'Marta vigila la puerta mientras registras.'), 'última ayuda antigua renombrada');
  // Diario: indicios y decisiones se renombran al mostrarse.
  const dl = E.diary(loaded);
  eq(dl.clues[0], E.narrate(loaded, 'brillos en el bosque, según Noa'), 'indicio del diario con el nombre nuevo');
  eq(dl.decisions[0].label, E.narrate(loaded, 'Ir a la farmacia de Lucía'), 'decisión del diario con el nombre nuevo');
  // Recargar el guardado ya migrado no vuelve a renombrar (sin doble paso).
  const reloaded = E.deserialize(E.serialize(loaded));
  eq(JSON.stringify(reloaded.log), JSON.stringify(loaded.log), 'recargar no re-renombra el registro');
}

// --- ampliación a siete días: actos, personajes, lugares, migración ---
{
  eq(E.CHAPTERS.length, 8, 'siete días jugables y amanecer del octavo');
  eq(E.CHAPTERS.map(c => c.title).join('|'),
    'Los indicios|El brote|El cerco|La convivencia|La fractura|La preparación|La cuenta atrás|El amanecer',
    'nueva estructura por días');
  eq(E.DAWN_DAY, 7, 'desenlace al amanecer del día 7');
  for (const origin of ['laboratorio', 'meteorito', 'grimorio']) {
    const def = E.ORIGINS[origin];
    for (const id of ['vera', 'mateo', 'clara']) {
      ok(def.npcs[id] && def.npcs[id].secret && def.npcs[id].fear, origin + ': ' + id + ' con historia, miedo y secreto');
    }
    for (const id of ['barrio', 'subestacion', 'cochera', 'residencia', 'mercado']) {
      ok(def.places[id] && def.scenes[id], origin + ': lugar nuevo ' + id);
    }
    ok(def.scenes.beat_convivencia && def.scenes.beat_preparacion, origin + ': beats de convivencia y preparación');
    const cards = Object.fromEntries(def.director.map(c => [c.id, c]));
    ok(cards.convivencia && cards.preparacion && cards.cuenta_atras, origin + ': director con los días nuevos');
    const st = E.newGame({ seed: 2027, origin, profession: 'enfermera', traits: ['negociadora', 'oido_fino'] });
    const names = Object.values(st.cast).map(x => x.name);
    eq(new Set(names).size, names.length, origin + ': nombres sin duplicados con los tres nuevos');
    for (const id of ['vera', 'mateo', 'clara']) {
      ok(st.cast[id] && st.cast[id].variant && st.cast[id].hook, origin + ': variante e historia de ' + id);
    }
    st.day = 3; st.sceneId = 'barrio'; st.place = 'barrio';
    ok(E.currentScene(st).options.some(o => o.id === 'ir_mercado'), origin + ': mercado de trueque desde el día 3');
    ok(E.diary(st).weather && E.diary(st).weather.name, origin + ': clima del día en el diario');
  }
  // Variantes «iguales pero diferentes» de los tres personajes nuevos.
  const variants = { vera: new Set(), mateo: new Set(), clara: new Set() };
  for (let seed = 1; seed <= 60; seed++) {
    const st = E.newGame({ seed, origin: 'laboratorio', profession: 'enfermera', traits: ['negociadora', 'oido_fino'] });
    Object.keys(variants).forEach(id => variants[id].add(st.cast[id].variant));
  }
  Object.entries(variants).forEach(([id, set]) => eq(set.size, 3, id + ' tiene tres variantes: ' + [...set].join(',')));
  // Migración de una partida guardada de cinco días en su amanecer final.
  const oldSave = JSON.parse(E.serialize(newState(314)));
  delete oldSave.calendar;
  oldSave.day = 5; oldSave.sceneId = 'amanecer_final'; oldSave.nightPending = true;
  oldSave.beatsDone = { cuenta_atras: true };
  delete oldSave.npcs.vera; delete oldSave.places.subestacion; delete oldSave.cast.vera;
  const migrated = E.deserialize(JSON.stringify(oldSave));
  eq(migrated.calendar, 7, 'guardado antiguo migra al calendario de siete días');
  eq(migrated.day, 5, 'el amanecer antiguo se convierte en día de preparación');
  ok(migrated.sceneId !== 'amanecer_final' && !migrated.nightPending, 'la partida migrada puede seguir jugando');
  ok(migrated.npcs.vera && migrated.places.subestacion && migrated.cast.vera, 'la migración añade personajes y lugares nuevos');
  ok(!migrated.beatsDone.cuenta_atras, 'la cuenta atrás nueva no queda consumida por la antigua');
}

console.log('engine.test.js OK — ' + n + ' comprobaciones');
