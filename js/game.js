// ¡Que vienen! 3.0 — interfaz vertical por turnos y zonas.
// Presentación (31 dic 2026, feedback de Ithmn): arriba manda el plano
// completo del escenario —la planta del edificio y la calle— con tres tonos
// de visibilidad (actual en claro, adyacentes parciales según puerta o
// ventana, resto a oscuras; lo visitado se recuerda atenuado) y te mueves
// tocando la habitación o salida destino en el propio plano. Las demás
// acciones siguen siendo botones abajo. Sin cambios de mecánicas.
(function () {
  'use strict';
  const L = window.QueVienenLogic, Sound = window.QueVienenAudio;
  const SAVE_KEY = 'que-vienen-3-save';
  const $ = id => document.getElementById(id);
  let state = null, combat = null, particles = [], lastFrame = 0;
  let planHits = [];            // rectángulos del plano en px CSS, para tocar
  let camera = { x: null, y: null }; // centro de cámara en unidades de plano

  // El guardado 2.0 se retira explícitamente: el mundo continuo ya no existe.
  try { localStorage.removeItem('que-vienen-2-save'); } catch (e) {}
  function save() { try { localStorage.setItem(SAVE_KEY, L.serialize(state)); } catch (e) {} }
  function load() {
    try { const raw = localStorage.getItem(SAVE_KEY); return raw ? L.deserialize(raw) : null; }
    catch (e) { return null; }
  }
  function newGame() {
    state = L.createGame('ciudad-' + Math.floor(Math.random() * 999999));
    camera = { x: null, y: null };
    save(); enterGame();
  }
  function enterGame() {
    $('cover').classList.add('hidden');
    ['hud','scene-wrap','message','actions','log'].forEach(id => $(id).classList.remove('hidden'));
    Sound.start();
    resizeCanvas();
    render(L.describeZone(state, state.player.zone));
    maybeCombat();
  }

  // ---------- plano del escenario ----------
  const canvas = $('scene'), ctx = canvas.getContext('2d');
  const PALETTES = {
    calle:['#6f6250','#55483a','#3c3229'], plaza:['#7d6c4e','#5d4f39','#40362b'], callejon:['#5d5041','#453a2f','#2e2721'],
    cocina:['#a98d68','#7d6547','#4c3b2a'], salon:['#9c7d5c','#70563d','#453423'], dormitorio:['#8d7460','#63503e','#3b2f24'],
    bano:['#8fa3a0','#627471','#3d4a47'], tienda:['#a58a5f','#77603f','#4a3a27'], oficina:['#96907c','#6b6654','#423f33'],
    almacen:['#7d7264','#575043','#363026'], taller:['#7a6a58','#54483a','#332b22'], bar:['#96684e','#6d4a34','#422c1e'],
    clase:['#9a8a68','#706146','#463b29'], patio:['#8f9a6d','#64704a','#3e472e'], azotea:['#8d99a8','#5f6d7d','#39434f'],
    garaje:['#76706a','#524d47','#33302c'], trastero:['#857157','#5d4e3a','#3a3023'], despensa:['#a08a64','#75603f','#4a3a26'],
    entrada:['#97836a','#6d5a43','#443627'], escape:['#93a3ad','#667684','#3f4c57'],
  };
  function seededRand(str) { return L.rngFrom(str); }
  function resizeCanvas() {
    const wrap = $('scene-wrap');
    const r = wrap.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    canvas._dpr = dpr; canvas._cssW = r.width; canvas._cssH = r.height;
  }
  window.addEventListener('resize', resizeCanvas);
  window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 120));

  function brushStrokes(g, rnd, x, y, w, h, colors, count) {
    for (let i = 0; i < count; i++) {
      g.strokeStyle = colors[Math.floor(rnd() * colors.length)];
      g.globalAlpha = 0.05 + rnd() * 0.10;
      g.lineWidth = 1.5 + rnd() * 5;
      const px = x + rnd() * w, py = y + rnd() * h, len = 14 + rnd() * 44, ang = (rnd() - 0.5) * 0.8;
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); g.stroke();
    }
    g.globalAlpha = 1;
  }
  // Figura cenital de novela gráfica: sombra suave direccional, hombros,
  // cabeza con pelo y brazos; el zombi los lleva hacia delante.
  function drawFigure(g, x, y, s, colors, opts) {
    opts = opts || {};
    g.save();
    if (opts.silhouette) {
      g.fillStyle = 'rgba(8,6,5,.82)';
      g.beginPath(); g.ellipse(x, y, 13 * s, 10 * s, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x, y - 3 * s, 8 * s, 0, Math.PI * 2); g.fill();
      if (opts.zombie) {
        g.fillStyle = 'rgba(255,70,50,.95)';
        g.beginPath(); g.arc(x - 3 * s, y - 4 * s, 1.6 * s, 0, Math.PI * 2);
        g.arc(x + 3 * s, y - 4 * s, 1.6 * s, 0, Math.PI * 2); g.fill();
      }
      g.restore(); return;
    }
    g.fillStyle = 'rgba(0,0,0,.34)';
    g.beginPath(); g.ellipse(x + 7 * s, y + 6 * s, 15 * s, 6 * s, -0.25, 0, Math.PI * 2); g.fill();
    try { g.filter = 'blur(2px)'; g.fill(); g.filter = 'none'; } catch (e) {}
    if (opts.zombie) {
      g.strokeStyle = colors.torso; g.lineWidth = 5 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 9 * s, y); g.lineTo(x - 17 * s, y - 13 * s); g.stroke();
      g.beginPath(); g.moveTo(x + 9 * s, y); g.lineTo(x + 17 * s, y - 12 * s); g.stroke();
    }
    g.fillStyle = colors.torso;
    g.beginPath(); g.ellipse(x, y, 14 * s, 10.5 * s, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 1.6 * s; g.stroke();
    g.fillStyle = colors.skin;
    g.beginPath(); g.arc(x, y - 3 * s, 8.2 * s, 0, Math.PI * 2); g.fill();
    g.fillStyle = colors.hair;
    g.beginPath(); g.arc(x, y - 4.6 * s, 8.2 * s, Math.PI * 0.95, Math.PI * 2.05); g.fill();
    if (opts.zombie) {
      g.fillStyle = 'rgba(90,20,16,.8)';
      g.beginPath(); g.ellipse(x + 4 * s, y + 2 * s, 3.4 * s, 2.4 * s, 0.4, 0, Math.PI * 2); g.fill();
    }
    if (opts.label) {
      g.font = 'bold ' + Math.max(10, Math.round(12.5 * s)) + 'px Georgia'; g.textAlign = 'center';
      const w = g.measureText(opts.label).width + 12;
      g.fillStyle = 'rgba(0,0,0,.55)';
      g.beginPath(); g.roundRect(x - w / 2, y - 30 * s, w, 17 * s, 6); g.fill();
      g.fillStyle = '#f2e7cf'; g.fillText(opts.label, x, y - 17.5 * s);
    }
    g.restore();
  }
  function drawZone(g, zone, r, vis, scale, now) {
    const pal = PALETTES[zone.kind] || PALETTES.entrada;
    const rnd = seededRand(state.seed + zone.id);
    const day = L.daylight(state);
    g.save();
    g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    if (vis.level === 'oculta') {
      // Totalmente a oscuras: solo la silueta del tejado/planta, sin nombre.
      g.fillStyle = '#171310'; g.fillRect(r.x, r.y, r.w, r.h);
      g.strokeStyle = 'rgba(233,223,201,.06)'; g.lineWidth = 5;
      for (let i = -2; i < 6; i++) {
        g.beginPath(); g.moveTo(r.x + i * 18, r.y + r.h); g.lineTo(r.x + i * 18 + r.h, r.y); g.stroke();
      }
      g.restore();
      g.strokeStyle = 'rgba(0,0,0,.85)'; g.lineWidth = 3; g.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      return;
    }
    // suelo pintado
    const grad = g.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    grad.addColorStop(0, pal[0]); grad.addColorStop(1, pal[1]);
    g.fillStyle = grad; g.fillRect(r.x, r.y, r.w, r.h);
    if (zone.kind === 'calle' || zone.kind === 'plaza' || zone.kind === 'callejon') {
      g.fillStyle = 'rgba(34,31,29,.55)'; g.fillRect(r.x, r.y + r.h * 0.22, r.w, r.h * 0.56);
      g.strokeStyle = 'rgba(233,223,201,.55)'; g.lineWidth = Math.max(2, scale * 0.06);
      g.setLineDash([scale * 0.32, scale * 0.26]);
      g.beginPath(); g.moveTo(r.x, r.y + r.h / 2); g.lineTo(r.x + r.w, r.y + r.h / 2); g.stroke();
      g.setLineDash([]);
      // reflejo de suelo mojado
      const refl = g.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      refl.addColorStop(0, 'rgba(190,210,225,' + (0.05 + day * 0.13) + ')');
      refl.addColorStop(1, 'rgba(190,210,225,0)');
      g.fillStyle = refl; g.fillRect(r.x, r.y, r.w, r.h);
      if (zone.kind === 'plaza') {
        g.strokeStyle = 'rgba(160,190,205,.8)'; g.lineWidth = 3;
        g.beginPath(); g.arc(r.x + r.w / 2, r.y + r.h / 2, scale * 0.3, 0, Math.PI * 2); g.stroke();
      }
    } else if (zone.outdoor) { // patio / azotea / escape
      brushStrokes(g, rnd, r.x, r.y, r.w, r.h, ['#ffffff', pal[2]], 10);
      if (zone.escape) {
        g.strokeStyle = 'rgba(242,193,78,.9)'; g.lineWidth = 3;
        g.beginPath(); g.arc(r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * 0.32, 0, Math.PI * 2); g.stroke();
        g.font = Math.round(scale * 0.42) + 'px serif'; g.textAlign = 'center';
        g.fillText('⭐', r.x + r.w / 2, r.y + r.h / 2 + scale * 0.15);
      }
    } else {
      // tarima / baldosas y ventana con luz radial en la zona actual
      g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 1.4;
      for (let i = 1; i < 4; i++) {
        g.beginPath(); g.moveTo(r.x + (r.w / 4) * i, r.y); g.lineTo(r.x + (r.w / 4) * i, r.y + r.h); g.stroke();
      }
      if (vis.level === 'actual' && day > 0.08) {
        const wx = r.x + r.w * 0.78, wy = r.y + 4;
        g.fillStyle = 'rgba(215,232,240,.9)'; g.fillRect(wx - scale * 0.22, wy, scale * 0.44, 5);
        const light = g.createRadialGradient(wx, wy, 6, wx, wy, scale * 2.4);
        light.addColorStop(0, 'rgba(255,238,190,' + (0.10 + day * 0.30) + ')');
        light.addColorStop(1, 'rgba(255,238,190,0)');
        g.fillStyle = light; g.fillRect(r.x, r.y, r.w, r.h);
        // reflejo diagonal del cristal
        g.fillStyle = 'rgba(255,255,255,.20)';
        g.beginPath(); g.moveTo(wx - scale * 0.2, wy + scale * 0.7); g.lineTo(wx + scale * 0.05, wy);
        g.lineTo(wx + scale * 0.22, wy); g.lineTo(wx - scale * 0.03, wy + scale * 0.7); g.closePath(); g.fill();
      }
    }
    brushStrokes(g, rnd, r.x, r.y, r.w, r.h, ['#ffffff', '#000000', pal[2]], 14);
    // muebles fijos de la planta: piezas contra la pared norte
    if (vis.level !== 'memoria' || true) {
      zone.furniture.slice(0, 4).forEach(function (f, i) {
        const fw = Math.min(scale * 0.62, (r.w - 12) / Math.max(1, Math.min(4, zone.furniture.length)) - 4);
        const fx = r.x + 6 + i * (fw + 4), fy = r.y + 5, fh = scale * 0.34;
        if (fx + fw > r.x + r.w - 4) return;
        g.fillStyle = f.searched ? 'rgba(70,56,42,.8)' : 'rgba(96,70,45,.96)';
        g.beginPath(); g.roundRect(fx, fy, fw, fh, 4); g.fill();
        g.strokeStyle = f.searched ? 'rgba(0,0,0,.35)' : 'rgba(242,193,78,.9)';
        g.lineWidth = f.searched ? 1.4 : 2.2; g.stroke();
        if (vis.level === 'actual' && !f.searched && scale >= 30) {
          g.font = Math.round(scale * 0.3) + 'px serif'; g.textAlign = 'center';
          g.fillText('🔎', fx + fw / 2, fy + fh * 0.78);
        }
      });
    }
    if (zone.ground.length && vis.level === 'actual') {
      g.font = Math.round(scale * 0.36) + 'px serif'; g.textAlign = 'center';
      g.fillText(zone.ground.map(i => L.ITEMS[i].icon).join(' '), r.x + r.w / 2, r.y + r.h - 6);
    }
    // actores: en claro en tu zona, siluetas en la adyacente, ninguno en memoria
    const cx = r.x + r.w / 2, cy = r.y + r.h * 0.58, fs = Math.max(0.62, scale / 52);
    const bob = Math.sin(now / 620) * 1.6;
    if (vis.level === 'actual' || (vis.level === 'adyacente' && vis.openness >= 0.4)) {
      const sil = vis.level !== 'actual';
      L.npcsIn(state, zone.id).slice(0, 3).forEach(function (npc, i) {
        const rr = seededRand(npc.id);
        drawFigure(g, cx - scale * 0.55 + i * scale * 0.5, cy - scale * 0.12, fs * 0.92,
          { torso: ['#7a5c8f','#4f7a6d','#a86a3c','#5c6f9e'][Math.floor(rr() * 4)],
            skin: npc.infectedIn > 0 ? '#c9b18a' : '#e0b48f',
            hair: ['#2c2018','#5a3d22','#8a8a8a','#191919'][Math.floor(rr() * 4)] },
          { silhouette: sil, label: sil ? null : npc.name + (npc.warned ? ' ✓' : ''),
            bob: npc.state === 'duerme' ? 0 : bob });
      });
      L.zombiesIn(state, zone.id).slice(0, 4).forEach(function (z, i) {
        drawFigure(g, cx + scale * 0.42 - i * scale * 0.42, cy + scale * 0.16, fs,
          { torso: ['#5d6650','#6b5a4a','#4e5a66','#71624f'][z.variant % 4], skin: '#a9b18c', hair: '#22201c' },
          { silhouette: sil, zombie: true, label: sil ? null : (z.downed ? 'caído' : (z.was || 'zombi')) });
        if (z.downed && !sil) {
          g.fillStyle = 'rgba(120,20,16,.5)';
          g.beginPath(); g.ellipse(cx + scale * 0.42 - i * scale * 0.42, cy + scale * 0.3, scale * 0.34, scale * 0.09, 0, 0, Math.PI * 2); g.fill();
        }
      });
    } else if (vis.level === 'adyacente') {
      // tras puerta cerrada o barricada solo se intuyen ojos en la penumbra
      L.zombiesIn(state, zone.id).filter(z => !z.downed).slice(0, 3).forEach(function (z, i) {
        drawFigure(g, cx + (i - 1) * scale * 0.4, cy, fs, {}, { silhouette: true, zombie: true });
      });
    }
    if (vis.level === 'actual') {
      drawFigure(g, cx, cy, fs * 1.08, { torso: '#b3402e', skin: '#e8bd96', hair: '#241a12' },
        { label: 'Tú', bob });
      g.strokeStyle = 'rgba(242,193,78,.85)'; g.lineWidth = 2.4;
      g.beginPath(); g.ellipse(cx, cy + scale * 0.24, scale * 0.3, scale * 0.11, 0, 0, Math.PI * 2); g.stroke();
    }
    // tono de visibilidad: adyacente parcial / memoria atenuada con blur suave
    if (vis.level === 'adyacente') {
      g.fillStyle = 'rgba(10,10,20,' + (0.82 - 0.52 * vis.openness).toFixed(3) + ')';
      g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = 'rgba(120,130,150,.10)'; g.fillRect(r.x, r.y, r.w, r.h);
    } else if (vis.level === 'memoria') {
      g.fillStyle = 'rgba(26,30,48,.60)'; g.fillRect(r.x, r.y, r.w, r.h);
      g.fillStyle = 'rgba(150,150,160,.12)'; g.fillRect(r.x, r.y, r.w, r.h);
    }
    // nombre de la zona (en memoria, atenuado; en oculta ya se salió arriba)
    if (scale >= 26) {
      const label = zone.name;
      g.font = 'bold ' + Math.max(10, Math.min(14, scale * 0.3)) + 'px Georgia'; g.textAlign = 'center';
      const tw = Math.min(r.w - 6, g.measureText(label).width + 12);
      g.fillStyle = vis.level === 'actual' ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.42)';
      g.beginPath(); g.roundRect(cx - tw / 2, r.y + r.h - Math.max(17, scale * 0.42), tw, Math.max(15, scale * 0.38), 6); g.fill();
      g.fillStyle = vis.level === 'actual' ? '#f7ecd2' : vis.level === 'adyacente' ? 'rgba(240,228,200,.92)' : 'rgba(205,205,215,.62)';
      g.fillText(label, cx, r.y + r.h - Math.max(17, scale * 0.42) + Math.max(12, scale * 0.3), r.w - 10);
    }
    g.restore();
    // muros
    g.strokeStyle = vis.level === 'actual' ? 'rgba(30,20,14,.95)' : 'rgba(16,12,9,.9)';
    g.lineWidth = vis.level === 'actual' ? 4 : 3;
    g.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
    if (vis.level === 'actual') {
      g.strokeStyle = 'rgba(242,193,78,.55)'; g.lineWidth = 1.8;
      g.strokeRect(r.x + 5, r.y + 5, r.w - 10, r.h - 10);
    }
  }
  function closestPoint(r, px, py) {
    return { x: Math.max(r.x, Math.min(r.x + r.w, px)), y: Math.max(r.y, Math.min(r.y + r.h, py)) };
  }
  function drawDoorMarker(g, a, b, edge, scale) {
    // marcador en el punto medio entre las dos zonas: puerta, ventana,
    // escalera o barricada, para que las salidas se lean en el dibujo
    const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const pa = closestPoint(a, bc.x, bc.y), pb = closestPoint(b, ac.x, ac.y);
    const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2;
    const gap = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    g.save();
    if (gap > 6) { // salida no pegada (entrada→calle, ventana al callejón…)
      g.strokeStyle = 'rgba(242,193,78,.5)'; g.lineWidth = 2.4; g.setLineDash([5, 5]);
      g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke(); g.setLineDash([]);
    }
    const s = Math.max(15, scale * 0.42);
    g.fillStyle = 'rgba(24,17,12,.88)';
    g.beginPath(); g.arc(mx, my, s * 0.62, 0, Math.PI * 2); g.fill();
    g.strokeStyle = edge.barricade > 0 ? '#b3402e' : 'rgba(242,193,78,.9)'; g.lineWidth = 2; g.stroke();
    g.font = Math.round(s * 0.82) + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(edge.barricade > 0 ? '🪵' : { puerta: '🚪', ventana: '🪟', escalera: '🪜' }[edge.kind] || '🚪', mx, my + 1);
    g.textBaseline = 'alphabetic';
    g.restore();
  }
  function drawPlan(now) {
    if (!state) return;
    if (!canvas._cssW) resizeCanvas();
    const g = ctx, W = canvas._cssW || 360, H = canvas._cssH || 360, dpr = canvas._dpr || 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const plan = L.planLayout(state.world);
    const pz = state.world.zones[state.player.zone];
    const pr = plan.rects[pz.id];
    // cámara: centrada en ti y, si estás dentro, en la planta completa
    let tx = pr.x + pr.w / 2, ty = pr.y + pr.h / 2;
    if (pz.buildingId) {
      const b = state.world.buildings.find(x => x.id === pz.buildingId);
      if (b) {
        const rs = b.rooms.map(id => plan.rects[id]);
        const bx = (Math.min.apply(null, rs.map(r => r.x)) + Math.max.apply(null, rs.map(r => r.x + r.w))) / 2;
        const by = (Math.min.apply(null, rs.map(r => r.y)) + Math.max.apply(null, rs.map(r => r.y + r.h))) / 2;
        tx = tx * 0.45 + bx * 0.55; ty = ty * 0.45 + by * 0.55;
      }
    }
    if (camera.x === null) { camera.x = tx; camera.y = ty; }
    camera.x += (tx - camera.x) * 0.16; camera.y += (ty - camera.y) * 0.16;
    const scale = Math.min(W / 9, H / 8.6);
    const viewW = W / scale, viewH = H / scale;
    const left = Math.max(-1.2, Math.min(plan.width + 1.2 - viewW, camera.x - viewW / 2));
    const top = Math.max(-1.2, Math.min(plan.height + 1.2 - viewH, camera.y - viewH / 2));
    const toPx = r => ({ x: (r.x - left) * scale, y: (r.y - top) * scale, w: r.w * scale, h: r.h * scale });
    // fondo: papel oscuro con la retícula de manzanas en penumbra
    g.fillStyle = '#211913'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(233,223,201,.05)'; g.lineWidth = 1;
    for (let x = Math.floor(left); x < left + viewW + 1; x++) {
      g.beginPath(); g.moveTo((x - left) * scale, 0); g.lineTo((x - left) * scale, H); g.stroke();
    }
    for (let y = Math.floor(top); y < top + viewH + 1; y++) {
      g.beginPath(); g.moveTo(0, (y - top) * scale); g.lineTo(W, (y - top) * scale); g.stroke();
    }
    const danger = L.zombiesIn(state, pz.id).some(z => !z.downed);
    const order = { oculta: 0, memoria: 1, adyacente: 2, actual: 3 };
    const visible = Object.values(state.world.zones)
      .map(z => ({ z, r: toPx(plan.rects[z.id]), vis: L.zoneVisibility(state, z.id) }))
      .filter(v => v.r.x + v.r.w > -8 && v.r.y + v.r.h > -8 && v.r.x < W + 8 && v.r.y < H + 8)
      .sort((a, b) => order[a.vis.level] - order[b.vis.level]);
    planHits = visible.map(v => ({ id: v.z.id, x: v.r.x, y: v.r.y, w: v.r.w, h: v.r.h, level: v.vis.level }));
    visible.forEach(v => drawZone(g, v.z, v.r, v.vis, scale, now));
    // nombre del edificio actual sobre su planta
    if (pz.buildingId) {
      const b = state.world.buildings.find(x => x.id === pz.buildingId);
      if (b) {
        const rs = b.rooms.map(id => toPx(plan.rects[id]));
        const bx = Math.min.apply(null, rs.map(r => r.x)), by = Math.min.apply(null, rs.map(r => r.y));
        g.font = 'bold 15px Georgia'; g.textAlign = 'left';
        const label = '🏠 ' + b.name;
        const tw = g.measureText(label).width + 16;
        g.fillStyle = 'rgba(0,0,0,.6)';
        g.beginPath(); g.roundRect(bx, Math.max(4, by - 26), tw, 22, 7); g.fill();
        g.fillStyle = '#f2c14e'; g.fillText(label, bx + 8, Math.max(4, by - 26) + 16);
      }
    }
    // puertas/ventanas entre zonas que se ven (no entre dos oscuras)
    const rectById = {};
    visible.forEach(v => { rectById[v.z.id] = v; });
    Object.values(state.world.edges).forEach(function (e) {
      if (e.kind === 'calle') return;
      const a = rectById[e.a], b = rectById[e.b];
      if (!a || !b) return;
      if (a.vis.level === 'oculta' && b.vis.level === 'oculta') return;
      if (a.vis.level === 'oculta' || b.vis.level === 'oculta') {
        if (a.vis.level !== 'actual' && b.vis.level !== 'actual' &&
            a.vis.level !== 'adyacente' && b.vis.level !== 'adyacente') return;
      }
      drawDoorMarker(g, a.r, b.r, e, scale);
    });
    // salidas alcanzables: contorno dorado pulsante, invita al toque
    const pulse = 0.55 + 0.4 * Math.sin(now / (danger ? 170 : 300));
    L.neighbors(state.world, pz.id).forEach(function (link) {
      const v = rectById[link.to];
      if (!v) return;
      const blocked = link.edge.barricade > 0;
      g.strokeStyle = blocked ? 'rgba(179,64,46,.9)'
        : 'rgba(242,193,78,' + pulse.toFixed(3) + ')';
      g.lineWidth = danger && !blocked ? 4.5 : 3.5;
      g.beginPath(); g.roundRect(v.r.x + 2, v.r.y + 2, v.r.w - 4, v.r.h - 4, 8); g.stroke();
      if (!blocked) { // flecha desde tu zona hacia la salida
        const from = toPx(pr);
        const fx = from.x + from.w / 2, fy = from.y + from.h / 2;
        const txp = v.r.x + v.r.w / 2, typ = v.r.y + v.r.h / 2;
        const ang = Math.atan2(typ - fy, txp - fx);
        const mx = fx + Math.cos(ang) * scale * 0.62, my = fy + Math.sin(ang) * scale * 0.62;
        g.fillStyle = 'rgba(242,193,78,' + pulse.toFixed(3) + ')';
        g.save(); g.translate(mx, my); g.rotate(ang);
        g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -6); g.lineTo(-6, 6); g.closePath(); g.fill();
        g.restore();
      }
    });
    // noche + luz radial (ventana/linterna) sobre el plano
    const day = L.daylight(state);
    const dark = 0.5 * (1 - day);
    if (dark > 0.03) {
      g.fillStyle = 'rgba(8,10,24,' + dark.toFixed(3) + ')'; g.fillRect(0, 0, W, H);
      const prPx = toPx(pr);
      const lx = prPx.x + prPx.w / 2, ly = prPx.y + prPx.h / 2;
      const rad = scale * (state.player.torchOn ? 4.2 : 2.1);
      const tg = g.createRadialGradient(lx, ly, 10, lx, ly, rad);
      tg.addColorStop(0, 'rgba(255,230,170,' + (state.player.torchOn ? 0.42 : 0.20) + ')');
      tg.addColorStop(1, 'rgba(255,230,170,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = tg; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
    }
    // partículas: polvo de día, lluvia en la calle si toca
    if (particles.length < 60 && Math.random() < 0.6)
      particles.push({ x: Math.random() * W, y: -6, vx: (Math.random() - 0.5) * 14, vy: 22 + Math.random() * 42, r: 1 + Math.random() * 2.2 });
    const raining = pz.outdoor && (state.day % 3 === 1);
    particles = particles.filter(p => p.y < H + 8);
    particles.forEach(function (p) {
      p.x += p.vx / 60; p.y += p.vy / 60 * (raining ? 7 : 1);
      if (raining) {
        g.strokeStyle = 'rgba(190,215,235,.55)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - 3, p.y + 17); g.stroke();
      } else {
        g.fillStyle = 'rgba(255,244,210,.45)';
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
      }
    });
    // viñeta de novela gráfica
    const vig = g.createRadialGradient(W / 2, H / 2, H * 0.44, W / 2, H / 2, H * 0.92);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.40)');
    g.fillStyle = vig; g.fillRect(0, 0, W, H);
  }
  function loop(now) {
    if (now - lastFrame > 66) { lastFrame = now; drawPlan(now); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Tocar la habitación o salida destino en el plano = moverse a ella.
  canvas.addEventListener('pointerdown', function (ev) {
    if (!state || combat) return;
    const r = canvas.getBoundingClientRect();
    const px = ev.clientX - r.left, py = ev.clientY - r.top;
    let hit = planHits.filter(h => px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h)
      .sort((a, b) => (a.level === 'adyacente' ? 0 : 1) - (b.level === 'adyacente' ? 0 : 1))[0];
    if (!hit) { // dedo gordo: la adyacente más cercana a menos de 16 px
      let bestD = 16;
      planHits.filter(h => h.level === 'adyacente').forEach(function (h) {
        const dx = Math.max(h.x - px, 0, px - (h.x + h.w));
        const dy = Math.max(h.y - py, 0, py - (h.y + h.h));
        const d = Math.hypot(dx, dy);
        if (d < bestD) { bestD = d; hit = h; }
      });
    }
    if (!hit || hit.id === state.player.zone) return;
    const link = L.neighbors(state.world, state.player.zone).find(n => n.to === hit.id);
    if (!link) {
      render('Esa zona no es adyacente. Toca una habitación o salida vecina, con el contorno dorado, para moverte paso a paso.');
      return;
    }
    if (link.edge.barricade > 0) {
      render('Hay una barricada cerrando el paso a ' + L.zoneLabel(state, hit.id) + ' (resistencia ' + link.edge.barricade + ').');
      Sound.event('martillo');
      return;
    }
    const danger = L.zombiesIn(state, state.player.zone).some(z => !z.downed);
    const dest = state.world.zones[hit.id];
    afterAction(L.move(state, hit.id, { flee: danger }),
      link.edge.kind === 'ventana' ? 'ventana' : dest.outdoor ? 'paso' : 'puerta');
  });


  // ---------- render de estado y acciones ----------
  function bar(value, color) {
    return '<span class="bar"><i style="width:' + Math.max(0, Math.min(100, value)) + '%;background:' + color + '"></i></span>';
  }
  function render(message) {
    const p = state.player, zone = state.world.zones[p.zone];
    const alive = state.npcs.filter(n => n.alive).length;
    $('stats').innerHTML =
      '<b>Día ' + state.day + ' · ' + L.clock(state) + '</b> · turno ' + state.turn +
      ' · ❤️ ' + Math.round(p.hp) + ' ' + bar(p.hp, '#b3402e') +
      ' 😴 ' + Math.round(p.fatigue) + ' ' + bar(p.fatigue, '#7a9cc4') + '<br>' +
      '😱 miedo ' + Math.round(p.fear) + ' · 🎒 ' + p.inventory.length + '/' + p.capacity +
      (p.weapon ? ' · ' + L.ITEMS[p.weapon].icon : '') + (p.torchOn ? ' · 🔦' : '') +
      ' · 🧑 ' + alive + '/' + state.npcs.length + ' · 🧟 ' + state.zombies.filter(z => !z.downed).length;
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
    // Moverse es tocar la habitación/salida en el plano, no una lista.
    box.appendChild(sectionLabel(danger
      ? '¡Huye! Toca una habitación o salida con contorno dorado en el plano'
      : 'Toca una habitación vecina en el plano para moverte'));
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
    showPanel('<h2>🗺️ Barrio</h2><p>El plano completo de la ciudad con los mismos tonos: en claro donde estás, parcial lo adyacente, atenuado lo que recuerdas y a oscuras lo que nunca has pisado. ⭐ escapes: helipuerto del hospital, puerto fluvial, estación y campo de fiestas. La huida final (pieza + especialista) llega en la fase siguiente.</p>' +
      '<canvas id="bigmap" width="560" height="600" style="width:100%;background:#1d1611;border-radius:12px"></canvas>');
    const c = $('bigmap'), g = c.getContext('2d');
    const plan = L.planLayout(state.world);
    const sx = c.width / plan.width, sy = c.height / plan.height;
    Object.values(state.world.zones).forEach(function (z) {
      const r = plan.rects[z.id], vis = L.zoneVisibility(state, z.id);
      g.fillStyle = z.escape ? '#f2c14e'
        : vis.level === 'actual' ? '#f7ecd2'
        : vis.level === 'adyacente' ? '#c9a86a'
        : vis.level === 'memoria' ? 'rgba(150,140,160,.55)'
        : 'rgba(90,70,50,.28)';
      g.fillRect(r.x * sx + 0.5, r.y * sy + 0.5, r.w * sx - 1, r.h * sy - 1);
      if (z.escape) { g.font = '15px serif'; g.fillText('⭐', r.x * sx, r.y * sy + 15); }
    });
    const pr = plan.rects[state.player.zone];
    g.fillStyle = '#b3402e';
    g.beginPath(); g.arc((pr.x + pr.w / 2) * sx, (pr.y + pr.h / 2) * sy, 8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke();
  }
  function helpPanel() {
    showPanel('<h2>Cómo sobrevivir</h2>' +
      '<p><b>El plano:</b> arriba ves el escenario completo, la planta del edificio y la calle. Tu zona está en claro; las adyacentes se ven a medias según la puerta esté abierta, cerrada o barricada, o haya ventana; el resto está a oscuras, y lo que ya has pisado se recuerda atenuado, sin gente en directo.</p>' +
      '<p><b>Moverse:</b> toca la habitación o salida destino en el plano (contorno dorado pulsante). No hay lista de salidas. En PC también valen las teclas 1-9.</p>' +
      '<p><b>Turnos:</b> cada acción avanza el reloj 5 minutos (registrar 2 turnos, barricar 6, dormir 72). Los vecinos hacen su vida y los zombis se mueven en cada turno.</p>' +
      '<p><b>Zonas:</b> habitaciones, calles y callejones unidos por puertas y ventanas. Los edificios son de tipos que se repiten con el mismo plano y muebles: aprende dónde está la despensa de cada casa.</p>' +
      '<p><b>Día 0:</b> la infección arranca en un punto al azar y tú en otro. Avisa a la gente: si te creen, se encierran de noche y pelean mejor. Si los muerden, en unas horas se convierten.</p>' +
      '<p><b>Combate:</b> al entrar un zombi en tu zona, pulsa el botón que se pide cuando el anillo toque el círculo. Fallar sube el miedo, que estrecha la ventana. Huir tocando una zona adyacente baja el miedo.</p>' +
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
    const move = $('ring-move');
    const startR = 92;
    $('ring-good').setAttribute('r', 34);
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
    const W = canvas._cssW || 360, H = canvas._cssH || 360;
    for (let i = 0; i < 26; i++) particles.push({ x: W * 0.55 + Math.random() * 90, y: H * 0.4 + Math.random() * 60,
      vx: (Math.random() - 0.3) * 90, vy: 40 + Math.random() * 90, r: 2 + Math.random() * 3 });
  }
  document.querySelectorAll('[data-combat]').forEach(b =>
    b.addEventListener('click', () => resolveCombatUI(b.dataset.combat)));

  // ---------- controles ----------
  $('btn-play').addEventListener('click', function () {
    Sound.start();
    const saved = load();
    if (saved) { state = saved; camera = { x: null, y: null }; enterGame(); } else newGame();
  });
  $('btn-new').addEventListener('click', function () { Sound.start(); newGame(); });
  $('btn-continue').addEventListener('click', function () {
    Sound.start(); const saved = load();
    if (saved) { state = saved; camera = { x: null, y: null }; enterGame(); }
  });
  if (load()) $('btn-continue').classList.remove('hidden');
  $('btn-cover-help').addEventListener('click', helpPanel);
  $('btn-help').addEventListener('click', helpPanel);
  $('btn-inv').addEventListener('click', inventoryPanel);
  $('btn-map').addEventListener('click', mapPanel);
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
  window.__qv3 = { get state() { return state; }, logic: L, newGame, enterGame,
    get planHits() { return planHits; } };
})();
