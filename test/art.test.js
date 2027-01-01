// Viñeta cómic horror con imágenes generadas: node test/art.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
global.QueVienenImages = undefined;
require('../js/images.js');
const Art = require('../js/art.js');
let n = 0;
function ok(c, m) { assert(c, m); n++; }

const KEYS = ['lucia','elena','tomas','marta','zombi1','zombi2','noa','hector','ines','dario',
  'meteorito','grimorio','casa','calle','farmacia','bar','hospital','bosque',
  'colegio','cerco','helicoptero','biblioteca','laboratorio','casa_vieja',
  'vera','mateo','clara','subestacion','cochera','residencia','deposito','estacion','polideportivo'];
KEYS.forEach(k => {
  const d = global.QueVienenImages[k];
  ok(d && d.startsWith('data:image/webp;base64,'), 'imagen generada embebida: ' + k);
  ok(d.length > 40000 && d.length < 220000, 'tamaño web razonable: ' + k + ' ' + d.length);
  const f = path.join(__dirname, '..', 'assets', 'img', k + '.webp');
  ok(fs.existsSync(f) && fs.statSync(f).size > 30000, 'archivo de imagen en el repo: ' + k);
});
// Prioridad de ilustración: peligro > NPC > descubrimiento > estancia
eq(Art.pickImage({ priority: 'peligro', actors: ['lucia', 'zombi'], place: 'farmacia' }), 'zombi1', 'peligro manda');
eq(Art.pickImage({ priority: 'npc', actors: ['noa'], place: 'bosque' }), 'noa', 'NPC manda sobre fondo');
eq(Art.pickImage({ priority: 'descubrimiento', actors: [], place: 'crater', image: 'meteorito' }), 'meteorito', 'descubrimiento');
eq(Art.pickImage({ priority: 'estancia', actors: [], place: 'biblioteca' }), 'biblioteca', 'fondo identificable');
eq(Art.pickImage({ priority: 'estancia', actors: [], place: 'cerco' }), 'cerco', 'fondo cerco');
eq(Art.pickImage({ priority: 'npc', actors: ['vera'], place: 'subestacion' }), 'vera', 'Vera manda sobre su fondo');
eq(Art.pickImage({ priority: 'estancia', actors: [], place: 'cochera' }), 'cochera', 'fondo cochera');
eq(Art.pickImage({ priority: 'estancia', actors: [], place: 'residencia' }), 'residencia', 'fondo residencia');
function eq(a, b, m) { assert.strictEqual(a, b, m + ' (' + a + ' !== ' + b + ')'); n++; }

// Humo de dibujo con canvas simulado e imagen ya cargada
global.Image = class { constructor() { this.complete = true; this.naturalWidth = 720; this.width = 720; this.height = 720; } };
function fakeCanvas(w, h) {
  const calls = { total: 0, texts: [], images: 0 };
  const ctx = new Proxy({}, {
    get(t, prop) {
      if (prop === 'measureText') return txt => ({ width: String(txt).length * 7 });
      if (typeof prop === 'string') return (...args) => {
        calls.total++;
        if (prop === 'drawImage') calls.images++;
        if (prop === 'fillText' || prop === 'strokeText') calls.texts.push(String(args[0]));
      };
      return undefined;
    },
    set() { return true; },
  });
  return { width: w, height: h, getContext: () => ctx, calls };
}
['mañana','mediodía','tarde','anochecer','noche'].forEach(phase => {
  KEYS.forEach(k => {
    const c = fakeCanvas(720, 460);
    Art.drawPanel(c, { priority: 'estancia', image: k, ono: '¡GRRR!', bubble: '¿Eres tú?' }, { phase, seedKey: k });
    assert(c.calls.images >= 1, 'dibuja la imagen generada ' + k + ' en ' + phase);
    n++;
  });
});
{
  const c = fakeCanvas(390, 300);
  Art.drawPanel(c, { place: 'farmacia', priority: 'npc', actors: ['lucia'], ono: '¡CLANC!', bubble: '¿Eres tú?' }, { phase: 'tarde' });
  ok(c.calls.texts.some(t => t.includes('CLANC')), 'onomatopeya dibujada');
  ok(c.calls.texts.some(t => t.includes('Eres')), 'bocadillo dibujado');
}
// Bocadillo entero dentro de la viñeta, con margen, en todos los tamaños:
// ni la elipse ni la cola ni las letras pueden tocar el borde.
{
  const measureCtx = { font: '', measureText: t => ({ width: String(t).length * 11 }) };
  const bubbles = ['¿Tú también con lo de las furgonetas?',
    'Aquí se duerme por turnos. Y se calla por turnos.',
    'Las campanas son cosa del viento. Del viento.',
    '…repetimos: eviten la zona del polígono…', '¿Eres tú?'];
  [[320, 170], [360, 220], [390, 300], [540, 320], [720, 460], [1080, 640], [280, 140]].forEach(([w, h]) => {
    bubbles.forEach(text => {
      const b = Art.bubbleLayout(measureCtx, w, h, text);
      ok(b.x >= b.margin && b.y >= b.margin, `bocadillo con margen sup/izq ${w}x${h}: ${text}`);
      ok(b.x + b.width <= w - b.margin + 0.01, `bocadillo sin recorte derecho ${w}x${h}: ${text}`);
      ok(b.tailY <= h - b.margin + 0.01, `cola del bocadillo dentro ${w}x${h}: ${text}`);
      ok(b.textW <= b.width * 0.8 + 0.01, `letras dentro de la elipse ${w}x${h}: ${text}`);
      ok(b.lines.join(' ') === text, 'bocadillo sin perder palabras: ' + text);
    });
  });
}
console.log('art.test.js OK — ' + n + ' comprobaciones');
