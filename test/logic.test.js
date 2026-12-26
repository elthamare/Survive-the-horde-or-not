// Tests de lógica 2.0: node test/logic.test.js
const assert = require('assert');
const L = require('../js/logic.js');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

for (const seed of ['ciudad-1', 'otra', 'xyz-42', 'que-vienen']) {
  const w = L.generateWorld(seed);
  ok(w.buildings.length > 55, seed + ': edificios ' + w.buildings.length);
  ok(w.loot.length > 60 && w.loot.length < 220, seed + ': loot escaso ' + w.loot.length);
  ok(w.trees.length > 250, seed + ': árboles');
  ok(w.cars.length > 50, seed + ': coches atrezzo');
  ok(w.bikes.length >= 8, seed + ': bicis/patines');
  ok(w.hordes.length >= 7, seed + ': hordas');
  ok(w.escapes.length === 4, seed + ': 4 escapes');
  const hosp = w.buildings.find(b => b.type === 'hospital');
  ok(hosp && hosp.district === 'sanitario', seed + ': hospital en sanitario');
  ok(w.buildings.some(b => b.type === 'armeria') && w.buildings.some(b => b.type === 'farmacia'), seed + ': lugares importantes');
  ok(w.buildings.some(b => b.type === 'cabana') && w.buildings.some(b => b.type === 'cueva'), seed + ': cabañas/cuevas');
  ok(w.refuges.length >= 1, seed + ': refugios');
  const w2 = L.generateWorld(seed);
  ok(JSON.stringify(w.buildings.map(b => [b.type, Math.round(b.x), Math.round(b.y)])) === JSON.stringify(w2.buildings.map(b => [b.type, Math.round(b.x), Math.round(b.y)])), seed + ': semilla determinista');
  // Sin edificios solapados
  let overlap = false;
  for (let i = 0; i < w.buildings.length; i++) for (let j = i + 1; j < w.buildings.length; j++) {
    const a = w.buildings[i], b = w.buildings[j];
    if (a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y) overlap = true;
  }
  ok(!overlap, seed + ': edificios sin solapar');
}
// Movimiento libre, giro costoso: el desplazamiento responde al instante,
// lo que cuesta es encarar la nueva dirección (más corriendo que andando,
// y el zombi gira peor que el jugador). Nada de barco.
{
  const walk = { maxSpeed: 152, accel: 980, brake: 1180, turnRate: 2.55, alignFloor: .52 };
  const run = { maxSpeed: 248, accel: 980, brake: 1180, turnRate: 2.55, alignFloor: .52 };
  const b = { x: 0, y: 0, vx: 0, vy: 0, angle: 0, speed: 0 };
  for (let i = 0; i < 15; i++) L.stepBody(b, { x: 1, y: 0 }, 1 / 60, walk);
  ok(b.speed > 105, 'desplazamiento inmediato: en 0,25 s ya va a ' + b.speed.toFixed(0));
  for (let i = 0; i < 120; i++) L.stepBody(b, { x: 1, y: 0 }, 1 / 60, walk);
  ok(b.speed > 145, 'alcanza velocidad de andar: ' + b.speed.toFixed(0));
  const x0 = b.x;
  for (let i = 0; i < 60; i++) L.stepBody(b, null, 1 / 60, walk);
  ok(b.speed < 4 && b.x - x0 < 26, 'frenada ágil, sin deriva de barco: ' + (b.x - x0).toFixed(0));
  // Reversión: la velocidad cambia de sentido enseguida, el cuerpo no.
  const rev = { x: 0, y: 0, vx: 152, vy: 0, angle: 0, speed: 152 };
  let vxFlipT = -1;
  for (let i = 0; i < 90; i++) {
    L.stepBody(rev, { x: -1, y: 0 }, 1 / 60, walk);
    if (vxFlipT < 0 && rev.vx < -40) vxFlipT = i / 60;
  }
  ok(vxFlipT > 0 && vxFlipT < 0.45, 'al invertir el mando ya te desplazas al revés en ' + vxFlipT.toFixed(2) + ' s');
  const rev2 = { x: 0, y: 0, vx: 152, vy: 0, angle: 0, speed: 152 };
  for (let i = 0; i < 30; i++) L.stepBody(rev2, { x: -1, y: 0 }, 1 / 60, walk);
  ok(Math.abs(L.angDiff(rev2.angle, Math.PI)) > 0.85,
    'pero a los 0,5 s el cuerpo aún no ha encarado el giro: quedan ' + Math.abs(L.angDiff(rev2.angle, Math.PI)).toFixed(2) + ' rad');
  ok(rev2.speed < 118, 'de espaldas a tu orientación vas más lento hasta girar: ' + rev2.speed.toFixed(0));
  // Girar 90° andando cuesta menos que corriendo.
  function turnTime(opts, speed) {
    const e = { x: 0, y: 0, vx: speed, vy: 0, angle: 0, speed };
    for (let i = 0; i < 300; i++) {
      L.stepBody(e, { x: 0, y: 1 }, 1 / 60, opts);
      if (Math.abs(L.angDiff(e.angle, Math.PI / 2)) < 0.08) return i / 60;
    }
    return 99;
  }
  const tWalk = turnTime(walk, 152), tRun = turnTime(run, 248);
  ok(tWalk < tRun, 'girar andando (' + tWalk.toFixed(2) + ' s) cuesta menos que corriendo (' + tRun.toFixed(2) + ' s)');
  ok(tWalk > 0.35, 'y aun andando el giro se nota, no es instantáneo');
  // El zombi gira peor que el jugador a igual velocidad.
  const tZombie = turnTime({ maxSpeed: 138, accel: 430, brake: 560, turnRate: 1.28, alignFloor: .55 }, 138);
  ok(tZombie > tWalk * 1.4, 'el zombi gira peor: ' + tZombie.toFixed(2) + ' s frente a ' + tWalk.toFixed(2) + ' s');
  // La bici: desplazamiento con más inercia y giro mucho más amplio.
  const bike = { x: 0, y: 0, vx: 300, vy: 0, angle: 0, speed: 300 };
  const foot = { x: 0, y: 0, vx: 130, vy: 0, angle: 0, speed: 130 };
  for (let i = 0; i < 30; i++) {
    L.stepBody(bike, { x: 0, y: 1 }, 1 / 60, { maxSpeed: 350, accel: 300, brake: 460, turnRate: 1.2, alignFloor: .16 });
    L.stepBody(foot, { x: 0, y: 1 }, 1 / 60, walk);
  }
  ok(Math.abs(bike.angle) < Math.abs(foot.angle), 'la bici gira más amplio que a pie');
}
// Visión mala, oído fino
{
  const z = { x: 0, y: 0, angle: 0 };
  ok(!L.zombiePerceives(z, { x: 320, y: 0, speed: 60 }, null, {}).sees, 'no ve lejos de día');
  ok(L.zombiePerceives(z, { x: 120, y: 0, speed: 60 }, null, {}).sees, 've de cerca');
  ok(!L.zombiePerceives(z, { x: 140, y: 0, speed: 60 }, null, { night: true }).sees, 'de noche ve peor');
  ok(L.zombiePerceives(z, { x: 180, y: 0, speed: 60 }, null, { night: true, flashlight: true }).sees, 'la linterna delata');
  ok(!L.zombiePerceives(z, { x: 140, y: 0, speed: 30 }, null, { crouched: true }).sees, 'agachado se escapa a la vista');
  ok(L.zombiePerceives(z, { x: 900, y: 0, speed: 0 }, { x: 900, y: 0, radius: L.noiseRadius('shot') }, {}).hears, 'oye un disparo lejano');
  ok(!L.zombiePerceives(z, { x: 400, y: 0, speed: 60 }, { x: 400, y: 0, radius: L.noiseRadius('walk') }, {}).hears, 'andar apenas se oye');
  ok(L.noiseRadius('shot') > L.noiseRadius('run') && L.noiseRadius('run') > L.noiseRadius('walk'), 'radios de ruido ordenados');
}
// Cabeza e inventario
{
  ok(L.headChance({ fuerza: 3, punteria: 2 }, 1, false, false) < 0.45, 'matar de pie cuesta');
  ok(L.headChance({ fuerza: 3, punteria: 2 }, 1, true, false) === 0.85, 'remate fiable');
  ok(L.headChance({ fuerza: 3, punteria: 8 }, 0, false, true) > L.headChance({ fuerza: 3, punteria: 2 }, 0, false, true), 'puntería ayuda');
  const inv = L.makeInventory(3);
  ok(L.invAdd(inv, 'tela') && L.invAdd(inv, 'palo') && L.invAdd(inv, 'clavos'), 'cabe');
  ok(!L.invAdd(inv, 'comida'), 'lleno avisa (no cabe)');
  const recipe = L.RECIPES.find(r => r.id === 'palo-clavos');
  ok(L.canCraft(inv, recipe) && L.craft(inv, recipe), 'craftea palo con clavos');
  ok(inv.items.includes('palo-clavos') && inv.items.length === 2, 'craftear libera sitio');
  ok(L.invAdd(inv, 'comida'), 'tras craftear cabe comida');
}

