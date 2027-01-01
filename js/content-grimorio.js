// ¡Que vienen! 4.0 — contenido del origen GRIMORIO (final: el contrahechizo
// o cruzar el cerco). Único origen con sobrenatural explícito: alguien leyó
// el hechizo equivocado y los muertos obedecen una llamada. Escenas como
// datos para el director de js/engine.js, misma forma que content-lab.js.
//
// El motor usa state.cure con claves fijas; aquí significan:
//   verdad       = sabes que Darío leyó el hechizo
//   muestra      = el grimorio, en tus manos
//   cuaderno     = el contrahechizo, transcrito y legible
//   cientifica   = Inés, la bibliotecaria, comprometida a leerlo
//   alternativa  = el padre Ruiz acepta ser la vía alternativa
//   laboratorio  = el lugar del ritual, preparado (velas, sal, círculo)
//   sintetizada  = el contrahechizo ha sido leído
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
  // De noche la llamada de los muertos sube: registrar hace más ruido.
  function registrar(s, place, loot, label) {
    var p = s.places[place];
    if (p.looted >= loot.length) return null;
    var item = loot[p.looted];
    var noise = E.hasTag(s, 'barrio') ? 1 : 2;
    if (E.phaseOf(s) === 'noche' || E.phaseOf(s) === 'anochecer') noise += 1;
    return { id: 'registrar_' + place, label: (label || 'Registrar a fondo') +
        (p.looted === 1 ? ' (ya revolviste aquí; queda poco)' : p.looted >= 2 ? ' (ya casi no queda nada)' : ''),
      cost: 2, goto: place,
      effects: [['loot', place], ['noise', place, noise]].concat(item ? [['item', item]] : [['log', 'info', 'Solo polvo, papeles y un olor a incienso viejo que no debería estar aquí.']]) };
  }
  function combatOpt(id, label, cost, spec) { return { id: id, label: label, cost: cost, combat: spec }; }
  // Spec de combate por ritmo: disparo solo con pistola y balas; objeto
  // solo si llevas algo que tirar o hacer sonar (sal, campana, velas).
  function spec(s, enemy, pulses, noisePlace, winGoto, partialGoto, loseGoto, fx) {
    fx = fx || {};
    var duro = pulses >= 9;
    var actions = [
      { id: 'empujon', partial: duro ? 5 : 4, total: duro ? 8 : 7 },
      { id: 'cuerpo', partial: duro ? 6 : 5, total: duro ? 10 : 9 },
      { id: 'esquiva', partial: duro ? 5 : 4, total: duro ? 8 : 7 },
      { id: 'huida', partial: duro ? 5 : 4, total: duro ? 9 : 8 },
    ];
    if (s.items.includes('pistola') && s.items.includes('balas')) {
      actions.push({ id: 'disparo', partial: 5, total: 9 });
    }
    if (s.items.includes('sal') || s.items.includes('campana')) {
      actions.push({ id: 'objeto', partial: 4, total: 7 });
    }
    return { enemy: enemy, pulses: pulses, noisePlace: noisePlace, noise: fx.noise || 2,
      actions: actions, winGoto: winGoto, partialGoto: partialGoto, loseGoto: loseGoto,
      winEffects: fx.win || [['fear', -4]],
      partialEffects: fx.partial || [['health', -8], ['fear', 10]],
      loseEffects: fx.lose || [['health', -18, 'Te alcanzó.'], ['fear', 16]] };
  }
  function dia(s, arr) { return arr[Math.min(s.day, arr.length - 1)]; }
  // Máximo 5 opciones, garantizando al menos una salida si la hay.
  function cap5(o) {
    if (o.length <= 5) return o;
    var nonExit = o.filter(function (x) { return !x.move; });
    var exit = o.filter(function (x) { return x.move; });
    var out = nonExit.slice(0, exit.length >= 3 ? 2 : exit.length === 2 ? 3 : exit.length ? 4 : 5);
    return out.concat(exit.slice(0, 5 - out.length));
  }
  // ¿Está lista la vía del ritual inverso?
  function puedeLeerRitual(s) {
    // Inés y Darío pueden leer del grimorio; el padre Ruiz, vía alternativa,
    // necesita la transcripción (y el precio será mayor).
    return !!((s.cure.muestra && s.cure.cientifica) ||
      (s.cure.cuaderno && (s.cure.cientifica || s.cure.alternativa)) ||
      (s.cure.muestra && s.companion === 'dario'));
  }
  function ritualListo(s) {
    return puedeLeerRitual(s) && s.cure.laboratorio;
  }
  // ¿Está preparada de verdad la huida cruzando el cerco?
  function huidaPreparada(s) {
    return !!(s.flags.tunelPreparado || s.items.includes('pase_convoy') ||
      s.flags.convoyAcordado || (s.flags.distraccionPreparada && s.flags.conocesCerco));
  }

  var NPCS = {
    ines: { name: 'Inés, la bibliotecaria', trust0: 42, look: 'gafas de media luna, moño con un lápiz clavado', fear: 'que el libro la lea a ella', secret: 'catalogó el grimorio como «fondo antiguo» y no avisó a nadie' },
    dario: { name: 'Darío, el que leyó el hechizo', trust0: 34, look: 'joven, ojeras de tres noches, manos manchadas de tinta', fear: 'que la llamada aprenda su nombre del todo', secret: 'leyó la página en voz alta para impresionar a alguien' },
    ruiz: { name: 'Padre Ruiz', trust0: 38, look: 'sotana remangada, manos de albañil', fear: 'creer demasiado tarde', secret: 'dejó de creer hace años; lo disimula con obras en la iglesia' },
    lucia: { name: 'Lucía, la farmacéutica', trust0: 45, look: 'gafas, bata, pelo recogido', fear: 'que descubran a su marido', secret: 'su marido volvió a casa recitando algo dormido y ya no despertó' },
    tomas: { name: 'Tomás, tu vecino', trust0: 50, look: 'chaleco de bolsillos, linterna en la frente', fear: 'que le pase algo a su mujer', secret: 'guarda comida para un mes y una escopeta que no sabe usar' },
    marta: { name: 'Marta, la del bar', trust0: 55, look: 'moño, delantal, voz de sargento', fear: 'quedarse sola en el bar', secret: 'esconde a su hermano desertor en el almacén' },
    hector: { name: 'Héctor, cabo del cerco', trust0: 30, look: 'uniforme arrugado, barba de guardia larga', fear: 'que le ordenen disparar a vecinos', secret: 'su hermana vive dentro del cerco' },
    noa: { name: 'Noa, la mensajera', trust0: 48, look: 'quince años, mochila enorme, zapatillas rotas', fear: 'que los adultos dejen de contar con ella', secret: 'conoce el túnel de servicio del colegio' },
  };
  var PLACES = {
    casa: { name: 'Tu casa', known0: true, x: 1, y: 2 },
    calle: { name: 'La calle', known0: true, x: 2, y: 2 },
    farmacia: { name: 'Farmacia de Lucía', known0: true, x: 3, y: 2 },
    bar: { name: 'Bar de Marta', known0: true, x: 4, y: 2 },
    biblioteca: { name: 'La biblioteca', known0: true, x: 2, y: 1 },
    casa_vieja: { name: 'La casa vieja de Darío', known0: true, x: 1, y: 1 },
    iglesia: { name: 'La iglesia', known0: true, x: 3, y: 1 },
    colegio: { name: 'Colegio (refugio)', x: 4, y: 1 },
    bosque: { name: 'El bosque', x: 0, y: 0 },
    cerco: { name: 'El cerco militar', x: 0, y: 2 },
  };
  var ITEMS = {
    reloj: { name: 'Reloj de pulsera', desc: 'Sabes la hora exacta. Las campanas, últimamente, no la saben.' },
    linterna: { name: 'Linterna', desc: 'De noche ves; también te ven. Aun así, mejor que a ciegas.' },
    comida: { name: 'Comida enlatada', desc: 'Calma el estómago y, un poco, la cabeza. También sirve para negociar.' },
    antibioticos: { name: 'Antibióticos', desc: 'Para heridas e infecciones normales. Contra la llamada, nada.' },
    sarten: { name: 'Sartén de hierro', desc: 'Hierro macizo. En la mano pesa como una promesa; al golpear, suena a campana pequeña.' },
    pistola: { name: 'Pistola', desc: 'Cada tiro lo oye el barrio entero. Y lo otro también.' },
    balas: { name: 'Balas', desc: 'Sin esto, la pistola es un pisapapeles con gatillo.' },
    tablones: { name: 'Tablones y clavos', desc: 'Barricar una puerta o apuntalar un túnel. Una vez.' },
    radio: { name: 'Radio a pilas', desc: 'Locuciones, rumores y, a veces, una voz que recita entre interferencias.' },
    vendas: { name: 'Vendas', desc: 'Curarte una herida antes de que sea un problema.' },
    grimorio: { name: 'El grimorio', desc: 'Piel oscura, cierres de latón, páginas que pesan más que el libro. La mitad del contrahechizo.' },
    transcripcion: { name: 'Transcripción del contrahechizo', desc: 'La página, copiada letra a letra por una mano que temblaba. La otra mitad.' },
    velas: { name: 'Velas de cera', desc: 'Para el círculo del ritual. También para ver sin que te vean tanto.' },
    sal: { name: 'Sal gruesa', desc: 'Un puñado en la cara de un muerto lo desorienta. Una línea en el suelo, lo detiene. Dicen.' },
    campana: { name: 'Campana de mano', desc: 'Su tañido rompe la llamada un momento. También sirve de distracción en el cerco.' },
    llave_biblioteca: { name: 'Llave de la biblioteca', desc: 'Abre el fondo antiguo y la puerta trasera. Inés la guarda como un secreto.' },
    incienso: { name: 'Incienso', desc: 'Huele como la casa vieja. En el ritual, marca el círculo; en la calle, te marca a ti.' },
    pase_convoy: { name: 'Pase del convoy', desc: 'Un papel firmado por Héctor. Al otro lado del cerco, eso es casi una vida.' },
    mapa_tunel: { name: 'Mapa del túnel', desc: 'Dibujado por Noa en una servilleta: colegio, colector, salida tras el cerco.' },
  };

  var SCENES = {};

  // ================= INICIO / DÍA 0 =================
  SCENES.inicio = {
    title: 'Día 0 — Tu cocina', place: 'casa',
    art: { priority: 'estancia', actors: [], image: 'casa', ono: '¡DON… DON…!', bubble: '…las campanas, sin viento…' },
    text: 'Las campanas de la iglesia suenan a deshora y sin viento, tres golpes lentos que no son de misa ni de entierro. La radio de la cocina lo comenta entre risas: «…y en el barrio, los cuervos llevan toda la mañana quietos en los tejados, mirando. Cosas del otoño, suponemos». El café se te enfría en la mano. En el grupo del barrio, alguien escribe: «¿Habéis olido lo de la casa vieja? Incienso, a estas horas». Nadie contesta. Luego, tres personas escriben a la vez.',
    options: [
      { id: 'escuchar', label: 'Escuchar la radio hasta que digan algo de verdad', cost: 1, goto: 'calle',
        effects: [['clue', 'campanas sin viento'], ['item', 'radio'], ['place', 'calle'],
          ['log', 'info', 'El locutor bromea con los cuervos. La segunda vez que lo repite, ya no se ríe.']] },
      { id: 'ventana', label: 'Mirar por la ventana: los cuervos, la casa vieja', cost: 1, goto: 'calle',
        effects: [['clue', 'cuervos quietos mirando'], ['place', 'calle'],
          ['log', 'info', 'Una docena de cuervos en el tejado de enfrente, todos mirando hacia la casa vieja. Ni uno se mueve.']] },
      { id: 'preparar', label: 'Preparar la mochila antes de salir', cost: 1, goto: 'casa',
        effects: [['item', 'reloj'], ['item', 'linterna'], ['log', 'info', 'Reloj, linterna, agua. Manías de persona normal, de momento.']] },
      { id: 'salir', label: 'Salir a la calle como si fuera un día normal', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 3]] },
    ],
  };

  // ================= LUGARES (hub narrativo) =================
  SCENES.casa = {
    title: 'Tu casa', place: 'casa',
    art: function (s) { return { priority: 'estancia', actors: s.companion ? [s.companion] : [], image: 'casa', ono: s.day >= 2 ? '¡TOC… TOC…' : null, bubble: null }; },
    text: function (s) {
      return dia(s, [
        'Tu casa huele a café y a normalidad. Por la ventana se ve la casa vieja, al final de la calle, con las persianas cerradas y un hilo de humo de incienso saliendo por una rendija. Los cuervos siguen en el tejado de enfrente. No miran a la calle: miran hacia allí.',
        'La casa ya no parece un refugio: parece un sitio donde esperar. Fuera, alguien recita algo en voz baja y se calla de golpe. En la puerta, arañazos que ayer no estaban. O sí estaban y no quisiste verlos.',
        'El cerco ha convertido tu casa en una isla. Queda lo que queda en la despensa y el silencio de los vecinos que ya no ponen la tele. De noche, las campanas suenan una vez, sin viento y sin mano.',
        'La casa cruje de noche como si respirara. Cada ruido de la escalera es una pregunta, y algunas preguntas ya saben tu nombre. Barricar, descansar o salir. No queda mucho más.',
        'Último día en esta casa, pase lo que pase. Las paredes guardan la forma de una vida que ya no vuelve. Lo que hagas hoy decide cómo sales de aquí, y si sales siendo tú.',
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
      if (s.items.includes('sal') && !s.flags.salPuerta) o.push({ id: 'sal_puerta', label: 'Trazar una línea de sal en la puerta', cost: 1, goto: 'casa',
        effects: [['flag', 'salPuerta'], ['fear', -10],
          ['log', 'narr', 'No sabes si funciona. Pero anoche, lo que arañaba la puerta se detuvo justo ahí, y eso ya es un dato.']] });
      o.push({ id: 'descansar', label: 'Descansar un rato en el sofá', cost: 2, goto: 'casa',
        effects: [['tired', -30], ['fear', -6]] });
      o = o.concat(exits([['calle', 'la calle']]));
      return cap5(o);
    },
  };

  SCENES.calle = {
    title: 'La calle', place: 'calle',
    art: function (s) {
      return { priority: s.day >= 1 ? 'peligro' : 'estancia',
        actors: s.day >= 1 ? ['zombi1'] : ['tomas'], image: 'calle',
        ono: s.day === 0 ? '¡DON…!' : s.day >= 3 ? '¡GRRR!' : '¡EH!',
        bubble: s.day === 0 ? (s.flags.hablasteTomas0 ? 'Anoche recitaba dormido. En latín, creo.' : '¿Has oído las campanas? Sin viento.') : null };
    },
    text: function (s) {
      return dia(s, [
        'La calle finge normalidad con demasiado esfuerzo. Tomás, tu vecino, riega unas plantas ya regadas y mira hacia la casa vieja, que huele a incienso con las persianas cerradas. Los cuervos no se mueven de los tejados. En la farmacia, Lucía baja la persiana a una hora en la que nunca la baja, y el padre Ruiz cruza la plaza mirando la torre de la iglesia como quien mira una deuda.',
        'La calle ya no finge. Hay una maleta abierta en la acera, un coche con las puertas abiertas y, al fondo, alguien que camina como si le hubieran quitado el manual de instrucciones del cuerpo. Camina hacia la casa vieja. Todos caminan, despacio, hacia la casa vieja.',
        'Barricadas de contenedores, un todoterreno militar a lo lejos y el zumbido de un helicóptero que no aterriza. El ejército ha dibujado un círculo alrededor de la ciudad. Dentro del círculo, los muertos dibujan otro, más pequeño, alrededor de la casa vieja.',
        'La calle es de quien la cruza rápido y sin hacer ruido. Grupos pequeños, miradas largas, nadie saluda ya. De noche se oye la llamada: no es un sonido, es la sensación de que alguien te nombra desde muy lejos.',
        'Humo en dos direcciones y la horda derivando hacia el ruido de anoche. Hoy la calle no es un lugar: es una cuenta atrás con aceras y cuervos de testigos.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 0 && !s.flags.hablasteTomas0) o.push({ id: 'tomas0', label: 'Preguntarle a Tomás qué ha oído', cost: 1, goto: 'calle',
        effects: [['met', 'tomas'], ['flag', 'hablasteTomas0'], ['clue', 'un vecino que recita dormido'],
          ['log', 'narr', '«El marido de Lucía recitaba anoche dormido, en un idioma que no era el suyo. Y Darío, el de la casa vieja, lleva tres días sin salir. Huele a incienso hasta aquí.»']] });
      if (s.day >= 1 && (s.places.calle.noise >= 3 || E.phaseOf(s) === 'noche' || E.phaseOf(s) === 'anochecer') && !s.flags.emboscadaCalle) {
        o.push(combatOpt('emboscada', 'Cruzar entre los coches (algo se mueve ahí)', 1,
          spec(s, 'Un muerto entre los coches', 7, 'calle', 'calle', 'calle', 'casa', { noise: 2,
            win: [['flag', 'emboscadaCalle'], ['fear', -4]],
            partial: [['flag', 'emboscadaCalle'], ['health', -8], ['fear', 8]],
            lose: [['flag', 'emboscadaCalle'], ['health', -16, 'Te alcanzó entre los coches.'], ['fear', 14], ['place', 'casa']] })));
      }
      if (s.day >= 2) o.push({ id: 'atajo_callejon', label: 'Atajar por el callejón de la biblioteca', cost: 1, goto: 'encuentro',
        effects: [['place', 'calle'], ['log', 'info', 'El callejón acorta el camino. También acorta otras cosas.']] });
      var r = registrar(s, 'calle', ['tablones', 'balas', null], 'Registrar el coche abandonado y los contenedores');
      if (s.day >= 1 && r) o.push(r);
      o = o.concat(exits([['farmacia', 'la farmacia'], ['casa', 'tu casa'], ['casa_vieja', 'la casa vieja'], ['biblioteca', 'la biblioteca']]));
      if (o.length < 5) o.push({ id: 'cerco_ir', label: 'Ir hacia el cerco militar', cost: 2, move: true, goto: 'cerco', effects: [['place', 'cerco']] });
      return cap5(o);
    },
  };

  // Encuentro reutilizable: vuelve a donde ibas con __return__.
  SCENES.encuentro = {
    title: 'Algo en el callejón', place: null,
    art: { priority: 'peligro', actors: ['zombi2'], image: 'calle', ono: '¡GRRR…!', bubble: null },
    text: 'El callejón huele a incienso y a humedad. A mitad de camino, una figura se gira hacia ti con la lentitud de quien escucha una voz que tú no oyes. Tiene las manos manchadas de tinta, como Darío. No es Darío. Ya no es nadie, y aun así viene hacia ti llamándote por un nombre que casi es el tuyo.',
    options: function (s) {
      var o = [
        combatOpt('pelea_encuentro', 'Hacerle frente en el callejón', 1,
          spec(s, 'El muerto del callejón', 8, 'calle', '__return__', '__return__', 'casa', { noise: 2,
            win: [['fear', -4], ['log', 'narr', 'Cae y, por un segundo, parece solo una persona dormida. Luego recuerdas que no duermen.']],
            partial: [['health', -10], ['fear', 12]],
            lose: [['health', -18, 'El muerto del callejón te alcanzó.'], ['fear', 16], ['place', 'casa']] })),
      ];
      if (s.items.includes('campana') || s.items.includes('sal')) {
        o.push(combatOpt('objeto_encuentro', 'Romperle la frase: campana o sal, y pasar', 1,
          spec(s, 'El muerto del callejón, distraído', 7, 'calle', '__return__', '__return__', 'casa', { noise: 2,
            win: [['fear', 4], ['log', 'narr', 'El tañido o la sal lo detienen como una mano en el pecho. Pasas pegado a la pared mientras él escucha otra cosa.']],
            partial: [['health', -8], ['fear', 12]],
            lose: [['health', -16, 'Te agarró en el callejón.'], ['fear', 16], ['place', 'casa']] })));
      }
      o.push(combatOpt('huir_encuentro', 'Retroceder y correr sin darle la espalda', 1,
        spec(s, 'El muerto del callejón, detrás de ti', 7, 'calle', '__return__', '__return__', 'casa', { noise: 2,
          win: [['fear', 6], ['log', 'narr', 'Corres y él se queda mirando el sitio donde estabas, como si la llamada tardara en actualizarse.']],
          partial: [['health', -8], ['fear', 14], ['tired', 10]],
          lose: [['health', -18, 'Te alcanzó corriendo.'], ['fear', 16], ['place', 'casa']] })));
      return o;
    },
  };

  SCENES.farmacia = {
    title: 'Farmacia de Lucía', place: 'farmacia',
    art: function (s) {
      return { priority: 'npc', actors: ['lucia'], image: 'farmacia', ono: '¡CLANC!',
        bubble: s.day === 0 ? '¿Tú también con lo de las campanas?' : 'No te acerques a la puerta de atrás.' };
    },
    text: function (s) {
      if (!s.npcs.lucia.alive) return 'La farmacia está abierta de par en par y vacía de una forma que duele. La persiana, arrancada. Detrás del mostrador, la bata de Lucía doblada con cuidado, como si fuera a volver. Nadie va a volver. En el cristal, alguien ha escrito con el dedo, en el polvo: una palabra que no terminas de leer.';
      return dia(s, [
        'La farmacia huele a alcohol y a cerrado. Lucía ha bajado la persiana hasta la cintura y habla por el hueco, con la bata abrochada hasta arriba. «Mi marido volvió anoche de casa de Darío con fiebre, recitando algo dormido. Está descansando atrás. No entres, por favor. Y no hagas ruido.» Detrás de ella, entre estanterías, algo se mueve con la lentitud de quien escucha otra voz.',
        'Lucía te mira a través del cristal con los ojos de quien no ha dormido. La persiana está a medio bajar y hay una silla atrancando la puerta de atrás. «Sigue durmiendo», dice, demasiado rápido. «A veces dice palabras. No son suyas.» En el mostrador, antibióticos y velas de cera de las de antes.',
        'La farmacia se ha convertido en un puesto de socorro sin permiso: vendas, suero, gente sentada en el suelo. Lucía manda con voz baja y manos firmes. Atrás, la puerta sigue atrancada y con una línea de sal en el umbral. Nadie pregunta ya qué hay detrás. Todos lo saben.',
        'Quedan cuatro estanterías y Lucía. Lo demás se lo ha llevado la ciudad. Ella sigue repartiendo lo poco que hay con una libreta de nombres, como si apuntarlo lo hiciera justo. «Si lo del libro se puede deshacer, deshazlo. Por él.»',
        'Lucía ha hecho las maletas: una mochila, la libreta y la foto de su marido. «Hoy decido si me voy o si me quedo a terminar esto», dice. Te mira. «Depende de lo que traigas tú.»',
      ]);
    },
    options: function (s) {
      var o = [];
      var lucia = s.npcs.lucia;
      if (lucia.alive) {
        if (s.day === 0 && !s.flags.avisasteLucia) o.push({ id: 'avisar_lucia', label: 'Avisarle de las campanas y de lo que oíste', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (avisar a Lucía)', npc: 'lucia', base: 45, threshold: 55,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'percepcion', value: 6, label: 'detalles que solo tú oíste' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', 20], ['stat', 'ayudaste', 'Lucía'],
              ['log', 'narr', 'Lucía deja de reírse a mitad de risa. «Mi marido me dijo que si empezaba a recitar, no abriera la puerta de atrás. Pensé que era la fiebre.»']],
            failEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', -5],
              ['log', 'narr', '«Estás viendo series, cariño.» Cierra la persiana un palmo más. Pero no del todo.']] } });
        if (!s.items.includes('antibioticos') && !s.flags.antibioticosDados) o.push({ id: 'pedir_antibioticos', label: 'Pedirle antibióticos y contarle la verdad', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (antibióticos)', npc: 'lucia', base: 40, threshold: 60,
            bonuses: [{ flag: 'avisasteLucia', value: 20, label: 'la avisaste' }, { tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'medicina', value: 10, label: 'sabes de qué hablas' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['item', 'antibioticos'], ['flag', 'antibioticosDados'], ['trust', 'lucia', 8], ['cure', 'verdad'],
              ['log', 'narr', 'Te da la caja y, bajando la voz: «Estuvo en casa de Darío la noche que empezaron las campanas. Si alguien sabe qué es esto, es Inés, la de la biblioteca. Ella le prestó el libro.»']],
            failEffects: [['trust', 'lucia', -4], ['log', 'narr', '«No puedo. Si se despierta recitando…» Te pide que te vayas. La puerta de atrás hace un ruido pequeño y horrible.']] } });
        if (!s.items.includes('velas') && !s.flags.velasDadas) o.push({ id: 'pedir_velas', label: 'Pedirle velas de cera y sal gruesa', cost: 1, goto: 'farmacia',
          effects: [['item', 'velas'], ['item', 'sal'], ['flag', 'velasDadas'], ['trust', 'lucia', 4],
            ['log', 'narr', '«Velas y sal. Como mi abuela.» Te las da sin reírse. «Ella decía que la sal en la puerta y la vela en la ventana. Por si acaso, ¿no?»']] });
        if (s.items.includes('comida')) o.push({ id: 'intercambio_lucia', label: 'Ofrecerle comida a cambio de medicinas y refugio', cost: 1, goto: 'farmacia',
          effects: [['removeItem', 'comida'], ['item', 'vendas'], ['trust', 'lucia', 14], ['flag', 'refugioFarmacia'],
            ['log', 'narr', 'Acepta la comida, no tu linterna: «La necesitarás.» Menú degustación del fin del mundo, dice, y se ríe por primera vez en días.']] });
        if (s.day >= 1 && !s.flags.maridoResuelto) o.push({ id: 'preguntar_marido', label: 'Preguntarle por su marido, sin rodeos', cost: 1, goto: 'marido_escena',
          effects: [['met', 'lucia']] });
        if (!s.flags.maridoResuelto && s.day >= 1) o.push({ id: 'colarse_farmacia', label: 'Colarte por la puerta trasera mientras habla', cost: 2, goto: 'farmacia_trasera',
          effects: [['noise', 'farmacia', 3], ['trust', 'lucia', -25], ['stat', 'robaste', 'la farmacia de Lucía'], ['flag', 'robasteFarmacia']] });
      } else {
        var r = registrar(s, 'farmacia', ['antibioticos', 'velas', null], 'Registrar la farmacia vacía');
        if (r) o.push(r);
      }
      o = o.concat(exits([['calle', 'la calle'], ['bar', 'el bar de Marta'], ['iglesia', 'la iglesia']]));
      return cap5(o);
    },
  };
  SCENES.marido_escena = {
    title: 'La puerta de atrás', place: 'farmacia',
    art: { priority: 'peligro', actors: ['lucia', 'zombi1'], image: 'farmacia', ono: '¡GRRR…!', bubble: 'Está atado. No me mires así.' },
    text: 'Lucía se echa a llorar sin hacer ruido, como quien ya ha practicado. «No duerme. Está atado a una silla y recita. A veces dice mi nombre. A veces solo hace… eso, y las campanas contestan.» Detrás de la puerta atrancada, algo tira de una cuerda con paciencia de animal. «No me pidas que lo mate. Pídeme otra cosa.»',
    options: function (s) {
      var o = [
        { id: 'ayudar_marido', label: 'Ayudarla a decidir: sal, puerta reforzada y despedida', cost: 2, goto: 'farmacia',
          effects: [['flag', 'maridoResuelto'], ['trust', 'lucia', 25], ['stat', 'ayudaste', 'Lucía con su marido'], ['fear', 10], ['cure', 'verdad'], ['item', 'sal'],
            ['log', 'narr', 'Trazáis la línea de sal, reforzáis la puerta y ella le habla a través de la madera como a una persona. Luego te cuenta la noche de Darío: el libro, la página leída en voz alta, la risa que se cortó.']] },
      ];
      if (E.hasTag(s, 'medicina')) o.push({ id: 'sedar_marido', label: 'Sedarlo y anotar lo que recita (enfermera)', cost: 2, goto: 'farmacia',
        effects: [['flag', 'maridoResuelto'], ['cure', 'verdad'], ['trust', 'lucia', 18], ['fear', 8], ['clue', 'la llamada tiene palabras'],
          ['log', 'mech', 'Anotas la recitación fonéticamente. No entiendes nada, pero Inés sí: es el hechizo, repetido por una boca muerta.']] });
      o.push(combatOpt('entrar_marido', 'Entrar y acabar con ello tú mismo', 1,
        spec(s, 'El marido de Lucía, atado y furioso', 8, 'farmacia', 'farmacia', 'farmacia', 'calle', { noise: 3,
          win: [['flag', 'maridoResuelto'], ['trust', 'lucia', -10], ['fear', 12], ['log', 'narr', 'Lucía no te lo agradece. Tampoco te echa. Hay silencios que son las dos cosas.']],
          partial: [['flag', 'maridoResuelto'], ['health', -10], ['fear', 14], ['trust', 'lucia', -6]],
          lose: [['health', -18, 'Se soltó de una mano.'], ['fear', 16], ['place', 'calle'],
            ['log', 'danger', 'Sales a la calle con la camisa rota. Atrás, Lucía grita su nombre, no el tuyo.']] })));
      o.push({ id: 'dejar_marido', label: 'Marcharte y dejarla con su secreto', cost: 1, goto: 'calle',
        effects: [['flag', 'dejasteLucia'], ['trust', 'lucia', -12], ['place', 'calle'],
          ['log', 'narr', 'La puerta se cierra. Lucía se queda con su secreto, y tú con la sensación de haber llegado tarde.']] });
      return o;
    },
  };
  SCENES.farmacia_trasera = {
    title: 'Trastienda de la farmacia', place: 'farmacia',
    art: { priority: 'peligro', actors: ['zombi1'], image: 'farmacia', ono: '¡CRAC!', bubble: null },
    text: 'La puerta trasera cede con un crujido que suena a disparo en el silencio. Dentro huele a fiebre y a desinfectante. Coges medicinas de la estantería… y la silla del rincón se mueve. El marido de Lucía, atado, abre los ojos. No son ojos de persona despierta, y su boca ya está formando la primera palabra.',
    options: function (s) {
      return [
        combatOpt('pelea_marido', 'Defenderte entre las estanterías', 1,
          spec(s, 'El marido de Lucía se suelta', 8, 'farmacia', 'farmacia', 'calle', 'calle', { noise: 3,
            win: [['item', 'antibioticos'], ['flag', 'maridoResuelto'], ['fear', 10]],
            partial: [['item', 'vendas'], ['health', -8], ['fear', 14], ['place', 'calle']],
            lose: [['health', -20, 'Te alcanzó en la trastienda.'], ['fear', 18], ['place', 'calle']] })),
        { id: 'esconderse_trasera', label: 'Esconderte tras las estanterías y aguantar la respiración', cost: 1, goto: 'farmacia',
          check: { label: 'Sigilo (trastienda)', base: 42, threshold: 56,
            bonuses: [{ tag: 'percepcion', value: 14, label: 'oído fino' }, { tag: 'calma', value: 10, label: 'sangre fría' }],
            successGoto: 'farmacia', failGoto: 'calle',
            successEffects: [['item', 'antibioticos'], ['fear', 10], ['log', 'narr', 'Golpea una estantería, se distrae con su propio ruido y tú sales con las medicinas y el corazón en la garganta.']],
            failEffects: [['health', -12, 'Te encontró entre las estanterías.'], ['fear', 16], ['place', 'calle']] } },
        { id: 'huir_trasera', label: 'Soltarlo todo y salir corriendo', cost: 1, goto: 'calle',
          effects: [['fear', 12], ['noise', 'farmacia', 2], ['place', 'calle'],
            ['log', 'narr', 'Lucía te ve salir. No dice nada. Su cara lo dice todo y lo apunta en la libreta.']] },
      ];
    },
  };

  SCENES.bar = {
    title: 'Bar de Marta', place: 'bar',
    art: function (s) { return { priority: 'npc', actors: ['marta', 'noa'], image: 'bar', ono: '¡CLIN!', bubble: s.day === 0 ? '¿Café o rumores? Hoy hay de los dos.' : 'Aquí se duerme por turnos. Y se calla por turnos.' }; },
    text: function (s) {
      return dia(s, [
        'El bar de Marta huele a café y a lejía. En la tele, un tertuliano explica que las campanas sin viento son «un fenómeno acústico» con una convicción sospechosa. Noa, la chica de la mochila enorme, escucha desde la barra como quien memoriza. Marta te sirve sin preguntar: «¿Café o rumores? Hoy hay de los dos y los rumores salen más caros.»',
        'El bar es ahora un refugio con normas escritas en la pizarra del menú: «1. Nadie entra recitando. 2. El agua se apunta. 3. Si lloras, en la cocina.» Marta manda. Noa entra y sale con mensajes entre refugios, porque los adultos ya no se atreven y ella sí.',
        'Quedan doce personas y una nevera que zumba a ratos. Marta reparte sopa y turnos de guardia. Su hermano, el que «está de viaje», duerme en el almacén y no sale nunca a la calle: desertor, aunque nadie pronuncia la palabra. Del helicóptero del hospital ya no habla nadie: lo requisó el ejército el primer día.',
        'El bar huele a humanidad encerrada. Dos grupos discuten si el ejército vendrá a rescatar o a limpiar, y si lo del libro es verdad o una forma de no decir «virus». Marta golpea la barra con una cuchara: «Aquí se discute cenando. El que quiera gritar, a la calle, que allí ya gritan otros.»',
        'Última noche de bar abierto, dice Marta, y cuelga el cartel de cerrado al revés, para que se lea desde dentro. «Mañana cada uno a su final. Hoy, sopa.»',
      ]);
    },
    options: function (s) {
      var o = [];
      if (!s.flags.hablasteNoa) o.push({ id: 'noa', label: 'Hablar con Noa, la mensajera', cost: 1, goto: 'bar',
        effects: [['met', 'noa'], ['flag', 'hablasteNoa'], ['clue', 'brillos en el bosque, según Noa'],
          ['log', 'narr', s.day === 0 ? '«Anoche había brillos entre los árboles del bosque, como luciérnagas en fila. Y los cuervos miran a la casa vieja porque algo les devuelve la mirada.» Lo dice sin miedo, que es lo que da miedo.' : 'Noa te enseña su mapa de servilleta: refugios, calles malas y un túnel de servicio bajo el colegio que sale tras el cerco. «Lo sé yo y lo sabe el conserje. El conserje ya no habla.»']] });
      if (s.flags.hablasteNoa && !s.flags.conoceTunel && s.day >= 1) o.push({ id: 'noa_tunel', label: 'Pedirle a Noa el mapa del túnel del colegio', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (mapa de Noa)', npc: 'noa', base: 44, threshold: 56,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'comida', value: 10, label: 'le ofreces comida' }, { flag: 'ayudasteBar', value: 10, label: 'ayudaste en el bar' }],
          successGoto: 'bar', failGoto: 'bar',
          successEffects: [['flag', 'conoceTunel'], ['item', 'mapa_tunel'], ['trust', 'noa', 12],
            ['log', 'mech', 'Vía de huida: túnel del colegio. Está medio derrumbado: habrá que despejarlo y apuntalarlo antes de cruzarlo.']],
          failEffects: [['log', 'narr', '«Es mi ruta. Si la gasto en ti y fallas, la pierdo yo.» No es un no para siempre: ayúdala primero.']] } });
      if (s.day >= 1 && !s.flags.rumorHelicoptero) o.push({ id: 'helicoptero', label: 'Preguntar por el helicóptero del hospital', cost: 1, goto: 'helicoptero_rumor',
        effects: [['flag', 'rumorHelicoptero']] });
      var r = registrar(s, 'bar', ['comida', 'comida', null], 'Ayudar a Marta a inventariar la despensa');
      if (r && s.npcs.marta.trust >= 45) o.push(r);
      if (s.day >= 1 && !s.flags.ayudasteBar) o.push({ id: 'ayudar_bar', label: 'Ayudar en el refugio: turnos, agua, calma', cost: 2, goto: 'bar',
        effects: [['flag', 'ayudasteBar'], ['trust', 'marta', 18], ['trust', 'noa', 10], ['stat', 'ayudaste', 'el refugio del bar'], ['tired', 8], ['fear', -8],
          ['log', 'narr', 'Dos horas de fregar, apuntar y decir «tranquila» a gente que no lo está. Marta lo apunta todo. También eso.']] });
      if (s.day >= 1 && !s.companion && s.npcs.marta.trust >= 62) o.push({ id: 'marta_acompana', label: 'Pedirle a Marta que venga contigo', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (que Marta te acompañe)', npc: 'marta', base: 48, threshold: 62,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 12, label: 'ayudaste en el bar' }],
          successGoto: 'bar', failGoto: 'bar',
          successEffects: [['companion', 'marta'], ['log', 'narr', '«Vale. Pero mi hermano se queda con las llaves y tú me debes una explicación entera. Y como empieces a recitar, te dejo.»']],
          failEffects: [['log', 'narr', '«¿Y quién da de cenar a esta gente? No, cariño. Todavía no.»']] } });
      o = o.concat(exits([['farmacia', 'la farmacia'], ['colegio', 'el colegio'], ['calle', 'la calle']]));
      return cap5(o);
    },
  };
  SCENES.helicoptero_rumor = {
    title: 'El helicóptero que no viene', place: 'bar',
    art: { priority: 'descubrimiento', actors: ['marta'], image: 'helicoptero', ono: '¡TACATACA…!', bubble: 'Ese ya no baja por nadie.' },
    text: 'Marta señala el techo con la cuchara. «El helicóptero sanitario duró un día en el tejado del hospital. El ejército se lo llevó con el piloto dentro y un papel firmado. Ahora pasa de largo, mira y sigue, como los cuervos.» Noa añade, sin levantar la vista: «Si alguien te promete helicóptero, te está vendiendo humo. El humo, eso sí, es gratis.»',
    options: [
      { id: 'volver_bar_hel', label: 'Volver a la barra y a los planes reales', cost: 1, goto: 'bar',
        effects: [['log', 'mech', 'Vía cerrada: no hay helicóptero. Quedan el contrahechizo y cruzar el cerco.']] },
      { id: 'salir_bar_hel', label: 'Salir a la calle', cost: 1, goto: 'calle', effects: [['place', 'calle']] },
    ],
  };

  SCENES.biblioteca = {
    title: 'La biblioteca', place: 'biblioteca',
    art: function (s) {
      return { priority: s.npcs.ines.alive ? 'npc' : 'estancia',
        actors: s.npcs.ines.alive ? ['ines'] : [], image: 'biblioteca', ono: '¡SSSH!',
        bubble: !s.npcs.ines.alive ? null : s.day === 0 ? 'Silencio. Esto es una biblioteca, no un velatorio.' : 'El libro no se presta. Ya no.' };
    },
    text: function (s) {
      if (!s.npcs.ines.alive) return 'La biblioteca huele a papel y a incienso que nadie ha encendido. Las gafas de media luna de Inés están sobre el mostrador, junto a una ficha catalográfica a medio rellenar: «Grimorio, fondo antiguo, NO PRESTAR». El lápiz sigue en el moño de nadie. El fondo antiguo espera, con la puerta entreabierta.';
      return dia(s, [
        'La biblioteca huele a papel y a cera. Inés, gafas de media luna y un lápiz clavado en el moño, cataloga con la furia ordenada de quien sospecha que el mundo se desordena. Al fondo, la vitrina del fondo antiguo tiene un hueco con forma de libro grande. «No preguntes por ese hueco», dice sin levantar la vista. «Todo el barrio pregunta por ese hueco.»',
        'Inés ha barricado la puerta con una estantería de enciclopedias. «Los muertos no leen», dice, «pero escuchan. Y algo les está leyendo.» Te enseña la ficha del grimorio: prestado a Darío hace tres días, contra toda norma, con su firma temblorosa debajo.',
        'La biblioteca es un refugio de silencio y sal en los umbrales. Inés ha trazado líneas en cada puerta y nadie se ríe ya de eso. «El contrahechizo está en el mismo libro, en la última página. Leerlo tiene un precio. Todo en ese libro tiene un precio; por eso estaba en una vitrina.»',
        'Quedan Inés, los libros y una vela que no se apaga ni con la puerta abierta. «Si voy a leer esa página, la leo aquí o en la iglesia, con el círculo hecho y alguien defendiéndome. Y si no puedo yo, que la lea el padre Ruiz. Él no cree, pero tiene voz de mando.»',
        'Último día de biblioteca. Inés ha hecho una pila con los libros que salvaría de un incendio y el grimorio no está en ella. «Ese se queda. O se cierra. Hoy se decide.»',
      ]);
    },
    options: function (s) {
      var o = [];
      var ines = s.npcs.ines;
      if ((s.cure.cientifica || s.cure.alternativa) && !s.cure.laboratorio &&
          (s.items.includes('velas') && s.items.includes('sal') || ines.alive)) {
        o.push({ id: 'preparar_biblioteca', label: 'Preparar el círculo del ritual en la biblioteca', cost: 2, goto: 'biblioteca',
          effects: [['cure', 'laboratorio'], ['flag', 'ritualEnBiblioteca'], ['noise', 'biblioteca', 1], ['fear', 6],
            ['log', 'mech', 'Lugar del ritual preparado: círculo de sal entre estanterías, velas en las esquinas y la vitrina vacía presidiendo.']] });
      }
      if (ritualListo(s)) o.push({ id: 'ritual_biblioteca', label: 'Empezar el ritual inverso, aquí y ahora', cost: 1, goto: 'sintesis',
        effects: [['flag', 'sintesisEnMarcha']] });
      if (ines.alive) {
        if (!s.flags.hablasteInes) o.push({ id: 'ines_hablar', label: 'Hablar con Inés del hueco en la vitrina', cost: 1, goto: 'ines_escena',
          effects: [['met', 'ines']] });
        if (s.flags.hablasteInes && !s.cure.cientifica) o.push({ id: 'ines_comprometer', label: 'Pedirle que se comprometa a leer el contrahechizo', cost: 1, goto: 'ines_cura',
          effects: [['met', 'ines']] });
        if (s.cure.muestra && !s.cure.cuaderno) o.push({ id: 'ines_transcribir', label: 'Que Inés transcriba el contrahechizo del grimorio', cost: 2, goto: 'biblioteca',
          effects: [['item', 'transcripcion'], ['cure', 'cuaderno'], ['trust', 'ines', 10], ['fear', 8],
            ['log', 'narr', 'Inés copia la última página letra a letra, con las gafas de media luna resbalándole por la nariz. «No la leas en voz alta. Ni en broma. Ni dormido.»']] });
        if (!s.items.includes('llave_biblioteca') && ines.trust >= 52) o.push({ id: 'ines_llave', label: 'Pedirle la llave de la biblioteca', cost: 1, goto: 'biblioteca',
          check: { label: 'Persuasión (llave de Inés)', npc: 'ines', base: 44, threshold: 58,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'hablasteInes', value: 10, label: 'la escuchaste' }],
            successGoto: 'biblioteca', failGoto: 'biblioteca',
            successEffects: [['item', 'llave_biblioteca'], ['trust', 'ines', 6],
              ['log', 'narr', 'Te la da como quien entrega un arma. «Fondo antiguo y puerta trasera. Si me pasa algo, que el libro no se quede solo con ellos.»']],
            failEffects: [['log', 'narr', '«La llave es mía como la culpa es mía. Todavía no.»']] } });
        if (s.cure.cientifica && !s.companion) o.push({ id: 'ines_acompana', label: 'Pedirle que venga contigo', cost: 1, goto: 'biblioteca',
          check: { label: 'Persuasión (que Inés te acompañe)', npc: 'ines', base: 46, threshold: 60,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'grimorio', value: 10, label: 'llevas el grimorio' }],
            successGoto: 'biblioteca', failGoto: 'biblioteca',
            successEffects: [['companion', 'ines'], ['log', 'narr', 'Se quita el lápiz del moño y se lo guarda en el bolsillo, como una espada pequeña. «Vamos. Y nada de leer en voz alta por el camino.»']],
            failEffects: [['log', 'narr', '«Mi sitio es este mostrador. Tráeme el libro y el círculo, y yo pongo la voz.»']] } });
      } else {
        if (!s.cure.cuaderno && s.cure.muestra) o.push({ id: 'transcribir_solo', label: 'Transcribir el contrahechizo tú, sin Inés', cost: 2, goto: 'biblioteca',
          effects: [['item', 'transcripcion'], ['cure', 'cuaderno'], ['fear', 14], ['health', -6, 'La página se defiende.'],
            ['log', 'danger', 'Copias la página con la mano temblando y la nariz sangrando. Sin Inés, el precio empieza antes. Pero la transcripción existe.']] });
        var r = registrar(s, 'biblioteca', ['velas', 'campana', null], 'Registrar el fondo antiguo');
        if (r) o.push(r);
      }
      if (s.items.includes('llave_biblioteca')) {
        var rl = registrar(s, 'biblioteca', ['campana', 'velas', null], 'Abrir el fondo antiguo con la llave de Inés');
        if (rl) o.push(rl);
      }
      o = o.concat(exits([['calle', 'la calle'], ['iglesia', 'la iglesia'], ['casa_vieja', 'la casa vieja']]));
      return cap5(o);
    },
  };
  SCENES.ines_escena = {
    title: 'Inés y el hueco en la vitrina', place: 'biblioteca',
    art: { priority: 'npc', actors: ['ines'], image: 'grimorio', ono: null, bubble: 'Se lo presté yo. Contra toda norma.' },
    text: 'Inés se quita las gafas de media luna y se frota los ojos con dos dedos, como quien lleva tres días sin dormir por culpa propia. «El grimorio llegó en una donación anónima. Lo catalogué como fondo antiguo y no avisé a nadie, porque avisar era admitir que me daba miedo. Darío lo pidió para una broma, para impresionar a alguien. Y yo se lo presté.» Vuelve a ponerse las gafas. «Leyó la página en voz alta. La llamada empezó esa noche. Las campanas, los cuervos, todo.»',
    options: function (s) {
      return [
        { id: 'creer_ines', label: 'Creerla y ofrecerte a ayudar', cost: 1, goto: 'biblioteca',
          effects: [['flag', 'hablasteInes'], ['cure', 'verdad'], ['trust', 'ines', 20], ['stat', 'ayudaste', 'Inés'],
            ['log', 'narr', '«Entonces escucha: el contrahechizo está en la última página del mismo libro. Necesito el grimorio o su transcripción, un lugar preparado y alguien que me defienda mientras leo. Y un precio. Siempre hay un precio.»']] },
        { id: 'dudar_ines', label: 'Pedirle pruebas antes de meterte en esto', cost: 1, goto: 'biblioteca',
          check: { label: 'Persuasión (que Inés te enseñe pruebas)', npc: 'ines', base: 44, threshold: 56,
            bonuses: [{ tag: 'percepcion', value: 12, label: 'has oído las campanas' }, { tag: 'persuasion', value: 10, label: 'persuasión' }],
            successGoto: 'biblioteca', failGoto: 'biblioteca',
            successEffects: [['flag', 'hablasteInes'], ['cure', 'verdad'], ['trust', 'ines', 10], ['clue', 'la ficha del grimorio'],
              ['log', 'narr', 'Te enseña la ficha, la firma de Darío y una nota suya al margen: «no prestar, no leer, no». «¿Suficiente? Pues a trabajar.»']],
            failEffects: [['flag', 'hablasteInes'], ['trust', 'ines', -8],
              ['log', 'narr', '«Pruebas. Claro. Vuelve cuando un muerto te llame por tu nombre.» Se vuelve a su catalogación.']] } },
        { id: 'dejar_ines', label: 'Alejarte: esto te queda grande', cost: 1, goto: 'calle',
          effects: [['flag', 'hablasteInes'], ['place', 'calle'], ['fear', 5],
            ['log', 'narr', 'Su lápiz sigue clavado en el moño como una bandera pequeña. Alguien te buscará, tarde o temprano.']] },
      ];
    },
  };
  SCENES.ines_cura = {
    title: 'Inés y el contrahechizo', place: 'biblioteca',
    art: { priority: 'npc', actors: ['ines'], image: 'biblioteca', ono: null, bubble: 'Libro, círculo y precio. Eso es todo. Eso es todo.' },
    text: function (s) {
      var falta = [];
      if (!s.cure.muestra && !s.cure.cuaderno) falta.push('el grimorio o su transcripción');
      if (!s.cure.laboratorio) falta.push('un lugar preparado, aquí o en la iglesia');
      return 'Inés despliega sus notas sobre el mostrador como un mapa de batalla. «El contrahechizo existe. Para leerlo necesito tres cosas: la página, un círculo hecho con sal y velas, y que nadie me interrumpa. Ni vivos ni muertos.» ' +
        (falta.length ? '«Nos falta ' + falta.join(' y ') + '.»' : '«Lo tenemos todo. Solo falta leer, y pagar el precio.»') +
        ' Se ajusta las gafas de media luna. «Yo pongo la voz. Tú, que no me la quiten.»';
    },
    options: function (s) {
      return [
        { id: 'comprometer_ines', label: 'Comprometerte: tú traes lo que falta y la cubres', cost: 1, goto: 'biblioteca',
          check: { label: 'Persuasión (que Inés se comprometa)', npc: 'ines', base: 44, threshold: 58,
            bonuses: [{ flag: 'hablasteInes', value: 12, label: 'la creíste' }, { tag: 'persuasion', value: 10, label: 'persuasión' }, { item: 'grimorio', value: 14, label: 'ya traes el grimorio' }, { item: 'transcripcion', value: 10, label: 'traes la transcripción' }],
            successGoto: 'biblioteca', failGoto: 'biblioteca',
            successEffects: [['cure', 'cientifica'], ['cure', 'verdad'], ['trust', 'ines', 15], ['stat', 'promesas', 'cubrir a Inés'],
              ['log', 'narr', '«Trato. Si caigo yo, coges la transcripción y buscas al padre Ruiz. No cree, pero tiene voz de mando y una iglesia con velas. Peor, pero puede.»']],
            failEffects: [['trust', 'ines', -5], ['log', 'narr', '«No me fío de los héroes de un día. Trae el grimorio y hablamos.» Todavía puede salir bien, pero cada vez costará más.']] } },
        { id: 'preguntar_alternativa_ines', label: 'Preguntarle qué pasa si ella no puede leerlo', cost: 1, goto: 'biblioteca',
          effects: [['cure', 'verdad'], ['log', 'narr', '«El padre Ruiz, con la transcripción y su iglesia. Tardaría más y el precio sería mayor, pero saldría. Que nadie dependa de una sola persona: ni siquiera yo.»']] },
        { id: 'dejar_ines_cura', label: 'Dejarlo para luego', cost: 1, goto: 'biblioteca', effects: [['fear', 3]] },
      ];
    },
  };

  // ---- Propiedad social: la casa vieja de Darío ----
  SCENES.casa_vieja = {
    title: 'La casa vieja', place: 'casa_vieja',
    art: function (s) {
      return { priority: s.day >= 1 && !s.npcs.dario.alive ? 'peligro' : 'npc',
        actors: s.npcs.dario.alive ? ['dario'] : ['zombi2'], image: 'casa_vieja', ono: '¡TOC TOC!',
        bubble: !s.npcs.dario.alive ? null : s.npcs.dario.trust >= 55 ? 'Pasa. Cierra, que entra la llamada.' : '¿Quién es? No abras si recito.' };
    },
    text: function (s) {
      var d = s.npcs.dario;
      if (!d.alive) return 'La casa vieja está abierta y huele a incienso frío. Las persianas, por fin levantadas, dejan ver una habitación de velas apagadas y páginas arrancadas. Darío ya no está. El grimorio, si sigue aquí, espera a quien se atreva a cogerlo.';
      if (s.flags.darioPerdido) return 'La casa vieja respira incienso por las rendijas. Dentro, Darío recita en voz baja y constante, y cada frase la contesta una campana lejana. Ya no sabes si lee él al libro o el libro a él. Entrar ahora es entrar en la llamada.';
      return dia(s, [
        'La casa vieja tiene las persianas cerradas a plena mañana y huele a incienso hasta la acera. Los cuervos la miran desde todos los tejados. Detrás de la puerta, alguien mueve muebles y murmura: «…no era para tanto, no era para tanto…». Es Darío, el joven de las manos siempre manchadas de tinta.',
        'La puerta de la casa vieja tiene una línea de sal en el umbral, torcida, como trazada con prisa. Dentro, Darío llora y se ríe a ratos. «No entréis», dice a través de la madera. «Si recito dormido, no me hagáis caso. Si recito despierto… tampoco.»',
        'Velas en las ventanas de la casa vieja, aunque es de día. Darío habla a través de la puerta con la voz ronca de no dormir: «El libro está aquí. Yo estoy aquí. Lo que leí también está aquí, y cada noche está un poco más.»',
        'La casa vieja es el centro del círculo que dibujan los muertos. Darío ya casi no contesta a su nombre; contesta a otra cosa. Si vas a sacarlo de ahí, o a sacar el libro, es hoy.',
        'Último día de casa vieja. El incienso sale por la chimenea en una columna recta, sin viento que la tuerza. Dentro, Darío espera su final: redención o perderse del todo. Tú decides cuál le toca.',
      ]);
    },
    options: function (s) {
      var o = [], d = s.npcs.dario;
      if (!d.alive || s.flags.darioHuyo) {
        if (!s.cure.muestra) o.push({ id: 'coger_grimorio_vacia', label: 'Entrar y coger el grimorio', cost: 1, goto: 'casa_vieja_interior',
          effects: [['met', 'dario']] });
        var r = registrar(s, 'casa_vieja', ['incienso', 'velas', null], 'Registrar la casa vieja vacía');
        if (r) o.push(r);
        o = o.concat(exits([['calle', 'la calle'], ['biblioteca', 'la biblioteca']]));
        return cap5(o);
      }
      // Con Darío dentro NO hay opción de registrar: primero, lo social.
      o.push({ id: 'llamar_dario', label: 'Llamar y pedir entrar a hablar', cost: 1, goto: 'dario_interior',
        check: { label: 'Persuasión (que Darío te abra)', npc: 'dario', base: 40, threshold: 56,
          bonuses: [{ flag: 'hablasteInes', value: 14, label: 'Inés te manda' }, { tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'calma', value: 8, label: 'voz tranquila' }],
          successGoto: 'dario_interior', failGoto: 'casa_vieja',
          successEffects: [['met', 'dario'], ['trust', 'dario', 8], ['log', 'narr', 'Quita tres cerrojos despacio, como quien desarma algo. «Entra. Y no toques el libro sin preguntar. Ni lo mires mucho.»']],
          failEffects: [['met', 'dario'], ['trust', 'dario', -4], ['log', 'narr', '«Hoy no. Si te abro, entra también lo otro.» La rendija se cierra.']] } });
      if (s.items.includes('comida') || s.items.includes('antibioticos')) o.push({ id: 'negociar_dario', label: 'Negociar a través de la puerta: comida por respuestas', cost: 1, goto: 'casa_vieja',
        effects: [['trust', 'dario', 12], ['cure', 'verdad'], ['flag', 'negociasteDario'],
          ['log', 'narr', 'Darío negocia como quien se confiesa: «Lo leí en voz alta, ¿vale? Era una broma. La última página es el contrahechizo, pero hay que leerla en un círculo y pagar un precio. Inés sabe. El padre Ruiz no quiere saber.»']] });
      o.push({ id: 'colarse_casa_vieja', label: 'Colarte por la ventana trasera', cost: 2, goto: 'casa_vieja_interior',
        check: { label: 'Sigilo (casa vieja)', base: 40, threshold: 56,
          bonuses: [{ tag: 'percepcion', value: 12, label: 'oído fino' }, { tag: 'barrio', value: 10, label: 'conoces el barrio' }],
          successGoto: 'casa_vieja_interior', failGoto: 'casa_vieja',
          successEffects: [['noise', 'casa_vieja', 1], ['stat', 'robaste', 'la casa vieja de Darío'], ['flag', 'colasteCasaVieja'],
            ['log', 'narr', 'Entras entre velas apagadas. El grimorio está sobre la mesa, abierto por la página equivocada, como una boca.']],
          failEffects: [['noise', 'casa_vieja', 3], ['trust', 'dario', -15], ['fear', 10],
            ['log', 'danger', 'Una vela cae, Darío grita tu nombre y algo en la calle contesta. Sales por donde entraste, peor.']] } });
      o.push({ id: 'forzar_casa_vieja', label: 'Forzar la puerta (hay prisa y un libro dentro)', cost: 2, goto: 'dario_interior',
        effects: [['noise', 'casa_vieja', 4], ['trust', 'dario', -30], ['stat', 'robaste', 'la casa vieja de Darío'], ['flag', 'forzasteCasaVieja'], ['fear', 6],
          ['log', 'danger', 'La cerradura cede y Darío te recibe con una vela en alto, como un exorcista de andar por casa. «Has roto la sal. Ahora puede entrar.»']] });
      o = o.concat(exits([['calle', 'la calle'], ['biblioteca', 'la biblioteca']]));
      return cap5(o);
    },
  };
  SCENES.dario_interior = {
    title: 'Dentro de la casa vieja', place: 'casa_vieja',
    art: { priority: 'npc', actors: ['dario'], image: 'grimorio', ono: null, bubble: 'No lo mires mucho. Te mira de vuelta.' },
    text: function (s) {
      if (s.flags.forzasteCasaVieja) return 'Darío no baja la vela. Tiene ojeras de tres noches y las manos negras de tinta hasta las muñecas. Sobre la mesa, el grimorio abierto respira incienso. «Has entrado en mi casa y has roto la sal», dice. «Ahora dime qué vale tanto la pena, o sal antes de que empiece a recitar sin querer.»';
      return 'Dentro huele a incienso y a culpa. Darío tiene ojeras de tres noches y las manos manchadas de tinta de tanto copiar y tachar. El grimorio está sobre la mesa, cerrado con sus cierres de latón, como un animal dormido. «Lo leí para impresionar a alguien», dice. «Funcionó. Impresioné a todos los muertos del barrio.»';
    },
    options: function (s) {
      var o = [];
      if (!s.cure.muestra) o.push({ id: 'pedir_grimorio', label: 'Pedirle el grimorio, de frente', cost: 1, goto: 'dario_interior',
        check: { label: 'Persuasión (que Darío entregue el grimorio)', npc: 'dario', base: 40, threshold: 58,
          bonuses: [{ flag: 'darioPerdonado', value: 16, label: 'le perdonaste' }, { flag: 'negociasteDario', value: 12, label: 'ya negociasteis' }, { flag: 'hablasteInes', value: 12, label: 'Inés lo espera' }, { tag: 'persuasion', value: 12, label: 'persuasión' }],
          successGoto: 'dario_interior', failGoto: 'dario_interior',
          successEffects: [['item', 'grimorio'], ['cure', 'muestra'], ['cure', 'verdad'], ['trust', 'dario', 14],
            ['log', 'narr', 'Te lo entrega con las dos manos, como quien entrega un hijo o una bomba. «La última página. Que la lea Inés. Yo ya leí bastante para una vida.»']],
          failEffects: [['trust', 'dario', -6], ['log', 'narr', '«Si te lo doy y lo lees mal, somos dos los que llamamos.» Abraza el libro. Habrá que convencerle más, o quitárselo.']] } });
      if (!s.flags.darioPerdonado && !s.flags.darioCulpado) {
        o.push({ id: 'perdonar_dario', label: 'Perdonarle: fue una broma que salió mal', cost: 1, goto: 'dario_interior',
          effects: [['flag', 'darioPerdonado'], ['trust', 'dario', 25], ['stat', 'ayudaste', 'Darío'], ['fear', -6],
            ['log', 'narr', 'Darío llora sin hacer ruido, como Lucía, como todos. «Nadie me había dicho eso. Ni yo.» Se limpia la tinta de las manos en la camiseta, sin éxito, pero con intención.']] });
        o.push({ id: 'culpar_dario', label: 'Culparle: esto es obra suya y lo sabe', cost: 1, goto: 'dario_interior',
          effects: [['flag', 'darioCulpado'], ['trust', 'dario', -20], ['fear', 6],
            ['log', 'narr', '«Ya lo sé», dice, y algo en la casa se alegra de oírtelo decir. La culpa, aquí dentro, es un alimento.']] });
      }
      if (!s.cure.cuaderno && s.cure.muestra) o.push({ id: 'dario_dictado', label: 'Que Darío te dicte el contrahechizo de memoria', cost: 2, goto: 'dario_interior',
        check: { label: 'Persuasión (dictado de Darío)', npc: 'dario', base: 42, threshold: 58,
          bonuses: [{ flag: 'darioPerdonado', value: 16, label: 'le perdonaste' }, { tag: 'calma', value: 10, label: 'voz tranquila' }],
          successGoto: 'dario_interior', failGoto: 'dario_interior',
          successEffects: [['item', 'transcripcion'], ['cure', 'cuaderno'], ['fear', 10],
            ['log', 'narr', 'Dicta la última página de memoria, palabra a palabra, sin mirar el libro. «La he leído cien veces en sueños. Que sirva para algo.»']],
          failEffects: [['fear', 12], ['log', 'narr', 'A mitad del dictado empieza a recitar lo otro. Le tapas la boca con la mano y la casa entera contiene el aliento.']] } });
      if (s.day >= 2 && !s.companion && s.npcs.dario.trust >= 58) o.push({ id: 'dario_acompana', label: 'Pedirle que venga contigo y lo arregle', cost: 1, goto: 'dario_interior',
        check: { label: 'Persuasión (que Darío te acompañe)', npc: 'dario', base: 44, threshold: 60,
          bonuses: [{ flag: 'darioPerdonado', value: 14, label: 'le perdonaste' }, { tag: 'persuasion', value: 12, label: 'persuasión' }],
          successGoto: 'dario_interior', failGoto: 'dario_interior',
          successEffects: [['companion', 'dario'], ['log', 'narr', 'Se pone la chaqueta sobre el pijama, como un caballero andante de saldo. «Si hay que quedarse leyendo, me quedo yo. Lo empecé yo.»']],
          failEffects: [['log', 'narr', '«Si salgo, la llamada sale conmigo. Todavía no.» Y se sienta junto al libro, de guardia.']] } });
      o.push({ id: 'salir_dario', label: 'Despedirte y salir a la calle', cost: 1, goto: 'calle', effects: [['place', 'calle']] });
      return cap5(o);
    },
  };
  SCENES.casa_vieja_interior = {
    title: 'La habitación de las velas', place: 'casa_vieja',
    art: { priority: 'peligro', actors: ['zombi2'], image: 'grimorio', ono: '¡FSSSH!', bubble: null },
    text: 'La habitación huele a incienso y a cera fría. Velas apagadas en círculo, páginas arrancadas en el suelo y, sobre la mesa, el grimorio abierto por la página equivocada. Al acercarte, las velas se encienden solas, una a una, como si la casa contara hasta diez. Algo se mueve en el pasillo, recitando.',
    options: function (s) {
      var o = [];
      if (!s.cure.muestra) o.push({ id: 'coger_grimorio', label: 'Coger el grimorio y cerrar la tapa de golpe', cost: 1, goto: 'casa_vieja',
        effects: [['item', 'grimorio'], ['cure', 'muestra'], ['cure', 'verdad'], ['fear', 10], ['noise', 'casa_vieja', 2],
          ['log', 'mech', 'Grimorio conseguido. Pesa más de lo que debería y está tibio, como un animal dormido.']] });
      o.push(combatOpt('pelea_casa_vieja', 'Lo del pasillo entra: hacerle frente', 1,
        spec(s, 'El lector anterior, o lo que queda', 9, 'casa_vieja', 'casa_vieja', 'calle', 'calle', { noise: 3,
          win: [['fear', -4], ['log', 'narr', 'Cae entre las velas y todas se apagan a la vez. El silencio que queda es casi una disculpa.']],
          partial: [['health', -12], ['fear', 14], ['place', 'calle']],
          lose: [['health', -20, 'Te alcanzó entre las velas.'], ['fear', 18], ['place', 'calle']] })));
      var r = registrar(s, 'casa_vieja', ['incienso', 'velas', null], 'Registrar la habitación de las velas');
      if (r) o.push(r);
      o.push({ id: 'salir_casa_vieja_int', label: 'Salir sin tocar nada más', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 6]] });
      return cap5(o);
    },
  };

  SCENES.iglesia = {
    title: 'La iglesia', place: 'iglesia',
    art: function (s) {
      return { priority: s.day >= 3 && !s.flags.ruizVio ? 'peligro' : 'npc',
        actors: s.npcs.ruiz.alive ? ['ruiz'] : [], image: 'casa', ono: '¡DON…!',
        bubble: !s.npcs.ruiz.alive ? null : s.cure.alternativa ? 'Trae el libro. Yo pongo la voz.' : 'Las campanas son cosa del viento. Del viento.' };
    },
    text: function (s) {
      if (!s.npcs.ruiz.alive) return 'La iglesia está abierta y vacía, con las velas encendidas y la sotana del padre Ruiz doblada en un banco. Las campanas no suenan. Es el primer silencio de verdad en días, y da más miedo que el ruido.';
      return dia(s, [
        'La iglesia huele a cera y a piedra fría. El padre Ruiz, sotana remangada y manos de albañil, arregla un banco como si el mundo no se estuviera acabando. «Las campanas son cosa del viento», dice sin que le preguntes. «Y los cuervos, cosa del otoño. Y Darío, cosa de la juventud.» Lo dice demasiado deprisa.',
        'El padre Ruiz ha puesto colchonetas entre los bancos y una olla en la sacristía. «Refugio sí, superstición no», repite, mientras traza sal en el umbral con la mano que le tiembla. «Es por las hormigas», añade. Nadie le cree, ni él.',
        'La iglesia es refugio y fortaleza: bancos contra la puerta, velas en cada ventana, sal en cada umbral. El padre Ruiz ya no dice que es por las hormigas. «Anoche algo recitó en la puerta y las campanas le contestaron. Yo no creo en eso. Pero lo oí.»',
        'Quedan el padre Ruiz, las velas y una campana de mano sobre el altar, como una herramienta. «Si Inés no puede leer esa página, la leo yo. No creo, pero tengo voz de mando y una iglesia preparada. El precio lo pagamos entre todos, o lo pago yo.»',
        'Último día de iglesia. El padre Ruiz ha encendido todas las velas y dejado la puerta abierta, como quien espera invitados o una sentencia. «Hoy se lee o se huye. Pero se decide.»',
      ]);
    },
    options: function (s) {
      var o = [];
      var ruiz = s.npcs.ruiz;
      if ((s.cure.alternativa || s.cure.cientifica) && !s.cure.laboratorio) {
        o.push({ id: 'preparar_iglesia', label: 'Preparar el círculo del ritual en la iglesia', cost: 2, goto: 'iglesia',
          effects: [['cure', 'laboratorio'], ['flag', 'ritualEnIglesia'], ['noise', 'iglesia', 1], ['fear', 6],
            ['log', 'mech', 'Lugar del ritual preparado: círculo de sal ante el altar, velas de la iglesia y la campana de mano presidiendo. Ruiz pone lo que te falte.']] });
      }
      if (ritualListo(s)) o.push({ id: 'ritual_iglesia', label: 'Empezar el ritual inverso, aquí y ahora', cost: 1, goto: 'sintesis',
        effects: [['flag', 'sintesisEnMarcha']] });
      if (ruiz.alive) {
        if (!s.flags.hablasteRuiz) o.push({ id: 'ruiz_hablar', label: 'Hablar con el padre Ruiz de las campanas', cost: 1, goto: 'ruiz_escena',
          effects: [['met', 'ruiz']] });
        if (!s.cure.alternativa && (s.day >= 2 || s.cure.muestra || !s.npcs.ines.alive)) o.push({ id: 'ruiz_alternativa', label: 'Pedirle que te ayude si Inés no puede', cost: 1, goto: 'ruiz_escena',
          effects: [['met', 'ruiz']] });
        if (s.cure.alternativa && s.cure.muestra && !s.cure.cuaderno) o.push({ id: 'ruiz_transcribir', label: 'Que el padre Ruiz transcriba el contrahechizo', cost: 2, goto: 'iglesia',
          effects: [['item', 'transcripcion'], ['cure', 'cuaderno'], ['trust', 'ruiz', 10], ['fear', 10],
            ['log', 'narr', s.npcs.ines.alive ? 'Ruiz copia la última página con letra de escolar aplicado. «Si esto es latín, yo soy obispo. Pero se copia igual.»' : 'Sin Inés, Ruiz copia la página despacio, con la sotana remangada y la frente sudando. «Precio mayor, dijiste. Pues que sea este: mi incredulidad, entera.»']] });
        if (s.day >= 2 && !s.items.includes('campana')) o.push({ id: 'ruiz_campana', label: 'Pedirle la campana de mano del altar', cost: 1, goto: 'iglesia',
          check: { label: 'Persuasión (campana de Ruiz)', npc: 'ruiz', base: 44, threshold: 58,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { cure: true, flag: 'hablasteRuiz', value: 10, label: 'hablasteis' }],
            successGoto: 'iglesia', failGoto: 'iglesia',
            successEffects: [['item', 'campana'], ['trust', 'ruiz', 6],
              ['log', 'narr', '«Para llamar a misa no la vas a usar, ¿verdad?» Te la da. «Que suene fuerte. Que les rompa la frase.»']],
            failEffects: [['log', 'narr', '«La campana se queda en el altar. Es lo único que contesta a las de la torre.»']] } });
        if (s.day >= 1 && !s.flags.ayudasteIglesia) o.push({ id: 'ayudar_iglesia', label: 'Ayudar en el refugio de la iglesia', cost: 2, goto: 'iglesia',
          effects: [['flag', 'ayudasteIglesia'], ['trust', 'ruiz', 16], ['stat', 'ayudaste', 'el refugio de la iglesia'], ['tired', 6], ['fear', -8],
            ['log', 'narr', 'Colchonetas, sopa y sal en los umbrales. Ruiz te mira trabajar y, por un momento, casi cree en algo: en la gente.']] });
      }
      if (s.day >= 3 && !s.flags.peleaIglesia) o.push(combatOpt('pelea_iglesia', 'Algo recita en la puerta: salir a callarlo', 1,
        spec(s, 'El que recita en la puerta de la iglesia', 8, 'iglesia', 'iglesia', 'iglesia', 'calle', { noise: 3,
          win: [['flag', 'peleaIglesia'], ['flag', 'ruizVio'], ['trust', 'ruiz', 15], ['fear', -4],
            ['log', 'narr', 'Ruiz lo ha visto todo desde la puerta, con la sotana remangada. «Vale», dice. «Ya creo. Trae el libro.»']],
          partial: [['flag', 'peleaIglesia'], ['flag', 'ruizVio'], ['health', -10], ['fear', 12], ['trust', 'ruiz', 12]],
          lose: [['health', -18, 'El que recita te alcanzó.'], ['fear', 16], ['place', 'calle']] })));
      o = o.concat(exits([['farmacia', 'la farmacia'], ['biblioteca', 'la biblioteca'], ['colegio', 'el colegio']]));
      return cap5(o);
    },
  };
  SCENES.ruiz_escena = {
    title: 'El padre Ruiz', place: 'iglesia',
    art: { priority: 'npc', actors: ['ruiz'], image: 'casa', ono: null, bubble: 'No creo en eso. Pero lo oí.' },
    text: function (s) {
      if (!s.npcs.ines.alive) return 'El padre Ruiz tiene la sotana remangada y las manos manchadas de cera. «Inés ha muerto», dice, y se santigua por primera vez en años, como quien recuerda un idioma. «Ella era la que sabía leer esa página. Ahora quedo yo, que no creo, y tú, que traes el libro. Pues se lee. El precio será mayor. Que sea.»';
      if (s.cure.muestra) return 'El padre Ruiz mira el grimorio como se mira un perro que ya ha mordido. «Eso es lo que leyó Darío.» No lo toca. «Inés dice que la última página lo deshace, con un círculo y un precio. Yo no creo en eso.» Una campana suena arriba, sin viento. Ruiz levanta la vista. «Pero lo oigo. Y si Inés cae, lo leo yo.»';
      return 'El padre Ruiz arregla un banco con manos de albañil y sotana remangada. «Llevo años sin creer y disimulándolo con obras en la iglesia», confiesa, sin que le preguntes, como quien se quita un peso. «Las campanas sin viento no me van a devolver la fe. Pero si hay una página que lo deshace y alguien tiene que leerla con voz de mando, sé quién tiene esa voz.»';
    },
    options: function (s) {
      var o = [
        { id: 'convencer_ruiz', label: 'Convencerle: si Inés cae, lee él', cost: 1, goto: 'iglesia',
          check: { label: 'Persuasión (vía del padre Ruiz)', npc: 'ruiz', base: 42, threshold: 58,
            bonuses: [{ item: 'grimorio', value: 14, label: 'traes el grimorio' }, { flag: 'ruizVio', value: 16, label: 'ya lo vio con sus ojos' }, { flag: 'ayudasteIglesia', value: 12, label: 'ayudaste en la iglesia' }, { tag: 'persuasion', value: 10, label: 'persuasión' }],
            successGoto: 'iglesia', failGoto: 'iglesia',
            successEffects: [['flag', 'hablasteRuiz'], ['cure', 'alternativa'], ['cure', 'verdad'], ['trust', 'ruiz', 15], ['stat', 'promesas', 'la vía del padre Ruiz'],
              ['log', 'mech', 'Vía alternativa activada: el padre Ruiz + transcripción + iglesia. Más lenta y con precio mayor, pero el contrahechizo sigue siendo posible sin Inés.']],
            failEffects: [['flag', 'hablasteRuiz'], ['trust', 'ruiz', -5],
              ['log', 'narr', '«No me pidas creer por encargo.» Pero deja las velas encendidas y la sal en el umbral. Todavía puede salir bien, pero cada vez costará más.']] } },
        { id: 'preguntar_ruiz_precio', label: 'Preguntarle por el precio del contrahechizo', cost: 1, goto: 'iglesia',
          effects: [['flag', 'hablasteRuiz'], ['cure', 'verdad'],
            ['log', 'narr', '«Todo hechizo cobra. Este cobra algo que quieras: un recuerdo, un objeto, o que alguien se quede leyendo hasta el final. Inés lo sabe. Darío lo sabe. Por eso ninguno duerme.»']] },
        { id: 'dejar_ruiz', label: 'Dejarlo para luego', cost: 1, goto: 'iglesia',
          effects: [['flag', 'hablasteRuiz'], ['fear', 3]] },
      ];
      return o;
    },
  };

  SCENES.colegio = {
    title: 'Colegio — refugio', place: 'colegio',
    art: { priority: 'npc', actors: ['noa'], image: 'colegio', ono: null, bubble: 'Aquí dormimos cuarenta. Roncamos en coro.' },
    text: function (s) {
      return dia(s, [
        'El colegio huele a tiza y a bocadillo. Hoy es solo un colegio, con un conserje que mira hacia el bosque y dice que anoche había brillos entre los árboles, en fila, como una procesión pequeña.',
        'El gimnasio del colegio es un refugio de colchonetas y mantas. Cuarenta personas y una lista de turnos en la pizarra. Noa va y viene con mensajes; los niños dibujan cuervos enormes y muertos con bocadillos vacíos, que es una forma de domarlos.',
        'El refugio del colegio tiene normas, cocina y un patio vigilado. También tiene un sótano con un túnel de servicio que sale tras el cerco, medio derrumbado, que Noa conoce y los adultos fingen no conocer.',
        'Dos familias se han ido de noche hacia el cerco. Nadie sabe si llegaron. En la pizarra, alguien ha escrito: «DÍA 3. SEGUIMOS.» y debajo, con otra letra: «de momento». Del sótano llega, a ratos, un recitado muy bajo que nadie comenta.',
        'El colegio se vacía: cada grupo prepara su final. Quedan las colchonetas, los dibujos y una pizarra que nadie borra. El túnel espera, si lo despejaste; si no, espera igual, pero cerrado.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.flags.conoceTunel && !s.flags.tunelPreparado) o.push({ id: 'despejar_tunel', label: 'Despejar y apuntalar el túnel del sótano', cost: 2, goto: 'colegio',
        check: { label: 'Trabajo (túnel del colegio)', base: 48, threshold: 56,
          bonuses: [{ flag: 'hablasteNoa', value: 8, label: 'el mapa de Noa' }, { item: 'tablones', value: 16, label: 'tablones para apuntalar' }, { tag: 'fuerza', value: 12, label: 'manos de taller' }, { flag: 'ayudasteColegio', value: 10, label: 'el refugio te ayuda' }],
          successGoto: 'colegio', failGoto: 'colegio',
          successEffects: [['flag', 'tunelPreparado'], ['noise', 'colegio', 2], ['tired', 12], ['stat', 'ayudaste', 'despejar el túnel'],
            ['log', 'mech', 'Huida preparada: el túnel del colegio sale tras el cerco. Cruzarlo ya es una opción real, no un chequeo a la desesperada.']],
          failEffects: [['tired', 14], ['noise', 'colegio', 2],
            ['log', 'narr', 'El derrumbe cede un palmo y se asienta otro. Sin tablones o sin ayuda, esto llevará otro intento.']] } });
      if (s.flags.tunelPreparado) o.push({ id: 'cruzar_tunel', label: 'Cruzar el túnel y salir tras el cerco', cost: 2, goto: 'cruce_cerco',
        effects: [['flag', 'crucePorTunel']] });
      if (s.day >= 1 && !s.flags.ayudasteColegio) o.push({ id: 'ayudar_colegio', label: 'Ayudar en el refugio: guardia, cocina, niños', cost: 2, goto: 'colegio',
        effects: [['flag', 'ayudasteColegio'], ['stat', 'ayudaste', 'el refugio del colegio'], ['trust', 'noa', 12], ['fear', -10], ['tired', 6],
          ['log', 'narr', 'Un niño te dibuja con capa y una campana. No tienes capa, pero el dibujo manda: esta noche duermes como héroe de primaria.']] });
      if (E.hasTag(s, 'persuasion') && s.day >= 2 && !s.flags.calmasteColegio) o.push({ id: 'calmar_colegio', label: 'Hablar al refugio y calmar el pánico (profesora)', cost: 1, goto: 'colegio',
        effects: [['flag', 'calmasteColegio'], ['fear', -12], ['trust', 'noa', 10],
          ['log', 'narr', 'Tu voz de aula funciona también para adultos aterrados. Noa lo apunta todo en su libreta de mensajera.']] });
      if (s.day >= 3 && !s.flags.peleaColegio) o.push(combatOpt('pelea_colegio', 'Bajar al sótano: algo recita entre las calderas', 1,
        spec(s, 'El conserje, o lo que recita en el sótano', 8, 'colegio', 'colegio', 'colegio', 'bar', { noise: 3,
          win: [['flag', 'peleaColegio'], ['flag', 'conoceTunel'], ['fear', -4],
            ['log', 'narr', 'El sótano queda en silencio y, tras las calderas, ves la boca del túnel de servicio. Noa tenía razón.']],
          partial: [['flag', 'peleaColegio'], ['health', -10], ['fear', 12]],
          lose: [['health', -18, 'El sótano te venció.'], ['fear', 16], ['place', 'bar']] })));
      var r = registrar(s, 'colegio', ['comida', 'vendas', null], 'Registrar cocina y enfermería del colegio');
      if (r) o.push(r);
      o = o.concat(exits([['bar', 'el bar'], ['iglesia', 'la iglesia'], ['calle', 'la calle']]));
      return cap5(o);
    },
  };

  SCENES.bosque = {
    title: 'El bosque', place: 'bosque',
    art: function (s) {
      return { priority: s.day >= 1 ? 'peligro' : 'descubrimiento',
        actors: s.day >= 1 ? ['zombi2'] : [], image: 'bosque', ono: s.day === 0 ? '¡CRAC…!' : '¡GRRR!',
        bubble: null };
    },
    text: function (s) {
      return dia(s, [
        'El bosque huele a resina y a tierra mojada. Entre los árboles hay brillos extraños a plena mañana, pequeños y en fila, como luciérnagas que hubieran aprendido a formarse. Los pájaros no cantan. Los cuervos miran desde las ramas altas, quietos, todos hacia la ciudad.',
        'Los brillos del bosque ya no son pequeños ni están en fila: se mueven entre los troncos a la altura de una persona. Los animales han huido en silencio, que es la forma más elocuente de huir.',
        'El bosque es ahora la parte de atrás del cerco: alambrada entre los árboles, focos que barren la maleza y, dentro, muertos que caminan hacia la casa vieja siguiendo una llamada que no se oye.',
        'En el claro del bosque hay un círculo de piedras y ceniza de incienso. Alguien hizo aquí el primer ensayo, o el último. La sal en el suelo aún marca el borde, y nada la cruza desde fuera. Desde dentro, otra cosa.',
        'Último día de bosque. Los brillos se han apagado o se han juntado en un solo sitio: la ciudad. Lo que quede por hacer, se hace entre casas, no entre árboles.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 0 && !s.flags.brillosBosque) o.push({ id: 'brillos', label: 'Acercarte a los brillos entre los árboles', cost: 1, goto: 'bosque',
        effects: [['flag', 'brillosBosque'], ['clue', 'brillos extraños en el bosque'], ['fear', 8],
          ['log', 'narr', 'Los brillos se apagan al acercarte y se encienden a tu espalda. No son luciérnagas. Son como ojos que parpadean al revés.']] });
      if (s.day >= 2 && !s.flags.conoceCerco) o.push({ id: 'bosque_cerco', label: 'Reconocer el cerco desde el bosque', cost: 2, goto: 'bosque',
        effects: [['flag', 'conoceCerco'], ['clue', 'el cerco se refuerza al amanecer del día 5'],
          ['log', 'mech', 'Desde el bosque se ven los turnos, el punto ciego tras la alambrada y la hora del relevo. El cerco se cierra del todo al amanecer del día 5.']] });
      if ((s.cure.cientifica || s.cure.alternativa) && !s.cure.laboratorio && s.items.includes('velas') && s.items.includes('sal')) {
        o.push({ id: 'preparar_bosque', label: 'Preparar el círculo en el claro del bosque', cost: 2, goto: 'bosque',
          effects: [['cure', 'laboratorio'], ['flag', 'ritualEnBosque'], ['fear', 8],
            ['log', 'mech', 'Lugar del ritual preparado: el claro, el círculo de piedras y tu sal sobre la ceniza vieja.']] });
      }
      if (ritualListo(s) && s.flags.ritualEnBosque) o.push({ id: 'ritual_bosque', label: 'Empezar el ritual inverso en el claro', cost: 1, goto: 'sintesis',
        effects: [['flag', 'sintesisEnMarcha']] });
      if (s.day >= 1) o.push(combatOpt('pelea_bosque', 'Cruzar el bosque entre los brillos', 1,
        spec(s, 'Un muerto entre los árboles', 8, 'bosque', 'bosque', 'calle', 'calle', { noise: 2,
          win: [['fear', -4]], partial: [['health', -10], ['fear', 12], ['place', 'calle']],
          lose: [['health', -18, 'Te alcanzó entre los árboles.'], ['fear', 16], ['place', 'calle']] })));
      var r = registrar(s, 'bosque', ['pistola', 'incienso', null], 'Registrar la caseta del guarda');
      if (r) o.push(r);
      o = o.concat(exits([['calle', 'la calle', 'Volver a la calle', 2], ['cerco', 'el cerco', 'Ir al cerco entre los árboles', 2]]));
      return cap5(o);
    },
  };

  SCENES.cerco = {
    title: 'El cerco militar', place: 'cerco',
    art: function (s) {
      return { priority: 'peligro', actors: ['hector'], image: 'cerco', ono: '¡ALTO! ¡NO CRUCEN!',
        bubble: s.day < 2 ? 'Circulen. No hay nada que ver.' : 'Nadie sale. Órdenes.' };
    },
    text: function (s) {
      if (s.day < 2) return 'Todavía no hay cerco: solo una rotonda, un control de tráfico raro y militares de paisano que fingen mirar el móvil. La ciudad aún cree que puede salir de sí misma. Los cuervos, en la señal de tráfico, parecen saber más.';
      return 'Vallas, focos, un blindado y soldados jóvenes con miedo dentro del uniforme. El cerco no es un muro: es una decisión con alambrada. Al otro lado, la carretera vacía y el mundo que sigue sin vosotros. Un altavoz repite que es por vuestra seguridad. Héctor, el cabo de guardia, mira hacia dentro del cerco más que hacia fuera: su hermana vive en tu calle.';
    },
    options: function (s) {
      var o = [];
      if (huidaPreparada(s) && s.day >= 2) o.push({ id: 'cruzar_preparado', label: 'Cruzar el cerco: tu preparación, ahora', cost: 1, goto: 'cruce_cerco',
        effects: [['log', 'mech', 'Huida preparada: túnel, convoy o distracción. Esto no es un chequeo a la desesperada; es un plan.']] });
      if (s.day >= 2 && !s.flags.conocesCerco) o.push({ id: 'observar_cerco', label: 'Observar el cerco: turnos, puntos débiles', cost: 2, goto: 'cerco',
        effects: [['flag', 'conocesCerco'], ['clue', 'el cerco se refuerza al amanecer del día 5'],
          ['log', 'mech', 'El cerco se cierra del todo al amanecer del día 5. Después, ni contrahechizo ni huida: limpieza. El reloj manda.']] });
      if (s.day >= 2 && !s.flags.hablasteHector) o.push({ id: 'hector_hablar', label: 'Hablar con Héctor, el cabo de guardia', cost: 1, goto: 'cerco',
        effects: [['met', 'hector'], ['flag', 'hablasteHector'],
          ['log', 'narr', '«Mi hermana vive en tu calle», dice Héctor sin que le preguntes. «Si la ves, dile que su hermano está en la valla y que no ha disparado a nadie. Todavía.»']] });
      if (s.day >= 2 && s.day <= 4 && !s.items.includes('pase_convoy') && !s.flags.convoyAcordado) {
        o.push({ id: 'sobornar_hector', label: 'Sobornar a Héctor: un pase para el convoy', cost: 1, goto: 'cerco',
          check: { label: 'Persuasión (soborno a Héctor)', npc: 'hector', base: 36, threshold: 60,
            bonuses: [{ flag: 'hablasteHector', value: 12, label: 'su hermana vive dentro' }, { item: 'antibioticos', value: 14, label: 'antibióticos para su hermana' }, { item: 'comida', value: 8, label: 'comida' }, { tag: 'persuasion', value: 10, label: 'persuasión' }],
            successGoto: 'cerco', failGoto: 'cerco',
            successEffects: [['item', 'pase_convoy'], ['flag', 'convoyAcordado'], ['trust', 'hector', 15],
              ['log', 'mech', 'Huida preparada: pase del convoy firmado por Héctor. El convoy sale el día 4 y caduca con él; el pase, no.']],
            failEffects: [['fear', 8], ['log', 'narr', '«Nadie sale. Órdenes.» Lo dice mirando hacia tu calle. Vuelve con algo que su hermana necesite.']] } });
      }
      if (s.day >= 2 && !s.flags.distraccionPreparada && (s.items.includes('campana') || s.flags.ayudasteBar || s.flags.ayudasteColegio)) {
        o.push({ id: 'preparar_distraccion', label: 'Preparar una distracción: campanas y ruido al otro lado', cost: 2, goto: 'cerco',
          effects: [['flag', 'distraccionPreparada'], ['noise', 'cerco', 2],
            ['log', 'mech', 'Distracción preparada: cuando suenen las campanas y el generador del bar, la valla mirará hacia dentro. Conociendo los turnos, cruzar será un plan, no una moneda al aire.']] });
      }
      if (s.day >= 2) o.push({ id: 'negociar_cerco', label: 'Negociar con el oficial: información por salida', cost: 1, goto: 'cerco',
        check: { label: 'Persuasión (oficial del cerco)', base: 30, threshold: 70,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'conocesCerco', value: 10, label: 'conoces sus turnos' }, { item: 'grimorio', value: 10, label: 'llevas el grimorio' }],
          successGoto: 'cerco', failGoto: 'cerco',
          successEffects: [['flag', 'oficialTeDebe'], ['log', 'narr', 'El oficial baja la voz: «Si traes algo que valga la pena, yo miro a otro lado una vez. Una.»']],
          failEffects: [['fear', 8], ['log', 'narr', '«Nadie sale. Órdenes.» Lo dice como quien se lo repite a sí mismo para creérselo.']] } });
      o = o.concat(exits([['calle', 'la calle', 'Volver a la calle', 2], ['bosque', 'el bosque', 'Ir al bosque', 2]]));
      return cap5(o);
    },
  };
  SCENES.cruce_cerco = {
    title: 'Cruzar el cerco', place: 'cerco',
    art: { priority: 'peligro', actors: ['hector', 'zombi1'], image: 'cerco', ono: '¡ALTO! ¡EH, TÚ!', bubble: null },
    text: function (s) {
      if (s.flags.crucePorTunel || s.flags.tunelPreparado) return 'El túnel huele a agua estancada y a tierra. Detrás queda el colegio y su pizarra; delante, tras la alambrada, la carretera vacía y el amanecer de un mundo que sigue. Los tablones aguantan. Tu preparación aguanta. Solo falta cruzar sin recitar nada, ni en sueños.';
      if (s.items.includes('pase_convoy') || s.flags.convoyAcordado) return 'El convoy de suministros ronca junto a la valla, con Héctor fingiendo revisar papeles. Tu pase lleva su firma y su miedo. Al otro lado, la carretera. Detrás, las campanas sin viento. Solo falta subir y no mirar atrás cuando te llamen por tu nombre.';
      return 'Suenan las campanas de la iglesia y el generador del bar a la vez, y toda la valla mira hacia dentro. Tu distracción, tu punto ciego, tu relevo conocido: el plan entero cabe en diez segundos de carrera. Detrás, la llamada. Delante, la carretera.';
    },
    options: function (s) {
      var o = [
        { id: 'cruzar_ya', label: 'Cruzar ahora, sin mirar atrás', cost: 1, goto: 'final',
          check: { label: 'Huida preparada (cerco)', base: 52, threshold: 60,
            bonuses: [{ flag: 'tunelPreparado', value: 22, label: 'túnel despejado y apuntalado' }, { item: 'pase_convoy', value: 22, label: 'pase firmado por Héctor' }, { flag: 'distraccionPreparada', value: 16, label: 'distracción preparada' }, { flag: 'conocesCerco', value: 10, label: 'conoces los turnos' }, { tag: 'huida', value: 10, label: 'piernas/barrio' }],
            successGoto: 'final', failGoto: 'final',
            successEffects: [['finish', { id: 'huida', title: 'Al otro lado', cause: 'Cruzaste el cerco con un plan preparado durante días. La ciudad y su llamada quedaron atrás.' }]],
            failEffects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco a la carrera, perdiendo la mochila y casi el nombre. La ciudad quedó atrás.' }]] } },
      ];
      if (s.companion) o.push({ id: 'cruzar_con', label: 'Cruzar con quien te acompaña, cueste lo que cueste', cost: 1, goto: 'final',
        effects: [['health', -12, 'La alambrada cobra su peaje.'],
          ['finish', { id: 'huida', title: 'Al otro lado, los dos', cause: 'Cruzaste el cerco sin dejar a nadie atrás. La alambrada cobró, pero cruzasteis.' }]] });
      if (s.day < 5) o.push({ id: 'volver_cruce', label: 'Volver: aún no, queda algo por hacer dentro', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 4], ['log', 'narr', 'Das media vuelta. El plan seguirá ahí mañana, si el cerco no se cierra antes.']] });
      return o;
    },
  };

  // ================= NOCHE / DORMIR =================
  SCENES.noche = {
    title: 'Cae la noche', place: null,
    art: function (s) { return { priority: 'peligro', actors: [], image: 'bosque', ono: '¡DON… GRRR…!', bubble: null }; },
    text: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' ||
        s.place === 'iglesia' || s.place === 'biblioteca' || (s.flags.refugioFarmacia && s.place === 'farmacia') ||
        (s.flags.salPuerta && s.place === 'casa');
      return 'La noche cae de golpe y la ciudad cambia de dueño. La llamada sube de noche: no se oye, se nota, como una mano en la nuca. ' +
        (seguro ? 'Donde estás se puede dormir con la puerta cerrada, sal en el umbral y alguien de guardia. El cuerpo lo sabe y empieza a apagarse solo.' :
          'Donde estás no es un buen sitio para dormir, y lo sabes. Fuera, algo recita en voz baja y las campanas le contestan. Dormir aquí es una apuesta; seguir despierto, otra peor.') +
        ' Mañana será el día ' + (s.day + 1) + (s.day + 1 >= 5 ? ': el amanecer del desenlace.' : '.');
    },
    options: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' ||
        s.place === 'iglesia' || s.place === 'biblioteca' || (s.flags.refugioFarmacia && s.place === 'farmacia') ||
        (s.flags.salPuerta && s.place === 'casa');
      var o = [
        { id: 'dormir', label: seguro ? 'Dormir aquí, a salvo' : 'Dormir aquí, sea lo que sea', cost: 0, goto: '__return__',
          effects: [['sleep', seguro ? 'seguro' : (s.place === 'casa' || s.place === 'farmacia' ? 'regular' : 'intemperie')]] },
      ];
      if (s.day < 4) o.push({ id: 'seguir_despierto', label: 'Seguir despierto unas horas más (miedo y errores)', cost: 0, goto: '__return__',
        effects: [['actions', 4], ['fear', 12], ['tired', 20], ['health', -4, 'El cuerpo dijo basta.'], ['log', 'mech', 'Robas horas a la noche: +4 acciones, miedo +12, cansancio +20. Y la llamada, más cerca. Mañana lo pagarás.']] });
      return o;
    },
  };

  // ================= BEATS DEL DIRECTOR =================
  SCENES.beat_senal = {
    title: 'Por lo tanto… la señal', place: 'calle',
    art: { priority: 'descubrimiento', actors: ['noa'], image: 'calle', ono: '¡DON… DON…!', bubble: '¿Lo oyes? Sin viento.' },
    text: 'A media tarde, las campanas suenan tres veces sin viento y todos los cuervos de la calle giran la cabeza a la vez hacia la casa vieja. Noa, la chica de la mochila, lo graba con el móvil. «Esto no es el otoño», dice. «Esto es alguien llamando. Y lo de dentro de las casas está contestando dormido.» De la casa vieja sale un hilo de incienso, recto como una firma.',
    options: [
      { id: 'seguir_senal', label: 'Ir a la casa vieja a ver qué pasa', cost: 1, goto: 'casa_vieja',
        effects: [['clue', 'la casa vieja huele a incienso'], ['place', 'casa_vieja'], ['fear', 5]] },
      { id: 'hablar_noa_beat', label: 'Quedarte con Noa y comparar notas', cost: 1, goto: '__return__',
        effects: [['met', 'noa'], ['flag', 'hablasteNoa'], ['clue', 'brillos en el bosque, según Noa'], ['trust', 'noa', 10]] },
      { id: 'ignorar_senal', label: 'Ignorarlo. Hoy ya has tenido suficiente', cost: 1, goto: '__return__',
        effects: [['fear', 4], ['log', 'info', 'Ignoras la señal. El juego lo recuerda: es el tercer indicio del día 0 que dejas pasar, y la llamada también lo recuerda.']] },
    ],
  };
  SCENES.beat_brote = {
    title: 'Pero… el brote', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi1'], image: 'calle', ono: '¡GRRR! ¡CORRE!', bubble: null },
    text: 'Amanece el día 1 y la ciudad ya no finge. En la esquina, el marido de Lucía, con la bata de casa, se abalanza sobre un repartidor que grita que lo conoce, que es su vecino. Ya no es su vecino: es una boca que recita entre mordidas. La gente corre. Tú estás demasiado cerca para fingir que no lo has visto.',
    options: function (s) {
      return [
        combatOpt('pelea_brote', 'Interponerte: empujar, golpear, lo que sea', 1,
          spec(s, 'El primer muerto, a plena luz', 7, 'calle', '__return__', '__return__', 'casa', { noise: 3,
            win: [['stat', 'ayudaste', 'el repartidor de la esquina'], ['fear', -4]],
            partial: [['health', -8], ['fear', 10]],
            lose: [['health', -16, 'El primer muerto te alcanzó.'], ['fear', 16], ['place', 'casa']] })),
        { id: 'huir_brote', label: 'Correr. Hoy no eres un héroe', cost: 1, goto: '__return__',
          effects: [['fear', 12], ['tired', 10], ['log', 'narr', 'Corres con los demás. Detrás, el grito se corta de una forma que no olvidarás, y la recitación sigue sin él.']] },
        { id: 'mirar_brote', label: 'Quedarte mirando: necesitas entenderlo', cost: 1, goto: '__return__',
          effects: [['clue', 'los muertos obedecen una llamada'], ['fear', 14], ['cure', 'verdad'],
            ['log', 'mech', 'Aprendes algo horrible y útil: no muerden por hambre. Muerden porque algo los llama, y quieren que tú también oigas la llamada.']] },
      ];
    },
  };
  SCENES.beat_cerco = {
    title: 'Por lo tanto… el cerco', place: 'calle',
    art: { priority: 'descubrimiento', actors: ['hector'], image: 'cerco', ono: '¡ATENCIÓN!', bubble: 'La ciudad queda en cuarentena.' },
    text: 'Día 2. Los altavoces del ejército despiertan al barrio: «La ciudad queda en cuarentena. Nadie entra, nadie sale. Es por su seguridad.» En la rotonda ya hay vallas y focos. Marta, desde la puerta del bar, lo resume mejor que el altavoz: «Nos han encerrado con el problema y han tirado la llave fuera. Y el problema, encima, recita.»',
    options: [
      { id: 'ir_cerco_beat', label: 'Ir a ver el cerco con tus propios ojos', cost: 2, goto: 'cerco', effects: [['place', 'cerco'], ['clock', 'cerco', 2]] },
      { id: 'organizar_beat', label: 'Ayudar a organizar el barrio: refugios y turnos', cost: 2, goto: '__return__',
        effects: [['trust', 'marta', 12], ['trust', 'lucia', 8], ['stat', 'ayudaste', 'el barrio el día del cerco'], ['fear', -8]] },
      { id: 'buscar_ines_beat', label: 'Buscar a Inés: si hay contrahechizo, es ahora', cost: 2, goto: 'biblioteca', effects: [['place', 'biblioteca']] },
    ],
  };
  SCENES.beat_ines = {
    title: 'Pero… la crisis de Inés', place: 'biblioteca',
    art: { priority: 'peligro', actors: ['ines', 'zombi2'], image: 'biblioteca', ono: '¡INÉS!', bubble: '¡La ficha! ¡La transcripción!' },
    text: 'Día 3. La biblioteca pierde su silencio en una hora: un lector «dormido» se levanta entre las estanterías recitando, y otros le contestan desde la calle. Inés queda atrapada tras el mostrador, con el lápiz del moño en la mano como una espada pequeña. Te ve. «¡Si no salgo, la transcripción!», grita. «¡Y que lo lea Ruiz!»',
    options: function (s) {
      return [
        combatOpt('rescatar_ines', 'Abrirte paso hasta Inés', 1,
          spec(s, 'Los lectores se levantan', 9, 'biblioteca', 'biblioteca', 'biblioteca', 'calle', { noise: 3,
            win: [['trust', 'ines', 25], ['cure', 'cientifica'], ['cure', 'verdad'], ['stat', 'ayudaste', 'Inés en la biblioteca'],
              ['log', 'narr', 'La sacas de allí. «Vale», dice, sin aliento, recolocándose las gafas de media luna. «Tú mandas. Yo leo.»']],
            partial: [['health', -12], ['fear', 12], ['trust', 'ines', 15], ['cure', 'cientifica'], ['cure', 'verdad']],
            lose: [['health', -20, 'Los lectores te vencieron.'], ['fear', 18], ['place', 'calle'],
              ['npcAlive', 'ines', false], ['log', 'danger', 'Inés no sale de la biblioteca. Su transcripción y el padre Ruiz quedan como vía: el contrahechizo no muere con ella, pero el precio sube.']] })),
        { id: 'transcripcion_beat', label: 'Ir a por la transcripción del mostrador', cost: 1, goto: 'biblioteca',
          effects: [['item', 'transcripcion'], ['cure', 'cuaderno'], ['npcAlive', 'ines', false], ['fear', 14],
            ['log', 'danger', 'Coges la transcripción y su lápiz. Detrás, la biblioteca se apaga. El padre Ruiz tendrá que leer esto con voz de mando.']] },
        { id: 'huir_ines', label: 'Huir de la biblioteca', cost: 1, goto: 'calle',
          effects: [['npcAlive', 'ines', false], ['fear', 16], ['place', 'calle'],
            ['log', 'danger', 'Corres. Las gafas de media luna se quedan atrás. La transcripción, en el mostrador, espera a quien vuelva a por ella.']] },
      ];
    },
  };
  SCENES.beat_ruiz_busca = {
    title: 'Por lo tanto… el padre Ruiz te busca', place: 'iglesia',
    art: { priority: 'npc', actors: ['ruiz'], image: 'casa', ono: null, bubble: 'Te he estado buscando. Escucha.' },
    text: 'El padre Ruiz te encuentra donde estés, con la sotana remangada y una vela en la mano, encendida en pleno día. «Llevo días juntando piezas y todas apuntan a lo mismo: Darío leyó una página, los muertos obedecen una llamada y la última página del libro lo deshace, con un círculo y un precio. Si no lo persigues tú, no lo persigue nadie, y dentro de dos días el ejército limpia la ciudad con nosotros dentro.» Te deja una nota con tres nombres: Inés, Darío y el suyo. «No me hagas enterrarte recitando.»',
    options: [
      { id: 'aceptar_ruiz', label: 'Aceptar: perseguir el contrahechizo en serio', cost: 1, goto: '__return__',
        effects: [['cure', 'verdad'], ['cure', 'alternativa'], ['trust', 'ruiz', 15], ['flag', 'ruizTeEmpujo'],
          ['log', 'mech', 'El director garantiza el hilo: la verdad ya es tuya y Ruiz es tu vía alternativa. Faltan la página, el círculo y el precio.']] },
      { id: 'preguntar_ruiz_ines', label: 'Preguntarle dónde está Inés exactamente', cost: 1, goto: '__return__',
        effects: [['cure', 'verdad'], ['trust', 'ruiz', 8],
          ['log', 'narr', '«En la biblioteca, si sigue viva. Y si no, su transcripción en el mostrador. Las gafas de media luna no se pierden: se heredan.»']] },
      { id: 'rechazar_ruiz', label: 'Rechazarlo: quieres salir, no salvar la ciudad', cost: 1, goto: '__return__',
        effects: [['trust', 'ruiz', -15], ['fear', 6],
          ['log', 'narr', 'Ruiz te mira como a un sermón triste. «Entonces corre. Pero el cerco no tiene puerta, y lo sabes. Prepárate el túnel o el convoy, al menos.»']] },
    ],
  };
  SCENES.beat_cuenta = {
    title: 'Pero… la cuenta atrás', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi1', 'zombi2'], image: 'calle', ono: '¡GRRR! ¡DON!', bubble: null },
    text: 'Día 4. La horda deriva hacia el barrio siguiendo el ruido de cuatro días, las campanas suenan a deshora y el ejército refuerza el cerco para el amanecer de mañana. Marta lo dice en la puerta del bar, con la cuchara en la mano como una batuta: «Hoy se decide. Mañana solo se cobra.» Lo que te falte para el ritual o para la huida, hoy o nunca.',
    options: function (s) {
      var o = [];
      if (ritualListo(s)) o.push({ id: 'preparar_final_ritual', label: 'Preparar el final: el ritual, hoy', cost: 1, goto: 'sintesis',
        effects: [['flag', 'sintesisEnMarcha']] });
      else if (huidaPreparada(s)) o.push({ id: 'preparar_final_huida', label: 'Preparar el final: cruzar el cerco, hoy', cost: 1, goto: 'cruce_cerco',
        effects: [] });
      o.push({ id: 'buscar_falta', label: 'Buscar lo que te falta, sin parar', cost: 1, goto: '__return__', effects: [['fear', 6], ['clock', 'horda', 2]] });
      o.push({ id: 'despedirse', label: 'Despedirte de quien quede', cost: 1, goto: '__return__',
        effects: [['fear', -10], ['trust', 'marta', 10], ['trust', 'lucia', 10],
          ['log', 'narr', 'Abrazos con prisa, promesas con fecha de caducidad. La ciudad, un momento, vuelve a ser un barrio.']] });
      return o;
    },
  };

  // ================= RITUAL INVERSO / DESENLACE =================
  SCENES.sintesis = {
    title: 'El ritual inverso', place: null,
    art: { priority: 'peligro', actors: ['zombi1', 'zombi2'], image: 'grimorio', ono: '¡GRRR! ¡DON… DON…!', bubble: '¡No dejes que entren en el círculo!' },
    text: function (s) {
      var lector = s.cure.cientifica && s.npcs.ines.alive ? 'Inés, gafas de media luna y lápiz en el moño,' :
        s.cure.alternativa ? 'El padre Ruiz, sotana remangada y voz de mando,' :
        s.companion === 'dario' ? 'Darío, manos de tinta y culpa entera,' : 'Quien lee,';
      var falta = [];
      if (!s.cure.muestra && !s.cure.cuaderno) falta.push('la página');
      if (!s.cure.laboratorio) falta.push('el círculo');
      return lector + ' abre el grimorio por la última página dentro del círculo de sal. Las velas se inclinan hacia el libro, como si escucharan. Fuera del círculo, la ciudad entera contiene el aliento y los muertos empiezan a golpear la puerta con ritmo de hambre y de frase. ' +
        (falta.length ? 'Falta ' + falta.join(' y ') + ', y aun así la llamada ya ha notado que estáis aquí.' :
          'Todo está listo salvo el precio: el hechizo cobra algo que quieras, y hay que pagarlo antes de la última palabra.');
    },
    options: function (s) {
      var o = [];
      var puedeLeer = puedeLeerRitual(s);
      if (puedeLeer && !s.flags.precioPagado) {
        o.push({ id: 'precio_memoria', label: 'Pagar el precio: un recuerdo que quieras', cost: 1, goto: 'sintesis',
          effects: [['flag', 'precioPagado'], ['flag', 'precioMemoria'], ['fear', 12],
            ['log', 'narr', 'Entregas un recuerdo entero, con su olor y su luz. Mañana sabrás que lo tuviste. No sabrás cuál era. El círculo se cierra con un sonido de campana pequeña.']] });
        o.push({ id: 'precio_sangre', label: 'Pagar el precio: tu sangre en el círculo', cost: 1, goto: 'sintesis',
          effects: [['flag', 'precioPagado'], ['flag', 'precioSangre'], ['health', -18, 'El precio, cobrado en sangre.'], ['fear', 8],
            ['log', 'narr', 'La sal bebe y las velas se enderezan. El precio está pagado; ahora, a defender la lectura.']] });
        if (s.companion === 'dario' || s.npcs.dario.alive && s.flags.darioPerdonado) {
          o.push({ id: 'precio_dario', label: 'Que Darío se quede leyendo hasta el final', cost: 1, goto: 'sintesis',
            effects: [['flag', 'precioPagado'], ['flag', 'precioLector'], ['trust', 'dario', 20], ['fear', 14],
              ['log', 'narr', '«Lo empecé yo», dice Darío, y se sienta dentro del círculo con el libro. «Que lo termine yo.» La llamada, por primera vez, duda.']] });
        }
        if (s.items.includes('radio') || s.items.includes('reloj') || s.items.includes('incienso')) {
          o.push({ id: 'precio_objeto', label: 'Pagar el precio: entregar lo que te ata al mundo de antes', cost: 1, goto: 'sintesis',
            effects: [['flag', 'precioPagado'], ['flag', 'precioObjeto'],
              ['removeItem', s.items.includes('radio') ? 'radio' : s.items.includes('reloj') ? 'reloj' : 'incienso'], ['fear', 8],
              ['log', 'narr', 'Dejas el objeto en el centro del círculo. Se apaga solo, como una vela al revés. Precio pagado.']] });
        }
      }
      if (puedeLeer && s.flags.precioPagado) {
        o.push(combatOpt('defender_ritual', 'Defender el círculo mientras se lee el contrahechizo', 1,
          spec(s, 'Los muertos en la puerta del círculo', 10, s.place || 'iglesia', 'final_cura', 'final_cura',
            s.day >= 5 ? 'amanecer_final' : 'calle', { noise: 3,
              win: [['cure', 'sintetizada'], ['fear', -10]],
              partial: [['cure', 'sintetizada'], ['health', -12], ['fear', 10],
                ['log', 'danger', 'La última palabra se lee, pero tú sales tocado y el círculo, roto por un lado.']],
              lose: [['health', -22, 'Entraron en el círculo.'], ['fear', 18], ['place', 'calle'],
                ['log', 'danger', 'La lectura se interrumpe. No se pierde todo: la página queda, el precio está pagado y mañana es el último día.']] })));
      }
      if (!puedeLeer && s.day < 5) {
        o.push({ id: 'abortar_sintesis', label: 'Abortar: falta la página o quien la lea', cost: 1, goto: 'calle',
          effects: [['fear', 8], ['place', 'calle'], ['log', 'narr', 'Sales del círculo de espaldas, sin dar la espalda a la puerta. El contrahechizo espera; la horda, no.']] });
      }
      if (s.day < 5 && puedeLeer) o.push({ id: 'abortar_ritual', label: 'Abortar el ritual y huir con la página', cost: 1, goto: 'calle',
        effects: [['fear', 8], ['place', 'calle'], ['log', 'narr', 'Sales por la puerta de servicio con la página contra el pecho. La llamada te sigue un trecho, como un perro que duda.']] });
      if (s.day >= 5) o.push({ id: 'abortar_final', label: 'Abortar: ya no hay mañana para el ritual', cost: 0, goto: 'final',
        effects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Abortaste el ritual al amanecer del día 5 y saliste con la página, sin leerla.' }]] });
      return cap5(o);
    },
  };
  SCENES.final_cura = {
    title: 'La última palabra', place: null,
    art: { priority: 'descubrimiento', actors: [], image: 'grimorio', ono: '¡DON! ✓', bubble: null },
    text: function (s) {
      var precio = s.flags.precioMemoria ? 'Te falta un recuerdo y no sabes cuál. Es un precio justo por una ciudad entera, y aun así duele en un sitio sin nombre.' :
        s.flags.precioLector ? 'Darío se quedó leyendo hasta el final. Cuando la llamada se apagó, él seguía sentado en el círculo, con las manos limpias por primera vez en días. O eso quieres creer.' :
        s.flags.precioSangre ? 'La herida del círculo tardará en cerrar. Cada vez que duela, sabrás por qué.' :
        'El objeto que entregaste no aparece por ninguna parte. Mejor así.';
      return 'La última palabra no suena a trueno: suena a campana pequeña y a puerta que se cierra bien. Fuera, los muertos se detienen a mitad de frase, miran sus manos como quien despierta en un sitio raro y, uno a uno, se tumban a dormir el sueño que les debían. Los cuervos echan a volar, por fin, en todas direcciones. ' + precio + ' La ciudad sigue rodeada, pero el cerco ya solo es un problema de papeles.';
    },
    options: [
      { id: 'cerrar_ritual', label: 'Cerrar el grimorio y contar la historia entera', cost: 0, goto: 'final',
        effects: [['finish', { id: 'contrahechizo', title: 'El contrahechizo', cause: 'Leíste el ritual inverso, pagaste el precio y la llamada se apagó.' }]] },
    ],
  };

  SCENES.amanecer_final = {
    title: 'Amanecer del día 5', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi1', 'hector'], image: 'cerco', ono: '¡ALTO! ¡GRRR!', bubble: null },
    text: function (s) {
      if (s.cure.sintetizada) return 'Amanece con la llamada apagada y las radios despertando. El cerco tendrá que abrirse o explicarse.';
      if (ritualListo(s)) return 'Amanece el día 5 con el cerco cerrándose y la horda en la calle. Tienes la página, el círculo y quien la lea: unas horas robadas al ejército y a la llamada. El ritual o nada.';
      if (huidaPreparada(s)) return 'Amanece el día 5 con el cerco cerrándose. Tu plan de huida —túnel, convoy o distracción— sigue en pie unas horas más. Es ahora o es nunca.';
      return 'Amanece el día 5 y el cerco se cierra del todo. Sin el ritual listo ni una huida preparada, la ciudad se decide entre la horda y el ejército, y tú estás en medio con lo que hayas conseguido estos días.';
    },
    options: function (s) {
      var o = [];
      if (s.cure.sintetizada) o.push({ id: 'entregar_amanecer', label: 'Salir a la calle con la llamada apagada', cost: 0, goto: 'final',
        effects: [['finish', { id: 'contrahechizo', title: 'El contrahechizo', cause: 'Leíste el ritual inverso, pagaste el precio y la llamada se apagó.' }]] });
      else if (ritualListo(s)) o.push({ id: 'ultimo_ritual', label: 'Último ritual inverso, al amanecer', cost: 0, goto: 'sintesis', effects: [] });
      if (!s.cure.sintetizada && huidaPreparada(s)) o.push({ id: 'huir_preparado_final', label: 'Cruzar el cerco con tu plan preparado', cost: 0, goto: 'final',
        check: { label: 'Huida preparada (amanecer del día 5)', base: 52, threshold: 60,
          bonuses: [{ flag: 'tunelPreparado', value: 22, label: 'túnel despejado y apuntalado' }, { item: 'pase_convoy', value: 22, label: 'pase firmado por Héctor' }, { flag: 'distraccionPreparada', value: 16, label: 'distracción preparada' }, { flag: 'conocesCerco', value: 10, label: 'conoces los turnos' }, { tag: 'huida', value: 10, label: 'piernas/barrio' }],
          successGoto: 'final', failGoto: 'final',
          successEffects: [['finish', { id: 'huida', title: 'Al otro lado', cause: 'Cruzaste el cerco al amanecer con un plan preparado durante días. La llamada quedó atrás.' }]],
          failEffects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco a la carrera, perdiendo la mochila y casi el nombre. La ciudad quedó atrás.' }]] } });
      if (!s.cure.sintetizada && !ritualListo(s) && !huidaPreparada(s)) {
        o.push({ id: 'huir_cerco_final', label: 'Intentar cruzar el cerco a la desesperada', cost: 0, goto: 'final',
          check: { label: 'Huida final (cerco)', base: 34, threshold: 62,
            bonuses: [{ flag: 'conocesCerco', value: 16, label: 'conoces los turnos' }, { flag: 'oficialTeDebe', value: 22, label: 'el oficial te debe una' }, { tag: 'huida', value: 12, label: 'piernas/barrio' }],
            successGoto: 'final', failGoto: 'final',
            successEffects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco sin plan y sin contrahechizo. La ciudad quedó atrás.' }]],
            failEffects: [['finish', { id: 'muerte_cerco', title: 'El cerco', cause: 'El cerco no se abrió para ti.' }]] } });
      }
      if (!s.cure.sintetizada) o.push({ id: 'quedarse_final', label: 'Quedarte con los tuyos hasta el final', cost: 0, goto: 'final',
        effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Elegiste no dejar a nadie atrás.' }]] });
      return o;
    },
  };
  SCENES.final = {
    title: 'Última página', place: null,
    art: { priority: 'estancia', actors: [], image: 'grimorio', ono: 'FIN', bubble: null },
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
    { id: 'crisis_ines', kind: 'pero', once: true, scene: 'beat_ines',
      why: 'día 3: Inés queda atrapada en la biblioteca; su hilo entra en crisis.',
      when: function (s) { return s.day === 3 && s.npcs.ines.alive; } },
    { id: 'ruiz_busca', kind: 'por_lo_tanto', once: true, scene: 'beat_ruiz_busca',
      why: 'el hilo del contrahechizo no puede morir por inacción: el padre Ruiz te busca.',
      when: function (s) { return s.day >= 3 && !s.cure.verdad; } },
    { id: 'cuenta_atras', kind: 'pero', once: true, scene: 'beat_cuenta',
      why: 'día 4: horda, campanas y cerco fuerzan la decisión.',
      when: function (s) { return s.day === 4; } },
  ];

  E.registerOrigin({
    id: 'grimorio', name: 'Grimorio maldito', accent: '#c9a227',
    startScene: 'inicio', startPlace: 'casa',
    npcs: NPCS, places: PLACES, items: ITEMS, scenes: SCENES, director: DIRECTOR,
    // Etiquetas del diario para las claves fijas de state.cure.
    thread: [
      ['verdad', 'La verdad: Darío leyó el hechizo'],
      ['muestra', 'El grimorio, en tus manos'],
      ['cuaderno', 'Contrahechizo transcrito'],
      ['cientifica', 'Inés comprometida a leerlo'],
      ['alternativa', 'El padre Ruiz, por si Inés no puede'],
      ['laboratorio', 'Lugar del ritual preparado'],
      ['sintetizada', 'Contrahechizo leído'],
    ],
    // Las dos vías de final viables de esta partida.
    routes: [
      { id: 'ritual', title: 'El ritual inverso',
        text: 'Grimorio o transcripción + Inés o el padre Ruiz + un círculo preparado, y un precio que pagar: un recuerdo, tu sangre, un objeto o alguien que se quede leyendo.' },
      { id: 'huida', title: 'Cruzar el cerco',
        text: 'Túnel del colegio despejado, pase del convoy de Héctor o una distracción de campanas con los turnos conocidos. Prepararlo lleva días; cruzarlo, diez segundos.' },
    ],
  });
})(typeof window !== 'undefined' ? window : globalThis);
