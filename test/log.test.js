// Tests del log en crudo exportable y del trato con el oficial.
// node test/log.test.js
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
function fresh(origin, seed) {
  return E.newGame({ seed: seed || 3, origin, profession: 'enfermera', traits: ['manos_firmes', 'piernas'] });
}
function trato(origin, knowledge, items) {
  const s = fresh(origin);
  s.day = 3; s.knowledge = knowledge; s.items = items.slice();
  s.flags.oficialConocido = true; s.prepared.favorPatrulla = true;
  s.sceneId = 'trato_militares'; s.place = 'barrio';
  return s;
}

// Traza durante la partida: opciones ofrecidas, bloqueadas con motivo,
// conocimiento antes/después y cambios, todo en el save.
{
  const s = fresh('laboratorio');
  const sc = E.currentScene(s);
  E.choose(s, sc.options.findIndex(o => o.id === 'escuchar'));
  ok(s.trace.length >= 2, 'la traza registra inicio y decisión');
  const ev = s.trace.find(e => e.t === 'decision');
  ok(ev.offered.length === sc.options.length, 'la traza guarda las opciones ofrecidas');
  ok(ev.chosen.id === 'escuchar', 'la traza guarda la decisión');
  ok(ev.scene.text.length > 40, 'la traza guarda el texto ofrecido');
  ok(ev.knowledgeBefore && ev.itemsBefore, 'la traza guarda conocimiento y objetos antes');
  const loaded = E.deserialize(E.serialize(s));
  ok(loaded.trace.length === s.trace.length, 'la traza sobrevive al save');
  ok(!loaded.tracePartial, 'partida nueva no es traza parcial');
}

// Migración: save sin traza se marca parcial y conserva decisiones previas.
{
  const s = fresh('meteorito');
  E.choose(s, 0);
  const raw = JSON.parse(E.serialize(s));
  delete raw.trace; delete raw.tracePartial;
  const loaded = E.deserialize(JSON.stringify(raw));
  ok(loaded.tracePartial === true, 'save migrado marca traza parcial');
  ok(loaded.trace[0].t === 'inicio_migrado', 'save migrado anota el inicio migrado');
  ok(loaded.trace[0].decisionesPrevias.length >= 1, 'save migrado conserva decisiones previas');
  ok(/traza_parcial=true/.test(E.exportLog(loaded)), 'el log avisa de traza parcial');
}

// Caso Ithmn: día 3, cuaderno de Elena, conocimiento confirmado pero no
// comprendido. La escena debe decir por qué el oficial lo quiere y qué
// pierde el jugador, y entregar conocimiento a secas ya no basta.
{
  const s = trato('laboratorio', { verdad: 2, elena: 2, militares: 1 }, ['cuaderno']);
  const sc = E.currentScene(s);
  ok(/órdenes de recuperar los papeles de la planta/.test(sc.text),
    'la escena explica el interés del oficial por el cuaderno');
  ok(/horas, nombres y firmas/.test(sc.text), 'la escena dice qué prueba el cuaderno');
  ok(/se quedan sin los datos que necesitan para intentar la cura/.test(sc.text),
    'la escena dice el coste de entregarlo');
  ok(/Tus palabras solas no bastarían/.test(sc.text),
    'la escena explica por qué la prueba y no solo contar lo que sabe');
  ok(!sc.options.some(o => o.id === 'entregar_conocimiento'),
    'con nivel 2 no se ofrece entregar conocimiento a secas');
  const entrega = sc.options.find(o => o.id === 'entregar_objeto');
  ok(entrega && /renunciar a la cura/.test(entrega.label),
    'la opción nombra el coste');
  E.choose(s, sc.options.indexOf(entrega));
  ok(s.finished && s.ending.id === 'militares', 'entregar el cuaderno sigue escapando');
  ok(!s.items.includes('cuaderno'), 'el cuaderno se pierde al entregarlo');
  const log = E.exportLog(s, { exportedAt: '2027-01-01T10:00:00Z', settings: { wideWindow: false } });
  for (const frag of ['LOG DE PARTIDA EN CRUDO', 'build=' + E.BUILD, 'semilla=3',
    'origen_real=laboratorio', 'final=militares', '[PERSONAJE]', '[REPARTO]',
    '[PLAN_DE_RUTAS]', '[TRAZA]', 'OPCIONES_OFRECIDAS', 'ELEGIDA: id=entregar_objeto',
    'CONOCIMIENTO_ANTES', 'CAMBIOS:', '[CIERRE]', '[AUDITORIA_FINALES]',
    '[QUE_DEBERIA_O_NO_HABER_PODIDO_HACER]', '[FIN_DEL_LOG]']) {
    ok(log.includes(frag), 'el log incluye ' + frag);
  }
  ok(/órdenes de recuperar los papeles/.test(log),
    'el log conserva la motivación narrada para diagnosticarla');
  ok(!/<[a-z][^>]*>/i.test(log), 'el log es texto plano, sin HTML');
}

