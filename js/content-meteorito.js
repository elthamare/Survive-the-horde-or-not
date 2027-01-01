// ¡Que vienen! 4.0 — contenido del origen METEORITO.
// Final principal: neutralizar o alejar el fragmento. Segunda vía viable:
// helicóptero del hospital. El cerco es el desenlace forzado si no preparas
// nada. Reutiliza state.cure con significado propio (ver thread al final).
(function (root) {
  'use strict';
  var E = root.QueVienen4;
  if (!E && typeof require !== 'undefined') E = require('./engine.js');

  // ---------- ayudas de autoría (mismo patrón que content-lab.js) ----------
  function exits(list) {
    return list.map(function (x) {
      // Contracción obligada ante artículo masculino: «Ir al bar».
      var label = x[2] || (/^el /.test(x[1]) ? 'Ir al ' + x[1].slice(3) : 'Ir a ' + x[1]);
      return { id: 'ir_' + x[0], label: label, cost: x[3] || 1, move: true,
        goto: x[0], effects: [['place', x[0]]] };
    });
  }
  // Registrar con agotamiento y ruido: 1ª vez rinde, 2ª menos, 3ª casi nada.
  function registrar(s, place, loot, label) {
    var p = s.places[place];
    if (p.looted >= loot.length) return null;
    var item = loot[p.looted];
    var noise = E.hasTag(s, 'barrio') ? 1 : 2;
    return { id: 'registrar_' + place, label: (label || 'Registrar a fondo') +
        (p.looted === 1 ? ' (ya revolviste aquí; queda poco)' : p.looted >= 2 ? ' (ya casi no queda nada)' : ''),
      cost: 2, goto: place,
      effects: [['loot', place], ['noise', place, noise]].concat(item ? [['item', item]] : [['log', 'info', 'Solo polvo, papeles y un olor que no quieres identificar.']]) };
  }
  function combatOpt(id, label, cost, spec) { return { id: id, label: label, cost: cost, combat: spec }; }
  function dia(s, arr) { return arr[Math.min(s.day, arr.length - 1)]; }
  // Máximo 5 opciones, garantizando al menos una salida si la hay.
  function cap5(o) {
    if (o.length <= 5) return o;
    var nonExit = o.filter(function (x) { return !x.move; });
    var exit = o.filter(function (x) { return x.move; });
    var out = nonExit.slice(0, exit.length >= 3 ? 2 : exit.length === 2 ? 3 : exit.length ? 4 : 5);
    return out.concat(exit.slice(0, 5 - out.length));
  }
  function art(priority, actors, image, ono, bubble) {
    return { priority: priority, actors: actors || [], image: image, ono: ono || null, bubble: bubble || null };
  }
  // Pulsadores de combate según lo que lleves: sin pistola no hay disparo.
  function acts(s, duro) {
    var a = [
      { id: 'empujon', partial: duro ? 5 : 4, total: duro ? 8 : 7 },
      { id: 'cuerpo', partial: duro ? 6 : 5, total: duro ? 10 : 9 },
      { id: 'esquiva', partial: duro ? 5 : 4, total: duro ? 8 : 7 },
      { id: 'huida', partial: duro ? 5 : 4, total: duro ? 9 : 8 },
    ];
    if (s.items.includes('pistola') && s.items.includes('balas')) a.push({ id: 'disparo', partial: 4, total: 7 });
    if (s.items.includes('bengalas') || s.items.includes('comida')) a.push({ id: 'objeto', partial: 4, total: 7 });
    return a;
  }
  // Vía principal lista: fragmento localizado + datos + manos + equipo.
  function listo(s) {
    return s.cure.muestra && (s.cure.cientifica || s.cure.alternativa) &&
      (s.cure.cuaderno || s.cure.alternativa) && s.cure.laboratorio;
  }
  function heliListo(s) {
    return !!(s.flags.heliCombustible && s.flags.heliBateria && s.flags.heliPiloto);
  }
  function heliFalta(s) {
    var f = [];
    if (!s.flags.heliCombustible) f.push('combustible');
    if (!s.flags.heliBateria) f.push('una batería o pieza de arranque');
    if (!s.flags.heliPiloto) f.push('alguien que lo pilote');
    return f;
  }

  var NPCS = {
    noa: { name: 'Noa, astrónoma aficionada', trust0: 42, look: 'gorro de lana amarillo, telescopio al hombro', fear: 'que nadie la crea hasta que sea tarde', secret: 'calculó la trayectoria y avisó a Protección Civil; la ignoraron' },
    hector: { name: 'Héctor, guarda forestal', trust0: 40, look: 'uniforme verde, hacha al cinturón, barba canosa', fear: 'que el bosque arda con gente dentro', secret: 'tiene licencia de ultraligero y garrafas guardadas en la caseta' },
    ivan: { name: 'Iván, cazador', trust0: 38, look: 'chaqueta de camuflaje, mano vendada con un trapo', fear: 'que lo echen del refugio si se enteran', secret: 'tocó el fragmento la primera noche y se lo calló' },
    lucia: { name: 'Lucía, la farmacéutica', trust0: 45, look: 'gafas, bata, pelo recogido', fear: 'que la farmacia se quede sin nada que repartir', secret: 'guarda antibióticos para quien de verdad los necesite' },
    marta: { name: 'Marta, la del bar', trust0: 55, look: 'moño, delantal, voz de sargento', fear: 'quedarse sola en el bar', secret: 'el generador del bar aún tiene combustible' },
    tomas: { name: 'Tomás, tu vecino', trust0: 50, look: 'chaleco de bolsillos, linterna en la frente', fear: 'que le pase algo a su mujer', secret: 'guarda comida para un mes y una batería de coche' },
    dario: { name: 'Darío, piloto sanitario', trust0: 36, look: 'mono de vuelo, pierna vendada, gafas de sol en la frente', fear: 'despegar y dejar a su hermana en el hospital', secret: 'su hermana está ingresada y no puede moverse' },
  };
  var PLACES = {
    casa: { name: 'Tu casa', known0: true, x: 1, y: 2 },
    calle: { name: 'La calle', known0: true, x: 2, y: 2 },
    farmacia: { name: 'Farmacia de Lucía', known0: true, x: 3, y: 2 },
    bar: { name: 'Bar de Marta', known0: true, x: 4, y: 2 },
    bosque: { name: 'El bosque', known0: true, x: 0, y: 1 },
    crater: { name: 'El cráter acordonado', x: 0, y: 0 },
    hospital: { name: 'Hospital', x: 4, y: 0 },
    tejado: { name: 'Tejado y helipuerto', x: 4, y: 1 },
    colegio: { name: 'Colegio (refugio)', x: 3, y: 1 },
    cerco: { name: 'El cerco militar', x: 1, y: 0 },
  };
  var ITEMS = {
    reloj: { name: 'Reloj de pulsera', desc: 'Sabes la hora exacta. Planificar deja de ser adivinar.' },
    linterna: { name: 'Linterna', desc: 'De noche ves; también te ven. En el bosque, además, delata.' },
    comida: { name: 'Comida enlatada', desc: 'Calma el estómago y, un poco, la cabeza. También negocia y distrae zombis.' },
    sarten: { name: 'Sartén de hierro', desc: 'Hierro macizo. En la mano pesa como una promesa; al golpear, suena a campana.' },
    pistola: { name: 'Pistola', desc: 'Sin balas, un pisapapeles. Con balas, cada tiro lo oye el barrio entero.' },
    balas: { name: 'Balas', desc: 'Sin esto, la pistola es un pisapapeles con gatillo.' },
    tablones: { name: 'Tablones y clavos', desc: 'Barricar una puerta y dormir tranquilo. Una vez.' },
    vendas: { name: 'Vendas', desc: 'Curarte una herida, o convencer a un piloto herido de que puede volar.' },
    radio: { name: 'Radio a pilas', desc: 'Locuciones e interferencias. Cerca del fragmento, la radio grita.' },
    antibioticos: { name: 'Antibióticos', desc: 'Para heridas e infecciones normales. Lo del fragmento no es normal.' },
    guantes: { name: 'Guantes de plomo', desc: 'Para tocar el fragmento sin tocarlo. Imprescindibles para neutralizarlo.' },
    contenedor: { name: 'Contenedor metálico hermético', desc: 'Donde encerrar el fragmento y alejarlo. Pesa como una culpa.' },
    fragmento: { name: 'Fragmento del meteorito', desc: 'Violeta, tibio, con un pulso que no es tuyo. Atrae a los muertos.' },
    datos: { name: 'Datos orbitales de Noa', desc: 'Trayectoria, frecuencia del pulso y cómo apagarlo. La mitad del plan.' },
    combustible: { name: 'Garrafa de combustible', desc: 'Para el helicóptero, o para quemar lo que haya que quemar.' },
    bateria: { name: 'Batería de arranque', desc: 'La pieza que le falta al helicóptero del hospital.' },
    bengalas: { name: 'Bengalas', desc: 'Distraen zombis, señalan al cerco y arden con una alegría sospechosa.' },
    hacha: { name: 'Hacha de Héctor', desc: 'Corta leña, puertas y conversaciones con zombis.' },
    prismaticos: { name: 'Prismáticos', desc: 'Ver el cráter, el cerco y el peligro antes de que te vean a ti.' },
    mapa: { name: 'Mapa del bosque de Héctor', desc: 'Senderos, la caseta y el punto débil del cerco, marcados a lápiz.' },
  };

  var SCENES = {};

  // ================= INICIO / DÍA 0 =================
  SCENES.inicio = {
    title: 'Día 0 — Tu cocina', place: 'casa',
    art: art('descubrimiento', [], 'meteorito', '¡FSSSH… CRAC!', '…repetimos: fue un bólido sin importancia…'),
    text: 'Anoche el cielo se abrió un segundo: un destello violeta, un trueno sin nube y todos los perros del barrio aullando a la vez. Esta mañana la radio de la cocina escupe interferencias entre locución y locución: «…un bólido sin importancia sobre el bosque. No se acerquen a la zona acordonada. Repetimos: sin importancia…». El café se te enfría en la mano. En el grupo del barrio, alguien escribe: «¿Habéis visto el brillo entre los árboles?». Nadie contesta. Luego, tres personas escriben a la vez.',
    options: [
      { id: 'escuchar', label: 'Escuchar la radio hasta que digan algo de verdad', cost: 1, goto: 'calle',
        effects: [['clue', 'interferencias de radio tras el destello'], ['item', 'radio'], ['place', 'calle'],
          ['log', 'info', 'Cada vez que la locución dice «sin importancia», la radio cruje como si algo respirara dentro.']] },
      { id: 'ventana', label: 'Mirar por la ventana: el bosque, a lo lejos', cost: 1, goto: 'calle',
        effects: [['clue', 'brillos violetas entre los árboles'], ['place', 'calle'],
          ['log', 'info', 'Entre los pinos, un brillo violeta que parpadea con ritmo. Los pájaros salen del bosque en silencio, todos en la misma dirección: lejos.']] },
      { id: 'preparar', label: 'Preparar la mochila antes de salir', cost: 1, goto: 'casa',
        effects: [['item', 'reloj'], ['item', 'linterna'], ['log', 'info', 'Reloj, linterna, agua. Manías de persona normal, de momento.']] },
      { id: 'salir', label: 'Salir a la calle como si fuera un día normal', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 3]] },
    ],
  };

  // ================= LUGARES (hub narrativo) =================
  SCENES.casa = {
    title: 'Tu casa', place: 'casa',
    art: function (s) { return art('estancia', s.companion ? [s.companion] : [], 'casa', s.day >= 2 ? '¡TOC… TOC…' : '¡BZZZT!', s.day === 0 ? '…sin importancia, repetimos…' : null); },
    text: function (s) {
      return dia(s, [
        'Tu casa huele a café y a normalidad. La radio murmura locuciones entre interferencias que suenan a respiración. Por la ventana, el bosque se ve igual que siempre, salvo por el helicóptero de la Guardia Civil que da vueltas sobre los pinos y por los pájaros, que hoy no están.',
        'La casa ya no parece un refugio: parece un sitio donde esperar. Fuera suenan sirenas que se cortan. En la puerta, arañazos que ayer no estaban. O sí estaban y no quisiste verlos.',
        'El cerco ha convertido tu casa en una isla. Queda lo que queda en la despensa y el silencio de los vecinos que ya no ponen la tele.',
        'La casa cruje de noche como si respirara. Cada ruido de la escalera es una pregunta. Barricar, descansar o salir. No queda mucho más.',
        'Último día en esta casa, pase lo que pase. Las paredes guardan la forma de una vida que ya no vuelve. Lo que hagas hoy decide cómo sales de aquí.',
      ]);
    },
    options: function (s) {
      var o = [];
      var r = registrar(s, 'casa', ['sarten', 'comida', 'vendas'], 'Registrar la cocina y los cajones');
      if (r) o.push(r);
      if (s.items.includes('comida')) o.push({ id: 'comer', label: 'Comer algo caliente, como una persona', cost: 1, goto: 'casa',
        effects: [['removeItem', 'comida'], ['tired', -18], ['fear', -8], ['log', 'info', 'Comes despacio. El mundo, un rato, casi parece normal.']] });
      if (s.items.includes('tablones') && !s.flags.casaBarricada) o.push({ id: 'barricar', label: 'Barricar la puerta con tablones', cost: 2, goto: 'casa',
        effects: [['removeItem', 'tablones'], ['flag', 'casaBarricada'], ['noise', 'casa', 2], ['fear', -10],
          ['log', 'mech', 'Barricada: dormir aquí será seguro. El martilleo lo ha oído todo el bloque.']] });
      o.push({ id: 'descansar', label: 'Descansar un rato en el sofá', cost: 2, goto: 'casa',
        effects: [['tired', -30], ['fear', -6]] });
      o = o.concat(exits([['calle', 'la calle']]));
      return cap5(o);
    },
  };

  SCENES.calle = {
    title: 'La calle', place: 'calle',
    art: function (s) {
      return art(s.day >= 1 ? 'peligro' : 'npc', s.day >= 1 ? ['zombi1'] : ['tomas'], s.day >= 1 ? 'zombi1' : 'calle',
        s.day === 0 ? '¡BIP BIP!' : s.day >= 3 ? '¡GRRR!' : '¡EH!',
        s.day === 0 ? '¿Has visto lo del bosque? Los animales huyen.' : null);
    },
    text: function (s) {
      return dia(s, [
        'La calle finge normalidad con demasiado esfuerzo. Tomás, tu vecino, riega unas plantas que ya están regadas y mira hacia el bosque. Una fila de ciervos cruza la rotonda en silencio, como un desfile que llega tarde a algo. Nadie les hace fotos. Eso es lo raro: nadie les hace fotos.',
        'La calle ya no finge. Hay una maleta abierta en la acera, un coche con las puertas abiertas y, al fondo, alguien que camina como si le hubieran quitado el manual de instrucciones del cuerpo. Camina hacia el bosque. Todos caminan hacia el bosque.',
        'Barricadas de contenedores, un todoterreno militar a lo lejos y el zumbido constante de un helicóptero que no aterriza. El ejército ha dibujado un círculo alrededor de la ciudad y vosotros estáis dentro del dibujo.',
        'La calle es de quien la cruza rápido y sin hacer ruido. Grupos pequeños, miradas largas, nadie saluda ya. Lo que queda en las tiendas se defiende o se abandona.',
        'Humo en dos direcciones y la horda derivando hacia el bosque, como si algo la llamara. Hoy la calle no es un lugar: es una cuenta atrás con aceras.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 0 && !s.flags.hablasteTomas0) o.push({ id: 'tomas0', label: 'Preguntarle a Tomás qué ha oído', cost: 1, goto: 'calle',
        effects: [['met', 'tomas'], ['flag', 'hablasteTomas0'], ['clue', 'animales que huyen del bosque'],
          ['log', 'narr', '«Cayó algo en el bosque anoche. Lo han acordonado. Y Noa, la del telescopio, dice que lo vio venir desde hace una semana y que nadie le hizo caso.»']] });
      if (s.day >= 1) o.push(combatOpt('calle_noche', 'Cruzar la calle entre los coches (algo se mueve ahí)', 1, {
        enemy: 'Un zombi entre los coches, mirando hacia el bosque', pulses: 7, noisePlace: 'calle', noise: 2,
        actions: acts(s, false), winGoto: 'calle', partialGoto: 'calle', loseGoto: 'casa',
        winEffects: [['fear', -4], ['log', 'narr', 'Lo dejas atrás. Ni te mira: sigue caminando hacia el brillo del bosque, como todos.']],
        partialEffects: [['health', -8], ['fear', 8]],
        loseEffects: [['health', -16, 'Te alcanzó entre los coches.'], ['fear', 14], ['place', 'casa']],
      }));
      if (s.places.calle.noise >= 4 && s.day >= 1) o.push({ id: 'oido_calle', label: 'Algo te ha oído: preparar el encuentro', cost: 1, goto: 'encuentro', effects: [] });
      var r = registrar(s, 'calle', ['tablones', 'bateria', null], 'Registrar el coche abandonado y los contenedores');
      if (s.day >= 1 && r) o.push(r);
      o = o.concat(exits([['farmacia', 'la farmacia'], ['casa', 'tu casa'], ['bosque', 'el bosque', 'Ir hacia el bosque', 2]]));
      return cap5(o);
    },
  };

  // ---- Propiedad social: la farmacia de Lucía ----
  SCENES.farmacia = {
    title: 'Farmacia de Lucía', place: 'farmacia',
    art: function (s) {
      return art('npc', ['lucia'], 'lucia', '¡CLANC!',
        s.day === 0 ? '¿Tú también con lo del meteorito?' : 'No registres mis estanterías, que te veo.');
    },
    text: function (s) {
      if (!s.npcs.lucia.alive) return 'La farmacia está abierta de par en par y vacía de una forma que duele. La persiana, arrancada. Detrás del mostrador, la bata de Lucía doblada con cuidado, como si fuera a volver. Nadie va a volver.';
      return dia(s, [
        'La farmacia huele a alcohol y a cerrado. La radio de Lucía escupe interferencias y ella la apaga de un manotazo. «Desde anoche no hay manera: cada vez que hablan del bólido, cruje.» Ha bajado la persiana hasta la cintura, a una hora en la que nunca la baja. «Y no me registres las estanterías con la mirada, que te conozco.»',
        'Lucía te mira a través del cristal con los ojos de quien no ha dormido. La persiana está a medio bajar y hay una silla atrancando la puerta de atrás. «Los mordidos no paran de caminar hacia el bosque», dice. «Como si les llamaran por su nombre.»',
        'La farmacia se ha convertido en un puesto de socorro sin permiso: vendas, suero, gente sentada en el suelo. Lucía manda con voz baja y manos firmes, y apunta cada caja que sale en una libreta, como si apuntarlo lo hiciera justo.',
        'Quedan cuatro estanterías y Lucía. Lo demás se lo ha llevado la ciudad. «Si vas a por el fragmento ese», dice sin mirarte, «llévate guantes de plomo. Los de radiología del hospital. Y no lo toques con las manos, por lo que más quieras.»',
        'Lucía ha hecho las maletas: una mochila, la libreta y una foto. «Hoy decido si me voy o si me quedo a terminar esto», dice. Te mira. «Depende de lo que traigas tú.»',
      ]);
    },
    options: function (s) {
      var o = [];
      var lucia = s.npcs.lucia;
      if (lucia.alive) {
        // Con la dueña dentro NO hay opción de registrar: primero, lo social.
        if (s.day === 0 && !s.flags.avisasteLucia) o.push({ id: 'avisar_lucia', label: 'Contarle lo que viste anoche en el cielo', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (avisar a Lucía)', npc: 'lucia', base: 45, threshold: 55,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'percepcion', value: 6, label: 'detalles que solo tú viste' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', 20], ['stat', 'ayudaste', 'Lucía'],
              ['log', 'narr', 'Lucía deja de reírse a mitad de risa. «Iván, el cazador, vino esta mañana a por vendas. Tenía la mano quemada y no quiso decir cómo. Del bosque, seguro.»']],
            failEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', -5],
              ['log', 'narr', '«Estás viendo series, cariño.» Cierra la persiana un palmo más. Pero no del todo.']] } });
        if (!s.items.includes('antibioticos') && !s.flags.antibioticosDados) o.push({ id: 'pedir_antibioticos', label: 'Pedirle antibióticos y contarle la verdad', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (antibióticos)', npc: 'lucia', base: 40, threshold: 60,
            bonuses: [{ flag: 'avisasteLucia', value: 20, label: 'la avisaste el día 0' }, { tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'medicina', value: 10, label: 'sabes de qué hablas' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['item', 'antibioticos'], ['flag', 'antibioticosDados'], ['trust', 'lucia', 8],
              ['log', 'narr', 'Te da la caja y, bajando la voz: «Noa, la astrónoma, tiene los datos de la caída. Y Héctor, el guarda, conoce el bosque como su casa. Entre los dos, igual hay plan.»'], ['cure', 'verdad']],
            failEffects: [['trust', 'lucia', -4], ['log', 'narr', '«No puedo darlo todo el primer día. Si mañana sigue esto, hablamos.»']] } });
        if (s.items.includes('comida')) o.push({ id: 'intercambio_lucia', label: 'Ofrecerle comida a cambio de medicinas y refugio', cost: 1, goto: 'farmacia',
          effects: [['removeItem', 'comida'], ['item', 'vendas'], ['trust', 'lucia', 14], ['flag', 'refugioFarmacia'],
            ['log', 'narr', 'Acepta la comida, no tu linterna: «La necesitarás.» Menú degustación del fin del mundo, dice, y se ríe por primera vez en días.']] });
        o.push({ id: 'colarse_farmacia', label: 'Colarte por la puerta trasera mientras habla', cost: 2, goto: 'farmacia_trasera',
          effects: [['noise', 'farmacia', 3], ['trust', 'lucia', -25], ['stat', 'robaste', 'la farmacia de Lucía'], ['flag', 'robasteFarmacia']] });
        if (!s.companion && lucia.trust >= 60 && s.day >= 2) o.push({ id: 'lucia_acompana', label: 'Pedirle que venga contigo: la necesitas', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (que Lucía te acompañe)', npc: 'lucia', base: 45, threshold: 62,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'avisasteLucia', value: 12, label: 'la avisaste' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['companion', 'lucia'], ['log', 'narr', '«Vale. Pero si hay que elegir entre tu plan y una persona, elijo a la persona. Que conste.»']],
            failEffects: [['log', 'narr', '«Mi sitio está aquí, con la libreta.» No es un no para siempre. Es un no de hoy.']] } });
      } else {
        var r = registrar(s, 'farmacia', ['antibioticos', 'vendas', null], 'Registrar la farmacia vacía');
        if (r) o.push(r);
      }
      o = o.concat(exits([['calle', 'la calle'], ['bar', 'el bar de Marta']]));
      return cap5(o);
    },
  };
  SCENES.farmacia_trasera = {
    title: 'Trastienda de la farmacia', place: 'farmacia',
    art: art('peligro', ['zombi2'], 'zombi2', '¡CRAC!', null),
    text: 'La puerta trasera cede con un crujido que suena a disparo en el silencio. Dentro huele a desinfectante y a cerrado. Coges medicinas de la estantería… y un cliente de ayer, sentado en el rincón con la mirada perdida, levanta la cabeza hacia el ruido. Lucía lo tenía escondido. O se le escondió solo.',
    options: function (s) {
      return [
        combatOpt('pelea_trasera', 'Defenderte entre las estanterías', 1, {
          enemy: 'El cliente escondido en la trastienda', pulses: 8, noisePlace: 'farmacia', noise: 3,
          actions: acts(s, false), winGoto: 'farmacia', partialGoto: 'calle', loseGoto: 'calle',
          winEffects: [['item', 'antibioticos'], ['fear', 10]],
          partialEffects: [['item', 'vendas'], ['health', -8], ['fear', 14], ['place', 'calle']],
          loseEffects: [['health', -20, 'Te alcanzó en la trastienda.'], ['fear', 18], ['place', 'calle']],
        }),
        { id: 'esconderse_trasera', label: 'Esconderte tras las estanterías y aguantar la respiración', cost: 1, goto: 'farmacia',
          check: { label: 'Sigilo (trastienda)', base: 42, threshold: 56,
            bonuses: [{ tag: 'percepcion', value: 14, label: 'oído fino' }, { tag: 'calma', value: 10, label: 'sangre fría' }],
            successGoto: 'farmacia', failGoto: 'calle',
            successEffects: [['item', 'antibioticos'], ['fear', 10], ['log', 'narr', 'Golpea una estantería, se distrae con el ruido y tú sales con las medicinas y el corazón en la garganta.']],
            failEffects: [['health', -12, 'Te encontró entre las estanterías.'], ['fear', 16], ['place', 'calle']] } },
        { id: 'huir_trasera', label: 'Soltarlo todo y salir corriendo', cost: 1, goto: 'calle',
          effects: [['fear', 12], ['noise', 'farmacia', 2], ['place', 'calle'],
            ['log', 'narr', 'Lucía te ve salir. No dice nada. Su cara lo dice todo y lo apunta en la libreta.']] },
      ];
    },
  };

  SCENES.bar = {
    title: 'Bar de Marta', place: 'bar',
    art: function (s) { return art('npc', ['marta'], 'marta', '¡CLIN!', s.day === 0 ? '¿Café o rumores? Hoy hay de los dos.' : 'Aquí se duerme por turnos. Y se calla por turnos.'); },
    text: function (s) {
      return dia(s, [
        'El bar de Marta huele a café y a lejía. En la tele, un tertuliano explica que el bólido era «un fenómeno precioso y sin importancia» con una convicción sospechosa; la imagen se llena de interferencias cada vez que enseñan el bosque. Marta te sirve sin preguntar: «¿Café o rumores? Hoy hay de los dos y los rumores salen más caros.»',
        'El bar es ahora un refugio con normas escritas en la pizarra del menú: «1. Nadie entra mordido. 2. El agua se apunta. 3. Si lloras, en la cocina.» Marta manda. El generador zumba en el patio y ella lo vigila como a un hijo.',
        'Quedan doce personas y una nevera que zumba a ratos. Marta reparte sopa y turnos de guardia. «El ejército dice que es cuarentena», comenta. «Yo digo que nos han encerrado con lo que cayó del cielo y han tirado la llave fuera.»',
        'El bar huele a humanidad encerrada. Dos grupos discuten si el ejército vendrá a rescatar o a limpiar. Marta golpea la barra con una cuchara: «Aquí se discute cenando. El que quiera gritar, a la calle, que allí ya gritan otros.»',
        'Última noche de bar abierto, dice Marta, y cuelga el cartel de cerrado al revés, para que se lea desde dentro. «Mañana cada uno a su final. Hoy, sopa.»',
      ]);
    },
    options: function (s) {
      var o = [];
      if (!s.flags.hablasteMarta) o.push({ id: 'marta_rumores', label: 'Pedirle a Marta los rumores de verdad', cost: 1, goto: 'bar',
        effects: [['met', 'marta'], ['flag', 'hablasteMarta'], ['clue', 'Iván tocó algo en el bosque'],
          ['log', 'narr', s.day === 0 ? '«Iván, el cazador, entró anoche en el bosque acordonado. Hoy no ha venido a por el café. Iván no perdona un café ni con fiebre.»' : 'Marta te enseña la pizarra de turnos: «Si buscas salida, el helicóptero del hospital sigue en el tejado. Le falta de todo menos ganas.»']] });
      if (s.day >= 1 && !s.items.includes('combustible') && !s.flags.heliCombustible && !s.flags.combustibleBar) o.push({ id: 'pedir_combustible_bar', label: 'Pedirle combustible del generador para el helicóptero', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (combustible de Marta)', npc: 'marta', base: 42, threshold: 60,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 16, label: 'ayudaste en el refugio' }, { item: 'comida', value: 8, label: 'le ofreces comida' }],
            successGoto: 'bar', failGoto: 'bar',
            successEffects: [['item', 'combustible'], ['flag', 'combustibleBar'], ['trust', 'marta', 8],
              ['log', 'narr', '«Una garrafa. Y si despegas, pasa por encima del bar y saluda, que quiero verlo.»']],
            failEffects: [['log', 'narr', '«Sin generador no hay luz, y sin luz este refugio se cae. Ayúdame primero y hablamos.»']] } });
      if (s.day >= 1 && !s.flags.ayudasteBar) o.push({ id: 'ayudar_bar', label: 'Ayudar en el refugio: turnos, agua, calma', cost: 2, goto: 'bar',
        effects: [['flag', 'ayudasteBar'], ['trust', 'marta', 18], ['stat', 'ayudaste', 'el refugio del bar'], ['tired', 8], ['fear', -8],
          ['log', 'narr', 'Dos horas de fregar, apuntar y decir «tranquila» a gente que no lo está. Marta lo apunta todo. También eso.']] });
      if (s.day >= 1 && !s.companion && s.npcs.marta.trust >= 62) o.push({ id: 'marta_acompana', label: 'Pedirle a Marta que venga contigo', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (que Marta te acompañe)', npc: 'marta', base: 48, threshold: 62,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 12, label: 'ayudaste en el bar' }],
          successGoto: 'bar', failGoto: 'bar',
          successEffects: [['companion', 'marta'], ['log', 'narr', '«Vale. Pero la cuchara me la llevo, que impone respeto.»']],
          failEffects: [['log', 'narr', '«¿Y quién da de cenar a esta gente? No, cariño. Todavía no.»']] } });
      if (!s.npcs.marta.alive) {
        var r = registrar(s, 'bar', ['comida', 'comida', null], 'Registrar la despensa del bar vacío');
        if (r) o.push(r);
      }
      o.push({ id: 'sopa_bar', label: 'Sentarte a tomar sopa y escuchar el refugio', cost: 1, goto: 'bar',
        effects: [['tired', -10], ['fear', -6], ['log', 'info', 'Sopa caliente y rumores a media voz. El bar, un rato, casi parece el de antes.']] });
      o = o.concat(exits([['calle', 'la calle'], ['colegio', 'el colegio']]));
      return cap5(o);
    },
  };

  // ================= BOSQUE / CRÁTER =================
  SCENES.bosque = {
    title: 'El bosque', place: 'bosque',
    art: function (s) {
      if (s.day >= 1 && s.flags.ivanOculto && !s.flags.ivanResuelto) return art('peligro', ['zombi2'], 'bosque', '¡GRRR…!', 'No me echéis. Por favor.');
      return art(s.day >= 2 ? 'peligro' : 'npc', s.day >= 2 ? ['zombi1'] : ['noa', 'hector'], s.day >= 2 ? 'zombi1' : 'bosque',
        s.day === 0 ? '¡FSSSH!' : '¡CRAC!', s.day === 0 ? '¡Lo vi caer! ¡Estaba aquí!' : null);
    },
    text: function (s) {
      return dia(s, [
        'El bosque está demasiado callado: ni pájaros, ni insectos, solo un brillo violeta entre los pinos que parpadea con ritmo de corazón. Los animales han huido en silencio y han dejado huellas que van todas en la misma dirección. Junto al sendero, Noa, con su gorro de lana amarillo, monta un telescopio apuntando al suelo, que es una forma de decir que ya no mira al cielo. Héctor, el guarda, discute con dos agentes junto a la cinta del acordonamiento.',
        'El acordonamiento está roto y los agentes ya no están. El brillo entre los árboles late más fuerte y la radio, si la llevas, cruje al ritmo del pulso. Entre los pinos se mueven siluetas que caminan hacia el cráter sin prisa y sin miedo, que es peor.',
        'El bosque es ahora una procesión: los muertos derivan hacia el cráter siguiendo el pulso del fragmento, y los vivos aprenden a no cruzarse. Huele a resina, a tierra quemada y a algo eléctrico.',
        'Cada vez hay más siluetas entre los pinos y todas miran en la misma dirección. El pulso violeta se nota en los dientes. Héctor dice que el bosque «respira hacia el cráter», y nadie se ríe.',
        'Último día de bosque. La horda se concentra alrededor del cráter como fieles alrededor de una hoguera. Lo que haya que hacer con el fragmento, hoy o nunca.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.npcs.noa.alive && !s.cure.cientifica && s.day <= 2) o.push({ id: 'hablar_noa', label: 'Hablar con Noa, la del gorro amarillo', cost: 1, goto: 'noa_escena', effects: [['met', 'noa']] });
      if (s.npcs.hector.alive && !s.flags.hablasteHector) o.push({ id: 'hablar_hector', label: 'Hablar con Héctor, el guarda forestal', cost: 1, goto: 'bosque',
        effects: [['met', 'hector'], ['flag', 'hablasteHector'], ['clue', 'el cráter está acordonado y Héctor conoce los senderos'],
          ['log', 'narr', '«Treinta años cuidando este bosque y viene una piedra del cielo a joderlo todo.» Te enseña la cinta rota. «Si hay que entrar, se entra por el sendero del arroyo. Y con guantes. Iván entró a pelo y mira cómo volvió.»']] });
      if (!s.flags.ivanResuelto && s.day <= 2) o.push({ id: 'buscar_ivan', label: 'Buscar a Iván, el cazador que entró anoche', cost: 1, goto: 'ivan_escena', effects: [['met', 'ivan']] });
      if (s.flags.ivanOculto && !s.flags.ivanResuelto && s.day >= 2) o.push({ id: 'ivan_crisis', label: 'Ir a la caseta: Iván lleva horas sin contestar', cost: 1, goto: 'ivan_escena', effects: [] });
      if (s.day >= 1) o.push(combatOpt('pelea_bosque', 'Cruzar el sendero entre los pinos', 1, {
        enemy: 'Un zombi entre los pinos, siguiendo el pulso', pulses: 8, noisePlace: 'bosque', noise: 2,
        actions: acts(s, false), winGoto: 'bosque', partialGoto: 'bosque', loseGoto: 'calle',
        winEffects: [['fear', -4]], partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'Te alcanzó entre los pinos.'], ['fear', 16], ['place', 'calle']],
      }));
      o.push({ id: 'caseta_ir', label: 'Ir a la caseta de Héctor', cost: 1, goto: 'caseta_hector', effects: [] });
      o = o.concat(exits([['calle', 'la calle', 'Volver a la calle', 2], ['crater', 'el cráter']]));
      return cap5(o);
    },
  };

  SCENES.noa_escena = {
    title: 'Noa y el telescopio', place: 'bosque',
    art: art('npc', ['noa'], 'noa', null, 'Lo avisé. Nadie hizo caso. Ahora a trabajar.'),
    text: function (s) {
      return 'Noa tiene el gorro de lana amarillo, las ojeras de una semana y la rabia de quien avisó y no fue escuchada. «Calculé la trayectoria hace seis días. Llamé a Protección Civil, a la radio y al ayuntamiento. Me dijeron que era un bólido precioso.» Señala el brillo entre los pinos. «El fragmento emite un pulso. Los muertos lo siguen como las polillas la luz, y tocarlo… pregúntale a Iván. Pero un pulso se puede apagar: con mis datos, guantes de plomo y un contenedor hermético, se neutraliza o se aleja de aquí.»' +
        (s.cure.cuaderno ? ' «Ya tienes mis datos. Ahora falta que alguien se atreva.»' : ' «Yo pongo los datos y la cabeza. Tú pones las manos.»');
    },
    options: function (s) {
      var o = [
        { id: 'comprometer_noa', label: 'Comprometerte: tú traes el equipo y la cubres', cost: 1, goto: 'bosque',
          check: { label: 'Persuasión (que Noa se comprometa)', npc: 'noa', base: 44, threshold: 58,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'percepcion', value: 10, label: 'viste el destello y la crees' }, { item: 'guantes', value: 14, label: 'ya traes guantes de plomo' }, { flag: 'ivanProtegido', value: 10, label: 'protegiste a Iván' }],
            successGoto: 'bosque', failGoto: 'bosque',
            successEffects: [['cure', 'cientifica'], ['cure', 'verdad'], ['cure', 'cuaderno'], ['item', 'datos'], ['trust', 'noa', 18], ['stat', 'promesas', 'cubrir a Noa'],
              ['log', 'narr', 'Te pasa sus datos orbitales en una libreta manchada de café. «Si me pasa algo, Héctor puede hacerlo con esto y su mapa. Peor, pero puede. Que nadie dependa de una sola persona: ni siquiera yo.»']],
            failEffects: [['trust', 'noa', -5], ['log', 'narr', '«No me fío de los héroes de un día. Trae guantes de plomo y hablamos.» Todavía puede salir bien, pero cada vez costará más.']] } },
        { id: 'pedir_datos_noa', label: 'Pedirle solo los datos, sin comprometerla', cost: 1, goto: 'bosque',
          check: { label: 'Persuasión (datos de Noa)', npc: 'noa', base: 42, threshold: 56,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'comida', value: 8, label: 'le ofreces comida' }],
            successGoto: 'bosque', failGoto: 'bosque',
            successEffects: [['cure', 'cuaderno'], ['cure', 'verdad'], ['item', 'datos'], ['trust', 'noa', 10],
              ['log', 'narr', '«Toma. Trayectoria, frecuencia y cómo apagar el pulso. Si lo haces sin mí, hazlo bien.»']],
            failEffects: [['log', 'narr', '«Mis datos sin mí son un mapa sin norte. Vuelve cuando quieras hacer esto en serio.»']] } },
      ];
      if (!s.companion && s.npcs.noa.trust >= 55) o.push({ id: 'noa_acompana', label: 'Pedirle que venga contigo', cost: 1, goto: 'bosque',
        check: { label: 'Persuasión (que Noa te acompañe)', npc: 'noa', base: 46, threshold: 60,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ivanProtegido', value: 10, label: 'protegiste a Iván' }],
          successGoto: 'bosque', failGoto: 'bosque',
          successEffects: [['companion', 'noa'], ['log', 'narr', 'Se cuelga el telescopio como un fusil. «Vale. Pero el gorro no me lo quito ni para morir.»']],
          failEffects: [['log', 'narr', '«Mi sitio es este sendero, midiendo el pulso. Todavía.»']] } });
      o.push({ id: 'dejar_noa', label: 'Alejarte: esto te queda grande', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 5],
          ['log', 'narr', 'Su gorro amarillo se queda entre los pinos. La piedra sigue latiendo sin que nadie la escuche.']] });
      return cap5(o);
    },
  };

  SCENES.ivan_escena = {
    title: 'Iván, el cazador', place: 'bosque',
    art: function (s) {
      var crisis = s.flags.ivanOculto && s.day >= 2 && !s.flags.ivanResuelto;
      return art(crisis ? 'peligro' : 'npc', crisis ? ['zombi2'] : [], crisis ? 'zombi2' : 'bosque',
        crisis ? '¡GRRR…!' : null, crisis ? null : 'Solo lo toqué un segundo. Un segundo.');
    },
    text: function (s) {
      if (s.flags.ivanOculto && s.day >= 2 && !s.flags.ivanResuelto) return 'La caseta huele a fiebre y a encierro. Iván está sentado contra la pared, con la mano vendada negra hasta el codo y los ojos que ya no enfocan. «No me echéis», susurra, y luego hace un sonido que no es una palabra. El pulso del fragmento, a lo lejos, late al ritmo de su respiración.';
      return 'Iván está sentado en un tocón, con la chaqueta de camuflaje abierta y la mano derecha envuelta en un trapo que supura luz violeta por los bordes. «Entré anoche, antes del cordón. Era precioso, ¿sabes? Tibio. Lo toqué un segundo.» Se ríe sin ganas. «Un segundo. Y ahora oigo un pulso en la cabeza y los perros me ladran como a un extraño. No se lo digas a nadie. En el refugio me echarían a la calle.»';
    },
    options: function (s) {
      if (s.flags.ivanOculto && s.day >= 2 && !s.flags.ivanResuelto) {
        return [
          { id: 'despedir_ivan', label: 'Quedarte con él hasta el final y encerrarlo bien', cost: 2, goto: 'bosque',
            effects: [['flag', 'ivanResuelto'], ['npcInfected', 'ivan', true], ['stat', 'ayudaste', 'Iván hasta el final'], ['fear', 12], ['cure', 'verdad'],
              ['log', 'narr', 'Le hablas de caza y de su perro hasta que deja de contestar. Luego cierras la caseta con tablones y con respeto. Antes de irse, te dijo dónde exactamente está el fragmento: acceso al cráter asegurado.'], ['cure', 'muestra']] },
          combatOpt('pelea_ivan', 'Defenderte cuando se levanta', 1, {
            enemy: 'Iván, ya no Iván', pulses: 8, noisePlace: 'bosque', noise: 3,
            actions: acts(s, false), winGoto: 'bosque', partialGoto: 'bosque', loseGoto: 'calle',
            winEffects: [['flag', 'ivanResuelto'], ['fear', 14], ['log', 'narr', 'Era un cazador. Ahora es un silencio en el bosque.']],
            partialEffects: [['flag', 'ivanResuelto'], ['health', -10], ['fear', 16]],
            loseEffects: [['health', -20, 'Iván te alcanzó en la caseta.'], ['fear', 18], ['place', 'calle']],
          }),
          { id: 'huir_ivan', label: 'Salir y cerrar la puerta tras de ti', cost: 1, goto: 'bosque',
            effects: [['flag', 'ivanResuelto'], ['flag', 'dejasteIvan'], ['fear', 14],
              ['log', 'narr', 'La puerta se cierra. Dentro, algo golpea una vez, dos veces, y luego sigue el pulso.']] },
        ];
      }
      var o = [
        { id: 'proteger_ivan', label: 'Protegerlo: esconderlo en la caseta y guardar su secreto', cost: 2, goto: 'bosque',
          effects: [['flag', 'ivanOculto'], ['flag', 'ivanProtegido'], ['trust', 'ivan', 25], ['trust', 'noa', 8], ['stat', 'ayudaste', 'Iván, ocultándolo'], ['cure', 'verdad'],
            ['log', 'narr', '«Gracias. Si me convierto, no me dejéis salir, ¿vale? Y escucha: el fragmento está en el centro del cráter, junto al pino partido. Se llega por el arroyo.»'], ['cure', 'muestra']] },
        { id: 'llevar_ivan_farmacia', label: 'Llevarlo a la farmacia de Lucía, pese a todo', cost: 2, goto: 'farmacia',
          check: { label: 'Persuasión (que Iván acepte ir a la farmacia)', npc: 'ivan', base: 40, threshold: 58,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'medicina', value: 12, label: 'sabes curar esa mano' }],
            successGoto: 'farmacia', failGoto: 'bosque',
            successEffects: [['flag', 'ivanResuelto'], ['trust', 'ivan', 15], ['trust', 'lucia', 10], ['place', 'farmacia'], ['cure', 'verdad'],
              ['log', 'narr', 'Lucía le mira la mano y no grita, que ya es mucho. «Esto no es una quemadura. Esto es una cuenta atrás.»']],
            failEffects: [['trust', 'ivan', -10], ['log', 'narr', '«¡Ni hablar! Me encierran o me echan.» Se pierde entre los pinos, agarrándose la mano.']] } },
        { id: 'delatar_ivan', label: 'Contarlo en el refugio: es un peligro para todos', cost: 1, goto: 'colegio',
          effects: [['flag', 'ivanResuelto'], ['flag', 'delatasteIvan'], ['trust', 'ivan', -30], ['place', 'colegio'], ['fear', 6],
            ['log', 'narr', 'En el colegio se hace un silencio feo. Alguien dice «hay que echarlo» y nadie dice lo contrario. Iván desaparece del bosque esa noche.']] },
        { id: 'dejar_ivan', label: 'Dejarlo a su suerte y seguir tu camino', cost: 1, goto: 'bosque',
          effects: [['fear', 6], ['log', 'narr', 'Iván se queda en el tocón, escuchando un pulso que solo oye él. De momento.']] },
      ];
      return o;
    },
  };

  // ---- Propiedad social: la caseta de Héctor ----
  SCENES.caseta_hector = {
    title: 'Caseta de Héctor', place: 'bosque',
    art: function (s) { return art('npc', ['hector'], 'hector', '¡TOC TOC!', s.npcs.hector.trust >= 60 ? 'Pasa. Cierra, que entra el bosque.' : '¿Quién anda ahí? ¡Identifícate!'); },
    text: function (s) {
      if (!s.npcs.hector.alive) return 'La caseta de Héctor está abierta y vacía. Su uniforme verde cuelga de un clavo y el hacha sigue junto a la puerta, como esperando una mano que ya no vuelve. En la pared, el mapa del bosque con el cráter marcado en rojo.';
      return 'La caseta huele a resina, a café de termo y a orden. Héctor abre una rendija con la cadena puesta y el hacha en la otra mano, sin amenazar, solo por costumbre. Dentro se ven garrafas, herramientas y un mapa del bosque clavado en la pared. «Habla. Y no registres mis estanterías con la mirada, que eso también se nota.»';
    },
    options: function (s) {
      var o = [];
      if (!s.npcs.hector.alive) {
        var r = registrar(s, 'bosque', ['combustible', 'hacha', null], 'Registrar la caseta vacía');
        // La caseta comparte lugar con el bosque; el registro vuelve a la caseta.
        if (r) { r.goto = 'caseta_hector'; o.push(r); }
        o.push({ id: 'mapa_caseta', label: 'Coger el mapa del bosque de la pared', cost: 1, goto: 'caseta_hector',
          if: function (st) { return !st.items.includes('mapa'); },
          effects: [['item', 'mapa'], ['cure', 'alternativa'], ['log', 'mech', 'Vía alternativa: el mapa de Héctor marca el sendero al cráter y el punto débil del cerco.']] });
        o.push({ id: 'descansar_caseta', label: 'Descansar un rato en la caseta', cost: 2, goto: 'caseta_hector',
          effects: [['tired', -25], ['fear', -6]] });
        o.push({ id: 'salir_caseta_muerta', label: 'Volver al bosque', cost: 1, goto: 'bosque', effects: [] });
        return cap5(o);
      }
      // Con el dueño dentro NO hay opción de registrar: pedir, negociar, forzar.
      o.push({ id: 'pedir_hector', label: 'Pedirle ayuda: senderos, equipo y el cráter', cost: 1, goto: 'caseta_hector',
        check: { label: 'Persuasión (que Héctor ayude)', npc: 'hector', base: 42, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'hablasteHector', value: 10, label: 'hablasteis en el sendero' }, { item: 'datos', value: 14, label: 'traes los datos de Noa' }, { flag: 'ivanProtegido', value: 8, label: 'protegiste a Iván' }],
          successGoto: 'caseta_hector', failGoto: 'caseta_hector',
          successEffects: [['met', 'hector'], ['cure', 'alternativa'], ['cure', 'verdad'], ['item', 'mapa'], ['item', 'prismaticos'], ['trust', 'hector', 16], ['stat', 'ayudaste', 'Héctor con el bosque'],
            ['log', 'narr', '«Vale. Con los datos de Noa, mi mapa y equipo de verdad, apagamos esa piedra o la alejamos de mi bosque. Y si Noa cae, lo hago yo contigo. Que conste.»']],
          failEffects: [['met', 'hector'], ['trust', 'hector', -4], ['log', 'narr', '«Sin datos de Noa no entro en ese cráter ni loco. Tráeme su plan y hablamos.»']] } });
      if (!s.items.includes('combustible') && !s.flags.heliCombustible) o.push({ id: 'negociar_combustible', label: 'Negociar una garrafa de combustible', cost: 1, goto: 'caseta_hector',
        check: { label: 'Persuasión (combustible de Héctor)', npc: 'hector', base: 40, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'comida', value: 10, label: 'le ofreces comida' }, { flag: 'ayudasteBar', value: 6, label: 'el barrio habla bien de ti' }],
          successGoto: 'caseta_hector', failGoto: 'caseta_hector',
          successEffects: [['item', 'combustible'], ['trust', 'hector', 8], ['log', 'narr', '«Una garrafa. Y si despegas en ese helicóptero, no me dejes el bosque ardiendo.»']],
          failEffects: [['log', 'narr', '«Ese combustible es para la motosierra y el generador. Sin él, el bosque se queda a oscuras.»']] } });
      if (!s.companion && s.npcs.hector.trust >= 58 && s.day >= 1) o.push({ id: 'hector_acompana', label: 'Pedirle que venga contigo', cost: 1, goto: 'caseta_hector',
        check: { label: 'Persuasión (que Héctor te acompañe)', npc: 'hector', base: 46, threshold: 60,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ivanProtegido', value: 10, label: 'protegiste a Iván' }],
          successGoto: 'caseta_hector', failGoto: 'caseta_hector',
          successEffects: [['companion', 'hector'], ['item', 'hacha'], ['log', 'narr', 'Se cuelga el hacha al cinturón. «Vamos. Y si hay que volar, yo tengo licencia de ultraligero. No es lo mismo, pero es algo.»']],
          failEffects: [['log', 'narr', '«Mi sitio es este bosque. Todavía.»']] } });
      o.push({ id: 'forzar_caseta', label: 'Forzar la caseta cuando no mire (hay prisa)', cost: 2, goto: 'caseta_hector',
        effects: [['noise', 'bosque', 4], ['trust', 'hector', -35], ['stat', 'robaste', 'la caseta de Héctor'], ['flag', 'forzasteCaseta'], ['item', 'combustible'], ['fear', 6],
          ['log', 'danger', 'La cerradura cede y Héctor te recibe con el hacha en alto. No la baja. «Sal de mi caseta.» Te llevas una garrafa y su enemistad, que pesa más.']] });
      o.push({ id: 'salir_caseta', label: 'Despedirte y volver al bosque', cost: 1, goto: 'bosque', effects: [] });
      return cap5(o);
    },
  };

  SCENES.crater = {
    title: 'El cráter', place: 'crater',
    art: function (s) {
      return art(s.day >= 2 ? 'peligro' : 'descubrimiento', s.day >= 2 ? ['zombi1', 'zombi2'] : [], 'meteorito',
        '¡PUM… PUM… PUM…!', s.day === 0 ? '¡Alto! Zona acordonada.' : null);
    },
    text: function (s) {
      return dia(s, [
        'El cráter es un cuenco de tierra quemada entre pinos partidos, acordonado con cinta y dos agentes que fingen no tener miedo. En el centro, junto a un pino partido en dos, algo violeta late bajo la ceniza con ritmo de corazón dormido. La radio cruje. Los agentes también, aunque disimulan peor.',
        'El cordón está roto y los agentes se han ido. El fragmento late a la vista, violeta y tibio, y las siluetas que derivan hacia él se detienen a unos metros, como fieles que no se atreven a tocar el altar. Todavía.',
        'El cráter huele a ozono y a tierra mojada. El pulso se nota en los dientes y en la suela de las botas. Alrededor, los muertos forman un círculo imperfecto que se cierra un poco cada día.',
        'El círculo de muertos alrededor del fragmento ya es casi completo. El pulso acelera al anochecer, como si la piedra soñara más fuerte. Noa dice que si no se apaga antes del día 5, la horda entera dormirá aquí. Y luego despertará.',
        'Último día en el cráter. La horda rodea el fragmento y el pulso marca el ritmo de todo lo que se mueve en la ciudad. Neutralizarlo, alejarlo o salir volando: hoy se decide.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (listo(s) && !s.cure.sintetizada) o.push({ id: 'neutralizar', label: 'Neutralizar el fragmento con Noa o Héctor cubriéndote', cost: 2, goto: 'sintesis',
        effects: [['flag', 'sintesisEnMarcha']] });
      if (!s.cure.muestra) o.push({ id: 'localizar_fragmento', label: s.day === 0 ? 'Colarte tras el cordón y localizar el fragmento' : 'Acercarte y localizar el fragmento exacto', cost: 2, goto: 'crater',
        check: { label: 'Sigilo (acceso al cráter)', base: 42, threshold: 56,
          bonuses: [{ tag: 'percepcion', value: 12, label: 'oído fino' }, { item: 'mapa', value: 16, label: 'mapa de Héctor' }, { item: 'prismaticos', value: 8, label: 'prismáticos' }, { flag: 'ivanProtegido', value: 14, label: 'Iván te dijo dónde está' }],
          successGoto: 'crater', failGoto: 'bosque',
          successEffects: [['cure', 'muestra'], ['cure', 'verdad'], ['clue', 'el fragmento late y atrae a los muertos'], ['fear', 8],
            ['log', 'narr', 'Ahí está: violeta, tibio, del tamaño de un melón, junto al pino partido. Acceso al cráter y fragmento localizado. Ahora falta apagarlo sin tocarlo a pelo.']],
          failEffects: [['fear', 12], ['noise', 'crater', 3], ['place', 'bosque'],
            ['log', 'danger', 'Un agente, o algo que fue un agente, te obliga a retroceder entre los pinos.']] } });
      if (s.items.includes('guantes') && s.items.includes('contenedor') && !s.cure.laboratorio) o.push({ id: 'preparar_equipo', label: 'Preparar el equipo: guantes de plomo y contenedor hermético', cost: 1, goto: 'crater',
        effects: [['cure', 'laboratorio'], ['log', 'mech', 'Equipo de neutralización listo: guantes de plomo, contenedor hermético y un plan. Solo falta hacerlo.']] });
      if (s.day >= 1) o.push(combatOpt('pelea_crater', 'Defenderte junto al pino partido', 1, {
        enemy: 'Zombis que guardan el fragmento sin saberlo', pulses: 9, noisePlace: 'crater', noise: 3,
        actions: acts(s, true), winGoto: 'crater', partialGoto: 'bosque', loseGoto: 'bosque',
        winEffects: [['fear', -4], ['cure', 'muestra']],
        partialEffects: [['health', -10], ['fear', 12], ['place', 'bosque']],
        loseEffects: [['health', -20, 'Te alcanzaron junto al cráter.'], ['fear', 18], ['place', 'bosque']],
      }));
      o.push({ id: 'observar_fragmento', label: 'Observar el pulso del fragmento y tomar notas', cost: 1, goto: 'crater',
        effects: [['clue', 'el pulso acelera al anochecer'], ['fear', 4],
          ['log', 'info', 'El pulso marca un ritmo casi humano. Casi. Tomar notas ayuda a no salir corriendo.']] });
      var r = registrar(s, 'crater', ['bengalas', 'vendas', null], 'Registrar el puesto de control abandonado');
      if (r) o.push(r);
      o = o.concat(exits([['bosque', 'el bosque'], ['cerco', 'el cerco militar', 'Ir hacia el cerco militar', 2]]));
      return cap5(o);
    },
  };

  // ================= HOSPITAL / TEJADO (HELICÓPTERO) =================
  SCENES.hospital = {
    title: 'Hospital', place: 'hospital',
    art: function (s) { return art(s.day >= 2 ? 'peligro' : 'npc', s.day >= 2 ? ['zombi1'] : ['dario'], s.day >= 2 ? 'zombi1' : 'hospital', '¡PIIIP… PIIIP…', s.day >= 1 ? 'El helicóptero sigue en el tejado. Yo, de momento, también.' : null); },
    text: function (s) {
      return dia(s, [
        'Urgencias huele a desinfectante y a espera. Los monitores hacen interferencias al ritmo de un pulso que nadie quiere comentar. Un celador repite que es «una intoxicación por humo del bosque» sin mirar a nadie. En la sala de espera, un hombre con la mano vendada duerme con la boca abierta y la piel gris.',
        'El hospital es un barco que se hunde con buena megafonía: «Mantengan la calma» en bucle sobre camillas en el pasillo. Darío, el piloto sanitario, cojea con la pierna vendada y mira el tejado como quien mira una puerta cerrada. «El helicóptero está bien. Le falta combustible, batería y un piloto que se atreva. Yo soy lo tercero, si me convencéis.»',
        'Quedan dos plantas con luz y una con generador. En radiología hay guantes de plomo que nadie usa ya. En el tejado, el helicóptero sanitario espera con las palas quietas, como un insecto dormido.',
        'El hospital ya es un refugio con camas. Los heridos de verdad conviven con los que fingen estarlo para no salir. La hermana de Darío duerme en la planta dos, y él no despega sin ella ni en broma, dice. Habrá que hablar en serio.',
        'Último día de hospital. Quien puede andar, se va. Quien no, se queda con quien se quede. El helicóptero del tejado es la última puerta con hélices.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.npcs.dario.alive && s.day >= 1 && !s.flags.heliPiloto) o.push({ id: 'convencer_dario', label: 'Convencer a Darío de que pilote la huida', cost: 1, goto: 'hospital',
        check: { label: 'Persuasión (que Darío pilote)', npc: 'dario', base: 40, threshold: 60,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'vendas', value: 10, label: 'le curas la pierna' }, { item: 'antibioticos', value: 10, label: 'antibióticos para su hermana' }, { flag: 'heliCombustible', value: 10, label: 'el combustible ya está puesto' }, { flag: 'heliBateria', value: 10, label: 'la batería ya está puesta' }],
          successGoto: 'hospital', failGoto: 'hospital',
          successEffects: [['met', 'dario'], ['flag', 'heliPiloto', 'dario'], ['trust', 'dario', 18], ['stat', 'promesas', 'sacar a Darío y a su hermana'],
            ['log', 'narr', '«Vale. Si el helicóptero arranca, despegamos. Mi hermana va en camilla y tú me ayudas a subirla. Trato.» Piloto conseguido.']],
          failEffects: [['met', 'dario'], ['trust', 'dario', -4],
            ['log', 'narr', '«¿Y mi hermana? ¿La dejo aquí?» Niega con la cabeza. Si Darío no puede, Héctor tiene licencia de ultraligero: más peligroso, pero posible.']] } });
      if (!s.flags.heliPiloto && (!s.npcs.dario.alive || s.day >= 3)) o.push({ id: 'hector_piloto', label: 'Pedir a Héctor que pilote: licencia de ultraligero', cost: 2, goto: 'hospital',
        check: { label: 'Persuasión (que Héctor pilote)', npc: 'hector', base: 44, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'hablasteHector', value: 10, label: 'hablasteis en el sendero' }, { item: 'mapa', value: 8, label: 'llevas su mapa' }],
          successGoto: 'hospital', failGoto: 'hospital',
          successEffects: [['flag', 'heliPiloto', 'hector'], ['trust', 'hector', 12],
            ['log', 'narr', 'Héctor mira el helicóptero como a un caballo ajeno. «Un ultraligero no es esto. Pero volar es volar, y el bosque no me va a perdonar si no lo intento.» Piloto alternativo conseguido.']],
          failEffects: [['log', 'narr', '«Eso no es un ultraligero, es una lavadora con hélices.» Aún no. Insiste con el helicóptero listo o con Darío.']] } });
      if (!s.items.includes('guantes')) o.push({ id: 'guantes_radiologia', label: 'Coger los guantes de plomo de radiología', cost: 2, goto: 'hospital',
        effects: [['item', 'guantes'], ['noise', 'hospital', 1],
          ['log', 'narr', 'Guantes de plomo, pesados y fríos. Con esto se puede tocar el fragmento sin tocarlo.']] });
      if (s.day >= 1) o.push(combatOpt('pelea_hospital', 'Cruzar urgencias entre camillas', 1, {
        enemy: 'Un paciente que ya no es paciente', pulses: 8, noisePlace: 'hospital', noise: 3,
        actions: acts(s, false), winGoto: 'hospital', partialGoto: 'hospital', loseGoto: 'calle',
        winEffects: [['fear', -4]],
        partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'Te alcanzó entre las camillas.'], ['fear', 16], ['place', 'calle'],
          ['log', 'danger', 'Sales a la calle. Detrás, Darío grita que cierres la puerta, y la cierras.']],
      }));
      var r = registrar(s, 'hospital', ['vendas', 'bateria', null], 'Registrar urgencias y almacenes');
      if (r) o.push(r);
      o.push({ id: 'tejado_ir', label: 'Subir al tejado y el helipuerto', cost: 1, move: true, goto: 'tejado', effects: [['place', 'tejado']] });
      o = o.concat(exits([['colegio', 'el colegio', 'Ir al colegio', 2]]));
      return cap5(o);
    },
  };

  SCENES.tejado = {
    title: 'Tejado y helipuerto', place: 'tejado',
    art: function (s) { return art(heliListo(s) ? 'descubrimiento' : 'estancia', s.flags.heliPiloto === 'hector' ? ['hector'] : ['dario'], 'helicoptero', heliListo(s) ? '¡TAC TAC TAC!' : '¡FIIUUU!', heliListo(s) ? '¡Ahora o nunca!' : 'Le falta de todo menos ganas.'); },
    text: function (s) {
      var falta = heliFalta(s);
      return 'El tejado huele a queroseno viejo y a lluvia que no cae. El helicóptero sanitario espera con las palas quietas y una cruz roja descolorida. Desde aquí se ve toda la ciudad: el cerco, el humo y, en el bosque, el brillo violeta que late como un segundo corazón. ' +
        (falta.length ? 'Para despegar falta: ' + falta.join(', ') + '.' : 'Combustible, batería y piloto: todo listo. Solo falta defender el despegue y salir de aquí.');
    },
    options: function (s) {
      var o = [];
      if (heliListo(s)) o.push(combatOpt('despegue', 'Despegar: defender el helicóptero mientras arranca', 2, {
        enemy: 'Zombis en la escalera del tejado', pulses: 10, noisePlace: 'tejado', noise: 4,
        actions: acts(s, true), winGoto: 'final', partialGoto: 'final', loseGoto: 'hospital',
        winEffects: [['fear', -10], ['finish', { id: 'helicoptero', title: 'Huida en helicóptero', cause: 'Despegasteis del tejado del hospital mientras la ciudad latía en violeta debajo.' }]],
        partialEffects: [['health', -12], ['fear', 10], ['finish', { id: 'helicoptero', title: 'Huida en helicóptero', cause: 'Despegasteis tocados, con las palas rozando la horda, pero despegasteis.' }]],
        loseEffects: [['health', -22, 'Llegaron al tejado antes del despegue.'], ['fear', 18], ['place', 'hospital'],
          ['log', 'danger', 'El arranque se corta. El helicóptero sigue ahí, y mañana es el último día: aún puede salir.']],
      }));
      if (s.items.includes('combustible') && !s.flags.heliCombustible) o.push({ id: 'poner_combustible', label: 'Echar el combustible al helicóptero', cost: 2, goto: 'tejado',
        effects: [['removeItem', 'combustible'], ['flag', 'heliCombustible'], ['noise', 'tejado', 2],
          ['log', 'mech', 'Combustible puesto. El helicóptero ya huele a huida.']] });
      if (s.items.includes('bateria') && !s.flags.heliBateria) o.push({ id: 'poner_bateria', label: 'Instalar la batería de arranque', cost: 2, goto: 'tejado',
        effects: [['removeItem', 'bateria'], ['flag', 'heliBateria'], ['noise', 'tejado', 2],
          ['log', 'mech', s.flags.heliPiloto === 'hector' ? 'Batería instalada. Héctor asiente: «Ahora solo falta que la lavadora quiera volar.»' : 'Batería instalada. Darío gira la llave un segundo y el motor tose, vivo.']] });
      if (s.day >= 2) o.push(combatOpt('defender_tejado', 'Defender la puerta del tejado', 1, {
        enemy: 'Algo sube la escalera del tejado', pulses: 8, noisePlace: 'tejado', noise: 3,
        actions: acts(s, false), winGoto: 'tejado', partialGoto: 'tejado', loseGoto: 'hospital',
        winEffects: [['fear', -4]], partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'Te empujaron escalera abajo.'], ['fear', 16], ['place', 'hospital']],
      }));
      o.push({ id: 'observar_ciudad', label: 'Observar la ciudad y el brillo del bosque desde el tejado', cost: 1, goto: 'tejado',
        effects: [['clue', 'desde el tejado se ve el cerco entero'], ['fear', 3],
          ['log', 'info', 'Cerco, humo y un corazón violeta en el bosque. Todo lo que importa, en una sola vista.']] });
      var r = registrar(s, 'tejado', ['bengalas', 'balas', null], 'Registrar el cuarto de mantenimiento');
      if (r) o.push(r);
      o.push({ id: 'bajar_hospital', label: 'Bajar al hospital', cost: 1, move: true, goto: 'hospital', effects: [['place', 'hospital']] });
      return cap5(o);
    },
  };

  SCENES.colegio = {
    title: 'Colegio — refugio', place: 'colegio',
    art: function (s) { return art('npc', s.npcs.noa.alive && s.day >= 2 ? ['noa', 'tomas'] : ['tomas'], 'colegio', null, s.day === 0 ? 'Los niños dibujan una estrella violeta.' : 'Aquí dormimos cuarenta. Roncamos en coro.'); },
    text: function (s) {
      return dia(s, [
        'El colegio huele a tiza y a bocadillo. Hoy es solo un colegio, con un conserje que mira la radio como si le debiera dinero. En una clase, los niños dibujan lo de anoche: una estrella violeta enorme sobre unos pinos. Todos la dibujan igual. Eso no tranquiliza a nadie.',
        'El gimnasio del colegio es un refugio de colchonetas y mantas. Cuarenta personas y una lista de turnos en la pizarra. Tomás organiza la despensa con su chaleco de bolsillos; los niños dibujan zombis con sonrisas enormes, que es una forma de domarlos.',
        'El refugio del colegio tiene normas, cocina y un patio vigilado. Noa duerme aquí con el telescopio bajo la colchoneta y el gorro amarillo puesto. Dormir aquí es seguro; quedarse para siempre, imposible: la comida manda.',
        'Dos familias se han ido de noche hacia el cerco. Nadie sabe si llegaron. En la pizarra, alguien ha escrito: «DÍA 3. SEGUIMOS.» y debajo, con otra letra: «de momento».',
        'El colegio se vacía: cada grupo prepara su final. Quedan las colchonetas, los dibujos de la estrella violeta y una pizarra que nadie borra.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.npcs.noa.alive && s.day >= 2 && !s.cure.cientifica) o.push({ id: 'noa_colegio', label: 'Hablar con Noa en el refugio', cost: 1, goto: 'noa_escena', effects: [['met', 'noa']] });
      if (!s.npcs.noa.alive && !s.cure.cuaderno) o.push({ id: 'mochila_noa', label: 'Buscar la mochila de Noa bajo su colchoneta', cost: 1, goto: 'colegio',
        effects: [['item', 'datos'], ['cure', 'cuaderno'], ['cure', 'verdad'], ['fear', 8],
          ['log', 'narr', 'Su libreta de datos, su gorro de repuesto y una nota: «Si no vuelvo, que Héctor lo haga con esto.» La vía sigue viva aunque ella no.']] });
      if (s.day >= 1 && !s.flags.ayudasteColegio) o.push({ id: 'ayudar_colegio', label: 'Ayudar en el refugio: guardia, cocina, niños', cost: 2, goto: 'colegio',
        effects: [['flag', 'ayudasteColegio'], ['stat', 'ayudaste', 'el refugio del colegio'], ['trust', 'tomas', 12], ['fear', -10], ['tired', 6],
          ['log', 'narr', 'Un niño te dibuja con capa y una estrella violeta encima. No tienes capa, pero el dibujo manda: esta noche duermes como héroe de primaria.']] });
      if (!s.items.includes('contenedor') && !s.cure.laboratorio) o.push({ id: 'contenedor_colegio', label: 'Pedir el contenedor metálico de la cocina', cost: 1, goto: 'colegio',
        check: { label: 'Persuasión (contenedor del colegio)', npc: 'tomas', base: 42, threshold: 56,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteColegio', value: 16, label: 'ayudaste en el refugio' }, { flag: 'hablasteTomas0', value: 8, label: 'hablasteis el día 0' }],
          successGoto: 'colegio', failGoto: 'colegio',
          successEffects: [['item', 'contenedor'], ['trust', 'tomas', 8],
            ['log', 'narr', 'Tomás te da el contenedor hermético de la cocina y lo apunta en su libreta: «Para la piedra. Que no vuelva.»']],
          failEffects: [['log', 'narr', '«Ese contenedor guarda la comida de cuarenta personas. Ayuda aquí primero y hablamos.»']] } });
      if (s.day >= 2) o.push(combatOpt('pelea_colegio', 'Defender la puerta del gimnasio', 1, {
        enemy: 'Zombis en la verja del colegio', pulses: 8, noisePlace: 'colegio', noise: 3,
        actions: acts(s, false), winGoto: 'colegio', partialGoto: 'colegio', loseGoto: 'calle',
        winEffects: [['stat', 'ayudaste', 'el refugio del colegio'], ['fear', -6]],
        partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'La verja cedió un momento.'], ['fear', 16], ['place', 'calle']],
      }));
      o.push({ id: 'descansar_colegio', label: 'Descansar en una colchoneta del gimnasio', cost: 2, goto: 'colegio',
        effects: [['tired', -30], ['fear', -8]] });
      var r = registrar(s, 'colegio', ['comida', 'bengalas', null], 'Registrar cocina y enfermería del colegio');
      if (r) o.push(r);
      o = o.concat(exits([['bar', 'el bar'], ['hospital', 'el hospital', 'Ir al hospital', 2]]));
      return cap5(o);
    },
  };

  SCENES.cerco = {
    title: 'El cerco militar', place: 'cerco',
    art: art('peligro', ['zombi2'], 'cerco', '¡ALTO! ¡NO CRUCEN!', 'Nadie sale. Órdenes.'),
    text: function (s) {
      if (s.day < 2) return 'Todavía no hay cerco: solo una rotonda, un control de tráfico raro y militares de paisano que fingen mirar el móvil. Hacia el bosque se ve el brillo violeta entre los pinos. La ciudad aún cree que puede salir de sí misma.';
      return 'Vallas, focos, un blindado y soldados jóvenes con miedo dentro del uniforme. El cerco no es un muro: es una decisión con alambrada. Al otro lado, la carretera vacía y el mundo que sigue sin vosotros. Un altavoz repite que es por vuestra seguridad. Nadie dentro se lo cree ya.';
    },
    options: function (s) {
      var o = [];
      if (s.day >= 2) {
        o.push({ id: 'observar_cerco', label: 'Observar el cerco: turnos, puntos débiles', cost: 2, goto: 'cerco',
          effects: [['flag', 'conocesCerco'], ['clue', 'el cerco se refuerza al amanecer del día 5'],
            ['log', 'mech', 'El cerco se cierra del todo al amanecer del día 5. Después, ni fragmento ni helicóptero: limpieza. El reloj manda.']] });
        o.push({ id: 'negociar_cerco', label: 'Negociar con el oficial: información por salida', cost: 1, goto: 'cerco',
          check: { label: 'Persuasión (oficial del cerco)', base: 30, threshold: 70,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'conocesCerco', value: 10, label: 'conoces sus turnos' }, { item: 'datos', value: 16, label: 'datos de Noa sobre el fragmento' }],
            successGoto: 'cerco', failGoto: 'cerco',
            successEffects: [['flag', 'oficialTeDebe'], ['log', 'narr', 'El oficial baja la voz: «Si traes algo que valga la pena, yo miro a otro lado una vez. Una.»']],
            failEffects: [['fear', 8], ['log', 'narr', '«Nadie sale. Órdenes.» Lo dice como quien se lo repite a sí mismo para creérselo.']] } });
        if (!s.items.includes('pistola')) o.push({ id: 'pistola_cerco', label: 'Registrar el vehículo militar abandonado', cost: 2, goto: 'cerco',
          effects: [['item', 'pistola'], ['item', 'balas'], ['noise', 'cerco', 3], ['stat', 'robaste', 'el vehículo del cerco'],
            ['log', 'danger', 'Pistola y balas. El ruido de la puerta lo ha oído todo el control.']] });
      }
      o.push({ id: 'mirar_bosque_cerco', label: 'Mirar el brillo del bosque desde la rotonda', cost: 1, goto: 'cerco',
        effects: [['clue', 'el brillo se ve incluso desde el cerco'], ['fear', 4],
          ['log', 'info', 'Ni los focos del cerco tapan el pulso violeta entre los pinos.']] });
      var r = registrar(s, 'cerco', ['bengalas', 'comida', null], 'Registrar las cajas del control');
      if (r && s.day >= 1) o.push(r);
      o = o.concat(exits([['calle', 'la calle', 'Volver a la calle', 2], ['bosque', 'el bosque']]));
      return cap5(o);
    },
  };

  // Encuentro reutilizable por ruido: siempre vuelve a donde estabas.
  SCENES.encuentro = {
    title: 'Te ha oído', place: null,
    art: art('peligro', ['zombi1'], 'zombi1', '¡GRRR!', null),
    text: 'El ruido te ha delatado. De entre las sombras sale una figura que camina hacia el pulso del bosque y, de paso, hacia ti. No hay tiempo de pensar: hay tiempo de moverse al ritmo de su respiración.',
    options: function (s) {
      var spec = function (enemy, pulses) {
        return { enemy: enemy, pulses: pulses, noisePlace: s.place, noise: 2, actions: acts(s, false),
          winGoto: '__return__', partialGoto: '__return__', loseGoto: '__return__',
          winEffects: [['fear', -4]], partialEffects: [['health', -8], ['fear', 10]],
          loseEffects: [['health', -16, 'El encuentro por ruido te alcanzó.'], ['fear', 16]] };
      };
      return [
        combatOpt('encuentro_pelea', 'Plantarte y defenderte', 1, spec('Un zombi atraído por el ruido', 7)),
        combatOpt('encuentro_huida', 'Romper el ritmo y salir corriendo', 1, spec('Un zombi que te corta el paso', 7)),
        combatOpt('encuentro_objeto', 'Distraerlo con lo que lleves y escabullirte', 1, spec('Un zombi demasiado cerca', 8)),
      ];
    },
  };

  // ================= NOCHE / DORMIR =================
  SCENES.noche = {
    title: 'Cae la noche', place: null,
    art: art('peligro', ['zombi2'], 'zombi2', '¡GRRR…!', null),
    text: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' || (s.flags.refugioFarmacia && s.place === 'farmacia');
      return 'La noche cae de golpe y la ciudad cambia de dueño. En el bosque, el brillo violeta late más fuerte de noche, y las siluetas derivan hacia él. ' +
        (seguro ? 'Donde estás se puede dormir con la puerta cerrada y alguien de guardia. El cuerpo lo sabe y empieza a apagarse solo.' :
          'Donde estás no es un buen sitio para dormir, y lo sabes. Fuera, los ruidos ya no son de gente. Dormir aquí es una apuesta; seguir despierto, otra peor.') +
        ' Mañana será el día ' + (s.day + 1) + (s.day + 1 >= 5 ? ': el amanecer del desenlace.' : '.');
    },
    options: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' || (s.flags.refugioFarmacia && s.place === 'farmacia');
      var o = [
        { id: 'dormir', label: seguro ? 'Dormir aquí, a salvo' : 'Dormir aquí, sea lo que sea', cost: 0, goto: '__return__',
          effects: [['sleep', seguro ? 'seguro' : (s.place === 'casa' || s.place === 'farmacia' ? 'regular' : 'intemperie')]] },
        { id: 'vigilar', label: 'Montar guardia media noche y dormir a ratos', cost: 0, goto: '__return__',
          effects: [['sleep', 'regular'], ['clue', 'de noche el pulso del fragmento acelera'],
            ['log', 'info', 'De noche el pulso acelera y los muertos caminan más deprisa hacia el bosque. Dato feo, dato útil.']] },
      ];
      if (s.day < 4) o.push({ id: 'seguir_despierto', label: 'Seguir despierto unas horas más (miedo y errores)', cost: 0, goto: '__return__',
        effects: [['actions', 4], ['fear', 12], ['tired', 20], ['health', -4, 'El cuerpo dijo basta.'], ['log', 'mech', 'Robas horas a la noche: +4 acciones, miedo +12, cansancio +20. Mañana lo pagarás.']] });
      else o.push({ id: 'dormir_ultima', label: 'Dormir como puedas: mañana se decide', cost: 0, goto: '__return__',
        effects: [['sleep', seguro ? 'seguro' : 'regular'], ['fear', -6]] });
      return o;
    },
  };

  // ================= BEATS DEL DIRECTOR =================
  SCENES.beat_senal = {
    title: 'Por lo tanto… la señal', place: 'calle',
    art: art('descubrimiento', ['noa'], 'meteorito', '¡FSSSH! ¡CRAC!', '¿Lo oís? Late.'),
    text: 'A media tarde, todas las radios del barrio crujen a la vez y un brillo violeta parpadea entre los pinos, visible incluso con luz de día. Noa pasa con el telescopio al hombro y el gorro amarillo, grabando el pulso con el móvil. «No es un bólido sin importancia», dice a quien quiera oírla. «Es una piedra que late. Y algo en la ciudad ya la está escuchando.»',
    options: [
      { id: 'seguir_noa_beat', label: 'Seguir a Noa hasta el bosque', cost: 2, goto: 'bosque',
        effects: [['clue', 'el fragmento emite un pulso'], ['place', 'bosque'], ['met', 'noa'], ['fear', 5]] },
      { id: 'preguntar_senal', label: 'Preguntarle qué significa el pulso', cost: 1, goto: '__return__',
        effects: [['met', 'noa'], ['clue', 'el fragmento emite un pulso'], ['trust', 'noa', 10],
          ['log', 'narr', '«Significa que no cayó y ya está. Significa que sigue llamando. A qué, lo veremos esta noche.»']] },
      { id: 'ignorar_senal', label: 'Ignorarlo. Hoy ya has tenido suficiente', cost: 1, goto: '__return__',
        effects: [['fear', 4], ['log', 'info', 'Ignoras el indicio. El juego lo recuerda: es otra señal del día 0 que dejas pasar.']] },
    ],
  };
  SCENES.beat_brote = {
    title: 'Pero… el brote', place: 'calle',
    art: art('peligro', ['zombi1'], 'zombi1', '¡GRRR! ¡CORRE!', null),
    text: 'Amanece el día 1 y la ciudad ya no finge. En la esquina, un hombre con la mano vendada se abalanza sobre un repartidor que grita que lo conoce, que es su primo. No es su primo ya. Y cuando se levanta de nuevo, no corre: camina hacia el bosque, siguiendo algo que solo él oye. La gente corre en la otra dirección. Tú estás demasiado cerca para fingir que no lo has visto.',
    options: function (s) {
      return [
        combatOpt('pelea_brote', 'Interponerte: empujar, golpear, lo que sea', 1, {
          enemy: 'El primer zombi, a plena luz', pulses: 7, noisePlace: 'calle', noise: 3,
          actions: acts(s, false), winGoto: '__return__', partialGoto: '__return__', loseGoto: 'casa',
          winEffects: [['stat', 'ayudaste', 'el repartidor de la esquina'], ['fear', -4]],
          partialEffects: [['health', -8], ['fear', 10]],
          loseEffects: [['health', -16, 'El primer zombi te alcanzó.'], ['fear', 16], ['place', 'casa']],
        }),
        { id: 'huir_brote', label: 'Correr. Hoy no eres un héroe', cost: 1, goto: '__return__',
          effects: [['fear', 12], ['tired', 10], ['log', 'narr', 'Corres con los demás. Detrás, el grito se corta de una forma que no olvidarás.']] },
        { id: 'mirar_brote', label: 'Quedarte mirando: necesitas entenderlo', cost: 1, goto: '__return__',
          effects: [['clue', 'los muertos caminan hacia el fragmento'], ['cure', 'verdad'], ['fear', 14],
            ['log', 'mech', 'Aprendes algo horrible y útil: no muerden solo por hambre. El fragmento los llama, y ellos obedecen.']] },
      ];
    },
  };
  SCENES.beat_cerco = {
    title: 'Por lo tanto… el cerco', place: 'calle',
    art: art('descubrimiento', ['marta'], 'cerco', '¡ATENCIÓN!', 'La ciudad queda en cuarentena.'),
    text: 'Día 2. Los altavoces del ejército despiertan al barrio: «La ciudad queda en cuarentena. Nadie entra, nadie sale. Es por su seguridad.» En la rotonda ya hay vallas y focos. Marta, desde la puerta del bar, lo resume mejor que el altavoz: «Nos han encerrado con la piedra y han tirado la llave fuera.»',
    options: [
      { id: 'ir_cerco_beat', label: 'Ir a ver el cerco con tus propios ojos', cost: 2, goto: 'cerco', effects: [['place', 'cerco'], ['clock', 'cerco', 2]] },
      { id: 'organizar_beat', label: 'Ayudar a organizar el barrio: refugios y turnos', cost: 2, goto: '__return__',
        effects: [['trust', 'marta', 12], ['trust', 'lucia', 8], ['stat', 'ayudaste', 'el barrio el día del cerco'], ['fear', -8]] },
      { id: 'buscar_noa_beat', label: 'Buscar a Noa: si el fragmento se apaga, es ahora', cost: 2, goto: 'bosque', effects: [['place', 'bosque']] },
    ],
  };
  SCENES.beat_noa = {
    title: 'Pero… la crisis de Noa', place: 'bosque',
    art: art('peligro', ['noa', 'zombi1'], 'zombi1', '¡NOA!', '¡La libreta! ¡Los datos!'),
    text: 'Día 3. Noa ha entrado sola en el bosque a medir el pulso de cerca y la procesión de muertos le ha cortado el sendero de vuelta. Su gorro amarillo se ve entre los pinos, sobre una roca, con el telescopio como única arma. Te ve. «¡La libreta!», grita. «¡Si no salgo, los datos están en mi mochila, en el colegio! ¡Y Héctor puede hacerlo con ellos!»',
    options: function (s) {
      return [
        combatOpt('rescatar_noa', 'Abrirte paso hasta Noa', 1, {
          enemy: 'La procesión entre los pinos', pulses: 9, noisePlace: 'bosque', noise: 3,
          actions: acts(s, true), winGoto: 'bosque', partialGoto: 'bosque', loseGoto: 'calle',
          winEffects: [['trust', 'noa', 25], ['cure', 'cientifica'], ['cure', 'cuaderno'], ['item', 'datos'], ['stat', 'ayudaste', 'Noa en el bosque'],
            ['log', 'narr', 'La sacas de allí. «Vale», dice, sin aliento, ajustándose el gorro. «Tú mandas. Yo apago la piedra.»']],
          partialEffects: [['health', -12], ['fear', 12], ['trust', 'noa', 15], ['cure', 'cientifica'], ['cure', 'cuaderno'], ['item', 'datos']],
          loseEffects: [['health', -20, 'La procesión te venció.'], ['fear', 18], ['place', 'calle'],
            ['npcAlive', 'noa', false], ['log', 'danger', 'Noa no sale del bosque. Su mochila sigue en el colegio y Héctor conoce los senderos: no todo muere con ella, pero ahora será más difícil.']],
        }),
        { id: 'datos_beat', label: 'Ir a por su mochila al colegio', cost: 1, goto: 'colegio',
          effects: [['item', 'datos'], ['cure', 'cuaderno'], ['cure', 'verdad'], ['npcAlive', 'noa', false], ['place', 'colegio'], ['fear', 14],
            ['log', 'danger', 'Coges su libreta de datos y su gorro de repuesto. Detrás, el bosque se apaga. Héctor tendrá que hacerlo con esto.']] },
        { id: 'huir_noa_beat', label: 'Huir del bosque', cost: 1, goto: 'calle',
          effects: [['npcAlive', 'noa', false], ['fear', 16], ['place', 'calle'],
            ['log', 'danger', 'Corres. El gorro amarillo se queda atrás. Su mochila, en el colegio, espera a quien vuelva a por ella.']] },
      ];
    },
  };
  SCENES.beat_busca = {
    title: 'Por lo tanto… Héctor te busca', place: 'calle',
    art: art('npc', ['hector'], 'hector', null, 'Te he estado buscando. Escucha.'),
    text: 'Héctor te encuentra donde estés, con el uniforme verde embarrado y el mapa del bosque en la mano. «Llevo tres días juntando piezas y todas apuntan a lo mismo: la piedra llama a los muertos, Noa tiene los datos y yo conozco los senderos. Si no lo persigues tú, no lo persigue nadie, y dentro de dos días el ejército limpia la ciudad con nosotros dentro.» Te deja el mapa marcado. «No me hagas enterrar también este barrio.»',
    options: [
      { id: 'aceptar_hector', label: 'Aceptar: perseguir el fragmento en serio', cost: 1, goto: '__return__',
        effects: [['cure', 'verdad'], ['cure', 'alternativa'], ['item', 'mapa'], ['trust', 'hector', 15], ['flag', 'hectorTeEmpujo'],
          ['log', 'mech', 'El director garantiza el hilo: la verdad del fragmento ya es tuya y la vía de Héctor está abierta. Faltan datos, equipo y manos.']] },
      { id: 'preguntar_hector_noa', label: 'Preguntarle dónde está Noa exactamente', cost: 1, goto: '__return__',
        effects: [['cure', 'verdad'], ['trust', 'hector', 8],
          ['log', 'narr', '«En el bosque o en el colegio, con su gorro amarillo. Y si no está, su mochila sí. El gorro no se pierde: se hereda.»']] },
      { id: 'rechazar_hector', label: 'Rechazarlo: quieres salir, no salvar la ciudad', cost: 1, goto: '__return__',
        effects: [['trust', 'hector', -15], ['fear', 6],
          ['log', 'narr', 'Héctor te mira como a un árbol enfermo. «Entonces corre. Pero el cerco no tiene puerta, y lo sabes. El helicóptero del hospital, igual sí.»']] },
    ],
  };
  SCENES.beat_cuenta = {
    title: 'Pero… la cuenta atrás', place: 'calle',
    art: art('peligro', ['zombi1', 'zombi2'], 'zombi2', '¡GRRR! ¡GRRR!', null),
    text: 'Día 4. La horda deriva hacia el bosque siguiendo el pulso, y el ejército refuerza el cerco para el amanecer de mañana. Marta lo dice en la puerta del bar, con la cuchara en la mano como una batuta: «Hoy se decide. Mañana solo se cobra.» Lo que te falte para el fragmento o para el helicóptero, hoy o nunca.',
    options: [
      { id: 'preparar_final', label: 'Preparar el final: el cráter, hoy', cost: 2, goto: 'crater', effects: [['place', 'crater']] },
      { id: 'preparar_heli', label: 'Preparar el helicóptero en el tejado', cost: 2, goto: 'tejado', effects: [['place', 'tejado']] },
      { id: 'buscar_falta', label: 'Buscar lo que te falta, sin parar', cost: 1, goto: '__return__', effects: [['fear', 6], ['clock', 'horda', 2]] },
      { id: 'despedirse', label: 'Despedirte de quien quede', cost: 1, goto: '__return__',
        effects: [['fear', -10], ['trust', 'marta', 10], ['trust', 'lucia', 10],
          ['log', 'narr', 'Abrazos con prisa, promesas con fecha de caducidad. La ciudad, un momento, vuelve a ser un barrio.']] },
    ],
  };

  // ================= RESOLUCIÓN DEL FINAL PRINCIPAL =================
  SCENES.sintesis = {
    title: 'Neutralizar el fragmento', place: 'crater',
    art: art('peligro', ['zombi1', 'zombi2'], 'meteorito', '¡PUM PUM PUM! ¡GRRR!', '¡No dejes que lleguen al contenedor!'),
    text: function (s) {
      var quien = s.cure.cientifica && s.npcs.noa.alive ? 'Noa lee la frecuencia en voz alta, con el gorro amarillo bien calado' :
        'Héctor sigue los datos de Noa paso a paso, con el mapa sujeto bajo una piedra';
      return quien + ' mientras tú, con los guantes de plomo, levantas el fragmento y lo encierras en el contenedor hermético. El pulso acelera, furioso, y la procesión de muertos rompe el círculo: vienen a por su piedra. Quien neutraliza no puede parar ahora; quien defiende eres tú.';
    },
    options: function (s) {
      var o = [
        combatOpt('defender_crater', 'Defender el contenedor mientras se apaga el pulso', 1, {
          enemy: 'La horda viene a por su piedra', pulses: 10, noisePlace: 'crater', noise: 4,
          actions: acts(s, true), winGoto: 'final', partialGoto: 'final', loseGoto: 'bosque',
          winEffects: [['cure', 'sintetizada'], ['item', 'fragmento'], ['fear', -10],
            ['finish', { id: 'fragmento_neutralizado', title: 'El fragmento neutralizado', cause: 'Encerraste el fragmento, apagaste su pulso y la horda perdió el norte. La ciudad tuvo una salida.' }]],
          partialEffects: [['cure', 'sintetizada'], ['health', -12], ['fear', 10],
            ['log', 'danger', 'El pulso se apaga, pero tú sales tocado y el contenedor, abollado.'],
            ['finish', { id: 'fragmento_neutralizado', title: 'El fragmento neutralizado', cause: 'Encerraste el fragmento a golpes, con la horda encima, y el pulso se apagó.' }]],
          loseEffects: [['health', -22, 'Llegaron al contenedor.'], ['fear', 18], ['place', 'bosque'],
            ['log', 'danger', 'La neutralización se interrumpe. No se pierde todo: los datos y el equipo quedan, y mañana es el último día.']],
        }),
      ];
      if (s.items.includes('bengalas')) o.push({ id: 'bengalas_sintesis', label: 'Lanzar bengalas lejos del cráter y ganar minutos', cost: 1, goto: 'sintesis',
        if: function (st) { return st.items.includes('bengalas') && !st.flags.bengalasSintesis; },
        effects: [['removeItem', 'bengalas'], ['flag', 'bengalasSintesis'], ['fear', -8], ['noise', 'bosque', 3],
          ['log', 'mech', 'Las bengalas arden entre los pinos y parte de la horda deriva hacia la luz. Minutos comprados con fuego.']] });
      if (s.items.includes('tablones')) o.push({ id: 'barricar_crater', label: 'Barricar el sendero con tablones', cost: 1, goto: 'sintesis',
        if: function (st) { return st.items.includes('tablones') && !st.flags.craterBarricado; },
        effects: [['removeItem', 'tablones'], ['flag', 'craterBarricado'], ['fear', -8], ['noise', 'crater', 2],
          ['log', 'mech', 'Barricada en el sendero: la procesión tardará más. El martilleo, eso sí, llama a todo lo que quede en el bosque.']] });
      o.push({ id: 'asegurar_contenedor', label: 'Aguantar el pulso y asegurar el contenedor', cost: 1, goto: 'sintesis',
        if: function (st) { return !st.flags.contenedorAsegurado; },
        effects: [['flag', 'contenedorAsegurado'], ['fear', -6],
          ['log', 'mech', 'Cierres revisados, correas tensas. El contenedor aguantará. Tú, ya veremos.']] });
      o.push({ id: 'abortar_sintesis', label: 'Abortar y huir con los datos', cost: 1, goto: 'bosque',
        if: function (st) { return st.day < 5; },
        effects: [['fear', 8], ['place', 'bosque'], ['log', 'narr', 'Sales por el sendero del arroyo con los datos contra el pecho. El fragmento espera; la horda, no.']] });
      o.push({ id: 'abortar_final', label: 'Abortar: ya no hay mañana para el fragmento', cost: 0, goto: 'final',
        if: function (st) { return st.day >= 5; },
        effects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Abortaste la neutralización al amanecer del día 5 y saliste con los datos, sin apagar el pulso.' }]] });
      return cap5(o);
    },
  };

  // ================= DESENLACE FORZADO / FINAL =================
  SCENES.amanecer_final = {
    title: 'Amanecer del día 5', place: 'calle',
    art: art('peligro', ['zombi1'], 'cerco', '¡ALTO! ¡GRRR!', null),
    text: function (s) {
      if (s.cure.sintetizada) return 'Amanece con el pulso apagado y las radios despertando sin interferencias por primera vez en cinco días. El cerco tendrá que abrirse o explicarse.';
      if (listo(s)) return 'Amanece el día 5 con el cerco cerrándose y la horda en el bosque. Tienes lo necesario para neutralizar el fragmento y unas horas robadas al ejército. El cráter o nada.';
      if (heliListo(s)) return 'Amanece el día 5 con el cerco cerrándose. En el tejado del hospital, el helicóptero espera con combustible, batería y piloto. Es ahora o nunca.';
      return 'Amanece el día 5 y el cerco se cierra del todo. Sin el fragmento neutralizado ni el helicóptero listo, la ciudad se decide entre la horda y el ejército, y tú estás en medio con lo que hayas conseguido estos días.';
    },
    options: function (s) {
      var o = [];
      if (s.cure.sintetizada) {
        o.push({ id: 'entregar_amanecer', label: 'Entregar el contenedor y contar la historia entera', cost: 0, goto: 'final',
          effects: [['finish', { id: 'fragmento_neutralizado', title: 'El fragmento neutralizado', cause: 'Apagaste el pulso y la ciudad tuvo una salida.' }]] });
        o.push({ id: 'alejar_fragmento', label: 'Alejar el fragmento de la ciudad tú mismo', cost: 0, goto: 'final',
          effects: [['finish', { id: 'fragmento_alejado', title: 'El fragmento alejado', cause: 'Te llevaste la piedra lejos, donde su pulso no llamara a nadie.' }]] });
        o.push({ id: 'quedarse_amanecer', label: 'Quedarte a reconstruir el barrio', cost: 0, goto: 'final',
          effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Con el pulso apagado, elegiste quedarte y reconstruir.' }]] });
        return o;
      }
      if (listo(s)) o.push({ id: 'ultima_sintesis', label: 'Última neutralización en el cráter', cost: 0, goto: 'sintesis', effects: [] });
      if (heliListo(s)) o.push(combatOpt('despegue_final', 'Despegar en el helicóptero al amanecer', 0, {
        enemy: 'Zombis en la escalera del tejado', pulses: 10, noisePlace: 'tejado', noise: 4,
        actions: acts(s, true), winGoto: 'final', partialGoto: 'final', loseGoto: 'final',
        winEffects: [['finish', { id: 'helicoptero', title: 'Huida en helicóptero', cause: 'Despegasteis al amanecer, con el cerco cerrándose debajo.' }]],
        partialEffects: [['health', -12], ['finish', { id: 'helicoptero', title: 'Huida en helicóptero', cause: 'Despegasteis tocados, pero despegasteis.' }]],
        loseEffects: [['health', -22, 'Llegaron al tejado antes del despegue.'],
          ['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'El helicóptero no llegó a despegar y el cerco se cerró.' }]],
      }));
      // Aunque no prepares nada, siempre hay desenlace: cruzar o quedarse.
      o.push({ id: 'huir_cerco_final', label: 'Intentar cruzar el cerco', cost: 0, goto: 'final',
        check: { label: 'Huida final (cerco)', base: 34, threshold: 62,
          bonuses: [{ flag: 'conocesCerco', value: 16, label: 'conoces los turnos' }, { flag: 'oficialTeDebe', value: 22, label: 'el oficial te debe una' }, { item: 'mapa', value: 12, label: 'mapa de Héctor' }, { tag: 'huida', value: 12, label: 'piernas/barrio' }],
          successGoto: 'final', failGoto: 'final',
          successEffects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco sin apagar el pulso. La ciudad quedó atrás, latiendo en violeta.' }]],
          failEffects: [['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'El cerco no se abrió para ti.' }]] } });
      o.push({ id: 'quedarse_final', label: 'Quedarte con los tuyos hasta el final', cost: 0, goto: 'final',
        effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Elegiste no dejar a nadie atrás.' }]] });
      if (!listo(s) && !heliListo(s)) o.push({ id: 'esconderse_final', label: 'Esconderte en el refugio y esperar lo que venga', cost: 0, goto: 'final',
        effects: [['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'Sin fragmento neutralizado ni helicóptero, el cerco se cerró sobre la ciudad.' }]] });
      return cap5(o);
    },
  };
  SCENES.final = {
    title: 'Última página', place: null,
    art: art('estancia', [], 'meteorito', 'FIN', null),
    text: function (s) {
      var e = s.ending || { title: 'Fin', cause: '' };
      return e.title + '. ' + e.cause + '\n\n' + E.summary(s).join('\n');
    },
    options: [],
  };

  // ================= DIRECTOR =================
  var DIRECTOR = [
    { id: 'senal', kind: 'por_lo_tanto', once: true, scene: 'beat_senal',
      why: 'día 0, tarde: el origen deja su señal aunque no la persigas.',
      when: function (s) { return s.day === 0 && s.actionsLeft <= 7 && s.sceneId !== 'inicio'; } },
    { id: 'brote', kind: 'pero', once: true, scene: 'beat_brote',
      why: 'día 1: el brote se hace visible y te toca de cerca.',
      when: function (s) { return s.day === 1; } },
    { id: 'cerco', kind: 'por_lo_tanto', once: true, scene: 'beat_cerco',
      why: 'día 2: el ejército cierra la ciudad.',
      when: function (s) { return s.day === 2; } },
    { id: 'crisis_noa', kind: 'pero', once: true, scene: 'beat_noa',
      why: 'día 3: Noa queda atrapada en el bosque; su hilo entra en crisis.',
      when: function (s) { return s.day === 3 && s.npcs.noa.alive; } },
    { id: 'hector_busca', kind: 'por_lo_tanto', once: true, scene: 'beat_busca',
      why: 'el hilo del fragmento no puede morir por inacción: Héctor te busca.',
      when: function (s) { return s.day >= 3 && !s.cure.verdad; } },
    { id: 'cuenta_atras', kind: 'pero', once: true, scene: 'beat_cuenta',
      why: 'día 4: horda y cerco fuerzan la decisión.',
      when: function (s) { return s.day === 4; } },
  ];

  E.registerOrigin({
    id: 'meteorito', name: 'Meteorito', accent: '#9b5cff',
    startScene: 'inicio', startPlace: 'casa',
    npcs: NPCS, places: PLACES, items: ITEMS, scenes: SCENES, director: DIRECTOR,
    // Hilo principal para el diario: claves de state.cure con etiquetas propias.
    thread: [
      ['verdad', 'El fragmento llama a los muertos'],
      ['muestra', 'Fragmento localizado y acceso al cráter'],
      ['cuaderno', 'Datos orbitales de Noa'],
      ['cientifica', 'Noa comprometida con el plan'],
      ['alternativa', 'Héctor, el guarda forestal, contigo'],
      ['laboratorio', 'Equipo de neutralización listo'],
      ['sintetizada', 'Fragmento neutralizado'],
    ],
    routes: {
      principal: 'Neutralizar o alejar el fragmento: localizarlo en el cráter, conseguir los datos de Noa, comprometer a Noa o convencer a Héctor y preparar guantes de plomo y contenedor hermético.',
      helicoptero: 'Huir en el helicóptero del hospital: conseguir combustible, instalar una batería de arranque y convencer a Darío de que pilote (o a Héctor, con su licencia de ultraligero, si Darío no puede).',
      cerco: 'Si no preparas ninguna vía, al amanecer del día 5 solo quedan cruzar el cerco o quedarte: el desenlace amargo.',
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
