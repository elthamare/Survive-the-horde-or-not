// ¡Que vienen! — lógica pura (navegador y Node): mundo amplio, interiores reales,
// muros sólidos, puertas abatibles, movimiento libre con giro costoso, visión con
// oclusión real, sentidos, clima y objetivos.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function angDiff(a, b) { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }
  function hashSeed(str) { let h = 2166136261; const s = String(str); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function mulberry(seed) { let a = seed >>> 0; return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // Escala deliberadamente amplia: cruzar una calle ancha es exponerse de verdad.
  const WORLD = { w: 7600, h: 5500 };
  const WALL = 16;
  // Entorno apagado a propósito: lo interactuable (muros, puertas, loot, coches)
  // se dibuja saturado y con borde fuerte para que resalte sobre este fondo.
  const DISTRICTS = [
    { id: 'centro', name: 'Centro', x: 3050, y: 1800, w: 1600, h: 1250, color: '#8d8474' },
    { id: 'residencial', name: 'Residencial', x: 1350, y: 1500, w: 1700, h: 1550, color: '#85907a' },
    { id: 'sanitario', name: 'Sanitario', x: 4600, y: 1350, w: 1250, h: 1100, color: '#8b979a' },
    { id: 'industrial', name: 'Industrial', x: 4800, y: 2550, w: 1550, h: 1250, color: '#83776c' },
    { id: 'puerto', name: 'Puerto', x: 2950, y: 3850, w: 2200, h: 950, color: '#758a90' },
    { id: 'estacion', name: 'Estación', x: 1200, y: 3200, w: 1550, h: 950, color: '#867a80' },
    { id: 'bosque', name: 'Bosque y colinas', x: 350, y: 200, w: 6900, h: 1250, color: '#61755c' },
    { id: 'granjas', name: 'Granjas', x: 350, y: 1350, w: 1100, h: 2650, color: '#939a78' },
    { id: 'costa', name: 'Costa', x: 350, y: 4750, w: 6900, h: 550, color: '#c4b896' },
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

  function roomNames(type) {
    const map = {
      casa: ['salón', 'cocina', 'dormitorio', 'baño'], piso: ['salón', 'dormitorio', 'cocina', 'baño'],
      cabana: ['salón', 'dormitorio', 'cocina', 'baño'], granja: ['cocina', 'salón', 'dormitorio', 'despensa'],
      refugio: ['sala común', 'dormitorio', 'cocina', 'baño'], farmacia: ['tienda', 'almacén', 'oficina', 'baño'],
      hospital: ['urgencias', 'consultas', 'farmacia interna', 'descanso'], armeria: ['tienda', 'armero', 'oficina', 'almacén'],
      comisaria: ['recepción', 'oficinas', 'calabozos', 'almacén'], supermercado: ['pasillos', 'cajas', 'almacén', 'oficina'],
      ferreteria: ['tienda', 'almacén', 'taller', 'oficina'], taller: ['taller', 'oficina', 'almacén', 'baño'],
      almacen: ['almacén', 'carga', 'oficina', 'almacén'], oficina: ['oficinas', 'despacho', 'archivo', 'baño'],
      iglesia: ['nave', 'sacristía', 'coro', 'almacén'], cueva: ['entrada', 'fondo', 'galería', 'fondo'],
    };
    return map[type] || ['habitación', 'cocina', 'dormitorio', 'baño'];
  }
  const FURNITURE_SIZE = {
    sofa: [118, 52], mesa: [92, 62], silla: [38, 38], cama: [104, 64], armario: [104, 42], mesilla: [42, 38],
    encimera: [132, 46], nevera: [52, 52], fogones: [62, 48], banera: [112, 54], inodoro: [42, 52], lavabo: [58, 42],
    estanteria: [126, 38], mostrador: [132, 48], escritorio: [104, 54], cajas: [82, 62], banco: [132, 38], altar: [104, 52],
    camilla: [112, 52], archivador: [72, 42], roca: [76, 58], hoguera: [62, 62], despensa: [104, 42],
  };
  function furnitureKinds(room, type) {
    if (type === 'cueva') return ['roca', 'hoguera', 'cajas', 'roca'];
    if (/salón|sala común|recepción/.test(room)) return ['sofa', 'mesa', 'silla', 'estanteria', 'armario'];
    if (/cocina|despensa/.test(room)) return ['encimera', 'nevera', 'fogones', 'mesa', 'despensa'];
    if (/dormitorio|descanso/.test(room)) return ['cama', 'armario', 'mesilla', 'cama', 'silla'];
    if (/baño/.test(room)) return ['banera', 'inodoro', 'lavabo'];
    if (/tienda|pasillos|farmacia interna/.test(room)) return ['estanteria', 'estanteria', 'mostrador', 'cajas'];
    if (/almacén|carga|armero|archivo|calabozos/.test(room)) return ['cajas', 'estanteria', 'cajas', 'archivador'];
    if (/oficina|despacho|consultas/.test(room)) return ['escritorio', 'silla', 'archivador', 'estanteria'];
    if (/urgencias/.test(room)) return ['camilla', 'camilla', 'mostrador', 'estanteria'];
    if (/nave|coro/.test(room)) return ['banco', 'banco', 'altar', 'banco'];
    if (/taller/.test(room)) return ['mesa', 'cajas', 'estanteria', 'armario'];
    return ['mesa', 'silla', 'armario', 'cajas'];
  }
  function rectsOverlap(a, b, pad) {
    const p = pad || 0;
    return a.x - p < b.x + b.w && a.x + a.w + p > b.x && a.y - p < b.y + b.h && a.y + a.h + p > b.y;
  }
  function makeLayout(b, rnd) {
    const leaves = [], partitions = [];
    const depth = b.w * b.h > 46000 ? 2 : 1;
    (function split(rect, d) {
      if (d <= 0 || (rect.w < 228 && rect.h < 208)) { leaves.push(rect); return; }
      const vertical = rect.w >= rect.h;
      const ratio = 0.43 + rnd() * 0.16;
      if (vertical) {
        const x = rect.x + rect.w * ratio;
        if (x - rect.x < 104 || rect.x + rect.w - x < 104) { leaves.push(rect); return; }
        partitions.push({ orientation: 'v', x, y1: rect.y, y2: rect.y + rect.h, door: { cx: x, cy: rect.y + rect.h * (0.3 + rnd() * 0.4) } });
        split({ x: rect.x, y: rect.y, w: x - rect.x, h: rect.h }, d - 1);
        split({ x, y: rect.y, w: rect.x + rect.w - x, h: rect.h }, d - 1);
      } else {
        const y = rect.y + rect.h * ratio;
        if (y - rect.y < 96 || rect.y + rect.h - y < 96) { leaves.push(rect); return; }
        partitions.push({ orientation: 'h', y, x1: rect.x, x2: rect.x + rect.w, door: { cx: rect.x + rect.w * (0.3 + rnd() * 0.4), cy: y } });
        split({ x: rect.x, y: rect.y, w: rect.w, h: y - rect.y }, d - 1);
        split({ x: rect.x, y, w: rect.w, h: rect.y + rect.h - y }, d - 1);
      }
    })({ x: b.x, y: b.y, w: b.w, h: b.h }, depth);
    leaves.sort((a, c) => (a.y - c.y) || (a.x - c.x));
    const names = roomNames(b.type);
    const rooms = leaves.map((r, i) => ({ name: names[i % names.length], x: r.x, y: r.y, w: r.w, h: r.h }));

    const openings = [];
    let oid = 0;
    function sidePoint(side, t) {
      if (side === 0) return { cx: b.x + b.w * t, cy: b.y };
      if (side === 1) return { cx: b.x + b.w, cy: b.y + b.h * t };
      if (side === 2) return { cx: b.x + b.w * t, cy: b.y + b.h };
      return { cx: b.x, cy: b.y + b.h * t };
    }
    function addOpening(kind, side, cx, cy, width) {
      const horizontal = side === 0 || side === 2 || side === 'h';
      const o = { id: b.id + '-o' + (oid++), building: b.id, kind, side, cx, cy, width,
        x: horizontal ? cx - width / 2 : cx - 18, y: horizontal ? cy - 18 : cy - width / 2,
        w: horizontal ? width : 36, h: horizontal ? 36 : width };
      openings.push(o); return o;
    }
    const doorT = 0.34 + rnd() * 0.32;
    const dp = sidePoint(b.doorSide, doorT);
    const door = addOpening('door', b.doorSide, dp.cx, dp.cy, 66);
    if (b.type !== 'cueva') {
      for (let side = 0; side < 4; side++) {
        const len = side % 2 === 0 ? b.w : b.h;
        let count = len > 430 ? 2 : 1;
        if (b.type === 'almacen' || b.type === 'taller') count = len > 380 ? 1 : 0;
        for (let i = 0; i < count; i++) {
          const t = count === 1 ? 0.3 + rnd() * 0.4 : (i === 0 ? 0.24 + rnd() * 0.12 : 0.66 + rnd() * 0.12);
          if (side === b.doorSide && Math.abs(t - doorT) < 0.3) continue;
          const p = sidePoint(side, t);
          addOpening('window', side, p.cx, p.cy, b.type === 'iglesia' ? 48 : 56);
        }
      }
    }
    for (const p of partitions) addOpening('internal', p.orientation, p.door.cx, p.door.cy, 64);

    const walls = [];
    for (let side = 0; side < 4; side++) {
      const len = side % 2 === 0 ? b.w : b.h;
      const gaps = openings.filter(o => o.side === side && o.kind !== 'internal').map(o => {
        const c = side % 2 === 0 ? o.cx - b.x : o.cy - b.y;
        return [c - o.width / 2, c + o.width / 2];
      }).sort((a, c) => a[0] - c[0]);
      let cursor = 0;
      const segments = [];
      for (const gap of gaps) { if (gap[0] > cursor) segments.push([cursor, gap[0]]); cursor = Math.max(cursor, gap[1]); }
      if (cursor < len) segments.push([cursor, len]);
      for (const [a, c] of segments) {
        if (c - a < 4) continue;
        if (side === 0) walls.push({ x: b.x + a, y: b.y - WALL / 2, w: c - a, h: WALL, kind: 'exterior' });
        if (side === 2) walls.push({ x: b.x + a, y: b.y + b.h - WALL / 2, w: c - a, h: WALL, kind: 'exterior' });
        if (side === 3) walls.push({ x: b.x - WALL / 2, y: b.y + a, w: WALL, h: c - a, kind: 'exterior' });
        if (side === 1) walls.push({ x: b.x + b.w - WALL / 2, y: b.y + a, w: WALL, h: c - a, kind: 'exterior' });
      }
    }
    for (const p of partitions) {
      if (p.orientation === 'v') {
        const a = p.y1, c = p.door.cy - 32, d = p.door.cy + 32, e = p.y2;
        if (c > a) walls.push({ x: p.x - WALL / 2, y: a, w: WALL, h: c - a, kind: 'interior' });
        if (e > d) walls.push({ x: p.x - WALL / 2, y: d, w: WALL, h: e - d, kind: 'interior' });
      } else {
        const a = p.x1, c = p.door.cx - 32, d = p.door.cx + 32, e = p.x2;
        if (c > a) walls.push({ x: a, y: p.y - WALL / 2, w: c - a, h: WALL, kind: 'interior' });
        if (e > d) walls.push({ x: d, y: p.y - WALL / 2, w: e - d, h: WALL, kind: 'interior' });
      }
    }

    const furniture = [];
    for (const room of rooms) {
      const kinds = furnitureKinds(room.name, b.type);
      const wanted = clamp(Math.round(room.w * room.h / 19000), 2, 5);
      let placed = 0;
      for (let attempt = 0; attempt < 150 && placed < wanted; attempt++) {
        const kind = kinds[(placed + attempt) % kinds.length];
        const size = FURNITURE_SIZE[kind] || [70, 46];
        const side = Math.floor(rnd() * 4);
        const swap = side === 1 || side === 3;
        const w = Math.min((swap ? size[1] : size[0]) * 0.78, room.w - 40);
        const h = Math.min((swap ? size[0] : size[1]) * 0.78, room.h - 40);
        if (w < 28 || h < 24) continue;
        let x, y;
        if (side === 0) { x = room.x + 20 + rnd() * Math.max(1, room.w - w - 40); y = room.y + 20; }
        else if (side === 2) { x = room.x + 20 + rnd() * Math.max(1, room.w - w - 40); y = room.y + room.h - h - 20; }
        else if (side === 3) { x = room.x + 20; y = room.y + 20 + rnd() * Math.max(1, room.h - h - 40); }
        else { x = room.x + room.w - w - 20; y = room.y + 20 + rnd() * Math.max(1, room.h - h - 40); }
        const rect = { kind, x, y, w, h, room: room.name, solid: true };
        if (furniture.some(f => rectsOverlap(rect, f, 4))) continue;
        if (openings.some(o => rectsOverlap(rect, o, 8))) continue;
        furniture.push(rect); placed++;
      }
    }
    return { rooms, walls, openings, furniture, doorId: door.id };
  }

  function pointInRect(x, y, r, pad) { const p = pad || 0; return x >= r.x - p && x <= r.x + r.w + p && y >= r.y - p && y <= r.y + r.h + p; }
  function lootPoint(b, rnd) {
    for (let i = 0; i < 90; i++) {
      const room = b.layout.rooms[Math.floor(rnd() * b.layout.rooms.length)];
      const x = room.x + 42 + rnd() * Math.max(10, room.w - 84);
      const y = room.y + 42 + rnd() * Math.max(10, room.h - 84);
      if (b.layout.walls.some(w => pointInRect(x, y, w, 26))) continue;
      if (b.layout.furniture.some(f => pointInRect(x, y, f, 24))) continue;
      if (b.layout.openings.some(o => Math.hypot(x - o.cx, y - o.cy) < 54)) continue;
      return { x, y, room: room.name };
    }
    const room = b.layout.rooms[0];
    return { x: room.x + room.w / 2, y: room.y + room.h / 2, room: room.name };
  }

  function generateWorld(seedStr) {
    const seed = hashSeed(seedStr || 'que-vienen'); const rnd = mulberry(seed);
    const roads = [];
    for (let x = 1450; x <= 6250; x += 800) roads.push({ x, y: 1200, w: 118, h: 3700, vertical: true });
    for (let y = 1450; y <= 4650; y += 800) roads.push({ x: 1050, y, w: 5500, h: 118, vertical: false });
    roads.push({ x: 350, y: 900, w: 6900, h: 68, vertical: false, rural: true });
    roads.push({ x: 900, y: 900, w: 68, h: 3300, vertical: true, rural: true });
    const river = { x: 6600, y: 0, w: 280, h: WORLD.h };
    const bridges = [{ x: 6500, y: 1900, w: 480, h: 128 }, { x: 6500, y: 3900, w: 480, h: 128 }];
    const buildings = [], loot = [], trees = [], cars = [], lamps = [], puddles = [];
    let bid = 0, lid = 0;
    function addBuilding(type, x, y, w, h, district) {
      const t = BUILDING_TYPES[type];
      const b = { id: 'b' + (bid++), type, label: t.label, x, y, w, h, district,
        doorSide: Math.floor(rnd() * 4), beds: t.beds || 0, important: !!t.important,
        hue: Math.floor(rnd() * 360), seed: rnd(), lit: false };
      b.layout = makeLayout(b, rnd);
      buildings.push(b);
      const pool = t.loot.slice();
      const n = type === 'hospital' ? 3 : (rnd() < 0.72 ? 1 : 2);
      for (let i = 0; i < n && pool.length; i++) {
        const item = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
        const p = lootPoint(b, rnd);
        loot.push({ id: 'l' + (lid++), item, x: p.x, y: p.y, building: b.id, room: p.room });
      }
      return b;
    }
    function overlaps(x, y, w, h, pad) {
      if (x < 220 || y < 180 || x + w > WORLD.w - 220 || y + h > WORLD.h - 180) return true;
      if (x + w > river.x - 50 && x < river.x + river.w + 50) return true;
      for (const r of roads) if (x - pad < r.x + r.w && x + w + pad > r.x && y - pad < r.y + r.h && y + h + pad > r.y) return true;
      for (const b of buildings) if (x - pad < b.x + b.w && x + w + pad > b.x && y - pad < b.y + b.h && y + h + pad > b.y) return true;
      return false;
    }
    function place(type, district, w, h) {
      // Candidatos pegados a manzanas y a edificios ya puestos: casas grandes,
      // calles anchas y aun así una ciudad densa, sin huecos imposibles.
      const xs = new Set([district.x + 36, district.x + district.w - w - 36]);
      const ys = new Set([district.y + 36, district.y + district.h - h - 36]);
      for (const r of roads) {
        if (r.vertical) { xs.add(r.x - w - 36); xs.add(r.x + r.w + 36); }
        else { ys.add(r.y - h - 36); ys.add(r.y + r.h + 36); }
      }
      for (const b of buildings) { xs.add(b.x - w - 34); xs.add(b.x + b.w + 34); ys.add(b.y - h - 34); ys.add(b.y + b.h + 34); }
      const candX = [...xs].filter(x => x >= district.x - 50 && x <= district.x + district.w - w + 50);
      const candY = [...ys].filter(y => y >= district.y - 50 && y <= district.y + district.h - h + 50);
      const combos = [];
      for (const x of candX) for (const y of candY) combos.push([x, y]);
      for (let i = combos.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [combos[i], combos[j]] = [combos[j], combos[i]]; }
      for (let i = 0; i < Math.min(combos.length, 2200); i++) {
        const x = combos[i][0] + (rnd() - 0.5) * 22;
        const y = combos[i][1] + (rnd() - 0.5) * 22;
        if (!overlaps(x, y, w, h, 12)) return addBuilding(type, x, y, w, h, district.id);
      }
      for (let tries = 0; tries < 500; tries++) {
        const x = district.x + 36 + rnd() * Math.max(50, district.w - w - 72);
        const y = district.y + 36 + rnd() * Math.max(50, district.h - h - 72);
        if (!overlaps(x, y, w, h, 12)) return addBuilding(type, x, y, w, h, district.id);
      }
      return null;
    }
    const D = id => DISTRICTS.find(d => d.id === id);
    const hospital = place('hospital', D('sanitario'), 560, 400);
    place('farmacia', D('sanitario'), 340, 260); place('farmacia', D('centro'), 340, 260); place('farmacia', D('residencial'), 340, 260);
    place('armeria', D('centro'), 360, 280); place('comisaria', D('centro'), 430, 330);
    place('supermercado', D('residencial'), 560, 400); place('supermercado', D('centro'), 560, 400);
    place('ferreteria', D('industrial'), 410, 320); place('iglesia', D('residencial'), 430, 540);
    const refugio1 = place('refugio', D('residencial'), 470, 360);
    const refugio2 = place('refugio', D('bosque'), 430, 340);
    const startHome = place('piso', D('residencial'), 360, 290) || buildings[0];
    const escapes = [
      { id: 'helicoptero', label: '🚁 Helicóptero (hospital)', x: hospital ? hospital.x + hospital.w / 2 : 5200, y: hospital ? hospital.y + 70 : 1550, part: 'bateria', specialist: 'Piloto Sara' },
      { id: 'barco', label: '⛵ Barco (puerto)', x: 4800 + rnd() * 700, y: 4920, part: 'helice', specialist: 'Capitán Iker' },
      { id: 'tren', label: '🚂 Tren (estación)', x: 1750 + rnd() * 700, y: 3650, part: 'valvula', specialist: 'Maquinista Bruno' },
      { id: 'globo', label: '🎈 Globo (campo de fiestas)', x: 1250 + rnd() * 900, y: 760, part: 'lona', specialist: 'Vera' },
    ];
    const fill = [
      ['centro', ['oficina', 'piso', 'piso', 'casa'], 36], ['residencial', ['casa', 'casa', 'piso', 'casa'], 44],
      ['sanitario', ['piso', 'oficina', 'casa'], 16], ['industrial', ['taller', 'almacen', 'almacen'], 22],
      ['puerto', ['almacen', 'taller', 'casa'], 16], ['estacion', ['almacen', 'piso', 'casa'], 16],
      ['bosque', ['cabana', 'cabana', 'cueva'], 12], ['granjas', ['granja', 'cabana', 'casa'], 14],
    ];
    for (const [did, types, count] of fill) for (let i = 0; i < count; i++) {
      const type = types[Math.floor(rnd() * types.length)];
      const big = type === 'almacen' || type === 'taller';
      place(type, D(did), big ? 405 : 242 + rnd() * 98, big ? 312 : 208 + rnd() * 82);
    }
    // Piezas de escape dentro de edificios coherentes, no flotando en la calle.
    const partHosts = [['bateria', ['taller', 'almacen']], ['helice', ['almacen', 'taller']], ['valvula', ['taller', 'ferreteria']], ['lona', ['almacen', 'casa']]];
    for (const [item, types] of partHosts) {
      const hosts = buildings.filter(b => types.includes(b.type));
      const host = hosts[Math.floor(rnd() * hosts.length)] || buildings[0];
      const p = lootPoint(host, rnd);
      loot.push({ id: 'l' + (lid++), item, x: p.x, y: p.y, building: host.id, room: p.room });
    }
    // La luz inicial: un refugio a una distancia que obliga a salir y cruzar calles.
    const start = { x: startHome.x + startHome.w / 2, y: startHome.y + startHome.h / 2, building: startHome.id };
    const refuges = [refugio1, refugio2].filter(Boolean);
    const litDistance = b => Math.hypot(b.x + b.w / 2 - start.x, b.y + b.h / 2 - start.y);
    let litBuilding = refuges.filter(b => litDistance(b) >= 800 && litDistance(b) <= 2150)
      .sort((a, b) => Math.abs(litDistance(a) - 1450) - Math.abs(litDistance(b) - 1450))[0];
    if (!litBuilding) {
      const candidates = buildings.filter(b => b.id !== startHome.id && ['casa', 'piso', 'refugio', 'cabana'].includes(b.type))
        .sort((a, b) => Math.abs(litDistance(a) - 1450) - Math.abs(litDistance(b) - 1450));
      litBuilding = candidates[0] || refuges[0] || buildings[1];
    }
    if (litBuilding) litBuilding.lit = true;

    for (let i = 0; i < 1250; i++) {
      const inForest = rnd() < 0.62;
      const x = inForest ? 260 + rnd() * 6800 : 320 + rnd() * 6250;
      const y = inForest ? 180 + rnd() * 1120 : 1300 + rnd() * 3500;
      if (x > river.x - 60) continue;
      let bad = false;
      for (const r of roads) if (x > r.x - 34 && x < r.x + r.w + 34 && y > r.y - 34 && y < r.y + r.h + 34) { bad = true; break; }
      if (!bad) for (const b of buildings) if (x > b.x - 42 && x < b.x + b.w + 42 && y > b.y - 42 && y < b.y + b.h + 42) { bad = true; break; }
      if (!bad) trees.push({ x, y, r: 34 + rnd() * 42, s: rnd() });
    }
    for (const road of roads) {
      const len = road.vertical ? road.h : road.w;
      for (let d = 180; d < len; d += 560) {
        const side = (Math.floor(d / 560) % 2) ? -18 : road.w + 18;
        lamps.push(road.vertical ? { x: road.x + side, y: road.y + d } : { x: road.x + d, y: road.y + side });
      }
      for (let i = 0; i < len / 420; i++) {
        puddles.push(road.vertical
          ? { x: road.x + 18 + rnd() * (road.w - 36), y: road.y + rnd() * road.h, rx: 26 + rnd() * 42, ry: 10 + rnd() * 18 }
          : { x: road.x + rnd() * road.w, y: road.y + 18 + rnd() * (road.h - 36), rx: 34 + rnd() * 54, ry: 10 + rnd() * 18 });
      }
    }
    for (let i = 0; i < 96; i++) {
      const road = roads[Math.floor(rnd() * Math.min(roads.length, 12))];
      const lane = rnd() < 0.5 ? 30 : road.w - 30;
      const x = road.vertical ? road.x + lane : road.x + 90 + rnd() * (road.w - 180);
      const y = road.vertical ? road.y + 90 + rnd() * (road.h - 180) : road.y + lane;
      cars.push({ x, y, angle: road.vertical ? Math.PI / 2 : 0, hue: Math.floor(rnd() * 360),
        kind: rnd() < 0.25 ? 'furgoneta' : 'coche', s: rnd() });
      if (rnd() < 0.3) loot.push({ id: 'l' + (lid++), item: ['comida', 'bebida', 'cinta', 'metal'][Math.floor(rnd() * 4)],
        x: x + (road.vertical ? 58 : 0), y: y + (road.vertical ? 0 : 58), building: null });
    }
    const bikes = [];
    for (let i = 0; i < 10; i++) {
      const road = roads[Math.floor(rnd() * 12)];
      bikes.push({ id: 'bike' + i, kind: i < 7 ? 'bicicleta' : 'patines',
        x: road.vertical ? road.x - 28 : road.x + rnd() * road.w,
        y: road.vertical ? road.y + rnd() * road.h : road.y - 28, angle: rnd() * TAU });
    }
    const hordes = [];
    for (let i = 0; i < 9; i++) hordes.push({ x: 800 + rnd() * 5600, y: 650 + rnd() * 4100,
      size: 12 + Math.floor(rnd() * 70), angle: rnd() * TAU, interest: 0, tx: 0, ty: 0 });
    return { seed: seedStr, districts: DISTRICTS, roads, river, bridges, buildings, loot, trees, cars, lamps, puddles,
      bikes, hordes, escapes, start, refuges: refuges.map(b => b.id), litBuilding: litBuilding ? litBuilding.id : null };
  }

  function stepBody(body, input, dt, opts) {
    // Movimiento libre, giro costoso: el desplazamiento responde al instante al
    // mando (aceleración/frenada ágiles hacia la velocidad deseada), pero el
    // cuerpo tarda en encarar la nueva dirección. Girar cuesta más cuanto más
    // rápido vas (andando se gira mejor que corriendo) y moverte de espaldas o
    // de lado a tu orientación es más lento hasta que terminas de girar: el
    // radio de giro se nota sin que el personaje parezca un barco.
    const o = Object.assign({ maxSpeed: 150, accel: 900, brake: 1100, turnRate: 2.6,
      alignFloor: 0.52, turnRefSpeed: 170 }, opts || {});
    const speed = Math.hypot(body.vx, body.vy);
    let desiredVx = 0, desiredVy = 0;
    if (input && (input.x || input.y)) {
      const mag = Math.min(1, Math.hypot(input.x, input.y));
      const desired = Math.atan2(input.y, input.x);
      const diff = angDiff(desired, body.angle);
      // Giro de orientación: lento, y más lento a velocidad (correr/bici).
      const speedFactor = clamp(o.turnRefSpeed / Math.max(speed, o.turnRefSpeed), 0.42, 1);
      const turn = o.turnRate * speedFactor * dt;
      body.angle += clamp(diff, -turn, turn);
      // Desplazamiento: inmediato hacia el mando, con techo según alineación
      // cuerpo-dirección (de frente 100 %, de lado ~76 %, de espaldas alignFloor).
      const align = o.alignFloor + (1 - o.alignFloor) * (Math.cos(diff) + 1) / 2;
      const target = o.maxSpeed * mag * align;
      desiredVx = Math.cos(desired) * target;
      desiredVy = Math.sin(desired) * target;
    }
    const dvx = desiredVx - body.vx, dvy = desiredVy - body.vy;
    const dv = Math.hypot(dvx, dvy);
    const rate = (input && (input.x || input.y)) ? o.accel : o.brake;
    if (dv > 0.001) {
      const step = Math.min(dv, rate * dt);
      body.vx += dvx / dv * step; body.vy += dvy / dv * step;
    }
    body.x += body.vx * dt; body.y += body.vy * dt;
    body.speed = Math.hypot(body.vx, body.vy);
    return body;
  }

  // --- Puertas abatibles -------------------------------------------------
  // Todas las puertas (exteriores e interiores) están CERRADAS por defecto.
  // Al pasar las empujas: la hoja se abre en el sentido de tu paso, oscila y
  // se cierra suave tras ti. Atrancar (solo exterior, con E) la convierte en
  // barrera que los zombis golpean; rota, deja de proteger y de tapar la vista.
  // Estado por hueco: { angle, vel, barricaded, broken, hp }. angle 0 = cerrada
  // en el plano del muro; el signo dice hacia qué lado se ha abierto.
  const DOOR_MAX_ANGLE = 1.92;
  function makeDoorState() { return { angle: 0, vel: 0, barricaded: false, broken: false, hp: 100 }; }
  function doorState(doors, buildingId) {
    // Compatibilidad con guardados antiguos { edificioId: {state,hp} }:
    // 'closed' era atrancada, 'broken' rota, 'open' puerta normal (ahora abatible).
    const raw = doors && doors[buildingId];
    if (!raw) return { state: 'swing', hp: 100, barricaded: false, broken: false, angle: 0 };
    if (typeof raw === 'string') {
      return { state: raw === 'closed' ? 'barricaded' : raw, hp: raw === 'broken' ? 0 : 100,
        barricaded: raw === 'closed', broken: raw === 'broken', angle: 0 };
    }
    if (raw.barricaded != null || raw.angle != null) {
      return { state: raw.broken ? 'broken' : raw.barricaded ? 'barricaded' : 'swing',
        hp: raw.hp == null ? 100 : raw.hp, barricaded: !!raw.barricaded,
        broken: !!raw.broken, angle: raw.angle || 0 };
    }
    const st = raw.state || 'swing';
    return { state: st === 'closed' ? 'barricaded' : st === 'open' ? 'swing' : st,
      hp: raw.hp == null ? 100 : raw.hp, barricaded: st === 'closed',
      broken: st === 'broken', angle: 0 };
  }
  function doorStateFor(opening, doors) {
    if (!opening) return makeDoorState();
    const raw = doors && (doors[opening.id] != null ? doors[opening.id] : doors[opening.building]);
    if (!raw) return makeDoorState();
    if (typeof raw === 'object' && (raw.angle != null || raw.barricaded != null || raw.broken != null)) {
      return { angle: raw.angle || 0, vel: raw.vel || 0, barricaded: !!raw.barricaded,
        broken: !!raw.broken, hp: raw.hp == null ? 100 : raw.hp };
    }
    const legacy = doorState(doors, opening.building);
    return { angle: 0, vel: 0, barricaded: legacy.barricaded && opening.kind === 'door',
      broken: legacy.broken && opening.kind === 'door', hp: legacy.hp };
  }
  function isDoorKind(opening) { return opening && (opening.kind === 'door' || opening.kind === 'internal'); }
  // Geometría de la hoja: bisagra en un jambaje, hoja a lo largo del muro al cerrar.
  function doorGeometry(opening) {
    const horizontal = opening.side === 0 || opening.side === 2 || opening.side === 'h';
    const half = opening.width / 2;
    const hinge = horizontal ? { x: opening.cx - half, y: opening.cy } : { x: opening.cx, y: opening.cy - half };
    const closedAngle = horizontal ? 0 : Math.PI / 2;
    return { horizontal, hinge, closedAngle, width: opening.width,
      normal: horizontal ? { x: 0, y: 1 } : { x: 1, y: 0 } };
  }
  function leafSegment(opening, state) {
    const g = doorGeometry(opening);
    const a = g.closedAngle + (state ? state.angle || 0 : 0);
    return { x1: g.hinge.x, y1: g.hinge.y,
      x2: g.hinge.x + Math.cos(a) * g.width, y2: g.hinge.y + Math.sin(a) * g.width };
  }
  // Empuje de un cuerpo que atraviesa: la hoja se abre hacia el lado al que vas.
  // Devuelve { side, strength } o null si no está empujando esta puerta.
  function doorPush(opening, e) {
    if (!isDoorKind(opening) || !e) return null;
    const g = doorGeometry(opening);
    const dx = e.x - opening.cx, dy = e.y - opening.cy;
    const along = g.horizontal ? dx : dy;      // a lo largo del muro
    const across = g.horizontal ? dy : dx;     // a través del muro
    if (Math.abs(along) > opening.width / 2 + (e.r || 17) * 0.6) return null;
    if (Math.abs(across) > 46) return null;
    const vAcross = g.horizontal ? e.vy : e.vx;
    const speed = Math.hypot(e.vx, e.vy);
    if (speed < 14) {
      // Quieto en el hueco: la hoja se apoya contra ti, no se cierra encima.
      return Math.abs(across) < 30 ? { side: across >= 0 ? 1 : -1, strength: 0.35, hold: true } : null;
    }
    if (Math.abs(vAcross) < speed * 0.28) return null; // se mueve paralelo al muro
    // Signo del ángulo que lleva la hoja al lado destino: para muro horizontal
    // (bisagra a la izquierda) ángulo positivo abre hacia +y; para muro vertical
    // (bisagra arriba) ángulo positivo abre hacia -x. Se comprueba con la hoja.
    const destSide = vAcross > 0 ? 1 : -1;
    const probe = leafSegment(opening, { angle: 0.9 });
    const midAcross = g.horizontal ? (probe.y1 + probe.y2) / 2 - opening.cy
      : (probe.x1 + probe.x2) / 2 - opening.cx;
    const side = (midAcross >= 0 ? 1 : -1) === destSide ? 1 : -1;
    return { side, strength: clamp(speed / 150, 0.45, 1.7) };
  }
  function stepDoor(state, push, dt) {
    if (state.broken) { state.angle = 0; state.vel = 0; return state; }
    if (state.barricaded) { state.angle = 0; state.vel = 0; return state; }
    // Muelle de cierre suave con vaivén amortiguado; el empuje vence al muelle.
    let accel = -state.angle * 7.5 - state.vel * 2.6;
    if (push) {
      const target = push.side * DOOR_MAX_ANGLE;
      accel += (target - state.angle) * 26 * push.strength;
    }
    state.vel += accel * dt;
    state.angle += state.vel * dt;
    if (state.angle > DOOR_MAX_ANGLE) { state.angle = DOOR_MAX_ANGLE; state.vel = Math.min(0, state.vel); }
    if (state.angle < -DOOR_MAX_ANGLE) { state.angle = -DOOR_MAX_ANGLE; state.vel = Math.max(0, state.vel); }
    if (!push && Math.abs(state.angle) < 0.012 && Math.abs(state.vel) < 0.05) { state.angle = 0; state.vel = 0; }
    return state;
  }
  function buildingAt(world, x, y) {
    return world.buildings.find(b => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) || null;
  }
  function doorOpening(b) { return b.layout.openings.find(o => o.kind === 'door'); }
  function doorPos(b) { const d = doorOpening(b); return d ? { x: d.cx, y: d.cy } : { x: b.x + b.w / 2, y: b.y + b.h }; }
  function openingAt(world, x, y, pad) {
    const p = pad || 0;
    for (const b of world.buildings) {
      if (x < b.x - 70 || x > b.x + b.w + 70 || y < b.y - 70 || y > b.y + b.h + 70) continue;
      for (const o of b.layout.openings) if (pointInRect(x, y, o, p)) return o;
    }
    return null;
  }
  function traversalAt(world, x, y, doors, actor) {
    const o = openingAt(world, x, y, 4);
    if (!o) return { kind: null, factor: 1, opening: null };
    if (o.kind === 'window') return { kind: 'window', factor: 0.38, opening: o, noise: 'window' };
    // Puerta abatible: empujarla frena un poco; al zombi le cuesta más.
    // Atrancada no se pasa; rota, como si no hubiera puerta.
    const st = doorStateFor(o, doors);
    const state = st.broken ? 'broken' : st.barricaded ? 'barricaded' : 'swing';
    if (state === 'barricaded') return { kind: o.kind, factor: 0, opening: o, noise: 'door', state };
    if (state === 'broken') return { kind: o.kind, factor: 1, opening: o, noise: null, state };
    const zombie = actor === 'zombie';
    const factor = o.kind === 'door' ? (zombie ? 0.55 : 0.76) : (zombie ? 0.68 : 0.85);
    return { kind: o.kind, factor, opening: o, noise: 'door', state };
  }
  function resolveCircleRect(e, rect) {
    const r = e.r || 17;
    const cx = clamp(e.x, rect.x, rect.x + rect.w);
    const cy = clamp(e.y, rect.y, rect.y + rect.h);
    let dx = e.x - cx, dy = e.y - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) return false;
    let nx, ny, push;
    if (d2 > 0.0001) {
      const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; push = r - d;
    } else {
      const left = e.x - rect.x, right = rect.x + rect.w - e.x, top = e.y - rect.y, bottom = rect.y + rect.h - e.y;
      const m = Math.min(left, right, top, bottom);
      if (m === left) { nx = -1; ny = 0; push = left + r; }
      else if (m === right) { nx = 1; ny = 0; push = right + r; }
      else if (m === top) { nx = 0; ny = -1; push = top + r; }
      else { nx = 0; ny = 1; push = bottom + r; }
    }
    e.x += nx * push; e.y += ny * push;
    const into = e.vx * nx + e.vy * ny;
    if (into < 0) { e.vx -= into * nx; e.vy -= into * ny; }
    e.speed = Math.hypot(e.vx, e.vy);
    return true;
  }
  function carRect(car) {
    const len = car.kind === 'furgoneta' ? 132 : 112, wid = 56;
    const vertical = Math.abs(Math.sin(car.angle)) > 0.7;
    return vertical ? { x: car.x - wid / 2, y: car.y - len / 2, w: wid, h: len }
      : { x: car.x - len / 2, y: car.y - wid / 2, w: len, h: wid };
  }
  function spatialIndex(world) {
    if (world._spatialIndex) return world._spatialIndex;
    const cell = 320, map = new Map();
    function add(type, item, x, y, w, h) {
      const x0 = Math.floor(x / cell), x1 = Math.floor((x + w) / cell);
      const y0 = Math.floor(y / cell), y1 = Math.floor((y + h) / cell);
      for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
        const key = cx + ',' + cy;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push({ type, item });
      }
    }
    for (const b of world.buildings) add('building', b, b.x - 110, b.y - 110, b.w + 220, b.h + 220);
    for (const car of world.cars) { const r = carRect(car); add('car', car, r.x - 50, r.y - 50, r.w + 100, r.h + 100); }
    for (const t of world.trees) add('tree', t, t.x - 55, t.y - 55, 110, 110);
    world._spatialIndex = { cell, map };
    return world._spatialIndex;
  }
  function resolveCollisions(world, e, opts) {
    const o = Object.assign({ doors: {}, furniture: true, cars: true, trees: true }, opts || {});
    let hit = false;
    e.x = clamp(e.x, 70, WORLD.w - 70); e.y = clamp(e.y, 70, WORLD.h - 70);
    const r = world.river;
    if (e.x > r.x - (e.r || 17) && e.x < r.x + r.w + (e.r || 17) &&
        !world.bridges.some(b => e.y > b.y && e.y < b.y + b.h)) {
      e.x = e.vx > 0 ? r.x - (e.r || 17) : r.x + r.w + (e.r || 17);
      e.vx = 0; hit = true;
    }
    const index = spatialIndex(world);
    const entries = index.map.get(Math.floor(e.x / index.cell) + ',' + Math.floor(e.y / index.cell)) || [];
    for (let pass = 0; pass < 2; pass++) {
      for (const entry of entries) {
        if (entry.type === 'building') {
          const b = entry.item;
          if (e.x < b.x - 90 || e.x > b.x + b.w + 90 || e.y < b.y - 90 || e.y > b.y + b.h + 90) continue;
          for (const wall of b.layout.walls) if (resolveCircleRect(e, wall)) hit = true;
          // La hoja abatible cede al empujarla: solo bloquea si está atrancada.
          for (const opening of b.layout.openings) {
            if (isDoorKind(opening) && doorStateFor(opening, o.doors).barricaded &&
                resolveCircleRect(e, opening)) hit = true;
          }
          if (o.furniture) for (const f of b.layout.furniture) if (f.solid && resolveCircleRect(e, f)) hit = true;
        } else if (entry.type === 'car' && o.cars) {
          const car = entry.item;
          if (Math.abs(car.x - e.x) > 130 || Math.abs(car.y - e.y) > 130) continue;
          if (resolveCircleRect(e, carRect(car))) hit = true;
        } else if (entry.type === 'tree' && o.trees) {
          const t = entry.item;
          if (Math.abs(t.x - e.x) > 55 || Math.abs(t.y - e.y) > 55) continue;
          const d = Math.hypot(e.x - t.x, e.y - t.y), min = 15 + (e.r || 17);
          if (d < min && d > 0.01) {
            e.x = t.x + (e.x - t.x) / d * min; e.y = t.y + (e.y - t.y) / d * min;
            const nx = (e.x - t.x) / min, ny = (e.y - t.y) / min;
            const into = e.vx * nx + e.vy * ny;
            if (into < 0) { e.vx -= into * nx; e.vy -= into * ny; }
            hit = true;
          }
        }
      }
    }
    e.speed = Math.hypot(e.vx, e.vy);
    return hit;
  }
  function isOpenPoint(world, x, y, radius, doors) {
    const probe = { x, y, vx: 0, vy: 0, r: radius || 17, speed: 0 };
    const beforeX = x, beforeY = y;
    resolveCollisions(world, probe, { doors: doors || {} });
    return Math.hypot(probe.x - beforeX, probe.y - beforeY) < 0.5;
  }
  function segmentIntersectsRect(a, b, rect) {
    const dx = b.x - a.x, dy = b.y - a.y;
    let t0 = 0, t1 = 1;
    const slabs = [[-dx, a.x - rect.x], [dx, rect.x + rect.w - a.x], [-dy, a.y - rect.y], [dy, rect.y + rect.h - a.y]];
    for (const [p, q] of slabs) {
      if (Math.abs(p) < 1e-9) { if (q < 0) return false; }
      else {
        const t = q / p;
        if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
        else { if (t < t0) return false; if (t < t1) t1 = t; }
      }
    }
    return true;
  }
  function segmentsCross(a, b, c, d) {
    const rX = b.x - a.x, rY = b.y - a.y, sX = d.x - c.x, sY = d.y - c.y;
    const denom = rX * sY - rY * sX;
    if (Math.abs(denom) < 1e-9) return false;
    const t = ((c.x - a.x) * sY - (c.y - a.y) * sX) / denom;
    const u = ((c.x - a.x) * rY - (c.y - a.y) * rX) / denom;
    return t > 0.001 && t < 0.999 && u >= 0 && u <= 1;
  }
  function hasLineOfSight(world, a, b, doors) {
    const minX = Math.min(a.x, b.x) - 30, maxX = Math.max(a.x, b.x) + 30;
    const minY = Math.min(a.y, b.y) - 30, maxY = Math.max(a.y, b.y) + 30;
    for (const building of world.buildings) {
      if (building.x + building.w < minX || building.x > maxX || building.y + building.h < minY || building.y > maxY) continue;
      for (const wall of building.layout.walls) if (segmentIntersectsRect(a, b, wall)) return false;
      // Hoja de puerta: cerrada o atrancada tapa la vista; abierta, tapa solo
      // donde está la hoja; rota, no tapa. Ventanas: se ve a través.
      for (const opening of building.layout.openings) {
        if (!isDoorKind(opening)) continue;
        const st = doorStateFor(opening, doors);
        if (st.broken) continue;
        const leaf = leafSegment(opening, st);
        if (segmentsCross(a, b, { x: leaf.x1, y: leaf.y1 }, { x: leaf.x2, y: leaf.y2 })) return false;
      }
    }
    return true;
  }
  // Segmentos que tapan la vista cerca de un punto: ejes de muros y hojas de
  // puerta en su ángulo actual. Las ventanas no tapan.
  function occluderSegments(world, center, radius, doors) {
    const segs = [];
    for (const b of world.buildings) {
      if (b.x + b.w < center.x - radius || b.x > center.x + radius ||
          b.y + b.h < center.y - radius || b.y > center.y + radius) continue;
      for (const wall of b.layout.walls) {
        if (wall.w >= wall.h) segs.push({ x1: wall.x, y1: wall.y + wall.h / 2, x2: wall.x + wall.w, y2: wall.y + wall.h / 2 });
        else segs.push({ x1: wall.x + wall.w / 2, y1: wall.y, x2: wall.x + wall.w / 2, y2: wall.y + wall.h });
      }
      for (const opening of b.layout.openings) {
        if (!isDoorKind(opening)) continue;
        const st = doorStateFor(opening, doors);
        if (st.broken) continue;
        segs.push(leafSegment(opening, st));
      }
    }
    return segs;
  }
  // Polígono de visión real: rayos uniformes + rayos a las esquinas de los
  // oclusores (±ε) para sombras nítidas tras muros y puertas cerradas.
  // opts: { rays, coneAngle, coneHalf, coneRadius } — la linterna alarga el
  // radio en su cono; fuera del cono manda el radio base (círculo nocturno).
  // Rendimiento: oclusores agrupados por sector angular; cada rayo solo
  // prueba los segmentos de su sector y descarta por distancia mínima.
  function visibilityPolygon(world, origin, radius, doors, opts) {
    const o = Object.assign({ rays: 144, coneAngle: null, coneHalf: 0.44, coneRadius: 0 }, opts || {});
    const maxR = Math.max(radius, o.coneRadius || 0);
    const rawSegs = occluderSegments(world, origin, maxR + 40, doors);
    const SECTORS = 48, sectorSize = TAU / SECTORS;
    const buckets = Array.from({ length: SECTORS }, () => []);
    const segs = [];
    for (const s of rawSegs) {
      const sx = s.x2 - s.x1, sy = s.y2 - s.y1;
      const len2 = sx * sx + sy * sy;
      let t = len2 ? ((origin.x - s.x1) * sx + (origin.y - s.y1) * sy) / len2 : 0;
      t = clamp(t, 0, 1);
      const minDist = Math.hypot(origin.x - (s.x1 + sx * t), origin.y - (s.y1 + sy * t));
      if (minDist > maxR + 4) continue;
      const idx = segs.length;
      segs.push({ x1: s.x1, y1: s.y1, sx, sy, minDist });
      const a1 = Math.atan2(s.y1 - origin.y, s.x1 - origin.x);
      const a2 = Math.atan2(s.y2 - origin.y, s.x2 - origin.x);
      let start = a1, end = a1 + angDiff(a2, a1);
      if (end < start) { const tmp = start; start = end; end = tmp; }
      const s0 = Math.floor(start / sectorSize), s1 = Math.floor(end / sectorSize);
      for (let k = s0; k <= s1; k++) buckets[((k % SECTORS) + SECTORS) % SECTORS].push(idx);
    }
    const angles = [];
    for (let i = 0; i < o.rays; i++) angles.push(i / o.rays * TAU);
    for (const s of segs) {
      for (const [px, py] of [[s.x1, s.y1], [s.x1 + s.sx, s.y1 + s.sy]]) {
        const d = Math.hypot(px - origin.x, py - origin.y);
        if (d > maxR + 30 || d < 4) continue;
        const a = Math.atan2(py - origin.y, px - origin.x);
        angles.push(a - 0.0016, a + 0.0016);
      }
    }
    angles.sort((a, b) => a - b);
    const points = [];
    for (const a of angles) {
      let limit = radius;
      if (o.coneAngle != null && o.coneRadius > radius) {
        const off = Math.abs(angDiff(a, o.coneAngle));
        if (off < o.coneHalf) {
          const f = Math.cos(off / o.coneHalf * Math.PI / 2);
          limit = radius + (o.coneRadius - radius) * f * f;
        }
      }
      const dx = Math.cos(a), dy = Math.sin(a);
      let best = limit;
      const sector = ((Math.floor(a / sectorSize) % SECTORS) + SECTORS) % SECTORS;
      for (const idx of buckets[sector]) {
        const s = segs[idx];
        if (s.minDist >= best) continue;
        const denom = dx * s.sy - dy * s.sx;
        if (Math.abs(denom) < 1e-9) continue;
        const t = ((s.x1 - origin.x) * s.sy - (s.y1 - origin.y) * s.sx) / denom;
        if (t <= 1 || t >= best) continue;
        const u = ((s.x1 - origin.x) * dy - (s.y1 - origin.y) * dx) / denom;
        if (u >= 0 && u <= 1) best = t;
      }
      points.push({ x: origin.x + dx * best, y: origin.y + dy * best, angle: a, dist: best });
    }
    return points;
  }
  function pointInPolygon(x, y, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
      if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function openingCrossed(world, a, b) {
    for (const building of world.buildings) {
      if (building.x + building.w < Math.min(a.x, b.x) - 40 || building.x > Math.max(a.x, b.x) + 40 ||
          building.y + building.h < Math.min(a.y, b.y) - 40 || building.y > Math.max(a.y, b.y) + 40) continue;
      for (const o of building.layout.openings) if (segmentIntersectsRect(a, b, o)) return o;
    }
    return null;
  }
  function nextWaypoint(world, e, target, doors) {
    if (hasLineOfSight(world, e, target, doors)) return { x: target.x, y: target.y, opening: null, final: true };
    const fromBuilding = buildingAt(world, e.x, e.y);
    const toBuilding = buildingAt(world, target.x, target.y);
    const candidates = [];
    function addOpening(o, penalty) {
      // Abatible: se empuja y se pasa despacio (penalización leve).
      // Atrancada: solo si no hay alternativa; el zombi la golpeará.
      const ds = isDoorKind(o) ? doorStateFor(o, doors) : null;
      const st = o.kind === 'window' ? 'window' : ds.broken ? 'broken' : ds.barricaded ? 'barricaded' : 'swing';
      const score = Math.hypot(e.x - o.cx, e.y - o.cy) + Math.hypot(target.x - o.cx, target.y - o.cy) +
        (o.kind === 'window' ? 190 : st === 'swing' ? 26 : 0) + (st === 'barricaded' ? 520 : 0) + (penalty || 0);
      candidates.push({ x: o.cx, y: o.cy, opening: o, state: st, score, final: false });
    }
    if (fromBuilding && toBuilding && fromBuilding.id === toBuilding.id) {
      for (const o of fromBuilding.layout.openings) if (o.kind === 'internal') addOpening(o, 0);
    } else {
      if (fromBuilding) for (const o of fromBuilding.layout.openings) if (o.kind !== 'internal') addOpening(o, 0);
      if (toBuilding) for (const o of toBuilding.layout.openings) if (o.kind !== 'internal') addOpening(o, 0);
    }
    if (!candidates.length) {
      // Rodear el edificio que bloquea por una esquina.
      for (const b of world.buildings) {
        if (!b.layout.walls.some(w => segmentIntersectsRect(e, target, w))) continue;
        for (const [x, y] of [[b.x - 46, b.y - 46], [b.x + b.w + 46, b.y - 46], [b.x - 46, b.y + b.h + 46], [b.x + b.w + 46, b.y + b.h + 46]]) {
          candidates.push({ x, y, opening: null, score: Math.hypot(e.x - x, e.y - y) + Math.hypot(target.x - x, target.y - y), final: false });
        }
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    const best = candidates[0];
    if (!best) return { x: target.x, y: target.y, opening: null, final: true };
    // Ya en el hueco: atravesarlo hacia el objetivo en vez de quedarse en el centro.
    if (best.opening && Math.hypot(e.x - best.x, e.y - best.y) < 24 && best.state !== 'barricaded') {
      return { x: target.x, y: target.y, opening: best.opening, state: best.state, final: true };
    }
    return best;
  }

  function zombiePerceives(z, player, noise, opts) {
    const o = Object.assign({ night: false, flashlight: false, crouched: false, los: true,
      weatherVision: 1, targetLit: false, throughWindow: false }, opts || {});
    const d = dist(z, player);
    let vision = o.night ? 128 : 232;
    if (o.flashlight) vision *= 2.05;
    if (o.targetLit) vision *= o.night ? 1.9 : 1.15;
    if (o.throughWindow && !o.targetLit && o.night) vision *= 0.55;
    if (o.crouched) vision *= 0.55;
    if (player.speed > 185) vision *= 1.32;
    vision *= o.weatherVision || 1;
    const facing = Math.abs(angDiff(Math.atan2(player.y - z.y, player.x - z.x), z.angle));
    const sees = !!o.los && d < vision && (facing < 1.25 || d < 48);
    const hears = !!(noise && noise.radius > 0 && Math.hypot(z.x - noise.x, z.y - noise.y) < noise.radius);
    return { sees, hears, distance: d, vision };
  }
  function noiseRadius(kind) {
    return { quiet: 0, walk: 70, door: 95, doorRun: 205, window: 190, skate: 150, loot: 185, bike: 225,
      run: 265, melee: 325, break: 430, shot: 1900 }[kind] || 0;
  }
  function weatherAt(seedStr, day, timeH, x, y) {
    const period = Math.floor(((day || 1) * 24 + (timeH || 9)) / 6);
    const zone = y < 1450 ? 'norte' : y > 4600 ? 'costa' : x > 4700 ? 'este' : 'centro';
    const r = mulberry(hashSeed(String(seedStr) + '-weather-' + period + '-' + zone))();
    let kind = 'clear';
    if (zone === 'norte' && r < 0.14) kind = 'snow';
    else if (r < 0.24) kind = 'rain';
    else if (r < 0.40) kind = 'fog';
    else if (r < 0.52) kind = 'wind';
    else if (r < 0.57) kind = 'snow';
    const table = {
      clear: { label: 'Despejado', visionMul: 1, noiseMul: 1, speedMul: 1 },
      rain: { label: 'Lluvia', visionMul: 0.82, noiseMul: 0.72, speedMul: 0.96 },
      snow: { label: 'Nieve', visionMul: 0.86, noiseMul: 0.84, speedMul: 0.9 },
      fog: { label: 'Niebla', visionMul: 0.55, noiseMul: 0.94, speedMul: 0.98 },
      wind: { label: 'Viento y hojas', visionMul: 0.94, noiseMul: 1.14, speedMul: 0.99 },
    };
    return Object.assign({ kind, zone, period }, table[kind]);
  }
  function objectiveChain(world) {
    const lit = world.buildings.find(b => b.id === world.litBuilding) || world.buildings[0];
    const refuge = world.buildings.find(b => world.refuges.includes(b.id) && b.id === lit.id) ||
      world.buildings.find(b => world.refuges.includes(b.id)) || lit;
    const refugePoint = { x: refuge.x + refuge.w / 2, y: refuge.y + refuge.h / 2 };
    const escape = world.escapes.slice().sort((a, b) =>
      Math.hypot(a.x - refugePoint.x, a.y - refugePoint.y) - Math.hypot(b.x - refugePoint.x, b.y - refugePoint.y))[0];
    const partLoot = world.loot.find(l => l.item === escape.part);
    return [
      { id: 'light', label: 'Has visto una luz encendida a lo lejos. Ve hacia ella.', short: 'Sigue la luz',
        x: lit.x + lit.w / 2, y: lit.y + lit.h / 2, building: lit.id, radius: 150 },
      { id: 'refuge', label: 'Habla con quien haya en el refugio.', short: 'Habla en el refugio',
        x: refugePoint.x, y: refugePoint.y, building: refuge.id, radius: 190 },
      { id: 'escape', label: 'Comprueba una vía de escape: ' + escape.label + '.', short: 'Comprueba el escape',
        x: escape.x, y: escape.y, escape: escape.id, radius: 190 },
      { id: 'part', label: 'Busca ' + ITEMS[escape.part].label + ' para ' + escape.label + '.', short: 'Busca ' + ITEMS[escape.part].label,
        x: partLoot ? partLoot.x : escape.x, y: partLoot ? partLoot.y : escape.y, item: escape.part, radius: 130 },
      { id: 'return', label: 'Vuelve al escape y busca a ' + escape.specialist + '.', short: 'Vuelve al escape',
        x: escape.x, y: escape.y, escape: escape.id, radius: 210 },
    ];
  }
  function headChance(attrs, weapon, downed, gun) {
    let p = gun ? 0.35 + (attrs.punteria || 1) * 0.05 : 0.20 + (attrs.fuerza || 1) * 0.035 + (weapon || 0) * 0.05;
    if (downed) p = 0.85;
    return clamp(p, 0.03, 0.92);
  }
  // Golpe al ritmo: el anillo se cierra sobre el jugador y hay que pulsar
  // justo cuando llega (fase 1). Acertar pega más fuerte, apunta mejor a la
  // cabeza y entrena más los atributos; fallar deja un empujón débil.
  function rhythmJudge(phase) {
    const off = Math.abs((phase == null ? 0 : phase) - 1);
    if (off <= 0.09) return { grade: 'perfecto', mult: 1.85, headBonus: 0.18, xp: 4, label: '¡AL RITMO!' };
    if (off <= 0.2) return { grade: 'bueno', mult: 1.35, headBonus: 0.08, xp: 2.5, label: '¡Bien!' };
    return { grade: 'flojo', mult: 0.65, headBonus: -0.05, xp: 0.6, label: 'Fuera de ritmo' };
  }
  function makeInventory(capacity) { return { capacity: capacity || 10, items: [] }; }
  function invAdd(inv, item) { if (inv.items.length >= inv.capacity) return false; inv.items.push(item); return true; }
  function invCount(inv, item) { return inv.items.filter(i => i === item).length; }
  function invRemove(inv, item) { const i = inv.items.indexOf(item); if (i < 0) return false; inv.items.splice(i, 1); return true; }
  function canCraft(inv, recipe) { const copy = inv.items.slice(); for (const n of recipe.needs) { const i = copy.indexOf(n); if (i < 0) return false; copy.splice(i, 1); } return true; }
  function craft(inv, recipe) { if (!canCraft(inv, recipe)) return false; for (const n of recipe.needs) invRemove(inv, n); inv.items.push(recipe.gives); return true; }
  function districtAt(world, x, y) {
    let best = null;
    for (const d of world.districts) if (x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h) {
      if (!best || d.w * d.h < best.w * best.h) best = d;
    }
    return best;
  }
  const api = { TAU, clamp, lerp, dist, angDiff, hashSeed, mulberry, WORLD, WALL, DISTRICTS, BUILDING_TYPES,
    ITEMS, RECIPES, generateWorld, stepBody, zombiePerceives, noiseRadius, weatherAt, objectiveChain,
    headChance, rhythmJudge, makeInventory, invAdd, invCount, invRemove, canCraft, craft, districtAt, buildingAt,
    doorPos, doorOpening, doorState, openingAt, traversalAt, resolveCollisions, isOpenPoint,
    segmentIntersectsRect, hasLineOfSight, openingCrossed, nextWaypoint, carRect, rectsOverlap,
    DOOR_MAX_ANGLE, makeDoorState, doorStateFor, isDoorKind, doorGeometry, leafSegment,
    doorPush, stepDoor, occluderSegments, visibilityPolygon, pointInPolygon, segmentsCross };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.QueVienenLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
