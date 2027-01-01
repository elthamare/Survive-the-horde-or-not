// ¡Que vienen! 4.0 — contenido del origen LABORATORIO (final: la cura).
// Escenas como datos para el director de js/engine.js. Meteorito y grimorio
// serán archivos hermanos con la misma forma; el motor no cambia.
(function (root) {
  'use strict';
  var E = root.QueVienen4;
  if (!E && typeof require !== 'undefined') E = require('./engine.js');

  // ---------- ayudas de autoría ----------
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

  var NPCS = {
    lucia: { name: 'Lucía, la farmacéutica', trust0: 45, look: 'gafas, bata, pelo recogido', fear: 'que descubran a Andrés', secret: 'su marido volvió infectado de la planta' },
    andres: { name: 'Andrés, marido de Lucía', trust0: 40, look: 'gorra de la planta, barba de tres días', fear: '—', secret: 'trabajaba en la planta' },
    elena: { name: 'Elena, técnica de laboratorio', trust0: 35, look: 'gorra roja inconfundible, ojeras', fear: 'que la empresa la culpe', secret: 'sacó datos antes del escape' },
    tomas: { name: 'Tomás, tu vecino', trust0: 50, look: 'chaleco de bolsillos, linterna en la frente', fear: 'que le pase algo a su mujer', secret: 'guarda comida para un mes' },
    marta: { name: 'Marta, la del bar', trust0: 55, look: 'moño, delantal, voz de sargento', fear: 'quedarse sola en el bar', secret: 'esconde a su hermano desertor' },
    sara: { name: 'Sara, periodista', trust0: 40, look: 'grabadora, libreta, ojeras de guardia', fear: 'que le quiten la historia', secret: 'tiene una fuente dentro de la planta' },
    bruno: { name: 'Bruno, guardia de seguridad', trust0: 30, look: 'uniforme arrugado, porra', fear: 'perder el trabajo', secret: 'vio salir las furgonetas de noche' },
  };
  var PLACES = {
    casa: { name: 'Tu casa', known0: true, x: 1, y: 2 },
    calle: { name: 'La calle', known0: true, x: 2, y: 2 },
    farmacia: { name: 'Farmacia de Lucía', known0: true, x: 3, y: 2 },
    bar: { name: 'Bar de Marta', known0: true, x: 4, y: 2 },
    casa_tomas: { name: 'Casa de Tomás', known0: true, x: 2, y: 1 },
    poligono: { name: 'Polígono y planta', x: 0, y: 0 },
    hospital: { name: 'Hospital', x: 4, y: 0 },
    colegio: { name: 'Colegio (refugio)', x: 3, y: 1 },
    laboratorio: { name: 'Laboratorio del hospital', x: 4, y: 1 },
    cerco: { name: 'El cerco militar', x: 0, y: 2 },
  };
  var ITEMS = {
    reloj: { name: 'Reloj de pulsera', desc: 'Sabes la hora exacta. Planificar deja de ser adivinar.' },
    linterna: { name: 'Linterna', desc: 'De noche ves; también te ven. Aun así, mejor que a ciegas.' },
    comida: { name: 'Comida enlatada', desc: 'Calma el estómago y, un poco, la cabeza. También sirve para negociar.' },
    antibioticos: { name: 'Antibióticos', desc: 'Para heridas e infecciones normales. No curan lo otro. Casi.' },
    sarten: { name: 'Sartén de hierro', desc: 'Hierro macizo. En la mano pesa como una promesa; al golpear, suena a campana.' },
    pistola: { name: 'Pistola', desc: 'Cada tiro lo oye el barrio entero.' },
    balas: { name: 'Balas', desc: 'Sin esto, la pistola es un pisapapeles con gatillo.' },
    tablones: { name: 'Tablones y clavos', desc: 'Barricar una puerta y dormir tranquilo. Una vez.' },
    muestra: { name: 'Muestra del patógeno', desc: 'Un vial frío con etiqueta azul. La mitad de la cura.' },
    cuaderno: { name: 'Cuaderno de Elena', desc: 'Datos, protocolos y una letra que tiembla. La otra mitad.' },
    reactivos: { name: 'Reactivos', desc: 'Lo que Lucía necesitaría para intentarlo sin Elena.' },
    llave: { name: 'Llave de la planta', desc: 'Abre el almacén y el laboratorio. Pesa más de lo que debería.' },
    radio: { name: 'Radio a pilas', desc: 'Locuciones, rumores y, a veces, la verdad a medias.' },
    vendas: { name: 'Vendas', desc: 'Curarte una herida antes de que sea un problema.' },
  };

  var SCENES = {};

  // ================= INICIO / DÍA 0 =================
  SCENES.inicio = {
    title: 'Día 0 — Tu cocina', place: 'casa',
    art: { priority: 'estancia', actors: [], ono: '¡BZZZT!', bubble: '…repetimos: eviten la zona del polígono…' },
    text: 'La radio de la cocina escupe una locución que se corta a mitad de frase: «…un incidente contenido en la planta de biotecnología. No hay riesgo para la población. Repetimos: eviten…». Fuera, una furgoneta sin rotular pasa despacio, por segunda vez esta mañana. El café se te enfría en la mano. En el grupo del barrio, alguien escribe: «¿Habéis oído lo de anoche?». Nadie contesta. Luego, tres personas escriben a la vez.',
    options: [
      { id: 'escuchar', label: 'Escuchar la radio hasta que digan algo de verdad', cost: 1, goto: 'calle',
        effects: [['clue', 'locución cortada sobre la planta'], ['item', 'radio'], ['place', 'calle'],
          ['log', 'info', 'La locución se repite grabada. La segunda vez, ni siquiera fingen que es en directo.']] },
      { id: 'ventana', label: 'Mirar por la ventana: contar furgonetas', cost: 1, goto: 'calle',
        effects: [['clue', 'furgonetas sin rotular'], ['place', 'calle'],
          ['log', 'info', 'Tres furgonetas en diez minutos. Una lleva el logotipo tapado con cinta.']] },
      { id: 'preparar', label: 'Preparar la mochila antes de salir', cost: 1, goto: 'casa',
        effects: [['item', 'reloj'], ['item', 'linterna'], ['log', 'info', 'Reloj, linterna, agua. Manías de persona normal, de momento.']] },
      { id: 'salir', label: 'Salir a la calle como si fuera un día normal', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 3]] },
    ],
  };

  // ================= LUGARES (hub narrativo) =================
  SCENES.casa = {
    title: 'Tu casa', place: 'casa',
    art: function (s) { return { priority: 'estancia', actors: s.companion ? [s.companion] : [], ono: s.day >= 2 ? '¡TOC… TOC…' : null }; },
    text: function (s) {
      return dia(s, [
        'Tu casa huele a café y a normalidad. La radio murmura locuciones que no dicen nada con mucha convicción. Por la ventana se ve la calle de siempre, con una furgoneta sin rotular aparcada donde nunca aparca nadie.',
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
      if (s.items.includes('radio')) o.push({ id: 'escuchar_radio', label: 'Escuchar la radio: ¿dice algo nuevo?', cost: 1, goto: 'casa',
        effects: [['log', 'narr', dia(s, [
          '«…incidente contenido en la planta de biotecnología. No hay riesgo para la población…» La frase se repite grabada. La segunda vez, ni siquiera fingen que es en directo.',
          '«…permanezcan en sus casas. Repito: permanezcan…» Al fondo de la locución se oye algo que no es una sirena. Cortan la emisión a mitad de palabra.',
          'Un militar lee un comunicado: cerco sanitario, nadie entra, nadie sale, «por su seguridad». Detrás, alguien grita una pregunta que no se entiende. Fin de la emisión.',
          'Solo queda una emisora pirata: Sara, leyendo nombres de calles seguras y de gente buscada. Tu barrio sale en las dos listas.',
          'La radio pirata repite una sola frase: «Mañana al amanecer se decide. Traed lo que tengáis.» Luego, música. Alguien ha puesto música.',
        ])]] });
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
      return { priority: s.day >= 1 ? 'peligro' : 'estancia', actors: s.day >= 1 ? ['zombi'] : ['tomas'],
        ono: s.day === 0 ? '¡BIP BIP!' : s.day >= 3 ? '¡GRRR!' : '¡EH!',
        bubble: s.day === 0 ? (s.flags.hablasteTomas0 ? 'El marido de Lucía no volvió anoche.' : '¿Has oído lo de la planta?') : null };
    },
    text: function (s) {
      return dia(s, [
        'La calle finge normalidad con demasiado esfuerzo. Tomás, tu vecino, riega unas plantas que ya están regadas y mira hacia el polígono. Una furgoneta sin rotular dobla la esquina sin poner el intermitente. En la farmacia, Lucía baja la persiana a una hora en la que nunca la baja.',
        'La calle ya no finge. Hay una maleta abierta en la acera, un coche con las puertas abiertas y, al fondo, alguien que camina como si le hubieran quitado el manual de instrucciones del cuerpo. La gente corre en una dirección; el problema viene de la otra.',
        'Barricadas de contenedores, un todoterreno militar a lo lejos y el zumbido constante de un helicóptero que no aterriza. El ejército ha dibujado un círculo alrededor de la ciudad y vosotros estáis dentro del dibujo.',
        'La calle es de quien la cruza rápido y sin hacer ruido. Grupos pequeños, miradas largas, nadie saluda ya. Lo que queda en las tiendas se defiende o se abandona.',
        'Humo en dos direcciones y la horda derivando hacia el ruido de anoche. Hoy la calle no es un lugar: es una cuenta atrás con aceras.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 0 && !s.flags.hablasteTomas0) o.push({ id: 'tomas0', label: 'Preguntarle a Tomás qué ha oído', cost: 1, goto: 'calle',
        effects: [['met', 'tomas'], ['flag', 'hablasteTomas0'], ['clue', 'el técnico que no volvió a casa'],
          ['log', 'narr', '«El marido de Lucía trabaja en la planta. Anoche no volvió. Y hoy hay militares discretos en el polígono, de esos que no salen en la tele.»']] });
      if (s.day >= 1 && s.places.calle.noise >= 4 && !s.flags.emboscadaCalle) o.push(combatOpt('emboscada', 'Cruzar entre los coches (algo se mueve ahí)', 1, {
        enemy: 'Un zombi entre los coches', pulses: 7, noisePlace: 'calle', noise: 2,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: 'calle', partialGoto: 'calle', loseGoto: 'casa',
        winEffects: [['flag', 'emboscadaCalle'], ['fear', -4]],
        partialEffects: [['flag', 'emboscadaCalle'], ['fear', 8]],
        loseEffects: [['flag', 'emboscadaCalle'], ['health', -16, 'Te alcanzó entre los coches.'], ['fear', 14], ['place', 'casa']],
      }));
      var r = registrar(s, 'calle', ['tablones', 'comida', null], 'Registrar el coche abandonado y los contenedores');
      if (s.day >= 1 && r) o.push(r);
      o = o.concat(exits([['farmacia', 'la farmacia'], ['casa', 'tu casa'], ['casa_tomas', 'la casa de Tomás']]));
      if (o.length < 5) o.push({ id: 'poligono_ir', label: 'Ir hacia el polígono y la planta', cost: 2, move: true, goto: 'poligono', effects: [['place', 'poligono']] });
      return cap5(o);
    },
  };

  SCENES.farmacia = {
    title: 'Farmacia de Lucía', place: 'farmacia',
    art: function (s) {
      return { priority: 'npc', actors: ['lucia'], ono: '¡CLANC!',
        bubble: s.day === 0 ? '¿Tú también con lo de las furgonetas?' : 'No te acerques a la puerta de atrás.' };
    },
    text: function (s) {
      if (!s.npcs.lucia.alive) return 'La farmacia está abierta de par en par y vacía de una forma que duele. La persiana, arrancada. Detrás del mostrador, la bata de Lucía doblada con cuidado, como si fuera a volver. Nadie va a volver.';
      return dia(s, [
        'La farmacia huele a alcohol y a cerrado. Lucía ha bajado la persiana hasta la cintura y habla por el hueco, con la bata abrochada hasta arriba. «Mi marido volvió anoche de la planta con fiebre. Está durmiendo atrás. No entres, por favor. Y no hagas ruido.» Detrás de ella, entre estanterías, algo se mueve con la lentitud de quien ya no sabe oír.',
        'Lucía te mira a través del cristal con los ojos de quien no ha dormido. La persiana está a medio bajar y hay una silla atrancando la puerta de atrás. «Sigue durmiendo», dice, demasiado rápido. En el mostrador, antibióticos. En la calle, una sirena que se corta a mitad.',
        'La farmacia se ha convertido en un puesto de socorro sin permiso: vendas, suero, gente sentada en el suelo. Lucía manda con voz baja y manos firmes. Atrás, la puerta sigue atrancada. Nadie pregunta ya qué hay detrás. Todos lo saben.',
        'Quedan cuatro estanterías y Lucía. Lo demás se lo ha llevado la ciudad. Ella sigue repartiendo lo poco que hay con una libreta de nombres, como si apuntarlo lo hiciera justo.',
        'Lucía ha hecho las maletas: una mochila, la libreta y la foto de Andrés. «Hoy decido si me voy o si me quedo a terminar esto», dice. Te mira. «Depende de lo que traigas tú.»',
      ]);
    },
    options: function (s) {
      var o = [];
      var lucia = s.npcs.lucia;
      if (lucia.alive) {
        if (s.day === 0 && !s.flags.avisasteLucia) o.push({ id: 'avisar_lucia', label: 'Avisarle de las furgonetas y de lo que oíste', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (avisar a Lucía)', npc: 'lucia', base: 45, threshold: 55,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'percepcion', value: 6, label: 'detalles que solo tú oíste' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', 20], ['stat', 'ayudaste', 'Lucía'],
              ['log', 'narr', 'Lucía deja de reírse a mitad de risa. «Andrés me dijo que si pasaba algo, no abriera la puerta de atrás. Pensé que era una broma de la planta.»']],
            failEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', -5],
              ['log', 'narr', '«Estás viendo series, cariño.» Cierra la persiana un palmo más. Pero no del todo.']] } });
        if (!s.items.includes('antibioticos') && !s.flags.antibioticosDados) o.push({ id: 'pedir_antibioticos', label: 'Pedirle antibióticos y contarle la verdad', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (antibióticos)', npc: 'lucia', base: 40, threshold: 60,
            bonuses: [{ flag: 'avisasteLucia', value: 20, label: 'la avisaste ayer' }, { tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'medicina', value: 10, label: 'sabes de qué hablas' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['item', 'antibioticos'], ['flag', 'antibioticosDados'], ['trust', 'lucia', 8],
              ['log', 'narr', 'Te da la caja y, bajando la voz: «La técnica que no volvió se llama Elena. Si alguien sabe qué es esto, es ella.»'], ['cure', 'verdad']],
            failEffects: [['trust', 'lucia', -4], ['log', 'narr', '«No puedo. Si se despierta…» Te pide que te vayas. La puerta de atrás hace un ruido pequeño y horrible.']] } });
        if (s.items.includes('comida')) o.push({ id: 'intercambio_lucia', label: 'Ofrecerle comida a cambio de medicinas y refugio', cost: 1, goto: 'farmacia',
          effects: [['removeItem', 'comida'], ['item', 'vendas'], ['trust', 'lucia', 14], ['flag', 'refugioFarmacia'],
            ['log', 'narr', 'Acepta la comida, no tu linterna: «La necesitarás.» Menú degustación del fin del mundo, dice, y se ríe por primera vez en días.']] });
        if (s.day >= 1 && !s.flags.andresResuelto) o.push({ id: 'preguntar_andres', label: 'Preguntarle por su marido, sin rodeos', cost: 1, goto: 'andres_escena',
          effects: [['met', 'lucia']] });
        if (!s.flags.andresResuelto && s.day >= 1) o.push({ id: 'colarse_farmacia', label: 'Colarte por la puerta trasera mientras habla', cost: 2, goto: 'farmacia_trasera',
          effects: [['noise', 'farmacia', 3], ['trust', 'lucia', -25], ['stat', 'robaste', 'la farmacia de Lucía'], ['flag', 'robasteFarmacia']] });
        if (s.flags.andresResuelto && !s.companion && lucia.trust >= 55 && s.day >= 2) o.push({ id: 'lucia_acompana', label: 'Pedirle que venga contigo: la necesitas', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (que Lucía te acompañe)', npc: 'lucia', base: 45, threshold: 62,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'avisasteLucia', value: 12, label: 'la avisaste' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['companion', 'lucia'], ['log', 'narr', '«Vale. Pero si hay que elegir entre tu plan y una persona, elijo a la persona. Que conste.»']],
            failEffects: [['log', 'narr', '«Mi sitio está aquí, con la libreta.» No es un no para siempre. Es un no de hoy.']] } });
      } else {
        var r = registrar(s, 'farmacia', ['antibioticos', 'reactivos', null], 'Registrar la farmacia vacía');
        if (r) o.push(r);
      }
      o = o.concat(exits([['calle', 'la calle'], ['bar', 'el bar de Marta']]));
      if (s.day >= 1) o.push({ id: 'hospital_ir', label: 'Ir al hospital', cost: 2, move: true, goto: 'hospital', effects: [['place', 'hospital']] });
      return cap5(o);
    },
  };

  SCENES.andres_escena = {
    title: 'La puerta de atrás', place: 'farmacia',
    art: { priority: 'peligro', actors: ['lucia', 'andres'], ono: '¡GRRR…!', bubble: 'Está atado. No me mires así.' },
    text: 'Lucía se echa a llorar sin hacer ruido, como quien ya ha practicado. «No duerme. Está atado a una silla y muerde el aire. A veces dice mi nombre. A veces solo hace… eso.» Detrás de la puerta atrancada, algo tira de una cuerda con paciencia de animal. «No me pidas que lo mate. Pídeme otra cosa.»',
    options: function (s) {
      var o = [
        { id: 'ayudar_andres', label: 'Ayudarla a decidir: encerrarlo bien y despedirse', cost: 2, goto: 'farmacia',
          effects: [['flag', 'andresResuelto'], ['trust', 'lucia', 25], ['stat', 'ayudaste', 'Lucía con Andrés'], ['fear', 10], ['cure', 'verdad'],
            ['log', 'narr', 'Refuerzas la puerta, ella le habla a través de la madera y le dice adiós como a una persona. Luego te cuenta todo lo que Andrés le contó de la planta: el escape, la muestra, Elena.']] },
      ];
      if (E.hasTag(s, 'medicina')) o.push({ id: 'sedar_andres', label: 'Sedarlo y tomar una muestra de sangre (enfermera)', cost: 2, goto: 'farmacia',
        effects: [['flag', 'andresResuelto'], ['item', 'muestra'], ['cure', 'muestra'], ['trust', 'lucia', 18], ['fear', 8],
          ['log', 'mech', 'Muestra obtenida sin entrar en la planta: vía alternativa, más humana y más triste.']] });
      o.push(combatOpt('entrar_andres', 'Entrar y acabar con ello tú mismo', 1, {
        enemy: 'Andrés, atado y furioso', pulses: 8, noisePlace: 'farmacia', noise: 3,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: 'farmacia', partialGoto: 'farmacia', loseGoto: 'calle',
        winEffects: [['flag', 'andresResuelto'], ['trust', 'lucia', -10], ['fear', 12], ['log', 'narr', 'Lucía no te lo agradece. Tampoco te echa. Hay silencios que son las dos cosas.']],
        partialEffects: [['flag', 'andresResuelto'], ['health', -10], ['fear', 14], ['trust', 'lucia', -6]],
        loseEffects: [['health', -18, 'Andrés se soltó de una mano.'], ['fear', 16], ['place', 'calle'],
          ['log', 'danger', 'Sales a la calle con la camisa rota. Atrás, Lucía grita su nombre, no el tuyo.']],
      }));
      o.push({ id: 'dejar_andres', label: 'Marcharte y dejarla con su secreto', cost: 1, goto: 'calle',
        effects: [['flag', 'dejasteLucia'], ['trust', 'lucia', -12], ['place', 'calle'],
          ['log', 'narr', 'La puerta se cierra. Lucía se queda con su secreto, y tú con la sensación de haber llegado tarde.']] });
      return o;
    },
  };

  SCENES.farmacia_trasera = {
    title: 'Trastienda de la farmacia', place: 'farmacia',
    art: { priority: 'peligro', actors: ['andres'], ono: '¡CRAC!', bubble: null },
    text: 'La puerta trasera cede con un crujido que suena a disparo en el silencio. Dentro huele a fiebre y a desinfectante. Coges medicinas de la estantería… y la silla del rincón se mueve. Andrés, atado, con la gorra de la planta todavía puesta, abre los ojos. No son ojos de persona despierta.',
    options: [
      combatOpt('pelea_andres', 'Defenderte entre las estanterías', 1, {
        enemy: 'Andrés se suelta', pulses: 8, noisePlace: 'farmacia', noise: 3,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: 'farmacia', partialGoto: 'calle', loseGoto: 'calle',
        winEffects: [['item', 'antibioticos'], ['flag', 'andresResuelto'], ['fear', 10]],
        partialEffects: [['item', 'vendas'], ['health', -8], ['fear', 14], ['place', 'calle']],
        loseEffects: [['health', -20, 'Andrés te alcanzó en la trastienda.'], ['fear', 18], ['place', 'calle']],
      }),
      { id: 'esconderse_trasera', label: 'Esconderte tras las estanterías y aguantar la respiración', cost: 1, goto: 'farmacia',
        check: { label: 'Sigilo (trastienda)', base: 42, threshold: 56,
          bonuses: [{ tag: 'percepcion', value: 14, label: 'oído fino' }, { tag: 'calma', value: 10, label: 'sangre fría' }],
          successGoto: 'farmacia', failGoto: 'calle',
          successEffects: [['item', 'antibioticos'], ['fear', 10], ['log', 'narr', 'Andrés golpea una estantería, se distrae con el ruido y tú sales con las medicinas y el corazón en la garganta.']],
          failEffects: [['health', -12, 'Te encontró entre las estanterías.'], ['fear', 16], ['place', 'calle']] } },
      { id: 'huir_trasera', label: 'Soltarlo todo y salir corriendo', cost: 1, goto: 'calle',
        effects: [['fear', 12], ['noise', 'farmacia', 2], ['place', 'calle'],
          ['log', 'narr', 'Lucía te ve salir. No dice nada. Su cara lo dice todo y lo apunta en la libreta.']] },
    ],
  };

  SCENES.bar = {
    title: 'Bar de Marta', place: 'bar',
    art: function (s) { return { priority: 'npc', actors: ['marta', 'sara'], ono: '¡CLIN!', bubble: s.day === 0 ? '¿Café o rumores? Hoy hay de los dos.' : 'Aquí se duerme por turnos. Y se calla por turnos.' }; },
    text: function (s) {
      return dia(s, [
        'El bar de Marta huele a café y a lejía. En la tele, un tertuliano explica que no pasa nada con una convicción sospechosa. Sara, la periodista del barrio, toma notas mirando la pantalla como quien mira un sospechoso. Marta te sirve sin preguntar: «¿Café o rumores? Hoy hay de los dos y los rumores salen más caros.»',
        'El bar es ahora un refugio con normas escritas en la pizarra del menú: «1. Nadie entra mordido. 2. El agua se apunta. 3. Si lloras, en la cocina.» Marta manda. Sara carga el móvil con un generador y sigue tomando notas, como si la historia fuera a salvar a alguien.',
        'Quedan doce personas y una nevera que zumba a ratos. Marta reparte sopa y turnos de guardia. Su hermano, el que «está de viaje», duerme en el almacén y no sale nunca a la calle: desertor, aunque nadie pronuncia la palabra.',
        'El bar huele a humanidad encerrada. Dos grupos discuten si el ejército vendrá a rescatar o a limpiar. Marta golpea la barra con una cuchara: «Aquí se discute cenando. El que quiera gritar, a la calle, que allí ya gritan otros.»',
        'Última noche de bar abierto, dice Marta, y cuelga el cartel de cerrado al revés, para que se lea desde dentro. «Mañana cada uno a su final. Hoy, sopa.»',
      ]);
    },
    options: function (s) {
      var o = [];
      if (!s.flags.hablasteSara) o.push({ id: 'sara', label: 'Hablar con Sara, la periodista', cost: 1, goto: 'bar',
        effects: [['met', 'sara'], ['flag', 'hablasteSara'], ['clue', 'la fuente de Sara dentro de la planta'],
          ['log', 'narr', s.day === 0 ? '«Mi fuente en la planta dejó de contestar anoche. Antes me mandó esto: "no es un escape, es una fuga de datos y de bicho, en ese orden".»' : 'Sara te enseña su libreta: nombres, horas, furgonetas. «Si salimos de esta, esto vale una portada. Si no salimos, vale un epitafio con fuentes.»']] });
      if (s.flags.hablasteSara && !s.cure.verdad && s.day >= 2) o.push({ id: 'sara_verdad', label: 'Pedirle a Sara todo lo que sabe de la planta', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (fuente de Sara)', npc: 'sara', base: 42, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'comida', value: 8, label: 'le ofreces comida' }],
          successGoto: 'bar', failGoto: 'bar',
          successEffects: [['cure', 'verdad'], ['trust', 'sara', 12], ['log', 'narr', '«Elena, la técnica, sacó los datos y una muestra antes de que cerraran la planta. Si sigue viva, está en el hospital. Si no… su cuaderno está en su taquilla.»']],
          failEffects: [['log', 'narr', '«Protejo a mi fuente.» Aunque su fuente ya no conteste. Hay lealtades que sobreviven al mundo.']] } });
      var r = registrar(s, 'bar', ['comida', 'comida', null], 'Ayudar a Marta a inventariar la despensa');
      if (r && s.npcs.marta.trust >= 45) o.push(r);
      if (s.day >= 1 && !s.companion && s.npcs.marta.trust >= 55) o.push({ id: 'marta_acompana', label: 'Pedirle a Marta que venga contigo', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (que Marta te acompañe)', npc: 'marta', base: 48, threshold: 62,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 12, label: 'ayudaste en el bar' }],
          successGoto: 'bar', failGoto: 'bar',
          successEffects: [['companion', 'marta'], ['log', 'narr', '«Vale. Pero mi hermano se queda con las llaves y tú me debes una explicación entera.»']],
          failEffects: [['log', 'narr', '«¿Y quién da de cenar a esta gente? No, cariño. Todavía no.»']] } });
      if (s.day >= 1 && !s.flags.ayudasteBar) o.push({ id: 'ayudar_bar', label: 'Ayudar en el refugio: turnos, agua, calma', cost: 2, goto: 'bar',
        effects: [['flag', 'ayudasteBar'], ['trust', 'marta', 18], ['stat', 'ayudaste', 'el refugio del bar'], ['tired', 8], ['fear', -8],
          ['log', 'narr', 'Dos horas de fregar, apuntar y decir «tranquila» a gente que no lo está. Marta lo apunta todo. También eso.']] });
      o = o.concat(exits([['farmacia', 'la farmacia'], ['colegio', 'el colegio']]));
      return cap5(o);
    },
  };

  // ---- Propiedad social: la casa de Tomás ----
  SCENES.casa_tomas = {
    title: 'Casa de Tomás', place: 'casa_tomas',
    art: function (s) { return { priority: 'npc', actors: ['tomas'], ono: '¡TOC TOC!', bubble: s.npcs.tomas.trust >= 60 ? 'Pasa, pasa. Cierra, que entra el mundo.' : '¿Quién es? ¡Identifícate!' }; },
    text: function (s) {
      var t = s.npcs.tomas;
      if (!t.alive) return 'La puerta de Tomás está entreabierta y la casa, saqueada por otros antes que tú. Su chaleco de bolsillos cuelga de una silla. En cada bolsillo, algo útil y etiquetado. Era de esos.';
      if (s.day >= 3 && !s.flags.tomasResuelto) return 'Desde dentro se oye una televisión a todo volumen y a Tomás hablando solo. O no solo. «Mi mujer está mala», dice a través de la puerta, antes de que preguntes. «Está mala y no quiero visitas. Vete.» La tele tapa otro sonido, más bajo, que no es de la tele.';
      return dia(s, [
        'La casa de Tomás tiene las persianas a medio bajar y un cartel nuevo en la puerta: «NO SE VENDE NADA. NO SE REGALA NADA. PREGUNTEN EN LA FARMACIA.» Tomás abre una rendija con la cadena puesta y la linterna en la frente encendida a pleno día. «¿Qué quieres? Y no me digas que nada, que nadie viene ya a nada.»',
        'Tomás ha reforzado la puerta con una estantería. Se le oye moverla solo si reconoce la voz. Dentro huele a sopa y a miedo bien organizado. «Tengo comida para un mes», dice, «y ni un gramo para regalar a desconocidos. Tú… tú no eres desconocido. Casi.»',
        'La casa de Tomás es una fortaleza pequeña y triste. Su mujer tose en la habitación del fondo. Él baja la voz: «Está mala desde ayer. Mala normal, ¿eh? Mala de antes.» Lo repite como un conjuro.',
        'Tomás habla a través de la puerta sin abrir. La tele, a todo volumen. Su mujer ya no tose.',
        'La puerta de Tomás está cerrada con tres cerraduras y una nota: «Si eres tú, llama dos veces. Si no eres tú, ya sabes.»',
      ]);
    },
    options: function (s) {
      var o = [], t = s.npcs.tomas;
      if (!t.alive) {
        var r = registrar(s, 'casa_tomas', ['comida', 'tablones', null], 'Registrar la casa vacía de Tomás');
        if (r) o.push(r);
        o = o.concat(exits([['calle', 'la calle']]));
        return o;
      }
      // Con el dueño dentro NO hay opción de registrar: primero, lo social.
      o.push({ id: 'llamar_tomas', label: 'Llamar y pedir entrar a hablar', cost: 1, goto: 'tomas_interior',
        check: { label: 'Persuasión (que Tomás te abra)', npc: 'tomas', base: 42, threshold: 56,
          bonuses: [{ flag: 'hablasteTomas0', value: 14, label: 'hablasteis el día 0' }, { tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'barrio', value: 8, label: 'eres del barrio' }],
          successGoto: 'tomas_interior', failGoto: 'casa_tomas',
          successEffects: [['met', 'tomas'], ['trust', 'tomas', 8], ['log', 'narr', 'Quita la cadena despacio, como quien desarma algo. «Entra. Y no toques nada sin preguntar, que te conozco.»']],
          failEffects: [['met', 'tomas'], ['trust', 'tomas', -4], ['log', 'narr', '«Hoy no. Vuelve cuando el mundo sea normal.» La rendija se cierra.']] } });
      if (s.items.includes('comida') || s.items.includes('antibioticos')) o.push({ id: 'negociar_tomas', label: 'Negociar un intercambio a través de la puerta', cost: 1, goto: 'casa_tomas',
        effects: [['trust', 'tomas', 12], ['item', 'tablones'], ['flag', 'negociasteTomas'],
          ['log', 'narr', 'Tomás negocia como un notario del apocalipsis: papel, cantidades, testigos imaginarios. Te llevas tablones y su respeto, que vale más.']] });
      if (s.day >= 3 && !s.flags.tomasResuelto) o.push({ id: 'tomas_mujer', label: 'Decirle la verdad sobre su mujer, con cuidado', cost: 1, goto: 'tomas_crisis',
        effects: [['met', 'tomas']] });
      o.push({ id: 'forzar_tomas', label: 'Forzar la puerta (es tu vecino, pero hay prisa)', cost: 2, goto: 'tomas_interior',
        effects: [['noise', 'casa_tomas', 4], ['trust', 'tomas', -35], ['stat', 'robaste', 'la casa de Tomás'], ['flag', 'forzasteTomas'], ['fear', 6],
          ['log', 'danger', 'La cerradura cede y Tomás te recibe con una silla en alto. No la baja. «Sal de mi casa.» El barrio entero ha oído el crujido.']] });
      o = o.concat(exits([['calle', 'la calle']]));
      return cap5(o);
    },
  };
  SCENES.tomas_interior = {
    title: 'Dentro de casa de Tomás', place: 'casa_tomas',
    art: { priority: 'npc', actors: ['tomas'], ono: null, bubble: 'Siéntate. Y las manos donde las vea, ja.' },
    text: function (s) {
      if (s.flags.forzasteTomas) return 'Tomás no baja la silla. Su mujer, en la habitación del fondo, pregunta quién es con una voz que ya no es del todo suya. «Has entrado en mi casa», dice Tomás. «Ahora dime qué vale tanto la pena, o sal antes de que me arrepienta de no pegarte.»';
      return 'Dentro huele a sopa y a orden. Tomás tiene la despensa etiquetada por semanas y una libreta de «deudas y favores» con tu nombre ya escrito, por si acaso. Te sienta lejos de los cajones, con cariño y con intención. «Habla. Y no mires la despensa, que se gasta de mirarla.»';
    },
    options: function (s) {
      var o = [];
      o.push({ id: 'pedir_tomas', label: 'Pedirle comida y tablones, de frente', cost: 1, goto: 'tomas_interior',
        if: function (st) { return !st.flags.pedisteTomas; },
        check: { label: 'Persuasión (pedir a Tomás)', npc: 'tomas', base: 40, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'negociasteTomas', value: 12, label: 'ya negociasteis' }],
          successGoto: 'tomas_interior', failGoto: 'tomas_interior',
          successEffects: [['flag', 'pedisteTomas'], ['item', 'comida'], ['item', 'tablones'], ['trust', 'tomas', 6],
            ['log', 'narr', 'Apunta en la libreta: «comida + tablones». Luego, tras pensarlo, tacha «deuda» y escribe «vecino».']],
          failEffects: [['flag', 'pedisteTomas'], ['log', 'narr', '«Tengo para un mes si no comparto. Si comparto, tengo para una semana y dos bocas. Haz las cuentas tú.»']] } });
      o.push({ id: 'registrar_delante_tomas', label: 'Registrar sus cajones mientras te mira', cost: 1, goto: 'casa_tomas',
        effects: [['trust', 'tomas', -40], ['stat', 'robaste', 'delante de Tomás'], ['flag', 'registrasteDelante'], ['item', 'comida'],
          ['log', 'danger', 'Te deja coger una lata. Una. Luego te echa con una educación que duele más que un grito. «Ya no eres visita. Eres de los otros.»']] });
      if (s.day >= 2 && !s.companion && s.npcs.tomas.trust >= 60 && !s.flags.forzasteTomas) o.push({ id: 'tomas_acompana', label: 'Pedirle que venga contigo', cost: 1, goto: 'tomas_interior',
        check: { label: 'Persuasión (que Tomás te acompañe)', npc: 'tomas', base: 44, threshold: 62,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }],
          successGoto: 'tomas_interior', failGoto: 'tomas_interior',
          successEffects: [['companion', 'tomas'], ['log', 'narr', 'Se pone el chaleco de bolsillos como una armadura. «Mi mujer se queda con la vecina. Si me pasa algo, le dices que lo intenté.»']],
          failEffects: [['log', 'narr', '«Mi sitio es esta puerta.» Y la acaricia como a un perro.']] } });
      o.push({ id: 'salir_tomas', label: 'Despedirte y salir a la calle', cost: 1, goto: 'calle', effects: [['place', 'calle']] });
      return cap5(o);
    },
  };
  SCENES.tomas_crisis = {
    title: 'La mujer de Tomás', place: 'casa_tomas',
    art: { priority: 'peligro', actors: ['tomas'], ono: '¡GRRR!', bubble: '¡Está mala, solo mala!' },
    text: 'La tele a todo volumen no tapa lo que hay detrás de la puerta del dormitorio: un gruñido rítmico, de animal encerrado. Tomás llora sin soltar la manilla. «Ayer me dijo mi nombre. Hoy… hoy ha intentado morder la puerta.» Te mira como se mira a un juez. «Dime que hay una cura. Dímelo aunque sea mentira.»',
    options: [
      { id: 'prometer_cura', label: 'Prometerle que buscarás la cura (y que sea verdad)', cost: 1, goto: 'casa_tomas',
        effects: [['flag', 'tomasResuelto'], ['flag', 'prometisteCura'], ['trust', 'tomas', 20], ['stat', 'promesas', 'la cura a Tomás'], ['cure', 'verdad'],
          ['log', 'narr', '«Elena, la de la planta, decía que había un protocolo. Si alguien puede, es ella. Encuéntrala.» Te da su linterna buena y la llave de su trastero.']] },
      { id: 'ayudar_tomas_mujer', label: 'Ayudarle a encerrarla bien y a despedirse', cost: 2, goto: 'casa_tomas',
        effects: [['flag', 'tomasResuelto'], ['trust', 'tomas', 25], ['stat', 'ayudaste', 'Tomás con su mujer'], ['fear', 10], ['item', 'tablones'],
          ['log', 'narr', 'Claváis la puerta entre los dos, en silencio, como quien construye un ataúd y una promesa a la vez.']] },
      { id: 'dejar_tomas', label: 'Irte. No es tu familia, no es tu problema', cost: 1, goto: 'calle',
        effects: [['flag', 'tomasResuelto'], ['flag', 'dejasteTomas'], ['trust', 'tomas', -20], ['place', 'calle'], ['fear', 6],
          ['log', 'narr', 'La tele sigue a todo volumen a tu espalda. El gruñido, también.']] },
    ],
  };

  SCENES.poligono = {
    title: 'Polígono y planta de biotecnología', place: 'poligono',
    art: function (s) { return { priority: s.day >= 2 ? 'peligro' : 'descubrimiento', actors: s.day >= 2 ? ['zombi'] : ['bruno', 'elena'], ono: s.day === 0 ? '¡ALTO!' : '¡GRRR!', bubble: s.day === 0 ? 'Circulen. No hay nada que ver.' : null }; },
    text: function (s) {
      return dia(s, [
        'El polígono huele a gasoil y a desinfectante. Furgonetas sin rotular entran y salen por una puerta lateral. Bruno, el guardia, fuma mirando a otro lado con disciplina profesional. Junto a la valla, una mujer con gorra roja discute con un militar de paisano: «¡Yo firmé ese protocolo, no me digas que está contenido!»',
        'La planta tiene las luces encendidas y nadie dentro que las apague. La valla está cortada por un sitio y remendada por otro. Bruno ya no fuma: vigila con la porra en la mano y cara de no haber dormido. «Anoche salieron tres furgonetas. No volvieron. Haz tus cuentas.»',
        'El ejército ha puesto un control en la rotonda y la planta queda dentro del cerco, como todo. Dentro de la valla se mueven siluetas con bata. Una lleva gorra roja. O la llevaba.',
        'La planta es ahora un mausoleo con aire acondicionado. El almacén lateral sigue cerrado con llave, y dentro, según Bruno, «lo que sea que empezara esto, en frío».',
        'Humo negro sobre la planta: alguien quema papeles, o la planta se quema sola. El almacén sigue ahí. La muestra, si sigue existiendo, está a una puerta de distancia.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (!s.flags.hablasteElena && s.npcs.elena.alive && s.day <= 1) o.push({ id: 'elena_poligono', label: 'Acercarte a la mujer de la gorra roja', cost: 1, goto: 'elena_escena', effects: [['met', 'elena']] });
      if (!s.flags.hablasteBruno) o.push({ id: 'bruno', label: 'Hablar con Bruno, el guardia', cost: 1, goto: 'poligono',
        effects: [['met', 'bruno'], ['flag', 'hablasteBruno'], ['clue', 'furgonetas que salieron de noche'],
          ['log', 'narr', '«Yo solo abro y cierro la barrera. Pero abrí tres veces la noche del escape y nadie me firmó el parte. Eso, en mi oficio, es una confesión.»']] });
      if (!s.cure.muestra && !s.flags.almacenAbierto) {
        if (s.items.includes('llave')) o.push({ id: 'almacen_llave', label: 'Abrir el almacén con la llave de la planta', cost: 1, goto: 'almacen',
          effects: [['flag', 'almacenAbierto']] });
        else o.push({ id: 'forzar_almacen', label: 'Forzar el almacén lateral', cost: 2, goto: 'almacen',
          effects: [['flag', 'almacenAbierto'], ['noise', 'poligono', 4], ['stat', 'robaste', 'el almacén de la planta'],
            ['log', 'mech', 'Forzar: ruido +4. ' + (E.hasTag(s, 'manitas') ? 'Manos de taller: limpio y rápido.' : 'La cerradura grita más que tú.')]] });
      }
      var r = registrar(s, 'poligono', ['reactivos', 'vendas', null], 'Registrar la garita y los contenedores');
      if (r) o.push(r);
      o = o.concat(exits([['calle', 'la calle', 'Volver a la calle', 2]]));
      return cap5(o);
    },
  };
  SCENES.elena_escena = {
    title: 'Elena, gorra roja', place: 'poligono',
    art: { priority: 'npc', actors: ['elena'], ono: null, bubble: 'No es un escape. Es una fuga. Y tiene cura.' },
    text: 'Elena tiene la gorra roja, las ojeras de tres días y la rabia de quien firmó algo que otros rompieron. «Trabajo en la planta. Trabajaba. El patógeno escapó por una válvula que yo misma marqué en rojo en el informe. Hay un protocolo de antídoto, una muestra en el almacén y un cuaderno con los datos. Lo que no hay es tiempo ni nadie al mando que quiera oírlo.» Te estudia. «¿Tú de qué lado estás?»',
    options: function (s) {
      return [
        { id: 'creer_elena', label: 'Creerla y ofrecerte a ayudar', cost: 1, goto: 'poligono',
          effects: [['flag', 'hablasteElena'], ['cure', 'verdad'], ['trust', 'elena', 20], ['stat', 'ayudaste', 'Elena'],
            ['log', 'narr', '«Entonces escucha: muestra del almacén, mi cuaderno y un laboratorio. Yo pongo la cabeza; tú pones las manos y las piernas.»']] },
        { id: 'dudar_elena', label: 'Pedirle pruebas antes de meterte en esto', cost: 1, goto: 'poligono',
          check: { label: 'Persuasión (que Elena te enseñe pruebas)', npc: 'elena', base: 44, threshold: 56,
            bonuses: [{ tag: 'medicina', value: 14, label: 'hablas su idioma' }, { tag: 'persuasion', value: 10, label: 'persuasión' }],
            successGoto: 'poligono', failGoto: 'poligono',
            successEffects: [['flag', 'hablasteElena'], ['cure', 'verdad'], ['trust', 'elena', 10],
              ['log', 'narr', 'Te enseña fotos en el móvil: la válvula, el parte, la firma de otro. «¿Suficiente? Pues a trabajar.»']],
            failEffects: [['flag', 'hablasteElena'], ['trust', 'elena', -8],
              ['log', 'narr', '«Pruebas. Claro. Vuelve cuando muerdan a alguien que quieras.» Se va hacia el hospital.']] } },
        { id: 'dejar_elena', label: 'Alejarte: esto te queda grande', cost: 1, goto: 'calle',
          effects: [['flag', 'hablasteElena'], ['place', 'calle'], ['fear', 5],
            ['log', 'narr', 'Su gorra roja se pierde entre las furgonetas. Algo te dice que volverá a cruzarse en tu camino, quieras o no.']] },
      ];
    },
  };
  SCENES.almacen = {
    title: 'Almacén de la planta', place: 'poligono',
    art: { priority: 'descubrimiento', actors: [], ono: '¡FSSSH!', bubble: null },
    text: 'El almacén huele a frío industrial y a ozono. Neveras con etiquetas azules, un registro de entradas abierto por la noche del escape y, en la nevera del fondo, viales alineados como soldados. Uno lleva una pegatina escrita a mano: «NO ABRIR SIN PROTOCOLO». Debajo, con otra letra: «perdón».',
    options: function (s) {
      var o = [];
      if (!s.cure.muestra) o.push({ id: 'coger_muestra', label: 'Coger la muestra del patógeno', cost: 1, goto: 'poligono',
        effects: [['item', 'muestra'], ['cure', 'muestra'], ['fear', 6],
          ['log', 'mech', 'Muestra conseguida. Sin datos ni laboratorio es solo un vial frío que da miedo.']] });
      var r = registrar(s, 'poligono', ['reactivos', 'llave', null], 'Registrar neveras y estanterías');
      if (r) o.push(r);
      o.push(combatOpt('guardia_almacen', 'Salir: algo con bata bloquea la puerta', 1, {
        enemy: 'Un técnico convertido', pulses: 8, noisePlace: 'poligono', noise: 3,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: 'poligono', partialGoto: 'poligono', loseGoto: 'calle',
        winEffects: [['fear', -4]], partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'El técnico te alcanzó entre las neveras.'], ['fear', 16], ['place', 'calle']],
      }));
      o.push({ id: 'salir_almacen', label: 'Salir sin tocar nada más', cost: 1, goto: 'poligono', effects: [] });
      return cap5(o);
    },
  };

  SCENES.hospital = {
    title: 'Hospital', place: 'hospital',
    art: function (s) { return { priority: s.npcs.elena.alive && s.day >= 2 ? 'npc' : 'estancia', actors: s.day >= 2 ? ['elena'] : [], ono: '¡PIIIP… PIIIP…', bubble: null }; },
    text: function (s) {
      return dia(s, [
        'Urgencias huele a desinfectante y a espera. Un celador repite que es «un brote de gripe agresiva» sin mirar a nadie. En la sala de espera, un hombre con la gorra de la planta duerme con la boca abierta y la piel gris. Nadie se sienta a su lado.',
        'El hospital es un barco que se hunde con buena megafonía: «Mantengan la calma» en bucle sobre camillas en el pasillo. Elena, gorra roja, ayuda a clasificar heridos como si aún tuviera un puesto. Quizá lo tiene: el de la única que sabe.',
        'Quedan dos plantas con luz y una con generador. El laboratorio del sótano sigue cerrado con llave y con frío dentro. En el tejado, el helicóptero sanitario espera un piloto que no viene.',
        'El hospital ya es un refugio con camas. Los heridos de verdad conviven con los que fingen estarlo para no salir. Elena duerme en una camilla con el cuaderno bajo la almohada, si aún duerme.',
        'Último día de hospital. Quien puede andar, se va. Quien no, se queda con quien se quede. El laboratorio del sótano zumba con el generador: una última oportunidad con luz azul.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.npcs.elena.alive && s.day >= 1 && !s.cure.cientifica) o.push({ id: 'elena_hospital', label: 'Hablar con Elena: la cura, en serio', cost: 1, goto: 'elena_cura', effects: [['met', 'elena']] });
      if (!s.cure.cuaderno) o.push({ id: 'taquilla_elena', label: 'Buscar la taquilla de Elena', cost: 2, goto: 'hospital',
        effects: [['item', 'cuaderno'], ['cure', 'cuaderno'], ['noise', 'hospital', 1],
          ['log', 'narr', s.npcs.elena.alive ? 'Elena te ve con su cuaderno y asiente: «Si me pasa algo, que no se pierda esto.»' : 'La taquilla de Elena: su gorra de repuesto, una foto y el cuaderno. La vía sigue viva aunque ella no.']] });
      var r = registrar(s, 'hospital', ['vendas', 'antibioticos', null], 'Registrar urgencias y almacenes');
      if (r) o.push(r);
      if (E.hasTag(s, 'medicina') && !s.flags.estabilizaste) o.push({ id: 'estabilizar', label: 'Estabilizar a un herido (enfermera)', cost: 2, goto: 'hospital',
        effects: [['flag', 'estabilizaste'], ['stat', 'ayudaste', 'un herido del hospital'], ['trust', 'elena', 15], ['fear', -6],
          ['log', 'narr', 'Manos que saben. El herido respira. Elena te mira como se mira a un colega, no a un extraño.']] });
      o.push({ id: 'laboratorio_ir', label: 'Bajar al laboratorio del sótano', cost: 1, move: true, goto: 'laboratorio', effects: [['place', 'laboratorio']] });
      if (o.length < 5) o.push({ id: 'volver_calle_hosp', label: 'Volver a la calle', cost: 2, move: true, goto: 'calle', effects: [['place', 'calle']] });
      return cap5(o);
    },
  };
  SCENES.elena_cura = {
    title: 'Elena y la cura', place: 'hospital',
    art: { priority: 'npc', actors: ['elena'], ono: null, bubble: 'Muestra, datos y laboratorio. Eso es todo. Eso es todo.' },
    text: function (s) {
      var falta = [];
      if (!s.cure.muestra) falta.push('la muestra del almacén');
      if (!s.cure.cuaderno) falta.push('mi cuaderno');
      return 'Elena despliega el protocolo sobre una camilla como un mapa del tesoro. «El antídoto existe sobre el papel. Para hacerlo real necesito tres cosas: la muestra, los datos y un laboratorio con frío y luz.» ' +
        (falta.length ? '«Nos falta ' + falta.join(' y ') + '.»' : '«Lo tenemos todo. Solo falta bajar al laboratorio y que nadie nos interrumpa. Ni vivos ni muertos.»') +
        ' Se ajusta la gorra roja. «Yo pongo la cabeza. Tú, que no me la quiten.»';
    },
    options: function (s) {
      return [
        { id: 'comprometer_elena', label: 'Comprometerte: tú traes lo que falta y la cubres', cost: 1, goto: 'hospital',
          check: { label: 'Persuasión (que Elena se comprometa)', npc: 'elena', base: 44, threshold: 58,
            bonuses: [{ flag: 'hablasteElena', value: 12, label: 'la creíste el día 0' }, { tag: 'medicina', value: 12, label: 'colega de oficio' }, { tag: 'persuasion', value: 10, label: 'persuasión' }, { item: 'muestra', value: 14, label: 'ya traes la muestra' }],
            successGoto: 'hospital', failGoto: 'hospital',
            successEffects: [['cure', 'cientifica'], ['cure', 'verdad'], ['trust', 'elena', 15], ['stat', 'promesas', 'cubrir a Elena'],
              ['log', 'narr', '«Trato. Si caigo yo, coges el cuaderno y buscas a Lucía, la farmacéutica. Ella puede intentarlo. Peor, pero puede.»']],
            failEffects: [['trust', 'elena', -5], ['log', 'narr', '«No me fío de los héroes de un día. Trae la muestra y hablamos.» Todavía puede salir bien, pero cada vez costará más.']] } },
        { id: 'preguntar_alternativa', label: 'Preguntarle qué pasa si ella no puede hacerlo', cost: 1, goto: 'hospital',
          effects: [['cure', 'verdad'], ['log', 'narr', '«Lucía, la farmacéutica, con mi cuaderno y reactivos. Tardaría más y saldría peor, pero saldría. Que nadie dependa de una sola persona: ni siquiera yo.»']] },
        { id: 'dejar_elena_cura', label: 'Dejarlo para luego', cost: 1, goto: 'hospital', effects: [['fear', 3]] },
      ];
    },
  };

  SCENES.colegio = {
    title: 'Colegio — refugio', place: 'colegio',
    art: { priority: 'npc', actors: ['sara'], ono: null, bubble: 'Aquí dormimos cuarenta. Roncamos en coro.' },
    text: function (s) {
      return dia(s, [
        'El colegio huele a tiza y a bocadillo. Hoy es solo un colegio, con un conserje que mira la radio como si le debiera dinero.',
        'El gimnasio del colegio es un refugio de colchonetas y mantas. Cuarenta personas y una lista de turnos en la pizarra. Sara entrevista a quien se deja; los niños dibujan zombis con sonrisas enormes, que es una forma de domarlos.',
        'El refugio del colegio tiene normas, cocina y un patio vigilado. También tiene miedo organizado, que es mejor que el otro. Dormir aquí es seguro; quedarse para siempre, imposible: la comida manda.',
        'Dos familias se han ido de noche hacia el cerco. Nadie sabe si llegaron. En la pizarra, alguien ha escrito: «DÍA 3. SEGUIMOS.» y debajo, con otra letra: «de momento».',
        'El colegio se vacía: cada grupo prepara su final. Quedan las colchonetas, los dibujos y una pizarra que nadie borra.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day >= 1 && !s.flags.ayudasteColegio) o.push({ id: 'ayudar_colegio', label: 'Ayudar en el refugio: guardia, cocina, niños', cost: 2, goto: 'colegio',
        effects: [['flag', 'ayudasteColegio'], ['stat', 'ayudaste', 'el refugio del colegio'], ['fear', -10], ['tired', 6],
          ['log', 'narr', 'Un niño te dibuja con capa. No tienes capa, pero el dibujo manda: esta noche duermes como héroe de primaria.']] });
      if (E.hasTag(s, 'persuasion') && s.day >= 2 && !s.flags.calmasteColegio) o.push({ id: 'calmar_colegio', label: 'Hablar al refugio y calmar el pánico (profesora)', cost: 1, goto: 'colegio',
        effects: [['flag', 'calmasteColegio'], ['fear', -12], ['trust', 'sara', 10],
          ['log', 'narr', 'Tu voz de aula funciona también para adultos aterrados. Sara lo graba todo: «Esto va en la crónica.»']] });
      var r = registrar(s, 'colegio', ['comida', 'vendas', null], 'Registrar cocina y enfermería del colegio');
      if (r) o.push(r);
      o = o.concat(exits([['bar', 'el bar'], ['calle', 'la calle']]));
      return cap5(o);
    },
  };

  SCENES.laboratorio = {
    title: 'Laboratorio del hospital', place: 'laboratorio',
    art: function (s) { return { priority: 'descubrimiento', actors: s.cure.cientifica ? ['elena'] : s.cure.alternativa ? ['lucia'] : [], ono: '¡PIIIP!', bubble: null }; },
    text: function (s) {
      var listo = (s.cure.muestra || s.cure.cuaderno) && (s.cure.cientifica || s.cure.alternativa);
      return 'El laboratorio del sótano zumba con el generador y huele a frío y a metal. Luz azul, neveras, una campana de extracción y el silencio de los sitios donde se decide el futuro con guantes de látex. ' +
        (listo ? 'Todo lo necesario está aquí, o casi: falta hacerlo, y que la ciudad aguante mientras tanto.' :
          'Sin muestra, sin datos o sin alguien que sepa, esto es solo una habitación fría con buena iluminación para morir.');
    },
    options: function (s) {
      var o = [];
      var puede = (s.cure.muestra || s.cure.cuaderno) && (s.cure.cientifica || s.cure.alternativa);
      if (puede && !s.cure.sintetizada) o.push({ id: 'sintetizar', label: 'Sintetizar la cura (defender el laboratorio mientras tanto)', cost: 2, goto: 'sintesis',
        effects: [['flag', 'sintesisEnMarcha']] });
      if (!s.cure.alternativa && !s.cure.cientifica && s.cure.cuaderno && s.items.includes('reactivos')) o.push({ id: 'lucia_alternativa', label: 'Traer a Lucía con el cuaderno y los reactivos', cost: 2, goto: 'laboratorio',
        effects: [['cure', 'alternativa'], ['trust', 'lucia', 10],
          ['log', 'mech', 'Vía alternativa activada: Lucía + cuaderno + reactivos. Más lenta y peor, pero la cura sigue siendo posible sin Elena.']] });
      var r = registrar(s, 'laboratorio', ['reactivos', 'vendas', null], 'Registrar neveras y armarios');
      if (r) o.push(r);
      o.push({ id: 'subir_hospital', label: 'Subir al hospital', cost: 1, move: true, goto: 'hospital', effects: [['place', 'hospital']] });
      return cap5(o);
    },
  };
  SCENES.sintesis = {
    title: 'La síntesis', place: 'laboratorio',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR! ¡PIIIP!', bubble: '¡No dejes que entren!' },
    text: 'La campana de extracción ruge, los viales cambian de color y, como si la ciudad lo oliera, algo empieza a golpear la puerta del laboratorio. Golpes con ritmo de hambre. Quien sintetiza no puede parar ahora; quien defiende eres tú.',
    options: [
      combatOpt('defender_lab', 'Defender la puerta del laboratorio', 1, {
        enemy: 'Zombis en la puerta del laboratorio', pulses: 10, noisePlace: 'laboratorio', noise: 3,
        actions: [{ id: 'empujon', partial: 5, total: 8 }, { id: 'cuerpo', partial: 6, total: 10 },
          { id: 'esquiva', partial: 5, total: 8 }, { id: 'huida', partial: 5, total: 9 }],
        winGoto: 'final_cura', partialGoto: 'final_cura', loseGoto: 'hospital',
        winEffects: [['cure', 'sintetizada'], ['fear', -10]],
        partialEffects: [['cure', 'sintetizada'], ['health', -12], ['fear', 10],
          ['log', 'danger', 'La cura sale, pero tú sales tocado y la puerta, astillada.']],
        loseEffects: [['health', -22, 'Entraron en el laboratorio.'], ['fear', 18], ['place', 'hospital'],
          ['log', 'danger', 'La síntesis se interrumpe. No se pierde todo: los datos quedan, y mañana es el último día.']],
      }),
      { id: 'barricar_lab', label: 'Barricar la puerta y ganar minutos', cost: 1, goto: 'sintesis',
        if: function (st) { return st.items.includes('tablones') && !st.flags.labBarricado; },
        effects: [['removeItem', 'tablones'], ['flag', 'labBarricado'], ['fear', -8], ['noise', 'laboratorio', 2],
          ['log', 'mech', 'Barricada: la puerta aguantará más. El martilleo, eso sí, llama a todo lo que quede en el hospital.']] },
      { id: 'abortar_sintesis', label: 'Abortar y huir con los datos', cost: 1, goto: 'hospital',
        if: function (st) { return st.day < 5; },
        effects: [['fear', 8], ['place', 'hospital'], ['log', 'narr', 'Sales por la puerta de servicio con el cuaderno contra el pecho. La cura espera; la horda, no.']] },
      { id: 'abortar_final', label: 'Abortar: ya no hay mañana para la cura', cost: 0, goto: 'final',
        if: function (st) { return st.day >= 5; },
        effects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Abortaste la síntesis al amanecer del día 5 y saliste con los datos, sin la cura.' }]] },
    ],
  };
  SCENES.final_cura = {
    title: 'La cura', place: 'laboratorio',
    art: { priority: 'descubrimiento', actors: [], ono: '¡PIIIP! ✓', bubble: null },
    text: 'El vial final es de un azul tan limpio que parece mentira en esta ciudad sucia. No es un milagro: es un protocolo que funciona, una dosis que se puede replicar y una noticia que el ejército no podrá tapar si llega a las radios correctas. Sara ya está grabando. Lucía llora riendo. La ciudad sigue rodeada, pero por primera vez el cerco tiene una puerta con tu nombre.',
    options: [
      { id: 'cerrar_cura', label: 'Entregar la cura y contar la historia entera', cost: 0, goto: 'final',
        effects: [['finish', { id: 'cura', title: 'La cura', cause: 'Sintetizaste el antídoto y la ciudad tuvo una salida.' }]] },
    ],
  };

  SCENES.cerco = {
    title: 'El cerco militar', place: 'cerco',
    art: { priority: 'peligro', actors: ['soldado'], ono: '¡ALTO! ¡NO CRUCEN!', bubble: 'Nadie sale. Órdenes.' },
    text: function (s) {
      if (s.day < 2) return 'Todavía no hay cerco: solo una rotonda, un control de tráfico raro y militares de paisano que fingen mirar el móvil. La ciudad aún cree que puede salir de sí misma.';
      return 'Vallas, focos, un blindado y soldados jóvenes con miedo dentro del uniforme. El cerco no es un muro: es una decisión con alambrada. Al otro lado, la carretera vacía y el mundo que sigue sin vosotros. Un altavoz repite que es por vuestra seguridad. Nadie dentro se lo cree ya.';
    },
    options: function (s) {
      var o = [];
      if (s.day >= 2) {
        o.push({ id: 'observar_cerco', label: 'Observar el cerco: turnos, puntos débiles', cost: 2, goto: 'cerco',
          effects: [['flag', 'conocesCerco'], ['clue', 'el cerco se refuerza al amanecer del día 5'],
            ['log', 'mech', 'El cerco se cierra del todo al amanecer del día 5. Después, ni cura ni huida: limpieza. El reloj manda.']] });
        o.push({ id: 'negociar_cerco', label: 'Negociar con el oficial: información por salida', cost: 1, goto: 'cerco',
          check: { label: 'Persuasión (oficial del cerco)', base: 30, threshold: 70,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'conocesCerco', value: 10, label: 'conoces sus turnos' }],
            successGoto: 'cerco', failGoto: 'cerco',
            successEffects: [['flag', 'oficialTeDebe'], ['log', 'narr', 'El oficial baja la voz: «Si traes algo que valga la pena, yo miro a otro lado una vez. Una.»']],
            failEffects: [['fear', 8], ['log', 'narr', '«Nadie sale. Órdenes.» Lo dice como quien se lo repite a sí mismo para creérselo.']] } });
      }
      o = o.concat(exits([['calle', 'la calle', 'Volver a la calle', 2]]));
      return cap5(o);
    },
  };

  // ================= NOCHE / DORMIR =================
  SCENES.noche = {
    title: 'Cae la noche', place: null,
    art: function (s) { return { priority: 'peligro', actors: [], ono: '¡GRRR…!', bubble: null }; },
    text: function (s) {
      var seguro = s.flags.casaBarricada && s.place === 'casa' || s.place === 'colegio' || s.place === 'bar' || s.flags.refugioFarmacia && s.place === 'farmacia';
      return 'La noche cae de golpe y la ciudad cambia de dueño. ' +
        (seguro ? 'Donde estás se puede dormir con la puerta cerrada y alguien de guardia. El cuerpo lo sabe y empieza a apagarse solo.' :
          'Donde estás no es un buen sitio para dormir, y lo sabes. Fuera, los ruidos ya no son de gente. Dormir aquí es una apuesta; seguir despierto, otra peor.') +
        ' Mañana será el día ' + (s.day + 1) + (s.day + 1 >= 5 ? ': el amanecer del desenlace.' : '.');
    },
    options: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' || (s.flags.refugioFarmacia && s.place === 'farmacia');
      var o = [
        { id: 'dormir', label: seguro ? 'Dormir aquí, a salvo' : 'Dormir aquí, sea lo que sea', cost: 0, goto: '__return__',
          effects: [['sleep', seguro ? 'seguro' : (s.place === 'casa' || s.place === 'farmacia' ? 'regular' : 'intemperie')]] },
      ];
      if (s.day < 4) o.push({ id: 'seguir_despierto', label: 'Seguir despierto unas horas más (miedo y errores)', cost: 0, goto: '__return__',
        effects: [['actions', 4], ['fear', 12], ['tired', 20], ['health', -4, 'El cuerpo dijo basta.'], ['log', 'mech', 'Robas horas a la noche: +4 acciones, miedo +12, cansancio +20. Mañana lo pagarás.']] });
      return o;
    },
  };

  // ================= BEATS DEL DIRECTOR =================
  SCENES.beat_furgonetas = {
    title: 'Por lo tanto… las furgonetas', place: 'calle',
    art: { priority: 'descubrimiento', actors: ['sara'], ono: '¡CLIC!', bubble: '¿Has visto eso? ¡Grábalo!' },
    text: 'Tres furgonetas sin rotular cruzan la calle en convoy, demasiado despacio para ser tráfico y demasiado rápido para ser otra cosa. Sara, la periodista, graba con el móvil desde el portal. «Esto no es un incidente», dice. «Esto es una evacuación de algo que no quieren que veamos.» Una de las furgonetas lleva el logotipo tapado con cinta. Debajo se lee, a medias: BIO—.',
    options: [
      { id: 'seguir_furgonetas', label: 'Seguir el convoy hasta el polígono', cost: 2, goto: 'poligono',
        effects: [['clue', 'convoy hacia la planta'], ['place', 'poligono'], ['fear', 5]] },
      { id: 'hablar_sara_beat', label: 'Quedarte con Sara y comparar notas', cost: 1, goto: '__return__',
        effects: [['met', 'sara'], ['flag', 'hablasteSara'], ['clue', 'la fuente de Sara dentro de la planta'], ['trust', 'sara', 10]] },
      { id: 'ignorar_furgonetas', label: 'Ignorarlo. Hoy ya has tenido suficiente', cost: 1, goto: '__return__',
        effects: [['fear', 4], ['log', 'info', 'Ignoras el indicio. El juego lo recuerda: es la tercera señal del día 0 que dejas pasar.']] },
    ],
  };
  SCENES.beat_brote = {
    title: 'Pero… el brote', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR! ¡CORRE!', bubble: null },
    text: 'Amanece el día 1 y la ciudad ya no finge. En la esquina, un hombre con la gorra de la planta se abalanza sobre un repartidor que grita que lo conoce, que es su primo. No es su primo ya. La gente corre. Tú estás demasiado cerca para fingir que no lo has visto.',
    options: [
      combatOpt('pelea_brote', 'Interponerte: empujar, golpear, lo que sea', 1, {
        enemy: 'El primer zombi, a plena luz', pulses: 7, noisePlace: 'calle', noise: 3,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: '__return__', partialGoto: '__return__', loseGoto: 'casa',
        winEffects: [['stat', 'ayudaste', 'el repartidor de la esquina'], ['fear', -4]],
        partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -16, 'El primer zombi te alcanzó.'], ['fear', 16], ['place', 'casa']],
      }),
      { id: 'huir_brote', label: 'Correr. Hoy no eres un héroe', cost: 1, goto: '__return__',
        effects: [['fear', 12], ['tired', 10], ['log', 'narr', 'Corres con los demás. Detrás, el grito se corta de una forma que no olvidarás.']] },
      { id: 'mirar_brote', label: 'Quedarte mirando: necesitas entenderlo', cost: 1, goto: '__return__',
        effects: [['clue', 'los mordidos se levantan en horas'], ['fear', 14],
          ['log', 'mech', 'Aprendes algo horrible y útil: no muerden por hambre. Muerden por contagio.']] },
    ],
  };
  SCENES.beat_cerco = {
    title: 'Por lo tanto… el cerco', place: 'calle',
    art: { priority: 'descubrimiento', actors: ['soldado'], ono: '¡ATENCIÓN!', bubble: 'La ciudad queda en cuarentena.' },
    text: 'Día 2. Los altavoces del ejército despiertan al barrio: «La ciudad queda en cuarentena. Nadie entra, nadie sale. Es por su seguridad.» En la rotonda ya hay vallas y focos. Marta, desde la puerta del bar, lo resume mejor que el altavoz: «Nos han encerrado con el problema y han tirado la llave fuera.»',
    options: [
      { id: 'ir_cerco_beat', label: 'Ir a ver el cerco con tus propios ojos', cost: 2, goto: 'cerco', effects: [['place', 'cerco'], ['clock', 'cerco', 2]] },
      { id: 'organizar_beat', label: 'Ayudar a organizar el barrio: refugios y turnos', cost: 2, goto: '__return__',
        effects: [['trust', 'marta', 12], ['trust', 'lucia', 8], ['stat', 'ayudaste', 'el barrio el día del cerco'], ['fear', -8]] },
      { id: 'buscar_elena_beat', label: 'Buscar a Elena: si hay cura, es ahora', cost: 2, goto: 'hospital', effects: [['place', 'hospital']] },
    ],
  };
  SCENES.beat_fractura = {
    title: 'Pero… la fractura', place: 'hospital',
    art: { priority: 'peligro', actors: ['elena', 'zombi'], ono: '¡ELENA!', bubble: '¡La taquilla! ¡El cuaderno!' },
    text: 'Día 3. El hospital pierde una planta entera en una hora: un paciente «estable» se levanta en la sala de espera y el pánico hace el resto. Elena queda atrapada entre camillas, con su gorra roja visible sobre la multitud. Te ve. «¡La taquilla!», grita. «¡Si no salgo, el cuaderno!»',
    options: [
      combatOpt('rescatar_elena', 'Abrirte paso hasta Elena', 1, {
        enemy: 'La sala de espera se levanta', pulses: 9, noisePlace: 'hospital', noise: 3,
        actions: [{ id: 'empujon', partial: 5, total: 8 }, { id: 'cuerpo', partial: 6, total: 10 },
          { id: 'esquiva', partial: 5, total: 8 }, { id: 'huida', partial: 5, total: 9 }],
        winGoto: 'hospital', partialGoto: 'hospital', loseGoto: 'calle',
        winEffects: [['trust', 'elena', 25], ['cure', 'cientifica'], ['stat', 'ayudaste', 'Elena en el hospital'],
          ['log', 'narr', 'La sacas de allí. «Vale», dice, sin aliento. «Tú mandas. Yo sintetizo.»']],
        partialEffects: [['health', -12], ['fear', 12], ['trust', 'elena', 15], ['cure', 'cientifica']],
        loseEffects: [['health', -20, 'La sala de espera te venció.'], ['fear', 18], ['place', 'calle'],
          ['npcAlive', 'elena', false], ['log', 'danger', 'Elena no sale del hospital. Su cuaderno sigue en la taquilla: la cura no muere con ella, pero ahora será más difícil.']],
      }),
      { id: 'cuaderno_beat', label: 'Ir a por el cuaderno de la taquilla', cost: 1, goto: 'hospital',
        effects: [['item', 'cuaderno'], ['cure', 'cuaderno'], ['npcAlive', 'elena', false], ['fear', 14],
          ['log', 'danger', 'Coges el cuaderno y su gorra de repuesto. Detrás, la sala de espera se apaga. Lucía tendrá que intentarlo con esto.']] },
      { id: 'huir_fractura', label: 'Huir del hospital', cost: 1, goto: 'calle',
        effects: [['npcAlive', 'elena', false], ['fear', 16], ['place', 'calle'],
          ['log', 'danger', 'Corres. La gorra roja se queda atrás. El cuaderno, en su taquilla, espera a quien vuelva a por él.']] },
    ],
  };
  SCENES.beat_sara = {
    title: 'Por lo tanto… Sara te busca', place: 'bar',
    art: { priority: 'npc', actors: ['sara'], ono: null, bubble: 'Te he estado buscando. Escucha.' },
    text: 'Sara te encuentra donde estés, con la libreta empapada y la grabadora en alto. «Llevo dos días juntando piezas y todas apuntan a lo mismo: la planta, Elena, una muestra y un protocolo. Si no lo persigues tú, no lo persigue nadie, y dentro de dos días el ejército limpia la ciudad con nosotros dentro.» Te deja una nota con tres nombres y una dirección. «No me hagas escribir tu obituario.»',
    options: [
      { id: 'aceptar_sara', label: 'Aceptar: perseguir la cura en serio', cost: 1, goto: '__return__',
        effects: [['cure', 'verdad'], ['trust', 'sara', 15], ['flag', 'saraTeEmpujo'],
          ['log', 'mech', 'El director garantiza el hilo: la verdad de la cura ya es tuya. Faltan muestra/datos y manos.']] },
      { id: 'preguntar_sara_elena', label: 'Preguntarle dónde está Elena exactamente', cost: 1, goto: '__return__',
        effects: [['cure', 'verdad'], ['trust', 'sara', 8],
          ['log', 'narr', '«Hospital, si sigue viva. Y si no, su taquilla. La gorra roja no se pierde: se hereda.»']] },
      { id: 'rechazar_sara', label: 'Rechazarlo: quieres salir, no salvar la ciudad', cost: 1, goto: '__return__',
        effects: [['trust', 'sara', -15], ['fear', 6],
          ['log', 'narr', 'Sara te mira como a un titular triste. «Entonces corre. Pero el cerco no tiene puerta, y lo sabes.»']] },
    ],
  };
  SCENES.beat_cuenta = {
    title: 'Pero… la cuenta atrás', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR! ¡GRRR!', bubble: null },
    text: 'Día 4. La horda deriva hacia el barrio siguiendo el ruido de cuatro días, y el ejército refuerza el cerco para el amanecer de mañana. Marta lo dice en la puerta del bar, con la cuchara en la mano como una batuta: «Hoy se decide. Mañana solo se cobra.» Lo que te falte para la cura, hoy o nunca.',
    options: [
      { id: 'preparar_final', label: 'Preparar el final: laboratorio, hoy', cost: 2, goto: 'laboratorio', effects: [['place', 'laboratorio']] },
      { id: 'buscar_falta', label: 'Buscar lo que te falta, sin parar', cost: 1, goto: '__return__', effects: [['fear', 6], ['clock', 'horda', 2]] },
      { id: 'despedirse', label: 'Despedirte de quien quede', cost: 1, goto: '__return__',
        effects: [['fear', -10], ['trust', 'marta', 10], ['trust', 'lucia', 10],
          ['log', 'narr', 'Abrazos con prisa, promesas con fecha de caducidad. La ciudad, un momento, vuelve a ser un barrio.']] },
    ],
  };

  // ================= DESENLACE FORZADO / FINAL =================
  SCENES.amanecer_final = {
    title: 'Amanecer del día 5', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi', 'soldado'], ono: '¡ALTO! ¡GRRR!', bubble: null },
    text: function (s) {
      var listo = (s.cure.muestra || s.cure.cuaderno) && (s.cure.cientifica || s.cure.alternativa);
      if (s.cure.sintetizada) return 'Amanece con la cura en la mano y las radios despertando. El cerco tendrá que abrirse o explicarse.';
      if (listo) return 'Amanece el día 5 con el cerco cerrándose y la horda en la calle. Tienes lo necesario para la cura y unas horas robadas al ejército. El laboratorio o nada.';
      return 'Amanece el día 5 y el cerco se cierra del todo. Sin la cura lista, la ciudad se decide entre la horda y el ejército, y tú estás en medio con lo que hayas conseguido estos días.';
    },
    options: function (s) {
      var listo = (s.cure.muestra || s.cure.cuaderno) && (s.cure.cientifica || s.cure.alternativa);
      var o = [];
      if (s.cure.sintetizada) o.push({ id: 'entregar_amanecer', label: 'Entregar la cura al amanecer', cost: 0, goto: 'final',
        effects: [['finish', { id: 'cura', title: 'La cura', cause: 'Sintetizaste el antídoto y la ciudad tuvo una salida.' }]] });
      else if (listo) o.push({ id: 'ultima_sintesis', label: 'Última síntesis en el laboratorio', cost: 0, goto: 'sintesis', effects: [] });
      else {
        o.push({ id: 'huir_cerco_final', label: 'Intentar cruzar el cerco', cost: 0, goto: 'final',
          check: { label: 'Huida final (cerco)', base: 34, threshold: 62,
            bonuses: [{ flag: 'conocesCerco', value: 16, label: 'conoces los turnos' }, { flag: 'oficialTeDebe', value: 22, label: 'el oficial te debe una' }, { tag: 'huida', value: 12, label: 'piernas/barrio' }],
            successGoto: 'final', failGoto: 'final',
            successEffects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco sin la cura. La ciudad quedó atrás.' }]],
            failEffects: [['finish', { id: 'muerte_cerco', title: 'El cerco', cause: 'El cerco no se abrió para ti.' }]] } });
        o.push({ id: 'quedarse_final', label: 'Quedarte con los tuyos hasta el final', cost: 0, goto: 'final',
          effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Elegiste no dejar a nadie atrás.' }]] });
      }
      return o;
    },
  };
  SCENES.final = {
    title: 'Última página', place: null,
    art: { priority: 'estancia', actors: [], ono: 'FIN', bubble: null },
    text: function (s) {
      var e = s.ending || { title: 'Fin', cause: '' };
      return e.title + '. ' + e.cause + '\n\n' + E.summary(s).join('\n');
    },
    options: [],
  };

  SCENES.encuentro = {
    title: '¡Que vienen!', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR!', bubble: null },
    text: 'El silencio se rompe por el sitio equivocado: entre dos coches, una figura se incorpora con la lentitud de quien ya no tiene prisa porque ya no tiene nada. Te ha olido. No hay negociación posible con eso; solo queda moverse, y rápido.',
    options: [
      combatOpt('pelea_encuentro', 'Plantarte: empujar, golpear, esquivar, huir', 0, {
        enemy: 'Un zombi que te ha olido', pulses: 8, noisePlace: 'calle', noise: 2,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: '__return__', partialGoto: '__return__', loseGoto: '__return__',
        winEffects: [['fear', -4], ['log', 'narr', 'Lo dejas atrás, entre los coches, mirando al cielo como si buscara algo. Sigues tu camino.']],
        partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -16, 'Te alcanzó en la calle.'], ['fear', 14]],
      }),
      { id: 'huir_encuentro', label: 'Echar a correr sin mirar atrás', cost: 1, goto: '__return__',
        check: { label: 'Huida (encuentro)', base: 40, threshold: 56,
          bonuses: [{ tag: 'huida', value: 16, label: 'piernas/barrio' }, { tag: 'calma', value: 8, label: 'sangre fría' }],
          successGoto: '__return__', failGoto: '__return__',
          successEffects: [['fear', 8], ['tired', 10], ['log', 'narr', 'Corres hasta que el gruñido se queda en otra calle. Las piernas, hoy, han hecho su trabajo.']],
          failEffects: [['health', -12, 'Te agarró de la mochila.'], ['fear', 14], ['log', 'danger', 'Te sueltas dejando media mochila en sus manos. Duele todo menos el orgullo: eso también.']] } },
    ],
  };

  // ================= DIRECTOR =================
  var DIRECTOR = [
    { id: 'furgonetas', kind: 'por_lo_tanto', once: true, scene: 'beat_furgonetas',
      why: 'día 0, tarde: el origen deja su señal aunque no la persigas.',
      when: function (s) { return s.day === 0 && s.actionsLeft <= 7 && s.sceneId !== 'inicio'; } },
    { id: 'brote', kind: 'pero', once: true, scene: 'beat_brote',
      why: 'día 1: el brote se hace visible y te toca de cerca.',
      when: function (s) { return s.day === 1; } },
    { id: 'cerco', kind: 'por_lo_tanto', once: true, scene: 'beat_cerco',
      why: 'día 2: el ejército cierra la ciudad.',
      when: function (s) { return s.day === 2; } },
    { id: 'fractura', kind: 'pero', once: true, scene: 'beat_fractura',
      why: 'día 3: Elena queda atrapada; su hilo entra en crisis.',
      when: function (s) { return s.day === 3 && s.npcs.elena.alive; } },
    { id: 'sara_busca', kind: 'por_lo_tanto', once: true, scene: 'beat_sara',
      why: 'el hilo de la cura no puede morir por inacción: Sara te busca.',
      when: function (s) { return s.day >= 3 && !s.cure.verdad; } },
    { id: 'cuenta_atras', kind: 'pero', once: true, scene: 'beat_cuenta',
      why: 'día 4: horda y cerco fuerzan la decisión.',
      when: function (s) { return s.day === 4; } },
  ];

  E.registerOrigin({
    id: 'laboratorio', name: 'Laboratorio', accent: '#2470ff',
    startScene: 'inicio', startPlace: 'casa',
    npcs: NPCS, places: PLACES, items: ITEMS, scenes: SCENES, director: DIRECTOR,
    thread: [['verdad', 'Saber la verdad de la planta'], ['muestra', 'La muestra del patógeno'],
      ['cuaderno', 'El cuaderno de Elena'], ['cientifica', 'Elena comprometida'],
      ['alternativa', 'Vía alternativa: Lucía con reactivos'], ['sintetizada', 'Cura sintetizada']],
    routes: ['La cura: muestra o cuaderno, Elena (o Lucía, si Elena no puede) y el laboratorio del hospital.',
      'Cruzar el cerco al amanecer del día 5: posible, amargo y sin cura para los que quedan.'],
  });
})(typeof window !== 'undefined' ? window : globalThis);
