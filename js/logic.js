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

  // Escala amplia x2 (26 dic, segunda vuelta): habitaciones, edificios y
  // espacios abiertos duplican su tamaño lineal; jugadores y NPC no cambian.
  // Cruzar una calle ancha sigue siendo exponerse de verdad.
  const WORLD = { w: 15200, h: 11000 };
  const WALL = 16;
  // Entorno apagado a propósito: lo interactuable (muros, puertas, loot, coches)
  // se dibuja saturado y con borde fuerte para que resalte sobre este fondo.
  const DISTRICTS = [
    { id: 'centro', name: 'Centro', x: 6100, y: 3600, w: 3200, h: 2500, color: '#8d8474' },
    { id: 'residencial', name: 'Residencial', x: 2700, y: 3000, w: 3400, h: 3100, color: '#85907a' },
    { id: 'sanitario', name: 'Sanitario', x: 9200, y: 2700, w: 2500, h: 2200, color: '#8b979a' },
    { id: 'industrial', name: 'Industrial', x: 9600, y: 5100, w: 3100, h: 2500, color: '#83776c' },
    { id: 'puerto', name: 'Puerto', x: 5900, y: 7700, w: 4400, h: 1900, color: '#758a90' },
    { id: 'estacion', name: 'Estación', x: 2400, y: 6400, w: 3100, h: 1900, color: '#867a80' },
    { id: 'bosque', name: 'Bosque y colinas', x: 700, y: 400, w: 13800, h: 2500, color: '#61755c' },
    { id: 'granjas', name: 'Granjas', x: 700, y: 2700, w: 2200, h: 5300, color: '#939a78' },
    { id: 'costa', name: 'Costa', x: 700, y: 9500, w: 13800, h: 1100, color: '#c4b896' },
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
  // Icono genérico por tipo: en el suelo solo se lee la categoría (comida,
  // medicina, arma…); el texto al recogerlo y en la mochila desvela qué es.
  const ITEM_CATEGORIES = {
    comida: { label: 'Comida', icon: '🍲', color: '#e8873a' },
    bebida: { label: 'Bebida', icon: '🥤', color: '#4a9ec4' },
    medicina: { label: 'Medicina', icon: '✚', color: '#d84a5a' },
    material: { label: 'Material', icon: '🧱', color: '#a8794a' },
    arma: { label: 'Arma', icon: '⚔️', color: '#8a5aa8' },
    municion: { label: 'Munición', icon: '🧨', color: '#c43a2e' },
    herramienta: { label: 'Herramienta', icon: '🔧', color: '#3a8a7a' },
    pieza: { label: 'Pieza de escape', icon: '⭐', color: '#f2c14e' },
  };
  const ITEMS = {
    comida: { label: 'Lata de comida', cat: 'comida', fatigue: -9 },
    bebida: { label: 'Botella de bebida', cat: 'bebida', fatigue: -6 },
    venda: { label: 'Venda', cat: 'medicina' }, antibiotico: { label: 'Antibiótico', cat: 'medicina' },
    morfina: { label: 'Morfina', cat: 'medicina' },
    tela: { label: 'Tela', cat: 'material' }, cinta: { label: 'Cinta adhesiva', cat: 'material' },
    clavos: { label: 'Clavos', cat: 'material' }, metal: { label: 'Chatarra de metal', cat: 'material' },
    cable: { label: 'Cable', cat: 'material' }, combustible: { label: 'Bidón de combustible', cat: 'material' },
    palo: { label: 'Palo', cat: 'arma', weapon: 1 }, 'palo-clavos': { label: 'Palo con clavos', cat: 'arma', weapon: 2 },
    'llave-inglesa': { label: 'Llave inglesa', cat: 'herramienta', weapon: 1.4 },
    cuchillo: { label: 'Cuchillo', cat: 'arma', weapon: 1.6 },
    pistola: { label: 'Pistola', cat: 'arma', gun: true }, escopeta: { label: 'Escopeta', cat: 'arma', gun: true },
    municion: { label: 'Munición ×4', cat: 'municion', ammo: 4 }, llave: { label: 'Llave', cat: 'herramienta' },
    antorcha: { label: 'Antorcha', cat: 'herramienta' }, molotov: { label: 'Molotov', cat: 'arma' },
    bateria: { label: 'Batería', cat: 'pieza', part: 'helicoptero' },
    helice: { label: 'Hélice', cat: 'pieza', part: 'barco' },
    valvula: { label: 'Válvula', cat: 'pieza', part: 'tren' },
    lona: { label: 'Lona', cat: 'pieza', part: 'globo' },
  };
  for (const def of Object.values(ITEMS)) {
    const c = ITEM_CATEGORIES[def.cat] || ITEM_CATEGORIES.material;
    def.icon = c.icon; def.catLabel = c.label; def.catColor = c.color;
  }
  function itemCategory(item) {
    const def = ITEMS[item];
    return def ? Object.assign({ id: def.cat }, ITEM_CATEGORIES[def.cat]) : null;
  }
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
  // Margen libre mínimo entre el borde de un hueco (puerta/ventana) y una
  // esquina, un cruce de muros o un mueble: la hoja abatible (64-66) tiene
  // que poder abrir en ambos sentidos y una persona (r=17) pasar sin rozar.
  const OPENING_CLEAR = 62;
  function makeLayout(b, rnd) {
    const leaves = [], partitions = [];
    const area = b.w * b.h;
    const depth = area > 680000 ? 3 : area > 184000 ? 2 : 1;
    (function split(rect, d) {
      if (d <= 0 || (rect.w < 456 && rect.h < 416)) { leaves.push(rect); return; }
      const vertical = rect.w >= rect.h;
      const ratio = 0.43 + rnd() * 0.16;
      if (vertical) {
        const x = rect.x + rect.w * ratio;
        if (x - rect.x < 208 || rect.x + rect.w - x < 208) { leaves.push(rect); return; }
        partitions.push({ orientation: 'v', x, y1: rect.y, y2: rect.y + rect.h });
        split({ x: rect.x, y: rect.y, w: x - rect.x, h: rect.h }, d - 1);
        split({ x, y: rect.y, w: rect.x + rect.w - x, h: rect.h }, d - 1);
      } else {
        const y = rect.y + rect.h * ratio;
        if (y - rect.y < 192 || rect.y + rect.h - y < 192) { leaves.push(rect); return; }
        partitions.push({ orientation: 'h', y, x1: rect.x, x2: rect.x + rect.w });
        split({ x: rect.x, y: rect.y, w: rect.w, h: y - rect.y }, d - 1);
        split({ x: rect.x, y, w: rect.w, h: rect.y + rect.h - y }, d - 1);
      }
    })({ x: b.x, y: b.y, w: b.w, h: b.h }, depth);
    leaves.sort((a, c) => (a.y - c.y) || (a.x - c.x));
    const names = roomNames(b.type);
    const rooms = leaves.map((r, i) => ({ name: names[i % names.length], x: r.x, y: r.y, w: r.w, h: r.h }));

    // Puntos donde un muro interior toca otro muro (esquinas en T): ningún
    // hueco puede caer cerca de ellos o la hoja chocaría al abrir.
    function junctionsOn(axis, fixed) {
      // axis 'h': muro horizontal en y=fixed; devuelve x de los cruces.
      // axis 'v': muro vertical en x=fixed; devuelve y de los cruces.
      const pts = [];
      for (const p of partitions) {
        if (axis === 'h' && p.orientation === 'v' && Math.abs(p.y1 - fixed) < 1) pts.push(p.x);
        if (axis === 'h' && p.orientation === 'v' && Math.abs(p.y2 - fixed) < 1) pts.push(p.x);
        if (axis === 'v' && p.orientation === 'h' && Math.abs(p.x1 - fixed) < 1) pts.push(p.y);
        if (axis === 'v' && p.orientation === 'h' && Math.abs(p.x2 - fixed) < 1) pts.push(p.y);
      }
      return pts;
    }
    // Elige el centro de un hueco sobre un tramo [a,c] del muro, lejos de los
    // extremos y de los cruces, cerca de la posición preferida si se puede.
    function pickCenter(a, c, width, avoid, prefer) {
      const lo = a + width / 2 + OPENING_CLEAR, hi = c - width / 2 - OPENING_CLEAR;
      if (hi < lo) return null;
      let best = null, bestScore = Infinity;
      for (let i = 0; i <= 40; i++) {
        const v = lo + (hi - lo) * i / 40;
        let clear = Math.min(v - a, c - v) - width / 2;
        for (const p of avoid) clear = Math.min(clear, Math.abs(v - p) - width / 2);
        if (clear < OPENING_CLEAR - 1) continue;
        const score = Math.abs(v - prefer) - clear * 0.35;
        if (score < bestScore) { bestScore = score; best = v; }
      }
      return best;
    }
    // Puertas interiores: nunca en esquinas ni junto a cruces en T.
    for (const p of partitions) {
      if (p.orientation === 'v') {
        const cy = pickCenter(p.y1, p.y2, 64, junctionsOn('v', p.x), (p.y1 + p.y2) / 2 + (rnd() - 0.5) * (p.y2 - p.y1) * 0.4);
        p.door = { cx: p.x, cy: cy == null ? (p.y1 + p.y2) / 2 : cy };
      } else {
        const cx = pickCenter(p.x1, p.x2, 64, junctionsOn('h', p.y), (p.x1 + p.x2) / 2 + (rnd() - 0.5) * (p.x2 - p.x1) * 0.4);
        p.door = { cx: cx == null ? (p.x1 + p.x2) / 2 : cx, cy: p.y };
      }
    }

    const openings = [];
    let oid = 0;
    function addOpening(kind, side, cx, cy, width) {
      const horizontal = side === 0 || side === 2 || side === 'h';
      const o = { id: b.id + '-o' + (oid++), building: b.id, kind, side, cx, cy, width,
        x: horizontal ? cx - width / 2 : cx - 18, y: horizontal ? cy - 18 : cy - width / 2,
        w: horizontal ? width : 36, h: horizontal ? 36 : width };
      openings.push(o); return o;
    }
    // Huecos exteriores sobre un lado, lejos de esquinas, de los cruces con
    // muros interiores y de los demás huecos del mismo lado.
    function sideAvoid(side) {
      if (side === 0) return junctionsOn('h', b.y);
      if (side === 2) return junctionsOn('h', b.y + b.h);
      if (side === 3) return junctionsOn('v', b.x);
      return junctionsOn('v', b.x + b.w);
    }
    function placeOnSide(kind, side, width, preferT) {
      const horizontal = side === 0 || side === 2;
      const a = horizontal ? b.x : b.y, c = horizontal ? b.x + b.w : b.y + b.h;
      const avoid = sideAvoid(side).concat(openings
        .filter(o => o.side === side)
        .map(o => horizontal ? o.cx : o.cy));
      const v = pickCenter(a, c, width, avoid, a + (c - a) * preferT);
      if (v == null) return null;
      const cx = horizontal ? v : (side === 1 ? b.x + b.w : b.x);
      const cy = horizontal ? (side === 0 ? b.y : b.y + b.h) : v;
      return addOpening(kind, side, cx, cy, width);
    }
    const door = placeOnSide('door', b.doorSide, 66, 0.34 + rnd() * 0.32) ||
      addOpening('door', b.doorSide, b.x + b.w / 2, b.y + b.h, 66);
    if (b.type !== 'cueva') {
      for (let side = 0; side < 4; side++) {
        const len = side % 2 === 0 ? b.w : b.h;
        let count = len > 860 ? 2 : 1;
        if (b.type === 'almacen' || b.type === 'taller') count = len > 760 ? 1 : 0;
        for (let i = 0; i < count; i++) {
          const t = count === 1 ? 0.3 + rnd() * 0.4 : (i === 0 ? 0.26 + rnd() * 0.1 : 0.66 + rnd() * 0.1);
          placeOnSide('window', side, b.type === 'iglesia' ? 48 : 56, t);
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
    function rectDistToPoint(rect, x, y) {
      const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.w));
      const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.h));
      return Math.hypot(dx, dy);
    }
    for (const room of rooms) {
      const kinds = furnitureKinds(room.name, b.type);
      const wanted = clamp(Math.round(room.w * room.h / 42000), 3, 7);
      let placed = 0;
      for (let attempt = 0; attempt < 220 && placed < wanted; attempt++) {
        const kind = kinds[(placed + attempt) % kinds.length];
        const size = FURNITURE_SIZE[kind] || [70, 46];
        const side = Math.floor(rnd() * 4);
        const swap = side === 1 || side === 3;
        const w = Math.min((swap ? size[1] : size[0]) * 0.78, room.w - 48);
        const h = Math.min((swap ? size[0] : size[1]) * 0.78, room.h - 48);
        if (w < 28 || h < 24) continue;
        let x, y;
        if (side === 0) { x = room.x + 24 + rnd() * Math.max(1, room.w - w - 48); y = room.y + 24; }
        else if (side === 2) { x = room.x + 24 + rnd() * Math.max(1, room.w - w - 48); y = room.y + room.h - h - 24; }
        else if (side === 3) { x = room.x + 24; y = room.y + 24 + rnd() * Math.max(1, room.h - h - 48); }
        else { x = room.x + room.w - w - 24; y = room.y + 24 + rnd() * Math.max(1, room.h - h - 48); }
        const rect = { kind, x, y, w, h, room: room.name, solid: true };
        if (furniture.some(f => rectsOverlap(rect, f, 6))) continue;
        // Fuera del barrido de las hojas y de la boca de puertas/ventanas:
        // un mueble pegado a la puerta la dejaba imposible de abrir.
        if (openings.some(o => rectDistToPoint(rect, o.cx, o.cy) <
            (o.kind === 'window' ? 84 : o.width + OPENING_CLEAR))) continue;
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
      if (b.layout.openings.some(o => Math.hypot(x - o.cx, y - o.cy) < 76)) continue;
      return { x, y, room: room.name };
    }
    const room = b.layout.rooms[0];
    return { x: room.x + room.w / 2, y: room.y + room.h / 2, room: room.name };
  }

  // Recorrido de validación de un edificio: BFS en rejilla desde la calle,
  // entrando por la puerta (ventanas bloqueadas a propósito: la entrada
  // tiene que funcionar por la puerta), hasta cada habitación y de vuelta.
  // También comprueba que ninguna hoja choque al abrir en ambos sentidos,
  // que ningún hueco caiga en una esquina y que los accesos estén libres.
  function validateBuilding(world, b) {
    const problems = [];
    const neighbors = (world && world.buildings ? world.buildings : [])
      .filter(o => o.id !== b.id && o.x < b.x + b.w + 240 && o.x + o.w > b.x - 240 &&
        o.y < b.y + b.h + 240 && o.y + o.h > b.y - 240);
    const cars = (world && world.cars ? world.cars : [])
      .filter(c => Math.abs(c.x - (b.x + b.w / 2)) < b.w / 2 + 260 && Math.abs(c.y - (b.y + b.h / 2)) < b.h / 2 + 260);
    const trees = (world && world.trees ? world.trees : [])
      .filter(t => t.x > b.x - 240 && t.x < b.x + b.w + 240 && t.y > b.y - 240 && t.y < b.y + b.h + 240);
    const solidRects = b.layout.walls.concat(b.layout.furniture);
    for (const nb of neighbors) for (const w of nb.layout.walls) solidRects.push(w);
    for (const c of cars) solidRects.push(carRect(c));
    for (let i = solidRects.length - 1; i >= 0; i--) {
      const r = solidRects[i];
      if (r.x + r.w < b.x - 220 || r.x > b.x + b.w + 220 || r.y + r.h < b.y - 220 || r.y > b.y + b.h + 220) {
        solidRects.splice(i, 1);
      }
    }
    const windowRects = b.layout.openings.filter(o => o.kind === 'window');
    function walkable(x, y, blockWindows) {
      const probe = { x, y, vx: 0, vy: 0, r: 17, speed: 0 };
      for (const rect of solidRects) resolveCircleRect(probe, rect);
      if (Math.hypot(probe.x - x, probe.y - y) >= 0.5) return false;
      if (blockWindows) for (const o of windowRects) if (pointInRect(x, y, o, 12)) return false;
      for (const t of trees) if (Math.hypot(x - t.x, y - t.y) < 15 + 17) return false;
      return true;
    }
    const door = b.layout.openings.find(o => o.kind === 'door');
    if (!door) return { ok: false, problems: ['sin-puerta'], roomsReached: 0, roomsTotal: b.layout.rooms.length };
    const outward = door.side === 0 ? { x: 0, y: -1 } : door.side === 1 ? { x: 1, y: 0 } :
      door.side === 2 ? { x: 0, y: 1 } : { x: -1, y: 0 };
    // Esquinas: ningún hueco exterior pegado a una esquina del edificio.
    for (const o of b.layout.openings) {
      if (o.kind === 'internal') {
        let cornerDist = Infinity;
        for (const r of b.layout.rooms) for (const [cx, cy] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]]) {
          cornerDist = Math.min(cornerDist, Math.hypot(o.cx - cx, o.cy - cy));
        }
        if (cornerDist < o.width / 2 + OPENING_CLEAR - 2) problems.push('puerta-interior-en-esquina:' + o.id);
      } else {
        const horizontal = o.side === 0 || o.side === 2;
        const len = horizontal ? b.w : b.h;
        const c = horizontal ? o.cx - b.x : o.cy - b.y;
        if (Math.min(c - o.width / 2, len - (c + o.width / 2)) < OPENING_CLEAR - 2) {
          problems.push('hueco-en-esquina:' + o.id);
        }
      }
    }
    // Hojas: barrido en ambos sentidos sin chocar con muebles ni muros.
    let doorsChecked = 0;
    for (const o of b.layout.openings) {
      if (!isDoorKind(o)) continue;
      doorsChecked++;
      for (const angle of [-1.92, -1.35, -0.85, -0.42, 0.42, 0.85, 1.35, 1.92]) {
        const leaf = leafSegment(o, { angle });
        const dx = leaf.x2 - leaf.x1, dy = leaf.y2 - leaf.y1;
        const len = Math.hypot(dx, dy) || 1;
        const seg = { x: leaf.x1 + dx / len * 7, y: leaf.y1 + dy / len * 7 };
        const tip = { x: leaf.x2, y: leaf.y2 };
        // El muro de la propia bisagra no cuenta: abierta del todo, la hoja
        // se apoya contra él, que es justo lo que hace una puerta real.
        const hitRect = solidRects.some(rect =>
          !pointInRect(leaf.x1, leaf.y1, rect, 10) && segmentIntersectsRect(seg, tip, rect));
        const hitTree = trees.some(t => {
          const tt = clamp(((t.x - seg.x) * dx + (t.y - seg.y) * dy) / (len * len), 0, 1);
          return Math.hypot(t.x - (seg.x + dx * tt), t.y - (seg.y + dy * tt)) < 16;
        });
        if (hitRect || hitTree) { problems.push('hoja-bloqueada:' + o.id); break; }
      }
    }
    // BFS desde la calle con las ventanas bloqueadas.
    const cell = 24, pad = 190;
    const x0 = b.x - pad, y0 = b.y - pad;
    const cols = Math.ceil((b.w + pad * 2) / cell), rows = Math.ceil((b.h + pad * 2) / cell);
    const walk = new Uint8Array(cols * rows).fill(1);
    function markRect(rect, pad) {
      const ix0 = Math.max(0, Math.floor((rect.x - pad - x0) / cell));
      const ix1 = Math.min(cols - 1, Math.floor((rect.x + rect.w + pad - x0) / cell));
      const iy0 = Math.max(0, Math.floor((rect.y - pad - y0) / cell));
      const iy1 = Math.min(rows - 1, Math.floor((rect.y + rect.h + pad - y0) / cell));
      for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) {
        const cx = x0 + ix * cell + cell / 2, cy = y0 + iy * cell + cell / 2;
        const dx = Math.max(rect.x - cx, 0, cx - (rect.x + rect.w));
        const dy = Math.max(rect.y - cy, 0, cy - (rect.y + rect.h));
        if (Math.hypot(dx, dy) < pad) walk[iy * cols + ix] = 0;
      }
    }
    for (const rect of solidRects) markRect(rect, 17);
    for (const o of windowRects) markRect(o, 12);
    for (const t of trees) markRect({ x: t.x - 15, y: t.y - 15, w: 30, h: 30 }, 17);
    const startX = door.cx + outward.x * 155, startY = door.cy + outward.y * 155;
    let start = -1, startDist = Infinity;
    for (let iy = 0; iy < rows; iy++) for (let ix = 0; ix < cols; ix++) {
      if (!walk[iy * cols + ix]) continue;
      const d = Math.hypot(x0 + ix * cell + cell / 2 - startX, y0 + iy * cell + cell / 2 - startY);
      if (d < startDist) { startDist = d; start = iy * cols + ix; }
    }
    const visited = new Uint8Array(cols * rows);
    if (start < 0 || startDist > 90) {
      problems.push('acceso-exterior-bloqueado');
    } else {
      const queue = [start]; visited[start] = 1;
      for (let qi = 0; qi < queue.length; qi++) {
        const cur = queue[qi], cx = cur % cols, cy = Math.floor(cur / cols);
        for (const [nx, ny] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
          if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
          const ni = ny * cols + nx;
          if (walk[ni] && !visited[ni]) { visited[ni] = 1; queue.push(ni); }
        }
      }
    }
    function visitedNear(x, y, radius) {
      const r = Math.ceil((radius || 42) / cell);
      const cx = Math.floor((x - x0) / cell), cy = Math.floor((y - y0) / cell);
      for (let iy = cy - r; iy <= cy + r; iy++) for (let ix = cx - r; ix <= cx + r; ix++) {
        if (ix < 0 || iy < 0 || ix >= cols || iy >= rows) continue;
        if (visited[iy * cols + ix] &&
            Math.hypot(x0 + ix * cell + cell / 2 - x, y0 + iy * cell + cell / 2 - y) <= (radius || 42)) return true;
      }
      return false;
    }
    let roomsReached = 0;
    for (const room of b.layout.rooms) {
      let reached = false;
      const ix0 = Math.max(0, Math.floor((room.x + 28 - x0) / cell));
      const ix1 = Math.min(cols - 1, Math.floor((room.x + room.w - 28 - x0) / cell));
      const iy0 = Math.max(0, Math.floor((room.y + 28 - y0) / cell));
      const iy1 = Math.min(rows - 1, Math.floor((room.y + room.h - 28 - y0) / cell));
      for (let iy = iy0; iy <= iy1 && !reached; iy++) for (let ix = ix0; ix <= ix1; ix++) {
        if (visited[iy * cols + ix]) { reached = true; break; }
      }
      if (reached) roomsReached++;
      else problems.push('habitacion-inaccesible:' + room.name);
    }
    if (!visitedNear(door.cx - outward.x * 66, door.cy - outward.y * 66, 46)) problems.push('no-se-entra-por-la-puerta');
    if (!visitedNear(door.cx + outward.x * 66, door.cy + outward.y * 66, 46)) problems.push('no-se-sale-por-la-puerta');
    for (const o of b.layout.openings) {
      if (o.kind === 'internal') {
        const g = doorGeometry(o);
        const a = { x: o.cx - g.normal.x * 66, y: o.cy - g.normal.y * 66 };
        const c = { x: o.cx + g.normal.x * 66, y: o.cy + g.normal.y * 66 };
        if (!visitedNear(a.x, a.y, 46) || !visitedNear(c.x, c.y, 46)) {
          problems.push('puerta-interior-no-cruza:' + o.id);
        }
      } else if (o.kind === 'window') {
        const n = o.side === 0 ? { x: 0, y: -1 } : o.side === 1 ? { x: 1, y: 0 } :
          o.side === 2 ? { x: 0, y: 1 } : { x: -1, y: 0 };
        const inside = { x: o.cx - n.x * 64, y: o.cy - n.y * 64 };
        const outside = { x: o.cx + n.x * 42, y: o.cy + n.y * 42 };
        if (!walkable(inside.x, inside.y, false) || !walkable(outside.x, outside.y, false)) {
          problems.push('ventana-bloqueada:' + o.id);
        }
      }
    }
    return { ok: problems.length === 0, problems, roomsReached,
      roomsTotal: b.layout.rooms.length, doorsChecked };
  }

  function generateWorld(seedStr) {
    const seed = hashSeed(seedStr || 'que-vienen'); const rnd = mulberry(seed);
    // Calles x2 de anchas y separadas: cruzarlas expone, sin ser tedioso.
    const roads = [];
    for (let x = 2900; x <= 12500; x += 1600) roads.push({ x, y: 2400, w: 236, h: 7400, vertical: true });
    for (let y = 2900; y <= 9300; y += 1600) roads.push({ x: 2100, y, w: 11000, h: 236, vertical: false });
    roads.push({ x: 700, y: 1800, w: 13800, h: 136, vertical: false, rural: true });
    roads.push({ x: 1800, y: 1800, w: 136, h: 6600, vertical: true, rural: true });
    const river = { x: 13200, y: 0, w: 560, h: WORLD.h };
    const bridges = [{ x: 13000, y: 3800, w: 960, h: 256 }, { x: 13000, y: 7800, w: 960, h: 256 }];
    const buildings = [], loot = [], trees = [], cars = [], lamps = [], puddles = [];
    let bid = 0, lid = 0;
    // Zona de acceso reservada frente a cada puerta: ningún edificio, árbol
    // o coche posterior puede tapar la entrada ni el barrido de la hoja.
    function doorApproachRect(b) {
      const o = b.layout && b.layout.openings.find(x => x.kind === 'door');
      if (!o) return null;
      const depth = 200, halfW = 92;
      if (o.side === 0) return { x: o.cx - halfW, y: o.cy - depth, w: halfW * 2, h: depth };
      if (o.side === 2) return { x: o.cx - halfW, y: o.cy, w: halfW * 2, h: depth };
      if (o.side === 3) return { x: o.cx - depth, y: o.cy - halfW, w: depth, h: halfW * 2 };
      return { x: o.cx, y: o.cy - halfW, w: depth, h: halfW * 2 };
    }
    function sideClearance(x, y, w, h, side) {
      const cx = side === 3 ? x : side === 1 ? x + w : x + w / 2;
      const cy = side === 0 ? y : side === 2 ? y + h : y + h / 2;
      const dir = side === 0 ? { x: 0, y: -1 } : side === 1 ? { x: 1, y: 0 } :
        side === 2 ? { x: 0, y: 1 } : { x: -1, y: 0 };
      let clear = 460;
      for (let d = 60; d <= 460; d += 50) {
        const px = cx + dir.x * d, py = cy + dir.y * d;
        if (px < 160 || py < 160 || px > WORLD.w - 160 || py > WORLD.h - 160) { clear = d; break; }
        if (px > river.x - 40 && px < river.x + river.w + 40) { clear = d; break; }
        if (buildings.some(b => px > b.x - 14 && px < b.x + b.w + 14 && py > b.y - 14 && py < b.y + b.h + 14)) {
          clear = d; break;
        }
      }
      // Puerta a la calle: mejor que puerta a un callejón entre edificios.
      const rx = cx + dir.x * 130, ry = cy + dir.y * 130;
      if (roads.some(r => rx >= r.x - 80 && rx <= r.x + r.w + 80 && ry >= r.y - 80 && ry <= r.y + r.h + 80)) clear += 190;
      return clear;
    }
    function addBuilding(type, x, y, w, h, district) {
      const t = BUILDING_TYPES[type];
      const b = { id: 'b' + (bid++), type, label: t.label, x, y, w, h, district,
        doorSide: 2, beds: t.beds || 0, important: !!t.important,
        hue: Math.floor(rnd() * 360), seed: rnd(), lit: false };
      // La puerta mira hacia donde hay sitio de verdad, no a una esquina ni
      // contra el edificio de enfrente. Cada intento de interior se valida
      // con el recorrido BFS; si la entrada falla, se prueba otro lado.
      const sides = [0, 1, 2, 3]
        .map(side => ({ side, score: sideClearance(x, y, w, h, side) + rnd() * 90 }))
        .sort((a, c) => c.score - a.score).map(e => e.side);
      let bestLayout = null, bestProblems = Infinity, sideIdx = 0;
      for (let attempt = 0; attempt < 10; attempt++) {
        b.doorSide = sides[sideIdx % sides.length];
        const layoutRnd = mulberry(hashSeed(String(seedStr) + '-layout-' + b.id + '-' + attempt));
        b.layout = makeLayout(b, layoutRnd);
        const report = validateBuilding({ buildings, cars: [], trees: [] }, b);
        if (report.problems.length < bestProblems) {
          bestProblems = report.problems.length; bestLayout = b.layout;
          b._doorSide = b.doorSide;
        }
        if (report.ok) break;
        if (attempt >= 2 && report.problems.every(pr => pr.startsWith('ventana'))) break;
        if (report.problems.some(pr => /acceso|no-se-entra|no-se-sale|hoja/.test(pr))) sideIdx++;
      }
      b.layout = bestLayout; b.doorSide = b._doorSide; delete b._doorSide;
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
    function overlaps(x, y, w, h) {
      if (x < 340 || y < 280 || x + w > WORLD.w - 340 || y + h > WORLD.h - 280) return true;
      if (x + w > river.x - 90 && x < river.x + river.w + 90) return true;
      for (const r of roads) if (x - 36 < r.x + r.w && x + w + 36 > r.x && y - 36 < r.y + r.h && y + h + 36 > r.y) return true;
      // Entre edificios, callejón mínimo de 76: cabe una persona y el acceso
      // a cualquier ventana de la fachada de enfrente.
      for (const b of buildings) {
        if (x - 76 < b.x + b.w && x + w + 76 > b.x && y - 76 < b.y + b.h && y + h + 76 > b.y) return true;
        const approach = doorApproachRect(b);
        if (approach && rectsOverlap({ x, y, w, h }, approach, 6)) return true;
      }
      return false;
    }
    function place(type, district, w, h) {
      // Candidatos pegados a manzanas y a edificios ya puestos: edificios x2,
      // calles anchas y espacios abiertos amplios, sin tapar puertas ajenas.
      const xs = new Set([district.x + 72, district.x + district.w - w - 72]);
      const ys = new Set([district.y + 72, district.y + district.h - h - 72]);
      for (const r of roads) {
        if (r.vertical) { xs.add(r.x - w - 72); xs.add(r.x + r.w + 72); }
        else { ys.add(r.y - h - 72); ys.add(r.y + r.h + 72); }
      }
      for (const b of buildings) { xs.add(b.x - w - 84); xs.add(b.x + b.w + 84); ys.add(b.y - h - 84); ys.add(b.y + b.h + 84); }
      const candX = [...xs].filter(x => x >= district.x - 90 && x <= district.x + district.w - w + 90);
      const candY = [...ys].filter(y => y >= district.y - 90 && y <= district.y + district.h - h + 90);
      const combos = [];
      for (const x of candX) for (const y of candY) combos.push([x, y]);
      for (let i = combos.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [combos[i], combos[j]] = [combos[j], combos[i]]; }
      for (let i = 0; i < Math.min(combos.length, 2200); i++) {
        const x = combos[i][0] + (rnd() - 0.5) * 36;
        const y = combos[i][1] + (rnd() - 0.5) * 36;
        if (!overlaps(x, y, w, h)) return addBuilding(type, x, y, w, h, district.id);
      }
      for (let tries = 0; tries < 500; tries++) {
        const x = district.x + 72 + rnd() * Math.max(80, district.w - w - 144);
        const y = district.y + 72 + rnd() * Math.max(80, district.h - h - 144);
        if (!overlaps(x, y, w, h)) return addBuilding(type, x, y, w, h, district.id);
      }
      return null;
    }
    const D = id => DISTRICTS.find(d => d.id === id);
    const hospital = place('hospital', D('sanitario'), 1120, 800);
    place('farmacia', D('sanitario'), 680, 520); place('farmacia', D('centro'), 680, 520); place('farmacia', D('residencial'), 680, 520);
    place('armeria', D('centro'), 720, 560); place('comisaria', D('centro'), 860, 660);
    place('supermercado', D('residencial'), 1120, 800); place('supermercado', D('centro'), 1120, 800);
    place('ferreteria', D('industrial'), 820, 640); place('iglesia', D('residencial'), 860, 1080);
    const refugio1 = place('refugio', D('residencial'), 940, 720);
    const refugio2 = place('refugio', D('bosque'), 860, 680);
    const startHome = place('piso', D('residencial'), 720, 580) || buildings[0];
    const escapes = [
      { id: 'helicoptero', label: '🚁 Helicóptero (hospital)', x: hospital ? hospital.x + hospital.w / 2 : 10400, y: hospital ? hospital.y + 140 : 3100, part: 'bateria', specialist: 'Piloto Sara' },
      { id: 'barco', label: '⛵ Barco (puerto)', x: 9600 + rnd() * 1400, y: 9840, part: 'helice', specialist: 'Capitán Iker' },
      { id: 'tren', label: '🚂 Tren (estación)', x: 3500 + rnd() * 1400, y: 7300, part: 'valvula', specialist: 'Maquinista Bruno' },
      { id: 'globo', label: '🎈 Globo (campo de fiestas)', x: 2500 + rnd() * 1800, y: 1520, part: 'lona', specialist: 'Vera' },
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
      place(type, D(did), big ? 810 : 484 + rnd() * 196, big ? 624 : 416 + rnd() * 164);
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
    let litBuilding = refuges.filter(b => litDistance(b) >= 1600 && litDistance(b) <= 4300)
      .sort((a, b) => Math.abs(litDistance(a) - 2900) - Math.abs(litDistance(b) - 2900))[0];
    if (!litBuilding) {
      const candidates = buildings.filter(b => b.id !== startHome.id && ['casa', 'piso', 'refugio', 'cabana'].includes(b.type))
        .sort((a, b) => Math.abs(litDistance(a) - 2900) - Math.abs(litDistance(b) - 2900));
      litBuilding = candidates[0] || refuges[0] || buildings[1];
    }
    if (litBuilding) litBuilding.lit = true;

    const approaches = buildings.map(doorApproachRect).filter(Boolean);
    const inApproach = (x, y, pad) => approaches.some(r => pointInRect(x, y, r, pad || 0));
    for (let i = 0; i < 1250; i++) {
      const inForest = rnd() < 0.62;
      const x = inForest ? 520 + rnd() * 13600 : 640 + rnd() * 12500;
      const y = inForest ? 360 + rnd() * 2240 : 2600 + rnd() * 7000;
      if (x > river.x - 90) continue;
      if (inApproach(x, y, 46)) continue;
      let bad = false;
      for (const r of roads) if (x > r.x - 60 && x < r.x + r.w + 60 && y > r.y - 60 && y < r.y + r.h + 60) { bad = true; break; }
      if (!bad) for (const b of buildings) if (x > b.x - 98 && x < b.x + b.w + 98 && y > b.y - 98 && y < b.y + b.h + 98) { bad = true; break; }
      if (!bad) trees.push({ x, y, r: 34 + rnd() * 42, s: rnd() });
    }
    for (const road of roads) {
      const len = road.vertical ? road.h : road.w;
      for (let d = 360; d < len; d += 1120) {
        const side = (Math.floor(d / 1120) % 2) ? -30 : road.w + 30;
        lamps.push(road.vertical ? { x: road.x + side, y: road.y + d } : { x: road.x + d, y: road.y + side });
      }
      for (let i = 0; i < len / 840; i++) {
        puddles.push(road.vertical
          ? { x: road.x + 26 + rnd() * (road.w - 52), y: road.y + rnd() * road.h, rx: 30 + rnd() * 48, ry: 12 + rnd() * 20 }
          : { x: road.x + rnd() * road.w, y: road.y + 26 + rnd() * (road.h - 52), rx: 40 + rnd() * 62, ry: 12 + rnd() * 20 });
      }
    }
    for (let i = 0; i < 140; i++) {
      const road = roads[Math.floor(rnd() * Math.min(roads.length, 12))];
      const lane = rnd() < 0.5 ? 58 : road.w - 58;
      const x = road.vertical ? road.x + lane : road.x + 120 + rnd() * (road.w - 240);
      const y = road.vertical ? road.y + 120 + rnd() * (road.h - 240) : road.y + lane;
      const car = { x, y, angle: road.vertical ? Math.PI / 2 : 0, hue: Math.floor(rnd() * 360),
        kind: rnd() < 0.25 ? 'furgoneta' : 'coche', s: rnd() };
      if (approaches.some(r => rectsOverlap(carRect(car), r, 18))) continue;
      const cr = carRect(car);
      let blocksWindow = false;
      for (const b of buildings) {
        if (b.x + b.w < cr.x - 90 || b.x > cr.x + cr.w + 90 || b.y + b.h < cr.y - 90 || b.y > cr.y + cr.h + 90) continue;
        for (const o of b.layout.openings) {
          if (o.kind !== 'window') continue;
          const n = o.side === 0 ? { x: 0, y: -1 } : o.side === 1 ? { x: 1, y: 0 } :
            o.side === 2 ? { x: 0, y: 1 } : { x: -1, y: 0 };
          const px = o.cx + n.x * 42, py = o.cy + n.y * 42;
          const dx = Math.max(cr.x - px, 0, px - (cr.x + cr.w));
          const dy = Math.max(cr.y - py, 0, py - (cr.y + cr.h));
          if (Math.hypot(dx, dy) < 24) { blocksWindow = true; break; }
        }
        if (blocksWindow) break;
      }
      if (blocksWindow) continue;
      cars.push(car);
      if (rnd() < 0.3) loot.push({ id: 'l' + (lid++), item: ['comida', 'bebida', 'cinta', 'metal'][Math.floor(rnd() * 4)],
        x: x + (road.vertical ? 86 : 0), y: y + (road.vertical ? 0 : 86), building: null });
    }
    const bikes = [];
    for (let i = 0; i < 10; i++) {
      const road = roads[Math.floor(rnd() * 12)];
      const bx = road.vertical ? road.x - 44 : road.x + rnd() * road.w;
      const by = road.vertical ? road.y + rnd() * road.h : road.y - 44;
      if (inApproach(bx, by, 30)) continue;
      bikes.push({ id: 'bike' + i, kind: i < 7 ? 'bicicleta' : 'patines',
        x: bx, y: by, angle: rnd() * TAU });
    }
    const hordes = [];
    for (let i = 0; i < 9; i++) hordes.push({ x: 1600 + rnd() * 11200, y: 1300 + rnd() * 8200,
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
        (o.kind === 'window' ? 320 : st === 'swing' ? 40 : 0) + (st === 'barricaded' ? 820 : 0) + (penalty || 0);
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
        for (const [x, y] of [[b.x - 78, b.y - 78], [b.x + b.w + 78, b.y - 78], [b.x - 78, b.y + b.h + 78], [b.x + b.w + 78, b.y + b.h + 78]]) {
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
      run: 265, melee: 325, break: 430, shot: 1900, birds: 240, animal: 120 }[kind] || 0;
  }
  function weatherAt(seedStr, day, timeH, x, y) {
    const period = Math.floor(((day || 1) * 24 + (timeH || 9)) / 6);
    const zone = y < 2900 ? 'norte' : y > 9200 ? 'costa' : x > 9400 ? 'este' : 'centro';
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
        x: lit.x + lit.w / 2, y: lit.y + lit.h / 2, building: lit.id, radius: 280 },
      { id: 'refuge', label: 'Habla con quien haya en el refugio.', short: 'Habla en el refugio',
        x: refugePoint.x, y: refugePoint.y, building: refuge.id, radius: 360 },
      { id: 'escape', label: 'Comprueba una vía de escape: ' + escape.label + '.', short: 'Comprueba el escape',
        x: escape.x, y: escape.y, escape: escape.id, radius: 340 },
      { id: 'part', label: 'Busca ' + ITEMS[escape.part].label + ' para ' + escape.label + '.', short: 'Busca ' + ITEMS[escape.part].label,
        x: partLoot ? partLoot.x : escape.x, y: partLoot ? partLoot.y : escape.y, item: escape.part, radius: 220 },
      { id: 'return', label: 'Vuelve al escape y busca a ' + escape.specialist + '.', short: 'Vuelve al escape',
        x: escape.x, y: escape.y, escape: escape.id, radius: 380 },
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

  // ---------- Sonido: lógica pura (el motor WebAudio vive en js/audio.js) ----------
  // Espacialización cenital: el paneo sigue la pantalla (dx del mundo) y la
  // ganancia cae con la distancia; lo que queda a tu espalda o tras un muro
  // (occluded) se oye más bajo y apagado (muffle 0..1 para el filtro).
  function spatialAudio(listener, source, opts) {
    const o = Object.assign({ maxDistance: 900, occluded: false }, opts || {});
    const dx = source.x - listener.x, dy = source.y - listener.y;
    const distance = Math.hypot(dx, dy);
    const maxD = Math.max(60, o.maxDistance);
    const t = clamp(distance / maxD, 0, 1);
    let gain = Math.pow(1 - t, 1.65);
    if (distance < 46) gain = 1;
    let muffle = t * 0.45;
    if (listener.angle != null && distance > 70) {
      const facing = Math.cos(angDiff(Math.atan2(dy, dx), listener.angle));
      if (facing < 0) { gain *= 0.82 + facing * 0.18; muffle += -facing * 0.3; }
    }
    if (o.occluded) { gain *= 0.42; muffle = Math.max(muffle, 0.78); }
    return { distance, pan: clamp(dx / (maxD * 0.72), -0.92, 0.92),
      gain: clamp(gain, 0, 1), muffle: clamp(muffle, 0, 1) };
  }
  // Mezcla de ambientación según clima, interior/exterior y hora. Dentro, el
  // clima se oye amortiguado tras muros y tejado; de noche mandan los grillos
  // y de día, si no llueve, algún pájaro lejano. Niveles 0..1 relativos.
  function weatherAudioMix(kind, opts) {
    const o = Object.assign({ inside: false, night: false }, opts || {});
    const mix = { rain: 0, wind: 0.14, snow: 0, fog: 0, room: 0, birds: 0, crickets: 0, muffle: 0 };
    if (kind === 'rain') { mix.rain = 0.85; mix.wind = 0.3; }
    else if (kind === 'snow') { mix.snow = 0.5; mix.wind = 0.2; mix.muffle = 0.45; }
    else if (kind === 'fog') { mix.fog = 0.55; mix.wind = 0.08; mix.muffle = 0.3; }
    else if (kind === 'wind') { mix.wind = 0.8; }
    if (!o.inside && kind !== 'rain' && kind !== 'snow') {
      if (o.night) mix.crickets = kind === 'fog' ? 0.35 : 0.7;
      else mix.birds = kind === 'wind' ? 0.35 : 0.75;
    }
    if (o.inside) {
      mix.rain *= 0.34; mix.wind *= 0.3; mix.snow *= 0.25; mix.fog *= 0.4;
      mix.birds = 0; mix.crickets *= 0.18; mix.room = 0.65;
      mix.muffle = Math.max(mix.muffle, 0.72);
    }
    return mix;
  }
  // Superficie bajo los pies para pisadas y ruedas: interior por habitación,
  // calle, puente, charco, río, arena, bosque o tierra de granja.
  function surfaceAt(world, x, y) {
    const b = buildingAt(world, x, y);
    if (b) {
      if (b.type === 'cueva') return 'stone';
      const room = b.layout.rooms.find(r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
      if (room && /baño|cocina/.test(room.name)) return 'tile';
      if (['hospital', 'farmacia', 'supermercado', 'oficina', 'comisaria'].includes(b.type)) return 'tile';
      if (['taller', 'almacen', 'ferreteria', 'armeria'].includes(b.type)) return 'concrete';
      return 'wood';
    }
    for (const p of world.puddles || []) {
      const dx = (x - p.x) / Math.max(1, p.rx), dy = (y - p.y) / Math.max(1, p.ry);
      if (dx * dx + dy * dy <= 1) return 'water';
    }
    for (const br of world.bridges || []) {
      if (x >= br.x && x <= br.x + br.w && y >= br.y && y <= br.y + br.h) return 'wood';
    }
    if (world.river && x >= world.river.x && x <= world.river.x + world.river.w) return 'water';
    for (const r of world.roads || []) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.rural ? 'gravel' : 'asphalt';
    }
    const d = districtAt(world, x, y);
    if (d && d.id === 'costa') return 'sand';
    if (d && d.id === 'bosque') return 'leaves';
    if (d && d.id === 'granjas') return 'dirt';
    if (d && ['centro', 'sanitario', 'industrial', 'puerto', 'estacion'].includes(d.id)) return 'concrete';
    return 'grass';
  }
  // Tensión 0..1 para música/latido: peligro cercano manda; salud y
  // cansancio empujan; la noche suma un fondo constante.
  function tensionLevel(s) {
    const o = s || {};
    let t = 0;
    if (o.nearestHunt != null) t += clamp(1 - o.nearestHunt / 620, 0, 1) * 0.62;
    if (o.nearestZombie != null) t += clamp(1 - o.nearestZombie / 520, 0, 1) * 0.22;
    t += clamp((o.hunting || 0) / 5, 0, 1) * 0.28;
    t += clamp(o.horde || 0, 0, 1) * 0.3;
    if (o.health != null && o.health < 45) t += (45 - o.health) / 45 * 0.3;
    if (o.fatigue != null && o.fatigue > 72) t += (o.fatigue - 72) / 28 * 0.18;
    if (o.night) t += 0.1;
    return clamp(t, 0, 1);
  }

  // ---------- Fauna que huye ----------
  // Pájaros y mamíferos pequeños repartidos por densidad de zona: bosque y
  // granjas llenos de vida, centro casi vacío. Huyen del jugador y de los
  // zombis; una bandada que sale volando es ruido y una señal visual de que
  // algo se mueve ahí (también puede delatarte a ti).
  const FAUNA_DENSITY = { // [pájaros, mamíferos] por distrito
    bosque: [110, 70], granjas: [70, 60], costa: [55, 18], residencial: [38, 26],
    puerto: [34, 16], estacion: [22, 14], sanitario: [16, 10], industrial: [14, 18],
    centro: [10, 8],
  };
  function faunaDensity(districtId) {
    const d = FAUNA_DENSITY[districtId] || [8, 6];
    return { birds: d[0], mammals: d[1], total: d[0] + d[1] };
  }
  function generateFauna(world, seedStr) {
    const rnd = mulberry(hashSeed(String(seedStr || world.seed) + '-fauna'));
    const fauna = [];
    let fid = 0;
    function clearSpot(x, y, mammal) {
      if (x < 240 || y < 240 || x > WORLD.w - 240 || y > WORLD.h - 240) return false;
      if (world.river && x > world.river.x - 30 && x < world.river.x + world.river.w + 30) return false;
      for (const b of world.buildings) {
        if (x > b.x - 46 && x < b.x + b.w + 46 && y > b.y - 46 && y < b.y + b.h + 46) return false;
      }
      if (mammal) for (const r of world.roads || []) {
        if (!r.rural && x > r.x - 8 && x < r.x + r.w + 8 && y > r.y - 8 && y < r.y + r.h + 8) return false;
      }
      return true;
    }
    for (const d of world.districts) {
      const dens = faunaDensity(d.id);
      for (let i = 0; i < dens.birds; i++) {
        for (let tries = 0; tries < 14; tries++) {
          const x = d.x + rnd() * d.w, y = d.y + rnd() * d.h;
          if (!clearSpot(x, y, false)) continue;
          fauna.push({ id: 'f' + (fid++), kind: 'pajaro', district: d.id, x, y, homeX: x, homeY: y,
            vx: 0, vy: 0, angle: rnd() * TAU, speed: 0, r: 8, state: 'perch', alt: 0,
            phase: rnd() * TAU, variant: Math.floor(rnd() * 5), fleeT: 0, wanderT: rnd() * 5, tx: x, ty: y });
          break;
        }
      }
      const mammalKinds = d.id === 'centro' || d.id === 'industrial' || d.id === 'puerto'
        ? ['rata', 'gato', 'rata'] : d.id === 'bosque' || d.id === 'granjas'
        ? ['conejo', 'conejo', 'gato', 'rata'] : ['gato', 'conejo', 'rata'];
      for (let i = 0; i < dens.mammals; i++) {
        for (let tries = 0; tries < 14; tries++) {
          const x = d.x + rnd() * d.w, y = d.y + rnd() * d.h;
          if (!clearSpot(x, y, true)) continue;
          const kind = mammalKinds[Math.floor(rnd() * mammalKinds.length)];
          fauna.push({ id: 'f' + (fid++), kind, district: d.id, x, y, homeX: x, homeY: y,
            vx: 0, vy: 0, angle: rnd() * TAU, speed: 0, r: kind === 'rata' ? 7 : 10,
            state: 'graze', alt: 0, phase: rnd() * TAU, variant: Math.floor(rnd() * 4),
            fleeT: 0, wanderT: rnd() * 5, tx: x, ty: y });
          break;
        }
      }
    }
    return fauna;
  }
  // Vector de huida: suma «lejos de cada amenaza» pesado por cercanía y por
  // lo ruidosa/rápida que sea. Devuelve dirección, urgencia 0..1 y la
  // amenaza más cercana; sin amenazas, urgencia 0.
  function faunaFlee(animal, threats) {
    let fx = 0, fy = 0, urgency = 0, nearest = null, nearestD = 1e9;
    const baseRadius = animal.kind === 'pajaro' ? 300 : animal.kind === 'conejo' ? 260 :
      animal.kind === 'gato' ? 230 : 200;
    for (const t of threats || []) {
      const dx = animal.x - t.x, dy = animal.y - t.y;
      const d = Math.hypot(dx, dy);
      const radius = baseRadius * (t.radiusMul || 1) + (t.speed || 0) * 0.55;
      if (d < nearestD) { nearestD = d; nearest = t; }
      if (d > radius) continue;
      const w = Math.pow(1 - d / radius, 1.4) * (t.weight || 1);
      const inv = 1 / Math.max(18, d);
      fx += dx * inv * w; fy += dy * inv * w;
      urgency = Math.max(urgency, clamp(w, 0, 1));
    }
    const m = Math.hypot(fx, fy);
    return { x: m > 0.001 ? fx / m : 0, y: m > 0.001 ? fy / m : 0,
      urgency, nearest, nearestD };
  }

  const api = { TAU, clamp, lerp, dist, angDiff, hashSeed, mulberry, WORLD, WALL, DISTRICTS, BUILDING_TYPES,
    ITEMS, ITEM_CATEGORIES, itemCategory, RECIPES, generateWorld, stepBody, zombiePerceives, noiseRadius, weatherAt, objectiveChain,
    headChance, rhythmJudge, makeInventory, invAdd, invCount, invRemove, canCraft, craft, districtAt, buildingAt,
    doorPos, doorOpening, doorState, openingAt, traversalAt, resolveCollisions, isOpenPoint,
    segmentIntersectsRect, hasLineOfSight, openingCrossed, nextWaypoint, carRect, rectsOverlap,
    DOOR_MAX_ANGLE, makeDoorState, doorStateFor, isDoorKind, doorGeometry, leafSegment,
    doorPush, stepDoor, occluderSegments, visibilityPolygon, pointInPolygon, segmentsCross,
    OPENING_CLEAR, validateBuilding, spatialAudio, weatherAudioMix, surfaceAt, tensionLevel,
    FAUNA_DENSITY, faunaDensity, generateFauna, faunaFlee };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.QueVienenLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
