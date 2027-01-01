// Tests de interfaz 4.0 con DOM simulado: node test/ui.test.js
// Regresión 1 ene 2027: en el móvil, el botón «Volver a la selección» al
// terminar la práctica no respondía. Causa: #pulse-count conservaba
// position:absolute;inset:0 de la arena antigua y era una capa
// transparente a pantalla completa sobre el resultado (los medidores se
// salvaban por ser position:relative; el botón de volver, no).
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
let n = 0;
function ok(c, m) { assert(c, m); n++; }

// --- CSS: ninguna capa transparente sobre el resultado ---
const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
ok(!/#pulse-count\{[^}]*position:absolute/.test(css),
  '#pulse-count ya no es una capa absoluta a pantalla completa');
ok(/#pulse-count\{position:static;pointer-events:none/.test(css),
  '#pulse-count estático y sin capturar toques');
ok(/#combat-result\{position:relative;z-index:5\}/.test(css),
  'el resultado del combate va por encima');
ok(/#combat-result button\{[^}]*pointer-events:auto/.test(css),
  'los botones del resultado reciben el toque');
ok(/#combat\.combat-done #meters[^{]*\{pointer-events:none\}/.test(css),
  'al terminar, los medidores no roban el toque al resultado');

// --- DOM simulado mínimo para cargar js/game.js de verdad ---
function makeEl(tag) {
  const el = {
    tagName: (tag || 'div').toUpperCase(), children: [], dataset: {},
    style: {}, clientWidth: 360, clientHeight: 600, scrollTop: 0,
    scrollHeight: 0, disabled: false, onclick: null, id: '', type: '',
    _html: '', _text: '', _classes: new Set(), _bySelector: {},
    classList: {
      add(...cs) { cs.forEach(c => el._classes.add(c)); },
      remove(...cs) { cs.forEach(c => el._classes.delete(c)); },
      toggle(c) { el._classes.has(c) ? el._classes.delete(c) : el._classes.add(c); },
      contains(c) { return el._classes.has(c); },
    },
    setAttribute() {}, getAttribute() { return null; },
    addEventListener() {}, focus() {}, remove() { el._removed = true; },
    appendChild(child) { el.children.push(child); return child; },
    querySelector(sel) {
      const m = sel.match(/\[data-action="([^"]+)"\]/);
      if (m) return el.children.find(c => c.dataset.action === m[1]) || null;
      if (sel === '.threat') return el.children.find(c => c._classes.has('threat')) || null;
      const cm = sel.match(/\[data-circle="([^"]+)"\]/);
      if (cm) {
        const zone = el._bySelector['.ring-zone'];
        return zone ? zone.children.find(c => String(c.dataset.circle) === cm[1]) || null : null;
      }
      if (!el._bySelector[sel]) el._bySelector[sel] = makeEl('span');
      return el._bySelector[sel];
    },
    querySelectorAll() { return []; },
  };
  Object.defineProperty(el, 'className', {
    get() { return [...el._classes].join(' '); },
    set(v) { el._classes = new Set(String(v).split(/\s+/).filter(Boolean)); },
  });
  Object.defineProperty(el, 'innerHTML', {
    get() { return el._html; },
    set(v) { el._html = String(v); el.children = []; },
  });
  Object.defineProperty(el, 'textContent', {
    get() { return el._text; },
    set(v) { el._text = String(v); },
  });
  return el;
}
const byId = {};
const documentStub = {
  activeElement: null,
  getElementById(id) { if (!byId[id]) { byId[id] = makeEl('div'); byId[id].id = id; } return byId[id]; },
  createElement(tag) { return makeEl(tag); },
  addEventListener() {},
  querySelectorAll() { return []; },
};
byId.combat = makeEl('div'); byId.combat.id = 'combat'; byId.combat._classes.add('hidden');
byId.cover = makeEl('div'); byId.cover.id = 'cover';

const E = require('../js/engine.js');
require('../js/content-lab.js');
require('../js/content-meteorito.js');
require('../js/content-grimorio.js');
require('../js/content-ampliacion.js');

let rafCb = null, nowMs = 0;
const sandbox = {
  console, setTimeout, clearTimeout,
  document: documentStub,
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  navigator: {},
  performance: { now: () => nowMs },
  requestAnimationFrame(cb) { rafCb = cb; return 1; },
  cancelAnimationFrame() { rafCb = null; },
};
sandbox.window = sandbox;
sandbox.window.addEventListener = () => {};
sandbox.window.devicePixelRatio = 1;
sandbox.window.QueVienen4 = E;
sandbox.window.QueVienenArt = { drawPanel() {} };
sandbox.window.QueVienenAudio = null;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8'), sandbox);

