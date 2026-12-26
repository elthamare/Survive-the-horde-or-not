// «¡Que vienen!» fases 0 y 1: mapa por distritos + loseta lateral viva.
(function () {
  'use strict';
  const L = window.QueVienenLogic;
  const cv = document.getElementById('game'), ctx = cv.getContext('2d');
  const VW = 480, VH = 270; // resolución interna baja = pixelado deliberado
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
  function addItem(id, label) { S.inv[id] = (S.inv[id] || 0) + 1; toast('+' + label); }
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

  // ---------- Escena de acción por loseta ----------
  // Diorama lateral: plantas (niveles), contenedores, muebles rompibles, zombis.
  const SCENE_W = 960;
  let scene = null;
  const BUILDING = ['inicio','casa','piso','tienda','supermercado','farmacia','clinica','hospital','armeria','comisaria','ferreteria','taller','almacen','fabrica','oficina','hotel','restaurante','colegio','iglesia','gasolinera','cabana','faro','estacion'];
  function floorsFor(type) {
    if (['piso','hospital','hotel','oficina','estacion'].includes(type)) return 3;
    if (BUILDING.includes(type)) return 2;
    return 1;
  }
  function enterTile(x, y, from) {
    const t = tileAt(x, y); if (!t) return;
    S.px = x; S.py = y; S.visited[L.key(x, y)] = true;
    const rng = L.makeRng(S.seed + ':' + x + ',' + y);
    const st = S.tileState[L.key(x, y)] || (S.tileState[L.key(x, y)] = { looted: {}, broken: {}, dead: 0 });
    const floors = floorsFor(t.type);
    const floorY = f => 238 - f * 62;
    const containers = [], furniture = [], zombies = [];
    const nCont = BUILDING.includes(t.type) ? 4 + Math.floor(rng() * 4) : 2 + Math.floor(rng() * 3);
    for (let i = 0; i < nCont; i++) containers.push({ id: i, x: 70 + rng() * (SCENE_W - 140),
      floor: Math.floor(rng() * floors), looted: !!st.looted[i], kind: ['📦','🧺','🗄️','🧊'][Math.floor(rng() * 4)] });
    const nFur = BUILDING.includes(t.type) ? 3 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * 2);
    for (let i = 0; i < nFur; i++) furniture.push({ id: i, x: 60 + rng() * (SCENE_W - 120),
      floor: Math.floor(rng() * floors), broken: !!st.broken[i], kind: ['🪑','🛋️','🪵','🌳'][Math.floor(rng() * 4)] });
    const info = L.TILE_INFO[t.type];
    let nz = info.zombies[0] + Math.floor(rng() * (info.zombies[1] - info.zombies[0] + 1));
    nz = Math.max(0, nz - (st.dead || 0));
    if (t.type === 'inicio') nz = Math.max(0, 1 - (st.dead || 0)); // salida no trivial, pero justa
    for (let i = 0; i < nz; i++) zombies.push({ x: 140 + rng() * (SCENE_W - 280), floor: Math.floor(rng() * floors),
      hp: 3, state: 'wander', dir: rng() < .5 ? -1 : 1, t: rng() * 3, down: 0, atkCd: 0, hue: Math.floor(rng() * 360) });
    scene = { tile: t, floors, floorY, containers, furniture, zombies, camX: 0,
      player: { x: from === 'right' ? SCENE_W - 60 : from === 'left' ? 60 : 120, floor: 0, y: floorY(0), vy: 0,
        dir: 1, atkCd: 0, hurtCd: 0, crouch: false, walk: 0 },
      stairsX: [SCENE_W * 0.28, SCENE_W * 0.72], msg: '' };
    S.mode = 'action';
    updateHud();
  }
  function tileState() { return S.tileState[L.key(S.px, S.py)]; }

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
  const CELL = 26;
  function exploreOrigin() {
    return { ox: VW / 2 - (S.px + 0.5) * CELL, oy: VH / 2 - (S.py + 0.5) * CELL };
  }
  function exploreCellAt(mx, my) {
    const { ox, oy } = exploreOrigin();
    const x = Math.floor((mx - ox) / CELL), y = Math.floor((my - oy) / CELL);
    return tileAt(x, y) ? { x, y } : null;
  }

  // ---------- Acción: interactuar, combatir ----------
  function nearest(list, maxD) {
    const p = scene.player; let best = null, bd = maxD;
    for (const o of list) { if (o.floor !== p.floor) continue;
      const d = Math.abs(o.x - p.x); if (d < bd) { bd = d; best = o; } }
    return best;
  }
  function interact() {
    if (S.mode !== 'action' || !scene) return;
    const st = tileState();
    const c = nearest(scene.containers.filter(c => !c.looted), 34);
    if (c) {
      c.looted = true; st.looted[c.id] = true; S.noise = Math.max(S.noise, 0.3);
      const loot = L.lootFor(Math.random, L.TILE_INFO[scene.tile.type].loot);
      loot.forEach(([id, label]) => { S.inv[id] = (S.inv[id] || 0) + 1; });
      toast('Saqueas: ' + loot.map(l => l[1]).join(', '));
      save(); updateHud(); return;
    }
    const f = nearest(scene.furniture.filter(f => !f.broken), 34);
    if (f) {
      f.broken = true; st.broken[f.id] = true; S.noise = Math.max(S.noise, 0.7);
      if (!S.weapon) { S.weapon = 'palo'; toast('¡Rompiendo el mueble te haces un palo! 🏏 Ahora a por la cabeza.'); }
      else { S.inv.madera = (S.inv.madera || 0) + 1; toast('+🪵 Madera (y ruido: los zombis lo han oído)'); }
      save(); updateHud(); return;
    }
    toast('Nada que saquear o romper cerca. Acércate a 📦 o a un mueble y pulsa E.');
  }
  function jump() { const p = scene && scene.player; if (p && p.vy === 0) p.vy = -190; }
  function push() {
    if (S.mode !== 'action' || !scene) return;
    const p = scene.player;
    const z = nearest(scene.zombies.filter(z => z.hp > 0), 44);
    if (!z) { toast('Empujas el aire.'); return; }
    z.x += p.dir * 46; S.noise = Math.max(S.noise, 0.4);
    if (Math.random() < 0.45 && z.down <= 0) { z.down = 3.5; toast('¡Derribado! Remátalo ahora (85 % a la cabeza).'); }
    else toast('Lo apartas. ¡Corre o remata!');
  }
  function attack() {
    if (S.mode !== 'action' || !scene) return;
    const p = scene.player;
    if (p.atkCd > 0) return;
    p.atkCd = 0.45; S.noise = Math.max(S.noise, 0.7);
    const z = nearest(scene.zombies.filter(z => z.hp > 0), 52);
    if (!z) return;
    const down = z.down > 0;
    const hit = L.resolveHit(Math.random, { down, fuerza: S.attrs.fuerza, punteria: S.attrs.punteria,
      damage: S.weapon ? 2 : 1, knockChance: S.weapon ? 0.45 : 0.3 });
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
      if (b.dataset.exit === 'stay') { scene.player.x = L.clamp(scene.player.x, 30, SCENE_W - 30); return; }
      const [, dx, dy] = dirs[+b.dataset.exit];
      advance(10); enterTile(S.px + dx, S.py + dy, dx > 0 ? 'left' : dx < 0 ? 'right' : 'center'); save();
    });
  }

  // ---------- Actualización acción ----------
  let timeAcc = 0;
  function updateAction(dt) {
    const p = scene.player;
    timeAcc += dt; // 1 s real = 1 min de mundo (§3.2)
    if (timeAcc >= 1) { advance(Math.floor(timeAcc)); timeAcc %= 1; }
    let move = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0) + joy.x;
    move = L.clamp(move, -1, 1);
    const run = keys['shift'] || Math.abs(joy.x) > 0.85;
    p.crouch = !!(keys['c'] || keys['control'] || joy.y > 0.6);
    const speed = (run ? 168 : 104) * (p.crouch ? 0.45 : 1);
    if (Math.abs(move) > 0.12) {
      p.x += move * speed * dt; p.dir = move > 0 ? 1 : -1; p.walk += dt * (run ? 11 : 8);
      S.noise = Math.max(S.noise, run ? 0.5 : p.crouch ? 0 : 0.2);
    }
    // Escaleras: W/S o joystick vertical cerca de una escalera
    const nearStairs = scene.stairsX.some(sx => Math.abs(sx - p.x) < 26);
    const up = keys['w'] || keys['arrowup'] || joy.y < -0.6;
    const downK = keys['s'] || keys['arrowdown'] || joy.y > 0.6;
    if (nearStairs && scene.floors > 1) {
      if (up && p.floor < scene.floors - 1 && !p.stairCd) { p.floor++; p.stairCd = 0.45; }
      if (downK && p.floor > 0 && !p.stairCd && !p.crouch) { p.floor--; p.stairCd = 0.45; }
    }
    p.stairCd = Math.max(0, (p.stairCd || 0) - dt);
    // Gravedad/salto sobre la planta actual
    const groundY = scene.floorY(p.floor);
    p.vy += 520 * dt; p.y += p.vy * dt;
    if (p.y >= groundY) { p.y = groundY; p.vy = 0; }
    if (p.y < groundY - 60) p.y += (groundY - p.y) * dt * 3; // bajar de planta suave
    p.atkCd = Math.max(0, p.atkCd - dt); p.hurtCd = Math.max(0, p.hurtCd - dt);
    S.noise = Math.max(0, S.noise - dt * 0.25);
    // Bordes = salir a loseta adyacente
    if (p.x < 8 || p.x > SCENE_W - 8) { p.x = L.clamp(p.x, 8, SCENE_W - 8); if (!scene.exitOpen) { scene.exitOpen = true; exitPrompt(); } }
    else scene.exitOpen = false;
    // Zombis: deambular, oír, perseguir, atacar
    for (const z of scene.zombies) {
      if (z.hp <= 0) continue;
      z.atkCd = Math.max(0, z.atkCd - dt);
      if (z.down > 0) { z.down -= dt; continue; }
      const dist = Math.abs(p.x - z.x), sameFloor = z.floor === p.floor;
      const sees = sameFloor && dist < (isNight() ? 70 : 150) && !p.crouch;
      const hears = S.noise > 0.25 && dist < 260 * S.noise + 60;
      if (sees || hears) z.state = 'chase';
      else if (z.state === 'chase' && dist > 320) z.state = 'wander';
      if (z.state === 'chase') {
        if (z.floor !== p.floor) { // busca la escalera más cercana
          const sx = scene.stairsX.reduce((a, b) => Math.abs(b - z.x) < Math.abs(a - z.x) ? b : a);
          z.dir = sx > z.x ? 1 : -1; z.x += z.dir * 34 * dt;
          if (Math.abs(sx - z.x) < 14) z.floor += Math.sign(p.floor - z.floor);
        } else {
          z.dir = p.x > z.x ? 1 : -1;
          if (dist > 26) z.x += z.dir * 46 * dt;
          else if (z.atkCd <= 0 && p.hurtCd <= 0) {
            z.atkCd = 1.1; p.hurtCd = 0.8; S.health -= 9;
            toast('🧟 ¡Te muerde! Salud ' + Math.max(0, S.health) + '. Empuja (F) y corre.');
            if (S.health <= 0) return gameOver();
            updateHud();
          }
        }
      } else {
        z.t -= dt; if (z.t <= 0) { z.t = 2 + Math.random() * 3; z.dir = Math.random() < .5 ? -1 : 1; }
        z.x += z.dir * 16 * dt;
      }
      z.x = L.clamp(z.x, 24, SCENE_W - 24);
    }
    scene.camX = L.clamp(p.x - VW / 2, 0, SCENE_W - VW);
  }
  function gameOver() {
    showPanel('<h2>💀 Has muerto</h2><p>El personaje se acabó. En la 1.0 el mundo persistirá y despertarás como otro superviviente; en esta fase, nueva partida.</p>' +
      '<div class="row"><button id="again">Nueva partida</button></div>');
    $('again').onclick = () => { hidePanel(); localStorage.removeItem(SAVE_KEY); newGame(); };
  }

  // ---------- Dibujo ----------
  const DISTRICT_COLORS = { bosque:'#3f7d3a', costa:'#e8d28a', puerto:'#5b7d99', estacion:'#8a7d6b',
    industrial:'#9a7b5f', sanitario:'#bfe3dd', centro:'#c9a0b8', 'residencial-norte':'#a8c686', 'residencial-sur':'#d9b380' };
  function skyColors() {
    const h = S.minutes / 60;
    if (h < 6 || h >= 21) return ['#141b3d', '#2a2a55'];
    if (h < 8 || h >= 19) return ['#ff9d5c', '#ffd9a0'];
    return ['#7ec8e3', '#dff4ff'];
  }
  function drawExplore() {
    const { ox, oy } = exploreOrigin();
    ctx.fillStyle = isNight() ? '#10142e' : '#274b63'; ctx.fillRect(0, 0, VW, VH);
    for (const t of S.map.tiles) {
      const x = ox + t.x * CELL, y = oy + t.y * CELL;
      if (x < -CELL || y < -CELL || x > VW || y > VH) continue;
      const seen = S.visited[L.key(t.x, t.y)] || Math.abs(t.x - S.px) + Math.abs(t.y - S.py) <= 3 || t.landmark;
      ctx.fillStyle = t.type === 'mar' ? '#2e7fb8' : t.type === 'rio' ? '#4aa3d8' :
        t.type === 'puente' ? '#b08968' : DISTRICT_COLORS[t.district];
      ctx.globalAlpha = seen ? 1 : 0.45;
      ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
      ctx.globalAlpha = 1;
      if (seen && (t.landmark || t.type === 'puente')) {
        ctx.font = '13px serif'; ctx.textAlign = 'center';
        ctx.fillText(L.TILE_INFO[t.type].icon, x + CELL / 2, y + CELL / 2 + 5);
      }
      if (Math.abs(t.x - S.px) + Math.abs(t.y - S.py) === 1 && !L.TILE_INFO[t.type].blocked) {
        ctx.strokeStyle = 'rgba(255,210,63,.9)'; ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, CELL - 4, CELL - 4);
      }
    }
    // Jugador
    const px = ox + (S.px + .5) * CELL, py = oy + (S.py + .5) * CELL;
    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#191423'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, 8, 0, 7); ctx.fill(); ctx.stroke();
    ctx.font = '11px serif'; ctx.textAlign = 'center'; ctx.fillText('🧍', px, py + 4);
    const t = curTile();
    banner('🗺️ ' + (t.landmark || L.TILE_INFO[t.type].name) + ' · ' + t.district + ' — toca una loseta amarilla o entra con E');
  }
  function banner(text) {
    ctx.fillStyle = 'rgba(20,14,34,.82)'; ctx.fillRect(0, VH - 24, VW, 24);
    ctx.fillStyle = '#f4ead5'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(text, VW / 2, VH - 8);
  }
  function drawFigure(x, y, dir, walk, colors, scale, down) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * (scale || 1), scale || 1);
    if (down) ctx.rotate(-1.35);
    const leg = Math.sin(walk) * 5;
    ctx.fillStyle = colors.legs; ctx.fillRect(-5 + leg * .4, -14, 4, 14); ctx.fillRect(1 - leg * .4, -14, 4, 14);
    ctx.fillStyle = colors.body; ctx.fillRect(-6, -30, 12, 17);
    ctx.fillStyle = colors.skin; ctx.beginPath(); ctx.arc(1, -36, 6, 0, 7); ctx.fill();
    ctx.fillStyle = colors.body; ctx.fillRect(4, -28, 11, 4); // brazo hacia delante
    ctx.restore();
  }
  function drawAction() {
    const [top, bot] = skyColors();
    const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    const cam = scene.camX, t = scene.tile;
    // Fondo lejano: siluetas de la ciudad (parallax) — diorama 2.5D
    ctx.fillStyle = isNight() ? 'rgba(30,30,70,.8)' : 'rgba(90,110,150,.45)';
    for (let i = 0; i < 14; i++) {
      const bx = ((i * 137 - cam * 0.3) % (VW + 120) + VW + 120) % (VW + 120) - 60;
      const bh = 60 + (i * 53) % 90;
      ctx.fillRect(bx, 238 - bh, 52, bh);
    }
    ctx.fillStyle = isNight() ? '#f4ead5' : '#ffd23f';
    ctx.beginPath(); ctx.arc(430, 38, 15, 0, 7); ctx.fill();
    const indoor = BUILDING.includes(t.type);
    // Suelo / plantas
    for (let f = 0; f < scene.floors; f++) {
      const y = scene.floorY(f);
      ctx.fillStyle = indoor ? (f === 0 ? '#8a6a4a' : '#a07a52') : '#5da653';
      ctx.fillRect(0, y, VW, f === 0 ? VH - y : 8);
      if (indoor && f > 0) { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, y + 8, VW, 4); }
    }
    if (indoor) { // pared trasera con ventanas
      ctx.fillStyle = isNight() ? 'rgba(60,45,80,.55)' : 'rgba(240,220,190,.5)';
      ctx.fillRect(0, scene.floorY(scene.floors - 1) - 58, VW, scene.floors * 62);
      ctx.fillStyle = isNight() ? '#ffd98a' : '#bfe8ff';
      for (let i = 0; i < 8; i++) {
        const wx = ((i * 173 - cam * 0.85) % (VW + 80) + VW + 80) % (VW + 80) - 40;
        ctx.fillRect(wx, scene.floorY(scene.floors - 1) - 44, 26, 34);
      }
    }
    const sx = x => x - cam;
    // Escaleras
    if (scene.floors > 1) for (const stx of scene.stairsX) {
      ctx.fillStyle = '#6b4a2f';
      for (let f = 0; f < scene.floors - 1; f++)
        for (let s = 0; s < 6; s++) ctx.fillRect(sx(stx - 18 + s * 6), scene.floorY(f) - s * 10 - 4, 8, 4);
      ctx.font = '12px serif'; ctx.textAlign = 'center';
      ctx.fillText('🪜', sx(stx), scene.floorY(0) - 4);
    }
    ctx.font = '20px serif'; ctx.textAlign = 'center';
    for (const c of scene.containers) if (!c.looted)
      ctx.fillText(c.kind, sx(c.x), scene.floorY(c.floor) - 2);
    for (const f of scene.furniture)
      ctx.globalAlpha = f.broken ? 0.35 : 1, ctx.fillText(f.broken ? '🪵' : f.kind, sx(f.x), scene.floorY(f.floor) - 2), ctx.globalAlpha = 1;
    // Zombis
    for (const z of scene.zombies) {
      const y = scene.floorY(z.floor);
      if (z.hp <= 0) { ctx.globalAlpha = .55; drawFigure(sx(z.x), y, z.dir, 0, { legs:'#4a5d3a', body:'#6b7d4f', skin:'#a8c686' }, 1, true); ctx.globalAlpha = 1; continue; }
      drawFigure(sx(z.x), y, z.dir, performance.now() / 260 + z.x, { legs:'#4a5d3a', body:'hsl(' + z.hue + ',35%,42%)', skin:'#a8c686' }, 1, z.down > 0);
      if (z.state === 'chase' && z.down <= 0) { ctx.font = 'bold 13px system-ui'; ctx.fillStyle = '#ff5d5d'; ctx.fillText('!', sx(z.x), y - 50); }
      if (z.down > 0) { ctx.font = '11px system-ui'; ctx.fillStyle = '#ffd23f'; ctx.fillText('remata…', sx(z.x), y - 34); }
    }
    // Jugador
    const p = scene.player;
    drawFigure(sx(p.x), p.y, p.dir, p.walk, { legs:'#2b4a7d', body:'#e4572e', skin:'#f2c49b' }, 1, false);
    if (S.weapon) { ctx.save(); ctx.translate(sx(p.x) + p.dir * 13, p.y - 27); ctx.rotate(p.dir * (p.atkCd > 0.25 ? -1.1 : 0.5));
      ctx.fillStyle = '#8a5a2b'; ctx.fillRect(0, -2, 20, 4); ctx.restore(); }
    if (isNight()) { ctx.fillStyle = 'rgba(10,10,40,.34)'; ctx.fillRect(0, 0, VW, VH); }
    banner(L.TILE_INFO[t.type].icon + ' ' + (t.landmark || L.TILE_INFO[t.type].name) +
      ' · zombis vivos: ' + scene.zombies.filter(z => z.hp > 0).length + ' · sal por los bordes');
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
      : 'Acción: A/D moverse · Shift correr · C agacharse · Espacio saltar · E saquear/romper · J o clic atacar · F empujar · W/S escaleras · M mapa. Solo la cabeza mata: derriba y remata.';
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
    '<p>Rompe muebles para hacerte un palo, saquea, y recuerda: <b>solo la cabeza mata</b>. Derriba (empujar F o golpes al cuerpo) y remata. Huir por los bordes siempre es opción.</p>' +
    '<p>El cansancio sube con el tiempo: en fases siguientes obligará a volver a la base a dormir. La partida se guarda sola.</p>' +
    '<div class="row"><button onclick="document.getElementById(\'panel\').classList.add(\'hidden\')">A jugar</button></div>');

  // ---------- Bucle ----------
  let last = performance.now(), hudAcc = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (S.mode === 'action' && scene && $('panel').classList.contains('hidden')) updateAction(dt);
    ctx.imageSmoothingEnabled = false;
    if (S.mode === 'explore') drawExplore(); else drawAction();
    hudAcc += dt; if (hudAcc > 1) { hudAcc = 0; updateHud(); save(); }
    requestAnimationFrame(frame);
  }
  if (!load()) newGame('ciudad-1');
  else enterTile(S.px, S.py, 'center');
  updateHud();
  requestAnimationFrame(frame);
})();