// Escala amplia, interiores reales, muros sólidos, puertas y ventanas
{
  const w = L.generateWorld('ciudad-1');
  ok(L.WORLD.w >= 14800 && L.WORLD.h >= 10800, 'mundo x2: ' + L.WORLD.w + 'x' + L.WORLD.h);
  ok(w.roads.filter(r => !r.rural).every(r => r.w >= 236 || r.h >= 236), 'calles x2 de anchas');
  const avgW = w.buildings.reduce((a, b) => a + b.w, 0) / w.buildings.length;
  ok(avgW > 600, 'edificios x2: ancho medio ' + avgW.toFixed(0));
  const allRooms = w.buildings.flatMap(b => b.layout.rooms);
  const avgRoomW = allRooms.reduce((a, r) => a + r.w, 0) / allRooms.length;
  const avgRoomH = allRooms.reduce((a, r) => a + r.h, 0) / allRooms.length;
  ok(avgRoomW > 290 && avgRoomH > 260,
    'habitaciones x2: media ' + avgRoomW.toFixed(0) + 'x' + avgRoomH.toFixed(0));
  const withRooms = w.buildings.filter(b => b.layout.rooms.length >= 3);
  ok(withRooms.length / w.buildings.length > 0.85, 'casi todo edificio tiene 3+ habitaciones');
  ok(w.buildings.every(b => b.layout.furniture.length >= 3), 'muebles coherentes en interiores');
  ok(w.buildings.filter(b => b.type !== 'cueva').every(b =>
    b.layout.openings.some(o => o.kind === 'door') && b.layout.openings.some(o => o.kind === 'window')), 'puerta y ventanas en edificios');
  const house = w.buildings.find(b => ['casa', 'piso'].includes(b.type) && b.layout.rooms.length >= 3);
  ok(house && house.layout.rooms.some(r => /cocina|salón/.test(r.name)) &&
     house.layout.rooms.some(r => /dormitorio/.test(r.name)), 'vivienda con salón/cocina y dormitorio');

  function inward(o) {
    return o.side === 0 ? { x: 0, y: 1 } : o.side === 1 ? { x: -1, y: 0 } :
      o.side === 2 ? { x: 0, y: -1 } : { x: 1, y: 0 };
  }
  function simulateCrossing(opening, doors, factor) {
    const dir = inward(opening);
    const e = { x: opening.cx - dir.x * 92, y: opening.cy - dir.y * 92,
      vx: 0, vy: 0, angle: Math.atan2(dir.y, dir.x), speed: 0, r: 17 };
    for (let i = 0; i < 240; i++) {
      L.stepBody(e, dir, 1 / 60, { maxSpeed: 152 * (factor || 1), accel: 980, brake: 1180, turnRate: 2.55, alignFloor: .52 });
      L.resolveCollisions(w, e, { doors, furniture: false, cars: false, trees: false });
    }
    return (e.x - opening.cx) * dir.x + (e.y - opening.cy) * dir.y;
  }
  const door = L.doorOpening(house);
  ok(L.doorStateFor(door, {}).angle === 0 && !L.doorStateFor(door, {}).barricaded,
    'toda puerta nace cerrada y abatible, sin atrancar');
  ok(simulateCrossing(door, {}, 0.76) > 45, 'la puerta cerrada se empuja y se pasa, frenando un poco');
  const barricaded = { [door.id]: { angle: 0, vel: 0, barricaded: true, broken: false, hp: 100 } };
  ok(simulateCrossing(door, barricaded, 0.76) < -12, 'puerta atrancada bloquea de verdad');
  ok(simulateCrossing(door, { [house.id]: { state: 'closed', hp: 100 } }, 0.76) < -12,
    'guardado antiguo con puerta cerrada = atrancada, sigue bloqueando');
  ok(L.traversalAt(w, door.cx, door.cy, {}, 'zombie').factor < L.traversalAt(w, door.cx, door.cy, {}).factor,
    'al zombi empujar la puerta le cuesta más que a ti');
  ok(L.noiseRadius('doorRun') > L.noiseRadius('door'), 'entrar corriendo por la puerta hace más ruido que andando');
  const win = house.layout.openings.find(o => o.kind === 'window');
  ok(L.traversalAt(w, win.cx, win.cy, {}).factor < L.traversalAt(w, door.cx, door.cy, {}).factor,
    'ventana penaliza más que puerta');
  ok(simulateCrossing(win, {}, 0.38) > 35, 'por la ventana se puede colar, lento');
  ok(L.noiseRadius('window') > L.noiseRadius('door'), 'colarse por ventana hace más ruido');

  // Muro exterior sin hueco: no se traspasa ni parcialmente.
  const wall = house.layout.walls.filter(x => x.kind === 'exterior')
    .sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h))[0];
  const horizontal = wall.w >= wall.h;
  const onTop = horizontal && Math.abs(wall.y + wall.h / 2 - house.y) < 20;
  const onLeft = !horizontal && Math.abs(wall.x + wall.w / 2 - house.x) < 20;
  const dir = horizontal ? { x: 0, y: onTop ? 1 : -1 } : { x: onLeft ? 1 : -1, y: 0 };
  const mid = { x: wall.x + wall.w / 2, y: wall.y + wall.h / 2 };
  const e = { x: mid.x - dir.x * 92, y: mid.y - dir.y * 92, vx: 0, vy: 0,
    angle: Math.atan2(dir.y, dir.x), speed: 0, r: 17 };
  for (let i = 0; i < 300; i++) {
    L.stepBody(e, dir, 1 / 60, { maxSpeed: 248, accel: 980, brake: 1180, turnRate: 2.55, alignFloor: .52 });
    L.resolveCollisions(w, e, { doors: {}, furniture: false, cars: false, trees: false });
  }
  ok((e.x - mid.x) * dir.x + (e.y - mid.y) * dir.y < -14, 'el muro bloquea incluso corriendo contra él');
  ok(!L.isOpenPoint(w, mid.x, mid.y, 17, {}), 'un punto dentro del muro no es transitable');

  // Visión: a través de ventana sí, a través de muro no; puerta cerrada corta la vista.
  const wd = inward(win);
  const outsideWin = { x: win.cx - wd.x * 110, y: win.cy - wd.y * 110 };
  const insideWin = { x: win.cx + wd.x * 110, y: win.cy + wd.y * 110 };
  ok(L.hasLineOfSight(w, outsideWin, insideWin, {}), 'se ve a través de la ventana');
  ok(!L.hasLineOfSight(w, { x: mid.x - dir.x * 110, y: mid.y - dir.y * 110 },
    { x: mid.x + dir.x * 110, y: mid.y + dir.y * 110 }, {}), 'no se ve a través del muro');
  const dd = inward(door);
  const beforeDoor = { x: door.cx - dd.x * 110, y: door.cy - dd.y * 110 };
  const afterDoor = { x: door.cx + dd.x * 110, y: door.cy + dd.y * 110 };
  ok(!L.hasLineOfSight(w, beforeDoor, afterDoor, {}), 'puerta abatible cerrada corta la vista');
  const swung = { [door.id]: { angle: 1.9, vel: 0, barricaded: false, broken: false, hp: 100 } };
  ok(L.hasLineOfSight(w, beforeDoor, afterDoor, swung), 'puerta abierta de par en par deja ver');
  ok(!L.hasLineOfSight(w, beforeDoor, afterDoor, barricaded), 'puerta atrancada corta la vista');
  const broken = { [door.id]: { angle: 0, vel: 0, barricaded: false, broken: true, hp: 0 } };
  ok(L.hasLineOfSight(w, beforeDoor, afterDoor, broken), 'puerta rota ya no tapa nada');
  // Desde un punto sin línea de visión al interior, la IA busca un hueco.
  const houseCenter = { x: house.x + house.w / 2, y: house.y + house.h / 2 };
  let blindSpot = null;
  for (let i = 0; i < 24 && !blindSpot; i++) {
    const a = i / 24 * L.TAU;
    const p = { x: houseCenter.x + Math.cos(a) * (house.w * .85), y: houseCenter.y + Math.sin(a) * (house.h * .85) };
    if (!L.buildingAt(w, p.x, p.y) && !L.hasLineOfSight(w, p, houseCenter, {})) blindSpot = p;
  }
  ok(blindSpot, 'hay un punto ciego fuera de la casa para probar la IA');
  const waypoint = L.nextWaypoint(w, blindSpot, houseCenter, {});
  ok(waypoint.opening && ['door', 'window'].includes(waypoint.opening.kind), 'la IA busca puerta o ventana para entrar');
}
// Misión inicial, clima y percepción con muros/luz
{
  const w = L.generateWorld('ciudad-1');
  const chain = L.objectiveChain(w);
  const litDist = Math.hypot(chain[0].x - w.start.x, chain[0].y - w.start.y);
  ok(chain.length >= 4 && chain[0].id === 'light', 'empiezas siguiendo una luz');
  ok(litDist > 1400 && litDist < 4600, 'la luz está lejos pero alcanzable: ' + litDist.toFixed(0));
  ok(chain[1].id === 'refuge' && chain[2].id === 'escape' && chain[3].id === 'part', 'cadena refugio → escape → pieza');
  const kinds = new Set();
  for (let day = 1; day <= 14; day++) for (const y of [700, 2600, 5000]) kinds.add(L.weatherAt('ciudad-1', day, 10, 3000, y).kind);
  ok(kinds.has('rain') && kinds.has('fog') && kinds.has('snow'), 'hay lluvia, niebla y nieve: ' + [...kinds].join(','));
  ok(L.weatherAt('x', 2, 10, 100, 100).kind === L.weatherAt('x', 2, 10, 100, 100).kind, 'clima determinista por semilla/día/zona');
  const z = { x: 0, y: 0, angle: 0 };
  ok(!L.zombiePerceives(z, { x: 110, y: 0, speed: 60 }, null, { los: false }).sees, 'sin línea de visión no ve, aunque esté cerca');
  ok(L.zombiePerceives(z, { x: 190, y: 0, speed: 40 }, null, { night: true, targetLit: true, throughWindow: true }).sees,
    'interior encendido delata a través de la ventana');
  ok(!L.zombiePerceives(z, { x: 150, y: 0, speed: 40 }, null, { night: true, throughWindow: true }).sees,
    'interior oscuro protege tras la ventana');
}

