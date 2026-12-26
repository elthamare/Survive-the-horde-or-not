// Arte de novela gráfica de «¡Que vienen!»: tinta cálida, acuarela, tramado,
// paleta cinematográfica desaturada y fondos pintados por loseta.
// Solo presentación: sin lógica de juego.
//
// CONTRATO con game.js:
// - Vista mundo VW=356, VH=200 (cámara cercana), canvas 960x540.
// - floorY(level) = -level*92 en coordenadas de MUNDO (planta 0 en y=0,
//   superiores negativas, sótano -1 en +92). Niveles generosos de 92.
// - drawBackground(ctx,{W,H,cam,camY,type,floors,levels,floorY,light,seed,
//   time,quality,turns:[screenX...]}) devuelve luces en coordenadas de
//   PANTALLA (x ya restada cam, y ya restada camY).
// - drawArchitecture(ctx,{platforms,stairs,beams,crates,turns,indoor,type,
//   time,quality}) con todo en coordenadas de PANTALLA.
// - Personajes en pantalla, ~62 unidades de alto, proporciones realistas.
// - drawLighting se llama bajo el transform de escala+shake del juego:
//   el offscreen de oscuridad se pinta con drawImage(off,0,0,W,H) bajo el
//   transform actual; su resolución interna sigue a renderScale.
// quality: 0 = todo, 1 = recorta grano/niebla/partículas, 2 = mínimo móvil.
(function (global) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const LEVEL_H = 92;          // altura de planta (contrato)
  const CHAR_H = 62;           // altura de personaje (contrato)
  const INK = '#2e2622';       // tinta cálida, no negro cómic
  const INK_SOFT = 'rgba(46,38,34,.72)';
  const PAPER = '#e9dfc9';

  function seedNum(seed) {
    if (typeof seed === 'number' && isFinite(seed)) return seed >>> 0;
    const s = String(seed == null ? 'que-vienen' : seed);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rngFrom(seed) {
    let a = seedNum(seed) || 12345;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Hash determinista 0..1 para decoración estable por celda/planta/semilla.
  function hash01(n) {
    let a = (n | 0) ^ 0x9E3779B9;
    a = Math.imul(a ^ (a >>> 16), 0x21f0aaad);
    a = Math.imul(a ^ (a >>> 15), 0x735a2d97);
    return ((a ^ (a >>> 15)) >>> 0) / 4294967296;
  }
  function mixHex(c1, c2, t) {
    const p = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    const A = p(c1), B = p(c2);
    return 'rgb(' + A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',') + ')';
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function poly(ctx, pts, fill, stroke, lw) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.1; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  }
  function line(ctx, x1, y1, x2, y2, color, lw) {
    ctx.strokeStyle = color; ctx.lineWidth = lw || 1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  // Mancha de acuarela: elipses translúcidas superpuestas con borde irregular.
  function wash(ctx, x, y, w, h, color, alpha, rng, n) {
    ctx.save(); ctx.globalAlpha = Math.min(1, alpha * 1.3); ctx.fillStyle = color;
    const k = n || 5;
    ctx.beginPath();
    for (let i = 0; i < k; i++) {
      const ex = x + (rng() - .5) * w * .5, ey = y + (rng() - .5) * h * .5;
      ctx.ellipse(ex, ey, w * (.32 + rng() * .3), h * (.3 + rng() * .32), (rng() - .5) * .7, 0, TAU);
    }
    ctx.fill();
    ctx.restore();
  }
  // Tramado (hatching) recortado a un rectángulo: sombra de tinta clásica.
  // Patrón diagonal cacheado por color: una sola pasada por zona (móvil).
  const hatchPatterns = {};
  function hatch(ctx, x, y, w, h, gap, color, alpha, slope) {
    if (w <= 1 || h <= 1) return;
    const flip = (slope == null ? .55 : slope) < 0;
    const key = color + (flip ? '|f' : '');
    let pat = hatchPatterns[key];
    if (!pat && typeof document !== 'undefined') {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 7;
      const tc = tile.getContext('2d');
      tc.strokeStyle = color; tc.lineWidth = .85; tc.lineCap = 'round';
      tc.beginPath();
      if (flip) { tc.moveTo(-2, -2); tc.lineTo(9, 9); tc.moveTo(-2, 5); tc.lineTo(2, 9); tc.moveTo(5, -2); tc.lineTo(9, 2); }
      else { tc.moveTo(-2, 9); tc.lineTo(9, -2); tc.moveTo(-2, 2); tc.lineTo(2, -2); tc.moveTo(5, 9); tc.lineTo(9, 5); }
      tc.stroke();
      pat = hatchPatterns[key] = ctx.createPattern(tile, 'repeat');
    }
    ctx.save(); ctx.globalAlpha = alpha;
    if (pat) { ctx.fillStyle = pat; ctx.fillRect(x, y, w, h); }
    else {
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.strokeStyle = color; ctx.lineWidth = .75;
      const s2 = slope == null ? .55 : slope, span = w + h * Math.abs(s2);
      ctx.beginPath();
      for (let d = -span; d < span; d += Math.max(2.4, gap)) {
        ctx.moveTo(x + d, y + h); ctx.lineTo(x + d + h * s2, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  // Grieta ramificada de tinta fina.
  function crack(ctx, x, y, len, rng, alpha) {
    ctx.save(); ctx.strokeStyle = 'rgba(46,38,34,' + (alpha || .5) + ')';
    ctx.lineWidth = .8; ctx.lineCap = 'round';
    let px = x, py = y, ang = Math.PI / 2 + (rng() - .5) * .8;
    ctx.beginPath(); ctx.moveTo(px, py);
    const steps = 5 + Math.floor(rng() * 4);
    for (let i = 0; i < steps; i++) {
      ang += (rng() - .5) * .85;
      px += Math.cos(ang) * len / steps; py += Math.sin(ang) * len / steps;
      ctx.lineTo(px, py);
      if (rng() < .4) { // rama
        const bx = px + Math.cos(ang + .9) * len * .22, by = py + Math.sin(ang + .9) * len * .22;
        ctx.moveTo(px, py); ctx.lineTo(bx, by); ctx.moveTo(px, py);
      }
    }
    ctx.stroke(); ctx.restore();
  }
  // Segmento anatómico ahusado (muslo, antebrazo…): volumen, no palo.
  // Borde tembloroso de pincel: puntos medios desplazados con hash estable,
  // para que ninguna extremidad se lea como trazo vectorial limpio.
  function seg(ctx, x1, y1, x2, y2, w1, w2, fill, shade) {
    const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d, ny = dx / d;
    const wob = (t, side) => (hash01(Math.round((x1 + y1 * 3 + x2 * 7 + y2 * 13) * 10) +
      Math.round(t * 40) * 131 + (side > 0 ? 17 : 71)) - .5) * 1.7;
    const pts = [];
    for (const t of [0, .34, .67, 1]) {
      const w = lerp(w1, w2, t) / 2 + (t > 0 && t < 1 ? wob(t, 1) : 0);
      pts.push([lerp(x1, x2, t) + nx * w, lerp(y1, y2, t) + ny * w]);
    }
    for (const t of [1, .67, .34, 0]) {
      const w = lerp(w1, w2, t) / 2 + (t > 0 && t < 1 ? wob(t, -1) : 0);
      pts.push([lerp(x1, x2, t) - nx * w, lerp(y1, y2, t) - ny * w]);
    }
    poly(ctx, pts, fill, INK_SOFT, .9);
    if (shade) { // sombra del lado inferior: volumen con un solo trazo
      ctx.strokeStyle = shade; ctx.lineWidth = Math.max(.8, w2 * .36); ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1 - nx * w1 * .24, y1 - ny * w1 * .24);
      ctx.lineTo(x2 - nx * w2 * .24, y2 - ny * w2 * .24); ctx.stroke();
    }
  }
  // Celdas de decoración alineadas al mundo con parallax dado.
  function cells(cam, spacing, W, par, offset) {
    const off = cam * par + (offset || 0);
    const i0 = Math.floor((off - spacing) / spacing), out = [];
    for (let i = i0; ; i++) {
      const x = i * spacing - off;
      if (x > W + spacing) break;
      out.push({ i, x });
    }
    return out;
  }

  const BUILDING = ['inicio', 'casa', 'piso', 'tienda', 'supermercado', 'farmacia', 'clinica',
    'hospital', 'armeria', 'comisaria', 'ferreteria', 'taller', 'almacen', 'fabrica', 'oficina',
    'hotel', 'restaurante', 'colegio', 'iglesia', 'gasolinera', 'cabana', 'faro', 'estacion'];
  const SHOP = ['tienda', 'supermercado', 'farmacia', 'clinica', 'hospital', 'armeria',
    'comisaria', 'ferreteria', 'restaurante', 'gasolinera'];
  const FOREST = ['bosque', 'parque', 'lago', 'cabana'];
  const COAST = ['playa', 'costa', 'puerto', 'faro', 'mar', 'rio'];

  // ---------- Luz según hora: paleta cinematográfica desaturada ----------
  function lightAt(minutes) {
    const h = ((minutes % 1440) + 1440) % 1440 / 60;
    // [hora, cielo alto, cielo bajo, oscuridad, tinte, solX, solY]
    const K = [
      [0,    '#141b2e', '#2c3348', .60, 'rgba(38,48,86,',  .76, .16],
      [5.5,  '#1d2742', '#4c4258', .52, 'rgba(58,52,92,',  .80, .20],
      [7,    '#c98a63', '#e8c9a0', .16, 'rgba(232,164,104,', .14, .32],
      [9,    '#7fa8bd', '#d9e2d8', .02, 'rgba(238,226,196,', .32, .16],
      [13,   '#6f9fb8', '#e3e6d6', 0,   'rgba(244,236,210,', .55, .09],
      [17.5, '#7d9cae', '#e6d3ac', .05, 'rgba(236,200,142,', .78, .20],
      [19.5, '#b06a52', '#e0aa76', .24, 'rgba(222,138,88,', .90, .34],
      [21,   '#1d2742', '#3c3450', .52, 'rgba(48,50,96,',  .84, .18],
      [24,   '#141b2e', '#2c3348', .60, 'rgba(38,48,86,',  .76, .16]
    ];
    let a = K[0], b = K[K.length - 1];
    for (let i = 0; i < K.length - 1; i++) if (h >= K[i][0] && h <= K[i + 1][0]) { a = K[i]; b = K[i + 1]; break; }
    const t = clamp((h - a[0]) / Math.max(.001, b[0] - a[0]), 0, 1);
    return {
      skyTop: mixHex(a[1], b[1], t), skyBot: mixHex(a[2], b[2], t),
      dark: lerp(a[3], b[3], t), tint: t < .5 ? a[4] : b[4],
      sunX: lerp(a[5], b[5], t), sunY: lerp(a[6], b[6], t),
      night: h < 7 || h >= 20, dusk: (h >= 6 && h < 8.5) || (h >= 18 && h < 20.5)
    };
  }

  // ---------- Elementos de fondo exterior ----------
  function tree(ctx, x, groundY, s, rng, tone, quality) {
    // tronco ahusado con ramas y corteza
    poly(ctx, [[x - 3.4 * s, groundY], [x - 1.5 * s, groundY - 40 * s],
      [x + 1.5 * s, groundY - 40 * s], [x + 3.8 * s, groundY]], '#4c3826', INK_SOFT, 1);
    ctx.strokeStyle = 'rgba(30,20,14,.55)'; ctx.lineWidth = .9 * s;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x - 1.6 * s + i * 1.6 * s, groundY - 2);
      ctx.quadraticCurveTo(x - 1 * s + i * 1.2 * s, groundY - 20 * s, x - .6 * s + i * .8 * s, groundY - 38 * s);
      ctx.stroke();
    }
    ctx.strokeStyle = '#41301f'; ctx.lineCap = 'round';
    const branches = [[-16, -52], [14, -58], [-9, -66], [8, -72]];
    for (const [bx, by] of branches) {
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath(); ctx.moveTo(x, groundY - 34 * s);
      ctx.quadraticCurveTo(x + bx * .5 * s, groundY + (by + 16) * s, x + bx * s, groundY + by * s);
      ctx.stroke();
    }
    // copa: masas de acuarela desaturadas, sombra tramada abajo, luz arriba
    const greens = tone || ['#43543a', '#55663f', '#6b7a4a', '#39492f'];
    const blobs = quality === 2 ? 6 : 11;
    for (let i = 0; i < blobs; i++) {
      const a = rng() * TAU, d = rng() * 19 * s;
      const cx = x + Math.cos(a) * d, cy = groundY - (58 + rng() * 20) * s + Math.sin(a) * d * .42;
      const r = (10 + rng() * 10) * s;
      wash(ctx, cx, cy, r * 2, r * 1.5, greens[i % greens.length], .82, rng, 3);
    }
    hatch(ctx, x - 22 * s, groundY - 56 * s, 44 * s, 16 * s, 3.4, 'rgba(24,32,20,.8)', .34);
    wash(ctx, x - 9 * s, groundY - 76 * s, 30 * s, 13 * s, 'rgba(238,232,190,.9)', .20, rng, 3);
  }
  function pine(ctx, x, groundY, s, color, rng) {
    poly(ctx, [[x - 2.4 * s, groundY], [x - 1.1 * s, groundY - 30 * s],
      [x + 1.1 * s, groundY - 30 * s], [x + 2.6 * s, groundY]], '#3d2c1e', INK_SOFT, .9);
    for (let i = 0; i < 4; i++) {
      const wdt = (30 - i * 6) * s, yb = groundY - (22 + i * 17) * s;
      poly(ctx, [[x - wdt / 2, yb], [x + (rng() - .5) * 4 * s, yb - 26 * s], [x + wdt / 2, yb]],
        color, 'rgba(46,38,34,.45)', .9);
      hatch(ctx, x, yb - 20 * s, wdt / 2, 18 * s, 3, 'rgba(18,26,18,.8)', .3);
    }
  }
  function buildingSil(ctx, x, groundY, w, h, color, rng, litRatio, quality, detail) {
    ctx.fillStyle = color; ctx.fillRect(x, groundY - h, w, h);
    wash(ctx, x + w / 2, groundY - h / 2, w, h, 'rgba(255,246,224,.9)', .10, rng, 4);
    ctx.fillStyle = 'rgba(28,26,38,.30)'; ctx.fillRect(x + w * .70, groundY - h, w * .30, h);
    hatch(ctx, x + w * .70, groundY - h, w * .30, h, 4.2, 'rgba(20,20,34,.8)', .20);
    ctx.strokeStyle = 'rgba(46,38,34,.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(x, groundY - h, w, h);
    // cornisa y tejado / depósito / antena
    ctx.fillStyle = 'rgba(46,38,34,.5)'; ctx.fillRect(x - 1.5, groundY - h - 2.5, w + 3, 3);
    const roofKind = rng();
    if (roofKind < .34) poly(ctx, [[x - 2, groundY - h - 2], [x + w / 2, groundY - h - 13], [x + w + 2, groundY - h - 2]],
      'rgba(84,58,48,.92)', INK_SOFT, .9);
    else if (roofKind < .58) { // depósito de agua
      ctx.fillStyle = 'rgba(70,58,50,.95)';
      ctx.fillRect(x + w * .62, groundY - h - 14, 13, 12);
      poly(ctx, [[x + w * .62 - 1, groundY - h - 14], [x + w * .62 + 6.5, groundY - h - 19], [x + w * .62 + 14, groundY - h - 14]],
        'rgba(56,44,40,.95)');
    } else if (roofKind < .8) { // antena
      line(ctx, x + w * .3, groundY - h - 2, x + w * .3, groundY - h - 22, 'rgba(46,38,34,.8)', 1.2);
      line(ctx, x + w * .3 - 7, groundY - h - 18, x + w * .3 + 7, groundY - h - 18, 'rgba(46,38,34,.8)', 1);
      line(ctx, x + w * .3 - 5, groundY - h - 13, x + w * .3 + 5, groundY - h - 13, 'rgba(46,38,34,.8)', 1);
    }
    const cols = Math.max(2, Math.floor(w / 16)), rows = Math.max(2, Math.floor(h / 23));
    for (let cx = 0; cx < cols; cx++) for (let cy = 0; cy < rows; cy++) {
      if (rng() < .14) continue; // ventana tapiada / rota
      const wx = x + 6 + cx * 16, wy = groundY - h + 9 + cy * 23;
      const lit = rng() < litRatio;
      ctx.fillStyle = lit ? '#e8c07a' : 'rgba(168,190,198,.62)';
      ctx.fillRect(wx, wy, 8.4, 12.6);
      if (detail) {
        ctx.fillStyle = 'rgba(46,38,34,.55)'; ctx.fillRect(wx + 3.8, wy, .9, 12.6);
        ctx.strokeStyle = 'rgba(46,38,34,.5)'; ctx.lineWidth = .8;
        ctx.strokeRect(wx, wy, 8.4, 12.6);
      }
    }
  }
  function car(ctx, x, groundY, rng, wreck) {
    const colors = ['#8c4a42', '#4d6373', '#a8894e', '#5d7263', '#8b8d90', '#6b5a72'];
    const c = colors[Math.floor(rng() * colors.length)];
    ctx.save(); ctx.translate(x, groundY); if (wreck) ctx.rotate(.022);
    ctx.fillStyle = 'rgba(24,20,26,.34)';
    ctx.beginPath(); ctx.ellipse(2, 1.5, 40, 4.6, 0, 0, TAU); ctx.fill();
    // carrocería baja y larga, proporciones de coche real
    poly(ctx, [[-38, -7], [-37, -15], [-24, -18], [-13, -27], [8, -28], [19, -19],
      [35, -16], [38, -12], [38, -7], [27, -7], [24, -13], [12, -13], [9, -7],
      [-13, -7], [-16, -13], [-28, -13], [-31, -7]], c, INK_SOFT, 1.1);
    wash(ctx, -6, -14, 62, 13, 'rgba(255,244,220,.9)', .13, rng, 4);
    hatch(ctx, -36, -11, 72, 4.5, 3, 'rgba(30,22,20,.85)', .30);
    poly(ctx, [[-11, -26], [6, -26.5], [15, -19.5], [-19, -19]], wreck ? '#77828a' : '#a9c3c9', INK_SOFT, 1);
    line(ctx, -2, -26.4, -3, -19.2, INK_SOFT, 1.4);
    line(ctx, -20, -18.6, 30, -16.6, 'rgba(255,244,220,.4)', 1.1); // brillo de cintura
    line(ctx, 2, -18, 2, -8, 'rgba(46,38,34,.55)', 1);               // puerta
    ctx.fillStyle = 'rgba(46,38,34,.7)'; ctx.fillRect(4.5, -16.5, 5, 1.6);
    if (wreck) { // óxido, cristal roto, puerta abierta
      wash(ctx, 22, -11, 26, 9, 'rgba(122,72,44,.95)', .5, rng, 5);
      wash(ctx, -28, -10, 18, 8, 'rgba(104,62,40,.95)', .45, rng, 4);
      ctx.strokeStyle = 'rgba(240,246,248,.75)'; ctx.lineWidth = .8;
      ctx.beginPath(); ctx.moveTo(-8, -25); ctx.lineTo(0, -20); ctx.lineTo(8, -25);
      ctx.moveTo(0, -20); ctx.lineTo(-4, -19.4); ctx.stroke();
    }
    for (const wx of [-22, 18]) {
      circle(ctx, wx, -6.4, 6.8, '#26231f', INK_SOFT, 1);
      circle(ctx, wx, -6.4, 3.1, '#9a968c', INK_SOFT, .8);
      for (let i = 0; i < 4; i++) {
        const a = i * TAU / 4 + .4;
        line(ctx, wx, -6.4, wx + Math.cos(a) * 2.8, -6.4 + Math.sin(a) * 2.8, 'rgba(46,38,34,.7)', .9);
      }
    }
    ctx.fillStyle = '#e5cf96'; ctx.fillRect(34.5, -14.5, 3.6, 3.2);
    ctx.fillStyle = '#9c4438'; ctx.fillRect(-38, -14, 3, 3.4);
    ctx.restore();
  }
  function lampPost(ctx, x, groundY, lit) {
    ctx.strokeStyle = '#33302e'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, groundY);
    ctx.quadraticCurveTo(x, groundY - 66, x + 15, groundY - 74); ctx.stroke();
    ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(255,244,220,.35)';
    ctx.beginPath(); ctx.moveTo(x - 1.2, groundY - 4); ctx.lineTo(x - 1.2, groundY - 58); ctx.stroke();
    poly(ctx, [[x + 9, groundY - 72], [x + 23, groundY - 72], [x + 20, groundY - 79], [x + 12, groundY - 79]],
      '#3d3a36', INK_SOFT, 1);
    circle(ctx, x + 16, groundY - 70.5, 3.6, lit ? '#f2d894' : '#c8cfc9', INK_SOFT, .9);
    ctx.fillStyle = '#2c2a28'; ctx.fillRect(x - 3.4, groundY - 7, 6.8, 7);
    return { x: x + 16, y: groundY - 70 };
  }
  function fogBand(ctx, W, y, h, alpha, time, quality) {
    if (quality === 2 || alpha <= .01) return;
    const g = ctx.createLinearGradient(0, y - h, 0, y + h);
    g.addColorStop(0, 'rgba(216,222,220,0)');
    g.addColorStop(.5, 'rgba(216,222,220,' + alpha + ')');
    g.addColorStop(1, 'rgba(216,222,220,0)');
    ctx.fillStyle = g; ctx.fillRect(0, y - h, W, h * 2);
    if (quality === 0) { // jirones a la deriva
      ctx.save(); ctx.globalAlpha = alpha * .8; ctx.fillStyle = '#dde3df';
      for (let i = 0; i < 6; i++) {
        const x = ((i * 97 + time * (5 + i)) % (W + 160)) - 80;
        ctx.beginPath();
        ctx.ellipse(x, y + Math.sin(time * .4 + i * 2) * 3, 52, 5.5, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ---------- Decoración interior ----------
  const WALLS = {
    inicio: ['#b7a284', '#8a6f52', 'damask'], casa: ['#c2ab8a', '#93765a', 'damask'],
    piso: ['#a99a92', '#7d6f68', 'stripes'], cabana: ['#9a7a56', '#6f5138', 'planks'],
    tienda: ['#c8b088', '#97784e', 'tile'], supermercado: ['#b9bfae', '#7e8a74', 'tile'],
    farmacia: ['#aebfae', '#71866f', 'tile'], clinica: ['#b4c2bb', '#7c8f88', 'tile'],
    hospital: ['#aebdb8', '#75877f', 'tile'], armeria: ['#98917e', '#6b6455', 'peg'],
    comisaria: ['#9aa7b4', '#68788a', 'stripes'], ferreteria: ['#b09a7c', '#7d6750', 'peg'],
    taller: ['#9c8d7a', '#6e6050', 'brick'], almacen: ['#a3947e', '#726452', 'brick'],
    fabrica: ['#9a8574', '#6f5a4c', 'brick'], oficina: ['#a8b0ae', '#77827f', 'stripes'],
    hotel: ['#b49a92', '#82655e', 'damask'], restaurante: ['#c0a184', '#8d6b52', 'tile'],
    colegio: ['#b3ac8e', '#7f7a5e', 'stripes'], iglesia: ['#b8ac96', '#857a64', 'stone'],
    gasolinera: ['#b5ab96', '#7e7562', 'tile'], faro: ['#a9a294', '#76705f', 'stone'],
    estacion: ['#aa9c86', '#7a6c58', 'brick'], depuradora: ['#9fb0ac', '#6f827c', 'tile']
  };
  function wallPattern(ctx, x0, y0, W, h, kind, accent, cam, quality) {
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, W, h); ctx.clip();
    const off = ((cam % 72) + 72) % 72;
    if (kind === 'stripes' || kind === 'damask') {
      ctx.fillStyle = accent; ctx.globalAlpha = .16;
      for (let x = -off; x < W + 24; x += 24) ctx.fillRect(x, y0, 9, h);
      ctx.globalAlpha = 1;
      if (kind === 'damask' && quality < 2) { // motivo romboidal del papel
        ctx.strokeStyle = accent; ctx.globalAlpha = .34; ctx.lineWidth = .8;
        ctx.beginPath();
        for (let x = -off + 4; x < W + 24; x += 24)
          for (let y = y0 + 9; y < y0 + h; y += 22) {
            ctx.moveTo(x, y - 5); ctx.lineTo(x + 4, y); ctx.lineTo(x, y + 5); ctx.lineTo(x - 4, y);
            ctx.closePath();
          }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    } else if (kind === 'brick' || kind === 'stone' || kind === 'tile') {
      const bh = kind === 'tile' ? 13 : 11, bw = kind === 'stone' ? 34 : kind === 'tile' ? 17 : 27;
      ctx.strokeStyle = kind === 'tile' ? 'rgba(240,244,238,.4)' : 'rgba(46,38,34,.30)';
      ctx.lineWidth = .9; ctx.beginPath();
      for (let y = y0 + bh; y < y0 + h; y += bh) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      let row = 0;
      for (let y = y0; y < y0 + h; y += bh, row++) {
        const shift = (row % 2) * bw / 2;
        for (let x = -off - bw + shift; x < W + bw; x += bw) {
          ctx.moveTo(x, y); ctx.lineTo(x, Math.min(y + bh, y0 + h));
        }
      }
      ctx.stroke();
      if (kind === 'brick') { // ladrillos con tono alterno
        const rng = rngFrom(991);
        for (let i = 0; i < (quality === 2 ? 8 : 22); i++) {
          ctx.fillStyle = i % 2 ? 'rgba(140,84,62,.20)' : 'rgba(255,240,214,.12)';
          ctx.fillRect(rng() * W, y0 + Math.floor(rng() * (h / bh)) * bh + 1, bw - 3, bh - 2);
        }
      }
    } else if (kind === 'planks') {
      ctx.strokeStyle = 'rgba(52,36,22,.45)'; ctx.lineWidth = 1.1; ctx.beginPath();
      for (let x = -off; x < W + 20; x += 19) { ctx.moveTo(x, y0); ctx.lineTo(x, y0 + h); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(52,36,22,.22)';
      for (let x = -off + 6; x < W + 20; x += 19) {
        ctx.beginPath(); ctx.moveTo(x, y0 + 6);
        ctx.quadraticCurveTo(x + 3, y0 + h / 2, x, y0 + h - 6); ctx.stroke();
      }
    } else if (kind === 'peg' && quality < 2) { // panel perforado
      ctx.fillStyle = 'rgba(46,38,34,.34)';
      ctx.beginPath();
      for (let x = -((cam % 13) + 13) % 13; x < W; x += 13)
        for (let y = y0 + 7; y < y0 + h - 4; y += 13) ctx.rect(x, y, 1.6, 1.6);
      ctx.fill();
    }
    ctx.restore();
  }
  function windowDraw(ctx, x, fy, o, L, rng, lights) {
    // Ventana alta: dintel a fy-80, alféizar a fy-26 (personaje de 62).
    const w = 32, top = fy - 80, hgt = 54, arched = o.type === 'iglesia' || o.type === 'hotel';
    const frame = '#54402c';
    ctx.fillStyle = 'rgba(30,24,20,.30)';
    ctx.fillRect(x - w / 2 + 3, top + 4, w + 4, hgt + 4); // sombra sobre la pared
    ctx.fillStyle = frame;
    if (arched) {
      ctx.beginPath();
      ctx.moveTo(x - w / 2 - 2.5, fy - 24); ctx.lineTo(x - w / 2 - 2.5, top + 14);
      ctx.arc(x, top + 14, w / 2 + 2.5, Math.PI, 0);
      ctx.lineTo(x + w / 2 + 2.5, fy - 24); ctx.closePath(); ctx.fill();
    } else ctx.fillRect(x - w / 2 - 2.5, top - 2.5, w + 5, hgt + 5);
    // cristal: cielo de la hora + silueta lejana + suciedad
    ctx.save();
    ctx.beginPath();
    if (arched) {
      ctx.moveTo(x - w / 2, fy - 26); ctx.lineTo(x - w / 2, top + 14);
      ctx.arc(x, top + 14, w / 2, Math.PI, 0); ctx.lineTo(x + w / 2, fy - 26);
    } else ctx.rect(x - w / 2, top, w, hgt);
    ctx.closePath(); ctx.clip();
    const g = ctx.createLinearGradient(0, top, 0, fy - 26);
    g.addColorStop(0, L.skyTop); g.addColorStop(1, L.skyBot);
    ctx.fillStyle = g; ctx.fillRect(x - w / 2, top - 4, w, hgt + 8);
    if (o.type === 'iglesia') { // vidriera apagada
      const cols = ['rgba(150,84,74,.75)', 'rgba(196,154,84,.75)', 'rgba(96,124,128,.75)', 'rgba(122,102,140,.75)'];
      for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
        ctx.fillStyle = cols[(i + j) % 4];
        ctx.fillRect(x - w / 2 + i * 8, top + j * 12, 8, 12);
      }
    } else {
      ctx.fillStyle = L.night ? 'rgba(30,36,58,.85)' : 'rgba(96,112,122,.55)';
      for (let i = 0; i < 3; i++) {
        const bw = 9 + rng() * 8, bh = 16 + rng() * 22;
        ctx.fillRect(x - w / 2 + i * 11 + rng() * 3, fy - 26 - bh, bw, bh);
      }
      if (L.night) {
        ctx.fillStyle = 'rgba(240,238,224,.9)';
        for (let i = 0; i < 7; i++) ctx.fillRect(x - w / 2 + rng() * w, top + rng() * 26, 1.3, 1.3);
        ctx.fillStyle = '#e8c07a';
        for (let i = 0; i < 4; i++) ctx.fillRect(x - w / 2 + 3 + rng() * (w - 6), fy - 44 + rng() * 14, 2.2, 3);
      }
    }
    wash(ctx, x, fy - 34, w, 16, 'rgba(90,78,58,.9)', .30, rng, 4); // mugre baja
    // cortina de tela pesada a un lado
    const cw = 8 + rng() * 4;
    poly(ctx, [[x - w / 2, top], [x - w / 2 + cw, top], [x - w / 2 + cw - 3, fy - 34],
      [x - w / 2 + 1, fy - 30]], o.type === 'hospital' || o.type === 'clinica'
      ? 'rgba(148,164,152,.88)' : 'rgba(126,74,66,.90)');
    ctx.strokeStyle = 'rgba(40,26,22,.4)'; ctx.lineWidth = .8;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(x - w / 2 + i * cw / 3, top + 2);
      ctx.quadraticCurveTo(x - w / 2 + i * cw / 3 - 2, fy - 52, x - w / 2 + i * cw / 3 - 2.4, fy - 33);
      ctx.stroke();
    }
    ctx.restore();
    // parteluces
    ctx.strokeStyle = frame; ctx.lineWidth = 2;
    line(ctx, x, top + (arched ? 0 : 0), x, fy - 26, frame, 2);
    line(ctx, x - w / 2, fy - 53, x + w / 2, fy - 53, frame, 1.8);
    if (arched) line(ctx, x - w / 2, top + 14, x + w / 2, top + 14, frame, 1.6);
    ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1;
    if (!arched) ctx.strokeRect(x - w / 2, top, w, hgt);
    // alféizar con maceta / libros
    ctx.fillStyle = '#6b5138'; ctx.fillRect(x - w / 2 - 4, fy - 26, w + 8, 3.4);
    ctx.fillStyle = 'rgba(255,244,220,.35)'; ctx.fillRect(x - w / 2 - 4, fy - 26, w + 8, 1);
    if (rng() < .55) {
      poly(ctx, [[x + 7, fy - 26], [x + 9, fy - 32], [x + 15, fy - 32], [x + 17, fy - 26]],
        '#96604a', INK_SOFT, .9);
      ctx.strokeStyle = '#4c5c3e'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * .42;
        ctx.moveTo(x + 12, fy - 32);
        ctx.lineTo(x + 12 + Math.cos(a) * 8, fy - 32 + Math.sin(a) * 8);
      }
      ctx.stroke();
    }
    // haz volumétrico + luz devuelta (pantalla)
    if (!L.night && o.quality < 2) {
      const dir = L.sunX < .5 ? 1 : -1, reach = L.dusk ? 86 : 58;
      const beam = ctx.createLinearGradient(x, top, x + dir * reach, fy);
      beam.addColorStop(0, 'rgba(246,224,170,' + (L.dusk ? .30 : .20) + ')');
      beam.addColorStop(1, 'rgba(246,224,170,0)');
      poly(ctx, [[x - 12, top + 6], [x + 13, top + 6],
        [x + 13 + dir * reach, fy - 2], [x - 12 + dir * reach * .72, fy - 2]], beam);
      if (o.quality === 0) { // polvo en el haz
        ctx.fillStyle = 'rgba(250,238,200,.55)';
        for (let i = 0; i < 9; i++) {
          const t = hash01(i * 37 + Math.floor(x));
          const px = x + dir * reach * t + Math.sin(o.time * .7 + i * 2.4) * 2.4;
          const py = top + 10 + (fy - top - 14) * t + Math.cos(o.time * .5 + i) * 2;
          ctx.fillRect(px, py, 1.2, 1.2);
        }
      }
    }
    if (L.night || L.dusk || o.quality === 0) {
      lights.push({ x, y: fy - 52, r: L.night ? 78 : 96,
        color: L.night ? '232,192,122' : '240,224,180', alpha: L.night ? .42 : .26 });
    }
  }
  function shelfDraw(ctx, x, fy, o, rng) {
    const w = 46, top = fy - 68;
    ctx.fillStyle = 'rgba(30,24,20,.28)'; ctx.fillRect(x - w / 2 + 3, top + 4, w, 62);
    ctx.fillStyle = '#5d4630'; ctx.fillRect(x - w / 2, top, w, 62);
    ctx.fillStyle = '#4a3826'; ctx.fillRect(x - w / 2 + 3, top + 3, w - 6, 56);
    const bottles = ['farmacia', 'clinica', 'hospital', 'restaurante', 'gasolinera', 'tienda'].includes(o.type);
    const muted = ['#8c5a4a', '#a8894e', '#5d7263', '#4d6373', '#7d5a6b', '#b8ab90', '#6b5a72', '#96604a'];
    for (let s = 0; s < 4; s++) {
      const sy = top + 16 + s * 14.5;
      ctx.fillStyle = '#6b5138'; ctx.fillRect(x - w / 2 + 2, sy, w - 4, 2.6);
      ctx.fillStyle = 'rgba(255,244,220,.28)'; ctx.fillRect(x - w / 2 + 2, sy, w - 4, .9);
      let px = x - w / 2 + 5;
      while (px < x + w / 2 - 7) {
        const r = rng();
        if (r < .12) { px += 5; continue; } // hueco: ya saquearon
        if (bottles) {
          const bw = 3.6 + rng() * 2.6, bh = 8 + rng() * 4.5;
          ctx.fillStyle = muted[Math.floor(rng() * muted.length)];
          rr(ctx, px, sy - bh, bw, bh, 1.2); ctx.fill();
          ctx.fillRect(px + bw / 2 - 1, sy - bh - 2.4, 2, 2.6);
          if (o.quality < 2) { ctx.fillStyle = 'rgba(240,234,214,.8)'; ctx.fillRect(px + .7, sy - bh + 3, bw - 1.4, 3.4); }
          px += bw + 1.6;
        } else { // libros, alguno inclinado
          const bw = (o.quality === 2 ? 4.6 : 3) + rng() * 2.4, bh = 10 + rng() * 3.4;
          ctx.fillStyle = muted[Math.floor(rng() * muted.length)];
          if (rng() < .14 && o.quality < 2) {
            ctx.save(); ctx.translate(px + bw / 2, sy); ctx.rotate(.16);
            ctx.fillRect(-bw / 2, -bh, bw, bh); ctx.restore();
          } else ctx.fillRect(px, sy - bh, bw, bh);
          if (o.quality < 2) {
            ctx.fillStyle = 'rgba(240,234,214,.55)';
            ctx.fillRect(px, sy - bh + 2, bw, 1);
          }
          px += bw + 1.1;
        }
      }
    }
    ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1.1; ctx.strokeRect(x - w / 2, top, w, 62);
    hatch(ctx, x + w / 2 - 8, top + 2, 7, 58, 3, 'rgba(24,18,14,.85)', .28);
  }
  function pictureDraw(ctx, x, fy, o, rng) {
    const w = 30 + rng() * 10, h = 22 + rng() * 8, top = fy - 76 + rng() * 6;
    ctx.save(); ctx.translate(x, top + h / 2); ctx.rotate((rng() - .5) * .045);
    ctx.fillStyle = 'rgba(30,24,20,.30)'; ctx.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
    ctx.fillStyle = rng() < .5 ? '#6b5138' : '#8a6f42';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#e3d7ba'; ctx.fillRect(-w / 2 + 2.6, -h / 2 + 2.6, w - 5.2, h - 5.2);
    const iw = w - 8, ih = h - 8, kind = rng();
    ctx.save(); ctx.beginPath(); ctx.rect(-iw / 2, -ih / 2, iw, ih); ctx.clip();
    if (kind < .45) { // paisaje desaturado
      const g = ctx.createLinearGradient(0, -ih / 2, 0, ih / 2);
      g.addColorStop(0, '#a9b8b4'); g.addColorStop(.62, '#d9c9a0'); g.addColorStop(1, '#6b7a52');
      ctx.fillStyle = g; ctx.fillRect(-iw / 2, -ih / 2, iw, ih);
      poly(ctx, [[-iw / 2, ih / 2], [-iw / 6, -ih / 6], [iw / 8, ih / 5], [iw / 3, -ih / 4], [iw / 2, ih / 2]],
        'rgba(84,98,84,.85)');
      circle(ctx, iw / 4, -ih / 4, 3.2, 'rgba(232,205,150,.95)');
    } else if (kind < .75) { // retrato borroso, inquietante
      ctx.fillStyle = '#8d8574'; ctx.fillRect(-iw / 2, -ih / 2, iw, ih);
      wash(ctx, 0, -ih / 6, iw * .7, ih * .8, 'rgba(198,168,140,.95)', .8, rng, 4);
      poly(ctx, [[-iw / 3, ih / 2], [-iw / 5, ih / 8], [iw / 5, ih / 8], [iw / 3, ih / 2]], '#4c4a52');
      wash(ctx, 0, -ih / 2.6, iw * .55, ih * .4, 'rgba(62,50,42,.95)', .75, rng, 3);
    } else { // cartel / póster
      ctx.fillStyle = ['#b06a52', '#5d7263', '#4d6373'][Math.floor(rng() * 3)];
      ctx.fillRect(-iw / 2, -ih / 2, iw, ih);
      ctx.fillStyle = 'rgba(240,234,214,.92)';
      ctx.font = 'italic 700 ' + Math.round(ih * .34) + 'px Georgia,serif';
      ctx.textAlign = 'center';
      ctx.fillText(['CAFÉ', 'MAR', '1936', 'LUZ'][Math.floor(rng() * 4)], 0, ih * .12);
      ctx.fillRect(-iw / 3, ih * .24, iw * .66, 1.1);
    }
    ctx.restore();
    ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1; ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function doorDraw(ctx, x, fy, o, rng) {
    const w = 31, top = fy - 66;
    ctx.fillStyle = 'rgba(30,24,20,.32)'; ctx.fillRect(x - w / 2 + 3, top + 3, w + 3, 66);
    ctx.fillStyle = '#4c3a28'; ctx.fillRect(x - w / 2 - 2.6, top - 3, w + 5.2, 69);
    const ajar = rng() < .3;
    if (ajar) { // rendija oscura: algo puede salir
      ctx.fillStyle = '#17130f'; ctx.fillRect(x - w / 2, top, w, 66);
      poly(ctx, [[x - w / 2, top], [x + w / 2 - 9, top + 4], [x + w / 2 - 9, fy - 3], [x - w / 2, fy]],
        '#6b4e34', INK_SOFT, 1);
      ctx.fillStyle = 'rgba(232,192,122,.16)';
      ctx.fillRect(x + w / 2 - 8, top + 5, 6.5, 58);
    } else {
      ctx.fillStyle = '#75563a'; ctx.fillRect(x - w / 2, top, w, 66);
      wash(ctx, x, fy - 33, w, 60, 'rgba(255,240,210,.9)', .10, rng, 4);
      ctx.strokeStyle = 'rgba(46,34,22,.65)'; ctx.lineWidth = 1.2;
      for (const py of [top + 6, top + 26, top + 44]) {
        ctx.strokeRect(x - w / 2 + 5, py, w - 10, py === top + 44 ? 16 : 15);
        ctx.strokeStyle = 'rgba(255,244,220,.22)';
        ctx.strokeRect(x - w / 2 + 6.2, py + 1.2, w - 12.4, (py === top + 44 ? 16 : 15) - 2.4);
        ctx.strokeStyle = 'rgba(46,34,22,.65)';
      }
      ctx.strokeStyle = 'rgba(52,36,22,.35)';
      for (let i = 0; i < 4; i++) line(ctx, x - w / 2 + 4 + i * 7.5, top + 2, x - w / 2 + 4 + i * 7.5, fy - 2,
        'rgba(52,36,22,.28)', .8);
    }
    circle(ctx, x + w / 2 - 6.5, fy - 31, 2.2, '#b39a5e', INK_SOFT, .8);
    ctx.fillStyle = '#3d2f20'; ctx.fillRect(x - w / 2 - 3.4, fy - 2.6, w + 6.8, 2.6);
  }
  function boardDraw(ctx, x, fy, o, rng) {
    // Pizarra / tablón / menú / cruz según tipo.
    const w = 44, h = 30, top = fy - 78;
    ctx.fillStyle = 'rgba(30,24,20,.28)'; ctx.fillRect(x - w / 2 + 3, top + 4, w, h);
    if (o.type === 'colegio') {
      ctx.fillStyle = '#3d4a42'; ctx.fillRect(x - w / 2, top, w, h);
      ctx.strokeStyle = '#6b5138'; ctx.lineWidth = 2.6; ctx.strokeRect(x - w / 2, top, w, h);
      ctx.strokeStyle = 'rgba(240,242,234,.75)'; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        const yy = top + 7 + i * 6;
        ctx.moveTo(x - w / 2 + 5, yy);
        for (let px = 0; px < w - 14; px += 5) ctx.lineTo(x - w / 2 + 5 + px, yy + Math.sin(px * .9 + i * 3) * 1.1);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(240,242,234,.85)'; ctx.font = 'italic 700 8px Georgia,serif';
      ctx.textAlign = 'left'; ctx.fillText('a + b = ?', x - w / 2 + 5, top + 8);
    } else if (['hospital', 'clinica', 'farmacia'].includes(o.type)) {
      ctx.fillStyle = '#e6dfcc'; ctx.fillRect(x - w / 2, top, w, h);
      ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1.1; ctx.strokeRect(x - w / 2, top, w, h);
      ctx.fillStyle = '#9c4438';
      ctx.fillRect(x - 3.4, top + 5, 6.8, 20); ctx.fillRect(x - 10, top + 11.6, 20, 6.8);
      ctx.fillStyle = 'rgba(46,38,34,.65)';
      for (let i = 0; i < 3; i++) ctx.fillRect(x - 15 + i * 2, top + h - 4.6, 26 - i * 5, 1.1);
    } else if (o.type === 'restaurante') {
      ctx.fillStyle = '#33302c'; ctx.fillRect(x - w / 2, top, w, h);
      ctx.strokeStyle = '#8a6f42'; ctx.lineWidth = 2.2; ctx.strokeRect(x - w / 2, top, w, h);
      ctx.fillStyle = '#e8dcc0'; ctx.font = 'italic 700 8.5px Georgia,serif'; ctx.textAlign = 'center';
      ctx.fillText('Menú', x, top + 11);
      ctx.fillStyle = 'rgba(232,220,192,.7)';
      for (let i = 0; i < 3; i++) ctx.fillRect(x - 14, top + 16 + i * 4.6, 28 - i * 6, 1);
    } else { // tablón de anuncios con papeles
      ctx.fillStyle = '#8a7358'; ctx.fillRect(x - w / 2, top, w, h);
      ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 2.4; ctx.strokeRect(x - w / 2, top, w, h);
      for (let i = 0; i < 7; i++) {
        const px = x - w / 2 + 4 + rng() * (w - 15), py = top + 3 + rng() * (h - 14);
        ctx.save(); ctx.translate(px, py); ctx.rotate((rng() - .5) * .3);
        ctx.fillStyle = ['#e9dfc9', '#ddd0ae', '#e2d8c8'][i % 3];
        ctx.fillRect(0, 0, 9, 11);
        ctx.fillStyle = 'rgba(46,38,34,.55)';
        for (let j = 0; j < 3; j++) ctx.fillRect(1.4, 2.4 + j * 2.8, 6.2 - j, .8);
        circle(ctx, 4.5, 1.2, 1, '#9c4438');
        ctx.restore();
      }
    }
  }
  function radiatorDraw(ctx, x, fy) {
    ctx.fillStyle = 'rgba(30,24,20,.25)'; ctx.fillRect(x - 15, fy - 19, 32, 17);
    ctx.fillStyle = '#a8aeac'; ctx.fillRect(x - 15, fy - 21, 31.4, 18);
    ctx.fillStyle = 'rgba(70,76,74,.65)';
    for (let i = 0; i < 7; i++) ctx.fillRect(x - 15 + i * 4.6 + 3.4, fy - 21, 1.2, 18);
    ctx.strokeStyle = 'rgba(46,38,34,.55)'; ctx.lineWidth = .9;
    ctx.strokeRect(x - 15, fy - 21, 31.4, 18);
    line(ctx, x + 16, fy - 6, x + 21, fy - 6, '#7d8380', 2.2);
    circle(ctx, x + 22, fy - 8, 2.6, '#8c5a4a', INK_SOFT, .8);
  }

  // ---------- Fondo completo (devuelve luces en pantalla) ----------
  function drawBackground(ctx, o) {
    const W = o.W || 356, H = o.H || 200;
    const cam = o.cam || 0;
    const type = o.type || 'calle';
    const L = o.light || lightAt(720);
    const quality = o.quality == null ? 0 : o.quality;
    const time = o.time || 0;
    const seed = seedNum(o.seed);
    const floorY = typeof o.floorY === 'function' ? o.floorY : (lv => -lv * LEVEL_H);
    const camY = o.camY == null ? floorY(0) - H + 38 : o.camY;
    const fy = lv => floorY(lv) - camY;               // suelo de planta en pantalla
    const gy = fy(0);
    const indoor = BUILDING.includes(type);
    const forest = FOREST.includes(type), coast = COAST.includes(type);
    let levels = (o.levels && o.levels.length) ? o.levels.slice()
      : Array.from({ length: Math.max(1, o.floors || 1) }, (_, i) => i);
    levels.sort((a, b) => a - b);
    const maxLevel = levels[levels.length - 1];
    // Tejado abierto (cielo) en la planta superior de estos tipos; en iglesia
    // y cabaña la planta alta es coro/altillo interior y conserva pared.
    const ROOF_TYPES = ['hospital', 'hotel', 'oficina', 'estacion', 'piso', 'faro',
      'inicio', 'casa', 'colegio'];
    const roofLevel = (indoor && maxLevel >= 1 &&
      (ROOF_TYPES.includes(type) || (o.floors != null && maxLevel >= o.floors)))
      ? maxLevel : null;
    const lights = [];
    const oo = { type, quality, time };

    // --- Cielo pintado: degradado + lavados + sol/luna + nubes con volumen ---
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, L.skyTop); sky.addColorStop(.68, L.skyBot);
    sky.addColorStop(1, mixHex('#8a7a63', '#5c5648', L.dark));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    const skyRng = rngFrom(seed ^ 0x51ab);
    wash(ctx, W * .24, H * .2, W * .8, 60, 'rgba(255,246,224,.9)', L.night ? .04 : .12, skyRng, 6);
    wash(ctx, W * .8, H * .42, W * .7, 54, L.dusk ? 'rgba(222,138,88,.9)' : 'rgba(120,140,150,.9)',
      L.night ? .05 : .13, skyRng, 5);
    const sx = L.sunX * W, sy = 20 + L.sunY * 66;
    const halo = ctx.createRadialGradient(sx, sy, 3, sx, sy, 84);
    halo.addColorStop(0, L.night ? 'rgba(224,230,240,.42)' : 'rgba(246,224,170,.55)');
    halo.addColorStop(1, 'rgba(246,224,170,0)');
    ctx.fillStyle = halo; ctx.fillRect(sx - 84, sy - 84, 168, 168);
    circle(ctx, sx, sy, L.night ? 10.5 : 14.5, L.night ? '#e9e6d8' : '#ecd9a0', 'rgba(46,38,34,.4)', 1);
    if (L.night) {
      circle(ctx, sx - 3.6, sy - 2.6, 2.6, 'rgba(180,178,164,.8)');
      circle(ctx, sx + 3.8, sy + 4.2, 1.9, 'rgba(180,178,164,.8)');
      ctx.fillStyle = '#eef0e6';
      const nStars = quality === 2 ? 18 : 52;
      for (let i = 0; i < nStars; i++) {
        ctx.globalAlpha = .3 + .62 * Math.abs(Math.sin(time * 1.1 + i * 1.7));
        const stx = hash01(seed + i * 131) * W, sty = hash01(seed + i * 57 + 9) * H * .58;
        ctx.fillRect(stx, sty, i % 9 ? 1.2 : 2, i % 9 ? 1.2 : 2);
      }
      ctx.globalAlpha = 1;
    } else if (quality < 2) { // pájaros lejanos, dos trazos
      ctx.strokeStyle = 'rgba(46,42,40,.62)'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const bx = ((i * 83 + time * (7 + i * 1.6)) % (W + 60)) - 30;
        const by = 26 + (i * 17) % 44 + Math.sin(time * 2 + i * 2) * 2;
        const flap = Math.sin(time * 7 + i * 2.2) * 2.2;
        ctx.beginPath();
        ctx.moveTo(bx - 5, by + flap); ctx.quadraticCurveTo(bx - 1.6, by - 2, bx, by);
        ctx.quadraticCurveTo(bx + 1.6, by - 2, bx + 5, by + flap);
        ctx.stroke();
      }
    }
    // nubes: masa clara arriba, vientre gris tramado abajo
    const nClouds = quality === 2 ? 3 : 6;
    for (let i = 0; i < nClouds; i++) {
      const c = cells(cam + time * 5, 168, W, .10)[i];
      if (!c) break;
      const cy = 18 + hash01(seed + c.i * 31) * 52, cw = 54 + hash01(seed + c.i * 17) * 44;
      const crng = rngFrom(seed + c.i * 7717);
      wash(ctx, c.x, cy, cw, 17, L.night ? 'rgba(66,76,102,.95)' : 'rgba(244,240,228,.95)',
        L.night ? .75 : .88, crng, 6);
      wash(ctx, c.x + 4, cy + 6, cw * .82, 11, L.night ? 'rgba(40,48,72,.95)' : 'rgba(150,158,156,.95)',
        .42, crng, 4);
      if (quality === 0) hatch(ctx, c.x - cw / 2, cy + 5, cw, 7, 3.6, 'rgba(70,78,84,.8)', .18);
    }

    // --- Capas lejanas con niebla entre ellas (profundidad atmosférica) ---
    const horizon = gy + 6;
    if (forest) {
      for (const c of cells(cam, 64, W, .22)) {
        const hgt = 86 + hash01(seed + c.i * 41) * 62;
        pine(ctx, c.x, horizon, hgt / 92, L.night ? '#24382f' : '#54685a', rngFrom(seed + c.i * 13));
      }
      fogBand(ctx, W, horizon - 52, 20, L.night ? .16 : .30, time, quality);
      for (const c of cells(cam, 92, W, .46)) {
        const hgt = 96 + hash01(seed + c.i * 29 + 4) * 54;
        pine(ctx, c.x + 20, horizon + 2, hgt / 92, L.night ? '#1e3028' : '#42563f', rngFrom(seed + c.i * 19));
      }
    } else {
      const farCols = L.night ? ['#2c3348', '#333a50', '#2a3044']
        : ['#93a3a8', '#a89a8c', '#8b9a90', '#b0a28e'];
      for (const c of cells(cam, 96, W, .20)) {
        const bw = 62 + hash01(seed + c.i * 23) * 34;
        const bh = 92 + hash01(seed + c.i * 37) * 104;
        buildingSil(ctx, c.x, horizon, bw, bh, farCols[Math.abs(c.i) % farCols.length],
          rngFrom(seed + c.i * 101), L.night ? .34 : .04, quality);
      }
      fogBand(ctx, W, horizon - 58, 24, L.night ? .15 : .32, time, quality);
      if (!indoor) {
        const midCols = L.night ? ['#343b52', '#3a4054'] : ['#b09478', '#9c8578', '#8fa0a2', '#b3a284'];
        for (const c of cells(cam, 138, W, .48)) {
          if (hash01(seed + c.i * 53) < .3) {
            tree(ctx, c.x + 30, horizon + 3, 1.02, rngFrom(seed + c.i * 61),
              L.night ? ['#2c3d2e', '#35482f', '#2a382a'] : null, quality);
          } else {
            const bw = 74 + hash01(seed + c.i * 43) * 30;
            const bh = 76 + hash01(seed + c.i * 47) * 66;
            buildingSil(ctx, c.x, horizon + 3, bw, bh, midCols[Math.abs(c.i) % midCols.length],
              rngFrom(seed + c.i * 211), L.night ? .42 : .05, quality, quality < 2);
          }
        }
        fogBand(ctx, W, horizon - 30, 15, L.night ? .10 : .20, time, quality);
      }
    }
    // mar / río al fondo
    if (coast) {
      const seaTop = Math.min(gy - 26, H - 30);
      const sg = ctx.createLinearGradient(0, seaTop, 0, gy + 4);
      sg.addColorStop(0, L.night ? '#27455e' : '#6d97a4');
      sg.addColorStop(1, L.night ? '#1c3448' : '#4f7d8c');
      ctx.fillStyle = sg; ctx.fillRect(0, seaTop, W, gy + 4 - seaTop);
      ctx.strokeStyle = 'rgba(240,244,238,.5)'; ctx.lineWidth = 1.1;
      for (let i = 0; i < (quality === 2 ? 5 : 11); i++) {
        const wx = ((i * 67 - cam * .55 + time * 9) % (W + 50) + W + 50) % (W + 50) - 25;
        const wy = seaTop + 5 + (i % 4) * 6.5;
        ctx.beginPath(); ctx.arc(wx, wy, 8.5, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      }
      if (type === 'puerto' || type === 'faro') { // barco varado / faro lejano
        for (const c of cells(cam, 430, W, .5)) {
          poly(ctx, [[c.x - 30, seaTop + 9], [c.x + 34, seaTop + 9], [c.x + 24, seaTop + 17],
            [c.x - 20, seaTop + 17]], 'rgba(58,54,54,.92)', INK_SOFT, 1);
          line(ctx, c.x + 2, seaTop + 9, c.x + 2, seaTop - 26, 'rgba(58,54,54,.92)', 2);
          line(ctx, c.x + 2, seaTop - 24, c.x + 26, seaTop + 8, 'rgba(58,54,54,.6)', .9);
          poly(ctx, [[c.x + 4, seaTop - 22], [c.x + 4, seaTop - 4], [c.x + 20, seaTop - 4]],
            'rgba(226,218,196,.75)');
        }
      }
    }

    if (indoor) drawInterior(ctx, o, oo, { W, H, cam, camY, fy, gy, levels, roofLevel, seed, L, quality, time, lights });
    else drawExteriorGround(ctx, o, oo, { W, H, cam, gy, seed, L, quality, time, lights, forest, coast });

    // Giros L/U: sombra de esquina sobre el fondo (el arco lo pone arquitectura)
    if (o.turns) for (const tx of o.turns) {
      if (tx < -60 || tx > W + 60) continue;
      const tg = ctx.createLinearGradient(tx - 30, 0, tx + 30, 0);
      tg.addColorStop(0, 'rgba(24,20,22,0)');
      tg.addColorStop(.5, 'rgba(24,20,22,.30)');
      tg.addColorStop(1, 'rgba(24,20,22,0)');
      ctx.fillStyle = tg; ctx.fillRect(tx - 30, 0, 60, H);
    }
    return lights;
  }

  function drawInterior(ctx, o, oo, v) {
    const { W, H, cam, fy, levels, roofLevel, seed, L, quality, time, lights } = v;
    const type = oo.type;
    const [wall, accent, pattern] = WALLS[type] || ['#b7a284', '#8a6f52', 'stripes'];
    // de abajo arriba para que el tejado no tape plantas
    const ordered = levels.slice().sort((a, b) => a - b);
    for (const lv of ordered) {
      const floor = fy(lv), ceil = floor - LEVEL_H;
      if (floor < -30 || ceil > H + 30) continue;
      if (lv === roofLevel) { drawRoofBack(ctx, oo, v, floor); continue; }
      if (lv < 0) { drawBasement(ctx, oo, v, floor, ceil); continue; }
      // pared base con lavado de acuarela
      ctx.fillStyle = wall; ctx.fillRect(0, ceil, W, LEVEL_H);
      const wrng = rngFrom(seed + lv * 31337);
      wash(ctx, W * .3, ceil + 40, W * .9, 76, 'rgba(255,246,224,.9)', .13, wrng, 6);
      wash(ctx, W * .78, ceil + 62, W * .7, 62, 'rgba(96,78,60,.9)', .13, wrng, 5);
      wallPattern(ctx, 0, ceil, W, LEVEL_H, pattern, accent, cam + lv * 37, quality);
      // friso / moldura de techo y sombra bajo el techo
      const cg = ctx.createLinearGradient(0, ceil, 0, ceil + 20);
      cg.addColorStop(0, 'rgba(40,32,28,.34)'); cg.addColorStop(1, 'rgba(40,32,28,0)');
      ctx.fillStyle = cg; ctx.fillRect(0, ceil, W, 20);
      ctx.fillStyle = 'rgba(240,234,214,.55)'; ctx.fillRect(0, ceil + 4.5, W, 2.2);
      ctx.fillStyle = accent; ctx.globalAlpha = .55; ctx.fillRect(0, ceil + 8.5, W, 1.6);
      ctx.globalAlpha = 1;
      // zócalo alto / arrimadero en viviendas y hotel
      if (['inicio', 'casa', 'piso', 'hotel', 'restaurante', 'cabana'].includes(type)) {
        ctx.fillStyle = 'rgba(92,68,48,.88)'; ctx.fillRect(0, floor - 27, W, 27);
        ctx.fillStyle = 'rgba(255,244,220,.30)'; ctx.fillRect(0, floor - 27, W, 1.6);
        ctx.strokeStyle = 'rgba(46,34,22,.55)'; ctx.lineWidth = 1;
        for (const c of cells(cam, 58, W, 1, lv * 29)) {
          ctx.strokeRect(c.x + 5, floor - 22.5, 48, 17.5);
          ctx.strokeStyle = 'rgba(255,244,220,.16)';
          ctx.strokeRect(c.x + 6.4, floor - 21.1, 45.2, 14.7);
          ctx.strokeStyle = 'rgba(46,34,22,.55)';
        }
        hatch(ctx, 0, floor - 9, W, 9, 4, 'rgba(30,22,16,.85)', .22);
      }
      // humedad y manchas bajas, grietas
      const hg = ctx.createLinearGradient(0, floor - 24, 0, floor);
      hg.addColorStop(0, 'rgba(70,66,48,0)'); hg.addColorStop(1, 'rgba(70,66,48,.34)');
      ctx.fillStyle = hg; ctx.fillRect(0, floor - 24, W, 24);
      for (const c of cells(cam, 118, W, 1, lv * 53 + 17)) {
        const r = rngFrom(seed + c.i * 719 + lv * 101);
        if (r() < .72) wash(ctx, c.x + 30, floor - 10 - r() * 12, 52, 26,
          'rgba(96,88,58,.9)', .20, r, 4);
        if (quality < 2 && r() < .55) crack(ctx, c.x + 12 + r() * 70, ceil + 10 + r() * 16,
          26 + r() * 34, r, .42);
        if (r() < .4) { // reguero desde el techo
          ctx.fillStyle = 'rgba(96,80,56,.20)';
          ctx.fillRect(c.x + 44 + r() * 30, ceil + 8, 3.2, 30 + r() * 30);
        }
      }
      // decoración por huecos del mundo: ventana cada tres, resto variado
      for (const c of cells(cam, 94, W, 1, lv * 47)) {
        const x = c.x + 47;
        if (x < -56 || x > W + 56) continue;
        const r = rngFrom(seed + c.i * 1543 + lv * 7919);
        const pick = hash01(seed + c.i * 31 + lv * 7);
        if (((c.i + lv) % 3 + 3) % 3 === 0) {
          windowDraw(ctx, x, floor, oo, L, r, lights);
          if (quality < 2 && r() < .6) radiatorDraw(ctx, x + 2, floor);
        } else if (SHOP.includes(type) && pick < .62) shelfDraw(ctx, x, floor, oo, r);
        else if (pick < .34) shelfDraw(ctx, x, floor, oo, r);
        else if (pick < .56) pictureDraw(ctx, x, floor, oo, r);
        else if (pick < .76) doorDraw(ctx, x, floor, oo, r);
        else boardDraw(ctx, x, floor, oo, r);
      }
      // lámparas colgantes: pantalla a floor-74, cabeza del personaje a -62
      for (const c of cells(cam, 188, W, 1, lv * 71 + 40)) {
        const x = c.x + 94;
        if (x < -30 || x > W + 30) continue;
        const sway = quality === 0 ? Math.sin(time * .9 + c.i * 1.7 + lv) * 1.6 : 0;
        const bx = x + sway, bulbY = floor - 70;
        line(ctx, x, ceil + 6, bx, floor - 78, 'rgba(46,38,34,.85)', 1.3);
        circle(ctx, x, ceil + 6, 3, '#54402c', INK_SOFT, .8);
        poly(ctx, [[bx - 11, bulbY - 1], [bx + 11, bulbY - 1], [bx + 5.5, floor - 80],
          [bx - 5.5, floor - 80]], type === 'hospital' || type === 'oficina'
          ? '#7d8a84' : '#96604a', INK_SOFT, 1);
        hatch(ctx, bx + 3, floor - 79, 7, 8, 2.4, 'rgba(40,26,20,.85)', .35);
        circle(ctx, bx, bulbY + 1.6, 3.4, L.night || L.dusk ? '#f2d894' : '#e9e2cc', INK_SOFT, .8);
        if (quality < 2 || L.night) {
          lights.push({ x: bx, y: bulbY + 3, r: L.night ? 104 : 82,
            color: '240,205,140', alpha: L.night ? .66 : L.dusk ? .44 : .20 });
        }
        if ((L.night || L.dusk) && quality < 2) { // cono volumétrico
          const cone = ctx.createLinearGradient(0, bulbY, 0, floor);
          cone.addColorStop(0, 'rgba(246,224,170,.20)');
          cone.addColorStop(1, 'rgba(246,224,170,0)');
          poly(ctx, [[bx - 9, bulbY], [bx + 9, bulbY], [bx + 42, floor], [bx - 42, floor]], cone);
        }
      }
      // rodapié
      ctx.fillStyle = '#4c3a28'; ctx.fillRect(0, floor - 5.5, W, 5.5);
      ctx.fillStyle = 'rgba(255,244,220,.28)'; ctx.fillRect(0, floor - 5.5, W, 1);
    }
  }

  function drawBasement(ctx, oo, v, floor, ceil) {
    const { W, cam, seed, L, quality, time, lights } = v;
    ctx.fillStyle = '#57504a'; ctx.fillRect(0, ceil, W, LEVEL_H);
    const rng = rngFrom(seed ^ 0xba5e);
    wash(ctx, W * .35, ceil + 46, W * .9, 80, 'rgba(30,34,32,.95)', .34, rng, 6);
    wash(ctx, W * .8, ceil + 30, W * .6, 50, 'rgba(150,148,128,.9)', .14, rng, 4);
    wallPattern(ctx, 0, ceil, W, LEVEL_H, 'stone', '#3e3a36', cam, quality);
    // vigas del forjado superior y sombra
    ctx.fillStyle = 'rgba(24,22,24,.42)'; ctx.fillRect(0, ceil, W, 13);
    for (const c of cells(cam, 52, W, 1)) {
      ctx.fillStyle = '#3a332c'; ctx.fillRect(c.x, ceil, 9, 13);
      ctx.fillStyle = 'rgba(255,244,220,.14)'; ctx.fillRect(c.x, ceil + 11.6, 9, 1.4);
    }
    // tuberías con codos, válvulas y óxido
    for (let p = 0; p < 2; p++) {
      const py = ceil + 21 + p * 9;
      ctx.fillStyle = p ? '#6d6a62' : '#7d7a70'; ctx.fillRect(0, py, W, 5.4);
      ctx.fillStyle = 'rgba(255,244,220,.32)'; ctx.fillRect(0, py, W, 1.4);
      ctx.fillStyle = 'rgba(24,22,20,.4)'; ctx.fillRect(0, py + 4, W, 1.4);
      for (const c of cells(cam, 86, W, 1, p * 43)) {
        ctx.fillStyle = '#55524c'; ctx.fillRect(c.x + 40, py - 1.2, 5, 7.8);
        wash(ctx, c.x + 42, py + 8, 12, 14, 'rgba(122,72,44,.95)', .4, rng, 3);
      }
    }
    for (const c of cells(cam, 172, W, 1, 60)) { // válvula roja apagada
      const x = c.x + 86;
      line(ctx, x, ceil + 30, x, ceil + 39, '#55524c', 3);
      ctx.strokeStyle = '#8c4438'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, ceil + 43, 5.4, 0, TAU); ctx.stroke();
      line(ctx, x - 5.4, ceil + 43, x + 5.4, ceil + 43, '#8c4438', 1.6);
      line(ctx, x, ceil + 37.6, x, ceil + 48.4, '#8c4438', 1.6);
    }
    // ventanuco alto con barrotes y haz polvoriento
    for (const c of cells(cam, 236, W, 1, 30)) {
      const x = c.x + 118, top = ceil + 16;
      if (x < -46 || x > W + 46) continue;
      ctx.fillStyle = '#3d3833'; ctx.fillRect(x - 19, top - 2.6, 38, 24);
      const g = ctx.createLinearGradient(0, top, 0, top + 19);
      g.addColorStop(0, L.skyTop); g.addColorStop(1, L.skyBot);
      ctx.fillStyle = g; ctx.fillRect(x - 16, top, 32, 19);
      ctx.fillStyle = '#2c2a28';
      for (let i = -1; i <= 1; i++) ctx.fillRect(x + i * 10 - 1.2, top, 2.4, 19);
      ctx.fillRect(x - 16, top + 8.4, 32, 2.2);
      if (!L.night && quality < 2) {
        const beam = ctx.createLinearGradient(x, top, x + 54, floor);
        beam.addColorStop(0, 'rgba(240,228,190,.26)'); beam.addColorStop(1, 'rgba(240,228,190,0)');
        poly(ctx, [[x - 14, top + 18], [x + 14, top + 18], [x + 66, floor - 2], [x + 18, floor - 2]], beam);
      }
      lights.push({ x, y: top + 10, r: 70, color: L.night ? '150,170,205' : '240,228,190',
        alpha: L.night ? .22 : .34 });
    }
    // humedad, charco con reflejo, telarañas
    const hg = ctx.createLinearGradient(0, floor - 30, 0, floor);
    hg.addColorStop(0, 'rgba(34,40,36,0)'); hg.addColorStop(1, 'rgba(34,40,36,.55)');
    ctx.fillStyle = hg; ctx.fillRect(0, floor - 30, W, 30);
    for (const c of cells(cam, 150, W, 1, 80)) {
      const r = rngFrom(seed + c.i * 337);
      wash(ctx, c.x + 60, floor - 12, 66, 30, 'rgba(52,62,52,.95)', .4, r, 5);
      if (quality < 2) crack(ctx, c.x + 20 + r() * 90, ceil + 34, 34 + r() * 26, r, .5);
      ctx.fillStyle = L.night ? 'rgba(140,165,190,.30)' : 'rgba(190,205,200,.38)';
      ctx.beginPath(); ctx.ellipse(c.x + 66, floor - 2.6, 30, 3.6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(240,244,238,.4)'; ctx.lineWidth = .9;
      ctx.beginPath(); ctx.ellipse(c.x + 66, floor - 2.6, 19 + Math.sin(time * 2 + c.i) * 2, 2.2, 0, 0, TAU); ctx.stroke();
    }
    if (quality === 0) for (const c of cells(cam, 210, W, 1, 10)) { // telaraña
      const x = c.x + 8, y = ceil + 14;
      ctx.strokeStyle = 'rgba(232,230,218,.42)'; ctx.lineWidth = .7;
      for (let i = 0; i <= 4; i++) {
        const a = i / 4 * Math.PI / 2;
        line(ctx, x, y, x + Math.cos(a) * 26, y + Math.sin(a) * 26, 'rgba(232,230,218,.42)', .7);
      }
      for (let r2 = 7; r2 <= 24; r2 += 5.5) {
        ctx.beginPath(); ctx.arc(x, y, r2, 0, Math.PI / 2); ctx.stroke();
      }
    }
    // bombilla desnuda oscilante
    for (const c of cells(cam, 262, W, 1, 130)) {
      const x = c.x + 131;
      if (x < -40 || x > W + 40) continue;
      const sway = Math.sin(time * 1.15 + c.i * 2.1) * 3;
      const bx = x + sway, by = ceil + 34;
      line(ctx, x, ceil + 12, bx, by - 5, 'rgba(30,28,28,.9)', 1.2);
      circle(ctx, bx, by, 4, '#f2d894', INK_SOFT, .8);
      const flick = (hash01(Math.floor(time * 9) + c.i * 17) < .06) ? .35 : 1;
      lights.push({ x: bx, y: by + 2, r: 96, color: '240,205,140', alpha: .58 * flick });
      if (quality < 2) {
        const cone = ctx.createLinearGradient(0, by, 0, floor);
        cone.addColorStop(0, 'rgba(246,224,170,.17)'); cone.addColorStop(1, 'rgba(246,224,170,0)');
        poly(ctx, [[bx - 6, by], [bx + 6, by], [bx + 48, floor], [bx - 48, floor]], cone);
      }
    }
    ctx.fillStyle = '#33302c'; ctx.fillRect(0, floor - 5, W, 5);
  }

  function drawRoofBack(ctx, oo, v, floor) {
    const { W, cam, seed, L, quality, time, lights } = v;
    // parapeto trasero bajo, chimeneas, depósito, antenas, tendedero
    for (const c of cells(cam, 176, W, .82)) {
      const r = rngFrom(seed + c.i * 911);
      const x = c.x + 40;
      if (x < -80 || x > W + 40) continue;
      if (r() < .55) { // chimenea con humo
        ctx.fillStyle = '#7d6558'; ctx.fillRect(x, floor - 40, 17, 40);
        wallPattern(ctx, x, floor - 40, 17, 40, 'brick', '#5d4a40', cam, 2);
        ctx.fillStyle = '#5d4a40'; ctx.fillRect(x - 2, floor - 44, 21, 4.6);
        ctx.fillRect(x + 3, floor - 51, 4.6, 7.6); ctx.fillRect(x + 10, floor - 51, 4.6, 7.6);
        if (quality < 2) for (let i = 0; i < 4; i++) {
          const t = ((time * .14 + i / 4 + hash01(c.i + i)) % 1);
          ctx.save(); ctx.globalAlpha = .20 * (1 - t); ctx.fillStyle = '#cfd4d0';
          ctx.beginPath();
          ctx.ellipse(x + 8 + t * 26, floor - 54 - t * 34, 5 + t * 13, 3.6 + t * 7, 0, 0, TAU);
          ctx.fill(); ctx.restore();
        }
      } else { // casetón / depósito
        ctx.fillStyle = '#6f6258'; ctx.fillRect(x - 6, floor - 34, 34, 34);
        poly(ctx, [[x - 9, floor - 34], [x + 11, floor - 45], [x + 31, floor - 34]], '#54463e', INK_SOFT, 1);
        ctx.fillStyle = '#3d3833'; ctx.fillRect(x + 4, floor - 24, 13, 24);
        circle(ctx, x + 14.4, floor - 12, 1.6, '#b39a5e');
      }
      // antena
      const ax = x + 58;
      line(ctx, ax, floor - 8, ax, floor - 58, 'rgba(52,48,46,.85)', 1.6);
      for (let i = 0; i < 3; i++)
        line(ctx, ax - 10 + i * 2.6, floor - 54 + i * 7, ax + 10 - i * 2.6, floor - 54 + i * 7,
          'rgba(52,48,46,.8)', 1.1);
      if (L.night) { circle(ctx, ax, floor - 59, 1.9, '#c0503f'); // baliza
        lights.push({ x: ax, y: floor - 59, r: 26, color: '210,90,70', alpha: .3 + .25 * Math.sin(time * 2.4) }); }
    }
    // tendedero entre postes con ropa apagada
    for (const c of cells(cam, 300, W, .94, 70)) {
      const x = c.x + 60, sag = 7;
      if (x < -130 || x > W + 20) continue;
      line(ctx, x, floor - 2, x, floor - 44, '#4c4238', 2.4);
      line(ctx, x + 118, floor - 2, x + 118, floor - 44, '#4c4238', 2.4);
      ctx.strokeStyle = 'rgba(52,48,46,.75)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, floor - 43);
      ctx.quadraticCurveTo(x + 59, floor - 43 + sag * 2, x + 118, floor - 43); ctx.stroke();
      const cloth = ['#b8ab90', '#8c9aa4', '#a8897a', '#7d8a74'];
      for (let i = 0; i < 4; i++) {
        const t = .16 + i * .22, px = x + 118 * t;
        const py = floor - 43 + sag * 2 * (1 - Math.pow(2 * t - 1, 2)) * .92;
        const sway = Math.sin(time * 1.6 + i * 1.9 + c.i) * 2.2;
        poly(ctx, [[px - 8, py], [px + 8, py], [px + 7 + sway, py + 17], [px - 7 + sway, py + 17]],
          cloth[i % 4], 'rgba(46,38,34,.45)', .8);
      }
    }
    // parapeto trasero
    ctx.fillStyle = '#8a7a68'; ctx.fillRect(0, floor - 15, W, 15);
    ctx.fillStyle = '#a08c74'; ctx.fillRect(0, floor - 17.5, W, 3);
    ctx.fillStyle = 'rgba(255,244,220,.35)'; ctx.fillRect(0, floor - 17.5, W, 1);
    wallPattern(ctx, 0, floor - 15, W, 15, 'brick', '#6b5a4c', cam, quality);
    hatch(ctx, 0, floor - 7, W, 7, 3.6, 'rgba(40,32,26,.85)', .24);
    for (const c of cells(cam, 128, W, 1, 22)) { // macetas / palomas
      const r = rngFrom(seed + c.i * 271);
      if (r() < .5) {
        poly(ctx, [[c.x + 30, floor - 17], [c.x + 32, floor - 24], [c.x + 40, floor - 24], [c.x + 42, floor - 17]],
          '#96604a', INK_SOFT, .9);
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i - 2) * .45;
          line(ctx, c.x + 36, floor - 24, c.x + 36 + Math.cos(a) * 9, floor - 24 + Math.sin(a) * 9,
            i % 2 ? '#55663f' : '#43543a', 1.8);
        }
      } else if (quality < 2) { // paloma
        const px = c.x + 70 + Math.sin(time * .8 + c.i * 3) * 3, py = floor - 19;
        ctx.fillStyle = '#8b9296';
        ctx.beginPath(); ctx.ellipse(px, py, 5.4, 3.8, -.2, 0, TAU); ctx.fill();
        circle(ctx, px + 5, py - 3.4 + Math.sin(time * 6 + c.i) * .8, 2.3, '#6d7a80', INK_SOFT, .7);
        poly(ctx, [[px - 4, py - 1], [px - 10, py + 1.6], [px - 4, py + 2.6]], '#757d82');
        line(ctx, px + 1, py + 3.4, px + 1, py + 6, '#a86a52', 1);
      }
    }
  }

  function drawExteriorGround(ctx, o, oo, v) {
    const { W, H, cam, gy, seed, L, quality, time, lights, forest, coast } = v;
    const type = oo.type;
    if (gy > H + 10) return;
    const top = Math.max(0, gy);
    const grass = forest || type === 'parque';
    const sand = ['playa', 'costa'].includes(type);
    const water = ['rio', 'mar'].includes(type);
    // primer plano: coches / árboles / farolas sobre la línea de suelo
    if (!forest && !coast) for (const c of cells(cam, 248, W, 1, 30)) {
      if (c.x + 70 < -56 || c.x + 70 > W + 56) continue;
      car(ctx, c.x + 70, gy + 3, rngFrom(seed + c.i * 613), hash01(seed + c.i * 7) < .55);
    }
    if (forest) for (const c of cells(cam, 196, W, 1, 20)) {
      if (c.x + 60 < -60 || c.x + 60 > W + 60) continue;
      if (type === 'bosque' && hash01(seed + c.i * 3) < .5)
        pine(ctx, c.x + 60, gy + 3, 1.14, L.night ? '#22362a' : '#3d5440', rngFrom(seed + c.i * 17));
      else tree(ctx, c.x + 60, gy + 3, 1.06, rngFrom(seed + c.i * 23),
        L.night ? ['#2c3d2e', '#35482f', '#2a382a', '#243428'] : null, quality);
    }
    if (type === 'puerto') for (const c of cells(cam, 220, W, 1, 90)) { // grúa / contenedores
      const x = c.x + 40;
      if (x < -70 || x > W + 20) continue;
      ctx.fillStyle = '#7d6a52'; ctx.fillRect(x, gy - 26, 52, 26);
      ctx.strokeStyle = 'rgba(46,38,34,.6)'; ctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) ctx.strokeRect(x + 3 + i * 8.4, gy - 23, 6.4, 20);
      ctx.fillStyle = '#96604a'; ctx.fillRect(x + 8, gy - 46, 40, 20);
      ctx.strokeRect(x + 8, gy - 46, 40, 20);
      hatch(ctx, x + 36, gy - 46, 12, 46, 3.4, 'rgba(40,28,22,.85)', .26);
    }
    // suelo: cara frontal pintada hasta el borde inferior
    if (water) {
      const g = ctx.createLinearGradient(0, top, 0, H);
      g.addColorStop(0, L.night ? '#27455e' : '#6d97a4'); g.addColorStop(1, '#33566b');
      ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top);
      ctx.strokeStyle = 'rgba(240,244,238,.45)';
      for (let i = 0; i < (quality === 2 ? 6 : 14); i++) {
        const wx = ((i * 59 - cam + time * 12) % (W + 60) + W + 60) % (W + 60) - 30;
        const wy = gy + 8 + (i % 5) * 11;
        if (wy > H - 4) continue;
        ctx.beginPath(); ctx.arc(wx, wy, 10, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      }
    } else if (grass || sand) {
      const g = ctx.createLinearGradient(0, top, 0, H);
      if (grass) { g.addColorStop(0, L.night ? '#33482f' : '#5d7350'); g.addColorStop(.3, '#4c5a3e'); g.addColorStop(1, '#3a3428'); }
      else { g.addColorStop(0, '#c9b184'); g.addColorStop(.35, '#b39a72'); g.addColorStop(1, '#8a7358'); }
      ctx.fillStyle = g; ctx.fillRect(0, top, W, H - top);
      const r = rngFrom(seed ^ 0x9a55);
      wash(ctx, W * .3, gy + 22, W * .8, 40, grass ? 'rgba(140,160,100,.9)' : 'rgba(240,228,190,.9)', .16, r, 6);
      // briznas / guijarros en el borde
      for (const c of cells(cam, 13, W, 1)) {
        const h01 = hash01(seed + c.i * 41);
        if (grass) {
          ctx.strokeStyle = h01 < .5 ? '#6b7f52' : '#43543a'; ctx.lineWidth = 1.3;
          const sway = Math.sin(time * 1.8 + c.i) * 1.6;
          ctx.beginPath(); ctx.moveTo(c.x, gy + 2);
          ctx.quadraticCurveTo(c.x + sway, gy - 4 - h01 * 5, c.x + sway * 1.8, gy - 7 - h01 * 6);
          ctx.stroke();
        } else if (h01 < .4) {
          circle(ctx, c.x, gy + 5 + h01 * 26, 1.6 + h01 * 2, 'rgba(120,102,80,.8)');
        }
      }
      if (grass && quality < 2) for (const c of cells(cam, 87, W, 1, 14)) { // flores apagadas
        if (hash01(seed + c.i * 19) < .45) continue;
        circle(ctx, c.x + 30, gy + 4, 2.1, ['#c9a44e', '#b07a84', '#e3d7ba'][Math.abs(c.i) % 3], INK_SOFT, .7);
        line(ctx, c.x + 30, gy + 6, c.x + 30, gy + 11, '#43543a', 1.2);
      }
      hatch(ctx, 0, Math.max(top, H - 26), W, 26, 4.4, 'rgba(24,22,18,.85)', .20);
    } else { // calle: acera, asfalto, marcas, charcos, grietas
      ctx.fillStyle = '#8d8d88'; ctx.fillRect(0, top, W, 11);
      ctx.fillStyle = 'rgba(255,244,220,.30)'; ctx.fillRect(0, top, W, 1.4);
      ctx.strokeStyle = 'rgba(46,42,40,.5)'; ctx.lineWidth = 1;
      for (const c of cells(cam, 46, W, 1)) line(ctx, c.x, gy, c.x - 3, gy + 11, 'rgba(46,42,40,.5)', 1);
      const g = ctx.createLinearGradient(0, gy + 11, 0, H);
      g.addColorStop(0, L.night ? '#3c4048' : '#5c6066'); g.addColorStop(1, '#33363c');
      ctx.fillStyle = g; ctx.fillRect(0, gy + 11, W, Math.max(0, H - gy - 11));
      const r = rngFrom(seed ^ 0x57ee7);
      wash(ctx, W * .4, gy + 34, W * .9, 46, 'rgba(200,200,196,.9)', .10, r, 6);
      ctx.fillStyle = 'rgba(216,190,120,.75)'; // línea discontinua desgastada
      for (const c of cells(cam, 58, W, 1)) {
        if (gy + 30 < H) ctx.fillRect(c.x, gy + 29, 27, 3.2);
      }
      for (const c of cells(cam, 204, W, 1, 60)) { // charco con reflejo
        const px = c.x + 70, py = gy + 17 + hash01(seed + c.i * 13) * 16;
        if (py > H - 6) continue;
        ctx.fillStyle = L.night ? 'rgba(150,175,205,.42)' : 'rgba(180,205,212,.5)';
        ctx.beginPath(); ctx.ellipse(px, py, 27, 4.6, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(240,244,238,.5)'; ctx.lineWidth = .9;
        ctx.beginPath(); ctx.ellipse(px, py, 16 + Math.sin(time * 1.7 + c.i * 2) * 2.4, 2.8, 0, 0, TAU); ctx.stroke();
        if (L.night || L.dusk) { // reflejo de farola
          ctx.fillStyle = 'rgba(240,205,140,.35)';
          ctx.fillRect(px - 1.6, py - 3, 3.2, 7);
        }
      }
      if (quality < 2) for (const c of cells(cam, 158, W, 1, 24)) {
        const r2 = rngFrom(seed + c.i * 431);
        crack(ctx, c.x + 40 + r2() * 60, gy + 13, 22 + r2() * 20, r2, .4);
      }
      // alcantarilla
      for (const c of cells(cam, 286, W, 1, 120)) {
        const x = c.x + 60;
        if (gy + 24 > H) break;
        ctx.fillStyle = '#2e3034'; rr(ctx, x - 17, gy + 15, 34, 9, 3); ctx.fill();
        ctx.fillStyle = '#4c5054';
        for (let i = 0; i < 5; i++) ctx.fillRect(x - 14 + i * 6.4, gy + 16.6, 3.4, 5.8);
      }
    }
    // farolas y carteles en primer plano
    if (!forest) for (const c of cells(cam, 276, W, 1, 150)) {
      if (c.x + 60 < -40 || c.x + 60 > W + 40) continue;
      const lp = lampPost(ctx, c.x + 60, gy + 2, L.night || L.dusk);
      if (L.night || L.dusk) lights.push({ x: lp.x, y: lp.y, r: 104, color: '240,205,140', alpha: .62 });
      if ((L.night || L.dusk) && quality < 2) {
        const cone = ctx.createLinearGradient(0, lp.y, 0, gy + 4);
        cone.addColorStop(0, 'rgba(246,224,170,.16)'); cone.addColorStop(1, 'rgba(246,224,170,0)');
        poly(ctx, [[lp.x - 8, lp.y], [lp.x + 8, lp.y], [lp.x + 46, gy + 4], [lp.x - 46, gy + 4]], cone);
      }
    }
    if (!forest && !coast) for (const c of cells(cam, 338, W, 1, 210)) {
      const x = c.x + 60, r = rngFrom(seed + c.i * 877);
      if (x < -46 || x > W + 46) continue;
      ctx.fillStyle = '#4c4238'; ctx.fillRect(x - 2, gy - 40, 4, 40);
      const label = ['CAFÉ', 'BAR', 'HOTEL', 'PAN', 'CINE'][Math.floor(r() * 5)];
      ctx.fillStyle = ['#96604a', '#5d7263', '#4d6373', '#a8894e'][Math.floor(r() * 4)];
      rr(ctx, x - 27, gy - 66, 54, 27, 3); ctx.fill();
      wash(ctx, x, gy - 52, 50, 22, 'rgba(255,246,224,.9)', .16, r, 4);
      ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1.2; rr(ctx, x - 27, gy - 66, 54, 27, 3); ctx.stroke();
      ctx.fillStyle = '#f0e8d2'; ctx.font = 'italic 700 13px Georgia,serif'; ctx.textAlign = 'center';
      ctx.fillText(label, x, gy - 48);
      ctx.fillStyle = 'rgba(240,232,210,.65)'; ctx.fillRect(x - 16, gy - 44, 32, 1.1);
    }
    // niebla baja sobre el suelo
    fogBand(ctx, W, gy - 8, 13, L.night ? .14 : L.dusk ? .18 : .10, time, quality);
  }

  // ---------- Arquitectura jugable (todo en pantalla) ----------
  // platforms:[{x1,x2,y,kind,level}] stairs:[{x1,y1,x2,y2}]
  // beams:[{x,y,baseY}] crates:[{x,y,topY}] turns:[screenX]
  function drawArchitecture(ctx, o) {
    o = o || {};
    const quality = o.quality == null ? 0 : o.quality;
    const type = o.type || '';
    // arcos de giro primero (fondo del paso), luego plataformas y resto
    if (o.turns) for (const tx of o.turns) drawTurnArch(ctx, tx, o, quality);
    if (o.platforms) for (const p of o.platforms) drawPlatform(ctx, p, o, quality);
    if (o.stairs) for (const s of o.stairs) drawStairRun(ctx, s.x1, s.y1, s.x2, s.y2, o, quality);
    if (o.crates) for (const c of o.crates) drawCrateStack(ctx, c, quality);
    if (o.beams) for (const b of o.beams) drawBeam(ctx, b, o, quality);
    void type;
  }
  function drawRockPlatform(ctx, x1, x2, y, quality) {
    const w = x2 - x1, r = rngFrom(Math.floor(x1 * 3 + y * 7));
    ctx.fillStyle = 'rgba(26,20,20,.32)';
    ctx.beginPath(); ctx.ellipse((x1 + x2) / 2 + 4, y + 47, w * .54, 5, 0, 0, TAU); ctx.fill();
    const pts = [[x1 + 4, y], [x2 - 4, y]];
    for (let x = x2 - 4; x > x1 + 10; x -= 26) pts.push([x - 8 - r() * 12, y + 16 + r() * 14]);
    pts.push([x1 + 8, y + 44], [x1 - 2, y + 22]);
    const face = ctx.createLinearGradient(0, y, 0, y + 46);
    face.addColorStop(0, '#8d8578'); face.addColorStop(1, '#57504a');
    poly(ctx, pts, face, INK_SOFT, 1.1);
    ctx.strokeStyle = 'rgba(46,42,38,.5)'; ctx.lineWidth = 1;
    for (const yy of [12, 24, 35]) {
      ctx.beginPath(); ctx.moveTo(x1 + 8, y + yy);
      for (let x = x1 + 30; x < x2 - 6; x += 30) ctx.lineTo(x, y + yy + (r() - .5) * 5);
      ctx.stroke();
    }
    hatch(ctx, x2 - w * .34, y + 4, w * .3, 38, 3.4, 'rgba(34,32,30,.85)', .3);
    if (quality < 2) for (let i = 0; i < 4; i++)
      wash(ctx, x1 + 16 + r() * (w - 32), y + 8 + r() * 24, 30, 15, 'rgba(96,110,76,.9)', .34, r, 3);
    ctx.fillStyle = '#6b7a52'; ctx.fillRect(x1 + 2, y - 2.4, w - 4, 3); // musgo/hierba
    ctx.fillStyle = 'rgba(255,246,224,.5)'; ctx.fillRect(x1 + 2, y - 2.4, w - 4, 1);
  }
  function drawCarPlatform(ctx, x1, x2, y, quality) {
    // Fila de coches: se camina sobre los techos (plataforma a -38).
    const r = rngFrom(Math.floor(x1 * 5 + y));
    for (let cx = x1 + 52; cx < x2 + 30; cx += 104) {
      ctx.save(); ctx.translate(cx, y + 38); ctx.scale(1.35, 1.35);
      ctx.translate(-cx, -(y + 38));
      car(ctx, cx, y + 38, rngFrom(Math.floor(cx * 7)), r() < .6);
      ctx.restore();
    }
    void quality;
  }
  function drawPlatform(ctx, p, o, quality) {
    const x1 = Math.min(p.x1, p.x2), x2 = Math.max(p.x1, p.x2), y = p.y;
    const w = x2 - x1, kind = String(p.kind || 'floor').toLowerCase();
    const level = p.level == null ? 0 : p.level;
    const balcony = /balc|terraza|azotea|roof|tejado|pasarela|entreplanta/.test(kind);
    if (/roca|rock/.test(kind)) { drawRockPlatform(ctx, x1, x2, y, quality); return; }
    if (/coche|car/.test(kind)) { drawCarPlatform(ctx, x1, x2, y, quality); return; }
    const ground = /ground|suelo|calle|street|tierra/.test(kind);
    const metal = /metal|rejilla|grate|andamio|scaffold/.test(kind);
    const awning = /toldo|awning|marquesina/.test(kind);
    const shelf = /repisa|shelf|balda/.test(kind);
    const thick = ground ? 11 : balcony ? 7 : shelf || awning ? 5 : 8.5;
    // sombra arrojada sobre la planta inferior
    if (!ground) {
      const sh = ctx.createLinearGradient(0, y + thick, 0, y + thick + 17);
      sh.addColorStop(0, 'rgba(26,20,20,.36)'); sh.addColorStop(1, 'rgba(26,20,20,0)');
      ctx.fillStyle = sh; ctx.fillRect(x1 + 5, y + thick, w, 17);
    }
    // cara frontal de la losa con volumen
    const face = ctx.createLinearGradient(0, y, 0, y + thick);
    if (metal) { face.addColorStop(0, '#6d7276'); face.addColorStop(1, '#42464a'); }
    else if (balcony || ground) { face.addColorStop(0, '#9a8a74'); face.addColorStop(1, '#6b5c4a'); }
    else { face.addColorStop(0, '#8a6a4c'); face.addColorStop(1, '#5d4630'); }
    ctx.fillStyle = face; ctx.fillRect(x1, y, w, thick);
    if (awning) { // lona a franjas apagadas con festón
      for (let x = x1; x < x2; x += 13) {
        ctx.fillStyle = ((x - x1) / 13 | 0) % 2 ? 'rgba(150,96,74,.9)' : 'rgba(226,214,188,.9)';
        ctx.fillRect(x, y - 2.6, Math.min(13, x2 - x), thick + 2.6);
      }
      ctx.fillStyle = 'rgba(46,38,34,.35)';
      for (let x = x1 + 6; x < x2; x += 13) {
        ctx.beginPath(); ctx.arc(x, y + thick, 6, 0, Math.PI); ctx.fill();
      }
    } else if (!metal && !balcony && !ground) { // tarima: tablas y veta
      ctx.strokeStyle = 'rgba(52,36,22,.5)'; ctx.lineWidth = .9;
      ctx.beginPath();
      for (let x = x1 + 17; x < x2; x += 17) { ctx.moveTo(x, y + 1); ctx.lineTo(x - 2, y + thick - 1); }
      ctx.stroke();
      if (quality === 0) {
        ctx.strokeStyle = 'rgba(255,240,210,.20)';
        for (let x = x1 + 6; x < x2; x += 23) line(ctx, x, y + 3, x + 12, y + 3.8, 'rgba(255,240,210,.18)', .8);
      }
    } else if (metal) { // rejilla
      ctx.fillStyle = 'rgba(24,26,28,.65)';
      for (let x = x1 + 4; x < x2 - 3; x += 8) ctx.fillRect(x, y + 1.6, 3.6, thick - 3.2);
    } else { // piedra/hormigón: juntas y desconchones
      ctx.strokeStyle = 'rgba(46,38,34,.45)'; ctx.lineWidth = .9;
      ctx.beginPath();
      for (let x = x1 + 34; x < x2; x += 34) { ctx.moveTo(x, y + 1); ctx.lineTo(x, y + thick - 1); }
      ctx.stroke();
      if (quality < 2) {
        const r = rngFrom(Math.floor(x1 * 7 + y * 13));
        for (let i = 0; i < Math.min(10, w / 34); i++)
          wash(ctx, x1 + r() * w, y + thick / 2, 16, thick, 'rgba(70,60,48,.9)', .3, r, 3);
      }
    }
    // superficie superior y borde iluminado (la línea que pisa el personaje)
    ctx.fillStyle = metal ? '#878d91' : balcony || ground ? '#b3a28a' : '#a37c55';
    ctx.fillRect(x1, y - 2.2, w, 2.6);
    ctx.fillStyle = 'rgba(255,246,224,.75)'; ctx.fillRect(x1, y - 2.2, w, 1);
    ctx.fillStyle = 'rgba(30,24,20,.55)'; ctx.fillRect(x1, y + thick - 1.4, w, 1.4);
    ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1;
    ctx.strokeRect(x1, y - 2.2, w, thick + 2.2);
    // extremos: testero con sombra
    ctx.fillStyle = 'rgba(30,24,20,.30)';
    ctx.fillRect(x1, y - 2.2, 3, thick + 2.2); ctx.fillRect(x2 - 3, y - 2.2, 3, thick + 2.2);
    // ménsulas en balcones/entreplantas/tejado y plataformas altas estrechas
    if ((balcony || (level > 0 && w < 300 && !shelf)) && !ground) {
      const step = 46;
      for (let x = x1 + 14; x < x2 - 6; x += step) {
        poly(ctx, [[x - 5, y + thick], [x + 5, y + thick], [x + 1.6, y + thick + 11],
          [x - 1.6, y + thick + 11]], balcony ? '#7d6c58' : '#5d4630', INK_SOFT, .9);
        hatch(ctx, x, y + thick + 1, 4.6, 9, 2.2, 'rgba(30,24,20,.85)', .3);
      }
      if (/balc|terraza|pasarela/.test(kind) && w > 76) for (const cx of [x1 + 7, x2 - 7]) {
        // columna hasta la planta inferior (92) con capitel y basa
        const base = y + LEVEL_H;
        ctx.fillStyle = '#8a7a68'; ctx.fillRect(cx - 3.2, y + thick, 6.4, base - y - thick);
        ctx.fillStyle = 'rgba(255,244,220,.35)'; ctx.fillRect(cx - 3.2, y + thick, 1.6, base - y - thick);
        ctx.fillStyle = 'rgba(30,24,20,.30)'; ctx.fillRect(cx + 1.4, y + thick, 1.8, base - y - thick);
        ctx.fillStyle = '#776652';
        ctx.fillRect(cx - 5.4, y + thick, 10.8, 4.6);
        ctx.fillRect(cx - 5.4, base - 5, 10.8, 5);
        ctx.strokeStyle = INK_SOFT; ctx.lineWidth = .9;
        ctx.strokeRect(cx - 3.2, y + thick, 6.4, base - y - thick);
      }
    }
    if (awning) for (const cx of [x1 + 8, x2 - 8]) { // postes y tirantes del toldo
      line(ctx, cx, y + thick, cx, y + 56, 'rgba(52,48,46,.9)', 3);
      line(ctx, cx, y + thick, cx + (cx === x1 + 8 ? 15 : -15), y + thick + 21, 'rgba(52,48,46,.85)', 2);
      ctx.fillStyle = 'rgba(26,20,20,.3)';
      ctx.beginPath(); ctx.ellipse(cx + 2, y + 57, 8, 2.4, 0, 0, TAU); ctx.fill();
    }
    if (/entreplanta/.test(kind)) for (const cx of [x1 + 10, x2 - 10]) {
      // tirantes al techo de la planta (la entreplanta cuelga a media altura)
      line(ctx, cx, y - 2, cx, y - 46, 'rgba(52,48,46,.85)', 2.2);
      ctx.fillStyle = '#4c4238'; ctx.fillRect(cx - 4.4, y - 49, 8.8, 3.6);
    }
    // barandilla en plantas altas (balcón/tejado o plataforma estrecha alta)
    const railing = balcony || /barandilla|railing/.test(kind) ||
      (level >= 2 && w < 320 && !ground && !shelf && !awning);
    if (railing && w > 34) {
      const top = y - 21;
      ctx.strokeStyle = 'rgba(52,48,46,.9)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = x1 + 5; x <= x2 - 4; x += 15) { ctx.moveTo(x, y - 2); ctx.lineTo(x, top + 2); }
      ctx.stroke();
      line(ctx, x1 + 2, y - 11, x2 - 2, y - 11, 'rgba(52,48,46,.75)', 1.3);
      // pasamanos de madera con luz
      ctx.fillStyle = '#6b4e34'; rr(ctx, x1, top - 2.4, w, 4.4, 2.2); ctx.fill();
      ctx.fillStyle = 'rgba(255,244,220,.45)'; ctx.fillRect(x1 + 2, top - 2.4, w - 4, 1.1);
      ctx.strokeStyle = INK_SOFT; ctx.lineWidth = .9; rr(ctx, x1, top - 2.4, w, 4.4, 2.2); ctx.stroke();
      for (const cx of [x1 + 3.4, x2 - 3.4]) { // pilastras de esquina
        ctx.fillStyle = '#5d4630'; ctx.fillRect(cx - 2.4, top - 3, 4.8, 21);
        circle(ctx, cx, top - 4.6, 3, '#6b4e34', INK_SOFT, .9);
      }
    }
  }
  function drawStairRun(ctx, x1, y1, x2, y2, o, quality) {
    const dx = x2 - x1, dy = y2 - y1;
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
    const steps = Math.max(3, Math.round(Math.abs(dy) / 11.5));
    const dir = dx >= 0 ? 1 : -1;
    // sombra bajo la escalera
    const sh = ctx.createLinearGradient(0, Math.min(y1, y2), 0, Math.max(y1, y2) + 14);
    sh.addColorStop(0, 'rgba(26,20,20,.10)'); sh.addColorStop(1, 'rgba(26,20,20,.30)');
    ctx.fillStyle = sh;
    poly(ctx, [[x1, y1], [x2, y2], [x2, y2 + 15], [x1, y1 + 15]], sh);
    // zanca (stringer) maciza bajo los peldaños
    poly(ctx, [[x1 - dir * 3, y1 + 3], [x2 + dir * 3, y2 + 3],
      [x2 + dir * 3, y2 + 13], [x1 - dir * 3, y1 + 13]], '#5d4630', INK_SOFT, 1);
    hatch(ctx, Math.min(x1, x2), Math.min(y1, y2) + 6, Math.abs(dx), Math.abs(dy) + 8,
      4, 'rgba(30,22,16,.85)', .16);
    // peldaños: huella iluminada, contrahuella en sombra, bocel
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      const sx0 = lerp(x1, x2, t0), sx1 = lerp(x1, x2, t1);
      const sy = lerp(y1, y2, t1);
      const left = Math.min(sx0, sx1) - 1.6, width = Math.abs(sx1 - sx0) + 3.2;
      ctx.fillStyle = 'rgba(46,34,24,.82)'; // contrahuella
      ctx.fillRect(left + (dir > 0 ? width - 3 : 0), sy, 3, Math.abs(dy) / steps);
      const tread = ctx.createLinearGradient(0, sy - 3.4, 0, sy + 1);
      tread.addColorStop(0, '#a37c55'); tread.addColorStop(1, '#75563a');
      ctx.fillStyle = tread; ctx.fillRect(left, sy - 3.4, width, 4.4);
      ctx.fillStyle = 'rgba(255,246,224,.7)'; ctx.fillRect(left, sy - 3.4, width, 1);
      ctx.strokeStyle = INK_SOFT; ctx.lineWidth = .8; ctx.strokeRect(left, sy - 3.4, width, 4.4);
      if (quality === 0) line(ctx, left + 2, sy - 1.2, left + width - 3, sy - 1.2,
        'rgba(52,36,22,.4)', .7);
    }
    // pasamanos con balaustres
    const railH = 23;
    for (let i = 0; i <= steps; i += 2) {
      const t = i / steps, bx = lerp(x1, x2, t), by = lerp(y1, y2, t);
      line(ctx, bx, by - 3, bx, by - railH + 2, 'rgba(52,48,46,.88)', 1.6);
      circle(ctx, bx, by - railH + 3.4, 1.7, '#6b4e34');
    }
    ctx.strokeStyle = '#6b4e34'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1 - dir * 4, y1 - railH); ctx.lineTo(x2 + dir * 4, y2 - railH); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,220,.5)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(x1 - dir * 4, y1 - railH - 1.4); ctx.lineTo(x2 + dir * 4, y2 - railH - 1.4); ctx.stroke();
    // arranque: pilastra con bola
    ctx.fillStyle = '#5d4630'; ctx.fillRect(x1 - 3, y1 - railH - 2, 6, railH);
    circle(ctx, x1, y1 - railH - 4.6, 3.6, '#75563a', INK_SOFT, .9);
  }
  // drawStairs antiguo (compatibilidad): x en pantalla, floorY de mundo->pantalla
  // ya resuelta por quien llama o función de planta en pantalla.
  function drawStairs(ctx, x, floorY, floors) {
    const n = Math.max(1, (floors || 2) - 1);
    for (let f = 0; f < n; f++) {
      const y0 = floorY(f), y1 = floorY(f + 1);
      drawStairRun(ctx, x - 34, y0, x + 34, y1, {}, 0);
    }
  }
  function drawBeam(ctx, b, o, quality) {
    // Viga baja: b.x centro, b.y cara inferior, b.baseY suelo bajo ella.
    // Ancho real en game.js: 100-170 (hueco libre 44); se acepta b.w o b.x1/x2.
    const w = b.w || (b.x1 != null && b.x2 != null ? Math.abs(b.x2 - b.x1) : 124);
    const thick = 8, x = b.x, y = b.y;
    if (o && /bosque|parque/.test(o.type || '')) { drawBranchBeam(ctx, b, w, quality); return; }
    const steel = o && /taller|almacen|fabrica|estacion|depuradora/.test(o.type || '');
    // sombra en el suelo
    ctx.fillStyle = 'rgba(26,20,20,.30)';
    ctx.beginPath(); ctx.ellipse(x + 4, (b.baseY == null ? y + 40 : b.baseY) + 2, w * .56, 4, 0, 0, TAU); ctx.fill();
    // tirantes al techo de la planta (viga a 44 del suelo, techo a 92)
    for (const hx of [x - w / 2 + 9, x + w / 2 - 9]) {
      line(ctx, hx, y - thick, hx, y - 46, 'rgba(52,48,46,.85)', 2.2);
      ctx.fillStyle = '#4c4238'; ctx.fillRect(hx - 4.4, y - 49, 8.8, 3.6);
    }
    const face = ctx.createLinearGradient(0, y - thick, 0, y);
    if (steel) { face.addColorStop(0, '#6d7276'); face.addColorStop(1, '#3f4347'); }
    else { face.addColorStop(0, '#7d5c3e'); face.addColorStop(1, '#4e3826'); }
    ctx.fillStyle = face; ctx.fillRect(x - w / 2, y - thick, w, thick);
    if (steel) { // ala de perfil I + remaches
      ctx.fillStyle = '#878d91'; ctx.fillRect(x - w / 2, y - thick, w, 2.2);
      ctx.fillRect(x - w / 2, y - 2.2, w, 2.2);
      ctx.fillStyle = '#2e3034';
      for (let rx = x - w / 2 + 6; rx < x + w / 2 - 3; rx += 11) circle(ctx, rx, y - thick / 2, 1.5, '#2e3034');
    } else if (quality < 2) { // veta y nudos
      ctx.strokeStyle = 'rgba(40,28,18,.5)'; ctx.lineWidth = .9;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(x - w / 2 + 3, y - thick + 2 + i * 2.4);
        ctx.quadraticCurveTo(x, y - thick + 1.4 + i * 2.6, x + w / 2 - 3, y - thick + 2.4 + i * 2.2);
        ctx.stroke();
      }
      circle(ctx, x + 12, y - thick / 2, 2.2, 'rgba(40,28,18,.65)');
    }
    ctx.fillStyle = 'rgba(255,246,224,.4)'; ctx.fillRect(x - w / 2, y - thick, w, 1);
    ctx.fillStyle = 'rgba(20,16,14,.6)'; ctx.fillRect(x - w / 2, y - 1.3, w, 1.3);
    ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1; ctx.strokeRect(x - w / 2, y - thick, w, thick);
    // testeros y ménsulas diagonales
    ctx.fillStyle = 'rgba(30,24,20,.4)';
    ctx.fillRect(x - w / 2, y - thick, 3.4, thick); ctx.fillRect(x + w / 2 - 3.4, y - thick, 3.4, thick);
    line(ctx, x - w / 2 + 2, y, x - w / 2 + 16, y - thick - 13, 'rgba(52,48,46,.8)', 2.4);
    line(ctx, x + w / 2 - 2, y, x + w / 2 - 16, y - thick - 13, 'rgba(52,48,46,.8)', 2.4);
    // gancho / cadena colgando (detalle, sin tocar cabezas si hay hueco)
    if (quality === 0) {
      line(ctx, x - 8, y, x - 8, y + 7, 'rgba(52,48,46,.8)', 1.4);
      ctx.strokeStyle = 'rgba(52,48,46,.85)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(x - 8, y + 9.6, 2.8, Math.PI * .2, Math.PI * 1.5); ctx.stroke();
    }
  }
  function drawBranchBeam(ctx, b, w, quality) {
    const x = b.x, y = b.y, r = rngFrom(Math.floor(x * 3));
    ctx.fillStyle = 'rgba(26,20,20,.3)';
    ctx.beginPath(); ctx.ellipse(x + 4, (b.baseY == null ? y + 44 : b.baseY) + 2, w * .54, 4, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#4c3826'; ctx.lineCap = 'round';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x - w / 2, y - 3);
    ctx.quadraticCurveTo(x, y + 2.4, x + w / 2, y - 5); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,220,.3)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x - w / 2 + 4, y - 6.4);
    ctx.quadraticCurveTo(x, y - 1.4, x + w / 2 - 4, y - 8.4); ctx.stroke();
    ctx.strokeStyle = '#41301f'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (const t of [-.34, -.1, .18, .4]) {
      ctx.moveTo(x + w * t, y - 4);
      ctx.quadraticCurveTo(x + w * t + 8, y - 16, x + w * t + 16, y - 24 - r() * 8);
    }
    ctx.stroke();
    const greens = ['#43543a', '#55663f', '#6b7a4a'];
    const blobs = quality === 2 ? 5 : 9;
    for (let i = 0; i < blobs; i++) {
      const bx = x - w / 2 + 12 + r() * (w - 24), by = y - 16 - r() * 17;
      wash(ctx, bx, by, 34, 17, greens[i % 3], .8, r, 3);
    }
    hatch(ctx, x - w / 2 + 8, y - 15, w - 16, 10, 3.4, 'rgba(24,32,20,.8)', .3);
  }
  function drawCrateStack(ctx, c, quality) {
    // c.x centro, c.y base, c.topY parte superior: pila de cajas de madera.
    const totalH = Math.max(14, c.y - c.topY);
    const n = totalH < 47 ? 1 : clamp(Math.round(totalH / 34), 2, 4);
    const ch = totalH / n, w = c.w || 41;
    ctx.fillStyle = 'rgba(26,20,20,.34)';
    ctx.beginPath(); ctx.ellipse(c.x + 3, c.y + 2, w * .62, 4.2, 0, 0, TAU); ctx.fill();
    const r = rngFrom(Math.floor(c.x * 3 + c.y));
    for (let i = 0; i < n; i++) {
      const top = c.y - ch * (i + 1);
      const off = (r() - .5) * 3.4, x = c.x - w / 2 + off;
      const tone = ['#a37c55', '#97744e', '#8a6a4c'][i % 3];
      const face = ctx.createLinearGradient(x, top, x + w, top);
      face.addColorStop(0, tone); face.addColorStop(.72, tone); face.addColorStop(1, '#6b4e34');
      ctx.fillStyle = face; ctx.fillRect(x, top, w, ch);
      // listones horizontales y travesaño diagonal
      ctx.strokeStyle = 'rgba(52,36,22,.6)'; ctx.lineWidth = 1;
      for (let s = 1; s < 3; s++) line(ctx, x, top + ch * s / 3, x + w, top + ch * s / 3, 'rgba(52,36,22,.45)', .9);
      ctx.strokeStyle = 'rgba(90,64,40,.9)'; ctx.lineWidth = 3.4;
      ctx.beginPath();
      if (i % 2) { ctx.moveTo(x + 2, top + ch - 2); ctx.lineTo(x + w - 2, top + 2); }
      else { ctx.moveTo(x + 2, top + 2); ctx.lineTo(x + w - 2, top + ch - 2); }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,244,220,.3)'; ctx.lineWidth = 1;
      ctx.beginPath();
      if (i % 2) { ctx.moveTo(x + 2, top + ch - 3.6); ctx.lineTo(x + w - 2, top + .4); }
      else { ctx.moveTo(x + 2, top + .4); ctx.lineTo(x + w - 2, top + ch - 3.6); }
      ctx.stroke();
      // marco y clavos
      ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 2.6; ctx.strokeRect(x + 1.3, top + 1.3, w - 2.6, ch - 2.6);
      ctx.fillStyle = '#3d2f20';
      for (const [nx, ny] of [[x + 3.4, top + 3.4], [x + w - 3.4, top + 3.4],
        [x + 3.4, top + ch - 3.4], [x + w - 3.4, top + ch - 3.4]]) circle(ctx, nx, ny, 1.1, '#3d2f20');
      if (quality === 0 && i === n - 1) { // rótulo estarcido
        ctx.fillStyle = 'rgba(240,234,214,.55)';
        ctx.font = 'italic 700 7px Georgia,serif'; ctx.textAlign = 'center';
        ctx.fillText(['FRÁGIL', 'CONSERVAS', 'LIBROS', 'MUNICIÓN'][Math.floor(r() * 4)], c.x + off, top + ch / 2 + 2.4);
      }
      hatch(ctx, x + w - 7, top + 2, 6, ch - 4, 2.6, 'rgba(40,28,18,.85)', .26);
    }
    ctx.fillStyle = 'rgba(255,246,224,.5)'; ctx.fillRect(c.x - w / 2, c.topY, w, 1.1);
  }
  function drawTurnArch(ctx, tx, o, quality) {
    // Arco/puerta de giro en L/U: cambio de fondo, sombra y umbral.
    const H = o.H || 200;
    if (tx < -70 || tx > (o.W || 356) + 70) return;
    const w = 56, top = 16;
    // interior del paso: más oscuro y frío que la estancia
    const inner = ctx.createLinearGradient(tx - w / 2, 0, tx + w / 2, 0);
    inner.addColorStop(0, 'rgba(28,30,38,.58)');
    inner.addColorStop(.5, 'rgba(40,42,50,.40)');
    inner.addColorStop(1, 'rgba(24,24,32,.62)');
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(tx - w / 2, H); ctx.lineTo(tx - w / 2, top + 26);
    ctx.arc(tx, top + 26, w / 2, Math.PI, 0);
    ctx.lineTo(tx + w / 2, H); ctx.closePath(); ctx.clip();
    ctx.fillStyle = inner; ctx.fillRect(tx - w / 2, 0, w, H);
    // pared del fondo del pasillo con una puerta lejana entreabierta
    ctx.fillStyle = 'rgba(18,18,24,.5)'; ctx.fillRect(tx - 13, top + 44, 26, H);
    ctx.fillStyle = 'rgba(240,205,140,.20)'; ctx.fillRect(tx + 8, top + 48, 4.6, H - top - 48);
    hatch(ctx, tx - w / 2, top + 30, 13, H - top - 30, 3.4, 'rgba(14,14,20,.9)', .34);
    ctx.restore();
    // jambas con capitel y basa
    for (const side of [-1, 1]) {
      const jx = tx + side * (w / 2 + 4.6);
      ctx.fillStyle = o.indoor ? '#8a7460' : '#7d6c58';
      ctx.fillRect(jx - 4.6, top + 22, 9.2, H - top - 22);
      ctx.fillStyle = 'rgba(255,244,220,.34)'; ctx.fillRect(jx - 4.6, top + 22, 2, H - top - 22);
      ctx.fillStyle = 'rgba(30,24,20,.34)'; ctx.fillRect(jx + 2.6, top + 22, 2, H - top - 22);
      ctx.fillStyle = '#776652';
      ctx.fillRect(jx - 6.4, top + 18, 12.8, 6);       // capitel
      ctx.fillRect(jx - 6.4, H - 12, 12.8, 12);        // basa
      ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1;
      ctx.strokeRect(jx - 4.6, top + 22, 9.2, H - top - 22);
      if (quality < 2) { // juntas de sillería
        ctx.strokeStyle = 'rgba(46,38,34,.4)'; ctx.lineWidth = .9;
        ctx.beginPath();
        for (let y = top + 44; y < H - 14; y += 22) { ctx.moveTo(jx - 4.6, y); ctx.lineTo(jx + 4.6, y); }
        ctx.stroke();
      }
    }
    // arco de dovelas
    ctx.strokeStyle = '#8a7460'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(tx, top + 26, w / 2 + 4.6, Math.PI, 0); ctx.stroke();
    ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(tx, top + 26, w / 2 + 9.2, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(tx, top + 26, w / 2, Math.PI, 0); ctx.stroke();
    if (quality < 2) {
      ctx.strokeStyle = 'rgba(46,38,34,.55)'; ctx.lineWidth = 1;
      for (let i = 1; i < 7; i++) {
        const a = Math.PI + i / 7 * Math.PI;
        line(ctx, tx + Math.cos(a) * (w / 2), top + 26 + Math.sin(a) * (w / 2),
          tx + Math.cos(a) * (w / 2 + 9.2), top + 26 + Math.sin(a) * (w / 2 + 9.2),
          'rgba(46,38,34,.55)', 1);
      }
    }
    // clave del arco y sombra proyectada
    poly(ctx, [[tx - 4.6, top - 4], [tx + 4.6, top - 4], [tx + 3.4, top + 9], [tx - 3.4, top + 9]],
      '#776652', INK_SOFT, 1);
    const sh = ctx.createLinearGradient(tx + w / 2, 0, tx + w / 2 + 34, 0);
    sh.addColorStop(0, 'rgba(24,20,20,.30)'); sh.addColorStop(1, 'rgba(24,20,20,0)');
    ctx.fillStyle = sh; ctx.fillRect(tx + w / 2 + 8, top, 34, H - top);
  }

  // ---------- Atrezo: contenedores y muebles a escala del personaje ----------
  function drawShadow(ctx, x, y, w, alpha) {
    ctx.fillStyle = 'rgba(26,20,24,' + (alpha == null ? .3 : alpha) + ')';
    ctx.beginPath(); ctx.ellipse(x + w * .16, y + 2.2, w * .58, Math.max(3, w * .14), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(26,20,24,' + ((alpha == null ? .3 : alpha) * .55) + ')';
    ctx.beginPath(); ctx.ellipse(x + w * .2, y + 3.4, w * .78, Math.max(4, w * .2), 0, 0, TAU); ctx.fill();
  }
  function woodGrain(ctx, x, y, w, h, quality) {
    if (quality === 2) return;
    ctx.strokeStyle = 'rgba(52,36,22,.34)'; ctx.lineWidth = .8;
    for (let i = 0; i < Math.max(2, h / 11); i++) {
      const yy = y + 4 + i * 10;
      ctx.beginPath(); ctx.moveTo(x + 2, yy);
      ctx.quadraticCurveTo(x + w / 2, yy + 1.8, x + w - 2, yy - .6); ctx.stroke();
    }
  }
  function drawContainerBase(ctx, x, y, kind, looted, time, noSparkle) {
    if (!noSparkle) drawShadow(ctx, x, y, 34, .28);
    ctx.save(); ctx.translate(x, y); if (looted) ctx.globalAlpha = .58;
    if (kind === '🧊') { // nevera alta, casi como el personaje
      const face = ctx.createLinearGradient(-15, 0, 15, 0);
      face.addColorStop(0, '#c3cbc6'); face.addColorStop(.7, '#aeb8b2'); face.addColorStop(1, '#87928c');
      ctx.fillStyle = face; rr(ctx, -15, -58, 30, 58, 3.4); ctx.fill();
      ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1.2; rr(ctx, -15, -58, 30, 58, 3.4); ctx.stroke();
      line(ctx, -15, -39, 15, -39, 'rgba(46,42,40,.65)', 1.4);
      ctx.fillStyle = '#6d7a74'; rr(ctx, 10.4, -35, 3, 13, 1.5); ctx.fill();
      rr(ctx, 10.4, -53, 3, 9, 1.5); ctx.fill();
      wash(ctx, -6, -14, 20, 22, 'rgba(122,96,70,.9)', .28, rngFrom(41), 4); // óxido bajo
      // notas e imanes apagados
      ctx.fillStyle = '#e9dfc9'; ctx.save(); ctx.translate(-7, -48); ctx.rotate(-.06);
      ctx.fillRect(0, 0, 9, 11);
      ctx.fillStyle = 'rgba(46,38,34,.6)';
      for (let i = 0; i < 3; i++) ctx.fillRect(1.4, 2.6 + i * 2.8, 6 - i, .9);
      ctx.restore();
      circle(ctx, -3, -30, 2, '#96604a', INK_SOFT, .7);
      circle(ctx, 4, -26, 2, '#5d7263', INK_SOFT, .7);
      hatch(ctx, 7, -56, 7, 54, 3, 'rgba(40,46,44,.85)', .20);
    } else if (kind === '🗄️') { // armario de dos puertas
      ctx.fillStyle = '#6b4e34'; rr(ctx, -18, -64, 36, 64, 2.4); ctx.fill();
      ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1.2; rr(ctx, -18, -64, 36, 64, 2.4); ctx.stroke();
      ctx.fillStyle = '#75563a'; ctx.fillRect(-15.6, -61.6, 14.6, 59); ctx.fillRect(1, -61.6, 14.6, 59);
      ctx.strokeStyle = 'rgba(46,34,22,.65)';
      for (const px of [-13, 3.6]) for (const py of [-58, -34]) {
        ctx.strokeRect(px, py, 9.4, 19);
        ctx.strokeStyle = 'rgba(255,244,220,.18)'; ctx.strokeRect(px + 1.2, py + 1.2, 7, 16.6);
        ctx.strokeStyle = 'rgba(46,34,22,.65)';
      }
      woodGrain(ctx, -16, -62, 32, 58, 0);
      circle(ctx, -3.4, -31, 2.1, '#b39a5e', INK_SOFT, .8);
      circle(ctx, 3.4, -31, 2.1, '#b39a5e', INK_SOFT, .8);
      ctx.fillStyle = '#4e3826'; ctx.fillRect(-19.4, -66.4, 38.8, 3.4);
      hatch(ctx, 9, -62, 8, 60, 3, 'rgba(30,22,16,.85)', .24);
    } else if (kind === '🧺') { // cesta de mimbre con provisiones
      poly(ctx, [[-19, -27], [19, -27], [14, 0], [-14, 0]], '#a37c55', INK_SOFT, 1.2);
      ctx.strokeStyle = 'rgba(90,64,40,.75)'; ctx.lineWidth = 1.2;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(i * 5.4, -27); ctx.lineTo(i * 4.2, 0); ctx.stroke();
      }
      for (const yy of [-19, -11, -4]) line(ctx, -17 + (yy + 27) * .18, yy, 17 - (yy + 27) * .18, yy,
        'rgba(90,64,40,.7)', 1.3);
      ctx.fillStyle = '#8a6a4c'; rr(ctx, -20, -30.4, 40, 4.6, 2.3); ctx.fill();
      ctx.strokeStyle = INK_SOFT; rr(ctx, -20, -30.4, 40, 4.6, 2.3); ctx.stroke();
      // pan, botella y latas asomando
      poly(ctx, [[-13, -30], [-9, -40], [-2, -40], [-1, -30]], '#c9a44e', INK_SOFT, 1);
      ctx.fillStyle = '#43543a'; rr(ctx, 3, -42, 6.4, 13, 2.4); ctx.fill();
      ctx.fillRect(4.8, -46.4, 2.8, 5);
      ctx.fillStyle = '#e9dfc9'; ctx.fillRect(3.8, -36, 4.8, 4.6);
      circle(ctx, 13, -32, 5, '#96604a', INK_SOFT, 1);
      circle(ctx, -16, -31, 4.4, '#7d8a4a', INK_SOFT, 1);
    } else { // caja de cartón / madera
      const face = ctx.createLinearGradient(-19, 0, 19, 0);
      face.addColorStop(0, '#b08c5e'); face.addColorStop(.72, '#a37c55'); face.addColorStop(1, '#7d5c3e');
      ctx.fillStyle = face; rr(ctx, -19, -31, 38, 31, 2); ctx.fill();
      ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1.2; rr(ctx, -19, -31, 38, 31, 2); ctx.stroke();
      line(ctx, -19, -21, 19, -21, 'rgba(70,50,32,.7)', 1.3);
      line(ctx, 0, -31, 0, -21, 'rgba(70,50,32,.7)', 1.3);
      ctx.fillStyle = 'rgba(226,214,188,.5)'; ctx.fillRect(-3.4, -31, 6.8, 31); // cinta
      ctx.fillStyle = '#e9dfc9'; ctx.fillRect(-14, -16, 14, 9.4);
      ctx.strokeStyle = 'rgba(46,38,34,.55)'; ctx.strokeRect(-14, -16, 14, 9.4);
      ctx.fillStyle = 'rgba(46,38,34,.65)';
      for (let i = 0; i < 3; i++) ctx.fillRect(-12.4, -13.6 + i * 2.8, 10 - i * 2, 1);
      wash(ctx, 10, -7, 18, 13, 'rgba(96,72,48,.9)', .3, rngFrom(7), 4);
      hatch(ctx, 11, -29, 7, 27, 2.8, 'rgba(60,42,26,.85)', .22);
    }
    if (!looted && !noSparkle) { // destello discreto de «aquí hay algo»
      const tw = .4 + .6 * Math.abs(Math.sin(time * 3.2 + x * .7));
      ctx.save(); ctx.globalAlpha = tw;
      const gx = 17, gy2 = -52 + Math.sin(time * 2.6 + x) * 2.4;
      poly(ctx, [[gx, gy2 - 6], [gx + 1.7, gy2 - 1.7], [gx + 6, gy2], [gx + 1.7, gy2 + 1.7],
        [gx, gy2 + 6], [gx - 1.7, gy2 + 1.7], [gx - 6, gy2], [gx - 1.7, gy2 - 1.7]], '#f2e3ae');
      ctx.restore();
    }
    ctx.restore();
  }
  function drawFurnitureBase(ctx, x, y, kind, broken, noShadow) {
    if (!noShadow) drawShadow(ctx, x, y, 46, .26);
    ctx.save(); ctx.translate(x, y);
    if (broken) {
      const r = rngFrom(Math.floor(x * 5 + y));
      for (let i = 0; i < 7; i++) {
        const bx = -24 + i * 7.4, len = 15 + r() * 17, ang = -.5 + r() * .9;
        ctx.save(); ctx.translate(bx, -2); ctx.rotate(ang);
        ctx.fillStyle = i % 2 ? '#8a6a4c' : '#75563a';
        ctx.fillRect(0, -2.2, len, 4.4);
        ctx.strokeStyle = INK_SOFT; ctx.lineWidth = .9; ctx.strokeRect(0, -2.2, len, 4.4);
        poly(ctx, [[len, -2.2], [len + 5, 0], [len, 2.2]], '#c9a878', INK_SOFT, .8);
        ctx.restore();
      }
      poly(ctx, [[-26, 0], [-8, -11], [8, -5], [26, 0]], 'rgba(117,86,58,.92)', INK_SOFT, 1.1);
      hatch(ctx, -20, -9, 40, 9, 3.2, 'rgba(40,28,18,.85)', .26);
      ctx.restore(); return;
    }
    if (kind === '🛋️') { // sofá de dos plazas con cojines hundidos
      ctx.fillStyle = '#5d5468'; rr(ctx, -31, -38, 62, 27, 7); ctx.fill();
      ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1.2; rr(ctx, -31, -38, 62, 27, 7); ctx.stroke();
      for (const cx of [-27, 1]) {
        const g = ctx.createLinearGradient(cx, -34, cx, -13);
        g.addColorStop(0, '#6f6478'); g.addColorStop(1, '#4e4658');
        ctx.fillStyle = g; rr(ctx, cx, -34.5, 26, 20, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(30,26,36,.6)'; rr(ctx, cx, -34.5, 26, 20, 5); ctx.stroke();
        ctx.fillStyle = '#655a6e'; rr(ctx, cx + 1, -17, 24, 10.4, 4); ctx.fill();
        ctx.strokeRect(cx + 1, -17, 24, 10.4);
        circle(ctx, cx + 13, -24, 1.5, 'rgba(30,26,36,.7)');
      }
      ctx.fillStyle = '#4e4658';
      rr(ctx, -35, -29, 10.4, 25, 5); ctx.fill(); rr(ctx, 24.6, -29, 10.4, 25, 5); ctx.fill();
      ctx.strokeStyle = INK_SOFT; rr(ctx, -35, -29, 10.4, 25, 5); ctx.stroke();
      rr(ctx, 24.6, -29, 10.4, 25, 5); ctx.stroke();
      ctx.save(); ctx.translate(-8, -27); ctx.rotate(-.12); // cojín mostaza
      ctx.fillStyle = '#a8894e'; rr(ctx, -8, -7, 16, 14, 3.4); ctx.fill();
      ctx.strokeStyle = INK_SOFT; rr(ctx, -8, -7, 16, 14, 3.4); ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#3d2f20'; ctx.fillRect(-28, -4.6, 4.6, 4.6); ctx.fillRect(23.4, -4.6, 4.6, 4.6);
      hatch(ctx, 14, -36, 16, 30, 3.2, 'rgba(28,24,36,.85)', .24);
    } else if (kind === '🌳') { // tocón con anillos y helechos
      poly(ctx, [[-13, 0], [-10.4, -23], [10.4, -23], [13, 0]], '#6b4e34', INK_SOFT, 1.2);
      ctx.strokeStyle = 'rgba(40,28,18,.55)';
      for (let i = -2; i <= 2; i++) line(ctx, i * 4.6, -2, i * 3.8, -21, 'rgba(40,28,18,.5)', 1);
      ctx.fillStyle = '#c9a878';
      ctx.beginPath(); ctx.ellipse(0, -23, 11.4, 4.4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK_SOFT; ctx.stroke();
      for (const rr2 of [7.6, 4.4]) {
        ctx.strokeStyle = 'rgba(110,82,52,.8)';
        ctx.beginPath(); ctx.ellipse(0, -23, rr2, rr2 * .38, 0, 0, TAU); ctx.stroke();
      }
      for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + side * (.3 + i * .24);
        ctx.strokeStyle = i % 2 ? '#55663f' : '#43543a'; ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.moveTo(side * 14, -2);
        ctx.quadraticCurveTo(side * 14 + Math.cos(a) * 9, -2 + Math.sin(a) * 9,
          side * 14 + Math.cos(a) * 15, -2 + Math.sin(a) * 13 + 4);
        ctx.stroke();
      }
    } else if (kind === '🪵') { // pila de leña
      const r = rngFrom(23);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - (row === 2 ? 1 : 0); i++) {
        const lx = -27 + i * 19 + row * 7, ly = -7 - row * 12.4;
        const g = ctx.createLinearGradient(lx, ly - 6, lx, ly + 6);
        g.addColorStop(0, '#8a6a4c'); g.addColorStop(1, '#5d4630');
        ctx.fillStyle = g; rr(ctx, lx, ly - 6, 31, 12, 6); ctx.fill();
        ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1; rr(ctx, lx, ly - 6, 31, 12, 6); ctx.stroke();
        ctx.fillStyle = '#d9b98a';
        ctx.beginPath(); ctx.ellipse(lx + 28.6, ly, 4.6, 5.6, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(110,82,52,.85)';
        ctx.beginPath(); ctx.ellipse(lx + 28.6, ly, 2.6, 3.4, 0, 0, TAU); ctx.stroke();
        if (r() < .6) line(ctx, lx + 4, ly - 2, lx + 20, ly - 3, 'rgba(52,36,22,.45)', .9);
      }
    } else { // silla de madera con respaldo de lamas
      ctx.fillStyle = '#75563a';
      ctx.fillRect(-14.6, -44, 4.6, 30); ctx.fillRect(10, -44, 4.6, 30);
      for (const yy of [-42, -33.4, -25]) {
        const g = ctx.createLinearGradient(-15, yy, 15, yy);
        g.addColorStop(0, '#8a6a4c'); g.addColorStop(1, '#63482e');
        ctx.fillStyle = g; rr(ctx, -15.4, yy, 30.8, 5.6, 2); ctx.fill();
        ctx.strokeStyle = INK_SOFT; ctx.lineWidth = .9; rr(ctx, -15.4, yy, 30.8, 5.6, 2); ctx.stroke();
      }
      const g2 = ctx.createLinearGradient(-18, 0, 18, 0);
      g2.addColorStop(0, '#97744e'); g2.addColorStop(1, '#6b4e34');
      ctx.fillStyle = g2; rr(ctx, -18, -19.4, 36, 6, 2.4); ctx.fill();
      ctx.strokeStyle = INK_SOFT; rr(ctx, -18, -19.4, 36, 6, 2.4); ctx.stroke();
      ctx.fillStyle = '#5d4630';
      ctx.fillRect(-15.6, -13.6, 4.4, 13.6); ctx.fillRect(11.4, -13.6, 4.4, 13.6);
      line(ctx, -13.4, -6, 13.6, -6, '#4e3826', 2.6);
      hatch(ctx, 6, -18, 11, 5, 2.4, 'rgba(40,28,18,.85)', .3);
    }
    ctx.restore();
  }

  // ---------- Personajes: ~62 unidades, proporciones realistas ----------
  // Origen en los pies; o.dir = 1 mira a la derecha, -1 a la izquierda.
  function shoe(ctx, x, y, color, sole) {
    poly(ctx, [[x - 4.6, y - 3.6], [x + 2.4, y - 4.4], [x + 7.4, y - 2.2],
      [x + 7.8, y], [x - 4.8, y]], color, INK_SOFT, .9);
    ctx.fillStyle = sole || '#e3d7ba'; ctx.fillRect(x - 4.8, y - 1.7, 12.6, 1.7);
    line(ctx, x + .4, y - 4.2, x + 3.4, y - 2.6, 'rgba(240,234,214,.8)', .9);
    line(ctx, x - 1.4, y - 4, x + 1.8, y - 2.4, 'rgba(240,234,214,.65)', .9);
  }
  function handDraw(ctx, x, y, skin, grip) {
    circle(ctx, x, y, 2.9, skin, INK_SOFT, .8);
    ctx.strokeStyle = skin; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let f = 0; f < 3; f++) {
      const a = grip ? .5 + f * .5 : -.25 + f * .42;
      ctx.moveTo(x + 1.8, y - 1.6 + f * 1.7);
      ctx.lineTo(x + 1.8 + Math.cos(a) * 4.2, y - 1.6 + f * 1.7 + Math.sin(a) * 3);
    }
    ctx.stroke();
    hatch(ctx, x - 2.6, y + .6, 5, 2.4, 1.7, 'rgba(90,58,40,.85)', .3);
  }
  function headProfile(ctx, x, y, o) {
    // Cabeza de perfil 3/4: frente, nariz, labios, mentón, mandíbula, oreja.
    const skin = o.skin, s = o.scale || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(o.tilt || 0);
    ctx.beginPath();
    ctx.moveTo(-4.4, 4.8);                       // nuca / mandíbula trasera
    ctx.quadraticCurveTo(-6.2, .6, -5.6, -3.4);   // cráneo trasero
    ctx.quadraticCurveTo(-4.6, -7.6, -.6, -8.4);  // coronilla
    ctx.quadraticCurveTo(3.6, -8.8, 4.9, -5.4);   // frente
    ctx.quadraticCurveTo(5.3, -3.6, 4.9, -2.4);   // entrecejo
    ctx.lineTo(6.9, .4);                          // nariz
    ctx.quadraticCurveTo(5.2, 1.3, 5.4, 2.2);     // bajo la nariz
    ctx.quadraticCurveTo(6.1, 3, 5.3, 3.7);       // labios
    ctx.quadraticCurveTo(6, 5.2, 4.2, 6.1);       // mentón
    ctx.quadraticCurveTo(1.2, 7.4, -1.8, 6.6);    // mandíbula
    ctx.quadraticCurveTo(-3.8, 6, -4.4, 4.8);
    ctx.closePath();
    ctx.fillStyle = skin; ctx.fill();
    ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1; ctx.stroke();
    // volumen: sombra de sien/mejilla tramada + luz de frente
    hatch(ctx, -5.6, -2, 4.6, 8.4, 1.9, 'rgba(96,62,44,.85)', .30);
    ctx.strokeStyle = 'rgba(255,244,220,.55)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(3.4, -7.6); ctx.quadraticCurveTo(5.2, -5, 5, -2.6); ctx.stroke();
    if (o.gaunt) { // pómulo hundido y sien marcada
      ctx.strokeStyle = 'rgba(70,64,48,.65)'; ctx.lineWidth = .9;
      ctx.beginPath(); ctx.moveTo(1.2, 1.8); ctx.quadraticCurveTo(3.4, 3.2, 2.2, 5); ctx.stroke();
      hatch(ctx, .4, 2.2, 4.4, 3.6, 1.6, 'rgba(70,64,48,.85)', .34);
    }
    // oreja
    ctx.strokeStyle = 'rgba(96,62,44,.8)'; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.arc(-1.7, .6, 1.9, -1.2, 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(-1.7, .7, .95, -.8, 1.7); ctx.stroke();
    // pelo con mechones (o calva parcial si o.bald)
    ctx.fillStyle = o.hair;
    ctx.beginPath();
    ctx.moveTo(-5.8, -1.6);
    ctx.quadraticCurveTo(-6.4, -6.4, -2.4, -8.6);
    ctx.quadraticCurveTo(1.8, -10.2, 5.2, -6.8);
    if (o.bald) {
      ctx.quadraticCurveTo(2.4, -7.4, .6, -6.2);
      ctx.quadraticCurveTo(-2.8, -5.4, -4.2, -2.6);
    } else {
      ctx.quadraticCurveTo(4.4, -4.6, 2.8, -5.2);
      ctx.quadraticCurveTo(1.4, -3.9, -.4, -5.4);
      ctx.quadraticCurveTo(-2.2, -4, -3.4, -5.6);
      ctx.quadraticCurveTo(-4.8, -4.2, -5.2, -1.8);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,24,20,.55)'; ctx.lineWidth = .8;
    ctx.beginPath();
    for (let i = 0; i < (o.bald ? 3 : 6); i++) { // mechones sueltos
      const hx = -4.6 + i * 1.8;
      ctx.moveTo(hx, -7.6 + Math.abs(i - 2.5) * .7);
      ctx.quadraticCurveTo(hx - 1.4, -4.6, hx - 2 + (i % 3) * .8, -2.2 + (i % 2) * 1.6);
    }
    ctx.stroke();
    if (o.longHair) { // melena trasera desgreñada
      poly(ctx, [[-5.6, -4], [-8.2, 2], [-6.8, 10.4], [-4.4, 5.4], [-3.6, -1]],
        o.hair, 'rgba(30,24,20,.5)', .8);
    }
    // ceja, ojo, boca según estado
    ctx.strokeStyle = INK; ctx.lineCap = 'round';
    if (o.hurt) {
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(2.2, -2.4); ctx.lineTo(4.8, -.6);
      ctx.moveTo(4.8, -2.4); ctx.lineTo(2.2, -.6); ctx.stroke();
      ctx.fillStyle = '#6e352c';
      ctx.beginPath(); ctx.ellipse(4.4, 4.2, 1.7, 2.1, .2, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK_SOFT; ctx.lineWidth = .8; ctx.stroke();
    } else if (o.zombie) {
      ctx.lineWidth = 1.5; // ceja baja, amenazante
      ctx.beginPath(); ctx.moveTo(1.6, -3.4); ctx.lineTo(5, -2.2); ctx.stroke();
      circle(ctx, 3.6, -.9, 1.75, '#e8e2cc', INK_SOFT, .8);   // ojo velado
      circle(ctx, 4.3, -.9, .78, '#7d2e2a');
      ctx.strokeStyle = 'rgba(96,62,44,.75)'; ctx.lineWidth = .8;
      ctx.beginPath(); ctx.arc(3.6, -.4, 2.3, .25, 2.4); ctx.stroke(); // ojera
      // mandíbula caída con dientes irregulares
      const jaw = o.jaw == null ? 1.8 : o.jaw;
      ctx.fillStyle = '#54303a';
      poly(ctx, [[1.8, 3.4], [5.6, 3.2], [5, 3.4 + jaw + 1.6], [2.4, 4.4 + jaw]], '#54303a', INK_SOFT, .8);
      ctx.fillStyle = '#e3d7ba';
      for (let i = 0; i < 3; i++)
        poly(ctx, [[2.6 + i * 1.25, 3.5], [3.7 + i * 1.25, 3.5], [3.1 + i * 1.25, 5.1]], '#e3d7ba');
      for (let i = 0; i < 2; i++)
        poly(ctx, [[3 + i * 1.4, 4.2 + jaw], [4.1 + i * 1.4, 4.2 + jaw], [3.5 + i * 1.4, 3 + jaw]], '#d9cba6');
      if (o.wound) { // herida en la sien
        wash(ctx, -3.4, -4.6, 6, 6, 'rgba(110,42,40,.95)', .75, rngFrom(3), 3);
        ctx.strokeStyle = 'rgba(110,42,40,.85)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-3, -2.4); ctx.lineTo(-2.4, 2.8); ctx.stroke();
      }
    } else {
      ctx.lineWidth = 1.35; // ceja decidida
      ctx.beginPath(); ctx.moveTo(1.8, -3.2);
      ctx.quadraticCurveTo(3.6, o.angry ? -2.5 : -3.7, 5.1, o.angry ? -2.1 : -3.1); ctx.stroke();
      circle(ctx, 3.9, -1.1, 1.05, '#f4efe0', INK_SOFT, .7);
      circle(ctx, 4.35, -1.1, .55, INK);
      ctx.strokeStyle = 'rgba(96,62,44,.7)'; ctx.lineWidth = .8;
      ctx.beginPath(); ctx.moveTo(2.7, -.2); ctx.quadraticCurveTo(3.9, .5, 5, -.2); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.15;
      ctx.beginPath();
      if (o.angry) { ctx.moveTo(3, 4.5); ctx.lineTo(5.6, 3.9); }        // dientes apretados
      else if (o.tired) { ctx.moveTo(3.2, 4.6); ctx.quadraticCurveTo(4.4, 4.1, 5.6, 4.5); }
      else { ctx.moveTo(3.1, 4.1); ctx.quadraticCurveTo(4.5, 5, 5.7, 3.9); }
      ctx.stroke();
      hatch(ctx, .2, 4.2, 5.6, 2.8, 1.6, 'rgba(62,46,36,.9)', .42); // barba de días
    }
    ctx.restore();
  }

  function drawPlayerBase(ctx, x, y, o) {
    if (!o.noShadow) drawShadow(ctx, x, o.groundY == null ? y : o.groundY, 30, .36);
    ctx.save(); ctx.translate(x, y); ctx.scale(o.dir || 1, 1);
    const crouch = o.crouch ? 1 : 0;
    const air = o.vy !== 0 && o.vy != null;
    const moving = o.moving && !air;
    const bob = moving ? Math.abs(Math.sin(o.walk)) * 1.9 : Math.sin((o.time || 0) * 2) * .5;
    const hipY = -29 + crouch * 11 - bob;
    // Agachado: la cima queda a ~43, bajo la viga de hueco 44 de game.js.
    const lean = (o.running ? .20 : moving ? .09 : .015) + crouch * .58 +
      (o.hurt > 0 ? -.16 : 0) + (air ? .10 : 0);
    const skin = '#c99a76', jacket = '#a85a3c', jacketDk = 'rgba(94,48,32,.85)';
    const jeans = '#3d4c5e', jeansDk = 'rgba(28,38,52,.85)';
    // --- piernas (muslo + pantorrilla + zapatilla) ---
    const stride = o.running ? 15 : 10.5;
    const sw = moving ? Math.sin(o.walk) * stride : 0;
    const liftF = moving ? Math.max(0, Math.cos(o.walk)) * (o.running ? 8 : 5) : 0;
    const liftB = moving ? Math.max(0, -Math.cos(o.walk)) * (o.running ? 8 : 5) : 0;
    let footF, footB, kneeF, kneeB;
    if (air) {
      footF = [11, -13]; kneeF = [8, hipY + 11];
      footB = [-12, -8]; kneeB = [-6, hipY + 13];
    } else if (crouch) {
      footF = [10.4, 0]; kneeF = [14, hipY + 6.4];
      footB = [-11.4, 0]; kneeB = [-3.4, hipY + 9.6];
    } else {
      footF = [sw, -liftF]; kneeF = [sw * .52 + 3.4, hipY + 14.4 - liftF * .5];
      footB = [-sw, -liftB]; kneeB = [-sw * .52 + 2.6, hipY + 14.4 - liftB * .5];
    }
    // pierna trasera más oscura
    seg(ctx, -.8, hipY + 1, kneeB[0], kneeB[1], 8.6, 6.2, '#334254', jeansDk);
    seg(ctx, kneeB[0], kneeB[1], footB[0], footB[1] - 3.4, 6, 4.2, '#334254', jeansDk);
    shoe(ctx, footB[0], footB[1], '#7d7468');
    seg(ctx, .8, hipY + 1, kneeF[0], kneeF[1], 9, 6.6, jeans, jeansDk);
    seg(ctx, kneeF[0], kneeF[1], footF[0], footF[1] - 3.4, 6.4, 4.4, jeans, jeansDk);
    // pliegues del vaquero y bolsillo
    ctx.strokeStyle = 'rgba(220,228,236,.28)'; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(2.4, hipY + 5); ctx.lineTo(kneeF[0] - 1, kneeF[1] - 3); ctx.stroke();
    shoe(ctx, footF[0], footF[1], '#968a76');
    // --- tren superior inclinado desde la cadera ---
    ctx.save(); ctx.translate(0, hipY); ctx.rotate(lean);
    const shoY = -19 + crouch * 3.4; // hombros locales; cima total ~-62
    // mochila a la espalda con solapa, correas y botella
    const pack = ctx.createLinearGradient(-15, 0, -4, 0);
    pack.addColorStop(0, '#4d6058'); pack.addColorStop(1, '#3a4c44');
    ctx.fillStyle = pack; rr(ctx, -15, shoY + 2.6, 10.4, 17.6, 4.4); ctx.fill();
    ctx.strokeStyle = INK_SOFT; ctx.lineWidth = 1; rr(ctx, -15, shoY + 2.6, 10.4, 17.6, 4.4); ctx.stroke();
    ctx.fillStyle = '#5d7263'; rr(ctx, -15, shoY + 3, 10.4, 7.4, 3.6); ctx.fill();
    ctx.strokeStyle = 'rgba(30,38,34,.7)'; rr(ctx, -15, shoY + 3, 10.4, 7.4, 3.6); ctx.stroke();
    ctx.fillStyle = '#a8894e'; ctx.fillRect(-11.4, shoY + 9.4, 3.4, 3);
    ctx.fillStyle = '#7d8a94'; rr(ctx, -16.6, shoY + 13, 3.6, 8.4, 1.7); ctx.fill();
    ctx.strokeStyle = INK_SOFT; rr(ctx, -16.6, shoY + 13, 3.6, 8.4, 1.7); ctx.stroke();
    hatch(ctx, -8.6, shoY + 12, 3.6, 9, 2.2, 'rgba(24,32,28,.85)', .3);
    // brazo trasero (detrás del torso)
    const armSw = moving ? Math.sin(o.walk) * 7 : Math.sin((o.time || 0) * 2) * 1.6;
    let bHand = [-4 - armSw, shoY + 19], bElbow = [-6.4 - armSw * .45, shoY + 11];
    if (o.push > 0) { bHand = [15, shoY + 12.6]; bElbow = [6, shoY + 12]; }
    if (o.attack > 0) { bHand = [-9, shoY + 15]; bElbow = [-7.4, shoY + 9]; }
    seg(ctx, -3.4, shoY + 3.4, bElbow[0], bElbow[1], 6.4, 5, '#8c4a30', jacketDk);
    seg(ctx, bElbow[0], bElbow[1], bHand[0], bHand[1], 4.8, 3.6, '#8c4a30', jacketDk);
    handDraw(ctx, bHand[0], bHand[1], '#b98a64', false);
    // torso: chaqueta con volumen, cremallera, cuello, cinturón, bolsillos
    const torso = ctx.createLinearGradient(-7, shoY, 8, shoY);
    torso.addColorStop(0, '#96502f'); torso.addColorStop(.55, jacket); torso.addColorStop(1, '#8c4a30');
    poly(ctx, [[-6.8, shoY + 1], [-3.4, shoY - 1.6], [4.6, shoY - 1.4], [7.4, shoY + 2.6],
      [6.2, -3], [5.4, 2.6], [-5.6, 2.6], [-6.6, -4]], torso, INK_SOFT, 1.1);
    hatch(ctx, 2.6, shoY + 2, 4.6, 20, 2.6, 'rgba(84,42,28,.85)', .34); // sombra lateral
    ctx.strokeStyle = 'rgba(255,240,214,.4)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(-5.4, shoY + 2); ctx.lineTo(-4.8, 0); ctx.stroke();
    line(ctx, 3.1, shoY + .6, 2.7, 1.4, 'rgba(52,34,24,.8)', 1.5);       // cremallera
    ctx.fillStyle = '#c9b184'; ctx.fillRect(2.2, shoY + 5.4, 1.7, 2.6); // tirador
    poly(ctx, [[-3.6, shoY - 1.8], [4.8, shoY - 1.6], [3.4, shoY + 3.4], [-2.2, shoY + 3.2]],
      '#7d4630', INK_SOFT, .9);                                          // cuello
    ctx.fillStyle = '#5d4630'; ctx.fillRect(-6, .2, 11.8, 3);            // cinturón
    ctx.fillStyle = '#b39a5e'; ctx.fillRect(1.4, .7, 3.2, 2);
    ctx.strokeStyle = 'rgba(70,40,26,.65)'; ctx.lineWidth = .95;         // bolsillos y pliegues
    ctx.strokeRect(-4.8, -7.6, 5.4, 5.4); ctx.strokeRect(3.4, -7.6, 3.4, 5.4);
    ctx.beginPath(); ctx.moveTo(-5.8, shoY + 9); ctx.quadraticCurveTo(-2, shoY + 11, -4.6, -3);
    ctx.moveTo(6.4, shoY + 8); ctx.quadraticCurveTo(4.4, shoY + 13, 5.6, -2); ctx.stroke();
    // correa de la mochila sobre el pecho
    ctx.strokeStyle = '#3a4c44'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-4.6, shoY + 1.4); ctx.lineTo(4.8, -4.6); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,244,220,.3)'; ctx.lineWidth = .9;
    ctx.beginPath(); ctx.moveTo(-4.6, shoY + .4); ctx.lineTo(4.8, -5.6); ctx.stroke();
    // brazo delantero según acción
    let hx = 7 + armSw * .8, hy = shoY + 18.4, ex = 7.4, ey = shoY + 10.4;
    let weaponAng = .72 + (moving ? Math.sin(o.walk) * .16 : Math.sin((o.time || 0) * 2) * .05);
    if (o.attack > 0) {
      const t = 1 - o.attack, ease = t * t * (3 - 2 * t);
      const ang = lerp(-2.35, .8, ease);
      hx = 4 + Math.cos(ang) * 16.5; hy = shoY + 4.4 + Math.sin(ang) * 16.5;
      ex = 4 + Math.cos(ang) * 8.6; ey = shoY + 4.4 + Math.sin(ang) * 8.6;
      weaponAng = ang;
      // estela de tinta y viento, no estallido
      ctx.strokeStyle = 'rgba(240,234,214,.4)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(4, shoY + 4.4, 30, ang - .8, ang - .08); ctx.stroke();
      ctx.strokeStyle = 'rgba(46,38,34,.34)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(4, shoY + 4.4, 35, ang - .62, ang - .14); ctx.stroke();
      ctx.beginPath(); ctx.arc(4, shoY + 4.4, 25, ang - .95, ang - .2); ctx.stroke();
    } else if (o.push > 0) { hx = 18.4; hy = shoY + 9.4; ex = 11; ey = shoY + 9; }
    else if (o.loot > 0) {
      hx = 12.6; hy = shoY + 25 + Math.sin((o.time || 0) * 15) * 2.6;
      ex = 8.4; ey = shoY + 14.6;
    } else if (air) { hx = 12; hy = shoY + 8; ex = 9; ey = shoY + 12; }
    seg(ctx, 4.6, shoY + 3.2, ex, ey, 6.8, 5.2, jacket, jacketDk);
    seg(ctx, ex, ey, hx, hy, 5, 3.7, jacket, jacketDk);
    // puño y mano
    circle(ctx, hx, hy, 3.1, '#7d4630', INK_SOFT, .8);
    handDraw(ctx, hx, hy, skin, !!o.weapon);
    if (o.weapon) { // palo/bate largo, madera con veta y cinta en el mango
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(weaponAng);
      const bat = ctx.createLinearGradient(0, -3, 0, 3);
      bat.addColorStop(0, '#b08c5e'); bat.addColorStop(.55, '#97744e'); bat.addColorStop(1, '#6b4e34');
      poly(ctx, [[-4.4, -2], [24, -3.3], [31, -2.2], [32.4, 0], [31, 2.4], [24, 3.4], [-4.4, 2]],
        bat, INK_SOFT, 1);
      ctx.strokeStyle = 'rgba(70,50,32,.55)'; ctx.lineWidth = .85;
      ctx.beginPath(); ctx.moveTo(-2, -.8); ctx.quadraticCurveTo(14, -1.6, 29, -.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 1.4); ctx.quadraticCurveTo(15, 2, 28, 1.2); ctx.stroke();
      circle(ctx, 19, .4, 1.7, 'rgba(70,50,32,.7)');
      ctx.fillStyle = '#3d3833';
      for (let i = 0; i < 4; i++) ctx.fillRect(-3.6 + i * 2.5, -2.3, 1.7, 4.6);
      hatch(ctx, 20, .8, 11, 2.4, 2.2, 'rgba(60,42,26,.85)', .3);
      ctx.restore();
    }
    // cuello y cabeza pequeña de novela gráfica (cima ~-62 en reposo)
    ctx.fillStyle = '#b98a64'; ctx.fillRect(-1.7, shoY - 5.6, 4.8, 5.6);
    hatch(ctx, 1.1, shoY - 5.6, 2, 5.6, 1.7, 'rgba(96,62,44,.85)', .34);
    headProfile(ctx, 1.5, shoY - 7.6, {
      skin, hair: '#453126', hurt: o.hurt > 0, scale: .66,
      angry: o.attack > 0 || o.push > 0, tired: crouch && !moving,
      tilt: o.hurt > 0 ? -.14 : crouch ? .22 : 0
    });
    ctx.restore();
    ctx.restore();
  }

  function drawZombieBase(ctx, x, y, o) {
    const variant = o.variant || 0;
    const rng = rngFrom(variant * 977 + 13);
    const skins = ['#9aa87e', '#8b9a72', '#a8b08a', '#93a184', '#a29a7c'];
    const skin = skins[variant % skins.length];
    const shirt = 'hsl(' + (o.hue == null ? 90 : o.hue) + ',20%,33%)';
    const shirtDk = 'rgba(34,36,30,.8)';
    const pantsCols = ['#4c4a44', '#54483e', '#3f4a52', '#5a4c42', '#484252'];
    const pants = pantsCols[variant % pantsCols.length];
    const hairCols = ['#33302a', '#54432f', '#7a766c', '#3c3830', '#6b5a44'];
    const hair = hairCols[variant % hairCols.length];
    const bulk = variant % 5 === 4 ? 1.34 : variant % 5 === 2 ? .82 : 1; // gordo / flaco
    const scaleH = .94 + hash01(variant * 31 + 5) * .08;
    if (!o.noShadow) drawShadow(ctx, x, y, o.down || o.dead ? 52 : 30, .34);
    ctx.save(); ctx.translate(x, y); ctx.scale((o.dir || 1) * scaleH, scaleH);
    const time = o.time || 0;
    if (o.dead || o.down) {
      ctx.globalAlpha = o.dead ? .86 : 1;
      if (o.dead) { // charco oscuro bajo la cabeza
        ctx.fillStyle = 'rgba(84,30,34,.55)';
        ctx.beginPath(); ctx.ellipse(24, 1.4, 15, 3.4, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(84,30,34,.4)';
        ctx.beginPath(); ctx.ellipse(13, 2.6, 8, 2.2, 0, 0, TAU); ctx.fill();
      }
      const lift = o.down ? Math.sin(time * 6.4) * 2.6 : 0;
      const twitch = o.down ? Math.sin(time * 9.1) * 1.6 : 0;
      // piernas extendidas, una doblada
      seg(ctx, -4, -7, -19, -5.4, 8.4 * bulk, 6, pants, shirtDk);
      seg(ctx, -19, -5.4, -33, -3.6 + lift * .4, 5.8, 4, pants, shirtDk);
      shoe(ctx, -35, -1.4 + lift * .4, '#4c4238', '#8a7a68');
      seg(ctx, -4, -10.4, -17, -12.6, 8.4 * bulk, 6, pants, shirtDk);
      seg(ctx, -17, -12.6, -29, -15.4 - lift, 5.8, 4, pants, shirtDk);
      shoe(ctx, -31, -13 - lift, '#54483e', '#8a7a68');
      // torso tumbado con desgarro
      poly(ctx, [[-8, -15.4], [13, -14.4], [16, -4.4], [-5, -3.4]], shirt, INK_SOFT, 1.1);
      hatch(ctx, 6, -14, 9, 10, 2.6, 'rgba(30,32,28,.85)', .32);
      poly(ctx, [[-2, -13], [5, -11], [0, -6.4]], skin, 'rgba(70,64,48,.7)', .8);
      if (variant % 3 === 0) wash(ctx, 8, -9, 13, 10, 'rgba(110,42,40,.95)', .6, rng, 4);
      // brazo extendido hacia delante, dedos crispados
      seg(ctx, 12, -11.4, 23, -13.4 + twitch, 5.6 * bulk, 4.2, shirt, shirtDk);
      seg(ctx, 23, -13.4 + twitch, 33, -9.4 + twitch, 4, 3, skin, 'rgba(70,64,48,.8)');
      handDraw(ctx, 34.4, -9 + twitch, skin, false);
      seg(ctx, 11, -6.4, 19, -3.4, 5.4 * bulk, 4, shirt, shirtDk);
      handDraw(ctx, 21, -2.8, skin, false);
      // cabeza de lado
      ctx.save(); ctx.translate(20.4, -9.8); ctx.rotate(.5);
      headProfile(ctx, 0, 0, { skin, hair, zombie: true, gaunt: true,
        bald: variant % 3 === 1, longHair: variant % 4 === 3,
        jaw: o.dead ? .6 : 2.6, wound: variant % 2 === 0, scale: .64 });
      if (o.dead) { // ojos cerrados con X de tinta fina
        ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(2.2, -2.6); ctx.lineTo(5, .2);
        ctx.moveTo(5, -2.6); ctx.lineTo(2.2, .2); ctx.stroke();
      }
      ctx.restore();
      if (o.down) { // aturdido: arcos de tinta y puntos suspensivos
        ctx.strokeStyle = 'rgba(46,38,34,.75)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const a = time * 3.4 + i * 2.1;
          const px = 21 + Math.cos(a) * 12, py = -24 + Math.sin(a) * 3.6;
          ctx.beginPath(); ctx.arc(px, py, 2.6, a, a + 3.6); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(46,38,34,.8)';
        ctx.font = 'italic 700 10px Georgia,serif'; ctx.textAlign = 'center';
        ctx.fillText('…', 21, -29);
      }
      ctx.restore(); return;
    }
    const chase = o.state === 'chase';
    const speed = chase ? 7.2 : 3.3;
    const ph = time * speed + variant * 1.73;
    const bob = Math.abs(Math.sin(ph)) * 1.6;
    const hipY = -28.4 - bob;
    const lean = (chase ? .19 : .11) + Math.sin(ph * .5) * .03;
    // piernas: una arrastra el pie
    const sw = Math.sin(ph) * (chase ? 11 : 7.4);
    const liftF = Math.max(0, Math.cos(ph)) * (chase ? 5.4 : 3.2);
    const footF = [sw, -liftF], kneeF = [sw * .5 + 3, hipY + 14 - liftF * .5];
    const footB = [-sw * .82 - 3.4, 0], kneeB = [-sw * .4 + 1.4, hipY + 14.8];
    seg(ctx, -.8, hipY + 1, kneeB[0], kneeB[1], 8.2 * bulk, 5.8 * bulk, pants, shirtDk);
    seg(ctx, kneeB[0], kneeB[1], footB[0], footB[1] - 3.2, 5.6 * bulk, 3.9, pants, shirtDk);
    shoe(ctx, footB[0], footB[1], '#4c4238', '#8a7a68');
    seg(ctx, .8, hipY + 1, kneeF[0], kneeF[1], 8.6 * bulk, 6.2 * bulk, pants, shirtDk);
    seg(ctx, kneeF[0], kneeF[1], footF[0], footF[1] - 3.2, 6 * bulk, 4.1, pants, shirtDk);
    if (variant % 2 === 0) { // pernera rota: piel y herida
      poly(ctx, [[kneeF[0] - 2, kneeF[1] + 3], [kneeF[0] + 3.4, kneeF[1] + 5],
        [footF[0] + 1, footF[1] - 6]], skin, 'rgba(70,64,48,.7)', .8);
      wash(ctx, kneeF[0] + 1, kneeF[1] + 7, 7, 9, 'rgba(110,42,40,.95)', .55, rng, 3);
    }
    shoe(ctx, footF[0], footF[1], '#54483e', '#8a7a68');
    // tren superior encorvado
    ctx.save(); ctx.translate(0, hipY); ctx.rotate(lean);
    const shoY = -18.6;
    const tw = 6.8 * bulk;
    poly(ctx, [[-tw, shoY + 1.4], [-3, shoY - 1.4], [4.6, shoY - 1.2], [tw + .8, shoY + 3],
      [tw - .6, -2.6], [5, 2.8], [-5.4, 2.8], [-tw + .4, -3.6]], shirt, INK_SOFT, 1.1);
    hatch(ctx, tw - 4.4, shoY + 2, 4.4, 20, 2.6, 'rgba(30,32,28,.85)', .36);
    // costillas / desgarro / mancha
    if (bulk < .9) {
      ctx.strokeStyle = 'rgba(46,44,38,.6)'; ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(-3.4, shoY + 8 + i * 4.4);
        ctx.quadraticCurveTo(1.4, shoY + 10 + i * 4.4, 4.6, shoY + 8.4 + i * 4.4); ctx.stroke();
      }
    }
    poly(ctx, [[-4.4, shoY + 9], [1.4, shoY + 12.4], [-2.4, shoY + 17.4]], skin,
      'rgba(70,64,48,.75)', .9);
    if (variant % 3 === 0) wash(ctx, 2.6, shoY + 7, 11, 13, 'rgba(110,42,40,.95)', .62, rng, 4);
    if (variant % 4 === 1) { // corbata / bufanda suelta
      poly(ctx, [[1.4, shoY + 1], [4.4, shoY + 1], [5.6, shoY + 15], [3, shoY + 18], [2.2, shoY + 8]],
        '#6e3a3a', INK_SOFT, .9);
    }
    // brazos alzados, desacompasados, dedos largos
    const reach = chase ? 19.4 : 16.4;
    const wob1 = Math.sin(ph * 1.13) * 3.8, wob2 = Math.cos(ph * .91) * 3.8;
    const atk = o.atk > 0 ? Math.sin((1 - o.atk) * Math.PI) * 7 : 0;
    const arms = [
      { sx: 3.4, sy: shoY + 3.4, ex: 11, ey: shoY + 6.4 + wob1 * .4, hx: reach + atk, hy: shoY + 4.6 + wob1 },
      { sx: 2.2, sy: shoY + 5, ex: 10, ey: shoY + 12 + wob2 * .4, hx: reach - 3 + atk, hy: shoY + 13 + wob2 }
    ];
    for (const a of arms) {
      seg(ctx, a.sx, a.sy, a.ex, a.ey, 6 * bulk, 4.6 * bulk, shirt, shirtDk);
      seg(ctx, a.ex, a.ey, a.hx, a.hy, 4.2 * bulk, 3, skin, 'rgba(70,64,48,.8)');
      handDraw(ctx, a.hx, a.hy, skin, false);
      ctx.strokeStyle = skin; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let f = -1; f <= 1; f++) { // garras
        ctx.moveTo(a.hx + 3.4, a.hy + f * 2.2);
        ctx.quadraticCurveTo(a.hx + 6.4, a.hy + f * 3, a.hx + 7.6, a.hy + f * 3.8 + 1.4);
      }
      ctx.stroke();
    }
    // cuello largo y cabeza ladeada
    ctx.fillStyle = skin; ctx.fillRect(-1.3, shoY - 5.8, 4.4, 5.8);
    hatch(ctx, 1.3, shoY - 5.8, 1.8, 5.8, 1.6, 'rgba(70,64,48,.85)', .36);
    headProfile(ctx, 2.4, shoY - 7.4, {
      skin, hair, zombie: true, gaunt: true, scale: .64,
      bald: variant % 3 === 1, longHair: variant % 4 === 3,
      jaw: chase || o.atk > 0 ? 3.1 : 1.9, wound: variant % 2 === 0,
      tilt: .17 + Math.sin(ph * .57) * .07
    });
    ctx.restore();
    if (chase && !o.noGrr) { // gruñido en serif itálica, sin bocadillo infantil
      ctx.save(); ctx.translate(17, hipY - 35); ctx.rotate(-.07);
      ctx.font = 'italic 700 10.5px Georgia,"Times New Roman",serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(233,223,201,.88)'; ctx.lineWidth = 3.4;
      ctx.strokeText('¡grr…!', 0, 0);
      ctx.fillStyle = '#7d2e2a'; ctx.fillText('¡grr…!', 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }


  // ---------- Sprites pintados: dibujo encima del vector ----------
  // Los personajes y el atrezo se pre-renderizan por frames a un canvas
  // fuera de pantalla y se les pinta ENCIMA: lavados de acuarela, pinceladas
  // visibles, grano de papel, erosión de pincel seco y borde de tinta
  // irregular (silueta desplazada con jitter). El resultado se cachea en un
  // atlas LRU; en pantalla solo hay un drawImage por personaje.
  const SPRITE_SS = 2.5;                 // supersampling del pre-render
  const spriteCache = new Map();
  const SPRITE_CACHE_MAX = 200;
  let paperTile = null;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h));
    return c;
  }
  // Textura de papel pintado: fibras, manchas, pinceladas secas y grano.
  function getPaperTile() {
    if (paperTile || typeof document === 'undefined') return paperTile;
    const S = 384, c = makeCanvas(S, S), g = c.getContext('2d');
    const rng = rngFrom(20261226);
    g.fillStyle = 'rgba(233,223,201,1)'; g.fillRect(0, 0, S, S);
    // lavados grandes desiguales
    for (let i = 0; i < 46; i++) {
      const x = rng() * S, y = rng() * S, r = 26 + rng() * 96;
      const gr = g.createRadialGradient(x, y, 2, x, y, r);
      const warm = rng() < .62;
      gr.addColorStop(0, warm ? 'rgba(196,164,116,.16)' : 'rgba(120,134,140,.13)');
      gr.addColorStop(1, 'rgba(196,164,116,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // pinceladas secas horizontales/diagonales con borde roto
    for (let i = 0; i < 240; i++) {
      const x = rng() * S, y = rng() * S, len = 14 + rng() * 74;
      const ang = (rng() - .5) * .5 + (rng() < .22 ? .8 : 0);
      const dark = rng() < .55;
      g.strokeStyle = dark ? 'rgba(96,74,52,' + (.05 + rng() * .11) + ')'
        : 'rgba(255,250,232,' + (.06 + rng() * .13) + ')';
      g.lineWidth = .7 + rng() * 3.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y);
      const segs = 3 + Math.floor(rng() * 3);
      for (let k = 1; k <= segs; k++) {
        if (rng() < .24) { // hueco de pincel seco
          g.moveTo(x + Math.cos(ang) * len * k / segs, y + Math.sin(ang) * len * k / segs);
        } else {
          g.lineTo(x + Math.cos(ang) * len * k / segs + (rng() - .5) * 3,
            y + Math.sin(ang) * len * k / segs + (rng() - .5) * 3);
        }
      }
      g.stroke();
    }
    // fibras del papel
    g.lineWidth = .6;
    for (let i = 0; i < 900; i++) {
      const x = rng() * S, y = rng() * S, a = rng() * TAU, l = 2 + rng() * 6;
      g.strokeStyle = rng() < .5 ? 'rgba(150,126,92,.20)' : 'rgba(255,252,240,.24)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    // grano fino + motas de pigmento
    const id = g.getImageData(0, 0, S, S), d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rng() - .5) * 26;
      d[i] += n; d[i + 1] += n * .94; d[i + 2] += n * .84;
    }
    g.putImageData(id, 0, 0);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = 'rgba(84,62,42,' + (.10 + rng() * .25) + ')';
      g.beginPath(); g.arc(rng() * S, rng() * S, .5 + rng() * 1.5, 0, TAU); g.fill();
    }
    paperTile = c;
    return c;
  }

  // Pinta encima de un sprite ya dibujado (coordenadas del canvas, SS aplicado).
  function paintOver(c, seed) {
    const g = c.getContext('2d'), W = c.width, H = c.height;
    const rng = rngFrom(seed);
    g.save();
    g.globalCompositeOperation = 'source-atop';
    // 1) lavados de acuarela: el color deja de ser plano
    const washes = ['rgba(150,96,58,', 'rgba(88,104,110,', 'rgba(196,164,116,',
      'rgba(110,74,88,', 'rgba(70,88,64,', 'rgba(240,226,196,'];
    for (let i = 0; i < 16; i++) {
      const x = rng() * W, y = rng() * H, r = (9 + rng() * 34) * SPRITE_SS;
      const gr = g.createRadialGradient(x, y, 1, x, y, r);
      const col = washes[Math.floor(rng() * washes.length)];
      gr.addColorStop(0, col + (.05 + rng() * .10) + ')');
      gr.addColorStop(.72, col + (.03 + rng() * .05) + ')');
      gr.addColorStop(1, col + '0)');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(x, y, r, r * (.45 + rng() * .5), rng() * TAU, 0, TAU); g.fill();
    }
    // 2) pinceladas visibles siguiendo la forma (claras y oscuras)
    g.lineCap = 'round';
    for (let i = 0; i < 84; i++) {
      const x = rng() * W, y = rng() * H;
      const len = (7 + rng() * 30) * SPRITE_SS;
      const ang = (rng() - .5) * 1.15 + (rng() < .3 ? 1.25 : 0); // sesgo vertical/diagonal
      const light = rng() < .42;
      g.strokeStyle = light ? 'rgba(255,246,222,' + (.05 + rng() * .13) + ')'
        : 'rgba(38,28,24,' + (.05 + rng() * .14) + ')';
      g.lineWidth = (.6 + rng() * 2.6) * SPRITE_SS;
      g.beginPath(); g.moveTo(x, y);
      const mx = x + Math.cos(ang) * len * .5 + (rng() - .5) * 5 * SPRITE_SS;
      const my = y + Math.sin(ang) * len * .5 + (rng() - .5) * 5 * SPRITE_SS;
      if (rng() < .3) g.moveTo(mx, my); // hueco de pincel seco
      g.quadraticCurveTo(mx, my, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      g.stroke();
    }
    // 3) tramado de tinta en la mitad inferior/derecha (sombra pintada)
    g.strokeStyle = 'rgba(40,30,26,.16)'; g.lineWidth = .8 * SPRITE_SS;
    g.beginPath();
    for (let i = 0; i < 46; i++) {
      const x = W * (.34 + rng() * .66), y = H * (.3 + rng() * .7);
      const l = (6 + rng() * 15) * SPRITE_SS;
      g.moveTo(x, y); g.lineTo(x + l * .62, y + l * .78);
    }
    g.stroke();
    // 4) grano de papel encima de todo el dibujo
    const tile = getPaperTile();
    if (tile) {
      g.globalAlpha = .25;
      const pat = g.createPattern(tile, 'repeat');
      g.save();
      g.translate(-rng() * 200, -rng() * 200); g.scale(.55, .55);
      g.fillStyle = pat; g.fillRect(0, 0, (W + 200) / .55, (H + 200) / .55);
      g.restore(); g.globalAlpha = 1;
    }
    // 5) erosión de pincel seco: el pigmento no cubre del todo
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 120; i++) {
      const x = rng() * W, y = rng() * H;
      g.fillStyle = 'rgba(0,0,0,' + (.10 + rng() * .30) + ')';
      g.beginPath();
      g.ellipse(x, y, (.5 + rng() * 1.9) * SPRITE_SS, (.4 + rng() * 1.1) * SPRITE_SS,
        rng() * TAU, 0, TAU);
      g.fill();
    }
    g.restore();
    return c;
  }

  // Compone el sprite final: borde de tinta irregular + dibujo pintado.
  function composePainted(raw, seed) {
    const W = raw.width, H = raw.height;
    const sil = makeCanvas(W, H), sg = sil.getContext('2d');
    sg.drawImage(raw, 0, 0);
    sg.globalCompositeOperation = 'source-in';
    sg.fillStyle = 'rgba(44,34,30,.92)'; sg.fillRect(0, 0, W, H);
    const out = makeCanvas(W, H), og = out.getContext('2d');
    const rng = rngFrom(seed ^ 0x5f3a);
    og.globalAlpha = .20;
    for (let i = 0; i < 6; i++) { // contorno tembloroso, no línea vectorial
      const a = i / 6 * TAU, d = (.4 + rng() * .55) * SPRITE_SS;
      og.drawImage(sil, Math.cos(a) * d, Math.sin(a) * d);
    }
    og.globalAlpha = 1;
    og.drawImage(raw, 0, 0);
    return out;
  }

  // box: {w,h,ax,ay} en unidades de mundo; drawFn pinta con origen en el ancla.
  function paintedSprite(key, box, drawFn) {
    let spr = spriteCache.get(key);
    if (spr) { spriteCache.delete(key); spriteCache.set(key, spr); return spr; }
    const raw = makeCanvas(box.w * SPRITE_SS, box.h * SPRITE_SS);
    const g = raw.getContext('2d');
    g.setTransform(SPRITE_SS, 0, 0, SPRITE_SS, box.ax * SPRITE_SS, box.ay * SPRITE_SS);
    drawFn(g);
    spr = composePainted(paintOver(raw, seedNum(key)), seedNum(key));
    spriteCache.set(key, spr);
    if (spriteCache.size > SPRITE_CACHE_MAX) {
      spriteCache.delete(spriteCache.keys().next().value);
    }
    return spr;
  }
  function blitPainted(ctx, spr, box, x, y, dir) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir || 1, 1);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(spr, -box.ax, -box.ay, box.w, box.h);
    ctx.restore();
  }
  const q = (v, step) => Math.round(v / step) * step;

  const PLAYER_BOX = { w: 146, h: 94, ax: 60, ay: 88 };
  // Pre-generación en tiempo idle del ciclo del jugador: que ningún frame
  // de zancada/ataque se genere en mitad de la acción y dé un tirón.
  let warmStarted = false;
  function warmPlayerSprites() {
    if (warmStarted || typeof document === 'undefined') return;
    warmStarted = true;
    const jobs = [];
    for (const running of [false, true]) for (let f = 0; f < 12; f++)
      jobs.push({ dir: 1, walk: f / 12 * TAU, moving: true, running, crouch: false,
        vy: 0, weapon: true, groundY: 999, attack: 0, push: 0, loot: 0, hurt: 0, time: 0 });
    for (let f = 0; f < 6; f++)
      jobs.push({ dir: 1, walk: 0, moving: false, running: false, crouch: false,
        vy: 0, weapon: true, groundY: 999, attack: Math.max(.08, 1 - f / 6),
        push: 0, loot: 0, hurt: 0, time: 0 });
    const step = () => {
      for (let n = 0; n < 2 && jobs.length; n++) {
        const o = jobs.shift();
        const frame = o.moving ? Math.floor(o.walk / TAU * 12) : -1;
        const key = ['p', frame, o.running ? 1 : 0, 0, 1,
          o.attack > 0 ? Math.max(.08, q(o.attack, 1 / 6)) : 0, 0, 0, 0, 0,
          o.moving ? 1 : 0, frame < 0 ? 0 : 0].join('|');
        if (!spriteCache.has(key))
          paintedSprite(key, PLAYER_BOX, g => drawPlayerBase(g, 0, 0,
            Object.assign({}, o, { noShadow: true })));
      }
      if (jobs.length) schedule();
    };
    const schedule = () => {
      if (typeof requestIdleCallback === 'function')
        requestIdleCallback(step, { timeout: 900 });
      else setTimeout(step, 60);
    };
    schedule();
  }

  function drawPlayer(ctx, x, y, o) {
    warmPlayerSprites();
    drawShadow(ctx, x, o.groundY == null ? y : o.groundY, 30, .36);
    if (typeof document === 'undefined') return drawPlayerBase(ctx, x, y, o);
    // Frame de animación cuantizado: 12 pasos de zancada, ataque en 6, etc.
    const air = o.vy !== 0 && o.vy != null;
    const frame = o.moving && !air
      ? Math.floor((((o.walk % TAU) + TAU) % TAU) / TAU * 12) : -1;
    const o2 = Object.assign({}, o, {
      dir: 1, noShadow: true, groundY: 999,
      walk: frame >= 0 ? frame / 12 * TAU : 0,
      time: q(o.time || 0, .22),
      attack: o.attack > 0 ? Math.max(.08, q(o.attack, 1 / 6)) : 0,
      push: o.push > 0 ? Math.max(.25, q(o.push, .34)) : 0,
      loot: o.loot > 0 ? 1 : 0,
      hurt: o.hurt > 0 ? 1 : 0,
      vy: air ? (o.vy < 0 ? -60 : 60) : 0
    });
    const key = ['p', frame, o.running ? 1 : 0, o.crouch ? 1 : 0, o.weapon ? 1 : 0,
      o2.attack, o2.push, o2.loot, o2.hurt, o2.vy, o.moving ? 1 : 0,
      frame < 0 ? o2.time : 0].join('|');
    const spr = paintedSprite(key, PLAYER_BOX, g => drawPlayerBase(g, 0, 0, o2));
    blitPainted(ctx, spr, PLAYER_BOX, x, y, o.dir || 1);
  }

  const ZOMBIE_BOX = { w: 126, h: 94, ax: 58, ay: 88 };
  function drawZombie(ctx, x, y, o) {
    drawShadow(ctx, x, y, o.down || o.dead ? 52 : 30, .34);
    if (typeof document === 'undefined') return drawZombieBase(ctx, x, y, o);
    const variant = o.variant || 0;
    const state = o.dead ? 'dead' : o.down ? 'down' : o.state === 'chase' ? 'chase' : 'wander';
    const speed = state === 'chase' ? 7.2 : 3.3;
    const frame = state === 'dead' ? 0
      : Math.floor((((o.time || 0) * speed + variant * 1.73) % TAU + TAU) % TAU / TAU * 10);
    const o2 = Object.assign({}, o, {
      dir: 1, noShadow: true, noGrr: true,
      time: state === 'dead' ? 0 : (frame / 10 * TAU - variant * 1.73) / speed,
      atk: o.atk > 0 ? Math.max(.2, q(o.atk, .34)) : 0
    });
    const key = ['z', variant, Math.round((o.hue == null ? 90 : o.hue) / 24),
      state, frame, o2.atk].join('|');
    const spr = paintedSprite(key, ZOMBIE_BOX, g => drawZombieBase(g, 0, 0, o2));
    blitPainted(ctx, spr, ZOMBIE_BOX, x, y, o.dir || 1);
    if (state === 'chase') { // gruñido sin espejar, encima del sprite
      ctx.save(); ctx.translate(x + 17 * (o.dir || 1), y - 63); ctx.rotate(-.07 * (o.dir || 1));
      ctx.font = 'italic 700 10.5px Georgia,"Times New Roman",serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(233,223,201,.88)'; ctx.lineWidth = 3.4;
      ctx.strokeText('¡grr…!', 0, 0);
      ctx.fillStyle = '#7d2e2a'; ctx.fillText('¡grr…!', 0, 0);
      ctx.restore();
    }
  }

  const PROP_BOX = { w: 104, h: 88, ax: 52, ay: 82 };
  function drawContainer(ctx, x, y, kind, looted, time) {
    drawShadow(ctx, x, y, 34, .28);
    if (typeof document === 'undefined') return drawContainerBase(ctx, x, y, kind, looted, time);
    const key = 'c|' + kind + '|' + (looted ? 1 : 0);
    const spr = paintedSprite(key, PROP_BOX,
      g => drawContainerBase(g, 0, 0, kind, looted, 0, true));
    blitPainted(ctx, spr, PROP_BOX, x, y, 1);
    if (!looted) { // destello animado fuera del sprite cacheado
      const tw = .4 + .6 * Math.abs(Math.sin(time * 3.2 + x * .7));
      ctx.save(); ctx.translate(x, y); ctx.globalAlpha = tw;
      const gx = 17, gy2 = -52 + Math.sin(time * 2.6 + x) * 2.4;
      poly(ctx, [[gx, gy2 - 6], [gx + 1.7, gy2 - 1.7], [gx + 6, gy2], [gx + 1.7, gy2 + 1.7],
        [gx, gy2 + 6], [gx - 1.7, gy2 + 1.7], [gx - 6, gy2], [gx - 1.7, gy2 - 1.7]], '#f2e3ae');
      ctx.restore();
    }
  }
  function drawFurniture(ctx, x, y, kind, broken) {
    drawShadow(ctx, x, y, 46, .26);
    if (typeof document === 'undefined') return drawFurnitureBase(ctx, x, y, kind, broken);
    const key = 'f|' + kind + '|' + (broken ? 1 : 0);
    const spr = paintedSprite(key, PROP_BOX,
      g => drawFurnitureBase(g, 0, 0, kind, broken, true));
    blitPainted(ctx, spr, PROP_BOX, x, y, 1);
  }

  // ---------- Partículas y onomatopeyas de novela gráfica ----------
  function createFx() {
    const parts = [], pops = [];
    function spawn(x, y, o) {
      parts.push(Object.assign({ x, y, vx: 0, vy: 0, g: 0, life: .6, t: 0, size: 3,
        color: '#e9dfc9', shape: 'circle', rot: Math.random() * TAU, vr: 0 }, o));
    }
    return {
      burst(x, y, kind, n, quality) {
        n = Math.round(n * (quality === 2 ? .32 : quality === 1 ? .62 : 1));
        for (let i = 0; i < n; i++) {
          const a = Math.random() * TAU, sp = 24 + Math.random() * 80;
          if (kind === 'blood') spawn(x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 36, g: 205,
            life: .5 + Math.random() * .42, size: 1.8 + Math.random() * 3.2,
            color: ['#7d2e2a', '#96604a', '#5e2226'][i % 3], shape: 'drop' });
          else if (kind === 'dust') spawn(x + (Math.random() - .5) * 30, y - Math.random() * 9,
            { vx: (Math.random() - .5) * 38, vy: -11 - Math.random() * 27, g: -13,
              life: .75 + Math.random() * .75, size: 4.4 + Math.random() * 7.4,
              color: 'rgba(199,182,150,.5)', shape: 'puff' });
          else if (kind === 'splinter') spawn(x, y, { vx: Math.cos(a) * sp * 1.3, vy: Math.sin(a) * sp - 56, g: 275,
            life: .55 + Math.random() * .42, size: 5.4 + Math.random() * 6.4,
            color: i % 2 ? '#97744e' : '#75563a', shape: 'chip', vr: (Math.random() - .5) * 15 });
          else if (kind === 'sparkle') spawn(x + (Math.random() - .5) * 34, y - Math.random() * 30,
            { vx: (Math.random() - .5) * 17, vy: -20 - Math.random() * 25, g: -7,
              life: .65 + Math.random() * .6, size: 2.6 + Math.random() * 3,
              color: '#e8d9a8', shape: 'glint' });
          else if (kind === 'leaf') spawn(x, y, { vx: 15 + Math.random() * 27, vy: 11 + Math.random() * 19, g: 6,
            life: 2.7, size: 3.4 + Math.random() * 3.2,
            color: ['#6b7a4a', '#b08c4e', '#96604a'][i % 3], shape: 'leaf', vr: (Math.random() - .5) * 7 });
          else if (kind === 'mote') spawn(x, y, { vx: 4 + Math.random() * 9, vy: (Math.random() - .5) * 7, g: 0,
            life: 3.4, size: 1.2 + Math.random() * 1.5, color: 'rgba(246,232,196,.55)', shape: 'circle' });
        }
        if (parts.length > 380) parts.splice(0, parts.length - 380);
      },
      pop(x, y, text, color) {
        pops.push({ x, y, text, color: color || '#8c4438', t: 0, life: 1.02,
          rot: (Math.random() - .5) * .16 });
        if (pops.length > 6) pops.shift();
      },
      update(dt) {
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i]; p.t += dt;
          if (p.t >= p.life) { parts.splice(i, 1); continue; }
          p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
          if (p.shape === 'leaf') p.x += Math.sin(p.t * 5 + p.rot) * 22 * dt;
        }
        for (let i = pops.length - 1; i >= 0; i--) {
          pops[i].t += dt; pops[i].y -= 21 * dt;
          if (pops[i].t >= pops[i].life) pops.splice(i, 1);
        }
      },
      draw(ctx) {
        for (const p of parts) {
          const a = 1 - p.t / p.life;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.globalAlpha = Math.min(1, a * 1.6);
          ctx.fillStyle = p.color;
          if (p.shape === 'puff') {
            ctx.beginPath(); ctx.arc(0, 0, p.size * (1.65 - a * .65), 0, TAU); ctx.fill();
            ctx.globalAlpha *= .55;
            ctx.beginPath(); ctx.arc(p.size * .5, -p.size * .3, p.size * .8, 0, TAU); ctx.fill();
          } else if (p.shape === 'chip') {
            ctx.fillRect(-p.size / 2, -1.4, p.size, 2.8);
            ctx.fillStyle = 'rgba(46,34,22,.5)'; ctx.fillRect(-p.size / 2, .6, p.size, .8);
          } else if (p.shape === 'glint') { // destello de cuatro puntas, fino
            poly(ctx, [[0, -p.size], [p.size * .22, -p.size * .22], [p.size, 0],
              [p.size * .22, p.size * .22], [0, p.size], [-p.size * .22, p.size * .22],
              [-p.size, 0], [-p.size * .22, -p.size * .22]], p.color);
          } else if (p.shape === 'leaf') {
            ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * .44, 0, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(46,42,30,.55)'; ctx.lineWidth = .8;
            ctx.beginPath(); ctx.moveTo(-p.size, 0); ctx.lineTo(p.size, 0); ctx.stroke();
          } else if (p.shape === 'drop') {
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * .58, p.size, Math.atan2(p.vy, p.vx), 0, TAU); ctx.fill();
          } else { ctx.beginPath(); ctx.arc(0, 0, p.size * .6, 0, TAU); ctx.fill(); }
          ctx.restore();
        }
        ctx.globalAlpha = 1;
        for (const p of pops) {
          // Onomatopeya de novela gráfica: serif itálica sobre papel rasgado,
          // trazo de pincel debajo; nada de estallido infantil.
          const t = p.t / p.life;
          const scale = t < .16 ? .72 + (t / .16) * .34 : 1.06 - (t - .16) * .08;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(scale, scale);
          ctx.globalAlpha = t > .74 ? 1 - (t - .74) / .26 : 1;
          ctx.font = 'italic 700 16px Georgia,"Times New Roman",serif';
          const tw = ctx.measureText(p.text).width;
          const w = tw + 22, h = 25;
          // papel rasgado con sombra
          ctx.fillStyle = 'rgba(26,20,20,.34)';
          poly(ctx, [[-w / 2 + 2.4, -h / 2 + 3], [w / 2 + 1, -h / 2 + 2], [w / 2 + 3, h / 2 + 2],
            [-w / 2 + 1, h / 2 + 3.4]]);
          ctx.fillStyle = 'rgba(233,223,201,.94)';
          poly(ctx, [[-w / 2, -h / 2 + 1.6], [-w / 4, -h / 2 - 1], [w / 5, -h / 2 + .8],
            [w / 2, -h / 2 - .6], [w / 2 - 1.6, 0], [w / 2, h / 2 - 1.4], [w / 6, h / 2 + 1],
            [-w / 3, h / 2 - .8], [-w / 2 + 1.4, h / 4]],
            'rgba(233,223,201,.94)', 'rgba(70,56,44,.65)', .9);
          ctx.textAlign = 'center';
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, 0, 5.6);
          // subrayado de pincel que se afina
          ctx.strokeStyle = p.color; ctx.lineCap = 'round';
          ctx.lineWidth = 2.1;
          ctx.beginPath(); ctx.moveTo(-tw / 2 - 3, 9.6);
          ctx.quadraticCurveTo(0, 11.6, tw / 2 + 5, 8.8); ctx.stroke();
          ctx.lineWidth = .9;
          ctx.beginPath(); ctx.moveTo(tw / 2 + 4, 8.9); ctx.lineTo(tw / 2 + 10, 8.2); ctx.stroke();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
    };
  }

  // ---------- Iluminación, grado de color y marco de viñeta ----------
  let grainCanvas = null;
  function drawLighting(ctx, o) {
    const W = o.W || 356, H = o.H || 200, L = o.light || lightAt(720);
    const quality = o.quality == null ? 0 : o.quality;
    const lights = o.lights || [];
    // tinte de la hora + grado cinematográfico (sombras frías, luces cálidas)
    ctx.fillStyle = L.tint + (L.night ? .13 : .065) + ')'; ctx.fillRect(0, 0, W, H);
    if (quality < 2) {
      const grade = ctx.createLinearGradient(0, 0, W, H);
      grade.addColorStop(0, 'rgba(70,96,110,.10)');
      grade.addColorStop(.55, 'rgba(70,96,110,0)');
      grade.addColorStop(1, 'rgba(150,104,66,.10)');
      ctx.fillStyle = grade; ctx.fillRect(0, 0, W, H);
    }
    // oscuridad con huecos de luz (offscreen a renderScale, bajo el transform)
    if (L.dark > .03 || o.indoor) {
      const dark = Math.max(L.dark, o.indoor ? .15 : 0);
      const rs = clamp(o.renderScale == null ? 2 : o.renderScale, .5, 3.2);
      const off = drawLighting._off ||
        (drawLighting._off = (typeof document !== 'undefined'
          ? document.createElement('canvas') : null));
      if (off) {
        const ow = Math.max(2, Math.round(W * rs)), oh = Math.max(2, Math.round(H * rs));
        if (off.width !== ow || off.height !== oh) { off.width = ow; off.height = oh; }
        const oc = off.getContext('2d');
        oc.setTransform(rs, 0, 0, rs, 0, 0);
        oc.clearRect(0, 0, W, H);
        // noche azul-grisácea desaturada, no morada de cómic
        oc.fillStyle = 'rgba(24,30,44,' + dark + ')'; oc.fillRect(0, 0, W, H);
        oc.globalCompositeOperation = 'destination-out';
        for (const li of lights) {
          const gr = oc.createRadialGradient(li.x, li.y, 4, li.x, li.y, li.r);
          gr.addColorStop(0, 'rgba(0,0,0,' + Math.min(1, li.alpha + .28) + ')');
          gr.addColorStop(.62, 'rgba(0,0,0,' + Math.min(1, li.alpha * .55) + ')');
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          oc.fillStyle = gr; oc.fillRect(li.x - li.r, li.y - li.r, li.r * 2, li.r * 2);
        }
        if (o.playerLight) { // halo suave alrededor del superviviente
          const pl = o.playerLight, r = pl.r || 92;
          const gr = oc.createRadialGradient(pl.x, pl.y, 6, pl.x, pl.y, r);
          gr.addColorStop(0, 'rgba(0,0,0,.86)');
          gr.addColorStop(.6, 'rgba(0,0,0,.42)');
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          oc.fillStyle = gr; oc.fillRect(pl.x - r, pl.y - r, r * 2, r * 2);
        }
        oc.globalCompositeOperation = 'source-over';
        // Bajo el transform actual (escala + shake del juego): NO setTransform.
        ctx.drawImage(off, 0, 0, W, H);
      }
    }
    // resplandores aditivos con parpadeo leve y polvo en la luz (calidad 0)
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const li of lights) {
      if (quality === 2 && li.alpha < .3) continue;
      const flick = .93 + Math.sin((o.time || 0) * 8.2 + li.x * 1.7) * .07;
      const gr = ctx.createRadialGradient(li.x, li.y, 2, li.x, li.y, li.r * .82);
      gr.addColorStop(0, 'rgba(' + li.color + ',' + (li.alpha * .30 * flick) + ')');
      gr.addColorStop(1, 'rgba(' + li.color + ',0)');
      ctx.fillStyle = gr; ctx.fillRect(li.x - li.r, li.y - li.r, li.r * 2, li.r * 2);
    }
    ctx.restore();
    if (o.hurtFlash > 0) {
      const gr = ctx.createRadialGradient(W / 2, H / 2, H * .26, W / 2, H / 2, H * .8);
      gr.addColorStop(0, 'rgba(140,44,40,0)');
      gr.addColorStop(1, 'rgba(140,44,40,' + .52 * o.hurtFlash + ')');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
    // Papel pintado sobre TODA la escena: fondos y props dejan de ser
    // vectoriales; fibras, lavados y pinceladas secas en dos escalas.
    const paper = getPaperTile();
    if (paper) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = quality === 2 ? .20 : .30;
      ctx.save(); ctx.scale(.42, .42);
      ctx.fillStyle = ctx.createPattern(paper, 'repeat');
      ctx.fillRect(0, 0, W / .42, H / .42);
      ctx.restore();
      ctx.globalCompositeOperation = 'overlay';
      ctx.globalAlpha = quality === 2 ? .10 : .17;
      ctx.save(); ctx.translate(-173, -91); ctx.scale(.85, .85);
      ctx.fillStyle = ctx.createPattern(paper, 'repeat');
      ctx.fillRect(0, 0, W / .85 + 220, H / .85 + 120);
      ctx.restore();
      // bordes de la viñeta con pincel seco: tinta que no cubre del todo
      ctx.globalCompositeOperation = 'source-over';
      const rngE = rngFrom(777);
      ctx.strokeStyle = 'rgba(40,30,26,.20)'; ctx.lineCap = 'round';
      for (let i = 0; i < (quality === 2 ? 26 : 54); i++) {
        const edge = i % 4, t = rngE();
        const ex = edge === 0 ? t * W : edge === 1 ? W - rngE() * 7 : edge === 2 ? t * W : rngE() * 7;
        const ey = edge === 0 ? rngE() * 7 : edge === 1 ? t * H : edge === 2 ? H - rngE() * 7 : t * H;
        const ang = edge === 0 || edge === 2 ? (rngE() - .5) * .4 : Math.PI / 2 + (rngE() - .5) * .4;
        const len = 12 + rngE() * 42;
        ctx.lineWidth = .8 + rngE() * 2.6;
        ctx.beginPath(); ctx.moveTo(ex, ey);
        ctx.lineTo(ex + Math.cos(ang) * len, ey + Math.sin(ang) * len); ctx.stroke();
      }
      ctx.restore();
    }
    // viñeta fotográfica
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * .4, W / 2, H / 2, H * .98);
    vg.addColorStop(0, 'rgba(22,18,20,0)'); vg.addColorStop(1, 'rgba(22,18,20,.44)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    // grano de papel/película (solo calidad 0; en 1, mitad de opacidad)
    if (quality < 2 && typeof document !== 'undefined') {
      if (!grainCanvas) {
        grainCanvas = document.createElement('canvas');
        grainCanvas.width = grainCanvas.height = 128;
        const gc = grainCanvas.getContext('2d');
        const id = gc.createImageData(128, 128);
        for (let i = 0; i < id.data.length; i += 4) {
          const v = 118 + Math.random() * 120;
          id.data[i] = v; id.data[i + 1] = v * .96; id.data[i + 2] = v * .88;
          id.data[i + 3] = 13;
        }
        gc.putImageData(id, 0, 0);
      }
      ctx.save(); ctx.globalAlpha = quality === 0 ? .55 : .3;
      const pat = ctx.createPattern(grainCanvas, 'repeat');
      ctx.translate(-Math.random() * 128, -Math.random() * 128);
      ctx.fillStyle = pat; ctx.fillRect(0, 0, W + 128, H + 128);
      ctx.restore();
    }
    // estelas de viento al correr: finas, desiguales, sin marco de velocidad
    if (o.speedLines > 0 && quality < 2) {
      ctx.strokeStyle = 'rgba(240,234,214,' + .30 * o.speedLines + ')';
      ctx.lineCap = 'round';
      const n = quality === 0 ? 13 : 8;
      for (let i = 0; i < n; i++) {
        const y = ((i * 53 + hash01(i * 7) * 30) % H);
        const x = (((i * 137 - (o.time || 0) * 760 * (o.speedDir || 1)) % (W + 150)) + W + 150) % (W + 150) - 75;
        ctx.lineWidth = .9 + hash01(i * 13) * 1.1;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 22 * (o.speedDir || 1), y + 1.6, x + 46 * (o.speedDir || 1), y);
        ctx.stroke();
      }
    }
    // marco de viñeta: doble filete de tinta con esquinas de registro
    ctx.strokeStyle = 'rgba(40,32,28,.92)'; ctx.lineWidth = 3.4;
    ctx.strokeRect(1.7, 1.7, W - 3.4, H - 3.4);
    ctx.strokeStyle = 'rgba(233,223,201,.5)'; ctx.lineWidth = .9;
    ctx.strokeRect(4.6, 4.6, W - 9.2, H - 9.2);
    ctx.strokeStyle = 'rgba(40,32,28,.85)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (const [cx, cy, dx, dy] of [[7, 7, 1, 1], [W - 7, 7, -1, 1], [7, H - 7, 1, -1], [W - 7, H - 7, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 11, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * 11);
      ctx.stroke();
    }
  }

  // Cartela de narración: papel envejecido, serif itálica, filete rojo.
  function cartela(ctx, W, H, text) {
    ctx.save();
    ctx.translate(W / 2, H - 14.5); ctx.rotate(-.004);
    let size = 11.5;
    ctx.font = 'italic 700 ' + size + 'px Georgia,"Times New Roman",serif';
    while (ctx.measureText(text).width > W - 52 && size > 8) {
      size -= .7;
      ctx.font = 'italic 700 ' + size + 'px Georgia,"Times New Roman",serif';
    }
    const w = Math.min(W - 24, ctx.measureText(text).width + 34);
    ctx.fillStyle = 'rgba(26,20,20,.36)';
    poly(ctx, [[-w / 2 + 2.4, -9.4], [w / 2 + 1.4, -10.4], [w / 2 + 2.6, 10.6], [-w / 2 + 1.2, 11.4]]);
    ctx.fillStyle = 'rgba(233,223,201,.96)';
    poly(ctx, [[-w / 2, -10.6], [-w / 5, -11.6], [w / 4, -10.8], [w / 2, -11.4],
      [w / 2 - 1.4, 0], [w / 2, 10.4], [w / 6, 11.4], [-w / 3, 10.6], [-w / 2 + 1.2, 4]],
      'rgba(233,223,201,.96)', 'rgba(70,56,44,.7)', .95);
    ctx.fillStyle = '#8c4438'; ctx.fillRect(-w / 2 + 6.4, -7.4, 2.2, 14.8);
    ctx.fillStyle = '#33291f'; ctx.textAlign = 'center';
    ctx.fillText(text, 4.6, size * .36);
    ctx.restore();
  }

  global.QueVienenArt = {
    lightAt, drawBackground, drawArchitecture, drawStairs, drawContainer,
    drawFurniture, drawPlayer, drawZombie, drawShadow, createFx, drawLighting,
    cartela, BUILDING, rr, circle, poly, LEVEL_H, CHAR_H
  };
})(typeof window !== 'undefined' ? window : globalThis);
