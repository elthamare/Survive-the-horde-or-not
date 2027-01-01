// Tests de ritmo (log de Ithmn, semilla 14185841, 1 ene 2027):
// ninguna ruta cierra el día 3; directa madura el día 5, tardía el 6;
// conocimiento sin saltos y comprensión tras dormir sobre lo confirmado.
// node test/ritmo.test.js
const assert = require('assert');
const E = require('../js/engine.js');
require('../js/content-lab.js');
require('../js/content-meteorito.js');
require('../js/content-grimorio.js');
require('../js/content-ampliacion.js');
let n = 0;
function ok(c, m) { assert(c, m); n++; }
function eq(a, b, m) { assert.strictEqual(a, b, m + ' (' + a + ' !== ' + b + ')'); n++; }

function fresh(origin, seed) {
  return E.newGame({ seed: seed || 7, origin, profession: 'enfermera',
    traits: ['negociadora', 'oido_fino'] });
}
function winCombat(s, combat) {
  const ids = Object.keys(combat.meters);
  let i = 0;
  while (combat.pulse < combat.pulses) {
    E.combatPulse(s, combat, ids[Math.min(i, ids.length - 1)], 'perfect');
    if (combat.meters[ids[Math.min(i, ids.length - 1)]].value >=
        combat.meters[ids[Math.min(i, ids.length - 1)]].total) i++;
  }
  return E.resolveCombat(s, combat);
}
const SAFE = ['ignorar_senal', 'dormir', 'mirar_brote', 'organizar_beat',
  'convivencia_turno', 'aceptar_ruiz', 'seguir_preparando',
  'normas_convivencia', 'ayudar_cena', 'pelea_encuentro', 'huir_encuentro',
  'buscar_falta', 'preparacion_refugio', 'organizar_vecinos_preparacion'];
function chooseId(s, id) {
  for (let k = 0; k < 15; k++) {
    const sc = E.currentScene(s);
    const idx = sc.options.findIndex(o => o.id === id);
    if (idx >= 0) {
      const r = E.choose(s, idx);
      if (r.combat) winCombat(s, r.combat);
      return sc.options[idx];
    }
    const safe = sc.options.find(o => SAFE.includes(o.id));
    if (!safe) throw new Error('sin opción ' + id + ' en ' + sc.id + ': ' +
      sc.options.map(o => o.id).join(','));
    const r = E.choose(s, safe.index);
    if (r.combat) winCombat(s, r.combat);
  }
  throw new Error('demasiados pasos buscando ' + id);
}

// --- conocimiento: un nivel por decisión, comprender tras dormir ---
{
  const s = fresh('grimorio');
  E.learn(s, 'ritual', 3, { step: true });
  eq(E.knowLevel(s, 'ritual'), 1, 'sin salto 0→3 en una decisión');
  E.learn(s, 'ritual', 3, { step: true });
  eq(E.knowLevel(s, 'ritual'), 2, 'confirmado en el segundo paso');
  E.learn(s, 'ritual', 3, { step: true });
  eq(E.knowLevel(s, 'ritual'), 2, 'comprender exige dormir sobre lo confirmado');
  s.day = 1;
  E.learn(s, 'ritual', 3, { step: true });
  eq(E.knowLevel(s, 'ritual'), 3, 'al día siguiente sí se comprende');
}

// --- maduración: directa día 5, tardía día 6, en los tres orígenes ---
const ROUTES = {
  laboratorio: ['cura', 'cerco', 'vehiculo', 'refugio', 'militares'],
  meteorito: ['fragmento', 'helicoptero', 'cerco', 'vehiculo', 'refugio', 'militares'],
  grimorio: ['ritual', 'cerco', 'vehiculo', 'refugio', 'militares'],
};
for (const origin of Object.keys(ROUTES)) {
  for (let seed = 1; seed <= 12; seed++) {
    const s = fresh(origin, seed * 977 + 13);
    for (const route of ROUTES[origin]) {
      const esperado = E.routeDirect(s, route) ? 5 : 6;
      eq(E.maturationDay(s, route), esperado,
        origin + '/' + route + ': maduración directa 5 / tardía 6');
      s.day = 3;
      ok(!E.maturationReady(s, route),
        origin + '/' + route + ': no cierra el día 3 ni jugando perfecto');
      ok(/amanecer|noche|relevo|incub|madur|estabiliz|probad|guardia|parte/i
        .test(E.maturationReason(s, route)),
        origin + '/' + route + ': motivo de maduración narrado, no día pelado');
      s.day = esperado;
      ok(E.maturationReady(s, route),
        origin + '/' + route + ': madura el día ' + esperado);
      s.day = 0;
    }
    // Auditoría: la maduración aparece en la falta antes y desaparece después.
    s.day = 3;
    const audit3 = E.auditRoutes(s);
    ok(audit3.every(r => (r.falta || []).some(f => /madur|incub|llamada|pulso|relevo|motor|guardia|oficial/i.test(f))),
      origin + ': auditoría día 3 lista la maduración en cada ruta');
    s.day = 6;
    const audit6 = E.auditRoutes(s);
    ok(audit6.every(r => !(r.falta || []).some(f => f.indexOf('maduración:') === 0)),
      origin + ': auditoría día 6 sin maduración pendiente');
    // Diario: «en marcha» solo con lo ya conocido.
    s.day = 2;
    eq(E.diary(s).enMarcha.length, 0, origin + ': diario sin esperas no descubiertas');
  }
}

