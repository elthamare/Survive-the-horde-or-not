// Tests del plano 3.0: node test/plan.test.js
// El toque en el centro de cada zona adyacente dibujada debe mover a esa
// zona y costar su turno, en varias semillas, posiciones y tamaños de
// canvas. Es la regresión del bug «Esa zona no es adyacente» al tocar la
// habitación con contorno dorado.
const assert = require('assert');
const L = require('../js/logic.js');
const P = require('../js/plan.js');
let n = 0;
function ok(cond, msg) { assert(cond, msg); n++; }

const SIZES = [[360, 380], [390, 340], [320, 300], [414, 420], [800, 600]];
const SEEDS = ['alfa', 'bravo', 'ciudad-7', 'nochevieja', 'x'];

for (const seed of SEEDS) {
  const base = L.createGame(seed);
  for (const [W, H] of SIZES) {
    for (const zone of Object.values(base.world.zones)) {
      base.player.zone = zone.id;
      base.known[zone.id] = true;
      const layout = P.sceneLayout(base, W, H);
      // la manzana encuadrada: planta del edificio + calle, legibles
      ok(layout.building, seed + ': edificio en foco desde ' + zone.name);
      ok(layout.street, seed + ': calle en foco desde ' + zone.name);
      if (W === 360 && H === 380) {
        for (const id of layout.building.rooms)
          ok(layout.rects[id].w >= 52,
            seed + ': habitación legible (' + Math.round(layout.rects[id].w) + 'px) desde ' + zone.name);
        ok(layout.rects[layout.street.id].h >= 48, seed + ': banda de calle legible');
      }
      for (const link of L.neighbors(base.world, zone.id)) {
        const r = layout.rects[link.to];
        ok(r, seed + ': adyacente dibujada ' + zone.name + ' -> ' +
          base.world.zones[link.to].name + ' en ' + W + 'x' + H);
        ok(r.x >= -1 && r.y >= -1 && r.x + r.w <= W + 1 && r.y + r.h <= H + 1,
          seed + ': adyacente dentro del canvas ' + base.world.zones[link.to].name);
        const hit = P.hitTest(layout, r.x + r.w / 2, r.y + r.h / 2);
        ok(hit === link.to, seed + ': toque en el centro de ' +
          base.world.zones[link.to].name + ' desde ' + zone.name +
          ' acierta (hit=' + (hit && base.world.zones[hit].name) + ') en ' + W + 'x' + H);
      }
    }
  }
}

// Tocar mueve y cuesta el turno de la conexión (ventana 2, resto 1).
for (const seed of SEEDS) {
  const base = L.createGame(seed);
  const positions = Object.values(base.world.zones)
    .filter((z, i) => i % 7 === 0 || z.outdoor);
  for (const zone of positions) {
    for (const link of L.neighbors(base.world, zone.id)) {
      const s = L.deserialize(L.serialize(base));
      s.zombies = []; // sin interrupciones: el coste se mide exacto
      s.player.zone = zone.id;
      s.known[zone.id] = true;
      const layout = P.sceneLayout(s, 360, 380);
      const r = layout.rects[link.to];
      const hit = P.hitTest(layout, r.x + r.w / 2, r.y + r.h / 2);
      ok(hit === link.to, seed + ': toque previo a mover acierta en ' +
        s.world.zones[link.to].name);
      const t0 = s.turn;
      const res = L.move(s, hit);
      const expected = link.edge.kind === 'ventana' ? L.COSTS.window : L.COSTS.move;
      ok(res.ok && s.player.zone === link.to,
        seed + ': tocar ' + s.world.zones[link.to].name + ' mueve desde ' + zone.name);
      ok(res.cost === expected && s.turn - t0 === expected,
        seed + ': mover a ' + s.world.zones[link.to].name + ' cuesta ' + expected +
        ' turno(s), costó ' + (s.turn - t0));
    }
  }
}

