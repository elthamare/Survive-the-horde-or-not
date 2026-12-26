// Tests de lógica 2.0: node test/logic.test.js
const assert = require('assert');
const L = require('../js/logic.js');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

for (const seed of ['ciudad-1', 'otra', 'xyz-42', 'que-vienen']) {
  const w = L.generateWorld(seed);
  ok(w.buildings.length > 60, seed + ': edificios ' + w.buildings.length);
  ok(w.loot.length > 60 && w.loot.length < 320, seed + ': loot escaso ' + w.loot.length);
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
  for (let i = 0; i < 30; i++) L.stepBody(b, { x: 1, y: 0 }, 1 / 60, { maxSpeed: 138, accel: 135, brake: 230, turnRate: 2.05, drag: .55 });
  ok(b.speed > 25 && b.speed < 95, 'acelera pesado, no instantáneo: ' + b.speed.toFixed(0));
  for (let i = 0; i < 240; i++) L.stepBody(b, { x: 1, y: 0 }, 1 / 60, { maxSpeed: 138, accel: 135, brake: 230, turnRate: 2.05, drag: .55 });
  ok(b.speed > 105, 'alcanza velocidad de andar: ' + b.speed.toFixed(0));
  const x0 = b.x;
  for (let i = 0; i < 60; i++) L.stepBody(b, null, 1 / 60, { maxSpeed: 138, accel: 135, brake: 230, turnRate: 2.05, drag: .55 });
  ok(b.x - x0 > 18, 'frenada larga con inercia: ' + (b.x - x0).toFixed(0));
  const c = { x: 0, y: 0, vx: 220, vy: 0, angle: 0, speed: 220 };
  for (let i = 0; i < 30; i++) L.stepBody(c, { x: -1, y: 0 }, 1 / 60, { maxSpeed: 235, accel: 175, brake: 230, turnRate: 2.05, drag: .55 });
  ok(Math.abs(L.angDiff(c.angle, Math.PI)) > 1.2, 'a velocidad cuesta girar en seco');
  const bike = { x: 0, y: 0, vx: 300, vy: 0, angle: 0, speed: 300 };
  const foot = { x: 0, y: 0, vx: 130, vy: 0, angle: 0, speed: 130 };
  for (let i = 0; i < 30; i++) { L.stepBody(bike, { x: 0, y: 1 }, 1 / 60, { maxSpeed: 330, accel: 95, brake: 120, turnRate: 1.15, drag: .22 }); L.stepBody(foot, { x: 0, y: 1 }, 1 / 60, { maxSpeed: 138, accel: 135, brake: 230, turnRate: 2.05, drag: .55 }); }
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
console.log('OK — ' + n + ' comprobaciones');