// --- semilla 14185841 de Ithmn: ya no cierra el día 3 ---
{
  const s = E.newGame({ seed: 14185841, origin: 'grimorio',
    profession: 'bibliotecaria', traits: ['conoce_barrio', 'negociadora'],
    bond: 'hijo' });
  ok(E.routeDirect(s, 'ritual') && E.routeDirect(s, 'cerco'),
    'semilla 14185841: ritual y cerco directos, como en su log');
  eq(E.maturationDay(s, 'ritual'), 5, 'ritual directo madura el día 5');
  eq(E.maturationDay(s, 'vehiculo'), 6, 'vehículo tardío madura el día 6');
  chooseId(s, 'ventana');
  chooseId(s, 'ir_casa_vieja');
  chooseId(s, 'llamar_dario');
  eq(E.knowLevel(s, 'ritual'), 1, 'día 0: rumor del ritual');
  chooseId(s, 'ir_biblioteca');
  chooseId(s, 'ines_hablar');
  chooseId(s, 'creer_ines');
  chooseId(s, 'ines_comprometer');
  chooseId(s, 'comprometer_ines');
  eq(E.knowLevel(s, 'ritual'), 2,
    'comprometer a Inés confirma, no salta a comprendido (antes 1→3)');
  ok(s.cure.cientifica, 'Inés comprometida el día 0, como en su log');
  ok(E.diary(s).enMarcha.some(x => /llamada/i.test(x)),
    'el diario muestra la llamada madurando');
  // Ruido: ruiz_alternativa no se repite el mismo día.
  chooseId(s, 'ir_iglesia');
  chooseId(s, 'ruiz_alternativa');
  chooseId(s, 'dejar_ruiz');
  ok(!E.currentScene(s).options.some(o => o.id === 'ruiz_alternativa'),
    'ruiz_alternativa no se repite el mismo día');
  // Aunque tuviera todo lo demás, el ritual está bloqueado por maduración.
  s.items.push('grimorio', 'velas', 'sal');
  s.day = 3; s.sceneId = 'biblioteca'; s.place = 'biblioteca';
  const ritual = E.currentScene(s).options.find(o => o.id === 'ritual_biblioteca');
  ok(ritual && ritual.blocked && /llamada tiene que madurar/.test(ritual.blocked),
    'día 3: ritual bloqueado porque la llamada aún madura');
  ok(!s.finished, 'semilla 14185841: sin cierre el día 3');
  const anomalias = E.traceAnomalies(s)
    .filter(a => /salta de \d a \d/.test(a));
  eq(anomalias.length, 0, 'sin anomalía de salto de conocimiento');
  // Día 5 con cadena completa: el ritual ya puede empezar.
  s.day = 5;
  chooseId(s, 'preparar_biblioteca');
  const ritual5 = chooseId(s, 'ritual_biblioteca');
  ok(ritual5 && !ritual5.blocked, 'día 5: ritual directo disponible');
  eq(s.sceneId, 'sintesis', 'día 5: el ritual empieza de verdad');
}

// --- seguir despierto se paga al amanecer ---
{
  const s = fresh('laboratorio', 11);
  s.day = 0; s.actionsLeft = 0; s.nightPending = true;
  s.sceneId = 'farmacia'; s.place = 'farmacia';
  chooseId(s, E.currentScene(s).options[0].id);
  eq(s.sceneId, 'noche', 'la noche intercepta');
  chooseId(s, 'seguir_despierto');
  ok(s.actionsLeft >= 4, 'robar la noche da acciones');
  s.actionsLeft = 0; s.nightPending = true;
  s.sceneId = 'farmacia'; s.place = 'farmacia';
  chooseId(s, E.currentScene(s).options[0].id);
  if (s.sceneId === 'noche') {
    chooseId(s, 'dormir');
    eq(s.day, 1, 'amanece el día 1');
    eq(s.actionsLeft, s.actionsPerDay - 4,
      'la deuda de sueño resta 4 acciones al día siguiente');
    eq(E.phaseOf(s), 'mañana', 'la fase sigue siendo mañana pese a la deuda');
  }
}

// --- compatibilidad: save antiguo sin knowledgeDay/dayDebt carga ---
{
  const s = fresh('meteorito', 42);
  const raw = JSON.parse(E.serialize(s));
  delete raw.knowledgeDay; delete raw.dayDebt;
  const loaded = E.deserialize(JSON.stringify(raw));
  ok(loaded.knowledgeDay && typeof loaded.knowledgeDay === 'object',
    'save antiguo gana knowledgeDay al cargar');
  ok(E.currentScene(loaded).options.length > 0, 'save antiguo jugable');
}

console.log('ritmo.test.js OK — ' + n + ' comprobaciones');
