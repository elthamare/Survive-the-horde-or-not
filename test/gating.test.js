// Tests del cierre de historias: conocimiento, ocultación y azar de rutas.
// node test/gating.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const E = require('../js/engine.js');
require('../js/content-lab.js');
require('../js/content-meteorito.js');
require('../js/content-grimorio.js');
require('../js/content-ampliacion.js');
let n = 0;
function ok(c, m) { assert(c, m); n++; }

const ORIGINS = ['laboratorio', 'meteorito', 'grimorio'];
function fresh(origin, seed) {
  return E.newGame({ seed: seed || 7, origin, profession: 'enfermera', traits: ['negociadora', 'oido_fino'] });
}

// Día 0: el diario no revela hilo, rutas ni rumores; la escena no nombra
// conceptos no descubiertos en texto, etiquetas ni iconos.
for (const origin of ORIGINS) {
  for (const seed of [1, 7, 42, 1234]) {
    const s = fresh(origin, seed);
    const d = E.diary(s);
    ok(d.thread.length === 0, origin + ' diario día 0 sin hilo');
    ok(d.routes.length === 0, origin + ' diario día 0 sin rutas');
    ok(d.rumors.length === 0, origin + ' diario día 0 sin rumores no oídos');
    const sc = E.currentScene(s);
    const visible = [sc.title, sc.text, sc.outcome || '']
      .concat(sc.options.map(o => o.label + ' ' + (o.blocked || '')))
      .concat([JSON.stringify(d)]).join('\n');
    const concepts = E.ORIGINS[origin].concepts || {};
    ok(Object.keys(concepts).length >= 3, origin + ' define conceptos de conocimiento');
    for (const [id, c] of Object.entries(concepts)) {
      if (E.knowLevel(s, id) >= (c.revealAt == null ? 2 : c.revealAt)) continue;
      for (const [term] of c.terms || []) {
        ok(!new RegExp(term, 'i').test(visible),
          origin + ' no nombra «' + term + '» sin descubrirlo (semilla ' + seed + ')');
      }
    }
    ok(sc.options.every(o => !o.icon || E.conceal(s, o.label) === o.label),
      origin + ' sin iconos que filtren pasos clave');
  }
}

// Azar de rutas: 1-2 directas por partida, resto tardías con día 3-5, y
// en muchas semillas cada ruta es directa alguna vez y tardía alguna vez.
for (const origin of ORIGINS) {
  const directSeen = {}, tardiaSeen = {};
  for (let seed = 1; seed <= 300; seed++) {
    const s = fresh(origin, seed);
    const ids = E.ORIGINS[origin].routeIds || [];
    ok(ids.length >= 4, origin + ' declara rutas para el azar');
    const direct = ids.filter(id => E.routeDirect(s, id));
    ok(direct.length >= 1 && direct.length <= 2,
      origin + ' 1-2 rutas directas (semilla ' + seed + ': ' + direct.length + ')');
    for (const id of ids) {
      if (E.routeDirect(s, id)) { directSeen[id] = true; ok(E.routeDay(s, id) === 0, 'directa abre día 0'); }
      else {
        tardiaSeen[id] = true;
        const day = E.routeDay(s, id);
        ok(day >= 3 && day <= 5, origin + ' vía tardía abre día 3-5: ' + id + ' día ' + day);
      }
    }
  }
  for (const id of E.ORIGINS[origin].routeIds) {
    ok(directSeen[id] && tardiaSeen[id], origin + ' ruta ' + id + ' a veces directa y a veces tardía');
  }
}

// Opción bloqueada: visible con motivo y no elegible.
{
  let found = null;
  outer: for (const origin of ORIGINS) {
    for (let seed = 1; seed <= 60 && !found; seed++) {
      const s = fresh(origin, seed);
      // Recorre escenas conocidas buscando una bloqueada en estado avanzado.
      s.day = 6;
      for (const sceneId of Object.keys(E.ORIGINS[origin].scenes)) {
        s.sceneId = sceneId;
        try {
          const sc = E.currentScene(s);
          const b = sc.options.find(o => o.blocked);
          if (b) { found = { s, b, sceneId }; break outer; }
        } catch (e) { /* escena que exige estado: se salta */ }
      }
    }
  }
  ok(found, 'existe alguna opción bloqueada con motivo');
  if (found) {
    ok(found.b.blocked.length > 3, 'el bloqueo explica el motivo: ' + found.b.blocked);
    assert.throws(() => E.choose(found.s, found.b.index), /bloqueada/); n++;
  }
}

// Ayuda sin orígenes ni finales; meta sin orígenes.
{
  const game = fs.readFileSync(path.join(__dirname, '..', 'js', 'game.js'), 'utf8');
  const help = game.slice(game.indexOf('function helpHtml'), game.indexOf('function bindSettings'));
  ok(!/laboratorio|meteorito|grimorio|helicóptero|ritual|cura/i.test(help),
    'la ayuda no enumera orígenes ni finales');
  const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const meta = (index.match(/<meta name="description"[^>]*>/) || [''])[0];
  ok(!/laboratorio|meteorito|grimorio/i.test(meta), 'la meta no enumera orígenes');
}

// Migración: guardado anterior gana conocimiento conservador y plan de rutas.
{
  const s = fresh('grimorio', 99);
  const raw = JSON.parse(E.serialize(s));
  delete raw.knowledge; delete raw.routePlan; delete raw.prepared; delete raw.attempts;
  raw.cure.verdad = true;
  const loaded = E.deserialize(JSON.stringify(raw));
  ok(loaded.knowledge && loaded.knowledge.verdad === 2, 'migración infiere conocimiento de lo conseguido');
  ok(loaded.routePlan && Object.keys(loaded.routePlan).length >= 4, 'migración genera plan de rutas');
  ok(loaded.prepared && loaded.attempts, 'migración añade preparación e intentos');
}

// Epílogo: sin descubrir la verdad no se revela el origen.
{
  const s = fresh('laboratorio', 5);
  s.finished = true; s.day = 7;
  const text = E.summary(s).join('\n');
  ok(!/era, como sospechabas/.test(text), 'epílogo no revela origen no descubierto');
  E.learn(s, 'verdad', 2);
  ok(/era, como sospechabas/.test(E.summary(s).join('\n')), 'epílogo revela origen descubierto');
}

console.log('gating.test.js: ' + n + ' comprobaciones OK');
