// ¡Que vienen! 4.0 — ampliación a siete días (1 ene 2027).
// Personajes, lugares y subtramas comunes a los tres orígenes: Vera, Mateo
// y Clara, con variantes «iguales pero diferentes», para que los días de
// convivencia y preparación tengan gente e historias propias.
//
// Cierre de historias (aprobado por Ithmn): Vera, Mateo y Clara afectan a
// los desenlaces con tres finales comunes propios —salir en el vehículo de
// Mateo, quedarse defendiendo el refugio con Clara y tratar con los
// militares entregando lo que sabes—. Cada final exige su cadena completa
// de preparación; lo conocido pero incompleto se muestra bloqueado con su
// motivo, y lo no descubierto ni se nombra. Las rutas vehiculo, refugio y
// militares entran en el azar del motor: si salen tardías, falta una pieza,
// una guardia o un favor que hay que resolver antes, nunca se cierran.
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
  // Máximo cinco opciones, garantizando al menos una salida si la hay.
  function cap5(o) {
    if (o.length <= 5) return o;
    var nonExit = o.filter(function (x) { return !x.move; });
    var exit = o.filter(function (x) { return x.move; });
    var out = nonExit.slice(0, exit.length >= 3 ? 2 : exit.length === 2 ? 3 : exit.length ? 4 : 5);
    return out.concat(exit.slice(0, 5 - out.length));
  }
  function originLine(s, lab, met, gri) {
    return s.origin === 'laboratorio' ? lab : s.origin === 'meteorito' ? met : gri;
  }
  function weatherLine(s) {
    var w = E.weatherOf(s);
    return w.id === 'despejado' ? '' : ' ' + w.line;
  }
  // ---- Contrato del motor: conocimiento, azar de rutas y preparación ----
  function know(s, c, min) { return E.know ? E.know(s, c, min) : ((s.knowledge && s.knowledge[c]) || 0) >= (min || 1); }
  function routeTardia(s, id) { return E.routeMode ? E.routeMode(s, id) === 'tardia' : false; }
  function routeDay(s, id) { return E.routeDay ? E.routeDay(s, id) : 0; }
  function routeAbierta(s, id) { return !routeTardia(s, id) || s.day >= routeDay(s, id); }
  function prepared(s, k) { return !!((s.prepared && s.prepared[k]) || s.flags[k]); }
  // Concepto principal de cada origen: lo que de verdad sabes y podrías
  // entregar a los militares. Coordinado con los archivos de cada origen.
  function conceptoOrigen(s) {
    return s.origin === 'laboratorio' ? 'cura' : s.origin === 'meteorito' ? 'fragmento' : 'ritual';
  }
  // El laboratorio nombra su verdad «verdad» y su ruta «cura»: para el
  // trato vale cualquiera de los dos, siempre que sea conocimiento real.
  function candidatosOrigen(s) {
    return s.origin === 'laboratorio' ? ['cura', 'verdad'] : [conceptoOrigen(s)];
  }
  function sabeOrigen(s, min) {
    return candidatosOrigen(s).some(function (c) { return know(s, c, min); });
  }
  function conceptoSabido(s) {
    var cs = candidatosOrigen(s);
    for (var i = 0; i < cs.length; i++) if (know(s, cs[i], 2)) return cs[i];
    return cs[0];
  }
  // Solo vale como prueba lo que prueba algo: los frascos de Lucía o un
  // recipiente vacío no le dicen nada a un oficial, así que no están aquí.
  function objetoClave(s) {
    var candidatos = s.origin === 'laboratorio' ? ['cuaderno', 'muestra']
      : s.origin === 'meteorito' ? ['datos', 'fragmento']
      : ['grimorio', 'transcripcion'];
    for (var i = 0; i < candidatos.length; i++) {
      var id = candidatos[i];
      if (!s.items.includes(id)) continue;
      // Un cuaderno ilegible o una muestra estropeada ya no prueban nada
      // ante un parte: el oficial los miraría y negaría despacio.
      if (id === 'cuaderno' && s.flags.cuadernoDanado) continue;
      if (id === 'muestra' && s.flags.muestraDanada) continue;
      return id;
    }
    return null;
  }
  function motivacionObjeto(s, objeto) {
    var tabla = {
      cuaderno: {
        quiere: 'El oficial no mira tu cara: mira el cuaderno de Elena. Tiene órdenes de recuperar los papeles de la planta antes de que el convoy se mueva, porque en esas páginas hay horas, nombres y firmas que prueban qué escapó y quién lo dejó escapar. Con esa prueba puede obligar a sus superiores a abrir un corredor de evacuación o, si le conviene más, enterrarla y que la culpa muera dentro de la ciudad cerrada. En los dos casos, el cuaderno vale una puerta.',
        coste: 'Pero si se lo entregas, Elena y Lucía se quedan sin los datos que necesitan para intentar la cura: sales tú, y la ciudad se queda sin esa salida.',
        costeCorto: 'y renunciar a la cura',
        final: 'Entregaste el cuaderno de Elena y el oficial lo guardó contra el pecho como quien guarda una granada con la anilla floja: con esas horas, nombres y firmas podía forzar un corredor o enterrar la culpa, y en los dos casos le convenía que cruzaras y callaras. La valla se abrió para ti. Detrás quedó una ciudad sin los datos de su cura, y ese fue el precio exacto de tu puerta.' },
      muestra: {
        quiere: 'El oficial reconoce la etiqueta azul del vial antes de que digas nada. Tiene órdenes de recuperar cualquier muestra de la planta: es la prueba física de lo que escapó, lo único que sus superiores no pueden desmentir en un parte. Con el vial en la mano puede exigir un corredor de evacuación o esconder la evidencia; en los dos casos, le conviene que cruces.',
        coste: 'Pero si se lo entregas, Elena se queda sin la muestra que necesita para intentar la cura: sales tú, y la ciudad se queda sin esa salida.',
        costeCorto: 'y renunciar a la cura',
        final: 'Entregaste el vial de la etiqueta azul y el oficial lo envolvió con un cuidado que no había tenido con nadie en la valla: era la prueba física de lo que escapó, y con ella podía forzar un corredor o enterrar la evidencia. La valla se abrió para ti. Detrás quedó una ciudad sin la muestra de su cura, y ese fue el precio exacto de tu puerta.' },
      datos: {
        quiere: 'El oficial hojea la libreta de Noa y se detiene en las horas y las flechas. Sus órdenes hablan de «material de observación» y de un pulso que sus radios también captan: con esos datos puede justificar ante sus superiores mover a sus hombres o evacuar un sector, y sin ellos solo tiene miedo y órdenes contradictorias. La libreta vale una puerta porque convierte su miedo en un parte que alguien tendrá que firmar.',
        coste: 'Pero si se la entregas, Noa y Héctor pierden los datos que necesitan para apagar lo que cayó: sales tú, y el bosque sigue llamando a los muertos.',
        costeCorto: 'y renunciar a apagar lo que cayó',
        final: 'Entregaste la libreta de Noa y el oficial la guardó junto a sus partes como quien guarda la única frase que puede salvarle el mando: con esas horas y flechas podía mover a sus hombres o evacuar un sector. La valla se abrió para ti. Detrás, el bosque siguió llamando a los muertos sin los datos que podían apagarlo, y ese fue el precio exacto de tu puerta.' },
      fragmento: {
        quiere: 'El oficial oye el pulso a través del recipiente antes de verlo, y da un paso atrás que sus soldados fingen no haber visto. Tiene órdenes de incautar cualquier resto de lo que cayó: sus superiores quieren estudiarlo, enterrarlo o culpar a alguien con él, pero sobre todo quieren que deje de estar en manos de un civil dentro de la ciudad cerrada. Entregárselo es quitarse de encima lo que atrae a la horda, y él lo sabe.',
        coste: 'Pero si se lo entregas, ya no podrás encerrarlo ni apagarlo tú: sales tú, y lo que cayó queda en manos de quienes cerraron la ciudad.',
        costeCorto: 'y dejarlo en sus manos',
        final: 'Entregaste lo que cayó, encerrado en su recipiente, y el oficial lo recibió con las dos manos y la cara de quien sostiene algo que respira. Sus órdenes decían incautarlo, y a cambio la valla se abrió para ti. Detrás quedó el bosque, la horda y un pulso que ahora latía en manos militares, y ese fue el precio exacto de tu puerta.' },
      grimorio: {
        quiere: 'El oficial no quiere tocar el grimorio, y aun así no puede dejar de mirarlo. Sus órdenes, escritas por alguien que no se atrevió a nombrar el libro, mandan incautar «el volumen» y quemarlo lejos de la ciudad: ha oído a sus propios soldados recitar dormidos y sabe que mientras ese libro siga dentro, la llamada seguirá teniendo una puerta. Quitarlo de la ciudad le vale más que tu paso.',
        coste: 'Pero si se lo entregas, nadie podrá leer el contrahechizo: sales tú, y la llamada se queda con la ciudad entera.',
        costeCorto: 'y renunciar al contrahechizo',
        final: 'Entregaste el grimorio y el oficial lo envolvió en una manta sin tocar la piel de la cubierta, como quien transporta un animal dormido. Sus órdenes mandaban incautarlo y quemarlo lejos de la ciudad, y a cambio la valla se abrió para ti. Detrás quedaron las campanas, la llamada y una ciudad sin contrahechizo, y ese fue el precio exacto de tu puerta.' },
      transcripcion: {
        quiere: 'El oficial lee la primera línea de la transcripción y la aparta de sí como si quemara. No entiende las palabras, pero ha oído a sus soldados recitar dormidos y sus órdenes mandan incautar cualquier copia de «la última página»: con ella puede quemar la prueba o entregarla a quien sepa leerla, y en los dos casos le conviene que salgas de su valla.',
        coste: 'Pero si se la entregas, la voz que iba a leer el contrahechizo se queda sin página: sales tú, y la llamada se queda con la ciudad entera.',
        costeCorto: 'y renunciar al contrahechizo',
        final: 'Entregaste la transcripción y el oficial la guardó en un sobre de partes sin volver a mirarla, como quien sella algo que respira. Sus órdenes mandaban incautar cualquier copia de la última página, y a cambio la valla se abrió para ti. Detrás quedaron las campanas, la llamada y una ciudad sin contrahechizo, y ese fue el precio exacto de tu puerta.' },
    };
    return tabla[objeto] || null;
  }
  function nombreObjeto(s, id) {
    var def = E.ORIGINS[s.origin];
    return (def && def.items && def.items[id] && def.items[id].name) || id;
  }

  // ---- Cadenas de los tres finales comunes ----
  function faltaVehiculo(s) {
    var falta = [];
    if (!s.npcs.mateo || !s.npcs.mateo.alive) falta.push('Mateo ya no puede conducir a nadie');
    else if (!s.flags.mateoConocido && !(s.npcs.mateo && s.npcs.mateo.met)) falta.push('todavía no conoces a Mateo ni su plan');
    if (!prepared(s, 'vehiculoRuta') && !prepared(s, 'vehiculoListo') && !s.flags.mateoRuta) falta.push('el vehículo aún no está listo para salir');
    if (!s.items.includes('combustible') && !s.items.includes('mapa_ruta') && !prepared(s, 'combustibleVehiculo')) falta.push('falta combustible o la ruta dibujada de Mateo');
    if (!prepared(s, 'decisionRuta') && !s.flags.mateoDecision) falta.push('nadie ha decidido a quién llevará la última ruta');
    if (routeTardia(s, 'vehiculo') && !prepared(s, 'piezaVehiculo')) {
      falta.push(routeAbierta(s, 'vehiculo')
        ? 'falta la pieza que Mateo lleva días buscando para el motor'
        : 'Mateo aún no ha encontrado la pieza que le falta al motor');
    }
    var matV = E.maturationReason && E.maturationReason(s, 'vehiculo');
    if (matV) falta.push(matV);
    return falta;
  }
  function faltaRefugio(s) {
    var falta = [];
    if (!s.npcs.clara || !s.npcs.clara.alive) falta.push('Clara ya no puede sostener el refugio');
    else if (!s.flags.claraConocida && !(s.npcs.clara && s.npcs.clara.met)) falta.push('todavía no conoces a Clara ni lo que necesita su gente');
    if (!prepared(s, 'refugioProtegido') && !s.flags.refugioProtegido) falta.push('el refugio aún no está protegido con barricadas');
    if (!prepared(s, 'guardiaRefugio')) falta.push('nadie ha organizado la guardia de la última noche');
    if (!s.items.includes('comida') && !s.items.includes('manta') && !prepared(s, 'despensaRefugio')) falta.push('faltan comida o mantas para aguantar la noche');
    if (routeTardia(s, 'refugio') && !prepared(s, 'guardiaVecinos')) {
      falta.push(routeAbierta(s, 'refugio')
        ? 'faltan vecinos dispuestos a relevar la guardia'
        : 'los vecinos aún no se han organizado para relevar la guardia');
    }
    var matR = E.maturationReason && E.maturationReason(s, 'refugio');
    if (matR) falta.push(matR);
    return falta;
  }
  function tienePase(s) {
    return s.items.includes('pase_convoy') || s.items.includes('pase_militares') ||
      !!s.flags.oficialTeDebe || !!s.flags.convoyAcordado;
  }
  // El trato exige una de tres cosas: comprenderlo todo (nivel 3) para
  // contarlo entero, saberlo confirmado (nivel 2) y traer la prueba, o un
  // pase que el oficial deba. Saberlo a medias y sin prueba no basta: las
  // palabras sin papeles no abren una valla.
  function faltaMilitares(s) {
    var falta = [];
    if (!tienePase(s) && !sabeOrigen(s, 3) && !(sabeOrigen(s, 2) && objetoClave(s))) {
      falta.push(sabeOrigen(s, 2)
        ? 'sabes lo bastante para nombrarlo, pero no para sostenerlo ante un parte: sin la prueba en la mochila o sin comprenderlo del todo, el oficial no puede comprar tus palabras'
        : 'no sabes nada que el oficial quiera comprar ni llevas un pase que te deba');
    }
    if (routeTardia(s, 'militares') && !prepared(s, 'favorPatrulla')) {
      falta.push(routeAbierta(s, 'militares')
        ? 'la patrulla aún te debe un favor antes de escucharte'
        : 'el oficial de guardia aún no es el que podría escucharte');
    }
    var matM = E.maturationReason && E.maturationReason(s, 'militares');
    if (matM) falta.push(matM);
    return falta;
  }
  function cadenaLista(s, ruta) {
    return (ruta === 'vehiculo' ? faltaVehiculo(s)
      : ruta === 'refugio' ? faltaRefugio(s) : faltaMilitares(s)).length === 0;
  }

  var NPCS = {
    vera: { name: 'Vera, la electricista de la subestación', trust0: 42,
      look: 'Lleva el chaleco naranja, la linterna frontal encendida incluso de día y unos alicates aislados que maneja como si fueran dedos extra, sin mirar nunca dónde los deja.',
      fear: 'Teme que la ciudad se quede a oscuras del todo y que, en esa oscuridad, nadie distinga a los vivos de los muertos.',
      secret: 'Ha estado desviando energía de la planta al refugio sin decirlo a nadie, porque sabe que el ejército cortaría el cable en cuanto lo supiera.' },
    mateo: { name: 'Mateo, el conductor de autobús', trust0: 48,
      look: 'Su barba canosa y su mono azul huelen a gasoil, a lluvia y a rutas hechas mil veces con la ciudad dormida.',
      fear: 'Teme dejar a alguien atrás en una parada cuando llegue el momento de arrancar.',
      secret: 'Guarda combustible y una ruta de evacuación dibujada de memoria, pero no se atreve a usarla sin saber a quién puede llevarse.' },
    clara: { name: 'Clara, la cuidadora de la residencia', trust0: 52,
      look: 'Su bufanda roja se ve desde el fondo del pasillo, como una señal de que aún queda alguien al mando de lo humano, y sus manos saben calmar a una persona aterrada antes de que encuentre las palabras.',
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
    combustible: { name: 'Garrafa de combustible', desc: 'La garrafa huele a gasolina y a salida de emergencia, porque con ella un motor puede despertar y una ruta de evacuación deja de ser solo un dibujo.' },
    pase_militares: { name: 'Pase firmado por el oficial', desc: 'Es un papel con una firma apresurada y un sello torcido, y ante la valla del cerco vale casi tanto como una vida.' },
  };
  // Conceptos comunes: lo que el personaje puede nombrar según lo que sabe.
  var CONCEPTS = {
    vehiculo: { revealAt: 1, terms: [
      ['ruta de evacuación', 'una salida por carretera'],
      ['última ruta', 'la salida en autobús'],
    ] },
    refugio: { revealAt: 1, terms: [
      ['defensa del refugio', 'aguantar tras la barricada'],
    ] },
    militares: { revealAt: 1, terms: [
      ['pase del convoy', 'un papel firmado'],
      ['trato con los militares', 'hablar con los de la valla'],
    ] },
  };
  var ROUTES = [
    { id: 'vehiculo', title: 'Salir en el vehículo de Mateo', concept: 'vehiculo', level: 1,
      text: 'Si conoces a Mateo, dejáis el vehículo listo con combustible o con su ruta dibujada y decidís a quién llevará, la última ruta puede cruzar el cerco por tierra, con la luz de Vera apagando la calle o con el refugio de Clara quedando protegido a vuestra espalda.' },
    { id: 'refugio', title: 'Quedarse y defender el refugio', concept: 'refugio', level: 1,
      text: 'Si Clara te conoce, el refugio queda protegido con barricadas, guardia organizada y comida o mantas para la noche, quedarse no es rendirse: es sostener una puerta con nombres dentro hasta que el cerco tenga que abrirse o explicarse.' },
    { id: 'militares', title: 'Tratar con los militares', concept: 'militares', level: 1,
      text: 'El oficial compra tres cosas: la historia entera contada por quien la comprende, la prueba que la sostiene, o su propia firma en un pase. Saberlo a medias y sin prueba no abre la valla, porque los de la valla ya tienen miedo de sobra.' },
  ];
  var THREAD = [
    ['vehiculoListo', 'El vehículo de Mateo está listo y la última ruta tiene nombres', 'vehiculo', 1],
    ['refugioProtegido', 'El refugio de Clara está protegido para la última noche', 'refugio', 1],
    ['tratoMilitar', 'El oficial te debe paso por la valla a cambio de lo que sabes', 'militares', 1],
  ];

  function scenesFor(origin) {
    var S = {};

    S.barrio = {
      title: 'Calles del barrio', place: 'barrio',
      art: function (s) { return { priority: s.day >= 4 ? 'peligro' : 'estancia', actors: s.day >= 4 ? ['zombi1'] : [], image: 'calle', ono: s.day >= 4 ? '¡GRRR…' : null, bubble: null }; },
      text: function (s) {
        var base = s.day <= 1
          ? 'Las calles del barrio todavía conservan la forma de una vida normal, con persianas a medio bajar y vecinos que se miran de reojo, como si cada rostro pudiera cambiar de golpe si lo miran demasiado. Entre la subestación, la cochera y la residencia, la gente empieza a organizarse sin que nadie lo haya ordenado.'
          : s.day <= 3
          ? 'El barrio ha aprendido a funcionar como un refugio grande y cansado, con turnos de guardia en las esquinas, trueques en los portales y barricadas hechas de contenedores y muebles. Más allá de las vallas, la horda gime sin prisa, que es su manera de esperar; aquí dentro, la convivencia también pide decisiones y ninguna sale gratis.'
          : s.day <= 5
          ? 'En las calles del barrio ya nadie finge que esto vaya a arreglarse solo, porque cada grupo prepara su salida en voz baja y cada favor se apunta en una libreta invisible que todos recuerdan mejor que su propio nombre. La luz parpadea, los motores se prueban en voz baja y los mayores miran desde las ventanas como faros cansados.'
          : 'El barrio contiene la respiración en la cuenta atrás, con las barricadas reforzadas y las mochilas preparadas junto a las puertas. Fuera, el cerco y la horda se reparten la noche sin ponerse de acuerdo; dentro, cada vecino sabe que mañana alguien no estará, y nadie dice el nombre en voz alta.';
        if (s.day >= 5) base += ' Quien vaya a salir en un vehículo, a defender un refugio o a hablar con los de la valla tendrá que dejarlo decidido hoy, porque mañana cada plan cobrará su precio sin avisar.';
        return base + weatherLine(s);
      },
      options: function (s) {
        var o = [];
        if (s.day >= 2 && !s.flags.oficialConocido) o.push({ id: 'hablar_patrulla', label: 'Hablar con la patrulla que recorre el barrio', cost: 1, goto: 'barrio',
          effects: [['flag', 'oficialConocido'], ['know', 'militares', 1],
            ['log', 'narr', 'El soldado de la patrulla es más joven de lo que su uniforme promete y te escucha con la mano en la correa del fusil. «El oficial solo habla con quien trae algo que valga la pena», te dice en voz baja. «La historia entera, contada por quien la entiende, o la prueba que la sostiene: papeles, datos, lo que sea que sus jefes no puedan desmentir. Rumores no. O un pase firmado por él mismo.»']] });
        if (know(s, 'militares', 1) && s.flags.oficialConocido) {
          o.push({ id: 'ir_trato_barrio', label: 'Ir a tratar con el oficial de la valla', cost: 1, goto: 'trato_militares',
            blockedWhen: function (st) {
              var f = faltaMilitares(st);
              return f.length ? 'Todavía no puedes cerrar ese trato, porque ' + f.join(' y ') + '.' : null;
            },
            effects: [['place', 'barrio']] });
        }
        if (know(s, 'refugio', 1)) o.push({ id: 'ir_defensa_barrio', label: 'Ir a la residencia a defender el refugio con Clara', cost: 1, goto: 'defensa_refugio',
          blockedWhen: function (st) {
            var f = faltaRefugio(st);
            return f.length ? 'El refugio aún no aguantaría la última noche, porque ' + f.join(' y ') + '.' : null;
          },
          effects: [['place', 'residencia']] });
        o = o.concat(exits([['subestacion', 'la subestación'], ['cochera', 'la cochera'], ['residencia', 'la residencia']]));
        if (s.day >= 3) o.push({ id: 'ir_mercado', label: 'Ir al mercado de trueque del patio', cost: 1, move: true, goto: 'mercado', effects: [['place', 'mercado']] });
        o.push({ id: 'ir_calle_barrio', label: 'Volver a la calle principal', cost: 1, move: true, goto: 'calle', effects: [['place', 'calle']] });
        return cap5(o);
      },
    };

    S.mercado = {
      title: 'Mercado de trueque', place: 'mercado',
      art: { priority: 'npc', actors: ['mateo', 'clara'], image: 'colegio', ono: '¡CAMBIO! ¡CAMBIO!', bubble: 'Sin gritos. Que nos oyen.' },
      text: function (s) {
        // El mercado no nombra como clave lo que aún no conoces: sin saber,
        // solo hay trastos, mantas y rumores que suenan a miedo.
        var sabe = sabeOrigen(s, 2);
        var detalle = sabe
          ? originLine(s,
            'Un vecino ofrece reactivos robados de una furgoneta y otro jura que vio salir a Elena por una puerta que no existe en los planos.',
            'Alguien cambia guantes gruesos por comida y una mujer asegura que el pulso del fragmento se oye más fuerte cuando el viento viene del bosque.',
            'Entre mantas y velas, un hombre vende sal gruesa como si fuera oro y una anciana pregunta, muy seria, si alguien ha oído recitar a los muertos.')
          : originLine(s,
            'Un vecino ofrece frascos de laboratorio sin etiqueta y otro jura que vio furgonetas salir de noche por una puerta que nadie conoce.',
            'Alguien cambia guantes gruesos por comida y una mujer asegura que en el bosque se oye un zumbido cuando cae la noche.',
            'Entre mantas y pilas, un hombre vende sal gruesa como si fuera oro y una anciana pregunta, muy seria, si alguien ha oído las campanas sin viento.');
        return 'El patio se ha convertido en un mercado de trueque sin gritos, donde las latas cambian de manos junto a vendas, pilas y promesas que valen menos cada día. ' +
          detalle + ' Todo el mundo mira primero lo que llevas en la mochila. La cara viene después, si queda algo que negociar.' + weatherLine(s);
      },
      options: function (s) {
        var o = [];
        if (!s.flags.truequeComida) o.push({ id: 'trueque_comida', label: 'Cambiar una promesa de ayuda por comida y vendas', cost: 1, goto: 'mercado',
          effects: [['flag', 'truequeComida'], ['item', 'comida'], ['item', 'vendas'], ['stat', 'promesas', 'ayudar en el mercado de trueque'],
            ['log', 'narr', 'La tendera improvisada te entrega comida y vendas y apunta tu nombre en un cartón, porque en el mercado del cerco una promesa también es moneda y las deudas se cobran aunque la horda llame a la puerta.']] });
        if (s.items.includes('comida') && !s.flags.truequeRadio) o.push({ id: 'trueque_radio', label: 'Cambiar comida por una radio que aún funciona', cost: 1, goto: 'mercado',
          effects: [['removeItem', 'comida'], ['item', 'radio'], ['flag', 'truequeRadio'],
            ['log', 'narr', 'Entregas la comida y recibes una radio pequeña que escupe estática, locuciones cortadas y, de vez en cuando, una voz humana que todavía intenta ordenar el fin del mundo.']] });
        if (know(s, 'vehiculo', 1) && !s.items.includes('combustible') && !prepared(s, 'combustibleVehiculo')) {
          o.push({ id: 'trueque_combustible', label: 'Buscar combustible para el vehículo de Mateo', cost: 1, goto: 'mercado',
            blockedWhen: function (st) {
              return st.items.includes('comida') || st.flags.truequeComida ? null
                : 'Nadie regala combustible en el mercado, y tú no llevas comida ni promesas que valgan una garrafa.';
            },
            effects: [['item', 'combustible'], ['prepared', 'combustibleVehiculo', true], ['know', 'vehiculo', 2],
              ['log', 'narr', 'La garrafa cambia de manos envuelta en una manta, como si fuera un niño dormido, y huele a gasolina y a carretera abierta. Mateo podrá llenar el depósito sin pedir permiso a nadie.']] });
        }
        if (routeTardia(s, 'vehiculo') && know(s, 'vehiculo', 1) && !prepared(s, 'piezaVehiculo')) {
          o.push({ id: 'buscar_pieza_mercado', label: 'Buscar en el mercado la pieza que le falta al motor', cost: 2, goto: 'mercado',
            blockedWhen: function (st) {
              return routeAbierta(st, 'vehiculo') ? null
                : 'Mateo aún no sabe qué pieza es la que falla, y comprar a ciegas en el mercado solo gastaría lo que no tienes.';
            },
            effects: [['prepared', 'piezaVehiculo', true], ['flag', 'piezaVehiculo'], ['know', 'vehiculo', 2],
              ['log', 'narr', 'El de los recambios la tenía bajo el mostrador, envuelta en papel de periódico y con el precio escrito a lápiz. La pagas con favores que duelen menos que quedarse, y la pieza pesa en la mochila como una promesa de motor que despierta.']] });
        }
        if (routeTardia(s, 'militares') && know(s, 'militares', 1) && !prepared(s, 'favorPatrulla')) {
          o.push({ id: 'favor_patrulla', label: 'Hacerle un favor a la patrulla para que el oficial te escuche', cost: 1, goto: 'mercado',
            blockedWhen: function (st) {
              return routeAbierta(st, 'militares') ? null
                : 'El oficial que podría escucharte aún no ha tomado el mando de la valla, y su relevo no acepta favores de nadie.';
            },
            effects: [['prepared', 'favorPatrulla', true], ['flag', 'favorPatrulla'], ['know', 'militares', 2],
              ['log', 'narr', 'Ayudas a la patrulla a mover cajas bajo la mirada de medio mercado, sin preguntar qué llevan dentro. El soldado joven asiente al terminar: «Ahora el oficial te escuchará. No le lleves rumores, que de esos ya tiene la valla llena».']] });
        }
        if (!s.flags.rumorMercado) o.push({ id: 'rumor_mercado', label: 'Escuchar los rumores sin comprar nada', cost: 1, goto: 'mercado',
          effects: [['flag', 'rumorMercado'], ['rumor', 0], ['rumor', 1], ['rumor', 2],
            ['log', 'narr', 'Escuchas tres versiones del mismo miedo y una cuarta que podría ser verdad, porque en una ciudad cercada los rumores también se contagian y algunos muerden.']] });
        if (know(s, 'militares', 1)) o.push({ id: 'ir_trato_mercado', label: 'Ir a tratar con el oficial de la valla', cost: 1, goto: 'trato_militares',
          blockedWhen: function (st) {
            var f = faltaMilitares(st);
            return f.length ? 'Todavía no puedes cerrar ese trato, porque ' + f.join(' y ') + '.' : null;
          },
          effects: [['place', 'mercado']] });
        o.push({ id: 'volver_barrio_mercado', label: 'Volver a las calles del barrio', cost: 1, move: true, goto: 'barrio', effects: [['place', 'barrio']] });
        return cap5(o);
      },
    };

    S.subestacion = {
      title: 'Subestación de Vera', place: 'subestacion',
      art: function (s) { return { priority: 'npc', actors: ['vera'], image: 'vera', ono: '¡BZZZT!', bubble: s.day >= 5 ? 'Esta noche decidimos quién tiene luz.' : 'No toques eso. Todavía respira.' }; },
      text: function (s) {
        if (!s.npcs.vera.alive) return 'La subestación zumba sin nadie que la entienda, con cables pelados colgando como lianas y una luz roja parpadeando sobre la valla. Sin Vera, cada interruptor parece una trampa y cada silencio, una avería que espera su momento.';
        var pista = sabeOrigen(s, 1)
          ? originLine(s,
            '«La planta consumía energía como si escondiera un sol pequeño, y la noche del escape hubo un pico que no sale en ningún parte».',
            '«Cada vez que el pulso del bosque aprieta, aquí las luces tiemblan al mismo ritmo, y eso no es una avería normal».',
            '«Cuando las campanas suenan sin viento, los cables cantan bajito, como si la llamada también quisiera entrar por la corriente».')
          : '«Hay noches en que la red tiembla entera, como si algo tirara de la ciudad desde un sitio que no sale en mis esquemas».';
        return 'La subestación huele a ozono, a metal caliente y a lluvia sobre cables viejos. Vera trabaja con la linterna frontal encendida y los alicates en la mano, escuchando el zumbido de los transformadores como quien toma el pulso a un enfermo que aún no sabe que lo está. «La ciudad no está muerta del todo mientras esto suene», dice sin mirarte. ' +
          pista + weatherLine(s);
      },
      options: function (s) {
        var o = [];
        if (s.npcs.vera.alive && !s.flags.veraConocida) o.push({ id: 'hablar_vera', label: 'Preguntarle qué mantiene encendido y a quién', cost: 1, goto: 'subestacion',
          effects: [['met', 'vera'], ['flag', 'veraConocida'], ['trust', 'vera', 10], ['know', 'refugio', 1],
            ['log', 'narr', 'Vera te enseña el cuadro de mandos y te lo explica sin adornos: hay energía para el refugio, para el hospital o para esconderos, pero no para todo a la vez. En su voz no hay heroísmo, solo cansancio y una precisión que da más confianza que cualquier discurso.']] });
        if (s.npcs.vera.alive && s.flags.veraConocida && s.day >= 2 && !s.flags.veraReparada) o.push({ id: 'ayudar_vera', label: 'Ayudarla a reparar el cuadro principal', cost: 2, goto: 'subestacion',
          effects: [['met', 'vera'], ['flag', 'veraReparada'], ['item', 'fusible'], ['trust', 'vera', 18], ['stat', 'ayudaste', 'Vera en la subestación'], ['noise', 'subestacion', 1], ['know', 'refugio', 2],
            ['log', 'narr', 'Trabajáis entre chispas y olor a cable quemado hasta que una fila de luces despierta en el barrio y alguien, a lo lejos, aplaude una sola vez y se calla de golpe, acordándose de lo que escucha en la oscuridad. Vera te entrega un fusible industrial y dice: «Guárdalo, que la última noche siempre pide repuestos».']] });
        if (s.npcs.vera.alive && s.day >= 3 && s.flags.veraReparada && !s.flags.veraDecision) o.push({ id: 'vera_decision', label: 'Decidir con Vera quién tendrá luz la última noche', cost: 1, goto: 'subestacion',
          effects: [['flag', 'veraDecision'], ['flag', 'energiaPlan'], ['prepared', 'energiaRefugio', true], ['trust', 'vera', 12], ['fear', -8], ['know', 'refugio', 3],
            ['log', 'narr', 'Repartís la energía como quien reparte pan en un asedio: un poco para el refugio, un poco para vuestro plan y oscuridad para las calles por donde la horda suele bajar. No es justo, pero es una decisión tomada por personas y no por el pánico.']] });
        if (s.npcs.vera.alive && !s.companion && s.npcs.vera.trust >= 55 && s.day >= 2) o.push({ id: 'vera_acompana', label: 'Pedirle a Vera que venga contigo', cost: 1, goto: 'subestacion',
          effects: [['companion', 'vera'], ['log', 'narr', 'Vera deja el cuadro en automático, se cuelga la mochila de herramientas y asiente: «Si la ciudad se apaga, que al menos nos pille moviéndonos».']] });
        var r = registrar(s, 'subestacion', ['linterna', 'tablones', null], 'Registrar el almacén de cables y herramientas');
        if (r) o.push(r);
        o.push({ id: 'volver_barrio_sub', label: 'Volver a las calles del barrio', cost: 1, move: true, goto: 'barrio', effects: [['place', 'barrio']] });
        return cap5(o);
      },
    };

    S.cochera = {
      title: 'Cochera de Mateo', place: 'cochera',
      art: function (s) { return { priority: 'npc', actors: ['mateo'], image: 'mateo', ono: '¡CLANC!', bubble: s.day >= 5 ? 'La última ruta se prepara hoy.' : 'Este trasto aún puede sacarnos.' }; },
      text: function (s) {
        if (!s.npcs.mateo.alive) return 'La cochera conserva el olor a gasoil y a lluvia, pero el autobús espera con las puertas abiertas y nadie al volante. En el salpicadero, una ruta dibujada a mano se riza por la humedad, como una promesa que llegó tarde.';
        var pista = sabeOrigen(s, 1)
          ? originLine(s,
            '«La noche del escape vi salir furgonetas de la planta por una puerta que no sale en los planos, y todavía me pregunto qué llevaban dentro».',
            '«Cuando el pulso aprieta, los muertos se ordenan hacia el bosque como pasajeros que hubieran oído su parada».',
            '«He llevado a gente que recitaba dormida en el asiento de atrás, y te juro que el autobús parecía escucharlos».')
          : '«He visto cosas en la última ruta de la noche que no pienso contarle a nadie que no las haya visto también».';
        var tardia = routeTardia(s, 'vehiculo') && !prepared(s, 'piezaVehiculo')
          ? (routeAbierta(s, 'vehiculo')
            ? ' Mateo golpea el motor con la llave inglesa y niega con la cabeza: «Ya sé qué pieza es la que falla. Sin ella, este trasto no puede cruzar ni la calle».'
            : ' Mateo lleva días escuchando el motor con la oreja pegada al capó, sin dar con el fallo: «Algo falla ahí dentro, y hasta que sepa qué es, no prometo rutas a nadie».')
          : '';
        return 'La cochera huele a gasoil, a goma caliente y a café recalentado en un termo abollado. Mateo trabaja bajo el autobús con la llave inglesa en la mano y la barba canosa llena de polvo, mientras fuera, en la calle de atrás, algo arrastra los pies y se detiene cada vez que el motor calla. «Conozco cada atajo, cada patio y cada semáforo que ya no manda nada», dice. ' +
          pista + tardia + weatherLine(s);
      },
      options: function (s) {
        var o = [];
        if (s.npcs.mateo.alive && !s.flags.mateoConocido) o.push({ id: 'hablar_mateo', label: 'Preguntarle por su ruta de evacuación', cost: 1, goto: 'cochera',
          effects: [['met', 'mateo'], ['flag', 'mateoConocido'], ['trust', 'mateo', 10], ['know', 'vehiculo', 1],
            ['log', 'narr', 'Mateo despliega un plano manchado de grasa y marca con el dedo patios, callejones y una salida que el cerco vigila mal a ciertas horas. «No es una puerta», dice. «Es una costumbre de la ciudad. El ejército todavía no ha aprendido a vigilar las costumbres».']] });
        if (s.npcs.mateo.alive && s.flags.mateoConocido && s.day >= 2 && !s.flags.mateoRuta) o.push({ id: 'ayudar_mateo', label: 'Ayudarle a dejar el vehículo listo para salir', cost: 2, goto: 'cochera',
          effects: [['met', 'mateo'], ['flag', 'mateoRuta'], ['prepared', 'vehiculoRuta', true], ['item', 'mapa_ruta'], ['trust', 'mateo', 18], ['stat', 'ayudaste', 'Mateo en la cochera'], ['noise', 'cochera', 2], ['know', 'vehiculo', 2],
            ['log', 'narr', 'El motor tose, se ahoga y por fin ruge con una alegría obscena en mitad del silencio cercado. Mateo apaga enseguida y te entrega la ruta dibujada a mano: «Ahora ya no es solo mi plan, también es el tuyo».']] });
        if (routeTardia(s, 'vehiculo') && s.npcs.mateo.alive && know(s, 'vehiculo', 1) && !prepared(s, 'piezaVehiculo')) {
          o.push({ id: 'buscar_pieza_cochera', label: 'Buscar con Mateo la pieza que le falta al motor', cost: 2, goto: 'cochera',
            blockedWhen: function (st) {
              return routeAbierta(st, 'vehiculo') ? null
                : 'Mateo aún no ha dado con el fallo del motor, y desmontarlo a ciegas podría dejaros sin vehículo del todo.';
            },
            effects: [['prepared', 'piezaVehiculo', true], ['flag', 'piezaVehiculo'], ['trust', 'mateo', 10], ['know', 'vehiculo', 2], ['noise', 'cochera', 1],
              ['log', 'narr', 'La pieza aparece donde Mateo juraba que no podía estar, entre recambios de otro autobús y polvo de años. Al encajarla, el motor suena por fin como un motor y no como una tos, y Mateo sonríe con la barba llena de grasa.']] });
        }
        if (s.npcs.mateo.alive && s.day >= 3 && s.flags.mateoRuta && !s.flags.mateoDecision) o.push({ id: 'mateo_decision', label: 'Decidir a quién llevará la última ruta', cost: 1, goto: 'cochera',
          blockedWhen: function (st) {
            return routeTardia(st, 'vehiculo') && !prepared(st, 'piezaVehiculo')
              ? 'No tiene sentido hacer la lista de pasajeros mientras el motor siga sin la pieza que le falta.' : null;
          },
          effects: [['flag', 'mateoDecision'], ['flag', 'vehiculoListo'], ['prepared', 'vehiculoListo', true], ['prepared', 'decisionRuta', true], ['cure', 'vehiculoListo'], ['trust', 'mateo', 12], ['stat', 'ayudaste', 'la última ruta de Mateo'], ['fear', -6], ['know', 'vehiculo', 3],
            ['log', 'narr', 'Hacéis la lista en voz baja, nombre a nombre, mientras fuera un muerto golpea la persiana sin convicción. No caben todos. Decirlo en voz alta duele más que pensarlo, pero Mateo escribe los nombres con letra firme y promete no dejar a nadie en la parada si puede evitarlo.']] });
        if (know(s, 'vehiculo', 1) && s.npcs.mateo.alive) {
          o.push({ id: 'ir_salida_mateo', label: 'Preparar la salida en el vehículo de Mateo', cost: 1, goto: 'salida_mateo',
            blockedWhen: function (st) {
              var f = faltaVehiculo(st);
              return f.length ? 'La última ruta aún no puede salir, porque ' + f.join(' y ') + '.' : null;
            },
            effects: [['place', 'cochera']] });
        }
        if (s.npcs.mateo.alive && !s.companion && s.npcs.mateo.trust >= 55 && s.day >= 2) o.push({ id: 'mateo_acompana', label: 'Pedirle a Mateo que venga contigo', cost: 1, goto: 'cochera',
          effects: [['companion', 'mateo'], ['log', 'narr', 'Mateo se limpia las manos en el mono, guarda la llave inglesa como quien guarda una espada y dice: «Vamos, que las rutas se enfrían si nadie las camina».']] });
        var r = registrar(s, 'cochera', ['comida', 'tablones', null], 'Registrar el taller y los armarios de la cochera');
        if (r) o.push(r);
        o.push({ id: 'volver_barrio_cochera', label: 'Volver a las calles del barrio', cost: 1, move: true, goto: 'barrio', effects: [['place', 'barrio']] });
        return cap5(o);
      },
    };

    S.residencia = {
      title: 'Residencia de Clara', place: 'residencia',
      art: function (s) { return { priority: 'npc', actors: ['clara'], image: 'clara', ono: s.day >= 4 ? '¡TOC… TOC…' : null, bubble: s.day >= 5 ? 'Esta noche nadie duerme solo.' : 'Despacio. Aquí la gente escucha todo.' }; },
      text: function (s) {
        if (!s.npcs.clara.alive) return 'La residencia guarda sillones vacíos, mantas dobladas y un silencio demasiado ordenado para ser paz. Sin Clara, cada puerta cerrada parece esconder a alguien que ya no puede pedir ayuda.';
        var pista = sabeOrigen(s, 1)
          ? originLine(s,
            '«Uno de nuestros residentes trabajó en la planta hace años y lleva dos noches diciendo que aquel olor ya lo conocía».',
            '«Cuando el pulso del bosque aprieta, los mayores se despiertan a la vez y miran hacia la ventana, como si algo los llamara por su nombre».',
            '«Hay una residente que recita dormida en una lengua que no conoce despierta, y cada noche recita un poco mejor».')
          : '«Los mayores se despiertan a la vez algunas noches y miran hacia la ventana, como si algo los llamara por su nombre desde la calle».';
        var tardia = routeTardia(s, 'refugio') && !prepared(s, 'guardiaVecinos')
          ? (routeAbierta(s, 'refugio')
            ? ' Clara mira la lista de turnos y niega con la cabeza: «Nos faltan vecinos para relevar la guardia, y sin relevos nadie aguanta la última noche despierto».'
            : ' Clara lleva días pidiendo relevos para la guardia y cada vecino promete lo mismo para mañana, porque el pánico también sabe aplazar.')
          : '';
        return 'La residencia huele a jabón, a sopa aguada y a ropa limpia guardada demasiado tiempo. Clara se mueve entre sillones y camas con su bufanda roja al cuello, arropando, escuchando y poniendo nombres a cada miedo para que no crezca en la oscuridad. «Ellos ya saben lo que es una guerra», dice mirando a los mayores. «Lo que no saben es si esta vez alguien se quedará con ellos». ' +
          pista + tardia + weatherLine(s);
      },
      options: function (s) {
        var o = [];
        if (s.npcs.clara.alive && !s.flags.claraConocida) o.push({ id: 'hablar_clara', label: 'Preguntarle qué necesitan de verdad', cost: 1, goto: 'residencia',
          effects: [['met', 'clara'], ['flag', 'claraConocida'], ['trust', 'clara', 12], ['know', 'refugio', 1],
            ['log', 'narr', 'Clara no te pide milagros, porque conoce demasiado bien el precio de pedirlos. Te pide agua, medicinas, mantas y que alguien haga guardia sin dormirse, y mientras lo dice una anciana le aprieta la mano como quien se agarra a la orilla.']] });
        if (s.npcs.clara.alive && s.flags.claraConocida && s.day >= 2 && !s.flags.claraAyudada) o.push({ id: 'ayudar_clara', label: 'Ayudarla con la guardia, la cena y las medicinas', cost: 2, goto: 'residencia',
          effects: [['met', 'clara'], ['flag', 'claraAyudada'], ['item', 'manta'], ['trust', 'clara', 18], ['stat', 'ayudaste', 'Clara y la residencia'], ['fear', -10], ['know', 'refugio', 2],
            ['log', 'narr', 'Repartes sopa, cambias vendas y escuchas historias que empiezan en otra guerra y terminan en esta, mientras fuera la horda prueba las persianas con dedos torpes. Clara te entrega una manta gruesa y dice: «Para que duermas como una persona, no como un fugitivo».']] });
        if (s.npcs.clara.alive && s.flags.claraConocida && s.flags.claraAyudada && s.day >= 4 && !s.flags.claraCrisis) o.push({ id: 'clara_crisis', label: 'Quedarte a proteger la residencia esta noche', cost: 2, goto: 'residencia',
          effects: [['flag', 'claraCrisis'], ['flag', 'refugioProtegido'], ['prepared', 'refugioProtegido', true], ['prepared', 'guardiaRefugio', true], ['cure', 'refugioProtegido'], ['trust', 'clara', 16], ['stat', 'ayudaste', 'la residencia en su peor noche'], ['noise', 'residencia', 2], ['fear', 6], ['know', 'refugio', 3],
            ['log', 'narr', 'La noche se llena de arañazos en las persianas y de respiraciones contenidas al otro lado de la barricada. Clara pasa lista en voz baja, nombre a nombre, y cada respuesta, por débil que sea, tarda un segundo de más en llegar. Ese segundo es el que Clara aguanta sin respirar.']] });
        if (s.npcs.clara.alive && know(s, 'refugio', 1) && !prepared(s, 'guardiaRefugio') && s.day >= 3) {
          o.push({ id: 'organizar_guardia', label: 'Organizar la guardia de la última noche con Clara', cost: 2, goto: 'residencia',
            effects: [['prepared', 'guardiaRefugio', true], ['flag', 'guardiaRefugio'], ['trust', 'clara', 10], ['know', 'refugio', 2],
              ['log', 'narr', 'Escribís los turnos en una cartulina y los colgáis junto a la puerta, nombre a nombre, para que nadie haga guardia solo ni se duerma sin relevo. Clara lo lee dos veces y asiente: «Así sí. Una puerta con nombres detrás aguanta más que una puerta sola».']] });
        }
        if (routeTardia(s, 'refugio') && s.npcs.clara.alive && know(s, 'refugio', 1) && !prepared(s, 'guardiaVecinos')) {
          o.push({ id: 'guardia_vecinos', label: 'Convencer a los vecinos de relevar la guardia', cost: 2, goto: 'residencia',
            blockedWhen: function (st) {
              return routeAbierta(st, 'refugio') ? null
                : 'Los vecinos aún no se han organizado y cada uno promete el relevo para mañana, así que hoy no hay a quién convencer.';
            },
            effects: [['prepared', 'guardiaVecinos', true], ['flag', 'guardiaVecinos'], ['prepared', 'guardiaRefugio', true], ['trust', 'clara', 12], ['know', 'refugio', 3],
              ['log', 'narr', 'Vas puerta a puerta con la lista de Clara y vuelves con nombres de verdad, no con promesas. Los vecinos que ayer miraban a otro lado hoy firman su turno con la letra apretada, porque alguien por fin les ha pedido algo concreto.']] });
        }
        if (s.npcs.clara.alive && know(s, 'refugio', 1) && !prepared(s, 'despensaRefugio') && s.day >= 4) {
          o.push({ id: 'reunir_despensa', label: 'Reunir comida y mantas para aguantar la última noche', cost: 1, goto: 'residencia',
            blockedWhen: function (st) {
              return st.items.includes('comida') || st.items.includes('manta') ? null
                : 'No llevas comida ni mantas que aportar, y la despensa de la residencia ya enseña el fondo.';
            },
            effects: [['prepared', 'despensaRefugio', true], ['flag', 'despensaRefugio'], ['trust', 'clara', 8],
              ['log', 'narr', 'Dejas lo reunido en la despensa, contado y apuntado en la libreta de Clara, para que la última noche nadie tenga que elegir entre cenar y hacer guardia. Los mayores lo miran como quien mira una promesa que por fin tiene forma.']] });
        }
        if (know(s, 'refugio', 1) && s.npcs.clara.alive) {
          o.push({ id: 'ir_defensa_residencia', label: 'Preparar la defensa del refugio con Clara', cost: 1, goto: 'defensa_refugio',
            blockedWhen: function (st) {
              var f = faltaRefugio(st);
              return f.length ? 'El refugio aún no aguantaría la última noche, porque ' + f.join(' y ') + '.' : null;
            },
            effects: [['place', 'residencia']] });
        }
        if (s.npcs.clara.alive && !s.companion && s.npcs.clara.trust >= 58 && s.day >= 3) o.push({ id: 'clara_acompana', label: 'Pedirle a Clara que venga contigo', cost: 1, goto: 'residencia',
          effects: [['companion', 'clara'], ['log', 'narr', 'Clara deja la lista de turnos en manos de la residente más terca, se ajusta la bufanda roja y te sigue: «Si voy contigo es para que volvamos a por ellos, que conste».']] });
        var r = registrar(s, 'residencia', ['vendas', 'comida', null], 'Registrar la enfermería y la despensa');
        if (r) o.push(r);
        o.push({ id: 'volver_barrio_residencia', label: 'Volver a las calles del barrio', cost: 1, move: true, goto: 'barrio', effects: [['place', 'barrio']] });
        return cap5(o);
      },
    };

    // ================= FINALES COMUNES =================
    S.salida_mateo = {
      title: 'La última ruta de Mateo', place: 'cochera',
      art: function (s) { return { priority: 'peligro', actors: ['mateo'], image: 'cochera', ono: '¡BRUMM!', bubble: 'Nadie se queda en la parada. Nadie.' }; },
      text: function (s) {
        var falta = faltaVehiculo(s);
        var luz = prepared(s, 'energiaRefugio') || s.flags.energiaPlan
          ? ' Vera ha dejado la calle de salida a oscuras y el refugio encendido, para que la horda mire hacia la luz equivocada mientras el motor despierta.'
          : s.flags.veraReparada
          ? ' La luz del barrio tiembla con el cuadro que reparasteis Vera y tú, y ese temblor, esta noche, juega a vuestro favor.'
          : ' Sin la luz de Vera de vuestro lado, la calle de salida se ve demasiado bien desde las ventanas muertas.';
        var refugio = prepared(s, 'refugioProtegido')
          ? ' Detrás queda el refugio de Clara protegido y con guardia, así que salir no significa abandonar a los que no caben.'
          : ' Detrás queda el barrio sin un refugio protegido, y esa deuda os acompañará en cada kilómetro.';
        if (falta.length) {
          return 'El autobús espera en la cochera con las puertas abiertas y olor a gasoil, pero la última ruta aún no puede salir, porque ' +
            falta.join(' y ') + '. Mateo se limpia las manos en el mono y te mira sin reproche: «Cuando esté todo, arrancamos. Antes, solo sería estrellarnos con testigos».' + luz + refugio;
        }
        return 'El autobús respira en la cochera con el depósito lleno, la ruta de Mateo memorizada calle a calle y la lista de nombres escrita con letra firme en el salpicadero. Fuera, la horda arrastra los pies entre barricadas y el cerco barre la alambrada con sus focos, pero esta salida no es una carrera a la desesperada. Es el plan de siete días, favor a favor y tornillo a tornillo, y por eso las manos de Mateo no tiemblan en el volante.' + luz + refugio +
          ' Mateo se sienta al volante, se ajusta el espejo y dice: «Última parada dentro del cerco. Quien suba, sube para salir».';
      },
      options: function (s) {
        var o = [];
        var falta = faltaVehiculo(s);
        if (!falta.length) {
          o.push({ id: 'arrancar_lista', label: 'Arrancar con la lista de nombres y cruzar por tierra', cost: 0, goto: 'final',
            effects: [['attempt', 'vehiculo'],
              ['finish', { id: 'vehiculo', title: 'La última ruta', cause: 'Salisteis en el vehículo de Mateo por la ruta que él conocía de memoria, con la lista de nombres cumplida y nadie dejado en la parada. El cerco quedó atrás entre focos que llegaron tarde, y la carretera, por fin, volvió a ser una carretera.' }]] });
          o.push({ id: 'arrancar_refugio', label: 'Arrancar dejando el refugio encendido y protegido a vuestra espalda', cost: 0, goto: 'final',
            blockedWhen: function (st) {
              return prepared(st, 'refugioProtegido') || prepared(st, 'energiaRefugio') ? null
                : 'No hay refugio protegido ni luz preparada que dejar atrás, así que esa despedida sería solo una frase bonita.';
            },
            effects: [['attempt', 'vehiculo'],
              ['finish', { id: 'vehiculo', title: 'La última ruta, con la luz encendida', cause: 'Mateo arrancó mientras el refugio quedaba encendido y protegido a vuestra espalda, con Clara pasando lista tras la barricada. Salir así no fue huir de nadie: fue cumplir la lista entera, los que subían y los que se quedaban a salvo.' }]] });
        } else {
          o.push({ id: 'arrancar_bloqueado', label: 'Arrancar ahora mismo, pase lo que pase', cost: 0, goto: 'salida_mateo',
            blocked: 'La última ruta aún no puede salir, porque ' + falta.join(' y ') + '. Arrancar así solo os estrellaría contra el cerco.' });
          if (s.day < 7) o.push({ id: 'volver_cochera_salida', label: 'Volver a la cochera y terminar de prepararlo', cost: 1, goto: 'cochera',
            effects: [['place', 'cochera']] });
          else o.push({ id: 'salida_desesperada', label: 'Salir a pie entre los focos, sin vehículo ni plan', cost: 0, goto: 'final',
            check: { label: 'Huida final (a pie)', base: 34, threshold: 62,
              bonuses: [{ flag: 'conocesCerco', value: 16, label: 'conoces los turnos' }, { item: 'mapa_ruta', value: 14, label: 'la ruta de Mateo' }, { tag: 'huida', value: 12, label: 'piernas/barrio' }],
              successGoto: 'final', failGoto: 'final',
              successEffects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco a pie y sin plan, corriendo entre focos y alambrada mientras el autobús de Mateo se quedaba en la cochera. La ciudad quedó atrás, pero su lista de nombres te acompañó mucho trecho.' }]],
              failEffects: [['finish', { id: 'muerte_cerco', title: 'El cerco', cause: 'El cerco no se abrió para ti, y entre los focos del ejército y el gemido de la horda que se acercaba por la calle no quedó ningún sitio donde esconderse.' }]] } });
        }
        return cap5(o);
      },
    };

    S.defensa_refugio = {
      title: 'Defender el refugio', place: 'residencia',
      art: function (s) { return { priority: 'peligro', actors: ['clara'], image: 'residencia', ono: '¡TOC… TOC…!', bubble: 'Esta noche nadie duerme solo.' }; },
      text: function (s) {
        var falta = faltaRefugio(s);
        var luz = prepared(s, 'energiaRefugio') || s.flags.energiaPlan
          ? ' Vera ha repartido la energía para que el refugio tenga luz y las calles de la horda queden a oscuras, y ese reparto se nota en cada ventana encendida.'
          : s.flags.veraReparada
          ? ' La luz tiembla con el cuadro que reparasteis Vera y tú, pero aguanta, y aguantar esta noche ya es una forma de victoria.'
          : ' Sin la energía de Vera de vuestro lado, cada vela cuenta y cada sombra parece moverse sola.';
        if (falta.length) {
          return 'La residencia huele a jabón, a sopa aguada y a mantas contadas dos veces, pero el refugio aún no aguantaría la última noche, porque ' +
            falta.join(' y ') + '. Clara se ajusta la bufanda roja y te lo dice sin rodeos: «Quedarse así no sería valentía, sería dejar la puerta abierta».' + luz;
        }
        return 'La residencia está protegida con barricadas, guardia por turnos y comida y mantas contadas nombre a nombre, y Clara pasa lista en voz baja mientras fuera la horda prueba las persianas con dedos torpes. Quedarse aquí no es lo que queda cuando todo lo demás falla. Es el plan construido puerta a puerta y nombre a nombre, para que nadie muera solo escuchando gemidos al otro lado de una puerta cerrada.' + luz +
          ' «Si el cerco quiere esta casa», dice Clara, «tendrá que explicárselo a cada persona que duerme dentro».';
      },
      options: function (s) {
        var o = [];
        var falta = faltaRefugio(s);
        if (!falta.length) {
          o.push({ id: 'defender_puerta', label: 'Defender la puerta con Clara hasta que amanezca', cost: 0, goto: 'final',
            check: { label: 'Defensa del refugio', base: 58, threshold: 60,
              bonuses: [{ flag: 'guardiaVecinos', value: 14, label: 'relevos de vecinos' }, { flag: 'energiaPlan', value: 12, label: 'la luz de Vera' }, { item: 'manta', value: 6, label: 'mantas para la guardia' }, { tag: 'calma', value: 10, label: 'sangre fría' }, { tag: 'fuerza', value: 8, label: 'aguantar la barricada' }],
              successGoto: 'final', failGoto: 'final',
              successEffects: [['attempt', 'refugio'],
                ['finish', { id: 'refugio', title: 'La casa que aguantó', cause: 'Defendisteis el refugio con Clara hasta el amanecer, con la guardia relevándose por nombres y la barricada aguantando cada embate de la horda. Cuando el cerco tuvo que abrirse o explicarse, dentro seguía habiendo personas, no solo supervivientes.' }]],
              failEffects: [['attempt', 'refugio'], ['health', -14, 'La barricada cedió un palmo y las manos muertas te alcanzaron antes de que Clara la reforzara.'],
                ['finish', { id: 'refugio', title: 'La casa que aguantó, tocada', cause: 'La defensa costó sangre y una puerta rota, pero el refugio de Clara aguantó la noche entera con su gente dentro. Al amanecer, cada nombre de la lista seguía contestando, y eso era exactamente lo que habíais venido a conseguir.' }]] } });
          o.push({ id: 'repartir_y_aguantar', label: 'Repartir comida y mantas y aguantar como una sola casa', cost: 0, goto: 'final',
            effects: [['attempt', 'refugio'],
              ['finish', { id: 'refugio', title: 'Una sola casa', cause: 'Repartisteis la comida y las mantas nombre a nombre y aguantasteis la noche como una sola casa, con Clara pasando lista y la guardia sin dormirse. El cerco se cerró sobre la ciudad, pero no consiguió entrar en esa puerta.' }]] });
        } else {
          o.push({ id: 'defender_bloqueado', label: 'Quedarte a defenderlo tal y como está', cost: 0, goto: 'defensa_refugio',
            blocked: 'El refugio aún no aguantaría la última noche, porque ' + falta.join(' y ') + '. Quedarse así dejaría la puerta abierta a la horda.' });
          if (s.day < 7) o.push({ id: 'volver_residencia_defensa', label: 'Volver a la residencia y terminar de prepararlo', cost: 1, goto: 'residencia',
            effects: [['place', 'residencia']] });
          else o.push({ id: 'quedarse_sin_preparar', label: 'Quedarte con los tuyos, aunque el refugio no esté listo', cost: 0, goto: 'final',
            effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Elegiste quedarte con los tuyos hasta el final, tras una barricada que sabías incompleta, porque dejar a nadie atrás te pareció peor que cualquier cosa que gimiera fuera.' }]] });
        }
        return cap5(o);
      },
    };

    S.trato_militares = {
      title: 'El trato con el oficial', place: 'barrio',
      art: function (s) { return { priority: 'peligro', actors: [], image: 'cerco', ono: '¡ALTO!', bubble: 'Habla. Y que valga la pena.' }; },
      text: function (s) {
        var objeto = objetoClave(s);
        var mot = objeto ? motivacionObjeto(s, objeto) : null;
        var falta = faltaMilitares(s);
        var base = 'El oficial te espera junto a la valla, con los focos barriendo la alambrada y un soldado demasiado joven fingiendo no escuchar. No te ofrece compasión, porque de eso la valla va escasa. Te ofrece un trato: paso a cambio de algo que de verdad valga la pena. ';
        if (falta.length) {
          return base + (objeto && mot && sabeOrigen(s, 2)
              ? mot.quiere + ' ' + mot.coste +
                (sabeOrigen(s, 3) ? '' : ' Tus palabras solas no bastarían, porque aún no lo comprendes del todo; la prueba habla por ti.') + ' '
              : '') +
            'Pero hoy no puedes cerrarlo, porque ' + falta.join(' y ') +
            '. El oficial lo sabe antes de que abras la boca y niega despacio: «Sin la historia entera, sin la prueba y sin pase no hay paso. Vuelve cuando traigas una de las tres cosas».';
        }
        if (objeto && mot && sabeOrigen(s, 2)) {
          return base + mot.quiere + ' ' + mot.coste +
            (sabeOrigen(s, 3)
              ? ' También podrías contárselo entero sin soltar la prueba, porque ya lo comprendes del todo; pero una historia contada deja la ciudad como estaba, y una prueba entregada la cambia de manos.'
              : ' Tus palabras solas no bastarían, porque aún no lo comprendes del todo; la prueba habla por ti.');
        }
        if (sabeOrigen(s, 3)) {
          return base + 'Tú ya lo comprendes del todo, con nombres, causas y consecuencias, y eso es lo que el oficial necesita para firmar un parte que sus superiores no puedan desmentir: mover a sus hombres, abrir un corredor o enterrar la culpa con conocimiento de causa. Baja la voz: «Cuéntamelo entero, sin adornarlo. Si es verdad, cruzas». Contarlo no te quita ningún objeto, pero pone la verdad en manos de quienes cerraron la ciudad.';
        }
        return base + 'No traes la verdad entera ni la prueba, pero llevas un pase que él mismo firmó, y un oficial que no honra su firma ante sus soldados deja de ser oficial antes del amanecer. «Una vez», dice, apartando la mirada. «Cruzas una vez».';
      },
      options: function (s) {
        var o = [];
        var concepto = conceptoSabido(s);
        var objeto = objetoClave(s);
        var falta = faltaMilitares(s);
        var tardiaPendiente = routeTardia(s, 'militares') && !prepared(s, 'favorPatrulla');
        if (sabeOrigen(s, 3)) {
          var req = {}; req[concepto] = 3;
          o.push({ id: 'entregar_conocimiento', label: 'Contarle todo lo que has comprendido y cruzar sin volver', cost: 0, goto: 'final',
            requiresKnowledge: req,
            blockedWhen: function (st) {
              return routeTardia(st, 'militares') && !prepared(st, 'favorPatrulla')
                ? 'El oficial aún no te escucha: antes la patrulla tiene que deberte un favor.' : null;
            },
            effects: [['attempt', 'militares'], ['prepared', 'tratoMilitar', true], ['flag', 'tratoMilitar'], ['cure', 'tratoMilitar'], ['know', 'militares', 3],
              ['finish', { id: 'militares', title: 'Paso a cambio de la verdad', cause: 'Contaste al oficial todo lo que habías comprendido, entero y sin adornarlo, y con esa historia pudo firmar el parte que sus superiores no podían desmentir. La valla se abrió para ti mientras sus soldados miraban a otra parte. No cruzaste por suerte ni por lástima: cruzaste porque tu verdad valía una puerta, y ahora esa verdad estaba en manos de quienes cerraron la ciudad.' }]] });
        }
        if (objeto && sabeOrigen(s, 2)) {
          var motO = motivacionObjeto(s, objeto);
          var reqO = {}; reqO[concepto] = 2;
          o.push({ id: 'entregar_objeto', label: 'Entregarle ' + nombreObjeto(s, objeto).charAt(0).toLowerCase() + nombreObjeto(s, objeto).slice(1) +
            ' y cruzar sin volver' + (motO ? ' ' + motO.costeCorto : ''), cost: 0, goto: 'final',
            requiresKnowledge: reqO,
            blockedWhen: function (st) {
              return routeTardia(st, 'militares') && !prepared(st, 'favorPatrulla')
                ? 'El oficial aún no te escucha: antes la patrulla tiene que deberte un favor.' : null;
            },
            effects: [['attempt', 'militares'], ['removeItem', objeto], ['prepared', 'tratoMilitar', true], ['flag', 'tratoMilitar'], ['cure', 'tratoMilitar'], ['know', 'militares', 3],
              ['finish', { id: 'militares', title: 'Paso a cambio de la prueba', cause: motO ? motO.final : 'Entregaste la prueba que llevabas en la mochila y el oficial, al verla, dejó de negociar. La valla se abrió para ti, aunque doliera soltarla.' }]] });
        }
        if (tienePase(s)) {
          o.push({ id: 'usar_pase', label: 'Enseñar el pase, cobrar la deuda y cruzar sin volver', cost: 0, goto: 'final',
            blockedWhen: function (st) {
              return routeTardia(st, 'militares') && !prepared(st, 'favorPatrulla')
                ? 'El oficial aún no te escucha: antes la patrulla tiene que deberte un favor.' : null;
            },
            effects: [['attempt', 'militares'], ['prepared', 'tratoMilitar', true], ['flag', 'tratoMilitar'], ['cure', 'tratoMilitar'], ['know', 'militares', 3],
              ['finish', { id: 'militares', title: 'La firma honrada', cause: 'Enseñaste el pase y el oficial honró su firma ante la valla entera, apartando la mirada mientras cruzabas. Una deuda cobrada a tiempo también es una forma de ganarle al cerco.' }]] });
        }
        if (!tienePase(s) && !sabeOrigen(s, 3) && !(sabeOrigen(s, 2) && objeto)) {
          // Conocido pero incompleto: visible y bloqueado con motivo honesto.
          // Sin conocer siquiera a la patrulla, esta escena ni se ofrece.
          o.push({ id: 'trato_sin_nada',
            label: sabeOrigen(s, 2) ? 'Contarle lo que sabes, aunque aún no lo comprendas del todo'
              : 'Ofrecerle rumores a cambio de paso',
            cost: 0, goto: 'trato_militares',
            blocked: sabeOrigen(s, 2)
              ? 'Sabes lo bastante para nombrarlo, pero no para sostenerlo ante un parte: sin la prueba en la mochila o sin comprenderlo del todo, el oficial no puede comprar tus palabras.'
              : 'No sabes nada que el oficial quiera comprar ni llevas un pase que te deba, y los rumores en la valla valen menos que el alambre.' });
        }
        if (tardiaPendiente && s.day < 7) {
          o.push({ id: 'volver_mercado_favor', label: 'Volver al mercado y ganarte el favor de la patrulla', cost: 1, goto: 'mercado',
            blockedWhen: function (st) {
              return routeAbierta(st, 'militares') ? null
                : 'El oficial que podría escucharte aún no ha tomado el mando de la valla, así que hoy ningún favor abriría ese trato.';
            },
            effects: [['place', 'mercado']] });
        }
        if (s.day < 7) o.push({ id: 'volver_barrio_trato', label: 'Alejarte de la valla sin cerrar el trato', cost: 1, goto: 'barrio',
          effects: [['place', 'barrio']] });
        if (s.day >= 7 && falta.length) o.push({ id: 'quedarse_tras_trato', label: 'Quedarte con los tuyos tras la barricada', cost: 0, goto: 'final',
          effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Sin trato que cerrar en la valla, elegiste quedarte con los tuyos hasta el final, tras la barricada y con los nombres de siempre a tu lado.' }]] });
        return cap5(o);
      },
    };
    return S;
  }

  Object.keys(E.ORIGINS).forEach(function (origin) {
    var def = E.ORIGINS[origin];
    Object.assign(def.npcs, JSON.parse(JSON.stringify(NPCS)));
    Object.assign(def.places, JSON.parse(JSON.stringify(PLACES)));
    // No pisar objetos propios del origen que ya existan con ese id.
    Object.keys(ITEMS).forEach(function (id) {
      if (!def.items[id]) def.items[id] = JSON.parse(JSON.stringify(ITEMS[id]));
    });
    Object.assign(def.scenes, scenesFor(origin));
    // Conceptos, rutas y diario comunes, sin duplicar lo que el origen ya
    // declare (grimorio declara las cinco rutas en su propio archivo).
    def.concepts = def.concepts || {};
    Object.keys(CONCEPTS).forEach(function (id) {
      if (!def.concepts[id]) def.concepts[id] = JSON.parse(JSON.stringify(CONCEPTS[id]));
    });
    if (!Array.isArray(def.routes)) def.routes = [];
    ROUTES.forEach(function (r) {
      if (!def.routes.some(function (x) { return x && x.id === r.id; })) {
        def.routes.push(JSON.parse(JSON.stringify(r)));
      }
    });
    def.routeIds = def.routeIds || def.routes.map(function (r) { return r.id; });
    ['vehiculo', 'refugio', 'militares'].forEach(function (id) {
      if (!def.routeIds.includes(id)) def.routeIds.push(id);
    });
    def.routeAudit = def.routeAudit || {};
    def.routeAudit.vehiculo = faltaVehiculo;
    def.routeAudit.refugio = faltaRefugio;
    def.routeAudit.militares = faltaMilitares;
    def.thread = def.thread || [];
    THREAD.forEach(function (t) {
      if (!def.thread.some(function (x) { return x[0] === t[0]; })) def.thread.push(t.slice());
    });
    // Acceso desde escenas del origen sin pasar de cinco opciones: la
    // salida al barrio solo se añade si la escena no viene ya llena.
    ['colegio', 'biblioteca', 'farmacia', 'bosque', 'bar', 'iglesia', 'casa'].forEach(function (sceneId) {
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
    // El amanecer final de cada origen enlaza a los finales comunes cuya
    // cadena esté completa, y muestra bloqueados con motivo los que
    // conoces pero no terminaste de preparar.
    var amanecer = def.scenes.amanecer_final;
    if (amanecer && !amanecer._comunesWrapped) {
      var originalAmanecer = amanecer.options;
      amanecer.options = function (s) {
        var opts = (typeof originalAmanecer === 'function' ? originalAmanecer(s) : originalAmanecer || []).slice();
        if (s.cure && s.cure.sintetizada) return opts;
        var comunes = [];
        if (know(s, 'vehiculo', 1) && s.npcs.mateo && s.npcs.mateo.alive) {
          comunes.push({ id: 'amanecer_vehiculo', label: 'Salir en el vehículo de Mateo por la última ruta', cost: 0, goto: 'salida_mateo',
            blockedWhen: function (st) {
              var f = faltaVehiculo(st);
              return f.length ? 'La última ruta no puede salir, porque ' + f.join(' y ') + '.' : null;
            },
            effects: [['place', 'cochera']] });
        }
        if (know(s, 'refugio', 1) && s.npcs.clara && s.npcs.clara.alive) {
          comunes.push({ id: 'amanecer_refugio', label: 'Quedarte a defender el refugio con Clara', cost: 0, goto: 'defensa_refugio',
            blockedWhen: function (st) {
              var f = faltaRefugio(st);
              return f.length ? 'El refugio no aguantaría la noche, porque ' + f.join(' y ') + '.' : null;
            },
            effects: [['place', 'residencia']] });
        }
        if (know(s, 'militares', 1)) {
          comunes.push({ id: 'amanecer_militares', label: 'Tratar con el oficial: paso a cambio de la historia entera o de la prueba', cost: 0, goto: 'trato_militares',
            blockedWhen: function (st) {
              var f = faltaMilitares(st);
              return f.length ? 'Ese trato no se puede cerrar, porque ' + f.join(' y ') + '.' : null;
            },
            effects: [['place', 'barrio']] });
        }
        comunes = comunes.filter(function (c) {
          return !opts.some(function (o) { return o.goto === c.goto; });
        });
        if (!comunes.length) return opts;
        // El final propio del origen sigue primero; los comunes entran
        // después y se conserva al menos una salida genérica si la había.
        var merged = opts.length ? [opts[0]].concat(comunes, opts.slice(1)) : comunes;
        var out = merged.slice(0, 5);
        var generica = opts.find(function (o) { return o.id === 'quedarse_final' || o.id === 'huir_cerco_final'; });
        if (generica && !out.includes(generica) && out.length >= 5) out[4] = generica;
        return out;
      };
      amanecer._comunesWrapped = true;
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
