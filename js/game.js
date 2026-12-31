// ¡Que vienen! 3.0 — interfaz vertical por turnos y zonas.
// Presentación (31 dic 2026, feedback de Ithmn): arriba manda el plano
// completo del escenario —la planta del edificio y la calle— con tres tonos
// de visibilidad (actual en claro, adyacentes parciales según puerta o
// ventana, resto a oscuras; lo visitado se recuerda atenuado) y te mueves
// tocando la habitación o salida destino en el propio plano. Las demás
// acciones siguen siendo botones abajo. Sin cambios de mecánicas.
(function () {
  'use strict';
  const L = window.QueVienenLogic, P = window.QueVienenPlan, Sound = window.QueVienenAudio;
  const SAVE_KEY = 'que-vienen-3-save';
  const $ = id => document.getElementById(id);
  let state = null, combat = null, particles = [], lastFrame = 0;
  let lastLayout = null;        // último layout del plano (px CSS), para tocar
  let panels = P.createPanels(); // texto de zona y log: grande/compacto
  let animations = [];           // desplazamientos gráficos entre estancias
  let effects = [];              // iconos flotantes de acción sobre el plano
  let actorSnapshot = null;      // dónde estaba cada actor antes de la acción
  let lastNotice = null;         // aviso puntual (error/combate) sobre la descripción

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
    panels = P.createPanels(); animations = []; effects = []; actorSnapshot = null;
    Sound.start();
    resizeCanvas();
    render(); // al entrar, el texto de la sala sale grande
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
  // El canvas se sincroniza con su tamaño CSS real en cada frame y en
  // cada toque. Antes solo se medía al entrar: al rellenarse mensaje y
  // acciones la escena se encogía, el dibujo se estiraba y los
  // rectángulos de toque quedaban desalineados con lo que se veía
  // («Esa zona no es adyacente» al tocar la habitación dorada).
  function resizeCanvas() {
    const wrap = $('scene-wrap');
    const r = wrap.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas._cssW === r.width && canvas._cssH === r.height && canvas._dpr === dpr)
      return true;
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    canvas._dpr = dpr; canvas._cssW = r.width; canvas._cssH = r.height;
    return true;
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
  const SHORT_LABELS = {
    'Dormitorio principal': 'Dormitorio', 'Dormitorio niño': 'Dorm. niño',
    'Dormitorio invitados': 'Dorm. invitados', 'Salón-cocina': 'Salón-cocina',
    'Cocina-comedor': 'Cocina', 'Pasillo de alimentación': 'Alimentación',
    'Pasillo de bebidas': 'Bebidas', 'Pasillo de herramientas': 'Herramientas',
    'Zona de ropa': 'Ropa', 'Zona de calzado': 'Calzado', 'Zona de hogar': 'Hogar',
    'Sala de trabajo': 'Trabajo', 'Sala de reuniones': 'Reuniones',
    'Sala de espera': 'Espera', 'Sala abierta': 'Sala abierta',
    'Almacén de piezas': 'Piezas', 'Almacén de carteles': 'Carteles',
    'Foso y elevadores': 'Foso', 'Taller de maquetas': 'Maquetas',
    'Farmacia interna': 'Farmacia', 'Callejón trasero': 'Callejón',
    'Patio interior': 'Patio', 'Placita de la fuente': 'Placita',
  };
  function shortLabel(zone) {
    if (SHORT_LABELS[zone.name]) return SHORT_LABELS[zone.name];
    if (zone.kind === 'calle') return zone.name.replace(/^Calle \d+ · tramo \d+$/, 'Calle');
    if (zone.kind === 'azotea' && zone.name.indexOf('Azotea de ') === 0) return 'Azotea';
    return zone.name;
  }
  // Etiqueta de zona legible: hasta dos líneas, abreviada con criterio,
  // en una pastilla al pie de la celda que no se sale de ella.
  function drawZoneLabel(g, zone, r, vis) {
    const tone = P.toneFor(vis);
    if (!tone.label) return;
    const label = shortLabel(zone);
    g.save();
    if (r.w < 52 && r.h > r.w * 1.6) { // callejón: rótulo vertical
      g.translate(r.x + r.w / 2, r.y + r.h / 2); g.rotate(-Math.PI / 2);
      g.font = 'bold 11px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tw = Math.min(r.h - 10, g.measureText(label).width + 14);
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.beginPath(); g.roundRect(-tw / 2, -9, tw, 18, 6); g.fill();
      g.fillStyle = 'rgba(247,236,210,' + tone.label + ')';
      g.fillText(label, 0, 1, tw - 8);
      g.restore(); return;
    }
    let fontSize = r.w >= 120 ? 13 : 11.5;
    g.font = 'bold ' + fontSize + 'px Georgia';
    const maxW = r.w - 14;
    let lines = [label];
    if (g.measureText(label).width > maxW) {
      const words = label.split(' ');
      lines = ['', ''];
      words.forEach(w => {
        const i = lines[0] && g.measureText(lines[0] + ' ' + w).width > maxW ? 1 : 0;
        lines[i] = lines[i] ? lines[i] + ' ' + w : w;
      });
      lines = lines.filter(Boolean);
      if (lines.some(l => g.measureText(l).width > maxW)) {
        fontSize = 10.5; g.font = 'bold ' + fontSize + 'px Georgia';
      }
    }
    const lineH = fontSize + 2.5;
    const tw = Math.min(r.w - 6, Math.max.apply(null, lines.map(l => g.measureText(l).width)) + 14);
    const th = lines.length * lineH + 5;
    const tx = r.x + (r.w - tw) / 2, ty = r.y + r.h - th - 3;
    g.fillStyle = vis.level === 'actual' ? 'rgba(0,0,0,.58)' : 'rgba(0,0,0,.46)';
    g.beginPath(); g.roundRect(tx, ty, tw, th, 6); g.fill();
    g.fillStyle = 'rgba(247,236,210,' + tone.label + ')';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, r.x + r.w / 2, ty + th / 2 + (i - (lines.length - 1) / 2) * lineH + 0.5, tw - 8));
    g.restore();
  }
  function npcColors(npc) {
    const rr = seededRand(npc.id);
    return { torso: ['#7a5c8f','#4f7a6d','#a86a3c','#5c6f9e'][Math.floor(rr() * 4)],
      skin: npc.infectedIn > 0 ? '#c9b18a' : '#e0b48f',
      hair: ['#2c2018','#5a3d22','#8a8a8a','#191919'][Math.floor(rr() * 4)] };
  }
  function zombieColors(z) {
    return { torso: ['#5d6650','#6b5a4a','#4e5a66','#71624f'][z.variant % 4],
      skin: '#a9b18c', hair: '#22201c' };
  }
  // Punto de un actor dentro de su zona: vecinos arriba, zombis abajo,
  // repartidos sin tapar la etiqueta del pie de la celda.
  function actorPoint(r, kind, index, count, scale) {
    const cx = r.x + r.w / 2, cy = r.y + r.h * 0.52;
    const spread = Math.min(scale * 0.44, Math.max(0, (r.w - 44) / Math.max(1, count)));
    const x = Math.max(r.x + 17, Math.min(r.x + r.w - 17, cx + (index - (count - 1) / 2) * spread));
    const y = cy + (kind === 'zombie' ? scale * 0.13 : kind === 'npc' ? -scale * 0.13 : 0);
    return { x, y: Math.max(r.y + 20, Math.min(r.y + r.h - 26, y)) };
  }
  function animatingIds() { return new Set(animations.map(a => a.id)); }
  function drawZone(g, zone, r, vis, scale, now) {
    const pal = PALETTES[zone.kind] || PALETTES.entrada;
    const rnd = seededRand(state.seed + zone.id);
    const day = L.daylight(state);
    const tone = P.toneFor(vis);
    g.save();
    g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    if (vis.level === 'oculta') {
      // Totalmente a oscuras: solo la silueta de la planta, sin nombre.
      g.fillStyle = '#14100d'; g.fillRect(r.x, r.y, r.w, r.h);
      g.strokeStyle = 'rgba(233,223,201,.05)'; g.lineWidth = 5;
      for (let i = -2; i < 6; i++) {
        g.beginPath(); g.moveTo(r.x + i * 18, r.y + r.h); g.lineTo(r.x + i * 18 + r.h, r.y); g.stroke();
      }
      g.restore();
      g.strokeStyle = 'rgba(0,0,0,.9)'; g.lineWidth = 3; g.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      return;
    }
    // suelo pintado
    const grad = g.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
    grad.addColorStop(0, pal[0]); grad.addColorStop(1, pal[1]);
    g.fillStyle = grad; g.fillRect(r.x, r.y, r.w, r.h);
    if (zone.kind === 'calle' || zone.kind === 'plaza' || zone.kind === 'callejon' || r.exit) {
      g.fillStyle = 'rgba(34,31,29,.6)';
      if (r.w >= r.h) g.fillRect(r.x, r.y + r.h * 0.2, r.w, r.h * 0.6);
      else g.fillRect(r.x + r.w * 0.2, r.y, r.w * 0.6, r.h);
      g.strokeStyle = 'rgba(233,223,201,.5)'; g.lineWidth = Math.max(2, scale * 0.05);
      g.setLineDash([scale * 0.3, scale * 0.24]);
      g.beginPath();
      if (r.w >= r.h) { g.moveTo(r.x, r.y + r.h / 2); g.lineTo(r.x + r.w, r.y + r.h / 2); }
      else { g.moveTo(r.x + r.w / 2, r.y); g.lineTo(r.x + r.w / 2, r.y + r.h); }
      g.stroke(); g.setLineDash([]);
      // reflejo de suelo mojado, solo dentro de esta zona
      const refl = g.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      refl.addColorStop(0, 'rgba(190,210,225,' + (0.04 + day * 0.1) + ')');
      refl.addColorStop(1, 'rgba(190,210,225,0)');
      g.fillStyle = refl; g.fillRect(r.x, r.y, r.w, r.h);
      if (zone.kind === 'plaza') {
        g.strokeStyle = 'rgba(160,190,205,.8)'; g.lineWidth = 3;
        g.beginPath(); g.arc(r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * 0.3, 0, Math.PI * 2); g.stroke();
      }
    } else if (zone.outdoor) { // patio / azotea / escape
      brushStrokes(g, rnd, r.x, r.y, r.w, r.h, ['#ffffff', pal[2]], 10);
      if (zone.escape) {
        g.strokeStyle = 'rgba(242,193,78,.9)'; g.lineWidth = 3;
        g.beginPath(); g.ellipse(r.x + r.w / 2, r.y + r.h / 2,
          Math.min(r.w * 0.4, scale * 0.55), Math.min(r.h * 0.36, scale * 0.3), 0, 0, Math.PI * 2); g.stroke();
        g.font = Math.round(Math.min(scale * 0.4, r.h * 0.55)) + 'px serif'; g.textAlign = 'center';
        g.fillText('⭐', r.x + r.w / 2, r.y + r.h / 2 + scale * 0.13);
      }
    } else {
      g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1.4;
      for (let i = 1; i < 4; i++) {
        g.beginPath(); g.moveTo(r.x + (r.w / 4) * i, r.y); g.lineTo(r.x + (r.w / 4) * i, r.y + r.h); g.stroke();
      }
      if (vis.level === 'actual' && day > 0.08) {
        // ventana y su luz radial, recortadas a tu zona: no aclaran vecinas
        const wx = r.x + r.w * 0.8, wy = r.y + 3;
        g.fillStyle = 'rgba(215,232,240,.9)'; g.fillRect(wx - scale * 0.2, wy, scale * 0.4, 5);
        const light = g.createRadialGradient(wx, wy, 6, wx, wy, scale * 1.5);
        light.addColorStop(0, 'rgba(255,238,190,' + (0.08 + day * 0.24) + ')');
        light.addColorStop(1, 'rgba(255,238,190,0)');
        g.fillStyle = light; g.fillRect(r.x, r.y, r.w, r.h);
        g.fillStyle = 'rgba(255,255,255,.18)';
        g.beginPath(); g.moveTo(wx - scale * 0.18, wy + scale * 0.55); g.lineTo(wx + scale * 0.04, wy);
        g.lineTo(wx + scale * 0.2, wy); g.lineTo(wx - scale * 0.02, wy + scale * 0.55); g.closePath(); g.fill();
      }
    }
    brushStrokes(g, rnd, r.x, r.y, r.w, r.h, ['#ffffff', '#000000', pal[2]], 12);
    // muebles fijos de la planta, contra la pared norte
    if (!r.exit) zone.furniture.slice(0, 4).forEach(function (f, i) {
      const count = Math.max(1, Math.min(4, zone.furniture.length));
      const fw = Math.min(scale * 0.6, (r.w - 10) / count - 3);
      if (fw < 10) return;
      const fx = r.x + 5 + i * (fw + 3), fy = r.y + 4, fh = Math.min(scale * 0.3, r.h * 0.3);
      if (fx + fw > r.x + r.w - 3) return;
      g.fillStyle = f.searched ? 'rgba(70,56,42,.85)' : 'rgba(96,70,45,.96)';
      g.beginPath(); g.roundRect(fx, fy, fw, fh, 4); g.fill();
      g.strokeStyle = f.searched ? 'rgba(0,0,0,.35)' : 'rgba(242,193,78,.85)';
      g.lineWidth = f.searched ? 1.3 : 2; g.stroke();
      if (vis.level === 'actual' && !f.searched && fw >= 22) {
        g.font = Math.round(Math.min(scale * 0.26, fh * 0.85)) + 'px serif'; g.textAlign = 'center';
        g.fillText('🔎', fx + fw / 2, fy + fh * 0.8);
      }
    });
    if (zone.ground.length && vis.level === 'actual') {
      g.font = Math.round(scale * 0.3) + 'px serif'; g.textAlign = 'center';
      g.fillText(zone.ground.map(i => L.ITEMS[i].icon).join(' '), r.x + r.w / 2, r.y + r.h - 24);
    }
    // Actores según percepción: en tu zona todos en claro; en la adyacente
    // algunos/todos/ninguno (claro, parcial, silueta u oído) según la
    // conexión, tu percepción, la luz, tu miedo y el ruido de cada uno.
    // En memoria y a oscuras, ninguno en directo.
    const cx = r.x + r.w / 2, cy = r.y + r.h * 0.52;
    const fs = Math.max(0.52, Math.min(1.02, scale / 74));
    const bob = Math.sin(now / 620) * 1.2;
    const moving = animatingIds();
    if (vis.level === 'actual' || vis.level === 'adyacente') {
      const av = L.actorVisibility(state, zone.id);
      const seen = av.entries.filter(e => e.mode === 'claro' || e.mode === 'parcial' || e.mode === 'silueta');
      const byKind = { npc: seen.filter(e => e.kind === 'npc'), zombie: seen.filter(e => e.kind === 'zombie') };
      ['npc', 'zombie'].forEach(function (kind) {
        byKind[kind].forEach(function (e, i) {
          if (moving.has(e.id)) return; // se está desplazando: se dibuja encima
          const pt = actorPoint(r, kind, i, byKind[kind].length, scale);
          const sil = e.mode === 'silueta';
          g.save();
          if (e.mode === 'parcial') g.globalAlpha = 0.78;
          drawFigure(g, pt.x, pt.y + (kind === 'npc' && e.actor.state !== 'duerme' ? bob * 0.5 : 0),
            fs * (kind === 'zombie' ? 1 : 0.9),
            kind === 'zombie' ? zombieColors(e.actor) : npcColors(e.actor),
            { silhouette: sil, zombie: kind === 'zombie',
              label: e.mode === 'claro' && kind === 'npc'
                ? e.actor.name + (e.actor.warned ? ' ✓' : '')
                : e.mode === 'claro' && e.actor.downed ? 'caído' : null });
          g.restore();
          if (kind === 'zombie' && e.actor.downed && e.mode === 'claro') {
            g.fillStyle = 'rgba(120,20,16,.5)';
            g.beginPath(); g.ellipse(pt.x, pt.y + scale * 0.16, scale * 0.24, scale * 0.07, 0, 0, Math.PI * 2); g.fill();
          }
        });
      });
    }
    if (vis.level === 'actual' && !moving.has('player')) {
      drawFigure(g, cx, cy + bob * 0.4, fs * 1.08, { torso: '#b3402e', skin: '#e8bd96', hair: '#241a12' }, {});
      g.strokeStyle = 'rgba(242,193,78,.9)'; g.lineWidth = 2.4;
      g.beginPath(); g.ellipse(cx, cy + scale * 0.2, scale * 0.24, scale * 0.09, 0, 0, Math.PI * 2); g.stroke();
      g.font = 'bold 11px Georgia'; g.textAlign = 'left';
      g.fillStyle = 'rgba(0,0,0,.65)';
      g.fillText('Tú', cx + scale * 0.26 + 1, cy + scale * 0.27 + 1);
      g.fillStyle = '#f2c14e';
      g.fillText('Tú', cx + scale * 0.26, cy + scale * 0.27);
    }
    // tono de visibilidad por zona, nítido: velo oscuro + desaturado.
    // De noche, las zonas que no son la tuya se oscurecen un poco más;
    // la luz (ventana/linterna) solo aclara dentro de tu zona.
    let dark = tone.dark;
    if (vis.level !== 'actual') dark = Math.min(0.94, dark + (1 - day) * 0.14);
    if (dark > 0) {
      g.fillStyle = 'rgba(9,10,20,' + dark.toFixed(3) + ')';
      g.fillRect(r.x, r.y, r.w, r.h);
      if (vis.level === 'memoria') {
        g.fillStyle = 'rgba(140,150,175,.10)'; g.fillRect(r.x, r.y, r.w, r.h);
      }
    }
    if (vis.level === 'actual' && (day < 0.35 || state.player.torchOn)) {
      const rad = scale * (state.player.torchOn ? 1.15 : 0.8);
      const tg = g.createRadialGradient(cx, cy, 8, cx, cy, rad);
      tg.addColorStop(0, 'rgba(255,230,170,' + (state.player.torchOn ? 0.34 : 0.16) + ')');
      tg.addColorStop(1, 'rgba(255,230,170,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = tg;
      g.fillRect(r.x, r.y, r.w, r.h);
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();
    // muros
    g.strokeStyle = vis.level === 'actual' ? 'rgba(30,20,14,.95)' : 'rgba(14,11,8,.92)';
    g.lineWidth = vis.level === 'actual' ? 4 : 3;
    g.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
    if (vis.level === 'actual') {
      g.strokeStyle = 'rgba(242,193,78,.6)'; g.lineWidth = 1.8;
      g.strokeRect(r.x + 5, r.y + 5, r.w - 10, r.h - 10);
    }
    drawZoneLabel(g, zone, r, vis);
    if (vis.level === 'adyacente' && L.actorVisibility(state, zone.id).entries.some(e => e.mode === 'oido')) {
      // Tras el velo de penumbra: se intuye algo sin revelar cuántos son.
      const pulse = 0.7 + 0.3 * Math.sin(now / 280);
      const hx = r.x + r.w / 2, hy = r.y + r.h * 0.52;
      g.save(); g.globalAlpha = pulse;
      g.fillStyle = 'rgba(10,8,6,.82)';
      g.beginPath(); g.arc(hx, hy, Math.max(11, scale * 0.17), 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(242,193,78,.95)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#f2c14e'; g.font = 'bold ' + Math.round(Math.max(13, scale * 0.24)) + 'px Georgia';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', hx, hy + 1);
      g.textBaseline = 'alphabetic'; g.restore();
    }
  }
  function closestPoint(r, px, py) {
    return { x: Math.max(r.x, Math.min(r.x + r.w, px)), y: Math.max(r.y, Math.min(r.y + r.h, py)) };
  }
  function drawDoorMarker(g, a, b, edge, scale) {
    const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 }, bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const pa = closestPoint(a, bc.x, bc.y), pb = closestPoint(b, ac.x, ac.y);
    const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2;
    const gap = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    g.save();
    if (gap > 8) {
      g.strokeStyle = 'rgba(242,193,78,.45)'; g.lineWidth = 2.2; g.setLineDash([5, 5]);
      g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke(); g.setLineDash([]);
    }
    const rad = Math.max(10, Math.min(14, scale * 0.19));
    g.fillStyle = 'rgba(24,17,12,.9)';
    g.beginPath(); g.arc(mx, my, rad, 0, Math.PI * 2); g.fill();
    g.strokeStyle = edge.barricade > 0 ? '#b3402e' : 'rgba(242,193,78,.9)'; g.lineWidth = 2; g.stroke();
    g.font = Math.round(rad * 1.25) + 'px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(edge.barricade > 0 ? '🪵' : { puerta: '🚪', ventana: '🪟', escalera: '🪜' }[edge.kind] || '🚪', mx, my + 1);
    g.textBaseline = 'alphabetic';
    g.restore();
  }
  // Foto de dónde está cada actor en pantalla (px CSS) antes de una acción.
  // Al terminar la acción se compara con el estado nuevo y quien haya
  // cambiado de zona se desplaza animado, no se teletransporta.
  function captureActorSnapshot(layout) {
    if (!state || !layout) return;
    const actors = {};
    const put = function (id, kind, zoneId, index, count) {
      const r = layout.rects[zoneId];
      if (!r) return;
      const pt = kind === 'player'
        ? { x: r.x + r.w / 2, y: r.y + r.h * 0.52 }
        : actorPoint(r, kind, index, count, layout.scale);
      actors[id] = { zone: zoneId, x: pt.x, y: pt.y, kind };
    };
    put('player', 'player', state.player.zone, 0, 1);
    const byZoneKind = {};
    state.npcs.filter(n => n.alive).forEach(n => {
      const k = n.zone + ':npc'; (byZoneKind[k] = byZoneKind[k] || []).push(n);
    });
    state.zombies.filter(z => z.hp > 0).forEach(z => {
      const k = z.zone + ':zombie'; (byZoneKind[k] = byZoneKind[k] || []).push(z);
    });
    Object.keys(byZoneKind).forEach(function (k) {
      const list = byZoneKind[k], kind = k.split(':')[1];
      list.forEach((a, i) => put(a.id, kind, a.zone, i, list.length));
    });
    actorSnapshot = { W: layout.W, H: layout.H, survivors: state.player.survivors, actors };
  }
  function startAnimations() {
    if (!state || !actorSnapshot) return 0;
    if (!resizeCanvas()) return 0;
    const layout = P.sceneLayout(state, canvas._cssW, canvas._cssH);
    lastLayout = layout;
    const sx = layout.W / (actorSnapshot.W || layout.W);
    const sy = layout.H / (actorSnapshot.H || layout.H);
    const now = performance.now();
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const candidates = [];
    const consider = function (id, kind, zoneId, label, colors, zombie) {
      const before = actorSnapshot.actors[id];
      if (!before || before.zone === zoneId) return;
      if (id === 'player' && actorSnapshot.survivors !== state.player.survivors) return; // heredero: no camina
      const r = layout.rects[zoneId];
      if (!r) return; // se ha ido fuera de la manzana en foco
      const to = kind === 'player'
        ? { x: r.x + r.w / 2, y: r.y + r.h * 0.52 }
        : actorPoint(r, kind, 0, 1, layout.scale);
      const running = animations.find(a => a.id === id);
      const from = running ? P.animationPoint(running, now)
        : { x: before.x * sx, y: before.y * sy };
      const dist = Math.hypot(to.x - from.x, to.y - from.y);
      if (dist < 14) return;
      candidates.push({ id, kind, from, to, label, colors, zombie, dist });
    };
    consider('player', 'player', state.player.zone, 'Tú',
      { torso: '#b3402e', skin: '#e8bd96', hair: '#241a12' }, false);
    state.npcs.filter(n => n.alive).forEach(n =>
      consider(n.id, 'npc', n.zone, n.name, npcColors(n), false));
    state.zombies.filter(z => z.hp > 0).forEach(z =>
      consider(z.id, 'zombie', z.zone, null, zombieColors(z), true));
    candidates.sort((a, b) => (a.kind === 'player' ? -1 : b.kind === 'player' ? 1 : a.dist - b.dist));
    animations = candidates.slice(0, 11).map(function (c, i) {
      const anim = P.makeAnimation(c.id, c.kind, c.from, c.to,
        now + (c.kind === 'player' ? 0 : 60 + i * 45), reduced ? 120 : c.kind === 'player' ? 680 : 560);
      anim.label = c.label; anim.colors = c.colors; anim.zombie = c.zombie;
      anim.scale = layout.scale;
      return anim;
    });
    return animations.length;
  }
  function spawnEffect(icon, x, y) {
    effects.push({ icon, x, y, start: performance.now(), duration: 850 });
    if (effects.length > 8) effects.shift();
  }
  function drawAnimationsAndEffects(g, now) {
    animations = animations.filter(a => !P.animationPoint(a, now).done);
    animations.forEach(function (a) {
      const pt = P.animationPoint(a, now);
      const fs = Math.max(0.52, Math.min(1.05, (a.scale || 70) / 74)) * (a.kind === 'player' ? 1.08 : 1);
      // estela de pasos y anillo de destino
      g.save();
      g.strokeStyle = 'rgba(242,193,78,.5)'; g.lineWidth = 2; g.setLineDash([4, 6]);
      g.beginPath(); g.moveTo(a.from.x, a.from.y + 10); g.lineTo(a.to.x, a.to.y + 10); g.stroke();
      g.setLineDash([]);
      g.strokeStyle = 'rgba(242,193,78,' + (0.35 + 0.4 * pt.t).toFixed(2) + ')';
      g.beginPath(); g.ellipse(a.to.x, a.to.y + (a.scale || 70) * 0.2,
        (a.scale || 70) * 0.24, (a.scale || 70) * 0.09, 0, 0, Math.PI * 2); g.stroke();
      g.restore();
      drawFigure(g, pt.x, pt.y - pt.bob, fs, a.colors,
        { zombie: a.zombie, label: a.kind === 'player' ? null : a.label });
      if (a.kind === 'player') {
        g.font = 'bold 11px Georgia'; g.textAlign = 'left';
        g.fillStyle = 'rgba(0,0,0,.65)'; g.fillText('Tú', pt.x + 15, pt.y + 16);
        g.fillStyle = '#f2c14e'; g.fillText('Tú', pt.x + 14, pt.y + 15);
      }
    });
    effects = effects.filter(e => now - e.start < e.duration);
    effects.forEach(function (e) {
      const t = (now - e.start) / e.duration;
      g.save();
      g.globalAlpha = 1 - t;
      g.font = Math.round(24 + t * 14) + 'px serif'; g.textAlign = 'center';
      g.fillText(e.icon, e.x, e.y - t * 46);
      g.restore();
    });
  }
  function drawPlan(now) {
    if (!state) return;
    if (!resizeCanvas()) return;
    const g = ctx, W = canvas._cssW, H = canvas._cssH, dpr = canvas._dpr || 1;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const layout = P.sceneLayout(state, W, H);
    lastLayout = layout;
    const scale = layout.scale;
    const pz = state.world.zones[state.player.zone];
    // fondo: papel oscuro; la manzana manda, no la retícula de la ciudad
    g.fillStyle = '#1d1611'; g.fillRect(0, 0, W, H);
    const order = { oculta: 0, memoria: 1, adyacente: 2, actual: 3 };
    const visible = Object.values(layout.rects)
      .map(r => ({ r, z: state.world.zones[r.id], vis: { level: r.level, openness: r.openness } }))
      .sort((a, b) => order[a.vis.level] - order[b.vis.level]);
    visible.forEach(v => drawZone(g, v.z, v.r, v.vis, scale, now));
    // nombre del edificio en la franja superior, sin flotar sobre habitaciones
    if (layout.building) {
      g.font = 'bold 14px Georgia'; g.textAlign = 'left'; g.textBaseline = 'middle';
      const label = '🏠 ' + layout.building.name;
      const tw = Math.min(W - 16, g.measureText(label).width + 18);
      const ty = layout.oy + 4, th = Math.max(20, P.TOP * scale - 8);
      g.fillStyle = 'rgba(0,0,0,.62)';
      g.beginPath(); g.roundRect(layout.ox + 6, ty, tw, th, 7); g.fill();
      g.fillStyle = '#f2c14e';
      g.fillText(label, layout.ox + 15, ty + th / 2 + 0.5, tw - 14);
      g.textBaseline = 'alphabetic';
    }
    // puertas/ventanas: las de tus salidas y las internas visibles
    Object.values(state.world.edges).forEach(function (e) {
      if (e.kind === 'calle') return;
      const a = layout.rects[e.a], b = layout.rects[e.b];
      if (!a || !b) return;
      const mine = e.a === pz.id || e.b === pz.id;
      if (!mine && (a.level === 'oculta' || b.level === 'oculta')) return;
      if (!mine && a.level === 'memoria' && b.level === 'memoria') return;
      drawDoorMarker(g, a, b, e, scale);
    });
    // salidas alcanzables: contorno dorado pulsante, invita al toque.
    // El tono ya distingue; el contorno solo marca «puedes ir aquí».
    const danger = L.zombiesIn(state, pz.id).some(z => !z.downed);
    const pulse = 0.6 + 0.35 * Math.sin(now / (danger ? 170 : 300));
    const from = layout.rects[pz.id];
    L.neighbors(state.world, pz.id).forEach(function (link) {
      const r = layout.rects[link.to];
      if (!r) return;
      const blocked = link.edge.barricade > 0;
      g.strokeStyle = blocked ? 'rgba(200,70,50,.95)' : 'rgba(242,193,78,' + pulse.toFixed(3) + ')';
      g.lineWidth = danger && !blocked ? 4.5 : 3.5;
      g.beginPath(); g.roundRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 8); g.stroke();
      if (!blocked && from) {
        const fx = from.x + from.w / 2, fy = from.y + from.h / 2;
        const txp = r.x + r.w / 2, typ = r.y + r.h / 2;
        const ang = Math.atan2(typ - fy, txp - fx);
        const dist = Math.min(scale * 0.62, Math.hypot(txp - fx, typ - fy) * 0.42);
        const mx = fx + Math.cos(ang) * dist, my = fy + Math.sin(ang) * dist;
        g.fillStyle = 'rgba(242,193,78,' + pulse.toFixed(3) + ')';
        g.save(); g.translate(mx, my); g.rotate(ang);
        g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -6); g.lineTo(-6, 6); g.closePath(); g.fill();
        g.restore();
      }
    });
    // partículas dentro de tu zona: polvo, o lluvia si estás fuera
    if (from) {
      g.save();
      g.beginPath(); g.rect(from.x, from.y, from.w, from.h); g.clip();
      if (particles.length < 42 && Math.random() < 0.6)
        particles.push({ x: from.x + Math.random() * from.w, y: from.y - 6,
          vx: (Math.random() - 0.5) * 12, vy: 20 + Math.random() * 36, r: 1 + Math.random() * 2 });
      const raining = pz.outdoor && (state.day % 3 === 1);
      particles = particles.filter(p => p.y < from.y + from.h + 8);
      particles.forEach(function (p) {
        p.x += p.vx / 60; p.y += p.vy / 60 * (raining ? 7 : 1);
        if (raining) {
          g.strokeStyle = 'rgba(190,215,235,.5)'; g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - 3, p.y + 15); g.stroke();
        } else {
          g.fillStyle = 'rgba(255,244,210,.4)';
          g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
        }
      });
      g.restore();
    }
    drawAnimationsAndEffects(g, now);
    captureActorSnapshot(layout);
  }
  function loop(now) {
    const busy = animations.length || effects.length;
    if (busy || now - lastFrame > 66) { lastFrame = now; drawPlan(now); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Tocar la habitación o salida destino en el plano = moverse a ella.
  // El layout se recalcula en el momento del toque con el tamaño CSS
  // real: el rectángulo tocado es el rectángulo dibujado.
  canvas.addEventListener('pointerdown', function (ev) {
    if (!state || combat) return;
    if (!resizeCanvas()) return;
    const r = canvas.getBoundingClientRect();
    const px = ev.clientX - r.left, py = ev.clientY - r.top;
    const layout = P.sceneLayout(state, canvas._cssW, canvas._cssH);
    lastLayout = layout;
    const hitId = P.hitTest(layout, px, py);
    spawnEffect('👆', px, py); // respuesta inmediata al toque, acierte o no
    if (navigator.vibrate) navigator.vibrate(8);
    if (!hitId || hitId === state.player.zone) return;
    const link = L.neighbors(state.world, state.player.zone).find(n => n.to === hitId);
    if (!link) {
      render('Esa zona no es adyacente. Toca una habitación o salida vecina, con el contorno dorado, para moverte paso a paso.');
      return;
    }
    if (link.edge.barricade > 0) {
      spawnEffect('🪵', px, py);
      render('Hay una barricada cerrando el paso a ' + L.zoneLabel(state, hitId) + ' (resistencia ' + link.edge.barricade + ').');
      Sound.event('martillo');
      return;
    }
    const danger = L.zombiesIn(state, state.player.zone).some(z => !z.downed);
    const dest = state.world.zones[hitId];
    afterAction(L.move(state, hitId, { flee: danger }),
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
      '😱 miedo ' + Math.round(p.fear) + ' · 👁️ percepción ' + Math.round((p.perception == null ? 0.55 : p.perception) * 100) + '%' +
      ' · 🎒 ' + p.inventory.length + '/' + p.capacity +
      (p.weapon ? ' · ' + L.ITEMS[p.weapon].icon : '') + (p.torchOn ? ' · 🔦' : '') +
      ' · 🧑 ' + alive + '/' + state.npcs.length + ' · 🧟 ' + state.zombies.filter(z => !z.downed).length;
    $('zone-title').textContent = L.zoneLabel(state, p.zone);
    const danger = L.zombiesIn(state, p.zone).some(z => !z.downed);
    $('danger').classList.toggle('hidden', !danger);
    // Texto dinámico: al entrar en una sala sale grande; tocarlo lo deja
    // compacto y tocarlo otra vez lo reabre. Un aviso puntual (error,
    // combate) va delante sin sustituir a la descripción completa.
    const entered = P.panelsEnterZone(panels, p.zone);
    if (entered) lastNotice = null;
    if (message !== undefined)
      lastNotice = message && message !== L.describeZone(state, p.zone) ? message : null;
    renderMessagePanel();
    renderLogPanel();
    Sound.ambience({ daylight: L.daylight(state), inside: !zone.outdoor,
      danger: danger ? 0 : nearestZombieDist() });
    buildActions(danger);
    resizeCanvas(); // el alto de acciones/mensaje cambia el de la escena
    save();
  }
  function nearestZombieDist() {
    const dist = L.bfs(state.world, state.player.zone).dist;
    let best = 99;
    state.zombies.forEach(z => { if (!z.downed && dist[z.zone] !== undefined) best = Math.min(best, dist[z.zone]); });
    return best;
  }
  function escapeHtml(s) { return s.replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c])); }
  function renderMessagePanel() {
    const detail = L.describeZoneDetailed(state, state.player.zone);
    const box = $('message'), grande = panels.message === 'grande';
    box.className = 'panel-toggleable ' + panels.message;
    box.setAttribute('aria-expanded', grande ? 'true' : 'false');
    $('message-title').textContent = '📍 ' + detail.title;
    $('message-chev').textContent = grande ? '▾ reducir' : '▸ detalle';
    $('message-body').innerHTML = grande
      ? (lastNotice ? '<div class="notice">' + escapeHtml(lastNotice) + '</div>' : '') +
        detail.paragraphs.map(t => '<p>' + escapeHtml(t) + '</p>').join('') +
        '<div class="facts"><b>Salidas</b> (toca la habitación en el plano para ir)' +
        detail.facts.map(f => '<div>' + escapeHtml(f) + '</div>').join('') + '</div>'
      : escapeHtml((lastNotice ? lastNotice + ' · ' : '') + detail.summary);
    if (grande) box.scrollTop = 0;
  }
  function renderLogPanel() {
    const box = $('log'), grande = panels.log === 'grande';
    box.className = 'panel-toggleable ' + panels.log;
    box.setAttribute('aria-expanded', grande ? 'true' : 'false');
    $('log-title').textContent = '📜 Registro · ' + state.log.length + ' entradas' +
      (grande ? ' · ⚙ mecánica · ⚠️ peligro' : '');
    $('log-chev').textContent = grande ? '▾ reducir' : '▸ ampliar';
    const entries = grande ? state.log.slice(-90) : state.log.slice(-2);
    $('log-body').innerHTML = entries.map(e =>
      '<div class="entry ' + (e.kind || 'narrative') + '"><b>Día ' + e.day + ' ' + e.clock + '</b> ' +
      escapeHtml(e.text) + '</div>').join('');
    if (grande) requestAnimationFrame(() => { $('log-body').scrollTop = $('log-body').scrollHeight; });
  }
  // Toque = toggle. Se distingue del desplazamiento para poder hacer
  // scroll dentro del panel grande sin cerrarlo sin querer.
  function panelTap(el, which) {
    let down = null;
    el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    el.addEventListener('pointerup', e => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const quick = performance.now() - down.t < 450;
      down = null;
      if (moved > 10 || !quick) return;
      P.togglePanel(panels, which);
      if (navigator.vibrate) navigator.vibrate(8);
      if (which === 'message') renderMessagePanel(); else renderLogPanel();
      resizeCanvas();
    });
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        P.togglePanel(panels, which);
        if (which === 'message') renderMessagePanel(); else renderLogPanel();
      }
    });
  }
  panelTap($('message'), 'message');
  panelTap($('log'), 'log');
  // Respuesta inmediata al pulsar: el botón se hunde, brilla, suelta una
  // onda desde el dedo y vibra un instante; la acción llega 110 ms
  // después para que el efecto se vea (en combate no se retrasa nada).
  function pressEffect(b, ev) {
    b.classList.remove('btn-pressed');
    void b.offsetWidth; // reinicia la animación
    b.classList.add('btn-pressed');
    const r = b.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'ripple';
    const size = Math.max(r.width, r.height) * 2.1;
    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = ((ev && ev.clientX ? ev.clientX - r.left : r.width / 2)) + 'px';
    ripple.style.top = ((ev && ev.clientY ? ev.clientY - r.top : r.height / 2)) + 'px';
    b.appendChild(ripple);
    setTimeout(() => ripple.remove(), 480);
    if (navigator.vibrate) navigator.vibrate(10);
  }
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('button');
    if (b) pressEffect(b, e);
  }, true);
  function btn(label, sub, fn, cls) {
    const b = document.createElement('button');
    b.innerHTML = label + (sub ? '<small>' + sub + '</small>' : '');
    if (cls) b.className = cls;
    b.addEventListener('click', function () {
      if (b._busy) return;
      b._busy = true;
      setTimeout(() => { b._busy = false; fn(); }, 110);
    });
    return b;
  }
  function sectionLabel(text) {
    const d = document.createElement('div'); d.className = 'section'; d.textContent = text; return d;
  }
  const EFFECT_ICONS = { registrar: '🔎', martillo: '🔨', puerta: '🚪', ventana: '🪟',
    paso: '👣', hablar: '💬', comer: '🍞', curar: '🩹', recoger: '✋', linterna: '🔦',
    amanecer: '🌅', golpe: '👊' };
  function afterAction(result, sound) {
    if (sound) Sound.event(sound);
    if (result && result.ok === false) { render(result.error); return; }
    render();
    const moving = startAnimations();
    if (sound && EFFECT_ICONS[sound] && lastLayout && lastLayout.rects[state.player.zone]) {
      const r = lastLayout.rects[state.player.zone];
      spawnEffect(EFFECT_ICONS[sound], r.x + r.w / 2, r.y + r.h * 0.4);
    }
    // El combate espera a que termine el desplazamiento: primero ves
    // llegar a tu personaje (o al zombi) y luego salta el anillo.
    if (moving) setTimeout(maybeCombat, 730); else maybeCombat();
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
      zone.furniture.forEach(function (f, i) {
        if (f.searched) return;
        box.appendChild(btn('🔎 ' + f.name, 'registrar · 2 turnos', () =>
          afterAction(L.searchFurniture(state, i), 'registrar')));
      });
      [...new Set(zone.ground)].forEach(item => box.appendChild(
        btn(L.ITEMS[item].icon + ' ' + L.ITEMS[item].cat, 'recoger del suelo', () =>
          afterAction(L.pickup(state, item), 'recoger'))));
      L.npcsIn(state, p.zone).forEach(npc => box.appendChild(
        btn('💬 ' + npc.name, npc.job + ' · ' + npc.state + (npc.warned ? ' · avisado/a' : '') + (npc.infectedIn > 0 ? ' · ¡mordido/a!' : ''),
          () => talkPanel(npc))));
      box.appendChild(btn('🪵 Barricar', '6 turnos · madera', () => barricadePanel()));
      box.appendChild(btn('🚪 Cerrar puerta', '1 turno', () => closePanel()));
      box.appendChild(btn('😴 Descansar', '12 turnos', () => afterAction(L.rest(state, false), 'comer')));
      box.appendChild(btn('🛏️ Dormir', '72 turnos · 6 h', () => afterAction(L.rest(state, true), 'amanecer')));
      box.appendChild(btn('🎒 Mochila', p.inventory.length + '/' + p.capacity + ' objetos', () => inventoryPanel()));
      if (p.inventory.includes('linterna'))
        box.appendChild(btn('🔦 Linterna', (p.torchOn ? 'apagar' : 'encender') + ' · pilas ' + p.battery, () =>
          afterAction(L.useItem(state, 'linterna'), 'linterna')));
      box.appendChild(btn('⏭️ Esperar', '1 turno · 5 min', () => { L.advance(state, 1); afterAction({ ok: true }, 'paso'); }));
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
      ' · 👁️ percepción ' + Math.round((p.perception == null ? 0.55 : p.perception) * 100) + '% (cuánto distingues en zonas adyacentes en penumbra)' +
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
      '<p><b>Moverse:</b> toca la habitación o salida destino en el plano (contorno dorado pulsante) y tu personaje se desplaza caminando hasta allí; los vecinos y zombis que cambian de zona también se mueven a la vista. No hay lista de salidas. En PC también valen las teclas 1-9.</p>' +
      '<p><b>Texto y registro dinámicos:</b> al entrar en una sala su descripción sale en grande, con muebles, salidas y lo que intuyes de al lado. Tócala para dejarla en una línea y tócala otra vez para reabrirla. El registro inferior se amplía igual y cuenta las mecánicas con números (⚙): persuasión y su umbral, miedo que sube o baja y cuánto, ruido que atrae zombis, barricadas que pierden resistencia, vecinos que huyen o pelean y por qué.</p>' +
      '<p><b>Percepción:</b> en tu zona ves a todo el mundo. En una adyacente en penumbra puedes distinguir a algunos, a todos o a ninguno según la conexión (calle, puerta, ventana, cerrada o barricada), tu percepción 👁️, la luz, tu miedo y el ruido de cada uno: un zombi que gime se intuye antes que un vecino dormido. Si solo lo oyes, verás un «?» sin saber cuántos son. La linterna ayuda; el miedo estorba.</p>' +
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
    const moving = startAnimations(); // p. ej. el zombi empujado fuera
    if (lastLayout && lastLayout.rects[state.player.zone]) {
      const r = lastLayout.rects[state.player.zone];
      spawnEffect(result.died ? '💀' : !result.hit ? '💢' : quality === 'perfect' ? '⭐' : '👊',
        r.x + r.w / 2, r.y + r.h * 0.38);
    }
    save();
    setTimeout(maybeCombat, moving ? 1250 : 650);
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
    if (saved) { state = saved; enterGame(); } else newGame();
  });
  $('btn-new').addEventListener('click', function () { Sound.start(); newGame(); });
  $('btn-continue').addEventListener('click', function () {
    Sound.start(); const saved = load();
    if (saved) { state = saved; enterGame(); }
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
    get layout() { return lastLayout; }, plan: P, drawPlan,
    get panels() { return panels; }, get animations() { return animations; } };
})();
