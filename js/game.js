// ¡Que vienen! 3.0 — interfaz vertical por turnos y zonas.
(function () {
  'use strict';
  const L = window.QueVienenLogic, Sound = window.QueVienenAudio;
  const SAVE_KEY = 'que-vienen-3-save';
  const $ = id => document.getElementById(id);
  let state = null, combat = null, particles = [], lastFrame = 0;

  // El guardado 2.0 se retira explícitamente: el mundo continuo ya no existe.
  try { localStorage.removeItem('que-vienen-2-save'); } catch (e) {}
  function save() { try { localStorage.setItem(SAVE_KEY, L.serialize(state)); } catch (e) {} }
  function load() {
    try { const raw = localStorage.getItem(SAVE_KEY); return raw ? L.deserialize(raw) : null; }
    catch (e) { return null; }
  }
  function newGame() {
    state = L.createGame('ciudad-' + Math.floor(Math.random() * 999999));
    save(); enterGame();
  }
  function enterGame() {
    $('cover').classList.add('hidden');
    ['hud','scene-wrap','message','actions','log'].forEach(id => $(id).classList.remove('hidden'));
    Sound.start();
    render(L.describeZone(state, state.player.zone));
    maybeCombat();
  }

  // ---------- escena pintada ----------
  const canvas = $('scene'), ctx = canvas.getContext('2d');
  const PALETTES = {
    calle:['#8a7a63','#5d4f3f','#3c3229'], plaza:['#97835f','#65543f','#40362b'], callejon:['#6d5f4e','#4a3f33','#2e2721'],
    cocina:['#a98d68','#7d6547','#4c3b2a'], salon:['#9c7d5c','#70563d','#453423'], dormitorio:['#8d7460','#63503e','#3b2f24'],
    bano:['#8fa3a0','#627471','#3d4a47'], tienda:['#a58a5f','#77603f','#4a3a27'], oficina:['#96907c','#6b6654','#423f33'],
    almacen:['#7d7264','#575043','#363026'], taller:['#7a6a58','#54483a','#332b22'], bar:['#96684e','#6d4a34','#422c1e'],
    clase:['#9a8a68','#706146','#463b29'], patio:['#8f9a6d','#64704a','#3e472e'], azotea:['#8d99a8','#5f6d7d','#39434f'],
    garaje:['#76706a','#524d47','#33302c'], trastero:['#857157','#5d4e3a','#3a3023'], despensa:['#a08a64','#75603f','#4a3a26'],
    entrada:['#97836a','#6d5a43','#443627'], escape:['#93a3ad','#667684','#3f4c57'],
  };
  function seededRand(str) { return L.rngFrom(str); }
  function brushStrokes(g, rnd, w, h, colors, count) {
    for (let i = 0; i < count; i++) {
      g.strokeStyle = colors[Math.floor(rnd() * colors.length)];
      g.globalAlpha = 0.05 + rnd() * 0.12;
      g.lineWidth = 2 + rnd() * 9;
      const x = rnd() * w, y = rnd() * h, len = 30 + rnd() * 130, ang = (rnd() - 0.5) * 0.7;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
    }
    g.globalAlpha = 1;
  }
  function drawFigure(g, x, y, scale, colors, opts) {
    opts = opts || {};
    const s = scale, bob = opts.bob || 0;
    // sombra suave direccional
    g.save();
    g.fillStyle = 'rgba(0,0,0,.38)';
    g.beginPath(); g.ellipse(x + 16 * s, y + 4 * s, 30 * s, 9 * s, -0.18, 0, Math.PI * 2); g.fill();
    g.filter = 'blur(3px)'; g.fill(); g.filter = 'none';
    // piernas y pies
    g.strokeStyle = colors.legs; g.lineWidth = 11 * s; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - 4 * s, y - 52 * s + bob); g.lineTo(x - 13 * s, y - 4 * s); g.stroke();
    g.beginPath(); g.moveTo(x + 5 * s, y - 52 * s + bob); g.lineTo(x + 15 * s, y - 4 * s); g.stroke();
    // torso con pinceladas
    g.fillStyle = colors.torso;
    g.beginPath();
    g.moveTo(x - 20 * s, y - 52 * s + bob); g.quadraticCurveTo(x - 24 * s, y - 104 * s + bob, x - 12 * s, y - 112 * s + bob);
    g.lineTo(x + 13 * s, y - 112 * s + bob); g.quadraticCurveTo(x + 24 * s, y - 100 * s + bob, x + 20 * s, y - 52 * s + bob);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2.5 * s; g.stroke();
    // brazos (el zombi los lleva caídos hacia delante)
    g.strokeStyle = colors.torso; g.lineWidth = 10 * s;
    const armY = opts.zombie ? y - 78 * s : y - 58 * s;
    g.beginPath(); g.moveTo(x - 16 * s, y - 104 * s + bob); g.lineTo(x - (opts.zombie ? 34 : 27) * s, armY + bob); g.stroke();
    g.beginPath(); g.moveTo(x + 16 * s, y - 104 * s + bob); g.lineTo(x + (opts.zombie ? 36 : 27) * s, armY + 4 * s + bob); g.stroke();
    // cabeza y pelo
    g.fillStyle = colors.skin;
    g.beginPath(); g.ellipse(x, y - 128 * s + bob, 15 * s, 18 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = colors.hair;
    g.beginPath(); g.ellipse(x, y - 140 * s + bob, 16 * s, 10 * s, 0, Math.PI, Math.PI * 2); g.fill();
    if (opts.zombie) {
      g.fillStyle = 'rgba(90,20,16,.75)';
      g.beginPath(); g.ellipse(x + 6 * s, y - 118 * s + bob, 5 * s, 7 * s, 0.4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e8e0c8';
      g.beginPath(); g.arc(x - 6 * s, y - 130 * s + bob, 2.4 * s, 0, Math.PI * 2); g.arc(x + 6 * s, y - 130 * s + bob, 2.4 * s, 0, Math.PI * 2); g.fill();
    }
    if (opts.label) {
      g.font = 'bold ' + Math.round(21 * s) + 'px Georgia'; g.textAlign = 'center';
      g.fillStyle = 'rgba(0,0,0,.55)';
      const w = g.measureText(opts.label).width + 16;
      g.beginPath(); g.roundRect(x - w / 2, y - 172 * s + bob, w, 27 * s, 8); g.fill();
      g.fillStyle = '#f2e7cf'; g.fillText(opts.label, x, y - 152 * s + bob);
    }
    g.restore();
  }
  function drawScene(now) {
    if (!state) return;
    const g = ctx, W = canvas.width, H = canvas.height;
    const zone = state.world.zones[state.player.zone];
    const day = L.daylight(state);
    const pal = PALETTES[zone.kind] || PALETTES.entrada;
    const rnd = seededRand(state.seed + zone.id);
    // fondo pintado
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, pal[0]); grad.addColorStop(0.62, pal[1]); grad.addColorStop(1, pal[2]);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    // siluetas según tipo de zona
    g.fillStyle = 'rgba(30,22,16,.5)';
    if (zone.outdoor) {
      for (let i = 0; i < 7; i++) { const bw = 70 + rnd() * 90, bh = 150 + rnd() * 210;
        g.fillRect(i * 108 - 20, 330 - bh, bw, bh);
        g.fillStyle = day < 0.35 ? 'rgba(242,193,78,.85)' : 'rgba(220,230,235,.5)';
        for (let wy = 0; wy < 4; wy++) for (let wx = 0; wx < 3; wx++)
          if (rnd() < 0.5) g.fillRect(i * 108 - 8 + wx * 24, 345 - bh + wy * 42, 13, 18);
        g.fillStyle = 'rgba(30,22,16,.5)';
      }
      g.fillStyle = 'rgba(38,34,32,.85)'; g.fillRect(0, 470, W, H - 470); // asfalto
      g.strokeStyle = 'rgba(233,223,201,.5)'; g.lineWidth = 5; g.setLineDash([36, 30]);
      g.beginPath(); g.moveTo(0, 545); g.lineTo(W, 545); g.stroke(); g.setLineDash([]);
      // reflejo de suelo mojado
      const refl = g.createLinearGradient(0, 470, 0, H);
      refl.addColorStop(0, 'rgba(190,210,225,' + (0.10 + day * 0.16) + ')'); refl.addColorStop(1, 'rgba(190,210,225,0)');
      g.fillStyle = refl; g.fillRect(0, 470, W, H - 470);
    } else {
      // ventana con luz radial y cristal con reflejo
      const winX = 470, winY = 70;
      g.fillStyle = day > 0.12 ? 'rgba(215,232,240,.92)' : 'rgba(24,32,52,.95)';
      g.fillRect(winX, winY, 170, 230);
      g.strokeStyle = 'rgba(35,25,18,.9)'; g.lineWidth = 10; g.strokeRect(winX, winY, 170, 230);
      g.beginPath(); g.moveTo(winX + 85, winY); g.lineTo(winX + 85, winY + 230); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.28)';
      g.beginPath(); g.moveTo(winX + 18, winY + 230); g.lineTo(winX + 96, winY); g.lineTo(winX + 140, winY); g.lineTo(winX + 62, winY + 230); g.closePath(); g.fill();
      const light = g.createRadialGradient(winX + 85, winY + 115, 30, winX + 85, winY + 115, 560);
      light.addColorStop(0, 'rgba(255,238,190,' + (0.10 + day * 0.34) + ')'); light.addColorStop(1, 'rgba(255,238,190,0)');
      g.fillStyle = light; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(52,38,26,.9)'; g.fillRect(0, 478, W, H - 478); // suelo
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3;
      for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * 96, 478); g.lineTo(i * 96 - 40, H); g.stroke(); }
    }
    brushStrokes(g, rnd, W, H, ['#ffffff', '#000000', pal[0], pal[2]], 90);
    // zonas vecinas desenfocadas en los bordes (blur)
    g.save();
    try { g.filter = 'blur(9px)'; } catch (e) {}
    g.fillStyle = 'rgba(20,14,10,.55)';
    g.fillRect(-30, 0, 64, H); g.fillRect(W - 34, 0, 64, H);
    g.restore();
    // muebles como piezas pintadas con icono de categoría si queda loot
    zone.furniture.forEach(function (f, i) {
      const fx = 78 + i * 150, fy = 500;
      g.fillStyle = f.searched ? 'rgba(70,56,42,.75)' : 'rgba(96,70,45,.95)';
      g.beginPath(); g.roundRect(fx - 52, fy - 86, 104, 86, 8); g.fill();
      g.strokeStyle = f.searched ? 'rgba(0,0,0,.3)' : '#f2c14e'; g.lineWidth = f.searched ? 2 : 3.5; g.stroke();
      g.font = '34px serif'; g.textAlign = 'center';
      g.fillText(f.searched ? '·' : '🔎', fx, fy - 38);
      g.font = 'bold 16px Georgia'; g.fillStyle = '#f2e7cf';
      g.fillText(f.name.length > 16 ? f.name.slice(0, 15) + '…' : f.name, fx, fy + 24);
    });
    if (zone.ground.length) {
      g.font = '30px serif'; g.textAlign = 'center';
      g.fillText(zone.ground.map(i => L.ITEMS[i].icon).join(' '), W / 2, 596);
    }
    // personajes
    const bob = Math.sin(now / 620) * 2.2;
    const people = L.npcsIn(state, zone.id);
    people.slice(0, 3).forEach(function (npc, i) {
      const r = seededRand(npc.id);
      drawFigure(g, 150 + i * 105, 472, 0.92,
        { torso: ['#7a5c8f','#4f7a6d','#a86a3c','#5c6f9e'][Math.floor(r() * 4)], legs: '#3a3f4a',
          skin: npc.infectedIn > 0 ? '#c9b18a' : '#e0b48f', hair: ['#2c2018','#5a3d22','#8a8a8a','#191919'][Math.floor(r() * 4)] },
        { label: npc.name + (npc.warned ? ' ✓' : ''), bob: npc.state === 'duerme' ? 0 : bob });
    });
    drawFigure(g, W / 2, 486, 1.08, { torso: '#b3402e', legs: '#2e3440', skin: '#e8bd96', hair: '#241a12' },
      { label: 'Tú', bob });
    const zs = L.zombiesIn(state, zone.id);
    zs.slice(0, 4).forEach(function (z, i) {
      drawFigure(g, W - 120 - i * 92, 478, 1.0,
        { torso: ['#5d6650','#6b5a4a','#4e5a66','#71624f'][z.variant % 4], legs: '#33302a', skin: '#a9b18c', hair: '#22201c' },
        { zombie: true, label: z.downed ? 'caído' : (z.was || 'zombi'), bob: Math.sin(now / 480 + i) * 3 });
      if (z.downed) { g.fillStyle = 'rgba(120,20,16,.5)'; g.beginPath(); g.ellipse(W - 120 - i * 92, 484, 52, 10, 0, 0, Math.PI * 2); g.fill(); }
    });
    // noche + linterna radial
    const dark = 0.62 * (1 - day) * (zone.outdoor ? 0.85 : 1);
    if (dark > 0.03) {
      g.fillStyle = 'rgba(8,10,24,' + dark + ')'; g.fillRect(0, 0, W, H);
      if (state.player.torchOn) {
        const tg = g.createRadialGradient(W / 2, 400, 40, W / 2, 400, 430);
        tg.addColorStop(0, 'rgba(255,230,170,.5)'); tg.addColorStop(1, 'rgba(255,230,170,0)');
        g.globalCompositeOperation = 'lighter'; g.fillStyle = tg; g.fillRect(0, 0, W, H);
        g.globalCompositeOperation = 'source-over';
      }
    }
    // partículas: polvo de día, lluvia si toca, motas en la luz
    if (particles.length < 70 && Math.random() < 0.6)
      particles.push({ x: Math.random() * W, y: -6, vx: (Math.random() - 0.5) * 14, vy: 22 + Math.random() * 42, r: 1 + Math.random() * 2.2 });
    const raining = zone.outdoor && (state.day % 3 === 1);
    particles = particles.filter(p => p.y < H + 8);
    particles.forEach(function (p) {
      p.x += p.vx / 60; p.y += p.vy / 60 * (raining ? 7 : 1);
      g.fillStyle = raining ? 'rgba(190,215,235,.65)' : 'rgba(255,244,210,.5)';
      if (raining) { g.strokeStyle = 'rgba(190,215,235,.55)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - 3, p.y + 17); g.stroke(); }
      else { g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill(); }
    });
    // viñeta de novela gráfica
    const vig = g.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.86);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.42)');
    g.fillStyle = vig; g.fillRect(0, 0, W, H);
  }
  function drawMinimap() {
    const c = $('minimap'), g = c.getContext('2d');
    const W = c.width, H = c.height, sx = W / 21, sy = H / 18, bw = sx * 3, bh = sy * 3;
    g.fillStyle = '#2a2019'; g.fillRect(0, 0, W, H);
    if (!state) return;
    const zones = Object.values(state.world.zones);
    // Red de calles en niebla: la silueta de la ciudad se lee siempre,
    // aunque no hayas pisado esa manzana.
    g.fillStyle = '#54432f';
    for (let by = 0; by < 6; by++) g.fillRect(0, by * bh + sy * 2 + 1, W, sy - 2);
    for (let bx = 0; bx < 7; bx++) g.fillRect(bx * bw + sx + 1, 0, sx - 2, H);
    // Manzanas: edificio en penumbra si no lo conoces, claro si has entrado.
    state.world.buildings.forEach(function (b) {
      const known = b.rooms.some(id => state.known[id]);
      g.fillStyle = known ? '#a98d68' : '#6e5a44';
      g.fillRect(b.x * bw + 2, b.y * bh + 2, bw - 4, sy * 2 - 3);
      if (!known) { g.fillStyle = 'rgba(12,9,7,.45)'; g.fillRect(b.x * bw + 2, b.y * bh + 2, bw - 4, sy * 2 - 3); }
      g.strokeStyle = 'rgba(20,14,10,.8)'; g.lineWidth = 1;
      g.strokeRect(b.x * bw + 2.5, b.y * bh + 2.5, bw - 5, sy * 2 - 4);
    });
    // Calles exploradas en claro sobre la red en niebla.
    zones.forEach(function (z) {
      if (!state.known[z.id]) return;
      if (z.kind === 'calle' || z.kind === 'plaza') {
        g.fillStyle = '#c9a86a';
        g.fillRect(Math.floor(z.x / 3) * bw + 1, z.y * sy + 1, bw - 2, sy - 2);
      }
    });
    // Zonas conocidas una a una: habitaciones, callejones, azoteas, escapes.
    zones.forEach(function (z) {
      if (!state.known[z.id] || z.kind === 'calle' || z.kind === 'plaza') return;
      g.fillStyle = z.escape ? '#f2c14e' : z.outdoor ? '#8f9a6d' : '#e9dfc9';
      g.fillRect(z.x * sx + 1, z.y * sy + 1, sx - 2, sy - 2);
    });
    // Salidas de tu zona, para orientarte sin revelar el resto.
    g.strokeStyle = 'rgba(242,193,78,.9)'; g.lineWidth = 1.6;
    L.neighbors(state.world, state.player.zone).forEach(function (link) {
      const z = state.world.zones[link.to];
      g.strokeRect(z.x * sx + 1.5, z.y * sy + 1.5, sx - 3, sy - 3);
    });
    const pz = state.world.zones[state.player.zone];
    g.fillStyle = 'rgba(179,64,46,.35)';
    g.beginPath(); g.arc(pz.x * sx + sx / 2, pz.y * sy + sy / 2, 9, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#b3402e';
    g.beginPath(); g.arc(pz.x * sx + sx / 2, pz.y * sy + sy / 2, 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
  }
  function loop(now) {
    if (now - lastFrame > 66) { lastFrame = now; drawScene(now); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ---------- render de estado y acciones ----------
  function bar(value, color) {
    return '<span class="bar"><i style="width:' + Math.max(0, Math.min(100, value)) + '%;background:' + color + '"></i></span>';
  }
  function render(message) {
    const p = state.player, zone = state.world.zones[p.zone];
    const alive = state.npcs.filter(n => n.alive).length;
    $('stats').innerHTML =
      '<b>Día ' + state.day + ' · ' + L.clock(state) + '</b> · turno ' + state.turn + '<br>' +
      '❤️ ' + Math.round(p.hp) + ' ' + bar(p.hp, '#b3402e') + ' 😴 ' + Math.round(p.fatigue) + ' ' + bar(p.fatigue, '#7a9cc4') + '<br>' +
      '😱 miedo ' + Math.round(p.fear) + ' · 🎒 ' + p.inventory.length + '/' + p.capacity +
      (p.weapon ? ' · ' + L.ITEMS[p.weapon].icon : '') + (p.torchOn ? ' · 🔦' : '') +
      '<br>🧑 vecinos vivos: ' + alive + '/' + state.npcs.length + ' · 🧟 ' + state.zombies.filter(z => !z.downed).length;
    $('zone-title').textContent = L.zoneLabel(state, p.zone);
    const danger = L.zombiesIn(state, p.zone).some(z => !z.downed);
    $('danger').classList.toggle('hidden', !danger);
    // El recuadro descriptivo muestra siempre la zona actual; un mensaje
    // puntual (combate, error) va delante, nunca sustituye a la descripción.
    const desc = L.describeZone(state, p.zone);
    $('message').textContent = message && desc.indexOf(message) === -1 ? message + ' ' + desc : desc;
    $('log').innerHTML = state.log.slice(-4).map(e =>
      '<div><b>Día ' + e.day + ' ' + e.clock + '</b> ' + escapeHtml(e.text) + '</div>').join('');
    $('log').scrollTop = $('log').scrollHeight;
    drawMinimap();
    Sound.ambience({ daylight: L.daylight(state), inside: !zone.outdoor,
      danger: danger ? 0 : nearestZombieDist() });
    buildActions(danger);
    save();
  }
  function nearestZombieDist() {
    const dist = L.bfs(state.world, state.player.zone).dist;
    let best = 99;
    state.zombies.forEach(z => { if (!z.downed && dist[z.zone] !== undefined) best = Math.min(best, dist[z.zone]); });
    return best;
  }
  function escapeHtml(s) { return s.replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c])); }
  function btn(label, sub, fn, cls) {
    const b = document.createElement('button');
    b.innerHTML = label + (sub ? '<small>' + sub + '</small>' : '');
    if (cls) b.className = cls;
    b.addEventListener('click', fn);
    return b;
  }
  function sectionLabel(text) {
    const d = document.createElement('div'); d.className = 'section'; d.textContent = text; return d;
  }
  function afterAction(result, sound) {
    if (sound) Sound.event(sound);
    if (result && result.ok === false) { render(result.error); return; }
    render();
    maybeCombat();
  }
  function buildActions(danger) {
    const box = $('actions'); box.innerHTML = '';
    const p = state.player, zone = state.world.zones[p.zone];
    const exits = L.neighbors(state.world, p.zone);
    box.appendChild(sectionLabel(danger ? '¡Huye a una zona adyacente!' : 'Salidas'));
    exits.forEach(function (link, i) {
      const dest = state.world.zones[link.to];
      const kindIcon = { puerta: '🚪', ventana: '🪟', calle: '🛣️', escalera: '🪜' }[link.edge.kind] || '➡️';
      const sub = link.edge.kind + (link.edge.barricade > 0 ? ' · barricada ' + link.edge.barricade : '') +
        (link.edge.closed > 0 ? ' · cerrada' : '') + ' · ' + (link.edge.kind === 'ventana' ? '2 turnos, ruido' : '1 turno');
      const zs = L.zombiesIn(state, link.to).filter(z => !z.downed).length;
      const b = btn(kindIcon + ' ' + (i + 1) + '. ' + L.zoneLabel(state, link.to) + (zs ? ' 🧟×' + zs : ''), sub, function () {
        afterAction(L.move(state, link.to, { flee: danger }), link.edge.kind === 'ventana' ? 'ventana' : dest.outdoor ? 'paso' : 'puerta');
      }, 'exit' + (danger ? ' primary' : ''));
      if (link.edge.barricade > 0) b.disabled = true;
      box.appendChild(b);
    });
    const downed = state.zombies.filter(z => z.downed && z.zone === p.zone);
    downed.forEach(z => box.appendChild(btn('🪓 Rematar al zombi caído', '1 turno', () =>
      afterAction(L.finishZombie(state, z.id), 'golpe'), 'wide primary')));
    if (!danger) {
      if (zone.furniture.some(f => !f.searched)) {
        box.appendChild(sectionLabel('Registrar (2 turnos)'));
        zone.furniture.forEach(function (f, i) {
          if (f.searched) return;
          box.appendChild(btn('🔎 ' + f.name, 'loot por categoría, escaso', () =>
            afterAction(L.searchFurniture(state, i), 'registrar')));
        });
      }
      if (zone.ground.length) {
        box.appendChild(sectionLabel('En el suelo'));
        [...new Set(zone.ground)].forEach(item => box.appendChild(
          btn(L.ITEMS[item].icon + ' Recoger ' + L.ITEMS[item].cat, 'se desvela al cogerlo', () =>
            afterAction(L.pickup(state, item), 'recoger'))));
      }
      const people = L.npcsIn(state, p.zone);
      if (people.length) {
        box.appendChild(sectionLabel('Gente aquí'));
        people.forEach(npc => box.appendChild(btn('💬 ' + npc.name, npc.job + ' · ' + npc.state + (npc.warned ? ' · avisado/a' : '') + (npc.infectedIn > 0 ? ' · ¡mordido/a!' : ''),
          () => talkPanel(npc))));
      }
      box.appendChild(sectionLabel('Defensa y descanso'));
      box.appendChild(btn('🪵 Barricar una salida', '6 turnos · madera (+clavos)', () => barricadePanel()));
      box.appendChild(btn('🚪 Cerrar una puerta', '1 turno · aguanta unos turnos', () => closePanel()));
      box.appendChild(btn('😴 Descansar', '12 turnos · baja cansancio y miedo', () => afterAction(L.rest(state, false), 'comer')));
      box.appendChild(btn('🛏️ Dormir', '72 turnos · 6 horas, si te dejan', () => afterAction(L.rest(state, true), 'amanecer')));
      box.appendChild(btn('🎒 Mochila', p.inventory.length + '/' + p.capacity + ' objetos', () => inventoryPanel()));
      if (p.inventory.includes('linterna'))
        box.appendChild(btn('🔦 Linterna ' + (p.torchOn ? 'apagar' : 'encender'), 'pilas: ' + p.battery, () =>
          afterAction(L.useItem(state, 'linterna'), 'linterna')));
      box.appendChild(btn('⏭️ Esperar un turno', '5 minutos', () => { L.advance(state, 1); afterAction({ ok: true }, 'paso'); }));
    }
  }

  // ---------- paneles ----------
  function showPanel(html) {
    const panel = $('panel');
    panel.innerHTML = '<div class="panel-card">' + html + '<div class="grid" style="margin-top:12px">' +
      '<button id="panel-close" class="wide" style="grid-column:1/-1">Cerrar</button></div></div>';
    panel.classList.remove('hidden');
    $('panel-close').addEventListener('click', hidePanel);
    panel.addEventListener('click', e => { if (e.target === panel) hidePanel(); });
    return panel;
  }
  function hidePanel() { $('panel').classList.add('hidden'); $('panel').innerHTML = ''; }
  function talkPanel(npc) {
    const panel = showPanel('<h2>💬 ' + escapeHtml(npc.name) + '</h2><p>' + escapeHtml(npc.job) + ' · ahora: ' +
      escapeHtml(npc.state) + (npc.warned ? ' · ya está avisado/a' : '') +
      (npc.infectedIn > 0 ? '<br><b>Está mordido/a.</b> En unas horas dejará de ser ' + escapeHtml(npc.name) + '.' : '') +
      '</p><div class="grid">' +
      '<button data-talk="warn">⚠️ Avisarle de los zombis<small>1 turno · puede no creerte</small></button>' +
      '<button data-talk="ask">🍞 Pedir comida/ayuda<small>1 turno</small></button>' +
      '<button data-talk="follow">🚶 Que te siga<small>un rato, si confía</small></button></div>');
    panel.querySelectorAll('[data-talk]').forEach(b => b.addEventListener('click', function () {
      hidePanel(); afterAction(L.talk(state, npc.id, b.dataset.talk), 'hablar');
    }));
  }
  function barricadePanel() {
    const exits = L.neighbors(state.world, state.player.zone).filter(l => l.edge.kind !== 'calle');
    const panel = showPanel('<h2>🪵 Barricar</h2><p>Necesitas tablones de madera; con clavos la barricada aguanta mucho más. El martilleo hace ruido y atrae zombis.</p><div class="grid">' +
      exits.map(l => '<button data-edge="' + l.edge.id + '">' + escapeHtml(L.zoneLabel(state, l.to)) +
        '<small>' + l.edge.kind + (l.edge.barricade ? ' · ya tiene ' + l.edge.barricade : '') + '</small></button>').join('') + '</div>');
    panel.querySelectorAll('[data-edge]').forEach(b => b.addEventListener('click', function () {
      hidePanel(); afterAction(L.barricade(state, b.dataset.edge), 'martillo');
    }));
  }
  function closePanel() {
    const exits = L.neighbors(state.world, state.player.zone).filter(l => l.edge.kind === 'puerta');
    const panel = showPanel('<h2>🚪 Cerrar puerta</h2><p>Aguanta unos turnos contra quien empuje.</p><div class="grid">' +
      exits.map(l => '<button data-edge="' + l.edge.id + '">' + escapeHtml(L.zoneLabel(state, l.to)) + '</button>').join('') + '</div>');
    panel.querySelectorAll('[data-edge]').forEach(b => b.addEventListener('click', function () {
      hidePanel(); afterAction(L.closeDoor(state, b.dataset.edge), 'puerta');
    }));
  }
  function inventoryPanel() {
    const p = state.player;
    const counts = {};
    p.inventory.forEach(i => { counts[i] = (counts[i] || 0) + 1; });
    const panel = showPanel('<h2>🎒 Mochila ' + p.inventory.length + '/' + p.capacity + '</h2>' +
      '<p>Salud ' + Math.round(p.hp) + ' · cansancio ' + Math.round(p.fatigue) + ' · miedo ' + Math.round(p.fear) +
      (p.weapon ? '<br>Arma en mano: ' + L.ITEMS[p.weapon].icon + ' ' + L.ITEMS[p.weapon].label : '') +
      (p.ammo ? ' · balas: ' + p.ammo : '') + (p.armor || p.evade ? '<br>Ropa: armadura ' + p.armor + ', evasión ' + Math.round(p.evade * 100) + '%' : '') +
      '</p><div class="grid">' +
      Object.keys(counts).map(item => '<button data-item="' + item + '">' + L.ITEMS[item].icon + ' ' +
        L.ITEMS[item].label + (counts[item] > 1 ? ' ×' + counts[item] : '') +
        '<small>' + L.ITEMS[item].cat + ' · usar (1 turno)</small></button>').join('') + '</div>');
    panel.querySelectorAll('[data-item]').forEach(b => b.addEventListener('click', function () {
      hidePanel();
      const def = L.ITEMS[b.dataset.item];
      afterAction(L.useItem(state, b.dataset.item), def.use === 'heal' ? 'curar' : def.use === 'eat' ? 'comer' : 'recoger');
    }));
  }
  function mapPanel() {
    showPanel('<h2>🗺️ Barrio</h2><p>Zonas que conoces. ⭐ escapes: helipuerto del hospital, puerto fluvial, estación y campo de fiestas. La huida final (pieza + especialista) llega en la fase siguiente; de momento son lugares que localizar y defender.</p>' +
      '<canvas id="bigmap" width="500" height="430" style="width:100%;background:#1d1611;border-radius:12px"></canvas>');
    const c = $('bigmap'), g = c.getContext('2d');
    const sx = c.width / 21, sy = c.height / 18;
    Object.values(state.world.zones).forEach(function (z) {
      const known = state.known[z.id];
      g.fillStyle = z.escape ? '#f2c14e' : known ? (z.outdoor ? '#6d5a43' : '#a98d68') : 'rgba(90,70,50,.25)';
      g.fillRect(z.x * sx + 1, z.y * sy + 1, sx - 2, sy - 2);
      if (z.escape) { g.font = '15px serif'; g.fillText('⭐', z.x * sx, z.y * sy + 14); }
    });
    const pz = state.world.zones[state.player.zone];
    g.fillStyle = '#b3402e'; g.beginPath(); g.arc(pz.x * sx + sx / 2, pz.y * sy + sy / 2, 8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke();
  }
  function helpPanel() {
    showPanel('<h2>Cómo sobrevivir</h2>' +
      '<p><b>Turnos:</b> cada acción avanza el reloj 5 minutos (registrar 2 turnos, barricar 6, dormir 72). Los vecinos hacen su vida y los zombis se mueven en cada turno.</p>' +
      '<p><b>Zonas:</b> te mueves entre habitaciones, calles y callejones por las salidas. Los edificios son de tipos que se repiten con el mismo plano y muebles: aprende dónde está la despensa de cada casa.</p>' +
      '<p><b>Día 0:</b> la infección arranca en un punto al azar y tú en otro. Avisa a la gente: si te creen, se encierran de noche y pelean mejor. Si los muerden, en unas horas se convierten.</p>' +
      '<p><b>Combate:</b> al entrar un zombi en tu zona, pulsa el botón que se pide cuando el anillo toque el círculo. Fallar sube el miedo, que estrecha la ventana. Huir a una zona adyacente baja el miedo.</p>' +
      '<p><b>Barricadas:</b> madera y clavos en puertas y ventanas. Los zombis las golpean turno a turno; se oye.</p>' +
      '<p><b>Ítems:</b> pocos y todos sirven: comida y bebida contra el cansancio, medicinas, armas, ropa como armadura/evasión, linterna y pilas, mochila.</p>' +
      '<p><b>Si mueres</b>, otro superviviente hereda la misma ciudad, con tu cadáver saqueable.</p>');
  }

  // ---------- combate por ritmo ----------
  function maybeCombat() {
    if (combat) return;
    const prompt = L.combatPrompt(state);
    if (!prompt) return;
    startCombat(prompt);
  }
  function startCombat(prompt) {
    combat = { prompt, started: performance.now(), raf: 0, done: false };
    $('combat').classList.remove('hidden');
    $('combat-title').textContent = prompt.count > 1 ? '🧟 ¡' + prompt.count + ' zombis se te echan encima!' : '🧟 ¡Un zombi se te echa encima!';
    $('combat-prompt').textContent = '¡' + prompt.action + '!';
    $('ring-icon').textContent = { atacar: '👊', esquivar: '💨', empujar: '🖐️' }[prompt.action];
    $('fearfill').style.width = state.player.fear + '%';
    Sound.groan(0, 0);
    const move = $('ring-move'), good = $('ring-good');
    const targetR = 34, startR = 92;
    good.setAttribute('r', targetR);
    function frame(now) {
      if (!combat || combat.done) return;
      const t = (now - combat.started) / prompt.ringMs;
      const r = startR - (startR - 12) * Math.min(t, 1);
      move.setAttribute('r', r);
      if (t >= 1) { resolveCombatUI(prompt.action, 'miss'); return; }
      combat.raf = requestAnimationFrame(frame);
    }
    combat.raf = requestAnimationFrame(frame);
  }
  function qualityNow() {
    const t = (performance.now() - combat.started) / combat.prompt.ringMs;
    const r = 92 - 80 * Math.min(t, 1);
    const err = Math.abs(r - 34) / 80; // fracción del recorrido
    if (err <= combat.prompt.window / 2) return 'perfect';
    if (err <= combat.prompt.window) return 'good';
    return 'miss';
  }
  function resolveCombatUI(chosen, forcedQuality) {
    if (!combat || combat.done) return;
    combat.done = true;
    cancelAnimationFrame(combat.raf);
    const quality = forcedQuality || qualityNow();
    const prompt = combat.prompt;
    combat = null;
    $('combat').classList.add('hidden');
    const result = L.resolveCombat(state, prompt, chosen, quality);
    Sound.event(result.died ? 'muerte' : !result.hit ? 'fallo'
      : prompt.action === 'atacar' ? (quality === 'perfect' ? 'perfecto' : 'golpe')
      : prompt.action === 'esquivar' ? 'esquiva' : 'empuje');
    if (quality === 'perfect' && result.hit) burstParticles();
    render(result.text);
    save();
    setTimeout(maybeCombat, 650);
  }
  function burstParticles() {
    for (let i = 0; i < 26; i++) particles.push({ x: 480 + Math.random() * 90, y: 330 + Math.random() * 60,
      vx: (Math.random() - 0.3) * 90, vy: 40 + Math.random() * 90, r: 2 + Math.random() * 3 });
  }
  document.querySelectorAll('[data-combat]').forEach(b =>
    b.addEventListener('click', () => resolveCombatUI(b.dataset.combat)));

  // ---------- controles ----------
  $('btn-play').addEventListener('click', function () {
    Sound.start();
    const saved = load();
    if (saved) { state = saved; enterGame(); } else newGame();
  });
  $('btn-new').addEventListener('click', function () { Sound.start(); newGame(); });
  $('btn-continue').addEventListener('click', function () {
    Sound.start(); const saved = load(); if (saved) { state = saved; enterGame(); }
  });
  if (load()) $('btn-continue').classList.remove('hidden');
  $('btn-cover-help').addEventListener('click', helpPanel);
  $('btn-help').addEventListener('click', helpPanel);
  $('btn-inv').addEventListener('click', inventoryPanel);
  $('btn-map').addEventListener('click', mapPanel);
  $('minimap').addEventListener('click', mapPanel);
  function syncSoundBtn() { $('btn-sound').textContent = Sound.isMuted() ? '🔇' : '🔊'; }
  $('btn-sound').addEventListener('click', function () { Sound.start(); Sound.setMuted(!Sound.isMuted()); syncSoundBtn(); });
  syncSoundBtn();
  document.addEventListener('keydown', function (e) {
    if (!state || !$('cover').classList.contains('hidden')) return;
    if (combat && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); resolveCombatUI(combat.prompt.action); return; }
    if (e.key >= '1' && e.key <= '9') {
      const exits = L.neighbors(state.world, state.player.zone);
      const link = exits[Number(e.key) - 1];
      if (link && link.edge.barricade <= 0)
        afterAction(L.move(state, link.to, { flee: L.zombiesIn(state, state.player.zone).some(z => !z.downed) }), 'puerta');
    } else if (e.key === 'i' || e.key === 'I') inventoryPanel();
    else if (e.key === 'm' || e.key === 'M') mapPanel();
    else if (e.key === 'n' || e.key === 'N') { Sound.setMuted(!Sound.isMuted()); syncSoundBtn(); }
    else if (e.key === 'Escape') hidePanel();
  });
  // gancho para verificación automática de la apertura
  window.__qv3 = { get state() { return state; }, logic: L, newGame, enterGame };
})();