function findById(el, id) {
  if (!el) return null;
  if (el.id === id) return el;
  for (const c of el.children) { const hit = findById(c, id); if (hit) return hit; }
  return null;
}
function runCombatToEnd() {
  for (let i = 0; i < 200 && rafCb; i++) {
    const cb = rafCb; rafCb = null;
    nowMs += 200;
    cb(nowMs);
  }
  assert(!rafCb, 'el combate termina');
}

// Práctica completa sin tocar círculos: resultado claro y vuelta tocable.
documentStub.getElementById('btn-practice').onclick();
ok(!byId.combat._classes.has('hidden'), 'la práctica abre el combate');
runCombatToEnd();
const result = documentStub.getElementById('combat-result');
ok(!result._classes.has('hidden'), 'el resultado de la práctica se muestra');
ok(/Así se habría dado este combate en una partida real/.test(result._html),
  'la práctica cuenta qué tal se habría dado el combate');
ok(/Mal: te habría alcanzado|Regular, pero sales|¡Muy bien!/.test(result._html),
  'veredicto claro de bien, regular o mal');
ok(/En una partida real habrías/.test(result._html), 'consecuencias en partida real explicadas');
ok(/parcial \d+ · total \d+/.test(result._html) && /Amenaza enemiga/.test(result._html),
  'resumen de medidores frente a umbrales');
const back = findById(result, 'combat-continue');
const repeat = findById(result, 'combat-repeat');
ok(back && typeof back.onclick === 'function', 'botón de volver a la selección presente y enlazado');
ok(repeat && typeof repeat.onclick === 'function', 'botón de repetir práctica presente y enlazado');
// El toque que en el móvil no funcionaba:
back.onclick();
ok(byId.combat._classes.has('hidden'), 'tocar «Volver a la selección» cierra el combate');
ok(!byId.cover._classes.has('hidden'), 'y vuelve a la pantalla de selección');

// Repetir la práctica también responde, y al acabar se puede volver.
documentStub.getElementById('btn-practice').onclick();
runCombatToEnd();
findById(result, 'combat-repeat').onclick();
ok(!byId.combat._classes.has('hidden'), '«Repetir práctica» abre otro combate');
ok(rafCb, 'la práctica repetida está en marcha');
runCombatToEnd();
findById(result, 'combat-continue').onclick();
ok(byId.combat._classes.has('hidden') && !byId.cover._classes.has('hidden'),
  'tras repetir, volver a la selección sigue funcionando');

// El botón equivalente del combate real usa el mismo mecanismo.
const gameSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8');
ok((gameSrc.match(/resultButtons\(box, \[/g) || []).length === 2,
  'práctica y combate real crean sus botones de resultado igual');
ok(gameSrc.includes("'Seguir la historia ▸'"), 'botón de seguir tras combate real presente');


// --- Regresión «Ahora no hay botón» (1 ene 2027): el resultado no puede
// empujar los botones fuera de la tarjeta en pantallas bajas. ---
ok(/#combat-result\{flex:1 1 auto;min-height:0;overflow-y:auto\}/.test(css),
  'el resultado scrollea por dentro en vez de desbordar la tarjeta');
ok(!/#combat-result\{flex:0 0 auto/.test(css.split('Feedback 1 ene 2027 (segunda pasada)')[1] || ''),
  'ninguna regla posterior vuelve a fijar el resultado sin scroll');
ok(/\.result-btns\{position:sticky;bottom:0/.test(css),
  'los botones del resultado quedan fijos al fondo visible');
ok(/#combat\.combat-done #meters\{flex:0 1 auto;min-height:0/.test(css),
  'los medidores ceden altura al resultado al terminar');
// Iconos, riesgo y vínculo en la interfaz.
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
ok(html.includes('id="bonds"') && html.includes('¿A quién buscas?'), 'selector de vínculo en creación');
ok(gameSrc.includes('key-icon') && gameSrc.includes("'🧟'.repeat(o.risk.shown)"),
  'opciones con icono de paso clave y riesgo 🧟');
ok(gameSrc.includes('Tu acompañante') && gameSrc.includes('Reputación') && gameSrc.includes('Rumores'),
  'diario con acompañante, reputación y rumores');
console.log('ui.test.js OK — ' + n + ' comprobaciones');
