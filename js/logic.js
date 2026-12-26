// Lógica pura de «¡Que vienen!» — generación de ciudad y combate.
// Funciona en navegador (window.QueVienenLogic) y en Node (module.exports) para tests.
(function (global) {
  'use strict';
  const W = 36, H = 36;

  function hashSeed(str) {
    let h = 2166136261;
    str = String(str == null ? 'que-vienen' : str);
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function makeRng(seed) {
    let a = hashSeed(seed);
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const key = (x, y) => x + ',' + y;

  // Geografía fija en lo importante (diseño §4): río que parte la ciudad,
  // costa al sur, colinas/bosque al norte. Distritos por zonas.
  function riverX(y) { return Math.round(17 + Math.sin(y * 0.32) * 2.4); }
  const BRIDGE_Y = [7, 16, 25];
  function districtAt(x, y) {
    if (y >= 33) return 'costa';
    if (y <= 5) return 'bosque';
    if (x >= 27 && y >= 24) return 'puerto';
    if (x >= 28 && y >= 12 && y <= 19) return 'estacion';
    if (x >= 25 && y <= 11) return 'industrial';
    if (x <= 9 && y >= 12 && y <= 20) return 'sanitario';
    if (x >= 11 && x <= 24 && y >= 12 && y <= 23) return 'centro';
    return (y < 12 ? 'residencial-norte' : 'residencial-sur');
  }

  const TYPES_BY_DISTRICT = {
    'bosque': ['bosque', 'bosque', 'bosque', 'cabana', 'parque', 'lago'],
    'costa': ['playa', 'playa', 'costa', 'parque'],
    'puerto': ['puerto', 'almacen', 'calle', 'taller', 'playa'],
    'estacion': ['calle', 'almacen', 'oficina', 'calle', 'parque'],
    'industrial': ['taller', 'almacen', 'fabrica', 'calle', 'gasolinera'],
    'sanitario': ['clinica', 'casa', 'piso', 'parque', 'calle'],
    'centro': ['oficina', 'piso', 'tienda', 'restaurante', 'calle', 'hotel'],
    'residencial-norte': ['casa', 'casa', 'piso', 'parque', 'tienda', 'colegio'],
    'residencial-sur': ['casa', 'piso', 'piso', 'parque', 'tienda', 'iglesia']
  };

  // Lugares importantes: distrito fijo, posición exacta variable por semilla (§4).
  const LANDMARKS = [
    { type: 'hospital', district: 'sanitario', name: 'Hospital General', icon: '🏥' },
    { type: 'farmacia', district: 'sanitario', name: 'Farmacia', icon: '💊' },
    { type: 'farmacia', district: 'centro', name: 'Farmacia', icon: '💊' },
    { type: 'farmacia', district: 'residencial-sur', name: 'Farmacia', icon: '💊' },
    { type: 'armeria', district: 'centro', name: 'Armería', icon: '🔫' },
    { type: 'comisaria', district: 'centro', name: 'Comisaría', icon: '🚔' },
    { type: 'supermercado', district: 'residencial-norte', name: 'Supermercado', icon: '🛒' },
    { type: 'supermercado', district: 'residencial-sur', name: 'Supermercado', icon: '🛒' },
    { type: 'ferreteria', district: 'industrial', name: 'Ferretería', icon: '🔧' },
    { type: 'puerto', district: 'puerto', name: 'Puerto', icon: '⚓' },
    { type: 'faro', district: 'costa', name: 'Faro', icon: '🗼' },
    { type: 'estacion', district: 'estacion', name: 'Estación', icon: '🚂' },
    { type: 'iglesia', district: 'residencial-norte', name: 'Iglesia', icon: '⛪' },
    { type: 'colegio', district: 'residencial-sur', name: 'Colegio', icon: '🏫' },
    { type: 'gasolinera', district: 'industrial', name: 'Gasolinera', icon: '⛽' },
    { type: 'depuradora', district: 'bosque', name: 'Depuradora', icon: '💧' }
  ];

  const TILE_INFO = {
    casa: { name: 'Casa', icon: '🏠', zombies: [0, 3], loot: 'hogar' },
    piso: { name: 'Bloque de pisos', icon: '🏢', zombies: [1, 4], loot: 'hogar' },
    cabana: { name: 'Cabaña', icon: '🛖', zombies: [0, 1], loot: 'hogar' },
    inicio: { name: 'Piso abandonado', icon: '🏚️', zombies: [1, 2], loot: 'inicio' },
    tienda: { name: 'Tienda de barrio', icon: '🏪', zombies: [1, 3], loot: 'comida' },
    supermercado: { name: 'Supermercado', icon: '🛒', zombies: [3, 7], loot: 'comida' },
    farmacia: { name: 'Farmacia', icon: '💊', zombies: [2, 5], loot: 'medicina' },
    clinica: { name: 'Clínica', icon: '🩺', zombies: [2, 5], loot: 'medicina' },
    hospital: { name: 'Hospital', icon: '🏥', zombies: [6, 12], loot: 'medicina' },
    armeria: { name: 'Armería', icon: '🔫', zombies: [3, 6], loot: 'armas' },
    comisaria: { name: 'Comisaría', icon: '🚔', zombies: [3, 6], loot: 'armas' },
    ferreteria: { name: 'Ferretería', icon: '🔧', zombies: [2, 4], loot: 'herramientas' },
    taller: { name: 'Taller', icon: '🛠️', zombies: [1, 4], loot: 'herramientas' },
    almacen: { name: 'Almacén', icon: '📦', zombies: [1, 4], loot: 'materiales' },
    fabrica: { name: 'Fábrica', icon: '🏭', zombies: [2, 5], loot: 'materiales' },
    oficina: { name: 'Oficinas', icon: '🏙️', zombies: [2, 5], loot: 'oficina' },
    hotel: { name: 'Hotel', icon: '🏨', zombies: [3, 6], loot: 'hogar' },
    restaurante: { name: 'Restaurante', icon: '🍽️', zombies: [1, 4], loot: 'comida' },
    colegio: { name: 'Colegio', icon: '🏫', zombies: [2, 5], loot: 'oficina' },
    iglesia: { name: 'Iglesia', icon: '⛪', zombies: [0, 3], loot: 'hogar' },
    gasolinera: { name: 'Gasolinera', icon: '⛽', zombies: [1, 3], loot: 'materiales' },
    parque: { name: 'Parque', icon: '🌳', zombies: [0, 3], loot: 'naturaleza' },
    bosque: { name: 'Bosque', icon: '🌲', zombies: [0, 2], loot: 'naturaleza' },
    lago: { name: 'Lago', icon: '🦆', zombies: [0, 2], loot: 'naturaleza' },
    playa: { name: 'Playa', icon: '🏖️', zombies: [0, 2], loot: 'naturaleza' },
    costa: { name: 'Costa', icon: '🌊', zombies: [0, 2], loot: 'naturaleza' },
    puerto: { name: 'Puerto', icon: '⚓', zombies: [2, 5], loot: 'materiales' },
    faro: { name: 'Faro', icon: '🗼', zombies: [0, 2], loot: 'hogar' },
    estacion: { name: 'Estación', icon: '🚂', zombies: [3, 7], loot: 'oficina' },
    depuradora: { name: 'Depuradora', icon: '💧', zombies: [1, 3], loot: 'herramientas' },
    calle: { name: 'Calle', icon: '🛣️', zombies: [1, 4], loot: 'calle' },
    rio: { name: 'Río', icon: '〰️', zombies: [0, 0], loot: 'naturaleza', blocked: true },
    puente: { name: 'Puente', icon: '🌉', zombies: [1, 3], loot: 'calle' },
    mar: { name: 'Mar', icon: '🌊', zombies: [0, 0], loot: 'naturaleza', blocked: true }
  };

  function generateMap(seed) {
    const rng = makeRng(seed);
    const tiles = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const district = districtAt(x, y);
      let type;
      if (y >= 34) type = 'mar';
      else if (x === riverX(y) && y < 33) type = BRIDGE_Y.includes(y) ? 'puente' : 'rio';
      else {
        const pool = TYPES_BY_DISTRICT[district];
        type = pool[Math.floor(rng() * pool.length)];
        // Calles que continúan: si la vecina oeste es calle, a veces sigue (§4 coherencia).
        if (x > 0 && tiles[y * W + x - 1].type === 'calle' && rng() < 0.35 && type !== 'bosque') type = 'calle';
      }
      tiles.push({ x, y, district, type, landmark: null, seed: Math.floor(rng() * 1e9) });
    }
    const at = (x, y) => tiles[y * W + x];
    // Colocar lugares importantes dentro de su distrito, lejos del río/mar.
    for (const lm of LANDMARKS) {
      const candidates = tiles.filter(t => t.district === lm.district && !TILE_INFO[t.type].blocked && !t.landmark && t.type !== 'puente');
      if (!candidates.length) continue;
      const t = candidates[Math.floor(rng() * candidates.length)];
      t.type = lm.type; t.landmark = lm.name;
    }
    // Inicio: piso abandonado en residencial-norte, salida no trivial pero justa.
    const starts = tiles.filter(t => t.district === 'residencial-norte' && !TILE_INFO[t.type].blocked && !t.landmark);
    const start = starts[Math.floor(rng() * starts.length)];
    start.type = 'inicio'; start.landmark = 'Tu piso abandonado';
    return { seed: String(seed), w: W, h: H, tiles, start: { x: start.x, y: start.y },
      at, riverX, bridges: BRIDGE_Y.slice() };
  }

  // --- Combate: regla de la cabeza (diseño §6.1) ---
  function headChance(o) {
    o = o || {};
    if (o.stealth) return 1;
    if (o.down) return 0.85;
    let p;
    if (o.ranged) {
      p = o.pointBlank ? 0.70 : 0.35 + 0.05 * (o.punteria || 0);
      if (o.fastTarget || o.running) p -= 0.15;
    } else {
      p = 0.25 + 0.04 * Math.max(o.fuerza || 0, o.punteria || 0);
      p = Math.min(p, 0.60);
    }
    if (o.helmet) p -= 0.20;
    return clamp(p, 0.02, 0.95);
  }
  // Resuelve un impacto: devuelve {head, damage, down}
  function resolveHit(rng, o) {
    const head = rng() < headChance(o);
    const base = o.damage || 1;
    return { head, damage: head ? 999 : base, knock: !head && rng() < (o.knockChance != null ? o.knockChance : 0.35) };
  }

  const LOOT = {
    inicio: [['comida', '🍞 Pan duro'], ['bebida', '🧃 Zumo'], ['tela', '🧵 Tela'], ['madera', '🪵 Madera']],
    hogar: [['comida', '🥫 Lata'], ['bebida', '💧 Agua'], ['tela', '🧵 Tela'], ['madera', '🪵 Madera'], ['cuchillo', '🔪 Cuchillo']],
    comida: [['comida', '🥫 Lata'], ['comida', '🍫 Chocolate'], ['bebida', '🥤 Refresco'], ['bebida', '💧 Agua']],
    medicina: [['venda', '🩹 Venda'], ['antibiotico', '💊 Antibiótico'], ['venda', '🩹 Venda'], ['comida', '🍬 Caramelos']],
    armas: [['municion', '🧨 Munición'], ['palo', '🏏 Bate'], ['municion', '🧨 Munición']],
    herramientas: [['llave', '🔧 Llave inglesa'], ['clavos', '📌 Clavos'], ['cinta', '🩹 Cinta americana'], ['madera', '🪵 Madera']],
    materiales: [['madera', '🪵 Madera'], ['metal', '🔩 Metal'], ['cable', '🔌 Cable'], ['tela', '🧵 Tela']],
    oficina: [['comida', '🍪 Galletas'], ['bebida', '☕ Café frío'], ['tela', '🧵 Tela']],
    naturaleza: [['madera', '🪵 Palo largo'], ['comida', '🍎 Manzana'], ['bebida', '💧 Agua de manantial']],
    calle: [['comida', '🍫 Barrita'], ['metal', '🔩 Chatarra'], ['tela', '🧵 Trapo']]
  };
  // Botín escaso: normalmente 1 objeto, a veces 2. Encontrar algo importa.
  function lootFor(rng, category) {
    const pool = LOOT[category] || LOOT.hogar;
    const n = rng() < 0.28 ? 2 : 1;
    const out = [];
    for (let i = 0; i < n; i++) out.push(pool[Math.floor(rng() * pool.length)]);
    return out;
  }

  // --- Física por plataformas (pura, testeable) ---
  // Coordenadas mundo, y hacia abajo (suelo planta 0 = 0, planta 1 = -92…).
  // platforms: [{x1,x2,y,...}]  stairs: [{x1,y1,x2,y2,...}] (x1/y1 abajo, x2/y2 arriba)
  // Devuelve la superficie alcanzable más alta en x que no esté más de
  // maxStep por encima de los pies (y): {y, kind:'platform'|'stair', ref} o null.
  // Así, bajo una plataforma alta no te pegas a ella, y por una escalera la
  // superficie interpola la pendiente (subir y bajar caminando).
  function groundSurface(platforms, stairs, x, y, maxStep) {
    const limit = y - (maxStep || 0);
    let best = null;
    for (const p of platforms || []) {
      if (x < Math.min(p.x1, p.x2) || x > Math.max(p.x1, p.x2)) continue;
      if (p.y < limit) continue;
      if (!best || p.y < best.y) best = { y: p.y, kind: 'platform', ref: p };
    }
    for (const s of stairs || []) {
      const lo = Math.min(s.x1, s.x2), hi = Math.max(s.x1, s.x2);
      if (x < lo || x > hi || hi === lo) continue;
      const sy = s.y1 + (s.y2 - s.y1) * ((x - s.x1) / (s.x2 - s.x1));
      if (sy < limit) continue;
      if (!best || sy < best.y) best = { y: sy, kind: 'stair', ref: s };
    }
    return best;
  }

  const api = { W, H, hashSeed, makeRng, clamp, key, riverX, BRIDGE_Y, districtAt,
    TYPES_BY_DISTRICT, LANDMARKS, TILE_INFO, generateMap, headChance, resolveHit, LOOT, lootFor,
    groundSurface };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.QueVienenLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
