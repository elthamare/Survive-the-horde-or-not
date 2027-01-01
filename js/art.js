// ¡Que vienen! 4.0 — viñeta cómic horror con imágenes generadas.
// Panel superior = ilustración generada (js/images.js) según prioridad:
// peligro > NPC > descubrimiento > estancia. Encima, tinta de cómic:
// borde irregular, semitono, luz por fase, onomatopeya y bocadillo.
// Nada de vectores como imagen principal.
(function (root) {
  'use strict';
  var ACTOR_IMG = {
    lucia: 'lucia', elena: 'elena', tomas: 'tomas', marta: 'marta',
    noa: 'noa', hector: 'hector', ines: 'ines', dario: 'dario', vera: 'vera', mateo: 'mateo', clara: 'clara',
    zombi: 'zombi1', zombi2: 'zombi2', andres: 'zombi2', ivan: 'zombi1',
    sara: 'bar', bruno: 'cerco', soldado: 'cerco', piloto: 'helicoptero',
    ruiz: 'casa_vieja', cura: 'casa_vieja', cazador: 'bosque'
  };
  var PLACE_IMG = {
    casa: 'casa', calle: 'calle', farmacia: 'farmacia', bar: 'bar',
    casa_tomas: 'tomas', poligono: 'laboratorio', hospital: 'hospital',
    colegio: 'colegio', laboratorio: 'laboratorio', cerco: 'cerco',
    bosque: 'bosque', crater: 'meteorito', biblioteca: 'biblioteca',
    casa_vieja: 'casa_vieja', iglesia: 'casa_vieja', tejado: 'helicoptero',
    helipuerto: 'helicoptero', tunel: 'cerco', almacen: 'laboratorio',
    barrio: 'calle', subestacion: 'subestacion', cochera: 'cochera', residencia: 'residencia', mercado: 'colegio'
  };
  var cache = {};
  function imgFor(key) {
    var data = root.QueVienenImages || {};
    if (!data[key]) return null;
    if (!cache[key]) { var im = new Image(); im.src = data[key]; cache[key] = im; }
    return cache[key];
  }
  function pickImage(art, seedKey) {
    art = art || {};
    if (art.image && (root.QueVienenImages || {})[art.image]) return art.image;
    var actors = art.actors || [], i;
    if (art.priority === 'peligro') {
      for (i = 0; i < actors.length; i++) {
        if (/zombi|andres|ivan/.test(actors[i])) return ACTOR_IMG[actors[i]] || 'zombi1';
      }
      return (seedKey && seedKey.length % 2) ? 'zombi2' : 'zombi1';
    }
    if ((art.priority === 'npc' || art.priority === 'descubrimiento') && actors.length) {
      for (i = 0; i < actors.length; i++) {
        if (ACTOR_IMG[actors[i]] && !/zombi/.test(actors[i])) return ACTOR_IMG[actors[i]];
      }
    }
    return PLACE_IMG[art.place] || 'calle';
  }
  function hash(str) {
    var h = 0;
    str = String(str);
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h;
  }
  function drawPanel(canvas, art, opts) {
    opts = opts || {}; art = art || {};
    var ctx = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    if (!W || !H) return;
    var key = pickImage(art, opts.seedKey || '');
    var im = imgFor(key);
    ctx.fillStyle = '#0b0e1a'; ctx.fillRect(0, 0, W, H);
    function finish() {
      var veil = { 'mañana': 'rgba(255,210,31,0.05)', 'mediodía': 'rgba(255,255,255,0.02)',
        'tarde': 'rgba(255,110,0,0.10)', 'anochecer': 'rgba(224,30,38,0.16)',
        'noche': 'rgba(10,16,60,0.42)' }[opts.phase || 'mañana'];
      if (veil) { ctx.fillStyle = veil; ctx.fillRect(0, 0, W, H); }
      if (art.priority === 'peligro') { ctx.fillStyle = 'rgba(224,30,38,0.10)'; ctx.fillRect(0, 0, W, H); }
      ctx.fillStyle = 'rgba(0,0,0,0.20)';
      var step = Math.max(9, Math.round(W / 46)), x, y;
      for (y = H * 0.62; y < H; y += step) {
        for (x = (Math.round(y / step) % 2) * step / 2; x < W; x += step) {
          ctx.beginPath(); ctx.arc(x, y, step * 0.16, 0, Math.PI * 2); ctx.fill();
        }
      }
      var rnd = hash((opts.seedKey || key) + W);
      function j(n) { rnd = (rnd * 1103515245 + 12345) >>> 0; return ((rnd >> 8) % 100) / 100 * n - n / 2; }
      var m = Math.max(5, W * 0.008);
      ctx.strokeStyle = '#050505'; ctx.lineWidth = Math.max(6, W * 0.014);
      ctx.beginPath();
      ctx.moveTo(m + j(6), m + j(6)); ctx.lineTo(W / 2 + j(10), m + j(6));
      ctx.lineTo(W - m + j(6), m + j(6)); ctx.lineTo(W - m + j(6), H / 2 + j(10));
      ctx.lineTo(W - m + j(6), H - m + j(6)); ctx.lineTo(W / 2 + j(10), H - m + j(6));
      ctx.lineTo(m + j(6), H - m + j(6)); ctx.lineTo(m + j(6), H / 2 + j(10));
      ctx.closePath(); ctx.stroke();
      if (art.bubble) drawBubble(ctx, W, H, art.bubble);
      if (art.ono) {
        ctx.save(); ctx.translate(W * 0.80, H * 0.20); ctx.rotate(-0.10);
        var size = Math.max(26, Math.min(W * 0.085, 64));
        ctx.font = '900 ' + size + 'px "Arial Black", Impact, sans-serif';
        ctx.textAlign = 'center'; ctx.lineWidth = size / 5; ctx.strokeStyle = '#050505';
        ctx.strokeText(art.ono, 0, 0);
        ctx.fillStyle = art.priority === 'peligro' ? '#e01e26' : '#ffd21f';
        ctx.fillText(art.ono, 0, 0); ctx.restore();
      }
    }
    function paint() {
      var scale = Math.max(W / im.width, H / im.height);
      var dw = im.width * scale, dh = im.height * scale;
      ctx.drawImage(im, (W - dw) / 2, (H - dh) * 0.28, dw, dh);
      finish();
    }
    if (im && im.complete && im.naturalWidth) paint();
    else if (im) { im.onload = paint; finish(); }
    else finish();
  }
  // Geometría del bocadillo: se mide el texto real (no se parte por número
  // de caracteres) y todo —elipse, cola y letras— queda dentro de la viñeta
  // con margen, en cualquier tamaño. La elipse se estrecha en los extremos,
  // así que el texto solo puede ocupar su franja central segura (~76 %).
  function bubbleLayout(ctx, W, H, text) {
    var margin = Math.max(14, Math.min(30, W * 0.035, H * 0.07));
    var tailH = Math.max(16, Math.min(34, H * 0.11));
    var maxW = Math.max(80, W - margin * 2);
    var maxH = Math.max(48, H - margin * 2 - tailH);
    var size = Math.max(14, Math.min(30, W * 0.04, H * 0.095));
    var layout = null;
    while (size >= 11) {
      ctx.font = '700 ' + size + 'px "Comic Sans MS", "Segoe Print", cursive';
      var maxTextW = Math.min(maxW * 0.76, Math.max(130, W * 0.52));
      var words = String(text).split(/\s+/).filter(Boolean), lines = [], line = '';
      words.forEach(function (w) {
        var next = line ? line + ' ' + w : w;
        if (line && ctx.measureText(next).width > maxTextW) { lines.push(line); line = w; }
        else line = next;
      });
      if (line) lines.push(line);
      var textW = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
      var bw = Math.min(maxW, textW / 0.76 + size * 0.8);
      var lineH = size * 1.22;
      var bh = lines.length * lineH + size * 1.05;
      layout = { x: margin, y: margin, width: bw, height: bh, tailH: tailH,
        tailY: margin + bh + tailH, lines: lines, size: size, lineH: lineH,
        margin: margin, textW: textW };
      if (bh <= maxH && textW <= bw * 0.8) break;
      size -= 1.5;
    }
    // Último recurso en viñetas diminutas: encoge la caja a lo disponible.
    layout.height = Math.min(layout.height, maxH);
    layout.tailY = layout.y + layout.height + tailH;
    return layout;
  }
  function drawBubble(ctx, W, H, text) {
    var b = bubbleLayout(ctx, W, H, text);
    ctx.save();
    ctx.font = '700 ' + b.size + 'px "Comic Sans MS", "Segoe Print", cursive';
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#050505';
    ctx.lineWidth = Math.max(3, b.size / 6);
    ctx.beginPath();
    ctx.ellipse(b.x + b.width / 2, b.y + b.height / 2, b.width / 2, b.height / 2, -0.02, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.x + b.width * 0.70, b.y + b.height * 0.90);
    ctx.lineTo(b.x + b.width * 0.90, b.tailY);
    ctx.lineTo(b.x + b.width * 0.54, b.y + b.height * 0.97);
    ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0a0a0a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var firstY = b.y + b.height / 2 - (b.lines.length - 1) * b.lineH / 2;
    b.lines.forEach(function (l, i) { ctx.fillText(l, b.x + b.width / 2, firstY + i * b.lineH); });
    ctx.restore();
  }
  var api = { drawPanel: drawPanel, pickImage: pickImage, bubbleLayout: bubbleLayout,
    ACTOR_IMG: ACTOR_IMG, PLACE_IMG: PLACE_IMG };
  root.QueVienenArt = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
