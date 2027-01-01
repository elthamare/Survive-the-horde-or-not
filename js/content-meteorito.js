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
    if (!s.flags.heliCombustible) f.push('combustible para llenar el depósito');
    if (!s.flags.heliBateria) f.push('una batería de arranque que despierte el motor');
    if (!s.flags.heliPiloto) f.push('alguien que se siente a los mandos y se atreva a despegar');
    return f;
  }

  var NPCS = {
    noa: { name: 'Noa, astrónoma aficionada', trust0: 42, look: 'lleva un gorro de lana amarillo y el telescopio colgado al hombro como si fuera un fusil', fear: 'que nadie la crea hasta que la horda ya esté llamando a la puerta', secret: 'calculó la trayectoria del bólido y avisó a Protección Civil, pero allí la trataron como a una exagerada' },
    hector: { name: 'Héctor, guarda forestal', trust0: 40, look: 'viste el uniforme verde de guarda, lleva el hacha al cinturón y se le ha encanecido la barba de tanto mirar el bosque', fear: 'que el bosque arda con gente atrapada entre los pinos', secret: 'tiene licencia de ultraligero y guarda garrafas de combustible en su caseta' },
    ivan: { name: 'Iván, cazador', trust0: 38, look: 'lleva la chaqueta de camuflaje abierta y la mano derecha vendada con un trapo que ya no parece limpio', fear: 'que lo echen del refugio en cuanto alguien descubra lo que le pasa en la mano', secret: 'tocó el fragmento durante la primera noche y se lo ha callado a todo el mundo' },
    lucia: { name: 'Lucía, la farmacéutica', trust0: 45, look: 'lleva las gafas siempre puestas, la bata abrochada hasta arriba y el pelo recogido para que nada le estorbe', fear: 'que la farmacia se quede sin medicinas que repartir cuando llegue alguien sangrando', secret: 'guarda antibióticos apartados para quien de verdad los necesite' },
    marta: { name: 'Marta, la del bar', trust0: 55, look: 'lleva el moño bien tirante, el delantal manchado de sopa y una voz de sargento que ordena sin gritar', fear: 'quedarse sola en el bar cuando el último cliente cierre la puerta por fuera', secret: 'el generador del bar aún conserva combustible, aunque ella lo raciona como si fuera oro' },
    tomas: { name: 'Tomás, tu vecino', trust0: 50, look: 'lleva un chaleco lleno de bolsillos y una linterna sujeta a la frente, listo para un apagón que ya ha llegado', fear: 'que le pase algo a su mujer mientras él está ayudando a todo el barrio', secret: 'guarda comida para un mes y una batería de coche que no enseña a nadie' },
    dario: { name: 'Darío, piloto sanitario', trust0: 36, look: 'lleva el mono de vuelo arrugado, la pierna vendada y las gafas de sol subidas a la frente', fear: 'despegar en el helicóptero y dejar a su hermana abandonada en el hospital', secret: 'su hermana está ingresada en una planta del hospital y no puede moverse por sí sola' },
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
    reloj: { name: 'Reloj de pulsera', desc: 'Su segundero marca la hora exacta con un tic-tac obstinado, y saber cuánto queda de luz deja de ser una adivinanza.' },
    linterna: { name: 'Linterna', desc: 'Su haz corta la oscuridad y te deja ver el suelo, aunque también anuncia tu presencia a cualquier muerto que ande cerca.' },
    comida: { name: 'Comida enlatada', desc: 'Una lata fría entre las manos calma el estómago, ordena un poco la cabeza y puede abrir una conversación o distraer a un zombi hambriento.' },
    sarten: { name: 'Sartén de hierro', desc: 'Es hierro macizo y pesa en la mano como una promesa seria; cuando golpea, suena a campana rota y todo el mundo se gira.' },
    pistola: { name: 'Pistola', desc: 'Sin balas no es más que un pisapapeles frío, pero con balas cada disparo retumba por el barrio y despierta a los muertos.' },
    balas: { name: 'Balas', desc: 'Sin estas balas, la pistola se queda en un pisapapeles con gatillo y mucha falsa confianza.' },
    tablones: { name: 'Tablones y clavos', desc: 'Con estos tablones y clavos puedes levantar una barricada ante una puerta y dormir sin escuchar cada arañazo como si fuera el último.' },
    vendas: { name: 'Vendas', desc: 'Sirven para tapar una herida que sangra y también para que un piloto herido se crea capaz de volver a volar.' },
    radio: { name: 'Radio a pilas', desc: 'Entre locución y locución se cuelan interferencias que respiran, y cerca del fragmento la radio parece gritar.' },
    antibioticos: { name: 'Antibióticos', desc: 'Pueden frenar una infección corriente de una herida sucia, aunque lo que hace el fragmento no tiene nada de corriente.' },
    guantes: { name: 'Guantes de plomo', desc: 'El plomo frío y pesado te permite agarrar el fragmento sin sentir su pulso contra la piel desnuda.' },
    contenedor: { name: 'Contenedor metálico hermético', desc: 'Dentro de este contenedor hermético puedes encerrar el fragmento y alejarlo de la ciudad, aunque pesa como una culpa bien cerrada.' },
    fragmento: { name: 'Fragmento del meteorito', desc: 'Brilla en violeta, está tibio al tacto y late con un pulso que no es tuyo, como si llamara a los muertos por su nombre.' },
    datos: { name: 'Datos orbitales de Noa', desc: 'Noa apuntó la trayectoria, la frecuencia del pulso y la manera de apagarlo, y esas páginas manchadas de café sostienen medio plan.' },
    combustible: { name: 'Garrafa de combustible', desc: 'La garrafa huele a gasolina y a salida de emergencia: puede alimentar el helicóptero o quemar lo que ya no deba seguir en pie.' },
    bateria: { name: 'Batería de arranque', desc: 'Es la batería que le falta al helicóptero del hospital para toser, despertar y recordar que nació para volar.' },
    bengalas: { name: 'Bengalas', desc: 'Arden con una luz roja y alegre que distrae a los zombis, señala tu posición al cerco y tiñe el humo de sangre.' },
    hacha: { name: 'Hacha de Héctor', desc: 'El filo de Héctor corta leña y puertas atrancadas, y también zanja conversaciones con zombis que ya no escuchan razones.' },
    prismaticos: { name: 'Prismáticos', desc: 'Con los prismáticos puedes mirar el cráter, el cerco y la horda desde lejos, antes de que el peligro te devuelva la mirada.' },
    mapa: { name: 'Mapa del bosque de Héctor', desc: 'Héctor marcó a lápiz los senderos del bosque, su caseta y el punto débil del cerco, con la letra apretada de quien conoce cada piedra.' },
  };

  var SCENES = {};

  // ================= INICIO / DÍA 0 =================
  SCENES.inicio = {
    title: 'Día 0 — Tu cocina', place: 'casa',
    art: art('descubrimiento', [], 'meteorito', '¡FSSSH… CRAC!', '…repetimos: fue un bólido sin importancia…'),
    text: 'Anoche el cielo se abrió durante un segundo y dejó caer un destello violeta, un trueno sin nube y el aullido simultáneo de todos los perros del barrio. Esta mañana, la radio de la cocina escupe interferencias entre locución y locución, como si algo respirara dentro del altavoz: «…un bólido sin importancia sobre el bosque. No se acerquen a la zona acordonada. Repetimos: sin importancia…». El café se te enfría entre las manos mientras, en el grupo del barrio, alguien escribe: «¿Habéis visto el brillo entre los árboles?». Nadie contesta al principio, y luego tres personas escriben a la vez, con la prisa de quien ha dormido mal y ha oído algo en la calle.',
    options: [
      { id: 'escuchar', label: 'Escuchar la radio hasta que digan algo de verdad', cost: 1, goto: 'calle',
        effects: [['clue', 'la radio cruje con interferencias cada vez que mencionan el destello violeta'], ['item', 'radio'], ['place', 'calle'],
          ['log', 'info', 'Cada vez que la locución repite «sin importancia», la radio cruje con un gemido eléctrico, como si algo respirara dentro y tratara de salir.']] },
      { id: 'ventana', label: 'Mirar por la ventana hacia el bosque que brilla a lo lejos', cost: 1, goto: 'calle',
        effects: [['clue', 'un brillo violeta parpadea entre los pinos con ritmo de corazón'], ['place', 'calle'],
          ['log', 'info', 'Entre los pinos parpadea un brillo violeta con un ritmo demasiado regular para ser un reflejo, y los pájaros abandonan el bosque en silencio, todos en la misma dirección: lejos de allí.']] },
      { id: 'preparar', label: 'Preparar la mochila antes de salir', cost: 1, goto: 'casa',
        effects: [['item', 'reloj'], ['item', 'linterna'], ['log', 'info', 'Guardas el reloj, la linterna y una botella de agua con las manías ordenadas de una persona normal, aunque ya no sabes cuánto durará esa normalidad.']] },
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
        'Tu casa todavía huele a café y a una normalidad que se resiste a marcharse, aunque la radio murmura locuciones entre interferencias que suenan a respiración contenida. Por la ventana, el bosque parece el de siempre, salvo por el helicóptero de la Guardia Civil que da vueltas sobre los pinos y por los pájaros, que hoy han desaparecido sin hacer ruido.',
        'La casa ya no parece un refugio, sino un sitio donde esperar a que algo decida por ti. Fuera suenan sirenas que se cortan a mitad de frase y en la puerta han aparecido unos arañazos que ayer no estaban, o que sí estaban y preferiste no ver.',
        'El cerco ha convertido tu casa en una isla rodeada de calles que ya no son tuyas. Solo queda lo que resiste en la despensa y el silencio espeso de unos vecinos que ya no ponen la tele ni discuten tras la pared.',
        'La casa ha aprendido a convivir con el cerco, porque en el rellano los vecinos comparten agua, cargadores y noticias a media voz, y alguien ha dejado una olla de sopa junto a tu puerta con una nota que solo dice que hoy toca comer caliente. Dentro, tus cosas siguen en su sitio, pero ya no parecen tuyas del todo, sino el equipaje de una persona que todavía no sabe cuándo tendrá que marcharse.',
        'La casa cruje durante la noche como si respirara con pulmones de madera, y cada ruido en la escalera se convierte en una pregunta que no quieres responder. Puedes reforzar la barricada, descansar un rato o salir a la calle, porque ya no queda mucho más que elegir.',
        'La casa se ha convertido en un taller de preparación, con la mochila abierta sobre la cama, las botas junto a la puerta y una lista de cosas imprescindibles pegada en la nevera. Revisas la barricada, cuentas lo que queda en la despensa y decides qué merece un hueco en la huida y qué se quedará aquí, guardando la forma de tu vida anterior.',
        'Es el último día que pasarás en esta casa, pase lo que pase cuando amanezca sobre el cerco. Las paredes guardan la forma de una vida que ya no vuelve, con sus olores y sus ruidos pequeños, y lo que hagas hoy decidirá cómo sales de aquí y con quién.',
      ]);
    },
    options: function (s) {
      var o = [];
      var r = registrar(s, 'casa', ['sarten', 'comida', 'vendas'], 'Registrar la cocina y los cajones');
      if (r) o.push(r);
      if (s.items.includes('comida')) o.push({ id: 'comer', label: 'Comer algo caliente, como una persona', cost: 1, goto: 'casa',
        effects: [['removeItem', 'comida'], ['tired', -18], ['fear', -8], ['log', 'info', 'Comes despacio, con el vapor subiéndote a la cara, y durante un rato el mundo casi parece normal, salvo por el gemido lejano que se cuela bajo la puerta.']] });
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
        'La calle finge normalidad con demasiado esfuerzo, entre persianas que se abren despacio y vecinos que hablan demasiado bajo. Tomás, tu vecino, riega unas plantas que ya están regadas mientras mira hacia el bosque, y una fila de ciervos cruza la rotonda en silencio como un desfile que llega tarde a algo terrible. Nadie les hace fotos, y eso, más que los ciervos, es lo que te pone la piel de gallina.',
        'La calle ya no finge normalidad: hay una maleta abierta en la acera, un coche con las puertas de par en par y, al fondo, alguien que camina como si le hubieran quitado las instrucciones del cuerpo. Esa figura avanza hacia el bosque con la cabeza baja, y no es la única, porque todos los muertos parecen caminar hacia el mismo brillo.',
        'La calle amanece cortada por barricadas de contenedores volcados, con un todoterreno militar vigilando a lo lejos y el zumbido constante de un helicóptero que nunca aterriza. El ejército ha dibujado un cerco alrededor de la ciudad y vosotros habéis quedado dentro del dibujo, con la horda y con el pulso violeta.',
        'La calle se ha llenado de corredores improvisados entre refugios, porque la gente lleva agua, mantas y recados de un portal a otro saludándose por el nombre, como si decirlo en voz alta impidiera que alguien desapareciera. Las patrullas de vecinos marcan con tiza las esquinas seguras y, cuando un gemido suena demasiado cerca, todas las conversaciones se apagan a la vez.',
        'La calle pertenece a quien la cruza rápido y sin hacer ruido, pegado a las fachadas y conteniendo la respiración. Los vivos se mueven en grupos pequeños y se miran demasiado tiempo, pero nadie saluda ya, y lo que queda en las tiendas o se defiende con uñas o se abandona a la horda.',
        'La calle huele a humo, a gasolina y a trueque desesperado, porque en las esquinas se cambian pilas por comida, vendas por combustible y rumores por promesas que nadie sabe si podrá cumplir. Los vecinos vigilan los cruces mientras una patrulla militar refuerza las vallas del cerco, y cada grupo mira al otro calculando cuánto le queda antes de tener que pedir ayuda.',
        'El humo sube en dos direcciones y la horda deriva hacia el bosque entre coches quemados, como si una voz sin boca la llamara desde el cráter. Hoy la calle no es un lugar donde estar, sino una cuenta atrás con aceras, cristales rotos y un hedor a carne muerta que se pega a la garganta.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 5 && !s.flags.patrullaVecinos) o.push({ id: 'patrulla_calle5', label: 'Mediar entre la patrulla de vecinos y los militares del cruce', cost: 1, goto: 'calle',
        check: { label: 'Persuasión (vecinos y militares)', base: 42, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 10, label: 'el refugio del bar te respalda' }, { flag: 'familiaRefugio', value: 10, label: 'acogiste a la familia del colegio' }, { flag: 'conocesCerco', value: 8, label: 'conoces los turnos del cerco' }],
          successGoto: 'calle', failGoto: 'calle',
          successEffects: [['flag', 'patrullaVecinos'], ['item', 'bengalas'], ['trust', 'marta', 8], ['fear', -6],
            ['log', 'narr', 'Consigues que los vecinos bajen los palos y que el cabo deje de apuntar con la linterna a las caras, y antes de marcharse te entrega unas bengalas con un gesto seco: «Para señalar, no para hacer el héroe». La calle respira, aunque nadie se fía de nadie todavía.']],
          failEffects: [['flag', 'patrullaVecinos'], ['fear', 10], ['clock', 'cerco', 1],
            ['log', 'narr', 'La discusión se calienta entre gritos de escasez y órdenes por altavoz, hasta que un gemido lejano obliga a todos a callar y a mirar hacia el bosque. Nadie ha ganado nada, pero los vecinos recuerdan quién intentó mediar y quién solo miró.']] } });
      if (s.day === 0 && !s.flags.hablasteTomas0) o.push({ id: 'tomas0', label: 'Preguntarle a Tomás qué ha oído', cost: 1, goto: 'calle',
        effects: [['met', 'tomas'], ['flag', 'hablasteTomas0'], ['clue', 'los animales huyen del bosque en silencio y todos en la misma dirección'],
          ['log', 'narr', 'Tomás baja la voz y te cuenta que anoche cayó algo en el bosque y que ya lo han acordonado: «Noa, la del telescopio, dice que lo vio venir desde hace una semana y que nadie le hizo caso, y ahora los animales huyen como si supieran más que nosotros».']] });
      if (s.day >= 1) o.push(combatOpt('calle_noche', 'Cruzar la calle entre los coches aunque algo se mueva ahí dentro', 1, {
        enemy: 'Un zombi se arrastra entre los coches con la mirada perdida hacia el bosque', pulses: 7, noisePlace: 'calle', noise: 2,
        actions: acts(s, false), winGoto: 'calle', partialGoto: 'calle', loseGoto: 'casa',
        winEffects: [['fear', -4], ['log', 'narr', 'Lo dejas atrás entre los coches y ni siquiera se gira a mirarte, porque sigue caminando hacia el brillo del bosque con ese gemido bajo que comparten todos los muertos.']],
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
        s.day === 0 ? '¿Tú también con lo del meteorito?' : 'No registres mis estanterías, que te veo.');
    },
    text: function (s) {
      if (!s.npcs.lucia.alive) return 'La farmacia está abierta de par en par y vacía de una forma que duele mirar. La persiana cuelga arrancada, las estanterías enseñan huecos como dientes caídos y, detrás del mostrador, la bata de Lucía sigue doblada con cuidado, como si fuera a volver en cualquier momento. Nadie va a volver.';
      return dia(s, [
        'La farmacia huele a alcohol, a cartón y a un cerrado que no debería estar cerrado a esta hora. La radio de Lucía escupe interferencias y ella la apaga de un manotazo antes de decirte: «Desde anoche no hay manera de escucharla, porque cada vez que hablan del bólido empieza a crujir como si algo respirara dentro». Ha bajado la persiana hasta la cintura y, al verte mirar las estanterías, añade: «Y no me registres la farmacia con la mirada, que te conozco».',
        'Lucía te mira a través del cristal con los ojos enrojecidos de quien no ha dormido y ha escuchado gemidos toda la noche. La persiana está a medio bajar y una silla atranca la puerta de atrás como una barricada pobre. «Los mordidos no paran de caminar hacia el bosque», te dice en voz baja. «Caminan como si alguien les llamara por su nombre desde el cráter».',
        'La farmacia se ha convertido en un puesto de socorro sin permiso, con vendas abiertas sobre el mostrador, bolsas de suero colgando de una percha y gente herida sentada en el suelo entre estanterías vacías. Lucía manda con voz baja y manos firmes, y apunta cada caja que sale en su libreta como si escribirlo pudiera hacerlo justo.',
        'La farmacia funciona hoy con una cola ordenada y una libreta de reparto, porque Lucía ha decidido que las medicinas se entregan por necesidad y no por quien grite más fuerte. «Tú esperas, tú entras y tú me enseñas esa herida sin hacer teatro», dice desde el mostrador, mientras el olor a alcohol y a sopa recalentada se mezcla con el murmullo de gente que ha aprendido a convivir esperando.',
        'Solo quedan unas pocas estanterías con algo útil y Lucía, que cuenta cajas con los labios apretados mientras la ciudad se lleva el resto. «Si vas a por el fragmento ese», te dice sin mirarte, «llévate los guantes de plomo de radiología del hospital y no lo toques con las manos desnudas, por lo que más quieras, que ya he visto lo que hace una mordida y no quiero ver lo que hace eso».',
        'La farmacia huele a cartón vacío y a decisiones difíciles, porque Lucía revisa las últimas cajas y separa lo que puede cambiarse por combustible, comida o una salida del barrio. «Hoy preparamos kits para quien tenga que moverse», te dice, «y quien quiera guardar algo solo para sí tendrá que mirarme a los ojos y explicármelo».',
        'Lucía ha preparado una mochila pequeña, su libreta de cajas y una foto que guarda boca abajo sobre el mostrador. «Hoy decido si me voy de la ciudad o si me quedo a terminar esto», te dice, y luego te mira por encima de las gafas: «Depende de lo que traigas tú y de si el fragmento deja de llamar a los muertos».',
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
            successEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', 20], ['stat', 'ayudaste', 'Lucía'],
              ['log', 'narr', 'Lucía deja de reírse a mitad de risa y se queda mirando la persiana, como si oyera algo al otro lado. «Iván, el cazador, vino esta mañana a por vendas», te cuenta. «Tenía la mano quemada, olía a tierra mojada y no quiso decir cómo se lo había hecho, pero venía del bosque, seguro».']],
            failEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', -5],
              ['log', 'narr', 'Lucía te mira por encima de las gafas y suelta: «Estás viendo series, cariño». Luego cierra la persiana un palmo más, aunque no del todo, porque una parte de ella ya ha empezado a creerte.']] } });
        if (!s.items.includes('antibioticos') && !s.flags.antibioticosDados) o.push({ id: 'pedir_antibioticos', label: 'Pedirle antibióticos y contarle la verdad', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (antibióticos)', npc: 'lucia', base: 40, threshold: 60,
            bonuses: [{ flag: 'avisasteLucia', value: 20, label: 'la avisaste el día 0' }, { tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'medicina', value: 10, label: 'sabes de qué hablas' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['item', 'antibioticos'], ['flag', 'antibioticosDados'], ['trust', 'lucia', 8],
              ['log', 'narr', 'Lucía te da la caja de antibióticos y baja la voz hasta convertirla en un susurro: «Noa, la astrónoma, tiene los datos de la caída y Héctor, el guarda, conoce el bosque como su propia casa; entre los dos, igual hay un plan que no acabe en mordida».'], ['cure', 'verdad']],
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
            successEffects: [['companion', 'lucia'], ['log', 'narr', 'Lucía se ajusta la bata, coge su libreta y te advierte antes de seguirte: «Vale, voy contigo, pero si hay que elegir entre tu plan y una persona herida, elijo a la persona; que conste».']],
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
    text: 'La puerta trasera cede con un crujido que suena a disparo en el silencio de la farmacia. Dentro huele a desinfectante, a cartón húmedo y a encierro, y cuando coges las medicinas de la estantería un cliente de ayer, sentado en el rincón con la mirada perdida y la piel gris, levanta la cabeza hacia el ruido. Lucía lo tenía escondido, o quizá se le escondió solo cuando empezó a gemir.',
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
        'El bar de Marta huele a café recién hecho, a lejía y a mañanas que todavía quieren parecer normales. En la tele, un tertuliano explica con una convicción sospechosa que el bólido fue «un fenómeno precioso y sin importancia», pero la imagen se llena de interferencias cada vez que enseñan el bosque. Marta te sirve sin preguntar y te guiña un ojo cansado: «¿Café o rumores? Hoy hay de los dos, y los rumores salen más caros».',
        'El bar se ha convertido en un refugio con las normas escritas a tiza en la pizarra del menú, donde Marta ha dejado claro que nadie entra mordido, que el agua se apunta y que quien necesite llorar lo haga en la cocina. Ella manda entre colchonetas y tazas, mientras el generador zumba en el patio y lo vigila como a un hijo enfermo.',
        'En el bar quedan doce personas, una nevera que zumba a ratos y el olor espeso de la sopa que Marta reparte junto con los turnos de guardia. «El ejército dice que esto es una cuarentena», comenta mientras sirve, «pero yo digo que nos han encerrado con lo que cayó del cielo y han tirado la llave fuera del cerco».',
        'El bar ha encontrado una rutina de convivencia entre colchonetas, turnos de guardia y sobremesas largas en las que la gente cuenta su vida anterior como quien enseña fotos. Marta reparte la sopa, regaña a quien se salta la cola y consigue que alguien se ría contando un chiste malo, aunque la risa se corte en cuanto un gemido roza la persiana.',
        'El bar huele a humanidad encerrada, a sopa recalentada y a ropa que no se ha secado del todo. Dos grupos discuten si el ejército vendrá a rescatarlos o a limpiar la ciudad, hasta que Marta golpea la barra con una cuchara y corta el pánico en seco: «Aquí se discute cenando, y el que quiera gritar que salga a la calle, que allí ya gritan otros».',
        'El bar se ha convertido en una despensa y en un cuartel de preparación, con sacos de comida contados, tablones apoyados junto a la puerta y el generador vigilado como un corazón que no puede fallar. Marta hace inventario con la cuchara en la mano y avisa a los vecinos de que mañana no habrá tiempo para improvisar, así que hoy cada uno debe saber qué lleva, a quién ayuda y por dónde piensa salir.',
        'Marta anuncia que es la última noche con el bar abierto y cuelga el cartel de cerrado al revés, para que se lea desde dentro entre las colchonetas. «Mañana cada uno irá a su final», dice, golpeando la olla con la cuchara, «pero hoy todavía hay sopa caliente y nadie cena solo».',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 5 && !s.flags.preparacionBar5) o.push({ id: 'preparacion_bar5', label: 'Hacer inventario y preparar el refugio con Marta', cost: 2, goto: 'bar',
        effects: [['flag', 'preparacionBar5'], ['trust', 'marta', 14], ['fear', -8], ['stat', 'ayudaste', 'la preparación del refugio del bar'],
          ['item', s.items.includes('tablones') ? 'comida' : 'tablones'],
          ['log', 'narr', 'Contáis comida, agua, tablones y combustible mientras Marta apunta cada cosa en la pizarra y asigna a cada vecino una tarea para cuando el cerco se cierre. «Esto no es rendirse», dice golpeando la olla con la cuchara, «esto es llegar vivos al amanecer con las manos ocupadas y la cabeza clara».']] });
      if (!s.flags.hablasteMarta) o.push({ id: 'marta_rumores', label: 'Pedirle a Marta los rumores de verdad', cost: 1, goto: 'bar',
        effects: [['met', 'marta'], ['flag', 'hablasteMarta'], ['clue', 'Iván entró en el bosque acordonado y volvió con la mano herida y un secreto'],
          ['log', 'narr', s.day === 0 ? 'Marta limpia un vaso que ya está limpio y baja la voz para contarte el rumor que corre por el bar: «Iván, el cazador, entró anoche en el bosque acordonado y hoy no ha venido a por el café, y eso no es normal, porque Iván no perdona un café ni con fiebre».' : 'Marta te enseña la pizarra de turnos, donde cada nombre parece una promesa frágil, y te dice: «Si buscas una salida, el helicóptero del hospital sigue en el tejado; le falta de todo menos ganas de irse de aquí».']] });
      if (s.day >= 1 && !s.items.includes('combustible') && !s.flags.heliCombustible && !s.flags.combustibleBar) o.push({ id: 'pedir_combustible_bar', label: 'Pedirle combustible del generador para el helicóptero', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (combustible de Marta)', npc: 'marta', base: 42, threshold: 60,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 16, label: 'ayudaste en el refugio' }, { item: 'comida', value: 8, label: 'le ofreces comida' }],
            successGoto: 'bar', failGoto: 'bar',
            successEffects: [['item', 'combustible'], ['flag', 'combustibleBar'], ['trust', 'marta', 8],
              ['log', 'narr', 'Marta te entrega una garrafa y te clava la mirada de sargento: «Una, ni una más, y si despegas pasa por encima del bar y saluda, que quiero ver con mis propios ojos que alguien sale de este cerco».']],
            failEffects: [['log', 'narr', 'Marta niega con la cuchara en la mano y te lo deja claro: «Sin generador no hay luz, y sin luz este refugio se cae a pedazos; ayúdame primero a sostenerlo y luego hablamos de tu helicóptero».']] } });
      if (s.day >= 1 && !s.flags.ayudasteBar) o.push({ id: 'ayudar_bar', label: 'Ayudar en el refugio con los turnos, el agua y la calma', cost: 2, goto: 'bar',
        effects: [['flag', 'ayudasteBar'], ['trust', 'marta', 18], ['stat', 'ayudaste', 'el refugio del bar'], ['tired', 8], ['fear', -8],
          ['log', 'narr', 'Pasas dos horas fregando, apuntando nombres y diciendo «tranquila» a gente que tiembla con la taza entre las manos. Marta lo apunta todo en su pizarra, también eso, como si llevar la cuenta pudiera impedir que el miedo se desordenara.']] });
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
        effects: [['tired', -10], ['fear', -6], ['log', 'info', 'La sopa caliente te quema un poco la lengua y los rumores corren a media voz entre las mesas, de modo que el bar, durante un rato, casi parece el de antes, salvo cuando alguien calla al oír un gemido en la calle.']] });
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
        'El bosque está demasiado callado, sin pájaros ni insectos, y solo se escucha el roce de tus botas mientras un brillo violeta parpadea entre los pinos con ritmo de corazón. Los animales han huido en silencio y han dejado huellas que van todas en la misma dirección, lejos del cráter. Junto al sendero, Noa, con su gorro de lana amarillo, monta el telescopio apuntando al suelo, que es una forma de decir que ya no mira al cielo, mientras Héctor, el guarda, discute con dos agentes junto a la cinta del acordonamiento.',
        'El acordonamiento cuelga roto entre los troncos y los agentes ya no están para fingir que controlan el bosque. El brillo entre los árboles late más fuerte, la radio cruje al ritmo del pulso si la llevas encima y, entre los pinos, se mueven siluetas de carne muerta que caminan hacia el cráter sin prisa y sin miedo, que es mucho peor.',
        'El bosque se ha convertido en una procesión lenta y terrible, porque los muertos derivan hacia el cráter siguiendo el pulso del fragmento y los vivos aprenden a apartarse sin hacer ruido. El aire huele a resina, a tierra quemada y a algo eléctrico que se pega a la lengua.',
        'El borde del bosque se ha convertido en un refugio improvisado, con mantas entre los troncos, una hoguera pequeña que nadie deja crecer y gente que comparte café mientras vigila el sendero del arroyo. Héctor conoce cada raíz y Noa mide el pulso desde una roca, pero incluso aquí, tan cerca del cráter, la convivencia tiene normas sencillas: nada de ruido, nada de luces y nadie se aleja solo entre los pinos.',
        'Cada vez hay más siluetas entre los pinos y todas miran en la misma dirección, con los brazos caídos y la carne muerta brillando bajo la luz violeta. El pulso se te nota en los dientes y Héctor murmura que el bosque «respira hacia el cráter», pero ya nadie se ríe de la frase.',
        'El bosque se prepara para lo que viene con marcas frescas en los troncos, senderos despejados a machetazos y una barricada de ramas en el camino del arroyo. La procesión de muertos deriva hacia el cráter entre gemidos bajos, y quien piense bajar hasta el fragmento tendrá que hacerlo con el equipo revisado, la ruta clara y alguien cubriéndole la espalda.',
        'Es el último día para entrar en el bosque con alguna esperanza, porque la horda se concentra alrededor del cráter como fieles alrededor de una hoguera que late. Lo que haya que hacer con el fragmento tendrá que hacerse hoy, entre gemidos y pinos partidos, o no se hará nunca.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 3 && !s.flags.senderoArroyo && s.npcs.hector.alive) o.push({ id: 'convivencia_bosque3', label: 'Compartir café en el borde del bosque y aprender el sendero del arroyo', cost: 2, goto: 'bosque',
        effects: [['flag', 'senderoArroyo'], ['trust', 'hector', 14], ['trust', 'noa', 8], ['fear', -8],
          ['clue', 'el sendero del arroyo baja al cráter sin cruzar la procesión de muertos'],
          ['log', 'narr', 'Hay café de termo entre mantas y raíces, y Noa marca el pulso en una servilleta mientras los demás miran los pinos en silencio. Antes de que te marches, Héctor te enseña el sendero del arroyo paso a paso y te advierte: «Por ahí se baja al cráter sin cruzar la procesión, pero se vuelve sin hacer ruido o no se vuelve».']] });
      if (s.npcs.noa.alive && !s.cure.cientifica && s.day <= 3) o.push({ id: 'hablar_noa', label: 'Hablar con Noa, la del gorro amarillo', cost: 1, goto: 'noa_escena', effects: [['met', 'noa']] });
      if (s.npcs.hector.alive && !s.flags.hablasteHector) o.push({ id: 'hablar_hector', label: 'Hablar con Héctor, el guarda forestal', cost: 1, goto: 'bosque',
        effects: [['met', 'hector'], ['flag', 'hablasteHector'], ['clue', 'el cráter está acordonado, pero Héctor conoce los senderos que nadie vigila'],
          ['log', 'narr', 'Héctor te enseña la cinta rota del acordonamiento y escupe al suelo antes de hablar: «Treinta años cuidando este bosque y viene una piedra del cielo a joderlo todo». Luego señala el sendero del arroyo y añade: «Si hay que entrar, se entra por ahí y con guantes, porque Iván entró a pelo y mira cómo volvió».']] });
      if (!s.flags.ivanResuelto && s.day <= 2) o.push({ id: 'buscar_ivan', label: 'Buscar a Iván, el cazador que entró anoche', cost: 1, goto: 'ivan_escena', effects: [['met', 'ivan']] });
      if (s.flags.ivanOculto && !s.flags.ivanResuelto && s.day >= 2) o.push({ id: 'ivan_crisis', label: 'Ir a la caseta porque Iván lleva horas sin contestar', cost: 1, goto: 'ivan_escena', effects: [] });
      if (s.day >= 1) o.push(combatOpt('pelea_bosque', 'Cruzar el sendero entre los pinos', 1, {
        enemy: 'Un zombi avanza entre los pinos siguiendo el pulso del fragmento', pulses: 8, noisePlace: 'bosque', noise: 2,
        actions: acts(s, false), winGoto: 'bosque', partialGoto: 'bosque', loseGoto: 'calle',
        winEffects: [['fear', -4]], partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'El zombi te alcanzó entre los pinos y te dejó el brazo ardiendo de dolor.'], ['fear', 16], ['place', 'calle']],
      }));
      o.push({ id: 'caseta_ir', label: 'Ir a la caseta de Héctor', cost: 1, goto: 'caseta_hector', effects: [] });
      o = o.concat(exits([['calle', 'la calle', 'Volver a la calle', 2], ['crater', 'el cráter']]));
      return cap5(o);
    },
  };

  SCENES.noa_escena = {
    title: 'Noa y el telescopio', place: 'bosque',
    art: art('npc', ['noa'], 'noa', null, 'Lo avisé y nadie hizo caso, así que ahora toca trabajar.'),
    text: function (s) {
      return 'Noa lleva el gorro de lana amarillo bien calado, tiene las ojeras de una semana sin dormir y habla con la rabia de quien avisó y no fue escuchada. «Calculé la trayectoria hace seis días», te dice, «y llamé a Protección Civil, a la radio y al ayuntamiento, pero me contestaron que era un bólido precioso». Después señala el brillo entre los pinos y baja la voz: «El fragmento emite un pulso y los muertos lo siguen como las polillas a la luz; tocarlo con las manos es otra historia, pregúntale a Iván, pero un pulso se puede apagar con mis datos, unos guantes de plomo y un contenedor hermético».' +
        (s.cure.cuaderno ? ' «Ya tienes mis datos», añade, «y ahora falta que alguien se atreva a bajar al cráter con ellos».' : ' «Yo pongo los datos y la cabeza», concluye, «y tú pones las manos y la barricada entre la horda y yo».');
    },
    options: function (s) {
      var o = [
        { id: 'comprometer_noa', label: 'Comprometerte a traer el equipo y cubrir a Noa', cost: 1, goto: 'bosque',
          check: { label: 'Persuasión (que Noa se comprometa)', npc: 'noa', base: 44, threshold: 58,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'percepcion', value: 10, label: 'viste el destello y la crees' }, { item: 'guantes', value: 14, label: 'ya traes guantes de plomo' }, { flag: 'ivanProtegido', value: 10, label: 'protegiste a Iván' }],
            successGoto: 'bosque', failGoto: 'bosque',
            successEffects: [['cure', 'cientifica'], ['cure', 'verdad'], ['cure', 'cuaderno'], ['item', 'datos'], ['trust', 'noa', 18], ['stat', 'promesas', 'cubrir a Noa mientras apaga el fragmento'],
              ['log', 'narr', 'Noa te pasa sus datos orbitales en una libreta manchada de café y te obliga a guardarla contra el pecho: «Si me pasa algo, Héctor puede hacerlo con esto y con su mapa; lo hará peor que yo, pero puede, porque nadie debe depender de una sola persona, ni siquiera de mí».']],
            failEffects: [['trust', 'noa', -5], ['log', 'narr', 'Noa se cruza de brazos bajo el gorro amarillo y te frena en seco: «No me fío de los héroes de un día; trae guantes de plomo y hablamos en serio». Todavía puede salir bien, pero cada hora que pasa la horda se acerca un poco más al cráter.']] } },
        { id: 'pedir_datos_noa', label: 'Pedirle solo los datos, sin comprometerla', cost: 1, goto: 'bosque',
          check: { label: 'Persuasión (datos de Noa)', npc: 'noa', base: 42, threshold: 56,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'comida', value: 8, label: 'le ofreces comida' }],
            successGoto: 'bosque', failGoto: 'bosque',
            successEffects: [['cure', 'cuaderno'], ['cure', 'verdad'], ['item', 'datos'], ['trust', 'noa', 10],
              ['log', 'narr', 'Noa te entrega la libreta con las páginas llenas de cifras y flechas y te dice: «Toma, ahí tienes la trayectoria, la frecuencia y cómo apagar el pulso; si lo haces sin mí, hazlo bien y no lo toques con las manos».']],
            failEffects: [['log', 'narr', 'Noa aparta la libreta antes de que puedas cogerla y niega con rabia contenida: «Mis datos sin mí son un mapa sin norte; vuelve cuando quieras hacer esto en serio y no como quien colecciona rumores».']] } },
      ];
      if (!s.companion && s.npcs.noa.trust >= 55) o.push({ id: 'noa_acompana', label: 'Pedirle que venga contigo', cost: 1, goto: 'bosque',
        check: { label: 'Persuasión (que Noa te acompañe)', npc: 'noa', base: 46, threshold: 60,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ivanProtegido', value: 10, label: 'protegiste a Iván' }],
          successGoto: 'bosque', failGoto: 'bosque',
          successEffects: [['companion', 'noa'], ['log', 'narr', 'Noa se cuelga el telescopio al hombro como si fuera un fusil y acepta sin sonreír: «Vale, voy contigo, pero el gorro no me lo quito ni para morir».']],
          failEffects: [['log', 'narr', 'Noa mira el brillo entre los pinos y se queda junto al telescopio: «Mi sitio es este sendero, midiendo el pulso hasta que sepamos cómo apagarlo; todavía no puedo irme».']] } });
      o.push({ id: 'dejar_noa', label: 'Alejarte porque esto te queda demasiado grande', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 5],
          ['log', 'narr', 'El gorro amarillo de Noa se queda entre los pinos como una bandera pequeña y terca, mientras la piedra sigue latiendo en el cráter y llamando a los muertos sin que nadie la escuche.']] });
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
      if (s.flags.ivanOculto && s.day >= 2 && !s.flags.ivanResuelto) return 'La caseta huele a fiebre, a sudor agrio y a encierro, y el aire parece demasiado espeso para respirar. Iván está sentado contra la pared, con la mano vendada negra hasta el codo y los ojos incapaces de enfocarte, y susurra «no me echéis» antes de hacer un sonido que ya no es una palabra. A lo lejos, el pulso del fragmento late al ritmo de su respiración y marca el contagio como un reloj.';
      return 'Iván está sentado en un tocón, con la chaqueta de camuflaje abierta y la mano derecha envuelta en un trapo que supura luz violeta por los bordes. «Entré anoche, antes de que pusieran el cordón», te confiesa, «y era precioso, ¿sabes?, tibio como un animal dormido, así que lo toqué un segundo». Se ríe sin ganas y se mira la mano vendada: «Un segundo, y ahora oigo un pulso dentro de la cabeza y los perros me ladran como a un extraño; no se lo digas a nadie, porque en el refugio me echarían a la calle».';
    },
    options: function (s) {
      if (s.flags.ivanOculto && s.day >= 2 && !s.flags.ivanResuelto) {
        return [
          { id: 'despedir_ivan', label: 'Quedarte con él hasta el final y encerrarlo bien', cost: 2, goto: 'bosque',
            effects: [['flag', 'ivanResuelto'], ['npcInfected', 'ivan', true], ['stat', 'ayudaste', 'Iván a no morir solo'], ['fear', 12], ['cure', 'verdad'],
              ['log', 'narr', 'Te quedas junto a Iván hablándole de caza, de su perro y de los senderos que conocía de memoria, hasta que su voz se apaga y solo queda el gemido que ya no es suyo. Antes de irse te dijo dónde está exactamente el fragmento, junto al pino partido del cráter, y después cierras la caseta con tablones y con respeto, como quien levanta una barricada contra el duelo.'], ['cure', 'muestra']] },
          combatOpt('pelea_ivan', 'Defenderte cuando se levanta', 1, {
            enemy: 'Iván se levanta de la pared, pero ya no es Iván', pulses: 8, noisePlace: 'bosque', noise: 3,
            actions: acts(s, false), winGoto: 'bosque', partialGoto: 'bosque', loseGoto: 'calle',
            winEffects: [['flag', 'ivanResuelto'], ['fear', 14], ['log', 'narr', 'Iván era un cazador que conocía cada huella del bosque, y ahora solo queda un silencio pesado entre los pinos y el olor agrio de la caseta cerrada.']],
            partialEffects: [['flag', 'ivanResuelto'], ['health', -10], ['fear', 16]],
            loseEffects: [['health', -20, 'Iván, ya convertido, te alcanzó dentro de la caseta antes de que pudieras cerrar la puerta.'], ['fear', 18], ['place', 'calle']],
          }),
          { id: 'huir_ivan', label: 'Salir y cerrar la puerta tras de ti', cost: 1, goto: 'bosque',
            effects: [['flag', 'ivanResuelto'], ['flag', 'dejasteIvan'], ['fear', 14],
              ['log', 'narr', 'La puerta de la caseta se cierra a tu espalda y, dentro, algo golpea una vez y otra vez contra la madera, hasta que el ritmo se confunde con el pulso lejano del fragmento.']] },
        ];
      }
      var o = [
        { id: 'proteger_ivan', label: 'Protegerlo escondiéndolo en la caseta y guardando su secreto', cost: 2, goto: 'bosque',
          effects: [['flag', 'ivanOculto'], ['flag', 'ivanProtegido'], ['trust', 'ivan', 25], ['trust', 'noa', 8], ['stat', 'ayudaste', 'Iván, ocultándolo'], ['cure', 'verdad'],
            ['log', 'narr', 'Iván te agarra la manga con la mano sana y te susurra, sudando de fiebre: «Gracias por no echarme a la calle; si me convierto, no me dejéis salir, ¿vale? Y escucha, el fragmento está en el centro del cráter, junto al pino partido, y se llega por el sendero del arroyo».'], ['cure', 'muestra']] },
        { id: 'llevar_ivan_farmacia', label: 'Llevarlo a la farmacia de Lucía, pese a todo', cost: 2, goto: 'farmacia',
          check: { label: 'Persuasión (que Iván acepte ir a la farmacia)', npc: 'ivan', base: 40, threshold: 58,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'medicina', value: 12, label: 'sabes curar esa mano' }],
            successGoto: 'farmacia', failGoto: 'bosque',
            successEffects: [['flag', 'ivanResuelto'], ['trust', 'ivan', 15], ['trust', 'lucia', 10], ['place', 'farmacia'], ['cure', 'verdad'],
              ['log', 'narr', 'Lucía le desenvuelve la mano a Iván, ve la piel negra y el brillo violeta bajo la carne, y no grita, que ya es mucho. «Esto no es una quemadura», dice con la voz rota. «Esto es una cuenta atrás, y huele a contagio».']],
            failEffects: [['trust', 'ivan', -10], ['log', 'narr', 'Iván retrocede con la mano vendada contra el pecho y grita, presa del pánico: «¡Ni hablar, que me encierran o me echan a la horda!» Después se pierde entre los pinos, agarrándose la mano como si pudiera sujetar también lo que le crece dentro.']] } },
        { id: 'delatar_ivan', label: 'Contarlo en el refugio porque es un peligro para todos', cost: 1, goto: 'colegio',
          effects: [['flag', 'ivanResuelto'], ['flag', 'delatasteIvan'], ['trust', 'ivan', -30], ['place', 'colegio'], ['fear', 6],
            ['log', 'narr', 'En el colegio se hace un silencio feo, de esos que huelen a miedo y a sopa fría. Alguien dice «hay que echarlo» y nadie se atreve a decir lo contrario, así que Iván desaparece del bosque esa noche y deja solo huellas torcidas entre los pinos.']] },
        { id: 'dejar_ivan', label: 'Dejarlo a su suerte y seguir tu camino', cost: 1, goto: 'bosque',
          effects: [['fear', 6], ['log', 'narr', 'Iván se queda sentado en el tocón, con la mirada perdida y la mano vendada latiéndole contra la rodilla, escuchando un pulso que de momento solo oye él.']] },
      ];
      return o;
    },
  };

  // ---- Propiedad social: la caseta de Héctor ----
  SCENES.caseta_hector = {
    title: 'Caseta de Héctor', place: 'bosque',
    art: function (s) { return art('npc', ['hector'], 'hector', '¡TOC TOC!', s.npcs.hector.trust >= 60 ? 'Pasa. Cierra, que entra el bosque.' : '¿Quién anda ahí? ¡Identifícate!'); },
    text: function (s) {
      if (!s.npcs.hector.alive) return 'La caseta de Héctor está abierta y vacía, con olor a resina fría y a café abandonado en el termo. Su uniforme verde cuelga de un clavo y el hacha sigue junto a la puerta, como esperando una mano que ya no vuelve, mientras en la pared el mapa del bosque enseña el cráter marcado en rojo.';
      return 'La caseta huele a resina, a café de termo y a un orden terco que se niega a rendirse. Héctor abre una rendija con la cadena puesta y el hacha en la otra mano, sin amenazar todavía, solo por costumbre de guarda viejo. Dentro se ven garrafas, herramientas alineadas y un mapa del bosque clavado en la pared, y él te advierte antes de dejarte hablar: «Habla, y no registres mis estanterías con la mirada, que eso también se nota».';
    },
    options: function (s) {
      var o = [];
      if (!s.npcs.hector.alive) {
        var r = registrar(s, 'bosque', ['combustible', 'hacha', null], 'Registrar la caseta vacía');
        // La caseta comparte lugar con el bosque; el registro vuelve a la caseta.
        if (r) { r.goto = 'caseta_hector'; o.push(r); }
        o.push({ id: 'mapa_caseta', label: 'Coger el mapa del bosque de la pared', cost: 1, goto: 'caseta_hector',
          if: function (st) { return !st.items.includes('mapa'); },
          effects: [['item', 'mapa'], ['cure', 'alternativa'], ['log', 'mech', 'Al desplegar el mapa de Héctor descubres que marcó a lápiz el sendero que baja al cráter y también el punto débil del cerco, como si hubiera previsto que algún día habría que entrar o salir sin pedir permiso.']] });
        o.push({ id: 'descansar_caseta', label: 'Descansar un rato en la caseta', cost: 2, goto: 'caseta_hector',
          effects: [['tired', -25], ['fear', -6]] });
        o.push({ id: 'salir_caseta_muerta', label: 'Volver al bosque', cost: 1, goto: 'bosque', effects: [] });
        return cap5(o);
      }
      // Con el dueño dentro NO hay opción de registrar: pedir, negociar, forzar.
      o.push({ id: 'pedir_hector', label: 'Pedirle ayuda con los senderos, el equipo y el cráter', cost: 1, goto: 'caseta_hector',
        check: { label: 'Persuasión (que Héctor ayude)', npc: 'hector', base: 42, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'hablasteHector', value: 10, label: 'hablasteis en el sendero' }, { item: 'datos', value: 14, label: 'traes los datos de Noa' }, { flag: 'ivanProtegido', value: 8, label: 'protegiste a Iván' }],
          successGoto: 'caseta_hector', failGoto: 'caseta_hector',
          successEffects: [['met', 'hector'], ['cure', 'alternativa'], ['cure', 'verdad'], ['item', 'mapa'], ['item', 'prismaticos'], ['trust', 'hector', 16], ['stat', 'ayudaste', 'Héctor a defender su bosque'],
            ['log', 'narr', 'Héctor despliega su mapa sobre la mesa, pone el dedo sobre el cráter y acepta con voz de guarda viejo: «Vale, con los datos de Noa, mi mapa y equipo de verdad apagamos esa piedra o la alejamos de mi bosque, y si Noa cae, lo hago yo contigo; que conste».']],
          failEffects: [['met', 'hector'], ['trust', 'hector', -4], ['log', 'narr', 'Héctor cierra la puerta un palmo y niega sin apartar la mano del hacha: «Sin los datos de Noa no entro en ese cráter ni loco, porque no pienso tocar esa piedra a ciegas; tráeme su plan y hablamos».']] } });
      if (!s.items.includes('combustible') && !s.flags.heliCombustible) o.push({ id: 'negociar_combustible', label: 'Negociar una garrafa de combustible', cost: 1, goto: 'caseta_hector',
        check: { label: 'Persuasión (combustible de Héctor)', npc: 'hector', base: 40, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'comida', value: 10, label: 'le ofreces comida' }, { flag: 'ayudasteBar', value: 6, label: 'el barrio habla bien de ti' }],
          successGoto: 'caseta_hector', failGoto: 'caseta_hector',
          successEffects: [['item', 'combustible'], ['trust', 'hector', 8], ['log', 'narr', 'Héctor te entrega una garrafa que huele a gasolina y a resina y te advierte: «Una, y si despegas en ese helicóptero no me dejes el bosque ardiendo a tu espalda».']],
          failEffects: [['log', 'narr', 'Héctor pone la mano sobre la garrafa y niega despacio: «Ese combustible es para la motosierra y para el generador; sin él, la caseta y medio bosque se quedan a oscuras».']] } });
      if (!s.companion && s.npcs.hector.trust >= 58 && s.day >= 1) o.push({ id: 'hector_acompana', label: 'Pedirle que venga contigo', cost: 1, goto: 'caseta_hector',
        check: { label: 'Persuasión (que Héctor te acompañe)', npc: 'hector', base: 46, threshold: 60,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ivanProtegido', value: 10, label: 'protegiste a Iván' }],
          successGoto: 'caseta_hector', failGoto: 'caseta_hector',
          successEffects: [['companion', 'hector'], ['item', 'hacha'], ['log', 'narr', 'Héctor se cuelga el hacha al cinturón, cierra la caseta y echa a andar contigo: «Vamos, y si al final hay que volar, yo tengo licencia de ultraligero; no es lo mismo que un helicóptero, pero es algo más que quedarnos mirando el cerco».']],
          failEffects: [['log', 'narr', 'Héctor mira los pinos, escucha un gemido lejano y responde sin moverse: «Mi sitio es este bosque, todavía, porque alguien tiene que vigilar que la horda no lo convierta en su casa».']] } });
      o.push({ id: 'forzar_caseta', label: 'Forzar la caseta cuando Héctor no mire, aunque te oiga', cost: 2, goto: 'caseta_hector',
        effects: [['noise', 'bosque', 4], ['trust', 'hector', -35], ['stat', 'robaste', 'la caseta de Héctor'], ['flag', 'forzasteCaseta'], ['item', 'combustible'], ['fear', 6],
          ['log', 'danger', 'La cerradura cede con un crujido seco y Héctor te recibe con el hacha en alto, sin bajarla ni un centímetro. «Sal de mi caseta», te ordena, y tú te llevas una garrafa de combustible y su enemistad, que pesa mucho más que el metal.']] });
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
        'El cráter es un cuenco de tierra quemada entre pinos partidos, acordonado con cinta y vigilado por dos agentes que fingen no tener miedo. En el centro, junto a un pino partido en dos, algo violeta late bajo la ceniza con ritmo de corazón dormido y tiñe el humo de un color imposible. La radio cruje al compás del pulso, y los agentes también crujen por dentro, aunque disimulan peor.',
        'El cordón está roto, la cinta se arrastra por la ceniza y los agentes se han ido dejando huellas que no vuelven. El fragmento late a la vista, violeta y tibio, mientras las siluetas de los muertos derivan hacia él y se detienen a unos metros, como fieles que todavía no se atreven a tocar el altar.',
        'El cráter huele a ozono, a tierra mojada y a carne muerta recalentada por el brillo violeta. El pulso del fragmento se te nota en los dientes y en la suela de las botas, y alrededor de la ceniza los muertos forman un círculo imperfecto que se cierra un poco más cada día.',
        'El cráter respira con un pulso violeta que tiñe la ceniza y hace crujir la radio en tu bolsillo, mientras los muertos forman un círculo todavía incompleto alrededor del pino partido. Desde el borde se ven las marcas que alguien ha dejado en los troncos para volver sin perderse, y el silencio entre gemido y gemido parece una tregua que nadie ha firmado.',
        'El círculo de muertos alrededor del fragmento ya es casi completo y sus gemidos se mezclan con el crujido de los pinos quemados. El pulso acelera al anochecer, como si la piedra soñara más fuerte, y Noa asegura que si no se apaga antes del amanecer del día 7 la horda entera dormirá en el cráter y luego despertará con hambre.',
        'El cráter se ha convertido en un lugar de preparación y de miedo, con el sendero marcado, la ceniza removida por botas que han entrado y salido deprisa y el fragmento latiendo más fuerte bajo la luz violeta. La horda se concentra entre los pinos quemados, así que bajar hoy exige revisar guantes, contenedor y ruta antes de dar el primer paso hacia la piedra.',
        'Es el último día para bajar al cráter con alguna posibilidad de salir vivo, porque la horda rodea el fragmento y su pulso marca el ritmo de todo lo que se mueve en la ciudad cercada. Hoy tendrás que neutralizar la piedra, alejarla de aquí o buscar el helicóptero antes de que el cerco se cierre.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (listo(s) && !s.cure.sintetizada) o.push({ id: 'neutralizar', label: 'Neutralizar el fragmento con Noa o Héctor cubriéndote', cost: 2, goto: 'sintesis',
        effects: [['flag', 'sintesisEnMarcha']] });
      if (!s.cure.muestra) o.push({ id: 'localizar_fragmento', label: s.day === 0 ? 'Colarte tras el cordón y localizar el fragmento' : 'Acercarte y localizar el fragmento exacto', cost: 2, goto: 'crater',
        check: { label: 'Sigilo (acceso al cráter)', base: 42, threshold: 56,
          bonuses: [{ tag: 'percepcion', value: 12, label: 'tu oído fino' }, { item: 'mapa', value: 16, label: 'el mapa de Héctor' }, { item: 'prismaticos', value: 8, label: 'tus prismáticos' }, { flag: 'ivanProtegido', value: 14, label: 'Iván te dijo dónde está' }, { flag: 'senderoArroyo', value: 12, label: 'Héctor te enseñó el sendero del arroyo' }],
          successGoto: 'crater', failGoto: 'bosque',
          successEffects: [['cure', 'muestra'], ['cure', 'verdad'], ['clue', 'el fragmento late en el cráter y su pulso atrae a los muertos'], ['fear', 8],
            ['log', 'narr', 'Ahí está por fin el fragmento, violeta y tibio, del tamaño de un melón y medio enterrado en ceniza junto al pino partido. Su pulso te vibra en la suela de las botas y ya sabes cómo llegar hasta él, pero todavía falta apagarlo sin tocarlo con las manos desnudas.']],
          failEffects: [['fear', 12], ['noise', 'crater', 3], ['place', 'bosque'],
            ['log', 'danger', 'Un agente, o algo que fue un agente y ahora camina con la mandíbula floja, te obliga a retroceder entre los pinos mientras su gemido despierta a otras siluetas.']] } });
      if (s.items.includes('guantes') && s.items.includes('contenedor') && !s.cure.laboratorio) o.push({ id: 'preparar_equipo', label: 'Preparar los guantes de plomo y el contenedor hermético', cost: 1, goto: 'crater',
        effects: [['cure', 'laboratorio'], ['log', 'mech', 'Dejas los guantes de plomo y el contenedor hermético sobre la ceniza, revisas los cierres con las manos temblorosas y comprendes que el equipo ya está preparado; ahora solo falta atreverse a hacerlo mientras la horda mira.']] });
      if (s.day >= 1) o.push(combatOpt('pelea_crater', 'Defenderte junto al pino partido', 1, {
        enemy: 'Los zombis que rodean el fragmento se giran hacia ti', pulses: 9, noisePlace: 'crater', noise: 3,
        actions: acts(s, true), winGoto: 'crater', partialGoto: 'bosque', loseGoto: 'bosque',
        winEffects: [['fear', -4], ['cure', 'muestra']],
        partialEffects: [['health', -10], ['fear', 12], ['place', 'bosque']],
        loseEffects: [['health', -20, 'Los muertos te alcanzaron junto al cráter, entre la ceniza y el pulso violeta.'], ['fear', 18], ['place', 'bosque']],
      }));
      o.push({ id: 'observar_fragmento', label: 'Observar el pulso del fragmento y tomar notas', cost: 1, goto: 'crater',
        effects: [['clue', 'el pulso del fragmento acelera cuando cae la noche y la horda se mueve más deprisa'], ['fear', 4],
          ['log', 'info', 'El pulso del fragmento marca un ritmo casi humano, tan parecido a un corazón que por un instante olvidas que viene de una piedra. Tomar notas con la mano temblorosa te ayuda a no salir corriendo entre los pinos.']] });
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
        'Urgencias huele a desinfectante, a sudor y a una espera que se pega a la garganta. Los monitores parpadean con interferencias al ritmo de un pulso que nadie quiere comentar, mientras un celador repite que todo es «una intoxicación por humo del bosque» sin mirar a nadie a los ojos. En la sala de espera, un hombre con la mano vendada duerme con la boca abierta y la piel demasiado gris.',
        'El hospital parece un barco que se hunde con buena megafonía, porque una voz repite «mantengan la calma» sobre las camillas alineadas en el pasillo y nadie consigue obedecerla. Darío, el piloto sanitario, cojea con la pierna vendada y mira hacia el tejado como quien mira una puerta cerrada. «El helicóptero está bien», te dice, «pero le faltan combustible, una batería y un piloto que se atreva, y yo podría ser lo tercero si me convencéis».',
        'Solo quedan dos plantas con luz estable y otra que respira gracias al generador, entre monitores que pitan y pasillos que huelen a desinfectante y a miedo. En radiología siguen los guantes de plomo que ya nadie usa, y en el tejado el helicóptero sanitario espera con las palas quietas, como un insecto dormido sobre la ciudad cercada.',
        'El hospital ha aprendido a convivir con el cerco, porque las familias comparten pasillos, cargan cubos de agua y se turnan para vigilar a los heridos mientras los monitores pitan entre interferencias. Darío pasa junto a la habitación de su hermana cada vez que puede y repite que el helicóptero del tejado sigue ahí, como si decirlo ayudara a que nadie se lo llevara.',
        'El hospital se ha convertido en un refugio con camas, donde los heridos de verdad conviven con quienes fingen estarlo para no salir a la calle cercada. La hermana de Darío duerme en la planta dos, conectada a una vía y ajena a los gemidos del pasillo, y él repite que no despegará sin ella ni en broma, así que habrá que hablar en serio.',
        'El hospital huele a desinfectante, a café frío y a preparación apresurada, con camillas alineadas junto al ascensor y cajas de material contadas dos veces por manos que tiemblan. En el tejado, el helicóptero espera a que alguien revise combustible, batería y piloto, mientras Darío comprueba las correas de la camilla de su hermana como quien repasa una promesa.',
        'Es el último día en que el hospital puede fingir que sigue siendo un hospital. Quien puede andar se marcha con lo puesto, quien no puede se queda con quien decida quedarse, y el helicóptero del tejado se convierte en la última puerta con hélices.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 5 && s.npcs.dario.alive && !s.flags.hermanaPreparada) o.push({ id: 'preparar_camilla5', label: 'Preparar con Darío la camilla de su hermana para el tejado', cost: 2, goto: 'hospital',
        effects: [['flag', 'hermanaPreparada'], ['trust', 'dario', 18], ['fear', -6], ['stat', 'ayudaste', 'Darío a preparar la camilla de su hermana'],
          ['log', 'narr', 'Revisáis correas, ruedas y el recorrido hasta el ascensor mientras Darío habla en voz baja para no despertar a su hermana, que duerme con la vía puesta y la mano sobre la manta. «Si el helicóptero arranca, ella sube conmigo», dice, «y si tú me ayudas a que eso sea posible, yo te saco de esta ciudad cercada».']] });
      if (s.npcs.dario.alive && s.day >= 1 && !s.flags.heliPiloto) o.push({ id: 'convencer_dario', label: 'Convencer a Darío de que pilote la huida', cost: 1, goto: 'hospital',
        check: { label: 'Persuasión (que Darío pilote)', npc: 'dario', base: 40, threshold: 60,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'vendas', value: 10, label: 'le curas la pierna' }, { item: 'antibioticos', value: 10, label: 'antibióticos para su hermana' }, { flag: 'heliCombustible', value: 10, label: 'el combustible ya está puesto' }, { flag: 'heliBateria', value: 10, label: 'la batería ya está puesta' }, { flag: 'hermanaPreparada', value: 14, label: 'preparaste la camilla de su hermana' }],
          successGoto: 'hospital', failGoto: 'hospital',
          successEffects: [['met', 'dario'], ['flag', 'heliPiloto', 'dario'], ['trust', 'dario', 18], ['stat', 'promesas', 'sacar a Darío y a su hermana en el helicóptero'],
            ['log', 'narr', 'Darío se apoya en la camilla, mira hacia el tejado y por fin acepta el trato: «Vale, si el helicóptero arranca despegamos, pero mi hermana va en camilla y tú me ayudas a subirla sin que la horda nos oiga; trato hecho».']],
          failEffects: [['met', 'dario'], ['trust', 'dario', -4],
            ['log', 'narr', 'Darío niega con la cabeza y señala hacia la planta donde duerme su hermana: «¿Y qué hago con ella, la dejo aquí entre camillas y muertos?». Si Darío no puede pilotar, queda Héctor y su licencia de ultraligero, una salida más peligrosa pero todavía posible.']] } });
      if (!s.flags.heliPiloto && (!s.npcs.dario.alive || s.day >= 3)) o.push({ id: 'hector_piloto', label: 'Pedir a Héctor que pilote con su licencia de ultraligero', cost: 2, goto: 'hospital',
        check: { label: 'Persuasión (que Héctor pilote)', npc: 'hector', base: 44, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'hablasteHector', value: 10, label: 'hablasteis en el sendero' }, { item: 'mapa', value: 8, label: 'llevas su mapa' }],
          successGoto: 'hospital', failGoto: 'hospital',
          successEffects: [['flag', 'heliPiloto', 'hector'], ['trust', 'hector', 12],
            ['log', 'narr', 'Héctor mira el helicóptero como a un caballo ajeno que pudiera cocearlo y se rasca la barba canosa antes de aceptar: «Un ultraligero no es esto, pero volar es volar, y el bosque no me va a perdonar si ni siquiera lo intento».']],
          failEffects: [['log', 'narr', 'Héctor da un paso atrás y suelta, mirando las palas quietas: «Eso no es un ultraligero, es una lavadora con hélices». Todavía no se atreve, así que tendrás que convencerlo con el helicóptero preparado o volver a hablar con Darío.']] } });
      if (!s.items.includes('guantes')) o.push({ id: 'guantes_radiologia', label: 'Coger los guantes de plomo de radiología', cost: 2, goto: 'hospital',
        effects: [['item', 'guantes'], ['noise', 'hospital', 1],
          ['log', 'narr', 'Los guantes de plomo pesan en tus manos y están fríos como una losa, pero con ellos podrás agarrar el fragmento sin sentir su pulso contra la piel.']] });
      if (s.day >= 1) o.push(combatOpt('pelea_hospital', 'Cruzar urgencias entre camillas', 1, {
        enemy: 'Un paciente se incorpora de la camilla, pero ya no es un paciente', pulses: 8, noisePlace: 'hospital', noise: 3,
        actions: acts(s, false), winGoto: 'hospital', partialGoto: 'hospital', loseGoto: 'calle',
        winEffects: [['fear', -4]],
        partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'El paciente muerto te alcanzó entre las camillas y te arrastró contra el suelo frío de urgencias.'], ['fear', 16], ['place', 'calle'],
          ['log', 'danger', 'Sales a la calle tropezando con una camilla y, detrás de ti, Darío grita que cierres la puerta antes de que el muerto te siga; la cierras de un golpe y el gemido queda atrapado dentro.']],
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
    art: function (s) { return art(heliListo(s) ? 'descubrimiento' : 'estancia', s.flags.heliPiloto === 'hector' ? ['hector'] : ['dario'], 'helicoptero', heliListo(s) ? '¡TAC TAC TAC!' : '¡FIIUUU!', heliListo(s) ? '¡Ahora o nunca!' : 'A este helicóptero le falta de todo menos ganas.'); },
    text: function (s) {
      var falta = heliFalta(s);
      return 'El tejado huele a queroseno viejo y a lluvia que no cae. El helicóptero sanitario espera con las palas quietas y una cruz roja descolorida. Desde aquí se ve toda la ciudad: el cerco, el humo y, en el bosque, el brillo violeta que late como un segundo corazón. ' +
        (falta.length ? 'Antes de despegar todavía hace falta ' + falta.join(', ') + ', porque sin eso el helicóptero seguirá siendo solo una promesa de metal sobre el cerco.' : 'El combustible huele en el depósito, la batería espera bajo el capó y el piloto ya conoce el trato, así que solo falta defender el despegue y salir de aquí antes de que la horda suba la escalera.');
    },
    options: function (s) {
      var o = [];
      if (heliListo(s)) o.push(combatOpt('despegue', 'Despegar defendiendo el helicóptero mientras el motor arranca', 2, {
        enemy: 'Los zombis suben la escalera del tejado gimiendo contra la puerta', pulses: 10, noisePlace: 'tejado', noise: 4,
        actions: acts(s, true), winGoto: 'final', partialGoto: 'final', loseGoto: 'hospital',
        winEffects: [['fear', -10], ['finish', { id: 'helicoptero', title: 'Huida en helicóptero', cause: 'Despegasteis del tejado del hospital con la camilla bien sujeta mientras, debajo de las palas, la ciudad cercada seguía latiendo en violeta y la horda levantaba las manos hacia el ruido.' }]],
        partialEffects: [['health', -12], ['fear', 10], ['finish', { id: 'helicoptero', title: 'Huida en helicóptero', cause: 'Despegasteis tocados y con las palas rozando las manos de la horda en el borde del tejado, pero el helicóptero ganó altura y el cerco quedó abajo, cada vez más pequeño.' }]],
        loseEffects: [['health', -22, 'La horda llegó al tejado antes del despegue, gimiendo por la escalera y arañando la puerta.'], ['fear', 18], ['place', 'hospital'],
          ['log', 'danger', 'El motor tose, se corta y deja el tejado en un silencio peor que el ruido, pero el helicóptero sigue ahí arriba y, mientras quede una mañana antes de que el cerco se cierre, todavía puede salir.']],
      }));
      if (s.items.includes('combustible') && !s.flags.heliCombustible) o.push({ id: 'poner_combustible', label: 'Echar el combustible al helicóptero', cost: 2, goto: 'tejado',
        effects: [['removeItem', 'combustible'], ['flag', 'heliCombustible'], ['noise', 'tejado', 2],
          ['log', 'mech', 'Echas el combustible despacio, con las manos oliendo a gasolina, y el helicóptero empieza a oler a huida de verdad.']] });
      if (s.items.includes('bateria') && !s.flags.heliBateria) o.push({ id: 'poner_bateria', label: 'Instalar la batería de arranque', cost: 2, goto: 'tejado',
        effects: [['removeItem', 'bateria'], ['flag', 'heliBateria'], ['noise', 'tejado', 2],
          ['log', 'mech', s.flags.heliPiloto === 'hector' ? 'Instalas la batería entre cables y polvo, y Héctor asiente con respeto burlón: «Ahora solo falta que la lavadora quiera volar y que la horda no nos oiga intentarlo».' : 'Instalas la batería y Darío gira la llave durante un segundo, lo justo para que el motor tosa con un rugido breve y vivo que os deja a los dos conteniendo la respiración.']] });
      if (s.day >= 2) o.push(combatOpt('defender_tejado', 'Defender la puerta del tejado', 1, {
        enemy: 'Algo sube la escalera del tejado arañando la pared', pulses: 8, noisePlace: 'tejado', noise: 3,
        actions: acts(s, false), winGoto: 'tejado', partialGoto: 'tejado', loseGoto: 'hospital',
        winEffects: [['fear', -4]], partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'Los muertos te empujaron escalera abajo y caíste golpeándote contra cada peldaño.'], ['fear', 16], ['place', 'hospital']],
      }));
      o.push({ id: 'observar_ciudad', label: 'Observar la ciudad y el brillo del bosque desde el tejado', cost: 1, goto: 'tejado',
        effects: [['clue', 'desde el tejado del hospital se ve el cerco entero cerrando la ciudad'], ['fear', 3],
          ['log', 'info', 'Desde el tejado ves el cerco cerrando la ciudad, el humo subiendo entre los tejados y el corazón violeta latiendo en el bosque, todo lo que importa reunido en una sola vista que no consuela.']] });
      var r = registrar(s, 'tejado', ['bengalas', 'balas', null], 'Registrar el cuarto de mantenimiento');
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
        'El colegio huele a tiza, a bocadillo de media mañana y a una normalidad que cruje por las esquinas. Hoy todavía parece solo un colegio, con un conserje que mira la radio como si le debiera dinero, pero en una clase los niños dibujan lo de anoche sin ponerse de acuerdo: una estrella violeta enorme sobre unos pinos negros. Todos la dibujan igual, y eso no tranquiliza a nadie.',
        'El gimnasio del colegio se ha convertido en un refugio de colchonetas, mantas y mochilas alineadas contra la pared, donde cuarenta personas respiran el mismo aire cansado. Tomás organiza la despensa con su chaleco de bolsillos y apunta los turnos en la pizarra, mientras los niños dibujan zombis con sonrisas enormes, que es su forma de domar el miedo.',
        'El refugio del colegio tiene normas escritas a tiza, una cocina que nunca se enfría del todo y un patio vigilado por turnos. Noa duerme aquí con el telescopio bajo la colchoneta y el gorro amarillo puesto, porque dormir entre gente da seguridad, aunque quedarse para siempre sea imposible cuando la comida empieza a mandar.',
        'El colegio funciona como una pequeña ciudad cercada, con turnos de cocina, guardia en la verja y niños que dibujan la estrella violeta en las paredes del gimnasio. Tomás apunta nombres, raciones y recados en su libreta, y la convivencia se sostiene con normas sencillas que todos repiten: compartir el agua, cerrar la puerta y no dejar a nadie durmiendo solo en el pasillo.',
        'Dos familias se han marchado de noche hacia el cerco con las mochilas a la espalda y nadie sabe si llegaron al otro lado o si la horda las encontró entre las calles. En la pizarra del gimnasio alguien ha escrito con tiza temblorosa que siguen vivos un día más, y debajo, con otra letra más pequeña, ha añadido: «de momento».',
        'El colegio huele a sopa, a mantas húmedas y a mochilas preparadas, porque cada grupo revisa su despensa, reparte lo que sobra y discute qué ruta seguirá cuando el cerco se cierre del todo. Tomás camina entre las colchonetas con su libreta apretada contra el pecho y pregunta a cada familia si tiene agua, vendas y alguien a quien avisar si no vuelve.',
        'El colegio se va vaciando mientras cada grupo prepara su propio final entre mochilas y despedidas cortas. Quedan las colchonetas alineadas, los dibujos infantiles de la estrella violeta y una pizarra que nadie se atreve a borrar.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 5 && !s.flags.despensaColegio5) o.push({ id: 'despensa_colegio5', label: 'Revisar la despensa del colegio y negociar lo que tu plan necesita', cost: 1, goto: 'colegio',
        check: { label: 'Persuasión (despensa del colegio)', npc: 'tomas', base: 42, threshold: 56,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteColegio', value: 16, label: 'ayudaste en el refugio' }, { flag: 'familiaRefugio', value: 12, label: 'acogiste a la familia que llegó de noche' }, { flag: 'hablasteTomas0', value: 8, label: 'hablasteis el día 0' }],
          successGoto: 'colegio', failGoto: 'colegio',
          successEffects: [['flag', 'despensaColegio5'], ['trust', 'tomas', 10],
            ['item', (!s.items.includes('contenedor') && !s.cure.laboratorio) ? 'contenedor' : 'comida'],
            ['log', 'narr', 'Tomás revisa su libreta, mira las colchonetas y te entrega lo que el refugio puede soltar sin dejar a nadie sin cenar. «Que sirva para salir o para apagar esa piedra», murmura, «porque guardar cosas mientras la horda se acerca también es una forma de perderlas».']],
          failEffects: [['flag', 'despensaColegio5'], ['trust', 'tomas', -6],
            ['log', 'narr', 'Tomás cierra la libreta con cuidado y niega sin levantar la voz: «Hoy cada lata tiene un nombre escrito, y no puedo quitársela a una familia para dársela a tu plan». La escasez manda, aunque duela escucharlo entre colchonetas.']] } });
      if (s.npcs.noa.alive && s.day >= 2 && !s.cure.cientifica) o.push({ id: 'noa_colegio', label: 'Hablar con Noa en el refugio', cost: 1, goto: 'noa_escena', effects: [['met', 'noa']] });
      if (!s.npcs.noa.alive && !s.cure.cuaderno) o.push({ id: 'mochila_noa', label: 'Buscar la mochila de Noa bajo su colchoneta', cost: 1, goto: 'colegio',
        effects: [['item', 'datos'], ['cure', 'cuaderno'], ['cure', 'verdad'], ['fear', 8],
          ['log', 'narr', 'Bajo la colchoneta de Noa encuentras su libreta de datos, un gorro de repuesto y una nota escrita con prisa: «Si no vuelvo, que Héctor lo haga con esto y no dejéis que la piedra siga llamando». La vía sigue viva aunque ella ya no esté para defenderla.']] });
      if (s.day >= 1 && !s.flags.ayudasteColegio) o.push({ id: 'ayudar_colegio', label: 'Ayudar en el refugio con la guardia, la cocina y los niños', cost: 2, goto: 'colegio',
        effects: [['flag', 'ayudasteColegio'], ['stat', 'ayudaste', 'el refugio del colegio'], ['trust', 'tomas', 12], ['fear', -10], ['tired', 6],
          ['log', 'narr', 'Un niño te dibuja con una capa enorme y una estrella violeta sobre la cabeza, mientras fuera se oye un gemido que los adultos fingen no escuchar. No tienes capa, pero el dibujo manda y esta noche duermes como un héroe de primaria.']] });
      if (!s.items.includes('contenedor') && !s.cure.laboratorio) o.push({ id: 'contenedor_colegio', label: 'Pedir el contenedor metálico de la cocina', cost: 1, goto: 'colegio',
        check: { label: 'Persuasión (contenedor del colegio)', npc: 'tomas', base: 42, threshold: 56,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteColegio', value: 16, label: 'ayudaste en el refugio' }, { flag: 'hablasteTomas0', value: 8, label: 'hablasteis el día 0' }],
          successGoto: 'colegio', failGoto: 'colegio',
          successEffects: [['item', 'contenedor'], ['trust', 'tomas', 8],
            ['log', 'narr', 'Tomás te entrega el contenedor hermético de la cocina, lo apunta en su libreta con letra pequeña y murmura: «Para encerrar la piedra, y que no vuelva a llamar a nadie».']],
          failEffects: [['log', 'narr', 'Tomás pone la mano sobre la tapa del contenedor y niega con cansancio: «Ese contenedor guarda la comida de cuarenta personas; ayuda aquí primero, gana su confianza y luego hablamos».']] } });
      if (s.day >= 2) o.push(combatOpt('pelea_colegio', 'Defender la puerta del gimnasio', 1, {
        enemy: 'Los zombis empujan la verja del colegio con las manos muertas', pulses: 8, noisePlace: 'colegio', noise: 3,
        actions: acts(s, false), winGoto: 'colegio', partialGoto: 'colegio', loseGoto: 'calle',
        winEffects: [['stat', 'ayudaste', 'el refugio del colegio'], ['fear', -6]],
        partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'La verja del colegio cedió un momento y las manos muertas te alcanzaron entre los barrotes.'], ['fear', 16], ['place', 'calle']],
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
      if (s.day < 2) return 'Todavía no hay un cerco declarado, solo una rotonda, un control de tráfico demasiado serio y militares de paisano que fingen mirar el móvil mientras cuentan los coches que pasan. Hacia el bosque se ve el brillo violeta entre los pinos, y la ciudad aún cree, con una ingenuidad que duele, que puede salir de sí misma cuando quiera.';
      return 'Hay vallas, focos que ciegan, un blindado dormido y soldados jóvenes con el miedo metido dentro del uniforme. El cerco no es un muro, sino una decisión con alambrada, y al otro lado se extiende la carretera vacía de un mundo que sigue sin vosotros. Un altavoz repite que todo es por vuestra seguridad, pero dentro ya nadie se lo cree.';
    },
    options: function (s) {
      var o = [];
      if (s.day >= 2) {
        o.push({ id: 'observar_cerco', label: 'Observar los turnos y los puntos débiles del cerco', cost: 2, goto: 'cerco',
          effects: [['flag', 'conocesCerco'], ['clue', 'el cerco se cerrará del todo al amanecer del día 7 y no dejará salir a nadie'],
            ['log', 'mech', 'Observando los turnos comprendes que el cerco se cerrará del todo al amanecer del día 7 y que después ya no habrá margen ni para el fragmento ni para el helicóptero. La palabra que los soldados evitan decir flota en el aire frío: limpieza.']] });
        o.push({ id: 'negociar_cerco', label: 'Negociar con el oficial ofreciéndole información por una salida', cost: 1, goto: 'cerco',
          check: { label: 'Persuasión (oficial del cerco)', base: 30, threshold: 70,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'conocesCerco', value: 10, label: 'conoces sus turnos' }, { item: 'datos', value: 16, label: 'los datos de Noa sobre el fragmento' }],
            successGoto: 'cerco', failGoto: 'cerco',
            successEffects: [['flag', 'oficialTeDebe'], ['log', 'narr', 'El oficial se acerca a la alambrada, baja la voz y te deja una promesa que huele a miedo: «Si traes algo que valga la pena, yo miro a otro lado una vez, solo una, y luego no te conozco».']],
            failEffects: [['fear', 8], ['log', 'narr', 'El oficial aprieta la mandíbula y repite la frase aprendida: «Nadie sale, son órdenes». Lo dice como quien se lo repite a sí mismo para creérselo mientras, detrás de ti, un gemido recorre la calle vacía.']] } });
        if (!s.items.includes('pistola')) o.push({ id: 'pistola_cerco', label: 'Registrar el vehículo militar abandonado', cost: 2, goto: 'cerco',
          effects: [['item', 'pistola'], ['item', 'balas'], ['noise', 'cerco', 3], ['stat', 'robaste', 'el vehículo del cerco'],
            ['log', 'danger', 'Encuentras una pistola y balas dentro del vehículo abandonado, pero la puerta chirría al cerrarse y el ruido recorre todo el control como una alarma.']] });
      }
      o.push({ id: 'mirar_bosque_cerco', label: 'Mirar el brillo del bosque desde la rotonda', cost: 1, goto: 'cerco',
        effects: [['clue', 'el brillo violeta del bosque se ve incluso desde los focos del cerco'], ['fear', 4],
          ['log', 'info', 'Ni siquiera los focos blancos del cerco consiguen tapar el pulso violeta que parpadea entre los pinos, como un corazón que la ciudad entera pudiera ver.']] });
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
    text: 'El ruido te ha delatado y, de entre las sombras, sale una figura de carne muerta que camina hacia el pulso del bosque y, de paso, hacia ti. Su gemido marca un ritmo torcido y no hay tiempo de pensar, solo de moverse antes de que sus manos te alcancen.',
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
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' || (s.flags.refugioFarmacia && s.place === 'farmacia');
      return 'La noche cae de golpe y la ciudad cambia de dueño, porque las calles se llenan de gemidos y el brillo violeta del bosque late más fuerte en la oscuridad. Las siluetas de los muertos derivan hacia el cráter como una marea lenta, y tú tienes que decidir dónde cerrar los ojos. ' +
        (seguro ? 'Donde estás puedes dormir con la puerta cerrada y alguien montando guardia al otro lado de la barricada, y tu cuerpo lo sabe antes que tú, porque empieza a apagarse solo.' :
          'Donde estás no es un buen sitio para dormir y lo sabes en cuanto escuchas los arañazos y los gemidos que ya no son de gente. Dormir aquí es una apuesta contra la horda, pero seguir despierto hasta caer rendido puede ser otra apuesta peor.') +
        ' Mañana será el día ' + (s.day + 1) + (s.day + 1 >= 7 ? ': el amanecer del desenlace.' : '.');
    },
    options: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' || (s.flags.refugioFarmacia && s.place === 'farmacia');
      var o = [
        { id: 'dormir', label: seguro ? 'Dormir aquí, a salvo' : 'Dormir aquí, sea lo que sea', cost: 0, goto: '__return__',
          effects: [['sleep', seguro ? 'seguro' : (s.place === 'casa' || s.place === 'farmacia' ? 'regular' : 'intemperie')]] },
        { id: 'vigilar', label: 'Montar guardia media noche y dormir a ratos', cost: 0, goto: '__return__',
          effects: [['sleep', 'regular'], ['clue', 'de noche el pulso del fragmento acelera y los muertos caminan más deprisa hacia el bosque'],
            ['log', 'info', 'Durante la guardia descubres que de noche el pulso del fragmento acelera y los muertos caminan más deprisa hacia el bosque, guiados por un gemido colectivo que crece con la oscuridad. Es un dato feo, pero puede salvarte la vida.']] },
      ];
      if (s.day < 6) o.push({ id: 'seguir_despierto', label: 'Seguir despierto unas horas más, aunque el miedo te haga cometer errores', cost: 0, goto: '__return__',
        effects: [['actions', 4], ['fear', 12], ['tired', 20], ['health', -4, 'Tu cuerpo, exhausto y tembloroso, dijo basta antes que tu voluntad.'], ['log', 'mech', 'Robas unas horas a la noche con los ojos ardiendo y el pulso desbocado, sabiendo que mañana el cansancio y el pánico te pasarán la factura.']] });
      else o.push({ id: 'dormir_ultima', label: 'Dormir como puedas porque mañana se decide todo', cost: 0, goto: '__return__',
        effects: [['sleep', seguro ? 'seguro' : 'regular'], ['fear', -6]] });
      return o;
    },
  };

  // ================= BEATS DEL DIRECTOR =================
  SCENES.beat_senal = {
    title: 'Por lo tanto… la señal', place: 'calle',
    art: art('descubrimiento', ['noa'], 'meteorito', '¡FSSSH! ¡CRAC!', '¿Lo oís? Late.'),
    text: 'A media tarde, todas las radios del barrio crujen a la vez con un gemido eléctrico y un brillo violeta parpadea entre los pinos, visible incluso bajo la luz del día. Noa pasa con el telescopio al hombro y el gorro amarillo bien calado, grabando el pulso con el móvil, y dice a quien quiera oírla: «No es un bólido sin importancia, es una piedra que late, y algo en la ciudad ya la está escuchando».',
    options: [
      { id: 'seguir_noa_beat', label: 'Seguir a Noa hasta el bosque', cost: 2, goto: 'bosque',
        effects: [['clue', 'el fragmento emite un pulso violeta que las radios y los muertos escuchan'], ['place', 'bosque'], ['met', 'noa'], ['fear', 5]] },
      { id: 'preguntar_senal', label: 'Preguntarle qué significa el pulso', cost: 1, goto: '__return__',
        effects: [['met', 'noa'], ['clue', 'el fragmento emite un pulso violeta que las radios y los muertos escuchan'], ['trust', 'noa', 10],
          ['log', 'narr', 'Noa baja el móvil, te mira bajo el gorro amarillo y responde sin rodeos: «Significa que la piedra no cayó y ya está, significa que sigue llamando a algo, y a qué llama lo veremos esta noche cuando los muertos empiecen a caminar».']] },
      { id: 'ignorar_senal', label: 'Ignorar la señal porque hoy ya has tenido suficiente', cost: 1, goto: '__return__',
        effects: [['fear', 4], ['log', 'info', 'Apartas la mirada del brillo violeta y sigues andando como si no hubieras oído el crujido de las radios, aunque sabes que esa señal del primer día volverá a buscarte cuando caiga la noche.']] },
    ],
  };
  SCENES.beat_brote = {
    title: 'Pero… el brote', place: 'calle',
    art: art('peligro', ['zombi1'], 'zombi1', '¡GRRR! ¡CORRE!', null),
    text: 'Amanece el día 1 y la ciudad ya no puede fingir normalidad, porque en la esquina un hombre con la mano vendada se abalanza sobre un repartidor que grita que lo conoce, que es su primo. Pero ya no es su primo, y cuando el muerto se levanta de nuevo no corre tras la gente, sino que camina hacia el bosque siguiendo un pulso que solo él escucha. La gente huye en la otra dirección entre gritos de pánico, y tú estás demasiado cerca para fingir que no lo has visto.',
    options: function (s) {
      return [
        combatOpt('pelea_brote', 'Interponerte: empujar, golpear, lo que sea', 1, {
          enemy: 'El primer zombi se levanta a plena luz entre la gente', pulses: 7, noisePlace: 'calle', noise: 3,
          actions: acts(s, false), winGoto: '__return__', partialGoto: '__return__', loseGoto: 'casa',
          winEffects: [['stat', 'ayudaste', 'el repartidor de la esquina'], ['fear', -4]],
          partialEffects: [['health', -8], ['fear', 10]],
          loseEffects: [['health', -16, 'El primer zombi te alcanzó a plena luz, con el hedor de su boca pegado a tu cara.'], ['fear', 16], ['place', 'casa']],
        }),
        { id: 'huir_brote', label: 'Correr porque hoy no te sientes un héroe', cost: 1, goto: '__return__',
          effects: [['fear', 12], ['tired', 10], ['log', 'narr', 'Corres con los demás entre bolsas caídas y puertas que se cierran de golpe, mientras detrás de ti el grito del repartidor se corta de una forma que no olvidarás.']] },
        { id: 'mirar_brote', label: 'Quedarte mirando porque necesitas entender lo que pasa', cost: 1, goto: '__return__',
          effects: [['clue', 'los muertos no solo buscan carne, porque caminan hacia el fragmento siguiendo su pulso'], ['cure', 'verdad'], ['fear', 14],
            ['log', 'mech', 'Quedándote a mirar aprendes algo horrible y útil: los muertos no muerden solo por hambre, porque el fragmento los llama desde el bosque y ellos obedecen caminando hacia su pulso.']] },
      ];
    },
  };
  SCENES.beat_cerco = {
    title: 'Por lo tanto… el cerco', place: 'calle',
    art: art('descubrimiento', ['marta'], 'cerco', '¡ATENCIÓN!', 'La ciudad queda en cuarentena.'),
    text: 'Al amanecer del día 2, los altavoces del ejército despiertan al barrio con una voz metálica que rebota entre las fachadas: «La ciudad queda en cuarentena, nadie entra y nadie sale, y todo es por su seguridad». En la rotonda ya hay vallas, focos y soldados con la cara tapada, pero Marta, desde la puerta del bar, lo resume mejor que el altavoz: «Nos han encerrado con la piedra y han tirado la llave fuera del cerco».',
    options: [
      { id: 'ir_cerco_beat', label: 'Ir a ver el cerco con tus propios ojos', cost: 2, goto: 'cerco', effects: [['place', 'cerco'], ['clock', 'cerco', 2]] },
      { id: 'organizar_beat', label: 'Ayudar a organizar los refugios y los turnos del barrio', cost: 2, goto: '__return__',
        effects: [['trust', 'marta', 12], ['trust', 'lucia', 8], ['stat', 'ayudaste', 'el barrio el día del cerco'], ['fear', -8]] },
      { id: 'buscar_noa_beat', label: 'Buscar a Noa porque, si el fragmento se apaga, será ahora', cost: 2, goto: 'bosque', effects: [['place', 'bosque']] },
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
        (s.npcs.noa.alive ? ' y Noa, con el gorro amarillo bien calado, dibuja el pulso del fragmento en una servilleta mientras un niño le pregunta si la piedra también tiene miedo' : ' y un niño dibuja la estrella violeta en la pared mientras los adultos fingen que no escuchan los gemidos de fuera') +
        '. Entonces alguien golpea la verja con los puños y una voz de mujer suplica desde la oscuridad: «¡Abrid, por favor, venimos del portal de enfrente y la horda nos ha seguido hasta la esquina!». El gimnasio entero se queda en silencio, con las cucharas suspendidas sobre la sopa, porque abrir la puerta puede salvar a una familia y también puede meter el contagio en el refugio.';
    },
    options: function (s) {
      var o = [
        { id: 'abrir_familia', label: 'Defender ante el refugio que hay que abrir la verja a la familia', cost: 2, goto: '__return__',
          check: { label: 'Persuasión (acoger a la familia)', npc: 'tomas', base: 44, threshold: 56,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteColegio', value: 14, label: 'ayudaste en el refugio' }, { flag: 'ayudasteBar', value: 10, label: 'el bar habla bien de ti' }, { flag: 'repartoFarmacia3', value: 8, label: 'ayudaste en el reparto de Lucía' }],
            successGoto: '__return__', failGoto: '__return__',
            successEffects: [['flag', 'familiaRefugio'], ['item', 'vendas'], ['trust', 'tomas', 14], ['trust', 'marta', 12], ['stat', 'ayudaste', 'la familia que llegó al colegio de noche'], ['fear', -8], ['noise', 'colegio', 2],
              ['log', 'narr', 'La verja se abre lo justo para que entren una mujer, un anciano y una niña con una mochila de dibujos, y se cierra antes de que los gemidos lleguen a la esquina. La mujer te entrega unas vendas que traía de su casa y te susurra que la patrulla militar cambia de turno junto a la rotonda cuando la calle se queda sin luz, un dato que puede valer una salida.']],
            failEffects: [['flag', 'familiaRechazada'], ['trust', 'tomas', -8], ['trust', 'marta', -6], ['fear', 14],
              ['log', 'narr', 'El refugio vota con la mirada baja y la verja no se abre, porque el miedo al contagio pesa más que tus argumentos entre las colchonetas. Los golpes se alejan calle abajo, seguidos por un gemido que nadie quiere interpretar, y la sopa se enfría en los cuencos sin que nadie vuelva a probarla.']] } },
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
      o.push({ id: 'escuchar_plan_convivencia', label: 'Escuchar el plan que se está cociendo entre cuenco y cuenco', cost: 1, goto: '__return__',
        effects: [['cure', 'verdad'], ['trust', 'tomas', 8], ['fear', -4],
          ['clue', 'los refugios preparan rutas y trueques antes de que el cerco se cierre del todo'],
          ['log', 'narr', s.npcs.noa.alive ? 'Noa extiende su servilleta sobre la mesa y explica el pulso del fragmento con la paciencia de quien por fin tiene público, mientras Tomás apunta rutas, trueques y nombres en su libreta. Entiendes que los refugios ya no solo esperan: están preparando salidas, y quien ayude ahora tendrá a quién pedir ayuda cuando llegue la cuenta atrás.' : 'Tomás extiende su libreta sobre la mesa y explica las rutas, los trueques y los nombres de cada refugio con la paciencia de quien sostiene un barrio a base de apuntes. Entiendes que la gente ya no solo espera: está preparando salidas, y quien ayude ahora tendrá a quién pedir ayuda cuando llegue la cuenta atrás.']] });
      return cap5(o);
    },
  };
  SCENES.beat_noa = {
    title: 'Pero… la crisis de Noa', place: 'bosque',
    art: art('peligro', ['noa', 'zombi1'], 'zombi1', '¡NOA!', '¡La libreta! ¡Los datos!'),
    text: 'Durante el día 4, Noa entra sola en el bosque para medir el pulso de cerca y la procesión de muertos le corta el sendero de vuelta entre los pinos. Su gorro amarillo se ve sobre una roca, con el telescopio como única arma y los gemidos cerrándose a su alrededor, y cuando te descubre grita con la voz rota: «¡La libreta, si no salgo los datos están en mi mochila del colegio y Héctor puede hacerlo con ellos!».',
    options: function (s) {
      return [
        combatOpt('rescatar_noa', 'Abrirte paso hasta Noa', 1, {
          enemy: 'La procesión de muertos cierra el sendero entre los pinos', pulses: 9, noisePlace: 'bosque', noise: 3,
          actions: acts(s, true), winGoto: 'bosque', partialGoto: 'bosque', loseGoto: 'calle',
          winEffects: [['trust', 'noa', 25], ['cure', 'cientifica'], ['cure', 'cuaderno'], ['item', 'datos'], ['stat', 'ayudaste', 'Noa a salir del bosque'],
            ['log', 'narr', 'Sacas a Noa de entre los pinos mientras la procesión gime a vuestra espalda, y ella, sin aliento, se ajusta el gorro amarillo y acepta por fin: «Vale, tú mandas y yo apago la piedra, pero no me sueltes hasta salir del bosque».']],
          partialEffects: [['health', -12], ['fear', 12], ['trust', 'noa', 15], ['cure', 'cientifica'], ['cure', 'cuaderno'], ['item', 'datos']],
          loseEffects: [['health', -20, 'La procesión de muertos te venció entre los pinos y te obligó a soltar a Noa.'], ['fear', 18], ['place', 'calle'],
            ['npcAlive', 'noa', false], ['log', 'danger', 'Noa no sale del bosque y su gorro amarillo desaparece entre los pinos, pero su mochila sigue en el colegio y Héctor conoce los senderos mejor que nadie. No todo muere con ella, aunque ahora apagar el fragmento será mucho más difícil.']],
        }),
        { id: 'datos_beat', label: 'Ir a por su mochila al colegio', cost: 1, goto: 'colegio',
          effects: [['item', 'datos'], ['cure', 'cuaderno'], ['cure', 'verdad'], ['npcAlive', 'noa', false], ['place', 'colegio'], ['fear', 14],
            ['log', 'danger', 'Coges la libreta de datos de Noa y su gorro de repuesto con las manos temblorosas, mientras detrás de ti el bosque parece apagarse entre gemidos. Héctor tendrá que terminar el plan con esas páginas manchadas de café.']] },
        { id: 'huir_noa_beat', label: 'Huir del bosque', cost: 1, goto: 'calle',
          effects: [['npcAlive', 'noa', false], ['fear', 16], ['place', 'calle'],
            ['log', 'danger', 'Corres sin mirar atrás y el gorro amarillo de Noa se queda entre los pinos, cada vez más pequeño. Su mochila sigue en el colegio, esperando a quien se atreva a volver a por los datos.']] },
      ];
    },
  };
  SCENES.beat_busca = {
    title: 'Por lo tanto… Héctor te busca', place: 'calle',
    art: art('npc', ['hector'], 'hector', null, 'Te he estado buscando por todo el barrio, escúchame.'),
    text: 'Héctor te encuentra donde estés, con el uniforme verde embarrado y el mapa del bosque en la mano. «Llevo días juntando piezas y todas apuntan a lo mismo: la piedra llama a los muertos, Noa tiene los datos y yo conozco los senderos. Si no lo persigues tú, no lo persigue nadie, y al amanecer del día 7 el ejército cerrará el cerco y limpiará la ciudad con nosotros dentro.» Te deja el mapa marcado. «No me hagas enterrar también este barrio.»',
    options: [
      { id: 'aceptar_hector', label: 'Aceptar el mapa y perseguir el fragmento en serio', cost: 1, goto: '__return__',
        effects: [['cure', 'verdad'], ['cure', 'alternativa'], ['item', 'mapa'], ['trust', 'hector', 15], ['flag', 'hectorTeEmpujo'],
          ['log', 'mech', 'Aceptas el mapa de Héctor y sientes que la verdad del fragmento ya no es un rumor, sino una carga que llevas contra el pecho. Todavía faltan los datos de Noa, el equipo adecuado y manos que no tiemblen al tocar la piedra.']] },
      { id: 'preguntar_hector_noa', label: 'Preguntarle dónde está Noa exactamente', cost: 1, goto: '__return__',
        effects: [['cure', 'verdad'], ['trust', 'hector', 8],
          ['log', 'narr', 'Héctor señala hacia los pinos y responde con la seguridad de quien ha seguido sus huellas: «Noa estará en el bosque o en el colegio, con su gorro amarillo, y si ella no está, su mochila sí; ese gorro no se pierde, se hereda».']] },
      { id: 'rechazar_hector', label: 'Rechazarlo porque quieres salir, no salvar la ciudad', cost: 1, goto: '__return__',
        effects: [['trust', 'hector', -15], ['fear', 6],
          ['log', 'narr', 'Héctor te mira como a un árbol enfermo que habrá que talar y te deja una última salida entre dientes: «Entonces corre, pero el cerco no tiene puerta y lo sabes; el helicóptero del hospital, igual sí, si consigues que despegue».']] },
    ],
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
        (s.npcs.marta.alive ? 'Marta golpea la olla con la cuchara y pone orden entre los trueques: «Hoy se prepara, mañana se decide y al amanecer del día 7 se cobra, así que quien necesite algo para su plan que lo diga ahora y lo pague ayudando».' : 'Tomás lee su libreta en voz alta y pone orden entre los trueques, porque hoy se prepara, mañana se decide y al amanecer del día 7 el cerco se cerrará del todo.') +
        ' Fuera, el brillo violeta del bosque late entre los pinos y la horda deriva hacia el cráter, pero dentro todavía hay manos, rutas y favores que pueden convertir un plan frágil en una salida de verdad.';
    },
    options: function (s) {
      var truequeItem = 'bengalas';
      var truequeNombre = 'unas bengalas para distraer a la horda';
      if (!s.items.includes('contenedor') && !s.cure.laboratorio) { truequeItem = 'contenedor'; truequeNombre = 'el contenedor hermético que tu plan necesita'; }
      else if (!s.flags.heliBateria && !s.items.includes('bateria')) { truequeItem = 'bateria'; truequeNombre = 'la batería de arranque que le falta al helicóptero'; }
      else if (!s.flags.heliCombustible && !s.items.includes('combustible')) { truequeItem = 'combustible'; truequeNombre = 'una garrafa de combustible para el helicóptero'; }
      else if (!s.items.includes('guantes')) { truequeItem = 'guantes'; truequeNombre = 'unos guantes de plomo para tocar el fragmento sin tocarlo'; }
      var truequeEfectos = [['flag', 'truequePreparacion'], ['item', truequeItem], ['trust', 'marta', 8], ['trust', 'tomas', 8], ['fear', -6]];
      if (s.items.includes('comida')) truequeEfectos.push(['removeItem', 'comida']);
      truequeEfectos.push(['log', 'narr', 'El trueque se cierra con apretones de manos, nombres apuntados en la libreta de Tomás y la sensación de que el barrio entero ha empujado tu plan un paso más lejos de la horda. Lo que te llevas pesa en la mochila, pero pesa menos que la deuda de gratitud que dejas sobre la mesa.']);
      var revisarEfectos = [['cure', 'verdad'], ['cure', 'muestra'], ['trust', 'hector', 10], ['trust', 'noa', 8], ['fear', -4], ['place', 'crater']];
      if (s.items.includes('guantes') && s.items.includes('contenedor') && !s.cure.laboratorio) revisarEfectos.push(['cure', 'laboratorio']);
      revisarEfectos.push(['log', 'narr', 'Revisáis la ruta del arroyo, el círculo de muertos y el equipo con la calma de quien ya no puede permitirse improvisar entre la ceniza. El fragmento late bajo la luz violeta y, por primera vez, el plan de apagarlo o alejarlo parece una tarea con pasos claros y no una locura contada en un refugio.']);
      return cap5([
        { id: 'trueque_preparacion', label: 'Negociar en el trueque vecinal para conseguir ' + truequeNombre, cost: 2, goto: '__return__',
          check: { label: 'Persuasión (trueque de preparación)', npc: 'tomas', base: 44, threshold: 58,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 12, label: 'ayudaste en el bar' }, { flag: 'ayudasteColegio', value: 12, label: 'ayudaste en el colegio' }, { flag: 'familiaRefugio', value: 12, label: 'acogiste a la familia del colegio' }, { flag: 'patrullaVecinos', value: 10, label: 'mediaste con la patrulla' }, { item: 'comida', value: 10, label: 'ofreces comida en el trueque' }, { flag: 'puertaCerrada', value: -8, label: 'cerraste la verja a la familia' }, { flag: 'familiaRechazada', value: -8, label: 'la familia quedó fuera del refugio' }],
            successGoto: '__return__', failGoto: '__return__',
            successEffects: truequeEfectos,
            failEffects: [['flag', 'truequePreparacion'], ['trust', 'tomas', -6], ['fear', 8],
              ['log', 'narr', 'La escasez gana la discusión, porque cada caja tiene ya un nombre escrito y nadie quiere ser el vecino que dejó a otro sin salida. Tomás te apunta en su libreta con gesto de disculpa y te dice que vuelvas ayudando en los refugios, porque aquí los favores todavía abren más puertas que los gritos.']] } },
        { id: 'revisar_fragmento_preparacion', label: 'Ir a revisar la ruta del cráter y el equipo para el fragmento', cost: 2, goto: 'crater',
          effects: revisarEfectos },
        { id: 'negociar_militares_preparacion', label: 'Hablar con la patrulla militar antes de que el cerco se cierre', cost: 1, goto: '__return__',
          check: { label: 'Persuasión (patrulla militar)', base: 38, threshold: 62,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'conocesCerco', value: 14, label: 'conoces los turnos del cerco' }, { item: 'datos', value: 14, label: 'los datos de Noa sobre el fragmento' }, { flag: 'familiaRefugio', value: 10, label: 'la familia te contó el cambio de turno' }, { flag: 'patrullaVecinos', value: 12, label: 'ya mediaste con una patrulla' }],
            successGoto: '__return__', failGoto: '__return__',
            successEffects: [['flag', 'oficialTeDebe'], ['flag', 'negociacionPreparacion'], ['clue', 'el cerco se cerrará del todo al amanecer del día 7 y alguien mirará a otro lado una vez'], ['fear', -6],
              ['log', 'narr', 'El cabo escucha sin quitarse las gafas de sol, mira hacia el brillo del bosque y baja la voz hasta convertirla en un hilo: «Al amanecer del día 7 esto se cierra, pero si traes algo que valga la pena yo miro a otro lado una vez, solo una». No es una puerta, pero es una grieta en la alambrada.']],
            failEffects: [['flag', 'negociacionPreparacion'], ['fear', 10], ['clock', 'cerco', 1],
              ['log', 'narr', 'La patrulla repite las órdenes por el altavoz y los vecinos se apartan con las cajas contra el pecho, mientras el cerco parece crecer un palmo más entre focos y alambradas. La facción militar no negocia hoy, así que tu salida tendrá que pasar por el fragmento, por el helicóptero o por una grieta que encuentres tú.']] } },
        { id: 'organizar_vecinos_preparacion', label: 'Organizar a los vecinos y levantar barricadas para la cuenta atrás', cost: 2, goto: '__return__',
          effects: [['flag', 'vecinosPreparados'], ['trust', 'marta', 12], ['trust', 'tomas', 12], ['trust', 'lucia', 8], ['fear', -10], ['stat', 'ayudaste', 'la preparación de los vecinos'],
            ['item', s.items.includes('tablones') ? 'comida' : 'tablones'],
            ['log', 'narr', 'Levantáis barricadas en los cruces, repartís turnos de guardia y dejáis rutas marcadas con tiza para quien tenga que correr cuando la horda se mueva. Al caer la tarde, el barrio sigue cercado y hambriento, pero ya no parece una trampa: parece una barricada con gente dentro que ha decidido ayudarse.']] },
      ]);
    },
  };
  SCENES.beat_cuenta = {
    title: 'Pero… la cuenta atrás', place: 'calle',
    art: art('peligro', ['zombi1', 'zombi2'], 'zombi2', '¡GRRR! ¡GRRR!', null),
    text: 'Durante el día 6, la horda deriva hacia el bosque siguiendo el pulso del fragmento y el ejército refuerza el cerco para cerrarlo al amanecer de mañana. Marta lo dice en la puerta del bar, con la cuchara en la mano como una batuta y la sopa humeando a su espalda: «Hoy se decide todo, porque mañana solo se cobra». Lo que te falte para apagar la piedra o para despegar en el helicóptero tendrás que conseguirlo hoy, o no lo conseguirás nunca.',
    options: [
      { id: 'preparar_final', label: 'Prepararte para ir hoy al cráter y cerrar el final', cost: 2, goto: 'crater', effects: [['place', 'crater']] },
      { id: 'preparar_heli', label: 'Preparar el helicóptero en el tejado', cost: 2, goto: 'tejado', effects: [['place', 'tejado']] },
      { id: 'buscar_falta', label: 'Buscar lo que te falta, sin parar', cost: 1, goto: '__return__', effects: [['fear', 6], ['clock', 'horda', 2]] },
      { id: 'despedirse', label: 'Despedirte de quien quede', cost: 1, goto: '__return__',
        effects: [['fear', -10], ['trust', 'marta', 10], ['trust', 'lucia', 10],
          ['log', 'narr', 'Te despides con abrazos apresurados y promesas que quizá caduquen al amanecer, mientras Marta reparte sopa y Lucía finge no llorar. Durante un momento, la ciudad cercada vuelve a parecer un barrio y no una trampa.']] },
    ],
  };

  // ================= RESOLUCIÓN DEL FINAL PRINCIPAL =================
  SCENES.sintesis = {
    title: 'Neutralizar el fragmento', place: 'crater',
    art: art('peligro', ['zombi1', 'zombi2'], 'meteorito', '¡PUM PUM PUM! ¡GRRR!', '¡No dejes que lleguen al contenedor!'),
    text: function (s) {
      var quien = s.cure.cientifica && s.npcs.noa.alive ? 'Noa lee la frecuencia en voz alta, con el gorro amarillo bien calado y la libreta temblándole entre las manos' :
        'Héctor sigue los datos de Noa paso a paso, con el mapa sujeto bajo una piedra y la barba llena de ceniza';
      return quien + ' mientras tú, con los guantes de plomo fríos y pesados, levantas el fragmento tibio y lo encierras en el contenedor hermético. El pulso acelera con furia, el brillo violeta tiñe la ceniza y la procesión de muertos rompe el círculo gimiendo, porque vienen a por su piedra y quien defiende la barricada eres tú.';
    },
    options: function (s) {
      var o = [
        combatOpt('defender_crater', 'Defender el contenedor mientras se apaga el pulso', 1, {
          enemy: 'La horda baja al cráter gimiendo a por su piedra', pulses: 10, noisePlace: 'crater', noise: 4,
          actions: acts(s, true), winGoto: 'final', partialGoto: 'final', loseGoto: 'bosque',
          winEffects: [['cure', 'sintetizada'], ['item', 'fragmento'], ['fear', -10],
            ['finish', { id: 'fragmento_neutralizado', title: 'El fragmento neutralizado', cause: 'Encerraste el fragmento en el contenedor, apagaste su pulso violeta y la horda perdió el norte entre los pinos, de modo que la ciudad cercada tuvo por fin una salida.' }]],
          partialEffects: [['cure', 'sintetizada'], ['health', -12], ['fear', 10],
            ['log', 'danger', 'El pulso del fragmento se apaga por fin, pero tú sales del cráter tocado, con la ropa rota y el contenedor abollado por las manos de la horda.'],
            ['finish', { id: 'fragmento_neutralizado', title: 'El fragmento neutralizado', cause: 'Encerraste el fragmento a golpes, con la horda gimiendo sobre la barricada y la ceniza pegada a la piel, hasta que el pulso se apagó y los muertos empezaron a dispersarse.' }]],
          loseEffects: [['health', -22, 'La horda llegó al contenedor antes de que el pulso se apagara y te apartó a golpes.'], ['fear', 18], ['place', 'bosque'],
            ['log', 'danger', 'La neutralización se interrumpe entre gemidos y ceniza levantada, pero no se pierde todo, porque los datos y el equipo quedan a salvo y, mientras quede luz antes del amanecer del día 7, todavía podrás intentarlo.']],
        }),
      ];
      if (s.items.includes('bengalas')) o.push({ id: 'bengalas_sintesis', label: 'Lanzar bengalas lejos del cráter y ganar minutos', cost: 1, goto: 'sintesis',
        if: function (st) { return st.items.includes('bengalas') && !st.flags.bengalasSintesis; },
        effects: [['removeItem', 'bengalas'], ['flag', 'bengalasSintesis'], ['fear', -8], ['noise', 'bosque', 3],
          ['log', 'mech', 'Las bengalas arden entre los pinos con una luz roja que tiñe el humo y parte de la horda deriva hacia ese falso amanecer, lejos del contenedor. Son minutos comprados con fuego, y huelen a pólvora y a esperanza.']] });
      if (s.items.includes('tablones')) o.push({ id: 'barricar_crater', label: 'Barricar el sendero con tablones', cost: 1, goto: 'sintesis',
        if: function (st) { return st.items.includes('tablones') && !st.flags.craterBarricado; },
        effects: [['removeItem', 'tablones'], ['flag', 'craterBarricado'], ['fear', -8], ['noise', 'crater', 2],
          ['log', 'mech', 'Levantas una barricada de tablones en el sendero y la procesión de muertos tardará más en llegar al cráter, aunque el martilleo resuena entre los pinos y llama a todo lo que aún quede gimiendo en el bosque.']] });
      o.push({ id: 'asegurar_contenedor', label: 'Aguantar el pulso y asegurar el contenedor', cost: 1, goto: 'sintesis',
        if: function (st) { return !st.flags.contenedorAsegurado; },
        effects: [['flag', 'contenedorAsegurado'], ['fear', -6],
          ['log', 'mech', 'Revisas los cierres del contenedor con los guantes de plomo, tensas las correas hasta que el metal cruje y te convences de que aguantará el pulso encerrado. Si tú aguantarás la horda, eso ya es otra historia.']] });
      o.push({ id: 'abortar_sintesis', label: 'Abortar y huir con los datos', cost: 1, goto: 'bosque',
        if: function (st) { return st.day < 7; },
        effects: [['fear', 8], ['place', 'bosque'], ['log', 'narr', 'Sales por el sendero del arroyo con los datos de Noa apretados contra el pecho y el barro pegado a las botas. El fragmento seguirá esperando en el cráter, pero la horda no esperará a que vuelvas.']] });
      o.push({ id: 'abortar_final', label: 'Abortar la neutralización porque ya no queda mañana para el fragmento', cost: 0, goto: 'final',
        if: function (st) { return st.day >= 7; },
        effects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Abortaste la neutralización al amanecer del día 7 y saliste del bosque con los datos de Noa contra el pecho, mientras el pulso del fragmento seguía llamando a los muertos a tu espalda.' }]] });
      return cap5(o);
    },
  };

  // ================= DESENLACE FORZADO / FINAL =================
  SCENES.amanecer_final = {
    title: 'Amanecer del día 7', place: 'calle',
    art: art('peligro', ['zombi1'], 'cerco', '¡ALTO! ¡GRRR!', null),
    text: function (s) {
      if (s.cure.sintetizada) return 'Amanece con el pulso del fragmento apagado y las radios despertando sin interferencias por primera vez en una semana, como si la ciudad volviera a respirar. El cerco tendrá que abrirse o explicar por qué encerró a un barrio entero con los muertos.';
      if (listo(s)) return 'Amanece el día 7 con el cerco cerrándose entre focos y alambradas, mientras la horda gime en el bosque alrededor del cráter. Tienes lo necesario para neutralizar el fragmento y solo unas horas robadas al ejército, así que la elección es sencilla y terrible: bajar al cráter o perder la ciudad.';
      if (heliListo(s)) return 'Amanece el día 7 con el cerco cerrándose bajo una luz gris y, en el tejado del hospital, el helicóptero espera con el depósito lleno, la batería instalada y el piloto mirando la escalera. Es ahora o nunca, porque la horda ya ha empezado a subir.';
      return 'Amanece el día 7 y el cerco se cierra del todo con un chirrido de vallas y órdenes gritadas por altavoz. Sin el fragmento neutralizado ni el helicóptero preparado, la ciudad queda atrapada entre la horda que sigue el pulso y el ejército que vigila la alambrada, y tú estás en medio con lo poco o mucho que hayas conseguido estos días.';
    },
    options: function (s) {
      var o = [];
      if (s.cure.sintetizada) {
        o.push({ id: 'entregar_amanecer', label: 'Entregar el contenedor y contar la historia entera', cost: 0, goto: 'final',
          effects: [['finish', { id: 'fragmento_neutralizado', title: 'El fragmento neutralizado', cause: 'Apagaste el pulso del fragmento y entregaste el contenedor cerrado, para que la ciudad cercada tuviera una salida y las radios volvieran a sonar sin interferencias.' }]] });
        o.push({ id: 'alejar_fragmento', label: 'Alejar el fragmento de la ciudad tú mismo', cost: 0, goto: 'final',
          effects: [['finish', { id: 'fragmento_alejado', title: 'El fragmento alejado', cause: 'Te llevaste la piedra lejos de la ciudad, encerrada en el contenedor y latiendo contra tu espalda, hasta un lugar donde su pulso ya no pudiera llamar a ningún muerto.' }]] });
        o.push({ id: 'quedarse_amanecer', label: 'Quedarte a reconstruir el barrio', cost: 0, goto: 'final',
          effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Con el pulso del fragmento apagado y el cerco empezando a abrirse, elegiste quedarte en el barrio para reconstruir entre barricadas caídas y vecinos que volvían a saludarse.' }]] });
        return o;
      }
      if (listo(s)) o.push({ id: 'ultima_sintesis', label: 'Bajar al cráter para la última neutralización del fragmento', cost: 0, goto: 'sintesis', effects: [] });
      if (heliListo(s)) o.push(combatOpt('despegue_final', 'Despegar en el helicóptero al amanecer', 0, {
        enemy: 'Los zombis suben la escalera del tejado al amanecer, gimiendo contra la puerta', pulses: 10, noisePlace: 'tejado', noise: 4,
        actions: acts(s, true), winGoto: 'final', partialGoto: 'final', loseGoto: 'final',
        winEffects: [['finish', { id: 'helicoptero', title: 'Huida en helicóptero', cause: 'Despegasteis al amanecer, con el cerco cerrándose debajo y los focos militares barriendo las calles, mientras el bosque seguía brillando en violeta a vuestra espalda.' }]],
        partialEffects: [['health', -12], ['finish', { id: 'helicoptero', title: 'Huida en helicóptero', cause: 'Despegasteis tocados, con la puerta del tejado cediendo bajo las manos muertas, pero el helicóptero se elevó y dejó atrás el cerco, la horda y el pulso del bosque.' }]],
        loseEffects: [['health', -22, 'La horda llegó al tejado antes del despegue, gimiendo por la escalera y arañando la puerta.'],
          ['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'El helicóptero no llegó a despegar porque la horda alcanzó el tejado antes de que el motor respondiera, y el cerco se cerró sobre la ciudad con vosotros dentro.' }]],
      }));
      // Aunque no prepares nada, siempre hay desenlace: cruzar o quedarse.
      o.push({ id: 'huir_cerco_final', label: 'Intentar cruzar el cerco', cost: 0, goto: 'final',
        check: { label: 'Huida final (cerco)', base: 34, threshold: 62,
          bonuses: [{ flag: 'conocesCerco', value: 16, label: 'conoces los turnos' }, { flag: 'oficialTeDebe', value: 22, label: 'el oficial te debe una' }, { item: 'mapa', value: 12, label: 'el mapa de Héctor' }, { tag: 'huida', value: 12, label: 'conoces el barrio y aún te quedan piernas para correr' }],
          successGoto: 'final', failGoto: 'final',
          successEffects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco sin apagar el pulso del fragmento, aprovechando el hueco que el miedo dejó en la alambrada, y la ciudad quedó atrás latiendo en violeta entre gemidos.' }]],
          failEffects: [['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'El cerco no se abrió para ti, ni con ruegos ni con la horda empujando a tu espalda, y los focos te devolvieron a las calles cercadas.' }]] } });
      o.push({ id: 'quedarse_final', label: 'Quedarte con los tuyos hasta el final', cost: 0, goto: 'final',
        effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Elegiste no dejar a nadie atrás y te quedaste con los tuyos tras la barricada, escuchando cómo el cerco se cerraba y cómo el bosque seguía llamando a los muertos.' }]] });
      if (!listo(s) && !heliListo(s)) o.push({ id: 'esconderse_final', label: 'Esconderte en el refugio y esperar lo que venga', cost: 0, goto: 'final',
        effects: [['finish', { id: 'cerco_amargo', title: 'El cerco', cause: 'Sin el fragmento neutralizado ni el helicóptero preparado, el cerco se cerró sobre la ciudad y el pulso violeta siguió latiendo en el bosque, llamando a la horda noche tras noche.' }]] });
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
      why: 'Noa queda atrapada en el bosque entre la procesión de muertos y su libreta de datos corre el mismo peligro que ella.',
      when: function (s) { return s.day === 4 && s.npcs.noa.alive; } },
    { id: 'hector_busca', kind: 'por_lo_tanto', once: true, scene: 'beat_busca',
      why: 'Héctor te busca con el mapa en la mano porque el fragmento seguirá llamando a la horda aunque tú decidas no mirar.',
      when: function (s) { return s.day >= 4 && !s.cure.verdad; } },
    { id: 'preparacion', kind: 'por_lo_tanto', once: true, scene: 'beat_preparacion',
      why: 'la escasez convierte el barrio en un trueque de favores, rutas y equipo, y preparar hoy una vía de salida puede decidir el amanecer del día 7.',
      when: function (s) { return s.day === 5; } },
    { id: 'cuenta_atras', kind: 'pero', once: true, scene: 'beat_cuenta',
      why: 'la horda deriva hacia el cráter y el cerco se prepara para cerrarse, así que ya no queda tiempo para aplazar la decisión.',
      when: function (s) { return s.day === 6; } },
  ];

  E.registerOrigin({
    id: 'meteorito', name: 'Meteorito', accent: '#9b5cff',
    startScene: 'inicio', startPlace: 'casa',
    npcs: NPCS, places: PLACES, items: ITEMS, scenes: SCENES, director: DIRECTOR,
    // Hilo principal para el diario: claves de state.cure con etiquetas propias.
    thread: [
      ['verdad', 'Has descubierto que el fragmento llama a los muertos con su pulso'],
      ['muestra', 'Has localizado el fragmento y sabes cómo llegar hasta el cráter'],
      ['cuaderno', 'Tienes los datos orbitales de Noa para apagar el pulso'],
      ['cientifica', 'Noa se ha comprometido a apagar el fragmento contigo'],
      ['alternativa', 'Héctor, el guarda forestal, está dispuesto a hacerlo contigo'],
      ['laboratorio', 'El equipo para neutralizar el fragmento está preparado'],
      ['sintetizada', 'El fragmento ha quedado encerrado y su pulso se ha apagado'],
    ],
    routes: {
      principal: 'Puedes neutralizar o alejar el fragmento si lo localizas en el cráter, consigues los datos de Noa, la comprometes a ella o convences a Héctor y preparas los guantes de plomo y el contenedor hermético antes de que la horda cierre el círculo.',
      helicoptero: 'Puedes huir en el helicóptero del hospital si consigues combustible, instalas una batería de arranque y convences a Darío de que pilote la salida, o a Héctor con su licencia de ultraligero si Darío no puede hacerlo.',
      cerco: 'Si no preparas ninguna salida, al amanecer del día 7 solo te quedará intentar cruzar el cerco entre focos y alambradas o quedarte con los tuyos tras la barricada.',
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
