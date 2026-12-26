// «¡Que vienen!» fases 0 y 1: mapa por distritos + loseta lateral viva.
// Cámara cercana (356×200 sobre lienzo 960×540), plantas de 92, física por
// plataformas/escaleras (L.groundSurface) y niveles largos con giros.
(function () {
  'use strict';
  const L = window.QueVienenLogic;
  const A = window.QueVienenArt;
  const fx = A.createFx();
  let shake = 0, hurtFlash = 0, quality = 0, fpsEma = 60, ambientAcc = 0;
  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  const VW = 356, VH = 200;              // vista mundo cercana: la acción manda
  const RENDER_SCALE = 960 / VW;         // transform del frame (con shake)
  const FLOOR_H = 92;
  const floorY = level => -level * FLOOR_H;
  const SPEED = { walk: 58, run: 118, crouch: 30, zombieWander: 13, zombieChase: 52 };
  const GRAV = 560, JUMP_V = 238, STEP_UP = 16, STEP_DOWN = 20;
  const PLAYER_H = 62, CROUCH_H = 38;
  const $ = id => document.getElementById(id);
  const SAVE_KEY = 'que-vienen-save-v1';

  // ---------- Estado ----------
  let S = null;
  function newGame(seed) {
    seed = seed || ('ciudad-' + Math.floor(Math.random() * 99999));
    const map = L.generateMap(seed);
    S = { seed, map, mode: 'action', px: map.start.x, py: map.start.y,
      minutes: 8 * 60, day: 1, health: 100, fatigue: 10,
      attrs: { fuerza: 3, agilidad: 3, punteria: 3, resistencia: 3, manitas: 3, carisma: 3 },
      inv: {}, weapon: null, visited: {}, tileState: {}, kills: 0, noise: 0 };
    S.visited[L.key(S.px, S.py)] = true;
    enterTile(S.px, S.py, 'center');
    toast('Despiertas en tu piso abandonado. Rompe un mueble, hazte un palo y sal de aquí.');
    save();
  }
  function save() {
    if (!S) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ seed: S.seed, px: S.px, py: S.py,
      minutes: S.minutes, day: S.day, health: S.health, fatigue: S.fatigue, attrs: S.attrs,
      inv: S.inv, weapon: S.weapon, visited: S.visited, tileState: S.tileState, kills: S.kills })); } catch (e) {}
  }
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY); if (!raw) return false;
      const d = JSON.parse(raw);
      S = Object.assign({}, d, { map: L.generateMap(d.seed), mode: 'explore', noise: 0 });
      toast('Partida continuada. Semilla ' + S.seed);
      return true;
    } catch (e) { return false; }
  }
  const tileAt = (x, y) => (x < 0 || y < 0 || x >= L.W || y >= L.H) ? null : S.map.tiles[y * L.W + x];
  const curTile = () => tileAt(S.px, S.py);
  function fmtTime() {
    const h = Math.floor(S.minutes / 60) % 24, m = Math.floor(S.minutes % 60);
    return 'Día ' + S.day + ' · ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }
  function advance(min) {
    S.minutes += min;
    while (S.minutes >= 24 * 60) { S.minutes -= 24 * 60; S.day++; }
    S.fatigue = L.clamp(S.fatigue + min * 0.055, 0, 100);
  }
  const isNight = () => { const h = S.minutes / 60; return h < 7 || h >= 20; };

  // ---------- Generación de la loseta de acción ----------
  // Plataformas {x1,x2,y,kind,level}, escaleras {x1,y1 abajo, x2,y2 arriba},
  // vigas bajas {x1,x2,y=borde inferior,baseY}, cajas {x,w,topY,baseY}.
  // Determinista por semilla de loseta; siempre transitable: escaleras en
  // zigzag alternando lados, aterrizaje sobre plataforma en cada planta.
  const BUILDING = ['inicio','casa','piso','tienda','supermercado','farmacia','clinica','hospital','armeria','comisaria','ferreteria','taller','almacen','fabrica','oficina','hotel','restaurante','colegio','iglesia','gasolinera','cabana','faro','estacion'];
  const IMPORTANT = ['hospital','supermercado','armeria','comisaria','farmacia','estacion','faro','hotel','colegio'];
  const WIDTHS = { hospital: 2100, estacion: 2000, supermercado: 1900, puerto: 1900, bosque: 1850,
    hotel: 1800, colegio: 1800, parque: 1800, playa: 1800, oficina: 1750, fabrica: 1750,
    almacen: 1750, calle: 1700, costa: 1700, lago: 1650, piso: 1600, puente: 1600, iglesia: 1550,
    clinica: 1550, comisaria: 1550, taller: 1550, casa: 1500, inicio: 1500, tienda: 1500,
    ferreteria: 1500, restaurante: 1500, farmacia: 1450, armeria: 1450, gasolinera: 1450,
    cabana: 1400, faro: 1400 };
  // min/max = plantas; roof = planta superior parcial (tejado/balcón/altillo/coro).
  // Sótano (-1) en edificios grandes; tejado en casas/pisos y grandes.
  function levelSpec(type) {
    switch (type) {
      case 'hospital': case 'hotel': case 'oficina': return { min: -1, max: 3, roof: 3 };
      case 'estacion': return { min: -1, max: 2, roof: 2 };
      case 'supermercado': case 'fabrica': case 'almacen': return { min: -1, max: 1, roof: null };
      case 'piso': return { min: 0, max: 3, roof: 3 };
      case 'faro': return { min: 0, max: 3, roof: 3 };
      case 'inicio': case 'casa': case 'colegio': return { min: 0, max: 2, roof: 2 };
      case 'cabana': case 'iglesia': return { min: 0, max: 1, roof: 1 };
      default: return BUILDING.includes(type) ? { min: 0, max: 1, roof: null } : { min: 0, max: 0, roof: null };
    }
  }

  function generateScene(t, rng) {
    const indoor = BUILDING.includes(t.type);
    const W = WIDTHS[t.type] || 1500;
    const spec = levelSpec(t.type);
    const platforms = [], stairs = [], beams = [], crates = [], turns = [];
    const levels = [];
    for (let lv = spec.min; lv <= spec.max; lv++) levels.push(lv);

    if (indoor) {
      // Escaleras en zigzag: una por salto de planta, alternando lado.
      const firstDir = rng() < 0.5 ? 1 : -1;
      const stairByFrom = {};
      for (let lv = spec.min; lv < spec.max; lv++) {
        const dir = firstDir * (((lv - spec.min) % 2) ? -1 : 1);
        const run = 118;
        const x1 = dir > 0 ? 150 + rng() * 200 : W - 150 - rng() * 200;
        const st = { x1, y1: floorY(lv), x2: x1 + dir * run, y2: floorY(lv + 1), fromLevel: lv, toLevel: lv + 1 };
        stairs.push(st); stairByFrom[lv] = st;
      }
      for (const lv of levels) {
        let segs;
        if (lv === 0) {
          // Planta calle completa, salvo el hueco de la escalera al sótano.
          const down = stairByFrom[-1];
          segs = down ? [[0, Math.min(down.x1, down.x2)], [Math.max(down.x1, down.x2), W]] : [[0, W]];
        } else if (lv === spec.min) { // sótano: desde el pie de su escalera hacia el fondo
          const st = stairByFrom[lv];
          segs = [st.x2 > st.x1 ? [0, st.x1 + 36] : [st.x1 - 36, W]];
        } else { // plantas altas: desde el desembarco de la escalera hasta el fondo
          const st = stairByFrom[lv - 1];
          let a = st.x2 > st.x1 ? st.x2 : 0, b = st.x2 > st.x1 ? W : st.x2;
          if (lv === spec.roof) { // tejado parcial: no llega al borde contrario
            if (st.x2 > st.x1) b = W - 170 - rng() * 130; else a = 170 + rng() * 130;
          }
          segs = [[a, b]];
          // Hueco extra en plantas intermedias: segmenta y obliga a saltar/caer.
          if (lv > 0 && lv < spec.max && rng() < 0.75) {
            const dep = stairByFrom[lv];
            for (let tries = 0; tries < 12; tries++) {
              const gw = 56 + rng() * 18, gx = a + 280 + rng() * Math.max(60, (b - a) - 560 - gw);
              if (dep && Math.abs(gx + gw / 2 - dep.x1) < 190) continue;
              segs = [[a, gx], [gx + gw, b]]; break;
            }
          }
        }
        for (const [a, b] of segs) if (b - a > 40)
          platforms.push({ x1: a, x2: b, y: floorY(lv), kind: lv === spec.roof ? 'roof' : 'floor', level: lv });
      }
      // Entreplanta/balcón a media altura con escalerilla, en muchos edificios.
      if (spec.max >= 1 && rng() < 0.55) {
        const lv = spec.max > 1 && rng() < 0.5 ? 1 : 0;
        const len = 260 + rng() * 120, mx = W * 0.32 + rng() * W * 0.28, my = floorY(lv) - FLOOR_H / 2;
        const fromLeft = rng() < 0.5;
        const st = fromLeft
          ? { x1: mx - 64, y1: floorY(lv), x2: mx, y2: my, fromLevel: lv, toLevel: lv + 0.5 }
          : { x1: mx + len + 64, y1: floorY(lv), x2: mx + len, y2: my, fromLevel: lv, toLevel: lv + 0.5 };
        const clash = stairs.some(s => Math.abs(s.x1 - st.x1) < 150 || Math.abs(s.x2 - st.x2) < 150);
        if (!clash) {
          platforms.push({ x1: mx, x2: mx + len, y: my, kind: 'entreplanta', level: lv });
          stairs.push(st);
        }
      }
      // Vigas bajas: obligan a agacharse (hueco libre 44 < alto 62, > agachado 38).
      const nBeams = 1 + (rng() < 0.55 ? 1 : 0);
      for (let i = 0; i < nBeams; i++) {
        const lv = Math.floor(rng() * Math.max(1, spec.max));
        const bw = 100 + rng() * 70, cx = 260 + rng() * (W - 520);
        if (stairs.some(s => cx > Math.min(s.x1, s.x2) - 60 && cx < Math.max(s.x1, s.x2) + 60)) continue;
        if (platforms.some(p => p.kind === 'entreplanta' && cx > p.x1 - 40 && cx < p.x2 + 40 && Math.abs(p.y - (floorY(lv) - 46)) < 4)) continue;
        beams.push({ x1: cx - bw / 2, x2: cx + bw / 2, y: floorY(lv) - 44, baseY: floorY(lv), level: lv });
      }
    } else {
      // Exterior: suelo continuo + desniveles (rocas, coches, toldos, pasarelas).
      platforms.push({ x1: 0, x2: W, y: 0, kind: 'ground', level: 0 });
      const kinds = { parque: ['roca', 'pasarela', 'roca'], bosque: ['roca', 'roca', 'pasarela'],
        calle: ['coche', 'toldo', 'pasarela'], puerto: ['pasarela', 'coche', 'roca'],
        playa: ['roca', 'toldo', 'roca'], costa: ['roca', 'pasarela', 'roca'],
        puente: ['pasarela', 'roca', 'pasarela'], lago: ['roca', 'pasarela', 'roca'] }[t.type] || ['roca', 'coche', 'toldo'];
      for (let zone = 0; zone < 3; zone++) {
        if (rng() < 0.18) continue;
        const kind = kinds[Math.floor(rng() * kinds.length)];
        const h = kind === 'pasarela' ? FLOOR_H : kind === 'toldo' ? 54 : kind === 'coche' ? 38 : 30 + rng() * 16;
        const len = kind === 'pasarela' ? 300 + rng() * 120 : 150 + rng() * 130;
        const cx = W * (0.22 + zone * 0.28) + (rng() - 0.5) * 140;
        const a = L.clamp(cx - len / 2, 130, W - 130 - len), b = a + len;
        platforms.push({ x1: a, x2: b, y: -h, kind, level: kind === 'pasarela' ? 1 : 0 });
        const run = h > 60 ? 118 : 64;
        const mkStair = left => left
          ? { x1: a - run, y1: 0, x2: a, y2: -h, fromLevel: 0, toLevel: h / FLOOR_H }
          : { x1: b + run, y1: 0, x2: b, y2: -h, fromLevel: 0, toLevel: h / FLOOR_H };
        stairs.push(mkStair(rng() < 0.5));
        if (kind === 'pasarela' && rng() < 0.6) stairs.push(mkStair(stairs[stairs.length - 1].x2 === a ? false : true));
      }
      if ((t.type === 'bosque' || t.type === 'parque') && rng() < 0.6) { // rama baja
        const cx = W * (0.3 + rng() * 0.4);
        beams.push({ x1: cx - 60, x2: cx + 60, y: -44, baseY: 0, level: 0 });
      }
    }

    // Cajas: colisión lateral si no saltas encima; también sirven de peldaño.
    const nCrates = indoor ? 3 + Math.floor(rng() * 3) : 2 + Math.floor(rng() * 3);
    for (let i = 0; i < nCrates; i++) {
      const spot = pickSpot(rng, { platforms, stairs, beams, crates, placed: [], width: W, margin: 240 });
      if (!spot) continue;
      const w = 36 + rng() * 10, h = 30 + rng() * 10;
      const crate = { x: spot.x, w, topY: spot.y - h, baseY: spot.y, level: spot.level };
      crates.push(crate);
      platforms.push({ x1: crate.x - w / 2, x2: crate.x + w / 2, y: crate.topY, kind: 'crate', level: spot.level });
    }

    // Giros en L/U: arcos donde cambia el fondo (solo visual, para art.js).
    const nTurns = 1 + (W > 1700 ? 1 : 0) + (rng() < 0.3 ? 1 : 0);
    for (let i = 0; i < nTurns; i++) turns.push(W * (i + 1) / (nTurns + 1) + (rng() - 0.5) * 160);
    turns.sort((a, b) => a - b);

    return { tile: t, indoor, width: W, levels, floors: levels.length, minLevel: spec.min,
      maxLevel: spec.max, platforms, stairs, beams, crates, turns };
  }

  // Punto sobre una plataforma real, lejos de escaleras/cajas/vigas y de lo ya puesto.
  function pickSpot(rng, o) {
    const eligible = o.platforms.filter(p => p.kind !== 'crate' && p.x2 - p.x1 > 100 &&
      (!o.groundOnly || (p.level === 0 && (p.kind === 'floor' || p.kind === 'ground'))));
    if (!eligible.length) return null;
    const total = eligible.reduce((s, p) => s + (p.x2 - p.x1), 0);
    for (let tries = 0; tries < 70; tries++) {
      let r = rng() * total, p = eligible[0];
      for (const q of eligible) { r -= q.x2 - q.x1; if (r <= 0) { p = q; break; } }
      let lo = p.x1 + 36, hi = p.x2 - 36;
      if (o.nearX != null) { lo = Math.max(lo, o.nearX); hi = Math.min(hi, o.nearX + (o.nearRange || 300)); }
      if (o.margin && p.level === 0) { lo = Math.max(lo, o.margin); hi = Math.min(hi, o.width - o.margin); }
      if (hi <= lo) continue;
      const x = lo + rng() * (hi - lo);
      if (o.stairs.some(s => x > Math.min(s.x1, s.x2) - 26 && x < Math.max(s.x1, s.x2) + 26 && p.y > s.y2 - 6)) continue;
      if (o.crates.some(c => Math.abs(x - c.x) < 48 && Math.abs(p.y - c.baseY) < 50)) continue;
      if (o.beams.some(b => x > b.x1 - 14 && x < b.x2 + 14 && Math.abs(p.y - b.baseY) < 4)) continue;
      if (o.spawnX != null && Math.abs(x - o.spawnX) < (o.minSpawnDist || 0) && Math.abs(p.y) < 60) continue;
      if (o.placed.some(q => Math.abs(x - q.x) < 78 && Math.abs(p.y - q.y) < 52)) continue;
      return { x, y: p.y, level: p.level, platform: p };
    }
    return null;
  }

  function enterTile(x, y, from) {
    const t = tileAt(x, y); if (!t) return;
    S.px = x; S.py = y; S.visited[L.key(x, y)] = true;
    const rng = L.makeRng(S.seed + ':' + x + ',' + y);
    const st = S.tileState[L.key(x, y)] || (S.tileState[L.key(x, y)] = { looted: {}, broken: {}, dead: 0 });
    const geo = generateScene(t, rng);
    const W = geo.width;
    let spawnX = from === 'right' ? W - 76 : from === 'left' ? 76 : (t.type === 'inicio' ? 130 : 180);
    // Spawn despejado: suelo a ras de calle, fuera de escaleras/cajas/vigas
    // y del hueco del sótano.
    const spawnClear = x => {
      const s = L.groundSurface(geo.platforms, [], x, 0, 0);
      return s && s.y === 0 &&
        !geo.stairs.some(q => q.y1 === 0 && x > Math.min(q.x1, q.x2) - 12 && x < Math.max(q.x1, q.x2) + 12) &&
        !geo.crates.some(c => c.baseY === 0 && Math.abs(x - c.x) < c.w / 2 + 16) &&
        !geo.beams.some(b => b.baseY === 0 && x > b.x1 - 12 && x < b.x2 + 12);
    };
    if (!spawnClear(spawnX)) {
      for (let d = 40; d < W; d += 40) {
        if (spawnX + d < W - 60 && spawnClear(spawnX + d)) { spawnX += d; break; }
        if (spawnX - d > 60 && spawnClear(spawnX - d)) { spawnX -= d; break; }
      }
    }
    const placed = [];
    const spotOpts = { platforms: geo.platforms, stairs: geo.stairs, beams: geo.beams,
      crates: geo.crates, placed, width: W, spawnX };
    // Loot escaso: edificio 1-3, lugar importante 2-4, exterior 0-2, inicio 1.
    const important = !!t.landmark || IMPORTANT.includes(t.type);
    let nCont, nFur;
    if (t.type === 'inicio') { nCont = 1; nFur = 1 + (rng() < 0.5 ? 1 : 0); }
    else if (important) { nCont = 2 + Math.floor(rng() * 3); nFur = 2; }
    else if (geo.indoor) { nCont = 1 + Math.floor(rng() * 3); nFur = 1 + Math.floor(rng() * 2); }
    else { nCont = rng() < 0.3 ? 0 : rng() < 0.68 ? 1 : 2; nFur = rng() < 0.45 ? 0 : 1; }
    const containers = [], furniture = [], zombies = [];
    for (let i = 0; i < nCont; i++) {
      const near = t.type === 'inicio' ? { groundOnly: true, nearX: spawnX + 150, nearRange: 320 } : {};
      const s = pickSpot(rng, Object.assign({}, spotOpts, near, { minSpawnDist: 90 })) ||
                pickSpot(rng, Object.assign({}, spotOpts, { minSpawnDist: 0 }));
      if (!s) continue;
      containers.push({ id: i, x: s.x, y: s.y, level: s.level, looted: !!st.looted[i],
        kind: ['📦','🧺','🗄️','🧊'][Math.floor(rng() * 4)] });
      placed.push(s);
    }
    for (let i = 0; i < nFur; i++) {
      // En el inicio, un mueble rompible garantizado cerca: el palo fácil (§5).
      const near = t.type === 'inicio' && i === 0 ? { groundOnly: true, nearX: spawnX + 70, nearRange: 240 } : {};
      const s = pickSpot(rng, Object.assign({}, spotOpts, near, { minSpawnDist: 56 })) ||
                pickSpot(rng, Object.assign({}, spotOpts, { minSpawnDist: 0 }));
      if (!s) continue;
      const kinds = geo.indoor ? ['🪑','🛋️','🪵'] : ['🌳','🪵','🪑'];
      furniture.push({ id: i, x: s.x, y: s.y, level: s.level, broken: !!st.broken[i],
        kind: kinds[Math.floor(rng() * kinds.length)] });
      placed.push(s);
    }
    const info = L.TILE_INFO[t.type];
    let nz = info.zombies[0] + Math.floor(rng() * (info.zombies[1] - info.zombies[0] + 1));
    nz = Math.max(0, nz - (st.dead || 0));
    if (t.type === 'inicio') nz = Math.max(0, 1 - (st.dead || 0)); // salida no trivial, pero justa
    for (let i = 0; i < nz; i++) {
      const s = pickSpot(rng, Object.assign({}, spotOpts, { minSpawnDist: 270, placed: [] })) ||
                pickSpot(rng, Object.assign({}, spotOpts, { minSpawnDist: 150, placed: [] }));
      if (!s) continue;
      zombies.push({ x: s.x, y: s.y, vx: 0, vy: 0, grounded: true, groundY: s.y, level: s.level,
        hp: 3, state: 'wander', dir: rng() < .5 ? -1 : 1, t: rng() * 3, down: 0, atkCd: 0,
        atkAnim: 0, hue: Math.floor(rng() * 360), variant: Math.floor(rng() * 24) });
    }
    scene = Object.assign(geo, { containers, furniture, zombies, camX: 0, camY: 0, look: 0,
      exitOpen: false, msg: '',
      player: { x: spawnX, y: 0, vx: 0, vy: 0, grounded: true, groundY: 0,
        dir: from === 'right' ? -1 : 1, atkCd: 0, hurtCd: 0, crouch: false, walk: 0,
        moving: false, running: false, atkAnim: 0, pushAnim: 0, lootAnim: 0, hurtAnim: 0, drive: null } });
    snapCamera();
    S.mode = 'action';
    updateHud();
  }
  let scene = null;
  function tileState() { return S.tileState[L.key(S.px, S.py)]; }

  // ---------- Cámara cercana ----------
  function camTarget() {
    const p = scene.player;
    return { x: p.x - VW / 2 + scene.look + p.vx * 0.22,
             y: p.y - VH * 0.62 + L.clamp(p.vy * 0.06, -14, 18) }; // jugador bajo el centro
  }
  function clampCam() {
    scene.camX = L.clamp(scene.camX, 0, Math.max(0, scene.width - VW));
    const top = floorY(scene.maxLevel) - 112, bottom = floorY(scene.minLevel) + 64;
    scene.camY = bottom - top <= VH ? (top + bottom) / 2 - VH / 2
      : L.clamp(scene.camY, top, bottom - VH);
  }
  function snapCamera() {
    scene.look = scene.player.dir * 34;
    const tg = camTarget(); scene.camX = tg.x; scene.camY = tg.y; clampCam();
  }
  function updateCamera(dt) {
    const p = scene.player;
    scene.look += (p.dir * 42 - scene.look) * (1 - Math.exp(-dt * 2.4)); // anticipación
    const tg = camTarget();
    scene.camX += (tg.x - scene.camX) * (1 - Math.exp(-dt * 5));
    scene.camY += (tg.y - scene.camY) * (1 - Math.exp(-dt * 4));
    clampCam();
  }

  // ---------- Entrada ----------
  const keys = {};
  let joy = { x: 0, y: 0, active: false };
  addEventListener('keydown', e => {
    keys[e.key.toLowerCase()] = true;
    if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase())) e.preventDefault();
    if (S.mode === 'explore') {
      const d = { arrowup:[0,-1], w:[0,-1], arrowdown:[0,1], s:[0,1], arrowleft:[-1,0], a:[-1,0], arrowright:[1,0], d:[1,0] }[e.key.toLowerCase()];
      if (d) moveExplore(S.px + d[0], S.py + d[1]);
      if (e.key === 'Enter' || e.key.toLowerCase() === 'e') enterTile(S.px, S.py, 'center');
    } else {
      if (e.key.toLowerCase() === 'e') interact();
      if (e.key.toLowerCase() === 'f') push();
      if (e.key.toLowerCase() === 'j') attack();
      if (e.key === ' ') jump();
      if (e.key.toLowerCase() === 'm') toExplore();
    }
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  cv.addEventListener('pointerdown', e => {
    const r = cv.getBoundingClientRect();
    const mx = (e.clientX - r.left) / r.width * VW, my = (e.clientY - r.top) / r.height * VH;
    if (S.mode === 'explore') {
      const c = exploreCellAt(mx, my); if (c) moveExplore(c.x, c.y);
    } else attack();
  });
  // Joystick + botones táctiles
  const joyEl = $('joy'), knob = $('joy-knob');
  function joyMove(e) {
    const r = joyEl.getBoundingClientRect();
    let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
    joy.x = dx; joy.y = dy;
    knob.style.left = (33 + dx * 30) + 'px'; knob.style.top = (33 + dy * 30) + 'px';
  }
  joyEl.addEventListener('pointerdown', e => { joy.active = true; joyEl.setPointerCapture(e.pointerId); joyMove(e); });
  joyEl.addEventListener('pointermove', e => { if (joy.active) joyMove(e); });
  const joyEnd = () => { joy.active = false; joy.x = joy.y = 0; knob.style.left = '33px'; knob.style.top = '33px'; };
  joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
  document.querySelectorAll('#touchbtns button').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault();
      ({ attack, interact, push, jump })[b.dataset.act](); });
  });
  if ('ontouchstart' in window) $('touch').classList.remove('hidden');

  // ---------- Exploración ----------
  function moveExplore(x, y) {
    const t = tileAt(x, y); if (!t) return;
    if (Math.abs(x - S.px) + Math.abs(y - S.py) !== 1) {
      if (x === S.px && y === S.py) enterTile(x, y, 'center');
      return;
    }
    if (L.TILE_INFO[t.type].blocked) { toast(t.type === 'rio' ? 'El río solo se cruza por los puentes 🌉' : 'El mar no se cruza a nado.'); return; }
    S.px = x; S.py = y; S.visited[L.key(x, y)] = true;
    advance(10); // un turno = 10 minutos (diseño §3.1)
    toast(L.TILE_INFO[t.type].icon + ' ' + (t.landmark || L.TILE_INFO[t.type].name) + ' — pulsa Entrar / E para bajar a la calle.');
    save(); updateHud();
  }
  function toExplore() { S.mode = 'explore'; save(); updateHud(); }
  const CELL = 22; // mapa legible en la vista 356×200
  function exploreOrigin() {
    return { ox: VW / 2 - (S.px + 0.5) * CELL, oy: VH / 2 - (S.py + 0.5) * CELL };
  }
  function exploreCellAt(mx, my) {
    const { ox, oy } = exploreOrigin();
    const x = Math.floor((mx - ox) / CELL), y = Math.floor((my - oy) / CELL);
    return tileAt(x, y) ? { x, y } : null;
  }

  // ---------- Acción: interactuar, combatir (distancia en x e y) ----------
  const sx = x => x - scene.camX, sy = y => y - scene.camY;
  function nearest(list, maxDx, maxDy) {
    const p = scene.player; let best = null, bd = 1e9;
    for (const o of list) {
      const dx = Math.abs(o.x - p.x), dy = Math.abs(o.y - p.y);
      if (dx > maxDx || dy > maxDy) continue;
      const d = Math.hypot(dx, dy);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }
  function interact() {
    if (S.mode !== 'action' || !scene) return;
    const st = tileState();
    const c = nearest(scene.containers.filter(c => !c.looted), 36, 42);
    if (c) {
      c.looted = true; st.looted[c.id] = true; S.noise = Math.max(S.noise, 0.3);
      scene.player.lootAnim = 0.55;
      fx.burst(sx(c.x), sy(c.y) - 24, 'sparkle', 16, quality);
      const loot = L.lootFor(Math.random, L.TILE_INFO[scene.tile.type].loot);
      loot.forEach(([id]) => { S.inv[id] = (S.inv[id] || 0) + 1; });
      toast('Saqueas: ' + loot.map(l => l[1]).join(', '));
      save(); updateHud(); return;
    }
    const f = nearest(scene.furniture.filter(f => !f.broken), 36, 42);
    if (f) {
      f.broken = true; st.broken[f.id] = true; S.noise = Math.max(S.noise, 0.7);
      scene.player.atkAnim = 0.4; shake = Math.max(shake, 2.2);
      fx.burst(sx(f.x), sy(f.y) - 12, 'dust', 18, quality);
      fx.burst(sx(f.x), sy(f.y) - 16, 'splinter', 14, quality);
      fx.pop(sx(f.x), sy(f.y) - 52, '¡CRAC!', '#e4572e');
      if (!S.weapon) { S.weapon = 'palo'; toast('¡Rompiendo el mueble te haces un palo! 🏏 Ahora a por la cabeza.'); }
      else { S.inv.madera = (S.inv.madera || 0) + 1; toast('+🪵 Madera (y ruido: los zombis lo han oído)'); }
      save(); updateHud(); return;
    }
    toast('Nada que saquear o romper cerca. Acércate a 📦 o a un mueble y pulsa E.');
  }
  function jump() {
    const p = scene && scene.player;
    if (p && p.grounded) { p.vy = -JUMP_V; p.grounded = false; p.drive = null; p.onStair = false; p.stairRef = null; p.y -= 1; }
  }
  function push() {
    if (S.mode !== 'action' || !scene) return;
    const p = scene.player;
    const z = nearest(scene.zombies.filter(z => z.hp > 0), 46, 44);
    if (!z) { toast('Empujas el aire.'); return; }
    p.pushAnim = 0.32;
    z.x = L.clamp(z.x + p.dir * 46, 20, scene.width - 20); S.noise = Math.max(S.noise, 0.4);
    fx.burst(sx(z.x), sy(z.y) - 22, 'dust', 8, quality);
    fx.pop(sx(z.x), sy(z.y) - 58, '¡ZAS!', '#57e6ff');
    if (Math.random() < 0.45 && z.down <= 0) { z.down = 3.5; toast('¡Derribado! Remátalo ahora (85 % a la cabeza).'); }
    else toast('Lo apartas. ¡Corre o remata!');
  }
  function attack() {
    if (S.mode !== 'action' || !scene) return;
    const p = scene.player;
    if (p.atkCd > 0) return;
    p.atkCd = 0.45; p.atkAnim = 0.38; S.noise = Math.max(S.noise, 0.7);
    const z = nearest(scene.zombies.filter(z => z.hp > 0), 54, 46);
    if (!z) return;
    const down = z.down > 0;
    const hit = L.resolveHit(Math.random, { down, fuerza: S.attrs.fuerza, punteria: S.attrs.punteria,
      damage: S.weapon ? 2 : 1, knockChance: S.weapon ? 0.45 : 0.3 });
    fx.burst(sx(z.x), sy(z.y) - (down ? 12 : 38), 'blood', hit.head ? 30 : 18, quality);
    fx.pop(sx(z.x), sy(z.y) - 66, hit.head ? '¡PAM!' : (hit.knock ? '¡TUMBADO!' : '¡POF!'), hit.head ? '#c22e3a' : '#ffd23f');
    if (hit.head || hit.knock) shake = Math.max(shake, hit.head ? 3 : 2);
    if (hit.head) {
      z.hp = 0; S.kills++; tileState().dead = (tileState().dead || 0) + 1;
      toast(down ? '💀 Remate en la cabeza. Uno menos.' : '💀 ¡A la cabeza! Zombi muerto.');
      save();
    } else {
      z.hp -= hit.damage; z.state = 'chase';
      if (z.hp <= 0) { z.hp = 1; z.down = 4; toast('Tambaleándose… derribado, pero no muerto. ¡La cabeza!'); }
      else if (hit.knock) { z.down = 3.5; toast('Golpe al cuerpo: ¡derribado! Remata.'); }
      else toast('Golpe al cuerpo: lo ralentiza, no lo mata.');
    }
    updateHud();
  }
  function exitPrompt() {
    const dirs = [['⬆️ Norte', 0, -1], ['⬇️ Sur', 0, 1], ['⬅️ Oeste', -1, 0], ['➡️ Este', 1, 0]];
    showPanel('<h2>Salir de la loseta</h2><p>¿A qué loseta adyacente avanzas?</p><div class="row">' +
      dirs.map(([label, dx, dy], i) => {
        const t = tileAt(S.px + dx, S.py + dy);
        const dis = !t || L.TILE_INFO[t.type].blocked;
        return '<button data-exit="' + i + '"' + (dis ? ' disabled style="opacity:.4"' : '') + '>' + label +
          '<br><small>' + (t ? L.TILE_INFO[t.type].icon + ' ' + (t.landmark || L.TILE_INFO[t.type].name) : '—') + '</small></button>';
      }).join('') + '</div><div class="row"><button data-exit="stay">Quedarme</button></div>');
    document.querySelectorAll('[data-exit]').forEach(b => b.onclick = () => {
      hidePanel();
      if (b.dataset.exit === 'stay') {
        scene.player.x = scene.player.x < scene.width / 2 ? 54 : scene.width - 54;
        scene.player.vx = 0; scene.exitOpen = false; return;
      }
      const [, dx, dy] = dirs[+b.dataset.exit];
      advance(10); enterTile(S.px + dx, S.py + dy, dx > 0 ? 'left' : dx < 0 ? 'right' : 'center'); save();
    });
  }

  // ---------- Física por plataformas ----------
  // Apoyo/gravedad compartidos: caminar por escaleras interpola la pendiente;
  // sobre un hueco no hay superficie cercana y se cae a la planta de abajo.
  // La pendiente solo es superficie si estás «en la escalera» (entraste por un
  // extremo caminando, con W/S/joystick, o el zombi persiguiendo). Si no, la
  // escalera queda al fondo y pasas por debajo sin subirte a ella sin querer.
  function stairSurface(e) {
    if (!e.onStair || !e.stairRef) return [];
    const s = e.stairRef;
    if (e.x < Math.min(s.x1, s.x2) - 30 || e.x > Math.max(s.x1, s.x2) + 30) {
      e.onStair = false; e.stairRef = null; return [];
    }
    return [s];
  }
  function maybeEnterStair(e, moveDir) {
    if (e.onStair || !e.grounded || !moveDir) return;
    if (e.stairGrace && Math.abs(e.x - e.stairGrace.x1) > 72 && Math.abs(e.x - e.stairGrace.x2) > 72)
      e.stairGrace = null; // ya se alejó de la escalera de la que salió
    for (const s of scene.stairs) {
      if (s === e.stairGrace) continue;
      const sgn = Math.sign(s.x2 - s.x1) || 1;
      // Entrada solo llegando desde fuera del tramo, hacia el interior.
      const atBottom = Math.abs(e.y - s.y1) < 10 && Math.abs(e.x - s.x1) < 17 && moveDir === sgn &&
        (sgn > 0 ? e.x < s.x1 + 3 : e.x > s.x1 - 3);
      const atTop = Math.abs(e.y - s.y2) < 10 && Math.abs(e.x - s.x2) < 17 && moveDir === -sgn &&
        (sgn > 0 ? e.x > s.x2 - 3 : e.x < s.x2 + 3);
      if (atBottom || atTop) { e.onStair = true; e.stairRef = s; return; }
    }
  }
  function stepVertical(e, dt) {
    const stairs = stairSurface(e);
    if (e.grounded) {
      const surf = L.groundSurface(scene.platforms, stairs, e.x, e.y, STEP_UP);
      if (surf && surf.y <= e.y + STEP_DOWN) { e.y = surf.y; e.vy = 0; e.groundY = surf.y; return; }
      e.grounded = false; e.vy = 0; // hueco: a caer
    }
    const prevY = e.y;
    e.vy += GRAV * dt; e.y += e.vy * dt;
    if (e.vy >= 0) {
      const surf = L.groundSurface(scene.platforms, stairs, e.x, prevY, 0);
      if (surf && e.y >= surf.y) { e.y = surf.y; e.vy = 0; e.grounded = true; e.groundY = surf.y; }
    }
    if (e.y > floorY(scene.minLevel) + 240) { e.y = floorY(scene.minLevel); e.vy = 0; e.grounded = true; } // red de seguridad
  }
  // Colisión lateral del jugador con cajas y vigas bajas.
  function collideHorizontal(p, oldX, newX) {
    for (const c of scene.crates) {
      if (p.y <= c.topY + 8 || p.y > c.baseY + 6) continue; // encima o por debajo: pasa
      const a = c.x - c.w / 2 - 7, b = c.x + c.w / 2 + 7;
      if (newX > a && newX < b) return oldX <= a ? a : oldX >= b ? b : (newX - a < b - newX ? a : b);
    }
    const headY = p.y - (p.crouch ? CROUCH_H : PLAYER_H);
    for (const bm of scene.beams) {
      if (headY >= bm.y || p.y <= bm.y) continue; // agachado pasa; por encima también
      const a = bm.x1 - 7, b = bm.x2 + 7;
      if (newX > a && newX < b) return oldX <= a ? a : oldX >= b ? b : (newX - a < b - newX ? a : b);
    }
    return newX;
  }
  const underBeam = p => scene.beams.some(bm => p.x > bm.x1 - 7 && p.x < bm.x2 + 7 &&
    p.y - PLAYER_H < bm.y && p.y > bm.y);
  // Escalera cercana en el sentido pedido (+1 subir, -1 bajar), o null.
  function stairNear(p, dir) {
    let best = null, bd = 1e9;
    for (const s of scene.stairs) {
      const lo = Math.min(s.x1, s.x2) - 44, hi = Math.max(s.x1, s.x2) + 44;
      if (p.x < lo || p.x > hi || p.y < s.y2 - 12 || p.y > s.y1 + 12) continue;
      const targetY = dir > 0 ? s.y2 : s.y1;
      if (Math.abs(p.y - targetY) < 5 && Math.abs(p.x - (dir > 0 ? s.x2 : s.x1)) < 26) continue; // ya está
      const d = Math.abs(p.x - (s.x1 + s.x2) / 2);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  // ---------- Actualización acción ----------
  let timeAcc = 0;
  function updateAction(dt) {
    const p = scene.player;
    timeAcc += dt; // 1 s real = 1 min de mundo (§3.2)
    if (timeAcc >= 1) { advance(Math.floor(timeAcc)); timeAcc %= 1; }
    let move = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0) + joy.x;
    move = L.clamp(move, -1, 1);
    const upIn = !!(keys['w'] || keys['arrowup'] || joy.y < -0.6);
    const downIn = !!(keys['s'] || keys['arrowdown'] || joy.y > 0.6);
    // W/S o joystick vertical cerca de una escalera: subir/bajar por ella.
    // Joystick abajo lejos de escaleras = agacharse; cerca, NO (es bajar).
    if (!p.drive && p.grounded) {
      if (upIn) { const s = stairNear(p, 1); if (s) p.drive = { stair: s, dir: 1 }; }
      else if (downIn) { const s = stairNear(p, -1); if (s) p.drive = { stair: s, dir: -1 }; }
      if (p.drive) { p.onStair = true; p.stairRef = p.drive.stair; }
    }
    if (p.drive) {
      const s = p.drive.stair, sgn = Math.sign(s.x2 - s.x1) || 1;
      const exitX = p.drive.dir > 0 ? s.x2 + sgn * 20 : s.x1 - sgn * 20;
      const entryX = p.drive.dir > 0 ? s.x1 : s.x2;
      const targetY = p.drive.dir > 0 ? s.y2 : s.y1;
      // Si aún no estás sobre la pendiente (p. ej. bajo la escalera), ve primero a la entrada.
      const slopeY = s.y1 + (s.y2 - s.y1) * L.clamp((p.x - s.x1) / (s.x2 - s.x1), 0, 1);
      const targetX = Math.abs(p.y - slopeY) > 22 && Math.abs(p.x - entryX) > 12 ? entryX : exitX;
      if (Math.abs(move) > 0.3 && Math.sign(move) !== Math.sign(targetX - p.x)) p.drive = null; // cancela a mano
      else if (Math.abs(p.x - exitX) < 7 && Math.abs(p.y - targetY) < 7) {
        p.drive = null; move = 0; p.stairGrace = s; // no reentrar al seguir de largo
      }
      else move = Math.sign(targetX - p.x);
    }
    const joyDownCrouch = joy.y > 0.6 && !stairNear(p, -1);
    p.crouch = !!(keys['c'] || keys['control'] || joyDownCrouch || underBeam(p)) && !p.drive;
    const run = !!(keys['shift'] || Math.abs(joy.x) > 0.85) && !p.crouch;
    const targetVx = move * (p.crouch ? SPEED.crouch : run ? SPEED.run : SPEED.walk);
    const accel = p.grounded ? (Math.abs(targetVx) > Math.abs(p.vx) ? 380 : 480) : 230;
    p.vx += L.clamp(targetVx - p.vx, -accel * dt, accel * dt); // aceleración suave, cautelosa
    p.moving = Math.abs(p.vx) > 7; p.running = run && Math.abs(p.vx) > SPEED.walk + 6;
    p.atkAnim = Math.max(0, p.atkAnim - dt); p.pushAnim = Math.max(0, p.pushAnim - dt);
    p.lootAnim = Math.max(0, p.lootAnim - dt); p.hurtAnim = Math.max(0, p.hurtAnim - dt);
    if (Math.abs(move) > 0.12) p.dir = move > 0 ? 1 : -1;
    if (p.moving) {
      p.walk += dt * (2.1 + Math.abs(p.vx) * 0.046); // zancada acorde: lenta andando
      S.noise = Math.max(S.noise, p.running ? 0.5 : p.crouch ? 0 : 0.2);
    }
    if (!p.crouch) maybeEnterStair(p, Math.sign(move)); // agachado pasas bajo la escalera
    const oldX = p.x;
    p.x = collideHorizontal(p, oldX, oldX + p.vx * dt);
    if (p.x !== oldX + p.vx * dt) p.vx = 0;
    p.x = L.clamp(p.x, 10, scene.width - 10);
    stepVertical(p, dt);
    if (p.onStair && p.stairRef && !p.drive) { // salir caminando por un extremo
      const s = p.stairRef, sgn = Math.sign(s.x2 - s.x1) || 1;
      const outBottom = Math.abs(p.y - s.y1) < 6 && Math.abs(p.x - s.x1) < 30 && Math.sign(p.vx) === -sgn;
      const outTop = Math.abs(p.y - s.y2) < 6 && Math.sign(p.vx) === sgn &&
        (sgn > 0 ? p.x > s.x2 + 4 : p.x < s.x2 - 4); // ya sobre la plataforma
      if (outBottom || outTop) { p.onStair = false; p.stairRef = null; p.stairGrace = s; }
    }
    p.atkCd = Math.max(0, p.atkCd - dt); p.hurtCd = Math.max(0, p.hurtCd - dt);
    S.noise = Math.max(0, S.noise - dt * 0.25);
    // Bordes a ras de calle = salir a loseta adyacente (en alto, pared invisible)
    if ((p.x <= 12 || p.x >= scene.width - 12) && p.y > -70) {
      if (!scene.exitOpen) { scene.exitOpen = true; exitPrompt(); }
    } else scene.exitOpen = false;
    updateZombies(dt);
    updateCamera(dt);
  }

  function updateZombies(dt) {
    const p = scene.player;
    for (const z of scene.zombies) {
      if (z.hp <= 0) continue;
      z.atkCd = Math.max(0, z.atkCd - dt); z.atkAnim = Math.max(0, (z.atkAnim || 0) - dt);
      if (z.down > 0) { z.down -= dt; stepVertical(z, dt); continue; }
      const dx = p.x - z.x, dy = p.y - z.y, dist = Math.hypot(dx, dy);
      const sees = Math.abs(dy) < 56 && Math.abs(dx) < (isNight() ? 78 : 158) && !p.crouch;
      const hears = S.noise > 0.25 && dist < 240 * S.noise + 70;
      if (sees || hears) z.state = 'chase';
      else if (z.state === 'chase' && dist > 360) z.state = 'wander';
      let targetX = null, speed = SPEED.zombieWander;
      if (z.state === 'chase') {
        speed = SPEED.zombieChase;
        if (Math.abs(dy) > 38) {
          // Otra planta: busca la escalera que le acerca en altura y la usa.
          let best = null, bd = 1e9, bestStair = null, bestEntry = null;
          for (const s of scene.stairs) {
            for (const [ex, ey, tx, ty] of [[s.x1, s.y1, s.x2, s.y2], [s.x2, s.y2, s.x1, s.y1]]) {
              if (Math.abs(ey - z.y) > 58) continue;
              if (Math.abs(ty - p.y) >= Math.abs(ey - p.y) - 18) continue;
              const d = Math.abs(ex - z.x);
              if (d < bd) { bd = d; best = tx + Math.sign(tx - ex) * 20; bestStair = s; bestEntry = ex; }
            }
          }
          if (bestStair && Math.abs(z.x - bestEntry) < 10) { z.onStair = true; z.stairRef = bestStair; }
          // Primero a la entrada de la escalera; ya en ella, a la salida.
          targetX = best != null ? (z.onStair && z.stairRef === bestStair ? best : bestEntry) : p.x;
        } else targetX = p.x;
        if (Math.abs(dx) <= 27 && Math.abs(dy) <= 36) {
          targetX = null;
          if (z.atkCd <= 0 && p.hurtCd <= 0) {
            z.atkCd = 1.1; z.atkAnim = 0.5; p.hurtCd = 0.8; p.hurtAnim = 0.6; hurtFlash = 1; shake = Math.max(shake, 2.6); S.health -= 9;
            fx.burst(sx(p.x), sy(p.y) - 30, 'blood', 14, quality);
            fx.pop(sx(p.x), sy(p.y) - 64, '¡AY!', '#c22e3a');
            toast('🧟 ¡Te muerde! Salud ' + Math.max(0, S.health) + '. Empuja (F) y corre.');
            if (S.health <= 0) return gameOver();
            updateHud();
          }
        }
      } else {
        z.t -= dt; if (z.t <= 0) { z.t = 2 + Math.random() * 3; z.dir = Math.random() < .5 ? -1 : 1; }
        targetX = z.x + z.dir * 60;
      }
      if (targetX != null && Math.abs(targetX - z.x) > 3) {
        z.dir = targetX > z.x ? 1 : -1;
        const nx = L.clamp(z.x + z.dir * speed * dt, 18, scene.width - 18);
        // Caja delante: trepa (salta) en vez de quedarse atascado.
        const crate = scene.crates.find(c => Math.abs(z.y - c.baseY) < 10 &&
          nx > c.x - c.w / 2 - 8 && nx < c.x + c.w / 2 + 8 && z.y > c.topY + 8);
        if (crate && z.grounded) { z.vy = -215; z.grounded = false; z.y -= 1; }
        z.x = nx;
      }
      stepVertical(z, dt);
    }
  }
  function gameOver() {
    showPanel('<h2>💀 Has muerto</h2><p>El personaje se acabó. En la 1.0 el mundo persistirá y despertarás como otro superviviente; en esta fase, nueva partida.</p>' +
      '<div class="row"><button id="again">Nueva partida</button></div>');
    $('again').onclick = () => { hidePanel(); localStorage.removeItem(SAVE_KEY); newGame(); };
  }

  // ---------- Dibujo (arte cómic en js/art.js, contrato 356×200) ----------
  const DISTRICT_COLORS = { bosque:'#3f7d3a', costa:'#e8d28a', puerto:'#5b7d99', estacion:'#8a7d6b',
    industrial:'#9a7b5f', sanitario:'#bfe3dd', centro:'#c9a0b8', 'residencial-norte':'#a8c686', 'residencial-sur':'#d9b380' };
  function drawExplore(now) {
    const { ox, oy } = exploreOrigin();
    const L2 = A.lightAt(S.minutes);
    ctx.fillStyle = L2.night ? '#1b2145' : '#f2e3c2'; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = L2.night ? 'rgba(255,255,255,.07)' : 'rgba(160,110,50,.14)';
    for (let x = 5; x < VW; x += 11) for (let y = 5; y < VH; y += 11) {
      ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 7); ctx.fill();
    }
    for (const t of S.map.tiles) {
      const x = ox + t.x * CELL, y = oy + t.y * CELL;
      if (x < -CELL || y < -CELL || x > VW || y > VH) continue;
      const seen = S.visited[L.key(t.x, t.y)] || Math.abs(t.x - S.px) + Math.abs(t.y - S.py) <= 3 || t.landmark;
      ctx.globalAlpha = seen ? 1 : 0.42;
      ctx.fillStyle = t.type === 'mar' ? '#2e7fb8' : t.type === 'rio' ? '#4aa3d8' :
        t.type === 'puente' ? '#b08968' : DISTRICT_COLORS[t.district];
      A.rr(ctx, x + 1.2, y + 1.2, CELL - 2.4, CELL - 2.4, 3.5); ctx.fill();
      ctx.strokeStyle = 'rgba(25,20,35,.75)'; ctx.lineWidth = 1.2;
      A.rr(ctx, x + 1.2, y + 1.2, CELL - 2.4, CELL - 2.4, 3.5); ctx.stroke();
      ctx.globalAlpha = seen ? .5 : .2;
      if (t.district === 'bosque' || t.type === 'parque') {
        ctx.fillStyle = '#1f5c33';
        ctx.beginPath(); ctx.moveTo(x + 6, y + 16); ctx.lineTo(x + 11, y + 6); ctx.lineTo(x + 16, y + 16); ctx.fill();
      } else if (t.type === 'rio' || t.type === 'mar') {
        ctx.strokeStyle = '#dff4ff'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x + 7, y + 13, 4.2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 15, y + 16, 4.2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      } else if (seen) {
        ctx.fillStyle = 'rgba(90,50,30,.55)';
        ctx.beginPath(); ctx.moveTo(x + 5, y + 11); ctx.lineTo(x + 11, y + 5); ctx.lineTo(x + 17, y + 11); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (seen && (t.landmark || t.type === 'puente')) {
        ctx.fillStyle = '#fff8e6'; ctx.strokeStyle = '#191423'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x + CELL / 2, y + CELL / 2 - 1, 8, 0, 7); ctx.fill(); ctx.stroke();
        ctx.font = '9.5px serif'; ctx.textAlign = 'center';
        ctx.fillText(L.TILE_INFO[t.type].icon, x + CELL / 2, y + CELL / 2 + 2.5);
      }
      if (Math.abs(t.x - S.px) + Math.abs(t.y - S.py) === 1 && !L.TILE_INFO[t.type].blocked) {
        ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.2;
        ctx.setLineDash([4.5, 3.5]); ctx.lineDashOffset = -now / 60;
        A.rr(ctx, x + 2, y + 2, CELL - 4, CELL - 4, 4); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    const px = ox + (S.px + .5) * CELL, py = oy + (S.py + .5) * CELL;
    const pulse = 1 + Math.sin(now / 240) * .12;
    ctx.save(); ctx.translate(px, py); ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#191423'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2, r = i % 2 ? 7.5 : 11.5;
      i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.font = '9.5px serif'; ctx.textAlign = 'center'; ctx.fillText('🧍', 0, 3.5);
    ctx.restore();
    const t = curTile();
    A.cartela(ctx, VW, VH, '🗺️ ' + (t.landmark || L.TILE_INFO[t.type].name) + ' · ' + t.district + ' — toca una loseta o E');
    A.drawLighting(ctx, { W: VW, H: VH, light: L2, lights: [], indoor: false, quality: 2,
      time: now / 1000, hurtFlash: 0, speedLines: 0, speedDir: 1, renderScale: RENDER_SCALE });
  }

  // Respaldo mínimo si art.js aún no trae drawArchitecture (no romper).
  function drawArchitectureFallback() {
    ctx.fillStyle = 'rgba(40,32,52,.9)';
    for (const p of scene.platforms) if (p.kind !== 'crate')
      ctx.fillRect(sx(p.x1), sy(p.y), p.x2 - p.x1, 9);
    ctx.strokeStyle = 'rgba(40,32,52,.9)'; ctx.lineWidth = 3;
    for (const s of scene.stairs) {
      ctx.beginPath(); ctx.moveTo(sx(s.x1), sy(s.y1)); ctx.lineTo(sx(s.x2), sy(s.y2)); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(90,60,35,.95)';
    for (const c of scene.crates) ctx.fillRect(sx(c.x - c.w / 2), sy(c.topY), c.w, c.baseY - c.topY);
    for (const b of scene.beams) ctx.fillRect(sx(b.x1), sy(b.y) - 8, b.x2 - b.x1, 8);
  }

  function drawAction(now) {
    const time = now / 1000, t = scene.tile, p = scene.player;
    const L2 = A.lightAt(S.minutes);
    const turnsSx = scene.turns.map(sx);
    const lights = A.drawBackground(ctx, { W: VW, H: VH, cam: scene.camX, camY: scene.camY,
      type: t.type, floors: scene.floors, levels: scene.levels, floorY, light: L2,
      seed: t.seed, time, quality, turns: turnsSx });
    if (A.drawArchitecture) {
      A.drawArchitecture(ctx, {
        platforms: scene.platforms.filter(q => q.kind !== 'crate')
          .map(q => ({ x1: sx(q.x1), x2: sx(q.x2), y: sy(q.y), kind: q.kind, level: q.level })),
        stairs: scene.stairs.map(s => ({ x1: sx(s.x1), y1: sy(s.y1), x2: sx(s.x2), y2: sy(s.y2) })),
        beams: scene.beams.map(b => ({ x: sx((b.x1 + b.x2) / 2), y: sy(b.y), baseY: sy(b.baseY), w: b.x2 - b.x1 })),
        crates: scene.crates.map(c => ({ x: sx(c.x), y: sy(c.baseY), topY: sy(c.topY), w: c.w })),
        turns: turnsSx, indoor: scene.indoor, type: t.type, time, quality });
    } else drawArchitectureFallback();
    for (const c of scene.containers) A.drawContainer(ctx, sx(c.x), sy(c.y), c.kind, c.looted, time);
    for (const f of scene.furniture) A.drawFurniture(ctx, sx(f.x), sy(f.y), f.kind, f.broken);
    const zombies = scene.zombies.slice().sort((a, b) => a.y - b.y); // los de arriba primero
    for (const z of zombies) {
      A.drawZombie(ctx, sx(z.x), sy(z.y), { dir: z.dir, state: z.state, hue: z.hue,
        variant: z.variant || 0, down: z.down > 0 && z.hp > 0, dead: z.hp <= 0,
        atk: z.atkAnim > 0 ? z.atkAnim / 0.5 : 0, time });
      if (z.down > 0 && z.hp > 0) {
        ctx.font = '900 9px "Comic Sans MS",system-ui'; ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#191423'; ctx.lineWidth = 3;
        ctx.strokeText('¡remata!', sx(z.x), sy(z.y) - 28);
        ctx.fillText('¡remata!', sx(z.x), sy(z.y) - 28);
      }
    }
    A.drawPlayer(ctx, sx(p.x), sy(p.y), { dir: p.dir, walk: p.walk, moving: p.moving, running: p.running,
      crouch: p.crouch, vy: p.vy, weapon: !!S.weapon, groundY: sy(p.groundY),
      attack: p.atkAnim > 0 ? p.atkAnim / 0.38 : 0, push: p.pushAnim, loot: p.lootAnim,
      hurt: p.hurtAnim, time });
    fx.draw(ctx);
    const rainy = !scene.indoor && ((t.seed + S.day * 31) % 4 === 0);
    if (rainy && quality < 2) {
      ctx.strokeStyle = 'rgba(190,225,255,.55)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      for (let i = 0; i < (quality ? 30 : 58); i++) {
        const x = ((i * 53 - time * 105) % (VW + 36) + VW + 36) % (VW + 36) - 18;
        const y = ((i * 71 + time * 360) % (VH + 26) + VH + 26) % (VH + 26) - 13;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 2.8, y + 9); ctx.stroke();
      }
    }
    A.drawLighting(ctx, { W: VW, H: VH, light: L2, lights, indoor: scene.indoor, quality, time,
      hurtFlash, speedLines: p.running ? 1 : 0, speedDir: p.dir, renderScale: RENDER_SCALE,
      playerLight: L2.night ? { x: sx(p.x), y: sy(p.y) - 26 } : null });
    A.cartela(ctx, VW, VH, L.TILE_INFO[t.type].icon + ' ' + (t.landmark || L.TILE_INFO[t.type].name) +
      ' · zombis: ' + scene.zombies.filter(z => z.hp > 0).length + ' · sal por los bordes');
  }

  // ---------- HUD / paneles ----------
  let toastTimer = null;
  function toast(msg) {
    const el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3400);
  }
  function showPanel(html) { const p = $('panel'); p.innerHTML = '<div class="card">' + html + '</div>'; p.classList.remove('hidden'); }
  function hidePanel() { $('panel').classList.add('hidden'); }
  function updateHud() {
    if (!S) return;
    const t = curTile();
    $('stats').innerHTML =
      '<span>' + fmtTime() + (isNight() ? ' 🌙' : ' ☀️') + '</span>' +
      '<span>❤️ <b>' + Math.max(0, Math.round(S.health)) + '</b></span>' +
      '<span>😴 Cansancio <b>' + Math.round(S.fatigue) + '</b></span>' +
      '<span>' + (S.weapon ? '🏏 Palo' : '✊ Sin arma') + '</span>' +
      '<span>💀 <b>' + S.kills + '</b></span>' +
      '<span>' + L.TILE_INFO[t.type].icon + ' ' + (t.landmark || L.TILE_INFO[t.type].name) + '</span>';
    $('btn-mode').textContent = S.mode === 'explore' ? '🏃 Entrar (E)' : '🗺️ Mapa (M)';
    $('hint').textContent = S.mode === 'explore'
      ? 'Exploración por turnos (10 min/paso): flechas/WASD o toca una loseta amarilla. E para entrar en acción. Los iconos son lugares importantes.'
      : 'Acción: A/D andar despacio · Shift correr (ruido) · W/S escaleras (o entra caminando; agáchate para pasar bajo) · C agacharse · Espacio saltar · E saquear/romper · J o clic atacar · F empujar · M mapa. Solo la cabeza mata: derriba y remata.';
  }
  $('btn-mode').onclick = () => { if (S.mode === 'explore') enterTile(S.px, S.py, 'center'); else toExplore(); };
  $('btn-inv').onclick = () => {
    const items = Object.entries(S.inv);
    showPanel('<h2>🎒 Mochila</h2>' + (items.length
      ? items.map(([id, n]) => '<p>' + id + ' × ' + n + '</p>').join('')
      : '<p>Vacía. Saquea contenedores con E.</p>') +
      '<p>Atributos: ' + Object.entries(S.attrs).map(([k, v]) => k + ' ' + v).join(' · ') + '</p>' +
      '<div class="row"><button onclick="document.getElementById(\'panel\').classList.add(\'hidden\')">Cerrar</button></div>');
  };
  $('btn-new').onclick = () => {
    showPanel('<h2>Nueva partida</h2><p>Semilla de ciudad (misma semilla = misma ciudad):</p>' +
      '<input id="seed" style="width:100%;padding:.6rem;border-radius:8px" value="ciudad-' + Math.floor(Math.random() * 99999) + '">' +
      '<div class="row"><button id="start">Empezar</button><button id="cancel">Cancelar</button></div>');
    $('start').onclick = () => { hidePanel(); localStorage.removeItem(SAVE_KEY); newGame($('seed').value.trim() || undefined); };
    $('cancel').onclick = hidePanel;
  };
  $('btn-help').onclick = () => showPanel('<h2>🧟 ¡Que vienen! — fases 0 y 1</h2>' +
    '<p>Dos modos: <b>exploración</b> por turnos en una ciudad de 36×36 losetas por distritos, y <b>acción</b> lateral en tiempo real dentro de cada loseta.</p>' +
    '<p>Rompe muebles para hacerte un palo, saquea (hay poco: cada cosa importa), sube y baja escaleras con <b>W/S</b> o caminando por ellas, agáchate con <b>C</b> bajo las vigas, y recuerda: <b>solo la cabeza mata</b>. Derriba (empujar F o golpes al cuerpo) y remata. Huir por los bordes siempre es opción.</p>' +
    '<p>El cansancio sube con el tiempo: en fases siguientes obligará a volver a la base a dormir. La partida se guarda sola.</p>' +
    '<div class="row"><button onclick="document.getElementById(\'panel\').classList.add(\'hidden\')">A jugar</button></div>');

  // ---------- Bucle ----------
  let last = performance.now(), hudAcc = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (dt > 0) fpsEma = fpsEma * 0.96 + (1 / dt) * 0.04;
    quality = fpsEma < 34 ? 2 : fpsEma < 50 ? 1 : 0; // calidad adaptativa
    if (S.mode === 'action' && scene && $('panel').classList.contains('hidden')) {
      updateAction(dt);
      ambientAcc += dt;
      if (ambientAcc > 0.34 && quality < 2) {
        ambientAcc = 0;
        if (scene.indoor) fx.burst(Math.random() * VW, 24 + Math.random() * (VH - 60), 'mote', 2, quality);
        else fx.burst(-8, 24 + Math.random() * (VH * 0.65), 'leaf', 1, quality);
      }
    }
    fx.update(dt);
    hurtFlash = Math.max(0, hurtFlash - dt * 2.2);
    shake = Math.max(0, shake - dt * 14);
    const shx = shake ? (Math.random() - .5) * shake : 0;
    const shy = shake ? (Math.random() - .5) * shake : 0;
    // Vista mundo 356×200 escalada al lienzo 960×540
    ctx.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, shx * RENDER_SCALE, shy * RENDER_SCALE);
    ctx.imageSmoothingEnabled = true;
    if (S.mode === 'explore') drawExplore(now); else drawAction(now);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    hudAcc += dt; if (hudAcc > 1) { hudAcc = 0; updateHud(); save(); }
    requestAnimationFrame(frame);
  }
  const cover = $('cover');
  if (cover) $('btn-play').onclick = () => cover.classList.add('hidden');
  if (!load()) newGame('ciudad-1');
  else enterTile(S.px, S.py, 'center');
  updateHud();
  requestAnimationFrame(frame);
})();
