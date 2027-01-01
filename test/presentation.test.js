// Regresiones de presentación definitiva: cartel amarillo y «Ahora»
// siempre del lugar/día/fase reales tras la acción.
// node test/presentation.test.js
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
  return E.newGame({ seed: seed || 65427477, origin: origin || 'laboratorio',
    profession: 'taxista', traits: ['memoria', 'vista_aguda'], bond: 'madre' });
}
function chooseId(s, id) {
  const sc = E.currentScene(s);
  const i = sc.options.findIndex(o => o.id === id);
  assert(i >= 0, 'opción ' + id + ' en ' + s.sceneId + ': ' + sc.options.map(o => o.id).join(','));
  return E.choose(s, i);
}
function fight(s, mode) {
  const sc = E.currentScene(s);
  const i = sc._raw.findIndex(o => o.combat);
  assert(i >= 0, 'opción de combate en ' + s.sceneId);
  const r = E.choose(s, i);
  assert(r.combat, 'choose devuelve combate');
  const c = r.combat;
  const first = Object.keys(c.meters)[0];
  if (mode === 'win') c.meters[first].value = c.meters[first].total;
  else if (mode === 'partial') c.meters[first].value = c.meters[first].partial;
  E.resolveCombat(s, c);
  c.result = s.aftermath ? s.aftermath.result : null;
  return c;
}

// Log de Ithmn (semilla 65427477): preparar mochila no duplica plantilla,
// indicios con variante, beat del polígono narra el desvío a la calle.
{
  const s = fresh();
  ok(s.cast.lucia.name === 'Rosa' && s.cast.bruno.name === 'Manuel', 'reparto de la semilla');
  chooseId(s, 'preparar');
  ok(!/Guardas reloj de pulsera en la mochila/.test(s.outcome), 'sin plantilla de reloj repetida');
  ok(!/Guardas linterna en la mochila/.test(s.outcome), 'sin plantilla de linterna repetida');
  ok(/Guardas el reloj, la linterna/.test(s.outcome), 'queda el resumen narrativo');
  chooseId(s, 'ir_calle');
  chooseId(s, 'tomas0');
  ok(s.clues.some(c => /marido de Rosa/.test(c)), 'indicio guardado con Rosa, no Lucía');
  ok(!s.clues.some(c => /Lucía|Bruno/.test(c)), 'ningún indicio con nombre canónico');
  const diary = E.diary(s);
  ok(diary.clues.some(c => /Rosa/.test(c)), 'diario muestra la variante');
  chooseId(s, 'poligono_ir');
  chooseId(s, 'registrar_poligono');
  ok(s.sceneId === 'beat_furgonetas' && s.place === 'calle', 'el beat desvía a la calle');
  ok(/acabas en la calle/.test(s.outcome), 'el cartel narra el desvío: ' + s.outcome);
  const sc = E.currentScene(s);
  ok(sc.place === 'calle' && sc.placeName === 'La calle', '«Ahora» situado en la calle');
  ok(sc.previous && sc.previous.place === 'poligono', '«Antes» recuerda el polígono');
}

// Caso hospital: salir y que un beat te retenga dentro se narra; tras el
// combate el «Ahora» coincide con el lugar real y cuenta el después.
{
  const s = fresh();
  s.day = 4; s.actionsLeft = 6; s.sceneId = 'hospital'; s.place = 'hospital';
  s.flags.beatFractura = false;
  // Forzar el beat de fractura al salir: condiciones del director día 4.
  chooseId(s, 'volver_calle_hosp');
  if (/^beat_/.test(s.sceneId)) {
    ok(s.place === 'hospital', 'el beat retiene en el hospital');
    ok(/No llegas a salir del hospital/.test(s.outcome), 'el cartel lo explica: ' + s.outcome);
    const c = fight(s, 'win');
    ok(c.result === 'victoria', 'combate ganado');
    const sc = E.currentScene(s);
    ok(sc.place === s.place, '«Ahora» en el lugar real tras combate');
    ok(/hospital/.test(sc.text), 'el después nombra el hospital');
    ok(!/seguía en el hospital/.test(sc.text), 'sin texto cacheado');
  } else {
    ok(s.place === 'calle', 'sin beat, salir del hospital llega a la calle');
  }
}

// Combate en cada resultado: escena/lugar reales y después narrado.
for (const mode of ['win', 'partial', 'lose']) {
  const s = fresh('laboratorio', 42);
  s.day = 2; s.sceneId = 'encuentro'; s.place = 'hospital';
  s.returnStack = ['hospital']; s.returnTo = 'hospital';
  const c = fight(s, mode);
  const sc = E.currentScene(s);
  ok(sc.place === s.place && sc.day === s.day, mode + ': «Ahora» coincide lugar/día');
  ok(sc.phase === E.phaseOf(s), mode + ': «Ahora» coincide fase');
  if (s.place === 'hospital') ok(/hospital/.test(sc.text), mode + ': después situado en el hospital');
  else ok(s.outcome.includes(E.placePhrase(s, s.place)), mode + ': cartel narra el desplazamiento');
  ok(s.aftermath && s.aftermath.result === c.result, mode + ': aftermath registrado');
}

