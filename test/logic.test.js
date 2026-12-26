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

// Botín escaso: 1 objeto normalmente, 2 a veces, nunca más
{
  const r = L.makeRng('loot-escaso'); let ones = 0, twos = 0;
  for (let i = 0; i < 4000; i++) { const l = L.lootFor(r, 'hogar'); if (l.length === 1) ones++; else if (l.length === 2) twos++; }
  ok(ones + twos === 4000 && ones > twos * 1.8, 'loot 1 normalmente, 2 a veces: ' + ones + '/' + twos);
}

// groundSurface: física por plataformas y escaleras (y hacia abajo, planta = 92)
{
  const ground = { x1: 0, x2: 1000, y: 0, kind: 'floor', level: 0 };
  const upper = { x1: 218, x2: 1000, y: -92, kind: 'floor', level: 1 }; // hueco de escalera 100..218
  const stair = { x1: 100, y1: 0, x2: 218, y2: -92 }; // sube hacia la derecha
  const plats = [ground, upper], stairs = [stair];
  const gs = (x, y, step) => L.groundSurface(plats, stairs, x, y, step == null ? 16 : step);

  // Subir: la superficie interpola la pendiente de la escalera
  ok(gs(100, 0).y === 0, 'pie de escalera a ras de suelo');
  ok(Math.abs(gs(159, -40).y - -46) < 1e-9, 'mitad de escalera interpola -46');
  ok(gs(218, -92).y === -92, 'arriba enlaza con la planta 1');
  let prev = 0, mono = true;
  for (let x = 60; x <= 300; x += 4) { // caminando: sube sin saltos bruscos
    const s = gs(x, prev);
    if (!s || s.y > prev + 0.001 || prev - s.y > 8) mono = false;
    prev = s ? s.y : prev;
  }
  ok(mono && prev === -92, 'subir caminando es continuo hasta planta 1');
  // Bajar: el mismo camino al revés desciende por la escalera, no cae
  prev = -92; mono = true;
  for (let x = 300; x >= 60; x -= 4) {
    const s = gs(x, prev);
    if (!s || s.y < prev - 0.001 || s.y - prev > 8) mono = false;
    prev = s ? s.y : prev;
  }
  ok(mono && prev === 0, 'bajar caminando es continuo hasta planta 0');
  // Bajo una plataforma alta no te pegas a ella
  ok(gs(600, 0).y === 0, 'bajo planta 1 sigues en planta 0');
  ok(gs(600, -92).y === -92, 'sobre planta 1 no caes a planta 0');
  // Hueco/caída: sin superficie a esa altura, solo la de abajo (o ninguna)
  const gapPlats = [ground, { x1: 0, x2: 300, y: -92 }, { x1: 380, x2: 1000, y: -92 }];
  ok(L.groundSurface(gapPlats, [], 340, -92, 16).y === 0, 'sobre el hueco solo queda el suelo de abajo');
  ok(L.groundSurface(gapPlats.slice(1), [], 340, -92, 16) === null, 'hueco sin nada debajo = null (caída)');
  ok(L.groundSurface([], [], 0, 0, 16) === null, 'sin plataformas = null');
  // maxStep: un escalón pequeño se sube, una caja alta no
  const crate = [{ x1: 0, x2: 1000, y: 0 }, { x1: 400, x2: 440, y: -40, kind: 'crate' }];
  ok(L.groundSurface(crate, [], 420, 0, 16).y === 0, 'caja de 40 no se sube caminando (hay que saltar)');
  ok(L.groundSurface(crate, [], 420, -30, 16).y === -40, 'cayendo sobre la caja aterrizas en su tapa');
  const step = [{ x1: 0, x2: 1000, y: 0 }, { x1: 400, x2: 700, y: -12 }];
  ok(L.groundSurface(step, [], 500, 0, 16).y === -12, 'desnivel de 12 se sube caminando');
  // Escalera que sube hacia la izquierda (x1 abajo a la derecha)
  const leftStair = [{ x1: 900, y1: -92, x2: 782, y2: -184 }];
  const mid = L.groundSurface([], leftStair, 841, -130, 16);
  ok(mid && Math.abs(mid.y - -138) < 1e-9 && mid.kind === 'stair', 'escalera a izquierdas interpola');
}

console.log('OK — ' + n + ' comprobaciones');
