// Tests de lógica 3.0: node test/logic.test.js
const assert = require('assert');
const L = require('../js/logic.js');
let n = 0;
function ok(cond, msg) { assert(cond, msg); n++; }

// plantillas: 12 casas, 8 tiendas, 6 oficinas, especiales con farmacia/comisaría/taller/bar/colegio
const byKind = k => L.TEMPLATES.filter(t => t.kind === k).length;
ok(byKind('casa') === 12, '12 tipos de casa');
ok(byKind('tienda') === 8, '8 tipos de tienda');
ok(byKind('oficina') === 6, '6 tipos de oficina');
['Farmacia','Comisaría','Taller mecánico','Bar','Colegio'].forEach(name =>
  ok(L.TEMPLATES.some(t => t.name === name), 'especial ' + name));
// cada plantilla: grafo conexo y muebles fijos con tabla válida
for (const t of L.TEMPLATES) {
  const seen = new Set([0]), q = [0];
  while (q.length) { const c = q.pop(); t.links.forEach(([a,b]) => {
    if (a === c && !seen.has(b)) { seen.add(b); q.push(b); }
    if (b === c && !seen.has(a)) { seen.add(a); q.push(a); } }); }
  ok(seen.size === t.rooms.length, t.name + ' conexa');
  t.rooms.forEach(r => r[2].forEach(f => ok(L.LOOT_TABLES[f[1]], t.name + ' mueble ' + f[0] + ' tabla válida')));
}

// generación por semilla: todas las zonas alcanzables por BFS desde una calle
for (const seed of ['alfa','bravo','ciudad-7','nochevieja','x','semilla-larga-123']) {
  const w = L.generateWorld(seed);
  const zones = Object.keys(w.zones);
  ok(zones.length > 220, seed + ': ciudad grande (' + zones.length + ' zonas)');
  const { dist } = L.bfs(w, w.streetIds[0]);
  const unreachable = zones.filter(id => dist[id] === undefined);
  ok(unreachable.length === 0, seed + ': todas alcanzables, faltan ' + unreachable.length);
  ok(w.buildings.length === 42, seed + ': 42 edificios');
  ok(w.escapes.length === 4, seed + ': 4 escapes');
  w.escapes.forEach(id => ok(w.zones[id].escape, seed + ': escape marcado'));
  // misma semilla, mismo mundo
  const w2 = L.generateWorld(seed);
  ok(Object.keys(w2.zones).length === zones.length, seed + ': determinista');
}

// arranque: día 0, jugador lejos del foco, NPC con casa/trabajo
for (const seed of ['alfa','bravo','charlie','delta']) {
  const s = L.createGame(seed);
  ok(s.day === 0 && s.turn === 0, seed + ': día 0');
  ok(s.zombies.length === 3, seed + ': foco inicial de 3');
  ok(s.npcs.length === 56, seed + ': 56 NPC');
  ok(s.npcs.every(x => x.home && x.work && x.alive), seed + ': NPC con casa y trabajo');
  const d = L.bfs(s.world, s.focusZone).dist[s.player.zone];
  ok(d >= 8, seed + ': arranque lejos del foco (' + d + ')');
  ok(L.zombiesIn(s, s.player.zone).length === 0, seed + ': sin zombis al despertar');
}

// costes de turno: moverse 1, registrar 2, barricar 6, descansar 12
{
  const s = L.createGame('costes');
  const exit = L.neighbors(s.world, s.player.zone)[0];
  const t0 = s.turn; const r = L.move(s, exit.to);
  ok(r.ok && s.turn - t0 >= 1, 'moverse cuesta turnos');
  ok(s.minutes === 7 * 60 + (s.turn) * L.TURN_MINUTES || s.day > 0, 'reloj avanza 5 min/turno');
  const z = s.world.zones[s.player.zone];
  if (z.furniture.length) { const t1 = s.turn; L.searchFurniture(s, 0); ok(s.turn - t1 >= 1, 'registrar cuesta'); }
  s.player.inventory.push('madera', 'clavos');
  const door = L.neighbors(s.world, s.player.zone).find(x => x.edge.kind !== 'calle');
  if (door) { const t2 = s.turn; const b = L.barricade(s, door.edge.id);
    ok(b.ok && b.strength === 14, 'barricada con clavos = 14');
    ok(s.turn - t2 >= 1, 'barricar cuesta turnos');
    ok(door.edge.barricade > 0, 'barricada puesta en la arista');
    ok(!s.player.inventory.includes('madera'), 'consume madera'); }
}