// Encuentro dentro de un edificio no te mueve a la calle.
for (const origin of ['laboratorio', 'meteorito', 'grimorio']) {
  const s = fresh(origin, 7);
  s.day = 2; s.sceneId = 'encuentro'; s.place = 'hospital';
  const sc = E.currentScene(s);
  ok(/hospital/.test(sc.text), origin + ': encuentro situado en el hospital');
  ok(s.place === 'hospital', origin + ': el encuentro no cambia el lugar');
}

// Noche: seguir despierto no retrocede de fase ni se repite; dormir resetea.
for (const origin of ['laboratorio', 'meteorito', 'grimorio']) {
  const s = fresh(origin, 11);
  s.day = 0; s.actionsLeft = 0; s.nightPending = true;
  s.sceneId = 'farmacia'; s.place = 'farmacia';
  const r = chooseId(s, s.sceneId === 'farmacia' ? E.currentScene(s).options[0].id : 'x');
  ok(s.sceneId === 'noche', origin + ': la noche intercepta');
  ok(/farmacia|tienda|ultramarinos|clínica/i.test(E.currentScene(s).text), origin + ': la noche nombra el lugar');
  chooseId(s, 'seguir_despierto');
  ok(E.phaseOf(s) === 'noche', origin + ': sigue siendo de noche');
  ok(!E.clockText(s) || E.clockText(s) >= '22:00', origin + ': el reloj no retrocede (' + E.clockText(s) + ')');
  ok(s.outcome && s.outcome.length > 40, origin + ': cartel con la consecuencia');
  // Segunda noche forzada el mismo día: no se puede robar dos veces.
  s.actionsLeft = 0; s.nightPending = true; s.sceneId = 'farmacia'; s.place = 'farmacia';
  chooseId(s, E.currentScene(s).options[0].id);
  if (s.sceneId === 'noche') {
    ok(!E.currentScene(s).options.some(o => o.id === 'seguir_despierto'),
      origin + ': no se roba la misma noche dos veces');
    chooseId(s, 'dormir');
    ok(s.day === 1 && s.nightBonus === 0, origin + ': dormir resetea el bonus');
    ok(E.phaseOf(s) === 'mañana', origin + ': mañana tras dormir');
  }
}

// Log resumido: completo, con auditoría y mucho más corto que el crudo.
{
  const s = fresh();
  let guard = 0;
  while (!s.finished && guard++ < 300) {
    const sc = E.currentScene(s);
    if (!sc.options.length) break;
    const i = Math.floor(Math.random() * sc.options.length);
    if (sc.options[i].blocked) continue;
    const r = E.choose(s, i);
    if (r.combat) {
      let g2 = 0;
      while (r.combat.circles.some(c => c.state === 'pending') && g2++ < 40) E.combatPulse(s, r.combat, null, 'pass');
      E.resolveCombat(s, r.combat);
    }
  }
  const raw = E.exportLog(s);
  const sum = E.exportSummaryLog(s);
  ok(sum.includes('LOG RESUMIDO') && sum.includes('[TRAZA RESUMIDA]'), 'resumen con cabecera y traza');
  ok(sum.includes('[AUDITORIA_FINALES]') && sum.includes('[ANOMALIAS]'), 'resumen con auditoría');
  ok(sum.includes('[FIN_DEL_LOG_RESUMIDO]'), 'resumen cerrado');
  ok(sum.length < raw.length / 3, 'resumen mucho más corto (' + sum.length + ' vs ' + raw.length + ')');
  ok(sum.length < 30000, 'resumen pegable en un mensaje (' + sum.length + ' caracteres)');
  const decisions = s.trace.filter(e => e.t === 'decision' || e.t === 'combate').length;
  const lines = sum.split('\n').filter(l => /^#\d+/.test(l)).length;
  ok(lines >= decisions, 'una línea por decisión/combate (' + lines + '/' + decisions + ')');
}

// Guardado antiguo: indicios canónicos se reescriben una vez; campos nuevos.
{
  const s = fresh();
  const raw = JSON.parse(E.serialize(s));
  raw.clues = ['El marido de Lucía, técnico de la planta, no volvió a casa.'];
  delete raw.cluesNarrated; delete raw.nightBonus; delete raw.aftermath; delete raw.returnStack;
  const loaded = E.deserialize(JSON.stringify(raw));
  ok(/Rosa/.test(loaded.clues[0]), 'migración renombra indicios antiguos');
  ok(loaded.nightBonus === 0 && loaded.aftermath === null, 'campos nuevos con defecto');
  ok(Array.isArray(loaded.returnStack), 'pila de retornos migrada');
}

// UI: dos botones de copia, modal situado y caché v56.
{
  const game = fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8');
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  ok(game.includes('btn-copy-log-summary') && game.includes('Copiar log resumido'), 'botón de log resumido');
  ok(game.includes('qv4-last-log-summary'), 'resumen guardado para la portada');
  ok(index.includes('btn-last-log-summary'), 'portada con resumen');
  ok(/Ahora · ' \+ esc\(sc\.title\)/.test(game) && game.includes('sc.placeName'), 'modal «Ahora» situado');
  ok(/v=56/.test(index) && !/v=55/.test(index), 'caché v56');
  ok(E.BUILD === '4.0-v56-definitiva', 'build definitiva');
}

console.log('presentation.test.js OK — ' + n + ' comprobaciones');
