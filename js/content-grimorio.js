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
        (p.looted === 1 ? ' (ya revolviste aquí y queda poco por encontrar)' : p.looted >= 2 ? ' (apenas queda nada que merezca la pena)' : ''),
      cost: 2, goto: place,
      effects: [['loot', place], ['noise', place, noise]].concat(item ? [['item', item]] : [['log', 'info', 'Revuelves hasta el fondo y solo encuentras polvo, papeles amarillentos y el olor cerrado de las cosas que ya nadie va a echar de menos.']]) };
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
      loseEffects: fx.lose || [['health', -18, 'La carne muerta te alcanzó antes de que pudieras apartarte, y sus uñas rotas te dejaron cuatro líneas frías en la piel que tardarán en dejar de escocer.'], ['fear', 16]] };
  }
  function dia(s, arr) { return arr[Math.min(s.day, arr.length - 1)]; }
  // Máximo 5 opciones, garantizando al menos una salida si la hay.
  // Las opciones de progresión no pueden quedar tapadas por el límite
  // de cinco: buscar a Inés o comprometer al lector va antes que el resto.
  function prioriza(o, ids) {
    return o.slice().sort(function (a, b) {
      var ia = ids.indexOf(a.id), ib = ids.indexOf(b.id);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }
  function cap5(o) {
    if (o.length <= 5) return o;
    var nonExit = o.filter(function (x) { return !x.move; });
    var exit = o.filter(function (x) { return x.move; });
    var out = nonExit.slice(0, exit.length >= 2 ? 3 : exit.length ? 4 : 5);
    return out.concat(exit.slice(0, 5 - out.length));
  }
  // ---- Contrato del motor: conocimiento, azar de rutas y preparación ----
  // Saber no es tener: ritual 1 = rumor de algo leído, 2 = contrahechizo
  // confirmado, 3 = precio y lectura comprendidos.
  function know(s, c, min) { return E.know ? E.know(s, c, min) : ((s.knowledge && s.knowledge[c]) || 0) >= (min || 1); }
  function routeTardia(s, id) { return E.routeMode ? E.routeMode(s, id) === 'tardia' : false; }
  function routeDay(s, id) { return E.routeDay ? E.routeDay(s, id) : 0; }
  function routeAbierta(s, id) { return !routeTardia(s, id) || s.day >= routeDay(s, id); }
  function prepared(s, k) { return !!((s.prepared && s.prepared[k]) || s.flags[k]); }
  // La página tiene que existir de verdad en tus manos: el grimorio o una
  // transcripción que alguien hizo del libro o de su lectura.
  function tienePagina(s) {
    return s.items.includes('grimorio') || s.items.includes('transcripcion');
  }
  // Lector vivo, conocido y comprometido; si se da un lugar, además
  // presente en ese lugar (o contigo como acompañante). Muerta no lee.
  function lectorDe(s, lugar) {
    var candidatos = [
      { id: 'ines', casa: 'biblioteca', listo: s.cure.cientifica,
        nombre: 'Inés, con las gafas de media luna resbalándole por la nariz' },
      { id: 'ruiz', casa: 'iglesia', listo: s.cure.alternativa,
        nombre: 'El padre Ruiz, con la sotana remangada y la voz de mando' },
      { id: 'dario', casa: 'casa_vieja', listo: s.companion === 'dario',
        nombre: 'Darío, con las manos manchadas de tinta y la culpa entera' },
    ];
    for (var i = 0; i < candidatos.length; i++) {
      var c = candidatos[i], n = s.npcs[c.id];
      if (!c.listo || !n || !n.alive || !n.met) continue;
      if (c.id === 'ruiz' && !s.items.includes('transcripcion') && !s.items.includes('grimorio')) continue;
      if (!lugar || s.companion === c.id || lugar === c.casa || s.place === c.casa) return c;
    }
    return null;
  }
  function lugarCirculo(s) {
    if (prepared(s, 'circulo_biblioteca') || s.flags.ritualEnBiblioteca) return 'biblioteca';
    if (prepared(s, 'circulo_iglesia') || s.flags.ritualEnIglesia) return 'iglesia';
    if (prepared(s, 'circulo_bosque') || s.flags.ritualEnBosque) return 'bosque';
    return null;
  }
  // Cadena completa del ritual (salvo el precio, que se paga dentro):
  // comprendido + página real + lector presente + círculo en ese lugar.
  function faltaRitual(s, lugar) {
    var falta = [];
    if (!know(s, 'ritual', 2)) falta.push('todavía no comprendes qué hay que leer ni por qué');
    if (!tienePagina(s)) falta.push('no tienes el grimorio ni una transcripción de su última página');
    if (!lectorDe(s, lugar)) falta.push(lugar
      ? 'no hay aquí una voz viva y comprometida que pueda leerlo'
      : 'nadie vivo y comprometido puede poner la voz que lo lea');
    var circulo = lugar ? (prepared(s, 'circulo_' + lugar) ||
      s.flags['ritualEn' + lugar.charAt(0).toUpperCase() + lugar.slice(1)]) : !!lugarCirculo(s);
    if (!circulo) falta.push(lugar
      ? 'el círculo de sal y velas no está preparado en este lugar'
      : 'ningún círculo de sal y velas está preparado');
    if (s.flags.ritualConsumido) falta.push('el intento ya se consumió y la llamada aprendió tu voz');
    var matR = E.maturationReason && E.maturationReason(s, 'ritual');
    if (matR) falta.push(matR);
    return falta;
  }
  function puedeLeerRitual(s) {
    return know(s, 'ritual', 2) && tienePagina(s) && !!lectorDe(s, null) && !s.flags.ritualConsumido;
  }
  function ritualListo(s) {
    return faltaRitual(s, lugarCirculo(s)).length === 0 && !!lugarCirculo(s);
  }
  // Preparar el círculo consume velas y sal de verdad; sin ellas, la
  // opción se ve bloqueada con su motivo si ya sabes para qué sirven.
  function opcionCirculo(s, lugar, nombreLugar) {
    if (!know(s, 'ritual', 2) || prepared(s, 'circulo_' + lugar) ||
        s.flags['ritualEn' + lugar.charAt(0).toUpperCase() + lugar.slice(1)]) return null;
    var falta = [];
    if (!s.items.includes('velas')) falta.push('velas de cera');
    if (!s.items.includes('sal')) falta.push('sal gruesa');
    var flag = 'ritualEn' + lugar.charAt(0).toUpperCase() + lugar.slice(1);
    var o = { id: 'preparar_' + lugar, label: 'Preparar el círculo del ritual en ' + nombreLugar,
      cost: 2, goto: lugar,
      effects: [['removeItem', 'velas'], ['removeItem', 'sal'], ['cure', 'laboratorio'],
        ['flag', flag], ['prepared', 'circulo_' + lugar, true], ['noise', lugar, 1], ['fear', 6],
        ['log', 'mech', 'Trazas el círculo de sal con la mano firme y enciendes las velas de cera en las esquinas, gastando en ello la sal y la cera que tanto costó reunir. Cuando las llamas se inclinan todas hacia el centro, como si algo respirara desde ahí, sabes que el lugar está listo para la lectura. Ya no hay vuelta atrás sin pagar otro precio.']] };
    if (falta.length) o.blocked = 'Todavía no puedes trazar el círculo, porque te faltan ' +
      falta.join(' y ') + ' y nadie va a regalártelas en una ciudad cercada.';
    return o;
  }
  function opcionRitual(s, lugar, nombreLugar) {
    if (!know(s, 'ritual', 2)) return null;
    var falta = faltaRitual(s, lugar);
    var o = { id: 'ritual_' + lugar, label: 'Empezar el ritual inverso en ' + nombreLugar,
      cost: 1, goto: 'sintesis', requiresKnowledge: { ritual: 2 },
      effects: [['flag', 'sintesisEnMarcha'], ['flag', 'ritualLugar', lugar], ['place', lugar]] };
    if (falta.length) o.blocked = 'El ritual no puede empezar, porque ' + falta.join(' y ') + '.';
    return o;
  }
  // ¿Está preparada de verdad la huida cruzando el cerco?
  function huidaPreparada(s) {
    return !!(s.flags.tunelPreparado || s.items.includes('pase_convoy') ||
      s.flags.convoyAcordado || (s.flags.distraccionPreparada && s.flags.conocesCerco));
  }
  function faltaCerco(s) {
    var f = [];
    if (!know(s, 'cerco', 1)) f.push('conocer el cerco y por dónde respira');
    if (!huidaPreparada(s)) f.push('túnel despejado, pase del convoy o distracción con turnos conocidos');
    var matCerco = E.maturationReason && E.maturationReason(s, 'cerco');
    if (matCerco) f.push(matCerco);
    return f;
  }

  var NPCS = {
    ines: { name: 'Inés, la bibliotecaria', trust0: 42, look: 'Lleva gafas de media luna y un lápiz clavado en el moño, como si siempre estuviera a punto de catalogar el fin del mundo.', fear: 'Teme que el grimorio acabe leyéndola a ella, página a página, hasta dejarla vacía.', secret: 'Catalogó el grimorio como «fondo antiguo» y no avisó a nadie, porque avisar habría sido admitir que el libro le daba miedo.' },
    dario: { name: 'Darío, el que leyó el hechizo', trust0: 34, look: 'Es joven, lleva ojeras de tres noches sin dormir y tiene las manos manchadas de tinta hasta las muñecas.', fear: 'Teme que la llamada aprenda su nombre del todo y lo pronuncie una noche desde todas las gargantas muertas del barrio.', secret: 'Leyó la página en voz alta para impresionar a alguien, y la risa de aquella noche todavía le quema en los oídos.' },
    ruiz: { name: 'Padre Ruiz', trust0: 38, look: 'Lleva la sotana remangada y tiene manos de albañil, acostumbradas a arreglar bancos y a cargar colchonetas.', fear: 'Teme creer demasiado tarde, cuando ya no quede nadie a quien salvar con esa fe recién encontrada.', secret: 'Dejó de creer hace años y lo disimula con obras en la iglesia, como quien tapa una grieta con cal.' },
    lucia: { name: 'Lucía, la farmacéutica', trust0: 45, look: 'Lleva gafas, la bata abrochada hasta arriba y el pelo recogido con la prisa de quien no duerme desde hace días.', fear: 'Teme que descubran a su marido atado en la trastienda y que el pánico decida por ella.', secret: 'Su marido volvió a casa recitando algo dormido, con fiebre y olor a incienso, y ya no despertó siendo él.' },
    tomas: { name: 'Tomás, tu vecino', trust0: 50, look: 'Lleva un chaleco lleno de bolsillos y una linterna en la frente, listo para una emergencia que ya ha llegado.', fear: 'Teme que le pase algo a su mujer mientras él está fuera fingiendo que riega las plantas.', secret: 'Guarda comida para un mes y una escopeta que no sabe usar, y ambas cosas le dan vergüenza y consuelo.' },
    marta: { name: 'Marta, la del bar', trust0: 55, look: 'Lleva el moño apretado, el delantal siempre puesto y una voz de sargento que pone orden hasta en el pánico.', fear: 'Teme quedarse sola en el bar, sirviendo sopa a las sillas vacías mientras la horda araña la persiana.', secret: 'Esconde a su hermano desertor en el almacén, entre cajas de refrescos y mantas que huelen a lejía.' },
    hector: { name: 'Héctor, cabo del cerco', trust0: 30, look: 'Lleva el uniforme arrugado y una barba de guardia larga, de esas que crecen cuando nadie releva a nadie.', fear: 'Teme que le ordenen disparar a vecinos que conoce por el nombre, gente que le ha dado los buenos días durante años.', secret: 'Su hermana vive dentro del cerco, en tu misma calle, y cada noche mira hacia su ventana desde la valla.' },
    noa: { name: 'Noa, la mensajera', trust0: 48, look: 'Tiene quince años, una mochila enorme que le dobla la espalda y las zapatillas rotas de tanto cruzar el barrio corriendo.', fear: 'Teme que los adultos dejen de contar con ella y la encierren a salvo mientras la ciudad se apaga sin su ayuda.', secret: 'Conoce el túnel de servicio del colegio, su olor a agua estancada y la salida que respira tras el cerco.' },
  };
  var PLACES = {
    casa: { name: 'Tu casa', known0: true, x: 1, y: 2 },
    calle: { name: 'La calle', known0: true, x: 2, y: 2 },
    farmacia: { name: 'Farmacia de Lucía', known0: true, x: 3, y: 2 },
    bar: { name: 'Bar de Marta', known0: true, x: 4, y: 2 },
    biblioteca: { name: 'La biblioteca', known0: true, x: 2, y: 1 },
    casa_vieja: { name: 'La casa vieja', known0: true, x: 1, y: 1 },
    iglesia: { name: 'La iglesia', known0: true, x: 3, y: 1 },
    colegio: { name: 'Colegio (refugio)', x: 4, y: 1 },
    bosque: { name: 'El bosque', x: 0, y: 0 },
    cerco: { name: 'El cerco militar', x: 0, y: 2 },
  };
  var ITEMS = {
    reloj: { name: 'Reloj de pulsera', desc: 'Con él sabes la hora exacta, aunque las campanas de la iglesia hayan empezado a sonar cuando les da la gana, sin viento y sin mano que las toque.' },
    linterna: { name: 'Linterna', desc: 'Su haz te deja ver de noche entre coches y barricadas, aunque también anuncia tu paso a cualquier muerto que esté escuchando la llamada.' },
    comida: { name: 'Comida enlatada', desc: 'Una lata que calma el estómago y, un poco, la cabeza; en un barrio cercado, además, abre puertas que el dinero ya no abre.' },
    antibioticos: { name: 'Antibióticos', desc: 'Sirven para heridas e infecciones de las de siempre, pero contra la mordida que recita y la llamada que la sigue no hacen nada.' },
    sarten: { name: 'Sartén de hierro', desc: 'Es de hierro macizo y en la mano pesa como una promesa; cuando golpea un cráneo muerto, suena casi como una campana pequeña.' },
    pistola: { name: 'Pistola', desc: 'Cada tiro lo oye el barrio entero, y también lo oye lo otro: la horda que gira la cabeza hacia el estampido como hacia una voz que por fin dice algo.' },
    balas: { name: 'Balas', desc: 'Sin balas, la pistola no es más que un pisapapeles frío con gatillo, inútil ante una puerta que arañan desde fuera.' },
    tablones: { name: 'Tablones y clavos', desc: 'Con estos tablones y clavos puedes barricar una puerta contra la horda o apuntalar un túnel que se viene abajo, pero solo te darán para una de las dos cosas.' },
    radio: { name: 'Radio a pilas', desc: 'Entre locuciones y rumores, a veces se cuela entre las interferencias una voz baja que recita palabras que no deberían salir de ninguna emisora.' },
    vendas: { name: 'Vendas', desc: 'Un rollo de gasa limpia para vendarte una herida antes de que el olor a sangre atraiga a quien no debe.' },
    grimorio: { name: 'El grimorio', desc: 'Tiene la piel oscura, los cierres de latón fríos al tacto y unas páginas que pesan más que el libro entero; en su última hoja duerme el contrahechizo.' },
    transcripcion: { name: 'Transcripción del contrahechizo', desc: 'Es la última página copiada letra a letra por una mano que temblaba, y basta para que otra voz pueda leer el contrahechizo sin tocar el grimorio.' },
    velas: { name: 'Velas de cera', desc: 'Son velas de cera de las de antes, cuya llama tiembla cuando algo se acerca en la oscuridad y alumbra sin delatarte tanto como una linterna.' },
    sal: { name: 'Sal gruesa', desc: 'Dicen que un puñado de sal en la cara desorienta a un muerto y que una línea trazada en el umbral lo detiene, como si la carne muerta recordara una frontera antigua.' },
    campana: { name: 'Campana de mano', desc: 'Su tañido limpio rompe la llamada durante un momento, igual que una palmada despierta a un sonámbulo, y en el cerco puede atraer todas las miradas hacia donde tú quieras.' },
    llave_biblioteca: { name: 'Llave de la biblioteca', desc: 'Abre el fondo antiguo y la puerta trasera de la biblioteca, y Inés la ha guardado siempre como se guarda un secreto que quema.' },
    incienso: { name: 'Incienso', desc: 'Huele como la casa vieja de Darío, dulce y funerario; en el ritual perfuma el círculo, pero en la calle ese hedor puede marcarte ante la horda.' },
    pase_convoy: { name: 'Pase del convoy', desc: 'Es un papel firmado por Héctor con la mano temblorosa, y al otro lado del cerco esa firma vale casi tanto como una vida.' },
    mapa_tunel: { name: 'Mapa del túnel', desc: 'Noa lo dibujó en una servilleta con trazos rápidos: el colegio, el colector oscuro y la salida que respira tras el cerco militar.' },
  };

  var SCENES = {};

  // ================= INICIO / DÍA 0 =================
  SCENES.inicio = {
    title: 'Día 0 — Tu cocina', place: 'casa',
    art: { priority: 'estancia', actors: [], image: 'casa', ono: '¡DON… DON…!', bubble: '…las campanas suenan sin viento…' },
    text: 'Las campanas de la iglesia suenan a deshora y sin viento, con tres golpes lentos que no son de misa ni de entierro y que te dejan el café frío en la mano. La radio de la cocina lo comenta entre risas nerviosas: «…y en el barrio, los cuervos llevan toda la mañana quietos en los tejados, mirando. Cosas del otoño, suponemos». En el grupo del barrio alguien escribe: «¿Habéis olido lo de la casa vieja? Huele a incienso a estas horas». Otra vecina añade que su marido recitaba dormido, en un idioma que no era el suyo. Nadie contesta durante un minuto largo, en el que solo se oye el zumbido de la nevera. Luego tres personas escriben a la vez, y ninguna dice lo que todas están pensando.',
    options: [
      { id: 'escuchar', label: 'Escuchar la radio hasta que digan algo de verdad', cost: 1, goto: 'calle',
        effects: [['clue', 'campanas sin viento'], ['item', 'radio'], ['place', 'calle'],
          ['log', 'info', 'El locutor bromea con los cuervos quietos en los tejados, pero la segunda vez que repite la gracia ya no se ríe nadie en el estudio. Sales a la calle con las campanas todavía sonando en los oídos.']] },
      { id: 'ventana', label: 'Mirar por la ventana hacia los cuervos y la casa vieja', cost: 1, goto: 'calle',
        effects: [['clue', 'cuervos quietos mirando'], ['place', 'calle'],
          ['log', 'info', 'Una docena de cuervos ocupa el tejado de enfrente y todos miran hacia la casa vieja con la cabeza ladeada, sin que ni uno solo se mueva. El de la esquina, eso sí, ladea la cabeza un poco más cuando te asomas, como si acabara de añadirte a la lista de cosas que vigila. Bajas a la calle y los cuervos, sin moverse, te siguen con la mirada.']] },
      { id: 'preparar', label: 'Preparar la mochila antes de salir', cost: 1, goto: 'casa',
        effects: [['item', 'reloj'], ['item', 'linterna'], ['log', 'info', 'Guardas el reloj, la linterna y una botella de agua en la mochila, con las manías ordenadas de una persona normal que todavía cree serlo.']] },
      { id: 'salir', label: 'Salir a la calle como si fuera un día normal', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 3]] },
    ],
  };

  // ================= LUGARES (hub narrativo) =================
  SCENES.casa = {
    title: 'Tu casa', place: 'casa',
    art: function (s) { return { priority: 'estancia', actors: s.companion ? [s.companion] : [], image: 'casa', ono: s.day >= 2 ? '¡TOC… TOC…' : null, bubble: null }; },
    text: function (s) {
      if (s.day >= 5 && !know(s, 'ritual', 2)) return 'Sobre la mesa de la cocina has puesto lo que puede salvarte y lo que solo pesa: una muda seca, la fotografía que no quieres dejar atrás y lo que quede de comida. Fuera, los vecinos preparan barricadas y trueques con la misma seriedad con la que antes preparaban una mudanza, y las campanas suenan a deshora sin que nadie sepa todavía por qué. Hoy no se trata de resistir en casa, sino de dejar lista una salida antes de que la cuenta atrás te quite la elección.';
      return dia(s, [
        'Tu casa huele a café recién hecho y a una normalidad que ya cruje. Por la ventana se ve la casa vieja, al final de la calle, con las persianas cerradas y un hilo de humo de incienso escapando por una rendija. Los cuervos siguen en el tejado de enfrente, y no miran a la calle: miran hacia allí, todos a la vez.',
        'La casa ya no parece un refugio, sino un sitio donde esperar a que algo decida por ti. Fuera, alguien recita en voz baja y se calla de golpe, como si una mano le tapara la boca. En la puerta han aparecido arañazos que ayer no estaban, o que sí estaban y no quisiste ver.',
        'El cerco militar ha convertido tu casa en una isla de ladrillo. Queda lo que queda en la despensa y el silencio de los vecinos que ya no ponen la tele. De noche, las campanas suenan una sola vez, sin viento y sin mano que las empuje, y el barrio entero contiene el aliento.',
                'En el rellano, los vecinos han dejado una mesa plegable con sopa caliente, pan duro y una lista de turnos de guardia escrita a mano. Tomás te guarda un cuenco y te cuenta, bajando la voz, quién duerme en cada piso y quién recita dormido sin llegar a despertarse. Tu casa sigue oliendo a café frío, pero por primera vez desde el brote el bloque entero parece una sola casa, con sus normas, sus miedos y su cena compartida.',
        'La casa cruje de noche como si respirara con pulmones de madera vieja. Cada ruido de la escalera es una pregunta, y algunas preguntas ya saben tu nombre y lo pronuncian mal. Puedes barricar la puerta, descansar un rato o salir a la calle; no queda mucho más que elegir.',
                'Sobre la mesa de la cocina has puesto lo que puede salvarte y lo que solo pesa: la sal, las velas si las tienes, una muda seca y la fotografía que no quieres dejar atrás. Fuera, los vecinos preparan barricadas y trueques con la misma seriedad con la que antes preparaban una mudanza. Hoy no se trata de resistir en casa, sino de dejar listo el ritual o la huida antes de que la cuenta atrás te quite la elección.',
        'Es el último día en esta casa, pase lo que pase cuando amanezca. Las paredes guardan la forma de una vida que ya no vuelve, con sus olores y sus ruidos pequeños. Lo que hagas hoy decidirá cómo sales de aquí, y si sales siendo todavía tú.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 3 && !s.flags.convivenciaRellano) o.push({ id: 'convivencia_rellano', label: 'Bajar al rellano a cenar con Tomás y los vecinos', cost: 1, goto: 'casa',
        effects: [['flag', 'convivenciaRellano'], ['met', 'tomas'], ['trust', 'tomas', 12], ['fear', -10], ['tired', -6], ['stat', 'ayudaste', 'los vecinos del rellano'],
          ['log', 'narr', 'Tomás te sirve sopa caliente y te cuenta quién duerme en cada piso y quién recita dormido sin despertarse. «Si esta noche oyes tu nombre en la escalera, no contestes», te dice, y luego se ríe sin ganas y te pasa el pan, porque en este bloque hasta el miedo se reparte entre todos.']] });
      if (s.day === 5 && !s.flags.mochilaPreparada) o.push({ id: 'preparar_mochila',
        label: know(s, 'ritual', 1) ? 'Preparar la mochila con sal y lo imprescindible para salir corriendo' : 'Preparar la mochila con lo imprescindible para salir corriendo',
        cost: 1, goto: 'casa',
        effects: [['flag', 'mochilaPreparada'], ['fear', -6]]
          .concat(know(s, 'ritual', 1) ? [['item', 'sal']] : [])
          .concat([['log', 'narr', know(s, 'ritual', 2)
            ? 'Dejas la mochila junto a la puerta con sal de cocina, una muda seca y lo imprescindible para el ritual o para la huida. Preparar el final no te quita el miedo, pero te devuelve algo parecido a una elección.'
            : 'Dejas la mochila junto a la puerta con una muda seca y lo imprescindible para salir corriendo si la noche se tuerce. Preparar la huida no te quita el miedo, pero te devuelve algo parecido a una elección.']]) });
      var r = registrar(s, 'casa', ['sarten', 'sal', 'comida', 'vendas'], 'Registrar la cocina y los cajones');
      if (r) o.push(r);
      if (s.items.includes('comida')) o.push({ id: 'comer', label: 'Comer algo caliente, como una persona', cost: 1, goto: 'casa',
        effects: [['removeItem', 'comida'], ['tired', -18], ['fear', -8], ['log', 'info', 'Comes despacio, con la cuchara caliente entre los dedos, y durante un rato el mundo casi parece normal otra vez.']] });
      if (s.items.includes('tablones') && !s.flags.casaBarricada) o.push({ id: 'barricar', label: 'Barricar la puerta con tablones', cost: 2, goto: 'casa',
        effects: [['removeItem', 'tablones'], ['flag', 'casaBarricada'], ['noise', 'casa', 2], ['fear', -10],
          ['log', 'mech', 'Clavas los tablones en cruz sobre la puerta hasta que la barricada aguanta tu peso, y sabes que esta noche dormirás a salvo; el martilleo, eso sí, lo ha oído todo el bloque y quizá algo más.']] });
      if (s.items.includes('sal') && know(s, 'ritual', 1) && !s.flags.salPuerta) o.push({ id: 'sal_puerta', label: 'Trazar una línea de sal en la puerta', cost: 1, goto: 'casa',
        effects: [['flag', 'salPuerta'], ['fear', -10],
          ['log', 'narr', 'Trazas la línea de sal con la mano firme y no sabes si de verdad funciona, pero anoche lo que arañaba la puerta se detuvo justo ahí, respirando al otro lado, y eso ya dice mucho.']] });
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
        bubble: s.day === 0 ? (s.flags.hablasteTomas0 ? 'Anoche recitaba dormido, y sonaba a latín.' : '¿Has oído las campanas? No hacía viento.') : null };
    },
    text: function (s) {
      return dia(s, [
        'La calle finge normalidad con demasiado esfuerzo, como un actor que ha olvidado su papel. Tomás, tu vecino, riega unas plantas ya regadas y mira hacia la casa vieja, que huele a incienso con las persianas cerradas. La manguera chorrea sobre la acera y él ni se da cuenta. Los cuervos no se mueven de los tejados. En la farmacia, Lucía baja la persiana a una hora en la que nunca la baja, y el padre Ruiz cruza la plaza mirando la torre de la iglesia como quien mira una deuda antigua.',
        'La calle ya no finge nada. Hay una maleta abierta en la acera, un coche con las puertas de par en par y, al fondo, alguien que camina como si le hubieran quitado el manual de instrucciones del cuerpo. Camina hacia la casa vieja con los brazos flojos. No es el único. Desde cada esquina llega otro, despacio, con ese gemido bajo que ya no parece salir de una garganta, y todos convergen en la misma puerta cerrada.',
        'Hay barricadas de contenedores, un todoterreno militar a lo lejos y el zumbido de un helicóptero que nunca aterriza. El ejército ha dibujado un círculo de alambrada alrededor de la ciudad, y dentro de ese círculo los muertos dibujan otro más pequeño, de pasos lentos y hedor a carne fría, alrededor de la casa vieja.',
                'La calle se ha llenado de colas tranquilas para el agua, carretillas con mantas y vecinos que se saludan por su nombre como si nombrarse fuera una forma de seguir vivos. Noa cruza entre los refugios con mensajes cosidos a la memoria, y Marta ha colgado en la puerta del bar las normas de convivencia con letra enorme. A lo lejos se oye un gemido que nadie comenta, porque hoy la ciudad cercada intenta, contra todo pronóstico, vivir un día casi normal.',
        'La calle es de quien la cruza rápido y sin hacer ruido, pegado a las fachadas. La gente se mueve en grupos pequeños, se mira largamente y ya nadie saluda. De noche se oye la llamada, que no es un sonido sino la sensación pegajosa de que alguien te nombra desde muy lejos y los muertos levantan la cabeza.',
                'En las esquinas han aparecido mesas de trueque donde se cambian velas por comida, tablones por medicinas y favores por un sitio en un convoy que quizá ni exista. Los vecinos miran hacia la valla y los militares miran hacia dentro, y entre unos y otros crece una desconfianza que huele a humo y a escasez. Cada campanada sin viento recuerda que preparar el final ya no es un plan para mañana, sino el trabajo de hoy.',
        'El humo sube en dos direcciones y la horda deriva hacia el ruido de anoche, arrastrando los pies entre cristales rotos. Hoy la calle no es un lugar donde estar, sino una cuenta atrás con aceras, farolas apagadas y cuervos de testigos.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 0 && !s.flags.hablasteTomas0) o.push({ id: 'tomas0', label: 'Preguntarle a Tomás qué ha oído', cost: 1, goto: 'calle',
        effects: [['met', 'tomas'], ['flag', 'hablasteTomas0'], ['clue', 'un vecino que recita dormido'], ['know', 'ritual', 1], ['rumor', 0],
          ['log', 'narr', 'Tomás baja la manguera, que sigue chorreando sobre sus zapatos, y te habla sin mirarte del todo: «El marido de Lucía recitaba anoche dormido, en un idioma que no era el suyo. Y Darío, el de la casa vieja, lleva tres días sin salir. El olor a incienso llega hasta aquí, ¿lo notas?»']] });
      if (s.day >= 1 && (s.places.calle.noise >= 3 || E.phaseOf(s) === 'noche' || E.phaseOf(s) === 'anochecer') && !s.flags.emboscadaCalle) {
        o.push(combatOpt('emboscada', 'Cruzar entre los coches, donde algo se mueve', 1,
          spec(s, 'Un muerto que recita entre los coches', 7, 'calle', 'calle', 'calle', 'casa', { noise: 2,
            win: [['flag', 'emboscadaCalle'], ['fear', -4]],
            partial: [['flag', 'emboscadaCalle'], ['health', -8], ['fear', 8]],
            lose: [['flag', 'emboscadaCalle'], ['health', -16, 'El muerto te alcanzó entre los coches y te arañó el brazo con unas uñas que ya no eran de nadie antes de que pudieras zafarte.'], ['fear', 14], ['place', 'casa']] })));
      }
      if (s.day >= 2) o.push({ id: 'atajo_callejon', label: 'Atajar por el callejón hasta la biblioteca', cost: 1, move: true, goto: 'biblioteca',
        effects: [['place', 'biblioteca'], ['fear', 4], ['log', 'info', 'El callejón acorta el camino entre fachadas que sudan humedad y sales junto a la puerta trasera de la biblioteca, con el corazón en la garganta: también acorta la distancia con lo que sea que recita en la oscuridad, y no conviene abusar de él.']] });
      var r = registrar(s, 'calle', ['tablones', 'balas', null], 'Registrar el coche abandonado y los contenedores');
      if (s.day >= 1 && r) o.push(r);
      o = o.concat(exits([['farmacia', 'la farmacia'], ['casa', 'tu casa'], ['casa_vieja', 'la casa vieja'], ['biblioteca', 'la biblioteca']]));
      if (o.length < 5) o.push({ id: 'cerco_ir', label: 'Ir hacia el cerco militar', cost: 2, move: true, goto: 'cerco', effects: [['place', 'cerco']] });
      return cap5(o);
    },
  };

  // Encuentro reutilizable: vuelve a donde ibas con __return__.
  SCENES.encuentro = {
    title: 'Algo se gira hacia ti', place: null,
    art: { priority: 'peligro', actors: ['zombi2'], image: 'calle', ono: '¡GRRR…!', bubble: null },
    text: function (s) {
      return 'En ' + E.placePhrase(s, s.place) +
        ' huele a incienso, a humedad y a un hedor dulce que se pega a la ropa. Una figura se gira hacia ti con la lentitud de quien escucha una voz que tú no oyes. Tiene las manos manchadas de tinta, como Darío, pero no es Darío: ya no es nadie, y aun así viene hacia ti llamándote por un nombre que casi es el tuyo.';
    },
    options: function (s) {
      var o = [
        combatOpt('pelea_encuentro', 'Hacerle frente aquí mismo', 1,
          spec(s, 'El muerto que te ha oído', 8, s.place, '__return__', '__return__', 'casa', { noise: 2,
            win: [['fear', -4], ['log', 'narr', 'Cae sobre los adoquines mojados y, por un segundo, parece solo una persona dormida; luego recuerdas que los muertos de la llamada no duermen, solo esperan.']],
            partial: [['health', -10], ['fear', 12]],
            lose: [['health', -18, 'El muerto del callejón te alcanzó.'], ['fear', 16], ['place', 'casa']] })),
      ];
      if (s.items.includes('campana') || s.items.includes('sal')) {
        o.push(combatOpt('objeto_encuentro', 'Romperle la frase con la campana o la sal y pasar', 1,
          spec(s, 'El muerto que te ha oído, distraído', 7, s.place, '__return__', '__return__', 'casa', { noise: 2,
            win: [['fear', 4], ['log', 'narr', 'El tañido de la campana o el puñado de sal lo detienen como una mano firme en el pecho, y pasas pegado a la pared mientras él escucha otra cosa que no eres tú.']],
            partial: [['health', -8], ['fear', 12]],
            lose: [['health', -16, 'Te agarró de la chaqueta en el callejón y su aliento frío te rozó la nuca.'], ['fear', 16], ['place', 'casa']] })));
      }
      o.push(combatOpt('huir_encuentro', 'Retroceder y correr sin darle la espalda', 1,
        spec(s, 'El muerto que te ha oído, detrás de ti', 7, s.place, '__return__', '__return__', 'casa', { noise: 2,
          win: [['fear', 6], ['log', 'narr', 'Corres sin darle la espalda y él se queda mirando el sitio donde estabas, con la boca abierta, como si la llamada tardara en decirle que ya no estás ahí.']],
          partial: [['health', -8], ['fear', 14], ['tired', 10]],
          lose: [['health', -18, 'Te alcanzó corriendo y sus dedos muertos se cerraron sobre tu hombro.'], ['fear', 16], ['place', 'casa']] })));
      return o;
    },
  };

  SCENES.farmacia = {
    title: 'Farmacia de Lucía', place: 'farmacia',
    art: function (s) {
      return { priority: 'npc', actors: ['lucia'], image: 'farmacia', ono: '¡CLANC!',
        bubble: s.day === 0 && !s.flags.avisasteLucia ? '¿Tú también vienes por lo de las campanas?'
        : s.day === 0 ? (s.npcs.lucia.trust >= 60 ? 'Si recita, no abro. Prometido.' : 'Las campanas serán de la iglesia. Ya.')
        : 'No te acerques a la puerta de atrás, por favor.' };
    },
    text: function (s) {
      if (s.npcs.lucia.alive && s.day >= 4 && !know(s, 'ritual', 2)) return 'Quedan cuatro estanterías medio vacías y Lucía, de pie entre el olor a alcohol y a fiebre, repartiendo lo poco que hay con una libreta de nombres. «Si lo de las campanas se puede deshacer, deshazlo», te dice mirando la puerta atrancada de atrás. «Por él, y por todos.»';
      if (!s.npcs.lucia.alive) return 'La farmacia está abierta de par en par y vacía de una forma que duele mirar. La persiana cuelga arrancada y, detrás del mostrador, la bata de Lucía sigue doblada con cuidado, como si fuera a volver a ponérsela. Nadie va a volver. En el cristal, alguien ha escrito con el dedo sobre el polvo una palabra que no terminas de leer, y mejor así.';
      return dia(s, [
        'La farmacia huele a alcohol, a cerrado y a un fondo dulzón que no debería estar ahí. Lucía ha bajado la persiana hasta la cintura y habla por el hueco, con la bata abrochada hasta arriba y las manos temblando. «Mi marido volvió anoche de casa de Darío con fiebre, recitando algo dormido», te dice. «Está descansando atrás. No entres, por favor, y no hagas ruido.» Detrás de ella, entre las estanterías, algo roza una caja con la lentitud de quien escucha otra voz y no quiere interrumpirla.',
        'Lucía te mira a través del cristal con los ojos hinchados de quien no ha dormido. La persiana está a medio bajar y una silla atranca la puerta de atrás, de donde llega un roce rítmico. «Sigue durmiendo», dice demasiado rápido. «A veces dice palabras, pero no son suyas.» En el mostrador esperan antibióticos y velas de cera de las de antes, alineados como soldados.',
        'La farmacia se ha convertido en un puesto de socorro sin permiso, con vendas, suero y gente sentada en el suelo frío. Lucía manda con voz baja y manos firmes, sin perder a nadie de vista. Atrás, la puerta sigue atrancada y con una línea de sal en el umbral. Nadie pregunta ya qué hay detrás, porque todos lo saben y nadie quiere oírlo en voz alta.',
                'La farmacia funciona como un refugio pequeño y ordenado, con una libreta de nombres, turnos para sentarse y una olla que Lucía calienta entre caja y caja de vendas. «Aquí nadie grita y nadie entra recitando», dice, señalando la línea de sal de la puerta de atrás. La gente espera en silencio, comparte el agua y se mira las manos, como si convivir bien también fuera una medicina contra el pánico.',
        'Quedan cuatro estanterías medio vacías y Lucía, de pie entre el olor a alcohol y a fiebre. Lo demás se lo ha llevado la ciudad a puñados. Ella sigue repartiendo lo poco que hay con una libreta de nombres, como si apuntarlo lo hiciera justo. «Si lo del libro se puede deshacer, deshazlo», te dice. «Por él, y por todos.»',
                'Las estanterías de la farmacia muestran ya el fondo, y Lucía reserva lo último que queda para quien prepare de verdad el ritual o la huida. «Velas, sal y vendas hay para un plan serio, no para tres planes a medias», te advierte, con la libreta de nombres abierta y la foto de su marido mirando desde el mostrador. En la calle, el trueque y la escasez son tan duros como la horda.',
        'Lucía ha hecho las maletas y ha dejado junto a la puerta una mochila, su libreta de nombres y la foto de su marido. «Hoy decido si me voy o si me quedo a terminar esto», dice, mirándote por encima de las gafas. «Y depende, en buena parte, de lo que traigas tú.»',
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
              ['log', 'narr', 'Cuando le cuentas lo de las campanas sin viento y los cuervos quietos, Lucía deja de reírse a mitad de risa y se le hiela la cara. «Mi marido me dijo que si empezaba a recitar no abriera la puerta de atrás», confiesa. «Pensé que era la fiebre hablando, y ojalá lo hubiera sido.»']],
            failEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', -5],
              ['log', 'narr', '«Estás viendo demasiadas series, cariño. Las campanas serán de la iglesia y ya está», te corta Lucía, y cierra la persiana un palmo más. No del todo. Deja una rendija, y por la rendija sigue mirando la calle.']] } });
        if (!s.items.includes('antibioticos') && !s.flags.antibioticosDados) o.push({ id: 'pedir_antibioticos', label: 'Pedirle antibióticos y contarle la verdad', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (antibióticos)', npc: 'lucia', base: 40, threshold: 60,
            bonuses: [{ flag: 'avisasteLucia', value: 20, label: 'la avisaste' }, { tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'medicina', value: 10, label: 'sabes de qué hablas' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['item', 'antibioticos'], ['flag', 'antibioticosDados'], ['trust', 'lucia', 8], ['know', 'ritual', 1],
              ['log', 'narr', 'Lucía te da la caja de antibióticos y baja la voz hasta convertirla en un hilo: «Estuvo en casa de Darío la noche que empezaron las campanas. Si alguien sabe qué es esto, es Inés, la de la biblioteca. Ella le prestó el libro.»']],
            failEffects: [['trust', 'lucia', -4], ['log', 'narr', '«No puedo darte nada», dice Lucía, abrazándose a sí misma. «Si se despierta recitando…» Te pide que te vayas, y justo entonces la puerta de atrás hace un ruido pequeño y horrible, como de uñas sobre madera.']] } });
        if (!s.items.includes('velas') && !s.flags.velasDadas && know(s, 'ritual', 1)) o.push({ id: 'pedir_velas',
          label: know(s, 'ritual', 2) ? 'Pedirle velas de cera para el círculo' : 'Pedirle velas, como hacía tu abuela por si acaso',
          cost: 1, goto: 'farmacia', requiresKnowledge: { ritual: 1 },
          effects: [['item', 'velas'], ['flag', 'velasDadas'], ['trust', 'lucia', 4],
            ['log', 'narr', '«Velas, como mi abuela», murmura Lucía, y te las da sin reírse. «La sal gruesa se me acabó entre la puerta y lo de atrás; la de cocina de tu casa servirá, si aún te queda. Ella decía que la sal va en la puerta y la vela en la ventana, por si acaso. Pues por si acaso, ¿no?»']] });
        if (s.items.includes('comida')) o.push({ id: 'intercambio_lucia', label: 'Ofrecerle comida a cambio de medicinas y refugio', cost: 1, goto: 'farmacia',
          effects: [['removeItem', 'comida'], ['item', 'vendas'], ['trust', 'lucia', 14], ['flag', 'refugioFarmacia'],
            ['log', 'narr', 'Lucía acepta la comida, pero rechaza tu linterna con un gesto firme: «La necesitarás tú más que yo.» Luego mira las latas y sonríe de verdad por primera vez en días: «Menú degustación del fin del mundo, y sin reserva.»']] });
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
    art: { priority: 'peligro', actors: ['lucia', 'zombi1'], image: 'farmacia', ono: '¡GRRR…!', bubble: 'Está atado a una silla. No me mires así, por favor.' },
    text: 'Lucía se echa a llorar sin hacer ruido, como quien ya ha practicado demasiado. «No duerme», confiesa. «Está atado a una silla y recita sin parar. A veces dice mi nombre, y a veces solo hace… eso, ese gemido, y las campanas le contestan desde la torre.» Detrás de la puerta atrancada, algo tira de una cuerda con paciencia de animal. «No me pidas que lo mate», suplica. «Pídeme cualquier otra cosa.»',
    options: function (s) {
      var o = [
        { id: 'ayudar_marido', label: 'Ayudarla a decidir y a despedirse tras la puerta reforzada', cost: 2, goto: 'farmacia',
          effects: [['flag', 'maridoResuelto'], ['trust', 'lucia', 25], ['stat', 'ayudaste', 'Lucía con su marido'], ['fear', 10], ['know', 'ritual', 1], ['item', 'sal'],
            ['log', 'narr', 'Trazáis juntos la línea de sal, reforzáis la puerta con una estantería y ella le habla a través de la madera como a una persona, despidiéndose sin decir adiós. Luego te cuenta la noche de Darío: el grimorio abierto, la página leída en voz alta y la risa que se cortó de golpe cuando las campanas contestaron.']] },
      ];
      if (E.hasTag(s, 'medicina')) o.push({ id: 'sedar_marido', label: 'Sedarlo y anotar lo que recita con mano de enfermera', cost: 2, goto: 'farmacia',
        effects: [['flag', 'maridoResuelto'], ['know', 'ritual', 1], ['trust', 'lucia', 18], ['fear', 8], ['clue', 'la llamada tiene palabras'],
          ['log', 'mech', 'Anotas la recitación sílaba a sílaba mientras la boca muerta se mueve sin prisa, y aunque no entiendes nada, sabes que Inés sí lo entenderá: es el hechizo repetido por quien ya no debería hablar.']] });
      o.push(combatOpt('entrar_marido', 'Entrar y acabar con ello tú mismo', 1,
        spec(s, 'El marido de Lucía, atado y furioso', 8, 'farmacia', 'farmacia', 'farmacia', 'calle', { noise: 3,
          win: [['flag', 'maridoResuelto'], ['trust', 'lucia', -10], ['fear', 12], ['log', 'narr', 'Lucía no te lo agradece, pero tampoco te echa de la farmacia; hay silencios que son las dos cosas a la vez y pesan como una losa.']],
          partial: [['flag', 'maridoResuelto'], ['health', -10], ['fear', 14], ['trust', 'lucia', -6]],
          lose: [['health', -18, 'Se soltó de una mano y sus dedos fríos te buscaron la garganta.'], ['fear', 16], ['place', 'calle'],
            ['log', 'danger', 'Sales a la calle con la camisa rota y el corazón golpeándote las costillas. Atrás, Lucía grita el nombre de su marido, no el tuyo, y ese grito te sigue media calle.']] })));
      o.push({ id: 'dejar_marido', label: 'Marcharte y dejarla con su secreto', cost: 1, goto: 'calle',
        effects: [['flag', 'dejasteLucia'], ['trust', 'lucia', -12], ['place', 'calle'],
          ['log', 'narr', 'La puerta de la farmacia se cierra con un clic suave. Lucía se queda a solas con su secreto y con el roce de la silla al otro lado, y tú te marchas con la sensación de haber llegado tarde a algo importante.']] });
      return o;
    },
  };
  SCENES.farmacia_trasera = {
    title: 'Trastienda de la farmacia', place: 'farmacia',
    art: { priority: 'peligro', actors: ['zombi1'], image: 'farmacia', ono: '¡CRAC!', bubble: null },
    text: 'La puerta trasera cede con un crujido que suena a disparo en el silencio de la farmacia. Dentro huele a fiebre, a desinfectante y a carne que ya no está viva del todo. Coges medicinas de la estantería y entonces la silla del rincón se mueve. El marido de Lucía, atado, abre los ojos, que no son ojos de persona despierta, y su boca ya está formando la primera palabra de la llamada.',
    options: function (s) {
      return [
        combatOpt('pelea_marido', 'Defenderte entre las estanterías', 1,
          spec(s, 'El marido de Lucía se suelta', 8, 'farmacia', 'farmacia', 'calle', 'calle', { noise: 3,
            win: [['item', 'antibioticos'], ['flag', 'maridoResuelto'], ['fear', 10]],
            partial: [['item', 'vendas'], ['health', -8], ['fear', 14], ['place', 'calle']],
            lose: [['health', -20, 'Te alcanzó en la trastienda, entre cajas caídas y olor a alcohol derramado.'], ['fear', 18], ['place', 'calle']] })),
        { id: 'esconderse_trasera', label: 'Esconderte tras las estanterías y aguantar la respiración', cost: 1, goto: 'farmacia',
          check: { label: 'Sigilo (trastienda)', base: 42, threshold: 56,
            bonuses: [{ tag: 'percepcion', value: 14, label: 'oído fino' }, { tag: 'calma', value: 10, label: 'sangre fría' }],
            successGoto: 'farmacia', failGoto: 'calle',
            successEffects: [['item', 'antibioticos'], ['fear', 10], ['log', 'narr', 'El muerto golpea una estantería y se distrae con su propio ruido, ladeando la cabeza como un perro que oye un silbato, y tú sales con las medicinas y el corazón en la garganta.']],
            failEffects: [['health', -12, 'Te encontró entre las estanterías y te echó encima todo su peso frío.'], ['fear', 16], ['place', 'calle']] } },
        { id: 'huir_trasera', label: 'Soltarlo todo y salir corriendo', cost: 1, goto: 'calle',
          effects: [['fear', 12], ['noise', 'farmacia', 2], ['place', 'calle'],
            ['log', 'narr', 'Lucía te ve salir corriendo y no dice nada, pero su cara lo dice todo; luego abre la libreta y lo apunta, porque en esta ciudad hasta la traición se registra.']] },
      ];
    },
  };

  SCENES.bar = {
    title: 'Bar de Marta', place: 'bar',
    art: function (s) { return { priority: 'npc', actors: ['marta', 'noa'], image: 'bar', ono: '¡CLIN!', bubble: s.day === 0 ? '¿Café o rumores? Hoy sirvo de los dos.' : 'Aquí se duerme por turnos, y se calla por turnos.' }; },
    text: function (s) {
      if (s.day === 4 && !know(s, 'ritual', 2)) return 'El bar huele a humanidad encerrada, a sopa recalentada y a ropa sin lavar. Dos grupos discuten si el ejército vendrá a rescatarlos o a limpiar la ciudad, y si lo de las campanas sin viento tiene explicación o es solo el miedo buscando una. Marta golpea la barra con una cuchara hasta que callan: «Aquí se discute cenando. El que quiera gritar, a la calle, que allí ya gritan otros y no cobran entrada.»';
      return dia(s, [
        'El bar de Marta huele a café, a lejía y a pan tostado. En la tele, un tertuliano explica que las campanas sin viento son «un fenómeno acústico» con una convicción sospechosa. Noa, la chica de la mochila enorme, escucha desde la barra como quien memoriza un parte de guerra. Marta te sirve sin preguntar y sonríe de medio lado: «¿Café o rumores? Hoy hay de los dos, y los rumores salen más caros.»',
        'El bar es ahora un refugio con normas escritas en la pizarra del menú, con la tiza apretada de Marta: «Nadie entra recitando. El agua se apunta. Si lloras, en la cocina.» Marta manda sin levantar la voz, y Noa entra y sale con mensajes entre refugios, porque los adultos ya no se atreven a cruzar la calle y ella sí.',
        'Quedan doce personas y una nevera que zumba a ratos, como si también tuviera miedo. Marta reparte sopa caliente y turnos de guardia con la misma cuchara. Su hermano, el que «está de viaje», duerme en el almacén y no sale nunca a la calle, porque es desertor aunque nadie pronuncie la palabra. Del helicóptero del hospital ya no habla nadie: lo requisó el ejército el primer día y no ha vuelto.',
                'El bar de Marta ha aprendido a convivir consigo mismo, con turnos de cocina, una lista de nombres en la pizarra y discusiones que se resuelven cenando antes de que suban de tono. Noa come de pie junto a la barra y repite los mensajes de los otros refugios como quien lee el parte del tiempo. «Hoy se duerme por turnos y se calla por turnos», dice Marta, y por una noche la frase suena casi a hogar.',
        'El bar huele a humanidad encerrada, a sopa recalentada y a ropa sin lavar. Dos grupos discuten si el ejército vendrá a rescatarlos o a limpiar la ciudad, y si lo del grimorio es verdad o una forma de no decir «virus». Marta golpea la barra con una cuchara hasta que callan: «Aquí se discute cenando. El que quiera gritar, a la calle, que allí ya gritan otros y no cobran entrada.»',
                'Marta ha convertido una mesa del bar en mostrador de trueque, con velas, tablones, latas y promesas alineados bajo la pizarra de normas. Los vecinos quieren campanas y ruido para distraer al cerco, mientras otros piden guardar la sal y la cera para el círculo del contrahechizo. «Elegid un final y pagad su precio», dice Marta, golpeando la barra con la cuchara, «porque la escasez no da para salvaros de todas las maneras».',
        'Marta anuncia que es la última noche de bar abierto y cuelga el cartel de cerrado al revés, para que se lea desde dentro. «Mañana cada uno a su final», dice, sirviendo la sopa como si fuera un sacramento. «Hoy, a cenar caliente y a no recitar.»',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 3 && !s.flags.mediasteBar) o.push({ id: 'mediar_bar', label: 'Mediar en el reparto de agua y cena antes de que estalle la discusión', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (reparto en el bar)', npc: 'marta', base: 44, threshold: 56,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'calma', value: 10, label: 'voz tranquila' }, { flag: 'ayudasteBar', value: 10, label: 'ayudaste en el bar' }],
          successGoto: 'bar', failGoto: 'bar',
          successEffects: [['flag', 'mediasteBar'], ['trust', 'marta', 14], ['trust', 'noa', 8], ['fear', -10], ['stat', 'ayudaste', 'el refugio del bar'],
            ['log', 'narr', 'Repartes el agua por nombres y la cena por turnos, y la discusión se apaga entre cuencos calientes y olor a sopa. Marta asiente con la cuchara en la mano: «Así sí. Aquí se convive o se sale a recitar con los de fuera, y nadie quiere lo segundo».']],
          failEffects: [['flag', 'mediasteBar'], ['trust', 'marta', -6], ['fear', 8],
            ['log', 'narr', 'Tu reparto no convence a nadie y Marta tiene que golpear la barra con la cuchara hasta imponer silencio. La cena se sirve igual, pero el refugio te mira como a quien promete orden y trae más ruido.']] } });
      if (s.day === 5 && !s.flags.truequeBar) {
        var truequeItem = !s.items.includes('tablones') ? 'tablones' : !s.items.includes('velas') ? 'velas' : 'comida';
        o.push({ id: 'trueque_bar', label: 'Cambiar favores en la mesa de trueque de Marta para preparar tu final', cost: 2, goto: 'bar',
          effects: [['flag', 'truequeBar'], ['item', truequeItem], ['trust', 'marta', 8], ['tired', 8],
            ['log', 'narr', 'Trabajas en la cocina y en la guardia hasta que te duelen las piernas, a cambio de lo que la escasez todavía deja en la mesa de Marta. «Para un plan serio, no para tres a medias», te recuerda, y te lo entrega como quien firma una tregua con el cerco.']] });
      }
      if (!s.flags.hablasteNoa) o.push({ id: 'noa', label: 'Hablar con Noa, la mensajera', cost: 1, goto: 'bar',
        effects: [['met', 'noa'], ['flag', 'hablasteNoa'], ['clue', 'brillos en el bosque, según Noa']]
          .concat(s.day >= 1 ? [['know', 'cerco', 1]] : [])
          .concat([['log', 'narr', s.day === 0 ? 'Noa se inclina sobre la barra y te lo cuenta como quien entrega un parte de guerra: «Anoche había brillos entre los árboles del bosque, como luciérnagas en fila. Y los cuervos miran a la casa vieja porque algo les devuelve la mirada.» Lo dice sin miedo, y eso es precisamente lo que da miedo.' : 'Noa despliega su mapa de servilleta sobre la barra, con refugios, calles malas y un túnel de servicio bajo el colegio que sale tras el cerco. «Lo sé yo y lo sabía el conserje», dice, doblándolo con cuidado. «El conserje ya no habla, así que ahora lo sabes tú también.»']]) });
      if (s.flags.hablasteNoa && !s.flags.conoceTunel && s.day >= 1) o.push({ id: 'noa_tunel', label: 'Pedirle a Noa el mapa del túnel del colegio', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (mapa de Noa)', npc: 'noa', base: 44, threshold: 56,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'comida', value: 10, label: 'le ofreces comida' }, { flag: 'ayudasteBar', value: 10, label: 'ayudaste en el bar' }],
          successGoto: 'bar', failGoto: 'bar',
          successEffects: [['flag', 'conoceTunel'], ['item', 'mapa_tunel'], ['trust', 'noa', 12], ['know', 'cerco', 2], ['rumor', 2],
            ['log', 'mech', 'Noa te entrega el mapa y te advierte de que el túnel del colegio está medio derrumbado, así que habrá que despejarlo y apuntalarlo con tablones antes de que nadie pueda cruzarlo vivo. «Y no recites ahí abajo», añade Noa, muy seria. «El eco aprende rápido».']],
          failEffects: [['log', 'narr', '«Es mi ruta de escape», dice Noa, guardándose la servilleta en el bolsillo. «Si la gasto en ti y fallas, la pierdo yo.» No es un no para siempre, y lo sabes: primero tendrás que ganarte su confianza ayudando en el refugio.']] } });
      if (s.day >= 1 && !s.flags.rumorHelicoptero) o.push({ id: 'helicoptero', label: 'Preguntar por el helicóptero del hospital', cost: 1, goto: 'helicoptero_rumor',
        effects: [['flag', 'rumorHelicoptero']] });
      var r = registrar(s, 'bar', ['comida', 'comida', null], 'Ayudar a Marta a inventariar la despensa');
      if (r && s.npcs.marta.trust >= 45) o.push(r);
      if (s.day >= 1 && !s.flags.ayudasteBar) o.push({ id: 'ayudar_bar', label: 'Ayudar en el refugio con los turnos, el agua y la calma', cost: 2, goto: 'bar',
        effects: [['flag', 'ayudasteBar'], ['trust', 'marta', 18], ['trust', 'noa', 10], ['stat', 'ayudaste', 'el refugio del bar'], ['tired', 8], ['fear', -8],
          ['log', 'narr', 'Pasas la tarde fregando platos, apuntando nombres en la libreta y diciendo «tranquila» a gente que no lo está ni de lejos. Marta lo apunta todo en su cuaderno, también eso, y su mirada ya no es la de antes.']] });
      if (s.day >= 1 && !s.companion && s.npcs.marta.trust >= 62) o.push({ id: 'marta_acompana', label: 'Pedirle a Marta que venga contigo', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (que Marta te acompañe)', npc: 'marta', base: 48, threshold: 62,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 12, label: 'ayudaste en el bar' }],
          successGoto: 'bar', failGoto: 'bar',
          successEffects: [['companion', 'marta'], ['log', 'narr', 'Marta se quita el delantal y lo dobla como una bandera: «Vale, voy contigo. Pero mi hermano se queda con las llaves, tú me debes una explicación entera y, como empieces a recitar dormido, te dejo tirado donde sea.»']],
          failEffects: [['log', 'narr', '«¿Y quién da de cenar a esta gente si me voy contigo?», pregunta Marta, señalando el bar entero con la cuchara. «No, cariño. Todavía no.»']] } });
      o = o.concat(exits([['farmacia', 'la farmacia'], ['colegio', 'el colegio'], ['calle', 'la calle']]));
      return cap5(o);
    },
  };
  SCENES.helicoptero_rumor = {
    title: 'El helicóptero que no viene', place: 'bar',
    art: { priority: 'descubrimiento', actors: ['marta'], image: 'helicoptero', ono: '¡TACATACA…!', bubble: 'Ese helicóptero ya no baja por nadie.' },
    text: 'Marta señala el techo con la cuchara, por donde a veces pasa el zumbido lejano de las hélices. «El helicóptero sanitario duró un día en el tejado del hospital», cuenta. «El ejército se lo llevó con el piloto dentro y un papel firmado, y ahora pasa de largo, mira y sigue, como los cuervos.» Noa añade sin levantar la vista de su libreta: «Si alguien te promete un helicóptero, te está vendiendo humo, y el humo, eso sí, sale gratis.»',
    options: [
      { id: 'volver_bar_hel', label: 'Volver a la barra y a los planes reales', cost: 1, goto: 'bar',
        effects: [['log', 'mech', 'Vuelves a la barra con una certeza amarga: no vendrá ningún helicóptero a sacarte de aquí, así que solo quedan los planes que puedas preparar con tus propias manos y cruzar el cerco por tus propios medios.']] },
      { id: 'salir_bar_hel', label: 'Salir a la calle', cost: 1, goto: 'calle', effects: [['place', 'calle']] },
    ],
  };

  SCENES.biblioteca = {
    title: 'La biblioteca', place: 'biblioteca',
    art: function (s) {
      return { priority: s.npcs.ines.alive ? 'npc' : 'estancia',
        actors: s.npcs.ines.alive ? ['ines'] : [], image: 'biblioteca', ono: '¡SSSH!',
        bubble: !s.npcs.ines.alive ? null : s.day === 0 || !know(s, 'ritual', 2) ? 'Silencio, por favor. Esto es una biblioteca.' : 'El grimorio no se presta. Ya nunca más.' };
    },
    text: function (s) {
      if (s.npcs.ines.alive && !know(s, 'ritual', 2)) return dia(s, [
        'La biblioteca huele a papel viejo, a cera y a un incienso que nadie ha encendido. Inés, con las gafas de media luna y un lápiz clavado en el moño, cataloga fichas con la furia ordenada de quien sospecha que el mundo se desordena. Al fondo, una vitrina muestra un hueco con forma de libro grande, con el rectángulo de polvo todavía marcado donde estuvo. Inés evita mirarlo como se evita una deuda que crece sola.',
        'Inés ha barricado la puerta con una estantería de enciclopedias que huele a polvo y a cuero. «Los muertos no leen», dice, «pero escuchan de maravilla, y algo les está leyendo en voz alta.» No añade nada más, y su silencio pesa más que el de la sala entera.',
        'La biblioteca se ha vuelto un refugio de silencio, papel y líneas de sal en los umbrales. Inés las trazó sin dar explicaciones y ya nadie se ríe de eso, porque anoche algo se detuvo ante una de ellas, respirando al otro lado.',
        'La biblioteca acoge a quien necesita silencio para dormir, leer o llorar sin que nadie le pregunte, y Inés reparte mantas entre las estanterías con la misma precisión con la que cataloga fichas. «Hoy les damos a los de fuera, sobre todo, una casa tranquila que escuchar», susurra.',
        'Quedan Inés, los libros y una vela cuya llama no se apaga ni con la puerta abierta, como si escuchara. Inés mira el hueco de la vitrina y luego te mira a ti, decidiendo todavía cuánto puede contarte sin que salgas corriendo.',
        'Inés ordena fichas que ya estaban ordenadas y aparta velas sin explicar para qué, con las gafas de media luna resbalándole por la nariz. Si tiene un plan, todavía no te lo ha contado entero, y el tiempo para contarlo se acorta con cada campanada sin viento.',
        'Es el último día de biblioteca y el polvo baila en la luz de las ventanas como ceniza lenta. Inés ha hecho una pila con los libros que salvaría de un incendio y mira el hueco de la vitrina como quien espera una sentencia.',
      ]);
      if (!s.npcs.ines.alive) return 'La biblioteca huele a papel viejo y a un incienso que nadie ha encendido. Las gafas de media luna de Inés descansan sobre el mostrador, junto a una ficha catalográfica a medio rellenar que dice «Grimorio, fondo antiguo, NO PRESTAR». Su lápiz ya no está en ningún moño, y el fondo antiguo espera al fondo, con la puerta entreabierta y un silencio que escucha.';
      return dia(s, [
        'La biblioteca huele a papel viejo, a cera y a un incienso que nadie ha encendido. Inés, con las gafas de media luna y un lápiz clavado en el moño, cataloga fichas con la furia ordenada de quien sospecha que el mundo se desordena. Al fondo, la vitrina del fondo antiguo muestra un hueco con forma de libro grande. «No preguntes por ese hueco», dice sin levantar la vista. «Todo el barrio pregunta por ese hueco, y nadie quiere oír la respuesta.»',
        'Inés ha barricado la puerta con una estantería de enciclopedias que huele a polvo y a cuero. «Los muertos no leen», dice, «pero escuchan de maravilla, y algo les está leyendo en voz alta.» Te enseña la ficha del grimorio, prestado a Darío hace tres días contra toda norma, con la firma temblorosa de ella debajo.',
        'La biblioteca se ha vuelto un refugio de silencio, papel y sal en los umbrales. Inés ha trazado líneas blancas en cada puerta y ya nadie se ríe de eso, porque anoche algo se detuvo ante una de ellas. «El contrahechizo está en el mismo grimorio, en la última página», explica. «Leerlo tiene un precio, como todo en ese libro; por eso dormía en una vitrina y no en una estantería.»',
                'La biblioteca acoge a quien necesita silencio para dormir, leer o llorar sin que nadie le pregunte, y Inés reparte mantas entre las estanterías con la misma precisión con la que cataloga fichas. Las líneas de sal siguen en cada umbral y los niños del refugio escuchan un cuento en voz baja, lejos de la puerta. «Los muertos escuchan de maravilla», susurra Inés, «así que hoy les damos, sobre todo, una casa tranquila que escuchar».',
        'Quedan Inés, los libros y una vela cuya llama no se apaga ni con la puerta abierta, como si escuchara. «Si voy a leer esa página, la leo aquí o en la iglesia, con el círculo de sal hecho y alguien defendiéndome la puerta», dice. «Y si no puedo yo, que la lea el padre Ruiz: él no cree en nada, pero tiene voz de mando y una iglesia llena de velas.»',
                'Inés repasa la última página sin mover los labios, marca con tiza el sitio del círculo y deja las velas apartadas como quien prepara una mesa para invitados peligrosos. «El precio se nombra antes de leer, no durante», te dice, recolocándose las gafas de media luna. Si el ritual va a celebrarse, hoy hay que dejar listos el lugar, la voz y la defensa de la puerta.',
        'Es el último día de biblioteca y el polvo baila en la luz de las ventanas como ceniza lenta. Inés ha hecho una pila con los libros que salvaría de un incendio, y el grimorio no está en ella. «Ese se queda aquí o se cierra para siempre», dice. «Hoy se decide cuál de las dos cosas.»',
      ]);
    },
    options: function (s) {
      var o = [];
      var ines = s.npcs.ines;
      var circuloBib = opcionCirculo(s, 'biblioteca', 'la biblioteca');
      if (circuloBib) o.push(circuloBib);
      var ritualBib = opcionRitual(s, 'biblioteca', 'la biblioteca');
      if (ritualBib) o.push(ritualBib);
      if (ines.alive) {
        if (!s.flags.hablasteInes) o.push({ id: 'ines_hablar',
          label: know(s, 'ritual', 1) ? 'Hablar con Inés del hueco en la vitrina' : 'Preguntarle a Inés por el olor a incienso',
          cost: 1, goto: 'ines_escena', effects: [['met', 'ines']] });
        if (s.flags.hablasteInes && !s.cure.cientifica) o.push({ id: 'ines_comprometer',
          label: know(s, 'ritual', 2) ? 'Pedirle que se comprometa a leer el contrahechizo' : 'Volver a hablar con Inés de lo que leyó Darío',
          cost: 1, goto: 'ines_cura', effects: [['met', 'ines']],
          blockedWhen: function (st) {
            if (routeTardia(st, 'ritual') && !st.flags.inesBuscada) {
              return routeAbierta(st, 'ritual')
                ? 'Inés se ha escondido en el refugio y primero tendrás que encontrarla y traerla de vuelta.'
                : 'Inés ha huido de la biblioteca y nadie sabe todavía dónde se ha escondido.';
            }
            if (!know(st, 'ritual', 2) && st.npcs.ines.trust < 52 && st.day < 1 && !tienePagina(st)) {
              return 'Inés aún no confía en ti lo bastante para contarte la segunda parte.';
            }
            return null;
          } });
        if (routeTardia(s, 'ritual') && s.flags.hablasteInes && !s.flags.inesBuscada && !s.cure.cientifica) {
          o.push({ id: 'buscar_ines', label: 'Buscar a Inés en los refugios y traerla de vuelta', cost: 2, goto: 'biblioteca',
            blockedWhen: function (st) {
              return routeAbierta(st, 'ritual') ? null
                : 'Nadie sabe dónde se ha escondido Inés, y buscarla a ciegas entre la horda solo serviría para perderte tú también.';
            },
            effects: [['flag', 'inesBuscada'], ['trust', 'ines', 12], ['fear', 6],
              ['log', 'narr', 'La encuentras en el refugio, con el lápiz todavía clavado en el moño, una manta sobre los hombros y las manos frías alrededor de un vaso vacío, escuchando las campanas sin viento como quien escucha su propio nombre. «Vale», dice al verte, recolocándose las gafas. «Vuelvo. Pero esta vez quiero que me cuentes tú también todo lo que sepas».']] });
        }
        if (routeTardia(s, 'ritual') && tienePagina(s) && s.items.includes('grimorio') && !s.flags.paginaReparada && !s.cure.cuaderno) {
          o.push({ id: 'reparar_pagina_ines', label: 'Cotejar con Inés la página dañada del grimorio', cost: 2, goto: 'biblioteca',
            effects: [['flag', 'paginaReparada'], ['trust', 'ines', 8], ['fear', 6],
              ['log', 'narr', 'La última página está dañada donde el libro cambió de manos, con una esquina comida por la humedad y dos líneas borradas. Inés se acerca tanto que su respiración le empaña las gafas y las reconstruye cotejando su ficha y su memoria, letra a letra, sin pronunciar ni una en voz alta.']] });
        }
        if (s.items.includes('grimorio') && !s.cure.cuaderno) o.push({ id: 'ines_transcribir', label: 'Que Inés transcriba el contrahechizo del grimorio', cost: 2, goto: 'biblioteca',
          requiresKnowledge: { ritual: 2 },
          blockedWhen: function (st) {
            return routeTardia(st, 'ritual') && !st.flags.paginaReparada
              ? 'La última página está dañada y primero hay que cotejarla con Inés antes de copiarla.' : null;
          },
          effects: [['item', 'transcripcion'], ['cure', 'cuaderno'], ['flag', 'transcripcionReal'], ['trust', 'ines', 10], ['fear', 8], ['know', 'ritual', 3],
            ['log', 'narr', 'Inés copia la última página letra a letra, con las gafas de media luna resbalándole por la nariz y la pluma arañando el papel en el silencio. «No la leas en voz alta», te advierte sin mirarte. «Ni en broma, ni dormido, ni para comprobar si suena bien.»']] });
        if (!s.items.includes('llave_biblioteca') && ines.trust >= 52 && (s.day >= 1 || s.cure.cientifica)) o.push({ id: 'ines_llave', label: 'Pedirle la llave de la biblioteca', cost: 1, goto: 'biblioteca',
          check: { label: 'Persuasión (llave de Inés)', npc: 'ines', base: 44, threshold: 58,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'hablasteInes', value: 10, label: 'la escuchaste' }],
            successGoto: 'biblioteca', failGoto: 'biblioteca',
            successEffects: [['item', 'llave_biblioteca'], ['trust', 'ines', 6],
              ['log', 'narr', 'Inés te entrega la llave como quien entrega un arma cargada. «Abre el fondo antiguo y la puerta trasera», dice. «Si me pasa algo, prométeme que el grimorio no se quedará solo con ellos.»']],
            failEffects: [['log', 'narr', '«La llave es mía, igual que la culpa es mía», responde Inés, cerrando la mano sobre el metal frío. «Todavía no puedo dártela.»']] } });
        if (know(s, 'ritual', 2) && !know(s, 'ritual', 3) && s.knowledgeDay && s.knowledgeDay.ritual < s.day) o.push({ id: 'repasar_contrahechizo', label: 'Repasar con Inés lo que la llamada te ha enseñado durmiendo', cost: 1, goto: 'biblioteca',
          effects: [['know', 'ritual', 3], ['fear', 4],
            ['log', 'narr', 'Inés escucha tu relato de la noche sin interrumpirte y va tachando notas de su ficha, una a una. «Ya lo entiendes entero», dice al fin. «El precio, el círculo y por qué hay que leer contra ella y no con ella. Ahora solo falta que la llamada madure lo bastante para tener contra qué leer.»']] });
        if (s.cure.cientifica && !s.companion) o.push({ id: 'ines_acompana', label: 'Pedirle que venga contigo', cost: 1, goto: 'biblioteca',
          check: { label: 'Persuasión (que Inés te acompañe)', npc: 'ines', base: 46, threshold: 60,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'grimorio', value: 10, label: 'llevas el grimorio' }],
            successGoto: 'biblioteca', failGoto: 'biblioteca',
            successEffects: [['companion', 'ines'], ['log', 'narr', 'Inés se quita el lápiz del moño, lo mira un segundo y se lo guarda en el bolsillo como quien enfunda algo. «Vamos», dice, ajustándose las gafas. «Y nada de leer en voz alta por el camino, que la calle está llena de oídos muertos.»']],
            failEffects: [['log', 'narr', '«Mi sitio es este mostrador, entre mis fichas y mi sal», dice Inés. «Tráeme el grimorio y prepárame el círculo, y yo pongo la voz que lo cierre.»']] } });
      } else {
        if (!s.cure.cuaderno && s.items.includes('grimorio')) o.push({ id: 'transcribir_solo', label: 'Transcribir el contrahechizo tú, sin Inés', cost: 2, goto: 'biblioteca',
          requiresKnowledge: { ritual: 2 },
          blockedWhen: function (st) {
            return routeTardia(st, 'ritual') && !st.flags.paginaReparada
              ? 'La última página está dañada y copiarla así, sin cotejarla, podría cambiar una palabra que importa.' : null;
          },
          effects: [['item', 'transcripcion'], ['cure', 'cuaderno'], ['flag', 'transcripcionReal'], ['fear', 14], ['know', 'ritual', 3], ['health', -6, 'La página se defiende y un dolor agudo te sube por los ojos al copiarla.'],
            ['log', 'danger', 'Copias la última página con la mano temblando y la nariz sangrando sobre el papel, mientras las letras parecen moverse si las miras de reojo. Sin Inés, el precio del contrahechizo empieza a cobrarse antes, pero la transcripción existe y eso es lo que importa.']] });
        if (know(s, 'ritual', 1)) {
          var r = registrar(s, 'biblioteca', ['velas', 'campana', null], 'Registrar el fondo antiguo');
          if (r) o.push(r);
        }
      }
      if (s.items.includes('llave_biblioteca')) {
        var rl = registrar(s, 'biblioteca', ['campana', 'velas', null], 'Abrir el fondo antiguo con la llave de Inés');
        if (rl) o.push(rl);
      }
      o = o.concat(exits([['calle', 'la calle'], ['iglesia', 'la iglesia'], ['casa_vieja', 'la casa vieja']]));
      return cap5(prioriza(o, ['buscar_ines', 'ines_comprometer',
        'preparar_biblioteca', 'ritual_biblioteca', 'ines_hablar',
        'reparar_pagina_ines', 'ines_transcribir', 'transcribir_solo', 'ines_acompana']));
    },
  };
  SCENES.ines_escena = {
    title: 'Inés y el hueco en la vitrina', place: 'biblioteca',
    art: { priority: 'npc', actors: ['ines'], image: 'grimorio', ono: null, bubble: 'Se lo presté yo, contra toda norma.' },
    text: 'Inés se quita las gafas de media luna, las deja sobre el mostrador con un clic demasiado cuidadoso y se frota los ojos con dos dedos, como quien lleva tres días sin dormir por culpa propia. «Un libro antiguo llegó en una donación anónima», cuenta. «Lo catalogué como fondo antiguo y no avisé a nadie, porque avisar era admitir que me daba miedo. Darío lo pidió para una broma, para impresionar a alguien, y yo se lo presté.» Vuelve a ponerse las gafas y te mira de frente: «Leyó algo en voz alta y esa misma noche empezaron las campanas sin viento y los cuervos se quedaron quietos en los tejados. Lo demás vino detrás.» No dice qué leyó, ni si se puede deshacer, y su silencio deja claro que eso se cuenta en otra conversación.',
    options: function (s) {
      return [
        { id: 'creer_ines', label: 'Creerla y ofrecerte a ayudar', cost: 1, goto: 'biblioteca',
          effects: [['flag', 'hablasteInes'], ['know', 'ritual', 1], ['trust', 'ines', 20], ['stat', 'ayudaste', 'Inés'],
            ['log', 'narr', 'Inés baja la voz y te lo agradece sin contártelo todo todavía: «Entonces vuelve cuando puedas, y trae lo que averigües por ahí. Hay una segunda parte, pero no se cuenta a quien acaba de llegar, porque quien la oye ya no puede fingir que no la ha oído».']] },
        { id: 'dudar_ines', label: 'Pedirle pruebas antes de meterte en esto', cost: 1, goto: 'biblioteca',
          check: { label: 'Persuasión (que Inés te enseñe pruebas)', npc: 'ines', base: 44, threshold: 56,
            bonuses: [{ tag: 'percepcion', value: 12, label: 'has oído las campanas' }, { tag: 'persuasion', value: 10, label: 'persuasión' }],
            successGoto: 'biblioteca', failGoto: 'biblioteca',
            successEffects: [['flag', 'hablasteInes'], ['know', 'ritual', 1], ['trust', 'ines', 10], ['clue', 'la ficha del libro prestado'],
              ['log', 'narr', 'Inés te enseña la ficha del préstamo, la firma de Darío y una nota suya al margen que dice «no prestar, no leer, no». «¿Te basta como prueba?», pregunta, recolocándose las gafas. «Pues a trabajar, que la llamada no espera.»']],
            failEffects: [['flag', 'hablasteInes'], ['know', 'ritual', 1], ['trust', 'ines', -8],
              ['log', 'narr', '«Pruebas, claro», dice Inés con una sonrisa sin humor. «Vuelve cuando un muerto te llame por tu nombre desde la calle.» Y se vuelve a su catalogación, como si el mundo no se estuviera acabando entre estanterías.']] } },
        { id: 'dejar_ines', label: 'Alejarte porque esto te queda demasiado grande', cost: 1, goto: 'calle',
          effects: [['flag', 'hablasteInes'], ['know', 'ritual', 1], ['place', 'calle'], ['fear', 5],
            ['log', 'narr', 'Te alejas entre las estanterías y su lápiz sigue clavado en el moño como una bandera pequeña que se niega a arriarse. Alguien te buscará tarde o temprano, porque en esta ciudad nadie puede esconderse de la llamada.']] },
      ];
    },
  };
  SCENES.ines_cura = {
    title: 'Inés y el contrahechizo', place: 'biblioteca',
    art: { priority: 'npc', actors: ['ines'], image: 'biblioteca', ono: null, bubble: 'Libro, círculo y precio. Eso es todo.' },
    text: function (s) {
      var falta = [];
      if (!s.cure.muestra && !s.cure.cuaderno) falta.push('el grimorio o su transcripción');
      if (!s.cure.laboratorio) falta.push('un lugar preparado, aquí o en la iglesia');
      return 'Inés despliega sus notas sobre el mostrador como un mapa de batalla, entre fichas y un puñado de sal derramada. «El contrahechizo existe y está en la última página», dice. «Para leerlo necesito la página delante, un círculo hecho con sal y velas, y que nadie me interrumpa mientras leo, ni vivos ni muertos.» ' +
        (falta.length ? '«Todavía nos ' + (falta.length > 1 ? 'faltan ' : 'falta ') + falta.join(' y ') + ', y sin eso no leo ni una sílaba.»' : '«Lo tenemos todo sobre la mesa. Solo falta leer la última página y pagar el precio que pida.»') +
        ' Se ajusta las gafas de media luna y añade: «Yo pongo la voz que lo cierre. Tú encárgate de que la horda no me la quite.»';
    },
    options: function (s) {
      return [
        { id: 'comprometer_ines', label: 'Comprometerte a traer lo que falta y a cubrirla', cost: 1, goto: 'biblioteca',
          check: { label: 'Persuasión (que Inés se comprometa)', npc: 'ines', base: 44, threshold: 58,
            bonuses: [{ flag: 'hablasteInes', value: 12, label: 'la creíste' }, { tag: 'persuasion', value: 10, label: 'persuasión' }, { item: 'grimorio', value: 14, label: 'ya traes el grimorio' }, { item: 'transcripcion', value: 10, label: 'traes la transcripción' }],
            successGoto: 'biblioteca', failGoto: 'biblioteca',
            successEffects: [['cure', 'cientifica'], ['cure', 'verdad'], ['know', 'ritual', 2], ['trust', 'ines', 15], ['stat', 'promesas', 'cubrir a Inés'],
              ['log', 'narr', '«Trato hecho», dice Inés, tendiéndote la mano fría. «Si caigo yo, coges la transcripción y buscas al padre Ruiz. No cree en nada, pero tiene voz de mando y una iglesia llena de velas; será peor, pero podrá leerlo.»']],
            failEffects: [['trust', 'ines', -5], ['log', 'narr', '«No me fío de los héroes de un solo día», dice Inés, cruzándose de brazos. «Tráeme el grimorio y entonces hablamos.» Todavía puede salir bien, pero cada hora que pasa la llamada aprieta más y convencerla costará más.']] } },
        { id: 'preguntar_alternativa_ines', label: 'Preguntarle qué pasa si ella no puede leerlo', cost: 1, goto: 'biblioteca',
          effects: [['flag', 'alternativaInes'], ['know', 'ritual', 2], ['log', 'narr', '«Si yo no puedo, lo leerá el padre Ruiz con la transcripción y en su iglesia», responde Inés. «Tardaría más y el precio sería mayor, pero saldría. Que nadie dependa de una sola persona en esta ciudad, ni siquiera de mí.»']] },
        { id: 'dejar_ines_cura', label: 'Dejarlo para luego', cost: 1, goto: 'biblioteca',
          effects: [['fear', 3],
            ['log', 'narr', 'Te marchas con la segunda parte ya oída y sin poder desoírla: hay una última página que deshace lo leído, con un círculo de sal y velas y un precio que Inés todavía no te ha nombrado entero.']] },
      ];
    },
  };

  // ---- Propiedad social: la casa vieja de Darío ----
  SCENES.casa_vieja = {
    title: 'La casa vieja', place: 'casa_vieja',
    art: function (s) {
      return { priority: s.day >= 1 && !s.npcs.dario.alive ? 'peligro' : 'npc',
        actors: s.npcs.dario.alive ? ['dario'] : ['zombi2'], image: 'casa_vieja', ono: '¡TOC TOC!',
        bubble: !s.npcs.dario.alive ? null : s.npcs.dario.trust >= 55 ? 'Pasa y cierra, que entra la llamada.' : '¿Quién es? Si recito, no abras.' };
    },
    text: function (s) {
      var d = s.npcs.dario;
      if (d.alive && !s.flags.darioPerdido && !know(s, 'ritual', 2) && s.day >= 2) return dia(s, [
        '', '',
        'Hay velas encendidas en las ventanas de la casa vieja aunque es pleno día, y su luz tiembla tras los cristales sucios. Darío habla a través de la puerta con la voz ronca de no dormir: «Lo que leí también está aquí, y cada noche está un poco más cerca de la puerta».',
        'Ante la puerta de la casa vieja, los vecinos han dejado comida, una manta y un puñado de sal sin llamar, como se deja una ofrenda en una tumba que todavía respira. Darío no abre, pero al rato la comida desaparece y se oye su voz ronca dando las gracias a nadie en concreto.',
        'La casa vieja es el centro del círculo que los muertos dibujan con sus pasos lentos por el barrio. Darío ya casi no contesta a su nombre, sino a otra cosa que lo llama desde dentro de su propia garganta. Si vas a sacarlo de ahí, tiene que ser pronto, antes de que la llamada aprenda a pronunciarlo entero.',
        'La casa vieja huele a incienso y a cera caliente, con velas en las ventanas y páginas ordenadas sobre la mesa como si Darío preparara una despedida. «Si hay que pagar un precio, que no lo pague otro por mi broma», dice a través de la puerta, con la voz rota de no dormir.',
        'Es el último día de la casa vieja y el incienso sale por la chimenea en una columna recta, sin viento que la tuerza. Dentro, entre velas y páginas, Darío espera su final, que puede ser la redención o perderse del todo en la llamada.',
      ]);
      if (!d.alive) return 'La casa vieja está abierta y huele a incienso frío, a cera apagada y a algo dulzón que no quieres identificar. Las persianas, por fin levantadas, dejan ver una habitación de velas muertas y páginas arrancadas por el suelo. Darío ya no está, pero el grimorio, si sigue aquí, espera en la penumbra a quien se atreva a cogerlo.';
      if (s.flags.darioPerdido) return 'La casa vieja respira incienso por las rendijas de la puerta, en un hilo constante que se enrosca en el aire frío. Dentro, Darío recita en voz baja y cada frase la contesta una campana lejana, sin viento. Ya no sabes si es él quien lee el grimorio o el grimorio quien lo lee a él, y entrar ahora es meterte de cabeza en la llamada.';
      return dia(s, [
        'La casa vieja tiene las persianas cerradas a plena mañana y huele a incienso hasta la acera, con un dulzor funerario que se pega a la garganta. Los cuervos la miran desde todos los tejados, quietos como gárgolas. Detrás de la puerta alguien mueve muebles y murmura sin parar: «…no era para tanto, no era para tanto…». Es Darío, el joven de las manos siempre manchadas de tinta.',
        'La puerta de la casa vieja tiene una línea de sal en el umbral, torcida y con huecos, como trazada con prisa y con la mano temblando. Dentro, Darío llora y se ríe a ratos, y el olor a incienso se cuela por debajo de la madera. «No entréis», dice a través de la puerta. «Si recito dormido, no me hagáis caso. Y si recito despierto… tampoco.»',
        'Hay velas encendidas en las ventanas de la casa vieja aunque es pleno día, y su luz tiembla tras los cristales sucios. Darío habla a través de la puerta con la voz ronca de no dormir: «El libro está aquí y yo estoy aquí. Lo que leí también está aquí, y cada noche está un poco más cerca de la puerta.»',
                'Ante la puerta de la casa vieja, los vecinos han dejado comida, una manta y un puñado de sal sin llamar, como se deja una ofrenda en una tumba que todavía respira. Darío no abre, pero al rato la comida desaparece y se oye su voz ronca dando las gracias a nadie en concreto. Los cuervos observan desde los tejados, quietos, mientras el barrio aprende a convivir con el hombre que leyó el hechizo sin perdonarlo del todo.',
        'La casa vieja es el centro del círculo que los muertos dibujan con sus pasos lentos por el barrio. Darío ya casi no contesta a su nombre, sino a otra cosa que lo llama desde dentro de su propia garganta. Si vas a sacarlo de ahí, o a sacar el grimorio, tiene que ser pronto, antes de que la llamada aprenda a pronunciarlo entero.',
                'La casa vieja huele a incienso y a cera caliente, con velas en las ventanas y páginas ordenadas sobre la mesa como si Darío preparara una despedida. «Si hay que pagar un precio, que no lo pague otro por mi broma», dice a través de la puerta, con la voz rota de no dormir. El grimorio espera dentro, y cada hora que pasa la llamada parece conocer mejor su nombre y también el tuyo.',
        'Es el último día de la casa vieja y el incienso sale por la chimenea en una columna recta, sin viento que la tuerza. Dentro, entre velas y páginas, Darío espera su final, que puede ser la redención o perderse del todo en la llamada. En buena parte, tú decides cuál de los dos le toca.',
      ]);
    },
    options: function (s) {
      var o = [], d = s.npcs.dario;
      if (!d.alive || s.flags.darioHuyo) {
        if (!s.items.includes('grimorio')) o.push({ id: 'coger_grimorio_vacia',
          label: know(s, 'ritual', 2) ? 'Entrar y coger el grimorio' : 'Entrar a ver qué queda dentro',
          cost: 1, goto: 'casa_vieja_interior',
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
          successEffects: [['met', 'dario'], ['trust', 'dario', 8], ['know', 'ritual', 1], ['log', 'narr', 'Darío quita tres cerrojos despacio, uno a uno, como quien desarma algo que puede estallar. «Entra», susurra, apartándose de la rendija. «Y no toques el grimorio sin preguntar. Ni lo mires mucho, que devuelve la mirada.»']],
          failEffects: [['met', 'dario'], ['trust', 'dario', -4], ['know', 'ritual', 1], ['log', 'narr', '«Hoy no puedo abrirte», dice Darío desde el otro lado de la madera. «Si te abro a ti, entra también lo otro.» La rendija se cierra y el olor a incienso se queda contigo en la acera.']] } });
      if (s.items.includes('comida') || s.items.includes('antibioticos')) o.push({ id: 'negociar_dario', label: 'Negociar a través de la puerta, comida por respuestas', cost: 1, goto: 'casa_vieja',
        effects: [['trust', 'dario', 12], ['know', 'ritual', 1], ['flag', 'negociasteDario'],
          ['log', 'narr', know(s, 'ritual', 2)
            ? 'Darío negocia a través de la puerta como quien se confiesa de rodillas: «Lo leí en voz alta, ¿vale? Era una broma para impresionar a alguien. La última página es el contrahechizo, pero hay que leerla dentro de un círculo y pagar un precio. Inés sabe cómo. El padre Ruiz no quiere saberlo, pero sabe».'
            : 'Darío negocia a través de la puerta como quien se confiesa de rodillas: «Lo leí en voz alta, ¿vale? Era una broma para impresionar a alguien, y desde entonces las campanas contestan y los muertos escuchan. Pregúntale a Inés, que ella sabe más de lo que cuenta».']] });
      o.push({ id: 'colarse_casa_vieja', label: 'Colarte por la ventana trasera', cost: 2, goto: 'casa_vieja_interior',
        requiresKnowledge: { ritual: 1 },
        check: { label: 'Sigilo (casa vieja)', base: 40, threshold: 56,
          bonuses: [{ tag: 'percepcion', value: 12, label: 'oído fino' }, { tag: 'barrio', value: 10, label: 'conoces el barrio' }],
          successGoto: 'casa_vieja_interior', failGoto: 'casa_vieja',
          successEffects: [['noise', 'casa_vieja', 1], ['stat', 'robaste', 'la casa vieja de Darío'], ['flag', 'colasteCasaVieja'],
            ['log', 'narr', 'Entras entre velas apagadas y páginas que crujen bajo tus pies. El grimorio espera sobre la mesa, abierto por la página equivocada, como una boca que aún no ha terminado de hablar.']],
          failEffects: [['noise', 'casa_vieja', 3], ['trust', 'dario', -15], ['fear', 10],
            ['log', 'danger', 'Una vela cae rodando, Darío grita tu nombre y algo en la calle le contesta con un gemido que te hiela la espalda. Sales por donde entraste, con el corazón desbocado y peor de lo que llegaste.']] } });
      o.push({ id: 'forzar_casa_vieja',
        label: know(s, 'ritual', 2) ? 'Forzar la puerta, porque hay prisa y un grimorio dentro' : 'Forzar la puerta, porque hay prisa y respuestas dentro',
        cost: 2, goto: 'dario_interior', requiresKnowledge: { ritual: 1 },
        effects: [['noise', 'casa_vieja', 4], ['trust', 'dario', -30], ['stat', 'robaste', 'la casa vieja de Darío'], ['flag', 'forzasteCasaVieja'], ['fear', 6],
          ['log', 'danger', 'La cerradura cede con un chasquido seco y Darío te recibe con una vela en alto, como un exorcista de andar por casa. «Has roto la línea de sal del umbral», dice, pálido. «Ahora puede entrar lo que sea.»']] });
      o = o.concat(exits([['calle', 'la calle'], ['biblioteca', 'la biblioteca']]));
      return cap5(o);
    },
  };
  SCENES.dario_interior = {
    title: 'Dentro de la casa vieja', place: 'casa_vieja',
    art: { priority: 'npc', actors: ['dario'], image: 'grimorio', ono: null, bubble: 'No lo mires mucho, que te mira de vuelta.' },
    text: function (s) {
      if (s.flags.forzasteCasaVieja) return 'Darío no baja la vela y su llama le dibuja sombras de calavera en la cara. Tiene ojeras de tres noches y las manos negras de tinta hasta las muñecas. Sobre la mesa, el grimorio abierto respira incienso. «Has entrado en mi casa y has roto la sal», dice. «Ahora dime qué vale tanto la pena, o sal antes de que empiece a recitar sin querer.»';
      return 'Dentro huele a incienso, a cera caliente y a culpa vieja. Darío tiene ojeras de tres noches y las manos manchadas de tinta de tanto copiar y tachar. El grimorio descansa sobre la mesa, cerrado con sus cierres de latón, como un animal dormido que sueña en voz alta. «Lo leí para impresionar a alguien», dice, con una risa rota. «Y funcionó, porque impresioné a todos los muertos del barrio.»';
    },
    options: function (s) {
      var o = [];
      if (!s.items.includes('grimorio')) o.push({ id: 'pedir_grimorio',
        label: know(s, 'ritual', 2) ? 'Pedirle el grimorio, de frente' : 'Pedirle el libro que leyó, de frente',
        cost: 1, goto: 'dario_interior', requiresKnowledge: { ritual: 1 },
        check: { label: 'Persuasión (que Darío entregue el grimorio)', npc: 'dario', base: 40, threshold: 58,
          bonuses: [{ flag: 'darioPerdonado', value: 16, label: 'le perdonaste' }, { flag: 'negociasteDario', value: 12, label: 'ya negociasteis' }, { flag: 'hablasteInes', value: 12, label: 'Inés lo espera' }, { tag: 'persuasion', value: 12, label: 'persuasión' }],
          successGoto: 'dario_interior', failGoto: 'dario_interior',
          successEffects: [['item', 'grimorio'], ['cure', 'muestra'], ['cure', 'verdad'], ['know', 'ritual', 2], ['trust', 'dario', 14],
            ['log', 'narr', 'Darío te entrega el grimorio con las dos manos, como quien entrega un hijo o una bomba, y el cuero está tibio contra tus palmas. «Es la última página la que importa», dice. «Que la lea Inés, porque yo ya leí bastante para una vida entera.»']],
          failEffects: [['trust', 'dario', -6], ['log', 'narr', '«Si te lo doy y lo lees mal, seremos dos los que llamamos a los muertos», dice Darío, abrazando el grimorio contra el pecho. Habrá que convencerle más, o quitárselo por las malas, y ninguna de las dos cosas será fácil.']] } });
      if (!s.flags.darioPerdonado && !s.flags.darioCulpado) {
        o.push({ id: 'perdonar_dario', label: 'Perdonarle, porque fue una broma que salió muy mal', cost: 1, goto: 'dario_interior',
          effects: [['flag', 'darioPerdonado'], ['know', 'ritual', 1], ['trust', 'dario', 25], ['stat', 'ayudaste', 'Darío'], ['fear', -6],
            ['log', 'narr', 'Darío llora sin hacer ruido, como Lucía, como todos en esta ciudad cercada. «Nadie me había dicho eso», murmura. «Ni siquiera yo.» Se limpia la tinta de las manos en la camiseta, sin éxito, pero con una intención nueva en el gesto.']] });
        o.push({ id: 'culpar_dario', label: 'Culparle, porque esto es obra suya y lo sabe', cost: 1, goto: 'dario_interior',
          effects: [['flag', 'darioCulpado'], ['trust', 'dario', -20], ['fear', 6],
            ['log', 'narr', '«Ya lo sé», dice Darío, bajando la cabeza, y algo en la casa parece alegrarse de oírtelo decir. Aquí dentro, entre velas e incienso, la culpa es un alimento y la llamada sabe servirse sola.']] });
      }
      if (!s.cure.cuaderno && know(s, 'ritual', 2)) o.push({ id: 'dario_dictado', label: 'Que Darío te dicte el contrahechizo de memoria', cost: 2, goto: 'dario_interior',
        requiresKnowledge: { ritual: 2 },
        check: { label: 'Persuasión (dictado de Darío)', npc: 'dario', base: 42, threshold: 58,
          bonuses: [{ flag: 'darioPerdonado', value: 16, label: 'le perdonaste' }, { tag: 'calma', value: 10, label: 'voz tranquila' }],
          successGoto: 'dario_interior', failGoto: 'dario_interior',
          successEffects: [['item', 'transcripcion'], ['cure', 'cuaderno'], ['flag', 'transcripcionReal'], ['know', 'ritual', 3], ['fear', 10],
            ['log', 'narr', 'Darío dicta la última página de memoria, palabra a palabra y sin mirar el grimorio, mientras tú escribes con la mano temblando. «La he leído cien veces en sueños», dice al terminar. «Que al menos sirva para algo.»']],
          failEffects: [['fear', 12], ['log', 'narr', 'A mitad del dictado, la voz de Darío cambia de tono y empieza a recitar lo otro, la llamada misma. Le tapas la boca con la mano, notando su aliento frío entre tus dedos, y la casa entera contiene el aliento hasta que vuelve en sí.']] } });
      if (s.day >= 2 && !s.companion && s.npcs.dario.trust >= 58) o.push({ id: 'dario_acompana', label: 'Pedirle que venga contigo y lo arregle', cost: 1, goto: 'dario_interior',
        check: { label: 'Persuasión (que Darío te acompañe)', npc: 'dario', base: 44, threshold: 60,
          bonuses: [{ flag: 'darioPerdonado', value: 14, label: 'le perdonaste' }, { tag: 'persuasion', value: 12, label: 'persuasión' }],
          successGoto: 'dario_interior', failGoto: 'dario_interior',
          successEffects: [['companion', 'dario'], ['log', 'narr', 'Darío se pone la chaqueta sobre el pijama, como un caballero andante de saldo, y se limpia la tinta en el pantalón. «Si alguien tiene que quedarse leyendo hasta el final, me quedo yo», dice. «Lo empecé yo y lo termino yo.»']],
          failEffects: [['log', 'narr', '«Si salgo a la calle, la llamada sale conmigo y la horda me sigue como a un faro», dice Darío, negando con la cabeza. «Todavía no.» Y se sienta junto al grimorio, de guardia, entre las velas.']] } });
      o.push({ id: 'salir_dario', label: 'Despedirte y salir a la calle', cost: 1, goto: 'calle', effects: [['place', 'calle']] });
      return cap5(o);
    },
  };
  SCENES.casa_vieja_interior = {
    title: 'La habitación de las velas', place: 'casa_vieja',
    art: { priority: 'peligro', actors: ['zombi2'], image: 'grimorio', ono: '¡FSSSH!', bubble: null },
    text: 'La habitación huele a incienso y a cera fría, con un fondo dulzón de carne muerta que se cuela desde el pasillo. Hay velas apagadas en círculo, páginas arrancadas por el suelo y, sobre la mesa, el grimorio abierto por la página equivocada. Al acercarte, las velas se encienden solas, una a una, como si la casa contara hasta diez, y algo se mueve en el pasillo recitando en voz baja.',
    options: function (s) {
      var o = [];
      if (!s.items.includes('grimorio')) o.push({ id: 'coger_grimorio',
        label: know(s, 'ritual', 2) ? 'Coger el grimorio y cerrar la tapa de golpe' : 'Coger el libro de la mesa y cerrar la tapa de golpe',
        cost: 1, goto: 'casa_vieja',
        effects: [['item', 'grimorio'], ['cure', 'muestra'], ['cure', 'verdad'], ['know', 'ritual', 2], ['fear', 10], ['noise', 'casa_vieja', 2],
          ['log', 'mech', 'Cierras la tapa de golpe y te llevas el grimorio contra el pecho; pesa más de lo que debería y está tibio al tacto, como si acabara de soltarlo alguien con fiebre.']] });
      o.push(combatOpt('pelea_casa_vieja', 'Hacer frente a lo que entra desde el pasillo', 1,
        spec(s, 'El lector anterior, o lo que queda', 9, 'casa_vieja', 'casa_vieja', 'calle', 'calle', { noise: 3,
          win: [['fear', -4], ['log', 'narr', 'El muerto cae entre las velas y todas se apagan a la vez, dejando un olor a mecha quemada. El silencio que queda en la habitación es casi una disculpa.']],
          partial: [['health', -12], ['fear', 14], ['place', 'calle']],
          lose: [['health', -20, 'Te alcanzó entre las velas y su peso muerto te tiró contra la mesa.'], ['fear', 18], ['place', 'calle']] })));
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
        bubble: !s.npcs.ruiz.alive ? null : s.cure.alternativa && know(s, 'ritual', 2) ? 'Trae el grimorio y yo pongo la voz.' : 'Las campanas son cosa del viento, solo del viento.' };
    },
    text: function (s) {
      if (s.npcs.ruiz.alive && !know(s, 'ritual', 2) && s.day >= 2) return dia(s, [
        '', '',
        'La iglesia se ha convertido en refugio y fortaleza a la vez, con bancos atrancando la puerta, velas en cada ventana y sal en cada umbral. El padre Ruiz ya no dice que es por las hormigas. «Anoche algo recitó en la puerta y las campanas le contestaron desde la torre», confiesa. «Yo no creo en eso, pero lo oí con estos oídos».',
        'La iglesia se ha llenado de colchonetas, sopa caliente y nombres escritos en una libreta que el padre Ruiz lee en voz alta para que nadie duerma sintiéndose perdido. «Refugio sí, y normas también», dice, trazando sal en el umbral con manos de albañil.',
        'Quedan el padre Ruiz, el mar de velas y una campana de mano sobre el altar, dispuesta como una herramienta de trabajo. Ruiz mira la torre cada vez que suena una campana sin viento y aprieta la mandíbula, como quien se guarda una explicación que todavía no te ha dado.',
        'El padre Ruiz ha apartado las velas buenas y discute con los vecinos que quieren usar la iglesia solo como barricada. Hoy la iglesia puede quedar preparada para algo que aún no te ha contado entero, o cerrarse como un refugio más, pero no puede ser las dos cosas a medias.',
        'Es el último día de iglesia y el padre Ruiz ha encendido todas las velas, dejando la puerta abierta como quien espera invitados o una sentencia. La luz tiembla sobre la piedra fría y el olor a cera lo llena todo.',
      ]);
      if (!s.npcs.ruiz.alive) return 'La iglesia está abierta y vacía, con las velas encendidas en filas temblorosas y la sotana del padre Ruiz doblada en un banco. Las campanas no suenan por fin, y ese primer silencio de verdad en días da más miedo que todo el ruido anterior.';
      return dia(s, [
        'La iglesia huele a cera caliente y a piedra fría, y la luz de las velas tiembla aunque no corre aire. El padre Ruiz, con la sotana remangada y manos de albañil, arregla un banco como si el mundo no se estuviera acabando. «Las campanas son cosa del viento», dice sin que le preguntes. «Y los cuervos, cosa del otoño. Y Darío, cosa de la juventud.» Lo dice demasiado deprisa, como quien recita para no pensar.',
        'El padre Ruiz ha puesto colchonetas entre los bancos y una olla que borbotea en la sacristía. «Refugio sí, superstición no», repite, mientras traza una línea de sal en el umbral con la mano que le tiembla. «Es por las hormigas», añade, sin mirar a nadie. Nadie le cree, ni siquiera él.',
        'La iglesia se ha convertido en refugio y fortaleza a la vez, con bancos atrancando la puerta, velas en cada ventana y sal en cada umbral. El padre Ruiz ya no dice que es por las hormigas. «Anoche algo recitó en la puerta y las campanas le contestaron desde la torre», confiesa. «Yo no creo en eso, pero lo oí con estos oídos.»',
                'La iglesia se ha llenado de colchonetas, sopa caliente y nombres escritos en una libreta que el padre Ruiz lee en voz alta para que nadie duerma sintiéndose perdido. «Refugio sí, y normas también», dice, trazando sal en el umbral con manos de albañil. La gente comparte mantas, escucha las campanas sin viento y aprende a convivir con el miedo sin dejar que el miedo ponga las normas.',
        'Quedan el padre Ruiz, el mar de velas y una campana de mano sobre el altar, dispuesta como una herramienta de trabajo. «Si Inés no puede leer esa página, la leo yo», dice. «No creo en nada de esto, pero tengo voz de mando y una iglesia preparada, y el precio lo pagamos entre todos o lo pago yo solo.»',
                'El padre Ruiz ha apartado las velas buenas, ha barrido el suelo ante el altar y discute con los vecinos que quieren usar la iglesia solo como barricada. «Si se lee el contrahechizo, se lee aquí con el círculo hecho y la puerta defendida», dice, con la sotana remangada. Hoy la iglesia puede quedar preparada para el ritual o cerrarse como un refugio más, pero no puede ser las dos cosas a medias.',
        'Es el último día de iglesia y el padre Ruiz ha encendido todas las velas, dejando la puerta abierta como quien espera invitados o una sentencia. La luz tiembla sobre la piedra fría y el olor a cera lo llena todo. «Hoy se lee el contrahechizo o se huye del cerco», dice. «Pero se decide, y se decide hoy.»',
      ]);
    },
    options: function (s) {
      var o = [];
      var ruiz = s.npcs.ruiz;
      var circuloIgl = opcionCirculo(s, 'iglesia', 'la iglesia');
      if (circuloIgl) o.push(circuloIgl);
      var ritualIgl = opcionRitual(s, 'iglesia', 'la iglesia');
      if (ritualIgl) o.push(ritualIgl);
      if (ruiz.alive) {
        if (!s.flags.hablasteRuiz) o.push({ id: 'ruiz_hablar', label: 'Hablar con el padre Ruiz de las campanas', cost: 1, goto: 'ruiz_escena',
          effects: [['met', 'ruiz']] });
        if (!s.cure.alternativa && know(s, 'ritual', 2)) o.push({ id: 'ruiz_alternativa', label: 'Pedirle que te ayude si Inés no puede', cost: 1, goto: 'ruiz_escena',
          requiresKnowledge: { ritual: 2 }, effects: [['met', 'ruiz']] });
        if (s.cure.alternativa && s.items.includes('grimorio') && !s.cure.cuaderno) o.push({ id: 'ruiz_transcribir', label: 'Que el padre Ruiz transcriba el contrahechizo', cost: 2, goto: 'iglesia',
          requiresKnowledge: { ritual: 2 },
          blockedWhen: function (st) {
            return routeTardia(st, 'ritual') && !st.flags.paginaReparada
              ? 'La última página está dañada y primero hay que cotejarla antes de copiarla.' : null;
          },
          effects: [['item', 'transcripcion'], ['cure', 'cuaderno'], ['flag', 'transcripcionReal'], ['know', 'ritual', 3], ['trust', 'ruiz', 10], ['fear', 10],
            ['log', 'narr', s.npcs.ines.alive ? 'Ruiz copia la última página con letra de escolar aplicado, lengua fuera y sotana remangada. «Si esto es latín, yo soy obispo», gruñe sin levantar la vista. «Pero se copia igual, letra a letra, que para eso estamos.»' : 'Sin Inés, Ruiz copia la página despacio, con la sotana remangada y la frente sudando a la luz de las velas. «Precio mayor, dijiste», murmura. «Pues que sea este: mi incredulidad entera, entregada en el altar.»']] });
        if (s.day >= 2 && !s.items.includes('campana')) o.push({ id: 'ruiz_campana', label: 'Pedirle la campana de mano del altar', cost: 1, goto: 'iglesia',
          check: { label: 'Persuasión (campana de Ruiz)', npc: 'ruiz', base: 44, threshold: 58,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { cure: true, flag: 'hablasteRuiz', value: 10, label: 'hablasteis' }],
            successGoto: 'iglesia', failGoto: 'iglesia',
            successEffects: [['item', 'campana'], ['trust', 'ruiz', 6],
              ['log', 'narr', '«Para llamar a misa no la vas a usar, ¿verdad?», pregunta Ruiz, pero te entrega la campana de mano con solemnidad. «Que suene fuerte cuando la necesites. Que les rompa la frase a esos muertos.»']],
            failEffects: [['log', 'narr', '«La campana se queda en el altar», dice Ruiz, negando con la cabeza. «Es lo único en esta iglesia que contesta a las de la torre cuando suenan sin viento.»']] } });
        if (s.day >= 1 && !s.flags.ayudasteIglesia) o.push({ id: 'ayudar_iglesia', label: 'Ayudar en el refugio de la iglesia', cost: 2, goto: 'iglesia',
          effects: [['flag', 'ayudasteIglesia'], ['trust', 'ruiz', 16], ['stat', 'ayudaste', 'el refugio de la iglesia'], ['tired', 6], ['fear', -8],
            ['log', 'narr', 'Pasas la tarde tendiendo colchonetas, sirviendo sopa y trazando sal en los umbrales mientras fuera se oyen gemidos lejanos. Ruiz te mira trabajar y, por un momento, casi cree en algo otra vez: en la gente.']] });
      }
      if (s.day >= 3 && !s.flags.peleaIglesia) o.push(combatOpt('pelea_iglesia', 'Salir a callar a lo que recita en la puerta', 1,
        spec(s, 'El que recita en la puerta de la iglesia', 8, 'iglesia', 'iglesia', 'iglesia', 'calle', { noise: 3,
          win: [['flag', 'peleaIglesia'], ['flag', 'ruizVio'], ['know', 'ritual', 1], ['trust', 'ruiz', 15], ['fear', -4],
            ['log', 'narr', 'Ruiz lo ha visto todo desde la puerta de la iglesia, con la sotana remangada y una vela temblándole en la mano. «Vale», dice al fin, con la voz rota. «Ya creo. Trae el grimorio y lo leemos.»']],
          partial: [['flag', 'peleaIglesia'], ['flag', 'ruizVio'], ['health', -10], ['fear', 12], ['trust', 'ruiz', 12]],
          lose: [['health', -18, 'El muerto que recitaba en la puerta te alcanzó y te arañó el cuello.'], ['fear', 16], ['place', 'calle']] })));
      o = o.concat(exits([['farmacia', 'la farmacia'], ['biblioteca', 'la biblioteca'], ['colegio', 'el colegio']]));
      return cap5(prioriza(o, ['ruiz_alternativa', 'preparar_iglesia', 'ritual_iglesia',
        'ruiz_transcribir', 'ruiz_hablar']));
    },
  };
  SCENES.ruiz_escena = {
    title: 'El padre Ruiz', place: 'iglesia',
    art: { priority: 'npc', actors: ['ruiz'], image: 'casa', ono: null, bubble: 'No creo en eso, pero lo oí.' },
    text: function (s) {
      if (!know(s, 'ritual', 2)) return 'El padre Ruiz arregla un banco con manos de albañil y la sotana remangada, entre olor a cera y a madera vieja. «Llevo años sin creer y disimulándolo con obras en la iglesia», confiesa sin que le preguntes, como quien se quita un peso de encima. «Las campanas sin viento no me van a devolver la fe». Una campana suena arriba, sin viento, y los dos levantáis la vista hacia la torre al mismo tiempo. Ninguno dice nada hasta que el eco se apaga, y para entonces la frase de Ruiz ya no suena tan firme.';
      if (!s.npcs.ines.alive) return 'El padre Ruiz tiene la sotana remangada y las manos manchadas de cera de tanto encender velas. «Inés ha muerto», dice, y se santigua por primera vez en años, como quien recuerda un idioma olvidado. «Ella era la que sabía leer esa página. Ahora quedo yo, que no creo en nada, y tú, que traes el grimorio. Pues se lee igual, aunque el precio sea mayor. Que sea.»';
      if (s.cure.muestra) return 'El padre Ruiz mira el grimorio como se mira a un perro que ya ha mordido a alguien. «Eso es lo que leyó Darío en voz alta», dice, sin tocar la tapa de piel oscura. «Inés asegura que la última página lo deshace todo, con un círculo de sal y un precio. Yo no creo en eso.» Una campana suena arriba, sin viento, y Ruiz levanta la vista hacia la torre. «Pero lo oigo, maldita sea. Y si Inés cae, lo leo yo.»';
      return 'El padre Ruiz arregla un banco con manos de albañil y la sotana remangada, entre olor a cera y a madera vieja. «Llevo años sin creer y disimulándolo con obras en la iglesia», confiesa sin que le preguntes, como quien se quita un peso de encima. «Las campanas sin viento no me van a devolver la fe, pero si hay una página que deshace esta llamada y alguien tiene que leerla con voz de mando, sé perfectamente quién tiene esa voz.»';
    },
    options: function (s) {
      if (!know(s, 'ritual', 2)) {
        return [
          { id: 'ruiz_campanas', label: 'Hablar con él de las campanas y de lo que recita la gente dormida', cost: 1, goto: 'iglesia',
            effects: [['flag', 'hablasteRuiz'], ['know', 'ritual', 1], ['trust', 'ruiz', 8],
              ['log', 'narr', 'Ruiz deja la herramienta sobre el banco y te escucha entero, sin interrumpirte. «Algo se leyó en voz alta en la casa vieja, eso lo sabe ya medio barrio», dice al fin. «Qué era y si se puede deshacer, pregúntaselo a Inés, que es quien prestó el libro».']] },
          { id: 'dejar_ruiz_pronto', label: 'Dejarlo para luego', cost: 1, goto: 'iglesia',
            effects: [['flag', 'hablasteRuiz'], ['fear', 3]] },
        ];
      }
      var o = [
        { id: 'convencer_ruiz', label: 'Convencerle de que lea él si Inés cae', cost: 1, goto: 'iglesia',
          requiresKnowledge: { ritual: 2 },
          blockedWhen: function (st) {
            if (routeTardia(st, 'ritual') && !st.flags.ruizVio && !st.flags.ayudasteIglesia) {
              return routeAbierta(st, 'ritual')
                ? 'Ruiz aún no ha visto con sus ojos lo que recita en su puerta ni te ha visto sostener su refugio, y sin eso no pondrá su voz.'
                : 'Ruiz todavía se aferra a que las campanas son cosa del viento, y hoy no hay argumento que lo mueva.';
            }
            return null;
          },
          check: { label: 'Persuasión (vía del padre Ruiz)', npc: 'ruiz', base: 42, threshold: 58,
            bonuses: [{ item: 'grimorio', value: 14, label: 'traes el grimorio' }, { flag: 'ruizVio', value: 16, label: 'ya lo vio con sus ojos' }, { flag: 'ayudasteIglesia', value: 12, label: 'ayudaste en la iglesia' }, { tag: 'persuasion', value: 10, label: 'persuasión' }],
            successGoto: 'iglesia', failGoto: 'iglesia',
            successEffects: [['flag', 'hablasteRuiz'], ['cure', 'alternativa'], ['cure', 'verdad'], ['know', 'ritual', 2], ['trust', 'ruiz', 15], ['stat', 'promesas', 'la vía del padre Ruiz'],
              ['log', 'mech', 'El padre Ruiz acepta ser tu vía alternativa: con la transcripción en la mano y su iglesia preparada podrá leer el contrahechizo aunque Inés caiga, más despacio y con un precio mayor, pero podrá.']],
            failEffects: [['flag', 'hablasteRuiz'], ['trust', 'ruiz', -5],
              ['log', 'narr', '«No me pidas creer por encargo, como quien pide un café», dice Ruiz, apartando la mirada. Pero deja las velas encendidas y la sal en el umbral, y sabes que todavía puede salir bien, aunque cada día de llamada lo hará más difícil.']] } },
        { id: 'preguntar_ruiz_precio', label: 'Preguntarle por el precio del contrahechizo', cost: 1, goto: 'iglesia',
          requiresKnowledge: { ritual: 2 },
          effects: [['flag', 'hablasteRuiz'], ['flag', 'precioNombrado'], ['know', 'ritual', 2],
            ['log', 'narr', 'Ruiz se sienta en un banco, que cruje bajo su peso, se mira las manos de albañil y te lo explica sin rodeos: «Todo hechizo cobra, y este cobra algo que quieras de verdad: un recuerdo, un objeto que te ate al mundo de antes, o que alguien se quede leyendo hasta el final. Inés lo sabe y Darío lo sabe. Por eso ninguno de los dos duerme.»']] },
        { id: 'dejar_ruiz', label: 'Dejarlo para luego', cost: 1, goto: 'iglesia',
          effects: [['flag', 'hablasteRuiz'], ['fear', 3]] },
      ];
      return o;
    },
  };

  SCENES.colegio = {
    title: 'Colegio — refugio', place: 'colegio',
    art: { priority: 'npc', actors: ['noa'], image: 'colegio', ono: null, bubble: 'Aquí dormimos cuarenta y roncamos en coro.' },
    text: function (s) {
      return dia(s, [
        'El colegio huele a tiza, a bocadillo y a suelo recién fregado. Hoy todavía es solo un colegio, con un conserje que mira hacia el bosque y cuenta que anoche había brillos entre los árboles, en fila, como una procesión pequeña que no hacía ruido. Dentro, una clase canta la tabla del siete a coro, ajena a todo, y esa normalidad de pupitres y mochilas hace que lo de fuera parezca todavía más irreal.',
        'El gimnasio del colegio se ha convertido en un refugio de colchonetas y mantas que huelen a humanidad encerrada. Cuarenta personas comparten una lista de turnos en la pizarra, Noa va y viene con mensajes entre refugios y los niños dibujan cuervos enormes y muertos con bocadillos vacíos, que es su forma de domar el miedo.',
        'El refugio del colegio tiene normas en la pizarra, una cocina que nunca se apaga y un patio vigilado por turnos. También tiene un sótano húmedo con un túnel de servicio que sale tras el cerco, medio derrumbado, que Noa conoce palmo a palmo y los adultos fingen no conocer.',
                'El refugio del colegio ha encontrado una rutina frágil, con cocina que nunca se apaga, turnos en la pizarra y niños que dibujan cuervos enormes junto a casas con la puerta bien cerrada. Noa entra y sale con mensajes entre refugios y los adultos le guardan la cena caliente sin discutir ya quién manda. Del sótano llega a ratos un recitado muy bajo, y aun así la gente se sienta a comer junta, porque convivir también es una barricada.',
        'Dos familias se han marchado de noche hacia el cerco y nadie sabe si llegaron al otro lado o si la horda las encontró en la oscuridad. En la pizarra alguien ha escrito «Seguimos aquí» y debajo, con otra letra más pequeña, «de momento». Del sótano llega a ratos un recitado muy bajo que nadie comenta, porque comentarlo sería admitirlo.',
                'En el colegio, cada familia prepara su mochila y decide si se queda tras la barricada o si apuesta por el túnel del sótano. Los tablones, las mantas y las latas se cuentan en voz baja, como si la escasez pudiera oír y venir a cobrar. Noa revisa su mapa de servilleta y te mira de reojo: preparar la huida hoy puede ser la diferencia entre cruzar el cerco y quedarse escuchando la llamada.',
        'El colegio se vacía poco a poco, porque cada grupo prepara su propio final entre mochilas y despedidas. Quedan las colchonetas alineadas, los dibujos de cuervos en la pared y una pizarra que nadie se atreve a borrar. El túnel del sótano espera en la oscuridad, despejado si hiciste el trabajo y cerrado por el derrumbe si no.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (routeTardia(s, 'cerco') && s.flags.conoceTunel && !s.flags.tunelPreparado && !s.flags.tunelDrenado) {
        o.push({ id: 'drenar_tunel', label: 'Drenar el colector inundado que cierra el túnel', cost: 2, goto: 'colegio',
          blockedWhen: function (st) {
            return routeAbierta(st, 'cerco') ? null
              : 'El colector baja crecido y el agua del túnel aún no se puede drenar sin ahogar el sótano entero.';
          },
          effects: [['flag', 'tunelDrenado'], ['tired', 10], ['noise', 'colegio', 1], ['know', 'cerco', 2],
            ['log', 'narr', 'Trabajáis con cubos, una bomba vieja y las manos en agua que huele a colector y a miedo, hasta que el túnel deja de ser un río y vuelve a ser un camino. Noa marca el nivel en la pared con tiza, por si el agua decide volver.']] });
      }
      if (s.flags.conoceTunel && !s.flags.tunelPreparado) o.push({ id: 'despejar_tunel', label: 'Despejar y apuntalar el túnel del sótano', cost: 2, goto: 'colegio',
        blockedWhen: function (st) {
          if (!routeTardia(st, 'cerco') || st.flags.tunelDrenado) return null;
          return routeAbierta(st, 'cerco')
            ? 'El túnel está inundado y primero hay que drenar el colector antes de despejar el derrumbe.'
            : 'El colector baja crecido y el túnel está inundado, así que hoy nadie puede despejarlo sin ahogarse.';
        },
        check: { label: 'Trabajo (túnel del colegio)', base: 48, threshold: 56,
          bonuses: [{ flag: 'hablasteNoa', value: 8, label: 'el mapa de Noa' }, { item: 'tablones', value: 16, label: 'tablones para apuntalar' }, { tag: 'fuerza', value: 12, label: 'manos de taller' }, { flag: 'ayudasteColegio', value: 10, label: 'el refugio te ayuda' }],
          successGoto: 'colegio', failGoto: 'colegio',
          successEffects: [['flag', 'tunelPreparado'], ['prepared', 'tunelPreparado', true], ['cure', 'tunelPreparado'], ['know', 'cerco', 2], ['noise', 'colegio', 2], ['tired', 12], ['stat', 'ayudaste', 'despejar el túnel'],
            ['log', 'mech', 'Retiráis el derrumbe piedra a piedra y apuntaláis el techo con los tablones hasta que el túnel respira otra vez, oscuro y húmedo, hacia el otro lado del cerco. Al fondo, tras el último tablón, se nota una corriente de aire que huele a carretera y a lluvia. Todos calláis un momento, con las manos llenas de tierra, escuchándola.']],
          failEffects: [['tired', 14], ['noise', 'colegio', 2],
            ['log', 'narr', 'El derrumbe cede un palmo y se asienta otro, levantando una nube de polvo que te hace toser en la penumbra del sótano. Sin tablones para apuntalar o sin ayuda del refugio, despejar el túnel llevará otro intento.']] } });
      if (s.flags.tunelPreparado) o.push({ id: 'cruzar_tunel', label: 'Cruzar el túnel y salir tras el cerco', cost: 2, goto: 'cruce_cerco',
        blockedWhen: function (st) { return E.maturationReason ? E.maturationReason(st, 'cerco') : null; },
        effects: [['flag', 'crucePorTunel']] });
      if (s.day >= 1 && !s.flags.ayudasteColegio) o.push({ id: 'ayudar_colegio', label: 'Ayudar en el refugio con la guardia, la cocina y los niños', cost: 2, goto: 'colegio',
        effects: [['flag', 'ayudasteColegio'], ['stat', 'ayudaste', 'el refugio del colegio'], ['trust', 'noa', 12], ['fear', -10], ['tired', 6],
          ['log', 'narr', 'Un niño te dibuja con capa y una campana enorme en la mano, de pie sobre una barricada de pupitres. No tienes capa, pero el dibujo manda, y esta noche duermes en la colchoneta como un héroe de primaria.']] });
      if (E.hasTag(s, 'persuasion') && s.day >= 2 && !s.flags.calmasteColegio) o.push({ id: 'calmar_colegio', label: 'Hablar al refugio y calmar el pánico con voz de profesora', cost: 1, goto: 'colegio',
        effects: [['flag', 'calmasteColegio'], ['fear', -12], ['trust', 'noa', 10],
          ['log', 'narr', 'Tu voz de aula, firme y sin gritos, funciona también para adultos aterrados que se agarran a las mantas. El pánico baja como una marea, y Noa lo apunta todo en su libreta de mensajera.']] });
      if (s.day >= 3 && !s.flags.peleaColegio) o.push(combatOpt('pelea_colegio', 'Bajar al sótano, donde algo recita entre las calderas', 1,
        spec(s, 'El conserje, o lo que recita en el sótano', 8, 'colegio', 'colegio', 'colegio', 'bar', { noise: 3,
          win: [['flag', 'peleaColegio'], ['flag', 'conoceTunel'], ['know', 'cerco', 1], ['fear', -4],
            ['log', 'narr', 'El sótano queda en silencio, con olor a gasoil y a humedad, y tras las calderas descubres la boca oscura del túnel de servicio. Noa tenía razón, como casi siempre.']],
          partial: [['flag', 'peleaColegio'], ['health', -10], ['fear', 12]],
          lose: [['health', -18, 'Lo que recitaba en el sótano te venció entre las calderas y te dejó sin aire.'], ['fear', 16], ['place', 'bar']] })));
      var r = registrar(s, 'colegio', ['comida', 'vendas', null], 'Registrar cocina y enfermería del colegio');
      if (r) o.push(r);
      o = o.concat(exits([['bar', 'el bar'], ['iglesia', 'la iglesia'], ['calle', 'la calle']]));
      return cap5(prioriza(o, ['drenar_tunel', 'despejar_tunel', 'cruzar_tunel']));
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
      if (!know(s, 'ritual', 2) && s.day >= 4) return dia(s, [
        '', '', '', '',
        'En el claro del bosque hay un círculo de piedras y ceniza que el rocío no ha borrado, y nadie del barrio quiere explicar quién lo hizo ni para qué. Nada lo cruza desde fuera, aunque desde dentro la historia puede ser otra.',
        'En el claro, la ceniza del círculo antiguo sigue marcada en el suelo y los focos del cerco barren la maleza a intervalos que ya conoces de memoria. El bosque ya no esconde respuestas: solo ofrece un sitio donde dejar una salida lista.',
        'Es el último día de bosque y los brillos se han apagado, o se han juntado todos en un solo sitio: la ciudad cercada. Lo que quede por hacer se hará entre casas, barricadas y campanas, no entre árboles.',
      ]);
      return dia(s, [
        'El bosque huele a resina y a tierra mojada, pero el aire tiene un fondo dulzón que no pertenece a ningún árbol. Entre los troncos hay brillos extraños a plena mañana, pequeños y en fila, como luciérnagas que hubieran aprendido a formarse. Los pájaros no cantan, y los cuervos miran desde las ramas altas, quietos, todos hacia la ciudad cercada.',
        'Los brillos del bosque ya no son pequeños ni están en fila, porque ahora se mueven entre los troncos a la altura de una persona, con un balanceo de pasos muertos. Los animales han huido en silencio, que es la forma más elocuente de huir.',
        'El bosque es ahora la parte de atrás del cerco, con alambrada entre los árboles y focos que barren la maleza a intervalos. Dentro del perímetro, los muertos caminan hacia la casa vieja siguiendo una llamada que no se oye, dejando un rastro de ramas rotas y hedor.',
                'Los vecinos entran en el bosque solo en grupo, a recoger leña y agua sin perder de vista la calle, y vuelven contándose unos a otros para no dejar a nadie entre los árboles. Los brillos extraños se quedan lejos, entre los troncos, y los cuervos miran desde las ramas altas sin moverse. El aire huele a resina y a tierra mojada, y por un rato el silencio del bosque parece un refugio y no una amenaza.',
        'En el claro del bosque hay un círculo de piedras y ceniza de incienso que el rocío no ha borrado. Alguien hizo aquí el primer ensayo del hechizo, o el último, y la sal del suelo aún marca el borde. Nada la cruza desde fuera, aunque desde dentro la historia puede ser otra.',
                'En el claro, la ceniza del círculo antiguo sigue marcada en el suelo y los focos del cerco barren la maleza a intervalos que ya conoces de memoria. Preparar aquí el ritual exige sal, velas y alguien que defienda el borde mientras se lee, y preparar la huida exige conocer el punto ciego de la alambrada. El bosque ya no esconde respuestas: solo ofrece un sitio donde dejar el final listo.',
        'Es el último día de bosque y los brillos se han apagado, o se han juntado todos en un solo sitio: la ciudad cercada. Lo que quede por hacer se hará entre casas, barricadas y campanas, no entre árboles.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 0 && !s.flags.brillosBosque) o.push({ id: 'brillos', label: 'Acercarte a los brillos entre los árboles', cost: 1, goto: 'bosque',
        effects: [['flag', 'brillosBosque'], ['clue', 'brillos extraños en el bosque'], ['fear', 8],
          ['log', 'narr', 'Los brillos se apagan cuando te acercas y se encienden a tu espalda, entre las hojas que crujen sin viento. No son luciérnagas, porque las luciérnagas no te siguen: son como ojos que parpadean al revés.']] });
      if (s.day >= 2 && !s.flags.conoceCerco) o.push({ id: 'bosque_cerco', label: 'Reconocer el cerco desde el bosque', cost: 2, goto: 'bosque',
        effects: [['flag', 'conoceCerco'], ['know', 'cerco', 1], ['clue', 'el cerco se refuerza al amanecer del día 7'],
          ['log', 'mech', 'Desde la maleza observas los turnos de guardia, el punto ciego tras la alambrada y la hora exacta del relevo, con los focos barriendo la hierba. También entiendes lo peor: el cerco se cerrará del todo al amanecer del último día, y después no habrá ni ritual ni huida.']] });
      var circuloBos = opcionCirculo(s, 'bosque', 'el claro del bosque');
      if (circuloBos) o.push(circuloBos);
      var ritualBos = opcionRitual(s, 'bosque', 'el claro del bosque');
      if (ritualBos) o.push(ritualBos);
      if (s.day === 3 && !s.flags.convivenciaBosque) o.push({ id: 'convivencia_bosque', label: 'Ayudar a los vecinos a recoger leña y tablones sin perder de vista la calle', cost: 2, goto: 'bosque',
        effects: [['flag', 'convivenciaBosque'], ['item', 'tablones'], ['trust', 'tomas', 10], ['tired', 8], ['fear', -4], ['stat', 'ayudaste', 'los vecinos en el bosque'],
          ['log', 'narr', 'Recogéis leña y tablones contándoos en voz baja cada poco, para no dejar a nadie entre los árboles. Tomás te guarda los mejores tablones para tu barricada o para el túnel, y el bosque, por una vez, devuelve a todo el grupo entero a la calle.']] });
      if (s.day >= 1) o.push(combatOpt('pelea_bosque', 'Cruzar el bosque entre los brillos', 1,
        spec(s, 'Un muerto entre los árboles', 8, 'bosque', 'bosque', 'calle', 'calle', { noise: 2,
          win: [['fear', -4]], partial: [['health', -10], ['fear', 12], ['place', 'calle']],
          lose: [['health', -18, 'Te alcanzó entre los árboles y su gemido te estalló en el oído.'], ['fear', 16], ['place', 'calle']] })));
      var r = registrar(s, 'bosque', ['pistola', 'incienso', null], 'Registrar la caseta del guarda');
      if (r) o.push(r);
      o = o.concat(exits([['calle', 'la calle', 'Volver a la calle', 2], ['cerco', 'el cerco', 'Ir al cerco entre los árboles', 2]]));
      return cap5(prioriza(o, ['preparar_bosque', 'ritual_bosque', 'bosque_cerco']));
    },
  };

  SCENES.cerco = {
    title: 'El cerco militar', place: 'cerco',
    art: function (s) {
      return { priority: 'peligro', actors: ['hector'], image: 'cerco', ono: '¡ALTO! ¡NO CRUCEN!',
        bubble: s.day < 2 ? 'Circulen, por favor. No hay nada que ver.' : 'Nadie sale de la ciudad. Son órdenes.' };
    },
    text: function (s) {
      if (s.day < 2) return 'Todavía no hay cerco militar, solo una rotonda, un control de tráfico raro y militares de paisano que fingen mirar el móvil. La ciudad aún cree que puede salir de sí misma cuando quiera. Los cuervos, alineados en la señal de tráfico, parecen saber más que todos ellos.';
      return 'Hay vallas, focos que ciegan, un blindado con el motor ronroneando y soldados jóvenes con miedo dentro del uniforme. Uno de ellos, muy joven, aprieta el fusil como quien se agarra a una barandilla. El cerco no es un muro, sino una decisión con alambrada. Al otro lado espera la carretera vacía y el mundo que sigue sin vosotros, mientras un altavoz repite que todo es por vuestra seguridad. Héctor, el cabo de guardia, mira hacia dentro del cerco más que hacia fuera, porque su hermana vive en tu calle.';
    },
    options: function (s) {
      var o = [];
      if (huidaPreparada(s) && s.day >= 2) o.push({ id: 'cruzar_preparado', label: 'Cruzar el cerco ahora, con tu preparación', cost: 1, goto: 'cruce_cerco',
        blockedWhen: function (st) { return E.maturationReason ? E.maturationReason(st, 'cerco') : null; },
        effects: [['log', 'mech', 'Respiras hondo ante la valla y el aire sabe a diésel y a alambrada caliente. Esto no es una carrera a la desesperada: es el plan que has preparado durante días, con su túnel, su convoy o su distracción de campanas, y ha llegado la hora de usarlo.']] });
      if (s.day === 5 && !s.flags.truequeCerco) o.push({ id: 'trueque_cerco', label: 'Llevar a la valla lo reunido por los vecinos para Héctor y su hermana', cost: 1, goto: 'cerco',
        check: { label: 'Persuasión (trueque con Héctor)', npc: 'hector', base: 40, threshold: 58,
          bonuses: [{ flag: 'hablasteHector', value: 12, label: 'su hermana vive dentro' }, { flag: 'convivenciaRellano', value: 10, label: 'los vecinos responden por ti' }, { item: 'comida', value: 8, label: 'comida' }, { tag: 'persuasion', value: 10, label: 'persuasión' }],
          successGoto: 'cerco', failGoto: 'cerco',
          successEffects: [['flag', 'truequeCerco'], ['flag', 'oficialTeDebe'], ['flag', 'conocesCerco'], ['know', 'militares', 1], ['know', 'cerco', 1], ['trust', 'hector', 14],
            ['log', 'mech', 'Héctor acepta lo reunido por los vecinos sin mirarte a la cara, mirando hacia la ventana de su hermana, y te cuenta el relevo flojo de la valla. Te promete mirar a otro lado una vez. Una sola. Ahora hay una deuda al otro lado del cerco, y las deudas, aquí, pesan más que la alambrada.']],
          failEffects: [['flag', 'truequeCerco'], ['trust', 'hector', -6], ['fear', 8],
            ['log', 'narr', 'Héctor aparta la mirada hacia tu calle y repite que nadie sale de la ciudad, porque son órdenes. La facción de la valla se cierra como una puerta, y los vecinos que te enviaron tendrán que buscar otro precio.']] } });
      if (s.day >= 2 && !s.flags.conocesCerco) o.push({ id: 'observar_cerco', label: 'Observar el cerco y memorizar turnos y puntos débiles', cost: 2, goto: 'cerco',
        effects: [['flag', 'conocesCerco'], ['know', 'cerco', 1], ['know', 'militares', 1], ['clue', 'el cerco se refuerza al amanecer del día 7'],
          ['log', 'mech', 'Observando los relevos entiendes que el cerco se cerrará del todo al amanecer del último día. Después no habrá ni contrahechizo ni huida, solo la limpieza que el ejército no se atreve a nombrar por el altavoz, y el reloj manda más que nadie.']] });
      if (s.day >= 2 && !s.flags.hablasteHector) o.push({ id: 'hector_hablar', label: 'Hablar con Héctor, el cabo de guardia', cost: 1, goto: 'cerco',
        effects: [['met', 'hector'], ['flag', 'hablasteHector'], ['know', 'cerco', 1], ['know', 'militares', 1],
          ['log', 'narr', '«Mi hermana vive en tu calle», dice Héctor sin que le preguntes, con las manos aferradas al fusil. «Si la ves, dile que su hermano está en la valla y que no ha disparado a nadie. Todavía.»']] });
      if (s.day >= 2 && s.day <= 6 && !s.items.includes('pase_convoy') && !s.flags.convoyAcordado) {
        o.push({ id: 'sobornar_hector', label: 'Sobornar a Héctor para conseguir un pase del convoy', cost: 1, goto: 'cerco',
          blockedWhen: function (st) {
            if (!routeTardia(st, 'cerco') || st.flags.truequeCerco || st.flags.oficialTeDebe) return null;
            return routeAbierta(st, 'cerco')
              ? 'Los turnos de la valla han cambiado y Héctor ya no está en el relevo flojo: primero tendrá que deberte algo.'
              : 'Héctor aún no entra en el turno en el que podría firmar un pase sin que lo vean.';
          },
          check: { label: 'Persuasión (soborno a Héctor)', npc: 'hector', base: 36, threshold: 60,
            bonuses: [{ flag: 'hablasteHector', value: 12, label: 'su hermana vive dentro' }, { item: 'antibioticos', value: 14, label: 'antibióticos para su hermana' }, { item: 'comida', value: 8, label: 'comida' }, { tag: 'persuasion', value: 10, label: 'persuasión' }],
            successGoto: 'cerco', failGoto: 'cerco',
            successEffects: [['item', 'pase_convoy'], ['flag', 'convoyAcordado'], ['prepared', 'paseConvoy', true], ['know', 'militares', 2], ['know', 'cerco', 2], ['trust', 'hector', 15],
              ['log', 'mech', 'Héctor te entrega el pase del convoy firmado con la mano temblorosa, sin soltarlo del todo hasta que tiras de él. «Saldrá pronto y no esperará a nadie», dice. El papel pesa en el bolsillo como si llevara su nombre escrito por las dos caras, que en cierto modo es lo que lleva.']],
            failEffects: [['fear', 8], ['log', 'narr', '«Nadie sale de la ciudad, son órdenes», dice Héctor, mirando hacia tu calle como quien pide perdón. Tendrás que volver con algo que su hermana necesite de verdad.']] } });
      }
      if (s.day >= 2 && !s.flags.distraccionPreparada && (s.items.includes('campana') || s.flags.ayudasteBar || s.flags.ayudasteColegio)) {
        o.push({ id: 'preparar_distraccion', label: 'Preparar una distracción con campanas y ruido al otro lado', cost: 2, goto: 'cerco',
          effects: [['flag', 'distraccionPreparada'], ['prepared', 'distraccionPreparada', true], ['know', 'cerco', 2], ['noise', 'cerco', 2],
            ['log', 'mech', 'Dejáis la distracción preparada y ensayada, con el generador del bar tosiendo dos veces antes de arrancar: cuando suene junto a las campanas de la iglesia, toda la valla mirará hacia dentro. Con los turnos de guardia conocidos, cruzar será cuestión de segundos y de no tropezar, que ya es bastante.']] });
      }
      if (s.day >= 2 && know(s, 'militares', 1)) o.push({ id: 'negociar_cerco', label: 'Negociar con el oficial, información a cambio de salida', cost: 1, goto: 'cerco',
        requiresKnowledge: { militares: 1 },
        check: { label: 'Persuasión (oficial del cerco)', base: 30, threshold: 70,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'conocesCerco', value: 10, label: 'conoces sus turnos' }, { item: 'grimorio', value: 10, label: 'llevas el grimorio' }],
          successGoto: 'cerco', failGoto: 'cerco',
          successEffects: [['flag', 'oficialTeDebe'], ['know', 'militares', 2], ['log', 'narr', 'El oficial se acerca a la valla y baja la voz hasta que solo tú lo oyes: «Si traes algo que de verdad valga la pena, yo miraré a otro lado una vez. Una sola, ¿entendido?»']],
          failEffects: [['fear', 8], ['log', 'narr', '«Nadie sale de la ciudad, son órdenes», repite el oficial, como quien se lo dice a sí mismo para creérselo. La valla sigue cerrada y los focos te barren la cara.']] } });
      o = o.concat(exits([['calle', 'la calle', 'Volver a la calle', 2], ['bosque', 'el bosque', 'Ir al bosque', 2]]));
      return cap5(o);
    },
  };
  SCENES.cruce_cerco = {
    title: 'Cruzar el cerco', place: 'cerco',
    art: { priority: 'peligro', actors: ['hector', 'zombi1'], image: 'cerco', ono: '¡ALTO! ¡EH, TÚ!', bubble: null },
    text: function (s) {
      if (s.flags.crucePorTunel || s.flags.tunelPreparado) return 'El túnel huele a agua estancada, a tierra removida y a miedo contenido. Detrás queda el colegio con su pizarra y sus dibujos de cuervos; delante, tras la alambrada, espera la carretera vacía y el amanecer de un mundo que sigue. Los tablones aguantan sobre tu cabeza y tu preparación aguanta contigo: solo falta cruzar sin recitar nada, ni siquiera en sueños.';
      if (s.items.includes('pase_convoy') || s.flags.convoyAcordado) return 'El convoy de suministros ronca junto a la valla, soltando humo diésel, mientras Héctor finge revisar papeles que ya ha revisado tres veces. Tu pase lleva su firma y también su miedo. Al otro lado espera la carretera abierta y detrás quedan las campanas sin viento: solo falta subir y no mirar atrás cuando algo te llame por tu nombre.';
      return 'Las campanas de la iglesia y el generador del bar suenan a la vez, y toda la valla gira la cabeza hacia dentro, hacia el ruido y el pánico. Tu distracción, tu punto ciego y tu relevo conocido encajan como piezas de un reloj: el plan entero cabe en unos segundos de carrera, con la llamada detrás y la carretera abierta delante.';
    },
    options: function (s) {
      var o = [
        { id: 'cruzar_ya', label: 'Cruzar ahora, sin mirar atrás', cost: 1, goto: 'final',
          check: { label: 'Huida preparada (cerco)', base: 52, threshold: 60,
            bonuses: [{ flag: 'tunelPreparado', value: 22, label: 'túnel despejado y apuntalado' }, { item: 'pase_convoy', value: 22, label: 'pase firmado por Héctor' }, { flag: 'distraccionPreparada', value: 16, label: 'distracción preparada' }, { flag: 'conocesCerco', value: 10, label: 'conoces los turnos' }, { tag: 'huida', value: 10, label: 'piernas/barrio' }],
            successGoto: 'final', failGoto: 'final',
            successEffects: [['attempt', 'cerco'], ['finish', { id: 'huida', title: 'Al otro lado', cause: 'Cruzaste el cerco con el plan que habías preparado durante días, sin mirar atrás mientras las campanas sonaban sin viento. La ciudad cercada, su horda y su llamada quedaron atrás, y la carretera por fin respiraba delante de ti.' }]],
            failEffects: [['attempt', 'cerco'], ['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco a la carrera y la mochila se quedó enganchada en la alambrada, balanceándose, con todo lo que habías guardado para el otro lado. Algo te llamó desde la oscuridad con un nombre casi tuyo. No contestaste. El olor a incienso te acompañó mucho trecho, como si la ciudad se despidiera despacio.' }]] } },
      ];
      if (s.companion) o.push({ id: 'cruzar_con', label: 'Cruzar con quien te acompaña, cueste lo que cueste', cost: 1, goto: 'final',
        effects: [['attempt', 'cerco'], ['health', -12, 'La alambrada os cobró su peaje en la piel al cruzar sin soltaros.'],
          ['finish', { id: 'huida', title: 'Al otro lado, los dos', cause: 'Cruzaste el cerco sin dejar a nadie atrás, agarrándoos el uno al otro entre los focos y los gritos. La alambrada cobró su peaje en vuestra piel, pero cruzasteis los dos y la llamada se quedó dentro.' }]] });
      if (s.day < 7) o.push({ id: 'volver_cruce', label: 'Volver dentro, porque aún queda algo por hacer', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 4], ['log', 'narr', 'Das media vuelta ante la valla, con el plan guardado en el bolsillo como una llave caliente. Seguirá ahí mañana, si el cerco no se cierra antes y si la horda no te encuentra esta noche.']] });
      return o;
    },
  };

  // ================= NOCHE / DORMIR =================
  SCENES.noche = {
    title: 'Cae la noche', place: null,
    art: function (s) { return { priority: 'peligro', actors: [], image: 'bosque', ono: '¡DON… GRRR…!', bubble: null }; },
    text: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' ||
        s.place === 'iglesia' || s.place === 'biblioteca' || s.place === 'residencia' || s.place === 'cochera' || (s.flags.refugioFarmacia && s.place === 'farmacia') ||
        (s.flags.salPuerta && s.place === 'casa');
      return 'La noche cae de golpe sobre la ciudad cercada y te alcanza en ' + E.placePhrase(s, s.place) + '. La llamada sube con la oscuridad, porque no se oye con los oídos sino que se nota en la nuca, como una mano fría que busca tu nombre. ' +
        (seguro ? 'Donde estás se puede dormir con la puerta cerrada, la sal trazada en el umbral y alguien de guardia escuchando los gemidos de fuera. Tu cuerpo lo sabe antes que tú: se te cierran los ojos entre un gemido y el siguiente, rendido.' :
          'Donde estás no es un buen sitio para dormir, y lo sabes en cuanto apoyas la espalda. Fuera, algo recita en voz baja entre las sombras y las campanas le contestan sin viento. Dormir aquí es una apuesta contra la horda, y seguir despierto, otra apuesta todavía peor.') +
        ' Mañana será el día ' + (s.day + 1) + (s.day + 1 >= 7 ? ': el amanecer del desenlace.' : '.');
    },
    options: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' ||
        s.place === 'iglesia' || s.place === 'biblioteca' || s.place === 'residencia' || s.place === 'cochera' || (s.flags.refugioFarmacia && s.place === 'farmacia') ||
        (s.flags.salPuerta && s.place === 'casa');
      var o = [
        { id: 'dormir', label: seguro ? 'Dormir aquí, a salvo tras la puerta cerrada' : 'Dormir aquí, pase lo que pase fuera', cost: 0, goto: '__return__',
          effects: [['sleep', seguro ? 'seguro' : (s.place === 'casa' || s.place === 'farmacia' ? 'regular' : 'intemperie')]] },
      ];
      if (s.day < 6 && s.flags.nocheRobada !== s.day) o.push({ id: 'seguir_despierto', label: 'Seguir despierto unas horas más, aunque el miedo te haga errar', cost: 0, goto: '__return__',
        effects: [['actions', 4], ['fear', 12], ['tired', 20], ['health', -4, 'Tu cuerpo, rendido de no dormir, dijo basta a mitad de la noche.'], ['log', 'mech', 'Robas unas horas a la noche con los ojos ardiendo y el corazón desbocado, mientras fuera la llamada se acerca y los muertos arañan las persianas. Ganarás tiempo esta noche. Mañana lo pagarás con las manos temblorosas y los reflejos de un sonámbulo, justo cuando más falta te hagan.']] });
      return o;
    },
  };

  // ================= BEATS DEL DIRECTOR =================
  SCENES.beat_senal = {
    title: 'Por lo tanto… la señal', place: 'calle',
    art: { priority: 'descubrimiento', actors: ['noa'], image: 'calle', ono: '¡DON… DON…!', bubble: '¿Lo oyes? No hace nada de viento.' },
    text: 'De pronto, las campanas de la iglesia suenan tres veces sin viento y todos los cuervos de la calle giran la cabeza a la vez hacia la casa vieja, y durante un segundo la calle se queda sin ruidos de fondo, como si la ciudad contuviera el aliento para escuchar mejor. Noa, la chica de la mochila enorme, lo graba con el móvil sin que le tiemble la mano. «Esto no es el otoño», dice. «Esto es alguien llamando a los muertos, y lo que hay dentro de las casas está contestando dormido.» De la casa vieja sale un hilo de incienso, recto como una firma sobre el cielo.',
    options: [
      { id: 'seguir_senal', label: 'Ir a la casa vieja a ver qué pasa', cost: 1, goto: 'casa_vieja',
        effects: [['clue', 'la casa vieja huele a incienso'], ['know', 'ritual', 1], ['rumor', 0], ['place', 'casa_vieja'], ['fear', 5]] },
      { id: 'hablar_noa_beat', label: 'Quedarte con Noa y comparar notas', cost: 1, goto: '__return__',
        effects: [['met', 'noa'], ['flag', 'hablasteNoa'], ['clue', 'brillos en el bosque, según Noa'], ['know', 'ritual', 1], ['trust', 'noa', 10]] },
      { id: 'ignorar_senal', label: 'Ignorarlo. Hoy ya has tenido suficiente', cost: 1, goto: '__return__',
        effects: [['fear', 4], ['log', 'info', 'Apartas la mirada de los cuervos y sigues con tu día como si nada, pero la señal no se apaga porque tú la ignores: las campanas han sonado, el incienso sigue saliendo y la llamada, paciente, también sabe esperar.']] },
    ],
  };
  SCENES.beat_brote = {
    title: 'Pero… el brote', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi1'], image: 'calle', ono: '¡GRRR! ¡CORRE!', bubble: null },
    text: 'El brote estalla en plena calle y la ciudad ya no finge normalidad. En la esquina, el marido de Lucía, todavía con la bata de casa, se abalanza sobre un repartidor que grita que lo conoce, que es su vecino de toda la vida. Ya no es su vecino, sino una boca muerta que recita entre mordidas mientras el pánico se extiende por la acera. La gente corre en todas direcciones, y tú estás demasiado cerca para fingir que no lo has visto.',
    options: function (s) {
      return [
        combatOpt('pelea_brote', 'Interponerte: empujar, golpear, lo que sea', 1,
          spec(s, 'El primer muerto, a plena luz del día', 7, 'calle', '__return__', '__return__', 'casa', { noise: 3,
            win: [['stat', 'ayudaste', 'el repartidor de la esquina'], ['fear', -4]],
            partial: [['health', -8], ['fear', 10]],
            lose: [['health', -16, 'El primer muerto te alcanzó en la esquina y te dejó su aliento frío en la cara.'], ['fear', 16], ['place', 'casa']] })),
        { id: 'huir_brote', label: 'Correr. Hoy no eres un héroe', cost: 1, goto: '__return__',
          effects: [['fear', 12], ['tired', 10], ['log', 'narr', 'Corres con los demás, empujando y tropezando entre el pánico de la calle. Detrás de ti, el grito del repartidor se corta de una forma que no olvidarás jamás, y la recitación del muerto sigue sin él, tranquila, como si nada.']] },
        { id: 'mirar_brote', label: 'Quedarte mirando: necesitas entenderlo', cost: 1, goto: '__return__',
          effects: [['clue', 'los muertos obedecen una llamada'], ['fear', 14], ['know', 'ritual', 1],
            ['log', 'mech', 'Te quedas mirando, paralizado, y aprendes algo horrible y útil: los muertos no muerden por hambre, como en las películas. Muerden porque algo los llama desde la casa vieja, y cada mordida es una invitación para que tú también oigas la llamada.']] },
      ];
    },
  };
  SCENES.beat_cerco = {
    title: 'Por lo tanto… el cerco', place: 'calle',
    art: { priority: 'descubrimiento', actors: ['hector'], image: 'cerco', ono: '¡ATENCIÓN!', bubble: 'La ciudad queda en cuarentena desde hoy.' },
    text: 'Los altavoces del ejército despiertan al barrio con una voz metálica que rebota en las fachadas: «La ciudad queda en cuarentena. Nadie entra y nadie sale. Es por su seguridad.» En la rotonda ya hay vallas, focos y alambrada nueva. Marta, desde la puerta del bar con la cuchara en la mano, lo resume mejor que el altavoz: «Nos han encerrado con el problema y han tirado la llave fuera. Y el problema, encima, recita de noche.»',
    options: function (s) {
      var o = [
        { id: 'ir_cerco_beat', label: 'Ir a ver el cerco con tus propios ojos', cost: 2, goto: 'cerco',
          effects: [['place', 'cerco'], ['know', 'cerco', 1], ['know', 'militares', 1], ['clock', 'cerco', 2]] },
        { id: 'organizar_beat', label: 'Ayudar a organizar el barrio: refugios y turnos', cost: 2, goto: '__return__',
          effects: [['trust', 'marta', 12], ['trust', 'lucia', 8], ['stat', 'ayudaste', 'el barrio el día del cerco'], ['fear', -8]] },
      ];
      if (know(s, 'ritual', 1)) o.push({ id: 'buscar_ines_beat',
        label: know(s, 'ritual', 2) ? 'Buscar a Inés: si hay contrahechizo, es ahora' : 'Buscar a Inés y preguntarle por el libro prestado',
        cost: 2, goto: 'biblioteca', requiresKnowledge: { ritual: 1 }, effects: [['place', 'biblioteca']] });
      return o;
    },
  };
  SCENES.beat_convivencia = {
    title: 'Por lo tanto… la convivencia', place: 'iglesia',
    art: { priority: 'npc', actors: ['ruiz', 'marta', 'noa'], image: 'casa', ono: '¡DON…!', bubble: 'Aquí se cena por turnos, y se calla por turnos.' },
    text: 'Noa viene a buscarte con la mochila a la espalda y un mensaje que no puede esperar: en la iglesia, el refugio discute si dejar entrar a un anciano que recita dormido y al que su hija jura que nadie ha mordido. Cuando llegas, la iglesia huele a sopa caliente, a cera y a ropa húmeda, y las colchonetas forman calles pequeñas entre los bancos. El padre Ruiz sostiene la libreta de nombres como un escudo, Marta defiende las normas con la cuchara en la mano y la hija del anciano llora sin hacer ruido junto a la puerta. «Si lo echamos, lo oirá la horda antes que nosotros», dice Ruiz. «Y si se queda y despierta recitando, lo oiremos nosotros primero», responde Marta, mirándote a ti porque tu voz todavía no ha elegido bando.',
    options: function (s) {
      return [
        { id: 'acoger_anciano', label: 'Acogerlo en la sacristía, con sal en el umbral y guardia por turnos', cost: 2, goto: 'iglesia',
          effects: [['flag', 'acogisteAnciano'], ['place', 'iglesia'], ['trust', 'ruiz', 14], ['trust', 'marta', 6], ['trust', 'noa', 8], ['fear', -8], ['tired', 8], ['stat', 'ayudaste', 'el refugio de la iglesia'],
            ['log', 'narr', 'Trazáis la sal en el umbral de la sacristía, dejáis la puerta entreabierta y repartís la guardia por nombres, como manda la libreta de Ruiz. El anciano duerme recitando muy bajo y su hija le sostiene la mano, mientras Marta sirve la cena sin bajar la guardia. «Convivir es esto», murmura Ruiz. «No es bonito, pero es nuestro».']] },
        { id: 'normas_convivencia', label: 'Ayudar a Ruiz y a Marta a fijar normas claras y repartir la cena', cost: 1, goto: 'iglesia',
          effects: [['flag', 'normasRefugio'], ['place', 'iglesia'], ['trust', 'ruiz', 10], ['trust', 'marta', 12], ['fear', -10], ['stat', 'ayudaste', 'el refugio de la iglesia'],
            ['log', 'narr', 'Escribís las normas en una cartulina y las colgáis junto a la puerta: nadie entra recitando, el agua se apunta y quien duerma en la sacristía tendrá guardia y sal en el umbral. La cena se reparte por turnos y el refugio respira, porque una norma clara también es una barricada contra el pánico.']] },
        { id: 'escuchar_anciano', label: 'Sentarte junto al anciano y escuchar lo que recita dormido', cost: 1, goto: 'iglesia',
          effects: [['flag', 'escuchasteAnciano'], ['place', 'iglesia'], ['know', 'ritual', 1], ['clue', 'la llamada se aprende durmiendo'], ['fear', 10], ['trust', 'ruiz', 8],
            ['log', 'narr', 'El anciano recita dormido las mismas sílabas que oíste en la calle, con la boca seca y las manos buscando un libro que no está. No lo ha mordido nadie, y aun así la llamada lo está aprendiendo como se aprende una canción. Ruiz te mira desde la puerta y entiende, sin que digas nada, que lo que se leyó en la casa vieja ya no es una superstición de biblioteca.']] },
        { id: 'echar_anciano', label: 'Apoyar que se marche antes de la noche, por seguridad del refugio', cost: 1, goto: 'iglesia',
          effects: [['flag', 'echasteAnciano'], ['place', 'iglesia'], ['trust', 'ruiz', -14], ['trust', 'marta', 6], ['trust', 'noa', -8], ['fear', -4],
            ['log', 'narr', 'La hija se lleva a su padre calle abajo, agarrándolo del brazo mientras él recita dormido y despierto a la vez. El refugio cena en un silencio más seguro y más feo, y Ruiz apunta sus nombres en la libreta con la letra apretada, como quien se niega a borrar a nadie aunque lo haya dejado fuera.']] },
      ];
    },
  };
  SCENES.beat_ines = {
    title: 'Pero… la crisis de Inés', place: 'biblioteca',
    art: { priority: 'peligro', actors: ['ines', 'zombi2'], image: 'biblioteca', ono: '¡INÉS!', bubble: '¡Coge la ficha del mostrador!' },
    text: 'La biblioteca pierde su silencio en una sola hora de gritos y papel rasgado: un lector que parecía dormido se levanta entre las estanterías recitando, y otros muertos le contestan desde la calle. Inés queda atrapada tras el mostrador, con el lápiz del moño en la mano como una espada pequeña. Al verte, grita por encima del gemido de la horda: «¡Si no salgo de aquí, coge la ficha del mostrador! ¡Y que lo lea Ruiz, con su voz de mando!»',
    options: function (s) {
      return [
        combatOpt('rescatar_ines', 'Abrirte paso hasta Inés', 1,
          spec(s, 'Los lectores se levantan', 9, 'biblioteca', 'biblioteca', 'biblioteca', 'calle', { noise: 3,
            win: [['trust', 'ines', 25], ['cure', 'cientifica'], ['cure', 'verdad'], ['know', 'ritual', 2], ['stat', 'ayudaste', 'Inés en la biblioteca'],
              ['log', 'narr', 'La sacas de allí entre estanterías caídas y páginas pisoteadas, con el olor a incienso pegado a la ropa. «Vale», dice Inés sin aliento, recolocándose las gafas de media luna. «Tú mandas y me cubres la puerta. Yo leo el contrahechizo.»']],
            partial: [['health', -12], ['fear', 12], ['trust', 'ines', 15], ['cure', 'cientifica'], ['cure', 'verdad'], ['know', 'ritual', 2]],
            lose: [['health', -20, 'Los lectores muertos te vencieron entre las estanterías y te echaron a la calle.'], ['fear', 18], ['place', 'calle'],
              ['npcAlive', 'ines', false], ['log', 'danger', 'Inés no sale de la biblioteca, y su grito se apaga entre los gemidos de los lectores muertos. Quedan su transcripción sobre el mostrador y el padre Ruiz con su iglesia: el contrahechizo no muere con ella, pero el precio de leerlo acaba de subir.']] })),
        // La transcripción solo está en el mostrador si de verdad se hizo:
        // si nunca hubo libro en tus manos ni lectura previa, no aparece.
        (s.flags.transcripcionReal && !s.items.includes('transcripcion')
          ? { id: 'transcripcion_beat', label: 'Ir a por la transcripción del mostrador', cost: 1, goto: 'biblioteca',
              effects: [['item', 'transcripcion'], ['cure', 'cuaderno'], ['npcAlive', 'ines', false], ['fear', 14], ['know', 'ritual', 2],
                ['log', 'danger', 'Coges la transcripción que Inés hizo del grimorio y su lápiz del mostrador mientras la biblioteca se apaga detrás de ti, entre estanterías y recitados. El padre Ruiz tendrá que leer esto con su voz de mando, y el precio será mayor sin ella.']] }
          : { id: 'ficha_beat', label: 'Ir a por la ficha y las notas del mostrador', cost: 1, goto: 'biblioteca',
              effects: [['npcAlive', 'ines', false], ['fear', 14], ['know', 'ritual', 2], ['clue', 'la ficha del libro prestado'],
                ['log', 'danger', 'Coges la ficha del préstamo y las notas de Inés del mostrador mientras la biblioteca se apaga detrás de ti. No hay transcripción esperándote, porque nadie llegó a hacerla: sin el grimorio en tus manos, la última página sigue dentro del libro, esté donde esté.']] }),
        { id: 'huir_ines', label: 'Huir de la biblioteca', cost: 1, goto: 'calle',
          effects: [['npcAlive', 'ines', false], ['fear', 16], ['place', 'calle'],
            ['log', 'danger', 'Corres calle abajo con el pánico en las piernas. Las gafas de media luna de Inés se quedan atrás, entre los libros, y lo que ella supiera se queda con ella. Detrás de ti, la biblioteca sigue recitando un rato más, cada vez más bajo.']] },
      ];
    },
  };
  SCENES.beat_ruiz_busca = {
    title: 'Por lo tanto… el padre Ruiz te busca', place: null,
    art: { priority: 'npc', actors: ['ruiz'], image: 'casa', ono: null, bubble: 'Te he estado buscando. Escúchame bien.' },
    text: function (s) {
      if (!know(s, 'ritual', 2)) return 'El padre Ruiz te encuentra donde estés, con la sotana remangada y una vela encendida en la mano, cuya llama se inclina hacia ti. «Llevo días juntando piezas y todas apuntan a la casa vieja», te dice. «Algo se leyó en voz alta, los muertos obedecen una llamada y la gente recita dormida. Inés sabe más de lo que cuenta, porque fue ella quien prestó el libro. Si no lo persigues tú, no lo persigue nadie, y cuando amanezca el último día el ejército limpiará la ciudad con nosotros dentro». Te deja una nota con tres nombres, Inés, Darío y el suyo, y añade: «No me hagas enterrarte recitando».';
      return 'El padre Ruiz te encuentra donde estés, con la sotana remangada y una vela encendida en la mano, cuya llama se inclina hacia ti. «Llevo días juntando piezas y todas apuntan a lo mismo», te dice. «Darío leyó una página en voz alta, los muertos obedecen una llamada y la última página del grimorio lo deshace, con un círculo de sal y un precio. Si no lo persigues tú, no lo persigue nadie, y cuando amanezca el último día el ejército limpiará la ciudad con nosotros dentro». Te deja una nota con tres nombres, Inés, Darío y el suyo, y añade: «No me hagas enterrarte recitando».';
    },
    options: function (s) {
      var sabe = know(s, 'ritual', 2);
      return [
      { id: 'aceptar_ruiz', label: sabe ? 'Aceptar: perseguir el contrahechizo en serio' : 'Aceptar: perseguir lo que se leyó en la casa vieja', cost: 1, goto: '__return__',
        effects: sabe
          ? [['cure', 'verdad'], ['cure', 'alternativa'], ['know', 'ritual', 2], ['trust', 'ruiz', 15], ['flag', 'ruizTeEmpujo'],
            ['log', 'mech', 'Aceptas la nota de Ruiz, con los tres nombres escritos a lápiz y el suyo subrayado dos veces. Por primera vez el hilo entero queda claro en tu cabeza: la verdad ya es tuya, Ruiz será tu vía alternativa si Inés cae, y solo faltan la página del grimorio, el círculo de sal y el precio que habrá que pagar.']]
          : [['know', 'ritual', 1], ['trust', 'ruiz', 15], ['flag', 'ruizTeEmpujo'],
            ['log', 'narr', 'Aceptas la nota de Ruiz con los tres nombres y la llevas guardada contra el pecho. Todavía no sabes qué se leyó ni si se puede deshacer, pero ya sabes a quién preguntar y por dónde empezar.']] },
      { id: 'preguntar_ruiz_ines', label: 'Preguntarle dónde está Inés exactamente', cost: 1, goto: '__return__',
        effects: [['know', 'ritual', 1], ['trust', 'ruiz', 8],
          ['log', 'narr', '«Inés está en la biblioteca, si es que sigue viva», responde Ruiz, bajando la vela. «Ella prestó el libro y ella guarda la ficha. Las gafas de media luna no se pierden, se heredan».']] },
      { id: 'rechazar_ruiz', label: 'Rechazarlo: quieres salir, no salvar la ciudad', cost: 1, goto: '__return__',
        effects: [['trust', 'ruiz', -15], ['fear', 6],
          ['log', 'narr', 'Ruiz te mira como a un sermón triste que ya ha predicado demasiadas veces. «Entonces corre», dice, guardándose la nota. «Pero el cerco no tiene puerta y lo sabes de sobra, así que prepárate al menos el túnel del colegio o el convoy de Héctor».']] },
      ];
    },
  };
  SCENES.beat_preparacion = {
    title: 'Por lo tanto… la preparación', place: 'bar',
    art: { priority: 'npc', actors: ['marta', 'noa', 'hector'], image: 'bar', ono: '¡CLIN!', bubble: 'Elegid un final y pagad su precio.' },
    text: 'Marta te llama a la mesa de trueque del bar, que huele a sopa, a cera y a papel de libreta, donde la escasez ha ordenado la ciudad mejor que ningún altavoz: velas y sal para el círculo, tablones para el túnel, latas para quien guarde un pase del convoy y promesas para la facción de la valla. Noa despliega su mapa de servilleta junto a la libreta de nombres, y un recado de Héctor, traído por un vecino con las manos temblando, dice que el cerco se reforzará al amanecer del último día. «Hoy se prepara un final de verdad», dice Marta, golpeando la barra con la cuchara. «Ritual o huida, precio o trueque. Lo que no dejéis listo hoy, mañana lo decidirán la horda y los militares por vosotros».',
    options: function (s) {
      var o = [];
      if (know(s, 'ritual', 2) && !lugarCirculo(s) && s.items.includes('velas') && s.items.includes('sal')) {
        o.push({ id: 'preparar_ritual_prep', label: 'Dejar listo el círculo del ritual en la iglesia, con sal y velas', cost: 2, goto: 'iglesia',
          requiresKnowledge: { ritual: 2 },
          effects: [['removeItem', 'velas'], ['removeItem', 'sal'], ['cure', 'laboratorio'], ['flag', 'ritualEnIglesia'], ['prepared', 'circulo_iglesia', true], ['flag', 'preparasteRitual'], ['place', 'iglesia'], ['trust', 'ruiz', 10], ['fear', 6],
            ['log', 'mech', 'Con la sal y las velas que tanto costó reunir dejáis el círculo trazado ante el altar y la puerta lista para defenderla mientras se lee el contrahechizo. Al terminar, nadie habla durante un rato. El círculo espera su última página con las llamas quietas, y la cera y la sal ya no volverán a la mochila.']] });
      } else if (know(s, 'ritual', 2) && (!s.items.includes('velas') || !s.items.includes('sal'))) {
        o.push({ id: 'trueque_ritual_prep', label: 'Trueque en la mesa de Marta: velas y sal para el círculo', cost: 2, goto: 'bar',
          requiresKnowledge: { ritual: 2 },
          effects: [['item', 'velas'], ['item', 'sal'], ['flag', 'preparasteRitual'], ['trust', 'marta', 8], ['tired', 8],
            ['log', 'narr', 'Pagas con turnos de cocina, guardia y favores que Marta apunta en su libreta sin perdonar ni uno. A cambio te llevas velas de cera y sal gruesa para trazar el círculo, porque el contrahechizo no se improvisa la última noche entre gemidos y campanas.']] });
      } else if (know(s, 'ritual', 2)) {
        o.push({ id: 'ensayar_ritual_prep', label: 'Ensayar la defensa del círculo y el precio con quien vaya a leer', cost: 1, goto: '__return__',
          requiresKnowledge: { ritual: 2 },
          effects: [['flag', 'preparasteRitual'], ['flag', 'ensayoRitual'], ['fear', -8], ['trust', 'ines', 8], ['trust', 'ruiz', 8],
            ['log', 'narr', 'Repasáis en voz baja quién lee, quién defiende la puerta y qué precio se nombrará antes de la última palabra, sin pronunciar ni una sílaba del contrahechizo. El ensayo no apaga la llamada, pero deja el ritual preparado y las manos menos temblorosas.']] });
      }
      if (s.flags.conoceTunel && !s.flags.tunelPreparado) {
        o.push({ id: 'preparar_tunel_prep', label: 'Despejar y apuntalar el túnel del colegio con ayuda de los vecinos', cost: 2, goto: 'colegio',
          effects: [['flag', 'tunelPreparado'], ['flag', 'preparasteHuida'], ['place', 'colegio'], ['noise', 'colegio', 2], ['tired', 12], ['trust', 'noa', 12], ['stat', 'ayudaste', 'despejar el túnel'],
            ['log', 'mech', 'Retiráis el derrumbe piedra a piedra y apuntaláis el techo del túnel con tablones, mientras Noa vigila el sótano y cuenta a los que bajan y suben. Noa se agacha en la boca del túnel y escucha. «Respira», dice, como si hablara de un animal dormido. Y es verdad: del fondo llega un aire frío que no huele a sótano.']] });
      } else if (!s.items.includes('pase_convoy') && !s.flags.convoyAcordado) {
        o.push({ id: 'trueque_convoy_prep', label: 'Negociar con la facción de la valla un pase del convoy', cost: 1, goto: 'cerco',
          check: { label: 'Persuasión (pase del convoy en la preparación)', npc: 'hector', base: 40, threshold: 58,
            bonuses: [{ flag: 'hablasteHector', value: 12, label: 'su hermana vive dentro' }, { flag: 'truequeCerco', value: 12, label: 'ya hubo trueque con la valla' }, { item: 'antibioticos', value: 12, label: 'antibióticos para su hermana' }, { item: 'comida', value: 8, label: 'comida' }, { tag: 'persuasion', value: 10, label: 'persuasión' }],
            successGoto: 'cerco', failGoto: 'cerco',
            successEffects: [['item', 'pase_convoy'], ['flag', 'convoyAcordado'], ['flag', 'preparasteHuida'], ['place', 'cerco'], ['trust', 'hector', 14],
              ['log', 'mech', 'Héctor firma el pase del convoy con la mano temblorosa y te advierte de que saldrá antes de que el cerco se cierre del todo. Te guardas el papel contra el pecho, donde no se moje ni se pierda, y Héctor ya está mirando a otra parte, como si nunca te hubiera visto.']],
            failEffects: [['flag', 'preparasteHuida'], ['place', 'cerco'], ['trust', 'hector', -6], ['fear', 8],
              ['log', 'narr', 'La facción de la valla se cierra y Héctor repite que nadie sale de la ciudad, porque son órdenes. El trueque no basta hoy, así que la huida tendrá que apoyarse en el túnel, en la distracción de campanas o en una deuda mayor.']] } });
      } else if (!s.flags.distraccionPreparada) {
        o.push({ id: 'preparar_distraccion_prep', label: 'Dejar preparada la distracción de campanas y generador', cost: 2, goto: 'cerco',
          effects: [['flag', 'distraccionPreparada'], ['flag', 'preparasteHuida'], ['flag', 'conocesCerco'], ['place', 'cerco'], ['noise', 'cerco', 2], ['trust', 'marta', 8],
            ['log', 'mech', 'Ensayáis la señal con Marta y con la iglesia hasta que campanas y generador suenan como una sola orden de mirar hacia dentro. Marta apaga el generador de un tirón y el silencio que queda es tan grande que se oyen los cuervos cambiar de tejado. «Así, cuando suene de verdad», dice. «Y que miren todos».']] });
      }
      if (!s.flags.precioPagado && know(s, 'ritual', 2)) {
        var cadenaPrecio = tienePagina(s) && !!lectorDe(s, null);
        o.push({ id: 'nombrar_precio_prep', label: 'Nombrar y pagar por adelantado el precio del contrahechizo', cost: 1, goto: '__return__',
          requiresKnowledge: { ritual: 2 },
          blocked: cadenaPrecio ? null
            : 'No puedes pagar el precio sin la cadena entera: primero la página en tus manos y una voz viva y comprometida que la lea.',
          effects: [['flag', 'precioPagado'], ['flag', 'precioMemoria'], ['flag', 'preparasteRitual'], ['fear', 12],
            ['log', 'narr', 'Nombras el precio en voz baja, lejos del círculo y de la horda, y entregas un recuerdo entero con su olor y su luz antes de que el grimorio lo cobre a la fuerza. Mañana sabrás que lo tuviste y no sabrás cuál era, pero la lectura ya no tendrá que negociar con la llamada en el peor momento.']] });
      }
      o.push({ id: 'seguir_preparando', label: 'Seguir preparándolo por tu cuenta, sin cerrar todavía ningún trato', cost: 1, goto: '__return__',
        effects: [['fear', 6], ['clock', 'horda', 1],
          ['log', 'narr', 'Dejas la mesa de trueque sin cerrar ningún trato y sales a la calle con la lista de lo que falta ardiéndote en la cabeza. Detrás, Marta sigue apuntando nombres en su libreta. La escasez no espera, la horda tampoco, y el cerco menos.']] });
      return o.slice(0, 5);
    },
  };
  SCENES.beat_cuenta = {
    title: 'Pero… la cuenta atrás', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi1', 'zombi2'], image: 'calle', ono: '¡GRRR! ¡DON!', bubble: null },
    text: 'La horda deriva hacia el barrio siguiendo el ruido acumulado de estos días, arrastrando los pies entre barricadas y coches quemados. Las campanas suenan a deshora y el ejército refuerza el cerco para el amanecer de mañana. Marta lo dice en la puerta del bar, con la cuchara en la mano como una batuta: «Hoy se decide todo. Mañana solo se cobra.» Lo que te falte para el ritual o para la huida, lo consigues hoy o no lo consigues nunca.',
    options: function (s) {
      var o = [];
      if (ritualListo(s)) o.push({ id: 'preparar_final_ritual', label: 'Preparar el final y celebrar el ritual hoy', cost: 1, goto: 'sintesis',
        effects: [['flag', 'sintesisEnMarcha'], ['flag', 'ritualLugar', lugarCirculo(s)], ['place', lugarCirculo(s)]] });
      else if (huidaPreparada(s)) o.push({ id: 'preparar_final_huida', label: 'Preparar el final y cruzar el cerco hoy', cost: 1, goto: 'cruce_cerco',
        effects: [] });
      o.push({ id: 'buscar_falta', label: 'Buscar lo que te falta, sin parar', cost: 1, goto: '__return__', effects: [['fear', 6], ['clock', 'horda', 2]] });
      o.push({ id: 'despedirse', label: 'Despedirte de quien quede', cost: 1, goto: '__return__',
        effects: [['fear', -10], ['trust', 'marta', 10], ['trust', 'lucia', 10],
          ['log', 'narr', 'Te despides con abrazos apresurados y promesas que saben a fecha de caducidad, entre el olor a sopa del bar y el gemido lejano de la horda. Durante un momento breve, la ciudad cercada vuelve a ser simplemente un barrio.']] });
      return o;
    },
  };

  // ================= RITUAL INVERSO / DESENLACE =================
  SCENES.sintesis = {
    title: 'El ritual inverso', place: null,
    art: { priority: 'peligro', actors: ['zombi1', 'zombi2'], image: 'grimorio', ono: '¡GRRR! ¡DON… DON…!', bubble: '¡No dejes que entren en el círculo!' },
    text: function (s) {
      var lugar = s.flags.ritualLugar || lugarCirculo(s) || s.place;
      var lector = lectorDe(s, lugar);
      var falta = faltaRitual(s, lugar);
      var quien = lector ? lector.nombre : 'Nadie que pueda leerlo';
      return quien + ' se sitúa dentro del círculo de sal, y el olor a cera e incienso se espesa hasta doler. Por un momento solo se oye una respiración contenida y el chisporroteo de las velas, cuyas llamas se inclinan hacia la página como si escucharan. Fuera del círculo, la ciudad cercada contiene el aliento y los muertos empiezan a golpear la puerta con ritmo de hambre y de frase recitada. ' +
        (falta.length
          ? 'Pero el ritual no puede empezar, porque ' + falta.join(' y ') + ', y aun así la llamada ya ha notado que estáis aquí y aprieta contra la puerta.'
          : s.flags.precioPagado
          ? 'El precio ya está pagado y el círculo está cerrado, así que solo queda defender la lectura hasta la última palabra, sabiendo que si los muertos entran, quien lee no saldrá de aquí.'
          : 'Todo está listo salvo el precio, porque el hechizo cobra algo que quieras de verdad y hay que pagarlo antes de pronunciar la última palabra. Si los muertos entran en el círculo, quien lee no saldrá de aquí: eso también hay que saberlo antes de empezar.');
    },
    options: function (s) {
      var o = [];
      var lugar = s.flags.ritualLugar || lugarCirculo(s) || s.place;
      var falta = faltaRitual(s, lugar);
      var cadena = falta.length === 0;
      var lector = lectorDe(s, lugar);
      if (!know(s, 'ritual', 2)) {
        o.push({ id: 'abortar_sin_saber', label: 'Alejarte de aquí, porque no entiendes lo que está pasando', cost: 1, goto: 'calle',
          effects: [['fear', 8], ['place', 'calle'],
            ['log', 'narr', 'Te alejas entre velas e incienso sin entender qué se pretendía leer ni por qué los muertos golpean la puerta con ese ritmo. La llamada te sigue un trecho por la calle oscura, como un perro que duda si morder.']] });
        return o;
      }
      if (!cadena) {
        o.push({ id: 'ritual_bloqueado', label: 'Empezar a leer a pesar de todo', cost: 1, goto: 'sintesis',
          requiresKnowledge: { ritual: 2 },
          blocked: 'El ritual no puede empezar, porque ' + falta.join(' y ') + '.' });
        o.push({ id: 'precio_bloqueado', label: 'Pagar el precio por adelantado', cost: 1, goto: 'sintesis',
          requiresKnowledge: { ritual: 2 },
          blocked: 'No puedes pagar el precio sin la cadena entera, porque ' + falta.join(' y ') + '.' });
      }
      if (cadena && !s.flags.precioPagado) {
        o.push({ id: 'precio_memoria', label: 'Pagar el precio con un recuerdo que quieras', cost: 1, goto: 'sintesis',
          requiresKnowledge: { ritual: 2 },
          effects: [['flag', 'precioPagado'], ['flag', 'precioMemoria'], ['fear', 12], ['tired', 10], ['know', 'ritual', 3],
            ['log', 'narr', 'Entregas un recuerdo entero, con su olor, su luz y las voces que lo habitaban, y notas cómo se desprende de ti como una página arrancada. Mañana sabrás que lo tuviste, pero no sabrás cuál era. El círculo de sal se cierra entonces con un sonido de campana pequeña.']] });
        o.push({ id: 'precio_sangre', label: 'Pagar el precio con tu sangre sobre la sal del círculo', cost: 1, goto: 'sintesis',
          requiresKnowledge: { ritual: 2 },
          effects: [['flag', 'precioPagado'], ['flag', 'precioSangre'], ['health', -18, 'El precio del contrahechizo se cobró en tu sangre sobre la sal.'], ['fear', 8], ['know', 'ritual', 3],
            ['log', 'narr', 'La sal del círculo bebe tu sangre y las llamas de las velas se enderezan de golpe, firmes por primera vez. El precio está pagado, y ahora solo queda defender la lectura hasta la última palabra.']] });
        if (lector && lector.id === 'dario') {
          o.push({ id: 'precio_dario', label: 'Que Darío se quede leyendo hasta el final', cost: 1, goto: 'sintesis',
            requiresKnowledge: { ritual: 2 },
            effects: [['flag', 'precioPagado'], ['flag', 'precioLector'], ['trust', 'dario', 20], ['fear', 14], ['know', 'ritual', 3],
              ['log', 'narr', '«Lo empecé yo, así que lo termino yo», dice Darío, y se sienta dentro del círculo con el grimorio entre las manos manchadas de tinta. Fuera, los golpes en la puerta pierden el ritmo, porque la llamada, por primera vez, duda.']] });
        }
        var objetoPrecio = s.items.includes('radio') ? 'radio' : s.items.includes('reloj') ? 'reloj'
          : s.items.includes('incienso') ? 'incienso' : null;
        if (objetoPrecio) {
          o.push({ id: 'precio_objeto', label: 'Pagar el precio entregando lo que te ata al mundo de antes', cost: 1, goto: 'sintesis',
            requiresKnowledge: { ritual: 2 },
            effects: [['flag', 'precioPagado'], ['flag', 'precioObjeto'], ['removeItem', objetoPrecio], ['fear', 8], ['know', 'ritual', 3],
              ['log', 'narr', 'Dejas en el centro del círculo lo que te ataba al mundo de antes, y el objeto se apaga solo, como una vela soplada al revés, mientras el olor a incienso se vuelve más denso. El precio está pagado.']] });
        }
      }
      if (cadena && s.flags.precioPagado) {
        var lectorId = lector ? lector.id : null;
        o.push(combatOpt('defender_ritual', 'Defender el círculo mientras se lee el contrahechizo', 1,
          spec(s, 'Los muertos en la puerta del círculo', 10, lugar || 'iglesia', 'final_cura', 'ritual_parcial',
            'ritual_fallido', { noise: 3,
              win: [['attempt', 'ritual'], ['cure', 'sintetizada'], ['fear', -10]],
              partial: [['attempt', 'ritual'], ['flag', 'ritualParcial'], ['flag', 'ritualConsumido'],
                ['prepared', 'circulo_' + lugar, false], ['flag', 'circuloRoto'],
                ['health', -12, 'La lectura se rompió a mitad y las manos muertas te alcanzaron entre las velas volcadas.'], ['fear', 14],
                ['log', 'danger', 'La última palabra no llega a pronunciarse: el círculo de sal queda roto por un lado, las velas se apagan de golpe y la llamada, herida pero viva, se repliega entre gemidos. El precio ya está pagado y el intento se ha consumido, así que no habrá una segunda lectura gratis.']],
              lose: [['attempt', 'ritual'], ['flag', 'ritualFallido'], ['flag', 'ritualConsumido'],
                ['prepared', 'circulo_' + lugar, false], ['flag', 'circuloRoto'],
                ['health', -22, 'Los muertos entraron en el círculo y sus manos frías te alcanzaron.'], ['fear', 18]]
                .concat(lectorId ? [['npcAlive', lectorId, false]] : [])
                .concat([['log', 'danger', 'La lectura se interrumpe entre gemidos y velas volcadas, y quien leía no sale del círculo. La llamada sigue sonando sobre la ciudad, el precio ya está pagado y el intento se ha consumido: lo que quede será huir, quedarse o tratar con los de la valla.']]) })));
      }
      if (s.day < 7) o.push({ id: 'abortar_ritual', label: 'Abortar el ritual y salir de espaldas, sin darle la espalda a la puerta', cost: 1, goto: 'calle',
        effects: [['fear', 8], ['place', 'calle'],
          ['log', 'narr', s.flags.precioPagado
            ? 'Sales del círculo de espaldas, sin darle nunca la espalda a la puerta que los muertos golpean. El precio ya está pagado y no se devuelve, así que la lectura te esperará con la deuda ya cobrada.'
            : 'Sales del círculo de espaldas, sin darle nunca la espalda a la puerta que los muertos golpean. El contrahechizo puede esperar un poco más, pero la horda que se acerca por la calle, no.']] });
      if (s.day >= 7) o.push({ id: 'abortar_final', label: 'Abortar, porque ya no hay mañana para el ritual', cost: 0, goto: 'final',
        effects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Abortaste el ritual al amanecer del último día y saliste corriendo sin leer la última página. La llamada siguió sonando a tu espalda mientras el cerco se cerraba.' }]] });
      return cap5(o);
    },
  };
  // Perder el ritual consume el intento: final intermedio narrado, con
  // salidas válidas pero sin final bueno ni reintento gratis.
  SCENES.ritual_parcial = {
    title: 'La llamada, herida', place: null,
    art: { priority: 'peligro', actors: ['zombi1'], image: 'grimorio', ono: '¡DON…!', bubble: null },
    text: function (s) {
      return 'La lectura se rompió antes de la última palabra y el círculo de sal quedó abierto por un lado, entre velas volcadas y olor a mecha quemada. La llamada no se ha apagado, pero suena herida: los muertos dudan en las esquinas, los cuervos se mueven por fin en los tejados y las campanas tardan más en contestar. No es el final bueno que buscabas, y el precio que pagaste no vuelve. Lo que sí tienes es una ciudad que respira un poco mejor y unas horas robadas para decidir cómo sales de esta historia.';
    },
    options: function (s) {
      var o = [];
      if (huidaPreparada(s)) o.push({ id: 'parcial_huir_preparado', label: 'Aprovechar la llamada herida y cruzar con tu plan preparado', cost: 0, goto: 'cruce_cerco',
        effects: [] });
      o.push({ id: 'parcial_cruzar', label: 'Cruzar el cerco mientras los muertos dudan', cost: 0, goto: 'final',
        check: { label: 'Huida con la llamada herida', base: 44, threshold: 60,
          bonuses: [{ flag: 'conocesCerco', value: 16, label: 'conoces los turnos' }, { flag: 'oficialTeDebe', value: 20, label: 'el oficial te debe una' }, { tag: 'huida', value: 12, label: 'piernas/barrio' }],
          successGoto: 'final', failGoto: 'final',
          successEffects: [['attempt', 'cerco'], ['finish', { id: 'huida', title: 'Al otro lado, con la llamada herida', cause: 'Cruzaste el cerco mientras los muertos dudaban en las esquinas, con la llamada herida sonando cada vez más lejos. No apagaste el hechizo, pero le quitaste la ciudad de las manos el tiempo justo para salir.' }]],
          failEffects: [['attempt', 'cerco'], ['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco a la carrera, perdiendo la mochila y casi el nombre, mientras la llamada herida volvía a encontrar su ritmo a tu espalda.' }]] } });
      if (s.day < 7) o.push({ id: 'parcial_volver', label: 'Volver a la calle y buscar otra salida', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 6],
          ['log', 'narr', 'Sales a la calle con la ropa oliendo a cera y a sal, sabiendo que el ritual no se repetirá gratis. Quedan el cerco, el vehículo de Mateo, el refugio de Clara o el trato con los de la valla, y la llamada herida te da algo de tiempo para intentarlos.']] });
      o.push({ id: 'parcial_quedarse', label: 'Quedarte con los tuyos en la ciudad que respira', cost: 0, goto: 'final',
        effects: [['finish', { id: 'quedarse', title: 'Quedarse, con la llamada herida', cause: 'Elegiste quedarte con los tuyos en una ciudad donde la llamada suena herida y los muertos dudan en las esquinas. No fue el contrahechizo entero, pero fue tiempo, y el tiempo, aquí dentro, también salva vidas.' }]] });
      return cap5(o);
    },
  };
  SCENES.ritual_fallido = {
    title: 'El círculo roto', place: null,
    art: { priority: 'peligro', actors: ['zombi1', 'zombi2'], image: 'grimorio', ono: '¡GRRR! ¡DON!', bubble: null },
    text: function (s) {
      return 'El círculo está roto, las velas volcadas y la sal pisoteada entre el olor a incienso y a carne muerta. Quien leía no ha salido de aquí, como te avisaron antes de empezar, y la llamada vuelve a sonar entera sobre la ciudad cercada. El precio ya está pagado y el intento se ha consumido, así que no queda una segunda lectura esperándote. Lo que queda es decidir, con las manos temblando, cómo termina tu historia: cruzar el cerco, quedarte con los tuyos o buscar a quien todavía pueda sacarte.';
    },
    options: function (s) {
      var o = [];
      if (huidaPreparada(s)) o.push({ id: 'fallido_huir_preparado', label: 'Cruzar el cerco con tu plan preparado, ahora', cost: 0, goto: 'cruce_cerco',
        effects: [] });
      o.push({ id: 'fallido_cruzar', label: 'Intentar cruzar el cerco a la desesperada', cost: 0, goto: 'final',
        check: { label: 'Huida final (cerco)', base: 34, threshold: 62,
          bonuses: [{ flag: 'conocesCerco', value: 16, label: 'conoces los turnos' }, { flag: 'oficialTeDebe', value: 22, label: 'el oficial te debe una' }, { tag: 'huida', value: 12, label: 'piernas/barrio' }],
          successGoto: 'final', failGoto: 'final',
          successEffects: [['attempt', 'cerco'], ['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco sin contrahechizo y sin mirar atrás, corriendo entre focos, gritos y alambrada. La ciudad quedó atrás con su llamada entera, y tú seguiste corriendo mucho después de estar a salvo.' }]],
          failEffects: [['attempt', 'cerco'], ['finish', { id: 'muerte_cerco', title: 'El cerco', cause: 'El cerco no se abrió para ti, y entre los focos del ejército y el gemido de la horda que se acercaba por la calle no quedó ningún sitio donde esconderse.' }]] } });
      if (s.day < 7) o.push({ id: 'fallido_volver', label: 'Volver a la calle y buscar otra salida', cost: 1, goto: 'calle',
        effects: [['place', 'calle'], ['fear', 10],
          ['log', 'narr', 'Sales a la calle con el círculo roto a tu espalda y la llamada sonando entera sobre los tejados. Quedan el cerco, el vehículo de Mateo, el refugio de Clara o el trato con los de la valla, pero ya nadie leerá la última página por ti.']] });
      o.push({ id: 'fallido_quedarse', label: 'Quedarte con los tuyos hasta el final', cost: 0, goto: 'final',
        effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Elegiste quedarte con los tuyos hasta el final, tras la barricada y con la sal en el umbral, porque dejar a nadie atrás te pareció peor que cualquier cosa que recitara fuera.' }]] });
      return cap5(o);
    },
  };
  SCENES.final_cura = {
    title: 'La última palabra', place: null,
    art: { priority: 'descubrimiento', actors: [], image: 'grimorio', ono: '¡DON! ✓', bubble: null },
    text: function (s) {
      var precio = s.flags.precioMemoria ? 'Te falta un recuerdo entero y no sabes cuál era, aunque a veces buscas su olor en el aire como quien palpa un bolsillo vacío. Es un precio justo por una ciudad entera, y aun así duele en un sitio sin nombre.' :
        s.flags.precioLector ? 'Darío se quedó leyendo dentro del círculo hasta la última palabra. Cuando la llamada se apagó, él seguía sentado entre las velas consumidas, con las manos limpias de tinta por primera vez en días, o eso es lo que quieres creer.' :
        s.flags.precioSangre ? 'La herida que dejaste sangrar sobre la sal tardará en cerrar, y cada vez que te duela al mover la mano sabrás exactamente por qué la tienes.' :
        'El objeto que entregaste en el centro del círculo no aparece por ninguna parte, ni siquiera su olor queda en la habitación. Mejor así, piensas, porque hay precios que no conviene recuperar.';
      return 'La última palabra del contrahechizo no suena a trueno, sino a campana pequeña y a puerta que por fin se cierra bien. Fuera del círculo, los muertos se detienen a mitad de frase, miran sus manos frías como quien despierta en un sitio raro y, uno a uno, se tumban a dormir el sueño que la llamada les debía. Los cuervos echan a volar por fin en todas direcciones, graznando sobre los tejados. ' + precio + ' La ciudad sigue rodeada por el cerco militar, pero ahora el cerco ya solo es un problema de papeles.';
    },
    options: [
      { id: 'cerrar_ritual', label: 'Cerrar el grimorio y contar la historia entera', cost: 0, goto: 'final',
        effects: [['finish', { id: 'contrahechizo', title: 'El contrahechizo', cause: 'Leíste el ritual inverso hasta la última palabra, pagaste el precio que el grimorio te pidió y la llamada se apagó como una vela soplada. Los muertos por fin descansaron y los cuervos abandonaron los tejados.' }]] },
    ],
  };

  SCENES.amanecer_final = {
    title: 'Amanecer del día 7', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi1', 'hector'], image: 'cerco', ono: '¡ALTO! ¡GRRR!', bubble: null },
    text: function (s) {
      if (s.cure.sintetizada) return 'Amanece sobre la ciudad con la llamada apagada, las campanas por fin calladas y las radios despertando entre interferencias. El cerco militar tendrá que abrirse o explicarse ante todo el mundo, porque ya no queda ningún muerto recitando que lo justifique. En las ventanas se encienden luces una a una, con la timidez de quien todavía no se cree el silencio.';
      if (ritualListo(s)) return 'Amanece el último día con el cerco cerrándose y la horda arrastrándose por las calles entre barricadas. Tienes la página del contrahechizo, el círculo preparado en su lugar y una voz viva que la lea, así que te quedan unas horas robadas al ejército y a la llamada. Es el ritual inverso o es nada.';
      if (huidaPreparada(s)) return 'Amanece el último día con el cerco cerrándose y los focos barriendo la alambrada. Tu plan de huida, ya sea el túnel del colegio, el convoy de Héctor o la distracción de campanas, sigue en pie unas horas más. Es ahora o es nunca.';
      var faltas = [];
      if (know(s, 'ritual', 2)) {
        faltas = faltaRitual(s, lugarCirculo(s));
        if (!s.flags.precioPagado && !faltas.length) faltas.push('el precio sigue sin pagarse');
      }
      var cierre = know(s, 'ritual', 2)
        ? 'Sabes lo que se leyó y lo que lo desharía, pero al amanecer falta lo que falta: ' + faltas.join(' y ') + '.'
        : know(s, 'ritual', 1)
        ? 'Oíste que algo se leyó en voz alta en la casa vieja, pero nunca llegaste a confirmar qué era ni si se podía deshacer, y el amanecer no espera a que lo averigües.'
        : 'Nunca llegaste a saber por qué suenan las campanas sin viento ni por qué la gente recita dormida, y el amanecer no espera a que lo averigües.';
      return 'Amanece el último día y el cerco se cierra del todo, con el altavoz repitiendo órdenes que ya nadie cree. ' + cierre +
        ' Sin el ritual listo ni una huida preparada, la ciudad se decidirá entre la horda que recita y el ejército que apunta, y tú estás justo en medio con lo que hayas conseguido estos días: cruzar a la desesperada, quedarte con los tuyos o usar lo que Mateo, Clara o los de la valla todavía puedan ofrecerte.';
    },
    options: function (s) {
      var o = [];
      if (s.cure.sintetizada) o.push({ id: 'entregar_amanecer', label: 'Salir a la calle con la llamada apagada', cost: 0, goto: 'final',
        effects: [['finish', { id: 'contrahechizo', title: 'El contrahechizo', cause: 'Leíste el ritual inverso hasta la última palabra, pagaste el precio y la llamada se apagó como una vela soplada. La ciudad amaneció en silencio por primera vez en siete días, y nadie supo muy bien qué hacer con tanto silencio de golpe.' }]] });
      else if (ritualListo(s)) o.push({ id: 'ultimo_ritual', label: 'Celebrar el último ritual inverso al amanecer', cost: 0, goto: 'sintesis',
        requiresKnowledge: { ritual: 2 }, effects: [['flag', 'ritualLugar', lugarCirculo(s)], ['place', lugarCirculo(s)]] });
      else if (know(s, 'ritual', 2)) o.push({ id: 'ultimo_ritual_bloqueado', label: 'Celebrar el último ritual inverso al amanecer', cost: 0, goto: 'amanecer_final',
        requiresKnowledge: { ritual: 2 },
        blocked: 'El ritual no puede celebrarse, porque ' + faltaRitual(s, lugarCirculo(s)).join(' y ') + '.' });
      if (!s.cure.sintetizada && huidaPreparada(s)) o.push({ id: 'huir_preparado_final', label: 'Cruzar el cerco con tu plan preparado', cost: 0, goto: 'final',
        check: { label: 'Huida preparada (amanecer del día 7)', base: 52, threshold: 60,
          bonuses: [{ flag: 'tunelPreparado', value: 22, label: 'túnel despejado y apuntalado' }, { item: 'pase_convoy', value: 22, label: 'pase firmado por Héctor' }, { flag: 'distraccionPreparada', value: 16, label: 'distracción preparada' }, { flag: 'conocesCerco', value: 10, label: 'conoces los turnos' }, { tag: 'huida', value: 10, label: 'piernas/barrio' }],
          successGoto: 'final', failGoto: 'final',
          successEffects: [['attempt', 'cerco'], ['finish', { id: 'huida', title: 'Al otro lado', cause: 'Cruzaste el cerco al amanecer con el plan que habías preparado durante días, mientras los focos barrían la alambrada. La llamada quedó atrás, dentro de la ciudad, y por fin pudiste respirar sin oír tu nombre en boca muerta.' }]],
          failEffects: [['attempt', 'cerco'], ['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco a la carrera, perdiendo la mochila en la alambrada y casi el nombre cuando algo te llamó desde dentro. La ciudad quedó atrás. Seguiste corriendo un buen rato después de estar a salvo, por si acaso.' }]] } });
      else if (!s.cure.sintetizada && (s.flags.conoceTunel || s.flags.conocesCerco || know(s, 'cerco', 1))) {
        o.push({ id: 'huir_preparado_bloqueado', label: 'Cruzar el cerco con tu plan preparado', cost: 0, goto: 'amanecer_final',
          blocked: 'Tu plan de huida no quedó preparado: ni túnel despejado, ni pase firmado, ni distracción de campanas con los turnos conocidos.' });
      }
      if (!s.cure.sintetizada && !ritualListo(s) && !huidaPreparada(s)) {
        o.push({ id: 'huir_cerco_final', label: 'Intentar cruzar el cerco a la desesperada', cost: 0, goto: 'final',
          check: { label: 'Huida final (cerco)', base: 34, threshold: 62,
            bonuses: [{ flag: 'conocesCerco', value: 16, label: 'conoces los turnos' }, { flag: 'oficialTeDebe', value: 22, label: 'el oficial te debe una' }, { tag: 'huida', value: 12, label: 'piernas/barrio' }],
            successGoto: 'final', failGoto: 'final',
            successEffects: [['attempt', 'cerco'], ['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco sin plan y sin contrahechizo, corriendo entre focos, gritos y alambrada. La ciudad quedó atrás con su horda y sus campanas, y tú seguiste corriendo mucho después de estar a salvo.' }]],
            failEffects: [['attempt', 'cerco'], ['finish', { id: 'muerte_cerco', title: 'El cerco', cause: 'El cerco no se abrió para ti, y entre los focos del ejército y el gemido de la horda que se acercaba por la calle no quedó ningún sitio donde esconderse.' }]] } });
      }
      if (!s.cure.sintetizada) o.push({ id: 'quedarse_final', label: 'Quedarte con los tuyos hasta el final', cost: 0, goto: 'final',
        effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Elegiste quedarte con los tuyos hasta el final, tras la barricada y con la sal en el umbral, porque dejar a nadie atrás te pareció peor que cualquier cosa que recitara fuera.' }]] });
      return o;
    },
  };
  SCENES.final = {
    title: 'Última página', place: null,
    art: { priority: 'estancia', actors: [], image: 'grimorio', ono: 'FIN', bubble: null },
    text: function (s) {
      var e = s.ending || { title: 'Fin', cause: '' };
      return e.title + '. ' + e.cause + '\n\nAsí se cierra tu historia en la ciudad cercada. Quedan las campanas, calladas o no, y los cuervos mirando ya a otra parte, como si el barrio hubiera dejado de ser lo más interesante del mundo.\n\n' + E.summary(s).join('\n');
    },
    options: [],
  };

  // ================= DIRECTOR =================
  var DIRECTOR = [
    { id: 'senal', kind: 'por_lo_tanto', once: true, scene: 'beat_senal',
      why: 'Al caer la tarde del primer día, las campanas sin viento dejan su señal aunque no la persigas.',
      when: function (s) { return s.day === 0 && s.actionsLeft <= 7 && s.sceneId !== 'inicio'; } },
    { id: 'brote', kind: 'pero', once: true, scene: 'beat_brote',
      why: 'El brote se hace visible en plena calle y la primera mordida te toca de cerca.',
      when: function (s) { return s.day === 1; } },
    { id: 'cerco', kind: 'por_lo_tanto', once: true, scene: 'beat_cerco',
      why: 'El ejército cierra la ciudad con vallas, focos y alambrada.',
      when: function (s) { return s.day === 2; } },
    { id: 'convivencia', kind: 'por_lo_tanto', once: true, scene: 'beat_convivencia',
      why: 'Los refugios aprenden a convivir y un dilema de puerta y sal pone a prueba sus normas.',
      when: function (s) { return s.day === 3; } },
    { id: 'crisis_ines', kind: 'pero', once: true, scene: 'beat_ines',
      why: 'Inés queda atrapada en la biblioteca entre lectores muertos, y su hilo entra en crisis.',
      when: function (s) { return s.day >= 4 && s.day <= 5 && s.npcs.ines.alive && (s.npcs.ines.met || know(s, 'ritual', 1)); } },
    { id: 'ruiz_busca', kind: 'por_lo_tanto', once: true, scene: 'beat_ruiz_busca',
      why: 'El hilo del contrahechizo no puede morir por inacción, así que el padre Ruiz sale a buscarte.',
      when: function (s) { return s.day >= 4 && !know(s, 'ritual', 2) && (s.npcs.ruiz.met || know(s, 'ritual', 1)); } },
    { id: 'preparacion', kind: 'por_lo_tanto', once: true, scene: 'beat_preparacion',
      why: 'La escasez, el trueque y las facciones obligan a dejar listo el ritual o la huida.',
      when: function (s) { return s.day === 5; } },
    { id: 'cuenta_atras', kind: 'pero', once: true, scene: 'beat_cuenta',
      why: 'La horda, las campanas y el cerco fuerzan la decisión final.',
      when: function (s) { return s.day === 6; } },
  ];

  E.registerOrigin({
    id: 'grimorio', name: 'Grimorio maldito', accent: '#c9a227',
    startScene: 'inicio', startPlace: 'casa',
    npcs: NPCS, places: PLACES, items: ITEMS, scenes: SCENES, director: DIRECTOR,
    // Conceptos: lo que el personaje puede nombrar según lo que sabe.
    // Hasta confirmarlo, el contrahechizo y el grimorio no se nombran.
    concepts: {
      ritual: { revealAt: 2, terms: [
        ['contrahechizo', 'lo que podría deshacerlo'],
        ['grimorio', 'el libro antiguo'],
        ['ritual inverso', 'la lectura al revés'],
        ['hechizo', 'lo que se leyó en voz alta'],
        ['ritual', 'la lectura'],
      ] },
      cerco: { revealAt: 1, terms: [
        ['cerco militar', 'las vallas'],
        ['cerco', 'las vallas'],
      ] },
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
    },
    routeIds: ['ritual', 'cerco', 'vehiculo', 'refugio', 'militares'],
    routeAudit: { ritual: function (s) { return faltaRitual(s, null); }, cerco: faltaCerco },
    // Etiquetas del diario: solo aparecen cuando conoces el concepto.
    thread: [
      ['verdad', 'Ya sabes la verdad: Darío leyó el hechizo en voz alta', 'ritual', 2],
      ['muestra', 'El grimorio ya está en tus manos, tibio y cerrado', 'ritual', 2],
      ['cuaderno', 'El contrahechizo está transcrito y puede leerse sin el libro', 'ritual', 2],
      ['cientifica', 'Inés se ha comprometido a leer el contrahechizo', 'ritual', 2],
      ['alternativa', 'El padre Ruiz leerá el contrahechizo si Inés no puede', 'ritual', 2],
      ['laboratorio', 'El lugar del ritual está preparado con sal y velas', 'ritual', 2],
      ['sintetizada', 'El contrahechizo ha sido leído y la llamada se apaga', 'ritual', 2],
      ['tunelPreparado', 'El túnel del colegio está despejado y apuntalado', 'cerco', 1],
    ],
    // Las cinco vías de final de esta partida; el azar decide cuáles
    // salen directas y cuáles tardías, y ninguna se cierra del todo.
    routes: [
      { id: 'ritual', title: 'El ritual inverso', concept: 'ritual', level: 2,
        text: 'Necesitas comprenderlo. Necesitas el grimorio o su transcripción en tus manos, una voz viva y comprometida que lo lea —la de Inés, la del padre Ruiz o la de Darío— y un círculo de sal y velas preparado en ese mismo lugar, donde defenderla de la horda. Y tendrás que pagar el precio que el hechizo pida: un recuerdo, tu sangre, un objeto querido o alguien que se quede leyendo hasta el final.' },
      { id: 'cerco', title: 'Cruzar el cerco', concept: 'cerco', level: 1,
        text: 'Puedes despejar el túnel del colegio, conseguir el pase del convoy firmado por Héctor o preparar una distracción de campanas conociendo los turnos de guardia. Preparar la huida lleva días de trabajo y favores, pero cruzar el cerco solo te llevará unos segundos de carrera.' },
      { id: 'vehiculo', title: 'Salir en el vehículo de Mateo', concept: 'vehiculo', level: 1,
        text: 'Si conoces a Mateo, dejáis el vehículo listo con combustible o con su ruta dibujada y decidís a quién llevará, la última ruta puede cruzar el cerco por tierra.' },
      { id: 'refugio', title: 'Quedarse y defender el refugio', concept: 'refugio', level: 1,
        text: 'Si Clara te conoce, el refugio queda protegido con barricadas, guardia organizada y comida o mantas para la noche, quedarse no es rendirse: es sostener una puerta con nombres dentro.' },
      { id: 'militares', title: 'Tratar con los militares', concept: 'militares', level: 1,
        text: 'El oficial compra la historia entera contada por quien la comprende, la prueba que la sostiene —el grimorio o su transcripción, que sus órdenes mandan incautar— o su propia firma en un pase. Saberlo a medias y sin prueba no abre la valla.' },
    ],
  });
})(typeof window !== 'undefined' ? window : globalThis);
