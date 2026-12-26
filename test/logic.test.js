// Tests de lógica: node test/logic.test.js
const assert = require('assert');
const L = require('../js/logic.js');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

for (const seed of ['ciudad-1', 'otra', 'xyz-42', 7]) {
  const map = L.generateMap(seed);
  ok(map.tiles.length === 36 * 36, '36x36 losetas');
  // Río con puentes, costa/mar al sur, bosque al norte
  const bridges = map.tiles.filter(t => t.type === 'puente');
  ok(bridges.length === 3, 'tres puentes: ' + bridges.length);
  ok(bridges.every(t => t.x === L.riverX(t.y)), 'puentes sobre el río');
  ok(map.tiles.filter(t => t.y >= 34).every(t => t.type === 'mar'), 'mar al sur');
  ok(map.tiles.filter(t => t.y === 0 && t.type !== 'rio').every(t => t.district === 'bosque'), 'bosque al norte');
  // Lugares importantes en su distrito y visibles
  for (const lm of L.LANDMARKS) {
    const found = map.tiles.filter(t => t.type === lm.type && t.landmark === lm.name && t.district === lm.district);
    ok(found.length >= 1, 'existe ' + lm.name + ' en ' + lm.district);
  }
  ok(map.tiles.some(t => t.type === 'hospital'), 'hospital');
  ok(map.tiles.filter(t => t.type === 'farmacia').length >= 3, 'farmacias');
  ok(map.tiles.some(t => t.type === 'armeria'), 'armería');
  // Coherencia: nada construido en agua; inicio válido en residencial
  ok(map.tiles.every(t => !(L.TILE_INFO[t.type].blocked && t.landmark && t.type !== 'mar')), 'sin edificios en agua');
  const start = map.at(map.start.x, map.start.y);
  ok(start.type === 'inicio' && start.district === 'residencial-norte', 'inicio en piso abandonado');
  // Misma semilla = misma ciudad
  const again = L.generateMap(seed);
  ok(again.tiles.every((t, i) => t.type === map.tiles[i].type), 'semilla determinista');
  // Distritos presentes
  for (const d of ['centro','sanitario','industrial','puerto','estacion','bosque','costa'])
    ok(map.tiles.some(t => t.district === d), 'distrito ' + d);
}

// Combate: regla de la cabeza (diseño §6.1)
ok(Math.abs(L.headChance({ fuerza: 3 }) - 0.37) < 1e-9, 'cuerpo a cuerpo 25+4*3');
ok(L.headChance({ fuerza: 10 }) === 0.60, 'tope 60%');
ok(L.headChance({ down: true }) === 0.85, 'remate 85%');
ok(Math.abs(L.headChance({ ranged: true, punteria: 3 }) - 0.50) < 1e-9, 'disparo 35+5*3');
ok(L.headChance({ ranged: true, pointBlank: true }) === 0.70, 'bocajarro 70%');
ok(L.headChance({ stealth: true }) === 1, 'sigilo ejecuta');
ok(L.headChance({ fuerza: 3, helmet: true }) < L.headChance({ fuerza: 3 }), 'casco protege');
// Distribución empírica del remate
const rng = L.makeRng('combate');
let heads = 0; const N = 20000;
for (let i = 0; i < N; i++) if (L.resolveHit(rng, { down: true }).head) heads++;
ok(Math.abs(heads / N - 0.85) < 0.02, 'remate ~85% empírico: ' + heads / N);
// Botín temático
ok(L.lootFor(L.makeRng('x'), 'medicina').every(([id]) => ['venda','antibiotico','comida'].includes(id)), 'botín farmacia');

console.log('OK — ' + n + ' comprobaciones');
