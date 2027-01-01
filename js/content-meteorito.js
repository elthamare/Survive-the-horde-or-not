// ¡Que vienen! 4.0 — contenido del origen METEORITO (cierre de historias).
// Cadena de conocimiento: señales (rumor) -> procesión/cordón (confirmado)
// -> datos y riesgo entendidos con Noa o Héctor (comprendido). Ningún
// final se regala: fragmento y helicóptero exigen su cadena AND completa,
// con persona/piloto vivos, y un parcial consume el intento sin dar el
// final. El azar de rutas retrasa o encarece vías, nunca las cierra.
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
        (p.looted === 1 ? ', aunque ya revolviste aquí y queda poco' : p.looted >= 2 ? ', aunque ya casi no queda nada que merezca la pena' : ''),
      cost: 2, goto: place,
      effects: [['loot', place], ['noise', place, noise]].concat(item ? [['item', item]] : [['log', 'info', 'Solo encuentras polvo, papeles amarillentos y un olor agrio que prefieres no identificar, porque en esta ciudad ya nada huele a simple abandono.']]) };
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
  // ---- Conocimiento y azar de rutas (contrato del motor) ----
  function know(s, c, n) { return E.know(s, c, n || 1); }
  function lvl(s, c) { return E.knowLevel(s, c); }
  function tardia(s, id) { return E.routeMode(s, id) === 'tardia'; }
  // La vía tardía se abre del todo en routeDay: antes retrasa o encarece.
  function rutaCerradaAun(s, id) { return tardia(s, id) && s.day < E.routeDay(s, id); }
  function intentos(s, clave) { return (s.attempts && s.attempts[clave]) || 0; }
  function vivo(s, id) { return !!(s.npcs[id] && s.npcs[id].alive); }
  function conocido(s, id) { return !!(s.npcs[id] && s.npcs[id].met); }
  // Persona viva que sabe y está en el plan: Noa comprometida, o Héctor
  // comprometido con los datos de Noa ya obtenidos. Los muertos no cuentan.
  function personaFragmento(s) {
    if (vivo(s, 'noa') && s.cure.cientifica) return 'noa';
    if (vivo(s, 'hector') && s.cure.alternativa && (s.cure.cuaderno || s.items.includes('datos'))) return 'hector';
    return null;
  }
  function equipoFragmento(s) {
    return s.items.includes('guantes') && s.items.includes('contenedor') && !s.flags.contenedorDanado;
  }
  // Cadena AND del fragmento: comprendido + localizado + equipo + persona.
  function listo(s) {
    return know(s, 'fragmento', 3) && !!s.cure.muestra && equipoFragmento(s) && !!personaFragmento(s) &&
      (!E.maturationReady || E.maturationReady(s, 'fragmento'));
  }
  function faltaFragmento(s) {
    var f = [];
    if (!know(s, 'fragmento', 3)) f.push('comprender qué hace lo que cayó y cómo se apaga sin tocarlo');
    if (!s.cure.muestra) f.push('localizar el punto exacto entre la ceniza');
    if (!s.items.includes('guantes')) f.push('una protección gruesa para las manos');
    if (!s.items.includes('contenedor')) f.push('un recipiente metálico que cierre de verdad');
    if (s.flags.contenedorDanado) f.push('reparar el recipiente abollado en el último intento');
    if (!personaFragmento(s)) f.push('una persona viva que sepa hacerlo contigo y esté presente');
    var matF = E.maturationReason && E.maturationReason(s, 'fragmento');
    if (matF) f.push(matF);
    return f;
  }
  function pilotoVivo(s) {
    var p = s.flags.heliPiloto;
    return (p === 'dario' || p === 'hector') && vivo(s, p) && conocido(s, p) ? p : null;
  }
  // Cadena AND del helicóptero: descubierto + combustible + batería +
  // piloto vivo, conocido y presente (+ hermana preparada si pilota Darío,
  // porque el texto promete que ella sube en camilla).
  function heliListo(s) {
    if (E.maturationReady && !E.maturationReady(s, 'helicoptero')) return false;
    if (!know(s, 'helicoptero', 2) || !s.flags.heliCombustible || !s.flags.heliBateria) return false;
    var p = pilotoVivo(s);
    if (!p) return false;
    if (p === 'dario' && !s.flags.hermanaPreparada) return false;
    return true;
  }
  function heliFalta(s) {
    var f = [];
    if (!s.flags.heliCombustible) f.push('combustible para llenar el depósito');
    if (!s.flags.heliBateria) f.push('una batería de arranque que despierte el motor');
    if (!pilotoVivo(s)) f.push('alguien vivo y presente que se siente a los mandos y se atreva a despegar');
    else if (pilotoVivo(s) === 'dario' && !s.flags.hermanaPreparada) f.push('preparar la camilla de la hermana de Darío para subirla al tejado');
    var matH = E.maturationReason && E.maturationReason(s, 'helicoptero');
    if (matH) f.push(matH);
    return f;
  }

  function faltaCerco(s) {
    var f = [];
    if (!know(s, 'cerco', 2)) f.push('conocer los turnos de las vallas');
    if (!s.flags.conocesCerco && !s.flags.oficialTeDebe && !s.items.includes('mapa') && !s.flags.familiaRefugio) {
      f.push('turnos conocidos, el mapa de Héctor, una deuda del oficial o el aviso de la familia');
    }
    var matCerco = E.maturationReason && E.maturationReason(s, 'cerco');
    if (matCerco) f.push(matCerco);
    return f;
  }
  var NPCS = {
    noa: { name: 'Noa, astrónoma aficionada', trust0: 42, look: 'lleva un gorro de lana amarillo y el telescopio colgado al hombro como si fuera un fusil', fear: 'que nadie la crea hasta que la horda ya esté llamando a la puerta', secret: 'calculó la trayectoria de lo que cayó y avisó a Protección Civil, pero allí la trataron como a una exagerada' },
    hector: { name: 'Héctor, guarda forestal', trust0: 40, look: 'viste el uniforme verde de guarda, lleva el hacha al cinturón y la barba se le ha encanecido entre los pinos, a fuerza de inviernos y de mirar', fear: 'que el bosque arda con gente atrapada entre los pinos', secret: 'guarda garrafas de combustible en su caseta y conoce los senderos que nadie vigila' },
    ivan: { name: 'Iván, cazador', trust0: 38, look: 'lleva la chaqueta de camuflaje abierta y la mano derecha vendada con un trapo que supura por los bordes', fear: 'que lo echen del refugio en cuanto alguien descubra lo que le pasa en la mano', secret: 'entró en el bosque acordonado durante la primera noche y se lo ha callado a todo el mundo' },
    lucia: { name: 'Lucía, la farmacéutica', trust0: 45, look: 'lleva las gafas siempre puestas, la bata abrochada hasta arriba y el pelo recogido para que nada le estorbe', fear: 'que la farmacia se quede sin medicinas que repartir cuando llegue alguien sangrando', secret: 'guarda antibióticos apartados para quien de verdad los necesite' },
    marta: { name: 'Marta, la del bar', trust0: 55, look: 'lleva el moño bien tirante, el delantal manchado de sopa y una voz de sargento que ordena sin gritar', fear: 'quedarse sola en el bar cuando el último cliente cierre la puerta por fuera', secret: 'el generador del bar aún conserva combustible, aunque ella lo raciona como si fuera oro' },
    tomas: { name: 'Tomás, tu vecino', trust0: 50, look: 'lleva un chaleco lleno de bolsillos y una linterna sujeta a la frente, listo para un apagón que ya ha llegado', fear: 'que le pase algo a su mujer mientras él está ayudando a todo el barrio', secret: 'guarda comida para un mes y una batería de coche que no enseña a nadie' },
    dario: { name: 'Darío, el herido de urgencias', trust0: 36, look: 'lleva la ropa arrugada de dormir en una silla, la pierna vendada y las gafas de sol subidas a la frente, como si aún pensara salir a la calle', fear: 'irse de la ciudad y dejar a su hermana abandonada en el hospital', secret: 'su hermana está ingresada en una planta del hospital y no puede moverse por sí sola' },
  };
  var PLACES = {
    casa: { name: 'Tu casa', known0: true, x: 1, y: 2 },
    calle: { name: 'La calle', known0: true, x: 2, y: 2 },
    farmacia: { name: 'Farmacia de Lucía', known0: true, x: 3, y: 2 },
    bar: { name: 'Bar de Marta', known0: true, x: 4, y: 2 },
    bosque: { name: 'El bosque', known0: true, x: 0, y: 1 },
    crater: { name: 'Zona acordonada del bosque', x: 0, y: 0 },
    hospital: { name: 'Hospital', x: 4, y: 0 },
    tejado: { name: 'Tejado cerrado del hospital', x: 4, y: 1 },
    colegio: { name: 'Colegio (refugio)', x: 3, y: 1 },
    cerco: { name: 'El cerco militar', x: 1, y: 0 },
  };
  var ITEMS = {
    reloj: { name: 'Reloj de pulsera', desc: 'Su segundero marca la hora exacta con un tic-tac obstinado, y saber cuánto queda de luz deja de ser una adivinanza.' },
    linterna: { name: 'Linterna', desc: 'Su haz corta la oscuridad y te deja ver el suelo, aunque también anuncia tu presencia a cualquier muerto que ande cerca.' },
    comida: { name: 'Comida enlatada', desc: 'Una lata fría entre las manos calma el estómago, ordena un poco la cabeza y puede abrir una conversación o distraer a un zombi hambriento.' },
    sarten: { name: 'Sartén de hierro', desc: 'Es hierro macizo y pesa en la mano como una promesa seria; cuando golpea, suena a campana rota y todo el mundo se gira.' },
    pistola: { name: 'Pistola', desc: 'Fría y más pesada de lo que parece; con balas, cada disparo retumba por el barrio y levanta la cabeza de todos los muertos que dormían.' },
    balas: { name: 'Balas', desc: 'Sin estas balas, la pistola se queda en un pisapapeles con gatillo y mucha falsa confianza.' },
    tablones: { name: 'Tablones y clavos', desc: 'Con estos tablones y clavos puedes levantar una barricada ante una puerta y dormir sin escuchar cada arañazo como si fuera el último.' },
    vendas: { name: 'Vendas', desc: 'Sirven para tapar una herida que sangra y para que una persona herida se crea capaz de seguir moviéndose.' },
    radio: { name: 'Radio a pilas', desc: 'Entre locución y locución se cuelan interferencias que respiran, y cuanto más cerca está el bosque, más alto cruje, como si algo le contestara.' },
    antibioticos: { name: 'Antibióticos', desc: 'Pueden frenar una infección corriente de una herida sucia, aunque hay fiebres en esta ciudad que no tienen nada de corrientes.' },
    guantes: { name: 'Guantes gruesos de protección', desc: 'Son fríos, pesados y torpes para cualquier tarea fina, pero protegen las manos de quemaduras, cortes y de tocar lo que nadie debería tocar a pelo.' },
    contenedor: { name: 'Contenedor metálico con tapa', desc: 'Es un recipiente metálico pesado, con una tapa que cierra con un golpe seco y correas para que nada se salga durante el camino.' },
    fragmento: { name: 'Lo que cayó, encerrado', desc: 'Dentro del recipiente algo brilla en violeta y late contra el metal, despacio, con un pulso que no es tuyo y que a veces parece acompasarse con el tuyo.' },
    datos: { name: 'Libreta de Noa', desc: 'Está llena de cifras, flechas y horas apuntadas con letra apretada y manchas de café, como si alguien hubiera intentado atrapar el cielo en papel.' },
    combustible: { name: 'Garrafa de combustible', desc: 'La garrafa huele a gasolina y a generador viejo: puede alimentar un motor, una motosierra o quemar lo que ya no deba seguir en pie.' },
    bateria: { name: 'Batería de arranque', desc: 'Es una batería pesada, con los bornes sucios y carga suficiente, si no está dañada, para despertar un motor que lleve días dormido.' },
    bengalas: { name: 'Bengalas', desc: 'Arden con una luz roja y alegre que distrae a los zombis, señala tu posición al cerco y tiñe el humo de sangre.' },
    hacha: { name: 'Hacha de Héctor', desc: 'El filo de Héctor corta leña y puertas atrancadas, y también zanja conversaciones con zombis que ya no escuchan razones.' },
    prismaticos: { name: 'Prismáticos', desc: 'Con los prismáticos puedes mirar la zona acordonada, las vallas y la horda desde lejos, antes de que el peligro te devuelva la mirada.' },
    mapa: { name: 'Mapa del bosque de Héctor', desc: 'Héctor marcó a lápiz los senderos del bosque y su caseta, con la letra apretada de quien conoce cada piedra y cada raíz.' },
  };

  var SCENES = {};

  // ================= INICIO / DÍA 0 =================
  SCENES.inicio = {
    title: 'Día 0 — Tu cocina', place: 'casa',
    art: art('descubrimiento', [], 'meteorito', '¡FSSSH… CRAC!', '…repetimos: fue un bólido sin importancia…'),
    text: 'Anoche el cielo se abrió durante un segundo: un destello violeta, un trueno sin nube y, a la vez, todos los perros del barrio aullando. Esta mañana la radio de la cocina escupe interferencias entre locución y locución, como si algo respirara dentro del altavoz: «…un bólido sin importancia sobre el bosque. No se acerquen a la zona acordonada. Repetimos: sin importancia…». El café se te enfría entre las manos. En el grupo del barrio alguien escribe: «¿Habéis visto el brillo entre los árboles?». Nadie contesta. Luego tres personas escriben a la vez, con la prisa de quien ha dormido mal y ha oído algo en la calle que prefiere no nombrar.',
    options: [
      { id: 'escuchar', label: 'Escuchar la radio hasta que digan algo de verdad', cost: 1, goto: 'calle',
        effects: [['know', 'fragmento', 1], ['clue', 'la radio cruje con interferencias cada vez que mencionan el destello violeta'], ['item', 'radio'], ['place', 'calle'],
          ['log', 'info', 'Cada vez que la locución repite «sin importancia», la radio cruje con un gemido eléctrico, como si algo respirara dentro y tratara de salir. Apagas la radio, coges la mochila y sales a la calle, donde los perros siguen mirando hacia el bosque.']] },
      { id: 'ventana', label: 'Mirar por la ventana hacia el bosque que brilla a lo lejos', cost: 1, goto: 'calle',
        effects: [['know', 'fragmento', 1], ['clue', 'un brillo violeta parpadea entre los pinos con ritmo de corazón'], ['place', 'calle'],
          ['log', 'info', 'Entre los pinos parpadea un brillo violeta con un ritmo demasiado regular para ser un reflejo, y los pájaros abandonan el bosque en silencio, todos en la misma dirección: lejos de allí. Sales a la calle sin quitarle los ojos de encima a ese brillo.']] },
      { id: 'preparar', label: 'Preparar la mochila antes de salir', cost: 1, goto: 'casa',
        effects: [['item', 'reloj'], ['item', 'linterna'], ['log', 'info', 'Guardas el reloj, la linterna y una botella de agua, y ordenas los bolsillos dos veces, como si el orden pudiera convencer al día de seguir siendo un día.']] },
      { id: 'salir', label: 'Salir a la calle como si fuera un día normal', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 3]] },
    ],
  };

  // ================= LUGARES (hub narrativo) =================
  SCENES.casa = {
    title: 'Tu casa', place: 'casa',
    art: function (s) { return art('estancia', s.companion ? [s.companion] : [], 'casa', s.day >= 2 ? '¡TOC… TOC…' : '¡BZZZT!', s.day === 0 ? '…sin importancia, repetimos…' : null); },
    text: function (s) {
      var base = dia(s, [
        'Tu casa todavía huele a café y a una normalidad que se resiste a marcharse, aunque la radio murmura locuciones entre interferencias que suenan a respiración contenida. Por la ventana, el bosque parece el de siempre, salvo por algo que da vueltas sobre los pinos sin aterrizar nunca y por los pájaros, que hoy han desaparecido sin hacer ruido.',
        'La casa ya no parece un refugio, sino un sitio donde esperar a que algo decida por ti. Fuera, las sirenas se cortan a mitad de frase. En tu puerta han aparecido unos arañazos que ayer no estaban. O que sí estaban, y preferiste no verlos.',
        'Las vallas y los controles han convertido tu casa en una isla rodeada de calles que ya no son tuyas. Solo queda lo que resiste en la despensa y el silencio espeso de unos vecinos que ya no ponen la tele ni discuten tras la pared.',
        'La casa ha aprendido a convivir con el cerco, porque en el rellano los vecinos comparten agua, cargadores y noticias a media voz, y alguien ha dejado una olla de sopa junto a tu puerta con una nota que solo dice que hoy toca comer caliente. Dentro, tus cosas siguen en su sitio, pero ya no parecen tuyas del todo, sino el equipaje de una persona que todavía no sabe cuándo tendrá que marcharse.',
        'La casa cruje durante la noche como si respirara con pulmones de madera, y cada ruido en la escalera se convierte en una pregunta que no quieres responder. Puedes reforzar la barricada, descansar un rato o salir a la calle, porque ya no queda mucho más que elegir.',
        'La casa se ha convertido en un taller de preparación, con la mochila abierta sobre la cama, las botas junto a la puerta y una lista de cosas imprescindibles pegada en la nevera. Revisas la barricada, cuentas lo que queda en la despensa y decides qué merece un hueco en la huida y qué se quedará aquí, guardando la forma de tu vida anterior.',
        'Es el último día que pasarás en esta casa, pase lo que pase cuando amanezca sobre las vallas. Las paredes guardan la forma de una vida que ya no vuelve, con sus olores y sus ruidos pequeños, y lo que hagas hoy decidirá cómo sales de aquí y con quién.',
      ]);
      if (s.day === 5) base += ' En el rellano, una vecina te avisa de que mañana cortarán el agua del bloque y de que quien no haya preparado su salida tendrá que improvisarla entre gemidos, porque ya no quedará una noche tranquila para pensar.';
      if (s.day === 6) base += ' En cada refugio te han repetido lo mismo, y ya no suena a exageración: varias puertas que hoy se abren mañana estarán cerradas, o vacías. Despedirse hoy no es un gesto bonito; es la única manera de no perder a la gente sin decir nada.';
      return base;
    },
    options: function (s) {
      var o = [];
      var r = registrar(s, 'casa', ['sarten', 'comida', 'vendas'], 'Registrar la cocina y los cajones');
      if (r) o.push(r);
      if (s.items.includes('comida')) o.push({ id: 'comer', label: 'Comer algo caliente, como una persona', cost: 1, goto: 'casa',
        effects: [['removeItem', 'comida'], ['tired', -18], ['fear', -8], ['log', 'info', 'La comida está caliente y el vapor te sube a la cara mientras comes despacio. Durante un rato el mundo casi parece normal, hasta que un gemido lejano se cuela bajo la puerta y te recuerda dónde estás.']] });
      if (s.items.includes('tablones') && !s.flags.casaBarricada) o.push({ id: 'barricar', label: 'Barricar la puerta con tablones', cost: 2, goto: 'casa',
        effects: [['removeItem', 'tablones'], ['flag', 'casaBarricada'], ['noise', 'casa', 2], ['fear', -10],
          ['log', 'mech', 'Clavas los tablones hasta que la puerta deja de temblar y la barricada promete una noche sin manos arañando desde fuera, aunque el martilleo lo ha oído todo el bloque y quizá algo más.']] });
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
        'La calle finge normalidad con demasiado esfuerzo, entre persianas que se abren despacio y vecinos que hablan demasiado bajo. Tomás, tu vecino, riega unas plantas que ya están regadas sin apartar la vista del bosque. Entonces una fila de ciervos cruza la rotonda en silencio, como un desfile que llega tarde a algo terrible. Nadie les hace fotos. Eso, más que los ciervos, es lo que te pone la piel de gallina.',
        'La calle ya no finge normalidad: hay una maleta abierta en la acera, un coche con las puertas de par en par y, al fondo, alguien que camina como si le hubieran quitado las instrucciones del cuerpo. Avanza hacia el bosque con la cabeza baja. No es el único: todos los muertos parecen caminar hacia el mismo brillo.',
        'La calle amanece cortada por barricadas de contenedores volcados, con un todoterreno militar vigilando a lo lejos y un zumbido constante sobre los tejados que nunca baja a tierra. El ejército ha dibujado un control alrededor de la ciudad y vosotros habéis quedado dentro del dibujo, con la horda y con el brillo violeta del bosque.',
        'La calle se ha llenado de corredores improvisados entre refugios, porque la gente lleva agua, mantas y recados de un portal a otro saludándose por el nombre, como si decirlo en voz alta impidiera que alguien desapareciera. Las patrullas de vecinos marcan con tiza las esquinas seguras y, cuando un gemido suena demasiado cerca, todas las conversaciones se apagan a la vez.',
        'La calle pertenece a quien la cruza rápido y sin hacer ruido, pegado a las fachadas y conteniendo la respiración. Los vivos se mueven en grupos pequeños y se miran demasiado tiempo, pero nadie saluda ya, y lo que queda en las tiendas o se defiende con uñas o se abandona a la horda.',
        'La calle huele a humo, a gasolina y a trueque desesperado, porque en las esquinas se cambian pilas por comida, vendas por combustible y rumores por promesas que nadie sabe si podrá cumplir. Los vecinos vigilan los cruces mientras una patrulla militar refuerza las vallas de la rotonda, y cada grupo mira al otro calculando cuánto le queda antes de tener que pedir ayuda. En una esquina, dos vecinos discuten porque mañana el mercado ya no abrirá y el trueque se hará a oscuras, si es que queda alguien para hacerlo.',
        'El humo sube en dos direcciones y la horda deriva hacia el bosque entre coches quemados, como si una voz sin boca la llamara desde el bosque. Hoy la calle no es un lugar donde estar, sino una cuenta atrás con aceras, cristales rotos y un hedor a carne muerta que se pega a la garganta, y cada refugio que cruzas tiene una puerta menos abierta que ayer.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 5 && know(s, 'cerco', 2) && !s.flags.patrullaVecinos) o.push({ id: 'patrulla_calle5', label: 'Mediar entre la patrulla de vecinos y los militares del cruce', cost: 1, goto: 'calle',
        check: { label: 'Persuasión (vecinos y militares)', base: 42, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 10, label: 'el refugio del bar te respalda' }, { flag: 'familiaRefugio', value: 10, label: 'acogiste a la familia del colegio' }, { flag: 'conocesCerco', value: 8, label: 'conoces los turnos del cerco' }],
          successGoto: 'calle', failGoto: 'calle',
          successEffects: [['flag', 'patrullaVecinos'], ['item', 'bengalas'], ['trust', 'marta', 8], ['fear', -6],
            ['log', 'narr', 'Los vecinos bajan los palos. El cabo deja de apuntar con la linterna a las caras. Antes de marcharse te entrega unas bengalas con un gesto seco: «Para señalar, no para hacer el héroe». La calle respira, aunque nadie se fía de nadie todavía.']],
          failEffects: [['flag', 'patrullaVecinos'], ['fear', 10], ['clock', 'cerco', 1],
            ['log', 'narr', 'La discusión se calienta entre gritos de escasez y órdenes por altavoz, hasta que un gemido lejano obliga a todos a callar y a mirar hacia el bosque. Nadie ha ganado nada, pero los vecinos recuerdan quién intentó mediar y quién solo miró.']] } });
      if (s.day === 0 && !s.flags.hablasteTomas0) o.push({ id: 'tomas0', label: 'Preguntarle a Tomás qué ha oído', cost: 1, goto: 'calle',
        effects: [['met', 'tomas'], ['flag', 'hablasteTomas0'], ['know', 'fragmento', 1], ['clue', 'los animales huyen del bosque en silencio y todos en la misma dirección'],
          ['log', 'narr', 'Tomás baja la voz y te cuenta que anoche cayó algo en el bosque y que ya han acordonado un trozo entre los pinos: «Noa, la del telescopio, dice que lo vio venir desde hace una semana y que nadie le hizo caso, y ahora los animales huyen como si supieran más que nosotros». No sabe qué es ni qué se hace con ello. De momento, esa ignorancia compartida es lo único sólido que tenéis.']] });
      if (s.day >= 1) o.push(combatOpt('calle_noche', 'Cruzar la calle entre los coches aunque algo se mueva ahí dentro', 1, {
        enemy: 'Un zombi se arrastra entre los coches con la mirada perdida hacia el bosque', pulses: 7, noisePlace: 'calle', noise: 2,
        actions: acts(s, false), winGoto: 'calle', partialGoto: 'calle', loseGoto: 'casa',
        winEffects: [['fear', -4], ['know', 'fragmento', 2], ['rumor', 0], ['log', 'narr', 'Lo dejas atrás entre los coches y ni siquiera se gira a mirarte, porque sigue caminando hacia el brillo del bosque con ese gemido bajo que comparten todos los muertos. Verlo de cerca te confirma lo que los rumores solo insinuaban: los muertos se orientan hacia aquello que cayó, aunque todavía no sepas por qué ni cómo se detiene.']],
        partialEffects: [['health', -8], ['fear', 8]],
        loseEffects: [['health', -16, 'El zombi te alcanzó entre los coches y te arañó antes de seguir hacia el bosque.'], ['fear', 14], ['place', 'casa']],
      }));
      if (s.places.calle.noise >= 4 && s.day >= 1) o.push({ id: 'oido_calle', label: 'Prepararte porque algo te ha oído entre los coches', cost: 1, goto: 'encuentro', effects: [] });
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
        s.day === 0 && !s.flags.avisasteLucia ? '¿Tú también con lo del bólido?'
          : s.day === 0 ? (s.npcs.lucia.trust >= 60 ? 'Iván vino del bosque. Eso no me lo invento.' : 'Un bólido, dicen. Ya.')
          : 'No registres mis estanterías, que te veo.');
    },
    text: function (s) {
      if (!s.npcs.lucia.alive) return 'La farmacia está abierta de par en par y vacía de una forma que duele mirar. La persiana cuelga arrancada, las estanterías enseñan huecos como dientes caídos y, detrás del mostrador, la bata de Lucía sigue doblada con cuidado, como si fuera a volver en cualquier momento. Nadie va a volver.';
      return dia(s, [
        'La farmacia huele a alcohol, a cartón y a un cerrado que no debería estar cerrado a esta hora. La radio de Lucía escupe interferencias y ella la apaga de un manotazo antes de decirte: «Desde anoche no hay manera de escucharla, porque cada vez que hablan del bólido empieza a crujir como si algo respirara dentro». Ha bajado la persiana hasta la cintura y, al verte mirar las estanterías, añade: «Y no me registres la farmacia con la mirada, que te conozco».',
        'Lucía te mira a través del cristal con los ojos enrojecidos de quien no ha dormido y ha escuchado gemidos toda la noche. La persiana está a medio bajar y una silla atranca la puerta de atrás como una barricada pobre. «Los mordidos no paran de caminar hacia el bosque», te dice en voz baja. «No corren, no buscan: caminan. Como si alguien les llamara por su nombre desde entre los pinos».',
        'La farmacia se ha convertido en un puesto de socorro sin permiso, con vendas abiertas sobre el mostrador, bolsas de suero colgando de una percha y gente herida sentada en el suelo entre estanterías vacías. Lucía manda con voz baja y manos firmes, y apunta cada caja que sale en su libreta como si escribirlo pudiera hacerlo justo.',
        'La farmacia funciona hoy con una cola ordenada y una libreta de reparto, porque Lucía ha decidido que las medicinas se entregan por necesidad y no por quien grite más fuerte. «Tú esperas, tú entras y tú me enseñas esa herida sin hacer teatro», dice desde el mostrador, mientras el olor a alcohol y a sopa recalentada se mezcla con el murmullo de gente que ha aprendido a convivir esperando.',
        know(s, 'fragmento', 2)
          ? 'Solo quedan unas pocas estanterías con algo útil y Lucía, que cuenta cajas con los labios apretados mientras la ciudad se lleva el resto. «Sea lo que sea lo que late en el bosque», te dice sin mirarte, «no lo toques con las manos desnudas, por lo que más quieras, que ya he visto lo que hace una mordida y no quiero ver lo que hace eso».'
          : 'Solo quedan unas pocas estanterías con algo útil y Lucía, que cuenta cajas con los labios apretados mientras la ciudad se lleva el resto. «Mañana cerraré la persiana del todo si esto sigue así», te dice sin mirarte, «porque repartir lo último también es una forma de quedarse sin nada».',
        'La farmacia huele a cartón vacío y a decisiones difíciles, porque Lucía revisa las últimas cajas y separa lo que puede cambiarse por combustible, comida o una salida del barrio. «Hoy preparamos kits para quien tenga que moverse», te dice, «y quien quiera guardar algo solo para sí tendrá que mirarme a los ojos y explicármelo, porque mañana quizá ya no esté yo para abrir esta persiana».',
        'Lucía ha preparado una mochila pequeña, su libreta de cajas y una foto que guarda boca abajo sobre el mostrador. «Hoy decido si me voy de la ciudad o si me quedo a terminar esto», te dice, y luego te mira por encima de las gafas: «Depende de lo que traigas tú y de si aquello del bosque deja de llamar a los muertos».',
      ]);
    },
    options: function (s) {
      var o = [];
      var lucia = s.npcs.lucia;
      if (lucia.alive) {
        // Con la dueña dentro NO hay opción de registrar: primero, lo social.
        if (s.day === 3 && !s.flags.repartoFarmacia3) o.push({ id: 'reparto_farmacia3', label: 'Ayudar a Lucía a repartir medicinas por necesidad', cost: 2, goto: 'farmacia',
          effects: [['flag', 'repartoFarmacia3'], ['trust', 'lucia', 16], ['item', 'vendas'], ['stat', 'ayudaste', 'el reparto de la farmacia'], ['fear', -6],
            ['log', 'narr', 'Pasas la mañana apuntando nombres en la libreta de Lucía y entregando cajas a quien de verdad las necesita, mientras ella decide sin temblar quién espera y quién entra. Al final te guarda unas vendas en la mochila y murmura: «Para tu plan, sea el que sea, porque hoy has ayudado a que este barrio siga siendo un barrio».']] });
        if (s.day === 0 && !s.flags.avisasteLucia) o.push({ id: 'avisar_lucia', label: 'Contarle lo que viste anoche en el cielo', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (avisar a Lucía)', npc: 'lucia', base: 45, threshold: 55,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'percepcion', value: 6, label: 'los detalles que solo tú viste en el cielo' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', 20], ['stat', 'ayudaste', 'Lucía'], ['know', 'fragmento', 1],
              ['log', 'narr', 'Cuando le cuentas el destello violeta y el trueno sin nube de anoche, Lucía deja de reírse a mitad de risa. Se queda mirando la persiana, como si oyera algo al otro lado que tú todavía no oyes. «Iván, el cazador, vino esta mañana a por vendas», te cuenta. «Tenía la mano quemada, olía a tierra mojada y no quiso decir cómo se lo había hecho, pero venía del bosque, seguro». No te da ninguna solución, porque ella tampoco la tiene. Solo un nombre y una mano vendada.']],
            failEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', -5],
              ['log', 'narr', 'Lucía te mira por encima de las gafas y suelta: «Estás viendo series, cariño. Un bólido, dicen». Luego cierra la persiana un palmo más, aunque no del todo, porque una parte de ella ya ha empezado a creerte.']] } });
        if (!s.items.includes('antibioticos') && !s.flags.antibioticosDados) o.push({ id: 'pedir_antibioticos', label: 'Pedirle antibióticos y contarle la verdad', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (antibióticos)', npc: 'lucia', base: 40, threshold: 60,
            bonuses: [{ flag: 'avisasteLucia', value: 20, label: 'la avisaste el día 0' }, { tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'medicina', value: 10, label: 'sabes de qué hablas' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['item', 'antibioticos'], ['flag', 'antibioticosDados'], ['trust', 'lucia', 8], ['know', 'fragmento', 1],
              ['log', 'narr', 'Lucía te da la caja de antibióticos y baja la voz hasta convertirla en un susurro: «Si buscas entender lo del bosque, Noa lleva días mirando el cielo y Héctor conoce cada sendero; pregúntales a ellos, porque yo solo sé de heridas y esta ciudad ya tiene demasiadas».']],
            failEffects: [['trust', 'lucia', -4], ['log', 'narr', 'Lucía aparta la caja con dos dedos y niega despacio: «No puedo darlo todo el primer día, porque mañana puede venir alguien desangrándose; si esto sigue, hablamos».']] } });
        if (s.items.includes('comida')) o.push({ id: 'intercambio_lucia', label: 'Ofrecerle comida a cambio de medicinas y refugio', cost: 1, goto: 'farmacia',
          effects: [['removeItem', 'comida'], ['item', 'vendas'], ['trust', 'lucia', 14], ['flag', 'refugioFarmacia'],
            ['log', 'narr', 'Lucía acepta la comida, pero te devuelve la linterna con un gesto firme: «La necesitarás cuando la calle se quede a oscuras». Después prueba un bocado, lo llama menú degustación del fin del mundo y se ríe por primera vez en días, aunque la risa le sale cansada.']] });
        o.push({ id: 'colarse_farmacia', label: 'Colarte por la puerta trasera mientras habla', cost: 2, goto: 'farmacia_trasera',
          effects: [['noise', 'farmacia', 3], ['trust', 'lucia', -25], ['stat', 'robaste', 'la farmacia de Lucía'], ['flag', 'robasteFarmacia']] });
        if (!s.companion && lucia.trust >= 60 && s.day >= 2) o.push({ id: 'lucia_acompana', label: 'Pedirle que venga contigo porque la necesitas', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (que Lucía te acompañe)', npc: 'lucia', base: 45, threshold: 62,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'avisasteLucia', value: 12, label: 'la avisaste' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['companion', 'lucia'], ['log', 'narr', 'Lucía se ajusta la bata, coge su libreta y te advierte antes de seguirte: «Vale, voy contigo. Pero que conste: si hay que elegir entre tu plan y una persona herida, elijo a la persona. Siempre».']],
            failEffects: [['log', 'narr', 'Lucía apoya la mano sobre su libreta y responde sin levantar la voz: «Mi sitio está aquí, repartiendo lo que queda». No es un no para siempre, sino un no de hoy, dicho con ojeras y con miedo.']] } });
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
    text: 'La puerta trasera cede con un crujido que, en el silencio de la farmacia, suena a disparo. Dentro huele a desinfectante, a cartón húmedo y a encierro. Coges las medicinas de la estantería y entonces, en el rincón, un cliente de ayer —la mirada perdida, la piel gris— levanta la cabeza hacia el ruido. Lucía lo tenía escondido. O quizá se le escondió solo, cuando empezó a gemir.',
    options: function (s) {
      return [
        combatOpt('pelea_trasera', 'Defenderte entre las estanterías', 1, {
          enemy: 'El cliente escondido en la trastienda se levanta entre las estanterías', pulses: 8, noisePlace: 'farmacia', noise: 3,
          actions: acts(s, false), winGoto: 'farmacia', partialGoto: 'calle', loseGoto: 'calle',
          winEffects: [['item', 'antibioticos'], ['fear', 10]],
          partialEffects: [['item', 'vendas'], ['health', -8], ['fear', 14], ['place', 'calle']],
          loseEffects: [['health', -20, 'El cliente muerto te alcanzó en la trastienda y te tiró contra las estanterías.'], ['fear', 18], ['place', 'calle']],
        }),
        { id: 'esconderse_trasera', label: 'Esconderte tras las estanterías y aguantar la respiración', cost: 1, goto: 'farmacia',
          check: { label: 'Sigilo (trastienda)', base: 42, threshold: 56,
            bonuses: [{ tag: 'percepcion', value: 14, label: 'tu oído fino' }, { tag: 'calma', value: 10, label: 'tu sangre fría' }],
            successGoto: 'farmacia', failGoto: 'calle',
            successEffects: [['item', 'antibioticos'], ['fear', 10], ['log', 'narr', 'El muerto golpea una estantería, se distrae con el estrépito de frascos y tú sales con las medicinas apretadas contra el pecho y el corazón golpeándote la garganta.']],
            failEffects: [['health', -12, 'El muerto te encontró entre las estanterías guiándose por tu respiración entrecortada.'], ['fear', 16], ['place', 'calle']] } },
        { id: 'huir_trasera', label: 'Soltarlo todo y salir corriendo', cost: 1, goto: 'calle',
          effects: [['fear', 12], ['noise', 'farmacia', 2], ['place', 'calle'],
            ['log', 'narr', 'Lucía te ve salir de la trastienda y no dice ni una palabra, pero su cara lo dice todo mientras apunta tu nombre en la libreta con una lentitud que duele.']] },
      ];
    },
  };

  SCENES.bar = {
    title: 'Bar de Marta', place: 'bar',
    art: function (s) { return art('npc', ['marta'], 'marta', '¡CLIN!', s.day === 0 ? '¿Café o rumores? Hoy hay de los dos.' : 'Aquí dormimos por turnos y también callamos por turnos.'); },
    text: function (s) {
      return dia(s, [
        'El bar de Marta huele a café recién hecho, a lejía y a mañanas que todavía quieren parecer normales. En la tele, un tertuliano explica con una convicción sospechosa que el bólido fue «un fenómeno precioso y sin importancia». Cada vez que enseñan el bosque, la imagen queda llena de interferencias y su sonrisa se deshace en nieve. Marta te sirve sin preguntar y te guiña un ojo cansado: «¿Café o rumores? Hoy hay de los dos, y los rumores salen más caros».',
        'El bar se ha convertido en un refugio con las normas escritas a tiza en la pizarra del menú, donde Marta ha dejado claro que nadie entra mordido, que el agua se apunta y que quien necesite llorar lo haga en la cocina. Ella manda entre colchonetas y tazas, mientras el generador zumba en el patio y lo vigila como a un hijo enfermo.',
        'En el bar quedan doce personas, una nevera que zumba a ratos y el olor espeso de la sopa que Marta reparte junto con los turnos de guardia. «El ejército dice que esto es una cuarentena», comenta mientras sirve. «Yo digo que nos han encerrado con lo que cayó del cielo y han tirado la llave fuera. Escucha: ni los pájaros se han quedado».',
        'El bar ha encontrado una rutina de convivencia entre colchonetas, turnos de guardia y sobremesas largas en las que la gente cuenta su vida anterior como quien enseña fotos. Marta reparte la sopa, regaña a quien se salta la cola y consigue que alguien se ría contando un chiste malo, aunque la risa se corte en cuanto un gemido roza la persiana.',
        'El bar huele a humanidad encerrada, a sopa recalentada y a ropa que no se ha secado del todo. Dos grupos discuten si el ejército vendrá a rescatarlos o a limpiar la ciudad. Marta golpea la barra y corta el pánico en seco: «Aquí se discute cenando. Y el que quiera gritar, que salga a la calle, que allí ya gritan otros».',
        'El bar se ha convertido en una despensa y en un cuartel de preparación, con sacos de comida contados, tablones apoyados junto a la puerta y el generador vigilado como un corazón que no puede fallar. Marta hace inventario con la cuchara en la mano y avisa a los vecinos de que mañana no habrá tiempo para improvisar, así que hoy cada uno debe saber qué lleva, a quién ayuda y por dónde piensa salir.',
        'Marta anuncia que es la última noche con el bar abierto y cuelga el cartel de cerrado al revés, para que se lea desde dentro entre las colchonetas. «Mañana cada uno irá a su final», dice, golpeando la olla con la cuchara, «pero hoy todavía hay sopa caliente y nadie cena solo».',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 5 && !s.flags.preparacionBar5) o.push({ id: 'preparacion_bar5', label: 'Hacer inventario y preparar el refugio con Marta', cost: 2, goto: 'bar',
        effects: [['flag', 'preparacionBar5'], ['know', 'refugio', 2], ['prepared', 'refugioVecinos', true], ['trust', 'marta', 14], ['fear', -8], ['stat', 'ayudaste', 'la preparación del refugio del bar'],
          ['item', s.items.includes('tablones') ? 'comida' : 'tablones'],
          ['log', 'narr', 'Contáis comida, agua, tablones y combustible mientras Marta apunta cada cosa en la pizarra y asigna a cada vecino una tarea para cuando las vallas se cierren. «Esto no es rendirse», dice. «Esto es llegar vivos al amanecer con las manos ocupadas y la cabeza clara. El miedo, con las manos quietas, se hace grande».']] });
      if (!s.flags.hablasteMarta) o.push({ id: 'marta_rumores', label: 'Pedirle a Marta los rumores de verdad', cost: 1, goto: 'bar',
        effects: [['met', 'marta'], ['flag', 'hablasteMarta'], ['clue', 'Iván entró en el bosque acordonado y volvió con la mano herida y un secreto'],
          ['know', 'fragmento', 1],
          ['log', 'narr', s.day === 0 ? 'Marta limpia un vaso que ya está limpio, lo deja, y baja la voz para contarte el rumor que corre por el bar: «Iván, el cazador, entró anoche en el bosque acordonado y hoy no ha venido a por el café, y eso no es normal, porque Iván no perdona un café ni con fiebre».' : 'Marta te enseña la pizarra de turnos, donde cada nombre parece una promesa frágil, y te dice: «Corre el rumor de que en el tejado del hospital quedó algo que podría volar, pero nadie lo ha visto arrancar y yo no vendo humo, cariño; si quieres saberlo, tendrás que subir a mirarlo».'],
          ].concat(s.day >= 1 ? [['know', 'helicoptero', 1]] : []) });
      if (s.day >= 1 && !s.items.includes('combustible') && !s.flags.heliCombustible && !s.flags.combustibleBar) o.push({ id: 'pedir_combustible_bar', label: know(s, 'helicoptero', 3) ? 'Pedirle combustible del generador para el aparato del tejado' : 'Pedirle una garrafa del generador, por si acaso', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (combustible de Marta)', npc: 'marta', base: 42, threshold: 60,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 16, label: 'ayudaste en el refugio' }, { item: 'comida', value: 8, label: 'le ofreces comida' }],
            successGoto: 'bar', failGoto: 'bar',
            successEffects: [['item', 'combustible'], ['flag', 'combustibleBar'], ['trust', 'marta', 8],
              ['log', 'narr', 'Marta te entrega una garrafa y te clava la mirada de sargento: «Una, ni una más, y úsala para algo que nos saque de aquí o que mantenga una luz encendida, porque el generador mañana puede quedarse mudo y entonces este refugio se apaga con nosotros dentro».']],
            failEffects: [['log', 'narr', 'Marta niega con la cuchara en la mano y te lo deja claro: «Sin generador no hay luz, y sin luz este refugio se cae a pedazos; ayúdame primero a sostenerlo y luego hablamos de garrafas».']] } });
      if (s.day >= 1 && !s.flags.ayudasteBar) o.push({ id: 'ayudar_bar', label: 'Ayudar en el refugio con los turnos, el agua y la calma', cost: 2, goto: 'bar',
        effects: [['flag', 'ayudasteBar'], ['trust', 'marta', 18], ['stat', 'ayudaste', 'el refugio del bar'], ['tired', 8], ['fear', -8],
          ['log', 'narr', 'Friegas, apuntas nombres y dices «tranquila» a gente que tiembla con la taza entre las manos. Marta lo apunta todo en su pizarra, también eso, como si llevar la cuenta pudiera impedir que el miedo se desordenara.']] });
      if (s.day >= 1 && !s.companion && s.npcs.marta.trust >= 62) o.push({ id: 'marta_acompana', label: 'Pedirle a Marta que venga contigo', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (que Marta te acompañe)', npc: 'marta', base: 48, threshold: 62,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 12, label: 'ayudaste en el bar' }],
          successGoto: 'bar', failGoto: 'bar',
          successEffects: [['companion', 'marta'], ['log', 'narr', 'Marta se quita el delantal, se guarda la cuchara en el bolsillo y acepta con una sonrisa torcida: «Vale, voy contigo, pero la cuchara me la llevo, que impone respeto incluso entre los muertos».']],
          failEffects: [['log', 'narr', 'Marta mira la sala llena de colchonetas y niega despacio: «¿Y quién da de cenar a esta gente si me voy contigo? No, cariño, todavía no puedo dejarlos».']] } });
      if (!s.npcs.marta.alive) {
        var r = registrar(s, 'bar', ['comida', 'comida', null], 'Registrar la despensa del bar vacío');
        if (r) o.push(r);
      }
      o.push({ id: 'sopa_bar', label: 'Sentarte a tomar sopa y escuchar el refugio', cost: 1, goto: 'bar',
        effects: [['tired', -10], ['fear', -6], ['know', 'refugio', 1], ['rumor', 1], ['log', 'info', 'La sopa caliente te quema un poco la lengua y los rumores corren a media voz entre las mesas, de modo que el bar, durante un rato, casi parece el de antes, salvo cuando alguien calla al oír un gemido en la calle.']] });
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
    onEnter: function (s) {
      // Ver la procesión confirma el rumor; no explica todavía cómo se apaga.
      return s.day >= 1 ? [['know', 'fragmento', 2], ['rumor', 0]] : [['know', 'fragmento', 1]];
    },
    text: function (s) {
      var base = dia(s, [
        'El bosque está demasiado callado, sin pájaros ni insectos, y solo se escucha el roce de tus botas mientras un brillo violeta parpadea entre los pinos con un ritmo que no parece natural. Los animales han huido en silencio y han dejado huellas que van todas en la misma dirección, lejos de la zona acordonada. Junto al sendero, Noa monta el telescopio apuntando al suelo, que es una forma de decir que ya no mira al cielo. A unos metros, Héctor, el guarda, discute con dos agentes junto a la cinta del acordonamiento, con el hacha quieta en la mano y la voz cada vez más baja.',
        'El acordonamiento cuelga roto entre los troncos y los agentes ya no están para fingir que controlan el bosque. El brillo entre los árboles late más fuerte y, entre los pinos, se mueven siluetas de carne muerta que caminan hacia el mismo punto. Sin prisa. Sin miedo. Eso es mucho peor. Aquello que cayó los atrae, eso ya no es un rumor; lo que no sabes es cómo, ni qué se puede hacer con ello.',
        'El bosque se ha convertido en una procesión lenta y terrible, porque los muertos derivan hacia la zona acordonada siguiendo aquel brillo y los vivos aprenden a apartarse sin hacer ruido. El aire huele a resina, a tierra quemada y a algo eléctrico que se pega a la lengua.',
        'El borde del bosque se ha convertido en un refugio improvisado, con mantas entre los troncos, una hoguera pequeña que nadie deja crecer y gente que comparte café mientras vigila el sendero del arroyo. Héctor conoce cada raíz y Noa mide aquel ritmo desde una roca, pero incluso aquí, tan cerca de la zona acordonada, la convivencia tiene normas sencillas: nada de ruido, nada de luces y nadie se aleja solo entre los pinos.',
        'Cada vez hay más siluetas entre los pinos y todas miran en la misma dirección, con los brazos caídos y la carne muerta brillando bajo la luz violeta. Aquel ritmo se te nota en los dientes y Héctor murmura que el bosque «respira hacia dentro», pero ya nadie se ríe de la frase.',
        'El bosque se prepara para lo que viene con marcas frescas en los troncos, senderos despejados a machetazos y una barricada de ramas en el camino del arroyo. La procesión de muertos deriva hacia la zona acordonada entre gemidos bajos, y quien piense bajar hasta allí tendrá que hacerlo con el equipo revisado, la ruta clara y alguien cubriéndole la espalda, porque mañana las marcas pueden amanecer borradas por la horda.',
        'Es el último día para entrar en el bosque con alguna esperanza, porque la horda se concentra alrededor de la zona acordonada como fieles alrededor de una hoguera que late. Lo que haya que hacer con aquello tendrá que hacerse hoy, entre gemidos y pinos partidos, o no se hará nunca.',
      ]);
      if (s.day === 3 && vivo(s, 'noa') && conocido(s, 'noa') && !s.cure.cientifica)
        base += ' Noa te avisa sin dramatismo, y por eso mismo da más miedo: si nadie la ayuda a terminar sus mediciones, mañana entrará sola entre los pinos. Dice que quedarse mirando también es una forma de perder a la ciudad.';
      if (s.day >= 5 && vivo(s, 'hector'))
        base += ' Héctor ha dejado la caseta preparada para abandonarla si hace falta y te lo dice mirando los pinos: «Mañana este bosque puede no tener guarda, así que lo que necesites de mí, pídelo hoy».';
      return base;
    },
    options: function (s) {
      var o = [];
      if (s.day === 3 && !s.flags.senderoArroyo && vivo(s, 'hector') && conocido(s, 'hector') && know(s, 'fragmento', 1)) o.push({ id: 'convivencia_bosque3', label: 'Compartir café en el borde del bosque y aprender el sendero del arroyo', cost: 2, goto: 'bosque',
        effects: [['flag', 'senderoArroyo'], ['trust', 'hector', 14], ['trust', 'noa', 8], ['fear', -8],
          ['clue', 'el sendero del arroyo baja hacia la zona acordonada sin cruzar la procesión de muertos'],
          ['log', 'narr', 'Hay café de termo entre mantas y raíces, y Noa marca aquel ritmo en una servilleta mientras los demás miran los pinos en silencio. Antes de que te marches, Héctor te enseña el sendero del arroyo paso a paso y te advierte: «Por ahí se baja sin cruzar la procesión, pero se vuelve sin hacer ruido o no se vuelve». Aprendes el camino, no la respuesta: todavía falta entender qué hay al final del sendero.']] });
      if (vivo(s, 'noa') && s.day <= 5 && !(s.cure.cientifica && know(s, 'fragmento', 3))) o.push({ id: 'hablar_noa', label: conocido(s, 'noa') ? 'Hablar con Noa, paso a paso' : 'Hablar con Noa, la del gorro amarillo', cost: 1, goto: 'noa_escena', effects: [['met', 'noa']] });
      if (vivo(s, 'hector') && !s.flags.hablasteHector) o.push({ id: 'hablar_hector', label: 'Hablar con Héctor, el guarda forestal', cost: 1, goto: 'bosque',
        effects: [['met', 'hector'], ['flag', 'hablasteHector'], ['know', 'fragmento', s.day >= 1 ? 2 : 1],
          ['clue', 'la zona del bosque está acordonada, pero Héctor conoce los senderos que nadie vigila'],
          ['log', 'narr', s.day === 0
            ? 'Héctor te enseña la cinta del acordonamiento y escupe al suelo antes de hablar: «Treinta años cuidando este bosque y viene una piedra del cielo a joderlo todo». No te dice qué hay dentro ni qué se hace con ello, porque los agentes miran y porque él tampoco lo sabe todavía.'
            : 'Héctor te enseña la cinta rota del acordonamiento y escupe al suelo antes de hablar: «Los muertos caminan hacia dentro como si les llamaran, y yo ya no sé si vigilo un bosque o una procesión». Luego señala el sendero del arroyo y añade: «Si hay que entrar, se entra por ahí y con las manos protegidas, porque Iván entró a pelo y mira cómo volvió».']] });
      if (!s.flags.ivanResuelto && s.day <= 2 && know(s, 'fragmento', 1)) o.push({ id: 'buscar_ivan', label: 'Buscar a Iván, el cazador que entró anoche', cost: 1, goto: 'ivan_escena', effects: [['met', 'ivan']] });
      if (s.flags.ivanOculto && !s.flags.ivanResuelto && s.day >= 2) o.push({ id: 'ivan_crisis', label: 'Ir a la caseta porque Iván lleva horas sin contestar', cost: 1, goto: 'ivan_escena', effects: [] });
      if (s.day >= 1) o.push(combatOpt('pelea_bosque', 'Cruzar el sendero entre los pinos', 1, {
        enemy: 'Un zombi avanza entre los pinos siguiendo el brillo del bosque', pulses: 8, noisePlace: 'bosque', noise: 2,
        actions: acts(s, false), winGoto: 'bosque', partialGoto: 'bosque', loseGoto: 'calle',
        winEffects: [['fear', -4], ['know', 'fragmento', 2], ['rumor', 0]], partialEffects: [['health', -8], ['fear', 10], ['know', 'fragmento', 2]],
        loseEffects: [['health', -18, 'El zombi te alcanzó entre los pinos y te dejó el brazo ardiendo de dolor.'], ['fear', 16], ['place', 'calle']],
      }));
      if (conocido(s, 'hector') || know(s, 'fragmento', 1)) o.push({ id: 'caseta_ir', label: 'Ir a la caseta de Héctor', cost: 1, goto: 'caseta_hector', effects: [] });
      o = o.concat(exits([['calle', 'la calle', 'Volver a la calle', 2], ['crater', 'la zona acordonada', 'Ir hacia la zona acordonada']]));
      return cap5(o);
    },
  };

  SCENES.noa_escena = {
    title: 'Noa y el telescopio', place: 'bosque',
    art: art('npc', ['noa'], 'noa', null, 'Lo avisé y nadie hizo caso, así que ahora toca trabajar.'),
    text: function (s) {
      if (!s.flags.noaPaso1) return 'Noa lleva el gorro de lana amarillo bien calado, tiene las ojeras de una semana sin dormir y habla con la rabia de quien avisó y no fue escuchada. «Calculé una trayectoria hace seis días», te dice. «Llamé a Protección Civil, a la radio y al ayuntamiento. Me contestaron que era un bólido precioso». Mira el brillo entre los pinos y baja la voz: «Algo cayó ahí dentro, eso sí lo sé. Lo que hace desde entonces tengo que medirlo. No pienso inventarme el resto: ya hay bastantes inventando».';
      if (!s.flags.noaPaso2) return 'Noa ha llenado tres páginas de horas, rumbos y crujidos de radio, y las repasa con el dedo como quien busca una costura en una tela oscura. «La trayectoria cierra», murmura, «pero la caída es solo el principio; ahora necesito contrastar ese ritmo con lo que hacen los animales y, desde ayer, con lo que hacen los muertos». Te mira y espera. No a que le pidas un milagro empaquetado: a que preguntes en serio.';
      if (!know(s, 'fragmento', 3)) return 'Noa ya no habla de un bólido sin importancia, porque ha visto a la procesión de muertos orientarse hacia el brillo y ha medido el ritmo que las radios repiten entre interferencias. «Aquello llama», te dice. «Y tocarlo a pelo es otra historia: pregúntale a Iván, si aún puede contestar». Aprieta su libreta contra el pecho: «Me falta cerrar la frecuencia y el modo de apagarlo sin convertirnos en parte del problema. Eso no sale en una sola conversación, y con prisa sale peor».';
      return 'Noa tiene por fin la libreta cerrada, con la trayectoria, la frecuencia y el riesgo apuntados en páginas manchadas de café. «Ahora sí sé qué hace y cómo se apaga», te dice, «pero saberlo no es hacerlo: hacen falta manos protegidas, un recipiente que cierre de verdad, el punto exacto entre la ceniza y alguien que no salga corriendo cuando la horda gima».' +
        (s.cure.cientifica ? ' «Y ya te dije que yo pongo la cabeza», concluye, «si tú pones la barricada entre la horda y yo».' : ' «Si quieres que lo hagamos juntos, comprométete en serio y cúbreme mientras trabajo».');
    },
    options: function (s) {
      var o = [];
      if (!s.flags.noaPaso1) o.push({ id: 'noa_paso1', label: 'Escuchar su trayectoria y qué vio caer', cost: 1, goto: 'bosque',
        effects: [['flag', 'noaPaso1'], ['know', 'fragmento', 1], ['trust', 'noa', 10],
          ['clue', 'Noa calculó la trayectoria de lo que cayó y avisó sin que nadie le hiciera caso'],
          ['log', 'narr', 'Noa te enseña la trayectoria dibujada sobre un mapa del bosque y te lo deja claro sin venderte la solución entera: «Cayó ahí dentro y el brillo no es un reflejo; lo demás, si es que hay algo más, lo medimos paso a paso o nos lo inventamos, y yo no trabajo inventando».']] });
      if (s.flags.noaPaso1 && !s.flags.noaPaso2) o.push({ id: 'noa_paso2', label: 'Preguntarle qué hace ese ritmo con los muertos', cost: 1, goto: 'bosque',
        requiresKnowledge: { fragmento: 1 },
        blockedWhen: function (st) { return st.day < 1 ? 'Todavía no hay muertos caminando hacia el bosque que contrastar con sus mediciones, y Noa se niega a convertir una sospecha en una certeza.' : null; },
        effects: [['flag', 'noaPaso2'], ['know', 'fragmento', 2], ['rumor', 0], ['trust', 'noa', 12],
          ['clue', 'lo que cayó emite un ritmo que las radios repiten y hacia el que los muertos se orientan'],
          ['log', 'narr', 'Noa cruza sus horas con la procesión que has visto entre los pinos y por fin lo dice en voz alta: «Aquello emite un ritmo, las radios lo repiten y los muertos lo siguen como polillas; eso está confirmado». Después cierra la libreta antes de que puedas pedirle el final: «Cómo se apaga y qué pasa si lo tocas, eso todavía lo estoy midiendo».']] });
      if (s.flags.noaPaso2 && !know(s, 'fragmento', 3)) o.push({ id: 'noa_paso3', label: 'Ayudarla a cerrar la frecuencia y el modo de apagarlo', cost: 2, goto: 'bosque',
        requiresKnowledge: { fragmento: 2 },
        blockedWhen: function (st) {
          if (rutaCerradaAun(st, 'fragmento')) return 'Noa tarda más de lo previsto porque el ritmo ha cambiado de sitio entre la ceniza y sus marcas ya no cuadran; hasta que recalcule, cualquier intento sería tocar a ciegas.';
          if (!st.items.includes('guantes') && !st.flags.ivanProtegido && st.day < 3 && st.npcs.noa.trust < 55)
            return 'Noa no cerrará el cálculo contigo hasta ver que te tomas el riesgo en serio: unas manos protegidas, haber protegido a Iván o unos días de trabajo compartido le bastarían.';
          return null;
        },
        check: { label: 'Trabajo con Noa (cerrar la frecuencia)', npc: 'noa', base: 44, threshold: 56,
          bonuses: [{ tag: 'percepcion', value: 12, label: 'tu oído fino sigue el ritmo' }, { item: 'guantes', value: 10, label: 'traes las manos protegidas' }, { flag: 'ivanProtegido', value: 10, label: 'protegiste a Iván' }, { flag: 'senderoArroyo', value: 8, label: 'conoces el sendero del arroyo' }],
          successGoto: 'bosque', failGoto: 'bosque',
          successEffects: [['know', 'fragmento', 3], ['cure', 'verdad'], ['cure', 'cuaderno'], ['item', 'datos'], ['flag', 'datosNoa'], ['trust', 'noa', 16],
            ['log', 'narr', 'Trabajáis entre radios que crujen, marcas en los troncos y silencios que pesan, hasta que Noa cierra la libreta y respira por fin: «Ya está: sé qué hace, sé el riesgo de tocarlo y sé cómo apagarlo encerrándolo con las manos protegidas». Te entrega una copia de sus datos y te sostiene la mirada: «Saberlo no es bajar ahí. Falta el punto exacto, falta equipo de verdad y falta alguien que se quede cuando la horda gima».']],
          failEffects: [['fear', 8], ['trust', 'noa', -4],
            ['log', 'narr', 'Las mediciones se pelean entre sí, una radio se apaga en el peor momento y Noa se quita el gorro amarillo para frotarse la cara con rabia cansada. «Hoy no cierra», dice, «y si lo forzamos, el error lo pagamos tocando lo que no debemos; vuelve mañana y lo medimos otra vez».']] } });
      if (know(s, 'fragmento', 3) && s.cure.cuaderno && !s.cure.cientifica) o.push({ id: 'comprometer_noa', label: 'Comprometerte a cubrir a Noa mientras lo apaga', cost: 1, goto: 'bosque',
        requiresKnowledge: { fragmento: 3 },
        check: { label: 'Persuasión (que Noa se comprometa)', npc: 'noa', base: 44, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'guantes', value: 10, label: 'ya traes protección para las manos' }, { item: 'contenedor', value: 10, label: 'ya traes un recipiente que cierra' }, { flag: 'ivanProtegido', value: 10, label: 'protegiste a Iván' }, { flag: 'noaRescatada', value: 14, label: 'la sacaste del bosque' }],
          successGoto: 'bosque', failGoto: 'bosque',
          successEffects: [['cure', 'cientifica'], ['prepared', 'personaFragmento', 'noa'], ['trust', 'noa', 18], ['stat', 'promesas', 'cubrir a Noa mientras apaga aquello'],
            ['log', 'narr', 'Noa se ajusta el gorro amarillo y acepta sin sonreír, porque esto no es una aventura, es un trabajo con la horda mirando: «Vale: yo pongo la cabeza y tú la barricada. Y escúchame: si me pasa algo, Héctor puede hacerlo con mis datos y su mapa. Peor que yo, pero puede. Esto tiene que seguir aunque yo no siga».']],
          failEffects: [['trust', 'noa', -5], ['log', 'narr', 'Noa se cruza de brazos bajo el gorro amarillo y te frena en seco: «No me fío de los héroes de un día; trae el equipo completo, localiza el punto exacto y hablamos en serio». Todavía puede salir bien, pero cada hora que pasa la procesión se acerca un poco más.']] } });
      if (!s.companion && s.flags.noaPaso2 && s.npcs.noa.trust >= 55) o.push({ id: 'noa_acompana', label: 'Pedirle que venga contigo', cost: 1, goto: 'bosque',
        check: { label: 'Persuasión (que Noa te acompañe)', npc: 'noa', base: 46, threshold: 60,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ivanProtegido', value: 10, label: 'protegiste a Iván' }],
          successGoto: 'bosque', failGoto: 'bosque',
          successEffects: [['companion', 'noa'], ['log', 'narr', 'Noa se cuelga el telescopio al hombro como si fuera un fusil y acepta sin sonreír: «Vale, voy contigo, pero el gorro no me lo quito ni para morir».']],
          failEffects: [['log', 'narr', 'Noa mira el brillo entre los pinos y se queda junto al telescopio: «Mi sitio es este sendero, midiendo aquel ritmo hasta que sepamos cómo apagarlo; todavía no puedo irme».']] } });
      o.push({ id: 'dejar_noa', label: 'Alejarte porque esto te queda demasiado grande', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 5],
          ['log', 'narr', 'El gorro amarillo de Noa se queda entre los pinos como una bandera pequeña y terca, mientras aquello sigue latiendo en la zona acordonada y llamando a los muertos sin que nadie lo escuche.']] });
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
      if (s.flags.ivanOculto && s.day >= 2 && !s.flags.ivanResuelto) return 'La caseta huele a fiebre, a sudor agrio y a encierro, y el aire parece demasiado espeso para respirar. Iván está sentado contra la pared, con la mano vendada negra hasta el codo y los ojos incapaces de enfocarte, y susurra «no me echéis» antes de hacer un sonido que ya no es una palabra. A lo lejos, aquel ritmo del bosque marca su respiración como un reloj que nadie quiere escuchar.';
      return 'Iván está sentado en un tocón, la chaqueta de camuflaje abierta y la mano derecha envuelta en un trapo que supura un brillo violeta por los bordes. «Entré anoche, antes de que pusieran el cordón», te confiesa. «Era precioso, ¿sabes? Tibio, como un animal dormido. Lo toqué un segundo». Se ríe sin ganas y se mira la mano: «Un segundo. Y ahora oigo un ritmo dentro de la cabeza y los perros me ladran como a un extraño. No se lo digas a nadie: en el refugio me echarían a la calle». No consigue decirte dónde está exactamente; entre la fiebre y el miedo, los senderos se le desordenan en la memoria.';
    },
    options: function (s) {
      if (s.flags.ivanOculto && s.day >= 2 && !s.flags.ivanResuelto) {
        return [
          { id: 'despedir_ivan', label: 'Quedarte con él hasta el final y encerrarlo bien', cost: 2, goto: 'bosque',
            effects: [['flag', 'ivanResuelto'], ['npcInfected', 'ivan', true], ['stat', 'ayudaste', 'Iván a no morir solo'], ['fear', 12], ['know', 'fragmento', 2], ['rumor', 0],
              ['log', 'narr', 'Te quedas junto a Iván hablándole de caza, de su perro y de los senderos que conocía de memoria, hasta que su voz se apaga y solo queda un gemido que ya no es suyo. Antes de irse te repite dos cosas, como quien deja un testamento corto: que no lo toques a pelo y que el sendero del arroyo es el único camino que no cruza la procesión. El punto exacto se lo lleva con él. Después cierras la caseta con tablones y con respeto, como quien levanta una barricada contra el duelo.']] },
          combatOpt('pelea_ivan', 'Defenderte cuando se levanta', 1, {
            enemy: 'Iván se levanta de la pared, pero ya no es Iván', pulses: 8, noisePlace: 'bosque', noise: 3,
            actions: acts(s, false), winGoto: 'bosque', partialGoto: 'bosque', loseGoto: 'calle',
            winEffects: [['flag', 'ivanResuelto'], ['fear', 14], ['know', 'fragmento', 2], ['log', 'narr', 'Iván era un cazador que conocía cada huella del bosque, y ahora solo queda un silencio pesado entre los pinos y el olor agrio de la caseta cerrada. Después queda el silencio entre los pinos, y pesa más que la pelea. Sigues sin saber dónde está aquello; solo sabes que sigues vivo para buscarlo.']],
            partialEffects: [['flag', 'ivanResuelto'], ['health', -10], ['fear', 16], ['know', 'fragmento', 2]],
            loseEffects: [['health', -20, 'Iván, ya convertido, te alcanzó dentro de la caseta antes de que pudieras cerrar la puerta.'], ['fear', 18], ['place', 'calle']],
          }),
          { id: 'huir_ivan', label: 'Salir y cerrar la puerta tras de ti', cost: 1, goto: 'bosque',
            effects: [['flag', 'ivanResuelto'], ['flag', 'dejasteIvan'], ['fear', 14],
              ['log', 'narr', 'La puerta de la caseta se cierra a tu espalda y, dentro, algo golpea una vez y otra vez contra la madera, hasta que el ritmo se confunde con el brillo lejano del bosque.']] },
        ];
      }
      var o = [
        { id: 'proteger_ivan', label: 'Protegerlo escondiéndolo en la caseta y guardando su secreto', cost: 2, goto: 'bosque',
          effects: [['flag', 'ivanOculto'], ['flag', 'ivanProtegido'], ['trust', 'ivan', 25], ['trust', 'noa', 8], ['stat', 'ayudaste', 'Iván, ocultándolo'], ['know', 'fragmento', s.day >= 1 ? 2 : 1],
            ['log', 'narr', 'Iván te agarra la manga con la mano sana y te susurra, sudando de fiebre: «Gracias por no echarme a la calle; si me convierto, no me dejéis salir, ¿vale?». Su testimonio confirma el riesgo de tocar aquello a pelo, pero la fiebre le mezcla los senderos y no consigue darte un punto exacto que puedas seguir sin perderte entre la ceniza.']] },
        { id: 'llevar_ivan_farmacia', label: 'Llevarlo a la farmacia de Lucía, pese a todo', cost: 2, goto: 'farmacia',
          check: { label: 'Persuasión (que Iván acepte ir a la farmacia)', npc: 'ivan', base: 40, threshold: 58,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'medicina', value: 12, label: 'sabes curar esa mano' }],
            successGoto: 'farmacia', failGoto: 'bosque',
            successEffects: [['flag', 'ivanResuelto'], ['trust', 'ivan', 15], ['trust', 'lucia', 10], ['place', 'farmacia'], ['know', 'fragmento', 2], ['rumor', 0],
              ['log', 'narr', 'Lucía le desenvuelve la mano a Iván, ve la piel negra y el brillo violeta bajo la carne, y no grita, que ya es mucho. «Esto no es una quemadura», dice con la voz rota. «Esto es una cuenta atrás, y huele a contagio». Su diagnóstico confirma el peligro, pero no te dice cómo se apaga aquello ni dónde está el punto exacto.']],
            failEffects: [['trust', 'ivan', -10], ['log', 'narr', 'Iván retrocede con la mano vendada contra el pecho y grita, presa del pánico: «¡Ni hablar, que me encierran o me echan a la horda!» Después se pierde entre los pinos, agarrándose la mano como si pudiera sujetar también lo que le crece dentro.']] } },
        { id: 'delatar_ivan', label: 'Contarlo en el refugio porque es un peligro para todos', cost: 1, goto: 'colegio',
          effects: [['flag', 'ivanResuelto'], ['flag', 'delatasteIvan'], ['trust', 'ivan', -30], ['place', 'colegio'], ['fear', 6], ['know', 'refugio', 1],
            ['log', 'narr', 'En el colegio se hace un silencio feo, de esos que huelen a miedo y a sopa fría. Alguien dice «hay que echarlo» y nadie se atreve a decir lo contrario, así que Iván desaparece del bosque esa noche y deja solo huellas torcidas entre los pinos.']] },
        { id: 'dejar_ivan', label: 'Dejarlo a su suerte y seguir tu camino', cost: 1, goto: 'bosque',
          effects: [['fear', 6], ['log', 'narr', 'Iván se queda sentado en el tocón, con la mirada perdida y la mano vendada latiéndole contra la rodilla, escuchando un ritmo que de momento solo oye él.']] },
      ];
      return o;
    },
  };

  // ---- Propiedad social: la caseta de Héctor ----
  SCENES.caseta_hector = {
    title: 'Caseta de Héctor', place: 'bosque',
    art: function (s) { return art('npc', ['hector'], 'hector', '¡TOC TOC!', s.npcs.hector.trust >= 60 ? 'Pasa. Cierra, que entra el bosque.' : '¿Quién anda ahí? ¡Identifícate!'); },
    text: function (s) {
      if (!vivo(s, 'hector')) return 'La caseta de Héctor está abierta y vacía, con olor a resina fría y a café abandonado en el termo. Su uniforme verde cuelga de un clavo y el hacha sigue junto a la puerta, como esperando una mano que ya no vuelve, mientras en la pared el mapa del bosque enseña senderos marcados a lápiz.';
      var base = 'La caseta huele a resina, a café de termo y a un orden terco que se niega a rendirse. Héctor abre una rendija con la cadena puesta y el hacha en la otra mano, sin amenazar todavía, solo por costumbre de guarda viejo. Dentro se ven garrafas, herramientas alineadas y un mapa del bosque clavado en la pared, y él te advierte antes de dejarte hablar: «Habla, y no registres mis estanterías con la mirada, que eso también se nota».';
      if (s.day >= 5) base += ' También te avisa de que mañana puede que ya no esté para abrir esta puerta, porque la procesión aprieta el sendero y la caseta dejará de ser un sitio seguro aunque él quiera quedarse.';
      return base;
    },
    options: function (s) {
      var o = [];
      if (!vivo(s, 'hector')) {
        var r = registrar(s, 'bosque', ['combustible', 'hacha', null], 'Registrar la caseta vacía');
        if (r) { r.goto = 'caseta_hector'; o.push(r); }
        o.push({ id: 'mapa_caseta', label: 'Coger el mapa del bosque de la pared', cost: 1, goto: 'caseta_hector',
          if: function (st) { return !st.items.includes('mapa'); },
          effects: [['item', 'mapa'], ['know', 'cerco', 1], ['log', 'mech', 'Al desplegar el mapa de Héctor descubres que marcó a lápiz los senderos que bajan hacia la zona acordonada y también los caminos que rozan las vallas, como si hubiera previsto que algún día habría que entrar o salir sin pedir permiso. El mapa ayuda a moverte, pero no sustituye a la persona que lo dibujó ni te enseña a apagar nada.']] });
        o.push({ id: 'descansar_caseta', label: 'Descansar un rato en la caseta', cost: 2, goto: 'caseta_hector',
          effects: [['tired', -25], ['fear', -6]] });
        o.push({ id: 'salir_caseta_muerta', label: 'Volver al bosque', cost: 1, goto: 'bosque', effects: [] });
        return cap5(o);
      }
      // Paso 1: senderos y mapa. No da la persona ni los datos.
      if (!s.flags.hectorPaso1) o.push({ id: 'pedir_hector', label: 'Pedirle que te enseñe los senderos y el mapa', cost: 1, goto: 'caseta_hector',
        requiresKnowledge: { fragmento: 1 },
        blockedWhen: function (st) { return st.day < 1 && !st.flags.hablasteHector ? 'Héctor no enseñará sus senderos a quien ni siquiera ha hablado con él junto al cordón, y menos con los agentes mirando.' : null; },
        check: { label: 'Persuasión (senderos de Héctor)', npc: 'hector', base: 42, threshold: 56,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'hablasteHector', value: 10, label: 'hablasteis en el sendero' }, { flag: 'ivanProtegido', value: 8, label: 'protegiste a Iván' }, { flag: 'senderoArroyo', value: 10, label: 'ya aprendiste el sendero del arroyo' }],
          successGoto: 'caseta_hector', failGoto: 'caseta_hector',
          successEffects: [['met', 'hector'], ['flag', 'hectorPaso1'], ['item', 'mapa'], ['item', 'prismaticos'], ['trust', 'hector', 14], ['know', 'fragmento', s.day >= 1 ? 2 : 1],
            ['log', 'narr', 'Héctor despliega su mapa sobre la mesa, marca el sendero del arroyo con el dedo y te presta los prismáticos sin soltarlos del todo: «Esto te ayuda a llegar y a mirar. Lo que hagas cuando estés delante ya es otra cosa: para eso hacen falta los datos de Noa y las manos protegidas, y ni una cosa ni la otra te las doy yo».']],
          failEffects: [['met', 'hector'], ['trust', 'hector', -4], ['log', 'narr', 'Héctor cierra la puerta un palmo y niega sin apartar la mano del hacha: «Mis senderos no son un juego para curiosos; vuelve cuando sepas qué buscas en mi bosque y por qué».']] } });
      // Paso intermedio: estudiar los datos con Héctor (comprender, no comprometerse aún).
      if (s.flags.hectorPaso1 && s.items.includes('datos') && !know(s, 'fragmento', 3)) o.push({ id: 'hector_estudia_datos', label: 'Estudiar la libreta de Noa con Héctor, página a página', cost: 2, goto: 'caseta_hector',
        requiresKnowledge: { fragmento: 2 },
        blockedWhen: function (st) { return rutaCerradaAun(st, 'fragmento') ? 'Héctor tarda en fiarse de unas cifras que ya no cuadran con las marcas del bosque, porque el ritmo ha cambiado de sitio y quiere contrastarlo antes de tocar nada.' : null; },
        check: { label: 'Estudio con Héctor (libreta de Noa)', npc: 'hector', base: 44, threshold: 56,
          bonuses: [{ tag: 'percepcion', value: 10, label: 'tu oído fino sigue el ritmo' }, { item: 'mapa', value: 10, label: 'su mapa sobre la mesa' }, { flag: 'ivanProtegido', value: 8, label: 'protegiste a Iván' }],
          successGoto: 'caseta_hector', failGoto: 'caseta_hector',
          successEffects: [['know', 'fragmento', 3], ['cure', 'verdad'], ['cure', 'cuaderno'], ['flag', 'datosNoa'], ['trust', 'hector', 12],
            ['log', 'narr', 'Leéis la libreta entre café frío y olor a resina, cruzando cifras con senderos hasta que Héctor asiente despacio: «Ahora entiendo qué hace y cómo se encierra sin tocarlo a pelo». Cierra la libreta con cuidado, como quien cierra una puerta que da a un sitio feo. Una cosa es saberlo, te dice su silencio, y otra bajar contigo entre la procesión.']],
          failEffects: [['fear', 8], ['log', 'narr', 'Las páginas se os resisten, una frecuencia no encaja con las marcas del mapa y Héctor cierra la libreta con cuidado: «Hoy no lo entiendo entero, y a medias no bajo; vuelve mañana y lo leemos otra vez».']] } });
      // Paso 2: compromiso, solo con datos obtenidos y comprensión.
      if (s.flags.hectorPaso1 && know(s, 'fragmento', 3) && (s.cure.cuaderno || s.items.includes('datos')) && !s.cure.alternativa) o.push({ id: 'comprometer_hector', label: 'Pedirle que baje contigo y lo haga con los datos de Noa', cost: 1, goto: 'caseta_hector',
        requiresKnowledge: { fragmento: 3 },
        check: { label: 'Persuasión (que Héctor se comprometa)', npc: 'hector', base: 44, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'guantes', value: 10, label: 'traes protección para las manos' }, { item: 'contenedor', value: 10, label: 'traes un recipiente que cierra' }, { flag: 'ivanProtegido', value: 8, label: 'protegiste a Iván' }],
          successGoto: 'caseta_hector', failGoto: 'caseta_hector',
          successEffects: [['cure', 'alternativa'], ['prepared', 'personaFragmento', 'hector'], ['trust', 'hector', 16], ['stat', 'ayudaste', 'Héctor a defender su bosque'],
            ['log', 'narr', 'Héctor pone el dedo sobre el mapa, mira hacia los pinos y acepta con voz de guarda viejo: «Vale. Con los datos de Noa, mi sendero y equipo de verdad, lo encerramos o lo alejamos de mi bosque». Mira los pinos antes de añadir: «Que conste que lo hago por el bosque. Los héroes duran poco aquí».']],
          failEffects: [['trust', 'hector', -4], ['log', 'narr', 'Héctor niega sin apartar la mano del hacha: «Sin equipo completo y sin el punto exacto no bajo a tocar eso, porque no pienso acabar como Iván por una prisa tuya».']] } });
      if (!s.items.includes('combustible') && !s.flags.heliCombustible) o.push({ id: 'negociar_combustible', label: know(s, 'helicoptero', 3) ? 'Negociar una garrafa para el aparato del tejado' : 'Negociar una garrafa de combustible', cost: 1, goto: 'caseta_hector',
        check: { label: 'Persuasión (combustible de Héctor)', npc: 'hector', base: 40, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'comida', value: 10, label: 'le ofreces comida' }, { flag: 'ayudasteBar', value: 6, label: 'el barrio habla bien de ti' }],
          successGoto: 'caseta_hector', failGoto: 'caseta_hector',
          successEffects: [['item', 'combustible'], ['trust', 'hector', 8], ['log', 'narr', 'Héctor te entrega una garrafa que huele a gasolina y a resina y te advierte: «Una, y úsala para salir o para mantener una luz, no para dejarme el bosque ardiendo a tu espalda».']],
          failEffects: [['log', 'narr', 'Héctor pone la mano sobre la garrafa y niega despacio: «Ese combustible es para la motosierra y para el generador; sin él, la caseta y medio bosque se quedan a oscuras».']] } });
      if (!s.companion && s.flags.hectorPaso1 && s.npcs.hector.trust >= 58 && s.day >= 1) o.push({ id: 'hector_acompana', label: 'Pedirle que venga contigo', cost: 1, goto: 'caseta_hector',
        check: { label: 'Persuasión (que Héctor te acompañe)', npc: 'hector', base: 46, threshold: 60,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ivanProtegido', value: 10, label: 'protegiste a Iván' }],
          successGoto: 'caseta_hector', failGoto: 'caseta_hector',
          successEffects: [['companion', 'hector'], ['item', 'hacha'], ['log', 'narr', 'Héctor se cuelga el hacha al cinturón, cierra la caseta y echa a andar contigo: «Vamos, y si al final hay que buscar una salida por arriba, ya hablaremos de quién se atreve; de momento, el bosque manda».']],
          failEffects: [['log', 'narr', 'Héctor mira los pinos, escucha un gemido lejano y responde sin moverse: «Mi sitio es este bosque, todavía, porque alguien tiene que vigilar que la horda no lo convierta en su casa».']] } });
      o.push({ id: 'forzar_caseta', label: 'Forzar la caseta cuando Héctor no mire, aunque te oiga', cost: 2, goto: 'caseta_hector',
        effects: [['noise', 'bosque', 4], ['trust', 'hector', -35], ['stat', 'robaste', 'la caseta de Héctor'], ['flag', 'forzasteCaseta'], ['item', 'combustible'], ['fear', 6],
          ['log', 'danger', 'La cerradura cede con un crujido seco y Héctor te recibe con el hacha en alto, sin bajarla ni un centímetro. «Sal de mi caseta», te ordena, y tú te llevas una garrafa de combustible y su enemistad, que pesa mucho más que el metal.']] });
      o.push({ id: 'salir_caseta', label: 'Despedirte y volver al bosque', cost: 1, goto: 'bosque', effects: [] });
      return cap5(o);
    },
  };

  SCENES.crater = {
    title: function (s) { return know(s, 'fragmento', 2) ? 'La zona acordonada' : 'El cordón del bosque'; },
    place: 'crater',
    art: function (s) {
      return art(s.day >= 2 ? 'peligro' : 'descubrimiento', s.day >= 2 ? ['zombi1', 'zombi2'] : [], 'meteorito',
        s.day === 0 ? '¡ALTO!' : '¡PUM… PUM… PUM…!', s.day === 0 ? '¡Alto! Zona acordonada.' : null);
    },
    onEnter: function (s) {
      return s.day >= 1 ? [['know', 'fragmento', 2], ['rumor', 0]] : [['know', 'fragmento', 1]];
    },
    text: function (s) {
      if (s.day === 0) return 'El cordón es de verdad: cinta tensa entre los pinos, dos agentes con la mano cerca de la porra y un cuenco de tierra quemada que apenas se adivina entre el humo y las ramas partidas. Bajo la ceniza parpadea algo violeta, o eso parece. Quizá es solo un reflejo que tu cabeza cansada convierte en ritmo. Los agentes te miran como a un curioso más y uno repite la frase aprendida, sin mirarlo tampoco él: «Zona acordonada, circule, que aquí no hay nada que ver».';
      var base = dia(s, [
        '',
        'El cordón cuelga roto, la cinta se arrastra por la ceniza y los agentes se han ido dejando huellas que no vuelven. Entre los pinos partidos se adivina un brillo violeta y las siluetas de los muertos derivan hacia él, deteniéndose a unos metros como fieles que todavía no se atreven a tocar el altar. Desde el borde, el punto exacto queda escondido entre la ceniza. Tampoco sabes qué pasaría si bajaras a tocarlo, y esa segunda ignorancia es la que te mantiene quieto.',
        'La zona acordonada huele a ozono, a tierra mojada y a carne muerta recalentada por el brillo violeta. Aquel ritmo se te nota en los dientes y en la suela de las botas, y alrededor de la ceniza los muertos forman un círculo imperfecto que se cierra un poco más cada día.',
        'La zona acordonada respira con un brillo violeta que tiñe la ceniza y hace crujir la radio en tu bolsillo, mientras los muertos forman un círculo todavía incompleto alrededor de un pino partido. Desde el borde se ven marcas en los troncos para volver sin perderse, y el silencio entre gemido y gemido parece una tregua que nadie ha firmado.',
        'El círculo de muertos alrededor de la ceniza ya es casi completo y sus gemidos se mezclan con el crujido de los pinos quemados. Aquel ritmo acelera al anochecer, como si lo que cayó soñara más fuerte, y quien lo ha medido asegura que si no se apaga antes del amanecer del día 7 la horda entera dormirá aquí y luego despertará con hambre.',
        'La zona acordonada se ha convertido en un lugar de preparación y de miedo, con el sendero marcado, la ceniza removida por botas que han entrado y salido deprisa y el brillo latiendo más fuerte bajo la luz violeta. La horda se concentra entre los pinos quemados, así que bajar hoy exige revisar la protección de las manos, el recipiente y la ruta antes de dar el primer paso, porque mañana el círculo puede amanecer cerrado.',
        'Es el último día para bajar a la ceniza con alguna posibilidad de salir vivo, porque la horda rodea el brillo violeta y su ritmo marca todo lo que se mueve en la ciudad cercada. Hoy tendrás que cerrar aquello, alejarlo de aquí o buscar otra salida antes de que las vallas se cierren.',
      ]);
      if (s.cure.muestra) base += ' Ya conoces el punto exacto entre la ceniza, junto al pino partido. Esa certeza pesa más que el miedo: la excusa de no saber dónde está ha desaparecido.';
      else if (know(s, 'fragmento', 3)) base += ' Entiendes qué hace y cómo se encierra, pero el punto exacto sigue escondido entre ceniza y raíces, y buscarlo a ciegas entre la procesión sería regalarle tus manos a la horda.';
      if (s.flags.contenedorDanado) base += ' El recipiente abollado del último intento te espera junto a una piedra, con la tapa torcida y una correa rota. No dice nada. No hace falta.';
      return base;
    },
    options: function (s) {
      var o = [];
      if (know(s, 'fragmento', 2) && !know(s, 'fragmento', 3) && s.knowledgeDay && s.knowledgeDay.fragmento < s.day) {
        o.push({ id: 'repasar_pulso', label: 'Escuchar el pulso una mañana más y atar lo que sabes', cost: 1, goto: 'crater',
          effects: [['know', 'fragmento', 3], ['fear', 4],
            ['log', 'narr', 'Escuchas el pulso con los ojos cerrados y cuentas los intervalos hasta que el patrón se ordena en tu cabeza: cuándo respira, cuándo llama y en qué instante se le puede meter mano sin que te arrastre. Ya no es un brillo en la ceniza; es un mecanismo, y los mecanismos se apagan.']] });
      }
      if (listo(s) && !s.cure.sintetizada) o.push({ id: 'neutralizar', label: 'Bajar a encerrarlo con ' + (personaFragmento(s) === 'noa' ? 'Noa' : 'Héctor') + ' cubriéndote', cost: 2, goto: 'sintesis',
        requiresKnowledge: { fragmento: 3 },
        effects: [['flag', 'sintesisEnMarcha'], ['prepared', 'equipoFragmento', true], ['cure', 'laboratorio']] });
      else if (know(s, 'fragmento', 3) && !s.cure.sintetizada) o.push({ id: 'neutralizar_bloqueado', label: 'Bajar a encerrarlo ahora mismo', cost: 2, goto: 'crater',
        requiresKnowledge: { fragmento: 3 },
        blocked: 'Todavía falta ' + faltaFragmento(s).join(', ') + ', y bajar sin la cadena completa solo serviría para alimentar a la procesión.' });
      if (!s.cure.muestra && s.day >= 1) o.push({ id: 'localizar_fragmento', label: 'Buscar el punto exacto entre la ceniza, sin tocar nada', cost: 2, goto: 'crater',
        requiresKnowledge: { fragmento: 2 },
        blockedWhen: function (st) {
          if (!know(st, 'fragmento', 3)) return 'Sabes que aquello atrae a los muertos, pero no conoces el riesgo de acercarte ni qué protección necesitas, y el cordón de ceniza y raíces te frena antes de dar un paso temerario.';
          if (rutaCerradaAun(st, 'fragmento')) return 'El ritmo ha cambiado de sitio entre la ceniza y las marcas de Noa ya no cuadran; buscar hoy sería remover el suelo a ciegas mientras la procesión escucha.';
          if (st.flags.busquedaDia === st.day) return 'Ya removiste la ceniza hoy y la procesión ha aprendido tu olor; insistir ahora, con las manos temblando, solo llamaría a más muertos.';
          return null;
        },
        check: { label: 'Búsqueda entre la ceniza (punto exacto)', base: 42, threshold: 56,
          bonuses: [{ tag: 'percepcion', value: 12, label: 'tu oído fino sigue el ritmo' }, { item: 'mapa', value: 14, label: 'el mapa de Héctor' }, { item: 'prismaticos', value: 8, label: 'tus prismáticos' }, { flag: 'senderoArroyo', value: 12, label: 'el sendero del arroyo' }, { item: 'datos', value: 10, label: 'la libreta de Noa' }],
          successGoto: 'crater', failGoto: 'bosque',
          successEffects: [['cure', 'muestra'], ['prepared', 'localizadoFragmento', true], ['flag', 'busquedaDia', s.day], ['fear', 8],
            ['clue', 'el punto exacto está junto al pino partido, medio enterrado en ceniza'],
            ['log', 'narr', 'Ahí está, por fin: violeta y tibio, medio enterrado en ceniza junto al pino partido. Su ritmo llega hasta la suela de tus botas y te vibra en los pies. Ya sabes cómo llegar hasta él sin tocarlo. Encerrarlo será otra cosa, y no podrás hacerlo solo ni con las manos desnudas.']],
          failEffects: [['flag', 'busquedaDia', s.day], ['fear', 12], ['noise', 'crater', 3], ['place', 'bosque'],
            ['log', 'danger', 'Remueves ceniza, raíces y huesos de pino sin encontrar el punto exacto, hasta que un gemido demasiado cerca te obliga a retroceder entre los troncos. Hoy ya no encontrarás nada más que ceniza removida. Y la procesión, a partir de ahora, conoce tu olor.']] } });
      if (s.flags.contenedorDanado && s.items.includes('contenedor')) o.push({ id: 'reparar_contenedor', label: 'Reparar el recipiente abollado antes de otro intento', cost: 2, goto: 'crater',
        requiresKnowledge: { fragmento: 3 },
        effects: [['flag', 'contenedorDanado', false], ['noise', 'crater', 2], ['fear', 6],
          ['log', 'mech', 'Enderezas la tapa a golpes sordos, cambias la correa rota y compruebas el cierre con las manos protegidas hasta que el metal vuelve a sonar a promesa. El metal vuelve a cerrar como debe. Lo que se perdió ayer no vuelve; el equipo, al menos, está entero otra vez.']] });
      if (know(s, 'fragmento', 3) && equipoFragmento(s) && !s.cure.laboratorio) o.push({ id: 'preparar_equipo', label: 'Preparar la protección de las manos y el recipiente', cost: 1, goto: 'crater',
        requiresKnowledge: { fragmento: 3 },
        effects: [['cure', 'laboratorio'], ['prepared', 'equipoFragmento', true], ['log', 'mech', 'Dejas la protección gruesa y el recipiente sobre la ceniza, revisas los cierres con las manos temblorosas y comprendes que el equipo ya está preparado; ahora falta saber dónde bajar, quién bajará contigo y atreverse mientras la horda mira.']] });
      if (s.day >= 1) o.push(combatOpt('pelea_crater', 'Defenderte junto al pino partido', 1, {
        enemy: 'Los zombis que rodean la ceniza se giran hacia ti', pulses: 9, noisePlace: 'crater', noise: 3,
        actions: acts(s, true), winGoto: 'crater', partialGoto: 'bosque', loseGoto: 'bosque',
        winEffects: [['fear', -4], ['know', 'fragmento', 2], ['log', 'narr', 'Dejas la ceniza libre de manos muertas durante un rato, pero la ceniza sigue guardando su secreto, y habrá que buscarlo con calma, no a golpes.']],
        partialEffects: [['health', -10], ['fear', 12], ['place', 'bosque']],
        loseEffects: [['health', -20, 'Los muertos te alcanzaron junto a la zona acordonada, entre la ceniza y el brillo violeta.'], ['fear', 18], ['place', 'bosque']],
      }));
      o.push({ id: 'observar_fragmento', label: s.day === 0 ? 'Mirar el cordón y el brillo desde lejos' : 'Observar aquel ritmo y tomar notas', cost: 1, goto: 'crater',
        effects: [['know', 'fragmento', s.day >= 1 ? 2 : 1], ['clue', 'aquel ritmo acelera cuando cae la noche y la horda se mueve más deprisa'], ['fear', 4],
          ['log', 'info', s.day === 0
            ? 'Desde el cordón solo ves ceniza, pinos partidos y un parpadeo violeta que los agentes fingen no mirar. Tomar notas con la mano temblorosa te ayuda a no inventarte una explicación antes de tener una.'
            : 'Aquel ritmo marca un compás casi humano, tan parecido a un corazón que por un instante olvidas que viene de una piedra. Observarlo no te enseña a apagarlo. Para eso harán falta mediciones, datos y alguien que sepa leerlos sin temblar.']] });
      var r = registrar(s, 'crater', ['bengalas', 'vendas', null], 'Registrar el puesto de control abandonado');
      if (r && s.day >= 1) o.push(r);
      o = o.concat(exits([['bosque', 'el bosque'], ['cerco', 'la rotonda de las vallas', 'Ir hacia la rotonda de las vallas', 2]]));
      return cap5(o);
    },
  };

  // ================= HOSPITAL / TEJADO (HELICÓPTERO) =================
  SCENES.hospital = {
    title: 'Hospital', place: 'hospital',
    art: function (s) { return art(s.day >= 2 ? 'peligro' : 'npc', s.day >= 2 ? ['zombi1'] : ['dario'], s.day >= 2 ? 'zombi1' : 'hospital', '¡PIIIP… PIIIP…', s.day >= 1 && know(s, 'helicoptero', 2) ? 'Sigue en el tejado. Yo, de momento, también.' : null); },
    text: function (s) {
      var base = dia(s, [
        'Urgencias huele a desinfectante, a sudor y a una espera que se pega a la garganta. Los monitores parpadean con interferencias, todos a la vez, a un ritmo que nadie quiere comentar. Un celador repite que todo es «una intoxicación por humo del bosque» sin mirar a nadie a los ojos. En la sala de espera, un hombre con la mano vendada duerme con la boca abierta y la piel demasiado gris.',
        'El hospital parece un barco que se hunde con buena megafonía, porque una voz repite «mantengan la calma» sobre las camillas alineadas en el pasillo y nadie consigue obedecerla. Un herido con la pierna vendada, Darío, cojea entre las camillas y mira de vez en cuando hacia las escaleras que suben, como quien mira una puerta que no se atreve a abrir.',
        'Solo quedan dos plantas con luz estable y otra que respira gracias al generador, entre monitores que pitan y pasillos que huelen a desinfectante y a miedo. En radiología quedan guantes gruesos de protección que ya nadie usa, y las escaleras del tejado están cerradas con una cadena que el personal finge no ver.',
        'El hospital ha aprendido a convivir con las vallas, porque las familias comparten pasillos, cargan cubos de agua y se turnan para vigilar a los heridos mientras los monitores pitan entre interferencias. Darío pasa junto a una habitación de la planta dos cada vez que puede y se detiene un segundo, con la mano en el marco, antes de seguir cojeando.',
        'El hospital se ha convertido en un refugio con camas, donde los heridos de verdad conviven con quienes fingen estarlo para no salir a la calle cercada. La hermana de Darío duerme en la planta dos, conectada a una vía y ajena a los gemidos del pasillo, y él repite que no se irá de aquí sin ella ni en broma, así que habrá que hablar en serio si algún día hay una salida.',
        'El hospital huele a desinfectante, a café frío y a preparación apresurada, con camillas alineadas junto al ascensor y cajas de material contadas dos veces por manos que tiemblan. Darío comprueba las correas de la camilla de su hermana como quien repasa una promesa, porque la fiebre de ella ha subido y mañana el ascensor puede dejar de funcionar.',
        'Es el último día en que el hospital puede fingir que sigue siendo un hospital. Quien puede andar se marcha con lo puesto, quien no puede se queda con quien decida quedarse, y las escaleras del tejado se convierten en la última puerta que todavía se puede abrir.',
      ]);
      if (know(s, 'helicoptero', 2) && !know(s, 'helicoptero', 3))
        base += ' Ya has visto lo que espera en el tejado. Lo que no sabes es qué necesita para moverse, ni quién se atrevería a hacerlo volar.';
      if (tardia(s, 'helicoptero') && know(s, 'helicoptero', 2) && s.day < E.routeDay(s, 'helicoptero'))
        base += ' Darío lleva días sin aparecer por urgencias, encerrado en la planta de su hermana, y nadie sabe decirte cuándo bajará a hablar en serio.';
      return base;
    },
    options: function (s) {
      var o = [];
      // Paso 1 Darío: confirma el aparato. Paso 2: qué necesita y su hermana.
      if (vivo(s, 'dario') && s.day >= 1 && !s.flags.darioPaso1) o.push({ id: 'hablar_dario', label: 'Hablar con Darío, el herido que mira las escaleras', cost: 1, goto: 'hospital',
        effects: [['met', 'dario'], ['flag', 'darioPaso1'], ['know', 'helicoptero', 2], ['rumor', 2], ['trust', 'dario', 8],
          ['log', 'narr', 'Darío se apoya en una camilla y mira hacia las escaleras antes de hablar, como quien comprueba que nadie escucha: «Arriba quedó el aparato sanitario, con las palas quietas. Si sigue entero, es una salida. Pero no me preguntes todavía qué le falta: eso hay que mirarlo, y hablarlo en serio».']] });
      if (vivo(s, 'dario') && s.flags.darioPaso1 && !know(s, 'helicoptero', 3)) o.push({ id: 'dario_paso2', label: 'Preguntarle qué necesitaría aquello para volar', cost: 1, goto: 'hospital',
        requiresKnowledge: { helicoptero: 2 },
        blockedWhen: function (st) { return rutaCerradaAun(st, 'helicoptero') ? 'Darío tarda en bajar de la planta de su hermana y nadie consigue que hable en serio todavía; sin su palabra, cualquier lista de piezas sería inventada.' : null; },
        check: { label: 'Persuasión (qué necesita el aparato)', npc: 'dario', base: 42, threshold: 56,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'vendas', value: 10, label: 'le curas la pierna' }, { item: 'antibioticos', value: 10, label: 'antibióticos para su hermana' }],
          successGoto: 'hospital', failGoto: 'hospital',
          successEffects: [['know', 'helicoptero', 3], ['trust', 'dario', 12], ['clue', 'el aparato del tejado necesita combustible, una batería que despierte el motor y alguien que se atreva a pilotarlo'],
            ['log', 'narr', 'Darío cuenta con los dedos, despacio, como quien firma una sentencia: «Combustible. Una batería que despierte el motor. Y alguien a los mandos; yo podría ser lo tercero». Mira hacia la planta dos y baja la voz: «Pero mi hermana va en camilla o no voy. Su subida también hay que prepararla, y eso no se improvisa».']],
          failEffects: [['trust', 'dario', -4], ['log', 'narr', 'Darío niega con la cabeza y se agarra la pierna vendada: «Hoy no, que bastante tengo con no caerme; vuelve cuando puedas ayudar de verdad y hablamos de lo que necesita».']] } });
      if (vivo(s, 'dario') && know(s, 'helicoptero', 3) && s.day >= 2 && !s.flags.hermanaPreparada) o.push({ id: 'preparar_camilla', label: 'Preparar con Darío la camilla de su hermana para el tejado', cost: 2, goto: 'hospital',
        requiresKnowledge: { helicoptero: 3 },
        effects: [['flag', 'hermanaPreparada'], ['prepared', 'hermana', true], ['trust', 'dario', 18], ['fear', -6], ['stat', 'ayudaste', 'Darío a preparar la camilla de su hermana'],
          ['log', 'narr', 'Revisáis correas, ruedas y el recorrido hasta el ascensor mientras Darío habla en voz baja para no despertar a su hermana, que duerme con la vía puesta y la mano sobre la manta. «Si aquello arranca, ella sube conmigo», dice. «Tú me ayudas a que sea posible y yo te saco de esta ciudad. Trato de camilla, que es el único trato que cumplo siempre».']] });
      if (vivo(s, 'dario') && know(s, 'helicoptero', 3) && pilotoVivo(s) !== 'dario') o.push({ id: 'convencer_dario', label: 'Convencer a Darío de que pilote la huida', cost: 1, goto: 'hospital',
        requiresKnowledge: { helicoptero: 3 },
        blockedWhen: function (st) { return rutaCerradaAun(st, 'helicoptero') ? 'Darío tarda en decidirse, encerrado con su hermana y con la pierna vendada; hoy no firmará ningún trato, aunque mañana puede que sí.' : null; },
        check: { label: 'Persuasión (que Darío pilote)', npc: 'dario', base: 40, threshold: 60,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'vendas', value: 10, label: 'le curas la pierna' }, { item: 'antibioticos', value: 10, label: 'antibióticos para su hermana' }, { flag: 'heliCombustible', value: 10, label: 'el combustible ya está puesto' }, { flag: 'heliBateria', value: 10, label: 'la batería ya está puesta' }, { flag: 'hermanaPreparada', value: 14, label: 'preparaste la camilla de su hermana' }],
          successGoto: 'hospital', failGoto: 'hospital',
          successEffects: [['met', 'dario'], ['flag', 'heliPiloto', 'dario'], ['prepared', 'piloto', 'dario'], ['trust', 'dario', 18], ['stat', 'promesas', 'sacar a Darío y a su hermana por el tejado'],
            ['log', 'narr', 'Darío se apoya en la camilla, mira hacia el tejado y por fin acepta el trato: «Vale, si aquello arranca despegamos, pero mi hermana va en camilla y tú me ayudas a subirla sin que la horda nos oiga; trato hecho».']],
          failEffects: [['met', 'dario'], ['trust', 'dario', -4],
            ['log', 'narr', 'Darío niega con la cabeza y señala hacia la planta donde duerme su hermana: «¿Y qué hago con ella, la dejo aquí entre camillas y muertos?». Si Darío no puede pilotar, quizá Héctor se atreva, pero eso habrá que pedírselo a él y con el aparato ya comprendido.']] } });
      if (vivo(s, 'hector') && know(s, 'helicoptero', 3) && !pilotoVivo(s) && (s.flags.hectorPaso1 || conocido(s, 'hector'))) o.push({ id: 'hector_piloto', label: 'Pedir a Héctor que pilote aquello si Darío no puede', cost: 2, goto: 'hospital',
        requiresKnowledge: { helicoptero: 3 },
        blockedWhen: function (st) { return rutaCerradaAun(st, 'helicoptero') ? 'Héctor tarda en aparecer por el hospital y, cuando aparece, mira las escaleras como a un caballo ajeno; todavía no se atreve a decir que sí.' : null; },
        check: { label: 'Persuasión (que Héctor pilote)', npc: 'hector', base: 44, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'hablasteHector', value: 10, label: 'hablasteis en el sendero' }, { item: 'mapa', value: 8, label: 'llevas su mapa' }, { flag: 'heliCombustible', value: 8, label: 'el combustible ya está puesto' }, { flag: 'heliBateria', value: 8, label: 'la batería ya está puesta' }],
          successGoto: 'hospital', failGoto: 'hospital',
          successEffects: [['flag', 'heliPiloto', 'hector'], ['prepared', 'piloto', 'hector'], ['trust', 'hector', 12],
            ['log', 'narr', 'Héctor mira hacia el tejado como a un caballo ajeno que pudiera cocearlo y se rasca la barba canosa antes de aceptar: «Yo he volado cosas más pequeñas, pero volar es volar, y el bosque no me va a perdonar si ni siquiera lo intento».']],
          failEffects: [['log', 'narr', 'Héctor da un paso atrás y suelta, mirando las escaleras: «Eso no es lo mío, es una lavadora con palas». Todavía no se atreve, así que tendrás que convencerlo con el aparato preparado o volver a hablar con Darío.']] } });
      if (!s.items.includes('guantes') && s.day >= 1) o.push({ id: 'guantes_radiologia', label: know(s, 'fragmento', 3) ? 'Coger la protección gruesa de radiología' : 'Mirar los guantes gruesos de radiología', cost: 2, goto: 'hospital',
        requiresKnowledge: { fragmento: 1 },
        blockedWhen: function (st) { return !know(st, 'fragmento', 2) ? 'Ves guantes gruesos tras el cristal, pero todavía no sabes si necesitas protegerte las manos ni contra qué, y el personal no deja saquear radiología por un capricho.' : null; },
        effects: [['item', 'guantes'], ['noise', 'hospital', 1],
          ['log', 'narr', 'Los guantes gruesos pesan en tus manos y están fríos como una losa, pero con ellos podrás agarrar lo que nadie debería tocar a pelo sin sentirlo contra la piel.']] });
      if (s.day >= 1) o.push(combatOpt('pelea_hospital', 'Cruzar urgencias entre camillas', 1, {
        enemy: 'Un paciente se incorpora de la camilla, pero ya no es un paciente', pulses: 8, noisePlace: 'hospital', noise: 3,
        actions: acts(s, false), winGoto: 'hospital', partialGoto: 'hospital', loseGoto: 'calle',
        winEffects: [['fear', -4]],
        partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'El paciente muerto te alcanzó entre las camillas y te arrastró contra el suelo frío de urgencias.'], ['fear', 16], ['place', 'calle'],
          ['log', 'danger', 'Sales a la calle tropezando con una camilla y, detrás de ti, alguien grita que cierres la puerta antes de que el muerto te siga; la cierras de un golpe y el gemido queda atrapado dentro.']],
      }));
      var r = registrar(s, 'hospital', ['vendas', 'bateria', null], 'Registrar urgencias y almacenes');
      if (r) o.push(r);
      if (know(s, 'helicoptero', 1)) o.push({ id: 'tejado_ir', label: know(s, 'helicoptero', 2) ? 'Subir al tejado a ver el aparato' : 'Subir al tejado a comprobar el rumor', cost: 1, move: true, goto: 'tejado', effects: [['place', 'tejado'], ['know', 'helicoptero', 2], ['rumor', 2]] });
      o = o.concat(exits([['colegio', 'el colegio', 'Ir al colegio', 2]]));
      return cap5(o);
    },
  };

  SCENES.tejado = {
    title: 'Tejado del hospital', place: 'tejado',
    art: function (s) { return art(heliListo(s) ? 'descubrimiento' : 'estancia', pilotoVivo(s) === 'hector' ? ['hector'] : ['dario'], 'helicoptero', heliListo(s) ? '¡TAC TAC TAC!' : '¡FIIUUU!', heliListo(s) ? '¡Ahora o nunca!' : know(s, 'helicoptero', 3) ? 'A esto le falta de todo menos ganas.' : '¿Sigue entero?'); },
    onEnter: function (s) { return [['know', 'helicoptero', 2], ['rumor', 2]]; },
    text: function (s) {
      var base = 'El tejado huele a queroseno viejo y a lluvia que no cae. El aparato sanitario espera con las palas quietas y una cruz roja descolorida. Desde aquí la ciudad entera queda a la vista: las vallas, el humo y, en el bosque, un brillo violeta que parpadea como un segundo corazón. ';
      if (!know(s, 'helicoptero', 3)) return base + 'Está entero a simple vista, que ya es decir en esta ciudad. Pero mirar las palas no basta para convertirlo en una salida: todavía no sabes qué necesita para moverse ni quién podría hacerlo volar.';
      var falta = heliFalta(s);
      return base + (falta.length ? 'Antes de despegar todavía hace falta ' + falta.join(', ') + ', porque sin eso el aparato seguirá siendo solo una promesa de metal sobre las vallas.' : 'El combustible huele en el depósito, la batería espera bajo el capó y el piloto ya conoce el trato, así que solo falta defender el despegue y salir de aquí antes de que la horda suba la escalera.') +
        (tardia(s, 'helicoptero') && s.items.includes('bateria') && !s.flags.heliBateria && !s.flags.bateriaReparada ? ' La batería que traes, además, está hinchada y con un borne partido, así que instalarla tal cual solo serviría para oír un clic triste.' : '');
    },
    options: function (s) {
      var o = [];
      if (heliListo(s)) o.push(combatOpt('despegue', 'Despegar defendiendo el aparato mientras el motor arranca', 2, {
        enemy: 'Los zombis suben la escalera del tejado gimiendo contra la puerta', pulses: 10, noisePlace: 'tejado', noise: 4,
        actions: acts(s, true), winGoto: 'final', partialGoto: s.day >= 7 ? 'final' : 'hospital', loseGoto: s.day >= 7 ? 'final' : 'hospital',
        winEffects: [['fear', -10], ['attempt', 'helicoptero'], ['finish', { id: 'helicoptero', title: 'Huida por el tejado', cause: 'Despegasteis del tejado del hospital con la camilla bien sujeta y el viento de las palas arrancando ceniza de la grava. Debajo, la ciudad cercada seguía parpadeando en violeta y la horda levantaba las manos hacia el ruido, cada vez más pequeña, cada vez más lejos. Nadie celebró nada hasta perder de vista las vallas.' }]],
        partialEffects: s.day >= 7
          ? [['health', -12], ['attempt', 'helicoptero'], ['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'El motor arrancó al amanecer, pero la horda llegó a la puerta del tejado antes de ganar altura y el aparato tuvo que quedarse, con las palas girando sobre una ciudad que ya no dejaba salir a nadie.' }]]
          : [['health', -12], ['fear', 10], ['attempt', 'helicoptero'], ['flag', 'heliCombustible', false], ['flag', 'bateriaReparada', false], ['place', 'hospital'],
            ['log', 'danger', 'El motor tose, el aparato se levanta un palmo y la horda obliga a bajar entre gemidos y manos arañando la puerta. El combustible se ha gastado en el susto y la batería ha quedado resentida. Habrá que reponer y reparar antes de volver a intentarlo, y la horda, mientras tanto, ya sabe dónde está la escalera.']],
        loseEffects: s.day >= 7
          ? [['health', -22, 'La horda llegó al tejado antes del despegue, gimiendo por la escalera y arañando la puerta.'], ['attempt', 'helicoptero'],
            ['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'El aparato no llegó a despegar porque la horda alcanzó el tejado antes de que el motor respondiera, y las vallas se cerraron sobre la ciudad con vosotros dentro.' }]]
          : [['health', -22, 'La horda llegó al tejado antes del despegue, gimiendo por la escalera y arañando la puerta.'], ['fear', 18], ['attempt', 'helicoptero'], ['flag', 'heliCombustible', false], ['flag', 'bateriaReparada', false], ['place', 'hospital'],
            ['log', 'danger', 'El motor se corta y deja el tejado en un silencio peor que el ruido, pero el aparato sigue ahí arriba; el combustible también se ha ido en ese rugido inútil. Mientras quede una mañana antes de que las vallas se cierren, todavía puede salir, si repones lo gastado y la puerta aguanta.']],
      }));
      else if (know(s, 'helicoptero', 3)) o.push({ id: 'despegue_bloqueado', label: 'Despegar ahora mismo', cost: 2, goto: 'tejado',
        requiresKnowledge: { helicoptero: 3 },
        blocked: 'Todavía falta ' + heliFalta(s).join(', ') + ', y girar la llave sin la cadena completa solo gastaría el intento y llamaría a la horda.' });
      if (!know(s, 'helicoptero', 3)) o.push({ id: 'inspeccionar_tejado', label: 'Inspeccionar el aparato y entender qué necesita', cost: 2, goto: 'tejado',
        requiresKnowledge: { helicoptero: 2 },
        effects: [['know', 'helicoptero', 3], ['noise', 'tejado', 1], ['clue', 'el aparato del tejado necesita combustible, una batería que despierte el motor y alguien que se atreva a pilotarlo'],
          ['log', 'mech', 'Revisas el depósito vacío, el hueco de la batería y los mandos cubiertos de polvo hasta entender la cadena completa: combustible, una batería que despierte el motor y alguien vivo que se atreva a pilotarlo. El aparato sigue igual de quieto que antes, pero tú ya no: por fin sabes qué buscar y qué no pedir a ciegas.']] });
      if (s.items.includes('combustible') && !s.flags.heliCombustible) o.push({ id: 'poner_combustible', label: 'Echar el combustible al aparato', cost: 2, goto: 'tejado',
        requiresKnowledge: { helicoptero: 3 },
        effects: [['removeItem', 'combustible'], ['flag', 'heliCombustible'], ['prepared', 'combustibleHeli', true], ['noise', 'tejado', 2],
          ['log', 'mech', 'Echas el combustible despacio, con las manos oliendo a gasolina, y el aparato empieza a oler a huida de verdad.']] });
      if (s.items.includes('bateria') && tardia(s, 'helicoptero') && !s.flags.bateriaReparada && !s.flags.heliBateria) o.push({ id: 'reparar_bateria', label: 'Reparar la batería hinchada y su borne partido', cost: 2, goto: 'tejado',
        requiresKnowledge: { helicoptero: 3 },
        blockedWhen: function (st) { return st.day < E.routeDay(st, 'helicoptero') ? 'La batería está rota y te falta un terminal que nadie ha conseguido todavía; hasta que aparezca, repararla sería golpear metal con esperanza.' : null; },
        effects: [['flag', 'bateriaReparada'], ['prepared', 'bateriaReparada', true], ['noise', 'tejado', 1],
          ['log', 'mech', 'Cambias el terminal partido, limpias los bornes con un trapo que ya no parece limpio y la batería vuelve a prometer un arranque, aunque sea con la voz ronca de todo lo que sobrevive en esta ciudad.']] });
      if (s.items.includes('bateria') && !s.flags.heliBateria) o.push({ id: 'poner_bateria', label: 'Instalar la batería de arranque', cost: 2, goto: 'tejado',
        requiresKnowledge: { helicoptero: 3 },
        blockedWhen: function (st) { return tardia(st, 'helicoptero') && !st.flags.bateriaReparada ? 'La batería que traes está hinchada y con un borne partido; instalarla así solo produciría un clic triste y gastaría el momento.' : null; },
        effects: [['removeItem', 'bateria'], ['flag', 'heliBateria'], ['prepared', 'bateriaHeli', true], ['noise', 'tejado', 2],
          ['log', 'mech', pilotoVivo(s) === 'hector' ? 'Instalas la batería entre cables y polvo, y Héctor asiente con respeto burlón: «Ahora solo falta que la lavadora quiera volar y que la horda no nos oiga intentarlo».' : 'Instalas la batería y el cuadro se enciende durante un segundo, lo justo para que el motor tosa con un rugido breve y vivo que te deja conteniendo la respiración.']] });
      if (s.day >= 2) o.push(combatOpt('defender_tejado', 'Defender la puerta del tejado', 1, {
        enemy: 'Algo sube la escalera del tejado arañando la pared', pulses: 8, noisePlace: 'tejado', noise: 3,
        actions: acts(s, false), winGoto: 'tejado', partialGoto: 'tejado', loseGoto: 'hospital',
        winEffects: [['fear', -4]], partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'Los muertos te empujaron escalera abajo y caíste golpeándote contra cada peldaño.'], ['fear', 16], ['place', 'hospital']],
      }));
      o.push({ id: 'observar_ciudad', label: 'Observar la ciudad y el brillo del bosque desde el tejado', cost: 1, goto: 'tejado',
        effects: [['know', 'cerco', s.day >= 2 ? 2 : 1], ['clue', 'desde el tejado del hospital se ven las vallas cerrando la ciudad'], ['fear', 3],
          ['log', 'info', 'Desde el tejado ves las vallas cerrando la ciudad, el humo subiendo entre los tejados y el brillo violeta parpadeando en el bosque, todo lo que importa reunido en una sola vista que no consuela.']] });
      var r = registrar(s, 'tejado', ['bengalas', 'combustible', null], 'Registrar el cuarto de mantenimiento');
      if (r) o.push(r);
      o.push({ id: 'bajar_hospital', label: 'Bajar al hospital', cost: 1, move: true, goto: 'hospital', effects: [['place', 'hospital']] });
      return cap5(o);
    },
  };

  SCENES.colegio = {
    title: 'Colegio — refugio', place: 'colegio',
    art: function (s) { return art('npc', s.npcs.noa.alive && s.day >= 2 ? ['noa', 'tomas'] : ['tomas'], 'colegio', null, s.day === 0 ? 'Los niños no paran de dibujar la estrella violeta.' : 'Aquí dormimos cuarenta personas y roncamos en coro.'); },
    text: function (s) {
      return dia(s, [
        'El colegio huele a tiza, a bocadillo de media mañana y a una normalidad que cruje por las esquinas. Hoy todavía parece solo un colegio, con un conserje que mira la radio como si le debiera dinero. Pero en una clase, los niños dibujan lo de anoche sin ponerse de acuerdo: una estrella violeta enorme sobre unos pinos negros. Todos la dibujan igual. Eso no tranquiliza a nadie.',
        'El gimnasio del colegio se ha convertido en un refugio de colchonetas, mantas y mochilas alineadas contra la pared, donde cuarenta personas respiran el mismo aire cansado. Tomás organiza la despensa con su chaleco de bolsillos y apunta los turnos en la pizarra, mientras los niños dibujan zombis con sonrisas enormes, que es su forma de domar el miedo.',
        'El refugio del colegio tiene normas escritas a tiza, una cocina que nunca se enfría del todo y un patio vigilado por turnos. Quien duerme aquí lo hace con la mochila bajo la colchoneta, porque dormir entre gente da seguridad, aunque quedarse para siempre sea imposible cuando la comida empieza a mandar.',
        'El colegio funciona como una pequeña ciudad cercada, con turnos de cocina, guardia en la verja y niños que dibujan la estrella violeta en las paredes del gimnasio. Tomás apunta nombres, raciones y recados en su libreta, y la convivencia se sostiene con normas sencillas que todos repiten: compartir el agua, cerrar la puerta y no dejar a nadie durmiendo solo en el pasillo.',
        'Dos familias se han marchado de noche hacia el cerco con las mochilas a la espalda y nadie sabe si llegaron al otro lado o si la horda las encontró entre las calles. En la pizarra del gimnasio alguien ha escrito con tiza temblorosa que siguen vivos un día más, y debajo, con otra letra más pequeña, ha añadido: «de momento».',
        'El colegio huele a sopa, a mantas húmedas y a mochilas preparadas, porque cada grupo revisa su despensa, reparte lo que sobra y discute qué ruta seguirá cuando el cerco se cierre del todo. Tomás camina entre las colchonetas con su libreta apretada contra el pecho y pregunta a cada familia si tiene agua, vendas y alguien a quien avisar si no vuelve, porque mañana la despensa puede amanecer vacía y el gimnasio, sin nadie que reparta.',
        'El colegio se va vaciando mientras cada grupo prepara su propio final entre mochilas y despedidas cortas. Quedan las colchonetas alineadas, los dibujos infantiles de la estrella violeta y una pizarra que nadie se atreve a borrar, porque borrarla sería admitir que mañana este refugio puede ser solo un gimnasio vacío.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 5 && !s.flags.despensaColegio5) o.push({ id: 'despensa_colegio5', label: 'Revisar la despensa del colegio y negociar lo que tu plan necesita', cost: 1, goto: 'colegio',
        check: { label: 'Persuasión (despensa del colegio)', npc: 'tomas', base: 42, threshold: 56,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteColegio', value: 16, label: 'ayudaste en el refugio' }, { flag: 'familiaRefugio', value: 12, label: 'acogiste a la familia que llegó de noche' }, { flag: 'hablasteTomas0', value: 8, label: 'hablasteis el día 0' }],
          successGoto: 'colegio', failGoto: 'colegio',
          successEffects: [['flag', 'despensaColegio5'], ['trust', 'tomas', 10],
            ['item', (know(s, 'fragmento', 3) && !s.items.includes('contenedor') && !s.cure.laboratorio) ? 'contenedor' : 'comida'], ['know', 'refugio', 2],
            ['log', 'narr', 'Tomás revisa su libreta, mira las colchonetas y te entrega lo que el refugio puede soltar sin dejar a nadie sin cenar. «Que sirva para salir o para cerrar lo que haya que cerrar», murmura, «porque guardar cosas mientras la horda se acerca también es una forma de perderlas».']],
          failEffects: [['flag', 'despensaColegio5'], ['trust', 'tomas', -6],
            ['log', 'narr', 'Tomás cierra la libreta con cuidado y niega sin levantar la voz: «Hoy cada lata tiene un nombre escrito, y no puedo quitársela a una familia para dársela a tu plan». La escasez manda, aunque duela escucharlo entre colchonetas.']] } });
      if (vivo(s, 'noa') && s.day >= 2 && conocido(s, 'noa') && !s.cure.cientifica) o.push({ id: 'noa_colegio', label: 'Hablar con Noa en el refugio', cost: 1, goto: 'noa_escena', effects: [['met', 'noa']] });
      if (!vivo(s, 'noa') && conocido(s, 'noa') && know(s, 'fragmento', 2) && !s.items.includes('datos')) o.push({ id: 'mochila_noa', label: 'Buscar la mochila de Noa bajo su colchoneta', cost: 2, goto: 'colegio',
        requiresKnowledge: { fragmento: 2 },
        effects: [['item', 'datos'], ['fear', 8], ['noise', 'colegio', 1],
          ['log', 'narr', 'Bajo la colchoneta de Noa encuentras su libreta, un gorro de repuesto y una nota escrita con prisa: «Si no vuelvo, que Héctor lo lea conmigo en la cabeza y no dejéis que aquello siga llamando». La libreta, sola, no te enseña nada: son cifras que necesitan a alguien vivo que conozca el bosque para leerlas. Sin esa persona, el camino de Noa muere con ella.']] });
      if (s.day >= 1 && !s.flags.ayudasteColegio) o.push({ id: 'ayudar_colegio', label: 'Ayudar en el refugio con la guardia, la cocina y los niños', cost: 2, goto: 'colegio',
        effects: [['flag', 'ayudasteColegio'], ['know', 'refugio', 2], ['prepared', 'refugioVecinos', true], ['stat', 'ayudaste', 'el refugio del colegio'], ['trust', 'tomas', 12], ['fear', -10], ['tired', 6],
          ['log', 'narr', 'Un niño hace un dibujo tuyo con una capa enorme y una estrella violeta sobre la cabeza. Fuera se oye un gemido que los adultos fingen no escuchar. No tienes capa, pero el dibujo manda, y esta noche duermes como un héroe de primaria.']] });
      if (!s.items.includes('contenedor') && !s.cure.laboratorio && s.day >= 1) o.push({ id: 'contenedor_colegio', label: know(s, 'fragmento', 3) ? 'Pedir el recipiente metálico que cierra de verdad' : 'Mirar el contenedor metálico de la cocina', cost: 1, goto: 'colegio',
        requiresKnowledge: { fragmento: 1 },
        blockedWhen: function (st) { return !know(st, 'fragmento', 3) ? 'Todavía no sabes qué necesitas encerrar ni por qué ese recipiente, y Tomás no soltará el contenedor de la comida de cuarenta personas por un capricho sin explicación.' : null; },
        check: { label: 'Persuasión (contenedor del colegio)', npc: 'tomas', base: 42, threshold: 56,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteColegio', value: 16, label: 'ayudaste en el refugio' }, { flag: 'hablasteTomas0', value: 8, label: 'hablasteis el día 0' }],
          successGoto: 'colegio', failGoto: 'colegio',
          successEffects: [['item', 'contenedor'], ['trust', 'tomas', 8],
            ['log', 'narr', 'Tomás te entrega el contenedor metálico de la cocina, lo apunta en su libreta con letra pequeña y murmura: «Para encerrar aquello, y que no vuelva a llamar a nadie».']],
          failEffects: [['log', 'narr', 'Tomás pone la mano sobre la tapa del contenedor y niega con cansancio: «Ese contenedor guarda la comida de cuarenta personas; ayuda aquí primero, gana su confianza y luego hablamos».']] } });
      if (s.day >= 2) o.push(combatOpt('pelea_colegio', 'Defender la puerta del gimnasio', 1, {
        enemy: 'Los zombis empujan la verja del colegio con las manos muertas', pulses: 8, noisePlace: 'colegio', noise: 3,
        actions: acts(s, false), winGoto: 'colegio', partialGoto: 'colegio', loseGoto: 'calle',
        winEffects: [['stat', 'ayudaste', 'el refugio del colegio'], ['fear', -6]],
        partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'La verja del colegio cedió un momento y las manos muertas te alcanzaron entre los barrotes.'], ['fear', 16], ['place', 'calle']],
      }));
      o.push({ id: 'descansar_colegio', label: 'Descansar en una colchoneta del gimnasio', cost: 2, goto: 'colegio',
        effects: [['tired', -30], ['fear', -8], ['know', 'refugio', 1],
          ['log', 'narr', 'Duermes un rato sobre la colchoneta del gimnasio, entre mantas que huelen a colegio y a gente que respira despacio para no despertar a nadie. Al abrir los ojos, el refugio sigue en pie y alguien te ha dejado un vaso de agua junto a la cabeza.']] });
      var r = registrar(s, 'colegio', ['comida', 'bengalas', null], 'Registrar cocina y enfermería del colegio');
      if (r) o.push(r);
      o = o.concat(exits([['bar', 'el bar'], ['hospital', 'el hospital', 'Ir al hospital', 2]]));
      return cap5(o);
    },
  };

  SCENES.cerco = {
    title: function (s) { return know(s, 'cerco', 2) ? 'El cerco militar' : 'La rotonda de las vallas'; },
    place: 'cerco',
    art: art('peligro', ['zombi2'], 'cerco', '¡ALTO! ¡NO CRUCEN!', 'Nadie sale. Órdenes.'),
    onEnter: function (s) {
      return s.day >= 2 ? [['know', 'cerco', 2]] : s.day >= 1 ? [['know', 'cerco', 1]] : [];
    },
    text: function (s) {
      if (s.day < 2) return 'Todavía no hay vallas declaradas, solo una rotonda, un control de tráfico demasiado serio y militares de paisano que fingen mirar el móvil mientras cuentan los coches que pasan. Hacia el bosque, el brillo violeta sigue entre los pinos. La ciudad aún cree, con una ingenuidad que duele, que puede salir de sí misma cuando quiera.';
      var base = 'Hay vallas, focos que ciegan, un blindado dormido y soldados jóvenes con el miedo metido dentro del uniforme. Esto no es un muro: es una decisión con alambrada. Al otro lado se extiende la carretera vacía de un mundo que sigue sin vosotros. Un altavoz repite que todo es por vuestra seguridad. Dentro ya nadie se lo cree, ni siquiera quien lo grabó.';
      if (rutaCerradaAun(s, 'cerco')) base += ' Los turnos se han reforzado sin aviso, con patrullas dobles y focos que no dejan ni un hueco de sombra, como si el ejército hubiera decidido que esta semana nadie estudiará sus costumbres.';
      if (s.day >= 5) base += ' Los soldados cargan cajas, revisan la alambrada y evitan mirar a la gente que se acerca, y ese trajín telegrafía que al amanecer del día 7 esto se cerrará del todo, con quien esté dentro dentro.';
      return base;
    },
    options: function (s) {
      var o = [];
      if (s.day >= 2) {
        o.push({ id: 'observar_cerco', label: 'Observar los turnos y los puntos débiles del cerco', cost: 2, goto: 'cerco',
          requiresKnowledge: { cerco: 2 },
          blockedWhen: function (st) {
            if (rutaCerradaAun(st, 'cerco')) return 'Los turnos duros de esta semana no dejan hueco que estudiar: patrullas dobles, focos cruzados y ningún relevo visible hasta que el ejército afloje.';
            if (st.flags.conocesCerco) return 'Ya conoces los turnos y el cierre del amanecer del día 7; seguir mirando la alambrada solo te expondría a los focos.';
            return null;
          },
          effects: [['flag', 'conocesCerco'], ['know', 'cerco', 3], ['prepared', 'cercoTurnos', true],
            ['clue', 'el cerco se cerrará del todo al amanecer del día 7 y no dejará salir a nadie'],
            ['log', 'mech', 'Observando los turnos comprendes que el cerco se cerrará del todo al amanecer del día 7 y que después ya no habrá margen ni para aquello del bosque ni para el tejado. La palabra que los soldados evitan decir se queda flotando en el aire frío, entre el humo de los focos. Limpieza.']] });
        o.push({ id: 'negociar_cerco', label: 'Negociar con el oficial ofreciéndole información por una salida', cost: 1, goto: 'cerco',
          requiresKnowledge: { cerco: 2 },
          blockedWhen: function (st) {
            if (st.flags.oficialTeDebe) return 'El oficial ya te debe una mirada a otro lado, y acercarte otra vez a la alambrada solo serviría para que sus soldados te memoricen la cara.';
            if (rutaCerradaAun(st, 'militares')) return 'El oficial que podría negociar tarda en aparecer y los soldados de la valla solo repiten órdenes; hoy no hay trato posible, aunque mañana puede que sí.';
            return null;
          },
          check: { label: 'Persuasión (oficial del cerco)', base: 30, threshold: 70,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'conocesCerco', value: 10, label: 'conoces sus turnos' }, { item: 'datos', value: 16, label: 'la libreta de Noa sobre aquello del bosque' }, { flag: 'familiaRefugio', value: 8, label: 'la familia te contó el cambio de turno' }],
            successGoto: 'cerco', failGoto: 'cerco',
            successEffects: [['flag', 'oficialTeDebe'], ['know', 'militares', 2], ['prepared', 'tratoMilitares', true], ['log', 'narr', 'El oficial se acerca a la alambrada, baja la voz y te deja una promesa que huele a miedo: «Si traes algo que valga la pena, yo miro a otro lado una vez, solo una, y luego no te conozco».']],
            failEffects: [['fear', 8], ['know', 'militares', 1], ['log', 'narr', 'El oficial aprieta la mandíbula y repite la frase aprendida: «Nadie sale, son órdenes». Lo dice como quien se lo repite a sí mismo para creérselo mientras, detrás de ti, un gemido recorre la calle vacía.']] } });
        if (!s.items.includes('pistola')) o.push({ id: 'pistola_cerco', label: 'Registrar el vehículo militar abandonado', cost: 2, goto: 'cerco',
          effects: [['item', 'pistola'], ['item', 'balas'], ['noise', 'cerco', 3], ['stat', 'robaste', 'el vehículo del cerco'],
            ['log', 'danger', 'Encuentras una pistola y balas dentro del vehículo abandonado, pero la puerta chirría al cerrarse y el ruido recorre todo el control como una alarma.']] });
      }
      o.push({ id: 'mirar_bosque_cerco', label: 'Mirar el brillo del bosque desde la rotonda', cost: 1, goto: 'cerco',
        effects: [['know', 'fragmento', s.day >= 1 ? 2 : 1], ['clue', 'el brillo violeta del bosque se ve incluso desde los focos de la rotonda'], ['fear', 4],
          ['log', 'info', 'Ni siquiera los focos blancos de la rotonda consiguen tapar el brillo violeta que parpadea entre los pinos, como un corazón que la ciudad entera pudiera ver.']] });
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
    text: function (s) {
      return 'El ruido te ha delatado en ' + E.placePhrase(s, s.place) +
        ' y, de entre las sombras, sale una figura de carne muerta que camina hacia el brillo del bosque y, de paso, hacia ti. Su gemido marca un ritmo torcido y no hay tiempo de pensar, solo de moverse antes de que sus manos te alcancen.';
    },
    options: function (s) {
      var spec = function (enemy, pulses) {
        return { enemy: enemy, pulses: pulses, noisePlace: s.place, noise: 2, actions: acts(s, false),
          winGoto: '__return__', partialGoto: '__return__', loseGoto: '__return__',
          winEffects: [['fear', -4]], partialEffects: [['health', -8], ['fear', 10]],
          loseEffects: [['health', -16, 'El zombi atraído por el ruido te alcanzó antes de que pudieras apartarte.'], ['fear', 16]] };
      };
      return [
        combatOpt('encuentro_pelea', 'Plantarte y defenderte', 1, spec('Un zombi atraído por el ruido se te echa encima', 7)),
        combatOpt('encuentro_huida', 'Romper el ritmo y salir corriendo', 1, spec('Un zombi te corta el paso con los brazos abiertos', 7)),
        combatOpt('encuentro_objeto', 'Distraerlo con lo que lleves y escabullirte', 1, spec('Un zombi está demasiado cerca y ya huele tu miedo', 8)),
      ];
    },
  };

  // ================= NOCHE / DORMIR =================
  SCENES.noche = {
    title: 'Cae la noche', place: null,
    art: art('peligro', ['zombi2'], 'zombi2', '¡GRRR…!', null),
    text: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' || s.place === 'residencia' || s.place === 'cochera' || (s.flags.refugioFarmacia && s.place === 'farmacia');
      return 'La noche cae de golpe y te alcanza en ' + E.placePhrase(s, s.place) + '. Las calles se llenan de gemidos, el brillo violeta del bosque late más fuerte en la oscuridad y las siluetas de los muertos derivan hacia los pinos como una marea lenta. Tú tienes que decidir dónde cerrar los ojos. ' +
        (seguro ? 'Donde estás puedes dormir con la puerta cerrada y alguien montando guardia al otro lado de la barricada, y tu cuerpo lo sabe antes que tú, porque empieza a apagarse solo.' :
          'Donde estás no es un buen sitio para dormir y lo sabes en cuanto escuchas los arañazos y los gemidos que ya no son de gente. Dormir aquí es una apuesta contra la horda, pero seguir despierto hasta caer rendido puede ser otra apuesta peor.') +
        ' Mañana será el día ' + (s.day + 1) + (s.day + 1 >= 7 ? ': el amanecer del desenlace.' : '.');
    },
    options: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' || s.place === 'residencia' || s.place === 'cochera' || (s.flags.refugioFarmacia && s.place === 'farmacia');
      var o = [
        { id: 'dormir', label: seguro ? 'Dormir aquí, a salvo' : 'Dormir aquí, sea lo que sea', cost: 0, goto: '__return__',
          effects: [['sleep', seguro ? 'seguro' : (s.place === 'casa' || s.place === 'farmacia' ? 'regular' : 'intemperie')]] },
        { id: 'vigilar', label: 'Montar guardia media noche y dormir a ratos', cost: 0, goto: '__return__',
          effects: [['sleep', 'regular'], ['know', 'fragmento', s.day >= 1 ? 2 : 1], ['clue', 'de noche aquel ritmo acelera y los muertos caminan más deprisa hacia el bosque'],
            ['log', 'info', 'Durante la guardia descubres que de noche aquel ritmo acelera y los muertos caminan más deprisa hacia el bosque, guiados por un gemido colectivo que crece con la oscuridad. Es un dato feo, pero puede salvarte la vida.']] },
      ];
      if (s.day < 6 && s.flags.nocheRobada !== s.day) o.push({ id: 'seguir_despierto', label: 'Seguir despierto unas horas más, aunque el miedo te haga cometer errores', cost: 0, goto: '__return__',
        effects: [['actions', 4], ['fear', 12], ['tired', 20], ['health', -4, 'Tu cuerpo, exhausto y tembloroso, dijo basta antes que tu voluntad.'], ['log', 'mech', 'Robas unas horas a la noche con los ojos ardiendo y el pulso desbocado, sabiendo que mañana el cansancio y el pánico te pasarán la factura.']] });
      else if (s.day >= 6) o.push({ id: 'dormir_ultima', label: 'Dormir como puedas porque mañana se decide todo', cost: 0, goto: '__return__',
        effects: [['sleep', seguro ? 'seguro' : 'regular'], ['fear', -6]] });
      return o;
    },
  };

  // ================= BEATS DEL DIRECTOR =================
  SCENES.beat_senal = {
    title: 'Por lo tanto… la señal', place: 'calle',
    art: art('descubrimiento', ['noa'], 'meteorito', '¡FSSSH! ¡CRAC!', '¿Lo oís? Late.'),
    text: 'De pronto, todas las radios del barrio crujen a la vez con un gemido eléctrico y un brillo violeta parpadea entre los pinos, visible incluso bajo la luz del día. Noa pasa con el telescopio al hombro y el gorro amarillo bien calado, grabando aquel ritmo con el móvil, y dice a quien quiera oírla: «No es un bólido sin importancia, porque algo cayó ahí dentro y todavía no sabemos qué hace».',
    options: [
      { id: 'seguir_noa_beat', label: 'Seguir a Noa hasta el bosque', cost: 2, goto: 'bosque',
        effects: [['know', 'fragmento', 1], ['clue', 'algo cayó en el bosque y las radios crujen a su ritmo'], ['place', 'bosque'], ['met', 'noa'], ['fear', 5]] },
      { id: 'preguntar_senal', label: 'Preguntarle qué significa aquel ritmo', cost: 1, goto: '__return__',
        effects: [['met', 'noa'], ['know', 'fragmento', 1], ['flag', 'noaPaso1'], ['clue', 'algo cayó en el bosque y las radios crujen a su ritmo'], ['trust', 'noa', 10],
          ['log', 'narr', 'Noa baja el móvil, te mira bajo el gorro amarillo y responde sin rodeos: «Significa que algo cayó y que el brillo no es un reflejo; lo demás lo medimos paso a paso, porque inventarme una explicación sería otra forma de mentir».']] },
      { id: 'ignorar_senal', label: 'Ignorar la señal porque hoy ya has tenido suficiente', cost: 1, goto: '__return__',
        effects: [['fear', 4], ['log', 'info', 'Apartas la mirada del brillo violeta y sigues andando como si no hubieras oído el crujido de las radios, aunque sabes que esa señal del primer día volverá a buscarte cuando caiga la noche.']] },
    ],
  };
  SCENES.beat_brote = {
    title: 'Pero… el brote', place: 'calle',
    art: art('peligro', ['zombi1'], 'zombi1', '¡GRRR! ¡CORRE!', null),
    text: 'El brote estalla en plena calle y la ciudad ya no puede fingir normalidad. En la esquina, un hombre con la mano vendada se abalanza sobre un repartidor que grita que lo conoce, que es su primo. Pero ya no es su primo. Cuando el muerto se levanta de nuevo no corre tras la gente: camina hacia el bosque, siguiendo un ritmo que solo él escucha. La gente huye en la otra dirección entre gritos de pánico, y tú estás demasiado cerca para fingir que no lo has visto.',
    options: function (s) {
      return [
        combatOpt('pelea_brote', 'Interponerte: empujar, golpear, lo que sea', 1, {
          enemy: 'El primer zombi se levanta a plena luz entre la gente', pulses: 7, noisePlace: 'calle', noise: 3,
          actions: acts(s, false), winGoto: '__return__', partialGoto: '__return__', loseGoto: 'casa',
          winEffects: [['stat', 'ayudaste', 'el repartidor de la esquina'], ['fear', -4], ['know', 'fragmento', 2], ['rumor', 0]],
          partialEffects: [['health', -8], ['fear', 10]],
          loseEffects: [['health', -16, 'El primer zombi te alcanzó a plena luz, con el hedor de su boca pegado a tu cara.'], ['fear', 16], ['place', 'casa']],
        }),
        { id: 'huir_brote', label: 'Correr porque hoy no te sientes un héroe', cost: 1, goto: '__return__',
          effects: [['fear', 12], ['tired', 10], ['log', 'narr', 'Corres con los demás entre bolsas caídas y puertas que se cierran de golpe, mientras detrás de ti el grito del repartidor se corta de una forma que no olvidarás.']] },
        { id: 'mirar_brote', label: 'Quedarte mirando porque necesitas entender lo que pasa', cost: 1, goto: '__return__',
          effects: [['know', 'fragmento', 2], ['rumor', 0], ['clue', 'los muertos no solo buscan carne, porque caminan hacia el bosque siguiendo aquel ritmo'], ['fear', 14],
            ['log', 'mech', 'Quedándote a mirar aprendes algo horrible y útil: los muertos no muerden solo por hambre. Aquello del bosque los atrae y ellos obedecen, caminando hacia su brillo. Verlo no es comprenderlo. Y mucho menos saber apagarlo.']] },
      ];
    },
  };
  SCENES.beat_cerco = {
    title: 'Por lo tanto… el cerco', place: 'calle',
    art: art('descubrimiento', ['marta'], 'cerco', '¡ATENCIÓN!', 'La ciudad queda en cuarentena.'),
    text: 'Al amanecer del día 2, los altavoces del ejército despiertan al barrio con una voz metálica que rebota entre las fachadas: «La ciudad queda en cuarentena, nadie entra y nadie sale, y todo es por su seguridad». En la rotonda ya hay vallas, focos y soldados con la cara tapada, pero Marta, desde la puerta del bar, lo resume mejor que el altavoz: «Nos han encerrado con lo que cayó del cielo y han tirado la llave fuera de las vallas».',
    options: [
      { id: 'ir_cerco_beat', label: 'Ir a ver las vallas con tus propios ojos', cost: 2, goto: 'cerco', effects: [['place', 'cerco'], ['know', 'cerco', 2], ['clock', 'cerco', 2]] },
      { id: 'organizar_beat', label: 'Ayudar a organizar los refugios y los turnos del barrio', cost: 2, goto: '__return__',
        effects: [['know', 'cerco', 2], ['know', 'refugio', 1], ['trust', 'marta', 12], ['trust', 'lucia', 8], ['stat', 'ayudaste', 'el barrio el día de las vallas'], ['fear', -8]] },
      { id: 'buscar_noa_beat', label: 'Buscar a Noa para seguir midiendo aquello', cost: 2, goto: 'bosque', effects: [['place', 'bosque'], ['know', 'cerco', 2]] },
    ],
  };
  SCENES.beat_convivencia = {
    title: 'Por lo tanto… convivir', place: 'colegio',
    art: function (s) {
      var actors = ['marta', 'tomas'];
      if (s.npcs.noa.alive) actors.push('noa');
      return art('npc', actors, 'colegio', '¡TOC TOC TOC!', '¡Abrid, por favor! ¡Vienen detrás!');
    },
    text: function (s) {
      return 'Durante el día 3, el gimnasio del colegio huele a sopa caliente, a mantas húmedas y a gente que por fin se ha sentado a cenar sin mirar la puerta cada dos minutos. Marta reparte los cuencos con su cuchara de sargento, Tomás apunta los turnos de guardia en la pizarra' +
        (s.npcs.noa.alive ? ' y Noa, con el gorro amarillo bien calado, dibuja aquel ritmo en una servilleta mientras un niño le pregunta si lo del bosque también tiene miedo' : ' y un niño dibuja la estrella violeta en la pared mientras los adultos fingen que no escuchan los gemidos de fuera') +
        '. Entonces alguien golpea la verja con los puños y una voz de mujer suplica desde la oscuridad: «¡Abrid, por favor, venimos del portal de enfrente y la horda nos ha seguido hasta la esquina!». El gimnasio entero se queda en silencio, con las cucharas suspendidas sobre la sopa. Abrir la puerta puede salvar a una familia. También puede meter el contagio en el refugio. Nadie respira mientras Tomás mira la verja.';
    },
    options: function (s) {
      var o = [
        { id: 'abrir_familia', label: 'Defender ante el refugio que hay que abrir la verja a la familia', cost: 2, goto: '__return__',
          check: { label: 'Persuasión (acoger a la familia)', npc: 'tomas', base: 44, threshold: 56,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteColegio', value: 14, label: 'ayudaste en el refugio' }, { flag: 'ayudasteBar', value: 10, label: 'el bar habla bien de ti' }, { flag: 'repartoFarmacia3', value: 8, label: 'ayudaste en el reparto de Lucía' }],
            successGoto: '__return__', failGoto: '__return__',
            successEffects: [['flag', 'familiaRefugio'], ['know', 'cerco', 2], ['know', 'refugio', 2], ['item', 'vendas'], ['trust', 'tomas', 14], ['trust', 'marta', 12], ['stat', 'ayudaste', 'la familia que llegó al colegio de noche'], ['fear', -8], ['noise', 'colegio', 2],
              ['log', 'narr', 'La verja se abre lo justo para que entren una mujer, un anciano y una niña con una mochila de dibujos, y se cierra antes de que los gemidos lleguen a la esquina. La mujer te entrega unas vendas que traía de su casa y te susurra que la patrulla militar cambia de turno junto a la rotonda cuando la calle se queda sin luz, un dato que puede valer una salida.']],
            failEffects: [['flag', 'familiaRechazada'], ['trust', 'tomas', -8], ['trust', 'marta', -6], ['fear', 14],
              ['log', 'narr', 'El refugio vota con la mirada baja y la verja no se abre, porque el miedo al contagio pesa más que tus argumentos entre las colchonetas. Los golpes se alejan calle abajo, seguidos por un gemido que nadie quiere interpretar. La sopa se enfría en los cuencos. Nadie vuelve a probarla.']] } },
        { id: 'cerrar_verja', label: 'Defender las normas y mantener la verja cerrada hasta el amanecer', cost: 1, goto: '__return__',
          effects: [['flag', 'puertaCerrada'], ['trust', 'tomas', 6], ['trust', 'marta', -10], ['fear', 10],
            ['log', 'narr', 'Tomás asiente con la libreta apretada contra el pecho y repite la norma que todos aceptaron al entrar en el refugio, pero Marta te mira como si acabaras de cerrar también otra puerta. Fuera, los golpes se apagan poco a poco, y dentro nadie se atreve a decir si ha sido prudencia o cobardía.']] },
      ];
      if (s.items.includes('comida')) o.push({ id: 'compartir_cena', label: 'Compartir tu comida en la cena del refugio', cost: 1, goto: '__return__',
        effects: [['removeItem', 'comida'], ['trust', 'marta', 14], ['trust', 'tomas', 12], ['fear', -12], ['tired', -10], ['stat', 'ayudaste', 'la cena del refugio del colegio'],
          ['log', 'narr', 'Tu lata se suma a la olla común y Marta la reparte como si fuera un banquete, contando un chiste malo que consigue que hasta la niña de la primera fila se ría. Durante un rato, entre vapor de sopa y mantas compartidas, el cerco parece una historia que le está pasando a otra ciudad.']] });
      else o.push({ id: 'ayudar_cena', label: 'Ayudar a servir la cena y a calmar el gimnasio', cost: 2, goto: '__return__',
        effects: [['trust', 'marta', 12], ['trust', 'tomas', 10], ['fear', -10], ['tired', 6], ['stat', 'ayudaste', 'la cena del refugio del colegio'],
          ['log', 'narr', 'Sirves cuencos, apuntas turnos y repites «tranquila» a gente que tiembla con la cuchara en la mano, hasta que el gimnasio recupera ese murmullo de convivencia que sostiene más que una barricada. Marta te guiña un ojo cansado y dice que hoy el refugio ha cenado como un barrio, no como una trampa.']] });
      o.push({ id: 'escuchar_plan_convivencia', label: 'Escuchar lo que se está cociendo entre cuenco y cuenco', cost: 1, goto: '__return__',
        effects: [['know', 'refugio', 2], ['rumor', 1], ['trust', 'tomas', 8], ['fear', -4],
          ['clue', 'los refugios preparan rutas y trueques antes de que las vallas se cierren del todo'],
          ['log', 'narr', s.npcs.noa.alive && conocido(s, 'noa') ? 'Noa extiende su servilleta sobre la mesa y explica aquel ritmo con la paciencia de quien por fin tiene público, pero se detiene antes de prometer una solución que aún no ha medido entera. Tomás apunta rutas, trueques y nombres en su libreta, y entiendes que los refugios ya no solo esperan: están preparando salidas, y quien ayude ahora tendrá a quién pedir ayuda cuando llegue la cuenta atrás.' : 'Tomás extiende su libreta sobre la mesa y explica las rutas, los trueques y los nombres de cada refugio con la paciencia de quien sostiene un barrio a base de apuntes. Entiendes que la gente ya no solo espera: está preparando salidas, y quien ayude ahora tendrá a quién pedir ayuda cuando llegue la cuenta atrás.']] });
      return cap5(o);
    },
  };
  SCENES.beat_noa = {
    title: 'Pero… la crisis de Noa', place: 'bosque',
    art: art('peligro', ['noa', 'zombi1'], 'zombi1', '¡NOA!', '¡No me sueltes!'),
    text: 'Noa ha entrado sola en el bosque para medir aquel ritmo de cerca, como te avisó que haría si nadie la ayudaba a terminar. La procesión de muertos le ha cortado el sendero de vuelta entre los pinos. Está sobre una roca, con el telescopio como única arma y los gemidos cerrándose a su alrededor. Cuando te descubre, grita con la voz rota: «¡No me sueltes hasta salir! ¡Todavía me queda trabajo por cerrar!».',
    options: function (s) {
      return [
        combatOpt('rescatar_noa', 'Abrirte paso hasta Noa', 1, {
          enemy: 'La procesión de muertos cierra el sendero entre los pinos', pulses: 9, noisePlace: 'bosque', noise: 3,
          actions: acts(s, true), winGoto: 'bosque', partialGoto: 'bosque', loseGoto: 'calle',
          winEffects: [['flag', 'noaRescatada'], ['trust', 'noa', 25], ['stat', 'ayudaste', 'Noa a salir del bosque'], ['fear', 6],
            ['log', 'narr', 'Sacas a Noa de entre los pinos mientras la procesión gime a vuestra espalda y el sendero queda por fin libre; ella, sin aliento, se ajusta el gorro amarillo: «Gracias». Respira, se ajusta el gorro y ya está pensando otra vez: «Pero rescatarme no cierra el cálculo. Todavía tenemos que terminar el trabajo, paso a paso, y ahora con menos tiempo».']],
          partialEffects: [['flag', 'noaRescatada'], ['health', -12], ['fear', 12], ['trust', 'noa', 15]],
          loseEffects: [['health', -20, 'La procesión de muertos te venció entre los pinos y te obligó a soltar a Noa.'], ['fear', 18], ['place', 'calle'],
            ['npcAlive', 'noa', false], ['flag', 'mochilaNoaQueda'], ['log', 'danger', 'Noa no sale del bosque y su gorro amarillo desaparece entre los pinos, pero su mochila sigue en el colegio y Héctor conoce los senderos mejor que nadie. Su libreta sigue en el colegio, bajo la colchoneta, y solo servirá si alguien vivo que conozca el bosque la estudia contigo.']],
        }),
        { id: 'datos_beat', label: 'Dejarla y volver a por su mochila al colegio', cost: 2, goto: 'colegio',
          effects: [['npcAlive', 'noa', false], ['flag', 'mochilaNoaQueda'], ['place', 'colegio'], ['fear', 14], ['trust', 'hector', -10],
            ['log', 'danger', 'Te alejas entre los pinos con los gemidos cerrándose a tu espalda y llegas al colegio sin la libreta en la mano, porque la mochila de Noa sigue bajo su colchoneta y habrá que buscarla con tiempo y con ruido. Héctor, cuando se entere, no te lo perdonará fácilmente.']] },
        { id: 'huir_noa_beat', label: 'Huir del bosque', cost: 1, goto: 'calle',
          effects: [['npcAlive', 'noa', false], ['flag', 'mochilaNoaQueda'], ['fear', 16], ['place', 'calle'],
            ['log', 'danger', 'Corres sin mirar atrás y el gorro amarillo de Noa se queda entre los pinos, cada vez más pequeño. Su mochila sigue en el colegio, esperando a quien se atreva a volver a por la libreta y a estudiarla sin ella.']] },
      ];
    },
  };
  SCENES.beat_busca = {
    title: 'Por lo tanto… Héctor te busca', place: null,
    art: art('npc', ['hector'], 'hector', null, 'Te he estado buscando por todo el barrio, escúchame.'),
    text: function (s) {
      return 'Héctor te encuentra donde estés, con el uniforme verde embarrado y el mapa del bosque en la mano. «Llevo días juntando piezas y todas apuntan a lo mismo: aquello llama a los muertos, Noa lleva las mediciones y yo conozco los senderos», te dice. «Si no lo persigues tú, no lo persigue nadie, y al amanecer del día 7 las vallas se cerrarán con nosotros dentro».' +
        (rutaCerradaAun(s, 'fragmento') ? ' Después baja la voz y añade que Noa tarda más de lo previsto, porque el ritmo ha cambiado de sitio entre la ceniza y sus marcas ya no cuadran.' : ' Te enseña el mapa marcado, pero no te lo regala como solución: «Esto ayuda a llegar, no a entenderlo».');
    },
    options: function (s) {
      var o = [
        { id: 'aceptar_hector', label: 'Aceptar su ayuda con los senderos, paso a paso', cost: 1, goto: '__return__',
          effects: [['met', 'hector'], ['know', 'fragmento', 2], ['rumor', 0], ['trust', 'hector', 12], ['flag', 'hectorTeEmpujo'],
            ['log', 'mech', 'Aceptas trabajar con Héctor y aquello del bosque deja de ser un rumor para convertirse en una carga que llevas contra el pecho. Faltan las mediciones cerradas de Noa, equipo de verdad, el punto exacto y unas manos que no tiemblen al acercarse. Casi nada. Todo.']] },
        { id: 'preguntar_hector_noa', label: 'Preguntarle dónde está Noa exactamente', cost: 1, goto: '__return__',
          effects: [['met', 'hector'], ['know', 'fragmento', 2], ['trust', 'hector', 8],
            ['log', 'narr', vivo(s, 'noa') ? 'Héctor señala hacia los pinos y responde con la seguridad de quien ha seguido sus huellas: «Noa estará en el bosque o en el colegio, con su gorro amarillo; ese gorro no se pierde, se sigue».' : 'Héctor aprieta el mapa entre los dedos y responde sin mirarte: «Noa ya no está, pero su mochila sigue en el colegio; si traes la libreta, la estudiamos juntos, página a página».']] },
        { id: 'rechazar_hector', label: 'Rechazarlo porque quieres salir, no salvar la ciudad', cost: 1, goto: '__return__',
          effects: [['met', 'hector'], ['trust', 'hector', -15], ['fear', 6], ['know', 'helicoptero', 1],
            ['log', 'narr', 'Héctor te mira como a un árbol enfermo que habrá que talar y te deja una última salida entre dientes: «Entonces corre, pero las vallas no tienen puerta y lo sabes; corre el rumor de que en el tejado del hospital quedó algo que podría volar, si consigues comprobarlo».']] },
      ];
      return o;
    },
  };
  SCENES.beat_preparacion = {
    title: 'Por lo tanto… prepararse', place: 'bar',
    art: function (s) {
      var actors = ['tomas'];
      if (s.npcs.marta.alive) actors.unshift('marta');
      if (s.npcs.hector.alive) actors.push('hector');
      return art('npc', actors, 'bar', '¡CLIN!', 'Hoy se prepara. Mañana se decide.');
    },
    text: function (s) {
      return 'Durante el día 5, el bar se ha convertido en un mercado de escasez y en un cuartel de preparación, con cajas contadas sobre las mesas, tablones junto a la puerta y vecinos que cambian pilas por comida mientras una patrulla militar vigila la esquina. ' +
        (s.npcs.marta.alive ? 'Marta golpea la olla con la cuchara y pone orden entre los trueques: «Hoy se prepara, mañana se decide y al amanecer del día 7 se cobra, así que quien necesite algo para su plan que lo diga ahora y lo pague ayudando, porque mañana este bar puede amanecer vacío».' : 'Tomás lee su libreta en voz alta y pone orden entre los trueques, porque hoy se prepara, mañana se decide y al amanecer del día 7 las vallas se cerrarán del todo.') +
        ' Fuera, el brillo violeta del bosque parpadea entre los pinos y la horda deriva hacia la zona acordonada, pero dentro todavía hay manos, rutas y favores que pueden convertir un plan frágil en una salida de verdad.';
    },
    options: function (s) {
      // El trueque solo ofrece piezas de un plan que ya comprendes; si no,
      // ofrece cosas genéricas de supervivencia.
      var truequeItem = 'bengalas';
      var truequeNombre = 'unas bengalas para distraer a la horda';
      if (know(s, 'fragmento', 3) && !s.items.includes('contenedor') && !s.cure.laboratorio) { truequeItem = 'contenedor'; truequeNombre = 'el recipiente metálico que tu plan necesita'; }
      else if (know(s, 'fragmento', 3) && !s.items.includes('guantes')) { truequeItem = 'guantes'; truequeNombre = 'una protección gruesa para las manos'; }
      else if (know(s, 'helicoptero', 3) && !s.flags.heliBateria && !s.items.includes('bateria')) { truequeItem = 'bateria'; truequeNombre = 'la batería que le falta al aparato del tejado'; }
      else if (know(s, 'helicoptero', 3) && !s.flags.heliCombustible && !s.items.includes('combustible')) { truequeItem = 'combustible'; truequeNombre = 'una garrafa de combustible para el aparato del tejado'; }
      else if (!s.items.includes('comida')) { truequeItem = 'comida'; truequeNombre = 'comida para aguantar la cuenta atrás'; }
      var truequeEfectos = [['flag', 'truequePreparacion'], ['item', truequeItem], ['trust', 'marta', 8], ['trust', 'tomas', 8], ['fear', -6]];
      if (s.items.includes('comida') && truequeItem !== 'comida') truequeEfectos.push(['removeItem', 'comida']);
      truequeEfectos.push(['log', 'narr', 'El trueque se cierra con apretones de manos, nombres apuntados en la libreta de Tomás y la sensación de que el barrio entero ha empujado tu plan un paso más lejos de la horda. Lo que te llevas pesa en la mochila, pero pesa menos que la deuda de gratitud que dejas sobre la mesa.']);
      var o = [
        { id: 'trueque_preparacion', label: 'Negociar en el trueque vecinal para conseguir ' + truequeNombre, cost: 2, goto: '__return__',
          check: { label: 'Persuasión (trueque de preparación)', npc: 'tomas', base: 44, threshold: 58,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 12, label: 'ayudaste en el bar' }, { flag: 'ayudasteColegio', value: 12, label: 'ayudaste en el colegio' }, { flag: 'familiaRefugio', value: 12, label: 'acogiste a la familia del colegio' }, { flag: 'patrullaVecinos', value: 10, label: 'mediaste con la patrulla' }, { item: 'comida', value: 10, label: 'ofreces comida en el trueque' }, { flag: 'puertaCerrada', value: -8, label: 'cerraste la verja a la familia' }, { flag: 'familiaRechazada', value: -8, label: 'la familia quedó fuera del refugio' }],
            successGoto: '__return__', failGoto: '__return__',
            successEffects: truequeEfectos,
            failEffects: [['flag', 'truequePreparacion'], ['trust', 'tomas', -6], ['fear', 8],
              ['log', 'narr', 'La escasez gana la discusión, porque cada caja tiene ya un nombre escrito y nadie quiere ser el vecino que dejó a otro sin salida. Tomás te apunta en su libreta con gesto de disculpa y te dice que vuelvas ayudando en los refugios, porque aquí los favores todavía abren más puertas que los gritos.']] } },
      ];
      if (know(s, 'fragmento', 2)) o.push({ id: 'revisar_fragmento_preparacion', label: 'Ir a revisar la ruta de la zona acordonada y el equipo', cost: 2, goto: 'crater',
        requiresKnowledge: { fragmento: 2 },
        effects: [['trust', 'hector', 10], ['trust', 'noa', 8], ['fear', -4], ['place', 'crater']]
          .concat(know(s, 'fragmento', 3) && equipoFragmento(s) && !s.cure.laboratorio ? [['cure', 'laboratorio'], ['prepared', 'equipoFragmento', true]] : [])
          .concat([['log', 'narr', 'Revisáis la ruta del arroyo, el círculo de muertos y el equipo con la calma de quien ya no puede permitirse improvisar entre la ceniza. Al volver, nadie ha prometido nada y el punto exacto sigue escondido, pero ya sabéis, con una claridad que duele, qué falta antes de bajar en serio.']]) });
      if (know(s, 'cerco', 2)) o.push({ id: 'negociar_militares_preparacion', label: 'Hablar con la patrulla militar antes de que las vallas se cierren', cost: 1, goto: '__return__',
        requiresKnowledge: { cerco: 2 },
        blockedWhen: function (st) {
          if (st.flags.oficialTeDebe) return 'El oficial ya te debe una mirada a otro lado, y volver a pedirle favores solo serviría para que te memorice la cara.';
          if (rutaCerradaAun(st, 'militares')) return 'La patrulla de hoy no negocia y el oficial que podría hacerlo tarda en aparecer; insistir solo gastaría tu nombre en la valla.';
          return null;
        },
        check: { label: 'Persuasión (patrulla militar)', base: 38, threshold: 62,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'conocesCerco', value: 14, label: 'conoces los turnos de las vallas' }, { item: 'datos', value: 14, label: 'la libreta de Noa sobre aquello del bosque' }, { flag: 'familiaRefugio', value: 10, label: 'la familia te contó el cambio de turno' }, { flag: 'patrullaVecinos', value: 12, label: 'ya mediaste con una patrulla' }],
          successGoto: '__return__', failGoto: '__return__',
          successEffects: [['flag', 'oficialTeDebe'], ['flag', 'negociacionPreparacion'], ['know', 'militares', 2], ['prepared', 'tratoMilitares', true], ['clue', 'las vallas se cerrarán del todo al amanecer del día 7 y alguien mirará a otro lado una vez'], ['fear', -6],
            ['log', 'narr', 'El cabo escucha sin quitarse las gafas de sol, mira hacia el brillo del bosque y baja la voz hasta convertirla en un hilo: «Al amanecer del día 7 esto se cierra, pero si traes algo que valga la pena yo miro a otro lado una vez, solo una». No es una puerta, pero es una grieta en la alambrada.']],
          failEffects: [['flag', 'negociacionPreparacion'], ['know', 'militares', 1], ['fear', 10], ['clock', 'cerco', 1],
            ['log', 'narr', 'La patrulla repite las órdenes por el altavoz y los vecinos se apartan con las cajas contra el pecho, mientras las vallas parecen crecer un palmo más entre focos y alambradas. Los militares no negocian hoy, así que tu salida tendrá que pasar por aquello del bosque, por el tejado o por una grieta que encuentres tú.']] } });
      o.push({ id: 'organizar_vecinos_preparacion', label: 'Organizar a los vecinos y levantar barricadas para la cuenta atrás', cost: 2, goto: '__return__',
        effects: [['flag', 'vecinosPreparados'], ['know', 'refugio', 2], ['prepared', 'refugioVecinos', true], ['trust', 'marta', 12], ['trust', 'tomas', 12], ['trust', 'lucia', 8], ['fear', -10], ['stat', 'ayudaste', 'la preparación de los vecinos'],
          ['item', s.items.includes('tablones') ? 'comida' : 'tablones'],
          ['log', 'narr', 'Levantáis barricadas en los cruces, repartís turnos de guardia y dejáis rutas marcadas con tiza para quien tenga que correr cuando la horda se mueva. Al caer la tarde, el barrio sigue cercado y hambriento, pero ya no parece una trampa: parece una barricada con gente dentro que ha decidido ayudarse.']] });
      return cap5(o);
    },
  };
  SCENES.beat_cuenta = {
    title: 'Pero… la cuenta atrás', place: 'calle',
    art: art('peligro', ['zombi1', 'zombi2'], 'zombi2', '¡GRRR! ¡GRRR!', null),
    text: function (s) {
      var planes = [];
      if (know(s, 'fragmento', 2)) planes.push('aquello del bosque');
      if (know(s, 'helicoptero', 2)) planes.push('el aparato del tejado');
      if (know(s, 'cerco', 2)) planes.push('las vallas');
      return 'Durante el día 6, la horda deriva hacia el bosque siguiendo aquel ritmo y el ejército refuerza las vallas para cerrarlas al amanecer de mañana. Marta lo dice en la puerta del bar, con la cuchara en la mano como una batuta y la sopa humeando a su espalda: «Hoy se decide todo, porque mañana solo se cobra». ' +
        (planes.length ? 'Lo que te falte para ' + planes.join(', ') + ' tendrás que conseguirlo hoy, o no lo conseguirás nunca, y varias puertas que hoy se abren mañana estarán vacías.' : 'Todavía no tienes un plan que nombrar, y esa es la peor noticia del día, porque mañana las vallas se cerrarán igual aunque tú no hayas elegido salida.');
    },
    options: function (s) {
      var o = [];
      if (know(s, 'fragmento', 2)) o.push({ id: 'preparar_final', label: 'Prepararte para ir hoy a la zona acordonada', cost: 2, goto: 'crater', effects: [['place', 'crater']] });
      if (know(s, 'helicoptero', 2)) o.push({ id: 'preparar_heli', label: 'Preparar el aparato en el tejado', cost: 2, goto: 'tejado', effects: [['place', 'tejado']] });
      if (know(s, 'cerco', 2)) o.push({ id: 'preparar_cerco', label: 'Estudiar las vallas antes de que se cierren', cost: 2, goto: 'cerco', effects: [['place', 'cerco']] });
      o.push({ id: 'buscar_falta', label: 'Buscar lo que te falta, sin parar', cost: 1, goto: '__return__', effects: [['fear', 6], ['clock', 'horda', 2]] });
      o.push({ id: 'despedirse', label: 'Despedirte de quien quede', cost: 1, goto: '__return__',
        effects: [['fear', -10], ['trust', 'marta', 10], ['trust', 'lucia', 10], ['know', 'refugio', 1],
          ['log', 'narr', 'Te despides con abrazos apresurados y promesas que quizá caduquen al amanecer, mientras Marta reparte sopa y Lucía finge no llorar. Durante un momento, la ciudad cercada vuelve a parecer un barrio y no una trampa.']] });
      return cap5(o);
    },
  };

  // ================= RESOLUCIÓN DEL FINAL PRINCIPAL =================
  SCENES.sintesis = {
    title: 'Encerrar aquello', place: 'crater',
    art: art('peligro', ['zombi1', 'zombi2'], 'meteorito', '¡PUM PUM PUM! ¡GRRR!', '¡No dejes que lleguen al recipiente!'),
    text: function (s) {
      var quien = personaFragmento(s) === 'noa'
        ? 'Noa lee la frecuencia en voz alta, con el gorro amarillo bien calado y la libreta temblándole entre las manos'
        : 'Héctor sigue los datos de Noa paso a paso, con el mapa sujeto bajo una piedra y la barba llena de ceniza';
      return quien + ' mientras tú, con la protección gruesa fría y pesada, levantas aquello tibio de entre la ceniza y lo encierras en el recipiente metálico. El ritmo acelera con furia. El brillo violeta tiñe la ceniza, el metal te vibra en las manos y la procesión de muertos rompe el círculo gimiendo: vienen a por lo suyo, y entre ellos y el recipiente solo estás tú.' +
        (intentos(s, 'fragmento') ? ' La ceniza removida del intento anterior sigue ahí, marcando dónde ya fallaste una vez.' : '');
    },
    options: function (s) {
      var ultimo = s.day >= 7;
      var o = [
        combatOpt('defender_crater', 'Defender el recipiente mientras se apaga aquel ritmo', 1, {
          enemy: 'La horda baja a la ceniza gimiendo a por lo suyo', pulses: 10, noisePlace: 'crater', noise: 4,
          actions: acts(s, true), winGoto: 'final', partialGoto: ultimo ? 'final' : 'bosque', loseGoto: ultimo ? 'final' : 'bosque',
          winEffects: [['cure', 'sintetizada'], ['item', 'fragmento'], ['fear', -10], ['attempt', 'fragmento'],
            ['finish', { id: 'fragmento_neutralizado', title: 'Aquello, encerrado', cause: 'Encerraste aquello en el recipiente y su ritmo se apagó contra el metal, primero furioso, luego cada vez más lento, hasta que solo quedó tu respiración. Entre los pinos, la horda perdió el norte: los muertos se detuvieron, giraron las cabezas hacia ninguna parte y empezaron a dispersarse como una procesión sin santo. La ciudad cercada, por fin, tuvo una salida.' }]],
          partialEffects: ultimo
            ? [['health', -12], ['fear', 10], ['attempt', 'fragmento'], ['flag', 'contenedorDanado'],
              ['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Al amanecer del día 7 el recipiente quedó abollado y aquel ritmo siguió latiendo a medias entre la ceniza, así que saliste del bosque con las manos vacías y la horda aprendiendo otra vez tu olor; un parcial no era un final, y ya no quedaba mañana para repararlo.' }]]
            : [['health', -12], ['fear', 10], ['attempt', 'fragmento'], ['flag', 'contenedorDanado'], ['cure', 'laboratorio', false], ['prepared', 'equipoFragmento', false], ['place', 'bosque'],
              ['log', 'danger', 'Aquel ritmo se debilita durante un instante, pero la horda abolla el recipiente y te obliga a salir entre gemidos y ceniza levantada. Habrá que reparar el recipiente y volver a bajar con todo en su sitio, si todavía queda luz y si las piernas te obedecen.']],
          loseEffects: ultimo
            ? [['health', -22, 'La horda llegó al recipiente antes de que aquel ritmo se apagara y te apartó a golpes.'], ['fear', 18], ['attempt', 'fragmento'],
              ['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'La horda llegó al recipiente al amanecer del día 7 antes de que aquel ritmo se apagara, y las vallas se cerraron sobre la ciudad con el brillo violeta todavía llamando a los muertos.' }]]
            : [['health', -22, 'La horda llegó al recipiente antes de que aquel ritmo se apagara y te apartó a golpes.'], ['fear', 18], ['attempt', 'fragmento'], ['flag', 'contenedorDanado'], ['cure', 'laboratorio', false], ['prepared', 'equipoFragmento', false], ['place', 'bosque'],
              ['log', 'danger', 'El intento se interrumpe entre gemidos y ceniza levantada y queda consumido, con el recipiente abollado junto a una piedra. Los datos siguen a salvo y la persona que sabe hacerlo también, si tú sigues vivo. Repara el equipo y no vuelvas hasta tenerlo todo: la ceniza no perdona dos veces la misma prisa.']],
        }),
      ];
      if (s.items.includes('bengalas')) o.push({ id: 'bengalas_sintesis', label: 'Lanzar bengalas lejos de la ceniza y ganar minutos', cost: 1, goto: 'sintesis',
        if: function (st) { return st.items.includes('bengalas') && !st.flags.bengalasSintesis; },
        effects: [['removeItem', 'bengalas'], ['flag', 'bengalasSintesis'], ['prepared', 'distraccionSintesis', true], ['fear', -8], ['noise', 'bosque', 3],
          ['log', 'mech', 'Las bengalas arden entre los pinos con una luz roja que tiñe el humo y parte de la horda deriva hacia ese falso amanecer, lejos del recipiente. Son minutos comprados con fuego, y huelen a pólvora y a esperanza.']] });
      if (s.items.includes('tablones')) o.push({ id: 'barricar_crater', label: 'Barricar el sendero con tablones', cost: 1, goto: 'sintesis',
        if: function (st) { return st.items.includes('tablones') && !st.flags.craterBarricado; },
        effects: [['removeItem', 'tablones'], ['flag', 'craterBarricado'], ['prepared', 'barricadaSintesis', true], ['fear', -8], ['noise', 'crater', 2],
          ['log', 'mech', 'Levantas una barricada de tablones en el sendero y la procesión de muertos tardará más en llegar a la ceniza, aunque el martilleo resuena entre los pinos y llama a todo lo que aún quede gimiendo en el bosque.']] });
      o.push({ id: 'asegurar_contenedor', label: 'Aguantar aquel ritmo y asegurar el recipiente', cost: 1, goto: 'sintesis',
        if: function (st) { return !st.flags.contenedorAsegurado; },
        effects: [['flag', 'contenedorAsegurado'], ['prepared', 'recipienteAsegurado', true], ['fear', -6],
          ['log', 'mech', 'Revisas los cierres del recipiente con las manos protegidas, tensas las correas hasta que el metal cruje y te convences de que aguantará aquello encerrado. Si tú aguantarás la horda, eso ya es otra historia.']] });
      o.push({ id: 'abortar_sintesis', label: 'Abortar y huir con los datos', cost: 1, goto: 'bosque',
        if: function (st) { return st.day < 7; },
        effects: [['fear', 8], ['place', 'bosque'], ['log', 'narr', 'Sales por el sendero del arroyo con la libreta apretada contra el pecho y el barro pegado a las botas. Aquello seguirá esperando entre la ceniza, pero la horda no esperará a que vuelvas.']] });
      o.push({ id: 'abortar_final', label: 'Abortar porque ya no queda mañana para aquello', cost: 0, goto: 'final',
        if: function (st) { return st.day >= 7; },
        effects: [['attempt', 'fragmento'], ['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Abortaste al amanecer del día 7 y saliste del bosque con la libreta contra el pecho, mientras aquel ritmo seguía llamando a los muertos a tu espalda y las vallas se cerraban sin ti.' }]] });
      return cap5(o);
    },
  };

  // ================= DESENLACE FORZADO / FINAL =================
  function salidasComunes(s) {
    // Vehículo, refugio y militares viven en escenas comunes; aquí solo se
    // ofrecen si hay preparación o conocimiento confirmado, con matices.
    var o = [];
    if (s.flags.vehiculoListo || (s.prepared && s.prepared.vehiculoListo) || know(s, 'vehiculo', 2)) o.push({ id: 'salida_vehiculo_final', cost: 0, goto: 'salida_mateo',
      label: (s.flags.vehiculoListo || (s.prepared && s.prepared.vehiculoListo)) ? 'Ir a la última ruta de Mateo, ya preparada' : 'Buscar a Mateo y su ruta, aunque no esté preparada',
      effects: [['log', 'narr', (s.flags.vehiculoListo || (s.prepared && s.prepared.vehiculoListo))
        ? 'La ruta de Mateo estaba preparada nombre a nombre, y eso, al amanecer, vale más que cualquier promesa improvisada.'
        : 'Conoces la ruta de Mateo solo de oídas, así que llegar a su cochera al amanecer será pedirle que improvise con la horda en la esquina.']] });
    if (s.flags.refugioProtegido || (s.prepared && s.prepared.refugioProtegido) || know(s, 'refugio', 2)) o.push({ id: 'defensa_refugio_final', cost: 0, goto: 'defensa_refugio',
      label: (s.flags.refugioProtegido || (s.prepared && s.prepared.refugioProtegido)) ? 'Defender el refugio protegido hasta que amanezca del todo' : 'Quedarte a defender el refugio que conoces, aunque falte preparación',
      effects: [['log', 'narr', (s.flags.refugioProtegido || (s.prepared && s.prepared.refugioProtegido))
        ? 'El refugio tenía barricadas, turnos y nombres apuntados, y defenderlo no es rendirse: es elegir a quién no dejas atrás.'
        : 'Conoces el refugio y a su gente, pero no lo dejaste protegido, así que la defensa empezará con lo que haya y con quien quede.']] });
    if (s.flags.oficialTeDebe || know(s, 'militares', 2)) o.push({ id: 'trato_militares_final', cost: 0, goto: 'trato_militares',
      label: s.flags.oficialTeDebe ? 'Cobrar la mirada a otro lado que te deben' : 'Intentar un trato con los militares sin que te deban nada',
      effects: [['log', 'narr', s.flags.oficialTeDebe
        ? 'El oficial te debe una sola mirada a otro lado, y al amanecer esa deuda pesa más que la alambrada.'
        : 'No te deben nada, así que el trato, si existe, habrá que pagarlo allí mismo y a la vista de los focos.']] });
    return o;
  }
  function opcionCerco(s) {
    return { id: 'huir_cerco_final', label: know(s, 'cerco', 3) ? 'Intentar cruzar el cerco por el hueco de los turnos' : 'Intentar cruzar las vallas a la desesperada', cost: 0, goto: 'final',
      check: { label: 'Huida final (cerco)', base: 34, threshold: 62,
        bonuses: [{ flag: 'conocesCerco', value: 16, label: 'conoces los turnos' }, { flag: 'oficialTeDebe', value: 22, label: 'el oficial te debe una' }, { item: 'mapa', value: 12, label: 'el mapa de Héctor' }, { flag: 'familiaRefugio', value: 8, label: 'la familia te contó el cambio de turno' }, { tag: 'huida', value: 12, label: 'conoces el barrio y aún te quedan piernas para correr' }],
        successGoto: 'final', failGoto: 'final',
        successEffects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste las vallas sin apagar aquel ritmo del bosque, aprovechando el hueco que el miedo dejó en la alambrada. No miraste atrás hasta estar lejos. Cuando lo hiciste, la ciudad seguía ahí, parpadeando en violeta entre gemidos, y supiste que salir no era lo mismo que haberla salvado. Pero estabas fuera, y eso también cuenta.' }]],
        failEffects: [['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'Las vallas no se abrieron para ti, ni con ruegos ni con la horda empujando a tu espalda. Los focos te devolvieron a las calles cercadas, y el altavoz repitió que todo era por tu seguridad. Esta vez ni siquiera sonó a mentira: sonó a epitafio.' }]] } };
  }
  function opcionQuedarse(s) {
    return { id: 'quedarse_final', label: 'Quedarte con los tuyos tras la barricada', cost: 0, goto: 'final',
      effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Elegiste no dejar a nadie atrás y te quedaste con los tuyos tras la barricada, escuchando cómo las vallas se cerraban y cómo el bosque seguía llamando a los muertos. Marta sirvió sopa. Lucía contó vendas. Alguien, en la oscuridad, empezó a cantar bajito y nadie le mandó callar. No es el final que habrías elegido al principio; es el que elegiste al final, con el precio a la vista, y eso lo hace tuyo.' }]] };
  }
  SCENES.amanecer_final = {
    _comunesWrapped: true,
    title: 'Amanecer del día 7', place: 'calle',
    art: art('peligro', ['zombi1'], 'cerco', '¡ALTO! ¡GRRR!', null),
    text: function (s) {
      if (s.cure.sintetizada) return 'Amanece con aquel ritmo apagado. Las radios despiertan sin interferencias por primera vez en una semana, y el silencio que dejan no es vacío: es la ciudad volviendo a respirar. Las vallas tendrán que abrirse, o explicar por qué encerraron a un barrio entero con los muertos.';
      var partes = ['Amanece el día 7 y las vallas se cierran del todo con un chirrido de metal y órdenes gritadas por altavoz.'];
      if (listo(s)) partes.push('Tienes la cadena completa para encerrar aquello del bosque —comprensión, punto exacto, equipo y una persona viva que sabe hacerlo contigo— y solo unas horas robadas al ejército, así que bajar a la ceniza es una elección sencilla y terrible.');
      else if (know(s, 'fragmento', 1)) partes.push('Para aquello del bosque te faltó ' + faltaFragmento(s).join(', ') + ', y el brillo violeta sigue llamando a la horda entre los pinos.');
      if (heliListo(s)) partes.push('En el tejado del hospital, el aparato espera con el depósito lleno, la batería instalada, el piloto presente y la camilla preparada si hacía falta, así que es ahora o nunca, porque la horda ya ha empezado a subir.');
      else if (know(s, 'helicoptero', 1)) partes.push('Para el tejado te faltó ' + heliFalta(s).join(', ') + ', y el aparato seguirá siendo una promesa de metal sobre las vallas.');
      if (!listo(s) && !heliListo(s)) partes.push('Quedan las salidas que sí preparaste o llegaste a conocer, cruzar las vallas a la desesperada o quedarte con los tuyos tras la barricada. Ninguna es de consolación: cada una cobra su precio y cada una, a su manera, es una forma de terminar.');
      return partes.join(' ');
    },
    options: function (s) {
      var o = [];
      if (s.cure.sintetizada) {
        o.push({ id: 'entregar_amanecer', label: 'Entregar el recipiente y contar la historia entera', cost: 0, goto: 'final',
          effects: [['finish', { id: 'fragmento_neutralizado', title: 'Aquello, encerrado', cause: 'Apagaste aquel ritmo y entregaste el recipiente cerrado, para que la ciudad cercada tuviera una salida y las radios volvieran a sonar sin interferencias.' }]] });
        o.push({ id: 'alejar_fragmento', label: 'Alejar aquello de la ciudad tú mismo', cost: 0, goto: 'final',
          effects: [['finish', { id: 'fragmento_alejado', title: 'Aquello, alejado', cause: 'Te llevaste aquello lejos de la ciudad, encerrado en el recipiente y latiendo contra tu espalda a cada paso, hasta un lugar donde su ritmo ya no pudiera llamar a ningún muerto. Cuando por fin lo dejaste en el suelo, te alejaste sin mirar atrás, por si acaso el silencio también sabía tu nombre.' }]] });
        o.push(opcionQuedarse(s));
        return o;
      }
      if (listo(s)) o.push({ id: 'ultima_sintesis', label: 'Bajar a la ceniza para el último intento de encerrarlo', cost: 0, goto: 'sintesis',
        requiresKnowledge: { fragmento: 3 },
        effects: [['prepared', 'equipoFragmento', true], ['cure', 'laboratorio']] });
      if (heliListo(s)) o.push(combatOpt('despegue_final', 'Despegar del tejado al amanecer', 0, {
        enemy: 'Los zombis suben la escalera del tejado al amanecer, gimiendo contra la puerta', pulses: 10, noisePlace: 'tejado', noise: 4,
        actions: acts(s, true), winGoto: 'final', partialGoto: 'final', loseGoto: 'final',
        winEffects: [['attempt', 'helicoptero'], ['finish', { id: 'helicoptero', title: 'Huida por el tejado', cause: 'Despegasteis al amanecer, con las vallas cerrándose debajo y los focos militares barriendo las calles, mientras el bosque seguía brillando en violeta a vuestra espalda.' }]],
        partialEffects: [['health', -12], ['attempt', 'helicoptero'], ['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'El motor arrancó, pero la horda llegó a la puerta del tejado antes de ganar altura y el aparato tuvo que quedarse; un parcial al amanecer no regala la huida, y ya no quedaba mañana para reponer el intento.' }]],
        loseEffects: [['health', -22, 'La horda llegó al tejado antes del despegue, gimiendo por la escalera y arañando la puerta.'], ['attempt', 'helicoptero'],
          ['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'El aparato no llegó a despegar porque la horda alcanzó el tejado antes de que el motor respondiera, y las vallas se cerraron sobre la ciudad con vosotros dentro.' }]],
      }));
      var comunes = salidasComunes(s);
      var resto = comunes.concat([opcionCerco(s), opcionQuedarse(s)]);
      if (o.length + resto.length <= 5) return o.concat(resto);
      // Más salidas válidas que huecos: las principales primero y el resto
      // en su propia escena, sin esconder ninguna vía preparada.
      return o.concat([opcionCerco(s),
        { id: 'otras_salidas_final', label: 'Mirar las demás salidas que preparaste o conociste', cost: 0, goto: 'amanecer_salidas', effects: [] }]).slice(0, 5);
    },
  };
  SCENES.amanecer_salidas = {
    title: 'Amanecer del día 7 — las demás salidas', place: 'calle',
    art: art('peligro', ['zombi1'], 'cerco', '¡ALTO! ¡GRRR!', null),
    text: 'Las vallas se cierran entre focos y alambradas mientras la horda gime hacia el bosque. Aquí están las salidas que preparaste o llegaste a conocer, cada una con su matiz y su precio. Si una vía no aparece, no es un olvido del amanecer: es que nunca la preparaste ni llegaste a conocerla.',
    options: function (s) {
      return salidasComunes(s).concat([opcionCerco(s), opcionQuedarse(s),
        { id: 'volver_amanecer', label: 'Volver a mirar el amanecer entero', cost: 0, goto: 'amanecer_final', effects: [] }]).slice(0, 5);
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
  // Los beats de persona/plan solo ocurren si conoces a la persona o el
  // plan; ninguno regala verdad, localización ni equipo.
  var DIRECTOR = [
    { id: 'senal', kind: 'por_lo_tanto', once: true, scene: 'beat_senal',
      why: 'la tarde del primer día se llena de interferencias y el brillo violeta obliga a mirar hacia el bosque, aunque prefieras no perseguir la señal.',
      when: function (s) { return s.day === 0 && s.actionsLeft <= 7 && s.sceneId !== 'inicio'; } },
    { id: 'brote', kind: 'pero', once: true, scene: 'beat_brote',
      why: 'el brote se hace visible a plena luz y la primera mordida ocurre demasiado cerca como para seguir fingiendo normalidad.',
      when: function (s) { return s.day === 1; } },
    { id: 'cerco', kind: 'por_lo_tanto', once: true, scene: 'beat_cerco',
      why: 'el ejército cierra la ciudad con vallas, focos y altavoces, y el cerco convierte el barrio en una trampa.',
      when: function (s) { return s.day === 2; } },
    { id: 'convivencia', kind: 'por_lo_tanto', once: true, scene: 'beat_convivencia',
      why: 'los refugios aprenden a convivir entre sopa, turnos y normas, y una familia que golpea la verja obliga a decidir qué clase de barrio queréis seguir siendo.',
      when: function (s) { return s.day === 3; } },
    { id: 'crisis_noa', kind: 'pero', once: true, scene: 'beat_noa',
      why: 'Noa, a quien conoces y cuyo trabajo conoces, queda atrapada en el bosque entre la procesión de muertos, como te avisó que pasaría si entraba sola.',
      when: function (s) {
        return s.day >= 4 && vivo(s, 'noa') && conocido(s, 'noa') && know(s, 'fragmento', 2) &&
          s.companion !== 'noa' && !rutaCerradaAun(s, 'fragmento');
      } },
    { id: 'hector_busca', kind: 'por_lo_tanto', once: true, scene: 'beat_busca',
      why: 'Héctor te busca porque conoces el bosque o a él, y aquello seguirá llamando a la horda aunque tú decidas no mirar.',
      when: function (s) {
        return s.day >= 4 && vivo(s, 'hector') && (conocido(s, 'hector') || know(s, 'fragmento', 2)) &&
          !know(s, 'fragmento', 3);
      } },
    { id: 'preparacion', kind: 'por_lo_tanto', once: true, scene: 'beat_preparacion',
      why: 'la escasez convierte el barrio en un trueque de favores, rutas y equipo, y preparar hoy una vía de salida puede decidir el amanecer del día 7.',
      when: function (s) { return s.day === 5; } },
    { id: 'cuenta_atras', kind: 'pero', once: true, scene: 'beat_cuenta',
      why: 'la horda deriva hacia el bosque y las vallas se preparan para cerrarse, así que ya no queda tiempo para aplazar la decisión.',
      when: function (s) { return s.day === 6; } },
  ];

  E.registerOrigin({
    id: 'meteorito', name: 'Meteorito', accent: '#9b5cff',
    truthConcept: 'fragmento',
    startScene: 'inicio', startPlace: 'casa',
    npcs: NPCS, places: PLACES, items: ITEMS, scenes: SCENES, director: DIRECTOR,
    // Conceptos: el motor oculta los términos hasta revealAt. Lo que el
    // personaje no ha confirmado no se nombra como plan ni como pieza.
    concepts: {
      fragmento: { revealAt: 3, terms: [
        ['fragmento del meteorito', 'lo que cayó en el bosque'],
        ['fragmento', 'lo que cayó'],
        ['meteorito', 'destello'],
        ['pulso del fragmento', 'ritmo del bosque'],
        ['datos orbitales', 'cifras de Noa'],
        ['guantes de plomo', 'guantes gruesos'],
        ['contenedor hermético', 'recipiente con tapa'],
        ['neutralizar', 'encerrar'],
      ] },
      helicoptero: { revealAt: 2, terms: [
        ['helicóptero del hospital', 'aparato del tejado'],
        ['helicóptero sanitario', 'aparato sanitario'],
        ['helicóptero', 'aparato'],
        ['helipuerto', 'tejado cerrado'],
        ['piloto sanitario', 'herido de urgencias'],
      ] },
      cerco: { revealAt: 2, terms: [
        ['cerco militar', 'vallas de la rotonda'],
        ['cerco', 'control de salidas'],
        ['alambrada', 'vallas'],
      ] },
      vehiculo: { revealAt: 2, terms: [
        ['ruta de evacuación', 'camino que guarda Mateo'],
        ['última ruta', 'salida que prepara Mateo'],
        ['vehículo listo', 'vehículo preparado'],
      ] },
      refugio: { revealAt: 2, terms: [
        ['defensa del refugio', 'quedarse a defender la puerta'],
        ['refugio protegido', 'refugio preparado'],
      ] },
      militares: { revealAt: 2, terms: [
        ['trato con los militares', 'hablar con la patrulla'],
        ['oficial te debe', 'alguien de la valla te debe'],
        ['mirar a otro lado una vez', 'apartar la vista un momento'],
      ] },
    },
    // Hilo para el diario: [clave cure, etiqueta, concepto, nivel mínimo].
    thread: [
      ['verdad', 'Comprendes que lo que cayó llama a los muertos, y sabes cómo se encierra', 'fragmento', 3],
      ['muestra', 'Has localizado el punto exacto entre la ceniza', 'fragmento', 2],
      ['cuaderno', 'Tienes la libreta de Noa con la frecuencia y el riesgo', 'fragmento', 3],
      ['cientifica', 'Noa se ha comprometido a hacerlo contigo', 'fragmento', 3],
      ['alternativa', 'Héctor se ha comprometido a hacerlo contigo con los datos de Noa', 'fragmento', 3],
      ['laboratorio', 'El equipo para encerrarlo está preparado', 'fragmento', 3],
      ['sintetizada', 'Aquello ha quedado encerrado y su ritmo se ha apagado', 'fragmento', 3],
    ],
    routeIds: ['fragmento', 'helicoptero', 'cerco', 'vehiculo', 'refugio', 'militares'],
    routeAudit: { fragmento: faltaFragmento, helicoptero: heliFalta, cerco: faltaCerco },
    routes: [
      { id: 'fragmento', title: 'Lo que cayó en el bosque', concept: 'fragmento', level: 3,
        text: 'Encerrar aquello pide entenderlo —con Noa, o con Héctor y los datos obtenidos—, dar con el punto exacto entre la ceniza, llevar la protección gruesa y el recipiente que cierra, y bajar con una persona viva que sepa hacerlo y se quede cuando la horda gima.' },
      { id: 'helicoptero', title: 'El aparato del tejado', concept: 'helicoptero', level: 3,
        text: 'Huir por el tejado pide echar el combustible, instalar la batería y que un piloto vivo se comprometa a despegar; si pilota Darío, su hermana sube en camilla o no sube nadie.' },
      { id: 'cerco', title: 'Cruzar las vallas', concept: 'cerco', level: 2,
        text: 'Puedes intentar cruzar el cerco si conoces sus turnos, llevas el mapa de Héctor o alguien de la valla te debe una mirada a otro lado; sin preparación, será a la desesperada.' },
      { id: 'vehiculo', title: 'La salida de Mateo', concept: 'vehiculo', level: 2,
        text: 'Mateo guarda una ruta de evacuación y un vehículo que puede dejar listo; si preparaste su última ruta, al amanecer habrá nombres apuntados, y si solo la conoces de oídas, tocará improvisar.' },
      { id: 'refugio', title: 'Quedarse y defender', concept: 'refugio', level: 2,
        text: 'Puedes quedarte a defender el refugio que conoces; si lo dejaste protegido, habrá barricadas y turnos, y si no, la defensa empezará con lo que haya y con quien quede.' },
      { id: 'militares', title: 'Hablar con la patrulla', concept: 'militares', level: 2,
        text: 'Puedes intentar un trato con los militares; si el oficial te debe una mirada a otro lado, la deuda pesa, y si no te deben nada, el precio se pagará a la vista de los focos.' },
    ],
  });
})(typeof window !== 'undefined' ? window : globalThis);
