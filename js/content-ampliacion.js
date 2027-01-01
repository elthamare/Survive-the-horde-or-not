// ¡Que vienen! 4.0 — ampliación a siete días (1 ene 2027).
// Personajes, lugares y subtramas comunes a los tres orígenes: Vera, Mateo
// y Clara, con variantes «iguales pero diferentes», para que los días de
// convivencia y preparación tengan gente e historias propias.
(function (root) {
  'use strict';
  var E = root.QueVienen4;
  if (!E && typeof require !== 'undefined') E = require('./engine.js');

  function exits(list) {
    return list.map(function (x) {
      var label = x[2] || (/^el /.test(x[1]) ? 'Ir al ' + x[1].slice(3) : 'Ir a ' + x[1]);
      return { id: 'ir_' + x[0], label: label, cost: x[3] || 1, move: true,
        goto: x[0], effects: [['place', x[0]]] };
    });
  }
  function registrar(s, place, loot, label) {
    var p = s.places[place];
    if (!p || p.looted >= loot.length) return null;
    var item = loot[p.looted];
    return { id: 'registrar_' + place,
      label: label + (p.looted === 1 ? ' (ya revolviste aquí y queda poco)' : p.looted >= 2 ? ' (ya casi no queda nada)' : ''),
      cost: 2, goto: place,
      effects: [['loot', place], ['noise', place, E.hasTag(s, 'barrio') ? 1 : 2]]
        .concat(item ? [['item', item]] : [['log', 'info', 'Solo encuentras polvo, papeles húmedos y ese olor dulzón de la carne muerta que se cuela por cualquier rendija cuando la horda ha pasado cerca.']]) };
  }
  function originLine(s, lab, met, gri) {
    return s.origin === 'laboratorio' ? lab : s.origin === 'meteorito' ? met : gri;
  }
  function weatherLine(s) {
    var w = E.weatherOf(s);
    return w.id === 'despejado' ? '' : ' ' + w.line;
  }

  var NPCS = {
    vera: { name: 'Vera, la electricista de la subestación', trust0: 42,
      look: 'Lleva el chaleco naranja, la linterna frontal encendida incluso de día y unos alicates aislados que maneja como si fueran dedos extra.',
      fear: 'Teme que la ciudad se quede a oscuras del todo y que, en esa oscuridad, nadie distinga a los vivos de los muertos.',
      secret: 'Ha estado desviando energía de la planta al refugio sin decirlo a nadie, porque sabe que el ejército cortaría el cable en cuanto lo supiera.' },
    mateo: { name: 'Mateo, el conductor de autobús', trust0: 48,
      look: 'Su barba canosa y su mono azul huelen a gasoil, a lluvia y a rutas hechas mil veces con la ciudad dormida.',
      fear: 'Teme dejar a alguien atrás en una parada cuando llegue el momento de arrancar.',
      secret: 'Guarda combustible y una ruta de evacuación dibujada de memoria, pero no se atreve a usarla sin saber a quién puede llevarse.' },
    clara: { name: 'Clara, la cuidadora de la residencia', trust0: 52,
      look: 'Su bufanda roja se ve desde el fondo del pasillo, y sus manos saben calmar a una persona aterrada antes de que encuentre las palabras.',
      fear: 'Teme que los mayores a los que cuida mueran solos, escuchando gemidos al otro lado de una puerta cerrada.',
      secret: 'Esconde a dos residentes mordidos que aún hablan y lloran, porque no ha sido capaz de entregarlos ni de abandonarlos.' },
  };
  var PLACES = {
    barrio: { name: 'Calles del barrio', known0: true, x: 1, y: 1 },
    subestacion: { name: 'Subestación de Vera', x: 0, y: 1 },
    cochera: { name: 'Cochera de Mateo', x: 1, y: 0 },
    residencia: { name: 'Residencia de Clara', x: 2, y: 0 },
    mercado: { name: 'Mercado de trueque', x: 3, y: 0 },
  };
  var ITEMS = {
    fusible: { name: 'Fusible industrial', desc: 'Es un fusible pesado y tibio, capaz de devolver la luz a un refugio entero o de quemarte los dedos si lo colocas con prisa.' },
    mapa_ruta: { name: 'Ruta dibujada a mano', desc: 'Mateo ha dibujado callejones, patios y una salida que no aparece en los mapas del cerco, con cruces donde la horda suele amontonarse.' },
    manta: { name: 'Manta gruesa', desc: 'Huele a residencia y a jabón barato, pero abriga de verdad y puede tapar una ventana para que la luz no delate a quien duerme dentro.' },
  };

  function scenesFor(origin) {
    var S = {};

    S.barrio = {
      title: 'Calles del barrio', place: 'barrio',
      art: function (s) { return { priority: s.day >= 4 ? 'peligro' : 'estancia', actors: s.day >= 4 ? ['zombi1'] : [], image: 'calle', ono: s.day >= 4 ? '¡GRRR…' : null, bubble: null }; },
      text: function (s) {
        var base = s.day <= 1
          ? 'Las calles del barrio todavía conservan la forma de una vida normal, con persianas a medio bajar y vecinos que se miran como si cada rostro pudiera cambiar de golpe. Entre la subestación, la cochera y la residencia, la gente empieza a organizarse sin que nadie lo haya ordenado.'
          : s.day <= 3
          ? 'El barrio ha aprendido a funcionar como un refugio grande y cansado, con turnos de guardia en las esquinas, trueques en los portales y barricadas hechas de contenedores y muebles. La horda gime más allá de las vallas, pero aquí dentro la convivencia también pide decisiones.'
          : s.day <= 5
          ? 'En las calles del barrio ya nadie finge que esto vaya a arreglarse solo, porque cada grupo prepara su salida y cada favor se apunta en una libreta invisible. La luz parpadea, los motores se prueban en voz baja y los mayores miran desde las ventanas como faros cansados.'
          : 'El barrio contiene la respiración en la cuenta atrás, con las barricadas reforzadas y las mochilas preparadas junto a las puertas. Fuera, el cerco y la horda se reparten la noche, y dentro cada vecino sabe que mañana alguien no estará.';
        return base + weatherLine(s);
      },
      options: function (s) {
        var o = exits([['subestacion', 'la subestación'], ['cochera', 'la cochera'], ['residencia', 'la residencia']]);
        if (s.day >= 3) o.push({ id: 'ir_mercado', label: 'Ir al mercado de trueque del patio', cost: 1, move: true, goto: 'mercado', effects: [['place', 'mercado']] });
        o.push({ id: 'ir_calle_barrio', label: 'Volver a la calle principal', cost: 1, move: true, goto: 'calle', effects: [['place', 'calle']] });
        return o.slice(0, 5);
      },
    };

    S.mercado = {
      title: 'Mercado de trueque', place: 'mercado',
      art: { priority: 'npc', actors: ['mateo', 'clara'], image: 'colegio', ono: '¡CAMBIO! ¡CAMBIO!', bubble: 'Sin gritos. Que nos oyen.' },
      text: function (s) {
        return 'El patio se ha convertido en un mercado de trueque sin gritos, donde las latas cambian de manos junto a vendas, pilas y promesas que valen menos cada día. ' +
          originLine(s,
            'Un vecino ofrece reactivos robados de una furgoneta y otro jura que vio salir a Elena por una puerta que no existe en los planos.',
            'Alguien cambia guantes gruesos por comida y una mujer asegura que el pulso del fragmento se oye más fuerte cuando el viento viene del bosque.',
            'Entre mantas y velas, un hombre vende sal gruesa como si fuera oro y una anciana pregunta, muy seria, si alguien ha oído recitar a los muertos.') +
          ' Todo el mundo mira lo que llevas en la mochila antes de mirarte a la cara.' + weatherLine(s);
      },
      options: function (s) {
        var o = [];
        if (!s.flags.truequeComida) o.push({ id: 'trueque_comida', label: 'Cambiar una promesa de ayuda por comida y vendas', cost: 1, goto: 'mercado',
          effects: [['flag', 'truequeComida'], ['item', 'comida'], ['item', 'vendas'], ['stat', 'promesas', 'ayudar en el mercado de trueque'],
            ['log', 'narr', 'La tendera improvisada te entrega comida y vendas y apunta tu nombre en un cartón, porque en el mercado del cerco una promesa también es moneda y las deudas se cobran aunque la horda llame a la puerta.']] });
        if (s.items.includes('comida') && !s.flags.truequeRadio) o.push({ id: 'trueque_radio', label: 'Cambiar comida por una radio que aún funciona', cost: 1, goto: 'mercado',
          effects: [['removeItem', 'comida'], ['item', 'radio'], ['flag', 'truequeRadio'],
            ['log', 'narr', 'Entregas la comida y recibes una radio pequeña que escupe estática, locuciones cortadas y, de vez en cuando, una voz humana que todavía intenta ordenar el fin del mundo.']] });
        if (!s.flags.rumorMercado) o.push({ id: 'rumor_mercado', label: 'Escuchar los rumores sin comprar nada', cost: 1, goto: 'mercado',
          effects: [['flag', 'rumorMercado'], ['log', 'narr', 'Escuchas tres versiones del mismo miedo y una cuarta que podría ser verdad, porque en una ciudad cercada los rumores también se contagian y algunos muerden.']] });
        o.push({ id: 'volver_barrio_mercado', label: 'Volver a las calles del barrio', cost: 1, move: true, goto: 'barrio', effects: [['place', 'barrio']] });
        return o.slice(0, 5);
      },
    };

    S.subestacion = {
      title: 'Subestación de Vera', place: 'subestacion',
      art: function (s) { return { priority: 'npc', actors: ['vera'], image: 'vera', ono: '¡BZZZT!', bubble: s.day >= 5 ? 'Esta noche decidimos quién tiene luz.' : 'No toques eso. Todavía respira.' }; },
      text: function (s) {
        if (!s.npcs.vera.alive) return 'La subestación zumba sin nadie que la entienda, con cables pelados colgando como lianas y una luz roja parpadeando sobre la valla. Sin Vera, cada interruptor parece una trampa y cada silencio, una avería que espera su momento.';
        return 'La subestación huele a ozono, a metal caliente y a lluvia sobre cables viejos. Vera trabaja con la linterna frontal encendida y los alicates en la mano, escuchando el zumbido de los transformadores como quien toma el pulso a un enfermo. «La ciudad no está muerta del todo mientras esto suene», dice sin mirarte. ' +
          originLine(s,
            '«La planta consumía energía como si escondiera un sol pequeño, y la noche del escape hubo un pico que no sale en ningún parte».',
            '«Cada vez que el pulso del bosque aprieta, aquí las luces tiemblan al mismo ritmo, y eso no es una avería normal».',
            '«Cuando las campanas suenan sin viento, los cables cantan bajito, como si la llamada también quisiera entrar por la corriente».') +
          weatherLine(s);
      },
      options: function (s) {
        var o = [];
        if (s.npcs.vera.alive && !s.flags.veraConocida) o.push({ id: 'hablar_vera', label: 'Preguntarle qué mantiene encendido y a quién', cost: 1, goto: 'subestacion',
          effects: [['met', 'vera'], ['flag', 'veraConocida'], ['trust', 'vera', 10],
            ['log', 'narr', 'Vera te enseña el cuadro de mandos y te lo explica sin adornos: hay energía para el refugio, para el hospital o para esconderos, pero no para todo a la vez. En su voz no hay heroísmo, solo cansancio y una precisión que da confianza.']] });
        if (s.npcs.vera.alive && s.day >= 2 && !s.flags.veraReparada) o.push({ id: 'ayudar_vera', label: 'Ayudarla a reparar el cuadro principal', cost: 2, goto: 'subestacion',
          effects: [['met', 'vera'], ['flag', 'veraReparada'], ['item', 'fusible'], ['trust', 'vera', 18], ['stat', 'ayudaste', 'Vera en la subestación'], ['noise', 'subestacion', 1],
            ['log', 'narr', 'Trabajáis entre chispas y olor a cable quemado hasta que una fila de luces despierta en el barrio y alguien, a lo lejos, aplaude una sola vez antes de acordarse de la horda. Vera te entrega un fusible industrial y dice: «Guárdalo, que la última noche siempre pide repuestos».']] });
        if (s.npcs.vera.alive && s.day >= 5 && s.flags.veraReparada && !s.flags.veraDecision) o.push({ id: 'vera_decision', label: 'Decidir con Vera quién tendrá luz la última noche', cost: 1, goto: 'subestacion',
          effects: [['flag', 'veraDecision'], ['flag', 'energiaPlan'], ['trust', 'vera', 12], ['fear', -8],
            ['log', 'narr', 'Repartís la energía como quien reparte pan en un asedio: un poco para el refugio, un poco para vuestro plan y oscuridad para las calles por donde la horda suele bajar. No es justo, pero es una decisión tomada por personas y no por el pánico.']] });
        if (s.npcs.vera.alive && !s.companion && s.npcs.vera.trust >= 55 && s.day >= 2) o.push({ id: 'vera_acompana', label: 'Pedirle a Vera que venga contigo', cost: 1, goto: 'subestacion',
          effects: [['companion', 'vera'], ['log', 'narr', 'Vera deja el cuadro en automático, se cuelga la mochila de herramientas y asiente: «Si la ciudad se apaga, que al menos nos pille moviéndonos».']] });
        var r = registrar(s, 'subestacion', ['linterna', 'tablones', null], 'Registrar el almacén de cables y herramientas');
        if (r) o.push(r);
        o.push({ id: 'volver_barrio_sub', label: 'Volver a las calles del barrio', cost: 1, move: true, goto: 'barrio', effects: [['place', 'barrio']] });
        return o.slice(0, 5);
      },
    };

    S.cochera = {
      title: 'Cochera de Mateo', place: 'cochera',
      art: function (s) { return { priority: 'npc', actors: ['mateo'], image: 'mateo', ono: '¡CLANC!', bubble: s.day >= 5 ? 'La última ruta se prepara hoy.' : 'Este trasto aún puede sacarnos.' }; },
      text: function (s) {
        if (!s.npcs.mateo.alive) return 'La cochera conserva el olor a gasoil y a lluvia, pero el autobús espera con las puertas abiertas y nadie al volante. En el salpicadero, una ruta dibujada a mano se riza por la humedad, como una promesa que llegó tarde.';
        return 'La cochera huele a gasoil, a goma caliente y a café recalentado en un termo abollado. Mateo trabaja bajo el autobús con la llave inglesa en la mano y la barba canosa llena de polvo, mientras fuera la horda arrastra los pies por la calle de atrás. «Conozco cada atajo, cada patio y cada semáforo que ya no manda nada», dice. ' +
          originLine(s,
            '«La noche del escape vi salir furgonetas de la planta por una puerta que no sale en los planos, y todavía me pregunto qué llevaban dentro».',
            '«Cuando el pulso aprieta, los muertos se ordenan hacia el bosque como pasajeros que hubieran oído su parada».',
            '«He llevado a gente que recitaba dormida en el asiento de atrás, y te juro que el autobús parecía escucharlos».') +
          weatherLine(s);
      },
      options: function (s) {
        var o = [];
        if (s.npcs.mateo.alive && !s.flags.mateoConocido) o.push({ id: 'hablar_mateo', label: 'Preguntarle por su ruta de evacuación', cost: 1, goto: 'cochera',
          effects: [['met', 'mateo'], ['flag', 'mateoConocido'], ['trust', 'mateo', 10],
            ['log', 'narr', 'Mateo despliega un plano manchado de grasa y marca con el dedo patios, callejones y una salida que el cerco vigila mal a ciertas horas. «No es una puerta», dice, «es una costumbre de la ciudad que el ejército todavía no ha aprendido».']] });
        if (s.npcs.mateo.alive && s.day >= 2 && !s.flags.mateoRuta) o.push({ id: 'ayudar_mateo', label: 'Ayudarle a dejar el vehículo listo para salir', cost: 2, goto: 'cochera',
          effects: [['met', 'mateo'], ['flag', 'mateoRuta'], ['item', 'mapa_ruta'], ['trust', 'mateo', 18], ['stat', 'ayudaste', 'Mateo en la cochera'], ['noise', 'cochera', 2],
            ['log', 'narr', 'El motor tose, se ahoga y por fin ruge con una alegría obscena en mitad del silencio cercado. Mateo apaga enseguida y te entrega la ruta dibujada a mano: «Ahora ya no es solo mi plan, también es el tuyo».']] });
        if (s.npcs.mateo.alive && s.day >= 5 && s.flags.mateoRuta && !s.flags.mateoDecision) o.push({ id: 'mateo_decision', label: 'Decidir a quién llevará la última ruta', cost: 1, goto: 'cochera',
          effects: [['flag', 'mateoDecision'], ['flag', 'vehiculoListo'], ['trust', 'mateo', 12], ['stat', 'ayudaste', 'la última ruta de Mateo'], ['fear', -6],
            ['log', 'narr', 'Hacéis la lista en voz baja, nombre a nombre, mientras fuera un muerto golpea la persiana sin convicción. No caben todos y decirlo en voz alta duele, pero Mateo escribe los nombres con letra firme y promete no dejar a nadie en la parada si puede evitarlo.']] });
        if (s.npcs.mateo.alive && !s.companion && s.npcs.mateo.trust >= 55 && s.day >= 2) o.push({ id: 'mateo_acompana', label: 'Pedirle a Mateo que venga contigo', cost: 1, goto: 'cochera',
          effects: [['companion', 'mateo'], ['log', 'narr', 'Mateo se limpia las manos en el mono, guarda la llave inglesa como quien guarda una espada y dice: «Vamos, que las rutas se enfrían si nadie las camina».']] });
        var r = registrar(s, 'cochera', ['comida', 'tablones', null], 'Registrar el taller y los armarios de la cochera');
        if (r) o.push(r);
        o.push({ id: 'volver_barrio_cochera', label: 'Volver a las calles del barrio', cost: 1, move: true, goto: 'barrio', effects: [['place', 'barrio']] });
        return o.slice(0, 5);
      },
    };

    S.residencia = {
      title: 'Residencia de Clara', place: 'residencia',
      art: function (s) { return { priority: 'npc', actors: ['clara'], image: 'clara', ono: s.day >= 4 ? '¡TOC… TOC…' : null, bubble: s.day >= 5 ? 'Esta noche nadie duerme solo.' : 'Despacio. Aquí la gente escucha todo.' }; },
      text: function (s) {
        if (!s.npcs.clara.alive) return 'La residencia guarda sillones vacíos, mantas dobladas y un silencio demasiado ordenado para ser paz. Sin Clara, cada puerta cerrada parece esconder a alguien que ya no puede pedir ayuda.';
        return 'La residencia huele a jabón, a sopa aguada y a ropa limpia guardada demasiado tiempo. Clara se mueve entre sillones y camas con su bufanda roja al cuello, arropando, escuchando y poniendo nombres a cada miedo para que no crezca en la oscuridad. «Ellos ya saben lo que es una guerra», dice mirando a los mayores. «Lo que no saben es si esta vez alguien se quedará con ellos». ' +
          originLine(s,
            '«Uno de nuestros residentes trabajó en la planta hace años y lleva dos noches diciendo que aquel olor ya lo conocía».',
            '«Cuando el pulso del bosque aprieta, los mayores se despiertan a la vez y miran hacia la ventana, como si algo los llamara por su nombre».',
            '«Hay una residente que recita dormida en una lengua que no conoce despierta, y cada noche recita un poco mejor».') +
          weatherLine(s);
      },
      options: function (s) {
        var o = [];
        if (s.npcs.clara.alive && !s.flags.claraConocida) o.push({ id: 'hablar_clara', label: 'Preguntarle qué necesitan de verdad', cost: 1, goto: 'residencia',
          effects: [['met', 'clara'], ['flag', 'claraConocida'], ['trust', 'clara', 12],
            ['log', 'narr', 'Clara no te pide milagros, porque conoce demasiado bien el precio de pedirlos. Te pide agua, medicinas, mantas y que alguien haga guardia sin dormirse, y mientras lo dice una anciana le aprieta la mano como quien se agarra a la orilla.']] });
        if (s.npcs.clara.alive && s.day >= 2 && !s.flags.claraAyudada) o.push({ id: 'ayudar_clara', label: 'Ayudarla con la guardia, la cena y las medicinas', cost: 2, goto: 'residencia',
          effects: [['met', 'clara'], ['flag', 'claraAyudada'], ['item', 'manta'], ['trust', 'clara', 18], ['stat', 'ayudaste', 'Clara y la residencia'], ['fear', -10],
            ['log', 'narr', 'Repartes sopa, cambias vendas y escuchas historias que empiezan en otra guerra y terminan en esta, mientras fuera la horda prueba las persianas con dedos torpes. Clara te entrega una manta gruesa y dice: «Para que duermas como una persona, no como un fugitivo».']] });
        if (s.npcs.clara.alive && s.day >= 4 && !s.flags.claraCrisis) o.push({ id: 'clara_crisis', label: 'Quedarte a proteger la residencia esta noche', cost: 2, goto: 'residencia',
          effects: [['flag', 'claraCrisis'], ['flag', 'refugioProtegido'], ['trust', 'clara', 16], ['stat', 'ayudaste', 'la residencia en su peor noche'], ['noise', 'residencia', 2], ['fear', 6],
            ['log', 'narr', 'La noche se llena de arañazos en las persianas y de respiraciones contenidas al otro lado de la barricada. Clara pasa lista en voz baja, nombre a nombre, y cada respuesta, por débil que sea, suena a victoria contra la carne muerta.']] });
        if (s.npcs.clara.alive && !s.companion && s.npcs.clara.trust >= 58 && s.day >= 3) o.push({ id: 'clara_acompana', label: 'Pedirle a Clara que venga contigo', cost: 1, goto: 'residencia',
          effects: [['companion', 'clara'], ['log', 'narr', 'Clara deja la lista de turnos en manos de la residente más terca, se ajusta la bufanda roja y te sigue: «Si voy contigo es para que volvamos a por ellos, que conste».']] });
        var r = registrar(s, 'residencia', ['vendas', 'comida', null], 'Registrar la enfermería y la despensa');
        if (r) o.push(r);
        o.push({ id: 'volver_barrio_residencia', label: 'Volver a las calles del barrio', cost: 1, move: true, goto: 'barrio', effects: [['place', 'barrio']] });
        return o.slice(0, 5);
      },
    };
    return S;
  }

  Object.keys(E.ORIGINS).forEach(function (origin) {
    var def = E.ORIGINS[origin];
    Object.assign(def.npcs, JSON.parse(JSON.stringify(NPCS)));
    Object.assign(def.places, JSON.parse(JSON.stringify(PLACES)));
    Object.assign(def.items, JSON.parse(JSON.stringify(ITEMS)));
    Object.assign(def.scenes, scenesFor(origin));
    // Acceso desde calle y colegio sin pasar de cinco opciones: la salida
    // al barrio sustituye a la última salida si la escena ya viene llena.
    ['colegio', 'biblioteca', 'farmacia', 'bosque'].forEach(function (sceneId) {
      var sc = def.scenes[sceneId];
      if (!sc || typeof sc.options !== 'function' || sc._barrioWrapped) return;
      var original = sc.options;
      sc.options = function (s) {
        var opts = original(s).slice();
        if (s.day < 1 || opts.some(function (o) { return o.goto === 'barrio'; })) return opts;
        var opt = { id: 'ir_barrio', label: 'Ir a las calles del barrio', cost: 1, move: true,
          goto: 'barrio', effects: [['place', 'barrio']] };
        if (opts.length < 5) opts.push(opt); // nunca tapa una salida del hilo principal
        return opts;
      };
      sc._barrioWrapped = true;
    });
  });
})(typeof window !== 'undefined' ? window : globalThis);
