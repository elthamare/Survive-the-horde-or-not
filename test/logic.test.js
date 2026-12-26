// Tests de lógica 2.0: node test/logic.test.js
const assert = require('assert');
const L = require('../js/logic.js');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

for (const seed of ['ciudad-1', 'otra', 'xyz-42', 'que-vienen']) {
  const w = L.generateWorld(seed);
  ok(w.buildings.length > 60, seed + ': edificios ' + w.buildings.length);
  ok(w.loot.length > 60 && w.loot.length < 220, seed + ': loot escaso ' + w.loot.length);
  ok(w.trees.length > 250, seed + ': árboles');
  ok(w.cars.length > 50, seed + ': coches atrezzo');
  ok(w.bikes.length >= 8, seed + ': bicis/patines');
  ok(w.hordes.length >= 7, seed + ': hordas');
  ok(w.escapes.length === 4, seed + ': 4 escapes');
  const hosp = w.buildings.find(b => b.type === 'hospital');
  ok(hosp && hosp.district === 'sanitario', seed + ': hospital en sanitario');
  ok(w.buildings.some(b => b.type === 'armeria') && w.buildings.some(b => b.type === 'farmacia'), seed + ': lugares importantes');
  ok(w.buildings.some(b => b.type === 'cabana') && w.buildings.some(b => b.type === 'cueva'), seed + ': cabañas/cuevas');
  ok(w.refuges.length >= 1, seed + ': refugios');
  const w2 = L.generateWorld(seed);
  ok(JSON.stringify(w.buildings.map(b => [b.type, Math.round(b.x), Math.round(b.y)])) === JSON.stringify(w2.buildings.map(b => [b.type, Math.round(b.x), Math.round(b.y)])), seed + ': semilla determinista');
  // Sin edificios solapados
  let overlap = false;
  for (let i = 0; i < w.buildings.length; i++) for (let j = i + 1; j < w.buildings.length; j++) {
    const a = w.buildings[i], b = w.buildings[j];
    if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) overlap = true;
  }
  ok(!overlap, seed + ': edificios sin solapar');
}
// Movimiento pesado: tarda en acelerar, frena largo, gira amplio
{
  const b = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, speed: 0 };
  for (let i = 0; i < 30; i++) L.stepBody(b, { x: 1, y: 0 }, 1 / 60, { maxSpeed: 152, accel: 212, brake: 345, turnRate: 2.78, drag: .72 });
  ok(b.speed > 45 && b.speed < 125, 'acelera pesado pero más ágil que antes: ' + b.speed.toFixed(0));
  for (let i = 0; i < 240; i++) L.stepBody(b, { x: 1, y: 0 }, 1 / 60, { maxSpeed: 152, accel: 212, brake: 345, turnRate: 2.78, drag: .72 });
  ok(b.speed > 120, 'alcanza velocidad de andar: ' + b.speed.toFixed(0));
  const x0 = b.x;
  for (let i = 0; i < 60; i++) L.stepBody(b, null, 1 / 60, { maxSpeed: 152, accel: 212, brake: 345, turnRate: 2.78, drag: .72 });
  ok(b.x - x0 > 12, 'frenada con inercia, sin pelota: ' + (b.x - x0).toFixed(0));
  const c = { x: 0, y: 0, vx: 220, vy: 0, angle: 0, speed: 220 };
  for (let i = 0; i < 30; i++) L.stepBody(c, { x: -1, y: 0 }, 1 / 60, { maxSpeed: 248, accel: 245, brake: 345, turnRate: 2.78, drag: .72 });
  ok(Math.abs(L.angDiff(c.angle, Math.PI)) > 0.9, 'a velocidad cuesta girar en seco');
  const bike = { x: 0, y: 0, vx: 300, vy: 0, angle: 0, speed: 300 };
  const foot = { x: 0, y: 0, vx: 130, vy: 0, angle: 0, speed: 130 };
  for (let i = 0; i < 30; i++) { L.stepBody(bike, { x: 0, y: 1 }, 1 / 60, { maxSpeed: 330, accel: 95, brake: 120, turnRate: 1.15, drag: .22 }); L.stepBody(foot, { x: 0, y: 1 }, 1 / 60, { maxSpeed: 152, accel: 212, brake: 345, turnRate: 2.78, drag: .72 }); }
  ok(Math.abs(bike.angle) < Math.abs(foot.angle), 'la bici gira más amplio que a pie');
}
// Visión mala, oído fino
{
  const z = { x: 0, y: 0, angle: 0 };
  ok(!L.zombiePerceives(z, { x: 320, y: 0, speed: 60 }, null, {}).sees, 'no ve lejos de día');
  ok(L.zombiePerceives(z, { x: 120, y: 0, speed: 60 }, null, {}).sees, 've de cerca');
  ok(!L.zombiePerceives(z, { x: 140, y: 0, speed: 60 }, null, { night: true }).sees, 'de noche ve peor');
  ok(L.zombiePerceives(z, { x: 180, y: 0, speed: 60 }, null, { night: true, flashlight: true }).sees, 'la linterna delata');
  ok(!L.zombiePerceives(z, { x: 140, y: 0, speed: 30 }, null, { crouched: true }).sees, 'agachado se escapa a la vista');
  ok(L.zombiePerceives(z, { x: 900, y: 0, speed: 0 }, { x: 900, y: 0, radius: L.noiseRadius('shot') }, {}).hears, 'oye un disparo lejano');
  ok(!L.zombiePerceives(z, { x: 400, y: 0, speed: 60 }, { x: 400, y: 0, radius: L.noiseRadius('walk') }, {}).hears, 'andar apenas se oye');
  ok(L.noiseRadius('shot') > L.noiseRadius('run') && L.noiseRadius('run') > L.noiseRadius('walk'), 'radios de ruido ordenados');
}
// Cabeza e inventario
{
  ok(L.headChance({ fuerza: 3, punteria: 2 }, 1, false, false) < 0.45, 'matar de pie cuesta');
  ok(L.headChance({ fuerza: 3, punteria: 2 }, 1, true, false) === 0.85, 'remate fiable');
  ok(L.headChance({ fuerza: 3, punteria: 8 }, 0, false, true) > L.headChance({ fuerza: 3, punteria: 2 }, 0, false, true), 'puntería ayuda');
  const inv = L.makeInventory(3);
  ok(L.invAdd(inv, 'tela') && L.invAdd(inv, 'palo') && L.invAdd(inv, 'clavos'), 'cabe');
  ok(!L.invAdd(inv, 'comida'), 'lleno avisa (no cabe)');
  const recipe = L.RECIPES.find(r => r.id === 'palo-clavos');
  ok(L.canCraft(inv, recipe) && L.craft(inv, recipe), 'craftea palo con clavos');
  ok(inv.items.includes('palo-clavos') && inv.items.length === 2, 'craftear libera sitio');
  ok(L.invAdd(inv, 'comida'), 'tras craftear cabe comida');
}