// Puertas abatibles: se abren en el sentido del paso y se cierran tras ti
{
  const w = L.generateWorld('ciudad-1');
  const house = w.buildings.find(b => ['casa', 'piso'].includes(b.type) && b.layout.openings.some(o => o.kind === 'internal'));
  const door = L.doorOpening(house);
  const geo = L.doorGeometry(door);
  function leafMidAcross(state) {
    const leaf = L.leafSegment(door, state);
    return geo.horizontal ? (leaf.y1 + leaf.y2) / 2 - door.cy : (leaf.x1 + leaf.x2) / 2 - door.cx;
  }
  // Empujar atravesando hacia +normal: la hoja acaba a ese lado del muro.
  for (const dirSign of [1, -1]) {
    const st = L.makeDoorState();
    const e = { x: door.cx - (geo.horizontal ? 0 : dirSign * 20), y: door.cy - (geo.horizontal ? dirSign * 20 : 0),
      vx: geo.horizontal ? 0 : dirSign * 140, vy: geo.horizontal ? dirSign * 140 : 0, r: 17 };
    const push = L.doorPush(door, e);
    ok(push && push.strength > 0.5, 'atravesar la puerta la empuja (sentido ' + dirSign + ')');
    for (let i = 0; i < 50; i++) L.stepDoor(st, push, 1 / 60);
    ok(Math.abs(st.angle) > 1.1, 'la hoja se abre de verdad: ' + st.angle.toFixed(2) + ' rad');
    ok(Math.sign(leafMidAcross(st)) === dirSign, 'y se abre hacia el lado al que vas, no contra ti');
    // Sin nadie empujando, el muelle la cierra suave con vaivén amortiguado.
    let crossedZero = false, prev = st.angle;
    for (let i = 0; i < 360; i++) {
      L.stepDoor(st, null, 1 / 60);
      if (Math.sign(st.angle) !== Math.sign(prev) && Math.abs(prev) > 0.002) crossedZero = true;
      prev = st.angle;
    }
    ok(Math.abs(st.angle) < 0.02, 'tras pasar, la puerta se cierra sola');
    ok(crossedZero, 'con vaivén de puerta abatible antes de asentarse');
  }
  // Moverse paralelo al muro junto a la puerta no la abre.
  const parallel = { x: door.cx, y: door.cy, vx: geo.horizontal ? 140 : 0, vy: geo.horizontal ? 0 : 140, r: 17 };
  ok(!L.doorPush(door, parallel), 'pasar de lado junto a la puerta no la abre');
  // Quieto en el hueco, la hoja se apoya y no se cierra encima.
  const stHold = L.makeDoorState(); stHold.angle = 1.2;
  const holdPush = L.doorPush(door, { x: door.cx, y: door.cy + (geo.horizontal ? 12 : 0), vx: 0, vy: 0, r: 17 });
  for (let i = 0; i < 120; i++) L.stepDoor(stHold, holdPush, 1 / 60);
  ok(Math.abs(stHold.angle) > 0.5, 'quedarte en el hueco mantiene la puerta abierta');
  // Atrancada y rota ignoran empujes.
  const stB = L.makeDoorState(); stB.barricaded = true;
  for (let i = 0; i < 60; i++) L.stepDoor(stB, { side: 1, strength: 1.6 }, 1 / 60);
  ok(stB.angle === 0, 'la atrancada no cede al empuje: hay que golpearla');
  // Puerta interior: también cerrada, abatible y tapa la vista entre habitaciones.
  const internal = house.layout.openings.find(o => o.kind === 'internal');
  const ig = L.doorGeometry(internal);
  const aSide = { x: internal.cx - ig.normal.x * 120, y: internal.cy - ig.normal.y * 120 };
  const bSide = { x: internal.cx + ig.normal.x * 120, y: internal.cy + ig.normal.y * 120 };
  ok(!L.hasLineOfSight(w, aSide, bSide, {}), 'puerta interior cerrada: no se ve la otra habitación');
  const intOpen = { [internal.id]: { angle: 1.9, vel: 0, barricaded: false, broken: false, hp: 100 } };
  ok(L.hasLineOfSight(w, aSide, bSide, intOpen), 'al empujarla y abrirla, se ve a través');
  const wpSwing = L.nextWaypoint(w, { x: door.cx - geo.normal.x * 300, y: door.cy - geo.normal.y * 300 },
    { x: house.x + house.w / 2, y: house.y + house.h / 2 }, {});
  ok(wpSwing.opening && wpSwing.state !== 'barricaded', 'la IA trata la abatible como paso empujable, no como muro');
}
// Líneas de visión: polígono con oclusión real tras muros y puertas
{
  const w = L.generateWorld('ciudad-1');
  const house = w.buildings.find(b => ['casa', 'piso'].includes(b.type) && b.layout.rooms.length >= 3);
  const door = L.doorOpening(house);
  const geo = L.doorGeometry(door);
  const outside = { x: door.cx - geo.normal.x * 260, y: door.cy - geo.normal.y * 260 };
  // Punto interior tras la puerta cerrada: fuera del polígono de visión.
  const insidePoint = { x: house.x + house.w / 2, y: house.y + house.h / 2 };
  const polyClosed = L.visibilityPolygon(w, outside, 880, {}, { rays: 144 });
  ok(polyClosed.length > 100, 'polígono de visión con rayos y esquinas: ' + polyClosed.length + ' puntos');
  ok(L.pointInPolygon(outside.x + 40, outside.y, polyClosed) || L.pointInPolygon(outside.x, outside.y + 40, polyClosed),
    'lo que tienes al lado sí está en tu visión');
  ok(!L.pointInPolygon(insidePoint.x, insidePoint.y, polyClosed),
    'el interior tras muros y puerta cerrada queda en penumbra');
  // Al abrir la puerta de par en par, el cono de visión entra en la casa.
  const swung = { [door.id]: { angle: 1.9, vel: 0, barricaded: false, broken: false, hp: 100 } };
  const nearDoor = { x: door.cx - geo.normal.x * 90, y: door.cy - geo.normal.y * 90 };
  const justInside = { x: door.cx + geo.normal.x * 130, y: door.cy + geo.normal.y * 130 };
  const polyOpen = L.visibilityPolygon(w, nearDoor, 880, swung, { rays: 144 });
  const polyShut = L.visibilityPolygon(w, nearDoor, 880, {}, { rays: 144 });
  ok(L.pointInPolygon(justInside.x, justInside.y, polyOpen), 'con la puerta abierta ves dentro');
  ok(!L.pointInPolygon(justInside.x, justInside.y, polyShut), 'con la puerta cerrada, ese mismo punto está tapado');
  // Radio nocturno: el polígono no pasa del círculo; la linterna alarga en cono.
  const open = { x: 2000, y: 1000 };
  const nightPoly = L.visibilityPolygon(w, open, 260, {}, { rays: 96 });
  ok(nightPoly.every(pt => pt.dist <= 261), 'de noche la visión es un círculo de radio fijo');
  const conePoly = L.visibilityPolygon(w, open, 260, {},
    { rays: 144, coneAngle: 0, coneHalf: .44, coneRadius: 560 });
  const ahead = conePoly.filter(pt => Math.abs(L.angDiff(pt.angle, 0)) < .1);
  const behind = conePoly.filter(pt => Math.abs(L.angDiff(pt.angle, Math.PI)) < .1);
  ok(ahead.some(pt => pt.dist > 400), 'la linterna alarga la visión en su cono');
  ok(behind.every(pt => pt.dist <= 261), 'y a tu espalda sigue mandando el círculo nocturno');
  // Oclusores: muros y hojas cerradas sí, ventanas no.
  const segs = L.occluderSegments(w, { x: house.x + house.w / 2, y: house.y + house.h / 2 }, 700, {});
  ok(segs.length > house.layout.walls.length, 'oclusores = muros + hojas de puerta cerradas');
}