// Tres tonos nítidos y ordenados, legibles sin el contorno dorado.
{
  const actual = P.toneFor({ level: 'actual', openness: 1 });
  const calle = P.toneFor({ level: 'adyacente', openness: 0.78 });
  const puerta = P.toneFor({ level: 'adyacente', openness: 0.55 });
  const ventana = P.toneFor({ level: 'adyacente', openness: 0.45 });
  const cerrada = P.toneFor({ level: 'adyacente', openness: 0.25 });
  const barricada = P.toneFor({ level: 'adyacente', openness: 0.15 });
  const memoria = P.toneFor({ level: 'memoria', openness: 0.18 });
  const oculta = P.toneFor({ level: 'oculta', openness: 0 });
  ok(actual.dark === 0, 'actual en claro, sin velo');
  ok(calle.dark < puerta.dark && puerta.dark < ventana.dark &&
     ventana.dark < cerrada.dark && cerrada.dark < barricada.dark,
     'adyacentes semi-oscuras según conexión');
  ok(barricada.dark < memoria.dark && memoria.dark < oculta.dark,
     'memoria atenuada y oculta casi negra, tras las adyacentes');
  ok(oculta.label === 0 && memoria.label > 0 && memoria.label < calle.label,
     'oculta sin nombre, memoria recordada con nombre atenuado');
  // y en un estado real los niveles salen de zoneVisibility
  const s = L.createGame('tonos');
  const layout = P.sceneLayout(s, 360, 380);
  const levels = new Set(Object.values(layout.rects).map(r => r.level));
  ok(levels.has('actual') && levels.has('adyacente') && levels.has('oculta'),
    'la manzana muestra actual, adyacentes y oscuras a la vez');
}

// Paneles dinámicos: al entrar el texto sale grande, tocar alterna,
// el log tiene su toggle independiente y no se reabre sin cambiar de zona.
{
  const panels = P.createPanels();
  ok(panels.message === 'grande' && panels.log === 'compacto', 'arranque: texto grande, log compacto');
  ok(P.panelsEnterZone(panels, 'z1') === true && panels.message === 'grande', 'entrar en sala: texto grande');
  ok(P.togglePanel(panels, 'message') === 'compacto', 'tocar el texto lo reduce');
  ok(P.panelsEnterZone(panels, 'z1') === false && panels.message === 'compacto',
    'sin cambiar de zona no se reabre solo');
  ok(P.togglePanel(panels, 'message') === 'grande', 'tocarlo otra vez lo reabre en grande');
  P.togglePanel(panels, 'message');
  ok(P.panelsEnterZone(panels, 'z2') === true && panels.message === 'grande',
    'al entrar en otra sala vuelve a salir grande');
  ok(P.togglePanel(panels, 'log') === 'grande' && panels.message === 'grande',
    'el log se amplía sin tocar el texto');
  ok(P.togglePanel(panels, 'log') === 'compacto', 'el log se reduce al tocarlo otra vez');
}

// Desplazamiento gráfico: interpola de zona a zona con easing, sin saltos.
{
  const anim = P.makeAnimation('player', 'player', { x: 50, y: 200 }, { x: 250, y: 80 }, 1000, 600);
  const start = P.animationPoint(anim, 1000);
  ok(start.x === 50 && start.y === 200 && !start.done, 'animación arranca en la zona de origen');
  const mid = P.animationPoint(anim, 1300);
  ok(mid.x > 50 && mid.x < 250 && mid.y < 200 && mid.y > 60, 'a mitad de camino está entre estancias');
  ok(mid.bob >= 0, 'balanceo de pasos durante el desplazamiento');
  const end = P.animationPoint(anim, 1600);
  ok(end.x === 250 && end.y === 80 && end.done, 'animación termina en la zona destino');
  const late = P.animationPoint(anim, 5000);
  ok(late.x === 250 && late.done, 'tras terminar se queda en destino');
  // monotonicidad: nunca retrocede
  let prev = -Infinity, mono = true;
  for (let t = 1000; t <= 1600; t += 40) {
    const p = P.animationPoint(anim, t);
    if (p.x < prev - 0.001) mono = false;
    prev = p.x;
  }
  ok(mono, 'el desplazamiento avanza sin retroceder');
}

console.log('plan.test.js OK — ' + n + ' comprobaciones');