// Escala amplia, interiores reales, muros sólidos, puertas y ventanas
{
  const w = L.generateWorld('ciudad-1');
  ok(L.WORLD.w >= 7400 && L.WORLD.h >= 5300, 'mundo amplio');
  ok(w.roads.filter(r => !r.rural).every(r => r.w >= 118 || r.h >= 118), 'calles anchas de verdad');
  const avgW = w.buildings.reduce((a, b) => a + b.w, 0) / w.buildings.length;
  ok(avgW > 300, 'edificios grandes: ancho medio ' + avgW.toFixed(0));
  const withRooms = w.buildings.filter(b => b.layout.rooms.length >= 3);
  ok(withRooms.length / w.buildings.length > 0.85, 'casi todo edificio tiene 3+ habitaciones');
  ok(w.buildings.every(b => b.layout.furniture.length >= 3), 'muebles coherentes en interiores');
  ok(w.buildings.filter(b => b.type !== 'cueva').every(b =>
    b.layout.openings.some(o => o.kind === 'door') && b.layout.openings.some(o => o.kind === 'window')), 'puerta y ventanas en edificios');
  const house = w.buildings.find(b => ['casa', 'piso'].includes(b.type) && b.layout.rooms.length >= 3);
  ok(house && house.layout.rooms.some(r => /cocina|salón/.test(r.name)) &&
     house.layout.rooms.some(r => /dormitorio/.test(r.name)), 'vivienda con salón/cocina y dormitorio');

  function inward(o) {
    return o.side === 0 ? { x: 0, y: 1 } : o.side === 1 ? { x: -1, y: 0 } :
      o.side === 2 ? { x: 0, y: -1 } : { x: 1, y: 0 };
  }
  function simulateCrossing(opening, doors, factor) {
    const dir = inward(opening);
    const e = { x: opening.cx - dir.x * 92, y: opening.cy - dir.y * 92,
      vx: 0, vy: 0, angle: Math.atan2(dir.y, dir.x), speed: 0, r: 17 };
    for (let i = 0; i < 240; i++) {
      L.stepBody(e, dir, 1 / 60, { maxSpeed: 152 * (factor || 1), accel: 212, brake: 345, turnRate: 2.78, drag: .72 });
      L.resolveCollisions(w, e, { doors, furniture: false, cars: false, trees: false });
    }
    return (e.x - opening.cx) * dir.x + (e.y - opening.cy) * dir.y;
  }
  const door = L.doorOpening(house);
  ok(simulateCrossing(door, {}, 0.68) > 45, 'por la puerta abierta se pasa, frenando');
  ok(simulateCrossing(door, { [house.id]: { state: 'closed', hp: 100 } }, 0.68) < -12, 'puerta atrancada bloquea de verdad');
  const win = house.layout.openings.find(o => o.kind === 'window');
  ok(L.traversalAt(w, win.cx, win.cy, {}).factor < L.traversalAt(w, door.cx, door.cy, {}).factor,
    'ventana penaliza más que puerta');
  ok(simulateCrossing(win, {}, 0.38) > 35, 'por la ventana se puede colar, lento');
  ok(L.noiseRadius('window') > L.noiseRadius('door'), 'colarse por ventana hace más ruido');

  // Muro exterior sin hueco: no se traspasa ni parcialmente.
  const wall = house.layout.walls.filter(x => x.kind === 'exterior')
    .sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h))[0];
  const horizontal = wall.w >= wall.h;
  const onTop = horizontal && Math.abs(wall.y + wall.h / 2 - house.y) < 20;
  const onLeft = !horizontal && Math.abs(wall.x + wall.w / 2 - house.x) < 20;
  const dir = horizontal ? { x: 0, y: onTop ? 1 : -1 } : { x: onLeft ? 1 : -1, y: 0 };
  const mid = { x: wall.x + wall.w / 2, y: wall.y + wall.h / 2 };
  const e = { x: mid.x - dir.x * 92, y: mid.y - dir.y * 92, vx: 0, vy: 0,
    angle: Math.atan2(dir.y, dir.x), speed: 0, r: 17 };
  for (let i = 0; i < 300; i++) {
    L.stepBody(e, dir, 1 / 60, { maxSpeed: 248, accel: 245, brake: 345, turnRate: 2.78, drag: .72 });
    L.resolveCollisions(w, e, { doors: {}, furniture: false, cars: false, trees: false });
  }
  ok((e.x - mid.x) * dir.x + (e.y - mid.y) * dir.y < -14, 'el muro bloquea incluso corriendo contra él');
  ok(!L.isOpenPoint(w, mid.x, mid.y, 17, {}), 'un punto dentro del muro no es transitable');

  // Visión: a través de ventana sí, a través de muro no; puerta cerrada corta la vista.
  const wd = inward(win);
  const outsideWin = { x: win.cx - wd.x * 110, y: win.cy - wd.y * 110 };
  const insideWin = { x: win.cx + wd.x * 110, y: win.cy + wd.y * 110 };
  ok(L.hasLineOfSight(w, outsideWin, insideWin, {}), 'se ve a través de la ventana');
  ok(!L.hasLineOfSight(w, { x: mid.x - dir.x * 110, y: mid.y - dir.y * 110 },
    { x: mid.x + dir.x * 110, y: mid.y + dir.y * 110 }, {}), 'no se ve a través del muro');
  const dd = inward(door);
  ok(L.hasLineOfSight(w, { x: door.cx - dd.x * 110, y: door.cy - dd.y * 110 },
    { x: door.cx + dd.x * 110, y: door.cy + dd.y * 110 }, {}), 'puerta abierta deja ver');
  ok(!L.hasLineOfSight(w, { x: door.cx - dd.x * 110, y: door.cy - dd.y * 110 },
    { x: door.cx + dd.x * 110, y: door.cy + dd.y * 110 },
    { [house.id]: { state: 'closed', hp: 100 } }), 'puerta atrancada corta la vista');
  const waypoint = L.nextWaypoint(w, outsideWin, { x: house.x + house.w / 2, y: house.y + house.h / 2 }, {});
  ok(waypoint.opening && ['door', 'window'].includes(waypoint.opening.kind), 'la IA busca puerta o ventana para entrar');
}
// Misión inicial, clima y percepción con muros/luz
{
  const w = L.generateWorld('ciudad-1');
  const chain = L.objectiveChain(w);
  const litDist = Math.hypot(chain[0].x - w.start.x, chain[0].y - w.start.y);
  ok(chain.length >= 4 && chain[0].id === 'light', 'empiezas siguiendo una luz');
  ok(litDist > 700 && litDist < 2300, 'la luz está lejos pero alcanzable: ' + litDist.toFixed(0));
  ok(chain[1].id === 'refuge' && chain[2].id === 'escape' && chain[3].id === 'part', 'cadena refugio → escape → pieza');
  const kinds = new Set();
  for (let day = 1; day <= 14; day++) for (const y of [700, 2600, 5000]) kinds.add(L.weatherAt('ciudad-1', day, 10, 3000, y).kind);
  ok(kinds.has('rain') && kinds.has('fog') && kinds.has('snow'), 'hay lluvia, niebla y nieve: ' + [...kinds].join(','));
  ok(L.weatherAt('x', 2, 10, 100, 100).kind === L.weatherAt('x', 2, 10, 100, 100).kind, 'clima determinista por semilla/día/zona');
  const z = { x: 0, y: 0, angle: 0 };
  ok(!L.zombiePerceives(z, { x: 110, y: 0, speed: 60 }, null, { los: false }).sees, 'sin línea de visión no ve, aunque esté cerca');
  ok(L.zombiePerceives(z, { x: 190, y: 0, speed: 40 }, null, { night: true, targetLit: true, throughWindow: true }).sees,
    'interior encendido delata a través de la ventana');
  ok(!L.zombiePerceives(z, { x: 150, y: 0, speed: 40 }, null, { night: true, throughWindow: true }).sees,
    'interior oscuro protege tras la ventana');
}

console.log('OK — ' + n + ' comprobaciones');