// Golpe al ritmo: pulsar cuando el anillo se cierra (fase 1) pega y entrena más
{
  const perfect = L.rhythmJudge(1), good = L.rhythmJudge(0.85), early = L.rhythmJudge(0.4), late = L.rhythmJudge(1.5);
  ok(perfect.grade === 'perfecto' && perfect.mult > good.mult && good.mult > 1, 'ritmo: perfecto > bueno > normal');
  ok(early.grade === 'flojo' && early.mult < 1 && late.grade === 'flojo', 'ritmo: pulsar pronto o tarde deja golpe débil');
  ok(perfect.xp > good.xp && good.xp > early.xp, 'ritmo: acertar entrena más los atributos');
  ok(perfect.headBonus > 0 && early.headBonus < 0, 'ritmo: acertar ayuda a la cabeza, fallar lo dificulta');
}

// Recorrido de validación: BFS por TODOS los edificios de varias semillas.
// Entrada por la puerta (ventanas bloqueadas), cada habitación alcanzable,
// salida, hojas que abren en ambos sentidos y ningún hueco en una esquina.
{
  let checkedBuildings = 0, checkedRooms = 0, checkedDoors = 0;
  for (const seed of ['ciudad-1', 'otra', 'xyz-42', 'que-vienen', 'semilla-5', 'semilla-6']) {
    const w = L.generateWorld(seed);
    for (const b of w.buildings) {
      const report = L.validateBuilding(w, b);
      checkedBuildings++; checkedRooms += report.roomsReached; checkedDoors += report.doorsChecked;
      ok(report.ok, seed + ' ' + b.id + ' ' + b.type + ' navegable' +
        (report.ok ? '' : ': ' + report.problems.join(', ')));
      ok(report.roomsReached === report.roomsTotal,
        seed + ' ' + b.id + ': habitaciones ' + report.roomsReached + '/' + report.roomsTotal);
      // Ningún hueco exterior pegado a una esquina.
      for (const o of b.layout.openings) {
        if (o.kind === 'internal') continue;
        const horizontal = o.side === 0 || o.side === 2;
        const len = horizontal ? b.w : b.h;
        const c = horizontal ? o.cx - b.x : o.cy - b.y;
        ok(Math.min(c - o.width / 2, len - (c + o.width / 2)) >= L.OPENING_CLEAR - 2,
          seed + ' ' + b.id + ': hueco ' + o.id + ' lejos de la esquina');
      }
    }
  }
  ok(checkedBuildings > 340 && checkedRooms > 1400 && checkedDoors > 1400,
    'muestra recorrida: ' + checkedBuildings + ' edificios, ' + checkedRooms +
    ' habitaciones, ' + checkedDoors + ' puertas');
}


