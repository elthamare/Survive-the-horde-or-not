// Arte cómic de «¡Que vienen!»: personajes articulados, fondos por loseta,
// iluminación, partículas y onomatopeyas. Solo presentación: sin lógica de juego.
(function (global) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function rngFrom(seed) {
    let a = (seed >>> 0) || 12345;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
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
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.6; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function limb(ctx, x1, y1, x2, y2, x3, y3, color, w) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#191423'; ctx.lineWidth = w + 2.6;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
  }
  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.6; ctx.stroke(); }
  }
  const INK = '#191423';
  const BUILDING = ['inicio','casa','piso','tienda','supermercado','farmacia','clinica','hospital','armeria','comisaria','ferreteria','taller','almacen','fabrica','oficina','hotel','restaurante','colegio','iglesia','gasolinera','cabana','faro','estacion'];
  const SHOP = ['tienda','supermercado','farmacia','clinica','hospital','armeria','comisaria','ferreteria','restaurante','gasolinera'];

  // ---------- Luz según hora ----------
  function lightAt(minutes) {
    const h = (minutes % 1440) / 60;
    // keyframes: [hora, cielo alto, cielo bajo, oscuridad, tinte, solX, solY]
    const K = [
      [0, '#101736', '#2a2a55', .62, 'rgba(30,40,110,', .78, .18],
      [5.5, '#1b2450', '#4a3a6b', .55, 'rgba(50,40,110,', .82, .2],
      [7, '#ff9d5c', '#ffe3ae', .18, 'rgba(255,150,70,', .12, .3],
      [9, '#63b8e8', '#dff4ff', 0, 'rgba(255,240,200,', .3, .16],
      [13, '#4fb2e8', '#e8f7ff', 0, 'rgba(255,250,220,', .55, .1],
      [17.5, '#6db9dd', '#ffe9bd', .05, 'rgba(255,210,130,', .8, .2],
      [19.5, '#ff7e5c', '#ffc98a', .22, 'rgba(255,120,70,', .9, .34],
      [21, '#1b2450', '#3a2a5c', .55, 'rgba(40,40,110,', .85, .18],
      [24, '#101736', '#2a2a55', .62, 'rgba(30,40,110,', .78, .18]
    ];
    let a = K[0], b = K[K.length - 1];
    for (let i = 0; i < K.length - 1; i++) if (h >= K[i][0] && h <= K[i + 1][0]) { a = K[i]; b = K[i + 1]; break; }
    const t = clamp((h - a[0]) / Math.max(.001, b[0] - a[0]), 0, 1);
    const mix = (c1, c2) => {
      const p = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
      const A = p(c1), B = p(c2);
      return 'rgb(' + A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',') + ')';
    };
    return { skyTop: mix(a[1], b[1]), skyBot: mix(a[2], b[2]), dark: lerp(a[3], b[3], t),
      tint: a[4], sunX: lerp(a[5], b[5], t), sunY: lerp(a[6], b[6], t),
      night: h < 7 || h >= 20, dusk: (h >= 6 && h < 8.5) || (h >= 18 && h < 20.5) };
  }

  // ---------- Fondos ----------
  function wrapX(i, spacing, cam, par, W) {
    const span = W + spacing * 2;
    return (((i * spacing - cam * par) % span) + span) % span - spacing;
  }
  function tree(ctx, x, groundY, s, rng, tone) {
    ctx.fillStyle = '#5a3d24';
    poly(ctx, [[x - 3 * s, groundY], [x - 1.6 * s, groundY - 34 * s], [x + 1.6 * s, groundY - 34 * s], [x + 3.4 * s, groundY]], '#5a3d24', INK, 1.4);
    ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, groundY - 26 * s); ctx.lineTo(x - 13 * s, groundY - 40 * s);
    ctx.moveTo(x, groundY - 30 * s); ctx.lineTo(x + 12 * s, groundY - 46 * s); ctx.stroke();
    const greens = tone || ['#2e7d46', '#3f9e57', '#57b96b'];
    for (let i = 0; i < 7; i++) {
      const a = rng() * TAU, d = rng() * 15 * s;
      circle(ctx, x + Math.cos(a) * d, groundY - (46 + rng() * 14) * s + Math.sin(a) * d * .5,
        (11 + rng() * 8) * s, greens[i % 3], INK, 1.5);
    }
    // brillo cel en la copa
    ctx.fillStyle = 'rgba(255,255,220,.35)';
    ctx.beginPath(); ctx.ellipse(x - 7 * s, groundY - 54 * s, 9 * s, 5 * s, -.5, 0, TAU); ctx.fill();
  }
  function buildingSil(ctx, x, groundY, w, h, color, rng, litRatio) {
    ctx.fillStyle = color; ctx.fillRect(x, groundY - h, w, h);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(x, groundY - h, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(x + w * .68, groundY - h, w * .32, h); // cel shade
    const cols = Math.max(2, Math.floor(w / 13)), rows = Math.max(2, Math.floor(h / 17));
    for (let cx = 0; cx < cols; cx++) for (let cy = 0; cy < rows; cy++) {
      const lit = rng() < litRatio;
      ctx.fillStyle = lit ? '#ffd98a' : 'rgba(180,220,245,.75)';
      ctx.fillRect(x + 5 + cx * 13, groundY - h + 7 + cy * 17, 7, 10);
      ctx.strokeStyle = 'rgba(25,20,35,.6)'; ctx.lineWidth = 1;
      ctx.strokeRect(x + 5 + cx * 13, groundY - h + 7 + cy * 17, 7, 10);
    }
  }
  function car(ctx, x, groundY, rng, wreck) {
    const colors = ['#d94f4f', '#4f7dd9', '#e8b93c', '#57a773', '#b8bcc4', '#8a5fb0'];
    const c = colors[Math.floor(rng() * colors.length)];
    ctx.save(); ctx.translate(x, groundY); if (wreck) ctx.rotate(.03);
    poly(ctx, [[-30, -8], [-26, -17], [-12, -19], [-6, -29], [12, -29], [20, -19], [30, -16], [31, -8]], c, INK, 1.8);
    poly(ctx, [[-4, -27], [10, -27], [16, -19], [-9, -19]], wreck ? '#7d8a94' : '#bfe8ff', INK, 1.3);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-30, -11, 61, 3);
    for (const wx of [-18, 18]) {
      circle(ctx, wx, -6, 7, '#23202b', INK, 1.6);
      circle(ctx, wx, -6, 3, '#c9ccd4', INK, 1);
    }
    ctx.fillStyle = '#ffe9a0'; ctx.fillRect(27, -15, 4, 4);
    ctx.fillStyle = '#ff6b6b'; ctx.fillRect(-30, -15, 3, 4);
    if (wreck) { ctx.strokeStyle = 'rgba(25,20,35,.7)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-4, -27); ctx.lineTo(4, -20); ctx.lineTo(12, -26); ctx.stroke(); }
    ctx.restore();
  }
  function lampPost(ctx, x, groundY, night) {
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, groundY); ctx.lineTo(x, groundY - 52); ctx.lineTo(x + 11, groundY - 56); ctx.stroke();
    circle(ctx, x + 13, groundY - 54, 4.5, night ? '#ffe9a0' : '#e8eef2', INK, 1.4);
    return { x: x + 13, y: groundY - 54 };
  }

  // Devuelve lista de luces {x,y,r,color,alpha} en coords de pantalla.
  function drawBackground(ctx, o) {
    const W = o.W, H = o.H, cam = o.cam, type = o.type, L = o.light;
    const rng = rngFrom(o.seed);
    const lights = [];
    const indoor = BUILDING.includes(type);
    const groundY = o.floorY(0);
    // Cielo
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, L.skyTop); g.addColorStop(1, L.skyBot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // Sol / luna con halo
    const sx = L.sunX * W, sy = 26 + L.sunY * 60;
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 70);
    halo.addColorStop(0, L.night ? 'rgba(230,235,255,.5)' : 'rgba(255,230,150,.65)');
    halo.addColorStop(1, 'rgba(255,230,150,0)');
    ctx.fillStyle = halo; ctx.fillRect(sx - 70, sy - 70, 140, 140);
    circle(ctx, sx, sy, L.night ? 12 : 16, L.night ? '#f2f0e4' : '#ffd23f', INK, 1.8);
    if (L.night) { circle(ctx, sx - 4, sy - 3, 3, '#d8d4c4'); circle(ctx, sx + 4, sy + 5, 2.2, '#d8d4c4');
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 46; i++) { const r2 = rngFrom(o.seed + i * 7)(); ctx.globalAlpha = .35 + .6 * Math.abs(Math.sin(o.time * 1.3 + i));
        ctx.fillRect((i * 89) % W, (i * 37) % 110, r2 > .8 ? 2 : 1.3, r2 > .8 ? 2 : 1.3); }
      ctx.globalAlpha = 1;
    }
    // Nubes cómic
    ctx.fillStyle = L.night ? 'rgba(70,80,130,.8)' : 'rgba(255,255,255,.92)';
    for (let i = 0; i < 6; i++) {
      const cx = wrapX(i, 150, cam + o.time * 4, .12, W), cy = 22 + (i * 29) % 56;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 26, 9, 0, 0, TAU); ctx.ellipse(cx - 16, cy + 3, 16, 7, 0, 0, TAU);
      ctx.ellipse(cx + 17, cy + 3, 18, 7.5, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(25,20,35,.35)'; ctx.lineWidth = 1.3; ctx.stroke();
    }
    const forest = ['bosque', 'parque', 'lago', 'cabana'].includes(type);
    const coast = ['playa', 'costa', 'puerto', 'faro'].includes(type);
    // Capa lejana
    if (forest) {
      for (let i = 0; i < 9; i++) {
        const x = wrapX(i, 86, cam, .3, W);
        poly(ctx, [[x - 34, groundY], [x, groundY - 92 - (i * 31) % 40], [x + 34, groundY]],
          L.night ? '#1d3d33' : '#3a7d5c', 'rgba(25,20,35,.5)', 1.2);
      }
    } else if (!indoor || true) {
      for (let i = 0; i < 10; i++) {
        const x = wrapX(i, 92, cam, .3, W), bh = 74 + ((i * 53 + o.seed) % 96);
        buildingSil(ctx, x, groundY + 4, 58 + (i * 29) % 30, bh,
          L.night ? '#2c3157' : ['#8fa8c8', '#c8a8a0', '#a8bfa0', '#c8b88a'][i % 4], rngFrom(o.seed + i * 13), L.night ? .4 : .06);
      }
    }
    if (coast) { // mar al fondo con brillos
      ctx.fillStyle = L.night ? '#1d4a73' : '#3d9bd6'; ctx.fillRect(0, groundY - 34, W, 36);
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 9; i++) {
        const x = wrapX(i, 74, cam + o.time * 14, .5, W);
        ctx.beginPath(); ctx.arc(x, groundY - 26 + (i % 3) * 9, 9, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      }
    }
    // Capa media exterior
    if (!indoor) {
      for (let i = 0; i < 7; i++) {
        const x = wrapX(i, 128, cam, .62, W);
        if (forest || i % 2 === 0) tree(ctx, x, groundY + 2, .92, rngFrom(o.seed + 100 + i));
        else buildingSil(ctx, x - 30, groundY + 2, 64, 62 + (i * 41) % 44,
          ['#d9a05b', '#b87a6b', '#8aa8b8', '#c4b280'][i % 4], rngFrom(o.seed + 200 + i), L.night ? .45 : .05);
      }
    }
    // Interior: pared trasera detallada por planta
    if (indoor) {
      const topY = o.floorY(o.floors - 1) - 62;
      const wallCols = { inicio: '#cbb59a', casa: '#e8cfa8', piso: '#d8c8e8', tienda: '#ffe3ae',
        farmacia: '#d8f2e4', hospital: '#e4f0f2', armeria: '#b8b0a0', comisaria: '#c8d4e8',
        supermercado: '#ffe8c8', restaurante: '#f2c8a8', iglesia: '#e8dcc0', hotel: '#e8c8d8' };
      ctx.fillStyle = wallCols[type] || '#dcc8a8';
      ctx.fillRect(0, topY, W, groundY - topY);
      // papel pintado: rayas + puntos (halftone cómic)
      ctx.fillStyle = 'rgba(120,80,40,.13)';
      for (let x = -((cam * .92) % 26); x < W; x += 26) ctx.fillRect(x, topY, 9, groundY - topY);
      ctx.fillStyle = 'rgba(90,60,30,.16)';
      for (let x = -((cam * .92) % 18); x < W; x += 18)
        for (let y = topY + 8; y < groundY - 6; y += 18) { ctx.beginPath(); ctx.arc(x, y, 1.5, 0, TAU); ctx.fill(); }
      // zócalo y cornisa por planta
      for (let f = 0; f < o.floors; f++) {
        const y = o.floorY(f);
        ctx.fillStyle = 'rgba(90,55,30,.55)'; ctx.fillRect(0, y - 7, W, 7);
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(0, y - 62, W, 3);
      }
      // ventanas con luz volumétrica
      for (let f = 0; f < o.floors; f++) {
        const wy = o.floorY(f) - 54;
        for (let i = 0; i < 5; i++) {
          const wx = wrapX(i + f * 3, 168, cam, .92, W);
          if (wx < -50 || wx > W + 20) continue;
          const glow = L.night ? '#ffd98a' : '#cfeeff';
          ctx.fillStyle = '#6b4a2f'; ctx.fillRect(wx - 3, wy - 3, 38, 48);
          const wg = ctx.createLinearGradient(wx, wy, wx, wy + 42);
          wg.addColorStop(0, glow); wg.addColorStop(1, L.night ? '#e8a84f' : '#8fd0f2');
          ctx.fillStyle = wg; ctx.fillRect(wx, wy, 32, 42);
          ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(wx, wy, 32, 42);
          ctx.beginPath(); ctx.moveTo(wx + 16, wy); ctx.lineTo(wx + 16, wy + 42);
          ctx.moveTo(wx, wy + 21); ctx.lineTo(wx + 32, wy + 21); ctx.stroke();
          // cortina
          ctx.fillStyle = 'rgba(200,70,80,.85)';
          poly(ctx, [[wx, wy], [wx + 10, wy], [wx + 6, wy + 30], [wx, wy + 34]], 'rgba(200,70,80,.85)', INK, 1.1);
          if (!L.night && o.quality < 2) { // haz de luz
            const beam = ctx.createLinearGradient(wx, wy, wx + 66, wy + 58);
            beam.addColorStop(0, 'rgba(255,240,190,.34)'); beam.addColorStop(1, 'rgba(255,240,190,0)');
            ctx.fillStyle = beam;
            poly(ctx, [[wx + 2, wy + 4], [wx + 30, wy + 4], [wx + 88, wy + 58], [wx + 34, wy + 58]], beam);
          }
          lights.push({ x: wx + 16, y: wy + 21, r: 74, color: L.night ? '255,190,100' : '200,235,255', alpha: L.night ? .5 : .3 });
        }
      }
      // cuadros / carteles / estanterías según tipo
      for (let i = 0; i < 6; i++) {
        const x = wrapX(i, 142, cam, .92, W), f = i % o.floors, y = o.floorY(f) - 52;
        if (x < -60 || x > W + 10) continue;
        if (SHOP.includes(type)) {
          // estantería con productos de colores
          ctx.fillStyle = '#7a5230'; ctx.fillRect(x, y + 6, 54, 40);
          ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(x, y + 6, 54, 40);
          const r2 = rngFrom(o.seed + i * 31);
          for (let s = 0; s < 3; s++) {
            ctx.fillStyle = '#5a3d24'; ctx.fillRect(x + 2, y + 17 + s * 12, 50, 2.6);
            for (let p = 0; p < 7; p++) {
              ctx.fillStyle = ['#e4572e', '#ffd23f', '#57b96b', '#4f7dd9', '#e86aa8', '#f2f0e4'][Math.floor(r2() * 6)];
              ctx.fillRect(x + 4 + p * 7, y + 8 + s * 12, 5, 9);
            }
          }
        } else {
          ctx.fillStyle = '#6b4a2f'; ctx.fillRect(x, y, 30, 24);
          ctx.fillStyle = ['#a8d8ea', '#f2d492', '#c8e6c9', '#f2b8c6'][i % 4];
          ctx.fillRect(x + 3, y + 3, 24, 18);
          ctx.fillStyle = '#57a773';
          poly(ctx, [[x + 3, y + 21], [x + 13, y + 9], [x + 20, y + 16], [x + 27, y + 21]], '#57a773');
          circle(ctx, x + 21, y + 8, 3, '#ffd23f', INK, 1);
          ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(x, y, 30, 24);
        }
      }
      // lámparas de techo
      for (let i = 0; i < 4; i++) {
        const x = wrapX(i, 190, cam, .92, W), y = o.floorY(o.floors - 1) - 62;
        ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 13); ctx.stroke();
        poly(ctx, [[x - 9, y + 21], [x + 9, y + 21], [x + 4, y + 12], [x - 4, y + 12]], '#e4572e', INK, 1.4);
        circle(ctx, x, y + 22, 3.4, L.night ? '#ffe9a0' : '#fff6d8', INK, 1.1);
        lights.push({ x, y: y + 24, r: 86, color: '255,205,120', alpha: L.night ? .62 : .26 });
      }
    }
    // Suelo / plantas con textura
    for (let f = 0; f < o.floors; f++) {
      const y = o.floorY(f), hgt = f === 0 ? H - y : 9;
      if (indoor) {
        ctx.fillStyle = f === 0 ? '#9a6f45' : '#b08254'; ctx.fillRect(0, y, W, hgt);
        ctx.strokeStyle = 'rgba(70,42,20,.55)'; ctx.lineWidth = 1.2;
        for (let x = -((cam) % 34); x < W; x += 34) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 7, y + hgt); ctx.stroke(); }
        ctx.fillStyle = 'rgba(255,230,190,.28)'; ctx.fillRect(0, y, W, 2.4);
        if (f > 0) { ctx.fillStyle = 'rgba(40,22,10,.5)'; ctx.fillRect(0, y + 9, W, 5); }
        // alfombra en planta baja
        if (f === 0) {
          const rx = wrapX(1, 420, cam, 1, W);
          ctx.fillStyle = '#b03a48'; rr(ctx, rx, y + 7, 128, 15, 5); ctx.fill();
          ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 1.6; rr(ctx, rx + 5, y + 10, 118, 9, 4); ctx.stroke();
        }
      } else if (f === 0) {
        const sand = coast, grass = forest || ['parque', 'lago'].includes(type);
        ctx.fillStyle = sand ? '#eed9a0' : grass ? '#57a773' : '#6b6f7a';
        ctx.fillRect(0, y, W, H - y);
        if (grass || sand) {
          const r2 = rngFrom(o.seed + 55);
          for (let i = 0; i < 90; i++) {
            const x = wrapX(i, 23, cam, 1, W), yy = y + 4 + r2() * (H - y - 8);
            ctx.strokeStyle = grass ? (i % 2 ? '#3f8e57' : '#74c98a') : 'rgba(190,160,90,.7)';
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + Math.sin(o.time * 2 + i) * 2, yy - 5 - r2() * 4); ctx.stroke();
          }
          if (grass) for (let i = 0; i < 14; i++) { // florecillas
            const x = wrapX(i, 97, cam, 1, W);
            circle(ctx, x, y + 7 + (i * 13) % 18, 2.2, ['#ffd23f', '#ff8fb3', '#ffffff'][i % 3], INK, .8);
          }
        } else { // asfalto con acera, línea y charcos
          ctx.fillStyle = '#9aa0a8'; ctx.fillRect(0, y, W, 9);
          ctx.strokeStyle = 'rgba(25,20,35,.5)';
          for (let x = -((cam) % 44); x < W; x += 44) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 9); ctx.stroke(); }
          ctx.fillStyle = '#ffd23f';
          for (let x = -((cam) % 56); x < W; x += 56) ctx.fillRect(x, y + 19, 26, 3.4);
          for (let i = 0; i < 4; i++) {
            const x = wrapX(i, 210, cam, 1, W);
            ctx.fillStyle = L.night ? 'rgba(120,160,220,.5)' : 'rgba(170,220,250,.65)';
            ctx.beginPath(); ctx.ellipse(x, y + 14 + (i % 2) * 9, 24, 4.4, 0, 0, TAU); ctx.fill();
          }
        }
      }
    }
    // Primer plano exterior: coches, farolas, carteles, árboles cercanos
    if (!indoor) {
      for (let i = 0; i < 5; i++) {
        const x = wrapX(i, 236, cam, 1, W);
        if (!forest && !coast) car(ctx, x, groundY + 3, rngFrom(o.seed + 300 + i), i % 2 === 0);
        else if (forest) tree(ctx, x, groundY + 3, 1.12, rngFrom(o.seed + 300 + i));
      }
      for (let i = 0; i < 4; i++) {
        const x = wrapX(i, 270, cam, 1, W) + 90;
        const lp = lampPost(ctx, x, groundY + 2, L.night || L.dusk);
        if (L.night || L.dusk) lights.push({ x: lp.x, y: lp.y, r: 92, color: '255,205,120', alpha: .66 });
      }
      if (!forest) for (let i = 0; i < 3; i++) { // cartel
        const x = wrapX(i, 330, cam, 1, W) + 150;
        ctx.fillStyle = '#5a3d24'; ctx.fillRect(x - 2, groundY - 34, 4, 34);
        ctx.fillStyle = ['#e4572e', '#2e86ab', '#57a773'][i % 3];
        rr(ctx, x - 24, groundY - 56, 48, 24, 4); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.8; rr(ctx, x - 24, groundY - 56, 48, 24, 4); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '900 9px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(['¡OFERTA!', 'BAR', 'HOTEL'][i % 3], x, groundY - 41);
      }
    }
    return lights;
  }

  function drawStairs(ctx, x, floorY, floors) {
    for (let f = 0; f < floors - 1; f++) {
      const y0 = floorY(f), y1 = floorY(f + 1);
      for (let s = 0; s < 7; s++) {
        const sx = x - 21 + s * 6, sy = y0 - (s + 1) * (y0 - y1) / 7;
        ctx.fillStyle = '#8a5f38'; ctx.fillRect(sx, sy, 9, 4.4);
        ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.strokeRect(sx, sy, 9, 4.4);
      }
      ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 23, y0 - 15); ctx.lineTo(x + 23, y1 - 13); ctx.stroke();
      for (let s = 0; s < 4; s++) {
        const bx = x - 18 + s * 12, by = y0 - (s * 2 + 1) * (y0 - y1) / 7;
        ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 13); ctx.stroke();
      }
    }
  }

  // ---------- Props (contenedores y muebles) ----------
  function drawShadow(ctx, x, y, w, alpha) {
    ctx.fillStyle = 'rgba(20,14,30,' + (alpha == null ? .3 : alpha) + ')';
    ctx.beginPath(); ctx.ellipse(x + w * .14, y + 2, w * .55, Math.max(2.6, w * .13), 0, 0, TAU); ctx.fill();
  }
  function drawContainer(ctx, x, y, kind, looted, time) {
    drawShadow(ctx, x, y, 26, .26);
    ctx.save(); ctx.translate(x, y); if (looted) ctx.globalAlpha = .55;
    if (kind === '🧊') { // nevera
      ctx.fillStyle = '#dfe9ee'; rr(ctx, -11, -36, 22, 36, 3); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; rr(ctx, -11, -36, 22, 36, 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-11, -24); ctx.lineTo(11, -24); ctx.stroke();
      ctx.fillStyle = '#8aa4b0'; ctx.fillRect(7, -21, 2.6, 9); ctx.fillRect(7, -33, 2.6, 6);
      circle(ctx, -4, -29, 2.4, '#e4572e', INK, .8); circle(ctx, 2, -16, 2.4, '#ffd23f', INK, .8);
    } else if (kind === '🗄️') { // armario
      ctx.fillStyle = '#8a5f38'; rr(ctx, -13, -40, 26, 40, 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; rr(ctx, -13, -40, 26, 40, 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, 0); ctx.stroke();
      circle(ctx, -3, -20, 1.8, '#ffd23f', INK, .8); circle(ctx, 3, -20, 1.8, '#ffd23f', INK, .8);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(6, -40, 7, 40);
    } else if (kind === '🧺') { // cesta
      poly(ctx, [[-14, -18], [14, -18], [10, 0], [-10, 0]], '#c98d4b', INK, 1.7);
      ctx.strokeStyle = 'rgba(90,55,25,.7)'; ctx.lineWidth = 1.3;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 5.4, -18); ctx.lineTo(i * 4, 0); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-13, -11); ctx.lineTo(13, -11); ctx.stroke();
      circle(ctx, -6, -20, 4.4, '#e4572e', INK, 1.2); circle(ctx, 3, -21, 4.4, '#ffd23f', INK, 1.2);
      circle(ctx, 9, -19, 3.6, '#57b96b', INK, 1.2);
    } else { // caja
      ctx.fillStyle = '#c99a5b'; rr(ctx, -14, -22, 28, 22, 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; rr(ctx, -14, -22, 28, 22, 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-14, -15); ctx.lineTo(14, -15); ctx.moveTo(0, -22); ctx.lineTo(0, -15); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(6, -22, 8, 22);
      ctx.fillStyle = '#fff3d6'; ctx.fillRect(-9, -11, 10, 7);
      ctx.strokeStyle = 'rgba(25,20,35,.6)'; ctx.lineWidth = 1; ctx.strokeRect(-9, -11, 10, 7);
    }
    if (!looted) { // destello de «aquí hay algo»
      const tw = .55 + .45 * Math.sin(time * 4 + x);
      ctx.globalAlpha = tw; ctx.fillStyle = '#fff6c8';
      const gx = 12, gy = -34 + Math.sin(time * 3 + x) * 2;
      poly(ctx, [[gx, gy - 5], [gx + 1.6, gy - 1.6], [gx + 5, gy], [gx + 1.6, gy + 1.6], [gx, gy + 5], [gx - 1.6, gy + 1.6], [gx - 5, gy], [gx - 1.6, gy - 1.6]], '#fff6c8');
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  function drawFurniture(ctx, x, y, kind, broken) {
    drawShadow(ctx, x, y, 34, .26);
    ctx.save(); ctx.translate(x, y);
    if (broken) {
      ctx.globalAlpha = .9;
      ctx.strokeStyle = '#8a5f38'; ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        ctx.lineWidth = 4 - i * .4;
        ctx.beginPath(); ctx.moveTo(-16 + i * 7, -2); ctx.lineTo(-8 + i * 8, -7 - (i % 3) * 4); ctx.stroke();
      }
      ctx.fillStyle = '#a8743f';
      poly(ctx, [[-18, 0], [-4, -9], [6, -3], [18, 0]], '#a8743f', INK, 1.3);
      ctx.restore(); return;
    }
    if (kind === '🛋️') { // sofá
      ctx.fillStyle = '#7a4a8c'; rr(ctx, -22, -26, 44, 20, 6); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.9; rr(ctx, -22, -26, 44, 20, 6); ctx.stroke();
      ctx.fillStyle = '#9668ab'; rr(ctx, -19, -15, 17, 11, 4); ctx.fill(); rr(ctx, 2, -15, 17, 11, 4); ctx.fill();
      ctx.strokeRect(-19, -15, 17, 11); ctx.strokeRect(2, -15, 17, 11);
      ctx.fillStyle = '#5f386e'; rr(ctx, -25, -19, 8, 17, 4); ctx.fill(); rr(ctx, 17, -19, 8, 17, 4); ctx.fill();
      ctx.strokeRect(-25, -19, 8, 17); ctx.strokeRect(17, -19, 8, 17);
      ctx.fillStyle = '#ffd23f'; rr(ctx, -8, -24, 12, 10, 3); ctx.fill(); ctx.strokeRect(-8, -24, 12, 10);
    } else if (kind === '🌳') { // tocón / arbusto
      poly(ctx, [[-9, 0], [-7, -16], [7, -16], [9, 0]], '#8a5f38', INK, 1.7);
      ctx.fillStyle = '#d9b380'; ctx.beginPath(); ctx.ellipse(0, -16, 8, 3.4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -16, 4.4, 1.8, 0, 0, TAU); ctx.stroke();
      circle(ctx, 12, -7, 7, '#3f9e57', INK, 1.4); circle(ctx, -13, -5, 6, '#57b96b', INK, 1.4);
    } else if (kind === '🪵') { // leña
      for (let i = 0; i < 4; i++) {
        const lx = -14 + (i % 2) * 15, ly = -6 - Math.floor(i / 2) * 10;
        ctx.fillStyle = '#9a6f45'; rr(ctx, lx, ly - 5, 24, 10, 5); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 1.5; rr(ctx, lx, ly - 5, 24, 10, 5); ctx.stroke();
        circle(ctx, lx + 21, ly, 4.4, '#d9b380', INK, 1.2);
      }
    } else { // silla
      ctx.fillStyle = '#b07a45';
      ctx.fillRect(-10, -30, 4.4, 20); ctx.fillRect(6, -30, 4.4, 20);
      ctx.fillRect(-11, -28, 22, 4.4); ctx.fillRect(-11, -20, 22, 4);
      ctx.fillStyle = '#c98d4b'; rr(ctx, -13, -14, 27, 5.4, 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; rr(ctx, -13, -14, 27, 5.4, 2); ctx.stroke();
      ctx.fillStyle = '#8a5f38'; ctx.fillRect(-11, -9, 4, 9); ctx.fillRect(8, -9, 4, 9);
    }
    ctx.restore();
  }

  // ---------- Personajes articulados ----------
  function drawPlayer(ctx, x, y, o) {
    drawShadow(ctx, x, o.groundY == null ? y : o.groundY, 26, .34);
    ctx.save(); ctx.translate(x, y); ctx.scale(o.dir, 1);
    const crouch = o.crouch ? 1 : 0;
    const air = o.vy !== 0;
    const bob = o.moving && !air ? Math.abs(Math.sin(o.walk)) * 2.2 : Math.sin(o.time * 2.2) * .7;
    const hipY = -19 + crouch * 7 - bob, shoY = -33 + crouch * 9 - bob;
    const lean = (o.running ? .16 : o.moving ? .07 : 0) + crouch * .3 + (o.hurt > 0 ? -.18 : 0);
    ctx.rotate(lean * .55);
    // mochila
    ctx.fillStyle = '#2e86ab'; rr(ctx, -13, shoY + 2, 9, 15, 4); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.7; rr(ctx, -13, shoY + 2, 9, 15, 4); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-12, shoY + 6, 7, 4);
    // piernas
    const sw = o.moving && !air ? Math.sin(o.walk) * (o.running ? 11 : 8) : 0;
    const lift1 = o.moving && !air ? Math.max(0, Math.cos(o.walk)) * 5 : 0;
    const lift2 = o.moving && !air ? Math.max(0, -Math.cos(o.walk)) * 5 : 0;
    if (air) {
      limb(ctx, 0, hipY, 7, hipY + 8, 12, hipY + 13, '#2b4a7d', 5);
      limb(ctx, 0, hipY, -6, hipY + 9, -11, hipY + 7, '#23406e', 5);
    } else if (crouch) {
      limb(ctx, 0, hipY, 8, hipY + 4, 7, 0, '#2b4a7d', 5);
      limb(ctx, 0, hipY, -7, hipY + 5, -9, 0, '#23406e', 5);
    } else {
      limb(ctx, 0, hipY, sw * .55, hipY + 9 - lift1, sw, -lift1, '#2b4a7d', 5);
      limb(ctx, 0, hipY, -sw * .55, hipY + 9 - lift2, -sw, -lift2, '#23406e', 5);
    }
    // zapatillas
    ctx.fillStyle = '#f2f0e4';
    const feet = air ? [[12, hipY + 13], [-11, hipY + 7]] : crouch ? [[7, 0], [-9, 0]] : [[sw, -lift1], [-sw, -lift2]];
    for (const [fx, fy] of feet) { rr(ctx, fx - 2, fy - 3.4, 9, 4, 2); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; rr(ctx, fx - 2, fy - 3.4, 9, 4, 2); ctx.stroke(); }
    // torso: chaqueta naranja con cel shade
    poly(ctx, [[-6.5, shoY], [6.5, shoY], [5.5, hipY + 2], [-5.5, hipY + 2]], '#e4572e', INK, 1.9);
    poly(ctx, [[2.5, shoY], [6.5, shoY], [5.5, hipY + 2], [2, hipY + 2]], 'rgba(0,0,0,.22)');
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-6, shoY + 8, 12, 3); // franja
    // brazo trasero
    const armSw = o.moving ? Math.sin(o.walk) * 6 : Math.sin(o.time * 2.2) * 1.6;
    limb(ctx, -2, shoY + 3, -6 - armSw * .4, shoY + 11, -4 - armSw, shoY + 17, '#c74a26', 4.4);
    circle(ctx, -4 - armSw, shoY + 17, 2.8, '#f2c49b', INK, 1.1);
    // brazo delantero según acción
    let hx = 8 + armSw * .7, hy = shoY + 16, ex = 6, ey = shoY + 9;
    if (o.attack > 0) { // arco de golpe: atrás -> adelante
      const t = 1 - o.attack; // 0..1
      const ang = lerp(-2.1, .75, t * t);
      hx = 3 + Math.cos(ang) * 15; hy = shoY + 4 + Math.sin(ang) * 15;
      ex = 3 + Math.cos(ang) * 8; ey = shoY + 4 + Math.sin(ang) * 8;
      // estela del palo
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(3, shoY + 4, 24, ang - .85, ang); ctx.stroke();
    } else if (o.push > 0) { hx = 17; hy = shoY + 8; ex = 10; ey = shoY + 7; }
    else if (o.loot > 0) { hx = 11; hy = shoY + 22 + Math.sin(o.time * 16) * 2; ex = 7; ey = shoY + 13; }
    limb(ctx, 3, shoY + 3, ex, ey, hx, hy, '#e4572e', 4.6);
    circle(ctx, hx, hy, 3, '#f2c49b', INK, 1.1);
    if (o.weapon) { // palo/bate
      let ang = .65;
      if (o.attack > 0) ang = lerp(-2.1, .75, (1 - o.attack) * (1 - o.attack));
      else if (o.moving) ang = .45 + Math.sin(o.walk) * .18;
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
      ctx.fillStyle = '#a8743f'; rr(ctx, -2, -2.6, 27, 5.2, 2.6); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; rr(ctx, -2, -2.6, 27, 5.2, 2.6); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.fillRect(16, -2.6, 9, 5.2);
      ctx.restore();
    }
    // cabeza
    const headY = shoY - 8;
    circle(ctx, 1.5, headY, 7.6, '#f2c49b', INK, 1.9);
    // pelo
    ctx.fillStyle = '#4a2f1d';
    ctx.beginPath(); ctx.arc(1, headY - 1.6, 7.7, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
    poly(ctx, [[-6.6, headY - 3], [-2, headY - 9.5], [1, headY - 5.5], [4.5, headY - 10], [8.6, headY - 3.4], [5, headY - 4.6], [0, headY - 6], [-4, headY - 4.4]], '#4a2f1d', INK, 1.2);
    // cara
    ctx.fillStyle = INK;
    if (o.hurt > 0) { // ojos ><
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(3.4, headY - 1.6); ctx.lineTo(6.4, headY + 1.4);
      ctx.moveTo(6.4, headY - 1.6); ctx.lineTo(3.4, headY + 1.4); ctx.stroke();
      circle(ctx, 5.4, headY + 4.6, 1.9, '#8c3b2e', INK, 1);
    } else {
      circle(ctx, 5, headY, 1.25, INK);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
      ctx.beginPath();
      if (o.attack > 0 || o.push > 0) { ctx.moveTo(3.6, headY + 4.4); ctx.lineTo(7.4, headY + 3.8); }
      else ctx.arc(4.6, headY + 2.8, 2.6, .25, 1.5);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(244,140,120,.55)';
    ctx.beginPath(); ctx.ellipse(1.6, headY + 3.4, 2.4, 1.5, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawZombie(ctx, x, y, o) {
    drawShadow(ctx, x, y, o.down || o.dead ? 40 : 26, .32);
    const rng = rngFrom(o.variant * 977 + 13);
    const skins = ['#a8c686', '#93b874', '#b5c98e', '#8fae7a'];
    const shirts = ['#6b7d4f', '#7d5a6b', '#4f6b7d', '#8c6b3f', '#5c5c7d', '#7d4f4f'];
    const skin = skins[o.variant % skins.length];
    const shirt = 'hsl(' + o.hue + ',34%,40%)';
    const pants = shirts[(o.variant + 2) % shirts.length];
    ctx.save(); ctx.translate(x, y);
    if (o.dead || o.down) {
      ctx.globalAlpha = o.dead ? .82 : 1;
      ctx.scale(o.dir, 1);
      const lift = o.down ? Math.sin(o.time * 7) * 2 : 0;
      limb(ctx, -2, -6, -14, -4, -25, -3 + lift, pants, 5);
      limb(ctx, -2, -8, -13, -10, -23, -13 - lift, pants, 5);
      poly(ctx, [[-6, -13], [11, -12], [13, -3], [-4, -2]], shirt, INK, 1.9);
      limb(ctx, 9, -10, 18, -14 + lift, 26, -10, skin, 4.4);
      circle(ctx, 17, -9, 7.4, skin, INK, 1.9);
      ctx.fillStyle = '#3a3a2e';
      ctx.beginPath(); ctx.arc(16, -11, 7.4, Math.PI * 1.05, Math.PI * 1.9); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      if (o.dead) { // ojos X
        for (const ex of [15, 20]) { ctx.beginPath();
          ctx.moveTo(ex - 1.8, -11.8); ctx.lineTo(ex + 1.8, -8.2);
          ctx.moveTo(ex + 1.8, -11.8); ctx.lineTo(ex - 1.8, -8.2); ctx.stroke(); }
      } else { // estrellitas de aturdido
        ctx.fillStyle = '#ffd23f'; ctx.font = '900 9px system-ui'; ctx.textAlign = 'center';
        for (let i = 0; i < 3; i++) {
          const a = o.time * 4 + i * 2.1;
          ctx.fillText('✦', 17 + Math.cos(a) * 10, -20 + Math.sin(a) * 3.4);
        }
        circle(ctx, 19, -10, 1.2, INK);
      }
      ctx.restore(); return;
    }
    ctx.scale(o.dir, 1);
    const chase = o.state === 'chase';
    const speed = chase ? 7.5 : 3.4;
    const ph = o.time * speed + o.variant * 1.7;
    const bob = Math.abs(Math.sin(ph)) * 1.7;
    const hipY = -19 - bob, shoY = -32 - bob;
    ctx.rotate(chase ? .14 : .08 + Math.sin(ph * .5) * .035); // encorvado
    // pierna arrastrada
    const sw = Math.sin(ph) * (chase ? 8 : 5.5);
    limb(ctx, 0, hipY, sw * .5, hipY + 9, sw, -Math.max(0, Math.cos(ph)) * 3.4, pants, 5);
    limb(ctx, 0, hipY, -sw * .4, hipY + 10, -sw * .8 - 3, 0, pants, 5); // arrastra
    ctx.fillStyle = '#3a352e';
    rr(ctx, sw - 2, -3.4 - Math.max(0, Math.cos(ph)) * 3.4, 9, 4, 2); ctx.fill();
    rr(ctx, -sw * .8 - 6, -3.4, 9, 4, 2); ctx.fill();
    // torso roto
    poly(ctx, [[-6.5, shoY], [6.5, shoY + 1.5], [5.5, hipY + 2], [-5.5, hipY + 2]], shirt, INK, 1.9);
    poly(ctx, [[2.5, shoY], [6.5, shoY + 1.5], [5.5, hipY + 2], [2, hipY + 2]], 'rgba(0,0,0,.24)');
    ctx.fillStyle = skin; // desgarro
    poly(ctx, [[-4, shoY + 9], [1, shoY + 12], [-2, shoY + 16]], skin, INK, 1);
    if (o.variant % 3 === 0) { ctx.fillStyle = 'rgba(160,40,50,.75)';
      ctx.beginPath(); ctx.ellipse(2, shoY + 7, 3.4, 4.6, .4, 0, TAU); ctx.fill(); }
    // brazos alzados hacia delante, balanceo desacompasado
    const reach = chase ? 15 : 12;
    const wob1 = Math.sin(ph * 1.15) * 3.4, wob2 = Math.cos(ph * .9) * 3.4;
    const atk = o.atk > 0 ? Math.sin((1 - o.atk) * Math.PI) * 6 : 0;
    limb(ctx, 2, shoY + 3, 9, shoY + 6 + wob1 * .4, reach + atk, shoY + 4 + wob1, shirt, 4.4);
    limb(ctx, 1, shoY + 4, 8, shoY + 10 + wob2 * .4, reach - 2 + atk, shoY + 11 + wob2, shirt, 4.4);
    for (const [hx, hy] of [[reach + atk, shoY + 4 + wob1], [reach - 2 + atk, shoY + 11 + wob2]]) {
      circle(ctx, hx, hy, 3, skin, INK, 1.1);
      ctx.strokeStyle = skin; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
      for (let f = -1; f <= 1; f++) { ctx.beginPath(); ctx.moveTo(hx + 2, hy + f * 2); ctx.lineTo(hx + 6, hy + f * 2.8); ctx.stroke(); }
    }
    // cabeza ladeada
    ctx.save(); ctx.translate(3.4, shoY - 6.4); ctx.rotate(.22 + Math.sin(ph * .6) * .07);
    circle(ctx, 0, 0, 7.6, skin, INK, 1.9);
    ctx.fillStyle = ['#2e2a24', '#5a4632', '#7d7d74', '#3f3a52'][o.variant % 4];
    ctx.beginPath(); ctx.arc(-.6, -1.8, 7.5, Math.PI * 1.04, Math.PI * 1.82); ctx.fill();
    if (o.variant % 2 === 0) poly(ctx, [[-6, -4], [-9, -11], [-2.6, -6.4]], ctx.fillStyle, INK, 1.1);
    // ojo blanco con pupila roja + ojo caído
    circle(ctx, 3.6, -.6, 2.5, '#f2f0e4', INK, 1.1);
    circle(ctx, 4.4, -.6, 1.1, '#c22e3a');
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-1.4, -1); ctx.lineTo(1.2, -.2); ctx.stroke();
    // boca con dientes
    ctx.fillStyle = '#5c2430'; rr(ctx, 1.8, 3.2, 6.4, 3.6, 1.6); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.1; rr(ctx, 1.8, 3.2, 6.4, 3.6, 1.6); ctx.stroke();
    ctx.fillStyle = '#f2ecd8';
    for (let i = 0; i < 3; i++) poly(ctx, [[2.6 + i * 2.1, 3.4], [4.2 + i * 2.1, 3.4], [3.4 + i * 2.1, 5.6]], '#f2ecd8');
    ctx.restore();
    if (chase) { // bocadillo de gruñido
      ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(13, shoY - 19, 10.5, 7, -.12, 0, TAU); ctx.fill(); ctx.stroke();
      poly(ctx, [[6, shoY - 14], [3, shoY - 8], [10, shoY - 13]], '#fff', INK, 1.2);
      ctx.fillStyle = '#c22e3a'; ctx.font = '900 8.5px system-ui'; ctx.textAlign = 'center';
      ctx.fillText('¡GRR!', 13, shoY - 16);
    }
    ctx.restore();
  }

  // ---------- Partículas y onomatopeyas ----------
  function createFx() {
    const parts = [], pops = [];
    function spawn(x, y, o) {
      parts.push(Object.assign({ x, y, vx: 0, vy: 0, g: 0, life: .6, t: 0, size: 3,
        color: '#fff', shape: 'circle', rot: Math.random() * TAU, vr: 0 }, o));
    }
    return {
      burst(x, y, kind, n, quality) {
        n = Math.round(n * (quality === 2 ? .35 : quality === 1 ? .65 : 1));
        for (let i = 0; i < n; i++) {
          const a = Math.random() * TAU, sp = 22 + Math.random() * 74;
          if (kind === 'blood') spawn(x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 34, g: 190,
            life: .5 + Math.random() * .4, size: 2 + Math.random() * 3.4,
            color: ['#c22e3a', '#e4572e', '#8c1f2a'][i % 3], shape: i % 3 ? 'drop' : 'star' });
          else if (kind === 'dust') spawn(x + (Math.random() - .5) * 26, y - Math.random() * 8,
            { vx: (Math.random() - .5) * 36, vy: -12 - Math.random() * 26, g: -14,
              life: .7 + Math.random() * .7, size: 4 + Math.random() * 7, color: 'rgba(216,196,160,.55)', shape: 'puff' });
          else if (kind === 'splinter') spawn(x, y, { vx: Math.cos(a) * sp * 1.25, vy: Math.sin(a) * sp - 52, g: 260,
            life: .55 + Math.random() * .4, size: 5 + Math.random() * 6, color: '#a8743f', shape: 'chip', vr: (Math.random() - .5) * 14 });
          else if (kind === 'sparkle') spawn(x + (Math.random() - .5) * 30, y - Math.random() * 26,
            { vx: (Math.random() - .5) * 18, vy: -22 - Math.random() * 26, g: -8,
              life: .6 + Math.random() * .6, size: 3 + Math.random() * 3.4, color: '#ffd23f', shape: 'star' });
          else if (kind === 'leaf') spawn(x, y, { vx: 16 + Math.random() * 26, vy: 12 + Math.random() * 18, g: 6,
            life: 2.6, size: 3.4 + Math.random() * 3, color: ['#57b96b', '#e8b93c', '#e4572e'][i % 3], shape: 'leaf', vr: (Math.random() - .5) * 7 });
          else if (kind === 'mote') spawn(x, y, { vx: 5 + Math.random() * 9, vy: (Math.random() - .5) * 7, g: 0,
            life: 3.2, size: 1.4 + Math.random() * 1.6, color: 'rgba(255,240,200,.6)', shape: 'circle' });
        }
        if (parts.length > 420) parts.splice(0, parts.length - 420);
      },
      pop(x, y, text, color) {
        pops.push({ x, y, text, color: color || '#ffd23f', t: 0, life: .95, rot: (Math.random() - .5) * .3 });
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
          pops[i].t += dt; pops[i].y -= 26 * dt;
          if (pops[i].t >= pops[i].life) pops.splice(i, 1);
        }
      },
      draw(ctx) {
        for (const p of parts) {
          const a = 1 - p.t / p.life;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, a * 1.6);
          ctx.fillStyle = p.color;
          if (p.shape === 'puff') { ctx.beginPath(); ctx.arc(0, 0, p.size * (1.6 - a * .6), 0, TAU); ctx.fill(); }
          else if (p.shape === 'chip') ctx.fillRect(-p.size / 2, -1.3, p.size, 2.6);
          else if (p.shape === 'star') poly(ctx, [[0, -p.size], [p.size * .32, -p.size * .32], [p.size, 0], [p.size * .32, p.size * .32], [0, p.size], [-p.size * .32, p.size * .32], [-p.size, 0], [-p.size * .32, -p.size * .32]], p.color);
          else if (p.shape === 'leaf') { ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size * .45, 0, 0, TAU); ctx.fill(); }
          else if (p.shape === 'drop') { ctx.beginPath(); ctx.ellipse(0, 0, p.size * .62, p.size, Math.atan2(p.vy, p.vx), 0, TAU); ctx.fill(); }
          else { ctx.beginPath(); ctx.arc(0, 0, p.size * .6, 0, TAU); ctx.fill(); }
          ctx.restore();
        }
        ctx.globalAlpha = 1;
        for (const p of pops) { // onomatopeya con estallido cómic
          const t = p.t / p.life, scale = t < .18 ? .5 + (t / .18) * .75 : 1.25 - (t - .18) * .3;
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(scale, scale);
          ctx.globalAlpha = t > .72 ? 1 - (t - .72) / .28 : 1;
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          for (let i = 0; i < 12; i++) {
            const a = i / 12 * TAU, r = i % 2 ? 17 : 27;
            const px = Math.cos(a) * r * 1.35, py = Math.sin(a) * r * .72;
            i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
          }
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
          ctx.fillStyle = p.color; ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
          ctx.font = '900 15px "Comic Sans MS","Chalkboard SE",system-ui'; ctx.textAlign = 'center';
          ctx.strokeText(p.text, 0, 5); ctx.fillText(p.text, 0, 5);
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
    };
  }

  // ---------- Iluminación, filtros y marco ----------
  let grainCanvas = null;
  function drawLighting(ctx, o) {
    const W = o.W, H = o.H, L = o.light;
    // tinte de hora
    ctx.fillStyle = L.tint + (L.night ? .14 : .07) + ')'; ctx.fillRect(0, 0, W, H);
    // oscuridad con huecos de luz
    if (L.dark > .03 || o.indoor) {
      const dark = Math.max(L.dark, o.indoor ? .16 : 0);
      const off = drawLighting._off || (drawLighting._off = document.createElement('canvas'));
      if (off.width !== W * 2) { off.width = W * 2; off.height = H * 2; }
      const oc = off.getContext('2d');
      oc.setTransform(2, 0, 0, 2, 0, 0);
      oc.clearRect(0, 0, W, H);
      oc.fillStyle = 'rgba(12,14,44,' + dark + ')'; oc.fillRect(0, 0, W, H);
      oc.globalCompositeOperation = 'destination-out';
      for (const li of o.lights) {
        const gr = oc.createRadialGradient(li.x, li.y, 4, li.x, li.y, li.r);
        gr.addColorStop(0, 'rgba(0,0,0,' + Math.min(1, li.alpha + .25) + ')');
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        oc.fillStyle = gr; oc.fillRect(li.x - li.r, li.y - li.r, li.r * 2, li.r * 2);
      }
      // halo alrededor del jugador (linterna suave de noche)
      if (o.playerLight) {
        const gr = oc.createRadialGradient(o.playerLight.x, o.playerLight.y, 6, o.playerLight.x, o.playerLight.y, 96);
        gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        oc.fillStyle = gr; oc.fillRect(o.playerLight.x - 96, o.playerLight.y - 96, 192, 192);
      }
      oc.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(off, 0, 0); ctx.restore();
    }
    // resplandores aditivos
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const li of o.lights) {
      const flick = .92 + Math.sin(o.time * 9 + li.x) * .08;
      const gr = ctx.createRadialGradient(li.x, li.y, 2, li.x, li.y, li.r * .8);
      gr.addColorStop(0, 'rgba(' + li.color + ',' + (li.alpha * .34 * flick) + ')');
      gr.addColorStop(1, 'rgba(' + li.color + ',0)');
      ctx.fillStyle = gr; ctx.fillRect(li.x - li.r, li.y - li.r, li.r * 2, li.r * 2);
    }
    ctx.restore();
    if (o.hurtFlash > 0) {
      const gr = ctx.createRadialGradient(W / 2, H / 2, H * .28, W / 2, H / 2, H * .78);
      gr.addColorStop(0, 'rgba(200,30,40,0)');
      gr.addColorStop(1, 'rgba(200,30,40,' + .5 * o.hurtFlash + ')');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
    // viñeta
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * .42, W / 2, H / 2, H * .95);
    vg.addColorStop(0, 'rgba(10,6,24,0)'); vg.addColorStop(1, 'rgba(10,6,24,.42)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    // grano sutil
    if (o.quality < 2 && typeof document !== 'undefined') {
      if (!grainCanvas) {
        grainCanvas = document.createElement('canvas'); grainCanvas.width = grainCanvas.height = 128;
        const gc = grainCanvas.getContext('2d'), id = gc.createImageData(128, 128);
        for (let i = 0; i < id.data.length; i += 4) {
          const v = Math.random() * 255;
          id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 14;
        }
        gc.putImageData(id, 0, 0);
      }
      ctx.save(); ctx.globalAlpha = .5;
      const pat = ctx.createPattern(grainCanvas, 'repeat');
      ctx.translate(-Math.random() * 128, -Math.random() * 128);
      ctx.fillStyle = pat; ctx.fillRect(0, 0, W + 128, H + 128);
      ctx.restore();
    }
    // líneas de velocidad al correr
    if (o.speedLines > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,' + .4 * o.speedLines + ')'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const y = (i * 47 + (o.time * 620) % 47) % H;
        const x = ((i * 131 - o.time * 900 * o.speedDir) % (W + 160) + W + 160) % (W + 160) - 80;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 44 * o.speedDir, y); ctx.stroke();
      }
    }
    // marco de viñeta cómic
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeRect(2.5, 2.5, W - 5, H - 5);
    ctx.fillStyle = 'rgba(25,20,35,.16)';
    for (let x = 8; x < 64; x += 9) for (let y = 8; y < 40; y += 9)
      if (x + y < 78) { ctx.beginPath(); ctx.arc(x, y, 1.7, 0, TAU); ctx.fill(); }
  }

  // Cartela cómic inferior (sustituye a la banda plana)
  function cartela(ctx, W, H, text) {
    ctx.save();
    ctx.translate(W / 2, H - 15); ctx.rotate(-.006);
    ctx.font = '900 11px "Comic Sans MS","Chalkboard SE",system-ui';
    const w = Math.min(W - 26, ctx.measureText(text).width + 30);
    ctx.fillStyle = '#fff8e6'; rr(ctx, -w / 2, -11, w, 22, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; rr(ctx, -w / 2, -11, w, 22, 7); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; rr(ctx, -w / 2, -11, 12, 22, 6); ctx.fill();
    ctx.fillStyle = INK; ctx.textAlign = 'center';
    ctx.fillText(text, 5, 4);
    ctx.restore();
  }

  global.QueVienenArt = { lightAt, drawBackground, drawStairs, drawContainer, drawFurniture,
    drawPlayer, drawZombie, drawShadow, createFx, drawLighting, cartela, BUILDING, rr, circle, poly };
})(typeof window !== 'undefined' ? window : globalThis);
