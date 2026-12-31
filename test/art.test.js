// Humo de la viñeta cómic horror con canvas simulado: node test/art.test.js
const assert = require('assert');
const Art = require('../js/art.js');
let n = 0;
function ok(c, m) { assert(c, m); n++; }

function fakeCanvas(w, h) {
  const calls = { total: 0, texts: [] };
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get(t, prop) {
      if (prop === 'canvas') return null;
      if (prop === 'createRadialGradient') return () => gradient;
      if (prop === 'measureText') return txt => ({ width: String(txt).length * 7 });
      if (typeof prop === 'string') {
        return (...args) => {
          calls.total++;
          if (prop === 'fillText' || prop === 'strokeText') calls.texts.push(String(args[0]));
        };
      }
      return undefined;
    },
    set() { return true; },
  });
  return { width: w, height: h, getContext: () => ctx, calls };
}

const places = Object.keys(Art.BACKGROUNDS);
ok(places.length >= 10, 'fondos de lugar: ' + places.join(','));
const phases = Object.keys(Art.PHASE_LIGHT);
const combos = [
  { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR!', bubble: '¡No dejes que entren!' },
  { priority: 'peligro', actors: ['andres', 'lucia'], ono: '¡CRAC!' },
  { priority: 'npc', actors: ['lucia'], bubble: 'No te acerques a la puerta de atrás.' },
  { priority: 'npc', actors: ['marta', 'sara'], ono: '¡CLIN!' },
  { priority: 'npc', actors: ['elena'], bubble: 'Muestra, datos y laboratorio.' },
  { priority: 'npc', actors: ['tomas'] },
  { priority: 'npc', actors: ['bruno', 'soldado'] },
  { priority: 'descubrimiento', actors: [] },
  { priority: 'estancia', actors: [] },
];
places.forEach(place => {
  phases.forEach(phase => {
    combos.forEach((art, i) => {
      const c = fakeCanvas(720, 460);
      Art.drawPanel(c, Object.assign({ place }, art), { phase, seedKey: 'test' + i });
      assert(c.calls.total > 60, place + '/' + phase + '/' + art.priority + ' dibuja de verdad (' + c.calls.total + ' llamadas)');
      n++;
    });
  });
});
// onomatopeya y bocadillo llegan al canvas
{
  const c = fakeCanvas(720, 460);
  Art.drawPanel(c, { place: 'farmacia', priority: 'npc', actors: ['lucia'], ono: '¡CLANC!', bubble: '¿Eres tú?' }, { phase: 'tarde' });
  ok(c.calls.texts.some(t => t.includes('CLANC')), 'onomatopeya dibujada');
  ok(c.calls.texts.some(t => t.includes('Eres')), 'bocadillo dibujado');
}
// tamaños pequeños de móvil y grande de PC
[[360, 240], [390, 300], [1080, 620]].forEach(([w, h]) => {
  const c = fakeCanvas(w, h);
  Art.drawPanel(c, { place: 'calle', priority: 'peligro', actors: ['zombi'], ono: '¡GRRR!' }, { phase: 'noche' });
  ok(c.calls.total > 60, 'viñeta a ' + w + 'x' + h);
});
console.log('art.test.js OK — ' + n + ' comprobaciones');