// Sonido: espacialización, mezcla de clima, superficies y tensión
{
  const me = { x: 0, y: 0, angle: 0 };
  const right = L.spatialAudio(me, { x: 420, y: 0 }, { maxDistance: 900 });
  const left = L.spatialAudio(me, { x: -420, y: 0 }, { maxDistance: 900 });
  const near = L.spatialAudio(me, { x: 60, y: 0 }, { maxDistance: 900 });
  const far = L.spatialAudio(me, { x: 860, y: 0 }, { maxDistance: 900 });
  ok(right.pan > 0.4 && left.pan < -0.4, 'sonido: paneo sigue la dirección en pantalla');
  ok(near.gain > 0.8 && far.gain < 0.05, 'sonido: la ganancia cae con la distancia');
  const behind = L.spatialAudio(me, { x: -300, y: 0 }, { maxDistance: 900 });
  const front = L.spatialAudio(me, { x: 300, y: 0 }, { maxDistance: 900 });
  ok(behind.gain < front.gain && behind.muffle > front.muffle, 'sonido: a tu espalda se oye más bajo y apagado');
  const walled = L.spatialAudio(me, { x: 300, y: 0 }, { maxDistance: 900, occluded: true });
  ok(walled.gain < front.gain * 0.6 && walled.muffle > 0.7, 'sonido: tras un muro llega amortiguado');

  const rainOut = L.weatherAudioMix('rain', { inside: false, night: false });
  const rainIn = L.weatherAudioMix('rain', { inside: true, night: false });
  ok(rainOut.rain > 0.7 && rainIn.rain < rainOut.rain * 0.45 && rainIn.room > 0.5,
    'clima sonoro: dentro la lluvia se amortigua y manda el tono de habitación');
  const dayClear = L.weatherAudioMix('clear', { inside: false, night: false });
  const nightClear = L.weatherAudioMix('clear', { inside: false, night: true });
  ok(dayClear.birds > 0.5 && dayClear.crickets === 0, 'clima sonoro: pájaros de día');
  ok(nightClear.crickets > 0.5 && nightClear.birds === 0, 'clima sonoro: grillos de noche');
  ok(L.weatherAudioMix('snow', {}).muffle > 0.3, 'clima sonoro: la nieve amortigua');
  ok(L.weatherAudioMix('wind', {}).wind > L.weatherAudioMix('fog', {}).wind,
    'clima sonoro: el viento se oye más que la niebla');

  const w = L.generateWorld('ciudad-1');
  const road = w.roads.find(r => !r.rural);
  ok(L.surfaceAt(w, road.x + road.w / 2, road.y + 30) === 'asphalt', 'superficie: asfalto en la calle');
  const bridge = w.bridges[0];
  ok(L.surfaceAt(w, bridge.x + bridge.w / 2, bridge.y + bridge.h / 2) === 'wood', 'superficie: madera en el puente');
  ok(L.surfaceAt(w, w.river.x + w.river.w / 2, 600) === 'water', 'superficie: agua en el río');
  const house = w.buildings.find(b => ['casa', 'piso'].includes(b.type));
  const room = house.layout.rooms[0];
  ok(['wood', 'tile'].includes(L.surfaceAt(w, room.x + room.w / 2, room.y + room.h / 2)),
    'superficie: interior de vivienda');
  const cave = w.buildings.find(b => b.type === 'cueva');
  ok(L.surfaceAt(w, cave.x + cave.w / 2, cave.y + cave.h / 2) === 'stone', 'superficie: piedra en la cueva');
  ok(L.surfaceAt(w, 7600, 10000) === 'sand', 'superficie: arena en la costa');

  ok(L.tensionLevel({ health: 100, fatigue: 0 }) < 0.05, 'tensión: en calma, silencio');
  ok(L.tensionLevel({ nearestHunt: 120, hunting: 3, health: 60, fatigue: 20, night: true }) > 0.65,
    'tensión: persecución cercana aprieta la música');
  ok(L.tensionLevel({ health: 15, fatigue: 95 }) > L.tensionLevel({ health: 90, fatigue: 10 }),
    'tensión: salud y cansancio empujan el latido');
  ok(L.tensionLevel({ nearestHunt: 0, hunting: 9, horde: 1, health: 0, fatigue: 100, night: true }) <= 1,
    'tensión: acotada a 1');
}

