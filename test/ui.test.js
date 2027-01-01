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
      toggle(c, force) {
        const on = force != null ? !!force : !el._classes.has(c);
        on ? el._classes.add(c) : el._classes.delete(c);
        return on;
      },
      contains(c) { return el._classes.has(c); },
    },
    _attrs: {}, _listeners: {},
    setAttribute(k, v) { el._attrs[k] = String(v); },
    getAttribute(k) { return el._attrs[k] != null ? el._attrs[k] : null; },
    addEventListener(type, fn) { (el._listeners[type] = el._listeners[type] || []).push(fn); },
    dispatch(type, ev) { (el._listeners[type] || []).forEach(fn => fn(ev || {})); },
    contains(other) { return other === el || el.children.some(c => c.contains && c.contains(other)); },
    getBoundingClientRect() {
      return el._rect || { top: 0, bottom: el.clientHeight, left: 0, right: el.clientWidth };
    },
    focus() {}, select() { el._selected = true; }, setSelectionRange() {},
    remove() { el._removed = true; },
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
    querySelectorAll(sel) {
      if (!/^\.[\w-]+$/.test(sel)) return [];
      const cls = sel.slice(1), out = [];
      (function walk(node) { node.children.forEach(c => { if (c._classes.has(cls)) out.push(c); walk(c); }); })(el);
      return out;
    },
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
  navigator: { clipboard: { writeText(t) { sandbox._copied = t; return Promise.resolve(); } } },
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
// --- Feedback 1 ene 2027: motivo bloqueado tras icono de ayuda ---
ok(!gameSrc.includes('blocked-why') && !css.includes('blocked-why'),
  'el motivo bloqueado ya no va en rojo siempre visible');
ok(gameSrc.includes("'blocked-help'") && gameSrc.includes("help.textContent = '?'"),
  'la opción bloqueada lleva icono de ayuda «?» tocable');
ok(gameSrc.includes("tip.setAttribute('role', 'tooltip')") &&
   gameSrc.includes("help.setAttribute('aria-expanded', 'false')") &&
   gameSrc.includes("help.setAttribute('aria-controls', tip.id)") &&
   gameSrc.includes("btn.setAttribute('aria-describedby', tip.id)"),
  'tooltip accesible: rol, aria-expanded, aria-controls y aria-describedby');
ok(gameSrc.includes('closeBlockedTips') && gameSrc.includes("ev.key === 'Escape'") &&
   gameSrc.includes('!list.contains(ev.target)'),
  'el tooltip se cierra tocando fuera, de nuevo o con Escape');
ok(/\.blocked-tip\{[^}]*border:3px solid var\(--blood\)/.test(css) &&
   /\.blocked-help\{[^}]*min-height:46px/.test(css),
  'tooltip legible y «?» con tamaño táctil en móvil');

// --- Feedback 1 ene 2027: opciones con scroll propio ---
ok(/#options\{display:flex;flex-direction:column;flex:0 1 auto;min-height:0/.test(css),
  'la zona de opciones cede altura en vez de desbordar la pantalla');
ok(/#options-list\{[^}]*min-height:0;overflow-y:auto/.test(css),
  'la lista de decisiones scrollea dentro de su zona');
ok(html.includes('id="options-list"') && html.includes('id="options-more"') &&
   html.includes('hay más opciones'),
  'indicador visual de que hay más opciones abajo');
ok(gameSrc.includes('updateOptionsMore') && gameSrc.includes("addEventListener('scroll', updateOptionsMore"),
  'el indicador se actualiza al desplazar la lista');
// Ningún flujo deja controles fuera de alcance en pantallas bajas.
ok(/\.cover-card\{overflow-y:auto/.test(css), 'creación: la tarjeta puede scrollear por dentro');
ok(/#modal-body\{min-height:0\}/.test(css) && /#modal-actions\{flex-wrap:wrap\}/.test(css),
  'modal/diario/epílogo: cuerpo que cede y acciones que envuelven');
ok(/#meters\{flex:0 1 auto;min-height:0;overflow-y:auto/.test(css),
  'combate: los medidores ceden y scrollean si falta altura');
ok(/@media \(max-height:700px\)\{[^}]*#panel-wrap\{min-height:84px\}/.test(css),
  'pantalla baja: la viñeta cede antes que las opciones');

// Partida real en el DOM simulado: opciones en la lista con scroll y
// el indicador aparece solo si hay opciones fuera de la zona visible.
documentStub.getElementById('professions').children[0].onclick();
documentStub.getElementById('traits').children[0].onclick();
documentStub.getElementById('traits').children[1].onclick();
documentStub.getElementById('btn-play').onclick();
const optList = documentStub.getElementById('options-list');
const optMore = documentStub.getElementById('options-more');
ok(optList.children.length >= 2, 'las decisiones se renderizan en la lista con scroll');
ok(optList.querySelectorAll('.opt-btn').length >= 2, 'botones de decisión distinguibles del «?»');
optList.scrollHeight = 900; optList.clientHeight = 300; optList.scrollTop = 0;
optList._rect = { top: 0, bottom: 300, left: 0, right: 360 };
optList.children[optList.children.length - 1]._rect =
  { top: 850, bottom: 900, left: 0, right: 360 };
optList.dispatch('scroll');
if (rafCb) { const cb = rafCb; rafCb = null; cb(0); }
ok(!optMore._classes.has('hidden'), 'con opciones fuera de pantalla, el indicador se muestra');
optList.scrollTop = 600;
optList.children[optList.children.length - 1]._rect =
  { top: 250, bottom: 300, left: 0, right: 360 };
optList.dispatch('scroll');
if (rafCb) { const cb = rafCb; rafCb = null; cb(0); }
ok(optMore._classes.has('hidden'), 'al llegar al final de la lista, el indicador se oculta');
// Regresión v57: scrollHeight con padding/sombra de sobra pero la última
// opción visible entera: el aviso NO aparece.
optList.scrollHeight = 340; optList.clientHeight = 300; optList.scrollTop = 0;
optList.children[optList.children.length - 1]._rect =
  { top: 240, bottom: 298, left: 0, right: 360 };
optList.dispatch('scroll');
if (rafCb) { const cb = rafCb; rafCb = null; cb(0); }
ok(optMore._classes.has('hidden'),
  'última opción visible entera: sin aviso aunque scrollHeight sobre');

// Partida hasta el final en el DOM simulado: el botón de copiar el log
// aparece sea cual sea el desenlace y copia texto plano estructurado.
(async () => {
  let copyBtn = null;
  for (let i = 0; i < 400 && !copyBtn; i++) {
    copyBtn = findById(optList, 'btn-copy-log');
    if (copyBtn) break;
    if (!byId.combat._classes.has('hidden')) {
      runCombatToEnd();
      const cont = findById(result, 'combat-continue');
      if (cont) cont.onclick();
      continue;
    }
    const btns = optList.children.filter(c => c._classes.has('opt-btn') && !c.disabled);
    if (!btns.length) break;
    btns[0].onclick();
  }
  ok(copyBtn && typeof copyBtn.onclick === 'function',
    'al terminar aparece «Copiar log de la partida»');
  if (copyBtn) {
    copyBtn.onclick();
    await Promise.resolve(); await Promise.resolve();
    ok(typeof sandbox._copied === 'string' &&
       sandbox._copied.includes('LOG DE PARTIDA EN CRUDO') &&
       sandbox._copied.includes('[AUDITORIA_FINALES]'),
      'el botón copia el log en crudo al portapapeles');
  }
  console.log('ui.test.js OK — ' + n + ' comprobaciones');
})().catch(e => { console.error(e); process.exit(1); });
