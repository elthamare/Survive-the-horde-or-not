// ¡Que vienen! 2.0 — cenital en tiempo real. Huir es el juego; cada calle se cruza con miedo.
(function () {
  'use strict';
  const L = window.QueVienenLogic;
  const Sound = window.QueVienenAudio || { unlock() {}, event() {}, update() {}, setListener() {},
    toggleMute() { return true; }, setVolume() {}, isMuted() { return true; }, getVolume() { return 0; } };
  const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas'), lightCtx = lightCanvas.getContext('2d');
  const $ = id => document.getElementById(id);
  const SAVE_KEY = 'que-vienen-2-save';
  let W = 960, H = 540, quality = 0, fpsAvg = 60, lastQ = 0;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  function portraitBlocked() { return isTouch && window.innerHeight > window.innerWidth; }
  function resize() {
    // Pantalla completa de verdad: el lienzo ocupa todo el viewport, sin marco.
    W = canvas.width = Math.max(320, Math.floor(window.innerWidth));
    H = canvas.height = Math.max(240, Math.floor(window.innerHeight));
    lightCanvas.width = W; lightCanvas.height = H;
    const rot = $('rotate'); if (rot) rot.classList.toggle('hidden', !portraitBlocked());
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 60));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
  // Al empezar (gesto del usuario): pantalla completa + horizontal bloqueado
  // donde el navegador lo permite; si no, el aviso de girar manda.
  function enterFullscreen() {
    try {
      const el = document.documentElement;
      const req = el.requestFullscreen && el.requestFullscreen({ navigationUI: 'hide' });
      if (req && req.catch) req.catch(() => {});
      const lock = () => { try {
        const p = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape');
        if (p && p.catch) p.catch(() => {});
      } catch (e) {} };
      if (req && req.then) req.then(lock).catch(lock); else lock();
    } catch (e) {}
    setTimeout(resize, 120);
  }
  resize();

  let seed = 'ciudad-1', world, player, zombies = [], npcs = [], fauna = [], particles = [], floaters = [];
  let looted = new Set(), deadZombies = new Set(), doorStates = {}, timeH = 9, day = 1, noise = null, noiseT = 0;
  let started = false, paused = false, cam = { x: 0, y: 0 }, keys = {}, joy = { x: 0, y: 0 }, touchRun = false;
  let companion = null, discovered = new Set(), partsFound = new Set(), kills = 0, survivorNo = 1;
  let objectiveStage = 0, objectives = [], weather = null, weatherKey = '', lightning = 0, doorNoiseCd = {}, objectiveToasted = false;
  let explored = new Set(), exploredMarkT = 0;
  let rhythm = { active: false, t: 0, period: 0.9, target: null }, beatShown = false;
  let audioFireSources = [], groanCd = 0;
  // Contexto automático: sin botón «usar». Acercarte y quedarte un instante
  // habla, monta la bici, atranca o descansa según el sitio; moverte cancela.
  let autoCtx = { key: null, t: 0, label: '' }, autoCd = {};
  let faunaSoundCd = 0;
  const EXPLORE_CELL = 96;
  const exploreKey = (x, y) => Math.floor(x / EXPLORE_CELL) + ',' + Math.floor(y / EXPLORE_CELL);
  const rnd = () => Math.random();
  const clamp = L.clamp;

  function newPlayer(x, y) {
    return { x, y, vx: 0, vy: 0, angle: -Math.PI / 2, speed: 0, r: 17, health: 100, fatigue: 12, infected: false,
      attrs: { fuerza: 3, agilidad: 3, punteria: 2, resistencia: 3, manitas: 2, carisma: 2 },
      xp: {}, inv: L.makeInventory(10), ammo: 0, flashlight: false, crouched: false, bike: null,
      meleeCd: 0, meleeAnim: 0, hurtCd: 0, stepPhase: 0, climbT: 0, variant: 3 };
  }
  function openPointNear(x, y, r) {
    if (L.isOpenPoint(world, x, y, r || 17, doorStates)) return { x, y };
    for (let d = 30; d < 920; d += 40) for (let i = 0; i < 12; i++) {
      const a = i / 12 * L.TAU, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      if (L.isOpenPoint(world, px, py, r || 17, doorStates)) return { x: px, y: py };
    }
    return { x, y };
  }
  function spawnZombies() {
    zombies = [];
    const r = L.mulberry(L.hashSeed(seed + '-z'));
    for (let i = 0; i < 430; i++) {
      let x, y;
      if (r() < 0.2 && world.buildings.length) {
        const b = world.buildings[Math.floor(r() * world.buildings.length)];
        const room = b.layout.rooms[Math.floor(r() * b.layout.rooms.length)];
        x = room.x + room.w / 2; y = room.y + room.h / 2;
      } else {
        const urban = r() < 0.78;
        x = urban ? 2400 + r() * 10400 : 840 + r() * 12800;
        y = urban ? 2600 + r() * 7200 : 700 + r() * 9200;
      }
      if (Math.hypot(x - player.x, y - player.y) < 1150) continue;
      const p = openPointNear(x, y, 17);
      const kind = r() < 0.07 ? 'rapido' : r() < 0.16 ? 'gordo' : r() < 0.24 ? 'casco' : 'normal';
      zombies.push({ id: 'z' + i, x: p.x, y: p.y, vx: 0, vy: 0, angle: r() * L.TAU, speed: 0,
        r: kind === 'gordo' ? 23 : 17, kind, state: 'wander', tx: p.x, ty: p.y, downed: 0,
        hp: kind === 'gordo' ? 5 : 3, attackCd: 0, wanderT: r() * 4, hue: Math.floor(r() * 360),
        stepPhase: r() * 6, variant: Math.floor(r() * 12), mark: '', markT: 0, reactionT: 0, climbT: 0, bangT: 0 });
    }
    zombies = zombies.filter(z => !deadZombies.has(z.id));
  }
  function spawnNPCs() {
    npcs = [];
    const names = [['Lucía', 'enfermera', 'Busco antibióticos para mi hermano.'], ['Tomás', 'herrero', 'Perdí a mi perro cerca del industrial.'],
      ['Vera', 'globosista', 'Mi globo sigue en el campo de fiestas.'], ['Iker', 'capitán', 'Mi barco espera en el puerto.'],
      ['Sara', 'piloto', 'El helicóptero del hospital aún puede volar.'], ['Bruno', 'maquinista', 'El tren necesita una válvula y a mi hija.']];
    world.refuges.forEach((bid, ri) => {
      const b = world.buildings.find(x => x.id === bid); if (!b) return;
      for (let i = 0; i < 3; i++) {
        const n = names[(ri * 3 + i) % names.length];
        const room = b.layout.rooms[i % b.layout.rooms.length];
        const p = openPointNear(room.x + room.w / 2 + (i - 1) * 54, room.y + room.h / 2, 16);
        npcs.push({ id: 'npc' + ri + '-' + i, name: n[0], role: n[1], story: n[2], x: p.x, y: p.y,
          vx: 0, vy: 0, angle: 0, speed: 0, r: 16, home: bid, moral: 55 + i * 12, state: 'refuge',
          stepPhase: i, variant: ri * 3 + i, climbT: 0 });
      }
    });
  }
  function currentObjective() { return objectives[Math.min(objectiveStage, objectives.length - 1)] || null; }
  function refreshAudioSources() {
    audioFireSources = [];
    if (!world) return;
    for (const b of world.buildings) {
      if (world.refuges.includes(b.id)) {
        audioFireSources.push({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
      }
      for (const f of b.layout.furniture || []) {
        if (f.kind === 'hoguera') audioFireSources.push({ x: f.x + f.w / 2, y: f.y + f.h / 2 });
      }
    }
  }
  function syncSoundUI() {
    const b = $('btn-sound'), v = $('vol');
    if (b) { b.textContent = Sound.isMuted() ? '🔇' : '🔊';
      b.title = Sound.isMuted() ? 'Sonido silenciado (N)' : 'Silenciar sonido (N)'; }
    if (v && document.activeElement !== v) v.value = Math.round(Sound.getVolume() * 100);
  }
  function refreshWeather(announce) {
    const w = L.weatherAt(seed, day, timeH, player.x, player.y);
    const key = w.kind + '-' + w.zone + '-' + w.period;
    if (announce && weather && key !== weatherKey && w.kind !== 'clear') {
      toast(w.kind === 'rain' ? '🌧️ Lluvia: tapa tus pasos, pero resbala y oscurece.' :
        w.kind === 'snow' ? '❄️ Nieve: pasos lentos, mundo amortiguado.' :
        w.kind === 'fog' ? '🌫️ Niebla espesa: no te ven… ni tú a ellos.' : '🍃 Viento: las hojas tapan y delatan a la vez.');
    }
    weather = w; weatherKey = key;
  }
  function startWorld(newSeed, keepWorld) {
    seed = newSeed || seed;
    world = L.generateWorld(seed);
    objectives = L.objectiveChain(world);
    if (!keepWorld) {
      looted = new Set(); deadZombies = new Set(); doorStates = {}; doorNoiseCd = {};
      explored = new Set(); discovered = new Set(); partsFound = new Set();
      day = 1; timeH = 9; kills = 0; survivorNo = 1; objectiveStage = 0;
    }
    player = newPlayer(world.start.x, world.start.y);
    const p = openPointNear(player.x, player.y, player.r); player.x = p.x; player.y = p.y;
    companion = null; fauna = L.generateFauna(world, seed); spawnZombies(); spawnNPCs(); refreshWeather(false); refreshAudioSources();
    cam.x = player.x; cam.y = player.y;
    toast('💡 Has visto una luz encendida a lo lejos. Sigue la flecha, pero cruza cada calle como si te miraran.');
    updateHUD();
  }
  function save() {
    if (!started || !player) return;
    try {
      // Solo se persisten atrancadas/rotas; el vaivén de la hoja es transitorio.
      const savedDoors = {};
      for (const b of world.buildings) {
        const o = L.doorOpening(b); if (!o) continue;
        const st = doorStates[o.id];
        if (st && (st.barricaded || st.broken)) {
          savedDoors[b.id] = { state: st.broken ? 'broken' : 'closed', hp: st.hp };
        }
      }
      localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 5, seed, looted: [...looted],
        deadZombies: [...deadZombies], doors: savedDoors, explored: [...explored],
        day, timeH, kills, survivorNo, objectiveStage,
        discovered: [...discovered], partsFound: [...partsFound],
        player: { x: player.x, y: player.y, angle: player.angle, health: player.health, fatigue: player.fatigue,
          attrs: player.attrs, xp: player.xp, inv: player.inv.items, ammo: player.ammo } }));
    } catch (e) {}
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!s) return false;
      seed = s.seed; world = L.generateWorld(seed); objectives = L.objectiveChain(world);
      looted = new Set(s.looted); deadZombies = new Set(s.deadZombies);
      explored = new Set(s.explored || []);
      // Migración: guardados antiguos traen { edificio: {state} }; las puertas
      // normales pasan a abatibles cerradas, atrancadas/rotas se conservan.
      doorStates = {}; doorNoiseCd = {};
      const savedDoors = s.doors || s.doorStates || {};
      for (const b of world.buildings) {
        const raw = savedDoors[b.id]; if (!raw) continue;
        const legacy = L.doorState(savedDoors, b.id);
        if (legacy.barricaded || legacy.broken) {
          const o = L.doorOpening(b);
          if (o) doorStates[o.id] = { angle: 0, vel: 0, barricaded: legacy.barricaded,
            broken: legacy.broken, hp: legacy.hp };
        }
      }
      day = s.day; timeH = s.timeH; kills = s.kills; survivorNo = s.survivorNo;
      objectiveStage = s.objectiveStage || 0;
      discovered = new Set(s.discovered); partsFound = new Set(s.partsFound);
      let px = s.player.x, py = s.player.y;
      // Migración de escala: v3/v4 vivían en un mundo mitad (7600x5500) y
      // las anteriores en 5200x3800; la posición y lo explorado se reescalan.
      if (!s.version || s.version < 3) { px *= L.WORLD.w / 5200; py *= L.WORLD.h / 3800; }
      else if (s.version < 5) {
        px *= 2; py *= 2;
        const scaled = new Set();
        for (const key of explored) {
          const [cx, cy] = key.split(',').map(Number);
          if (Number.isFinite(cx) && Number.isFinite(cy)) {
            scaled.add((cx * 2) + ',' + (cy * 2)); scaled.add((cx * 2 + 1) + ',' + (cy * 2));
            scaled.add((cx * 2) + ',' + (cy * 2 + 1)); scaled.add((cx * 2 + 1) + ',' + (cy * 2 + 1));
          }
        }
        explored = scaled;
      }
      player = newPlayer(px, py);
      Object.assign(player, { angle: s.player.angle, health: s.player.health, fatigue: s.player.fatigue,
        attrs: s.player.attrs, xp: s.player.xp || {}, ammo: s.player.ammo });
      player.inv.items = s.player.inv || [];
      const p = openPointNear(player.x, player.y, player.r); player.x = p.x; player.y = p.y;
      fauna = L.generateFauna(world, seed); spawnZombies(); spawnNPCs(); refreshWeather(false); refreshAudioSources(); cam.x = player.x; cam.y = player.y;
      return true;
    } catch (e) { return false; }
  }
  let toastTimer = null;
  function toast(msg, ms) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms || 3600);
  }
  function gainXP(attr, amount) {
    player.xp[attr] = (player.xp[attr] || 0) + amount;
    const need = 30 + player.attrs[attr] * 22;
    if (player.xp[attr] >= need && player.attrs[attr] < 10) {
      player.xp[attr] -= need; player.attrs[attr]++;
      toast('⬆️ ' + attr + ' sube a ' + player.attrs[attr]); Sound.event('levelUp', {});
    }
  }
  function emitNoise(kind, x, y) {
    let radius = L.noiseRadius(kind); if (!radius) return;
    if (weather) radius *= kind === 'shot' ? Math.max(0.88, weather.noiseMul) : weather.noiseMul;
    noise = { x: x == null ? player.x : x, y: y == null ? player.y : y, radius, kind }; noiseT = 1.4;
    for (const h of world.hordes) if (Math.hypot(h.x - noise.x, h.y - noise.y) < radius + 900) {
      h.interest = Math.min(1, h.interest + radius / 1100); h.tx = noise.x; h.ty = noise.y;
    }
  }
  function isNight() { return timeH < 6.5 || timeH > 20; }
  function insideBuilding(e) { return L.buildingAt(world, e.x, e.y); }
  function getDoor(opening) {
    if (!doorStates[opening.id]) doorStates[opening.id] = L.makeDoorState();
    return doorStates[opening.id];
  }
  function exteriorDoor(b) { const o = L.doorOpening(b); return o ? getDoor(o) : L.makeDoorState(); }
  function doorState(b) {
    const st = exteriorDoor(b);
    return { state: st.broken ? 'broken' : st.barricaded ? 'barricaded' : 'swing',
      hp: st.hp, barricaded: st.barricaded, broken: st.broken, angle: st.angle };
  }
  // Empuje de hojas: quien atraviesa una puerta la abre en su sentido de paso;
  // sin empuje, el muelle la cierra suave. Solo se simulan puertas en movimiento
  // o cerca de alguien, para no gastar CPU en toda la ciudad.
  function updateDoors(dt) {
    const pushes = {};
    const actors = [player, ...npcs];
    for (const z of zombies) {
      if (z.hp > 0 && Math.abs(z.x - player.x) < 1050 && Math.abs(z.y - player.y) < 1050) actors.push(z);
    }
    for (const e of actors) {
      const o = L.openingAt(world, e.x, e.y, 30);
      if (!o || !L.isDoorKind(o)) continue;
      const st = getDoor(o);
      if (st.barricaded || st.broken) continue;
      const push = L.doorPush(o, e);
      if (push && (!pushes[o.id] || push.strength > pushes[o.id].strength)) pushes[o.id] = push;
    }
    for (const id of Object.keys(doorStates)) {
      const st = doorStates[id];
      if (st.barricaded || st.broken) continue;
      if (!pushes[id] && Math.abs(st.angle) < 0.012 && Math.abs(st.vel) < 0.05) continue;
      L.stepDoor(st, pushes[id] || null, dt);
    }
    for (const id of Object.keys(doorNoiseCd)) {
      doorNoiseCd[id] -= dt; if (doorNoiseCd[id] <= 0) delete doorNoiseCd[id];
    }
  }
  function moveWithCollision(e, input, dt, opts) {
    let hit = false;
    const steps = e.speed > 260 ? 3 : 2;
    for (let i = 0; i < steps; i++) {
      L.stepBody(e, input, dt / steps, opts);
      if (L.resolveCollisions(world, e, { doors: doorStates })) hit = true;
    }
    return hit;
  }
  function weaponPower() {
    let best = 0;
    for (const i of player.inv.items) if (L.ITEMS[i] && L.ITEMS[i].weapon) best = Math.max(best, L.ITEMS[i].weapon);
    return best;
  }
  function hasGun() { return player.inv.items.find(i => L.ITEMS[i] && L.ITEMS[i].gun); }
  function addFloater(x, y, text, color) { floaters.push({ x, y, text, color: color || '#fff8e7', t: 0 }); }
  function burst(x, y, color, n) {
    if (quality > 1) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) particles.push({ x, y, vx: (rnd() - .5) * 170, vy: (rnd() - .5) * 170,
      t: 0, life: .45 + rnd() * .5, color, r: 2 + rnd() * 4 });
  }
  function advanceObjective(reason) {
    if (objectiveStage >= objectives.length - 1) return;
    objectiveStage++; objectiveToasted = false;
    const o = currentObjective();
    toast('🎯 ' + (reason ? reason + ' ' : '') + o.label, 4600); Sound.event('objective', {});
    updateHUD(); save();
  }
  function updateObjective() {
    const o = currentObjective(); if (!o) return;
    const d = Math.hypot(o.x - player.x, o.y - player.y);
    if (o.id === 'light' && (d < o.radius || (o.building && insideBuilding(player) && insideBuilding(player).id === o.building))) {
      advanceObjective('Has llegado a la luz.');
    } else if (o.id === 'escape' && d < o.radius) advanceObjective('Ahí está. No basta con mirarlo.');
    else if (o.id === 'part' && (partsFound.has(o.item) || player.inv.items.includes(o.item))) advanceObjective('Pieza conseguida.');
    else if (o.id === 'return' && d < o.radius && !objectiveToasted) { objectiveToasted = true; toast('🎯 Escape preparado en el mapa: reparar y convencer llega en la siguiente versión.'); Sound.event('objective', {}); }
  }

  function autoLoot() {
    for (const item of world.loot) {
      if (looted.has(item.id)) continue;
      if (Math.hypot(item.x - player.x, item.y - player.y) > 38) continue;
      if (!L.hasLineOfSight(world, player, item, doorStates)) continue;
      const def = L.ITEMS[item.item];
      if (def.ammo) {
        player.ammo += def.ammo; looted.add(item.id);
        toast(def.icon + ' ' + def.catLabel + ': ' + def.label + ' +' + def.ammo + ' (total ' + player.ammo + ')'); emitNoise('loot'); Sound.event('lootAmmo', {}); continue;
      }
      if (L.invAdd(player.inv, item.item)) {
        looted.add(item.id); emitNoise('loot');
        if (def.part) { partsFound.add(def.part); toast(def.icon + ' ' + def.catLabel + ': ' + def.label + ' — busca a su especialista'); Sound.event('lootPart', {}); }
        else { toast(def.icon + ' ' + def.catLabel + ': ' + def.label + ' → mochila (' + player.inv.items.length + '/' + player.inv.capacity + ')'); Sound.event('loot', {}); }
        burst(item.x, item.y, '#f2c14e', 8);
      } else if (!item.warned) {
        item.warned = true;
        toast('🎒 Mochila llena: craftea algo o descarta para siempre (Mochila)'); Sound.event('full', {}); showInventory();
      }
    }
  }
  function meleeTarget() {
    let best = null, bd = 72;
    for (const z of zombies) {
      if (z.hp <= 0) continue;
      const d = Math.hypot(z.x - player.x, z.y - player.y);
      if (d < bd && L.hasLineOfSight(world, player, z, doorStates)) { bd = d; best = z; }
    }
    return best;
  }
  function meleeStrike(best, judge) {
    player.meleeCd = 0.72; player.meleeAnim = 1; emitNoise('melee');
    gainXP('fuerza', judge ? judge.xp : 1.2);
    if (judge && judge.grade === 'perfecto') gainXP('agilidad', 1.5);
    const wp = weaponPower(), mult = judge ? judge.mult : 1;
    const push = (165 + player.attrs.fuerza * 24 + wp * 48) * mult;
    best.vx += Math.cos(player.angle) * push; best.vy += Math.sin(player.angle) * push;
    const downed = best.downed > 0;
    const headP = clamp(L.headChance(player.attrs, wp, downed, false) + (judge ? judge.headBonus : 0), 0.03, 0.95);
    if (judge) addFloater(player.x, player.y - 52, judge.label, judge.grade === 'flojo' ? '#d8c9a8' : '#f2c14e');
    if (rnd() < headP) {
      best.hp = 0; kills++; deadZombies.add(best.id); burst(best.x, best.y, '#b3402e', 16);
      Sound.event('headHit', { x: best.x, y: best.y, priority: 2 });
      Sound.event('zombieDie', { x: best.x, y: best.y, seed: best.variant, kind: best.kind });
      addFloater(best.x, best.y - 34, downed ? '¡REMATE!' : '¡A LA CABEZA!', '#f2c14e'); gainXP('fuerza', 3);
    } else {
      best.hp -= (0.55 + wp * 0.45 + player.attrs.fuerza * 0.08) * mult;
      if (judge && judge.grade === 'perfecto') Sound.event('rhythmPerfect', { x: best.x, y: best.y });
      else if (judge && judge.grade === 'bueno') Sound.event('rhythmGood', { x: best.x, y: best.y });
      else if (judge) Sound.event('rhythmBad', { x: best.x, y: best.y });
      else Sound.event('meleeHit', { x: best.x, y: best.y });
      if (best.hp <= 1.15 && !downed) { best.downed = 3.2; addFloater(best.x, best.y - 34, '¡TUMBADO!', '#fff8e7');
        Sound.event('zombieDown', { x: best.x, y: best.y, seed: best.variant, kind: best.kind }); }
      else addFloater(best.x, best.y - 34, '¡POF!', '#fff8e7');
      burst(best.x, best.y, '#8a4a3a', 7);
    }
    rhythm.active = false; rhythm.t = 0; rhythm.target = null;
    save();
  }
  // Cuerpo a cuerpo: automático si no haces nada, pero con un anillo de ritmo
  // que se cierra sobre ti. Pulsar el botón de golpe (o J) justo cuando el
  // anillo llega pega más fuerte, apunta mejor a la cabeza y entrena más.
  function meleeAuto(dt) {
    player.meleeCd -= dt; player.meleeAnim = Math.max(0, player.meleeAnim - dt * 3.4);
    const best = meleeTarget();
    if (!best) { rhythm.active = false; rhythm.t = 0; rhythm.target = null; setBeat(false); return; }
    if (!rhythm.active || rhythm.target !== best) {
      rhythm.active = true; rhythm.t = 0; rhythm.target = best;
      rhythm.period = clamp(1.02 - player.attrs.agilidad * 0.03, 0.78, 1.0);
    }
    rhythm.t += dt;
    const phase = rhythm.t / rhythm.period;
    setBeat(phase > 0.82 && phase < 1.2);
    // Si dejas pasar el compás, el personaje golpea solo, normal y sin premio.
    if (phase >= 1.32 && player.meleeCd <= 0) meleeStrike(best, null);
  }
  function setBeat(on) {
    if (on === beatShown) return; beatShown = on;
    const b = $('btn-melee'); if (b) b.classList.toggle('beat', on);
  }
  function meleePress() {
    if (!started || paused) return;
    const best = meleeTarget();
    if (!best) { player.meleeAnim = 1; Sound.event('meleeSwing', {}); return; } // golpe al aire: gesto, sin ruido extra
    if (player.meleeCd > 0.25) return;
    const phase = rhythm.active && rhythm.target === best ? rhythm.t / rhythm.period : 0.45;
    meleeStrike(best, L.rhythmJudge(phase));
    setBeat(false);
  }
  function shoot(target) {
    if (!hasGun()) { toast('No tienes arma de fuego. Y mejor: disparar atrae a media ciudad.'); Sound.event('dryFire', {}); return; }
    if (player.ammo <= 0) { toast('Sin munición.'); Sound.event('dryFire', {}); return; }
    let best = target && L.hasLineOfSight(world, player, target, doorStates) ? target : null, bd = 640;
    if (!best) for (const z of zombies) {
      if (z.hp <= 0) continue;
      const d = Math.hypot(z.x - player.x, z.y - player.y);
      if (d < bd && L.hasLineOfSight(world, player, z, doorStates)) { bd = d; best = z; }
    }
    if (!best) { toast('Ningún zombi a tiro.'); Sound.event('dryFire', {}); return; }
    player.ammo--; player.angle = Math.atan2(best.y - player.y, best.x - player.x);
    emitNoise('shot'); gainXP('punteria', 2); Sound.event('shot', { priority: 3 });
    particles.push({ x: player.x, y: player.y, vx: Math.cos(player.angle) * 980, vy: Math.sin(player.angle) * 980,
      t: 0, life: Math.hypot(best.x - player.x, best.y - player.y) / 980, color: '#ffd23f', r: 3, tracer: true });
    if (rnd() < L.headChance(player.attrs, 0, best.downed > 0, true)) {
      best.hp = 0; kills++; deadZombies.add(best.id);
      addFloater(best.x, best.y - 36, '¡DISPARO A LA CABEZA!', '#f2c14e'); burst(best.x, best.y, '#b3402e', 18);
      Sound.event('headHit', { x: best.x, y: best.y, priority: 2 });
      Sound.event('zombieDie', { x: best.x, y: best.y, seed: best.variant, kind: best.kind });
    } else {
      best.hp -= 1.6; best.downed = Math.max(best.downed, 2);
      addFloater(best.x, best.y - 36, 'Herido… y toda la calle lo ha oído', '#fff8e7');
      Sound.event('zombieDown', { x: best.x, y: best.y, seed: best.variant, kind: best.kind });
    }
    updateHUD(); save();
  }
  function rest() {
    const b = insideBuilding(player);
    const nearRefuge = b && world.refuges.includes(b.id);
    const safe = b && (b.beds > 0 || nearRefuge);
    if (!safe) { toast('Aquí no puedes descansar: busca cama, cabaña, cueva o refugio.'); Sound.event('full', {}); return; }
    const doorClosed = doorState(b).barricaded;
    const danger = zombies.some(z => z.hp > 0 && Math.hypot(z.x - player.x, z.y - player.y) < 300);
    const hours = doorClosed && !danger ? 8 : 5;
    timeH += hours; if (timeH >= 24) { timeH -= 24; day++; }
    player.fatigue = Math.max(0, player.fatigue - (doorClosed && !danger ? 92 : 55));
    player.health = Math.min(100, player.health + (nearRefuge ? 26 : 14));
    for (const a of Object.keys(player.attrs)) gainXP(a, 1.5);
    refreshWeather(true); Sound.event('rest', {}); setTimeout(() => Sound.event('wake', {}), 1400);
    toast((doorClosed && !danger ? '💤 Duermes bien, puerta atrancada. ' : '💤 Duermes mal, con un ojo abierto. ') +
      'Día ' + day + ', ' + fmtTime() + ' · ' + weather.label);
    moveHordes(hours * 2); updateHUD(); save();
  }
  function fmtTime() {
    const h = Math.floor(timeH), m = Math.floor((timeH - h) * 60);
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }
  function moveHordes(steps) {
    for (const h of world.hordes) {
      for (let s = 0; s < (steps || 1); s++) {
        if (h.interest > 0.15) h.angle = Math.atan2(h.ty - h.y, h.tx - h.x) + (rnd() - .5) * .5;
        else if (rnd() < .08) h.angle += (rnd() - .5) * 1.2;
        const onRoad = world.roads.some(r => h.x > r.x && h.x < r.x + r.w && h.y > r.y && h.y < r.y + r.h);
        const sp = (onRoad ? 52 : 25) * (isNight() ? 1.35 : 1);
        h.x = clamp(h.x + Math.cos(h.angle) * sp, 420, L.WORLD.w - 420);
        h.y = clamp(h.y + Math.sin(h.angle) * sp, 420, L.WORLD.h - 420);
        h.interest *= 0.94;
      }
      if (Math.hypot(h.x - player.x, h.y - player.y) < 1450 && rnd() < .5) {
        for (let i = 0; i < Math.min(8, 2 + h.size / 12); i++) {
          const a = rnd() * L.TAU, d = 1080 + rnd() * 320;
          const p = openPointNear(player.x + Math.cos(a) * d, player.y + Math.sin(a) * d, 17);
          zombies.push({ id: 'hz' + Date.now() + '-' + i, x: p.x, y: p.y, vx: 0, vy: 0, angle: a + Math.PI,
            speed: 0, r: 17, kind: 'normal', state: 'investigate', tx: player.x, ty: player.y, downed: 0, hp: 3,
            attackCd: 0, wanderT: 0, hue: Math.floor(rnd() * 360), stepPhase: rnd() * 6,
            variant: Math.floor(rnd() * 12), mark: '?', markT: 1.4, reactionT: 0, climbT: 0, bangT: 0 });
        }
        toast('⚠️ ¡Que vienen! Una horda se acerca…'); Sound.event('horde', { x: h.x, y: h.y, priority: 2 });
      }
    }
  }
  function bangDoor(z, opening, dt) {
    const b = world.buildings.find(x => x.id === opening.building); if (!b) return;
    z.bangT -= dt;
    z.angle = Math.atan2(opening.cy - z.y, opening.cx - z.x);
    if (z.bangT > 0) return;
    z.bangT = z.kind === 'gordo' ? 0.75 : 1.15;
    const st = getDoor(opening);
    st.hp -= z.kind === 'gordo' ? 22 : 9;
    emitNoise('break', opening.cx, opening.cy); Sound.event('doorBang', { x: opening.cx, y: opening.cy });
    burst(opening.cx, opening.cy, '#a8794a', 7);
    addFloater(opening.cx, opening.cy - 34, st.hp > 0 ? '¡PAM! ¡PAM!' : '¡PUERTA ROTA!', '#f2c14e');
    if (st.hp <= 0) {
      st.broken = true; st.barricaded = false; st.hp = 0; st.angle = 0; st.vel = 0;
      toast('🚪 Han roto una puerta atrancada.'); Sound.event('doorBreak', { x: opening.cx, y: opening.cy, priority: 2 });
    }
    save();
  }


  // ---------- Fauna que huye de ti y de los zombis ----------
  function updateFauna(dt) {
    faunaSoundCd -= dt;
    // Amenazas cercanas: tú (más si corres o vas en bici) y zombis próximos.
    const threats = [{ x: player.x, y: player.y, speed: player.speed,
      weight: player.crouched ? 0.45 : player.bike ? 1.5 : player.speed > 185 ? 1.35 : 1,
      radiusMul: player.crouched ? 0.55 : 1 }];
    for (const z of zombies) {
      if (z.hp <= 0 || z.downed > 0) continue;
      if (Math.abs(z.x - player.x) < 1500 && Math.abs(z.y - player.y) < 1500) {
        threats.push({ x: z.x, y: z.y, speed: z.speed, weight: 1.15 });
      }
    }
    if (noise && noise.radius > 150) {
      threats.push({ x: noise.x, y: noise.y, speed: 0, weight: 1.3, radiusMul: noise.radius / 220 });
    }
    for (const a of fauna) {
      const dp = Math.hypot(a.x - player.x, a.y - player.y);
      if (dp > 1900 && a.state !== 'fly') continue; // lejos: duerme, sin coste
      a.phase += dt * (a.state === 'fly' ? 16 : a.speed > 60 ? 11 : 2.2);
      const flee = L.faunaFlee(a, threats);
      if (a.kind === 'pajaro') {
        if (a.state !== 'fly' && flee.urgency > 0.16) {
          a.state = 'fly'; a.fleeT = R_GROAN(2.6, 4.6);
          a.vx = flee.x * 300; a.vy = flee.y * 300;
          // La bandada delata que algo se mueve: ruido y señal visual.
          emitNoise('birds', a.x, a.y);
          if (faunaSoundCd <= 0) { faunaSoundCd = 1.6;
            Sound.event('birdFlush', { x: a.x, y: a.y }); }
          burst(a.x, a.y, '#d8c9a8', 3);
        }
        if (a.state === 'fly') {
          a.fleeT -= dt;
          a.alt = Math.min(1, a.alt + dt * 1.5);
          const tx = flee.urgency > 0.05 ? flee.x : Math.cos(a.angle);
          const ty = flee.urgency > 0.05 ? flee.y : Math.sin(a.angle);
          a.vx += (tx * 430 - a.vx) * Math.min(1, dt * 2.2);
          a.vy += (ty * 430 - a.vy) * Math.min(1, dt * 2.2);
          a.x += a.vx * dt; a.y += a.vy * dt;
          a.speed = Math.hypot(a.vx, a.vy);
          if (a.speed > 10) a.angle = Math.atan2(a.vy, a.vx);
          if (a.fleeT <= 0 && flee.urgency < 0.04 && !insideBuilding(a)) {
            a.state = 'land';
          }
        } else if (a.state === 'land') {
          if (insideBuilding(a)) { a.state = 'fly'; a.fleeT = Math.max(a.fleeT, 1.2); }
          a.alt = Math.max(0, a.alt - dt * 1.1);
          a.vx *= Math.exp(-dt * 3); a.vy *= Math.exp(-dt * 3);
          a.x += a.vx * dt; a.y += a.vy * dt; a.speed = Math.hypot(a.vx, a.vy);
          if (a.alt <= 0) { a.state = 'perch'; a.homeX = a.x; a.homeY = a.y; a.speed = 0; }
        } else {
          // Picotea y da saltitos cerca de casa; de noche duerme quieto.
          a.wanderT -= dt;
          if (a.wanderT <= 0) { a.wanderT = R_GROAN(1.5, 5);
            a.tx = a.homeX + (rnd() - .5) * 130; a.ty = a.homeY + (rnd() - .5) * 130; }
          const d = Math.hypot(a.tx - a.x, a.ty - a.y);
          if (!isNight() && d > 12) {
            moveWithCollision(a, { x: (a.tx - a.x) / d, y: (a.ty - a.y) / d }, dt,
              { maxSpeed: 52, accel: 420, brake: 520, turnRate: 5, alignFloor: 0.8 });
          } else { a.vx *= .8; a.vy *= .8; a.speed *= .8; }
        }
        continue;
      }
      // Mamíferos: pastan/deambulan y salen corriendo de quien se acerque.
      if (flee.urgency > 0.14) {
        if (a.state !== 'flee' && faunaSoundCd <= 0) {
          faunaSoundCd = 1.1;
          Sound.event('animalFlee', { x: a.x, y: a.y, kind: a.kind });
          emitNoise('animal', a.x, a.y);
        }
        a.state = 'flee'; a.fleeT = 0.9;
        const sp = a.kind === 'conejo' ? 315 : a.kind === 'gato' ? 285 : 245;
        // Zigzag del conejo/rata al huir.
        const zig = a.kind === 'gato' ? 0 : Math.sin(a.phase * 1.7) * 0.38;
        const ca = Math.cos(zig), sa = Math.sin(zig);
        const ix = flee.x * ca - flee.y * sa, iy = flee.x * sa + flee.y * ca;
        moveWithCollision(a, { x: ix, y: iy }, dt,
          { maxSpeed: sp, accel: 900, brake: 900, turnRate: 4.6, alignFloor: 0.72 });
      } else if (a.state === 'flee') {
        a.fleeT -= dt;
        if (a.fleeT <= 0) { a.state = 'graze'; a.homeX = a.x; a.homeY = a.y; }
        moveWithCollision(a, null, dt,
          { maxSpeed: 60, accel: 500, brake: 700, turnRate: 4, alignFloor: 0.8 });
      } else {
        a.wanderT -= dt;
        if (a.wanderT <= 0) { a.wanderT = R_GROAN(2, 7);
          a.tx = a.homeX + (rnd() - .5) * 260; a.ty = a.homeY + (rnd() - .5) * 260; }
        const d = Math.hypot(a.tx - a.x, a.ty - a.y);
        if (d > 18 && rnd() < 0.85) {
          moveWithCollision(a, { x: (a.tx - a.x) / d, y: (a.ty - a.y) / d }, dt,
            { maxSpeed: a.kind === 'rata' ? 74 : 58, accel: 460, brake: 560, turnRate: 4.2, alignFloor: 0.8 });
        } else { a.vx *= .82; a.vy *= .82; a.speed *= .82; }
      }
    }
  }

  // ---------- Contexto automático (sin botón «usar») ----------
  // Lo que antes era E/R con botón dedicado ahora pasa solo al acercarte y
  // quedarte un instante: hablar/unirse, montar la bici, atrancar para
  // dormir y descansar con cansancio. Moverse cancela; en PC, E y R siguen
  // como atajo manual. Solo quedan botones con decisión: golpe, disparo,
  // correr y linterna.
  function autoContext(dt) {
    for (const k of Object.keys(autoCd)) { autoCd[k] -= dt; if (autoCd[k] <= 0) delete autoCd[k]; }
    let action = null;
    const still = player.speed < 46;
    const b = insideBuilding(player);
    // Descansar: cama/refugio + cansancio (o noche) + quieto un instante.
    if (b && (b.beds > 0 || world.refuges.includes(b.id)) && still &&
        (player.fatigue > 62 || (isNight() && player.fatigue > 40)) && !autoCd.rest) {
      action = { key: 'rest:' + b.id, label: '💤 Descansando… (muévete para cancelar)',
        need: 1.5, run: () => { autoCd.rest = 20; rest(); } };
    }
    // Atrancar: dentro, junto a la puerta, de noche o con peligro/cansancio.
    if (!action && b && still && !autoCd['door:' + b.id]) {
      const dpos = L.doorPos(b), st = exteriorDoor(b);
      const danger = isNight() || player.fatigue > 55 ||
        zombies.some(z => z.hp > 0 && Math.hypot(z.x - player.x, z.y - player.y) < 520);
      if (!st.barricaded && !st.broken && danger &&
          Math.hypot(dpos.x - player.x, dpos.y - player.y) < 96) {
        action = { key: 'barricade:' + b.id, label: '🚪 Atrancando la puerta…',
          need: 1.1, run: () => { autoCd['door:' + b.id] = 14; interact('door'); } };
      } else if (st.barricaded && Math.hypot(dpos.x - player.x, dpos.y - player.y) < 84 &&
          player.speed > 60) {
        // Empujar contra la atrancada desde dentro la desatranca sola.
        action = { key: 'unbarricade:' + b.id, label: '🚪 Retirando el atranco…',
          need: 0.55, run: () => { autoCd['door:' + b.id] = 8; interact('door'); } };
      }
    }
    // Gente: acercarte y quedarte habla; si no llevas acompañante, se une.
    if (!action && still) {
      for (const n of npcs) {
        if (autoCd['npc:' + n.id] || companion === n) continue;
        if (Math.hypot(n.x - player.x, n.y - player.y) < 92 &&
            L.hasLineOfSight(world, player, n, doorStates)) {
          action = { key: 'npc:' + n.id,
            label: '💬 Hablando con ' + n.name + '…',
            need: 1.15,
            run: () => { autoCd['npc:' + n.id] = 26; interact('npc'); } };
          break;
        }
      }
    }
    // Bici/patines: quedarte junto a ella te monta; parado del todo y sin
    // mando un rato, te bajas. Dentro de edificios no se monta.
    if (!action && !player.bike && still && !b && !autoCd.bike) {
      for (const bike of world.bikes) {
        if (Math.hypot(bike.x - player.x, bike.y - player.y) < 70 &&
            L.hasLineOfSight(world, player, bike, doorStates)) {
          action = { key: 'bike:' + bike.id,
            label: bike.kind === 'bicicleta' ? '🚲 Montando…' : '🛼 Calzándote los patines…',
            need: 0.8, run: () => { autoCd.bike = 6; interact('bike'); } };
          break;
        }
      }
    }
    if (!action && player.bike && player.speed < 14 && !autoCd.bike) {
      action = { key: 'dismount', label: '🚲 Bajándote… (muévete para seguir)',
        need: 1.6, run: () => { autoCd.bike = 6; interact('bike'); } };
    }
    if (!action) { if (autoCtx.key) { autoCtx.key = null; autoCtx.t = 0; autoCtx.label = ''; updateHUD(); } return; }
    if (autoCtx.key !== action.key) {
      autoCtx.key = action.key; autoCtx.t = 0; autoCtx.label = action.label;
      addFloater(player.x, player.y - 54, action.label, '#fff8e7'); updateHUD();
    }
    autoCtx.t += dt;
    if (autoCtx.t >= action.need) {
      autoCtx.key = null; autoCtx.t = 0; autoCtx.label = '';
      action.run();
    }
  }

  function update(dt) {
    if (!started || paused) return;
    timeH += dt * (24 / 600);
    if (timeH >= 24) { timeH -= 24; day++; toast('🌅 Día ' + day + '. La ciudad sigue ahí fuera.'); }
    if (rnd() < dt * 0.2) refreshWeather(true);
    noiseT -= dt; if (noiseT <= 0) noise = null;
    lightning = Math.max(0, lightning - dt * 5);
    if (weather && weather.kind === 'rain' && rnd() < dt * 0.014) { lightning = 1; setTimeout(() => Sound.event('thunder', { pan: rnd() * 1.2 - 0.6, priority: 2 }), 350 + rnd() * 900); }

    let ix = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joy.x;
    let iy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + joy.y;
    const run = keys.shift || touchRun;
    player.crouched = !!(keys.c || keys.control);
    const mag = Math.hypot(ix, iy); if (mag > 1) { ix /= mag; iy /= mag; }
    const onBike = !!player.bike;
    const traversal = L.traversalAt(world, player.x, player.y, doorStates);
    const outside = !insideBuilding(player);
    const weatherSpeed = outside && weather ? weather.speedMul : 1;
    let maxSpeed = onBike ? (player.bike.kind === 'bicicleta' ? 350 : 282) : player.crouched ? 80 : run ? 248 : 152;
    maxSpeed *= traversal.factor * weatherSpeed;
    player.climbT = traversal.kind === 'window' && mag > 0.12 ? Math.min(1, player.climbT + dt * 3) : Math.max(0, player.climbT - dt * 3);
    if (traversal.kind === 'window' && mag > 0.12 && rnd() < dt * 1.5) {
      emitNoise('window'); Sound.event('window', {});
      addFloater(player.x, player.y - 42, 'colándote por la ventana…', '#fff8e7');
    }
    // Empujar una puerta abatible: ruido leve andando, claro si entras corriendo.
    if ((traversal.kind === 'door' || traversal.kind === 'internal') && traversal.opening &&
        mag > 0.12 && player.speed > 36 && !doorNoiseCd[traversal.opening.id]) {
      doorNoiseCd[traversal.opening.id] = 1.3;
      const doorKind = run || player.speed > 185 ? 'doorRun' : 'door';
      emitNoise(doorKind, traversal.opening.cx, traversal.opening.cy);
      Sound.event(doorKind, { x: traversal.opening.cx, y: traversal.opening.cy });
    }
    // Desplazamiento libre e inmediato; lo que cuesta es girar el cuerpo.
    const hit = moveWithCollision(player, mag > .12 ? { x: ix, y: iy } : null, dt, {
      maxSpeed, accel: onBike ? 300 : 980, brake: onBike ? 460 : 1180,
      turnRate: (onBike ? 1.2 : player.crouched ? 2.9 : 2.55) * (0.84 + player.attrs.agilidad * 0.055),
      alignFloor: onBike ? 0.16 : 0.52 });
    if (onBike && hit && player.speed > 230) {
      player.health -= 8; player.vx *= .2; player.vy *= .2;
      toast('🚲 ¡Caída! La bici no perdona los muros.'); emitNoise('break'); Sound.event('bikeFall', {});
    }
    if (player.bike) { player.bike.x = player.x; player.bike.y = player.y; player.bike.angle = player.angle; }
    player.stepPhase += player.speed * dt * .052;
    player.fatigue = clamp(player.fatigue + dt * (0.16 + (run && player.speed > 160 ? .55 : 0) + player.inv.items.length * .008), 0, 100);
    if (player.fatigue > 96) {
      player.health -= dt * 1.2;
      if (rnd() < dt * .2) toast('🥱 Te estás durmiendo de pie. Busca dónde descansar.');
    }
    if (player.speed > 198) emitNoise(onBike ? 'bike' : 'run');
    else if (player.speed > 104 && rnd() < dt * 2) emitNoise('walk');
    if (run && player.speed > 160) gainXP('agilidad', dt * .25);
    autoLoot(); meleeAuto(dt); updateObjective(); updateFauna(dt); autoContext(dt);

    const playerBuilding = insideBuilding(player);
    const playerLit = player.flashlight || (playerBuilding && playerBuilding.lit);
    for (const z of zombies) {
      if (z.hp <= 0) continue;
      z.attackCd -= dt; z.markT = Math.max(0, z.markT - dt); z.bangT = Math.max(0, (z.bangT || 0) - dt);
      if (z.downed > 0) {
        z.downed -= dt; z.vx *= .9; z.vy *= .9; z.x += z.vx * dt; z.y += z.vy * dt;
        L.resolveCollisions(world, z, { doors: doorStates }); continue;
      }
      const dz = Math.hypot(z.x - player.x, z.y - player.y);
      let sees = false, hears = false;
      if (dz < 1700) {
        const los = dz < 520 ? L.hasLineOfSight(world, z, player, doorStates) : false;
        const crossed = los ? L.openingCrossed(world, z, player) : null;
        const p = L.zombiePerceives(z, player, noise, { night: isNight(), flashlight: player.flashlight,
          crouched: player.crouched, los, weatherVision: weather ? weather.visionMul : 1,
          targetLit: playerLit, throughWindow: !!(crossed && crossed.kind === 'window') });
        sees = p.sees; hears = p.hears;
      }
      if (sees && z.state !== 'hunt' && z.state !== 'alert') {
        z.state = 'alert'; z.reactionT = z.kind === 'rapido' ? 0.34 : 0.58;
        z.mark = '¡!'; z.markT = 1.05; z.tx = player.x; z.ty = player.y;
        Sound.event('zombieSee', { x: z.x, y: z.y, seed: z.variant, kind: z.kind, priority: 2,
          occluded: !L.hasLineOfSight(world, z, player, doorStates) });
      } else if (hears && z.state !== 'hunt' && z.state !== 'alert') {
        if (z.state !== 'investigate' || Math.hypot(z.tx - noise.x, z.ty - noise.y) > 90) {
          z.mark = '?'; z.markT = 1.25; z.reactionT = Math.max(z.reactionT || 0, 0.26);
          Sound.event('zombieHear', { x: z.x, y: z.y, seed: z.variant, kind: z.kind,
            occluded: dz > 300 && !L.hasLineOfSight(world, z, player, doorStates) });
        }
        z.state = 'investigate'; z.tx = noise.x; z.ty = noise.y;
      }
      if (z.state === 'alert') {
        z.reactionT -= dt;
        z.angle += clamp(L.angDiff(Math.atan2(player.y - z.y, player.x - z.x), z.angle), -dt * 2.1, dt * 2.1);
        z.tx = player.x; z.ty = player.y;
        if (z.reactionT <= 0) { z.state = sees || dz < 360 ? 'hunt' : 'investigate';
          if (z.state === 'hunt') Sound.event('zombieChase', { x: z.x, y: z.y, seed: z.variant, kind: z.kind }); }
        z.vx *= Math.exp(-dt * 5); z.vy *= Math.exp(-dt * 5);
        z.x += z.vx * dt; z.y += z.vy * dt; L.resolveCollisions(world, z, { doors: doorStates });
        continue;
      }
      if (sees) { z.state = 'hunt'; z.tx = player.x; z.ty = player.y; }
      let input = null, waypoint = null;
      if (z.state === 'hunt' || z.state === 'investigate') {
        if (dz < 1150) waypoint = L.nextWaypoint(world, z, { x: z.tx, y: z.ty }, doorStates);
        const wx = waypoint ? waypoint.x : z.tx, wy = waypoint ? waypoint.y : z.ty;
        const d = Math.hypot(wx - z.x, wy - z.y);
        if (waypoint && waypoint.opening && waypoint.opening.kind === 'door' && waypoint.state === 'barricaded' && d < 72) {
          bangDoor(z, waypoint.opening, dt);
        } else if (d > 24) input = { x: (wx - z.x) / d, y: (wy - z.y) / d };
        else if (z.state === 'investigate' && (!waypoint || waypoint.final)) z.state = 'wander';
        if (z.state === 'hunt' && dz > 620 && !sees) z.state = 'investigate';
      } else {
        z.wanderT -= dt;
        if (z.wanderT <= 0) { z.wanderT = 2 + rnd() * 4; z.tx = z.x + (rnd() - .5) * 520; z.ty = z.y + (rnd() - .5) * 520; }
        const d = Math.hypot(z.tx - z.x, z.ty - z.y);
        if (d > 34) input = { x: (z.tx - z.x) / d, y: (z.ty - z.y) / d };
      }
      const zTraversal = L.traversalAt(world, z.x, z.y, doorStates, 'zombie');
      if ((zTraversal.kind === 'door' || zTraversal.kind === 'internal') && input &&
          zTraversal.opening && !doorNoiseCd[zTraversal.opening.id] && rnd() < dt * 2.2) {
        doorNoiseCd[zTraversal.opening.id] = 1.6;
        emitNoise('door', zTraversal.opening.cx, zTraversal.opening.cy);
        Sound.event('door', { x: zTraversal.opening.cx, y: zTraversal.opening.cy,
          occluded: Math.hypot(z.x - player.x, z.y - player.y) > 280 &&
            !L.hasLineOfSight(world, player, z, doorStates) });
      }
      z.climbT = zTraversal.kind === 'window' && input ? Math.min(1, (z.climbT || 0) + dt * 2.4) : Math.max(0, (z.climbT || 0) - dt * 3);
      if (zTraversal.kind === 'window' && input && rnd() < dt * 1.1) {
        emitNoise('window', z.x, z.y); Sound.event('window', { x: z.x, y: z.y });
      }
      const zSpeed = (z.kind === 'rapido' ? 218 : z.kind === 'gordo' ? 88 : z.state === 'hunt' ? 138 : 62) *
        zTraversal.factor * (insideBuilding(z) ? 1 : (weather ? weather.speedMul : 1));
      if (dz < 1750) {
        let moveInput = input;
        if (input && z.avoidT > 0) {
          z.avoidT -= dt;
          const side = z.avoidDir || 1;
          moveInput = { x: input.x * .35 - input.y * side, y: input.y * .35 + input.x * side };
          const m = Math.hypot(moveInput.x, moveInput.y); moveInput.x /= m; moveInput.y /= m;
        }
        // El zombi también se desplaza sin barco, pero gira peor que tú:
        // esquivarlo con una esquina o una puerta sigue siendo una habilidad.
        const zHit = moveWithCollision(z, moveInput, dt, { maxSpeed: zSpeed, accel: 430, brake: 560,
          turnRate: z.kind === 'rapido' ? 1.7 : z.kind === 'gordo' ? 0.95 : 1.28, alignFloor: 0.55 });
        if (input && zHit && z.speed < 28 && !(z.avoidT > 0)) {
          z.avoidT = .5; z.avoidDir = (z.variant % 2) ? 1 : -1;
        }
        z.stepPhase += z.speed * dt * .05;
      }
      if (dz < 44 && z.attackCd <= 0 && player.hurtCd <= 0 && L.hasLineOfSight(world, z, player, doorStates)) {
        z.attackCd = 1.05; player.hurtCd = .8;
        player.health -= z.kind === 'gordo' ? 17 : 10;
        burst(player.x, player.y, '#b3402e', 10);
        Sound.event('bite', { x: z.x, y: z.y, seed: z.variant, kind: z.kind, priority: 3 });
        if (rnd() < .16 && !player.infected) { player.infected = true; toast('🤒 Mordisco. Necesitas un antibiótico… pronto.');
          Sound.event('infected', {}); }
        else toast('🧟 ¡Te ha alcanzado! Empuja, corre, cierra una puerta.');
        if (companion && rnd() < .5) companion.moral -= 14;
        updateHUD();
      }
    }
    player.hurtCd -= dt;
    if (player.infected) {
      player.health -= dt * .55;
      if (player.inv.items.includes('antibiotico') && rnd() < dt * .1) toast('💊 Tienes antibiótico en la mochila: úsalo desde Mochila.');
    }
    if (player.health <= 0) { die(); return; }

    for (const n of npcs) {
      const isComp = companion === n;
      let tx = n.x, ty = n.y;
      if (isComp) {
        const d = Math.hypot(player.x - n.x, player.y - n.y);
        const danger = zombies.filter(z => z.hp > 0 && Math.hypot(z.x - n.x, z.y - n.y) < 220).length;
        if (danger >= 4 || n.moral < 22) {
          n.state = 'flee'; toast('🏃 ' + n.name + ' huye: «¡Esto es demasiado!»'); Sound.event('companionFlee', { x: n.x, y: n.y }); companion = null;
        } else if (d > 92) { tx = player.x - Math.cos(player.angle) * 66; ty = player.y - Math.sin(player.angle) * 66; }
        for (const z of zombies) if (z.hp > 0 && Math.hypot(z.x - n.x, z.y - n.y) < 56 && L.hasLineOfSight(world, n, z, doorStates) && rnd() < dt * 1.4) {
          z.vx += (z.x - n.x) * 4; z.vy += (z.y - n.y) * 4;
          if (rnd() < .22) z.downed = Math.max(z.downed, 2.4);
          emitNoise('melee', n.x, n.y); Sound.event('meleeHit', { x: n.x, y: n.y });
        }
      } else if (n.state === 'flee') {
        const b = world.buildings.find(x => x.id === n.home);
        if (b) { tx = b.x + b.w / 2; ty = b.y + b.h / 2; if (Math.hypot(tx - n.x, ty - n.y) < 60) n.state = 'refuge'; }
      }
      const waypoint = L.nextWaypoint(world, n, { x: tx, y: ty }, doorStates);
      const wx = waypoint.x, wy = waypoint.y;
      const d = Math.hypot(wx - n.x, wy - n.y);
      const nTraversal = L.traversalAt(world, n.x, n.y, doorStates);
      n.climbT = nTraversal.kind === 'window' && d > 20 ? Math.min(1, (n.climbT || 0) + dt * 3) : Math.max(0, (n.climbT || 0) - dt * 3);
      if (d > 20 && !(waypoint.opening && waypoint.state === 'barricaded' && d < 66)) {
        let input = { x: (wx - n.x) / d, y: (wy - n.y) / d };
        if (n.avoidT > 0) {
          n.avoidT -= dt; const side = n.avoidDir || 1;
          input = { x: input.x * .35 - input.y * side, y: input.y * .35 + input.x * side };
          const m = Math.hypot(input.x, input.y); input.x /= m; input.y /= m;
        }
        const nHit = moveWithCollision(n, input, dt,
          { maxSpeed: (isComp ? 218 : 128) * nTraversal.factor, accel: 760, brake: 920, turnRate: 2.2, alignFloor: 0.52 });
        if (nHit && n.speed < 30 && !(n.avoidT > 0)) { n.avoidT = .45; n.avoidDir = (n.variant % 2) ? 1 : -1; }
        n.stepPhase += n.speed * dt * .055;
      }
    }
    updateDoors(dt);
    if (rnd() < dt * .025) moveHordes(1);
    for (const b of world.buildings) {
      if (b.important && Math.hypot(b.x + b.w / 2 - player.x, b.y + b.h / 2 - player.y) < 1250 && !discovered.has(b.id)) {
        discovered.add(b.id); toast('📍 ' + b.label + ' descubierto'); Sound.event('discovered', {});
      }
    }
    for (const e of world.escapes) {
      if (Math.hypot(e.x - player.x, e.y - player.y) < 270 && !e.seen) {
        e.seen = true;
        toast(e.label + ': necesita ' + L.ITEMS[e.part].label + ' y a ' + e.specialist + '.'); Sound.event('discovered', {});
      }
    }
    for (const p of particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; }
    particles = particles.filter(p => p.t < p.life);
    for (const f of floaters) { f.t += dt; f.y -= dt * 30; }
    floaters = floaters.filter(f => f.t < 1.5);
    updateAudio(dt);
    cam.x = L.lerp(cam.x, player.x + player.vx * .32, 1 - Math.exp(-dt * 4.2));
    cam.y = L.lerp(cam.y, player.y + player.vy * .32, 1 - Math.exp(-dt * 4.2));
    if (rnd() < dt * .5) updateHUD();
    if (rnd() < dt * .12) save();
  }

  // Pisadas por superficie, gemidos cercanos, fuego/agua posicionales y
  // tensión para la música/latido. Solo se oye lo cercano; el límite de
  // voces del motor evita que una horda sature el móvil.
  function actorSteps(e, dt, actor, maxDist) {
    if (e.speed < 24 || e.downed > 0) return;
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (actor !== 'player' && d > maxDist) return;
    e._stepAcc = (e._stepAcc || 0) + e.speed * dt;
    const stride = actor === 'zombie' ? 54 : actor === 'npc' ? 64 :
      player.crouched ? 62 : e.speed > 190 ? 88 : 72;
    if (e._stepAcc < stride) return;
    e._stepAcc = 0;
    Sound.event('step', { x: e.x, y: e.y, actor, speed: e.speed,
      crouched: actor === 'player' && player.crouched,
      surface: L.surfaceAt(world, e.x, e.y),
      occluded: actor !== 'player' && d > 260 && !L.hasLineOfSight(world, player, e, doorStates) });
  }
  function updateAudio(dt) {
    Sound.setListener(player.x, player.y, player.angle);
    if (!player.bike) actorSteps(player, dt, 'player', 0);
    groanCd -= dt;
    let nearestZombie = 1e9, nearestHunt = null, hunting = 0, groanPick = null, groanD = 1e9;
    for (const z of zombies) {
      if (z.hp <= 0) continue;
      const d = Math.hypot(z.x - player.x, z.y - player.y);
      if (d < nearestZombie) nearestZombie = d;
      if (z.state === 'hunt' || z.state === 'alert') {
        hunting++;
        if (nearestHunt == null || d < nearestHunt) nearestHunt = d;
      }
      if (d < 980) {
        actorSteps(z, dt, 'zombie', 980);
        z._groanCd = (z._groanCd || rnd() * 6) - dt;
        const want = z.state === 'hunt' ? 0.55 : z.state === 'alert' ? 0.3 :
          z.state === 'investigate' ? 0.16 : 0.07;
        if (z._groanCd <= 0 && d < groanD && rnd() < dt * want * 4) {
          groanPick = z; groanD = d;
        }
      }
    }
    if (groanPick && groanCd <= 0) {
      groanCd = groanPick.state === 'hunt' ? 1.1 : 2.3; // un gemido cada vez: el silencio manda
      groanPick._groanCd = groanPick.state === 'hunt' ? R_GROAN(2.2, 4.5) : R_GROAN(4, 10);
      Sound.event(groanPick.state === 'hunt' ? 'zombieChase' : 'zombieGroan',
        { x: groanPick.x, y: groanPick.y, seed: groanPick.variant, kind: groanPick.kind,
          occluded: groanD > 280 && !L.hasLineOfSight(world, player, groanPick, doorStates) });
    }
    for (const n of npcs) actorSteps(n, dt, 'npc', 760);
    let fire = null, fireD = 1e9;
    for (const f of audioFireSources) {
      const d = Math.hypot(f.x - player.x, f.y - player.y);
      if (d < fireD) { fireD = d; fire = f; }
    }
    const riverD = player.x < world.river.x ? world.river.x - player.x
      : player.x > world.river.x + world.river.w ? player.x - (world.river.x + world.river.w) : 0;
    const coastD = Math.max(0, 9500 - player.y);
    let horde = 0;
    for (const h of world.hordes) {
      const d = Math.hypot(h.x - player.x, h.y - player.y);
      if (d < 2200) horde = Math.max(horde, h.interest * (1 - d / 2200));
    }
    Sound.update({
      weather: weather ? weather.kind : 'clear',
      inside: !!insideBuilding(player), night: isNight(), paused,
      health: player.health, fatigue: player.fatigue,
      tension: L.tensionLevel({ nearestZombie, nearestHunt, hunting, horde,
        health: player.health, fatigue: player.fatigue, night: isNight() }),
      fire: fireD < 900 ? fire : null,
      water: Math.min(riverD, coastD),
      bikeSpeed: player.bike ? player.speed : 0,
      bikeKind: player.bike ? player.bike.kind : null,
      surface: L.surfaceAt(world, player.x, player.y),
    }, dt);
  }
  function R_GROAN(a, b) { return a + rnd() * (b - a); }
  function die() {
    paused = true; Sound.event('death', { priority: 3 });
    Sound.update({ paused: true, tension: 0, bikeSpeed: 0 }, 0.1);
    showPanel('<h2>💀 Has muerto</h2><p>Superviviente nº ' + survivorNo + ' · Día ' + day + ' · ' + kills +
      ' zombis rematados.</p><p>El mundo sigue: tus saqueos, tus muertos y tu cadáver con la mochila quedan donde cayeron. Otro superviviente despierta en la ciudad.</p>' +
      '<div class="row"><button onclick="window.__newSurvivor()">Despertar como otro superviviente</button>' +
      '<button onclick="window.__newWorld()">Ciudad nueva</button></div>');
    for (const item of player.inv.items) world.loot.push({ id: 'corpse' + Date.now() + item, item,
      x: player.x + (rnd() - .5) * 56, y: player.y + (rnd() - .5) * 56, building: null });
  }
  window.__newSurvivor = () => {
    survivorNo++;
    const keep = { looted, deadZombies, doorStates, explored, discovered, partsFound, day, timeH, kills, objectiveStage };
    startWorld(seed, true);
    looted = keep.looted; deadZombies = keep.deadZombies; doorStates = keep.doorStates;
    explored = keep.explored; discovered = keep.discovered;
    partsFound = keep.partsFound; day = keep.day; timeH = keep.timeH; kills = keep.kills; objectiveStage = keep.objectiveStage;
    spawnZombies(); paused = false; hidePanel(); save();
  };
  window.__newWorld = () => { startWorld('ciudad-' + Math.floor(rnd() * 99999), false); paused = false; hidePanel(); save(); };

  function interact(prefer) {
    let bestDoor = null, bestBuilding = null, bd = 92;
    for (const b of world.buildings) {
      const d = L.doorPos(b), dist = Math.hypot(d.x - player.x, d.y - player.y);
      if (dist < bd && (dist < 58 || L.hasLineOfSight(world, player, d, doorStates))) { bd = dist; bestDoor = d; bestBuilding = b; }
    }
    if (bestBuilding && prefer !== 'npc' && prefer !== 'bike') {
      // La puerta se empuja al pasar; E es para atrancarla o desatrancarla.
      const st = exteriorDoor(bestBuilding);
      if (st.broken) { toast('🚪 Esta puerta está rota. Ya no protege de nada.'); Sound.event('doorBang', { x: bestDoor.x, y: bestDoor.y }); return; }
      st.barricaded = !st.barricaded;
      if (st.barricaded) { st.hp = 100; st.angle = 0; st.vel = 0; }
      emitNoise('door', bestDoor.x, bestDoor.y); gainXP('manitas', .6);
      Sound.event(st.barricaded ? 'barricade' : 'unbarricade', { x: bestDoor.x, y: bestDoor.y });
      toast(st.barricaded ? '🚪 Puerta atrancada con muebles. Dormir aquí será más seguro; también pueden golpearla.' :
        '🚪 Atranco retirado. La puerta vuelve a ser abatible: se empuja al pasar.');
      save(); return;
    }
    if (prefer === 'door') { Sound.event('ui', {}); return; }
    if (prefer !== 'npc' && player.bike) { player.bike = null; Sound.event('bikeMount', {}); toast('Te bajas. A pie se gira mejor y se hace menos ruido.'); return; }
    if (prefer !== 'npc') for (const bike of world.bikes) if (Math.hypot(bike.x - player.x, bike.y - player.y) < 66 && L.hasLineOfSight(world, player, bike, doorStates)) {
      if (insideBuilding(player)) { toast('Dentro no.'); Sound.event('full', {}); return; }
      player.bike = bike; Sound.event('bikeMount', {});
      toast(bike.kind === 'bicicleta' ? '🚲 Bicicleta: rápida, giro amplio, ruido de ruedas.' : '🛼 Patines: rápidos y traicioneros al girar.');
      return;
    }
    for (const n of npcs) if (Math.hypot(n.x - player.x, n.y - player.y) < 88 && L.hasLineOfSight(world, player, n, doorStates)) {
      if (companion === n) { companion = null; Sound.event('talk', { x: n.x, y: n.y }); toast(n.name + ': «Te espero en el refugio.»'); }
      else if (!companion) {
        companion = n; n.moral = Math.min(100, n.moral + player.attrs.carisma * 4); gainXP('carisma', 2);
        Sound.event('companionJoin', { x: n.x, y: n.y }); toast('🤝 ' + n.name + ' (' + n.role + ') te acompaña. «' + n.story + '»');
      } else { Sound.event('talk', { x: n.x, y: n.y }); toast(n.name + ' (' + n.role + '): «' + n.story + '»'); }
      const o = currentObjective();
      if (o && o.id === 'refuge') advanceObjective(n.name + ' te pone al día.');
      return;
    }
    Sound.event('ui', {}); toast('Nada que usar aquí. Las puertas se empujan al pasar y se atrancan con E; las ventanas se cruzan colándose.');
  }
  function useItem(item) {
    const def = L.ITEMS[item];
    if (def.fatigue) {
      player.fatigue = clamp(player.fatigue + def.fatigue, 0, 100); L.invRemove(player.inv, item);
      Sound.event(item === 'bebida' ? 'drink' : 'eat', {});
      toast(def.icon + ' ' + def.catLabel + ': ' + def.label + ' · cansancio ' + def.fatigue);
    } else if (item === 'venda') {
      player.health = Math.min(100, player.health + 18); L.invRemove(player.inv, item); Sound.event('medicine', {}); toast('🩹 Venda puesta.');
    } else if (item === 'antibiotico') {
      player.infected = false; player.health = Math.min(100, player.health + 8); L.invRemove(player.inv, item);
      Sound.event('medicine', {}); toast('💊 Antibiótico tomado. La infección remite.');
    } else if (item === 'morfina') {
      player.health = Math.min(100, player.health + 30); L.invRemove(player.inv, item);
      Sound.event('medicine', {}); toast('💉 Morfina. Todo duele menos un rato.');
    } else {
      toast(def.icon + ' ' + def.catLabel + ': ' + def.label + (def.weapon ? ' (arma automática al acercarte)' : def.gun ? ' (Q o clic para disparar)' : ''));
      return;
    }
    updateHUD(); save(); showInventory();
  }
  function showPanel(html) {
    const p = $('panel');
    p.innerHTML = html + '<div class="row"><button onclick="window.__closePanel()">Cerrar</button></div>';
    p.classList.remove('hidden'); paused = true; Sound.event('paper', {}); Sound.update({ paused: true }, 0.1);
  }
  function hidePanel() { $('panel').classList.add('hidden'); paused = false; Sound.update({ paused: false }, 0.1); }
  window.__closePanel = hidePanel;
  function showInventory() {
    const items = player.inv.items.map((item, i) => '<span class="item"><i class="cat-ico" style="background:' + L.ITEMS[item].catColor + '">' + L.ITEMS[item].icon + '</i> <small>' + L.ITEMS[item].catLabel + '</small><br><b>' + L.ITEMS[item].label + '</b>' +
      ' <button onclick="window.__useItem(\'' + item + '\')">Usar</button> <button onclick="window.__dropItem(' + i + ')">Descartar</button></span>').join(' ') ||
      '<i>Mochila vacía. El loot se recoge solo al pasar.</i>';
    const recipes = L.RECIPES.map(r => '<button ' + (L.canCraft(player.inv, r) ? '' : 'disabled') +
      ' onclick="window.__craft(\'' + r.id + '\')">🔨 ' + r.label + ' (' + r.needs.map(n => L.ITEMS[n].label).join(' + ') + ')</button>').join(' ');
    const attrs = Object.entries(player.attrs).map(([k, v]) => k + ' ' + v).join(' · ');
    showPanel('<h2>🎒 Mochila ' + player.inv.items.length + '/' + player.inv.capacity + '</h2><p>' + attrs +
      ' · Munición ' + player.ammo + (player.infected ? ' · 🤒 INFECTADO' : '') + '</p><div class="row">' + items +
      '</div><h3>Craftear en segundos</h3><div class="row">' + recipes + '</div><p>Descartar es para siempre. Craftear libera sitio y da algo útil.</p>');
  }
  window.__useItem = useItem;
  window.__dropItem = i => {
    const item = player.inv.items.splice(i, 1)[0];
    Sound.event('drop', {}); toast('Descartado para siempre: ' + L.ITEMS[item].label); showInventory(); save();
  };
  window.__craft = id => {
    const r = L.RECIPES.find(x => x.id === id);
    if (L.craft(player.inv, r)) { gainXP('manitas', 2.5); emitNoise('loot'); Sound.event('craft', {}); toast('🔨 Hecho: ' + r.label); }
    showInventory(); save();
  };
  function showMap() {
    const o = currentObjective();
    showPanel('<h2>🗺️ Ciudad y alrededores</h2><canvas id="minimap" width="760" height="560" style="width:100%;border:3px solid #2e2622;background:#d8c9a8"></canvas>' +
      '<p>🎯 ' + (o ? o.label : '') + '<br>⭐ Tú · 💡 luz · 🏥 lugares descubiertos · 🚁⛵🚂🎈 escapes · manchas rojas: hordas conocidas por el ruido</p>');
    const c = document.getElementById('minimap'), g = c.getContext('2d');
    const sx = c.width / L.WORLD.w, sy = c.height / L.WORLD.h;
    for (const d of world.districts) {
      g.fillStyle = d.color; g.globalAlpha = .55; g.fillRect(d.x * sx, d.y * sy, d.w * sx, d.h * sy);
      g.globalAlpha = 1; g.fillStyle = '#2e2622'; g.font = 'bold 13px Georgia'; g.fillText(d.name, d.x * sx + 6, d.y * sy + 18);
    }
    g.fillStyle = '#5b7d8a'; g.fillRect(world.river.x * sx, 0, world.river.w * sx, c.height);
    g.strokeStyle = 'rgba(60,50,40,.55)'; g.lineWidth = 2;
    for (const r of world.roads) {
      g.beginPath();
      if (r.vertical) { g.moveTo((r.x + r.w / 2) * sx, r.y * sy); g.lineTo((r.x + r.w / 2) * sx, (r.y + r.h) * sy); }
      else { g.moveTo(r.x * sx, (r.y + r.h / 2) * sy); g.lineTo((r.x + r.w) * sx, (r.y + r.h / 2) * sy); }
      g.stroke();
    }
    for (const b of world.buildings) if (b.important && discovered.has(b.id)) { g.font = '17px serif'; g.fillText('🏥', b.x * sx, b.y * sy); }
    const lit = world.buildings.find(b => b.id === world.litBuilding);
    if (lit) { g.font = '22px serif'; g.fillText('💡', (lit.x + lit.w / 2) * sx - 9, (lit.y + lit.h / 2) * sy + 7); }
    for (const e of world.escapes) { g.font = '20px serif'; g.fillText(e.label.split(' ')[0], e.x * sx - 8, e.y * sy); }
    for (const h of world.hordes) if (h.interest > .12) {
      g.fillStyle = 'rgba(179,64,46,.55)'; g.beginPath(); g.arc(h.x * sx, h.y * sy, 8 + h.size / 4, 0, L.TAU); g.fill();
    }
    if (o) {
      g.strokeStyle = '#b3402e'; g.lineWidth = 3; g.setLineDash([7, 6]);
      g.beginPath(); g.moveTo(player.x * sx, player.y * sy); g.lineTo(o.x * sx, o.y * sy); g.stroke(); g.setLineDash([]);
      g.font = '24px serif'; g.fillText('🎯', o.x * sx - 10, o.y * sy + 8);
    }
    g.font = '24px serif'; g.fillText('⭐', player.x * sx - 10, player.y * sy + 8);
  }
  function showHelp() {
    showPanel('<h2>Cómo sobrevivir</h2><p><b>Huir es el juego.</b> Empiezas siguiendo una luz encendida; la flecha marca la dirección en línea recta, pero las calles anchas se cruzan expuesto y los muros obligan a rodear.</p>' +
      '<p>Te mueves libre y al instante, pero <b>girar el cuerpo cuesta</b>: andando encaras antes que corriendo, y los zombis giran peor que tú. Lo que no ves queda en penumbra; lo ya explorado se recuerda atenuado. De noche tu visión es un círculo y la linterna lo alarga en cono, delatándote.</p>' +
      '<p>Los zombis ven mal pero oyen muy bien. Si te ven aparece <b>¡!</b> y tardan un instante en lanzarse; si oyen algo sin verte, <b>?</b>. Todas las puertas están cerradas y son <b>abatibles</b>: las empujas al pasar —ruido leve, más si entras corriendo— y se cierran tras ti. Con E atrancas la de la calle; una atrancada puede acabar rota a golpes. Colarse por una ventana es lento y ruidoso.</p>' +
      '<p><b>Golpe al ritmo:</b> cuando un zombi esté cerca, un anillo se cierra sobre ti. Pulsa el botón 👊 (o J) justo cuando llegue al círculo: pegas más fuerte, apuntas mejor a la cabeza y entrenas Fuerza y Agilidad. Si no pulsas, golpeas solo, normal.</p>' +
      '<p>El loot se recoge solo y hay poco. Duerme donde puedas; de noche, la linterna y las ventanas encendidas delatan. Lluvia, nieve, niebla y viento cambian visión, ruido y pasos.</p>' +
      '<p><b>Escucha:</b> el clima se oye amortiguado dentro de casa, las pisadas cambian según la superficie, las puertas crujen al empujarlas y los gemidos llegan con dirección y distancia —tras un muro, apagados—. 🔊 en el HUD silencia; el deslizador ajusta el volumen (tecla N).</p>' +
      '<p><b>Sin botón «usar»:</b> acércate y quédate un instante y el personaje habla, se une a quien haya, monta la bici, atranca la puerta si hace falta y descansa si el cansancio aprieta; moverte cancela. Solo quedan botones con decisión: golpe, disparo, correr y linterna. La fauna huye de ti y de los zombis: una bandada que sale volando delata que algo se mueve. En el suelo cada objeto muestra solo su tipo —comida, medicina, arma…— y el texto al recogerlo dice qué es.</p>' +
      '<p><b>PC:</b> WASD · Shift correr · C agacharse · J golpe al ritmo · E/R atajos de contexto · F linterna · Q o clic disparar · M mapa · N sonido.<br><b>Móvil en horizontal:</b> joystick flotante donde apoyes el pulgar a la izquierda y botones a la derecha; el 👊 grande es el golpe al ritmo; toca un zombi para dispararle.</p>');
  }
  function updateHUD() {
    if (!player) return;
    const d = L.districtAt(world, player.x, player.y);
    const b = insideBuilding(player);
    const room = b ? b.layout.rooms.find(r => player.x >= r.x && player.x <= r.x + r.w && player.y >= r.y && player.y <= r.y + r.h) : null;
    const o = currentObjective();
    const od = o ? Math.round(Math.hypot(o.x - player.x, o.y - player.y) / 10) : 0;
    // Solo lo esencial en pantalla; mochila, mapa y ayuda van a un toque.
    $('stats').innerHTML =
      '<span' + (player.health < 35 ? ' class="warn"' : '') + '>❤️ ' + Math.max(0, Math.round(player.health)) + '</span>' +
      '<span' + (player.fatigue > 78 ? ' class="warn"' : '') + '>🥱 ' + Math.round(player.fatigue) + '</span>' +
      '<span>' + (isNight() ? '🌙' : '☀️') + ' ' + fmtTime() + '</span>' +
      (player.infected ? '<span class="warn">🤒</span>' : '') +
      (companion ? '<span>🤝 ' + companion.name + '</span>' : '');
    $('hint').textContent = (autoCtx.label ? autoCtx.label + '  ·  ' : '') +
      (b ? '📍 ' + b.label + (room ? ' · ' + room.name : '') : '📍 ' + (d ? d.name : 'Afueras')) +
      (o ? '  ·  🎯 ' + o.short + ' · ' + od + ' m' : '');
  }

  // ---------- Arte cenital: novela gráfica pintada, cuerpos de verdad ----------
  function viewScale() {
    // Cámara alejada x3 respecto a la anterior (que veía ~640x360 unidades):
    // ahora se ven ~1920x1080 del mundo x2, con contexto para planear la
    // huida y ver venir las hordas. Personajes y NPC mantienen su tamaño.
    return Math.max(W / 2100, H / 1080);
  }
  function prand(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function paperTexture(g, x, y, w, h, base, seed) {
    g.fillStyle = base; g.fillRect(x, y, w, h);
    const r = L.mulberry(L.hashSeed(seed));
    const count = quality > 1 ? 18 : Math.min(46, Math.max(12, w * h / 42000));
    g.globalAlpha = .09;
    for (let i = 0; i < count; i++) {
      g.fillStyle = r() < .5 ? '#fff8e7' : '#2e2622';
      g.beginPath(); g.ellipse(x + r() * w, y + r() * h, 20 + r() * 76, 8 + r() * 32, r() * 3, 0, L.TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
  function limb(g, x1, y1, x2, y2, x3, y3, color, width) {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.stroke();
    g.strokeStyle = 'rgba(46,38,34,.55)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.stroke();
  }
  // Cenital de verdad: desde arriba se ve la cabecita (pelo), los hombros
  // con la chaqueta/mochila, brazos discretos a los lados y los pies que
  // asoman alternativamente al andar. Nada de figura tumbada.
  function drawPerson(g, e, kind) {
    const speedF = clamp(e.speed / 150, 0, 1.35);
    const stride = Math.sin(e.stepPhase) * speedF;
    const variant = e.variant || 0;
    const palettes = [
      ['#b85c48', '#33404f', '#4a3226'], ['#2e5f5d', '#4a3a2c', '#201812'], ['#c9a86a', '#3d4a3a', '#6b4a2f'],
      ['#5b6b8a', '#2e2a26', '#8a8a7a'], ['#7a4a63', '#33404f', '#2c1e16'], ['#8a9455', '#4a4238', '#5a3a22'],
    ];
    const pal = palettes[variant % palettes.length];
    const zombieCloth = 'hsl(' + (e.hue || 80) + ',26%,' + (30 + prand(variant + 4) * 14) + '%)';
    const torsoColor = kind === 'zombie' ? zombieCloth : pal[0];
    const legColor = kind === 'zombie' ? '#454033' : pal[1];
    const skin = kind === 'zombie' ? '#93a07a' : ['#d9a06b', '#b8794e', '#e8b98a', '#8a5a3a'][variant % 4];
    const hair = kind === 'zombie' ? '#3d4433' : pal[2];
    const big = kind === 'zombie' && e.kind === 'gordo' ? 1.22 : 1;

    // Sombra de contacto pegada al suelo, bajo los hombros.
    g.save(); g.translate(e.x, e.y);
    g.fillStyle = 'rgba(24,20,16,.34)';
    g.beginPath(); g.ellipse(7, 10, 25 * big, 16 * big, .5, 0, L.TAU); g.fill();
    g.fillStyle = 'rgba(24,20,16,.16)';
    g.beginPath(); g.ellipse(15, 15, 30 * big, 13 * big, .5, 0, L.TAU); g.fill();
    g.restore();

    g.save(); g.translate(e.x, e.y);
    g.rotate(e.angle + Math.PI / 2); // frente = -y local
    const climb = e.climbT || 0;
    const crouch = kind === 'player' && e.crouched ? 0.88 : 1;
    g.scale(big * crouch * (1 - climb * 0.1), big * crouch * (1 + climb * 0.14));
    g.rotate(climb * 0.18 + (kind === 'zombie' ? Math.sin(e.stepPhase * .5) * .06 : 0) +
      stride * 0.045); // balanceo leve de hombros al andar

    // Pies: solo asoman por detrás de los hombros, alternando al andar.
    const footSwing = stride * 9;
    for (const side of [-1, 1]) {
      const fy = 17 + (side < 0 ? footSwing : -footSwing);
      g.fillStyle = legColor;
      g.beginPath(); g.ellipse(side * 10, fy - 4, 6.5, 8, side * .12, 0, L.TAU); g.fill();
      g.fillStyle = kind === 'zombie' ? '#2e2a24' : '#3a2c22';
      g.strokeStyle = 'rgba(46,38,34,.8)'; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(side * 10.5, fy + 3, 6, 8.5, side * .12, 0, L.TAU); g.fill(); g.stroke();
    }

    // Brazos discretos a los lados; el zombi los alza hacia delante.
    const armSwing = Math.cos(e.stepPhase) * speedF * 7;
    const attack = kind === 'player' ? (e.meleeAnim || 0) : 0;
    if (kind === 'zombie') {
      const reach = e.state === 'hunt' || e.state === 'alert' ? 1 : 0.5;
      limb(g, -19, -2, -26, -16 * reach + armSwing * .3, -22, -31 * reach + armSwing * .4, torsoColor, 9);
      limb(g, 19, -2, 26, -15 * reach - armSwing * .3, 23, -29 * reach - armSwing * .4, torsoColor, 9);
      g.strokeStyle = skin; g.lineWidth = 3.6; g.lineCap = 'round';
      for (const sx of [-22, 23]) for (let f = -1; f <= 1; f++) {
        g.beginPath(); g.moveTo(sx, -31 * reach); g.lineTo(sx + f * 4.5, -38 * reach); g.stroke();
      }
    } else {
      // Golpe corto hacia delante, con el peso del torso: nada de aspavientos
      // ni arco de 150°. El hombro derecho se adelanta, el brazo se extiende
      // hacia donde encarás y el palo sigue esa misma línea; luego recoge.
      const ext = attack > 0 ? Math.pow(Math.min(1, attack), .65) : 0; // impacto ya extendido, recogida suave
      if (attack > 0) { g.translate(0, -3.5 * ext); g.rotate(.055 * ext); }
      limb(g, -20, -2, -26, 7 + armSwing * .6 + ext * 5, -23, 16 + armSwing + ext * 7, torsoColor, 9);
      if (attack > 0) {
        const elbowX = 24 - ext * 3, elbowY = -6 - ext * 9;
        const handX = 21 - ext * 5, handY = -13 - ext * 15;
        limb(g, 20, -2, elbowX, elbowY, handX, handY, torsoColor, 9);
        g.strokeStyle = '#7a5230'; g.lineWidth = 5.5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(handX + 2, handY + 7);
        g.lineTo(handX - ext * 4, handY - 30 - ext * 9); g.stroke();
        g.fillStyle = skin;
        g.beginPath(); g.arc(handX, handY, 5, 0, L.TAU); g.fill();
      } else {
        limb(g, 20, -2, 26, 7 - armSwing * .6, 23, 16 - armSwing, torsoColor, 9);
        if (kind === 'player' && weaponPower() > 0) {
          g.strokeStyle = '#7a5230'; g.lineWidth = 4.5; g.lineCap = 'round';
          g.beginPath(); g.moveTo(23, 16 - armSwing); g.lineTo(33, -6 - armSwing * .4); g.stroke();
        }
      }
      g.fillStyle = skin;
      g.beginPath(); g.arc(-23, 17 + armSwing + ext * 7, 5, 0, L.TAU); g.fill();
      if (!attack) { g.beginPath(); g.arc(23, 17 - armSwing, 5, 0, L.TAU); g.fill(); }
    }

    // Hombros y espalda: óvalo ancho de chaqueta visto desde arriba.
    g.beginPath(); g.ellipse(0, 3, 23, 17, 0, 0, L.TAU);
    g.fillStyle = torsoColor; g.fill();
    g.strokeStyle = 'rgba(46,38,34,.92)'; g.lineWidth = 2.6; g.stroke();
    g.save(); g.clip();
    g.globalAlpha = .2; g.fillStyle = '#fff8e7';
    g.beginPath(); g.ellipse(-9, -3, 11, 9, -.5, 0, L.TAU); g.fill();
    g.globalAlpha = .24; g.fillStyle = '#1d1a24';
    g.beginPath(); g.ellipse(11, 9, 11, 9, -.4, 0, L.TAU); g.fill();
    g.globalAlpha = .32; g.strokeStyle = '#2e2622'; g.lineWidth = 1.3;
    for (let i = 0; i < 5; i++) {
      const yy = -8 + i * 6 + prand(variant * 9 + i) * 3;
      g.beginPath(); g.moveTo(-19 + prand(i + variant) * 7, yy);
      g.quadraticCurveTo(0, yy + 3, 18 - prand(i * 3 + variant) * 6, yy - 1); g.stroke();
    }
    if (kind === 'zombie') {
      g.globalAlpha = .5; g.fillStyle = '#5a2e26';
      g.beginPath(); g.ellipse(7, 4, 8, 7, .5, 0, L.TAU); g.fill();
      g.globalAlpha = .75; g.strokeStyle = '#d8c9a8'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-15, 9); g.lineTo(-6, 14); g.moveTo(9, -8); g.lineTo(16, -2); g.stroke();
    }
    g.restore(); g.globalAlpha = 1;
    if (kind === 'player') {
      // Mochila sobre la espalda, tras la cabeza.
      g.fillStyle = '#6b4a2f'; g.strokeStyle = '#2e2622'; g.lineWidth = 2.2;
      g.beginPath(); g.roundRect(-13, 4, 26, 17, 7); g.fill(); g.stroke();
      g.fillStyle = '#8a6a42'; g.fillRect(-13, 4, 26, 7);
      g.strokeStyle = 'rgba(46,38,34,.7)'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(-8, 4); g.lineTo(-8, 21); g.moveTo(8, 4); g.lineTo(8, 21); g.stroke();
      g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(0, 15, 3.4, 0, L.TAU); g.fill();
    }

    // Cabecita: desde arriba manda el pelo; orejas a los lados y una
    // insinuación de frente/nariz hacia donde mira. Sin cara tumbada.
    g.save(); g.translate(0, -6);
    g.rotate(kind === 'zombie' ? .3 + Math.sin(e.stepPhase * .7) * .09 : 0);
    g.fillStyle = skin; g.strokeStyle = 'rgba(46,38,34,.9)'; g.lineWidth = 2.2;
    g.beginPath(); g.arc(-12.5, 1, 4, 0, L.TAU); g.arc(12.5, 1, 4, 0, L.TAU); g.fill();
    g.beginPath(); g.arc(0, 0, 13, 0, L.TAU); g.fill(); g.stroke();
    // Pelo cubriendo la coronilla, con mechones hacia atrás.
    g.fillStyle = hair;
    g.beginPath(); g.arc(0, 1.5, 12.6, Math.PI * .02, Math.PI * .98);
    g.quadraticCurveTo(0, -7, -12.6, 1.5); g.closePath(); g.fill();
    for (let i = 0; i < 5; i++) {
      const x = -9 + i * 4.5;
      if (kind === 'zombie' && i === 2) continue; // calva del zombi
      g.beginPath(); g.ellipse(x, 8 + prand(variant + i) * 3.5, 3.2, 5.5, (i - 2) * .2, 0, L.TAU); g.fill();
    }
    g.globalAlpha = .22; g.fillStyle = '#fff8e7';
    g.beginPath(); g.ellipse(-4.5, 3, 6, 4.5, -.5, 0, L.TAU); g.fill(); g.globalAlpha = 1;
    if (variant % 4 === 1 && kind !== 'zombie') { // coleta
      g.fillStyle = hair; g.beginPath(); g.ellipse(0, 15, 4.5, 9, 0, 0, L.TAU); g.fill();
    }
    if (kind === 'zombie' && e.kind === 'casco') {
      g.fillStyle = '#5b6b52'; g.strokeStyle = '#2e2622'; g.lineWidth = 2;
      g.beginPath(); g.arc(0, 0, 14.5, 0, L.TAU); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(46,38,34,.7)';
      g.beginPath(); g.moveTo(-14.5, 0); g.lineTo(14.5, 0); g.stroke();
    }
    // Frente y nariz apenas insinuadas en el borde delantero.
    g.fillStyle = skin;
    g.beginPath(); g.ellipse(0, -11.5, 3.4, 2.6, 0, 0, L.TAU); g.fill();
    g.restore();
    g.restore();

    if (kind === 'zombie' && e.markT > 0 && e.mark) {
      const pop = 1 + Math.sin(Math.min(1, e.markT) * Math.PI) * .18;
      g.save(); g.translate(e.x + 22, e.y - 44); g.scale(pop, pop);
      g.fillStyle = e.mark === '?' ? '#f2c14e' : '#fff8e7';
      g.strokeStyle = '#2e2622'; g.lineWidth = 3;
      g.beginPath(); g.roundRect(-16, -21, 32, 32, 10); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-5, 10); g.lineTo(-12, 22); g.lineTo(5, 10); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = e.mark === '?' ? '#2e2622' : '#b3402e';
      g.font = '900 26px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(e.mark, 0, -4); g.restore();
    }
    if (kind === 'zombie' && e.downed > 0) {
      g.save(); g.translate(e.x, e.y - 42); g.font = 'bold italic 17px Georgia'; g.textAlign = 'center';
      g.fillStyle = '#fff8e7'; g.strokeStyle = '#2e2622'; g.lineWidth = 4;
      g.strokeText('¡remata!', 0, 0); g.fillText('¡remata!', 0, 0); g.restore();
    }
  }
  function drawDownedZombie(g, z) {
    g.save(); g.translate(z.x, z.y);
    g.fillStyle = 'rgba(24,20,16,.36)'; g.beginPath(); g.ellipse(10, 13, 42, 16, .35, 0, L.TAU); g.fill();
    g.rotate(z.angle);
    g.strokeStyle = '#454033'; g.lineWidth = 11; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-8, 7); g.lineTo(-38, 18); g.moveTo(8, 7); g.lineTo(-34, -12); g.stroke();
    g.fillStyle = 'hsl(' + (z.hue || 80) + ',26%,36%)'; g.strokeStyle = '#2e2622'; g.lineWidth = 2.6;
    g.beginPath(); g.ellipse(2, 0, 30, 19, 0, 0, L.TAU); g.fill(); g.stroke();
    g.strokeStyle = '#7d8a68'; g.lineWidth = 9;
    g.beginPath(); g.moveTo(18, -12); g.lineTo(44, -24); g.moveTo(18, 12); g.lineTo(42, 22); g.stroke();
    g.fillStyle = '#93a07a'; g.beginPath(); g.arc(34, 0, 14, 0, L.TAU); g.fill(); g.stroke();
    g.strokeStyle = '#2e2622'; g.lineWidth = 2.4;
    for (const [x, y] of [[30, -6], [39, 5]]) {
      g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x + 4, y + 4); g.moveTo(x + 4, y - 4); g.lineTo(x - 4, y + 4); g.stroke();
    }
    g.restore();
    drawPersonMarkOnly(g, z);
  }
  function drawPersonMarkOnly(g, z) {
    if (z.downed <= 0) return;
    g.save(); g.translate(z.x, z.y - 48); g.font = 'bold italic 17px Georgia'; g.textAlign = 'center';
    g.fillStyle = '#fff8e7'; g.strokeStyle = '#2e2622'; g.lineWidth = 4;
    g.strokeText('¡remata!', 0, 0); g.fillText('¡remata!', 0, 0); g.restore();
  }


  // Icono genérico del tipo de objeto, dibujado: lata, botella, botiquín,
  // caja de material, arma, balas, llave inglesa o pieza con estrella.
  // El texto al recogerlo desvela qué es en concreto.
  function drawItemIcon(g, cat, color) {
    g.save();
    g.lineJoin = 'round'; g.lineCap = 'round';
    const ink = '#241a12';
    if (cat === 'comida') { // lata con etiqueta
      g.fillStyle = '#c9cfc9'; g.strokeStyle = ink; g.lineWidth = 2.6;
      g.beginPath(); g.roundRect(-9, -12, 18, 24, 3); g.fill(); g.stroke();
      g.fillStyle = color; g.fillRect(-9, -4, 18, 10);
      g.strokeStyle = 'rgba(36,26,18,.7)'; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(0, -12, 9, 3, 0, 0, L.TAU); g.stroke();
      g.fillStyle = '#fff8e7'; g.beginPath(); g.arc(0, 1, 3.4, 0, L.TAU); g.fill();
    } else if (cat === 'bebida') { // botella
      g.fillStyle = color; g.strokeStyle = ink; g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(-4, -13); g.lineTo(4, -13); g.lineTo(4, -7);
      g.quadraticCurveTo(9, -3, 9, 3); g.lineTo(9, 11); g.quadraticCurveTo(9, 13, 6, 13);
      g.lineTo(-6, 13); g.quadraticCurveTo(-9, 13, -9, 11); g.lineTo(-9, 3);
      g.quadraticCurveTo(-9, -3, -4, -7); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff8e7'; g.fillRect(-9, 1, 18, 7);
      g.fillStyle = ink; g.fillRect(-4.5, -15, 9, 3.4);
      g.globalAlpha = .5; g.fillStyle = '#ffffff'; g.fillRect(-6, -5, 3, 15); g.globalAlpha = 1;
    } else if (cat === 'medicina') { // botiquín con cruz
      g.fillStyle = '#fff8e7'; g.strokeStyle = ink; g.lineWidth = 2.6;
      g.beginPath(); g.roundRect(-12, -8, 24, 19, 3); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-6, -8); g.quadraticCurveTo(0, -15, 6, -8); g.stroke();
      g.fillStyle = color;
      g.fillRect(-2.6, -4, 5.2, 11); g.fillRect(-5.5, -1.2, 11, 5.2);
    } else if (cat === 'material') { // caja con tablones
      g.fillStyle = color; g.strokeStyle = ink; g.lineWidth = 2.6;
      g.beginPath(); g.roundRect(-12, -9, 24, 20, 2); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(36,26,18,.75)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-12, -2); g.lineTo(12, -2); g.moveTo(-12, 5); g.lineTo(12, 5);
      g.moveTo(0, -9); g.lineTo(0, 11); g.stroke();
      g.fillStyle = '#3a3a3a';
      for (const [x, y] of [[-9, -6], [9, -6], [-9, 8], [9, 8]]) {
        g.beginPath(); g.arc(x, y, 1.7, 0, L.TAU); g.fill();
      }
    } else if (cat === 'arma') { // palo/cuchillo cruzados: se lee «arma»
      g.strokeStyle = '#7a5230'; g.lineWidth = 5.4;
      g.beginPath(); g.moveTo(-10, 12); g.lineTo(8, -11); g.stroke();
      g.strokeStyle = ink; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(-10, 12); g.lineTo(8, -11); g.stroke();
      g.fillStyle = '#c9cfc9'; g.strokeStyle = ink; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(11, -13); g.quadraticCurveTo(13, -2, 5, 7);
      g.lineTo(1, 3); g.quadraticCurveTo(6, -4, 7, -11); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = color; g.lineWidth = 4;
      g.beginPath(); g.moveTo(2, 5); g.lineTo(-3, 11); g.stroke();
    } else if (cat === 'municion') { // tres balas
      for (const dx of [-8, 0, 8]) {
        g.fillStyle = '#d8a83a'; g.strokeStyle = ink; g.lineWidth = 2.2;
        g.beginPath(); g.moveTo(dx - 3.4, 12); g.lineTo(dx - 3.4, -2);
        g.quadraticCurveTo(dx, -13, dx + 3.4, -2); g.lineTo(dx + 3.4, 12);
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = color; g.fillRect(dx - 3.4, 6, 6.8, 3.4);
      }
    } else if (cat === 'herramienta') { // llave inglesa
      g.strokeStyle = '#9aa4a8'; g.lineWidth = 6.4;
      g.beginPath(); g.moveTo(-8, 12); g.lineTo(5, -4); g.stroke();
      g.strokeStyle = ink; g.lineWidth = 2;
      g.beginPath(); g.moveTo(-8, 12); g.lineTo(5, -4); g.stroke();
      g.fillStyle = '#c9cfc9'; g.strokeStyle = ink; g.lineWidth = 2.4;
      g.beginPath(); g.arc(8, -8, 7, 0.7, L.TAU - 0.9); g.lineTo(8, -8); g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = color; g.beginPath(); g.arc(-8, 12, 3.4, 0, L.TAU); g.fill();
    } else { // pieza de escape: engranaje con estrella
      g.fillStyle = color; g.strokeStyle = ink; g.lineWidth = 2.4;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * L.TAU, a2 = a + L.TAU / 16;
        g.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
        g.lineTo(Math.cos(a2) * 9.5, Math.sin(a2) * 9.5);
      }
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#fff8e7'; g.beginPath(); g.arc(0, 0, 5.6, 0, L.TAU); g.fill(); g.stroke();
      g.fillStyle = '#b3402e'; g.font = '900 10px Georgia'; g.textAlign = 'center';
      g.fillText('★', 0, 3.6);
    }
    g.restore();
  }
  // Fauna cenital: pájaro con alas (y sombra que se separa al volar),
  // conejo con orejas, gato con cola, rata con cola larga.
  function drawAnimal(g, a) {
    const flap = Math.sin(a.phase) ;
    g.save(); g.translate(a.x, a.y);
    const alt = a.alt || 0;
    g.fillStyle = 'rgba(24,20,16,' + (0.3 - alt * 0.16) + ')';
    g.beginPath(); g.ellipse(5 + alt * 16, 7 + alt * 12, 13 - alt * 3, 7 - alt * 2, .4, 0, L.TAU); g.fill();
    g.translate(0, -alt * 46); g.scale(1 + alt * 0.35, 1 + alt * 0.35);
    g.rotate(a.angle + Math.PI / 2); // frente = -y local
    const hop = a.kind === 'conejo' && a.speed > 60 ? Math.abs(Math.sin(a.phase)) * 5 : 0;
    g.translate(0, -hop);
    const palettes = {
      pajaro: ['#4a5a72', '#7a4a3a', '#3a3a42', '#8a9455', '#c9c2b4'],
      conejo: ['#a89880', '#8a7a66', '#c4b8a4', '#6b5a4a'],
      gato: ['#c47a3a', '#4a4238', '#d8d2c4', '#7a7a72'],
      rata: ['#6b6258', '#57504a', '#7d7468', '#4a4440'],
    };
    const body = (palettes[a.kind] || palettes.rata)[a.variant % 4];
    g.strokeStyle = 'rgba(36,26,18,.85)'; g.lineWidth = 2;
    if (a.kind === 'pajaro') {
      const wing = a.state === 'fly' ? flap * 13 : 3;
      g.fillStyle = body;
      for (const side of [-1, 1]) {
        g.beginPath(); g.ellipse(side * (11 + wing * .4), -wing * .35, 12, 5.4,
          side * (0.5 + wing * .035), 0, L.TAU); g.fill(); g.stroke();
      }
      g.beginPath(); g.ellipse(0, 1, 7.5, 11, 0, 0, L.TAU); g.fill(); g.stroke();
      g.globalAlpha = .35; g.fillStyle = '#fff8e7';
      g.beginPath(); g.ellipse(0, -2, 4.6, 7, 0, 0, L.TAU); g.fill(); g.globalAlpha = 1;
      g.fillStyle = body; g.beginPath(); g.arc(0, -10, 5.4, 0, L.TAU); g.fill(); g.stroke();
      g.fillStyle = '#e8a83a'; g.beginPath();
      g.moveTo(-2.4, -14); g.lineTo(2.4, -14); g.lineTo(0, -19); g.closePath(); g.fill();
      g.strokeStyle = body; g.lineWidth = 4.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 10); g.lineTo(-4, 17); g.moveTo(0, 10); g.lineTo(4, 17); g.stroke();
    } else if (a.kind === 'conejo') {
      g.strokeStyle = body; g.lineWidth = 4.6; g.lineCap = 'round';
      for (const side of [-1, 1]) {
        g.beginPath(); g.moveTo(side * 3.4, -8);
        g.quadraticCurveTo(side * 6, -17, side * 5, -23 - hop); g.stroke();
      }
      g.fillStyle = body;
      g.beginPath(); g.ellipse(0, 2, 8.6, 12, 0, 0, L.TAU); g.fill(); g.stroke();
      g.beginPath(); g.arc(0, -9, 6, 0, L.TAU); g.fill(); g.stroke();
      g.fillStyle = '#fff8e7'; g.beginPath(); g.arc(0, 13, 4, 0, L.TAU); g.fill();
    } else if (a.kind === 'gato') {
      const tail = Math.sin(a.phase * .8) * 6;
      g.strokeStyle = body; g.lineWidth = 4.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 11); g.quadraticCurveTo(9 + tail, 17, 13 + tail, 8); g.stroke();
      g.fillStyle = body;
      g.beginPath(); g.ellipse(0, 1, 7.6, 12.4, 0, 0, L.TAU); g.fill(); g.stroke();
      g.globalAlpha = .28; g.strokeStyle = '#241a12'; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-6, -3 + i * 6); g.lineTo(6, -5 + i * 6); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = body;
      g.beginPath(); g.arc(0, -11, 6.2, 0, L.TAU); g.fill(); g.stroke();
      for (const side of [-1, 1]) {
        g.beginPath(); g.moveTo(side * 5.4, -14); g.lineTo(side * 3, -20); g.lineTo(side * 1, -14);
        g.closePath(); g.fill(); g.stroke();
      }
    } else { // rata
      g.strokeStyle = '#b89a8a'; g.lineWidth = 2.6; g.lineCap = 'round';
      const sway = Math.sin(a.phase * 1.4) * 5;
      g.beginPath(); g.moveTo(0, 10); g.quadraticCurveTo(sway, 19, sway * 1.7, 27); g.stroke();
      g.fillStyle = body;
      g.beginPath(); g.ellipse(0, 1, 6.4, 11, 0, 0, L.TAU); g.fill(); g.stroke();
      g.beginPath(); g.ellipse(0, -10, 4.6, 6.4, 0, 0, L.TAU); g.fill(); g.stroke();
      for (const side of [-1, 1]) {
        g.fillStyle = '#c4a294'; g.beginPath(); g.arc(side * 4.6, -13, 2.8, 0, L.TAU); g.fill();
      }
    }
    g.restore();
  }

  function drawFurniture(g, f) {
    const colors = { sofa: '#5f6b52', mesa: '#7a5230', silla: '#8a6a42', cama: '#7d94a8', armario: '#6b4a2f',
      mesilla: '#7a5230', encimera: '#9a8a72', nevera: '#c9cfc9', fogones: '#4a4a4a', banera: '#d8e2e2',
      inodoro: '#e8ece8', lavabo: '#d8e2e2', estanteria: '#6b4a2f', mostrador: '#8a6a42', escritorio: '#7a5230',
      cajas: '#a8794a', banco: '#7a5230', altar: '#e9dfc9', camilla: '#b8c9c9', archivador: '#6b7a72',
      roca: '#6b6258', hoguera: '#4a3426', despensa: '#8a6a42' };
    g.save(); g.translate(f.x, f.y);
    g.fillStyle = 'rgba(30,25,20,.28)'; g.fillRect(6, 8, f.w, f.h);
    g.fillStyle = colors[f.kind] || '#7a5230';
    g.strokeStyle = '#241a12'; g.lineWidth = 3.2;
    g.beginPath(); g.roundRect(0, 0, f.w, f.h, f.kind === 'banera' ? 18 : 5); g.fill(); g.stroke();
    g.globalAlpha = .18; g.fillStyle = '#fff8e7'; g.fillRect(4, 4, f.w - 8, Math.max(5, f.h * .28)); g.globalAlpha = 1;
    if (f.kind === 'cama' || f.kind === 'camilla') {
      g.fillStyle = '#fff8e7'; g.fillRect(6, 6, Math.min(30, f.w * .3), f.h - 12);
      g.strokeStyle = 'rgba(46,38,34,.55)'; g.strokeRect(6, 6, Math.min(30, f.w * .3), f.h - 12);
      g.beginPath(); g.moveTo(f.w * .42, 4); g.lineTo(f.w * .42, f.h - 4); g.stroke();
    } else if (f.kind === 'sofa') {
      g.strokeStyle = 'rgba(46,38,34,.6)';
      g.strokeRect(7, 7, f.w - 14, f.h - 14);
      g.beginPath(); g.moveTo(f.w / 2, 7); g.lineTo(f.w / 2, f.h - 7); g.stroke();
    } else if (f.kind === 'estanteria' || f.kind === 'despensa') {
      const horizontal = f.w >= f.h;
      for (let i = 0; i < 12; i++) {
        g.fillStyle = ['#b3402e', '#2e5f5d', '#c9a86a', '#5b6b8a', '#8a9455'][i % 5];
        if (horizontal) g.fillRect(6 + i * (f.w - 12) / 12, 7, Math.max(5, (f.w - 18) / 14), f.h - 14);
        else g.fillRect(7, 6 + i * (f.h - 12) / 12, f.w - 14, Math.max(5, (f.h - 18) / 14));
      }
    } else if (f.kind === 'encimera' || f.kind === 'fogones') {
      g.fillStyle = '#2e2a26';
      for (const [x, y] of [[.28, .35], [.68, .35], [.28, .72], [.68, .72]]) {
        g.beginPath(); g.arc(f.w * x, f.h * y, Math.min(11, f.h * .22), 0, L.TAU); g.fill();
      }
    } else if (f.kind === 'banera' || f.kind === 'lavabo' || f.kind === 'inodoro') {
      g.strokeStyle = 'rgba(90,120,130,.8)'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(f.w / 2, f.h / 2, f.w * .36, f.h * .32, 0, 0, L.TAU); g.stroke();
      g.fillStyle = 'rgba(150,190,200,.45)'; g.beginPath(); g.ellipse(f.w / 2, f.h / 2, f.w * .3, f.h * .25, 0, 0, L.TAU); g.fill();
    } else if (f.kind === 'hoguera') {
      g.fillStyle = '#e8873a'; g.beginPath(); g.ellipse(f.w / 2, f.h / 2, 17, 23, .3, 0, L.TAU); g.fill();
      g.fillStyle = '#f2c14e'; g.beginPath(); g.ellipse(f.w / 2, f.h / 2 + 4, 9, 14, -.2, 0, L.TAU); g.fill();
    } else if (f.kind === 'cajas') {
      g.strokeStyle = 'rgba(46,38,34,.65)';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(f.w, f.h); g.moveTo(f.w, 0); g.lineTo(0, f.h); g.stroke();
      g.strokeRect(f.w * .18, f.h * .18, f.w * .64, f.h * .64);
    } else {
      g.strokeStyle = 'rgba(46,38,34,.5)'; g.lineWidth = 1.8;
      for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(5, f.h * i / 4); g.lineTo(f.w - 5, f.h * i / 4); g.stroke(); }
    }
    g.restore();
  }
  function roomFloorColor(name, type) {
    if (type === 'cueva') return '#5a5148';
    if (/baño|cocina/.test(name)) return '#b8c0b4';
    if (/dormitorio|descanso/.test(name)) return '#a88a68';
    if (/tienda|pasillos|urgencias|recepción/.test(name)) return '#c2b294';
    if (/almacén|carga|taller|armero/.test(name)) return '#8d8272';
    if (/nave|coro|sacristía/.test(name)) return '#9a7a5c';
    return '#c9b18c';
  }
  function drawOpening(g, b, o, interior) {
    const horizontal = o.side === 0 || o.side === 2 || o.side === 'h';
    if (o.kind === 'window') {
      // Ventana: cristal saturado y marco grueso, se lee como hueco usable.
      g.save(); g.translate(o.cx, o.cy);
      if (!horizontal) g.rotate(Math.PI / 2);
      const lit = b.lit || (isNight() && prand(L.hashSeed(b.id + o.id)) > .72);
      g.fillStyle = lit ? '#ffcf6e' : isNight() ? '#2c4a72' : '#7fc4dd';
      g.strokeStyle = '#241a12'; g.lineWidth = 6;
      g.fillRect(-o.width / 2, -12, o.width, 24); g.strokeRect(-o.width / 2, -12, o.width, 24);
      g.strokeStyle = 'rgba(255,248,231,.85)'; g.lineWidth = 2;
      g.strokeRect(-o.width / 2 + 4, -8, o.width - 8, 16);
      g.strokeStyle = '#241a12'; g.lineWidth = 3.4;
      g.beginPath(); g.moveTo(0, -12); g.lineTo(0, 12);
      g.moveTo(-o.width / 2, 0); g.lineTo(o.width / 2, 0); g.stroke();
      g.globalAlpha = .4; g.fillStyle = '#ffffff';
      g.beginPath(); g.moveTo(-o.width / 2 + 5, 10); g.lineTo(-o.width / 6, -10); g.lineTo(3, -10); g.lineTo(-o.width / 4, 10); g.fill();
      g.globalAlpha = 1;
      if (interior) { g.fillStyle = 'rgba(150,52,84,.85)'; g.fillRect(-o.width / 2 - 5, -16, 10, 32); g.fillRect(o.width / 2 - 5, -16, 10, 32); }
      g.restore();
      return;
    }
    // Puerta abatible: hoja saturada con borde fuerte, en su ángulo real de
    // vaivén; atrancada con tablones en diagonal; rota, astillada.
    const st = L.doorStateFor(o, doorStates);
    const geo = L.doorGeometry(o);
    g.save(); g.translate(o.cx, o.cy);
    if (!horizontal) g.rotate(Math.PI / 2);
    g.fillStyle = '#3a2415';
    g.fillRect(-o.width / 2 - 6, -14, 10, 28); g.fillRect(o.width / 2 - 4, -14, 10, 28);
    g.fillStyle = 'rgba(255,248,231,.5)';
    g.fillRect(-o.width / 2 - 6, -14, 10, 4); g.fillRect(o.width / 2 - 4, -14, 10, 4);
    g.restore();
    if (st.broken) {
      g.save(); g.translate(o.cx, o.cy);
      if (!horizontal) g.rotate(Math.PI / 2);
      g.fillStyle = '#8a4a26'; g.strokeStyle = '#241a12'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-o.width / 2, -10); g.lineTo(-8, -4); g.lineTo(-18, 4); g.lineTo(-o.width / 2, 10); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(o.width / 2, -10); g.lineTo(14, -2); g.lineTo(o.width / 2, 8); g.closePath(); g.fill(); g.stroke();
      g.restore();
      return;
    }
    // Sombra de la hoja sobre el suelo y hoja girando sobre su bisagra.
    const leaf = L.leafSegment(o, st);
    g.strokeStyle = 'rgba(24,18,12,.35)'; g.lineWidth = 15; g.lineCap = 'round';
    g.beginPath(); g.moveTo(leaf.x1 + 7, leaf.y1 + 9); g.lineTo(leaf.x2 + 7, leaf.y2 + 9); g.stroke();
    g.save(); g.translate(geo.hinge.x, geo.hinge.y); g.rotate(geo.closedAngle + st.angle);
    g.fillStyle = o.kind === 'internal' ? '#c07a3e' : '#a84e28';
    g.strokeStyle = '#241a12'; g.lineWidth = 3.4;
    g.beginPath(); g.roundRect(0, -9, o.width, 18, 3); g.fill(); g.stroke();
    g.globalAlpha = .28; g.fillStyle = '#fff3d8'; g.fillRect(3, -9, o.width - 6, 6); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(36,26,18,.65)'; g.lineWidth = 2;
    for (const fx of [0.3, 0.55, 0.8]) {
      g.beginPath(); g.moveTo(o.width * fx, -9); g.lineTo(o.width * fx, 9); g.stroke();
    }
    g.fillStyle = '#ffd23f'; g.strokeStyle = '#241a12'; g.lineWidth = 2;
    g.beginPath(); g.arc(o.width - 11, 0, 5, 0, L.TAU); g.fill(); g.stroke();
    g.restore();
    if (st.barricaded) {
      g.save(); g.translate(o.cx, o.cy);
      if (!horizontal) g.rotate(Math.PI / 2);
      for (const [yy, tilt] of [[-13, 0.1], [2, -0.07], [15, 0.05]]) {
        g.save(); g.translate(0, yy); g.rotate(tilt);
        g.fillStyle = '#d29a55'; g.strokeStyle = '#241a12'; g.lineWidth = 3;
        g.fillRect(-o.width / 2 - 12, -7, o.width + 24, 14);
        g.strokeRect(-o.width / 2 - 12, -7, o.width + 24, 14);
        g.fillStyle = '#3a3a3a';
        g.beginPath(); g.arc(-o.width / 2 - 2, 0, 3, 0, L.TAU); g.arc(o.width / 2 + 2, 0, 3, 0, L.TAU); g.fill();
        g.restore();
      }
      if (st.hp < 100) {
        g.strokeStyle = '#241a12'; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(-18, -16); g.lineTo(-4, 0); g.lineTo(-14, 16); g.moveTo(10, -14); g.lineTo(20, 4); g.stroke();
      }
      g.restore();
    }
  }
  function buildingRevealed(b) {
    const inside = insideBuilding(player);
    if (inside && inside.id === b.id) return true;
    // El interior solo se destapa si de verdad lo ves: por una ventana cercana
    // con línea de visión, o por una puerta abierta de par en par. Con la
    // puerta cerrada hay tejado, y lo que haya dentro queda en penumbra.
    return b.layout.openings.some(o => {
      if (o.kind === 'internal') return false;
      const d = Math.hypot(o.cx - player.x, o.cy - player.y);
      if (o.kind === 'window') return d < 210 && L.hasLineOfSight(world, player, { x: o.cx, y: o.cy }, doorStates);
      const st = L.doorStateFor(o, doorStates);
      return d < 190 && (st.broken || Math.abs(st.angle) > 0.85);
    });
  }
  function drawBuilding(g, b) {
    const revealed = buildingRevealed(b);
    g.fillStyle = 'rgba(28,22,18,.38)'; g.fillRect(b.x + 20, b.y + 24, b.w, b.h);
    if (revealed) {
      for (const room of b.layout.rooms) {
        paperTexture(g, room.x, room.y, room.w, room.h, roomFloorColor(room.name, b.type), b.id + room.name);
        // Tablones / baldosas según estancia.
        g.strokeStyle = 'rgba(74,56,40,.22)'; g.lineWidth = 2;
        const step = /baño|cocina/.test(room.name) ? 76 : 104;
        if (quality < 2) {
          for (let x = room.x + step; x < room.x + room.w; x += step) { g.beginPath(); g.moveTo(x, room.y); g.lineTo(x, room.y + room.h); g.stroke(); }
          for (let y = room.y + step; y < room.y + room.h; y += step) { g.beginPath(); g.moveTo(room.x, y); g.lineTo(room.x + room.w, y); g.stroke(); }
        }
        if (/salón|sala común|dormitorio/.test(room.name)) {
          g.fillStyle = 'rgba(140,62,50,.5)';
          g.beginPath(); g.roundRect(room.x + room.w * .28, room.y + room.h * .3, room.w * .44, room.h * .4, 14); g.fill();
          g.strokeStyle = 'rgba(233,223,201,.55)'; g.stroke();
        }
        g.font = 'italic 25px Georgia'; g.textAlign = 'left';
        g.fillStyle = 'rgba(46,38,34,.48)'; g.fillText(room.name, room.x + 26, room.y + 42);
      }
      for (const f of b.layout.furniture) drawFurniture(g, f);
      // Muros interactuables: saturados, con borde oscuro grueso y cara
      // superior clara para que resalten sobre suelos y entorno apagados.
      for (const wall of b.layout.walls) {
        g.fillStyle = 'rgba(24,18,12,.4)';
        g.fillRect(wall.x + 5, wall.y + 7, wall.w, wall.h);
        g.fillStyle = wall.kind === 'exterior' ? '#9c5a34' : '#c08a52';
        g.fillRect(wall.x, wall.y, wall.w, wall.h);
        g.fillStyle = 'rgba(255,243,216,.75)';
        if (wall.w >= wall.h) g.fillRect(wall.x, wall.y, wall.w, 5); else g.fillRect(wall.x, wall.y, 5, wall.h);
        g.fillStyle = 'rgba(60,32,18,.45)';
        if (wall.w >= wall.h) g.fillRect(wall.x, wall.y + wall.h - 4, wall.w, 4);
        else g.fillRect(wall.x + wall.w - 4, wall.y, 4, wall.h);
        g.strokeStyle = '#241a12'; g.lineWidth = 3; g.strokeRect(wall.x, wall.y, wall.w, wall.h);
      }
      for (const o of b.layout.openings) drawOpening(g, b, o, true);
      if (b.beds) {
        const bed = b.layout.furniture.find(f => f.kind === 'cama');
        if (bed) { g.font = '22px serif'; g.textAlign = 'center'; g.fillText('💤', bed.x + bed.w / 2, bed.y + bed.h / 2 + 7); }
      }
    } else {
      const roof = b.type === 'cueva' ? '#716a60' : 'hsl(' + b.hue + ',16%,' + (b.important ? 44 : 39) + '%)';
      paperTexture(g, b.x, b.y, b.w, b.h, roof, b.id + 'roof');
      g.strokeStyle = 'rgba(46,38,34,.5)'; g.lineWidth = 2;
      if (quality < 2) for (let x = b.x + 52; x < b.x + b.w; x += 84) {
        g.beginPath(); g.moveTo(x, b.y + 8); g.lineTo(x, b.y + b.h - 8); g.stroke();
      }
      g.strokeStyle = 'rgba(46,38,34,.75)'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(b.x + 18, b.y + b.h / 2); g.lineTo(b.x + b.w - 18, b.y + b.h / 2); g.stroke();
      // Chimenea / claraboya / rocas.
      const r = L.mulberry(L.hashSeed(b.id + 'roof-detail'));
      for (let i = 0; i < 3; i++) {
        const x = b.x + 40 + r() * (b.w - 90), y = b.y + 36 + r() * (b.h - 80);
        g.fillStyle = b.type === 'cueva' ? '#7d7468' : '#8a6a58'; g.strokeStyle = '#2e2622'; g.lineWidth = 2.4;
        g.fillRect(x, y, 34, 30); g.strokeRect(x, y, 34, 30);
      }
      g.strokeStyle = '#2e2622'; g.lineWidth = 7; g.strokeRect(b.x, b.y, b.w, b.h);
      for (const o of b.layout.openings) if (o.kind !== 'internal') drawOpening(g, b, o, false);
      if (b.lit) {
        g.font = '46px serif'; g.textAlign = 'center';
        g.fillText('💡', b.x + b.w / 2, b.y + 62);
      }
      if (b.important && discovered.has(b.id)) {
        g.font = 'bold 33px Georgia'; g.textAlign = 'center';
        g.fillStyle = '#fff8e7'; g.strokeStyle = '#2e2622'; g.lineWidth = 4;
        g.strokeText(b.label, b.x + b.w / 2, b.y + 50); g.fillText(b.label, b.x + b.w / 2, b.y + 50);
      }
    }
  }

  function drawWeatherAndLight(left, top, scale, vw, vh) {
    const now = performance.now() / 1000;
    // Clima en pantalla.
    if (weather && weather.kind === 'rain') {
      const n = quality === 0 ? 64 : quality === 1 ? 42 : 24;
      ctx.strokeStyle = 'rgba(190,215,230,.26)'; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = (prand(i * 3.1) * (W + 240) + now * 260) % (W + 240) - 120;
        const y = (prand(i * 7.7) * (H + 160) + now * 760) % (H + 160) - 80;
        ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 19);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(220,238,245,.22)';
      for (let i = 0; i < (quality === 0 ? 14 : 8); i++) {
        const x = prand(i * 11.3) * W, y = prand(i * 5.9) * H;
        const phase = (now * 1.7 + prand(i)) % 1;
        ctx.beginPath(); ctx.ellipse(x, y, 4 + phase * 15, 2 + phase * 5, 0, 0, L.TAU); ctx.stroke();
      }
    } else if (weather && weather.kind === 'snow') {
      const n = quality === 0 ? 56 : quality === 1 ? 36 : 20;
      ctx.fillStyle = 'rgba(250,252,255,.5)';
      for (let i = 0; i < n; i++) {
        const x = (prand(i * 4.3) * (W + 120) + Math.sin(now + i) * 34 + now * 42) % (W + 120) - 60;
        const y = (prand(i * 8.1) * (H + 100) + now * (58 + prand(i) * 55)) % (H + 100) - 50;
        ctx.beginPath(); ctx.arc(x, y, 1.1 + prand(i * 2) * 2, 0, L.TAU); ctx.fill();
      }
    } else if (weather && (weather.kind === 'fog' || weather.kind === 'wind')) {
      const n = weather.kind === 'fog' ? 11 : 17;
      for (let i = 0; i < n; i++) {
        const speed = weather.kind === 'fog' ? 18 : 150;
        const x = (prand(i * 6.7) * (W + 420) + now * speed) % (W + 420) - 210;
        const y = prand(i * 9.2) * H + Math.sin(now * .7 + i) * 24;
        if (weather.kind === 'fog') {
          ctx.fillStyle = 'rgba(226,230,226,.06)';
          ctx.beginPath(); ctx.ellipse(x, y, 150 + prand(i) * 170, 34 + prand(i * 2) * 42, 0, 0, L.TAU); ctx.fill();
        } else {
          ctx.save(); ctx.translate(x, y); ctx.rotate(now * 2 + i);
          ctx.fillStyle = ['rgba(154,116,62,.45)', 'rgba(122,140,72,.45)', 'rgba(176,92,58,.45)'][i % 3];
          ctx.beginPath(); ctx.ellipse(0, 0, 6, 3, 0, 0, L.TAU); ctx.fill(); ctx.restore();
        }
      }
    }
    if (lightning > 0) { ctx.fillStyle = 'rgba(235,242,255,' + lightning * .2 + ')'; ctx.fillRect(0, 0, W, H); }

    // --- Líneas de visión: lo que el personaje no ve queda en penumbra ---
    // Polígono de visión real con oclusión por muros y puertas cerradas.
    // De noche el radio es un círculo hasta el límite de la pantalla (lado
    // corto); la linterna lo alarga en cono hacia donde encarás. Lo explorado
    // pero no visible se recuerda atenuado; lo nunca visto, casi negro.
    const vision = frameVision;
    const night = isNight();
    const dusk = !night && (timeH < 8 || timeH > 18.5);
    let darkness = night ? .93 : dusk ? .78 : .57;
    if (weather && weather.kind === 'fog') darkness += .04;
    if (weather && weather.kind === 'rain') darkness += .025;
    if (weather && weather.kind === 'snow' && night) darkness -= .05;
    const inside = insideBuilding(player);
    if (inside && !inside.lit) darkness += .04;
    darkness = clamp(darkness, .4, .96);
    const px = (player.x - left) * scale, py = (player.y - top) * scale;
    // Luces del mundo: solo abren hueco si de verdad las ves (sin muros entre).
    const lights = [];
    const lampOn = night || dusk || (weather && weather.kind !== 'clear');
    if (lampOn) for (const lamp of world.lamps) {
      if (lamp.x < left - 180 || lamp.x > left + vw + 180 || lamp.y < top - 180 || lamp.y > top + vh + 180) continue;
      if (!L.hasLineOfSight(world, player, lamp, doorStates)) continue;
      lights.push({ x: (lamp.x - left) * scale, y: (lamp.y - top) * scale,
        r: (165 + Math.sin(now * 7 + lamp.x) * 7) * scale, warm: true });
      if (quality > 1 && lights.length > 12) break;
    }
    for (const b of world.buildings) {
      if (b.x + b.w < left - 220 || b.x > left + vw + 220 || b.y + b.h < top - 220 || b.y > top + vh + 220) continue;
      for (const o of b.layout.openings) {
        if (o.kind !== 'window') continue;
        const lit = b.lit || (night && prand(L.hashSeed(b.id + o.id)) > .72);
        if (lit && L.hasLineOfSight(world, player, { x: o.cx, y: o.cy }, doorStates)) {
          lights.push({ x: (o.cx - left) * scale, y: (o.cy - top) * scale, r: (b.lit ? 225 : 140) * scale, warm: true });
        }
      }
      for (const f of b.layout.furniture) if (f.kind === 'hoguera') {
        const fx = f.x + f.w / 2, fy = f.y + f.h / 2;
        if (L.hasLineOfSight(world, player, { x: fx, y: fy }, doorStates)) {
          lights.push({ x: (fx - left) * scale, y: (fy - top) * scale,
            r: (185 + Math.sin(now * 9 + f.x) * 16) * scale, warm: true });
        }
      }
      if (quality > 1 && lights.length > 22) break;
    }
    lightCtx.clearRect(0, 0, W, H);
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.fillStyle = night ? 'rgba(7,11,30,' + darkness + ')' : 'rgba(22,27,40,' + darkness + ')';
    lightCtx.fillRect(0, 0, W, H);
    lightCtx.globalCompositeOperation = 'destination-out';
    // Memoria: celdas exploradas visibles en pantalla, atenuadas.
    lightCtx.fillStyle = 'rgba(0,0,0,' + (night ? .4 : .52) + ')';
    const cellPx = EXPLORE_CELL * scale;
    const cx0 = Math.floor(left / EXPLORE_CELL), cx1 = Math.floor((left + vw) / EXPLORE_CELL);
    const cy0 = Math.floor(top / EXPLORE_CELL), cy1 = Math.floor((top + vh) / EXPLORE_CELL);
    for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
      if (!explored.has(cx + ',' + cy)) continue;
      lightCtx.fillRect((cx * EXPLORE_CELL - left) * scale - 1, (cy * EXPLORE_CELL - top) * scale - 1, cellPx + 2, cellPx + 2);
    }
    // Huecos de luz cálida (farolas, ventanas encendidas, fuego) con línea de visión.
    for (const light of lights) {
      const grad = lightCtx.createRadialGradient(light.x, light.y, 14, light.x, light.y, light.r);
      grad.addColorStop(0, 'rgba(0,0,0,.72)');
      grad.addColorStop(.65, 'rgba(0,0,0,.4)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = grad;
      lightCtx.beginPath(); lightCtx.arc(light.x, light.y, light.r, 0, L.TAU); lightCtx.fill();
    }
    // Polígono de visión: claro dentro, sombra tras muros y puertas cerradas,
    // con el borde del radio difuminado por el gradiente radial.
    if (vision && vision.poly.length > 2) {
      const grad = lightCtx.createRadialGradient(px, py, 30, px, py, vision.coneRadius * scale);
      grad.addColorStop(0, 'rgba(0,0,0,.99)');
      grad.addColorStop(clamp(vision.radius / vision.coneRadius * .92, .1, .95), 'rgba(0,0,0,.97)');
      grad.addColorStop(1, 'rgba(0,0,0,.55)');
      lightCtx.fillStyle = grad;
      lightCtx.beginPath();
      vision.poly.forEach((pt, i) => {
        const sx = (pt.x - left) * scale, sy = (pt.y - top) * scale;
        if (i === 0) lightCtx.moveTo(sx, sy); else lightCtx.lineTo(sx, sy);
      });
      lightCtx.closePath(); lightCtx.fill();
    }
    lightCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    if (lightning > 0) { ctx.fillStyle = 'rgba(235,242,255,' + lightning * .16 + ')'; ctx.fillRect(0, 0, W, H); }
    // Resplandor cálido aditivo, limitado por calidad.
    if (darkness > .55 && quality < 2) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const light of lights.slice(0, quality === 0 ? 20 : 10)) {
        const grad = ctx.createRadialGradient(light.x, light.y, 8, light.x, light.y, light.r * .82);
        grad.addColorStop(0, 'rgba(255,190,90,.16)'); grad.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(light.x, light.y, light.r * .82, 0, L.TAU); ctx.fill();
      }
      if (player.flashlight) {
        ctx.translate(px, py); ctx.rotate(player.angle);
        const cone = ctx.createLinearGradient(0, 0, vision.coneRadius * scale, 0);
        cone.addColorStop(0, 'rgba(255,224,150,.20)'); cone.addColorStop(1, 'rgba(255,224,150,0)');
        ctx.fillStyle = cone;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(vision.coneRadius * scale, -vision.coneRadius * scale * .42);
        ctx.lineTo(vision.coneRadius * scale, vision.coneRadius * scale * .42);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }
  // Radio y polígono de visión del frame; también marca lo explorado.
  let frameVision = null;
  function computeVision(vw, vh, dt) {
    const night = isNight();
    const dusk = !night && (timeH < 8 || timeH > 18.5);
    // Noche: círculo hasta el límite de la pantalla. Día: lejos, pero los
    // muros siguen tapando. Niebla/lluvia recortan el radio de todos.
    let radius = night ? Math.min(vw, vh) / 2 * .99 : dusk ? 920 : 1380;
    if (weather) radius *= night ? Math.max(.62, weather.visionMul) : weather.visionMul;
    const coneRadius = player.flashlight
      ? radius + (night ? radius * 1.15 : 460)
      : radius;
    const rays = quality === 0 ? 168 : quality === 1 ? 120 : 80;
    const poly = L.visibilityPolygon(world, player, radius, doorStates, {
      rays, coneAngle: player.flashlight ? player.angle : null,
      coneHalf: .44, coneRadius });
    frameVision = { poly, radius, coneRadius };
    exploredMarkT -= dt || 0;
    if (exploredMarkT <= 0) {
      exploredMarkT = .3;
      const cell = EXPLORE_CELL;
      const x0 = Math.floor((player.x - coneRadius) / cell), x1 = Math.floor((player.x + coneRadius) / cell);
      const y0 = Math.floor((player.y - coneRadius) / cell), y1 = Math.floor((player.y + coneRadius) / cell);
      for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
        const wx = cx * cell + cell / 2, wy = cy * cell + cell / 2;
        if (Math.hypot(wx - player.x, wy - player.y) > coneRadius) continue;
        if (L.pointInPolygon(wx, wy, poly)) explored.add(cx + ',' + cy);
      }
    }
    return frameVision;
  }
  function entityVisible(e) {
    if (!frameVision) return true;
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d < 34) return true;
    if (d > frameVision.coneRadius + 40) return false;
    if (d > frameVision.radius + 40) {
      // Fuera del círculo solo se ve dentro del cono de la linterna.
      if (!player.flashlight) return false;
      const off = Math.abs(L.angDiff(Math.atan2(e.y - player.y, e.x - player.x), player.angle));
      if (off > .5) return false;
    }
    return L.hasLineOfSight(world, player, e, doorStates);
  }
  function drawObjectiveArrow(left, top, scale) {
    const o = currentObjective(); if (!o) return;
    const px = (player.x - left) * scale, py = (player.y - top) * scale;
    const tx = (o.x - left) * scale, ty = (o.y - top) * scale;
    const angle = Math.atan2(ty - py, tx - px);
    const distance = Math.round(Math.hypot(o.x - player.x, o.y - player.y) / 10);
    const pulse = 1 + Math.sin(performance.now() / 260) * .08;
    ctx.save(); ctx.translate(px + Math.cos(angle) * 76, py + Math.sin(angle) * 76);
    ctx.rotate(angle); ctx.scale(pulse, pulse);
    ctx.fillStyle = '#f2c14e'; ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.font = 'bold 14px Georgia'; ctx.textAlign = 'center';
    const label = '🎯 ' + distance + ' m';
    const lx = px + Math.cos(angle) * 112, ly = py + Math.sin(angle) * 112;
    ctx.fillStyle = 'rgba(255,248,231,.94)'; ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 2.4;
    const tw = ctx.measureText(label).width + 18;
    ctx.beginPath(); ctx.roundRect(lx - tw / 2, ly - 15, tw, 30, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2e2622'; ctx.fillText(label, lx, ly + 5); ctx.restore();
    if (tx < 34 || tx > W - 34 || ty < 34 || ty > H - 34) {
      const ex = clamp(tx, 42, W - 42), ey = clamp(ty, 42, H - 42);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(angle);
      ctx.fillStyle = '#b3402e'; ctx.strokeStyle = '#fff8e7'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-14, -15); ctx.lineTo(-7, 0); ctx.lineTo(-14, 15);
      ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }

  function render(dt) {
    const scale = viewScale();
    const vw = W / scale, vh = H / scale;
    const left = cam.x - vw / 2, top = cam.y - vh / 2;
    computeVision(vw, vh, dt || 0.016);
    const hourTint = isNight() ? '#232a3d' : timeH < 8 || timeH > 18.5 ? '#b08a6e' : '#93a184';
    ctx.fillStyle = hourTint; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.scale(scale, scale); ctx.translate(-left, -top);
    for (const d of world.districts) {
      if (d.x + d.w > left && d.x < left + vw && d.y + d.h > top && d.y < top + vh) {
        paperTexture(ctx, d.x, d.y, d.w, d.h, d.color, d.id + seed);
      }
    }
    // Briznas, tierra y nieve acumulada en el suelo visible.
    if (quality < 2) {
      const step = quality === 0 ? 176 : 252;
      for (let gx = Math.floor(left / step) * step; gx < left + vw; gx += step) {
        for (let gy = Math.floor(top / step) * step; gy < top + vh; gy += step) {
          const h = prand(gx * .013 + gy * .017);
          if (h < .42) continue;
          const x = gx + h * 110, y = gy + prand(gx + gy) * 110;
          if (weather && weather.kind === 'snow') {
            ctx.fillStyle = 'rgba(250,252,255,.5)';
            ctx.beginPath(); ctx.ellipse(x, y, 24 + h * 30, 8 + h * 9, h, 0, L.TAU); ctx.fill();
          } else {
            ctx.strokeStyle = 'rgba(52,76,42,.55)'; ctx.lineWidth = 2;
            for (let i = -1; i <= 1; i++) {
              ctx.beginPath(); ctx.moveTo(x + i * 5, y); ctx.quadraticCurveTo(x + i * 8, y - 12, x + i * 12, y - 20 - h * 8); ctx.stroke();
            }
          }
        }
      }
    }
    ctx.fillStyle = '#5b7d8a'; ctx.fillRect(world.river.x, top - 60, world.river.w, vh + 120);
    ctx.fillStyle = 'rgba(190,220,228,.65)';
    for (let i = 0; i < 26; i++) {
      const y = top + ((i * 173 + performance.now() / 55) % Math.max(1, vh));
      ctx.fillRect(world.river.x + 36 + (i * 83) % 430, y, 72, 5);
    }
    // Calles anchas con aceras: cruzarlas lleva tiempo y te deja a la vista.
    for (const r of world.roads) {
      if (r.x + r.w < left || r.x > left + vw || r.y + r.h < top || r.y > top + vh) continue;
      ctx.fillStyle = '#948b7c'; ctx.fillRect(r.x - 36, r.y - 36, r.w + 72, r.h + 72);
      ctx.strokeStyle = 'rgba(74,62,50,.5)'; ctx.lineWidth = 2;
      if (quality < 2) {
        if (r.vertical) for (let y = Math.floor(top / 150) * 150; y < top + vh; y += 150) {
          ctx.beginPath(); ctx.moveTo(r.x - 36, y); ctx.lineTo(r.x, y); ctx.moveTo(r.x + r.w, y); ctx.lineTo(r.x + r.w + 36, y); ctx.stroke();
        } else for (let x = Math.floor(left / 150) * 150; x < left + vw; x += 150) {
          ctx.beginPath(); ctx.moveTo(x, r.y - 36); ctx.lineTo(x, r.y); ctx.moveTo(x, r.y + r.h); ctx.lineTo(x, r.y + r.h + 36); ctx.stroke();
        }
      }
      ctx.fillStyle = r.rural ? '#6f675c' : '#5d5850'; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = 'rgba(244,234,213,.72)'; ctx.lineWidth = 6; ctx.setLineDash([52, 40]); ctx.beginPath();
      if (r.vertical) { ctx.moveTo(r.x + r.w / 2, r.y); ctx.lineTo(r.x + r.w / 2, r.y + r.h); }
      else { ctx.moveTo(r.x, r.y + r.h / 2); ctx.lineTo(r.x + r.w, r.y + r.h / 2); }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(244,234,213,.38)'; ctx.lineWidth = 3;
      ctx.beginPath();
      if (r.vertical) { ctx.moveTo(r.x + 8, r.y); ctx.lineTo(r.x + 8, r.y + r.h); ctx.moveTo(r.x + r.w - 8, r.y); ctx.lineTo(r.x + r.w - 8, r.y + r.h); }
      else { ctx.moveTo(r.x, r.y + 8); ctx.lineTo(r.x + r.w, r.y + 8); ctx.moveTo(r.x, r.y + r.h - 8); ctx.lineTo(r.x + r.w, r.y + r.h - 8); }
      ctx.stroke();
    }
    // Pasos de cebra en cruces.
    for (const v of world.roads.filter(r => r.vertical && !r.rural)) {
      for (const h of world.roads.filter(r => !r.vertical && !r.rural)) {
        const x = v.x, y = h.y;
        if (x + v.w < left || x > left + vw || y + h.h < top || y > top + vh) continue;
        ctx.fillStyle = 'rgba(244,234,213,.58)';
        for (let i = 0; i < 9; i++) ctx.fillRect(x + 14 + i * 25, y - 32, 15, 24);
        for (let i = 0; i < 9; i++) ctx.fillRect(x + 14 + i * 25, y + h.h + 8, 15, 24);
      }
    }
    for (const p of world.puddles) {
      if (p.x < left - 90 || p.x > left + vw + 90 || p.y < top - 60 || p.y > top + vh + 60) continue;
      const alpha = weather && weather.kind === 'rain' ? .42 : .26;
      ctx.fillStyle = 'rgba(126,164,178,' + alpha + ')';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx, p.ry, .08, 0, L.TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(230,242,245,.5)'; ctx.lineWidth = 2; ctx.stroke();
      if (weather && weather.kind === 'rain' && quality < 2) {
        const phase = (performance.now() / 620 + prand(p.x)) % 1;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.rx * phase, p.ry * phase, .08, 0, L.TAU); ctx.stroke();
      }
    }
    for (const b of world.bridges) {
      ctx.fillStyle = '#8a7358'; ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 4; ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(46,38,34,.55)';
      for (let x = b.x + 52; x < b.x + b.w; x += 72) { ctx.beginPath(); ctx.moveTo(x, b.y); ctx.lineTo(x, b.y + b.h); ctx.stroke(); }
    }
    for (const b of world.buildings) {
      if (b.x + b.w < left - 40 || b.x > left + vw + 40 || b.y + b.h < top - 40 || b.y > top + vh + 40) continue;
      drawBuilding(ctx, b);
    }
    // Farolas.
    for (const lamp of world.lamps) {
      if (lamp.x < left - 70 || lamp.x > left + vw + 70 || lamp.y < top - 70 || lamp.y > top + vh + 70) continue;
      ctx.fillStyle = 'rgba(30,25,20,.32)'; ctx.beginPath(); ctx.ellipse(lamp.x + 10, lamp.y + 13, 18, 8, .5, 0, L.TAU); ctx.fill();
      ctx.strokeStyle = '#2e3438'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y + 18); ctx.lineTo(lamp.x, lamp.y - 18); ctx.stroke();
      const on = isNight() || timeH < 8 || timeH > 18.5 || (weather && weather.kind !== 'clear');
      ctx.fillStyle = on ? '#ffd98a' : '#c9cfc9'; ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(lamp.x, lamp.y - 22, 11, 0, L.TAU); ctx.fill(); ctx.stroke();
    }
    for (const t of world.trees) {
      if (t.x < left - 90 || t.x > left + vw + 90 || t.y < top - 90 || t.y > top + vh + 90) continue;
      ctx.fillStyle = 'rgba(30,25,20,.32)'; ctx.beginPath(); ctx.ellipse(t.x + 14, t.y + 17, t.r, t.r * .55, .4, 0, L.TAU); ctx.fill();
      ctx.fillStyle = '#5a4230'; ctx.beginPath(); ctx.arc(t.x, t.y, 9, 0, L.TAU); ctx.fill();
      ctx.fillStyle = weather && weather.kind === 'snow' ? 'hsl(110,18%,58%)' : 'hsl(' + (95 + t.s * 45) + ',24%,' + (29 + t.s * 14) + '%)';
      ctx.strokeStyle = 'rgba(46,38,34,.65)'; ctx.lineWidth = 2.6;
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * L.TAU + t.s * 4;
        ctx.beginPath(); ctx.arc(t.x + Math.cos(a) * t.r * .42, t.y + Math.sin(a) * t.r * .42, t.r * .58, 0, L.TAU); ctx.fill(); ctx.stroke();
      }
      if (weather && weather.kind === 'snow') {
        ctx.fillStyle = 'rgba(250,252,255,.72)';
        ctx.beginPath(); ctx.ellipse(t.x - 8, t.y - 14, t.r * .55, t.r * .28, -.4, 0, L.TAU); ctx.fill();
      }
    }
    for (const car of world.cars) {
      if (car.x < left - 130 || car.x > left + vw + 130 || car.y < top - 130 || car.y > top + vh + 130) continue;
      ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.angle);
      const len = car.kind === 'furgoneta' ? 132 : 112;
      ctx.fillStyle = 'rgba(30,25,20,.36)'; ctx.beginPath(); ctx.roundRect(-len / 2 + 8, -20, len, 58, 14); ctx.fill();
      ctx.fillStyle = 'hsl(' + car.hue + ',58%,46%)'; ctx.strokeStyle = '#1d140d'; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.roundRect(-len / 2, -28, len, 56, 14); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = .2; ctx.fillStyle = '#fff8e7'; ctx.fillRect(-len / 2 + 8, -24, len - 16, 15); ctx.globalAlpha = 1;
      ctx.fillStyle = '#9fd4e8'; ctx.strokeStyle = '#1d140d'; ctx.lineWidth = 3;
      ctx.fillRect(-22, -21, 42, 42); ctx.strokeRect(-22, -21, 42, 42);
      ctx.beginPath(); ctx.moveTo(-1, -21); ctx.lineTo(-1, 21); ctx.stroke();
      ctx.fillStyle = '#222';
      [[-len / 2 + 18, -29], [len / 2 - 18, -29], [-len / 2 + 18, 29], [len / 2 - 18, 29]].forEach(p => {
        ctx.beginPath(); ctx.ellipse(p[0], p[1], 13, 8, 0, 0, L.TAU); ctx.fill();
      });
      ctx.fillStyle = '#f2e2a8'; ctx.beginPath(); ctx.arc(len / 2 - 4, -17, 5, 0, L.TAU); ctx.arc(len / 2 - 4, 17, 5, 0, L.TAU); ctx.fill();
      ctx.restore();
    }
    for (const bike of world.bikes) {
      if (player.bike === bike) continue;
      if (bike.x < left - 80 || bike.x > left + vw + 80 || bike.y < top - 80 || bike.y > top + vh + 80) continue;
      // Anillo de resaltado: la bici/patines se leen como interactuable.
      ctx.save(); ctx.translate(bike.x, bike.y);
      ctx.fillStyle = 'rgba(255,210,63,.9)'; ctx.strokeStyle = '#1d140d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 27, 0, L.TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,248,231,.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 22, 0, L.TAU); ctx.stroke();
      ctx.rotate(bike.angle);
      ctx.font = '38px serif'; ctx.textAlign = 'center'; ctx.fillText(bike.kind === 'bicicleta' ? '🚲' : '🛼', 0, 13); ctx.restore();
    }
    for (const item of world.loot) {
      if (looted.has(item.id) || item.x < left - 60 || item.x > left + vw + 60 || item.y < top - 60 || item.y > top + vh + 60) continue;
      if (!entityVisible(item)) continue;
      const pulse = 1 + Math.sin(performance.now() / 280 + item.x) * .1;
      ctx.save(); ctx.translate(item.x, item.y); ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(30,25,20,.3)'; ctx.beginPath(); ctx.ellipse(5, 8, 19, 9, .4, 0, L.TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,248,231,.95)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 25 + Math.sin(performance.now() / 240 + item.x) * 3, 0, L.TAU); ctx.stroke();
      const def = L.ITEMS[item.item];
      ctx.fillStyle = def.catColor; ctx.strokeStyle = '#1d140d'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, L.TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,248,231,.92)';
      ctx.beginPath(); ctx.arc(0, 0, 16.4, 0, L.TAU); ctx.fill();
      drawItemIcon(ctx, def.cat, def.catColor); ctx.restore();
    }
    for (const e of world.escapes) { ctx.font = '80px serif'; ctx.textAlign = 'center'; ctx.fillText(e.label.split(' ')[0], e.x, e.y); }
    for (const h of world.hordes) if (h.interest > .12) {
      ctx.fillStyle = 'rgba(179,64,46,.18)'; ctx.beginPath(); ctx.arc(h.x, h.y, 85 + h.size * 2.2, 0, L.TAU); ctx.fill();
    }
    const entities = [];
    for (const a of fauna) {
      if (a.x < left - 90 || a.x > left + vw + 90 || a.y < top - 90 || a.y > top + vh + 90) continue;
      if (a.alt > 0.25 || entityVisible(a)) entities.push({ e: a, kind: 'animal' });
    }
    for (const n of npcs) if (entityVisible(n)) entities.push({ e: n, kind: 'npc' });
    for (const z of zombies) if (z.hp > 0 && z.x > left - 100 && z.x < left + vw + 100 && z.y > top - 100 && z.y < top + vh + 100 && entityVisible(z)) entities.push({ e: z, kind: 'zombie' });
    entities.push({ e: player, kind: 'player' });
    entities.sort((a, b) => a.e.y - b.e.y);
    for (const item of entities) {
      if (item.kind === 'animal') drawAnimal(ctx, item.e);
      else if (item.kind === 'zombie' && item.e.downed > 0) drawDownedZombie(ctx, item.e);
      else drawPerson(ctx, item.e, item.kind);
      if (item.kind === 'npc') {
        ctx.font = 'bold 25px Georgia'; ctx.textAlign = 'center';
        ctx.fillStyle = '#fff8e7'; ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 3.4;
        ctx.strokeText(item.e.name, item.e.x, item.e.y - 44); ctx.fillText(item.e.name, item.e.x, item.e.y - 44);
      }
      if (item.kind === 'player' && player.bike) {
        ctx.save(); ctx.translate(player.x, player.y + 18); ctx.rotate(player.angle);
        ctx.font = '42px serif'; ctx.textAlign = 'center';
        ctx.fillText(player.bike.kind === 'bicicleta' ? '🚲' : '🛼', 0, 14); ctx.restore();
      }
    }
    for (const p of particles) {
      ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, L.TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of floaters) {
      ctx.font = 'bold italic 30px Georgia'; ctx.textAlign = 'center';
      ctx.fillStyle = f.color; ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 4;
      ctx.strokeText(f.text, f.x, f.y); ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();

    drawWeatherAndLight(left, top, scale, vw, vh);
    drawObjectiveArrow(left, top, scale);
    if (rhythm.active && started && !paused) {
      // Anillo que se cierra: pulsa el golpe cuando toque el círculo.
      const px = (player.x - left) * scale, py = (player.y - top) * scale;
      const phase = rhythm.t / rhythm.period;
      const target = 44, ring = target + Math.max(0, 1 - phase) * 58;
      const inBeat = phase > 0.82 && phase < 1.2;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,248,231,.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px, py, target, 0, L.TAU); ctx.stroke();
      ctx.strokeStyle = inBeat ? '#b3402e' : 'rgba(242,193,78,.95)';
      ctx.lineWidth = inBeat ? 6 : 4;
      ctx.beginPath(); ctx.arc(px, py, ring, 0, L.TAU); ctx.stroke();
      if (inBeat) {
        ctx.font = '900 italic 19px Georgia'; ctx.textAlign = 'center';
        ctx.fillStyle = '#f2c14e'; ctx.strokeStyle = '#2e2622'; ctx.lineWidth = 4;
        ctx.strokeText('¡AHORA!', px, py - target - 14); ctx.fillText('¡AHORA!', px, py - target - 14);
      }
      ctx.restore();
    }
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .36, W / 2, H / 2, Math.max(W, H) * .74);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,14,10,.42)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (player.fatigue > 82) {
      ctx.fillStyle = 'rgba(10,10,18,' + (0.18 + Math.sin(performance.now() / 420) * .1) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }
  function toggleFlashlight() {
    player.flashlight = !player.flashlight;
    Sound.event('flashlight', { on: player.flashlight });
    toast(player.flashlight ? '🔦 Linterna encendida. Ves… y te ven.' : 'Linterna apagada.');
  }
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (dt > 0) fpsAvg = fpsAvg * .96 + (1 / dt) * .04;
    if (now - lastQ > 2500) { lastQ = now; quality = fpsAvg < 34 ? 2 : fpsAvg < 50 ? 1 : 0; }
    if (started && !portraitBlocked()) { update(dt); render(dt); }
    else if (started) Sound.update({ paused: true, bikeSpeed: 0 }, dt);
  }
  requestAnimationFrame(frame);

  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); keys[k] = true;
    if (!started) return;
    if (k === 'e') interact();
    if (k === 'j') meleePress();
    if (k === 'f') toggleFlashlight();
    if (k === 'q' || k === ' ') { e.preventDefault(); shoot(null); }
    if (k === 'r') rest();
    if (k === 'm') showMap();
    if (k === 'tab' || k === 'i') { e.preventDefault(); showInventory(); }
    if (k === 'escape') hidePanel();
    if (k === 'n') { Sound.toggleMute(); syncSoundUI(); toast(Sound.isMuted() ? '🔇 Sonido silenciado' : '🔊 Sonido activado'); }
    if (k === '+' || k === '=') { Sound.setVolume(Sound.getVolume() + 0.1); syncSoundUI(); }
    if (k === '-') { Sound.setVolume(Sound.getVolume() - 0.1); syncSoundUI(); }
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  canvas.addEventListener('pointerdown', e => {
    if (!started || paused) return;
    const rect = canvas.getBoundingClientRect();
    const scale = viewScale();
    const wx = cam.x + ((e.clientX - rect.left) * (W / rect.width) - W / 2) / scale;
    const wy = cam.y + ((e.clientY - rect.top) * (H / rect.height) - H / 2) / scale;
    let best = null, bd = 150;
    for (const z of zombies) {
      if (z.hp <= 0) continue;
      const d = Math.hypot(z.x - wx, z.y - wy);
      if (d < bd) { bd = d; best = z; }
    }
    if (best) shoot(best);
  });
  // Joystick flotante: la base nace donde apoyas el pulgar en la mitad
  // izquierda y sigue el arrastre si te pasas del radio, para que el pulgar
  // nunca se salga del mando. Al soltar, desaparece.
  const joyEl = $('joy'), knob = $('joy-knob'), joyZone = $('joyzone');
  let joyId = null, joyBase = { x: 0, y: 0 };
  function joyPlace() {
    joyEl.style.left = joyBase.x + 'px'; joyEl.style.top = joyBase.y + 'px';
  }
  function joyMove(e) {
    const max = 40, dead = 5;
    let dx = e.clientX - joyBase.x, dy = e.clientY - joyBase.y;
    const m = Math.hypot(dx, dy);
    if (m > max) { // la base persigue al pulgar: flotante de verdad
      joyBase.x += dx - dx / m * max; joyBase.y += dy - dy / m * max;
      joyPlace(); dx = e.clientX - joyBase.x; dy = e.clientY - joyBase.y;
    }
    const mm = Math.hypot(dx, dy);
    if (mm < dead) { joy.x = 0; joy.y = 0; }
    else { joy.x = dx / max; joy.y = dy / max; }
    const half = joyEl.offsetWidth / 2 - 24;
    knob.style.left = (half + dx) + 'px'; knob.style.top = (half + dy) + 'px';
  }
  joyZone.addEventListener('pointerdown', e => {
    if (!started || paused || joyId !== null) return;
    e.preventDefault();
    joyId = e.pointerId;
    try { joyZone.setPointerCapture(joyId); } catch (err) {}
    joyBase = { x: e.clientX, y: e.clientY };
    joyPlace(); joyEl.classList.add('active');
    const hint = $('joy-hint'); if (hint) hint.classList.add('hidden');
    joyMove(e);
  });
  joyZone.addEventListener('pointermove', e => { if (e.pointerId === joyId) joyMove(e); });
  const joyEnd = e => {
    if (e && e.pointerId !== joyId) return;
    joyId = null; joy.x = joy.y = 0;
    joyEl.classList.remove('active');
    const half = joyEl.offsetWidth / 2 - 24;
    knob.style.left = half + 'px'; knob.style.top = half + 'px';
  };
  joyZone.addEventListener('pointerup', joyEnd);
  joyZone.addEventListener('pointercancel', joyEnd);
  document.querySelectorAll('#touchbtns button').forEach(btn => {
    const act = btn.dataset.act;
    btn.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (act === 'melee') meleePress();
      if (act === 'shoot') shoot(null);
      if (act === 'run') { touchRun = true; btn.classList.add('beat'); }
      if (act === 'light') toggleFlashlight();
    });
    const releaseBtn = () => { if (act === 'run') { touchRun = false; btn.classList.remove('beat'); } };
    btn.addEventListener('pointerup', releaseBtn);
    btn.addEventListener('pointercancel', releaseBtn);
    btn.addEventListener('pointerleave', releaseBtn);
  });
  if (isTouch) $('touch').classList.remove('hidden');
  function beginGame() {
    Sound.unlock(); syncSoundUI();
    enterFullscreen();
    $('cover').classList.add('hidden');
    $('hud').classList.remove('hidden'); $('hint').classList.remove('hidden');
    if (isTouch) $('touch').classList.remove('hidden');
    started = true; resize();
  }
  $('btn-play').onclick = () => {
    beginGame();
    if (!load()) startWorld(seed, false);
    updateHUD();
    const o = currentObjective();
    if (o) toast('🎯 ' + o.label, 4600);
  };
  try { if (localStorage.getItem(SAVE_KEY)) $('btn-play').textContent = '▶ Continuar siguiendo la luz'; } catch (e) {}
  $('btn-cover-help').onclick = () => { Sound.unlock(); showHelp(); };
  $('btn-fs').onclick = () => { Sound.unlock(); Sound.event('ui', {}); enterFullscreen(); };
  $('btn-sound').onclick = () => { Sound.toggleMute(); syncSoundUI();
    toast(Sound.isMuted() ? '🔇 Sonido silenciado' : '🔊 Sonido activado'); };
  $('vol').addEventListener('input', e => { Sound.unlock(); Sound.setVolume(e.target.value / 100); syncSoundUI(); });
  $('vol').addEventListener('pointerdown', e => e.stopPropagation());
  $('btn-map').onclick = () => { if (started) { Sound.event('ui', {}); showMap(); } };
  $('btn-inv').onclick = () => { if (started) { Sound.event('ui', {}); showInventory(); } };
  $('btn-help').onclick = () => { Sound.event('ui', {}); showHelp(); };
  $('btn-new').onclick = () => {
    const s = prompt('Semilla de la ciudad (vacío = aleatoria):', '');
    startWorld(s || 'ciudad-' + Math.floor(rnd() * 99999), false);
    beginGame(); hidePanel(); save();
  };
  syncSoundUI();
  startWorld(seed, false);
})();