// Iconos genéricos por tipo y fauna que huye
{
  for (const [id, def] of Object.entries(L.ITEMS)) {
    ok(def.cat && L.ITEM_CATEGORIES[def.cat], 'objeto ' + id + ' con categoría genérica');
    ok(def.icon === L.ITEM_CATEGORIES[def.cat].icon && def.catLabel,
      'objeto ' + id + ': icono del tipo, texto concreto (' + def.label + ')');
  }
  ok(L.itemCategory('pistola').id === 'arma' && L.itemCategory('antibiotico').id === 'medicina' &&
     L.itemCategory('bateria').id === 'pieza' && L.itemCategory('municion').id === 'municion',
    'categorías: arma/medicina/pieza/munición se leen sin saber el objeto exacto');
  ok(L.ITEMS.venda.icon === L.ITEMS.morfina.icon && L.ITEMS.venda.label !== L.ITEMS.morfina.label,
    'misma categoría, mismo icono; el texto desvela cuál es');

  ok(L.faunaDensity('bosque').total > L.faunaDensity('centro').total * 4,
    'fauna: bosque mucho más vivo que el centro');
  ok(L.faunaDensity('granjas').total > L.faunaDensity('industrial').total,
    'fauna: granjas más que industrial');
  const w = L.generateWorld('ciudad-1');
  const fauna = L.generateFauna(w, 'ciudad-1');
  ok(fauna.length > 320, 'fauna repartida por el mundo: ' + fauna.length);
  ok(fauna.some(a => a.kind === 'pajaro') && fauna.some(a => a.kind === 'conejo') &&
     fauna.some(a => a.kind === 'gato') && fauna.some(a => a.kind === 'rata'),
    'fauna: pájaros, conejos, gatos y ratas');
  ok(fauna.every(a => !L.buildingAt(w, a.x, a.y)), 'fauna: nadie nace dentro de un edificio');
  const bosque = fauna.filter(a => a.district === 'bosque').length;
  const centro = fauna.filter(a => a.district === 'centro').length;
  ok(bosque > centro * 3, 'fauna generada: bosque ' + bosque + ' frente a centro ' + centro);
  const fauna2 = L.generateFauna(w, 'ciudad-1');
  ok(JSON.stringify(fauna.map(a => [a.kind, Math.round(a.x)])) ===
     JSON.stringify(fauna2.map(a => [a.kind, Math.round(a.x)])), 'fauna determinista por semilla');

  const bird = { kind: 'pajaro', x: 0, y: 0 };
  const calm = L.faunaFlee(bird, [{ x: 900, y: 0, speed: 60 }]);
  ok(calm.urgency === 0, 'fauna: lejos no se inmuta');
  const scared = L.faunaFlee(bird, [{ x: 90, y: 0, speed: 220 }]);
  ok(scared.urgency > 0.35 && scared.x < -0.9, 'fauna: huye en dirección contraria a la amenaza');
  const zombieNear = L.faunaFlee({ kind: 'conejo', x: 0, y: 0 },
    [{ x: 0, y: 80, speed: 120, weight: 1.15 }]);
  ok(zombieNear.urgency > 0.3 && zombieNear.y < -0.9, 'fauna: también huye de los zombis');
  const crouched = L.faunaFlee(bird, [{ x: 190, y: 0, speed: 40, weight: 0.45, radiusMul: 0.55 }]);
  const running = L.faunaFlee(bird, [{ x: 190, y: 0, speed: 240, weight: 1.35 }]);
  ok(running.urgency > crouched.urgency, 'fauna: correr espanta más que ir agachado');
  ok(L.noiseRadius('birds') > L.noiseRadius('walk'), 'bandada que sale volando hace ruido que delata');
}

console.log('OK — ' + n + ' comprobaciones');
