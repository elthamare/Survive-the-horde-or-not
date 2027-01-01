// Tests del motor narrativo 4.0: node test/engine.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const E = require('../js/engine.js');
require('../js/content-lab.js');
require('../js/content-meteorito.js');
require('../js/content-grimorio.js');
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
const SAFE_BEAT = ['dormir', 'ignorar_furgonetas', 'mirar_brote', 'organizar_beat', 'buscar_falta', 'aceptar_sara', 'pelea_encuentro'];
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

// --- garantía: Elena muere (día 3) y la cura sigue por Lucía ---
{
  const s = newState(23);
  // avanzar ignorando casi todo hasta la fractura del día 3
  let guard = 0;
  while (s.sceneId !== 'beat_fractura' && !s.finished && guard++ < 200) {
    const sc = E.currentScene(s);
    const pref = ['dormir', 'ignorar_furgonetas', 'huir_brote', 'organizar_beat', 'ir_calle', 'salir'];
    const opt = sc.options.find(o => pref.includes(o.id)) || sc.options[sc.options.length - 1];
    const r = E.choose(s, opt.index);
    if (r.combat) resolveCombatWin(s, r.combat);
  }
  eq(s.sceneId, 'beat_fractura', 'la fractura llega el día 3 aunque ignores el hilo');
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
    const pref = ['dormir', 'ignorar_furgonetas', 'huir_brote', 'rechazar_sara', 'quedarse_final', 'ir_calle', 'salir'];
    const opt = sc.options.find(o => pref.includes(o.id)) || sc.options[sc.options.length - 1];
    const r = E.choose(s, opt.index);
    if (r.combat) { // ni siquiera pelea: deja pasar todos los pulsos
      while (r.combat.pulse < r.combat.pulses) E.combatPulse(s, r.combat, null, 'pass');
      E.resolveCombat(s, r.combat);
    }
  }
  ok(s.finished && s.ending, 'desenlace forzado para el jugador pasivo: ' + (s.ending && s.ending.id));
  ok(s.day <= 5, 'termina a más tardar el día 5');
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
  E.combatPulse(s, c, 'empujon', 'good');    // +2
  E.combatPulse(s, c, 'empujon', 'perfect'); // +3
  E.combatPulse(s, c, null, 'pass');         // amenaza +1
  E.combatPulse(s, c, 'cuerpo', 'good');     // +3 (sartén)
  const fear0 = s.fear;
  E.combatPulse(s, c, 'cuerpo', 'miss');     // amenaza +2, miedo +4
  ok(s.fear > fear0, 'fallar sube el miedo');
  E.combatPulse(s, c, 'huida', 'good');      // +2
  E.combatPulse(s, c, 'empujon', 'good');    // 7 total
  E.combatPulse(s, c, 'huida', 'perfect');   // 5 parcial
  eq(c.meters.empujon.value, 7, 'empujón llega a total');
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
  ok(despues.text.includes('El marido de Lucía trabaja en la planta'),
    'la consecuencia se lee en la escena, no solo en el log');
  ok(despues.outcome && despues.text.startsWith(despues.outcome), 'la consecuencia encabeza el texto');
  ok(despues.art.bubble.includes('no volvió'), 'la viñeta también refleja la conversación');
  chooseId(s, 'ir_farmacia');
  const labels = E.currentScene(s).options.map(o => o.label);
  ok(labels.includes('Ir al bar de Marta'), 'contracción correcta: ' + labels.join(' | '));
  ok(!labels.some(l => /\ba el\b/.test(l)), 'ninguna opción con «a el»');
  // decisión sin línea narrativa en el log: consecuencia de reserva visible
  const s2 = newState(71);
  chooseId(s2, 'salir');
  chooseId(s2, 'ir_casa');
  const t0 = E.currentScene(s2).text;
  chooseId(s2, 'descansar');
  ok(E.currentScene(s2).text !== t0 && E.currentScene(s2).text.startsWith('Descansas un rato'),
    'descansar muestra su consecuencia en la escena');
  // HUD y portada (comprobación estática de la interfaz)
  const gameSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
  const contentSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'content-lab.js'), 'utf8');
  ok(gameSrc.includes("' · Acciones ' + left + '/' + state.actionsPerDay"), 'HUD con acciones n/total');
  ok(gameSrc.includes("'●'.repeat(left)") && gameSrc.includes("'○'.repeat(state.actionsPerDay - left)"),
    'marcas llenas/vacías de acciones');
  ok(!gameSrc.includes("'✕'.repeat"), 'sin fila de ✕ para las acciones');
  ok(!/\b(a|de) el\b/.test(contentSrc), 'contenido sin contracciones mal hechas');
  ok(/#cover\{[^}]*overflow:hidden/.test(cssSrc), 'portada sin desplazamiento de página');
  ok(/\.cover-card\{[^}]*height:100%[^}]*display:flex/.test(cssSrc), 'tarjeta de creación a altura completa');
  ok(cssSrc.includes('@media (max-width:560px),(max-height:780px)'), 'portada compacta en móvil vertical');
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
    ok(!/\b(a|de) el\b/.test(src.replace(/'Ir a ' \+ x\[1\]/g, '')), origin + ' sin contracciones mal hechas');
    const s = E.newGame({ seed: 5, origin, profession: 'profesora', traits: ['negociadora', 'sangre_fria'] });
    const d = E.diary(s);
    ok(d.thread.length >= 5 && d.routes.length >= 2, origin + ' diario con hilo y vías');
    // encuentro por presión: tras el brote, ~9 acciones sin combate fuerzan uno
    s.day = 2; s.sinceCombat = 12;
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
  ok(gameSrc.includes("scene-text').addEventListener('click'"), 'toggle del texto de evento');
  // evento ampliado ajustado al contenido (sin hueco muerto) y viñeta que
  // absorbe el sobrante; el canvas se mide tras aplicar el layout
  ok(/#scene-text\{flex:0 1 auto;[^}]*max-height:min\(36dvh,340px\)/.test(cssSrc),
    'texto de evento con altura al contenido y máximo');
  ok(/#panel-wrap\{[^}]*flex:1 1 auto/.test(cssSrc), 'la viñeta crece con el sobrante');
  ok(!cssSrc.includes('text-compact #panel-wrap{flex-basis:42dvh}'), 'sin altura fija al encoger');
  ok(gameSrc.includes('requestAnimationFrame') && gameSrc.indexOf('renderLog();') <
     gameSrc.indexOf('Art.drawPanel(canvas, sc.art'), 'viñeta dibujada tras el layout');
  ok(gameSrc.includes('btn-diary') && indexSrc.includes('btn-diary'), 'diario en la interfaz');
  ok(gameSrc.includes('cuanto más cerca del centro, más sube su medidor'), 'combate explicado en pantalla');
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

console.log('engine.test.js OK — ' + n + ' comprobaciones');
