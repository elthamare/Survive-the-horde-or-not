// ¡Que vienen! 2.0 — cenital en tiempo real, movimiento pesado, huir es el juego.
(function () {
  'use strict';
  const L = window.QueVienenLogic;
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const $ = id => document.getElementById(id);
  const SAVE_KEY = 'que-vienen-2-save';
  let W = 960, H = 540, quality = 0, fpsAvg = 60, lastQ = 0;
  function resize() { const r = canvas.parentElement.getBoundingClientRect(); W = canvas.width = Math.max(640, Math.floor(r.width)); H = canvas.height = Math.max(400, Math.floor(r.height)); }
  window.addEventListener('resize', resize); resize();

  let seed = 'ciudad-1', world, player, zombies = [], npcs = [], particles = [], floaters = [];
  let looted = new Set(), deadZombies = new Set(), doors = {}, timeH = 9, day = 1, noise = null, noiseT = 0;
  let started = false, paused = false, cam = { x: 0, y: 0 }, keys = {}, joy = { x: 0, y: 0 }, touchRun = false;
  let companion = null, discovered = new Set(), partsFound = new Set(), kills = 0, survivorNo = 1;
  const rnd = () => Math.random();

  function newPlayer(x, y) {
    return { x, y, vx: 0, vy: 0, angle: -Math.PI / 2, speed: 0, r: 17, health: 100, fatigue: 12, infected: false,
      attrs: { fuerza: 3, agilidad: 3, punteria: 2, resistencia: 3, manitas: 2, carisma: 2 },
      xp: {}, inv: L.makeInventory(10), ammo: 0, flashlight: false, crouched: false, bike: null, meleeCd: 0, hurtCd: 0, stepPhase: 0 };
  }
  function spawnZombies() {
    zombies = [];
    const r = L.mulberry(L.hashSeed(seed + '-z'));
    for (let i = 0; i < 230; i++) {
      const urban = r() < 0.78;
      const x = urban ? 850 + r() * 3600 : 300 + r() * 4400;
      const y = urban ? 900 + r() * 2500 : 250 + r() * 3200;
      if (Math.hypot(x - player.x, y - player.y) < 520) continue;
      const kind = r() < 0.07 ? 'rapido' : r() < 0.16 ? 'gordo' : r() < 0.24 ? 'casco' : 'normal';
      zombies.push({ id: 'z' + i, x, y, vx: 0, vy: 0, angle: r() * L.TAU, speed: 0, r: kind === 'gordo' ? 24 : 17, kind,
        state: 'wander', tx: x, ty: y, downed: 0, hp: kind === 'gordo' ? 5 : 3, attackCd: 0, wanderT: r() * 4, hue: Math.floor(r() * 360), stepPhase: r() * 6 });
    }
    zombies = zombies.filter(z => !deadZombies.has(z.id));
  }
  function spawnNPCs() {
    npcs = [];
    const names = [['Lucía', 'enfermera', 'Busco antibióticos para mi hermano.'], ['Tomás', 'herrero', 'Perdí a mi perro cerca del industrial.'], ['Vera', 'globosista', 'Mi globo sigue en el campo de fiestas.'], ['Iker', 'capitán', 'Mi barco espera en el puerto.'], ['Sara', 'piloto', 'El helicóptero del hospital aún puede volar.'], ['Bruno', 'maquinista', 'El tren necesita una válvula y a mi hija.']];
    world.refuges.forEach((bid, ri) => {
      const b = world.buildings.find(x => x.id === bid); if (!b) return;
      for (let i = 0; i < 3; i++) { const n = names[(ri * 3 + i) % names.length];
        npcs.push({ id: 'npc' + ri + '-' + i, name: n[0], role: n[1], story: n[2], x: b.x + 50 + i * 55, y: b.y + b.h / 2, vx: 0, vy: 0, angle: 0, speed: 0, r: 16, home: bid, moral: 55 + i * 12, state: 'refuge', stepPhase: i }); }
    });
  }
  function startWorld(newSeed, keepWorld) {
    seed = newSeed || seed;
    world = L.generateWorld(seed);
    if (!keepWorld) { looted = new Set(); deadZombies = new Set(); doors = {}; discovered = new Set(); partsFound = new Set(); day = 1; timeH = 9; kills = 0; survivorNo = 1; }
    player = newPlayer(world.start.x, world.start.y);
    companion = null; spawnZombies(); spawnNPCs();
    cam.x = player.x; cam.y = player.y;
    toast('Despiertas en un piso abandonado. Escucha antes de salir.');
    updateHUD();
  }
  function save() {
    if (!started) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ seed, looted: [...looted], deadZombies: [...deadZombies], doors, day, timeH, kills, survivorNo,
      discovered: [...discovered], partsFound: [...partsFound],
      player: { x: player.x, y: player.y, angle: player.angle, health: player.health, fatigue: player.fatigue, attrs: player.attrs, xp: player.xp, inv: player.inv.items, ammo: player.ammo } })); } catch (e) {}
  }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!s) return false;
      seed = s.seed; world = L.generateWorld(seed); looted = new Set(s.looted); deadZombies = new Set(s.deadZombies); doors = s.doors || {};
      day = s.day; timeH = s.timeH; kills = s.kills; survivorNo = s.survivorNo; discovered = new Set(s.discovered); partsFound = new Set(s.partsFound);
      player = newPlayer(s.player.x, s.player.y); Object.assign(player, { angle: s.player.angle, health: s.player.health, fatigue: s.player.fatigue, attrs: s.player.attrs, xp: s.player.xp || {}, ammo: s.player.ammo });
      player.inv.items = s.player.inv || []; spawnZombies(); spawnNPCs(); cam.x = player.x; cam.y = player.y; return true;
    } catch (e) { return false; }
  }
  let toastTimer = null;
  function toast(msg, ms) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms || 3400); }
  function gainXP(attr, amount) {
    player.xp[attr] = (player.xp[attr] || 0) + amount;
    const need = 30 + player.attrs[attr] * 22;
    if (player.xp[attr] >= need && player.attrs[attr] < 10) { player.xp[attr] -= need; player.attrs[attr]++; toast('⬆️ ' + attr + ' sube a ' + player.attrs[attr]); }
  }
  function emitNoise(kind, x, y) {
    const radius = L.noiseRadius(kind); if (!radius) return;
    noise = { x: x == null ? player.x : x, y: y == null ? player.y : y, radius, kind }; noiseT = 1.4;
    for (const h of world.hordes) if (Math.hypot(h.x - noise.x, h.y - noise.y) < radius + 700) { h.interest = Math.min(1, h.interest + radius / 900); h.tx = noise.x; h.ty = noise.y; }
  }
  function isNight() { return timeH < 6.5 || timeH > 20; }
  function insideBuilding(e) { return L.buildingAt(world, e.x, e.y); }
  function collide(e) {
    e.x = L.clamp(e.x, 60, L.WORLD.w - 60); e.y = L.clamp(e.y, 60, L.WORLD.h - 60);
    // Río: solo puentes
    const r = world.river;
    if (e.x > r.x && e.x < r.x + r.w && !world.bridges.some(b => e.y > b.y && e.y < b.y + b.h)) e.x = e.vx > 0 ? r.x - e.r : r.x + r.w + e.r;
    // Muros de edificios con hueco de puerta
    for (const b of world.buildings) {
      if (e.x < b.x - 60 || e.x > b.x + b.w + 60 || e.y < b.y - 60 || e.y > b.y + b.h + 60) continue;
      const door = L.doorPos(b); const doorOpen = doors[b.id] !== 'closed';
      const nearDoor = Math.hypot(e.x - door.x, e.y - door.y) < 46;
      const inside = e.x > b.x + 8 && e.x < b.x + b.w - 8 && e.y > b.y + 8 && e.y < b.y + b.h - 8;
      if (inside || (nearDoor && doorOpen)) continue;
      // Empuja fuera del rectángulo si está en el borde
      const dxl = Math.abs(e.x - b.x), dxr = Math.abs(e.x - (b.x + b.w)), dyt = Math.abs(e.y - b.y), dyb = Math.abs(e.y - (b.y + b.h));
      const m = Math.min(dxl, dxr, dyt, dyb);
      if (e.x > b.x - e.r && e.x < b.x + b.w + e.r && e.y > b.y - e.r && e.y < b.y + b.h + e.r) {
        if (m === dxl) e.x = b.x - e.r; else if (m === dxr) e.x = b.x + b.w + e.r; else if (m === dyt) e.y = b.y - e.r; else e.y = b.y + b.h + e.r;
      }
    }
    for (const t of world.trees) { const d = Math.hypot(e.x - t.x, e.y - t.y); if (d < 13 + e.r && d > 0.01) { e.x = t.x + (e.x - t.x) / d * (13 + e.r); e.y = t.y + (e.y - t.y) / d * (13 + e.r); } }
  }
  function weaponPower() { let best = 0; for (const i of player.inv.items) if (L.ITEMS[i] && L.ITEMS[i].weapon) best = Math.max(best, L.ITEMS[i].weapon); return best; }
  function hasGun() { return player.inv.items.find(i => L.ITEMS[i] && L.ITEMS[i].gun); }
  function addFloater(x, y, text, color) { floaters.push({ x, y, text, color: color || '#fff8e7', t: 0 }); }
  function burst(x, y, color, n) { if (quality > 1) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) particles.push({ x, y, vx: (rnd() - .5) * 160, vy: (rnd() - .5) * 160, t: 0, life: .45 + rnd() * .5, color, r: 2 + rnd() * 4 }); }

  function autoLoot() {
    for (const item of world.loot) {
      if (looted.has(item.id)) continue;
      if (Math.hypot(item.x - player.x, item.y - player.y) > 34) continue;
      const def = L.ITEMS[item.item];
      if (def.ammo) { player.ammo += def.ammo; looted.add(item.id); toast('🧨 Munición +' + def.ammo + ' (total ' + player.ammo + ')'); emitNoise('loot'); continue; }
      if (L.invAdd(player.inv, item.item)) {
        looted.add(item.id); emitNoise('loot');
        if (def.part) { partsFound.add(def.part); toast('⭐ Pieza de escape: ' + def.label + ' — busca a su especialista'); }
        else toast(def.icon + ' ' + def.label + ' → mochila (' + player.inv.items.length + '/' + player.inv.capacity + ')');
        burst(item.x, item.y, '#f2c14e', 8);
      } else if (!item.warned) { item.warned = true; toast('🎒 Mochila llena: craftea algo o descarta para siempre (Mochila)'); showInventory(); }
    }
  }
  function meleeAuto(dt) {
    player.meleeCd -= dt;
    let best = null, bd = 62;
    for (const z of zombies) { if (z.hp <= 0) continue; const d = Math.hypot(z.x - player.x, z.y - player.y); if (d < bd) { bd = d; best = z; } }
    if (!best || player.meleeCd > 0) return;
    player.meleeCd = 0.72; emitNoise('melee'); gainXP('fuerza', 1.2);
    const wp = weaponPower();
    const push = 150 + player.attrs.fuerza * 22 + wp * 45;
    best.vx += Math.cos(player.angle) * push; best.vy += Math.sin(player.angle) * push;
    const downed = best.downed > 0;
    if (rnd() < L.headChance(player.attrs, wp, downed, false)) {
      best.hp = 0; kills++; deadZombies.add(best.id); burst(best.x, best.y, '#b3402e', 16); addFloater(best.x, best.y - 24, downed ? '¡REMATE!' : '¡A LA CABEZA!', '#f2c14e'); gainXP('fuerza', 3);
    } else {
      best.hp -= 0.55 + wp * 0.45 + player.attrs.fuerza * 0.08;
      if (best.hp <= 1.15 && !downed) { best.downed = 3.2; addFloater(best.x, best.y - 24, '¡TUMBADO!', '#fff8e7'); }
      else addFloater(best.x, best.y - 24, '¡POF!', '#fff8e7');
      burst(best.x, best.y, '#8a4a3a', 7);
    }
    save();
  }
  function shoot(target) {
    if (!hasGun()) { toast('No tienes arma de fuego. Y mejor: disparar atrae a media ciudad.'); return; }
    if (player.ammo <= 0) { toast('Sin munición.'); return; }
    let best = target || null, bd = 560;
    if (!best) for (const z of zombies) { if (z.hp <= 0) continue; const d = Math.hypot(z.x - player.x, z.y - player.y); if (d < bd) { bd = d; best = z; } }
    if (!best) { toast('Ningún zombi a tiro.'); return; }
    player.ammo--; player.angle = Math.atan2(best.y - player.y, best.x - player.x);
    emitNoise('shot'); gainXP('punteria', 2);
    particles.push({ x: player.x, y: player.y, vx: Math.cos(player.angle) * 900, vy: Math.sin(player.angle) * 900, t: 0, life: Math.hypot(best.x - player.x, best.y - player.y) / 900, color: '#ffd23f', r: 3, tracer: true });
    if (rnd() < L.headChance(player.attrs, 0, best.downed > 0, true)) { best.hp = 0; kills++; deadZombies.add(best.id); addFloater(best.x, best.y - 26, '¡DISPARO A LA CABEZA!', '#f2c14e'); burst(best.x, best.y, '#b3402e', 18); }
    else { best.hp -= 1.6; best.downed = Math.max(best.downed, 2); addFloater(best.x, best.y - 26, 'Herido… y toda la calle lo ha oído', '#fff8e7'); }
    updateHUD(); save();
  }
  function rest() {
    const b = insideBuilding(player);
    const nearRefuge = b && world.refuges.includes(b.id);
    const safe = b && (b.beds > 0 || nearRefuge);
    if (!safe) { toast('Aquí no puedes descansar: busca cama, cabaña, cueva o refugio.'); return; }
    const doorClosed = doors[b.id] === 'closed';
    const danger = zombies.some(z => z.hp > 0 && Math.hypot(z.x - player.x, z.y - player.y) < 260);
    const hours = doorClosed && !danger ? 8 : 5;
    timeH += hours; if (timeH >= 24) { timeH -= 24; day++; }
    player.fatigue = Math.max(0, player.fatigue - (doorClosed && !danger ? 92 : 55));
    player.health = Math.min(100, player.health + (nearRefuge ? 26 : 14));
    for (const a of Object.keys(player.attrs)) gainXP(a, 1.5);
    toast((doorClosed && !danger ? '💤 Duermes bien, puerta atrancada. ' : '💤 Duermes mal, con un ojo abierto. ') + 'Día ' + day + ', ' + fmtTime());
    moveHordes(hours * 2); updateHUD(); save();
  }
  function fmtTime() { const h = Math.floor(timeH), m = Math.floor((timeH - h) * 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); }
  function moveHordes(steps) {
    for (const h of world.hordes) {
      for (let s = 0; s < (steps || 1); s++) {
        if (h.interest > 0.15) h.angle = Math.atan2(h.ty - h.y, h.tx - h.x) + (rnd() - .5) * .5;
        else if (rnd() < .08) h.angle += (rnd() - .5) * 1.2;
        const onRoad = world.roads.some(r => h.x > r.x && h.x < r.x + r.w && h.y > r.y && h.y < r.y + r.h);
        const sp = (onRoad ? 42 : 20) * (isNight() ? 1.35 : 1);
        h.x = L.clamp(h.x + Math.cos(h.angle) * sp, 200, L.WORLD.w - 200);
        h.y = L.clamp(h.y + Math.sin(h.angle) * sp, 200, L.WORLD.h - 200);
        h.interest *= 0.94;
      }
      // Si una horda llega cerca, materializa zombis
      if (Math.hypot(h.x - player.x, h.y - player.y) < 850 && rnd() < .5) {
        for (let i = 0; i < Math.min(8, 2 + h.size / 12); i++) {
          const a = rnd() * L.TAU, d = 620 + rnd() * 180;
          zombies.push({ id: 'hz' + Date.now() + '-' + i, x: player.x + Math.cos(a) * d, y: player.y + Math.sin(a) * d, vx: 0, vy: 0, angle: a + Math.PI, speed: 0, r: 17, kind: 'normal', state: 'hunt', tx: player.x, ty: player.y, downed: 0, hp: 3, attackCd: 0, wanderT: 0, hue: Math.floor(rnd() * 360), stepPhase: rnd() * 6 });
        }
        toast('⚠️ ¡Que vienen! Una horda se acerca…');
      }
    }
  }

  function update(dt) {
    if (!started || paused) return;
    timeH += dt * (24 / 600); // día completo en 10 min reales
    if (timeH >= 24) { timeH -= 24; day++; toast('🌅 Día ' + day + '. La ciudad sigue ahí fuera.'); }
    noiseT -= dt; if (noiseT <= 0) noise = null;
    // Entrada
    let ix = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;
    let iy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + joy.y;
    const run = keys.shift || touchRun;
    player.crouched = !!(keys.c || keys.control);
    const mag = Math.hypot(ix, iy); if (mag > 1) { ix /= mag; iy /= mag; }
    const onBike = !!player.bike;
    const maxSpeed = onBike ? (player.bike.kind === 'bicicleta' ? 330 : 265) : player.crouched ? 72 : run ? 235 : 138;
    L.stepBody(player, mag > .12 ? { x: ix, y: iy } : null, dt, {
      maxSpeed, accel: onBike ? 95 : run ? 175 : 135, brake: onBike ? 120 : 230,
      turnRate: (onBike ? 1.15 : 2.05) * (0.8 + player.attrs.agilidad * 0.06), drag: onBike ? 0.22 : 0.55 });
    const prevX = player.x, prevY = player.y; collide(player);
    if (onBike && player.speed > 240 && Math.hypot(player.x - prevX, player.y - prevY) < player.speed * dt * .25) {
      player.health -= 8; player.vx *= .2; player.vy *= .2; toast('🚲 ¡Caída! La bici no perdona los muros.'); emitNoise('break');
    }
    if (player.bike) { player.bike.x = player.x; player.bike.y = player.y; player.bike.angle = player.angle; }
    player.stepPhase += player.speed * dt * .055;
    player.fatigue = L.clamp(player.fatigue + dt * (0.16 + (run && player.speed > 150 ? .55 : 0) + player.inv.items.length * .008), 0, 100);
    if (player.fatigue > 96) { player.health -= dt * 1.2; if (rnd() < dt * .2) toast('🥱 Te estás durmiendo de pie. Busca dónde descansar.'); }
    if (player.speed > 185) emitNoise(onBike ? 'bike' : 'run');
    else if (player.speed > 95 && rnd() < dt * 2) emitNoise('walk');
    if (run && player.speed > 150) gainXP('agilidad', dt * .25);
    autoLoot(); meleeAuto(dt);
    // Zombis
    for (const z of zombies) {
      if (z.hp <= 0) continue;
      z.attackCd -= dt; if (z.downed > 0) { z.downed -= dt; z.vx *= .9; z.vy *= .9; z.x += z.vx * dt; z.y += z.vy * dt; continue; }
      const p = L.zombiePerceives(z, player, noise, { night: isNight(), flashlight: player.flashlight, crouched: player.crouched });
      if (p.sees) { z.state = 'hunt'; z.tx = player.x; z.ty = player.y; }
      else if (p.hears) { z.state = 'investigate'; z.tx = noise.x; z.ty = noise.y; }
      let input = null;
      if (z.state === 'hunt' || z.state === 'investigate') {
        const d = Math.hypot(z.tx - z.x, z.ty - z.y);
        if (d > 24) input = { x: (z.tx - z.x) / d, y: (z.ty - z.y) / d };
        else if (z.state === 'investigate') z.state = 'wander';
        if (z.state === 'hunt' && p.distance > 520 && !p.sees) z.state = 'investigate';
      } else {
        z.wanderT -= dt;
        if (z.wanderT <= 0) { z.wanderT = 2 + rnd() * 4; z.tx = z.x + (rnd() - .5) * 420; z.ty = z.y + (rnd() - .5) * 420; }
        const d = Math.hypot(z.tx - z.x, z.ty - z.y);
        if (d > 30) input = { x: (z.tx - z.x) / d, y: (z.ty - z.y) / d };
      }
      const zSpeed = z.kind === 'rapido' ? 205 : z.kind === 'gordo' ? 82 : z.state === 'hunt' ? 128 : 58;
      if (Math.hypot(z.x - player.x, z.y - player.y) < 1500) {
        L.stepBody(z, input, dt, { maxSpeed: zSpeed, accel: 82, brake: 150, turnRate: z.kind === 'rapido' ? 1.7 : 1.25, drag: .5 });
        collide(z); z.stepPhase += z.speed * dt * .05;
      }
      const d = Math.hypot(z.x - player.x, z.y - player.y);
      if (d < 42 && z.attackCd <= 0 && player.hurtCd <= 0) {
        z.attackCd = 1.05; player.hurtCd = .8;
        const dmg = z.kind === 'gordo' ? 17 : 10;
        player.health -= dmg; burst(player.x, player.y, '#b3402e', 10);
        if (rnd() < .16 && !player.infected) { player.infected = true; toast('🤒 Mordisco. Necesitas un antibiótico… pronto.'); }
        else toast('🧟 ¡Te ha alcanzado! Empuja, corre, cierra una puerta.');
        if (companion && rnd() < .5) companion.moral -= 14;
        updateHUD();
      }
    }
    player.hurtCd -= dt;
    if (player.infected) { player.health -= dt * .55; if (player.inv.items.includes('antibiotico') && rnd() < dt * .1) toast('💊 Tienes antibiótico en la mochila: úsalo desde Mochila.'); }
    if (player.health <= 0) { die(); return; }
    // NPC y acompañante
    for (const n of npcs) {
      const isComp = companion === n;
      let tx = n.x, ty = n.y;
      if (isComp) {
        const d = Math.hypot(player.x - n.x, player.y - n.y);
        const danger = zombies.filter(z => z.hp > 0 && Math.hypot(z.x - n.x, z.y - n.y) < 190).length;
        if (danger >= 4 || n.moral < 22) { n.state = 'flee'; toast('🏃 ' + n.name + ' huye: «¡Esto es demasiado!»'); companion = null; }
        else if (d > 86) { tx = player.x - Math.cos(player.angle) * 60; ty = player.y - Math.sin(player.angle) * 60; }
        // Compañero empuja zombis cercanos
        for (const z of zombies) if (z.hp > 0 && Math.hypot(z.x - n.x, z.y - n.y) < 52 && rnd() < dt * 1.4) { z.vx += (z.x - n.x) * 4; z.vy += (z.y - n.y) * 4; if (rnd() < .22) { z.downed = Math.max(z.downed, 2.4); } emitNoise('melee', n.x, n.y); }
      } else if (n.state === 'flee') {
        const b = world.buildings.find(x => x.id === n.home); if (b) { tx = b.x + b.w / 2; ty = b.y + b.h / 2; if (Math.hypot(tx - n.x, ty - n.y) < 50) n.state = 'refuge'; }
      }
      const d = Math.hypot(tx - n.x, ty - n.y);
      if (d > 18) { L.stepBody(n, { x: (tx - n.x) / d, y: (ty - n.y) / d }, dt, { maxSpeed: isComp ? 205 : 120, accel: 120, brake: 200, turnRate: 1.9, drag: .55 }); collide(n); n.stepPhase += n.speed * dt * .055; }
    }
    if (rnd() < dt * .025) moveHordes(1);
    // Descubrir lugares y escapes
    for (const b of world.buildings) if (b.important && Math.hypot(b.x + b.w / 2 - player.x, b.y + b.h / 2 - player.y) < 620 && !discovered.has(b.id)) { discovered.add(b.id); toast('📍 ' + b.label + ' descubierto'); }
    for (const e of world.escapes) if (Math.hypot(e.x - player.x, e.y - player.y) < 150 && !e.seen) { e.seen = true; toast(e.label + ': necesita ' + L.ITEMS[e.part].label + ' y a ' + e.specialist + '. (Huida final en la siguiente versión)'); }
    for (const p of particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; }
    particles = particles.filter(p => p.t < p.life);
    for (const f of floaters) { f.t += dt; f.y -= dt * 28; } floaters = floaters.filter(f => f.t < 1.5);
    cam.x = L.lerp(cam.x, player.x + player.vx * .35, 1 - Math.exp(-dt * 4));
    cam.y = L.lerp(cam.y, player.y + player.vy * .35, 1 - Math.exp(-dt * 4));
    if (rnd() < dt * .5) updateHUD();
    if (rnd() < dt * .12) save();
  }
  function die() {
    paused = true;
    showPanel('<h2>💀 Has muerto</h2><p>Superviviente nº ' + survivorNo + ' · Día ' + day + ' · ' + kills + ' zombis rematados.</p><p>El mundo sigue: tus saqueos, tus muertos y tu cadáver con la mochila quedan donde cayeron. Otro superviviente despierta en la ciudad.</p><div class="row"><button onclick="window.__newSurvivor()">Despertar como otro superviviente</button><button onclick="window.__newWorld()">Ciudad nueva</button></div>');
    // Cadáver saqueable con tu mochila
    for (const item of player.inv.items) world.loot.push({ id: 'corpse' + Date.now() + item, item, x: player.x + (rnd() - .5) * 50, y: player.y + (rnd() - .5) * 50, building: null });
  }
  window.__newSurvivor = () => { survivorNo++; const keep = { looted, deadZombies, doors, discovered, partsFound, day, timeH, kills }; startWorld(seed, true); Object.assign(window, {}); looted = keep.looted; deadZombies = keep.deadZombies; doors = keep.doors; discovered = keep.discovered; partsFound = keep.partsFound; day = keep.day; timeH = keep.timeH; kills = keep.kills; spawnZombies(); paused = false; hidePanel(); save(); };
  window.__newWorld = () => { startWorld('ciudad-' + Math.floor(rnd() * 99999), false); paused = false; hidePanel(); save(); };

  function interact() {
    // Puerta cercana
    for (const b of world.buildings) {
      const d = L.doorPos(b);
      if (Math.hypot(d.x - player.x, d.y - player.y) < 64) {
        doors[b.id] = doors[b.id] === 'closed' ? 'open' : 'closed';
        emitNoise('loot'); gainXP('manitas', .6);
        toast(doors[b.id] === 'closed' ? '🚪 Puerta atrancada. Dormir aquí será más seguro.' : '🚪 Puerta abierta.');
        save(); return;
      }
    }
    // Bici/patines
    if (player.bike) { player.bike = null; toast('Te bajas. A pie se gira mejor y se hace menos ruido.'); return; }
    for (const bike of world.bikes) if (Math.hypot(bike.x - player.x, bike.y - player.y) < 58) {
      if (insideBuilding(player)) { toast('Dentro no.'); return; }
      player.bike = bike; toast(bike.kind === 'bicicleta' ? '🚲 Bicicleta: rápida, giro amplio, ruido de ruedas.' : '🛼 Patines: rápidos y traicioneros al girar.'); return;
    }
    // NPC cercano: hablar / reclutar
    for (const n of npcs) if (Math.hypot(n.x - player.x, n.y - player.y) < 76) {
      if (companion === n) { companion = null; toast(n.name + ': «Te espero en el refugio.»'); }
      else if (!companion) { companion = n; n.moral = Math.min(100, n.moral + player.attrs.carisma * 4); gainXP('carisma', 2); toast('🤝 ' + n.name + ' (' + n.role + ') te acompaña. «' + n.story + '»'); }
      else toast(n.name + ' (' + n.role + '): «' + n.story + '»');
      return;
    }
    toast('Nada que usar aquí. Puertas, bicis y gente se usan con E.');
  }
  function useItem(item) {
    const def = L.ITEMS[item];
    if (def.fatigue) { player.fatigue = L.clamp(player.fatigue + def.fatigue, 0, 100); L.invRemove(player.inv, item); toast(def.icon + ' ' + def.label + ': cansancio ' + def.fatigue); }
    else if (item === 'venda') { player.health = Math.min(100, player.health + 18); L.invRemove(player.inv, item); toast('🩹 Venda puesta.'); }
    else if (item === 'antibiotico') { player.infected = false; player.health = Math.min(100, player.health + 8); L.invRemove(player.inv, item); toast('💊 Antibiótico tomado. La infección remite.'); }
    else if (item === 'morfina') { player.health = Math.min(100, player.health + 30); L.invRemove(player.inv, item); toast('💉 Morfina. Todo duele menos un rato.'); }
    else { toast(def.icon + ' ' + def.label + (def.weapon ? ' (arma automática al acercarte)' : def.gun ? ' (Q o clic para disparar)' : '')); return; }
    updateHUD(); save(); showInventory();
  }
  function showPanel(html) { const p = $('panel'); p.innerHTML = html + '<div class="row"><button onclick="window.__closePanel()">Cerrar</button></div>'; p.classList.remove('hidden'); paused = true; }
  function hidePanel() { $('panel').classList.add('hidden'); paused = false; }
  window.__closePanel = hidePanel;
  function showInventory() {
    const items = player.inv.items.map((item, i) => '<span class="item">' + L.ITEMS[item].icon + ' ' + L.ITEMS[item].label + ' <button onclick="window.__useItem(\'' + item + '\')">Usar</button> <button onclick="window.__dropItem(' + i + ')">Descartar</button></span>').join(' ') || '<i>Mochila vacía. El loot se recoge solo al pasar.</i>';
    const recipes = L.RECIPES.map(r => '<button ' + (L.canCraft(player.inv, r) ? '' : 'disabled') + ' onclick="window.__craft(\'' + r.id + '\')">🔨 ' + r.label + ' (' + r.needs.map(n => L.ITEMS[n].label).join(' + ') + ')</button>').join(' ');
    const attrs = Object.entries(player.attrs).map(([k, v]) => k + ' ' + v).join(' · ');
    showPanel('<h2>🎒 Mochila ' + player.inv.items.length + '/' + player.inv.capacity + '</h2><p>' + attrs + ' · Munición ' + player.ammo + (player.infected ? ' · 🤒 INFECTADO' : '') + '</p><div class="row">' + items + '</div><h3>Craftear en segundos</h3><div class="row">' + recipes + '</div><p>Descartar es para siempre. Craftear libera sitio y da algo útil.</p>');
  }
  window.__useItem = useItem;
  window.__dropItem = i => { const item = player.inv.items.splice(i, 1)[0]; toast('Descartado para siempre: ' + L.ITEMS[item].label); showInventory(); save(); };
  window.__craft = id => { const r = L.RECIPES.find(x => x.id === id); if (L.craft(player.inv, r)) { gainXP('manitas', 2.5); emitNoise('loot'); toast('🔨 Hecho: ' + r.label); } showInventory(); save(); };
  function showMap() {
    showPanel('<h2>🗺️ Ciudad y alrededores</h2><canvas id="minimap" width="760" height="560" style="width:100%;border:3px solid #2e2622;background:#d8c9a8"></canvas><p>⭐ Tú · 🏥 lugares descubiertos · 🚁⛵🚂🎈 escapes · manchas rojas: hordas conocidas por el ruido</p>');
    const c = document.getElementById('minimap'), g = c.getContext('2d');
    const sx = c.width / L.WORLD.w, sy = c.height / L.WORLD.h;
    for (const d of world.districts) { g.fillStyle = d.color; g.globalAlpha = .55; g.fillRect(d.x * sx, d.y * sy, d.w * sx, d.h * sy); g.globalAlpha = 1; g.fillStyle = '#2e2622'; g.font = 'bold 13px Georgia'; g.fillText(d.name, d.x * sx + 6, d.y * sy + 18); }
    g.fillStyle = '#5b7d8a'; g.fillRect(world.river.x * sx, 0, world.river.w * sx, c.height);
    g.strokeStyle = 'rgba(60,50,40,.5)'; for (const r of world.roads) { g.beginPath(); g.moveTo(r.x * sx, r.y * sy); g.lineTo((r.x + r.w) * sx, (r.y + r.h) * sy); g.stroke(); }
    for (const b of world.buildings) if (b.important && discovered.has(b.id)) { g.font = '17px serif'; g.fillText('🏥', b.x * sx, b.y * sy); }
    for (const e of world.escapes) { g.font = '20px serif'; g.fillText(e.label.split(' ')[0], e.x * sx - 8, e.y * sy); }
    for (const h of world.hordes) if (h.interest > .12) { g.fillStyle = 'rgba(179,64,46,.55)'; g.beginPath(); g.arc(h.x * sx, h.y * sy, 8 + h.size / 4, 0, L.TAU); g.fill(); }
    g.font = '24px serif'; g.fillText('⭐', player.x * sx - 10, player.y * sy + 8);
  }
  function showHelp() { showPanel('<h2>Cómo sobrevivir</h2><p><b>Huir es el juego.</b> Los zombis ven mal pero oyen muy bien: correr, saquear y disparar los atrae. El cuerpo a cuerpo es automático al acercarte: empujar es fácil, matar exige la cabeza.</p><p>El loot se recoge solo y hay poco. Si la mochila se llena, craftea o descarta. Duerme donde puedas antes de caer rendido; de noche, la linterna te delata.</p><p><b>PC:</b> WASD · Shift correr · C agacharse · E puerta/bici/gente · F linterna · Q o clic disparar · R descansar · M mapa.<br><b>Móvil:</b> joystick y botones; toca un zombi para dispararle.</p><p>Objetivo: reparar un escape con su pieza y convencer a su especialista. En esta versión los escapes están señalados en el mapa; la huida final llega en la siguiente.</p>'); }
  function updateHUD() {
    if (!player) return;
    const d = L.districtAt(world, player.x, player.y);
    const b = insideBuilding(player);
    $('stats').innerHTML = '<span>❤️ ' + Math.max(0, Math.round(player.health)) + '</span><span>🥱 ' + Math.round(player.fatigue) + '</span><span>' + (isNight() ? '🌙' : '☀️') + ' Día ' + day + ' ' + fmtTime() + '</span><span>🎒 ' + player.inv.items.length + '/' + player.inv.capacity + '</span><span>🧨 ' + player.ammo + '</span>' + (player.infected ? '<span>🤒 Infectado</span>' : '') + (companion ? '<span>🤝 ' + companion.name + '</span>' : '');
    $('hint').textContent = (b ? '📍 ' + b.label + ' · ' : '📍 ' + (d ? d.name : 'Afueras') + ' · ') + (player.bike ? player.bike.kind + ' · ' : '') + 'Huir > pelear · el ruido delata · E usar · Q disparar · R descansar';
  }

  // ---------- Arte cenital novela gráfica pintada ----------
  function paperTexture(g, x, y, w, h, base, seed) {
    g.fillStyle = base; g.fillRect(x, y, w, h);
    const r = L.mulberry(L.hashSeed(seed));
    g.globalAlpha = .10;
    for (let i = 0; i < Math.min(90, w * h / 9000); i++) { g.fillStyle = r() < .5 ? '#fff8e7' : '#2e2622'; g.beginPath(); g.ellipse(x + r() * w, y + r() * h, 18 + r() * 70, 8 + r() * 30, r() * 3, 0, L.TAU); g.fill(); }
    g.globalAlpha = 1;
  }
  function drawPerson(g, e, kind) {
    const bob = Math.sin(e.stepPhase) * Math.min(1, e.speed / 130) * 3;
    g.save(); g.translate(e.x, e.y + bob * .3);
    g.fillStyle = 'rgba(30,25,20,.35)'; g.beginPath(); g.ellipse(7, 12, 20, 10, .5, 0, L.TAU); g.fill();
    g.rotate(e.angle + Math.PI / 2);
    const lean = L.clamp((e.speed || 0) / 900, 0, .22);
    g.transform(1, lean, 0, 1, 0, 0);
    // Piernas que se plantan
    const stride = Math.sin(e.stepPhase) * Math.min(1, e.speed / 120) * 13;
    g.strokeStyle = kind === 'zombie' ? '#4a4238' : '#33404f'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-7, 8); g.lineTo(-9, 22 + stride); g.moveTo(7, 8); g.lineTo(9, 22 - stride); g.stroke();
    // Torso pintado
    const torso = kind === 'player' ? '#b85c48' : kind === 'npc' ? '#2e5f5d' : 'hsl(' + (e.hue || 80) + ',28%,38%)';
    g.fillStyle = torso; g.strokeStyle = 'rgba(46,38,34,.85)'; g.lineWidth = 2.4;
    g.beginPath(); g.ellipse(0, 0, 16, 20, 0, 0, L.TAU); g.fill(); g.stroke();
    g.globalAlpha = .22; g.fillStyle = '#fff8e7'; g.beginPath(); g.ellipse(-5, -6, 8, 12, -.5, 0, L.TAU); g.fill(); g.globalAlpha = 1;
    if (kind === 'player') { g.fillStyle = '#6b4a2f'; g.fillRect(-11, 2, 22, 15); g.strokeRect(-11, 2, 22, 15); }
    // Brazos: zombi alzados, jugador según arma
    g.strokeStyle = kind === 'zombie' ? '#7d8a68' : '#c98d64'; g.lineWidth = 7;
    const armSwing = Math.cos(e.stepPhase) * Math.min(1, e.speed / 120) * 8;
    g.beginPath();
    if (kind === 'zombie') { g.moveTo(-13, -6); g.lineTo(-20, -30); g.moveTo(13, -6); g.lineTo(19, -28); }
    else { g.moveTo(-14, -4); g.lineTo(-20, 10 + armSwing); g.moveTo(14, -4); g.lineTo(20, 10 - armSwing); }
    g.stroke();
    if (kind === 'player' && weaponPower() > 0) { g.strokeStyle = '#7a5230'; g.lineWidth = 5; g.beginPath(); g.moveTo(18, 8); g.lineTo(30, -22); g.stroke(); }
    // Cabeza
    g.fillStyle = kind === 'zombie' ? '#93a07a' : '#d9a06b'; g.strokeStyle = 'rgba(46,38,34,.9)'; g.lineWidth = 2.2;
    g.beginPath(); g.arc(0, -17, 11, 0, L.TAU); g.fill(); g.stroke();
    g.fillStyle = kind === 'zombie' ? '#3d4433' : '#4a3226'; g.beginPath(); g.arc(0, -21, 10, Math.PI, L.TAU); g.fill();
    if (kind === 'zombie' && e.kind === 'casco') { g.fillStyle = '#5b6b52'; g.beginPath(); g.arc(0, -18, 12, Math.PI, L.TAU); g.fill(); }
    g.restore();
    if (kind === 'zombie' && e.downed > 0) { g.save(); g.translate(e.x, e.y - 34); g.font = 'bold 15px Georgia'; g.textAlign = 'center'; g.fillStyle = '#fff8e7'; g.strokeStyle = '#2e2622'; g.lineWidth = 3; g.strokeText('¡remata!', 0, 0); g.fillText('¡remata!', 0, 0); g.restore(); }
  }
  function render() {
    const scale = Math.min(W / 980, H / 620) * 1.12;
    const vw = W / scale, vh = H / scale;
    const left = cam.x - vw / 2, top = cam.y - vh / 2;
    const hourTint = timeH < 6.5 || timeH > 20 ? '#232a3d' : timeH < 8 || timeH > 18.5 ? '#c98a5a' : '#9db38a';
    ctx.fillStyle = hourTint; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.scale(scale, scale); ctx.translate(-left, -top);
    // Distritos y suelo pintado
    for (const d of world.districts) if (d.x + d.w > left && d.x < left + vw && d.y + d.h > top && d.y < top + vh) paperTexture(ctx, d.x, d.y, d.w, d.h, d.color, d.id + seed);
    ctx.fillStyle = '#5b7d8a'; ctx.fillRect(world.river.x, top - 50, world.river.w, vh + 100);
    ctx.fillStyle = '#7fa3ad'; for (let i = 0; i < 24; i++) { const y = top + ((i * 173) % Math.max(1, vh)); ctx.fillRect(world.river.x + 18 + (i * 37) % 130, y, 42, 3); }
    // Calles
    for (const r of world.roads) { if (r.x + r.w < left || r.x > left + vw || r.y + r.h < top || r.y > top + vh) continue;
      ctx.fillStyle = '#57504a'; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = 'rgba(244,234,213,.65)'; ctx.lineWidth = 3; ctx.setLineDash([26, 22]); ctx.beginPath();
      if (r.vertical) { ctx.moveTo(r.x + r.w / 2, r.y); ctx.lineTo(r.x + r.w / 2, r.y + r.h); } else { ctx.moveTo(r.x, r.y + r.h / 2); ctx.lineTo(r.x + r.w, r.y + r.h / 2); } ctx.stroke(); ctx.setLineDash([]); }
    for (const b of world.bridges) { ctx.fillStyle = '#8a7358'; ctx.fillRect(b.x, b.y, b.w, b.h); ctx.strokeStyle = '#2e2622'; ctx.strokeRect(b.x, b.y, b.w, b.h); }
    // Edificios: tejado o interior
    const inside = insideBuilding(player);
    for (const b of world.buildings) {
      if (b.x + b.w < left || b.x > left + vw || b.y + b.h < top || b.y > top + vh) continue;
      const isInside = inside && inside.id === b.id;
      ctx.fillStyle = 'rgba(30,25,20,.35)'; ctx.fillRect(b.x + 14, b.y + 16, b.w, b.h);
      if (isInside) {
        paperTexture(ctx, b.x, b.y, b.w, b.h, b.type === 'cueva' ? '#5a5148' : '#c9b18c', b.id);
        ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 9; ctx.strokeRect(b.x, b.y, b.w, b.h);
        // Muebles y camas
        const r = L.mulberry(L.hashSeed(b.id));
        for (let i = 0; i < 7; i++) { const fx = b.x + 26 + r() * (b.w - 90), fy = b.y + 26 + r() * (b.h - 80);
          ctx.fillStyle = ['#7a5230', '#5f6b52', '#8a4a3a', '#4a5a6b'][i % 4]; ctx.fillRect(fx, fy, 44 + r() * 36, 26 + r() * 22); ctx.strokeStyle = 'rgba(46,38,34,.7)'; ctx.lineWidth = 2; ctx.strokeRect(fx, fy, 44, 26); }
        if (b.beds) { ctx.fillStyle = '#7d94a8'; ctx.fillRect(b.x + 24, b.y + b.h - 58, 74, 38); ctx.fillStyle = '#fff8e7'; ctx.fillRect(b.x + 28, b.y + b.h - 54, 24, 30); ctx.font = '20px serif'; ctx.fillText('💤', b.x + 62, b.y + b.h - 30); }
      } else {
        const roof = b.type === 'cueva' ? '#6b6258' : 'hsl(' + b.hue + ',32%,' + (b.important ? 42 : 36) + '%)';
        paperTexture(ctx, b.x, b.y, b.w, b.h, roof, b.id + 'roof');
        ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 4; ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = 'rgba(46,38,34,.45)'; ctx.lineWidth = 2;
        for (let x = b.x + 28; x < b.x + b.w; x += 34) { ctx.beginPath(); ctx.moveTo(x, b.y + 6); ctx.lineTo(x, b.y + b.h - 6); ctx.stroke(); }
        if (b.important && discovered.has(b.id)) { ctx.font = 'bold 19px Georgia'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff8e7'; ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 4; ctx.strokeText(b.label, b.x + b.w / 2, b.y + 28); ctx.fillText(b.label, b.x + b.w / 2, b.y + 28); }
      }
      const door = L.doorPos(b);
      ctx.fillStyle = doors[b.id] === 'closed' ? '#7c2d20' : '#f2c14e';
      ctx.beginPath(); ctx.arc(door.x, door.y, 11, 0, L.TAU); ctx.fill(); ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 3; ctx.stroke();
    }
    // Árboles, coches, bicis, loot, escapes
    for (const t of world.trees) { if (t.x < left - 70 || t.x > left + vw + 70 || t.y < top - 70 || t.y > top + vh + 70) continue;
      ctx.fillStyle = 'rgba(30,25,20,.3)'; ctx.beginPath(); ctx.ellipse(t.x + 10, t.y + 13, t.r, t.r * .55, .4, 0, L.TAU); ctx.fill();
      ctx.fillStyle = 'hsl(' + (95 + t.s * 45) + ',38%,' + (26 + t.s * 16) + '%)'; ctx.strokeStyle = 'rgba(46,38,34,.65)'; ctx.lineWidth = 2.4;
      for (let i = 0; i < 5; i++) { const a = i / 5 * L.TAU + t.s * 4; ctx.beginPath(); ctx.arc(t.x + Math.cos(a) * t.r * .42, t.y + Math.sin(a) * t.r * .42, t.r * .58, 0, L.TAU); ctx.fill(); ctx.stroke(); } }
    for (const car of world.cars) { if (car.x < left - 100 || car.x > left + vw + 100 || car.y < top - 100 || car.y > top + vh + 100) continue;
      ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.angle);
      ctx.fillStyle = 'rgba(30,25,20,.35)'; ctx.fillRect(-34, -12, 76, 38);
      ctx.fillStyle = 'hsl(' + car.hue + ',34%,42%)'; ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 3;
      const len = car.kind === 'furgoneta' ? 92 : 76; ctx.beginPath(); ctx.roundRect(-len / 2, -19, len, 38, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#b8c9c9'; ctx.fillRect(-16, -14, 30, 28); ctx.strokeRect(-16, -14, 30, 28);
      ctx.fillStyle = '#222'; [[-len / 2 + 12, -20], [len / 2 - 12, -20], [-len / 2 + 12, 20], [len / 2 - 12, 20]].forEach(p => { ctx.beginPath(); ctx.arc(p[0], p[1], 8, 0, L.TAU); ctx.fill(); });
      ctx.restore(); }
    for (const bike of world.bikes) { if (player.bike === bike) continue; ctx.save(); ctx.translate(bike.x, bike.y); ctx.rotate(bike.angle); ctx.font = '30px serif'; ctx.textAlign = 'center'; ctx.fillText(bike.kind === 'bicicleta' ? '🚲' : '🛼', 0, 10); ctx.restore(); }
    for (const item of world.loot) { if (looted.has(item.id) || item.x < left - 50 || item.x > left + vw + 50 || item.y < top - 50 || item.y > top + vh + 50) continue;
      const pulse = 1 + Math.sin(performance.now() / 280 + item.x) * .12;
      ctx.save(); ctx.translate(item.x, item.y); ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(242,193,78,.9)'; ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(0, 0, 17, 0, L.TAU); ctx.fill(); ctx.stroke();
      ctx.font = '19px serif'; ctx.textAlign = 'center'; ctx.fillText(L.ITEMS[item.item].icon, 0, 7); ctx.restore(); }
    for (const e of world.escapes) { ctx.font = '42px serif'; ctx.textAlign = 'center'; ctx.fillText(e.label.split(' ')[0], e.x, e.y); }
    // Hordas conocidas
    for (const h of world.hordes) if (h.interest > .12) { ctx.fillStyle = 'rgba(179,64,46,.20)'; ctx.beginPath(); ctx.arc(h.x, h.y, 70 + h.size * 2, 0, L.TAU); ctx.fill(); }
    for (const n of npcs) { drawPerson(ctx, n, 'npc'); ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff8e7'; ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 3; ctx.strokeText(n.name, n.x, n.y - 36); ctx.fillText(n.name, n.x, n.y - 36); }
    for (const z of zombies) { if (z.hp <= 0 || z.x < left - 80 || z.x > left + vw + 80 || z.y < top - 80 || z.y > top + vh + 80) continue;
      if (z.downed > 0) { ctx.save(); ctx.translate(z.x, z.y); ctx.rotate(z.angle); ctx.fillStyle = '#6b7a58'; ctx.strokeStyle = '#2e2622'; ctx.beginPath(); ctx.ellipse(0, 0, 30, 15, 0, 0, L.TAU); ctx.fill(); ctx.stroke(); ctx.restore(); }
      else drawPerson(ctx, z, 'zombie'); }
    if (player.bike) { ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(player.angle); ctx.font = '38px serif'; ctx.textAlign = 'center'; ctx.fillText(player.bike.kind === 'bicicleta' ? '🚲' : '🛼', 0, 13); ctx.restore(); }
    drawPerson(ctx, player, 'player');
    for (const p of particles) { ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, L.TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    for (const f of floaters) { ctx.font = 'bold italic 21px Georgia'; ctx.textAlign = 'center'; ctx.fillStyle = f.color; ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 4; ctx.strokeText(f.text, f.x, f.y); ctx.fillText(f.text, f.x, f.y); }
    ctx.restore();
    // Noche / linterna / viñeta
    const darkness = isNight() ? .78 : timeH < 8 || timeH > 18.5 ? .34 : .05;
    if (darkness > .06) {
      ctx.save(); ctx.fillStyle = 'rgba(18,22,42,' + darkness + ')'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'destination-out';
      const px = (player.x - left) * scale, py = (player.y - top) * scale;
      const radius = player.flashlight ? 430 : 190;
      const grad = ctx.createRadialGradient(px, py, 30, px, py, radius);
      grad.addColorStop(0, 'rgba(0,0,0,.92)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(px, py, radius, 0, L.TAU); ctx.fill();
      if (player.flashlight) { ctx.save(); ctx.translate(px, py); ctx.rotate(player.angle); const cone = ctx.createLinearGradient(0, 0, 560, 0); cone.addColorStop(0, 'rgba(0,0,0,.95)'); cone.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = cone; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(560, -150); ctx.lineTo(560, 150); ctx.closePath(); ctx.fill(); ctx.restore(); }
      ctx.restore();
      if (player.flashlight) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const px2 = (player.x - left) * scale, py2 = (player.y - top) * scale; const warm = ctx.createRadialGradient(px2, py2, 10, px2, py2, 300); warm.addColorStop(0, 'rgba(255,190,90,.20)'); warm.addColorStop(1, 'rgba(255,190,90,0)'); ctx.fillStyle = warm; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    }
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .36, W / 2, H / 2, Math.max(W, H) * .72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,14,10,.42)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (player.fatigue > 82) { ctx.fillStyle = 'rgba(10,10,18,' + (0.18 + Math.sin(performance.now() / 420) * .10) + ')'; ctx.fillRect(0, 0, W, H); }
  }
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (dt > 0) fpsAvg = fpsAvg * .96 + (1 / dt) * .04;
    if (now - lastQ > 2500) { lastQ = now; quality = fpsAvg < 34 ? 2 : fpsAvg < 50 ? 1 : 0; }
    if (started) { update(dt); render(); }
  }
  requestAnimationFrame(frame);

  // ---------- Entrada ----------
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); keys[k] = true;
    if (!started) return;
    if (k === 'e') interact();
    if (k === 'f') { player.flashlight = !player.flashlight; toast(player.flashlight ? '🔦 Linterna encendida. Ves… y te ven.' : 'Linterna apagada.'); }
    if (k === 'q' || k === ' ') { e.preventDefault(); shoot(null); }
    if (k === 'r') rest();
    if (k === 'm') showMap();
    if (k === 'tab' || k === 'i') { e.preventDefault(); showInventory(); }
    if (k === 'escape') hidePanel();
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  canvas.addEventListener('pointerdown', e => {
    if (!started || paused) return;
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(W / 980, H / 620) * 1.12;
    const wx = cam.x + ((e.clientX - rect.left) * (W / rect.width) - W / 2) / scale;
    const wy = cam.y + ((e.clientY - rect.top) * (H / rect.height) - H / 2) / scale;
    let best = null, bd = 90;
    for (const z of zombies) { if (z.hp <= 0) continue; const d = Math.hypot(z.x - wx, z.y - wy); if (d < bd) { bd = d; best = z; } }
    if (best) shoot(best);
  });
  const joyEl = $('joy'), knob = $('joy-knob'); let joyId = null;
  function joyMove(e) { const r = joyEl.getBoundingClientRect(); let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const m = Math.hypot(dx, dy), max = 48; if (m > max) { dx *= max / m; dy *= max / m; } joy.x = dx / max; joy.y = dy / max; knob.style.left = (36 + dx) + 'px'; knob.style.top = (36 + dy) + 'px'; }
  joyEl.addEventListener('pointerdown', e => { joyId = e.pointerId; joyEl.setPointerCapture(joyId); joyMove(e); });
  joyEl.addEventListener('pointermove', e => { if (e.pointerId === joyId) joyMove(e); });
  const joyEnd = () => { joyId = null; joy.x = joy.y = 0; knob.style.left = '36px'; knob.style.top = '36px'; };
  joyEl.addEventListener('pointerup', joyEnd); joyEl.addEventListener('pointercancel', joyEnd);
  document.querySelectorAll('#touchbtns button').forEach(btn => {
    const act = btn.dataset.act;
    btn.addEventListener('pointerdown', e => { e.preventDefault();
      if (act === 'shoot') shoot(null); if (act === 'interact') interact(); if (act === 'run') touchRun = true;
      if (act === 'light') { player.flashlight = !player.flashlight; toast(player.flashlight ? '🔦 Linterna encendida: te delata.' : 'Linterna apagada.'); }
      if (act === 'rest') rest(); });
    btn.addEventListener('pointerup', () => { if (act === 'run') touchRun = false; });
  });
  if ('ontouchstart' in window) $('touch').classList.remove('hidden');
  $('btn-play').onclick = () => { $('cover').classList.add('hidden'); started = true; if (!load()) startWorld(seed, false); updateHUD(); toast('Escucha. Muévete despacio. Huye si vienen.'); };
  $('btn-map').onclick = () => started && showMap();
  $('btn-inv').onclick = () => started && showInventory();
  $('btn-help').onclick = showHelp;
  $('btn-new').onclick = () => { const s = prompt('Semilla de la ciudad (vacío = aleatoria):', ''); startWorld(s || 'ciudad-' + Math.floor(rnd() * 99999), false); started = true; $('cover').classList.add('hidden'); hidePanel(); save(); };
  // Arranque tras portada: mundo listo para el primer frame
  startWorld(seed, false);
})();