// Saberlo a medias sin prueba: bloqueado con motivo honesto, sin final.
{
  const s = trato('laboratorio', { verdad: 2, militares: 1 }, []);
  const sc = E.currentScene(s);
  const o = sc.options.find(x => x.id === 'trato_sin_nada');
  ok(o && o.blocked && /sin la prueba/.test(o.blocked),
    'nivel 2 sin prueba queda bloqueado explicando por qué');
  ok(!sc.options.some(x => x.id === 'entregar_conocimiento' && !x.blocked),
    'no hay entrega de conocimiento disponible con nivel 2');
  const audit = E.auditRoutes(s).find(r => r.id === 'militares');
  ok(audit.status === 'bloqueada' && audit.falta.length >= 1,
    'la auditoría marca militares bloqueada y por qué');
}

// Comprenderlo del todo sí basta contándolo, sin objeto.
{
  const s = trato('laboratorio', { verdad: 3, militares: 1 }, []);
  const sc = E.currentScene(s);
  const o = sc.options.find(x => x.id === 'entregar_conocimiento');
  ok(o && !o.blocked, 'nivel 3 puede contar la historia entera');
  ok(o.requiresKnowledge && o.requiresKnowledge.verdad === 3,
    'la opción declara el conocimiento que exige');
  E.choose(s, sc.options.indexOf(o));
  ok(s.finished && s.ending.id === 'militares', 'contarlo entero escapa');
}

// Mismo patrón en meteorito y grimorio: motivación y coste antes de elegir.
for (const [origin, know, items, quiere, coste] of [
  ['meteorito', { fragmento: 2, militares: 1 }, ['datos'], /material de observación/, /renunciar a apagar/],
  ['meteorito', { fragmento: 2, militares: 1 }, ['fragmento'], /incautar cualquier resto/, /dejarlo en sus manos/],
  ['grimorio', { ritual: 2, militares: 1 }, ['grimorio'], /incautar «el volumen»/, /renunciar al contrahechizo/],
  ['grimorio', { ritual: 2, militares: 1 }, ['transcripcion'], /última página/, /renunciar al contrahechizo/],
  ['laboratorio', { verdad: 2, militares: 1 }, ['muestra'], /etiqueta azul/, /renunciar a la cura/],
]) {
  const s = trato(origin, know, items);
  const sc = E.currentScene(s);
  ok(quiere.test(sc.text), origin + ' explica por qué el oficial quiere ' + items[0]);
  const o = sc.options.find(x => x.id === 'entregar_objeto');
  ok(o && coste.test(o.label), origin + ' la opción de ' + items[0] + ' nombra el coste');
  ok(!sc.options.some(x => x.id === 'entregar_conocimiento'),
    origin + ' nivel 2 no ofrece contar y salir');
}

// Lo que no prueba nada no compra paso: frascos y recipiente vacío.
for (const [origin, know, items] of [
  ['laboratorio', { verdad: 2, militares: 1 }, ['reactivos']],
  ['meteorito', { fragmento: 2, militares: 1 }, ['contenedor']],
]) {
  const s = trato(origin, know, items);
  const sc = E.currentScene(s);
  ok(!sc.options.some(x => x.id === 'entregar_objeto'),
    origin + ' ' + items[0] + ' no vale como prueba');
}