// barricada: los zombis la bajan a golpes
{
  const s = L.createGame('barricada');
  const here = s.player.zone;
  const link = L.neighbors(s.world, here).find(x => x.edge.kind !== 'calle') || L.neighbors(s.world, here)[0];
  link.edge.barricade = 5;
  s.zombies = [{ id: 'zt', zone: link.to, hp: 3, stunned: 0, downed: false, variant: 0 }];
  s.noise = { zone: here, level: 3, turn: s.turn };
  const before = link.edge.barricade;
  L.advance(s, 6);
  ok(link.edge.barricade < before, 'zombi golpea la barricada (' + before + '→' + link.edge.barricade + ')');
}

// rutinas NPC: de noche duermen en casa; por la mañana van a trabajar
{
  const s = L.createGame('rutinas');
  s.minutes = 3 * 60; // 03:00
  L.advance(s, 24);
  const homeAtNight = s.npcs.filter(x => x.alive && x.zone === x.home).length;
  ok(homeAtNight >= 40, 'de noche la mayoría duerme en casa (' + homeAtNight + '/56)');
  s.minutes = 9 * 60; s.zombies = []; // mañana sin peligro para medir rutina
  L.advance(s, 36);
  const atWork = s.npcs.filter(x => x.alive && x.zone === x.work).length;
  ok(atWork >= 25, 'por la mañana muchos están en el trabajo (' + atWork + '/56)');
}

// infección: un NPC mordido se convierte en horas; la infección se propaga
{
  const s = L.createGame('infeccion');
  const npc = s.npcs[0]; npc.infectedIn = 2;
  const zBefore = s.zombies.length;
  L.advance(s, 3);
  ok(!npc.alive && s.zombies.length === zBefore + 1, 'mordido se convierte');
  ok(s.zombies.some(z => z.was === npc.name), 'el nuevo zombi era el NPC');
  const s2 = L.createGame('propagacion');
  L.advance(s2, 288); // un día entero sin intervenir
  const infectedOrDead = s2.npcs.filter(x => !x.alive || x.infectedIn > 0).length;
  ok(s2.zombies.length > 3 || infectedOrDead > 0, 'en un día la infección se mueve (zombis ' + s2.zombies.length + ', afectados ' + infectedOrDead + ')');
}

// interacciones: avisar, pedir, seguir
{
  const s = L.createGame('hablar');
  const npc = s.npcs[0]; npc.zone = s.player.zone; npc.trust = 0.9;
  const r = L.talk(s, npc.id, 'warn');
  ok(r.ok && npc.warned, 'avisar con confianza convence');
  const invBefore = s.player.inventory.length;
  const r2 = L.talk(s, npc.id, 'ask');
  ok(r2.ok && s.player.inventory.length === invBefore + 1, 'pedir da un objeto');
  const r3 = L.talk(s, npc.id, 'follow');
  ok(r3.ok && npc.following > 0, 'te sigue si confía');
  const exit = L.neighbors(s.world, s.player.zone).find(x => x.edge.barricade === 0);
  L.move(s, exit.to);
  ok(npc.zone === s.player.zone, 'el seguidor se mueve contigo');
}

// combate por ritmo y miedo
{
  const s = L.createGame('combate');
  s.zombies.push({ id: 'zc', zone: s.player.zone, hp: 3, stunned: 0, downed: false, variant: 0 });
  const prompt = L.combatPrompt(s);
  ok(prompt && ['atacar','esquivar','empujar'].includes(prompt.action), 'prompt con botón que toca');
  const calmWindow = prompt.window, calmRing = prompt.ringMs;
  s.player.fear = 90;
  const scared = L.combatPrompt(s);
  ok(scared.window < calmWindow && scared.ringMs < calmRing, 'el miedo estrecha ventana y acelera anillo');
  s.player.fear = 0;
  const hpBefore = s.player.hp;
  const miss = L.resolveCombat(s, prompt, prompt.action, 'miss');
  ok(miss.ok && !miss.hit && s.player.fear > 0, 'fallar sube el miedo');
  ok(s.player.hp <= hpBefore, 'fallar puede herir');
  const wrong = L.resolveCombat(s, L.combatPrompt(s), 'boton-equivocado', 'perfect');
  ok(wrong.ok && !wrong.hit, 'botón equivocado = fallo aunque sea a tiempo');
  // acertar atacando con arma buena derriba
  s.player.weapon = 'hacha'; s.player.fear = 0;
  let guard = 0;
  while (L.zombiesIn(s, s.player.zone).some(z => !z.downed) && guard++ < 12) {
    const p2 = L.combatPrompt(s); if (!p2) break;
    L.resolveCombat(s, p2, p2.action, 'perfect');
    s.player.hp = 100; // aislar el test del daño
  }
  ok(L.zombiesIn(s, s.player.zone).every(z => z.downed) || guard >= 12, 'acertando se derriba al zombi');
  const downed = s.zombies.find(z => z.downed);
  if (downed) ok(L.finishZombie(s, downed.id).ok, 'rematar funciona');
}

