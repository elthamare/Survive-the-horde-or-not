// ¡Que vienen! 4.0 — viñeta cómic de zombis/horror en canvas, por capas:
// fondo de lugar + personajes entintados + luz por fase + efectos de cómic
// (tramado, semitono, onomatopeyas, bocadillos, marco irregular).
// Nada de vector limpio: siluetas con tinta gruesa, rayado y papel sucio.
(function (root) {
  'use strict';

  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  var PAPER = '#e8dcc0', INK = '#14100c', BLOOD = '#a4161a', SICK = '#5a6b3a',
    SICK2 = '#7d8f57', GREY = '#6b6257', ACCENT = '#3fa7ff';

  var PHASE_LIGHT = {
    'mañana': 'rgba(240,230,200,0.10)', 'mediodía': 'rgba(255,250,230,0.16)',
    'tarde': 'rgba(196,130,52,0.20)', 'anochecer': 'rgba(150,44,32,0.30)',
    'noche': 'rgba(10,14,34,0.55)',
  };

  function line(ctx, x1, y1, x2, y2, w, color) {
    ctx.strokeStyle = color || INK; ctx.lineWidth = w || 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  function poly(ctx, pts, fill, strokeW) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (strokeW) { ctx.strokeStyle = INK; ctx.lineWidth = strokeW; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  function hatch(ctx, x, y, w, h, n, r, color, diag) {
    ctx.strokeStyle = color || 'rgba(20,16,12,0.55)'; ctx.lineWidth = 1.6;
    for (var i = 0; i < n; i++) {
      var t = i / Math.max(1, n - 1);
      ctx.beginPath();
      if (diag) { ctx.moveTo(x + t * w, y + h); ctx.lineTo(x + t * w + h * 0.5, y); }
      else { ctx.moveTo(x, y + t * h); ctx.lineTo(x + w * (0.7 + r() * 0.3), y + t * h + (r() - 0.5) * 4); }
      ctx.stroke();
    }
  }
  function halftone(ctx, x, y, w, h, r, color) {
    ctx.fillStyle = color || 'rgba(20,16,12,0.35)';
    var step = 11;
    for (var yy = y; yy < y + h; yy += step) for (var xx = x; xx < x + w; xx += step) {
      var rad = 1 + ((xx + yy) % 3) * 0.7;
      ctx.beginPath(); ctx.arc(xx + (r() - 0.5) * 2, yy, rad, 0, 7); ctx.fill();
    }
  }
  function splatter(ctx, x, y, r, n, scale) {
    ctx.fillStyle = BLOOD;
    for (var i = 0; i < n; i++) {
      var a = r() * Math.PI * 2, d = r() * 46 * (scale || 1);
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, 1 + r() * 4.5 * (scale || 1), 0, 7);
      ctx.fill();
    }
  }

  // ---- fondos de lugar (siluetas entintadas) ----
  function bgBuilding(ctx, W, H, r, tone) {
    poly(ctx, [[0, H], [0, H * 0.42], [W * 0.2, H * 0.30], [W * 0.38, H * 0.42], [W * 0.38, H]], tone, 4);
    poly(ctx, [[W * 0.62, H], [W * 0.62, H * 0.36], [W * 0.82, H * 0.24], [W, H * 0.36], [W, H]], tone, 4);
    for (var i = 0; i < 10; i++) {
      var x = W * (0.05 + r() * 0.88), y = H * (0.42 + r() * 0.3);
      ctx.fillStyle = r() > 0.6 ? '#d8b25a' : '#2a2620';
      ctx.fillRect(x, y, W * 0.045, H * 0.09);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(x, y, W * 0.045, H * 0.09);
    }
  }
  var BACKGROUNDS = {
    casa: function (ctx, W, H, r) {
      poly(ctx, [[0, H], [0, H * 0.18], [W, H * 0.12], [W, H]], '#c9b48c', 0);
      // ventana con persiana
      ctx.fillStyle = '#3d4a52'; ctx.fillRect(W * 0.62, H * 0.16, W * 0.3, H * 0.52);
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeRect(W * 0.62, H * 0.16, W * 0.3, H * 0.52);
      for (var i = 0; i < 6; i++) line(ctx, W * 0.62, H * (0.22 + i * 0.075), W * 0.92, H * (0.20 + i * 0.075), 3, 'rgba(232,220,192,0.7)');
      // mesa y radio
      poly(ctx, [[W * 0.06, H], [W * 0.1, H * 0.72], [W * 0.52, H * 0.72], [W * 0.56, H]], '#5d4630', 4);
      ctx.fillStyle = '#2e2a24'; ctx.fillRect(W * 0.16, H * 0.56, W * 0.2, H * 0.16);
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(W * 0.16, H * 0.56, W * 0.2, H * 0.16);
      ctx.beginPath(); ctx.arc(W * 0.22, H * 0.64, W * 0.035, 0, 7); ctx.fillStyle = ACCENT; ctx.fill(); ctx.stroke();
      line(ctx, W * 0.34, H * 0.56, W * 0.46, H * 0.34, 3);
      hatch(ctx, 0, H * 0.8, W, H * 0.2, 7, r, 'rgba(20,16,12,0.4)');
    },
    calle: function (ctx, W, H, r) {
      poly(ctx, [[0, H], [0, H * 0.62], [W, H * 0.55], [W, H]], '#8a7c66', 0);
      bgBuilding(ctx, W, H, r, '#7a6a55');
      // furgoneta sin rotular
      poly(ctx, [[W * 0.55, H * 0.86], [W * 0.56, H * 0.66], [W * 0.78, H * 0.64], [W * 0.9, H * 0.72], [W * 0.91, H * 0.86]], '#b9b2a2', 5);
      ctx.fillStyle = '#2e3438'; ctx.fillRect(W * 0.8, H * 0.67, W * 0.08, H * 0.09);
      [0.62, 0.84].forEach(function (fx) {
        ctx.beginPath(); ctx.arc(W * fx, H * 0.88, W * 0.038, 0, 7);
        ctx.fillStyle = INK; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      });
      hatch(ctx, 0, H * 0.86, W * 0.5, H * 0.14, 6, r, 'rgba(20,16,12,0.45)');
    },
    farmacia: function (ctx, W, H, r) {
      poly(ctx, [[0, H], [0, H * 0.14], [W, H * 0.1], [W, H]], '#bfc4ae', 0);
      // estanterías con frascos
      for (var s = 0; s < 3; s++) {
        var y = H * (0.24 + s * 0.2);
        line(ctx, W * 0.04, y + H * 0.13, W * 0.96, y + H * 0.13, 5);
        for (var i = 0; i < 9; i++) {
          var x = W * (0.07 + i * 0.1 + r() * 0.02), bh = H * (0.07 + r() * 0.05);
          ctx.fillStyle = [SICK2, '#a8b8a0', '#c8b06a', '#7d8f9a'][Math.floor(r() * 4)];
          ctx.fillRect(x, y + H * 0.13 - bh, W * 0.045, bh);
          ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(x, y + H * 0.13 - bh, W * 0.045, bh);
        }
      }
      // cruz de farmacia
      ctx.fillStyle = '#2e7d4f';
      ctx.fillRect(W * 0.86, H * 0.05, W * 0.05, H * 0.16); ctx.fillRect(W * 0.825, H * 0.095, W * 0.12, H * 0.07);
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.strokeRect(W * 0.86, H * 0.05, W * 0.05, H * 0.16);
      // mostrador
      poly(ctx, [[0, H], [0, H * 0.82], [W, H * 0.8], [W, H]], '#6d5a40', 4);
    },
    bar: function (ctx, W, H, r) {
      poly(ctx, [[0, H], [0, H * 0.16], [W, H * 0.12], [W, H]], '#a8895e', 0);
      for (var i = 0; i < 7; i++) { // botellas
        var x = W * (0.08 + i * 0.12), bh = H * (0.16 + r() * 0.1);
        ctx.fillStyle = [SICK, '#7a4a2a', '#4a5d6b'][Math.floor(r() * 3)];
        ctx.fillRect(x, H * 0.52 - bh, W * 0.05, bh);
        ctx.fillRect(x + W * 0.015, H * 0.52 - bh - H * 0.07, W * 0.02, H * 0.07);
        ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(x, H * 0.52 - bh, W * 0.05, bh);
      }
      line(ctx, 0, H * 0.52, W, H * 0.52, 5);
      poly(ctx, [[0, H], [0, H * 0.78], [W, H * 0.76], [W, H]], '#5d4630', 4); // barra
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(W * 0.7, H * 0.14, W * 0.24, H * 0.2); // pizarra normas
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(W * 0.7, H * 0.14, W * 0.24, H * 0.2);
      hatch(ctx, W * 0.72, H * 0.17, W * 0.2, H * 0.14, 4, r, 'rgba(20,16,12,0.6)');
    },
    casa_tomas: function (ctx, W, H, r) {
      poly(ctx, [[0, H], [0, H * 0.2], [W, H * 0.16], [W, H]], '#b39a72', 0);
      // puerta con cadena
      ctx.fillStyle = '#4e3b28'; ctx.fillRect(W * 0.58, H * 0.14, W * 0.34, H * 0.86);
      ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.strokeRect(W * 0.58, H * 0.14, W * 0.34, H * 0.86);
      line(ctx, W * 0.58, H * 0.44, W * 0.92, H * 0.5, 4, '#8a8a8a');
      for (var i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(W * (0.62 + i * 0.07), H * (0.455 + i * 0.012), 5, 0, 7); ctx.strokeStyle = '#555'; ctx.lineWidth = 3; ctx.stroke(); }
      // despensa etiquetada
      for (var s2 = 0; s2 < 3; s2++) {
        line(ctx, W * 0.04, H * (0.36 + s2 * 0.2), W * 0.5, H * (0.36 + s2 * 0.2), 5);
        for (var j = 0; j < 4; j++) {
          ctx.fillStyle = ['#c8b06a', SICK2, '#a86a4a'][Math.floor(r() * 3)];
          ctx.fillRect(W * (0.07 + j * 0.11), H * (0.24 + s2 * 0.2), W * 0.08, H * 0.12);
          ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.strokeRect(W * (0.07 + j * 0.11), H * (0.24 + s2 * 0.2), W * 0.08, H * 0.12);
        }
      }
    },
    poligono: function (ctx, W, H, r) {
      poly(ctx, [[0, H], [0, H * 0.66], [W, H * 0.6], [W, H]], '#7d7466', 0);
      // planta con chimeneas
      poly(ctx, [[W * 0.3, H * 0.66], [W * 0.3, H * 0.34], [W * 0.86, H * 0.34], [W * 0.86, H * 0.66]], '#9aa0a2', 5);
      [0.42, 0.58, 0.74].forEach(function (fx) {
        ctx.fillStyle = '#6d7276'; ctx.fillRect(W * fx, H * 0.1, W * 0.07, H * 0.26);
        ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(W * fx, H * 0.1, W * 0.07, H * 0.26);
        hatch(ctx, W * (fx - 0.03), H * 0.02, W * 0.13, H * 0.09, 4, r, 'rgba(90,107,58,0.7)');
      });
      ctx.fillStyle = ACCENT; ctx.font = 'bold ' + Math.round(H * 0.09) + 'px Georgia, serif';
      ctx.fillText('BIO—', W * 0.36, H * 0.46);
      // valla
      for (var i = 0; i < 12; i++) line(ctx, W * (0.03 + i * 0.083), H * 0.62, W * (0.03 + i * 0.083), H * 0.94, 3, 'rgba(20,16,12,0.75)');
      line(ctx, 0, H * 0.68, W, H * 0.64, 3, 'rgba(20,16,12,0.75)');
      line(ctx, 0, H * 0.88, W, H * 0.84, 3, 'rgba(20,16,12,0.75)');
    },
    hospital: function (ctx, W, H, r) {
      poly(ctx, [[0, H], [0, H * 0.16], [W, H * 0.12], [W, H]], '#c4c9c2', 0);
      ctx.fillStyle = BLOOD;
      ctx.fillRect(W * 0.46, H * 0.06, W * 0.08, H * 0.24); ctx.fillRect(W * 0.39, H * 0.13, W * 0.22, H * 0.1);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(W * 0.46, H * 0.06, W * 0.08, H * 0.24);
      // camillas
      [0.08, 0.55].forEach(function (fx) {
        poly(ctx, [[W * fx, H * 0.78], [W * (fx + 0.36), H * 0.78], [W * (fx + 0.36), H * 0.86], [W * fx, H * 0.86]], '#e3ded2', 4);
        line(ctx, W * (fx + 0.05), H * 0.86, W * (fx + 0.05), H * 0.98, 4);
        line(ctx, W * (fx + 0.31), H * 0.86, W * (fx + 0.31), H * 0.98, 4);
        poly(ctx, [[W * (fx + 0.04), H * 0.78], [W * (fx + 0.1), H * 0.7], [W * (fx + 0.3), H * 0.72], [W * (fx + 0.34), H * 0.78]], '#8a9a8a', 3);
      });
      halftone(ctx, 0, H * 0.36, W * 0.3, H * 0.3, r);
    },
    colegio: function (ctx, W, H, r) {
      poly(ctx, [[0, H], [0, H * 0.18], [W, H * 0.14], [W, H]], '#c2b294', 0);
      ctx.fillStyle = '#2f4038'; ctx.fillRect(W * 0.08, H * 0.14, W * 0.56, H * 0.42); // pizarra
      ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.strokeRect(W * 0.08, H * 0.14, W * 0.56, H * 0.42);
      ctx.fillStyle = 'rgba(232,220,192,0.9)'; ctx.font = 'bold ' + Math.round(H * 0.1) + 'px Georgia, serif';
      ctx.fillText('SEGUIMOS.', W * 0.14, H * 0.32);
      hatch(ctx, W * 0.13, H * 0.38, W * 0.42, H * 0.13, 4, r, 'rgba(232,220,192,0.55)');
      // colchonetas
      [0.06, 0.38, 0.7].forEach(function (fx, i) {
        poly(ctx, [[W * fx, H * 0.92], [W * (fx + 0.28), H * 0.9], [W * (fx + 0.28), H], [W * fx, H]], ['#7d8f9a', '#a86a4a', SICK2][i], 4);
      });
    },
    laboratorio: function (ctx, W, H, r) {
      poly(ctx, [[0, H], [0, H * 0.14], [W, H * 0.1], [W, H]], '#9fb2b5', 0);
      // neveras con viales azules
      [0.06, 0.36, 0.66].forEach(function (fx) {
        ctx.fillStyle = '#d7dee0'; ctx.fillRect(W * fx, H * 0.18, W * 0.27, H * 0.64);
        ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.strokeRect(W * fx, H * 0.18, W * 0.27, H * 0.64);
        for (var i = 0; i < 4; i++) {
          ctx.fillStyle = ACCENT; ctx.globalAlpha = 0.75;
          ctx.fillRect(W * (fx + 0.04 + i * 0.055), H * 0.3, W * 0.032, H * 0.14);
          ctx.globalAlpha = 1; ctx.strokeStyle = INK; ctx.lineWidth = 2;
          ctx.strokeRect(W * (fx + 0.04 + i * 0.055), H * 0.3, W * 0.032, H * 0.14);
        }
        line(ctx, W * fx, H * 0.52, W * (fx + 0.27), H * 0.52, 3);
      });
      halftone(ctx, 0, H * 0.84, W, H * 0.16, r, 'rgba(20,16,12,0.3)');
    },
    cerco: function (ctx, W, H, r) {
      poly(ctx, [[0, H], [0, H * 0.64], [W, H * 0.58], [W, H]], '#6f6455', 0);
      bgBuilding(ctx, W, H, r, '#5d5346');
      // vallas y alambrada
      for (var i = 0; i < 9; i++) line(ctx, W * (0.04 + i * 0.115), H * 0.5, W * (0.04 + i * 0.115), H * 0.96, 4);
      line(ctx, 0, H * 0.56, W, H * 0.52, 4); line(ctx, 0, H * 0.78, W, H * 0.74, 4);
      for (var j = 0; j < 16; j++) {
        var x = W * (0.03 + j * 0.06);
        ctx.beginPath(); ctx.arc(x, H * 0.47, W * 0.028, 0, 7);
        ctx.strokeStyle = 'rgba(20,16,12,0.8)'; ctx.lineWidth = 2.5; ctx.stroke();
      }
      // foco
      poly(ctx, [[W * 0.86, H * 0.3], [W * 0.55, H], [W, H]], 'rgba(255,240,190,0.35)', 0);
      ctx.beginPath(); ctx.arc(W * 0.86, H * 0.3, W * 0.035, 0, 7);
      ctx.fillStyle = '#fff2c0'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    },
  };

  // ---- personajes entintados (bustos con rasgos fijos) ----
  var LOOKS = {
    lucia: { skin: '#d9b48f', hair: '#4a3423', hairStyle: 'recogido', glasses: true, coat: '#e6e2d4' },
    andres: { skin: '#a8b07a', hair: '#2e2a24', hairStyle: 'gorra', cap: '#5d6b4a', beard: true, zombie: true },
    elena: { skin: '#e0bda0', hair: '#1f1a16', hairStyle: 'gorra', cap: BLOOD, coat: '#d8d4c8' },
    tomas: { skin: '#cfa87e', hair: '#6b6257', hairStyle: 'calvo', vest: '#6b5a3a', lamp: true },
    marta: { skin: '#d9a87e', hair: '#7a3a24', hairStyle: 'mono', coat: '#a86a4a' },
    sara: { skin: '#e3c39e', hair: '#241c14', hairStyle: 'melena', coat: '#4a5d6b' },
    bruno: { skin: '#c49a72', hair: '#1f1a16', hairStyle: 'gorra', cap: '#2e3438', coat: '#3a4148' },
    soldado: { skin: '#cfa87e', hair: '#2e2a24', hairStyle: 'casco', coat: '#4a5540' },
    zombi: { skin: '#93a06b', hair: '#23201a', hairStyle: 'despeinado', zombie: true },
  };
  function bust(ctx, x, y, s, look, r, flip) {
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    // torso
    poly(ctx, [[-0.52 * s, 1.15 * s], [-0.42 * s, 0.42 * s], [-0.14 * s, 0.3 * s], [0.16 * s, 0.3 * s], [0.44 * s, 0.44 * s], [0.54 * s, 1.15 * s]],
      look.coat || look.vest || '#5d5346', 5);
    if (look.vest) { // bolsillos de Tomás
      ctx.strokeStyle = INK; ctx.lineWidth = 3;
      [-0.34, -0.05, 0.24].forEach(function (fx) { ctx.strokeRect(fx * s, 0.62 * s, 0.22 * s, 0.2 * s); });
    }
    // cuello y cabeza (perfil 3/4, mandíbula marcada)
    poly(ctx, [[-0.13 * s, 0.34 * s], [-0.15 * s, 0.05 * s], [0.13 * s, 0.05 * s], [0.15 * s, 0.34 * s]], look.skin, 4);
    ctx.beginPath();
    ctx.ellipse(0, -0.28 * s, 0.34 * s, 0.42 * s, 0.06, 0, 7);
    ctx.fillStyle = look.skin; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
    // sombra tramada en media cara
    hatch(ctx, 0.08 * s, -0.62 * s, 0.24 * s, 0.62 * s, 7, r, 'rgba(20,16,12,0.4)', true);
    // ojo
    if (look.zombie) {
      ctx.beginPath(); ctx.arc(0.14 * s, -0.34 * s, 0.075 * s, 0, 7);
      ctx.fillStyle = '#e8e4d2'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(0.16 * s, -0.34 * s, 0.028 * s, 0, 7); ctx.fillStyle = BLOOD; ctx.fill();
      // boca abierta con dientes
      poly(ctx, [[0.02 * s, -0.02 * s], [0.3 * s, -0.06 * s], [0.26 * s, 0.14 * s], [0.05 * s, 0.12 * s]], '#3a1414', 4);
      ctx.fillStyle = '#e8e4d2';
      for (var i = 0; i < 4; i++) poly(ctx, [[(0.06 + i * 0.06) * s, -0.03 * s], [(0.09 + i * 0.06) * s, 0.03 * s], [(0.12 + i * 0.06) * s, -0.03 * s]], '#e8e4d2', 1.5);
      splatter(ctx, 0.18 * s, 0.22 * s, r, 7, s / 90);
      // herida en la frente
      line(ctx, -0.2 * s, -0.52 * s, 0.05 * s, -0.44 * s, 4, BLOOD);
    } else {
      ctx.beginPath(); ctx.arc(0.15 * s, -0.34 * s, 0.035 * s, 0, 7); ctx.fillStyle = INK; ctx.fill();
      line(ctx, 0.04 * s, -0.46 * s, 0.24 * s, -0.44 * s, 4); // ceja
      line(ctx, 0.05 * s, -0.02 * s, 0.22 * s, -0.04 * s, 3.5); // boca tensa
      line(ctx, 0.26 * s, -0.3 * s, 0.3 * s, -0.16 * s, 3); // nariz
    }
    if (look.beard) hatch(ctx, -0.05 * s, -0.05 * s, 0.3 * s, 0.22 * s, 6, r, 'rgba(46,42,36,0.8)', true);
    if (look.glasses) {
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
      ctx.strokeRect(0.02 * s, -0.46 * s, 0.26 * s, 0.2 * s);
      line(ctx, 0.02 * s, -0.38 * s, -0.3 * s, -0.4 * s, 3);
    }
    // pelo / gorra / casco
    ctx.fillStyle = look.hair;
    if (look.hairStyle === 'gorra' || look.hairStyle === 'casco') {
      ctx.beginPath(); ctx.ellipse(0, -0.56 * s, 0.38 * s, 0.24 * s, 0, Math.PI, 7);
      ctx.fillStyle = look.cap || '#4a5540'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
      poly(ctx, [[0.1 * s, -0.58 * s], [0.52 * s, -0.52 * s], [0.5 * s, -0.44 * s], [0.12 * s, -0.48 * s]], look.cap || '#4a5540', 4);
    } else if (look.hairStyle === 'mono' || look.hairStyle === 'recogido') {
      ctx.beginPath(); ctx.ellipse(-0.05 * s, -0.6 * s, 0.36 * s, 0.26 * s, -0.15, Math.PI * 0.95, 7);
      ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
      ctx.beginPath(); ctx.arc(-0.34 * s, -0.62 * s, 0.14 * s, 0, 7); ctx.fill(); ctx.stroke();
    } else if (look.hairStyle === 'melena') {
      poly(ctx, [[-0.38 * s, 0.3 * s], [-0.4 * s, -0.5 * s], [-0.1 * s, -0.74 * s], [0.3 * s, -0.66 * s], [0.36 * s, -0.3 * s], [0.18 * s, -0.52 * s], [-0.16 * s, -0.5 * s], [-0.2 * s, 0.3 * s]], look.hair, 4);
    } else if (look.hairStyle === 'despeinado') {
      for (var j = 0; j < 7; j++) {
        var a = Math.PI * (0.95 + j * 0.16);
        line(ctx, Math.cos(a) * 0.3 * s, -0.3 * s + Math.sin(a) * 0.4 * s,
          Math.cos(a) * 0.48 * s, -0.34 * s + Math.sin(a) * 0.58 * s, 5, look.hair);
      }
    } else if (look.hairStyle === 'calvo') {
      hatch(ctx, -0.3 * s, -0.66 * s, 0.5 * s, 0.12 * s, 3, r, 'rgba(107,98,87,0.8)');
    }
    if (look.lamp) {
      ctx.beginPath(); ctx.arc(0.05 * s, -0.62 * s, 0.09 * s, 0, 7);
      ctx.fillStyle = '#fff2c0'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
      line(ctx, -0.3 * s, -0.6 * s, 0.3 * s, -0.64 * s, 5);
    }
    ctx.restore();
  }
  function protagonistBack(ctx, x, y, s, r) {
    // silueta de espaldas, tinta casi pura
    poly(ctx, [[x - 0.55 * s, y + 1.2 * s], [x - 0.44 * s, y + 0.4 * s], [x - 0.15 * s, y + 0.28 * s],
      [x + 0.15 * s, y + 0.28 * s], [x + 0.44 * s, y + 0.4 * s], [x + 0.55 * s, y + 1.2 * s]], '#241e18', 5);
    ctx.beginPath(); ctx.ellipse(x, y - 0.22 * s, 0.32 * s, 0.4 * s, 0, 0, 7);
    ctx.fillStyle = '#2e2620'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
    hatch(ctx, x - 0.3 * s, y - 0.55 * s, 0.55 * s, 0.5 * s, 6, r, 'rgba(232,220,192,0.25)', true);
    // mochila
    ctx.fillStyle = '#4a3b2a'; ctx.fillRect(x - 0.3 * s, y + 0.48 * s, 0.6 * s, 0.55 * s);
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(x - 0.3 * s, y + 0.48 * s, 0.6 * s, 0.55 * s);
  }

  function speechBubble(ctx, x, y, text, W, danger) {
    ctx.save();
    ctx.font = 'bold ' + Math.max(12, W * 0.032) + 'px "Comic Sans MS", "Segoe Print", cursive';
    var words = text.split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      if (ctx.measureText(cur + ' ' + w).width > W * 0.34 && cur) { lines.push(cur); cur = w; }
      else cur = cur ? cur + ' ' + w : w;
    });
    if (cur) lines.push(cur);
    var bw = W * 0.38, bh = lines.length * W * 0.042 + 16;
    var bx = Math.min(x, W - bw - 10), by = Math.max(8, y - bh);
    ctx.beginPath();
    ctx.ellipse(bx + bw / 2, by + bh / 2, bw / 2, bh / 2, 0, 0, 7);
    ctx.fillStyle = danger ? '#1a1512' : '#f4ecd8'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
    poly(ctx, [[bx + bw * 0.3, by + bh - 4], [bx + bw * 0.18, by + bh + 22], [bx + bw * 0.48, by + bh - 6]], danger ? '#1a1512' : '#f4ecd8', 3);
    ctx.fillStyle = danger ? '#f4ecd8' : INK; ctx.textAlign = 'center';
    lines.forEach(function (ln, i) { ctx.fillText(ln, bx + bw / 2, by + 22 + i * W * 0.042); });
    ctx.restore();
  }
  function onomatopoeia(ctx, x, y, text, W, r, color) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.09 + r() * 0.1);
    var size = Math.max(20, W * 0.085);
    ctx.font = '900 ' + size + 'px "Comic Sans MS", "Segoe Print", cursive';
    ctx.textAlign = 'center';
    ctx.lineWidth = size / 6; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = color || '#e8c33a'; ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  // Dibuja la viñeta completa. art: {place, priority, actors, ono, bubble}
  function drawPanel(canvas, art, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    if (!W || !H) return;
    var r = rng(hash((art.place || '') + (art.priority || '') + (art.actors || []).join(',') + (opts.seedKey || '')));
    // papel
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    for (var i = 0; i < 130; i++) {
      ctx.fillStyle = 'rgba(120,96,60,' + (0.04 + r() * 0.08) + ')';
      ctx.fillRect(r() * W, r() * H, 2 + r() * 5, 1 + r() * 3);
    }
    var bg = BACKGROUNDS[art.place] || BACKGROUNDS.calle;
    bg(ctx, W, H, r);
    // actores según prioridad
    var actors = art.actors || [];
    if (art.priority === 'peligro') {
      var z = actors.find(function (a) { return LOOKS[a] && LOOKS[a].zombie; }) || 'zombi';
      bust(ctx, W * 0.68, H * 0.42, H * 0.62, LOOKS[z], r, true);
      protagonistBack(ctx, W * 0.2, H * 0.58, H * 0.42, r);
      // líneas de velocidad
      for (var j = 0; j < 9; j++) line(ctx, W * (0.36 + r() * 0.1), H * (0.12 + r() * 0.7), W * (0.48 + r() * 0.08), H * (0.12 + r() * 0.7), 3, 'rgba(20,16,12,0.65)');
      splatter(ctx, W * 0.88, H * 0.86, r, 12, 1.2);
      var other = actors.find(function (a) { return a !== z && LOOKS[a]; });
      if (other) bust(ctx, W * 0.42, H * 0.52, H * 0.4, LOOKS[other], r, false);
    } else if (art.priority === 'npc' && actors.length) {
      actors.slice(0, 2).forEach(function (a, idx) {
        if (LOOKS[a]) bust(ctx, W * (actors.length > 1 ? 0.34 + idx * 0.36 : 0.52), H * 0.5, H * 0.52, LOOKS[a], r, idx === 1);
      });
      protagonistBack(ctx, W * 0.13, H * 0.66, H * 0.34, r);
    } else if (art.priority === 'descubrimiento') {
      protagonistBack(ctx, W * 0.18, H * 0.6, H * 0.4, r);
      if (actors.length && LOOKS[actors[0]]) bust(ctx, W * 0.72, H * 0.5, H * 0.48, LOOKS[actors[0]], r, true);
      // foco de descubrimiento
      ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#fff2c0';
      ctx.beginPath(); ctx.ellipse(W * 0.58, H * 0.55, W * 0.2, H * 0.34, 0.2, 0, 7); ctx.fill(); ctx.restore();
    } else {
      protagonistBack(ctx, W * 0.5, H * 0.62, H * 0.38, r);
    }
    // luz por fase
    ctx.fillStyle = PHASE_LIGHT[opts.phase] || PHASE_LIGHT['mañana'];
    ctx.fillRect(0, 0, W, H);
    if (opts.phase === 'noche') {
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      var g = ctx.createRadialGradient(W * 0.5, H * 0.55, 10, W * 0.5, H * 0.55, W * 0.42);
      g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
      ctx.fillStyle = 'rgba(255,242,192,0.13)';
      ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.55, W * 0.3, H * 0.42, 0, 0, 7); ctx.fill();
    }
    // tramado de sombra inferior + semitono en esquinas
    hatch(ctx, 0, H * 0.88, W, H * 0.12, 6, r, 'rgba(20,16,12,0.5)');
    halftone(ctx, W * 0.82, 0, W * 0.18, H * 0.3, r, 'rgba(20,16,12,0.28)');
    if (art.bubble) speechBubble(ctx, W * 0.52, H * 0.3, art.bubble, W, art.priority === 'peligro');
    if (art.ono) onomatopoeia(ctx, W * 0.24, H * 0.2, art.ono, W, r, art.priority === 'peligro' ? BLOOD : '#e8c33a');
    // marco irregular de viñeta (se rompe con el peligro)
    var j = art.priority === 'peligro' ? 7 : 3.5;
    var pts = [];
    var corners = [[6, 6], [W * 0.35, 4], [W * 0.7, 7], [W - 6, 5], [W - 5, H * 0.5], [W - 7, H - 6],
      [W * 0.6, H - 4], [W * 0.3, H - 7], [6, H - 5], [5, H * 0.5]];
    corners.forEach(function (c) { pts.push([c[0] + (r() - 0.5) * j, c[1] + (r() - 0.5) * j]); });
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    pts.slice(1).forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    ctx.closePath();
    ctx.strokeStyle = INK; ctx.lineWidth = art.priority === 'peligro' ? 8 : 6; ctx.lineJoin = 'round'; ctx.stroke();
    if (art.priority === 'peligro') { // grieta en el marco
      line(ctx, W * 0.96, H * 0.06, W * 0.88, H * 0.2, 3);
      line(ctx, W * 0.88, H * 0.2, W * 0.93, H * 0.3, 2.5);
    }
  }

  var api = { drawPanel: drawPanel, BACKGROUNDS: BACKGROUNDS, LOOKS: LOOKS, PHASE_LIGHT: PHASE_LIGHT };
  root.QueVienenArt = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