// Alejarse de la valla siempre es posible antes del amanecer final, y
// una prueba dañada no compra paso.
{
  const s = trato('laboratorio', { verdad: 2, elena: 2, militares: 1 }, ['cuaderno']);
  const sc = E.currentScene(s);
  ok(sc.options.some(o => o.id === 'volver_barrio_trato' && !o.blocked),
    'con el trato listo también puedes alejarte sin cerrarlo');
  const entrega = sc.options.find(o => o.id === 'entregar_objeto');
  ok(entrega.requiresKnowledge && entrega.requiresKnowledge.verdad === 2,
    'entregar la prueba declara el conocimiento que exige');
  ok(/cruzar sin volver/.test(entrega.label), 'la etiqueta telegrafía la irreversibilidad');
  const danado = trato('laboratorio', { verdad: 2, elena: 2, militares: 1 }, ['cuaderno']);
  danado.flags.cuadernoDanado = true;
  ok(!E.currentScene(danado).options.some(o => o.id === 'entregar_objeto'),
    'un cuaderno ilegible no vale como prueba');
  const muestra = trato('laboratorio', { verdad: 2, militares: 1 }, ['muestra']);
  muestra.flags.muestraDanada = true;
  ok(!E.currentScene(muestra).options.some(o => o.id === 'entregar_objeto'),
    'una muestra estropeada no vale como prueba');
}

// Muerte: también hay log completo, con el combate y el desenlace.
{
  const s = fresh('grimorio');
  s.health = 1;
  const combat = E.createCombat(s, { enemy: 'prueba', pulses: 3,
    actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
    winGoto: 'calle', loseGoto: 'casa', damage: 5 }, {});
  E.combatPulse(s, combat, null, 'pass');
  E.combatPulse(s, combat, null, 'pass');
  E.combatPulse(s, combat, null, 'pass');
  E.resolveCombat(s, combat);
  ok(s.trace.some(e => e.t === 'combate'), 'la traza registra el combate');
  const log = E.exportLog(s);
  ok(/COMBATE/.test(log) && /\[FIN_DEL_LOG\]/.test(log), 'el log tras combate cierra bien');
  const dead = fresh('laboratorio');
  dead.health = 1; dead.sceneId = 'inicio';
  // Muerte por efecto de salud vía una opción real no es determinista;
  // se fuerza el estado final y se comprueba el exportador.
  dead.dead = true; dead.finished = true;
  dead.ending = { id: 'muerte', title: 'Última página', cause: 'prueba' };
  ok(/final=muerte/.test(E.exportLog(dead)), 'el log de muerte nombra el final');
}

// Anomalías: conocimiento que salta más de un nivel queda señalado.
{
  const s = trato('laboratorio', { verdad: 2, elena: 2, militares: 1 }, ['cuaderno']);
  const sc = E.currentScene(s);
  E.choose(s, sc.options.findIndex(o => o.id === 'entregar_objeto'));
  const anomalies = E.traceAnomalies(s).join('\n');
  ok(/entrega a militares/.test(anomalies), 'la auditoría señala la entrega para revisión');
}

// UI: botón de copiar en el final, fallback seleccionable y log guardado.
{
  const game = fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8');
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ok(game.includes('btn-copy-log') && game.includes('Copiar log de la partida'),
    'la UI ofrece copiar el log al terminar');
  ok(game.includes('navigator.clipboard') && game.includes('export-log-text'),
    'la UI copia y tiene cuadro seleccionable de reserva');
  ok(game.includes('qv4-last-log'), 'el log sobrevive al borrado del save final');
  ok(index.includes('btn-last-log'), 'la portada permite recuperar el último log');
  ok(/v=58/.test(index), 'la build sube la caché a v58');
  ok(game.includes('btn-copy-log-summary') && game.includes('exportSummaryLog'),
    'la UI ofrece el log resumido junto al crudo');
}

console.log('log.test.js: ' + n + ' comprobaciones OK');