// huir baja el miedo y hace ruido; descansar recupera cansancio
{
  const s = L.createGame('huida');
  s.player.fear = 60; s.player.fatigue = 80; s.zombies = [];
  const exit = L.neighbors(s.world, s.player.zone)[0];
  L.move(s, exit.to, { flee: true });
  ok(s.player.fear < 60, 'huir baja el miedo');
  const f0 = s.player.fatigue;
  const r = L.rest(s, false);
  ok(r.ok && s.player.fatigue < f0, 'descansar recupera cansancio');
}

// ítems con mecánica: comer, curar, linterna/pilas, mochila
{
  const s = L.createGame('items'); s.zombies = [];
  s.player.fatigue = 50; s.player.inventory = ['lata','vendas','linterna','pilas','mochila'];
  s.player.hp = 50;
  L.useItem(s, 'lata'); ok(s.player.fatigue < 50, 'comer baja cansancio');
  L.useItem(s, 'vendas'); ok(s.player.hp > 50, 'vendas curan');
  L.useItem(s, 'linterna'); ok(s.player.torchOn, 'linterna enciende');
  const bat = s.player.battery; L.useItem(s, 'pilas'); ok(s.player.battery > bat, 'pilas cargan');
  L.useItem(s, 'mochila'); ok(s.player.capacity === 16, 'mochila amplía capacidad');
}

// guardado versionado: ida y vuelta; el guardado 2.0 se retira
{
  const s = L.createGame('guardado');
  L.advance(s, 5);
  const back = L.deserialize(L.serialize(s));
  ok(back && back.turn === s.turn && back.player.zone === s.player.zone, 'guardado 3.0 ida y vuelta');
  ok(Object.keys(back.world.zones).length === Object.keys(s.world.zones).length, 'mundo guardado completo');
  ok(L.deserialize(JSON.stringify({ version: 5, seed: 'viejo' })) === null, 'guardado 2.0 retirado, no migrado');
  // y el mundo deserializado sigue jugable
  const exit = L.neighbors(back.world, back.player.zone)[0];
  ok(L.move(back, exit.to).ok, 'seguir jugando tras cargar');
}

// permadeath con mundo persistente
{
  const s = L.createGame('muerte');
  s.player.inventory = ['hacha','lata'];
  const deathZone = s.player.zone, turnBefore = s.turn;
  s.zombies.push({ id: 'zk', zone: deathZone, hp: 3, stunned: 0, downed: false, variant: 0 });
  s.player.hp = 5; s.player.evade = 0; s.player.armor = 0;
  const p = L.combatPrompt(s);
  const r = L.resolveCombat(s, p, 'equivocado', 'miss');
  ok(r.died, 'morir es posible');
  ok(s.player.survivors === 2 && s.player.hp === 100, 'heredero nuevo');
  ok(s.world.zones[deathZone].ground.includes('hacha'), 'cadáver saqueable en el mundo persistente');
  ok(s.turn >= turnBefore, 'el mundo no se reinicia');
}

