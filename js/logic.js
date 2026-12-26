// ¡Que vienen! — lógica pura (navegador y Node): mundo, física pesada, sentidos, inventario.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function angDiff(a, b) { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function hashSeed(str) { let h = 2166136261; for (let i = 0; i < String(str).length; i++) { h ^= String(str).charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const WORLD = { w: 5200, h: 3800 };
  const DISTRICTS = [
    { id: 'centro', name: 'Centro', x: 2100, y: 1250, w: 1100, h: 850, color: '#8a7a63' },
    { id: 'residencial', name: 'Residencial', x: 950, y: 1050, w: 1150, h: 1050, color: '#7d8a5f' },
    { id: 'sanitario', name: 'Sanitario', x: 3150, y: 950, w: 850, h: 750, color: '#7f9296' },
    { id: 'industrial', name: 'Industrial', x: 3300, y: 1750, w: 1050, h: 850, color: '#77685c' },
    { id: 'puerto', name: 'Puerto', x: 2050, y: 2650, w: 1500, h: 650, color: '#5f7d86' },
    { id: 'estacion', name: 'Estación', x: 850, y: 2200, w: 1050, h: 650, color: '#7a6a72' },
    { id: 'bosque', name: 'Bosque y colinas', x: 250, y: 150, w: 4700, h: 850, color: '#4d6b45' },
    { id: 'granjas', name: 'Granjas', x: 250, y: 950, w: 750, h: 1800, color: '#8a9455' },
    { id: 'costa', name: 'Costa', x: 250, y: 3250, w: 4700, h: 400, color: '#c2b280' },
  ];
  const BUILDING_TYPES = {
    casa: { label: 'Casa', loot: ['comida', 'bebida', 'tela', 'palo'], beds: 1 },
    piso: { label: 'Piso abandonado', loot: ['comida', 'tela', 'cinta'], beds: 1 },
    farmacia: { label: 'Farmacia', loot: ['antibiotico', 'venda', 'venda'], beds: 0, important: true },
    hospital: { label: 'Hospital', loot: ['antibiotico', 'venda', 'morfina'], beds: 2, important: true },
    armeria: { label: 'Armería', loot: ['pistola', 'municion', 'municion'], beds: 0, important: true },
    comisaria: { label: 'Comisaría', loot: ['pistola', 'municion', 'llave'], beds: 0, important: true },
    supermercado: { label: 'Supermercado', loot: ['comida', 'comida', 'bebida'], beds: 0, important: true },
    ferreteria: { label: 'Ferretería', loot: ['clavos', 'cinta', 'llave-inglesa'], beds: 0 },
    taller: { label: 'Taller', loot: ['metal', 'cable', 'llave-inglesa'], beds: 0 },
    almacen: { label: 'Almacén', loot: ['metal', 'tela', 'combustible'], beds: 0 },
    cabana: { label: 'Cabaña', loot: ['comida', 'palo'], beds: 1 },
    granja: { label: 'Granja', loot: ['comida', 'escopeta', 'municion'], beds: 1 },
    cueva: { label: 'Cueva', loot: ['tela'], beds: 1 },
    refugio: { label: 'Refugio', loot: ['comida', 'venda'], beds: 2 },
    oficina: { label: 'Oficinas', loot: ['bebida', 'cinta'], beds: 0 },
    iglesia: { label: 'Iglesia', loot: ['venda', 'comida'], beds: 1 },
  };
  const ITEMS = {
    comida: { label: 'Comida', icon: '🥫', fatigue: -9 }, bebida: { label: 'Bebida', icon: '🧃', fatigue: -6 },
    venda: { label: 'Venda', icon: '🩹' }, antibiotico: { label: 'Antibiótico', icon: '💊' }, morfina: { label: 'Morfina', icon: '💉' },
    tela: { label: 'Tela', icon: '🧵' }, cinta: { label: 'Cinta', icon: '🩹' }, clavos: { label: 'Clavos', icon: '📌' },
    metal: { label: 'Metal', icon: '🔩' }, cable: { label: 'Cable', icon: '〰️' }, combustible: { label: 'Combustible', icon: '⛽' },
    palo: { label: 'Palo', icon: '🏏', weapon: 1 }, 'palo-clavos': { label: 'Palo con clavos', icon: '🏏', weapon: 2 },
    'llave-inglesa': { label: 'Llave inglesa', icon: '🔧', weapon: 1.4 }, cuchillo: { label: 'Cuchillo', icon: '🔪', weapon: 1.6 },
    pistola: { label: 'Pistola', icon: '🔫', gun: true }, escopeta: { label: 'Escopeta', icon: '🔫', gun: true },
    municion: { label: 'Munición ×4', icon: '🧨', ammo: 4 }, llave: { label: 'Llave', icon: '🔑' },
    antorcha: { label: 'Antorcha', icon: '🔦' }, molotov: { label: 'Molotov', icon: '🍾' },
    bateria: { label: 'Batería', icon: '🔋', part: 'helicoptero' }, helice: { label: 'Hélice', icon: '🌀', part: 'barco' },
    valvula: { label: 'Válvula', icon: '⚙️', part: 'tren' }, lona: { label: 'Lona', icon: '⛺', part: 'globo' },
  };
  const RECIPES = [
    { id: 'venda', label: 'Venda', needs: ['tela'], gives: 'venda' },
    { id: 'palo-clavos', label: 'Palo con clavos', needs: ['palo', 'clavos'], gives: 'palo-clavos' },
    { id: 'antorcha', label: 'Antorcha', needs: ['palo', 'tela', 'combustible'], gives: 'antorcha' },
    { id: 'molotov', label: 'Molotov', needs: ['combustible', 'tela'], gives: 'molotov' },
  ];
  function generateWorld(seedStr) {
    const seed = hashSeed(seedStr || 'que-vienen'); const rnd = mulberry(seed);
    const roads = [];
    for (let x = 1000; x <= 4300; x += 420) roads.push({ x, y: 850, w: 64, h: 2550, vertical: true });
    for (let y = 1000; y <= 3250; y += 420) roads.push({ x: 750, y, w: 3750, h: 64, vertical: false });
    roads.push({ x: 250, y: 640, w: 4700, h: 44, vertical: false });
    roads.push({ x: 620, y: 640, w: 44, h: 2200, vertical: true });
    const river = { x: 4520, y: 0, w: 190, h: WORLD.h };
    const bridges = [{ x: 4460, y: 1350, w: 320, h: 90 }, { x: 4460, y: 2720, w: 320, h: 90 }];
    const buildings = [], loot = [], trees = [], cars = [];
    let bid = 0, lid = 0;
    function addBuilding(type, x, y, w, h, district) {
      const t = BUILDING_TYPES[type];
      const b = { id: 'b' + (bid++), type, label: t.label, x, y, w, h, district, doorSide: Math.floor(rnd() * 4), beds: t.beds || 0, important: !!t.important, hue: Math.floor(rnd() * 360), seed: rnd() };
      buildings.push(b);
      const pool = t.loot.slice(); const n = type === 'hospital' ? 3 : (rnd() < 0.72 ? 1 : 2);
      for (let i = 0; i < n && pool.length; i++) {
        const item = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
        loot.push({ id: 'l' + (lid++), item, x: x + 34 + rnd() * (w - 68), y: y + 34 + rnd() * (h - 68), building: b.id });
      }
      return b;
    }
    function overlaps(x, y, w, h, pad) {
      if (x < 180 || y < 150 || x + w > WORLD.w - 180 || y + h > WORLD.h - 150) return true;
      if (x + w > river.x - 30 && x < river.x + river.w + 30) return true;
      for (const r of roads) if (x - pad < r.x + r.w && x + w + pad > r.x && y - pad < r.y + r.h && y + h + pad > r.y) return true;
      for (const b of buildings) if (x - pad < b.x + b.w && x + w + pad > b.x && y - pad < b.y + b.h && y + h + pad > b.y) return true;
      return false;
    }
    function place(type, district, w, h) {
      for (let tries = 0; tries < 900; tries++) {
        const x = district.x + 30 + rnd() * Math.max(40, district.w - w - 60);
        const y = district.y + 30 + rnd() * Math.max(40, district.h - h - 60);
        if (!overlaps(x, y, w, h, 4)) return addBuilding(type, x, y, w, h, district.id);
      } return null;
    }
    const D = id => DISTRICTS.find(d => d.id === id);
    const hospital = place('hospital', D('sanitario'), 300, 220);
    place('farmacia', D('sanitario'), 190, 150); place('farmacia', D('centro'), 190, 150); place('farmacia', D('residencial'), 190, 150);
    place('armeria', D('centro'), 200, 160); place('comisaria', D('centro'), 240, 180);
    place('supermercado', D('residencial'), 300, 220); place('supermercado', D('centro'), 300, 220);
    place('ferreteria', D('industrial'), 230, 180); place('iglesia', D('residencial'), 240, 300);
    const escapes = [
      { id: 'helicoptero', label: '🚁 Helicóptero (hospital)', x: hospital ? hospital.x + hospital.w / 2 : 3550, y: hospital ? hospital.y + 40 : 1050, part: 'bateria', specialist: 'Piloto Sara' },
      { id: 'barco', label: '⛵ Barco (puerto)', x: 3300 + rnd() * 500, y: 3180, part: 'helice', specialist: 'Capitán Iker' },
      { id: 'tren', label: '🚂 Tren (estación)', x: 1200 + rnd() * 500, y: 2550, part: 'valvula', specialist: 'Maquinista Bruno' },
      { id: 'globo', label: '🎈 Globo (campo de fiestas)', x: 900 + rnd() * 600, y: 520, part: 'lona', specialist: 'Vera' },
    ];
    loot.push({ id: 'l' + (lid++), item: 'bateria', x: 3550, y: 2050, building: null });
    loot.push({ id: 'l' + (lid++), item: 'helice', x: 3900, y: 2250, building: null });
    loot.push({ id: 'l' + (lid++), item: 'valvula', x: 3700, y: 1200, building: null });
    loot.push({ id: 'l' + (lid++), item: 'lona', x: 1450, y: 1450, building: null });
    const fill = [['centro', ['oficina', 'piso', 'piso', 'casa'], 42], ['residencial', ['casa', 'casa', 'piso', 'casa'], 52], ['sanitario', ['piso', 'oficina', 'casa'], 18], ['industrial', ['taller', 'almacen', 'almacen'], 26], ['puerto', ['almacen', 'taller', 'casa'], 18], ['estacion', ['almacen', 'piso', 'casa'], 18], ['bosque', ['cabana', 'cabana', 'cueva'], 12], ['granjas', ['granja', 'cabana', 'casa'], 16]];
    for (const [did, types, count] of fill) for (let i = 0; i < count; i++) {
      const type = types[Math.floor(rnd() * types.length)]; const big = type === 'almacen' || type === 'taller';
      place(type, D(did), big ? 230 : 135 + rnd() * 70, big ? 180 : 115 + rnd() * 60);
    }
    const refugio1 = place('refugio', D('residencial'), 260, 200);
    const refugio2 = place('refugio', D('bosque'), 240, 190);
    const startHome = place('piso', D('residencial'), 210, 170) || buildings[0];
    for (let i = 0; i < 900; i++) {
      const inForest = rnd() < 0.62;
      const x = inForest ? 200 + rnd() * 4700 : 250 + rnd() * 4400;
      const y = inForest ? 140 + rnd() * 760 : 900 + rnd() * 2400;
      if (x > river.x - 40) continue;
      let bad = false;
      for (const r of roads) if (x > r.x - 24 && x < r.x + r.w + 24 && y > r.y - 24 && y < r.y + r.h + 24) { bad = true; break; }
      if (!bad) for (const b of buildings) if (x > b.x - 30 && x < b.x + b.w + 30 && y > b.y - 30 && y < b.y + b.h + 30) { bad = true; break; }
      if (!bad) trees.push({ x, y, r: 22 + rnd() * 30, s: rnd() });
    }
    for (let i = 0; i < 85; i++) {
      const road = roads[Math.floor(rnd() * Math.min(roads.length, 12))];
      const x = road.vertical ? road.x + 8 + rnd() * 26 : road.x + rnd() * road.w;
      const y = road.vertical ? road.y + rnd() * road.h : road.y + 8 + rnd() * 26;
      cars.push({ x, y, angle: road.vertical ? Math.PI / 2 : 0, hue: Math.floor(rnd() * 360), kind: rnd() < 0.25 ? 'furgoneta' : 'coche', s: rnd() });
      if (rnd() < 0.34) loot.push({ id: 'l' + (lid++), item: ['comida', 'bebida', 'cinta', 'metal'][Math.floor(rnd() * 4)], x: x + 30, y: y + 18, building: null });
    }
    const bikes = [];
    for (let i = 0; i < 10; i++) bikes.push({ id: 'bike' + i, kind: i < 7 ? 'bicicleta' : 'patines', x: 900 + rnd() * 3400, y: 1000 + rnd() * 2200, angle: rnd() * TAU });
    const hordes = [];
    for (let i = 0; i < 9; i++) hordes.push({ x: 600 + rnd() * 4000, y: 500 + rnd() * 2800, size: 12 + Math.floor(rnd() * 70), angle: rnd() * TAU, interest: 0, tx: 0, ty: 0 });
    return { seed: seedStr, districts: DISTRICTS, roads, river, bridges, buildings, loot, trees, cars, bikes, hordes, escapes, start: { x: startHome.x + startHome.w / 2, y: startHome.y + startHome.h / 2, building: startHome.id }, refuges: [refugio1, refugio2].filter(Boolean).map(b => b.id) };
  }
  function stepBody(body, input, dt, opts) {
    const o = Object.assign({ maxSpeed: 150, accel: 130, brake: 210, turnRate: 2.1, drag: 0.55 }, opts || {});
    const speed = Math.hypot(body.vx, body.vy);
    if (input && (input.x || input.y)) {
      const desired = Math.atan2(input.y, input.x);
      const diff = angDiff(desired, body.angle);
      const turn = o.turnRate * (1 - clamp(speed / (o.maxSpeed * 1.6), 0, 0.62)) * dt;
      body.angle += clamp(diff, -turn, turn);
      const align = Math.max(0, Math.cos(diff));
      const a = o.accel * (0.25 + 0.75 * align) * dt;
      body.vx += Math.cos(body.angle) * a; body.vy += Math.sin(body.angle) * a;
    } else {
      const d = Math.max(0, speed - o.brake * dt);
      if (speed > 0.01) { body.vx *= d / speed; body.vy *= d / speed; } else { body.vx = 0; body.vy = 0; }
    }
    const dragF = Math.exp(-o.drag * dt); body.vx *= dragF; body.vy *= dragF;
    const sp = Math.hypot(body.vx, body.vy);
    if (sp > o.maxSpeed) { body.vx *= o.maxSpeed / sp; body.vy *= o.maxSpeed / sp; }
    body.x += body.vx * dt; body.y += body.vy * dt;
    body.speed = Math.hypot(body.vx, body.vy);
    return body;
  }
  function zombiePerceives(z, player, noise, opts) {
    const o = Object.assign({ night: false, flashlight: false, crouched: false }, opts || {});
    const d = dist(z, player);
    let vision = o.night ? 95 : 175;
    if (o.flashlight) vision *= 2.1;
    if (o.crouched) vision *= 0.55;
    if (player.speed > 170) vision *= 1.35;
    const facing = Math.abs(angDiff(Math.atan2(player.y - z.y, player.x - z.x), z.angle));
    const sees = d < vision && (facing < 1.25 || d < 42);
    const hears = !!(noise && noise.radius > 0 && Math.hypot(z.x - noise.x, z.y - noise.y) < noise.radius);
    return { sees, hears, distance: d, vision };
  }
  function noiseRadius(kind) { return { quiet: 0, walk: 55, run: 210, loot: 150, break: 330, melee: 260, shot: 1500, bike: 180, skate: 120 }[kind] || 0; }
  function headChance(attrs, weapon, downed, gun) {
    let p = gun ? 0.35 + (attrs.punteria || 1) * 0.05 : 0.20 + (attrs.fuerza || 1) * 0.035 + (weapon || 0) * 0.05;
    if (downed) p = 0.85;
    return clamp(p, 0.03, 0.92);
  }
  function makeInventory(capacity) { return { capacity: capacity || 10, items: [] }; }
  function invAdd(inv, item) { if (inv.items.length >= inv.capacity) return false; inv.items.push(item); return true; }
  function invCount(inv, item) { return inv.items.filter(i => i === item).length; }
  function invRemove(inv, item) { const i = inv.items.indexOf(item); if (i < 0) return false; inv.items.splice(i, 1); return true; }
  function canCraft(inv, recipe) { const copy = inv.items.slice(); for (const n of recipe.needs) { const i = copy.indexOf(n); if (i < 0) return false; copy.splice(i, 1); } return true; }
  function craft(inv, recipe) { if (!canCraft(inv, recipe)) return false; for (const n of recipe.needs) invRemove(inv, n); inv.items.push(recipe.gives); return true; }
  function districtAt(world, x, y) { let best = null; for (const d of world.districts) if (x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h) { if (!best || d.w * d.h < best.w * best.h) best = d; } return best; }
  function buildingAt(world, x, y) { return world.buildings.find(b => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) || null; }
  function doorPos(b) {
    if (b.doorSide === 0) return { x: b.x + b.w / 2, y: b.y };
    if (b.doorSide === 1) return { x: b.x + b.w, y: b.y + b.h / 2 };
    if (b.doorSide === 2) return { x: b.x + b.w / 2, y: b.y + b.h };
    return { x: b.x, y: b.y + b.h / 2 };
  }
  const api = { TAU, clamp, lerp, dist, angDiff, hashSeed, mulberry, WORLD, DISTRICTS, BUILDING_TYPES, ITEMS, RECIPES, generateWorld, stepBody, zombiePerceives, noiseRadius, headChance, makeInventory, invAdd, invCount, invRemove, canCraft, craft, districtAt, buildingAt, doorPos };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.QueVienenLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
