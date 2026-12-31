// ¡Que vienen! 3.0 — lógica pura por turnos y zonas.
// Sin DOM: el mismo archivo corre en el navegador y en Node (tests).
(function (root) {
  'use strict';
  const TURN_MINUTES = 5;
  const SAVE_VERSION = 3;
  function hashSeed(str) {
    let h = 2166136261;
    const s = String(str == null ? 'que-vienen' : str);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rngFrom(seed) { return mulberry32(hashSeed(seed)); }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];

  const ITEMS = {
    lata:      { label: 'Lata de fabada', cat: 'comida', icon: '🥫', use: 'eat', fatigue: -18 },
    galletas:  { label: 'Galletas', cat: 'comida', icon: '🍪', use: 'eat', fatigue: -10 },
    agua:      { label: 'Botella de agua', cat: 'bebida', icon: '💧', use: 'eat', fatigue: -8 },
    refresco:  { label: 'Refresco con cafeína', cat: 'bebida', icon: '🥤', use: 'eat', fatigue: -14 },
    vendas:    { label: 'Vendas', cat: 'medicina', icon: '🩹', use: 'heal', heal: 25 },
    analgesico:{ label: 'Analgésicos', cat: 'medicina', icon: '💊', use: 'heal', heal: 12 },
    antibiotico:{label: 'Antibióticos', cat: 'medicina', icon: '💉', use: 'heal', heal: 40 },
    palo:      { label: 'Palo de escoba', cat: 'arma', icon: '🏏', use: 'weapon', dmg: 1 },
    bate:      { label: 'Bate de béisbol', cat: 'arma', icon: '⚾', use: 'weapon', dmg: 2 },
    cuchillo:  { label: 'Cuchillo de cocina', cat: 'arma', icon: '🔪', use: 'weapon', dmg: 2 },
    hacha:     { label: 'Hacha de taller', cat: 'arma', icon: '🪓', use: 'weapon', dmg: 3 },
    pistola:   { label: 'Pistola', cat: 'arma', icon: '🔫', use: 'weapon', dmg: 4, gun: true },
    balas:     { label: 'Caja de balas', cat: 'munición', icon: '🧨', use: 'ammo', ammo: 6 },
    chaqueta:  { label: 'Chaqueta gruesa', cat: 'ropa', icon: '🧥', use: 'armor', armor: 1, evade: 0.05 },
    botas:     { label: 'Botas de montaña', cat: 'ropa', icon: '🥾', use: 'armor', armor: 0, evade: 0.12 },
    chaleco:   { label: 'Chaleco de obra', cat: 'ropa', icon: '🦺', use: 'armor', armor: 2, evade: 0 },
    madera:    { label: 'Tablones de madera', cat: 'material', icon: '🪵', use: 'build' },
    clavos:    { label: 'Caja de clavos', cat: 'material', icon: '📌', use: 'build' },
    linterna:  { label: 'Linterna', cat: 'herramienta', icon: '🔦', use: 'torch' },
    pilas:     { label: 'Pilas', cat: 'herramienta', icon: '🔋', use: 'battery', charge: 60 },
    mochila:   { label: 'Mochila grande', cat: 'herramienta', icon: '🎒', use: 'pack', capacity: 16 },
    pieza:     { label: 'Pieza de escape', cat: 'pieza', icon: '⚙️', use: 'part' },
  };
  const LOOT_TABLES = {
    cocina: [['lata',.34],['galletas',.22],['agua',.24],['cuchillo',.07]],
    despensa: [['lata',.4],['galletas',.3],['refresco',.18]],
    nevera: [['agua',.3],['refresco',.22],['lata',.14]],
    bano: [['vendas',.3],['analgesico',.3],['antibiotico',.08]],
    dormitorio: [['chaqueta',.2],['botas',.14],['mochila',.1],['galletas',.1]],
    armario: [['chaqueta',.3],['botas',.18],['chaleco',.1],['mochila',.12]],
    salon: [['galletas',.16],['pilas',.16],['linterna',.1],['bate',.08]],
    escritorio: [['pilas',.22],['analgesico',.14],['linterna',.12]],
    estanteria: [['lata',.2],['galletas',.2],['agua',.18],['vendas',.1]],
    mostrador: [['refresco',.22],['galletas',.2],['pilas',.14]],
    caja: [['balas',.1],['analgesico',.16]],
    taller: [['madera',.42],['clavos',.34],['hacha',.12],['chaleco',.12]],
    almacen: [['madera',.34],['clavos',.26],['lata',.18],['agua',.16]],
    farmacia: [['vendas',.4],['analgesico',.36],['antibiotico',.2]],
    comisaria: [['pistola',.16],['balas',.3],['chaleco',.2],['linterna',.16]],
    bar: [['refresco',.3],['galletas',.18],['bate',.12]],
    clase: [['galletas',.2],['agua',.16],['mochila',.1]],
    garaje: [['madera',.3],['clavos',.22],['palo',.2],['linterna',.12]],
    trastero: [['madera',.36],['clavos',.24],['palo',.18],['pilas',.12]],
    coche: [['agua',.2],['galletas',.16],['pilas',.14],['linterna',.08]],
  };
  function T(kind, name, rooms, links) { return { kind, name, rooms, links }; }
  const F = (name, table) => [name, table];
  const TEMPLATES = [
    T('casa','Piso de dos habitaciones',[['Entrada','entrada',[F('Perchero','armario')]],['Salón','salon',[F('Sofá','salon'),F('Mueble de la tele','salon')]],['Cocina','cocina',[F('Despensa','despensa'),F('Nevera','nevera')]],['Dormitorio','dormitorio',[F('Armario','armario'),F('Mesilla','dormitorio')]],['Baño','bano',[F('Botiquín','bano')]]],[[0,1],[1,2],[1,3],[3,4]]),
    T('casa','Piso estudio',[['Entrada','entrada',[F('Zapatero','armario')]],['Salón-cocina','cocina',[F('Despensa','despensa'),F('Sofá cama','salon')]],['Baño','bano',[F('Botiquín','bano')]]],[[0,1],[1,2]]),
    T('casa','Casa adosada',[['Recibidor','entrada',[F('Perchero','armario')]],['Salón','salon',[F('Sofá','salon')]],['Cocina','cocina',[F('Despensa','despensa'),F('Nevera','nevera'),F('Cajón de cubiertos','cocina')]],['Dormitorio principal','dormitorio',[F('Armario','armario')]],['Dormitorio niño','dormitorio',[F('Armario','armario'),F('Baúl de juguetes','dormitorio')]],['Baño','bano',[F('Botiquín','bano')]],['Garaje','garaje',[F('Banco de trabajo','garaje'),F('Estantería','almacen')]]],[[0,1],[1,2],[0,3],[3,4],[3,5],[2,6]]),
    T('casa','Piso de abuela',[['Entrada','entrada',[F('Cómoda','armario')]],['Salón','salon',[F('Vitrina','salon'),F('Sillón','salon')]],['Cocina','cocina',[F('Alacena','despensa'),F('Nevera','nevera')]],['Dormitorio','dormitorio',[F('Armario ropero','armario')]],['Baño','bano',[F('Botiquín','bano')]],['Despensa','despensa',[F('Estanterías','despensa')]]],[[0,1],[1,2],[2,5],[1,3],[3,4]]),
    T('casa','Piso compartido',[['Pasillo','entrada',[]],['Cocina','cocina',[F('Despensa','despensa'),F('Nevera','nevera')]],['Cuarto de Marta','dormitorio',[F('Armario','armario')]],['Cuarto de Leo','dormitorio',[F('Armario','armario'),F('Escritorio','escritorio')]],['Baño','bano',[F('Botiquín','bano')]]],[[0,1],[0,2],[0,3],[0,4]]),
    T('casa','Chalet con patio',[['Entrada','entrada',[F('Perchero','armario')]],['Salón','salon',[F('Sofá','salon'),F('Chimenea','salon')]],['Cocina','cocina',[F('Despensa','despensa'),F('Nevera','nevera')]],['Dormitorio','dormitorio',[F('Armario','armario')]],['Baño','bano',[F('Botiquín','bano')]],['Patio','patio',[F('Caseta de herramientas','trastero')]],['Trastero','trastero',[F('Estantería','trastero')]]],[[0,1],[1,2],[1,3],[3,4],[2,5],[5,6]]),
    T('casa','Piso reformado',[['Entrada','entrada',[]],['Salón abierto','salon',[F('Sofá','salon'),F('Isla de cocina','cocina')]],['Dormitorio','dormitorio',[F('Vestidor','armario')]],['Baño','bano',[F('Mueble de baño','bano')]]],[[0,1],[1,2],[2,3]]),
    T('casa','Casa de pueblo',[['Zaguán','entrada',[F('Banco','armario')]],['Cocina-comedor','cocina',[F('Alacena','despensa'),F('Nevera','nevera')]],['Alcoba','dormitorio',[F('Armario','armario')]],['Cuarto de baño','bano',[F('Botiquín','bano')]],['Corral','patio',[F('Leñera','trastero')]],['Cuadra','garaje',[F('Montón de tablones','almacen')]]],[[0,1],[1,2],[2,3],[1,4],[4,5]]),
    T('casa','Ático',[['Entrada','entrada',[]],['Salón','salon',[F('Sofá','salon')]],['Cocina','cocina',[F('Despensa','despensa')]],['Dormitorio','dormitorio',[F('Armario','armario')]],['Terraza','azotea',[F('Arcón','trastero')]]],[[0,1],[1,2],[1,3],[1,4]]),
    T('casa','Piso bajo con rejas',[['Entrada','entrada',[F('Zapatero','armario')]],['Salón','salon',[F('Sofá','salon')]],['Cocina','cocina',[F('Despensa','despensa'),F('Nevera','nevera')]],['Dormitorio','dormitorio',[F('Armario','armario')]],['Baño','bano',[F('Botiquín','bano')]],['Patio interior','patio',[F('Trastero pequeño','trastero')]]],[[0,1],[1,2],[1,3],[3,4],[2,5]]),
    T('casa','Casa de dos plantas',[['Recibidor','entrada',[]],['Salón','salon',[F('Sofá','salon')]],['Cocina','cocina',[F('Despensa','despensa'),F('Nevera','nevera')]],['Escalera','entrada',[]],['Dormitorio','dormitorio',[F('Armario','armario')]],['Dormitorio invitados','dormitorio',[F('Armario','armario')]],['Baño','bano',[F('Botiquín','bano')]]],[[0,1],[1,2],[0,3],[3,4],[3,5],[4,6]]),
    T('casa','Piso de estudiante',[['Entrada','entrada',[]],['Salón','salon',[F('Sofá heredado','salon')]],['Cocina','cocina',[F('Nevera','nevera'),F('Armario de cocina','despensa')]],['Cuarto','dormitorio',[F('Armario','armario'),F('Escritorio','escritorio')]],['Baño','bano',[F('Botiquín','bano')]]],[[0,1],[1,2],[0,3],[3,4]]),
    T('tienda','Supermercado',[['Entrada','entrada',[]],['Pasillo de alimentación','tienda',[F('Estanterías','estanteria')]],['Pasillo de bebidas','tienda',[F('Neveras','nevera')]],['Cajas','tienda',[F('Caja registradora','caja')]],['Almacén','almacen',[F('Palés','almacen')]]],[[0,1],[1,2],[1,3],[2,4]]),
    T('tienda','Panadería',[['Mostrador','tienda',[F('Vitrina','mostrador')]],['Obrador','cocina',[F('Despensa de harina','despensa')]],['Almacén','almacen',[F('Estantería','almacen')]]],[[0,1],[1,2]]),
    T('tienda','Ferretería',[['Entrada','entrada',[]],['Pasillo de herramientas','tienda',[F('Estanterías','taller')]],['Mostrador','tienda',[F('Caja','caja')]],['Almacén','almacen',[F('Tablones y material','almacen')]]],[[0,1],[1,2],[1,3]]),
    T('tienda','Tienda de deportes',[['Entrada','entrada',[]],['Zona de ropa','tienda',[F('Percheros','armario')]],['Zona de calzado','tienda',[F('Estantería de botas','armario')]],['Almacén','almacen',[F('Cajas','almacen')]]],[[0,1],[1,2],[2,3]]),
    T('tienda','Quiosco-papelería',[['Interior','tienda',[F('Mostrador','mostrador'),F('Estantería','estanteria')]],['Trastienda','almacen',[F('Cajas','almacen')]]],[[0,1]]),
    T('tienda','Carnicería',[['Mostrador','tienda',[F('Vitrina frigorífica','nevera')]],['Cámara','almacen',[F('Estantería fría','nevera')]],['Trastienda','cocina',[F('Mesa de corte','cocina')]]],[[0,1],[0,2]]),
    T('tienda','Tienda de barrio',[['Entrada','entrada',[]],['Estanterías','tienda',[F('Estanterías','estanteria')]],['Mostrador','tienda',[F('Caja','caja')]],['Almacén','almacen',[F('Cajas de género','almacen')]]],[[0,1],[1,2],[1,3]]),
    T('tienda','Bazar',[['Entrada','entrada',[]],['Pasillos','tienda',[F('Estanterías','estanteria')]],['Zona de hogar','tienda',[F('Estantería de hogar','taller')]],['Almacén','almacen',[F('Cajas','almacen')]]],[[0,1],[1,2],[2,3]]),
    T('oficina','Oficina pequeña',[['Recepción','entrada',[F('Mostrador','escritorio')]],['Sala de trabajo','oficina',[F('Mesas','escritorio')]],['Cocina office','cocina',[F('Nevera','nevera'),F('Armario','despensa')]],['Baño','bano',[F('Botiquín','bano')]]],[[0,1],[1,2],[1,3]]),
    T('oficina','Gestoría',[['Entrada','entrada',[]],['Despacho','oficina',[F('Escritorio','escritorio'),F('Archivador','escritorio')]],['Sala de espera','salon',[F('Sofá','salon')]]],[[0,1],[0,2]]),
    T('oficina','Clínica dental',[['Recepción','entrada',[F('Mostrador','escritorio')]],['Consulta','oficina',[F('Armario médico','farmacia')]],['Sala de espera','salon',[F('Sillas','salon')]]],[[0,1],[0,2]]),
    T('oficina','Agencia inmobiliaria',[['Escaparate','tienda',[F('Mesas','escritorio')]],['Despacho','oficina',[F('Escritorio','escritorio')]],['Almacén de carteles','almacen',[F('Carteles y tablones','almacen')]]],[[0,1],[1,2]]),
    T('oficina','Coworking',[['Entrada','entrada',[]],['Sala abierta','oficina',[F('Mesas compartidas','escritorio')]],['Sala de reuniones','oficina',[F('Mesa grande','escritorio')]],['Cocina','cocina',[F('Nevera','nevera')]]],[[0,1],[1,2],[1,3]]),
    T('oficina','Estudio de arquitectura',[['Entrada','entrada',[]],['Estudio','oficina',[F('Mesas de dibujo','escritorio')]],['Taller de maquetas','taller',[F('Banco de trabajo','taller')]],['Archivo','almacen',[F('Estanterías','almacen')]]],[[0,1],[1,2],[1,3]]),
    T('especial','Farmacia',[['Mostrador','tienda',[F('Mostrador','mostrador')]],['Estanterías','tienda',[F('Estanterías de medicamentos','farmacia')]],['Rebotica','almacen',[F('Armario de medicamentos','farmacia')]]],[[0,1],[1,2]]),
    T('especial','Comisaría',[['Recepción','entrada',[F('Mostrador','escritorio')]],['Oficinas','oficina',[F('Mesas','escritorio')]],['Armero','almacen',[F('Armero','comisaria')]],['Calabozos','almacen',[F('Taquillas','comisaria')]]],[[0,1],[1,2],[1,3]]),
    T('especial','Taller mecánico',[['Entrada','entrada',[]],['Foso y elevadores','taller',[F('Banco de herramientas','taller')]],['Almacén de piezas','almacen',[F('Estanterías de piezas','almacen')]],['Oficina','oficina',[F('Escritorio','escritorio')]]],[[0,1],[1,2],[0,3]]),
    T('especial','Bar',[['Barra','bar',[F('Barra','bar')]],['Salón','salon',[F('Mesas','salon')]],['Cocina','cocina',[F('Despensa','despensa'),F('Nevera','nevera')]],['Almacén','almacen',[F('Cajas de bebidas','almacen')]]],[[0,1],[0,2],[2,3]]),
    T('especial','Colegio',[['Entrada','entrada',[]],['Pasillo','entrada',[]],['Aula','clase',[F('Armario de clase','clase')]],['Comedor','cocina',[F('Despensa','despensa')]],['Gimnasio','salon',[F('Cuarto de material','clase')]]],[[0,1],[1,2],[1,3],[1,4]]),
    T('especial','Hospital',[['Urgencias','entrada',[F('Mostrador','escritorio')]],['Pasillo','entrada',[]],['Farmacia interna','almacen',[F('Armario de medicamentos','farmacia')]],['Azotea','azotea',[F('Helipuerto','almacen')]]],[[0,1],[1,2],[1,3]]),
  ];
  const NAMES = ['Lucía','Marcos','Carla','Javi','Nuria','Pablo','Elena','Diego','Sara','Hugo','Alba','Raúl','Marta','Iván','Noa','Óscar','Lola','Rubén','Irene','Tomás','Vera','Andrés','Clara','Félix','Rosa','Bruno','Aitana','Gonzalo','Pilar','Sergio','Beatriz','Álvaro','Carmen','Dani','Julia','Mario','Eva','Leo','Nerea','Víctor'];
  const JOBS = ['dependienta','camarero','administrativa','profesor','mecánica','enfermero','panadera','gestor','dentista','arquitecta','carnicero','farmacéutica','policía','cocinero','limpiadora','repartidor'];
  const ZONE_DESC = {
    entrada:'Un recibidor en penumbra. Huele a casa cerrada.', salon:'Un salón con la tele apagada y polvo en el aire.',
    cocina:'Una cocina. Grifos que gotean, cajones entreabiertos.', dormitorio:'Un dormitorio. La cama está sin hacer.',
    bano:'Un baño pequeño, espejo empañado.', tienda:'Estanterías y un silencio raro para una tienda.',
    oficina:'Mesas, sillas giratorias y papeles por el suelo.', almacen:'Un almacén de cajas y estanterías metálicas.',
    taller:'Un taller: grasa, herramientas y virutas.', bar:'Un bar con las sillas aún sobre las mesas.',
    clase:'Un aula vacía, pizarra a medio borrar.', patio:'Un patio interior con macetas y ropa tendida.',
    azotea:'Una azotea. Se ve media ciudad y se oye demasiado.', garaje:'Un garaje con olor a gasolina.',
    trastero:'Un trastero abarrotado de cosas de otra vida.', despensa:'Una despensa estrecha, llena de botes.',
    calle:'Un tramo de calle. Coches aparcados, nadie al volante.', callejon:'Un callejón entre contenedores.',
    plaza:'Una placita con bancos y una fuente seca.', escape:'Un lugar desde el que se podría salir de la ciudad… si funcionara.',
  };
  const GRID_W = 7, GRID_H = 6;
  function rollLoot(rnd, table) {
    const out = [];
    (LOOT_TABLES[table] || []).forEach(([item, p]) => { if (rnd() < p * 0.62) out.push(item); });
    return out.slice(0, 2);
  }
  function generateWorld(seed) {
    const rnd = rngFrom(seed);
    const zones = {}, edges = {}, buildings = [];
    let zid = 0, eid = 0;
    function addZone(z) { z.id = 'z' + (zid++); z.ground = []; zones[z.id] = z; return z; }
    function addEdge(a, b, kind) { const e = { id: 'e' + (eid++), a, b, kind: kind || 'puerta', barricade: 0, closed: 0 }; edges[e.id] = e; return e; }
    const street = {};
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
      const plaza = (x === 3 && y === 2);
      street[x + ',' + y] = addZone({ name: plaza ? 'Placita de la fuente' : 'Calle ' + (y + 1) + ' · tramo ' + (x + 1),
        kind: plaza ? 'plaza' : 'calle', outdoor: true, x: x * 3 + 1, y: y * 3 + 2, furniture: [], buildingId: null });
    }
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
      if (x + 1 < GRID_W) addEdge(street[x + ',' + y].id, street[(x + 1) + ',' + y].id, 'calle');
      if (y + 1 < GRID_H) addEdge(street[x + ',' + y].id, street[x + ',' + (y + 1)].id, 'calle');
    }
    const specials = TEMPLATES.filter(t => t.kind === 'especial');
    const houses = TEMPLATES.filter(t => t.kind === 'casa');
    const shops = TEMPLATES.filter(t => t.kind === 'tienda');
    const offices = TEMPLATES.filter(t => t.kind === 'oficina');
    const cells = [];
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) cells.push([x, y]);
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const tmp = cells[i]; cells[i] = cells[j]; cells[j] = tmp; }
    const plan = [];
    specials.forEach(t => plan.push(t));
    for (let i = 0; i < 22; i++) plan.push(pick(rnd, houses));
    for (let i = 0; i < 9; i++) plan.push(pick(rnd, shops));
    for (let i = 0; i < 6; i++) plan.push(pick(rnd, offices));
    while (plan.length < cells.length) plan.push(pick(rnd, houses));
    cells.forEach(function (cell, i) {
      const x = cell[0], y = cell[1], tpl = plan[i];
      const b = { id: 'b' + i, type: tpl.kind, name: tpl.name, x, y, rooms: [] };
      tpl.rooms.forEach(function (room, ri) {
        const z = addZone({ name: room[0], kind: room[1], outdoor: room[1] === 'patio' || room[1] === 'azotea',
          x: x * 3 + (ri % 3), y: y * 3 + Math.floor(ri / 3), buildingId: b.id, buildingName: tpl.name,
          furniture: room[2].map(f => ({ name: f[0], table: f[1], searched: false, loot: rollLoot(rnd, f[1]) })) });
        b.rooms.push(z.id);
      });
      tpl.links.forEach(l => addEdge(b.rooms[l[0]], b.rooms[l[1]], 'puerta'));
      addEdge(b.rooms[0], street[x + ',' + y].id, 'puerta');
      if (rnd() < 0.55) {
        const alley = addZone({ name: 'Callejón trasero', kind: 'callejon', outdoor: true, x: x * 3 + 2, y: y * 3,
          furniture: [{ name: 'Contenedores', table: 'trastero', searched: false, loot: rollLoot(rnd, 'trastero') }], buildingId: null });
        addEdge(alley.id, street[x + ',' + y].id, 'calle');
        addEdge(b.rooms[b.rooms.length - 1], alley.id, 'ventana');
      }
      if ((tpl.kind === 'oficina' || tpl.kind === 'especial') && rnd() < 0.6 && !tpl.rooms.some(r => r[1] === 'azotea')) {
        const roof = addZone({ name: 'Azotea de ' + tpl.name, kind: 'azotea', outdoor: true, x: x * 3 + 1, y: y * 3,
          furniture: [{ name: 'Caseta de ascensor', table: 'trastero', searched: false, loot: rollLoot(rnd, 'trastero') }], buildingId: b.id, buildingName: tpl.name });
        addEdge(b.rooms[b.rooms.length - 1], roof.id, 'escalera');
        b.rooms.push(roof.id);
      }
      buildings.push(b);
    });
    const escapes = [];
    const hospital = buildings.find(b => b.name === 'Hospital');
    let heli = hospital ? Object.values(zones).find(z => z.buildingId === hospital.id && z.kind === 'azotea') : null;
    if (heli) { heli.escape = true; heli.name = 'Helipuerto del hospital'; escapes.push(heli.id); }
    [['Puerto fluvial', 0, GRID_H - 1], ['Estación de tren', GRID_W - 1, GRID_H - 1], ['Campo de fiestas · globo', GRID_W - 1, 0]].forEach(function (def) {
      const zone = addZone({ name: def[0], kind: 'escape', outdoor: true, x: def[1] * 3 + 1, y: def[2] * 3 + 1,
        furniture: [{ name: 'Restos del lugar', table: 'almacen', searched: false, loot: ['pieza'] }], buildingId: null, escape: true });
      addEdge(zone.id, street[def[1] + ',' + def[2]].id, 'calle');
      escapes.push(zone.id);
    });
    Object.values(zones).filter(z => z.kind === 'calle' && rnd() < 0.35).forEach(z => {
      z.furniture.push({ name: 'Coche aparcado', table: 'coche', searched: false, loot: rollLoot(rnd, 'coche') });
    });
    return { seed: String(seed), zones, edges, buildings, escapes, streetIds: Object.values(street).map(z => z.id) };
  }
  function adjacency(world) {
    if (world._adj) return world._adj;
    const adj = {};
    Object.values(world.edges).forEach(e => {
      (adj[e.a] = adj[e.a] || []).push({ to: e.b, edge: e });
      (adj[e.b] = adj[e.b] || []).push({ to: e.a, edge: e });
    });
    world._adj = adj; return adj;
  }
  function neighbors(world, zoneId) { return adjacency(world)[zoneId] || []; }
  function bfs(world, from, passable) {
    const dist = {}, prev = {}; dist[from] = 0;
    const q = [from];
    while (q.length) {
      const cur = q.shift();
      for (const n of neighbors(world, cur)) {
        if (dist[n.to] !== undefined) continue;
        if (passable && !passable(n.edge, cur, n.to)) continue;
        dist[n.to] = dist[cur] + 1; prev[n.to] = cur; q.push(n.to);
      }
    }
    return { dist, prev };
  }
  function pathTo(world, from, to, passable) {
    if (from === to) return [from];
    const r = bfs(world, from, passable);
    if (r.dist[to] === undefined) return null;
    const path = [to]; let cur = to;
    while (cur !== from) { cur = r.prev[cur]; path.unshift(cur); }
    return path;
  }
  const edgePassable = e => e.barricade <= 0 && e.closed <= 0;

  // ---------- plano del escenario (presentación, sin mecánicas) ----------
  // Cada manzana ocupa 4×5 celdas de plano: la planta del edificio en 3×3
  // (habitaciones vecinas en el grafo = celdas vecinas en el plano), el
  // callejón en la columna derecha, la calle como banda bajo el edificio y
  // el escape, si lo hay, en la fila inferior. Determinista desde el grafo,
  // así que un guardado anterior se dibuja igual sin migrar nada.
  const PLAN = { blockW: 4, blockH: 5, width: GRID_W * 4, height: GRID_H * 5 };
  function buildingLayout(world, building) {
    const rooms = building.rooms.slice();
    const inBuilding = new Set(rooms);
    const adj = {};
    rooms.forEach(id => { adj[id] = []; });
    Object.values(world.edges).forEach(e => {
      if (inBuilding.has(e.a) && inBuilding.has(e.b)) { adj[e.a].push(e.b); adj[e.b].push(e.a); }
    });
    const pos = {}, occ = {};
    const order = [rooms[0]], seen = new Set(order);
    for (let i = 0; i < order.length; i++)
      for (const nb of adj[order[i]]) if (!seen.has(nb)) { seen.add(nb); order.push(nb); }
    rooms.forEach(id => { if (!seen.has(id)) order.push(id); }); // por si acaso
    pos[rooms[0]] = { x: 0, y: 0 }; occ['0,0'] = rooms[0];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const id of order.slice(1)) {
      const parent = adj[id].find(n => pos[n]);
      let best = null;
      const candidates = [];
      if (parent) dirs.forEach(d => candidates.push({ x: pos[parent].x + d[0], y: pos[parent].y + d[1] }));
      else for (let y = -2; y <= 4; y++) for (let x = -2; x <= 4; x++) candidates.push({ x, y });
      for (const c of candidates) {
        if (occ[c.x + ',' + c.y]) continue;
        let score = 0;
        for (const n of adj[id])
          if (pos[n] && Math.abs(pos[n].x - c.x) + Math.abs(pos[n].y - c.y) === 1) score += 10;
        const pts = Object.values(pos).concat([c]);
        const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
        const w = Math.max.apply(null, xs) - Math.min.apply(null, xs) + 1;
        const h = Math.max.apply(null, ys) - Math.min.apply(null, ys) + 1;
        score -= Math.max(0, w - 3) * 20 + Math.max(0, h - 3) * 14 + Math.abs(w - h) * 1.2;
        if (!best || score > best.score) best = { c, score };
      }
      pos[id] = best.c; occ[best.c.x + ',' + best.c.y] = id;
    }
    const xs = Object.values(pos).map(p => p.x), ys = Object.values(pos).map(p => p.y);
    const minX = Math.min.apply(null, xs), minY = Math.min.apply(null, ys);
    rooms.forEach(id => { pos[id] = { x: pos[id].x - minX, y: pos[id].y - minY }; });
    return { pos, w: Math.max.apply(null, xs) - minX + 1, h: Math.max.apply(null, ys) - minY + 1 };
  }
  function planLayout(world) {
    if (world._plan) return world._plan;
    const rects = {};
    world.buildings.forEach(function (b) {
      const lay = buildingLayout(world, b);
      const ox = b.x * PLAN.blockW + Math.max(0, Math.floor((3 - lay.w) / 2));
      const oy = b.y * PLAN.blockH + Math.max(0, 3 - lay.h); // planta pegada a la calle
      b.rooms.forEach(id => { rects[id] = { x: ox + lay.pos[id].x, y: oy + lay.pos[id].y, w: 1, h: 1 }; });
    });
    Object.values(world.zones).forEach(function (z) {
      if (rects[z.id]) return;
      const bx = clamp(Math.floor(z.x / 3), 0, GRID_W - 1), by = clamp(Math.floor(z.y / 3), 0, GRID_H - 1);
      if (z.kind === 'calle' || z.kind === 'plaza')
        rects[z.id] = { x: bx * PLAN.blockW, y: by * PLAN.blockH + 3, w: PLAN.blockW, h: 1 };
      else if (z.kind === 'callejon')
        rects[z.id] = { x: bx * PLAN.blockW + 3, y: by * PLAN.blockH + 1, w: 1, h: 1 };
      else if (z.kind === 'escape')
        rects[z.id] = { x: bx * PLAN.blockW, y: by * PLAN.blockH + 4, w: 3, h: 1 };
      else rects[z.id] = { x: bx * PLAN.blockW, y: by * PLAN.blockH, w: 1, h: 1 };
    });
    world._plan = { rects, width: PLAN.width, height: PLAN.height };
    return world._plan;
  }
  // Tres tonos de visibilidad + memoria:
  // actual (en claro) · adyacente (parcial según puerta/ventana/calle,
  // cerrada o barricada) · memoria (visitada, atenuada, sin actores) ·
  // oculta (nunca visitada y no adyacente, a oscuras).
  function zoneVisibility(state, zoneId) {
    if (zoneId === state.player.zone) return { level: 'actual', openness: 1 };
    const link = neighbors(state.world, state.player.zone).find(n => n.to === zoneId);
    if (link) {
      let openness = { calle: 0.78, escalera: 0.62, ventana: 0.45, puerta: 0.55 }[link.edge.kind];
      if (openness === undefined) openness = 0.55;
      if (link.edge.closed > 0) openness = Math.min(openness, 0.25);
      if (link.edge.barricade > 0) openness = Math.min(openness, 0.15);
      return { level: 'adyacente', openness, edge: link.edge };
    }
    if (state.known[zoneId]) return { level: 'memoria', openness: 0.18 };
    return { level: 'oculta', openness: 0 };
  }

  function createGame(seed) {
    const world = generateWorld(seed);
    const rnd = rngFrom(seed + ':gente');
    const houses = world.buildings.filter(b => b.type === 'casa');
    const workplaces = world.buildings.filter(b => b.type !== 'casa');
    const npcs = [], usedNames = new Set();
    for (let i = 0; i < 56; i++) {
      let name = pick(rnd, NAMES), guard = 0;
      while (usedNames.has(name) && guard++ < 20) name = pick(rnd, NAMES) + ' ' + String.fromCharCode(65 + Math.floor(rnd() * 26)) + '.';
      usedNames.add(name);
      const home = pick(rnd, houses), work = pick(rnd, workplaces);
      const bedroom = home.rooms.map(id => world.zones[id]).find(z => z.kind === 'dormitorio') || world.zones[home.rooms[0]];
      npcs.push({ id: 'n' + i, name, job: pick(rnd, JOBS), home: bedroom.id, homeBuilding: home.id,
        work: work.rooms[Math.min(1, work.rooms.length - 1)], workBuilding: work.id,
        zone: bedroom.id, state: 'duerme', brave: rnd(), trust: 0.3 + rnd() * 0.4,
        warned: false, following: 0, infectedIn: 0, alive: true, hp: 3 });
    }
    const indoor = Object.values(world.zones).filter(z => !z.outdoor && z.buildingId);
    const focus = pick(rnd, indoor);
    const zombies = [];
    for (let i = 0; i < 3; i++) zombies.push({ id: 'zmb' + i, zone: focus.id, hp: 3, stunned: 0, downed: false, variant: i % 5 });
    const distFocus = bfs(world, focus.id).dist;
    const far = indoor.filter(z => (distFocus[z.id] || 0) >= 8);
    const start = pick(rnd, far.length ? far : indoor);
    const state = {
      version: SAVE_VERSION, seed: String(seed), world, turn: 0, minutes: 7 * 60, day: 0,
      player: { zone: start.id, hp: 100, fatigue: 15, fear: 0, inventory: ['galletas', 'agua'],
        capacity: 10, weapon: null, armor: 0, evade: 0, torch: false, torchOn: false, battery: 0, ammo: 0, alive: true, survivors: 1 },
      npcs, zombies, log: [], noise: null, over: false, escaped: false,
      focusZone: focus.id, known: {}, stats: { kills: 0, searched: 0, warned: 0 },
    };
    state.known[start.id] = true;
    log(state, 'Día 0, ' + clock(state) + '. Despiertas en ' + zoneLabel(state, start.id) + '. Fuera, la ciudad aún cree que es un día normal.');
    log(state, 'Objetivo: sobrevive, avisa a quien puedas y busca una salida de la ciudad (helipuerto, puerto, estación o globo).');
    return state;
  }
  function clock(state) {
    const h = Math.floor(state.minutes / 60) % 24, m = state.minutes % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }
  function hourOf(state) { return Math.floor(state.minutes / 60) % 24; }
  function daylight(state) { return clamp(Math.sin(((state.minutes / 60 - 6) / 12) * Math.PI), 0, 1); }
  function zoneLabel(state, zoneId) {
    const z = state.world.zones[zoneId];
    return z.buildingName ? z.name + ' · ' + z.buildingName : z.name;
  }
  function log(state, text) {
    state.log.push({ turn: state.turn, day: state.day, clock: clock(state), text });
    if (state.log.length > 220) state.log.splice(0, state.log.length - 220);
  }
  function npcsIn(state, zoneId) { return state.npcs.filter(n => n.alive && n.zone === zoneId); }
  function zombiesIn(state, zoneId) { return state.zombies.filter(z => z.hp > 0 && z.zone === zoneId); }
  function describeZone(state, zoneId) {
    const z = state.world.zones[zoneId];
    const parts = [zoneLabel(state, zoneId) + '. ' + (ZONE_DESC[z.kind] || '')];
    const people = npcsIn(state, zoneId);
    if (people.length) parts.push('Aquí está ' + people.map(n => n.name + ' (' + n.job + (n.state === 'duerme' ? ', durmiendo' : '') + ')').join(', ') + '.');
    const zs = zombiesIn(state, zoneId);
    if (zs.length) parts.push(zs.length === 1 ? '¡Hay un zombi aquí!' : '¡Hay ' + zs.length + ' zombis aquí!');
    const furn = z.furniture.filter(f => !f.searched).map(f => f.name);
    if (furn.length) parts.push('Puedes registrar: ' + furn.join(', ') + '.');
    if (z.ground.length) parts.push('En el suelo: ' + z.ground.map(i => ITEMS[i].icon + ' ' + ITEMS[i].cat).join(', ') + '.');
    if (z.escape) parts.push('Es un punto de escape. Aún no funciona: falta pieza y especialista (fase siguiente).');
    return parts.join(' ');
  }
  function makeNoise(state, zoneId, level) { state.noise = { zone: zoneId, level, turn: state.turn }; }
  function npcTarget(state, npc) {
    const h = hourOf(state);
    if (npc.following > 0) return state.player.zone;
    if (h >= 23 || h < 8) return npc.home;
    if (h < 14) return npc.work;
    if (h < 15) return npc.home;
    if (h < 20) return npc.work;
    return npc.home;
  }
  function nearPlayer(state, zoneId, radius) {
    const d = bfs(state.world, state.player.zone).dist[zoneId];
    return d !== undefined && d <= radius;
  }
  function stepActor(state, actor, target, opts) {
    if (!target || actor.zone === target) return false;
    const path = pathTo(state.world, actor.zone, target, e => edgePassable(e) || (opts && opts.breakBarricade && e.barricade > 0));
    if (!path || path.length < 2) return false;
    const next = path[1];
    const edge = neighbors(state.world, actor.zone).find(n => n.to === next).edge;
    if (edge.barricade > 0) {
      if (opts && opts.breakBarricade) {
        edge.barricade -= 1;
        if (nearPlayer(state, actor.zone, 3)) log(state, 'Golpes contra una barricada cercana. Resistencia: ' + Math.max(0, edge.barricade) + '.');
        if (edge.barricade <= 0) log(state, '¡Una barricada ha caído!');
        return true;
      }
      return false;
    }
    if (edge.closed > 0) { edge.closed -= 1; return true; }
    actor.zone = next;
    return true;
  }
  function simulateTurn(state, rnd) {
    state.turn += 1; state.minutes += TURN_MINUTES;
    if (state.minutes >= 24 * 60) { state.minutes -= 24 * 60; state.day += 1; log(state, 'Amanece el día ' + state.day + ' de la infección.'); }
    const p = state.player;
    p.fatigue = clamp(p.fatigue + 0.22, 0, 100);
    if (p.torchOn && p.battery > 0) { p.battery -= 1; if (p.battery <= 0) { p.torchOn = false; log(state, 'La linterna se apaga: sin pilas.'); } }
    Object.values(state.world.edges).forEach(e => { if (e.closed > 0) e.closed -= 1; });
    if (state.noise && state.turn - state.noise.turn > 6) state.noise = null;
    for (const npc of state.npcs) {
      if (!npc.alive) continue;
      if (npc.infectedIn > 0) {
        npc.infectedIn -= 1;
        if (npc.infectedIn === 0) {
          npc.alive = false;
          state.zombies.push({ id: 'zmb-' + npc.id, zone: npc.zone, hp: 3, stunned: 0, downed: false, variant: Math.floor(rnd() * 5), was: npc.name });
          if (nearPlayer(state, npc.zone, 4)) log(state, npc.name + ' se levanta… pero ya no es ' + npc.name + '.');
          continue;
        }
      }
      if (npc.following > 0) npc.following -= 1;
      if (npc.engagedUntil && state.turn <= npc.engagedUntil && !zombiesIn(state, npc.zone).some(z => !z.downed)) continue;
      const zsHere = zombiesIn(state, npc.zone).filter(z => !z.downed);
      if (zsHere.length) {
        const fight = npc.brave > 0.72 || (npc.warned && npc.brave > 0.55);
        if (fight && rnd() < 0.4) {
          const z = zsHere[0]; z.hp -= 1;
          if (nearPlayer(state, npc.zone, 3)) log(state, npc.name + ' se defiende y golpea a un zombi.');
          if (z.hp <= 0) { z.downed = true; state.stats.kills += 1; if (nearPlayer(state, npc.zone, 3)) log(state, npc.name + ' ha acabado con un zombi.'); }
        } else {
          const options = neighbors(state.world, npc.zone).filter(n => edgePassable(n.edge))
            .sort((a, b) => zombiesIn(state, a.to).length - zombiesIn(state, b.to).length);
          if (options.length && zombiesIn(state, options[0].to).length < zsHere.length) npc.zone = options[0].to;
          else if (rnd() < 0.34 && npc.infectedIn === 0) {
            npc.infectedIn = 36 + Math.floor(rnd() * 36);
            if (nearPlayer(state, npc.zone, 3)) log(state, '¡Han mordido a ' + npc.name + '!');
          }
        }
        continue;
      }
      const h = hourOf(state);
      npc.state = (h >= 23 || h < 7) ? (npc.zone === npc.home ? 'duerme' : 'vuelve a casa')
        : npc.zone === npc.work ? 'trabaja' : npc.zone === npc.home ? 'en casa' : 'de camino';
      if (npc.state !== 'duerme') stepActor(state, npc, npcTarget(state, npc));
    }
    for (const z of state.zombies) {
      if (z.hp <= 0 || z.downed) continue;
      if (z.stunned > 0) { z.stunned -= 1; continue; }
      const prey = npcsIn(state, z.zone).filter(n => n.infectedIn === 0);
      if (prey.length && rnd() < 0.3) {
        const victim = prey[0];
        if (!(victim.brave > 0.6 && rnd() < 0.5)) {
          victim.infectedIn = 36 + Math.floor(rnd() * 36);
          if (nearPlayer(state, z.zone, 4)) log(state, 'Un zombi ha mordido a ' + victim.name + '.');
        }
        continue;
      }
      if (state.turn % 2 === 1 && rnd() < 0.55) continue;
      let target = null;
      if (state.noise && state.noise.level >= 2) target = state.noise.zone;
      else {
        const dist = bfs(state.world, z.zone, edgePassable).dist;
        let best = 7;
        for (const npc of state.npcs) if (npc.alive && dist[npc.zone] !== undefined && dist[npc.zone] < best) { best = dist[npc.zone]; target = npc.zone; }
        if (dist[p.zone] !== undefined && dist[p.zone] <= best) target = p.zone;
        if (!target && rnd() < 0.5) {
          const ns = neighbors(state.world, z.zone).filter(n => edgePassable(n.edge));
          if (ns.length) target = pick(rnd, ns).to;
        }
      }
      if (target && target !== z.zone) stepActor(state, z, target, { breakBarricade: true });
    }
  }
  function advance(state, turns) {
    const rnd = rngFrom(state.seed + ':sim:' + state.turn);
    let done = 0;
    for (let i = 0; i < turns; i++) {
      simulateTurn(state, rnd); done += 1;
      if (zombiesIn(state, state.player.zone).some(z => !z.downed)) break;
      if (!state.player.alive) break;
    }
    return done;
  }
  const COSTS = { move: 1, flee: 1, window: 2, search: 2, talk: 1, barricade: 6, close: 1, rest: 12, sleep: 72, use: 1, pickup: 1, combat: 1 };
  function move(state, toZoneId, opts) {
    opts = opts || {};
    const link = neighbors(state.world, state.player.zone).find(n => n.to === toZoneId);
    if (!link) return { ok: false, error: 'Esa zona no es adyacente.' };
    if (link.edge.barricade > 0) return { ok: false, error: 'Hay una barricada cerrando el paso.' };
    const from = state.player.zone;
    state.player.zone = toZoneId;
    state.known[toZoneId] = true;
    const cost = link.edge.kind === 'ventana' ? COSTS.window : COSTS.move;
    if (opts.flee) { makeNoise(state, from, 2); state.player.fear = clamp(state.player.fear - 18, 0, 100); }
    if (link.edge.kind === 'ventana') makeNoise(state, toZoneId, 2);
    state.npcs.forEach(n => { if (n.alive && n.following > 0 && n.zone === from) n.zone = toZoneId; });
    advance(state, cost);
    log(state, describeZone(state, toZoneId));
    return { ok: true, cost, zombies: zombiesIn(state, toZoneId).filter(z => !z.downed).length };
  }
  function searchFurniture(state, index) {
    const z = state.world.zones[state.player.zone];
    const f = z.furniture[index];
    if (!f || f.searched) return { ok: false, error: 'Ya está registrado.' };
    f.searched = true; state.stats.searched += 1;
    makeNoise(state, z.id, 1);
    const found = [];
    f.loot.forEach(item => {
      if (state.player.inventory.length < state.player.capacity) { state.player.inventory.push(item); found.push(item); }
      else z.ground.push(item);
    });
    advance(state, COSTS.search);
    log(state, found.length ? 'En ' + f.name + ': ' + found.map(i => ITEMS[i].icon + ' ' + ITEMS[i].label).join(', ') + '.'
      : 'En ' + f.name + ' no hay nada útil' + (f.loot.length ? ' (no te cabe; queda en el suelo).' : '.'));
    return { ok: true, found, cost: COSTS.search };
  }
  function pickup(state, item) {
    const z = state.world.zones[state.player.zone];
    const i = z.ground.indexOf(item);
    if (i < 0) return { ok: false, error: 'Eso no está aquí.' };
    if (state.player.inventory.length >= state.player.capacity) return { ok: false, error: 'Mochila llena.' };
    z.ground.splice(i, 1); state.player.inventory.push(item);
    advance(state, COSTS.pickup);
    log(state, 'Recoges ' + ITEMS[item].icon + ' ' + ITEMS[item].label + '.');
    return { ok: true };
  }
  function talk(state, npcId, action) {
    const npc = state.npcs.find(n => n.id === npcId && n.alive && n.zone === state.player.zone);
    if (!npc) return { ok: false, error: 'No está aquí.' };
    npc.engagedUntil = state.turn + 2; // se queda hablando contigo este turno
    advance(state, COSTS.talk);
    if (action === 'warn') {
      const believed = npc.trust + (zombiesIn(state, npc.zone).length ? 0.4 : 0) + state.day * 0.12 > 0.62;
      if (believed && !npc.warned) { npc.warned = true; npc.trust = clamp(npc.trust + 0.2, 0, 1); state.stats.warned += 1;
        log(state, npc.name + ' te cree. «Vale. Me encierro en casa y no salgo de noche.»'); }
      else if (npc.warned) log(state, npc.name + ' asiente: ya está avisado/a.');
      else log(state, npc.name + ' se ríe nervioso/a: «¿Zombis? Venga ya…» No te cree todavía.');
      return { ok: true, believed: !!npc.warned };
    }
    if (action === 'ask') {
      if (npc.trust > 0.45 && state.player.inventory.length < state.player.capacity) {
        const gift = pick(rngFrom(state.seed + npc.id + state.turn), ['lata', 'agua', 'galletas', 'vendas']);
        state.player.inventory.push(gift); npc.trust = clamp(npc.trust - 0.12, 0, 1);
        log(state, npc.name + ' te da ' + ITEMS[gift].icon + ' ' + ITEMS[gift].label + '.');
        return { ok: true, gift };
      }
      log(state, npc.name + ' no tiene nada que darte ahora.');
      return { ok: true, gift: null };
    }
    if (action === 'follow') {
      if (npc.warned || npc.trust > 0.6) { npc.following = 36; log(state, npc.name + ' te sigue un rato.'); return { ok: true, following: true }; }
      log(state, npc.name + ' no se fía lo bastante para seguirte.');
      return { ok: true, following: false };
    }
    return { ok: false, error: 'Acción desconocida.' };
  }
  function barricade(state, edgeId) {
    const edge = state.world.edges[edgeId];
    if (!edge || (edge.a !== state.player.zone && edge.b !== state.player.zone)) return { ok: false, error: 'Esa salida no está aquí.' };
    if (edge.kind === 'calle') return { ok: false, error: 'No puedes barricar una calle.' };
    const inv = state.player.inventory;
    if (inv.indexOf('madera') < 0) return { ok: false, error: 'Necesitas tablones de madera.' };
    inv.splice(inv.indexOf('madera'), 1);
    let strength = 8;
    if (inv.indexOf('clavos') >= 0) { inv.splice(inv.indexOf('clavos'), 1); strength = 14; }
    edge.barricade = Math.max(edge.barricade, strength);
    makeNoise(state, state.player.zone, 3);
    advance(state, COSTS.barricade);
    log(state, 'Barricada puesta (' + strength + ' de resistencia). El martilleo se ha oído en la manzana.');
    return { ok: true, strength };
  }
  function closeDoor(state, edgeId) {
    const edge = state.world.edges[edgeId];
    if (!edge || (edge.a !== state.player.zone && edge.b !== state.player.zone)) return { ok: false, error: 'Esa salida no está aquí.' };
    edge.closed = 6;
    advance(state, COSTS.close);
    log(state, 'Cierras la puerta. Aguantará unos turnos.');
    return { ok: true };
  }
  function rest(state, sleep) {
    const z = state.world.zones[state.player.zone];
    const turns = sleep ? COSTS.sleep : COSTS.rest;
    const before = state.turn;
    advance(state, turns);
    const done = state.turn - before;
    state.player.fatigue = clamp(state.player.fatigue - (sleep ? 70 : 22) * (done / turns), 0, 100);
    state.player.fear = clamp(state.player.fear - 30, 0, 100);
    if (sleep && done >= turns * 0.8) state.player.hp = clamp(state.player.hp + 15, 0, 100);
    log(state, (sleep ? 'Duermes' : 'Descansas') + ' en ' + zoneLabel(state, z.id) + (done < turns ? '… y algo te despierta.' : '.'));
    return { ok: true, turns: done, interrupted: done < turns };
  }
  function useItem(state, item) {
    const inv = state.player.inventory, i = inv.indexOf(item);
    if (i < 0) return { ok: false, error: 'No lo llevas.' };
    const def = ITEMS[item], p = state.player;
    if (def.use === 'eat') { inv.splice(i, 1); p.fatigue = clamp(p.fatigue + def.fatigue, 0, 100); }
    else if (def.use === 'heal') { inv.splice(i, 1); p.hp = clamp(p.hp + def.heal, 0, 100); }
    else if (def.use === 'weapon') { p.weapon = item; }
    else if (def.use === 'armor') { p.armor = Math.max(p.armor, def.armor); p.evade = Math.max(p.evade, def.evade); }
    else if (def.use === 'torch') { p.torch = true; p.torchOn = !p.torchOn; if (p.battery <= 0) p.battery = 40; }
    else if (def.use === 'battery') { inv.splice(i, 1); p.battery += def.charge; }
    else if (def.use === 'ammo') { inv.splice(i, 1); p.ammo += def.ammo; }
    else if (def.use === 'pack') { p.capacity = Math.max(p.capacity, def.capacity); }
    else return { ok: false, error: 'Eso se usa barricando o en un escape.' };
    advance(state, COSTS.use);
    log(state, 'Usas ' + def.icon + ' ' + def.label + '.');
    return { ok: true };
  }
  function combatPrompt(state) {
    const zs = zombiesIn(state, state.player.zone).filter(z => !z.downed);
    if (!zs.length) return null;
    const rnd = rngFrom(state.seed + ':combat:' + state.turn + ':' + zs[0].id);
    const fear = state.player.fear;
    return { action: pick(rnd, ['atacar', 'atacar', 'esquivar', 'empujar']), zombieId: zs[0].id, count: zs.length,
      ringMs: Math.round(1500 - fear * 7), window: clamp(0.30 - fear * 0.0018, 0.10, 0.30) };
  }
  function resolveCombat(state, prompt, chosen, quality) {
    const z = state.zombies.find(x => x.id === prompt.zombieId && x.hp > 0);
    if (!z) return { ok: false, error: 'Ya no está.' };
    const p = state.player;
    const hit = chosen === prompt.action && quality !== 'miss';
    let text = '';
    if (!hit) {
      p.fear = clamp(p.fear + 16, 0, 100);
      const evaded = Math.random() < p.evade;
      const dmg = evaded ? 0 : Math.max(4, 14 - p.armor * 4);
      p.hp = clamp(p.hp - dmg, 0, 100);
      makeNoise(state, p.zone, 2);
      text = evaded ? 'Fallas el momento, pero tu ropa te salva del mordisco. El miedo sube.'
        : '¡Te alcanza! -' + dmg + ' de salud. El miedo te estrecha la vista.';
      if (p.hp <= 0) { log(state, text); return die(state, text); }
    } else if (prompt.action === 'atacar') {
      const weapon = p.weapon ? ITEMS[p.weapon] : null;
      let dmg = weapon ? weapon.dmg : 1;
      if (weapon && weapon.gun) {
        if (p.ammo > 0) { p.ammo -= 1; makeNoise(state, p.zone, 4); }
        else { dmg = 1; text = 'Sin balas: culatazo. '; }
      }
      if (quality === 'perfect') dmg += 1;
      z.hp -= dmg;
      text += quality === 'perfect' ? '¡Golpe perfecto a la cabeza!' : 'Golpeas al zombi.';
      if (z.hp <= 0) { z.downed = true; state.stats.kills += 1; text += ' Cae. Puedes rematarlo o salir de aquí.'; }
    } else if (prompt.action === 'empujar') {
      z.stunned = quality === 'perfect' ? 3 : 2;
      const exits = neighbors(state.world, p.zone).filter(n => edgePassable(n.edge));
      if (quality === 'perfect' && exits.length) { z.zone = exits[0].to; text = 'Lo empujas fuera de la zona. ¡Cierra la puerta o huye!'; }
      else text = 'Lo apartas de un empujón. Ganas unos turnos.';
    } else {
      p.fear = clamp(p.fear - 6, 0, 100);
      text = quality === 'perfect' ? 'Esquiva perfecta: pasa de largo y se estrella.' : 'Esquivas por poco.';
      if (quality === 'perfect') z.stunned = 2;
    }
    advance(state, COSTS.combat);
    log(state, text);
    return { ok: true, hit, text, zombieDown: z.hp <= 0, fear: p.fear, hp: p.hp };
  }
  function finishZombie(state, zombieId) {
    const z = state.zombies.find(x => x.id === zombieId && x.downed);
    if (!z) return { ok: false, error: 'No hay zombi caído aquí.' };
    state.zombies = state.zombies.filter(x => x !== z);
    advance(state, 1);
    log(state, 'Rematado. Que no se levante.');
    return { ok: true };
  }
  function die(state, cause) {
    const p = state.player;
    p.inventory.forEach(item => state.world.zones[p.zone].ground.push(item));
    log(state, 'Has muerto en ' + zoneLabel(state, p.zone) + '.');
    const rnd = rngFrom(state.seed + ':heredero:' + state.turn);
    const indoor = Object.values(state.world.zones).filter(z => !z.outdoor && !zombiesIn(state, z.id).length);
    const start = pick(rnd, indoor.length ? indoor : Object.values(state.world.zones));
    state.player = { zone: start.id, hp: 100, fatigue: 20, fear: 10, inventory: ['agua'],
      capacity: 10, weapon: null, armor: 0, evade: 0, torch: false, torchOn: false, battery: 0, ammo: 0,
      alive: true, survivors: (p.survivors || 1) + 1 };
    state.known[start.id] = true;
    log(state, 'Otro superviviente despierta en ' + zoneLabel(state, start.id) + '. La ciudad sigue como la dejaste; tu cadáver también.');
    return { ok: true, died: true, text: cause };
  }
  function serialize(state) {
    const world = state.world;
    const rest = Object.assign({}, state); delete rest.world;
    return JSON.stringify(Object.assign(rest, { world: { seed: world.seed, zones: world.zones, edges: world.edges,
      buildings: world.buildings, escapes: world.escapes, streetIds: world.streetIds } }));
  }
  function deserialize(json) {
    const s = JSON.parse(json);
    if (!s || s.version !== SAVE_VERSION) return null;
    return s;
  }
  const api = { TURN_MINUTES, SAVE_VERSION, ITEMS, LOOT_TABLES, TEMPLATES, COSTS,
    hashSeed, rngFrom, generateWorld, adjacency, neighbors, bfs, pathTo, edgePassable,
    createGame, clock, hourOf, daylight, zoneLabel, describeZone, npcsIn, zombiesIn,
    advance, simulateTurn, move, searchFurniture, pickup, talk, barricade, closeDoor,
    rest, useItem, combatPrompt, resolveCombat, finishZombie, serialize, deserialize, log,
    PLAN, buildingLayout, planLayout, zoneVisibility };
  root.QueVienenLogic = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
