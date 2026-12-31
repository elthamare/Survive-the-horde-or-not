// ¡Que vienen! 3.0 — geometría del plano principal (presentación pura).
// Sin DOM: el mismo archivo corre en el navegador y en Node (tests).
// El plano encuadra el edificio actual y su calle a tamaño legible; la
// ciudad entera vive en el panel Mapa. Sin cámara interpolada: el layout
// es determinista para un estado y un tamaño de canvas, así que el
// rectángulo dibujado, el contorno dorado y el hit-testing del toque son
// exactamente el mismo rectángulo.
(function (root) {
  'use strict';
  const L = root.QueVienenLogic ||
    (typeof require !== 'undefined' ? require('./logic.js') : null);

  const MARGIN_X = 0.62;   // franjas laterales: callejón / salidas de calle
  const TOP = 0.5;         // franja superior: nombre del edificio / salida norte
  const BOTTOM = 0.62;     // franja inferior: salida sur
  const STREET_H = 0.92;   // banda de calle bajo la planta
  const ESCAPE_H = 0.58;   // banda de escape bajo la calle, si lo hay en la manzana

  function zone(state, id) { return state.world.zones[id]; }
  function neighborZones(state, id) {
    return L.neighbors(state.world, id).map(n => ({ zone: zone(state, n.to), edge: n.edge }));
  }
  function buildingById(state, id) {
    return state.world.buildings.find(b => b.id === id) || null;
  }

  // Edificio, calle, callejón y escape de la manzana en la que estás,
  // estés dentro, en la calle, en el callejón o en el escape.
  function focusContext(state) {
    const pz = zone(state, state.player.zone);
    let building = pz.buildingId ? buildingById(state, pz.buildingId) : null;
    let street = (pz.kind === 'calle' || pz.kind === 'plaza') ? pz : null;
    if (!building) {
      const nb = neighborZones(state, pz.id).find(n => n.zone.buildingId);
      if (nb) building = buildingById(state, nb.zone.buildingId);
    }
    if (!street) {
      const nb = neighborZones(state, pz.id)
        .find(n => n.zone.kind === 'calle' || n.zone.kind === 'plaza');
      if (nb) street = nb.zone;
    }
    if (!building && street) {
      // calle sin entrada directa en el grafo (no debería pasar): el
      // edificio cuya entrada da a esta calle, buscado por la manzana.
      building = state.world.buildings.find(b =>
        neighborZones(state, b.rooms[0]).some(n => n.zone.id === street.id)) || null;
    }
    if (building && !street) {
      const nb = neighborZones(state, building.rooms[0])
        .find(n => n.zone.kind === 'calle' || n.zone.kind === 'plaza');
      if (nb) street = nb.zone;
    }
    let alley = pz.kind === 'callejon' ? pz : null;
    if (!alley && street) {
      const nb = neighborZones(state, street.id).find(n => n.zone.kind === 'callejon');
      if (nb) alley = nb.zone;
    }
    if (!alley && building) {
      for (const roomId of building.rooms) {
        const nb = neighborZones(state, roomId).find(n => n.zone.kind === 'callejon');
        if (nb) { alley = nb.zone; break; }
      }
    }
    let escape = null;
    if (street) {
      const nb = neighborZones(state, street.id)
        .find(n => n.zone.kind === 'escape' && n.zone.escape);
      if (nb) escape = nb.zone;
    }
    if (pz.kind === 'escape' && pz.escape && !pz.buildingId) escape = pz;
    return { building, street, alley, escape };
  }

  // Planta del edificio orientada para leerse: la entrada hacia la calle
  // (abajo) y la habitación con ventana al callejón hacia la derecha.
  function orientedRooms(state, building, alley) {
    const lay = L.buildingLayout(state.world, building);
    const entrance = building.rooms[0];
    let windowRoom = null;
    if (alley) {
      const nb = neighborZones(state, alley.id).find(n => n.zone.buildingId === building.id);
      if (nb) windowRoom = nb.zone.id;
    }
    let best = null;
    for (const flipX of [false, true]) for (const flipY of [false, true]) {
      const pos = {};
      building.rooms.forEach(id => {
        const p = lay.pos[id];
        pos[id] = { x: flipX ? lay.w - 1 - p.x : p.x, y: flipY ? lay.h - 1 - p.y : p.y };
      });
      const e = pos[entrance];
      let score = (lay.h - 1 - e.y) * 2 + Math.abs(e.x - (lay.w - 1) / 2) * 0.5;
      if (windowRoom) score += (lay.w - 1 - pos[windowRoom].x) * 1.5;
      if (!best || score < best.score) best = { pos, score };
    }
    return { pos: best.pos, w: lay.w, h: lay.h };
  }

  // Tono por zona, nítido y sin resplandores que lo borren: la actual en
  // claro, las adyacentes semi-oscuras según la conexión, lo visitado
  // recordado atenuado y el resto casi negro. `dark` es el velo que se
  // pinta sobre el suelo de la zona; `label` la opacidad de su nombre.
  function toneFor(vis) {
    if (vis.level === 'actual') return { dark: 0, label: 1 };
    if (vis.level === 'adyacente')
      return { dark: Math.round((0.78 - 0.52 * vis.openness) * 1000) / 1000, label: 0.95 };
    if (vis.level === 'memoria') return { dark: 0.74, label: 0.62 };
    return { dark: 0.94, label: 0 };
  }

  // Layout completo en píxeles CSS para un canvas de W×H.
  // rects[id] = {x,y,w,h,level,openness,adjacent,exit?} de cada zona
  // dibujada; las adyacentes que no caben en la manzana (calles vecinas)
  // reciben una franja de salida en el borde que les corresponde, así
  // que TODA zona adyacente es visible y tocable.
  function sceneLayout(state, W, H) {
    const ctx = focusContext(state);
    const rooms = ctx.building ? orientedRooms(state, ctx.building, ctx.alley)
      : { pos: {}, w: 3, h: 3 };
    const bw = Math.max(2, rooms.w), bh = Math.max(2, rooms.h);
    const sceneW = bw + MARGIN_X * 2;
    const sceneH = TOP + bh + STREET_H + (ctx.escape ? ESCAPE_H : 0) + BOTTOM;
    const scale = Math.min(W / sceneW, H / sceneH);
    const ox = (W - sceneW * scale) / 2, oy = (H - sceneH * scale) / 2;
    const px = (x, y, w, h) => ({
      x: ox + x * scale, y: oy + y * scale, w: w * scale, h: h * scale,
    });
    const rects = {};
    const streetY = TOP + bh;
    if (ctx.building) {
      ctx.building.rooms.forEach(id => {
        const p = rooms.pos[id];
        rects[id] = px(MARGIN_X + (bw - rooms.w) / 2 + p.x, TOP + p.y, 1, 1);
      });
    }
    if (ctx.street) rects[ctx.street.id] = px(0, streetY, sceneW, STREET_H);
    if (ctx.alley)
      rects[ctx.alley.id] = px(MARGIN_X + bw + 0.04, TOP, MARGIN_X - 0.08, bh);
    if (ctx.escape)
      rects[ctx.escape.id] = px(0, streetY + STREET_H, sceneW, ESCAPE_H);

    // Salidas adyacentes fuera de la manzana: franja en su borde.
    const pz = zone(state, state.player.zone);
    const exits = [];
    L.neighbors(state.world, pz.id).forEach(link => {
      if (rects[link.to]) return;
      const z = zone(state, link.to);
      const dx = z.x - pz.x, dy = z.y - pz.y;
      let side = 'bottom';
      if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) side = dx < 0 ? 'left' : 'right';
      else if (dy !== 0) side = dy < 0 ? 'top' : 'bottom';
      exits.push({ id: link.to, side });
    });
    const bySide = {};
    exits.forEach(e => { (bySide[e.side] = bySide[e.side] || []).push(e); });
    Object.keys(bySide).forEach(side => {
      const list = bySide[side], n = list.length;
      list.forEach((e, i) => {
        let r;
        if (side === 'left') r = px(0.03, streetY + (STREET_H / n) * i, MARGIN_X - 0.06, STREET_H / n);
        else if (side === 'right') r = px(sceneW - MARGIN_X + 0.03, streetY + (STREET_H / n) * i, MARGIN_X - 0.06, STREET_H / n);
        else if (side === 'top') r = px((sceneW / n) * i, 0.03, sceneW / n, TOP - 0.06);
        else r = px((sceneW / n) * i, sceneH - BOTTOM + 0.04, sceneW / n, BOTTOM - 0.08);
        r.exit = side;
        rects[e.id] = r;
      });
    });

    const adjacentIds = new Set(L.neighbors(state.world, pz.id).map(n => n.to));
    Object.keys(rects).forEach(id => {
      const vis = L.zoneVisibility(state, id);
      rects[id].id = id;
      rects[id].level = vis.level;
      rects[id].openness = vis.openness;
      rects[id].adjacent = adjacentIds.has(id);
    });
    return {
      rects, scale, sceneW, sceneH, ox, oy, W, H,
      building: ctx.building, street: ctx.street, alley: ctx.alley,
      escape: ctx.escape, roomsW: rooms.w, roomsH: rooms.h,
      streetY: oy + streetY * scale,
    };
  }

  // Toque → zona. Prioridad: adyacentes primero y, entre solapadas, la
  // más pequeña (una habitación sobre la banda de calle gana a la calle).
  // Dedo gordo: si no acierta ninguna, la adyacente más cercana a ≤18 px.
  function hitTest(layout, px, py) {
    const hits = Object.values(layout.rects)
      .filter(r => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h)
      .sort((a, b) =>
        ((a.adjacent ? 0 : 1) - (b.adjacent ? 0 : 1)) ||
        ((a.level === 'actual' ? 1 : 0) - (b.level === 'actual' ? 1 : 0)) ||
        (a.w * a.h - b.w * b.h));
    if (hits.length) return hits[0].id;
    let best = null, bestD = 18;
    Object.values(layout.rects).filter(r => r.adjacent).forEach(r => {
      const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
      const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
      const d = Math.hypot(dx, dy);
      if (d < bestD) { bestD = d; best = r; }
    });
    return best ? best.id : null;
  }

  // ---------- paneles dinámicos (texto de zona y log) ----------
  // Al entrar en una sala el texto sale grande; tocarlo lo deja compacto
  // y tocarlo otra vez lo vuelve a abrir. El log tiene su propio toggle,
  // independiente. Estado puro para poder testearlo sin DOM.
  function createPanels() { return { message: 'grande', log: 'compacto', zoneId: null }; }
  function togglePanel(panels, which) {
    panels[which] = panels[which] === 'grande' ? 'compacto' : 'grande';
    return panels[which];
  }
  // Devuelve true si es una zona nueva (el texto debe salir grande).
  function panelsEnterZone(panels, zoneId) {
    if (panels.zoneId === zoneId) return false;
    panels.zoneId = zoneId;
    panels.message = 'grande';
    return true;
  }

  // ---------- desplazamiento gráfico entre estancias ----------
  // Interpolación con easing suave y un pequeño arco (paso) para que el
  // personaje camine de una zona a otra en vez de teletransportarse.
  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function animationPoint(anim, now) {
    const raw = anim.duration > 0 ? (now - anim.start) / anim.duration : 1;
    const t = Math.max(0, Math.min(1, raw));
    const e = easeInOut(t);
    const arc = Math.sin(t * Math.PI) * (anim.arc == null ? 7 : anim.arc);
    return {
      x: anim.from.x + (anim.to.x - anim.from.x) * e,
      y: anim.from.y + (anim.to.y - anim.from.y) * e - arc,
      t, done: raw >= 1,
      // balanceo de pasos: dos apoyos por desplazamiento
      bob: Math.abs(Math.sin(t * Math.PI * 4)) * 2.2 * (t > 0 && t < 1 ? 1 : 0),
    };
  }
  function makeAnimation(id, kind, from, to, now, duration) {
    return { id, kind, from, to, start: now, duration: duration || 620, arc: 7 };
  }

  const api = { focusContext, orientedRooms, toneFor, sceneLayout, hitTest,
    createPanels, togglePanel, panelsEnterZone, easeInOut, animationPoint, makeAnimation,
    MARGIN_X, TOP, BOTTOM, STREET_H, ESCAPE_H };
  root.QueVienenPlan = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