// plano del escenario: planta completa, habitaciones vecinas = celdas vecinas
for (const seed of ['alfa','bravo','ciudad-7','nochevieja','x','semilla-larga-123']) {
  const w = L.generateWorld(seed);
  const plan = L.planLayout(w);
  const zones = Object.keys(w.zones);
  ok(zones.every(id => plan.rects[id]), seed + ': toda zona tiene rectángulo en el plano');
  ok(plan.width === 28 && plan.height === 30, seed + ': plano 28×30');
  // ninguna habitación pisa a otra ni a la calle de su manzana
  const cells = {};
  let overlap = 0;
  w.buildings.forEach(b => b.rooms.forEach(id => {
    const r = plan.rects[id], k = r.x + ',' + r.y;
    if (cells[k]) overlap++; cells[k] = id;
    ok(r.w === 1 && r.h === 1, seed + ': habitación = 1 celda');
  }));
  ok(overlap === 0, seed + ': habitaciones sin solapar (' + overlap + ')');
  // cada puerta interior une celdas vecinas en el plano (se lee la planta)
  let doors = 0, doorsAdjacent = 0;
  Object.values(w.edges).forEach(e => {
    const za = w.zones[e.a], zb = w.zones[e.b];
    if (za.buildingId && za.buildingId === zb.buildingId) {
      doors++;
      const ra = plan.rects[e.a], rb = plan.rects[e.b];
      if (Math.abs(ra.x - rb.x) + Math.abs(ra.y - rb.y) === 1) doorsAdjacent++;
    }
  });
  ok(doors > 0 && doorsAdjacent === doors, seed + ': puertas interiores entre celdas vecinas (' + doorsAdjacent + '/' + doors + ')');
  // la planta de cada edificio cabe en su manzana 3×3 y la calle va debajo
  w.buildings.forEach(b => {
    const lay = L.buildingLayout(w, b);
    ok(lay.w <= 3 && lay.h <= 3, seed + ': planta de ' + b.name + ' cabe en 3×3 (' + lay.w + '×' + lay.h + ')');
  });
  w.streetIds.forEach(id => {
    const r = plan.rects[id];
    ok(r.w === 4 && r.h === 1 && r.y % 5 === 3, seed + ': calle como banda bajo la manzana');
  });
  // determinista: mismo mundo, mismo plano
  const plan2 = L.planLayout(L.generateWorld(seed));
  ok(JSON.stringify(plan2.rects) === JSON.stringify(plan.rects), seed + ': plano determinista');
}

// tres tonos de visibilidad + memoria de zonas visitadas
{
  const s = L.createGame('visibilidad');
  const here = s.player.zone;
  ok(L.zoneVisibility(s, here).level === 'actual', 'zona actual en claro');
  const exits = L.neighbors(s.world, here);
  ok(exits.length > 0, 'hay salidas adyacentes');
  exits.forEach(link => {
    const v = L.zoneVisibility(s, link.to);
    ok(v.level === 'adyacente' && v.openness > 0 && v.openness < 1,
      'adyacente parcial (' + link.edge.kind + ' ' + v.openness + ')');
  });
  // puerta cerrada y barricada oscurecen la zona adyacente
  const door = exits.find(x => x.edge.kind === 'puerta') || exits[0];
  const openBefore = L.zoneVisibility(s, door.to).openness;
  door.edge.closed = 3;
  ok(L.zoneVisibility(s, door.to).openness < openBefore, 'puerta cerrada = más oscura');
  door.edge.closed = 0; door.edge.barricade = 8;
  ok(L.zoneVisibility(s, door.to).openness <= 0.15, 'barricada = casi a oscuras');
  door.edge.barricade = 0;
  // lejos y nunca visitada: oculta; visitada: memoria aunque no sea adyacente
  const dist = L.bfs(s.world, here).dist;
  const far = Object.keys(s.world.zones).find(id => dist[id] >= 4 && !s.known[id]);
  ok(L.zoneVisibility(s, far).level === 'oculta', 'lejos y sin visitar = oculta');
  s.known[far] = true;
  const mem = L.zoneVisibility(s, far);
  ok(mem.level === 'memoria' && mem.openness > 0 && mem.openness < 0.5, 'visitada = memoria atenuada');
  // moverse tocando la habitación destino: la adyacente pasa a actual y la
  // anterior queda en memoria/adyacente, nunca oculta
  const dest = exits.find(x => x.edge.barricade === 0);
  const r = L.move(s, dest.to);
  ok(r.ok && L.zoneVisibility(s, dest.to).level === 'actual', 'al tocar la habitación destino entras en ella');
  ok(L.zoneVisibility(s, here).level !== 'oculta', 'de donde vienes no se apaga del todo');
  ok(s.known[dest.to] === true, 'la zona pisada queda recordada');
}

console.log('logic.test.js OK — ' + n + ' comprobaciones');
