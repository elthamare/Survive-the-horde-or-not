// ¡Que vienen! 4.0 — contenido del origen LABORATORIO (final: la cura).
// Calendario de 7 días: 0 indicios, 1 brote, 2 cerco, 3 convivencia,
// 4 fractura, 5 preparación, 6 cuenta atrás y 7 amanecer/desenlace.
// Cierre de historias: el conocimiento manda. La cadena de la verdad va de
// señales (día 0) a rumor (1), descubrimiento confirmado (2) y comprensión
// (3); nadie nombra la solución antes de descubrirla, los objetos clave
// están cerrados hasta saber qué se busca y el azar de rutas retrasa o
// encarece cada vía sin cerrarla del todo. La síntesis exige la cadena
// completa: comprensión, materiales, científica viva y laboratorio listo.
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
        (p.looted === 1 ? ' (ya revolviste aquí y queda poco por encontrar)' : p.looted >= 2 ? ' (ya casi no queda nada que merezca la pena)' : ''),
      cost: 2, goto: place,
      effects: [['loot', place], ['noise', place, noise]].concat(item ? [['item', item]] : [['log', 'info', 'Solo encuentras polvo, papeles arrugados y un olor agrio y dulzón que prefieres no identificar, porque en esta ciudad todo lo que huele así ha estado demasiado cerca de la carne muerta.']]) };
  }
  function combatOpt(id, label, cost, spec) { return { id: id, label: label, cost: cost, combat: spec }; }
  // Conocimiento y azar de rutas (contrato del motor): saber no es tener.
  function know(s, c, n) { return E.know ? E.know(s, c, n) : ((s.knowledge || {})[c] || 0) >= (n || 1); }
  function routeDirect(s, id) { return E.routeDirect ? E.routeDirect(s, id) : true; }
  function routeDay(s, id) { return E.routeDay ? E.routeDay(s, id) : 0; }
  // Si la vía de la cura es tardía, la técnica de la gorra roja tarda en
  // aparecer (llega el día en que la vía se abre); si es directa, se la
  // puede encontrar desde el brote, pero solo tras confirmar el rumor.
  function elenaDesde(s) { return routeDirect(s, 'cura') ? 1 : routeDay(s, 'cura'); }
  function elenaDisponible(s) {
    return s.npcs.elena.alive && know(s, 'verdad', 2) && s.day >= elenaDesde(s);
  }
  function cientificaViva(s) { return s.npcs.elena.alive && !!s.cure.cientifica && !s.flags.elenaHerida; }
  function luciaVia(s) {
    return s.npcs.lucia.alive && s.npcs.lucia.met && !!s.cure.alternativa && !s.flags.luciaHerida;
  }
  function materialesElena(s) {
    return s.items.includes('muestra') && s.items.includes('cuaderno') &&
      !s.flags.muestraDanada && !s.flags.cuadernoDanado;
  }
  function materialesLucia(s) {
    return s.items.includes('cuaderno') && s.items.includes('reactivos') && !s.flags.cuadernoDanado;
  }
  function labListo(s) { return !!((s.prepared && s.prepared.laboratorio) || s.flags.laboratorioPreparado); }
  function labAcceso(s) {
    return !!(s.flags.laboratorioAcceso || s.cure.cientifica || s.cure.alternativa || labListo(s));
  }
  // Cadena completa de la cura, en AND: comprensión + materiales de una de
  // las dos vías + científica viva y comprometida + laboratorio preparado.
  // Una persona muerta o herida no cuenta, y tener un objeto sin saber qué
  // es tampoco.
  function cadenaCura(s) {
    return know(s, 'verdad', 3) && labListo(s) &&
      (!E.maturationReady || E.maturationReady(s, 'cura')) &&
      ((cientificaViva(s) && materialesElena(s)) || (luciaVia(s) && materialesLucia(s)));
  }
  function faltaCura(s) {
    var falta = [];
    if (!know(s, 'verdad', 3)) falta.push('entender del todo qué hay que hacer y en qué orden');
    if (!cientificaViva(s) && !luciaVia(s)) {
      falta.push(s.npcs.elena.alive || s.npcs.lucia.alive
        ? 'una persona viva que sepa y se comprometa a hacerlo'
        : 'la persona que sabía hacerlo, que ya no está');
    }
    if (cientificaViva(s) && !materialesElena(s)) falta.push('el vial y el cuaderno en buen estado');
    if (luciaVia(s) && !materialesLucia(s)) falta.push('el cuaderno en buen estado y los frascos de Lucía');
    if (!cientificaViva(s) && !luciaVia(s) && !materialesElena(s) && !materialesLucia(s)) {
      falta.push('las piezas materiales de una de las dos vías');
    }
    if (!labListo(s)) falta.push('el sótano del hospital preparado, con luz, frío y la puerta defendida');
    var matC = E.maturationReason && E.maturationReason(s, 'cura');
    if (matC) falta.push(matC);
    return falta;
  }
  function intentosSintesis(s) { return (s.attempts && s.attempts.sintesis) || 0; }
  function faltaCerco(s) {
    var f = [];
    if (!know(s, 'cerco', 1)) f.push('conocer el cordón y sus turnos');
    if (!s.flags.conocesCerco && !(s.prepared && s.prepared.cerco) && !s.flags.oficialTeDebe && !s.flags.paseConfirmado) {
      f.push('un hueco en los turnos, un pase confirmado o una deuda del oficial');
    }
    var matCerco = E.maturationReason && E.maturationReason(s, 'cerco');
    if (matCerco) f.push(matCerco);
    return f;
  }
  function escenaExiste(id) {
    return !!(E.ORIGINS.laboratorio && E.ORIGINS.laboratorio.scenes[id]);
  }
  // Salida común materializada por content-ampliacion si ya está cargada;
  // si aún no existe, cierre narrado equivalente con sus matices. Al
  // amanecer (día 7) el motor solo deja pasar amanecer_final, sintesis,
  // final_cura y final, así que ahí el cierre es narrado; en preparación
  // (día 5) sí se entra en la escena común.
  function salidaComun(s, id, escena, label, ending) {
    if (escenaExiste(escena)) return { id: id, label: label, cost: 0, goto: escena, effects: [] };
    return { id: id, label: label, cost: 0, goto: 'final', effects: [['finish', ending]] };
  }
  function dia(s, arr) { return arr[Math.min(s.day, arr.length - 1)]; }
  // Máximo 5 opciones, garantizando salidas y priorizando las decisiones
  // de historia sobre el botín genérico cuando la escena viene llena.
  var PRIORIDAD = ['sintetizar', 'preparar_laboratorio', 'reparar_generador_lab',
    'convencer_lucia_alternativa', 'lucia_reconstruye_cuaderno', 'elena_reconstruye_cuaderno',
    'hablar_plan_lucia', 'bajar_con_lucia', 'elena_hospital', 'elena_poligono', 'preguntar_andres',
    'taquilla_elena', 'buscar_cuaderno_lavanderia', 'forzar_taquilla', 'almacen_llave',
    'negociar_bruno_llave', 'forzar_almacen', 'coger_muestra', 'lucia_prepara_reactivos',
    'pedir_lucia_planta', 'pedir_sara_planta', 'pedir_sara_nombre', 'curar_elena', 'curar_lucia',
    'elena_reconstruye_cuaderno', 'lucia_reconstruye_cuaderno', 'lucia_identifica',
    'sintetizar_bloqueado', 'almacen_bloqueado', 'laboratorio_bloqueado', 'taquilla_bloqueada',
    'buscar_gorra_roja', 'buscar_elena_hospital', 'negociar_cerco', 'confirmar_pase',
    'observar_cerco', 'avisar_lucia', 'sara', 'bruno', 'ayudar_bar', 'mesa_comun'];
  function cap5(o) {
    if (o.length <= 5) return o;
    var nonExit = o.filter(function (x) { return !x.move; });
    var exit = o.filter(function (x) { return x.move; });
    nonExit = nonExit.map(function (x, i) {
      var p = PRIORIDAD.indexOf(x.id);
      return { x: x, i: i, p: p < 0 ? PRIORIDAD.length : p };
    }).sort(function (a, b) { return a.p - b.p || a.i - b.i; })
      .map(function (y) { return y.x; });
    var out = nonExit.slice(0, exit.length >= 3 ? 2 : exit.length === 2 ? 3 : exit.length ? 4 : 5);
    return out.concat(exit.slice(0, 5 - out.length));
  }

  var NPCS = {
    lucia: { name: 'Lucía, la farmacéutica', trust0: 45, look: 'Lleva gafas, la bata siempre abrochada hasta arriba y el pelo recogido con manos que tiemblan solo cuando nadie mira.', fear: 'Teme que alguien descubra lo que esconde tras la puerta de atrás de la farmacia.', secret: 'Su marido volvió infectado de la planta y ella lo mantiene encerrado, atado y con la esperanza puesta en que alguien, en alguna parte, sepa cómo deshacer esto.' },
    andres: { name: 'Andrés, marido de Lucía', trust0: 40, look: 'Aún lleva puesta la gorra de la planta y una barba de tres días sobre una piel que ya no parece suya.', fear: 'Ya no teme a nada que pueda nombrarse con palabras de persona.', secret: 'Trabajaba en la planta y vio el escape desde dentro, demasiado cerca para contarlo entero.' },
    elena: { name: 'Elena, técnica de la planta', trust0: 35, look: 'Su gorra roja se reconoce desde el otro extremo de la calle; lleva las uñas mordidas y una chaqueta de la planta con el logotipo arrancado.', fear: 'Teme que la empresa la convierta en la culpable oficial del escape para tapar a los de arriba.', secret: 'Sacó unos datos antes de que cerraran la planta, sabiendo que eso podía costarle el trabajo o algo peor.' },
    tomas: { name: 'Tomás, tu vecino', trust0: 50, look: 'Viste un chaleco lleno de bolsillos etiquetados y lleva una linterna en la frente incluso a pleno día.', fear: 'Teme que le pase algo a su mujer y quedarse solo en una casa preparada para dos.', secret: 'Guarda comida para un mes, apuntada semana a semana en una libreta que no enseña a nadie.' },
    marta: { name: 'Marta, la del bar', trust0: 55, look: 'Lleva el moño apretado, el delantal siempre puesto y una voz de sargento capaz de callar una barra entera.', fear: 'Teme quedarse sola en el bar cuando todos los demás hayan encontrado un sitio al que huir.', secret: 'Esconde en el almacén a su hermano, que desertó antes de que el cerco se cerrara del todo.' },
    sara: { name: 'Sara, periodista', trust0: 40, look: 'Siempre lleva la grabadora en una mano y la libreta en la otra, con ojeras de guardia nocturna.', fear: 'Teme que le quiten la historia antes de poder contarla y que la ciudad muera sin testigos.', secret: 'Tiene una fuente dentro de la planta que dejó de contestar la noche del escape.' },
    bruno: { name: 'Bruno, guardia de seguridad', trust0: 30, look: 'El uniforme le queda arrugado de dormir vestido y no suelta la porra ni para fumar.', fear: 'Teme perder el trabajo, aunque el trabajo ya sea vigilar una puerta que nadie debería cruzar.', secret: 'Vio salir las furgonetas de noche y nadie le firmó el parte, lo que en su oficio equivale a una confesión.' },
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
    reloj: { name: 'Reloj de pulsera', desc: 'Su segundero marca un tiempo que la ciudad ya no respeta, pero saber la hora exacta convierte la huida en un plan y deja de ser una adivinanza.' },
    linterna: { name: 'Linterna', desc: 'Su haz corta la oscuridad y te deja ver las aceras, aunque también anuncia a cualquier muerto hambriento dónde estás; aun así, es mejor que caminar a ciegas entre gemidos.' },
    comida: { name: 'Comida enlatada', desc: 'Una lata que calma el estómago y, un poco, la cabeza, porque quien ha comido piensa mejor; además, en una ciudad cercada, la comida abre puertas que las palabras ya no abren.' },
    antibioticos: { name: 'Antibióticos', desc: 'Sirven para las heridas y las infecciones de siempre, las que duelen y supuran sin convertir a nadie en otra cosa; contra el contagio de la planta, en cambio, apenas son una esperanza con prospecto.' },
    sarten: { name: 'Sartén de hierro', desc: 'Es de hierro macizo y en la mano pesa como una promesa de las que se cumplen a golpes; cuando acierta en un cráneo, suena a campana pequeña y definitiva.' },
    pistola: { name: 'Pistola', desc: 'Es pequeña, fría y terriblemente ruidosa, porque cada tiro lo oye el barrio entero y la horda entera aprende en qué calle estás.' },
    balas: { name: 'Balas', desc: 'Son frías, pesadas y demasiado pocas para lo que viene; sin ellas, la pistola no es más que un pisapapeles con gatillo.' },
    tablones: { name: 'Tablones y clavos', desc: 'Con estos tablones y un puñado de clavos puedes barricar una puerta y dormir sin escuchar cada arañazo de la escalera, aunque cada tabla que clavas en una puerta es una tabla que ya no tendrás para la siguiente.' },
    muestra: { name: 'Muestra del patógeno', desc: 'Es un vial frío al tacto, con una etiqueta azul escrita a mano y un líquido que no se mueve como debería moverse un líquido normal; quien lo guardó lo hizo con mucho cuidado y con mucho miedo.' },
    cuaderno: { name: 'Cuaderno de Elena', desc: 'Sus páginas guardan datos, horas y nombres escritos con una letra que tiembla cada vez más hacia el final; sin alguien que sepa leerlo en orden, es solo un cuaderno que da miedo.' },
    reactivos: { name: 'Reactivos', desc: 'Son frascos etiquetados que tintinean en la mochila y huelen a farmacia cerrada; sin un plan y unas manos que sepan, solo son cristal y peligro.' },
    llave: { name: 'Llave de la planta', desc: 'Esta llave abre una puerta lateral de la planta y pesa en el bolsillo más de lo que debería pesar un trozo de metal, como si supiera lo que guarda al otro lado.' },
    radio: { name: 'Radio a pilas', desc: 'Entre interferencias y locuciones grabadas, la radio deja escapar rumores, nombres de calles y, de vez en cuando, una verdad a medias que vale más que el silencio.' },
    vendas: { name: 'Vendas', desc: 'Son tiras limpias y ásperas que sirven para cerrar una herida antes de que el olor de la sangre llame a lo que ronda por las calles.' },
  };

  var SCENES = {};

  // ================= INICIO / DÍA 0 =================
  SCENES.inicio = {
    title: 'Día 0 — Tu cocina', place: 'casa',
    art: { priority: 'estancia', actors: [], ono: '¡BZZZT!', bubble: '…repetimos: eviten la zona del polígono…' },
    text: 'La radio de la cocina escupe entre interferencias una locución que se corta a mitad de frase: «…un incidente contenido en la planta. No hay riesgo para la población. Repetimos: eviten…». Fuera, tras el cristal empañado, una furgoneta sin rotular pasa despacio por segunda vez esta mañana y nadie dentro mira hacia las casas. El café se te enfría entre las manos. En el grupo del barrio alguien escribe: «¿Habéis oído lo de anoche?». Nadie contesta durante un minuto entero. Luego, tres personas escriben a la vez, y ninguna dice lo mismo.',
    options: [
      { id: 'escuchar', label: 'Escuchar la radio hasta que digan algo de verdad', cost: 1, goto: 'calle',
        effects: [['clue', 'La locución oficial sobre la planta se cortaba a mitad de frase, como si alguien hubiera apagado el micrófono.'], ['item', 'radio'], ['place', 'calle'],
          ['log', 'info', 'La locución vuelve a empezar, palabra por palabra, con la misma tos grabada al fondo; a la segunda vez ya ni siquiera fingen que alguien esté hablando en directo. Con la radio en la mochila y el café frío en la mesa, sales a la calle a verlo con tus propios ojos.']] },
      { id: 'ventana', label: 'Mirar por la ventana: contar furgonetas', cost: 1, goto: 'calle',
        effects: [['clue', 'Varias furgonetas sin rotular recorrían el barrio camino del polígono.'], ['place', 'calle'],
          ['log', 'info', 'Cuentas tres furgonetas en diez minutos, todas sin rotular y todas mirando hacia el polígono; una de ellas lleva el logotipo tapado con cinta adhesiva, como si alguien hubiera querido borrar su nombre con prisa. Bajas a la calle detrás de la última, sin saber todavía si la sigues o si te está llevando.']] },
      { id: 'preparar', label: 'Preparar la mochila antes de salir', cost: 1, goto: 'casa',
        effects: [['item', 'reloj'], ['item', 'linterna'], ['log', 'info', 'Guardas el reloj, la linterna y una botella de agua con las manías ordenadas de una persona normal, aunque ya sospechas que la normalidad tiene las horas contadas.']] },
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
        'Tu casa todavía huele a café recién hecho y a normalidad doméstica, aunque la radio murmura locuciones que no dicen nada con una convicción ensayada. Por la ventana se ve la calle de siempre, solo que hay una furgoneta sin rotular aparcada exactamente donde nunca aparca nadie.',
        'La casa ya no parece un refugio, sino un sitio donde esperar a que algo decida por ti. Fuera, las sirenas se acercan y se cortan de golpe, y en la madera de la puerta han aparecido unos arañazos que ayer no estaban, o que sí estaban y preferiste no ver.',
        'El cerco militar ha convertido tu casa en una isla de paredes finas, rodeada por un barrio que ya no pone la tele ni baja la basura. En la despensa queda lo que queda, y cada lata que abres suena como una decisión.',
        'La escalera se ha organizado a su manera, con turnos para vigilar el portal, una garrafa de agua compartida en el rellano y notas pegadas en las puertas para saber quién sigue dentro. Tu casa ya no es solo tuya: se sostiene a base de favores, sopa recalentada y puertas que solo se abren cuando la voz de fuera es conocida.',
        'De noche, la casa cruje como si respirara con pulmones de madera vieja, y cada ruido en la escalera se convierte en una pregunta que no quieres responder. Alguien ha dejado de bajar a su turno de guardia y nadie quiere decir en voz alta lo que eso significa. Puedes barricar la puerta, descansar un rato o salir a la calle; en realidad, ya no queda mucho más donde elegir.',
        'Hoy toca preparar la casa como quien prepara una mochila grande: agua junto a la puerta, las llaves localizadas, la linterna cargada y una nota sobre la mesa por si alguien entra buscándote. Fuera, el barrio hace lo mismo en voz baja, entre trueques de comida y rumores que nadie se atreve a decir enteros sobre lo que hará el ejército al amanecer.',
        know(s, 'verdad', 2) ? 'Esta es la última jornada completa que pasarás en esta casa, porque mañana al amanecer todo se decidirá fuera de estas paredes. La vivienda todavía guarda la forma de una vida que ya no vuelve, con sus fotos y sus marcas en el marco de la puerta, y lo que hagas hoy decidirá si sales de aquí corriendo, negociando o bajando al sótano del hospital con todo lo reunido.' : 'Esta es la última jornada completa que pasarás en esta casa, porque mañana al amanecer todo se decidirá fuera de estas paredes. La vivienda todavía guarda la forma de una vida que ya no vuelve, con sus fotos y sus marcas en el marco de la puerta, y lo que hagas hoy decidirá si sales de aquí corriendo, negociando o quedándote con los tuyos.',
      ]);
    },
    options: function (s) {
      var o = [];
      var r = registrar(s, 'casa', ['sarten', 'comida', 'vendas'], 'Registrar la cocina y los cajones');
      if (r) o.push(r);
      if (s.day === 5 && !s.flags.casaPreparada) o.push({ id: 'preparar_casa', label: 'Dejar la mochila lista junto a la puerta', cost: 1, goto: 'casa',
        effects: [['flag', 'casaPreparada'], ['item', 'vendas'], ['fear', -6],
          ['log', 'narr', 'La mochila queda junto a la puerta con agua, vendas y la linterna a mano, y una nota breve espera sobre la mesa a quien entre buscándote. Preparar la salida no la hace menos terrible, pero te devuelve algo parecido a un plan.']] });
      if (s.items.includes('radio')) o.push({ id: 'escuchar_radio', label: 'Escuchar la radio: ¿dice algo nuevo?', cost: 1, goto: 'casa',
        effects: [['log', 'narr', dia(s, [
          'La radio repite su frase grabada sobre el incidente contenido y la ausencia de riesgo, con la misma pausa y la misma tos al fondo; a la segunda vuelta ya ni siquiera fingen que haya una persona viva al otro lado del micrófono.',
          'La locución ordena permanecer en casa y lo repite cada vez más deprisa, hasta que al fondo se escucha un gemido largo que no pertenece a ninguna sirena; entonces cortan la emisión a mitad de palabra y queda solo el zumbido.',
          'Un militar lee el comunicado del cerco sanitario con voz de papel: nadie entra y nadie sale, todo sea por vuestra seguridad. Detrás de él, alguien grita una pregunta que la interferencia se traga, y la emisión termina antes de que nadie pueda responderla.',
          'Solo queda en pie una emisora pirata, y es Sara quien lee con la garganta rota los nombres de los refugios que aún reparten comida y de la gente buscada por sus familias; tu barrio aparece en las dos listas, como si la ciudad no supiera aún de qué lado estás.',
          'La emisora pirata de Sara cuenta entre interferencias que el hospital ha perdido una planta y que la gente se ha marchado de los refugios con lo puesto. Después lee los nombres despacio, uno a uno, y el silencio que deja entre nombre y nombre pesa más que cualquier sirena.',
          know(s, 'verdad', 2) ? 'Sara lee en la radio pirata una lista de trueques y necesidades de los refugios, desde frascos de farmacia y vendas hasta alguien que sepa arreglar un generador. «Preparad hoy lo que necesitéis mañana», dice, «porque al amanecer nadie va a tener tiempo de improvisar».' : 'Sara lee en la radio pirata una lista de trueques y necesidades de los refugios, desde vendas y pilas hasta alguien que sepa arreglar un generador. «Preparad hoy lo que necesitéis mañana», dice, «porque al amanecer nadie va a tener tiempo de improvisar».',
          'La radio pirata repite una sola frase con la voz de Sara ya casi sin aire: «Mañana, al amanecer del día 7, se decide todo, así que traed lo que tengáis». Después suena una canción antigua, y por un momento parece increíble que alguien, en alguna parte, haya decidido poner música.',
        ])]] });
      if (s.items.includes('comida')) o.push({ id: 'comer', label: 'Comer algo caliente, como una persona', cost: 1, goto: 'casa',
        effects: [['removeItem', 'comida'], ['tired', -18], ['fear', -8], ['log', 'info', 'Comes despacio, con las manos pegadas al calor de la lata para calentártelas, y durante un rato la cocina vuelve a ser solo una cocina.']] });
      if (s.items.includes('tablones') && !s.flags.casaBarricada) o.push({ id: 'barricar', label: 'Barricar la puerta con tablones', cost: 2, goto: 'casa',
        effects: [['removeItem', 'tablones'], ['flag', 'casaBarricada'], ['noise', 'casa', 2], ['fear', -10],
          ['log', 'mech', 'Clavas los tablones uno a uno hasta que la puerta deja de ser una puerta y se convierte en una pared; dormirás más seguro, aunque el martilleo ha resonado por todo el bloque y puede haber llamado a quien no debía escucharlo.']] });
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
        'La calle finge normalidad con demasiado esfuerzo, como un actor que ha olvidado su papel. Tomás, tu vecino, riega unas plantas que ya están empapadas mientras mira hacia el polígono, y una furgoneta sin rotular dobla la esquina sin poner el intermitente. Al fondo, en la farmacia, Lucía baja la persiana a una hora en la que nunca la baja.',
        'La calle ya no finge nada. Hay una maleta abierta sobre la acera, con la ropa desparramada, un coche con todas las puertas abiertas y, al fondo, una figura que camina arrastrando un pie y se detiene a husmear el aire cada pocos pasos. La gente corre en una dirección y el gemido, bajo y constante, viene exactamente de la otra.',
        'Los contenedores volcados forman barricadas improvisadas entre cristales rotos, un todoterreno militar vigila desde la esquina y el zumbido de un helicóptero que nunca aterriza se mete en los dientes. El ejército ha dibujado un cerco alrededor de la ciudad y vosotros, quieras o no, estáis dentro del dibujo.',
        'La calle se ha llenado de colas silenciosas y de gente que se mueve en grupos pequeños, pegada a las paredes y con las manos cerca de cualquier cosa que sirva de arma. En los portales se reparten turnos de guardia y garrafas de agua, y hasta los desconocidos se saludan con la cabeza, porque convivir también es una forma de barricada.',
        'La calle pertenece ahora a quien la cruza rápido y sin hacer ruido. Tras la caída del hospital, los grupos se han roto en familias que discuten en los portales sobre si quedarse en los refugios o probar suerte en el cerco, y lo que queda en las tiendas se defiende a golpes o se abandona a la horda.',
        'La calle huele a humo, a lejía y a comida recalentada en hornillos de camping. Los vecinos intercambian tablones, pilas y latas en las esquinas, mientras una patrulla militar observa desde la rotonda sin intervenir, contando en silencio cuántos quedáis dentro.',
        'El humo sube en dos direcciones y tiñe la luz de un gris sucio, mientras la horda deriva calle abajo siguiendo el ruido de anoche, arrastrando los pies sobre el asfalto. Hoy, en el día 6, la calle ya no es un lugar al que ir, sino una cuenta atrás con aceras.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 0 && !s.flags.hablasteTomas0) o.push({ id: 'tomas0', label: 'Preguntarle a Tomás qué ha oído', cost: 1, goto: 'calle',
        effects: [['met', 'tomas'], ['flag', 'hablasteTomas0'], ['know', 'verdad', 1], ['clue', 'El marido de Lucía, técnico de la planta, no volvió a casa la noche del escape.'],
          ['log', 'narr', 'Tomás baja la voz y mira hacia la farmacia antes de hablar: «El marido de Lucía trabaja en la planta y anoche no volvió a casa. Hoy hay militares de paisano en el polígono, de esos discretos que nunca salen en la tele».']] });
      if (s.day >= 1 && s.places.calle.noise >= 4 && !s.flags.emboscadaCalle) o.push(combatOpt('emboscada', 'Cruzar entre los coches (algo se mueve ahí)', 1, {
        enemy: 'Un zombi entre los coches', pulses: 7, noisePlace: 'calle', noise: 2,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: 'calle', partialGoto: 'calle', loseGoto: 'casa',
        winEffects: [['flag', 'emboscadaCalle'], ['fear', -4]],
        partialEffects: [['flag', 'emboscadaCalle'], ['fear', 8]],
        loseEffects: [['flag', 'emboscadaCalle'], ['health', -16, 'La mano muerta te alcanzó entre los coches y te arañó la piel antes de que pudieras soltarte.'], ['fear', 14], ['place', 'casa']],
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
        bubble: s.day === 0 && !s.flags.avisasteLucia ? '¿Tú también con lo de las furgonetas?'
        : s.day === 0 ? (s.npcs.lucia.trust >= 60 ? 'No abro la puerta de atrás. Ni por ti.' : 'Series, cariño. Estás viendo series.')
        : 'No te acerques a la puerta de atrás.' };
    },
    text: function (s) {
      if (!s.npcs.lucia.alive) return 'La farmacia está abierta de par en par y vacía de una forma que duele mirar. La persiana cuelga arrancada de un lado, el suelo cruje bajo cristales y cajas pisoteadas, y detrás del mostrador la bata de Lucía sigue doblada con cuidado, como si fuera a volver a ponérsela. Nadie va a volver.';
      return dia(s, [
        'La farmacia huele a alcohol sanitario y a local cerrado demasiado tiempo. Lucía ha bajado la persiana hasta la cintura y habla por el hueco con la bata abrochada hasta arriba, como una armadura blanca. «Mi marido volvió anoche de la planta con fiebre y está durmiendo atrás», dice. «No entres, por favor, y sobre todo no hagas ruido». Detrás de ella, entre las estanterías en penumbra, algo se mueve con la lentitud torpe de quien ya no sabe escuchar.',
        'Lucía te mira a través del cristal con los ojos hinchados de quien no ha dormido en toda la noche. La persiana sigue a medio bajar y una silla atranca la puerta de atrás, con las patas encajadas bajo el pomo. «Sigue durmiendo», dice demasiado rápido, antes incluso de que preguntes. Sobre el mostrador hay una caja de antibióticos y, en la calle, una sirena se corta a mitad de su aullido.',
        'La farmacia se ha convertido en un puesto de socorro sin permiso, con vendas y bolsas de suero sobre el mostrador y gente sentada en el suelo entre las estanterías. Lucía manda con voz baja y manos firmes, repartiendo lo poco que queda. Al fondo, la puerta de atrás sigue atrancada y de vez en cuando se escucha un golpe sordo. La gente sentada en el suelo finge no oírlo, cada uno a su manera.',
        'La farmacia funciona ya como una pequeña cocina de refugio, con turnos para calentar agua, una libreta de raciones junto a la caja y vecinos que duermen entre las estanterías. Lucía reparte lo poco que hay y apunta cada nombre con letra clara, como si escribirlo pudiera hacerlo justo, y de vez en cuando mira la puerta de atrás y se obliga a seguir trabajando.',
        'Quedan las estanterías medio vacías y Lucía detrás del mostrador, porque todo lo demás se lo ha llevado la ciudad a mordiscos. Desde que el hospital se rompió, la gente llega con heridas peores y con menos paciencia, y ella sigue repartiendo y apuntando nombres, aunque la libreta ya tiene páginas que nadie quiere releer.',
        know(s, 'verdad', 2)
          ? 'Lucía ha puesto sobre el mostrador la libreta de nombres y una lista escrita a mano con lo que haría falta si hubiera que intentarlo sin la técnica de la gorra roja, y la mira como quien mira una puerta que no quiere abrir. «Hoy se prepara todo», dice, ajustándose las gafas. «Pero los frascos no salen de aquí sin un plan, sin el cuaderno y sin que alguien se quede a mi lado cuando llegue el momento».'
          : 'Lucía ha puesto sobre el mostrador la libreta de nombres, las vendas que le quedan y una lista de trueques escrita a mano con letra clara. «Hoy se prepara todo», dice, ajustándose las gafas. «Comida, agua y quién duerme dónde, que mañana ya no habrá tiempo de improvisar».',
        know(s, 'verdad', 2)
          ? 'Lucía ha preparado una mochila pequeña, la libreta de nombres y la foto de Andrés, y lo ha dejado todo junto a la puerta como quien ensaya una despedida. «Mañana al amanecer tengo que haber decidido si me voy o si me quedo a terminar esto», dice, mirándote a los ojos. «Y depende de lo que traigas tú, porque sola no pienso bajar a ese sótano».'
          : 'Lucía ha preparado una mochila pequeña, la libreta de nombres y la foto de Andrés, y lo ha dejado todo junto a la puerta como quien ensaya una despedida. «Mañana al amanecer cada uno buscará su salida como pueda», dice, mirándote a los ojos. «Yo todavía no sé cuál es la mía».',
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
            successEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['know', 'verdad', 1], ['trust', 'lucia', 20], ['stat', 'ayudaste', 'Lucía'],
              ['log', 'narr', 'Cuando le cuentas lo de las furgonetas sin rotular y la locución que se cortaba a mitad de frase, Lucía se ríe por inercia y la risa se le muere a mitad de camino. «Andrés me dijo que, si pasaba algo en la planta, no abriera nunca la puerta de atrás», confiesa, mirando hacia la trastienda. «Pensé que era una de esas bromas macabras que hacen allí dentro».']],
            failEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', -5],
              ['log', 'narr', '—Estás viendo demasiadas series, cariño —dice Lucía cuando le hablas de las furgonetas, y baja la persiana un palmo más, aunque no llega a cerrarla del todo: por la rendija sigue mirando la calle, por si pasa otra.']] } });
        if (!s.items.includes('antibioticos') && !s.flags.antibioticosDados) o.push({ id: 'pedir_antibioticos', label: 'Pedirle antibióticos y contarle la verdad', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (antibióticos)', npc: 'lucia', base: 40, threshold: 60,
            bonuses: [{ flag: 'avisasteLucia', value: 20, label: 'la avisaste ayer' }, { tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'medicina', value: 10, label: 'sabes de qué hablas' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['item', 'antibioticos'], ['flag', 'antibioticosDados'], ['flag', 'luciaPista1'], ['know', 'verdad', 1], ['know', 'elena', 1], ['trust', 'lucia', 8],
              ['log', 'narr', 'Lucía te entrega la caja de antibióticos y baja la voz hasta convertirla en un hilo: «Andrés decía que una compañera suya, una de gorra roja, discutió con los de arriba la noche en que todo se rompió. No me dijo su nombre, o no quise escucharlo».']],
            failEffects: [['trust', 'lucia', -4], ['log', 'narr', '—No puedo darte nada, ¿entiendes? Si se despierta… —dice Lucía, y te pide que te vayas justo cuando la puerta de atrás deja escapar un ruido pequeño, húmedo y horrible.']] } });
        // Los frascos de Lucía no salen gratis ni sin plan: hacen falta el
        // descubrimiento, el cuaderno o el plan alternativo, y un coste.
        if (s.day >= 4 && know(s, 'verdad', 2) && !s.items.includes('reactivos') && !s.flags.luciaReactivosPreparados) {
          var planLucia = (s.items.includes('cuaderno') && !s.flags.cuadernoDanado) || s.flags.planLuciaConocido || know(s, 'verdad', 3);
          if (!planLucia) o.push({ id: 'lucia_reactivos_bloqueado', label: 'Pedirle a Lucía los frascos de la trastienda', cost: 1, goto: 'farmacia',
            requiresKnowledge: { verdad: 2 },
            blocked: 'Lucía sabe para qué podrían servir, pero sin el cuaderno ni un plan claro no piensa entregarlos para que se pierdan en una mochila.',
            effects: [] });
          else o.push({ id: 'lucia_prepara_reactivos', label: s.items.includes('comida')
              ? 'Dejarle comida y preparar con Lucía los frascos del plan'
              : 'Prometerle que no la dejarás sola y preparar los frascos del plan', cost: 2, goto: 'farmacia',
            requiresKnowledge: { verdad: 2 },
            effects: [['flag', 'luciaReactivosPreparados'], ['item', 'reactivos'], ['trust', 'lucia', 12],
              ['prepared', 'reactivosLucia', true]]
              .concat(s.items.includes('comida') ? [['removeItem', 'comida']] : [['stat', 'promesas', 'no dejar sola a Lucía'], ['tired', 6]])
              .concat([['log', 'narr', 'Lucía etiqueta cada frasco con pulso de farmacéutica y te los entrega envueltos para que no tintineen en la mochila. «Con el cuaderno delante podría intentarlo yo», dice. «Pero no me dejes sola con la decisión, ¿vale?».']]) });
        }
        // Segunda conversación con Lucía: confirma el descubrimiento solo si
        // ya hay rumor y pagas el precio de su confianza.
        if (s.day >= 1 && know(s, 'verdad', 1) && !know(s, 'verdad', 2) && !s.flags.andresResuelto) {
          var costeLucia = s.items.includes('comida')
            ? [['removeItem', 'comida']] : [['stat', 'promesas', 'ayudar a Lucía con Andrés'], ['fear', 6]];
          o.push({ id: 'pedir_lucia_planta', label: s.items.includes('comida')
              ? 'Compartir tu comida y pedirle que te cuente lo de Andrés entero'
              : 'Prometerle ayuda con Andrés y pedirle que te lo cuente entero', cost: 1, goto: 'farmacia',
            requiresKnowledge: { verdad: 1 },
            check: { label: 'Persuasión (lo que Andrés le contó a Lucía)', npc: 'lucia', base: 40, threshold: 58,
              bonuses: [{ flag: 'avisasteLucia', value: 14, label: 'la avisaste' },
                { flag: 'luciaPista1', value: 10, label: 'ya te dejó una pista' },
                { tag: 'persuasion', value: 12, label: 'persuasión' }],
              successGoto: 'farmacia', failGoto: 'farmacia',
              successEffects: costeLucia.concat([['know', 'verdad', 2], ['know', 'elena', 1], ['cure', 'verdad'],
                ['flag', 'almacenPista'], ['trust', 'lucia', 12],
                ['log', 'narr', 'Lucía se sienta por fin y te cuenta lo que Andrés alcanzó a decirle entre la fiebre y el miedo: algo escapó de la planta, quedó un vial frío guardado en el almacén lateral y su compañera de la gorra roja se llevó unos papeles que los de arriba querían quemar. No sabe si eso salva a nadie. Lo dice mirando la puerta de atrás, y ya no suena a rumor: suena a lo que ha estado ardiendo en su propia casa.']]),
              failEffects: costeLucia.concat([['trust', 'lucia', -4],
                ['log', 'narr', 'Lucía niega con la cabeza y se abraza a la libreta de nombres como a un escudo. «Todavía no», dice. «Si te lo cuento entero, tendré que aceptarlo entero, y hoy no puedo».']]) } });
        }
        if (know(s, 'verdad', 2) && s.items.includes('cuaderno') && !s.flags.planLuciaConocido) o.push({ id: 'hablar_plan_lucia', label: 'Enseñarle el cuaderno y preguntarle si ella podría intentarlo', cost: 1, goto: 'farmacia',
          requiresKnowledge: { verdad: 2 },
          effects: [['flag', 'planLuciaConocido'], ['trust', 'lucia', 8],
            ['log', 'narr', 'Lucía pasa las páginas con manos de farmacéutica y se detiene en una lista de frascos que reconoce de su propia trastienda. «Esto yo podría intentarlo», dice, y la frase le sale como una confesión. «Con el cuaderno legible, mis frascos y alguien quedándose a mi lado en ese sótano».']] });
        // Identificar lo que llevas encima: un vial sin nombre no es una pieza
        // de ningún plan hasta que alguien que sabe lo reconoce.
        if (know(s, 'verdad', 2) && ((s.items.includes('muestra') && !s.cure.muestra) ||
            (s.items.includes('cuaderno') && !s.cure.cuaderno))) o.push({ id: 'lucia_identifica', label: 'Enseñarle a Lucía lo que llevas en la mochila', cost: 1, goto: 'farmacia',
          requiresKnowledge: { verdad: 2 },
          effects: (s.items.includes('muestra') ? [['cure', 'muestra']] : [])
            .concat(s.items.includes('cuaderno') ? [['cure', 'cuaderno']] : [])
            .concat([['log', 'narr', 'Lucía reconoce la etiqueta azul y la letra apretada del cuaderno, y se le escapa el aire entre los dientes. «Esto es de la planta», dice. «Esto es exactamente lo que Andrés me describió antes de dejar de ser Andrés».']]) });
        if (s.flags.cuadernoDanado && s.items.includes('cuaderno') && !s.flags.cuadernoReconstruidoLucia) o.push({ id: 'lucia_reconstruye_cuaderno', label: 'Reconstruir con Lucía las páginas dañadas del cuaderno', cost: 2, goto: 'farmacia',
          effects: [['flag', 'cuadernoDanado', false], ['flag', 'cuadernoReconstruidoLucia'], ['trust', 'lucia', 10],
            ['stat', 'promesas', 'cuidar a Lucía si lo intenta']]
            .concat(s.items.includes('comida') ? [['removeItem', 'comida']] : [['tired', 8]])
            .concat([['log', 'narr', 'Pasáis la tarde secando páginas y copiando líneas borradas con la paciencia de quien deshace un nudo en la oscuridad. Al final, el cuaderno vuelve a leerse entero, aunque algunas palabras queden ya para siempre a medias.']]) });
        if (s.flags.luciaHerida) o.push({ id: 'curar_lucia', label: 'Curar a Lucía y dejarla descansar', cost: 2, goto: 'farmacia',
          effects: [['flag', 'luciaHerida', false], ['trust', 'lucia', 14]]
            .concat(s.items.includes('antibioticos') ? [['removeItem', 'antibioticos']] : [['tired', 10], ['fear', 6]])
            .concat([['log', 'narr', 'Le limpias las heridas, le das agua a sorbos y la obligas a tumbarse entre las estanterías con la bata doblada bajo la cabeza. Lucía protesta por inercia y se duerme a mitad de frase, como se apaga una luz que llevaba días encendida.']]) });
        if (s.items.includes('comida')) o.push({ id: 'intercambio_lucia', label: 'Ofrecerle comida a cambio de medicinas y refugio', cost: 1, goto: 'farmacia',
          effects: [['removeItem', 'comida'], ['item', 'vendas'], ['trust', 'lucia', 14], ['flag', 'refugioFarmacia'],
            ['log', 'narr', 'Lucía acepta la comida, pero te devuelve la linterna con un gesto firme: «Guárdatela, que la vas a necesitar más que yo». Después mira la lata, sonríe de medio lado y murmura que es un menú degustación del fin del mundo, y se ríe por primera vez en días.']] });
        if (s.day >= 1 && !s.flags.andresResuelto) o.push({ id: 'preguntar_andres', label: 'Preguntarle por su marido, sin rodeos', cost: 1, goto: 'andres_escena',
          effects: [['met', 'lucia']] });
        if (!s.flags.andresResuelto && s.day >= 1) o.push({ id: 'colarse_farmacia', label: 'Colarte por la puerta trasera mientras habla', cost: 2, goto: 'farmacia_trasera',
          effects: [['noise', 'farmacia', 3], ['trust', 'lucia', -25], ['stat', 'robaste', 'la farmacia de Lucía'], ['flag', 'robasteFarmacia']] });
        if (s.flags.andresResuelto && !s.companion && lucia.trust >= 55 && s.day >= 2) o.push({ id: 'lucia_acompana', label: 'Pedirle que venga contigo: la necesitas', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (que Lucía te acompañe)', npc: 'lucia', base: 45, threshold: 62,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'avisasteLucia', value: 12, label: 'la avisaste' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['companion', 'lucia'], ['log', 'narr', 'Lucía se quita la bata, coge su mochila y te mira muy seria: «Vale, voy contigo, pero que conste que si hay que elegir entre tu plan y una persona, yo elijo a la persona».']],
            failEffects: [['log', 'narr', '—Mi sitio está aquí, con la libreta y con la gente que aún viene a pedir ayuda —dice Lucía, y no suena a un no para siempre, sino a un no que solo vale para hoy.']] } });
      } else {
        var r = registrar(s, 'farmacia', (s.flags.planLuciaConocido || know(s, 'verdad', 3)) ? ['antibioticos', 'reactivos', null] : ['antibioticos', 'vendas', null], 'Registrar la farmacia vacía');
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
    text: 'Lucía se echa a llorar sin hacer ruido, con la práctica triste de quien ya ha llorado así muchas veces. «No está durmiendo», dice al fin. «Está atado a una silla y muerde el aire, y a veces dice mi nombre como antes, y a veces solo hace… eso». Detrás de la puerta atrancada, algo tira de una cuerda con paciencia de animal encerrado y deja escapar un gemido que se parece demasiado a una voz. «No me pidas que lo mate», suplica Lucía. «Pídeme cualquier otra cosa».',
    options: function (s) {
      var o = [
        { id: 'ayudar_andres', label: 'Ayudarla a decidir: encerrarlo bien y despedirse', cost: 2, goto: 'farmacia',
          effects: [['flag', 'andresResuelto'], ['trust', 'lucia', 25], ['stat', 'ayudaste', 'Lucía con Andrés'], ['fear', 10],
            ['know', 'verdad', 2], ['know', 'elena', 1], ['cure', 'verdad'], ['flag', 'almacenPista'],
            ['log', 'narr', 'Refuerzas la puerta con las manos temblando mientras Lucía le habla a través de la madera y se despide de él como de la persona que fue, no como de la cosa que araña al otro lado. Después se sienta en el suelo, con la espalda contra la puerta, y ya sin lágrimas te cuenta lo que Andrés alcanzó a decirle de la planta: algo escapó aquella noche, quedó un vial frío guardado en el almacén lateral y una compañera suya, una de gorra roja, se llevó unos papeles antes de que cerraran las puertas.']] },
      ];
      if (E.hasTag(s, 'medicina') && know(s, 'verdad', 1)) o.push({ id: 'sedar_andres', label: 'Sedarlo y guardar un vial de su sangre (enfermera)', cost: 2, goto: 'farmacia',
        requiresKnowledge: { verdad: 1 },
        effects: [['flag', 'andresResuelto'], ['item', 'muestra'], ['cure', 'muestra'], ['know', 'verdad', 2], ['cure', 'verdad'],
          ['trust', 'lucia', 18], ['fear', 8],
          ['log', 'narr', 'Guardas el vial frío y etiquetado con la mano firme de tu oficio, mientras Lucía le sujeta los dedos a Andrés a través de la rendija y le habla como si aún pudiera oírla. Al terminar, Lucía sigue sujetándole los dedos un rato más, aunque ya no haga ninguna falta.']] });
      o.push(combatOpt('entrar_andres', 'Entrar y acabar con ello tú mismo', 1, {
        enemy: 'Andrés, atado y furioso', pulses: 8, noisePlace: 'farmacia', noise: 3,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: 'farmacia', partialGoto: 'farmacia', loseGoto: 'calle',
        winEffects: [['flag', 'andresResuelto'], ['trust', 'lucia', -10], ['fear', 12], ['log', 'narr', 'Cuando sales, Lucía no te da las gracias ni te echa de la farmacia; se queda mirando la puerta abierta con un silencio que consigue ser las dos cosas a la vez.']],
        partialEffects: [['flag', 'andresResuelto'], ['health', -10], ['fear', 14], ['trust', 'lucia', -6]],
        loseEffects: [['health', -18, 'Andrés se soltó de una mano y sus dedos fríos te arañaron el brazo antes de que lograras salir.'], ['fear', 16], ['place', 'calle'],
          ['log', 'danger', 'Sales a la calle con la camisa rota y el corazón golpeándote las costillas, mientras detrás de ti Lucía grita el nombre de Andrés, no el tuyo.']],
      }));
      o.push({ id: 'dejar_andres', label: 'Marcharte y dejarla con su secreto', cost: 1, goto: 'calle',
        effects: [['flag', 'dejasteLucia'], ['know', 'verdad', 1], ['trust', 'lucia', -12], ['place', 'calle'],
          ['log', 'narr', 'La persiana baja entre vosotros con un chirrido metálico y Lucía se queda a solas con su secreto, mientras tú te alejas con la sensación amarga de haber llegado demasiado tarde a todo.']] });
      return o;
    },
  };

  SCENES.farmacia_trasera = {
    title: 'Trastienda de la farmacia', place: 'farmacia',
    art: { priority: 'peligro', actors: ['andres'], ono: '¡CRAC!', bubble: null },
    text: 'La puerta trasera cede con un crujido que en el silencio de la calle suena casi como un disparo. Dentro huele a fiebre, a desinfectante y a carne que ya no debería estar caliente. Coges las medicinas de la estantería con las manos rápidas y, justo entonces, la silla del rincón se arrastra sobre el suelo. Andrés, atado y con la gorra de la planta todavía puesta, abre los ojos y te mira sin verte. Después husmea el aire, y eso es peor.',
    options: [
      combatOpt('pelea_andres', 'Defenderte entre las estanterías', 1, {
        enemy: 'Andrés se suelta', pulses: 8, noisePlace: 'farmacia', noise: 3,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: 'farmacia', partialGoto: 'calle', loseGoto: 'calle',
        winEffects: [['item', 'antibioticos'], ['flag', 'andresResuelto'], ['fear', 10]],
        partialEffects: [['item', 'vendas'], ['health', -8], ['fear', 14], ['place', 'calle']],
        loseEffects: [['health', -20, 'Andrés te alcanzó en la trastienda y su peso muerto te aplastó contra las cajas hasta que conseguiste zafarte.'], ['fear', 18], ['place', 'calle']],
      }),
      { id: 'esconderse_trasera', label: 'Esconderte tras las estanterías y aguantar la respiración', cost: 1, goto: 'farmacia',
        check: { label: 'Sigilo (trastienda)', base: 42, threshold: 56,
          bonuses: [{ tag: 'percepcion', value: 14, label: 'oído fino' }, { tag: 'calma', value: 10, label: 'sangre fría' }],
          successGoto: 'farmacia', failGoto: 'calle',
          successEffects: [['item', 'antibioticos'], ['fear', 10], ['log', 'narr', 'Andrés se lanza contra una estantería y se distrae mordiendo el metal que tintinea, y tú aprovechas ese segundo para salir con las medicinas apretadas contra el pecho y el corazón subido a la garganta.']],
          failEffects: [['health', -12, 'Andrés te encontró entre las estanterías y su mano muerta se cerró sobre tu ropa antes de que pudieras retroceder.'], ['fear', 16], ['place', 'calle']] } },
      { id: 'huir_trasera', label: 'Soltarlo todo y salir corriendo', cost: 1, goto: 'calle',
        effects: [['fear', 12], ['noise', 'farmacia', 2], ['place', 'calle'],
          ['log', 'narr', 'Lucía te ve salir corriendo de la trastienda y no dice ni una palabra; su cara lo dice todo, y luego, con la mano temblando, lo apunta en la libreta junto a tu nombre.']] },
    ],
  };

  SCENES.bar = {
    title: 'Bar de Marta', place: 'bar',
    art: function (s) { return { priority: 'npc', actors: ['marta', 'sara'], ono: '¡CLIN!', bubble: s.day === 0 ? '¿Café o rumores? Hoy hay de los dos.' : 'Aquí se duerme por turnos. Y se calla por turnos.' }; },
    text: function (s) {
      return dia(s, [
        'El bar de Marta huele a café recalentado y a lejía de fregar al amanecer. En la televisión, un tertuliano explica que no pasa nada con una convicción tan sospechosa que nadie se la cree. Sara, la periodista del barrio, toma notas mirando la pantalla como quien interroga a un sospechoso, y Marta te sirve sin preguntar: «¿Café o rumores, cariño? Hoy tengo de los dos, pero los rumores salen más caros».',
        'El bar se ha convertido en un refugio con las normas escritas en la pizarra del menú, bajo el plato del día que ya nadie pide: «1. Nadie entra mordido. 2. El agua se apunta. 3. Si lloras, en la cocina». Marta manda entre las mesas como una sargento con delantal, mientras Sara carga el móvil con un generador que tose en el patio y sigue tomando notas, como si contar la historia pudiera salvar a alguien.',
        'Entre las mesas duerme gente con la ropa puesta y una nevera zumba a ratos, como si también ella tuviera miedo de callarse. Marta reparte sopa caliente y turnos de guardia con la misma cuchara, mientras su hermano, el que oficialmente «está de viaje», duerme escondido en el almacén y no sale nunca a la calle; es un desertor, aunque nadie pronuncia esa palabra en voz alta.',
        'El bar huele a humanidad encerrada, a sopa, a sudor y a ropa que lleva días sin lavarse. Dos grupos discuten a media voz si el ejército vendrá a rescatarlos o a limpiar la ciudad con ellos dentro, hasta que Marta golpea la barra con una cuchara: «Aquí se discute cenando y sin levantar la voz; el que quiera gritar, que salga a la calle, que allí ya gritan otros».',
        know(s, 'elena', 2) ? 'El bar se ha partido en dos mesas que ya no se miran: unos quieren negociar con el ejército entregando lo que saben de la planta, y otros dicen que eso es vender a la técnica de la gorra roja y a la ciudad entera. Marta sirve la sopa en silencio, con la cuchara golpeando la olla como un metrónomo, y su hermano escucha desde el almacén sin atreverse a salir.' : 'El bar se ha partido en dos mesas que ya no se miran: unos quieren negociar con el ejército entregando lo que saben de la planta, y otros dicen que eso es vender a la ciudad entera a cambio de una promesa con uniforme. Marta sirve la sopa en silencio, con la cuchara golpeando la olla como un metrónomo, y su hermano escucha desde el almacén sin atreverse a salir.',         'Marta ha convertido la barra en una mesa de trueque y de planes, con latas, pilas, vendas y tablones ordenados como si fueran la carta del día. «Hoy se prepara todo lo que mañana no se podrá improvisar», anuncia, mientras Sara apunta quién necesita qué y quién puede darlo sin quedarse sin nada.',
        'Marta anuncia que es la última noche de bar abierto y cuelga el cartel de cerrado al revés, para que solo se lea desde dentro. «Mañana, al amanecer del día 7, cada uno buscará su final como pueda», dice sirviendo la sopa, «pero hoy cenamos como personas».',
      ]);
    },
    options: function (s) {
      var o = [];
      if (!s.flags.hablasteSara) o.push({ id: 'sara', label: 'Hablar con Sara, la periodista', cost: 1, goto: 'bar',
        effects: [['met', 'sara'], ['flag', 'hablasteSara'], ['know', 'verdad', 1], ['rumor', 2],
          ['clue', 'Sara tenía una fuente dentro de la planta que dejó de contestar la noche del escape.'],
          ['log', 'narr', s.day === 0 ? 'Sara te enseña el último mensaje de su fuente y baja la voz: «Dejó de contestar anoche, pero antes me mandó una foto de las furgonetas y una sola frase: no abráis la puerta de atrás». Sara vuelve a mirar la foto, como si la frase pudiera cambiar si la lee una vez más.' : 'Sara te enseña su libreta, llena de horas y matrículas de furgonetas escritas con letra apretada. «Si salimos de esta, esto vale una portada», dice, «y si no salimos, al menos valdrá como epitafio con fuentes».']] });
      if (s.flags.hablasteSara && s.npcs.sara.alive && know(s, 'verdad', 1) && !know(s, 'verdad', 2) && s.day >= 2) {
        var costeSara = s.items.includes('comida')
          ? [['removeItem', 'comida']] : [['stat', 'promesas', 'proteger la grabación de Sara'], ['fear', 6]];
        o.push({ id: 'pedir_sara_planta', label: s.items.includes('comida')
            ? 'Compartir tu comida y pedirle a Sara que contraste sus notas contigo'
            : 'Prometerle proteger su grabación y pedirle que contraste sus notas', cost: 1, goto: 'bar',
          requiresKnowledge: { verdad: 1 },
          check: { label: 'Persuasión (notas de Sara)', npc: 'sara', base: 40, threshold: s.items.includes('comida') ? 56 : 62,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' },
              { flag: 'almacenPista', value: 10, label: 'ya oíste lo del almacén' }],
            successGoto: 'bar', failGoto: 'bar',
            successEffects: costeSara.concat([['know', 'verdad', 2], ['know', 'elena', 1], ['cure', 'verdad'],
              ['flag', 'saraConfirmo'], ['trust', 'sara', 12],
              ['log', 'narr', 'Sara contrasta horas, matrículas y el último mensaje de su fuente, y las piezas encajan con un clic que da miedo: algo escapó de la planta, quedó guardado en frío en el almacén lateral y una técnica de gorra roja se llevó unos papeles que otros querían quemar. «El nombre no te lo doy todavía», dice, cerrando la libreta. «Mi fuente sigue siendo mi fuente, incluso ahora».']]),
            failEffects: costeSara.concat([['trust', 'sara', -4],
              ['log', 'narr', 'Sara cierra la libreta con un golpe seco y te mira por encima de las ojeras. «Protejo a mi fuente», dice, «y tú todavía no me has dado una razón para dejar de hacerlo». La libreta sigue cerrada entre los dos, y la sopa se enfría sin que ninguno la toque.']]) } });
      }
      if (s.flags.hablasteSara && s.npcs.sara.alive && know(s, 'verdad', 2) && !know(s, 'elena', 2) && s.day >= 3) {
        var costeSaraNombre = s.items.includes('comida')
          ? [['removeItem', 'comida']] : [['stat', 'promesas', 'contar la historia de Sara si ella no puede'], ['fear', 6]];
        o.push({ id: 'pedir_sara_nombre', label: s.items.includes('comida')
            ? 'Compartir tu comida y pedirle a Sara el nombre de la gorra roja'
            : 'Prometerle contar su historia y pedirle el nombre de la gorra roja', cost: 1, goto: 'bar',
          requiresKnowledge: { verdad: 2 },
          check: { label: 'Persuasión (nombre de la técnica)', npc: 'sara', base: 40, threshold: s.items.includes('comida') ? 56 : 62,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' },
              { flag: 'saraConfirmo', value: 10, label: 'contrastasteis las notas' }],
            successGoto: 'bar', failGoto: 'bar',
            successEffects: costeSaraNombre.concat([['know', 'elena', 2], ['flag', 'taquillaPista'], ['trust', 'sara', 12],
              ['log', 'narr', 'Sara escribe un nombre en una servilleta y te la desliza bajo la taza, sin decirlo en voz alta: la técnica de la gorra roja guardaba sus papeles en una taquilla del hospital. «Si sigue viva, estará cerca de allí», murmura. «Y si no sigue viva, que al menos sus papeles no mueran con ella».']]),
            failEffects: costeSaraNombre.concat([['trust', 'sara', -4],
              ['log', 'narr', 'Sara niega despacio y guarda la servilleta en blanco otra vez. «Un nombre también es una persona», dice. «Vuelve cuando puedas ofrecerme algo más que prisa».']]) } });
      }
      if (s.day === 3 && !s.flags.mesaComun) o.push({ id: 'mesa_comun', label: 'Sentarte a la mesa común y repartir los turnos', cost: 2, goto: 'bar',
        effects: [['flag', 'mesaComun'], ['know', 'refugio', 1], ['trust', 'marta', 10], ['trust', 'sara', 8], ['fear', -8], ['stat', 'ayudaste', 'la mesa común del bar'],
          ['log', 'narr', 'Marta pone una sopa aguada en el centro de la mesa y reparte los turnos de guardia con la cuchara en la mano, como quien dirige una orquesta pequeña y asustada. Sara apunta cada nombre en su libreta y murmura: «Esto también es la historia, aunque no salga en ningún titular».']] });
      var r = registrar(s, 'bar', ['comida', 'comida', null], 'Ayudar a Marta a inventariar la despensa');
      if (r && s.npcs.marta.trust >= 45) o.push(r);
      if (s.day >= 1 && !s.companion && s.npcs.marta.trust >= 55) o.push({ id: 'marta_acompana', label: 'Pedirle a Marta que venga contigo', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (que Marta te acompañe)', npc: 'marta', base: 48, threshold: 62,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'ayudasteBar', value: 12, label: 'ayudaste en el bar' }],
          successGoto: 'bar', failGoto: 'bar',
          successEffects: [['companion', 'marta'], ['log', 'narr', 'Marta se quita el delantal, se lo entrega a su hermano junto con las llaves y te señala con la cuchara: «Vale, voy contigo, pero tú me debes una explicación entera y sin recortes».']],
          failEffects: [['log', 'narr', '—¿Y quién da de cenar a toda esta gente si yo me voy contigo? —pregunta Marta, mirando las mesas llenas—. No, cariño, todavía no.']] } });
      if (s.day >= 1 && !s.flags.ayudasteBar) o.push({ id: 'ayudar_bar', label: 'Ayudar en el refugio: turnos, agua, calma', cost: 2, goto: 'bar',
        effects: [['flag', 'ayudasteBar'], ['know', 'refugio', 1], ['trust', 'marta', 18], ['stat', 'ayudaste', 'el refugio del bar'], ['tired', 8], ['fear', -8],
          ['log', 'narr', 'Pasas un buen rato fregando platos, apuntando raciones de agua y diciéndole «tranquila» a gente que no lo está en absoluto, mientras fuera se oye de vez en cuando un gemido lejano. Marta lo apunta todo en su libreta, también tu ayuda, porque en su bar nadie queda sin registrar.']] });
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
      if (!t.alive) return 'La puerta de Tomás está entreabierta y la casa ha sido saqueada por otros antes de que tú llegaras. Su chaleco de bolsillos cuelga todavía de una silla, y en cada bolsillo guarda algo útil y etiquetado con su letra pequeña; era de esas personas que se preparan para todo, menos para esto.';
      if (s.day >= 4 && !s.flags.tomasResuelto) return 'Desde dentro se escucha una televisión a todo volumen y a Tomás hablando solo, o quizá no tan solo como él querría. «Mi mujer está mala», dice a través de la puerta antes de que puedas preguntar. «Está mala, no quiero visitas y tienes que irte». La televisión tapa otro sonido más bajo y rítmico, un gruñido que no viene de ningún programa.' +
        (s.day >= 6 ? ' Mañana al amanecer el cerco se cerrará del todo, y Tomás lo sabe, porque su nota de la puerta ya no pide visitas: pide una respuesta.' :
          s.day === 5 ? ' Hoy el barrio prepara su final entre trueques y mochilas, y Tomás sigue sin abrir, como si preparar también fuera una forma de despedirse.' : '');
      return dia(s, [
        'La casa de Tomás tiene las persianas a medio bajar y un cartel nuevo pegado en la puerta: «NO SE VENDE NADA. NO SE REGALA NADA. PREGUNTEN EN LA FARMACIA». Tomás abre una rendija con la cadena puesta y la linterna de la frente encendida a pleno día, deslumbrándote. «¿Qué quieres?», pregunta. «Y no me digas que nada, porque ya nadie viene a esta puerta por nada».',
        'Tomás ha reforzado la puerta empujando una estantería contra ella, y solo se escucha el mueble arrastrarse cuando reconoce la voz de quien llama. Dentro huele a sopa y a miedo bien organizado, con todo etiquetado. «Tengo comida para un mes», dice, «y ni un gramo para regalar a desconocidos; tú… tú no eres un desconocido del todo, casi».',
        'La casa de Tomás se ha convertido en una fortaleza pequeña y triste, con las ventanas tapadas y la despensa contada al gramo. Su mujer tose en la habitación del fondo, un sonido húmedo que atraviesa las paredes, y él baja la voz: «Está mala desde ayer, pero mala normal, ¿eh?, mala de las de antes». Lo repite como un conjuro, como si decirlo bastara para que fuera verdad.',
        'Tomás ha empezado a participar en los turnos de la escalera sin salir de casa, dejando sopa en el rellano y apuntando en su libreta quién ha hecho guardia y quién debe un favor. Detrás de él, la puerta del dormitorio está cerrada y el plato que dejó para su mujer sigue intacto junto a la pared. «Está mala, pero mala normal, ¿eh?», dice, sin mirar el plato. «Mala de las de antes».',
        'Tomás habla a través de la puerta sin abrir ni un dedo, con la televisión a todo volumen tapando la casa entera. Su mujer ya no tose, y ese silencio nuevo es mucho peor que la tos de ayer.',
        'Tomás ha preparado el trastero como quien prepara una segunda casa en miniatura, con agua, latas y la linterna buena colgada junto a la puerta. «Hoy se deja todo listo», dice a través de la rendija, «porque cuando llegue el amanecer del día 7 no pienso ponerme a buscar llaves».',
        'La puerta de Tomás está cerrada con tres cerraduras y una nota pegada con cinta a la altura de los ojos: «Si eres tú, llama dos veces; si no eres tú, ya sabes lo que tienes que hacer». Debajo, con letra más pequeña, ha añadido: «Mañana se decide».',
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
          successEffects: [['met', 'tomas'], ['trust', 'tomas', 8], ['log', 'narr', 'Tomás quita la cadena despacio, eslabón a eslabón, como quien desarma algo peligroso. «Entra», dice, «y no toques nada sin preguntar antes, que te conozco».']],
          failEffects: [['met', 'tomas'], ['trust', 'tomas', -4], ['log', 'narr', '—Hoy no te abro —dice Tomás desde la rendija—. Vuelve cuando el mundo vuelva a ser normal. Y la rendija se cierra con un clic seco.']] } });
      if (s.items.includes('comida') || s.items.includes('antibioticos')) o.push({ id: 'negociar_tomas', label: 'Negociar un intercambio a través de la puerta', cost: 1, goto: 'casa_tomas',
        effects: [['trust', 'tomas', 12], ['item', 'tablones'], ['flag', 'negociasteTomas'],
          ['removeItem', s.items.includes('comida') ? 'comida' : 'antibioticos'],
          ['log', 'narr', 'Tomás negocia a través de la puerta como un notario del apocalipsis, con papel, cantidades exactas y testigos imaginarios que él mismo se inventa. Al final te llevas los tablones y también su respeto, que en este barrio cercado vale bastante más que la madera.']] });
      if (s.day >= 4 && !s.flags.tomasResuelto) o.push({ id: 'tomas_mujer', label: 'Decirle la verdad sobre su mujer, con cuidado', cost: 1, goto: 'tomas_crisis',
        effects: [['met', 'tomas']] });
      o.push({ id: 'forzar_tomas', label: 'Forzar la puerta (es tu vecino, pero hay prisa)', cost: 2, goto: 'tomas_interior',
        effects: [['noise', 'casa_tomas', 4], ['trust', 'tomas', -35], ['stat', 'robaste', 'la casa de Tomás'], ['flag', 'forzasteTomas'], ['fear', 6],
          ['log', 'danger', 'La cerradura cede con un crujido que ha debido de oír el barrio entero, y Tomás te recibe con una silla en alto que no baja ni un centímetro. «Sal de mi casa ahora mismo», dice, con la linterna de la frente temblándole sobre los ojos.']] });
      o = o.concat(exits([['calle', 'la calle']]));
      return cap5(o);
    },
  };
  SCENES.tomas_interior = {
    title: 'Dentro de casa de Tomás', place: 'casa_tomas',
    art: { priority: 'npc', actors: ['tomas'], ono: null, bubble: 'Siéntate. Y las manos donde las vea, ja.' },
    text: function (s) {
      if (s.flags.forzasteTomas) return 'Tomás no baja la silla ni cuando cierras la puerta a tu espalda. En la habitación del fondo, su mujer pregunta quién ha venido con una voz arrastrada que ya no es del todo suya. «Has entrado en mi casa a la fuerza», dice Tomás, «así que dime qué vale tanto la pena o sal antes de que me arrepienta de no haberte pegado».';
      return 'Dentro huele a sopa caliente y a un orden casi militar. Tomás tiene la despensa etiquetada por semanas y una libreta de deudas y favores donde tu nombre ya aparece escrito, por si acaso. Te sienta lejos de los cajones, con cariño y con intención, y cruza los brazos: «Habla, y no mires tanto la despensa, que de tanto mirarla se gasta».';
    },
    options: function (s) {
      var o = [];
      o.push({ id: 'pedir_tomas', label: 'Pedirle comida y tablones, de frente', cost: 1, goto: 'tomas_interior',
        if: function (st) { return !st.flags.pedisteTomas; },
        check: { label: 'Persuasión (pedir a Tomás)', npc: 'tomas', base: 40, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'negociasteTomas', value: 12, label: 'ya negociasteis' }],
          successGoto: 'tomas_interior', failGoto: 'tomas_interior',
          successEffects: [['flag', 'pedisteTomas'], ['item', 'comida'], ['item', 'tablones'], ['trust', 'tomas', 6],
            ['log', 'narr', 'Tomás apunta en la libreta lo que te entrega, comida y tablones, y después de pensarlo un momento tacha la palabra «deuda» y escribe encima, con letra clara, la palabra «vecino».']],
          failEffects: [['flag', 'pedisteTomas'], ['log', 'narr', 'Tomás niega con la cabeza y se toca los bolsillos del chaleco como quien comprueba un escudo: «Tengo para un mes si no comparto con nadie, y si comparto tendré para una semana y seremos dos bocas; haz tú las cuentas».']] } });
      o.push({ id: 'registrar_delante_tomas', label: 'Registrar sus cajones mientras te mira', cost: 1, goto: 'casa_tomas',
        effects: [['trust', 'tomas', -40], ['stat', 'robaste', 'delante de Tomás'], ['flag', 'registrasteDelante'], ['item', 'comida'],
          ['log', 'danger', 'Tomás te deja coger una lata, solo una, mirándote las manos todo el tiempo, y después te echa de su casa con una educación fría que duele más que un grito. «Ya no eres una visita», dice al cerrar. «Ahora eres de los otros».']] });
      if (s.day >= 2 && !s.companion && s.npcs.tomas.trust >= 60 && !s.flags.forzasteTomas) o.push({ id: 'tomas_acompana', label: 'Pedirle que venga contigo', cost: 1, goto: 'tomas_interior',
        check: { label: 'Persuasión (que Tomás te acompañe)', npc: 'tomas', base: 44, threshold: 62,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }],
          successGoto: 'tomas_interior', failGoto: 'tomas_interior',
          successEffects: [['companion', 'tomas'], ['log', 'narr', 'Tomás se pone el chaleco de bolsillos como quien se viste una armadura y comprueba cada cremallera antes de salir. «Mi mujer se queda con la vecina», dice, «y si me pasa algo ahí fuera, le dices que lo intenté hasta el final».']],
          failEffects: [['log', 'narr', '—Mi sitio es esta puerta, cuidando de los míos —dice Tomás, y acaricia la madera atrancada como quien acaricia a un perro viejo.']] } });
      o.push({ id: 'salir_tomas', label: 'Despedirte y salir a la calle', cost: 1, goto: 'calle', effects: [['place', 'calle']] });
      return cap5(o);
    },
  };
  SCENES.tomas_crisis = {
    title: 'La mujer de Tomás', place: 'casa_tomas',
    art: { priority: 'peligro', actors: ['tomas'], ono: '¡GRRR!', bubble: '¡Está mala, solo mala!' },
    text: 'Ni siquiera la televisión a todo volumen consigue tapar lo que se escucha detrás de la puerta del dormitorio: un gruñido rítmico y animal, acompañado por arañazos lentos sobre la madera. Tomás llora sin soltar la manilla, como si soltarla fuera rendirse. «Ayer todavía me dijo mi nombre», susurra, «pero hoy ha intentado morder la puerta». Te mira como se mira a un juez que puede condenar o salvar: «Dime que hay una cura, por favor, dímelo aunque sea mentira».',
    options: [
      { id: 'prometer_cura', label: 'Prometerle que buscarás la cura (y que sea verdad)', cost: 1, goto: 'casa_tomas',
        effects: [['flag', 'tomasResuelto'], ['flag', 'prometisteCura'], ['trust', 'tomas', 20],
          ['stat', 'promesas', 'buscar una salida para la mujer de Tomás'], ['know', 'verdad', 1], ['know', 'elena', 1],
          ['log', 'narr', 'Tomás se seca la cara con la manga y te entrega su linterna buena, porque es lo único que puede darte sin abrir la puerta del dormitorio. «Andrés hablaba de una compañera de gorra roja que discutió con los jefes la noche en que todo se rompió», dice. «Si alguien sabe qué pasó en la planta, es ella, así que encuéntrala, por lo que más quieras».']] },
      { id: 'ayudar_tomas_mujer', label: 'Ayudarle a encerrarla bien y a despedirse', cost: 2, goto: 'casa_tomas',
        effects: [['flag', 'tomasResuelto'], ['trust', 'tomas', 25], ['stat', 'ayudaste', 'Tomás con su mujer'], ['fear', 10], ['item', 'tablones'],
          ['log', 'narr', 'Claváis la puerta del dormitorio entre los dos, golpe a golpe y sin decir palabra, mientras al otro lado el gruñido se acelera con el ruido; es como construir un ataúd y una promesa al mismo tiempo.']] },
      { id: 'dejar_tomas', label: 'Irte. No es tu familia, no es tu problema', cost: 1, goto: 'calle',
        effects: [['flag', 'tomasResuelto'], ['flag', 'dejasteTomas'], ['trust', 'tomas', -20], ['place', 'calle'], ['fear', 6],
          ['log', 'narr', 'Te alejas por la calle con la televisión de Tomás sonando todavía a tu espalda, y bajo ese ruido, inconfundible, sigue escuchándose el gruñido de su mujer encerrada.']] },
    ],
  };

  SCENES.poligono = {
    title: 'Polígono y planta', place: 'poligono',
    art: function (s) {
      var elenaAqui = elenaDisponible(s) && !s.flags.hablasteElena;
      return { priority: s.day >= 2 ? 'peligro' : 'descubrimiento',
        actors: elenaAqui ? ['bruno', 'elena'] : s.day >= 2 ? ['zombi'] : ['bruno'],
        ono: s.day === 0 ? '¡ALTO!' : '¡GRRR!',
        bubble: s.day === 0 ? 'Circulen. No hay nada que ver.' : null };
    },
    text: function (s) {
      var base = dia(s, [
        'El polígono huele a gasoil, a asfalto caliente y a un desinfectante tan fuerte que pica en la garganta. Las furgonetas sin rotular entran y salen por una puerta lateral sin detenerse nunca del todo, mientras Bruno, el guardia, fuma mirando hacia otro lado con disciplina profesional. Nadie grita, nadie explica nada, y ese silencio ordenado es la señal más clara de que algo se ha roto dentro.',
        'La planta mantiene todas las luces encendidas, aunque ya no quede nadie dentro que pueda apagarlas. La valla está cortada por un sitio y remendada con alambre por otro, y Bruno ya no fuma: vigila con la porra en la mano y la cara de quien no ha dormido en dos noches. «Anoche salieron tres furgonetas y ninguna volvió», dice. «Yo ya he hecho las cuentas y no me salen».',
        'El ejército ha levantado un control en la rotonda y la planta ha quedado dentro del cordón, como todo lo demás que importa. Tras la valla se mueven siluetas con bata blanca, lentas y sin rumbo, arrastrando los pies entre naves que ya nadie cierra por la noche.',
        'El polígono se ha convertido en una frontera dentro de la frontera, con vecinos que vigilan la valla por turnos y militares que fingen no verlos. Bruno reparte café de un termo entre quien haga guardia y dice, sin mirar la planta: «Aquí dentro ya solo convivimos nosotros, ellos y lo que sea que dejaran encerrado».',
        'La planta se ha convertido en un mausoleo con aire acondicionado, zumbando en mitad del polígono vacío. El almacén lateral sigue cerrado y frío por dentro, con una luz azul que se escapa por la rendija de la puerta como una respiración contenida.',
        'Una patrulla militar ha empezado a cargar cajas en un camión junto a la planta, mientras los vecinos miran desde la valla y discuten si están evacuando pruebas o borrándolas. Bruno se acerca a la alambrada y susurra: «Hoy preparan su salida; si vas a necesitar algo de ahí dentro, no esperes a la cuenta atrás».',
        'Una columna de humo negro se levanta sobre la planta, porque alguien está quemando papeles o porque el edificio ha empezado a arder por dentro. El almacén lateral sigue en pie entre el olor a plástico quemado, frío y cerrado, a una sola puerta de distancia.',
      ]);
      if (elenaDisponible(s) && !s.flags.hablasteElena) {
        base += ' Junto a la valla, una mujer con gorra roja discute con un militar de paisano sin levantar la voz, con la rabia fría de quien ya ha gritado todo lo que tenía que gritar en otra parte.';
      } else if (know(s, 'verdad', 2) && s.npcs.elena.alive && !s.npcs.elena.met && s.day < elenaDesde(s)) {
        base += ' Buscas una gorra roja entre las batas y los uniformes, pero todavía no hay ninguna: quien sea que se llevó los papeles aún no ha vuelto por aquí, y la espera también forma parte del plan.';
      } else if (know(s, 'verdad', 1) && !know(s, 'verdad', 2)) {
        base += ' El almacén lateral zumba tras su puerta cerrada, y ahora que has oído el rumor no puedes dejar de mirarlo, aunque todavía no sepas qué buscarías ahí dentro ni cómo abrirlo sin llamar a media planta.';
      }
      return base;
    },
    options: function (s) {
      var o = [];
      if (elenaDisponible(s) && !s.flags.hablasteElena) o.push({ id: 'elena_poligono', label: 'Acercarte a la mujer de la gorra roja', cost: 1, goto: 'elena_escena',
        requiresKnowledge: { verdad: 2 }, effects: [['met', 'elena']] });
      else if (know(s, 'verdad', 2) && s.npcs.elena.alive && !s.npcs.elena.met && s.day < elenaDesde(s)) o.push({ id: 'buscar_gorra_roja', label: 'Buscar a la técnica de la gorra roja', cost: 1, goto: 'poligono',
        requiresKnowledge: { verdad: 2 },
        blocked: 'Todavía no ha aparecido por la planta ni por el hospital, y nadie sabe decirte si está escondida, retenida o simplemente tardando en volver.',
        effects: [] });
      if (!s.flags.hablasteBruno) o.push({ id: 'bruno', label: 'Hablar con Bruno, el guardia', cost: 1, goto: 'poligono',
        effects: [['met', 'bruno'], ['flag', 'hablasteBruno'], ['know', 'verdad', 1], ['rumor', 0],
          ['clue', 'Bruno vio salir tres furgonetas de la planta la noche del escape y nadie le firmó el parte.'],
          ['log', 'narr', 'Bruno apaga el cigarrillo contra la garita y habla sin mirarte: «Yo solo abro y cierro la barrera, pero la noche en que todo se rompió la abrí tres veces y nadie me firmó el parte; en mi oficio, eso es lo más parecido a una confesión».']] });
      // Almacén cerrado hasta saber qué buscas; después, llave útil o
      // alternativa con coste (Bruno, ruido, heridas), nunca gratis.
      var necesitaVial = !s.items.includes('muestra') || s.flags.muestraDanada;
      if (necesitaVial && know(s, 'verdad', 1) && !know(s, 'verdad', 2)) {
        o.push({ id: 'almacen_bloqueado', label: 'Acercarte al almacén lateral cerrado', cost: 1, goto: 'poligono',
          requiresKnowledge: { verdad: 1 },
          blocked: 'Sabes que ahí dentro guardan algo en frío, pero aún no sabes qué vial buscar ni cómo abrir la puerta sin que lo oiga media planta.',
          effects: [] });
      }
      if (necesitaVial && know(s, 'verdad', 2)) {
        if (s.items.includes('llave') || s.flags.almacenAbierto) o.push({ id: 'almacen_llave', label: 'Abrir el almacén con la llave de la planta', cost: 1, goto: 'almacen',
          requiresKnowledge: { verdad: 2 }, effects: [['flag', 'almacenAbierto']] });
        else {
          if (s.flags.hablasteBruno && s.npcs.bruno.alive) {
            var costeBruno = s.items.includes('comida')
              ? [['removeItem', 'comida']] : [['stat', 'promesas', 'sacar a Bruno en tu salida'], ['fear', 6]];
            o.push({ id: 'negociar_bruno_llave', label: s.items.includes('comida')
                ? 'Compartir tu comida y pedirle a Bruno la llave del almacén'
                : 'Prometerle a Bruno un sitio en tu salida y pedirle la llave', cost: 1, goto: 'poligono',
              requiresKnowledge: { verdad: 2 },
              check: { label: 'Persuasión (llave de Bruno)', npc: 'bruno', base: 38, threshold: 54,
                bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' },
                  { flag: 'almacenPista', value: 10, label: 'sabes qué buscas' }],
                successGoto: 'poligono', failGoto: 'poligono',
                successEffects: costeBruno.concat([['item', 'llave'], ['trust', 'bruno', 14],
                  ['log', 'narr', 'Bruno mira la valla, mira la garita y por fin saca la llave del bolsillo interior con dos dedos, como quien entrega una confesión firmada. «Yo no te he dado nada», dice. «Y si sales de esta, mi nombre no aparece en tu historia».']]),
                failEffects: costeBruno.concat([['trust', 'bruno', -6],
                  ['log', 'narr', 'Bruno niega con la cabeza y se toca el bolsillo donde guarda la llave, sin sacarla. «Tengo familia fuera del cordón», dice. «Si me pillan, no salgo ni yo».']]) } });
          }
          o.push({ id: 'forzar_almacen', label: 'Forzar el almacén lateral, aunque se oiga en todo el polígono', cost: 2, goto: 'almacen',
            requiresKnowledge: { verdad: 2 },
            effects: [['flag', 'almacenAbierto'], ['noise', 'poligono', 4], ['stat', 'robaste', 'el almacén de la planta'],
              ['health', E.hasTag(s, 'manitas') ? -3 : -8, 'La cerradura del almacén te cortó la mano al ceder y la sangre caliente te bajó por la muñeca.'], ['fear', 8],
              ['log', 'narr', 'La cerradura cede con un chirrido que rebota entre las naves vacías y te deja la mano abierta y sangrando. ' + (E.hasTag(s, 'manitas') ? 'Tus manos de taller lo resuelven limpio, aunque el estruendo ya está hecho y cualquier cosa con oídos sabe dónde estás.' : 'El metal grita más que tú, y en el polígono todo lo que aún se mueve acaba de aprender tu dirección.')]] });
        }
      }
      var r = registrar(s, 'poligono', ['vendas', 'comida', null], 'Registrar la garita y los contenedores');
      if (r) o.push(r);
      o = o.concat(exits([['calle', 'la calle', 'Volver a la calle', 2]]));
      return cap5(o);
    },
  };
  SCENES.elena_escena = {
    title: 'Elena, gorra roja', place: 'poligono',
    art: { priority: 'npc', actors: ['elena'], ono: null, bubble: 'Yo avisé. Que conste que yo avisé.' },
    text: function (s) {
      return 'La mujer de la gorra roja lleva ojeras de varios días sin dormir y la rabia fría de quien avisó por escrito y aun así tuvo que ver cómo todo se rompía. «Me llamo Elena y trabajaba en la planta», dice, porque ya has llegado hasta ella sabiendo lo suficiente para que esconder el nombre no sirva de nada. «Lo que escapó salió por una válvula que yo misma marqué en rojo, quedó un vial en el almacén lateral y yo me llevé los datos en un cuaderno que ahora duerme en una taquilla del hospital». No te promete ninguna salida milagrosa, solo te estudia de arriba abajo antes de preguntar: «¿Y tú de qué lado estás, y qué traes en la mochila?»' +
        (!routeDirect(s, 'cura') ? ' Llega tarde y con la ropa de quien ha dormido escondida, y se disculpa sin disculparse: «Me han tenido retenida, vigilada y sin acceso; si esperabas que apareciera el primer día, la planta también lo esperaba».' : '');
    },
    options: function (s) {
      return [
        { id: 'creer_elena', label: 'Creerla y ofrecerte a ayudar', cost: 1, goto: 'poligono',
          effects: [['flag', 'hablasteElena'], ['know', 'elena', 2], ['know', 'verdad', 2], ['cure', 'verdad'],
            ['trust', 'elena', 20], ['stat', 'ayudaste', 'Elena'],
            ['log', 'narr', 'Elena asiente una sola vez, como quien firma un contrato sin leer la letra pequeña porque ya no queda tiempo. «Entonces escúchame bien», dice. «Sin el vial, sin mi cuaderno y sin un sitio frío y con luz donde trabajar, yo solo soy una técnica con gorra roja y mala conciencia; tráeme las piezas y hablaremos de si esto tiene arreglo».']] },
        { id: 'dudar_elena', label: 'Pedirle pruebas antes de meterte en esto', cost: 1, goto: 'poligono',
          check: { label: 'Persuasión (que Elena te enseñe pruebas)', npc: 'elena', base: 44, threshold: 56,
            bonuses: [{ tag: 'medicina', value: 14, label: 'hablas su idioma' }, { tag: 'persuasion', value: 10, label: 'persuasión' }],
            successGoto: 'poligono', failGoto: 'poligono',
            successEffects: [['flag', 'hablasteElena'], ['know', 'elena', 2], ['know', 'verdad', 2], ['cure', 'verdad'], ['trust', 'elena', 10],
              ['log', 'narr', 'Elena te enseña en el móvil las fotos que sacó antes de que le quitaran el acceso: la válvula agrietada, el parte de incidencias y la firma de otro al pie. «¿Te basta como prueba?», pregunta. «Pues a trabajar, que el contagio no espera».']],
            failEffects: [['flag', 'hablasteElena'], ['know', 'elena', 2], ['trust', 'elena', -8],
              ['log', 'narr', '—Pruebas, claro, todo el mundo quiere pruebas —dice Elena, guardándose el móvil—. Búscame en el hospital cuando traigas algo más que preguntas. Y se marcha entre las furgonetas sin mirar atrás.']] } },
        { id: 'dejar_elena', label: 'Alejarte: esto te queda grande', cost: 1, goto: 'calle',
          effects: [['flag', 'hablasteElena'], ['know', 'elena', 2], ['place', 'calle'], ['fear', 5],
            ['log', 'narr', 'La gorra roja se pierde entre las furgonetas que entran y salen de la planta, y algo te dice que volverá a cruzarse en tu camino, quieras o no quieras meterte en esto.']] },
      ];
    },
  };
  SCENES.almacen = {
    title: 'Almacén de la planta', place: 'poligono',
    art: { priority: 'descubrimiento', actors: [], ono: '¡FSSSH!', bubble: null },
    text: 'El almacén huele a frío industrial, a ozono y a ese aire de nevera que se pega a la ropa. Las cámaras llevan etiquetas azules, el registro de entradas sigue abierto por la noche en que todo se rompió y, en la nevera del fondo, los viales esperan alineados como soldados en formación. Uno de ellos lleva una pegatina escrita a mano que dice «NO ABRIR SIN PERMISO», y debajo, con otra letra mucho menos firme, alguien añadió una sola palabra: «perdón».',
    options: function (s) {
      var o = [];
      if (!s.items.includes('muestra') || s.flags.muestraDanada) o.push({ id: 'coger_muestra', label: s.flags.muestraDanada
          ? 'Coger otro vial de la nevera, con las manos temblando'
          : 'Coger el vial de la etiqueta azul que buscabas', cost: 1, goto: 'poligono',
        requiresKnowledge: { verdad: 2 },
        effects: [['item', 'muestra'], ['cure', 'muestra'], ['flag', 'muestraDanada', false], ['fear', 6],
          ['log', 'narr', 'Guardas el vial envuelto y protegido, con el frío quemándote la palma a través del guante. Ahora sabes qué llevas encima, y eso lo hace más útil y también mucho más terrible que un simple frasco sin nombre.']] });
      var r = registrar(s, 'poligono', (s.flags.planLuciaConocido || know(s, 'verdad', 3))
        ? ['reactivos', 'vendas', null] : ['vendas', 'comida', null], 'Registrar neveras y estanterías');
      if (r) o.push(r);
      o.push(combatOpt('guardia_almacen', 'Salir: algo con bata bloquea la puerta', 1, {
        enemy: 'Un técnico convertido', pulses: 8, noisePlace: 'poligono', noise: 3,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: 'poligono', partialGoto: 'poligono', loseGoto: 'calle',
        winEffects: [['fear', -4]], partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -18, 'El técnico convertido te alcanzó entre las neveras y su bata manchada te rozó la cara antes de que pudieras apartarlo.'], ['fear', 16], ['place', 'calle']],
      }));
      o.push({ id: 'salir_almacen', label: 'Salir sin tocar nada más', cost: 1, goto: 'poligono', effects: [] });
      return cap5(o);
    },
  };

  SCENES.hospital = {
    title: 'Hospital', place: 'hospital',
    art: function (s) {
      var elenaAqui = elenaDisponible(s);
      return { priority: elenaAqui ? 'npc' : 'estancia', actors: elenaAqui ? ['elena'] : [],
        ono: '¡PIIIP… PIIIP…', bubble: null };
    },
    text: function (s) {
      var base = dia(s, [
        'Urgencias huele a desinfectante, a sudor y a una espera que ya dura demasiado. Un celador repite que se trata de «un brote de gripe agresiva» sin mirar a nadie a los ojos, mientras en la sala de espera un hombre con la gorra de la planta duerme con la boca abierta y la piel de un gris imposible. Nadie se sienta a su lado, y el hueco vacío dice más que el celador.',
        'El hospital es un barco que se hunde con muy buena megafonía, porque la orden de mantener la calma suena en bucle sobre las camillas que bloquean el pasillo. Quien puede andar ayuda a quien no puede, y quien no puede se queda mirando el techo como si el techo fuera a contestar.',
        'Solo quedan dos plantas con luz estable y una tercera que respira gracias a un generador que tose en el sótano. Abajo hay una puerta cerrada con lector y frío funcionando al otro lado, mientras en el tejado el helicóptero sanitario espera con el rotor quieto y las luces apagadas.',
        'El hospital se ha convertido en un refugio con camas, donde los heridos de verdad conviven con quienes fingen estarlo para no tener que salir a la calle. Las camillas se cuentan como se cuentan las raciones, y cada noche alguien deja de respirar en voz baja para no despertar a los demás.',
        'El hospital ya no consigue fingir que es un hospital: una planta entera está cerrada con camillas cruzadas en las puertas y los pasillos huelen a desinfectante, a sangre seca y a miedo. Quien puede andar ayuda a quien no puede, y el generador del sótano tose cada vez con menos convicción.',
        'Hoy el hospital se prepara para lo que venga, con el generador revisado, las camillas contadas y una lista de evacuación pegada junto a los ascensores que no funcionan. Quien tenga algo que terminar aquí abajo tendrá que hacerlo antes de que el amanecer le quite el sitio.',
        'Esta es la última jornada en que el hospital funcionará como hospital, porque mañana al amanecer el cordón y la horda decidirán por todos. Quien puede andar se marcha con lo puesto, y quien no puede se queda con quien decida quedarse a su lado.',
      ]);
      if (elenaDisponible(s) && !s.cure.cientifica) {
        base += ' Entre las camillas se mueve una gorra roja que ya conoces, ayudando a clasificar heridos como si todavía tuviera un puesto aquí.';
      } else if (know(s, 'verdad', 2) && s.npcs.elena.alive && !s.npcs.elena.met && s.day < elenaDesde(s)) {
        base += ' Preguntas por una técnica de gorra roja y el celador niega despacio: por aquí no ha pasado nadie así, o nadie quiere recordarlo.';
      }
      if (s.day >= 5 && s.flags.elenaHerida) {
        base += ' Elena descansa en una camilla con la gorra sobre la cara, y su respiración irregular te recuerda que una científica herida no puede trabajar hasta que alguien la cure y la deje dormir.';
      } else if (s.day >= 5 && s.cure.cientifica && s.npcs.elena.alive) {
        base += ' Elena repasa sus notas junto a la puerta del sótano y te avisa sin dramatismo de que, si mañana sigue en pie, bajará contigo, pero que nadie le pida hacerlo dos veces seguidas.';
      }
      if (know(s, 'verdad', 2) && !labListo(s) && s.day >= 5) {
        base += ' El generador del sótano falla a ratos y la luz azul de abajo parpadea, así que preparar ese sitio ya no puede dejarse para el amanecer.';
      }
      return base;
    },
    options: function (s) {
      var o = [];
      if (elenaDisponible(s) && !s.cure.cientifica) o.push({ id: 'elena_hospital', label: 'Hablar con Elena, sin rodeos', cost: 1, goto: 'elena_cura',
        requiresKnowledge: { verdad: 2 }, effects: [['met', 'elena'], ['know', 'elena', 2], ['flag', 'hablasteElena']] });
      else if (know(s, 'verdad', 2) && s.npcs.elena.alive && !s.npcs.elena.met && s.day < elenaDesde(s)) o.push({ id: 'buscar_elena_hospital', label: 'Buscar a la técnica de la gorra roja', cost: 1, goto: 'hospital',
        requiresKnowledge: { verdad: 2 },
        blocked: 'Todavía no ha aparecido por el hospital, y preguntar demasiado por ella solo consigue que el celador baje la voz y mire hacia la puerta.',
        effects: [] });
      if (s.flags.elenaHerida && s.npcs.elena.alive) o.push({ id: 'curar_elena', label: 'Curar a Elena y obligarla a descansar', cost: 2, goto: 'hospital',
        effects: [['flag', 'elenaHerida', false], ['trust', 'elena', 14]]
          .concat(s.items.includes('antibioticos') ? [['removeItem', 'antibioticos']] : [['tired', 10], ['fear', 6]])
          .concat([['log', 'narr', 'Le limpias las heridas mientras protesta por inercia, enumerando todo lo que queda por hacer como si recitarlo lo hiciera más pequeño. Al final se duerme con la gorra entre las manos, y el hospital entero parece bajar la voz a su alrededor.']]) });
      // Taquilla: solo si sabes de quién es; acceso real o alternativa con
      // coste. Si la vía es tardía, el cuaderno cambió de sitio y está
      // dañado: exige un paso extra y luego reconstruirlo.
      if (!s.items.includes('cuaderno') && know(s, 'elena', 2)) {
        var tardia = !routeDirect(s, 'cura');
        if (tardia && !s.flags.taquillaRevuelta) {
          o.push({ id: 'taquilla_elena', label: 'Buscar la taquilla de Elena', cost: 2, goto: 'hospital',
            requiresKnowledge: { elena: 2 },
            effects: [['flag', 'taquillaRevuelta'], ['noise', 'hospital', 2], ['fear', 6],
              ['log', 'narr', 'La taquilla está revuelta, con la gorra de repuesto en el suelo y una nota de lavandería pegada por dentro de la puerta: alguien movió las bolsas cuando el hospital perdió una planta. El cuaderno no está aquí, pero la nota dice dónde acabaron las cosas mojadas, y eso ya es un paso más que ayer.']] });
        } else if (tardia && s.flags.taquillaRevuelta) {
          o.push({ id: 'buscar_cuaderno_lavanderia', label: 'Bajar a la lavandería a por las bolsas mojadas', cost: 2, goto: 'hospital',
            requiresKnowledge: { elena: 2 },
            check: { label: 'Sigilo (lavandería del hospital)', base: 40, threshold: 56,
              bonuses: [{ tag: 'percepcion', value: 14, label: 'oído fino' }, { tag: 'calma', value: 10, label: 'sangre fría' },
                { tag: 'medicina', value: 10, label: 'conoces el hospital' }],
              successGoto: 'hospital', failGoto: 'hospital',
              successEffects: [['item', 'cuaderno'], ['cure', 'cuaderno'], ['flag', 'cuadernoDanado', true], ['fear', 8],
                ['log', 'narr', 'Encuentras el cuaderno dentro de una bolsa húmeda, con las páginas pegadas y la tinta corrida en los márgenes. Está entero, pero no está bien: antes de usarlo habrá que reconstruirlo con alguien que sepa leer lo que falta.']],
              failEffects: [['health', -10, 'Algo se movió entre las bolsas de la lavandería y su mano fría te arañó antes de que pudieras retroceder.'], ['fear', 14], ['noise', 'hospital', 3],
                ['log', 'danger', 'Sales de la lavandería sin el cuaderno y con el corazón golpeándote las costillas, mientras detrás de ti las bolsas siguen moviéndose solas. Podrás volver a intentarlo, pero el hospital ya sabe que bajas ahí.']] } });
        } else if (elenaDisponible(s)) {
          o.push({ id: 'taquilla_elena', label: 'Pedirle a Elena que abra su taquilla', cost: 1, goto: 'hospital',
            requiresKnowledge: { elena: 2 },
            effects: [['item', 'cuaderno'], ['cure', 'cuaderno'], ['trust', 'elena', 8],
              ['log', 'narr', 'Elena abre la taquilla con su llave pequeña y te entrega el cuaderno con las dos manos, como quien entrega un hijo o una granada. «Si me pasa algo ahí fuera», dice, «prométeme que esto no se perderá».']] });
        } else {
          o.push({ id: 'taquilla_bloqueada', label: 'Abrir la taquilla de Elena con su llave', cost: 1, goto: 'hospital',
            requiresKnowledge: { elena: 2 },
            blocked: 'La taquilla está cerrada y su llave no la tienes tú; sin Elena delante, solo queda forzarla y hacer el ruido que eso hace.',
            effects: [] });
          o.push({ id: 'forzar_taquilla', label: 'Forzar la taquilla, aunque se oiga en todo el pasillo', cost: 2, goto: 'hospital',
            requiresKnowledge: { elena: 2 },
            effects: [['item', 'cuaderno'], ['cure', 'cuaderno'], ['noise', 'hospital', 3], ['fear', 8],
              ['health', E.hasTag(s, 'manitas') ? -2 : -7, 'La chapa de la taquilla te cortó la mano al ceder y dejaste un rastro rojo en el pasillo.'],
              ['stat', 'robaste', 'la taquilla del hospital'],
              ['log', 'narr', 'La chapa cede con un crujido que recorre el pasillo entero y te deja la mano abierta. Dentro están la gorra de repuesto, una foto doblada y el cuaderno con todos los datos, esperando a unas manos que sepan leerlo.']] });
        }
      }
      if (s.flags.cuadernoDanado && s.items.includes('cuaderno') && elenaDisponible(s)) o.push({ id: 'elena_reconstruye_cuaderno', label: 'Reconstruir con Elena las páginas dañadas', cost: 2, goto: 'hospital',
        effects: [['flag', 'cuadernoDanado', false], ['trust', 'elena', 10], ['tired', 6],
          ['log', 'narr', 'Elena seca las páginas una a una y reescribe de memoria las líneas borradas, insultando en voz baja a quien movió su taquilla. Al final el cuaderno vuelve a leerse entero, aunque su letra nueva tiemble más que la antigua.']] });
      var r = registrar(s, 'hospital', ['vendas', 'antibioticos', null], 'Registrar urgencias y almacenes');
      if (r) o.push(r);
      if (E.hasTag(s, 'medicina') && !s.flags.estabilizaste) o.push({ id: 'estabilizar', label: 'Estabilizar a un herido (enfermera)', cost: 2, goto: 'hospital',
        effects: [['flag', 'estabilizaste'], ['stat', 'ayudaste', 'un herido del hospital'], ['know', 'verdad', 1], ['fear', -6]]
          .concat(elenaDisponible(s) ? [['trust', 'elena', 15]] : [])
          .concat([['log', 'narr', 'Tus manos saben lo que hacen incluso con el ruido de la sala de espera de fondo, y el herido vuelve a respirar con un ritmo más tranquilo. Antes de dormirse murmura algo de furgonetas y de una puerta de atrás, y la sala entera finge no haberlo oído.']]) });
      if (know(s, 'verdad', 2) && s.flags.planLuciaConocido && s.npcs.lucia.alive && s.npcs.lucia.met &&
          s.items.includes('cuaderno') && s.items.includes('reactivos') && !labAcceso(s)) {
        o.push({ id: 'bajar_con_lucia', label: 'Bajar al sótano con Lucía y sus frascos', cost: 2, goto: 'laboratorio',
          requiresKnowledge: { verdad: 2 },
          effects: [['flag', 'laboratorioAcceso'], ['place', 'laboratorio'], ['trust', 'lucia', 8],
            ['log', 'narr', 'Lucía baja las escaleras con la mochila de frascos apretada contra el pecho y abre la puerta del sótano con la tarjeta que guardaba de cuando el hospital aún era un hospital. «Si entro», dice, «entras tú también, y no sales hasta que terminemos».']] });
      }
      // Sótano: oculto hasta confirmar el descubrimiento; después, acceso
      // real (compromiso de quien sabe) o alternativa con coste.
      if (know(s, 'verdad', 2)) {
        if (labAcceso(s)) o.push({ id: 'laboratorio_ir', label: 'Bajar al sótano del hospital', cost: 1, move: true, goto: 'laboratorio',
          requiresKnowledge: { verdad: 2 }, effects: [['place', 'laboratorio']] });
        else {
          o.push({ id: 'laboratorio_bloqueado', label: 'Bajar al sótano del hospital', cost: 1, goto: 'hospital',
            requiresKnowledge: { verdad: 2 },
            blocked: 'La puerta del sótano tiene lector y no tienes acceso; quien sepa trabajar ahí dentro puede abrirla, o puedes forzar el lector y pagar el ruido.',
            effects: [] });
          o.push({ id: 'forzar_lector', label: 'Forzar el lector de la puerta del sótano', cost: 2, goto: 'laboratorio',
            requiresKnowledge: { verdad: 2 },
            effects: [['flag', 'laboratorioAcceso'], ['place', 'laboratorio'], ['noise', 'hospital', 3], ['fear', 8],
              ['health', E.hasTag(s, 'manitas') ? -2 : -7, 'El lector chisporroteó al ceder y te quemó los dedos antes de abrir la puerta del sótano.'],
              ['log', 'narr', 'El lector muere entre chispas y la puerta del sótano se abre con un suspiro de aire frío. El ruido ha recorrido el hospital entero, pero el camino de abajo ya es tuyo.']] });
        }
      }
      o.push({ id: 'volver_calle_hosp', label: 'Volver a la calle', cost: 2, move: true, goto: 'calle', effects: [['place', 'calle']] });
      return cap5(o);
    },
  };
  SCENES.elena_cura = {
    title: 'Elena, gorra roja', place: 'hospital',
    art: { priority: 'npc', actors: ['elena'], ono: null, bubble: 'Piezas, sitio y manos. Eso es todo.' },
    text: function (s) {
      var falta = [];
      if (!s.items.includes('muestra') || s.flags.muestraDanada) falta.push('el vial en buen estado');
      if (!s.items.includes('cuaderno') || s.flags.cuadernoDanado) falta.push('mi cuaderno legible');
      if (!labListo(s)) falta.push('el sótano preparado');
      return 'Elena despliega sus notas sobre una camilla manchada como quien abre el mapa de un tesoro que nadie más quiere buscar. «Sobre el papel hay una manera de deshacer esto», dice, «pero el papel no trabaja solo, y yo tampoco». ' +
        (falta.length ? '«Todavía nos falta ' + falta.join(', ') + ', y sin eso no puedo ni empezar, por mucho que me lo pidas».'
          : '«Lo tenemos todo, así que solo falta bajar y conseguir que nadie nos interrumpa, ni los vivos ni los muertos».') +
        ' Se ajusta la gorra roja con un gesto seco y te mira sin pestañear: «Yo pongo la cabeza, y tú te encargas de que nadie me la quite».';
    },
    options: function (s) {
      var o = [];
      if (!know(s, 'verdad', 3) && s.items.includes('muestra') && s.items.includes('cuaderno') && !s.flags.cuadernoDanado) {
        o.push({ id: 'elena_explica', label: 'Sentarte con Elena y entender el plan entero', cost: 2, goto: 'hospital',
          requiresKnowledge: { verdad: 2 },
          effects: [['know', 'verdad', 3], ['know', 'elena', 2], ['cure', 'verdad'], ['cure', 'muestra'], ['cure', 'cuaderno'],
            ['trust', 'elena', 10],
            ['log', 'narr', 'Elena te explica el orden de las piezas despacio, con el vial frío entre los dos y el cuaderno abierto por la página que más tiembla. Al final ya no es un rumor ni una esperanza: es un procedimiento con pasos, tiempos y maneras de salir mal, y por eso mismo por fin es real.']] });
      }
      o.push({ id: 'comprometer_elena', label: 'Comprometerte: tú traes lo que falta y la cubres', cost: 1, goto: 'hospital',
        check: { label: 'Persuasión (que Elena se comprometa)', npc: 'elena', base: 42, threshold: 58,
          bonuses: [{ flag: 'hablasteElena', value: 10, label: 'la creíste al encontrarla' },
            { tag: 'medicina', value: 12, label: 'colega de oficio' },
            { tag: 'persuasion', value: 10, label: 'persuasión' },
            { item: 'muestra', value: 12, label: 'ya traes el vial' },
            { item: 'cuaderno', value: 12, label: 'ya traes su cuaderno' }],
          successGoto: 'hospital', failGoto: 'hospital',
          successEffects: [['cure', 'cientifica'], ['know', 'verdad', 3], ['know', 'elena', 2], ['cure', 'verdad'],
            ['prepared', 'cientifica', true], ['trust', 'elena', 15], ['stat', 'promesas', 'cubrir a Elena'],
            ['log', 'narr', 'Elena te estrecha la mano con fuerza de taller y te explica el plan entero sin guardarse los pasos que dan miedo. «Trato hecho», dice. «Y escúchame bien: si caigo yo, coges mi cuaderno y buscas a Lucía, la farmacéutica, porque ella podría intentarlo con sus frascos; saldría peor, pero podría salir».']],
          failEffects: [['trust', 'elena', -5],
            ['log', 'narr', 'Elena se cruza de brazos y niega despacio. «No me fío de los héroes de un solo día», dice. «Tráeme el vial o mi cuaderno, o prepárame el sótano, y entonces hablamos en serio».'] ] } });
      if (!s.flags.planLuciaConocido) o.push({ id: 'preguntar_alternativa', label: 'Preguntarle qué pasa si ella no puede hacerlo', cost: 1, goto: 'hospital',
        requiresKnowledge: { verdad: 2 },
        effects: [['flag', 'planLuciaConocido'],
          ['log', 'narr', 'Elena baja la voz para que no la oiga la sala entera. «Si yo no puedo, Lucía la farmacéutica podría intentarlo con mi cuaderno y sus frascos», dice. «Tardaría más y saldría peor, pero saldría. Que nadie dependa de una sola persona, ni siquiera de mí».']] });
      o.push({ id: 'dejar_elena_cura', label: 'Dejarlo para luego', cost: 1, goto: 'hospital', effects: [['fear', 3]] });
      return o;
    },
  };

  SCENES.colegio = {
    title: 'Colegio — refugio', place: 'colegio',
    art: { priority: 'npc', actors: ['sara'], ono: null, bubble: 'Aquí dormimos cuarenta. Roncamos en coro.' },
    text: function (s) {
      return dia(s, [
        'El colegio huele a tiza, a pasillo encerado y a bocadillos de media mañana. Hoy todavía es solo un colegio, aunque el conserje mira la radio de su garita como si el aparato le debiera dinero y no pensara pagárselo.',
        'El gimnasio del colegio se ha convertido en un refugio de colchonetas alineadas, mantas prestadas y cuarenta personas que duermen con un ojo abierto. En la pizarra cuelga la lista de turnos de guardia, Sara entrevista a quien se deja grabar y los niños dibujan zombis con sonrisas enormes, que también es una forma de domar el miedo.',
        'El refugio del colegio tiene normas escritas a mano, una cocina que nunca se apaga del todo y un patio vigilado por turnos. También tiene miedo, pero es un miedo con turnos y listas, que se lleva mejor que el pánico suelto. Se duerme seguro entre estas paredes; lo que no se puede es quedarse para siempre, porque las estanterías de la cocina se vacían a la vista de todos.',
        'Dos familias se marcharon de noche hacia el cerco con las mochilas a la espalda y nadie sabe si llegaron a alguna parte. En la pizarra del gimnasio alguien ha escrito con tiza grande «DÍA TRES: SEGUIMOS», y debajo, con una letra mucho más pequeña, otra mano ha añadido: «de momento».',
        'El refugio del colegio se ha agrietado por dentro, porque unas familias quieren marcharse hacia el cerco y otras acusan a quien se va de abandonar a los niños y a los viejos. En la pizarra, bajo el «DÍA TRES: SEGUIMOS» de ayer, que nadie ha borrado, alguien ha escrito con tiza temblorosa: «¿Seguimos quiénes?».',
        'Hoy el gimnasio huele a sopa, a mantas húmedas y a mochilas preparadas junto a cada colchoneta. Sara ayuda a repartir comida, vendas y pilas según la lista de la pizarra, mientras los niños dibujan mapas de salida con ceras de colores y los adultos fingen que esos mapas son solo un juego.',
        'El colegio se va vaciando porque cada grupo prepara su propio final y nadie quiere quedarse a esperar el de los demás. Quedan las colchonetas en filas, los dibujos de zombis sonrientes pegados en la pared y una pizarra que nadie se atreve a borrar antes del amanecer de mañana.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day >= 5 && !s.flags.planEvacuacionColegio) o.push({ id: 'plan_colegio', label: 'Revisar mochilas y salidas con Sara', cost: 1, goto: 'colegio',
        effects: [['flag', 'planEvacuacionColegio'], ['know', 'refugio', 2], ['know', 'cerco', 1],
          ['prepared', 'refugio', true], ['trust', 'sara', 12], ['fear', -8], ['tired', 4],
          ['clue', 'Sara anotó las salidas del colegio y los turnos de los controles que se ven desde el patio.'],
          ['log', 'narr', 'Sara recorre el gimnasio contigo, mochila a mochila, comprobando agua, comida y quién puede caminar sin ayuda cuando llegue el amanecer. «Preparar la salida no es rendirse», dice, cerrando la libreta. «Es darle a la gente una oportunidad de seguir siendo gente».']] });
      if (s.day >= 1 && !s.flags.ayudasteColegio) o.push({ id: 'ayudar_colegio', label: 'Ayudar en el refugio: guardia, cocina, niños', cost: 2, goto: 'colegio',
        effects: [['flag', 'ayudasteColegio'], ['know', 'refugio', 1], ['stat', 'ayudaste', 'el refugio del colegio'], ['fear', -10], ['tired', 6],
          ['log', 'narr', 'Un niño te dibuja con una capa enorme y una espada que no tienes, y te entrega el papel como quien concede una medalla. No llevas capa, pero el dibujo manda, y esta noche dormirás como un héroe de primaria entre las colchonetas del gimnasio.']] });
      if (E.hasTag(s, 'persuasion') && s.day >= 2 && !s.flags.calmasteColegio) o.push({ id: 'calmar_colegio', label: 'Hablar al refugio y calmar el pánico (profesora)', cost: 1, goto: 'colegio',
        effects: [['flag', 'calmasteColegio'], ['fear', -12], ['trust', 'sara', 10],
          ['log', 'narr', 'Tu voz de aula, acostumbrada a calmar patios enteros, funciona también con adultos aterrados que respiran por fin al mismo ritmo. Sara lo graba todo desde la puerta y murmura, sin bajar la grabadora: «Esto va directo a la crónica».']] });
      var r = registrar(s, 'colegio', ['comida', 'vendas', null], 'Registrar cocina y enfermería del colegio');
      if (r) o.push(r);
      o = o.concat(exits([['bar', 'el bar'], ['calle', 'la calle']]));
      return cap5(o);
    },
  };

  SCENES.laboratorio = {
    title: 'Sótano del hospital', place: 'laboratorio',
    art: function (s) {
      return { priority: 'descubrimiento',
        actors: cientificaViva(s) ? ['elena'] : luciaVia(s) ? ['lucia'] : [],
        ono: '¡PIIIP!', bubble: null };
    },
    text: function (s) {
      var falta = faltaCura(s);
      return 'El sótano zumba con el generador y huele a frío, a metal y a desinfectante viejo. La luz azul de las neveras tiñe las paredes, la campana de extracción respira sobre la mesa y todo el cuarto guarda ese silencio tenso de los sitios donde el futuro se decide con guantes de látex. ' +
        (cadenaCura(s)
          ? 'Todo lo necesario está ya sobre la mesa, con las manos que saben hacerlo y la puerta lista para ser defendida, y solo falta ponerse a trabajar y conseguir que la ciudad aguante en pie mientras el procedimiento termina.'
          : 'Todavía falta ' + falta.join(', ') + ', y sin eso este sitio no es más que una habitación fría que zumba, esperando unas manos que sepan qué hacer en ella.');
    },
    options: function (s) {
      var o = [];
      // Generador roto si la vía es tardía y aún no se ha abierto del todo:
      // paso extra con pieza, ayuda o manos, nunca cierre total.
      var generadorRoto = !routeDirect(s, 'cura') && s.day < routeDay(s, 'cura') &&
        !s.flags.labGeneradorReparado && !labListo(s);
      if (generadorRoto) {
        o.push({ id: 'preparar_lab_bloqueado', label: 'Preparar el sótano para trabajar', cost: 2, goto: 'laboratorio',
          requiresKnowledge: { verdad: 2 },
          blocked: 'El generador tiene una pieza quemada y la luz se cae cada pocos minutos; sin repararlo, cualquier trabajo aquí dentro se cortaría a la mitad.',
          effects: [] });
        o.push({ id: 'reparar_generador_lab', label: s.items.includes('fusible')
            ? 'Cambiar el fusible quemado del generador'
            : 'Reparar el generador con lo que haya en el sótano', cost: 2, goto: 'laboratorio',
          requiresKnowledge: { verdad: 2 },
          check: s.items.includes('fusible') ? null : { label: 'Reparación (generador del sótano)', base: 40, threshold: 56,
            bonuses: [{ tag: 'manitas', value: 18, label: 'manos de taller' },
              { flag: 'energiaPlan', value: 14, label: 'la energía está desviada a tu favor' },
              { flag: 'veraReparada', value: 12, label: 'aprendiste mirando a Vera' }],
            successGoto: 'laboratorio', failGoto: 'laboratorio',
            successEffects: [['flag', 'labGeneradorReparado'], ['noise', 'laboratorio', 2], ['tired', 8],
              ['log', 'narr', 'El generador tose, se ahoga y por fin se queda en un zumbido firme que hace vibrar las neveras. La luz azul deja de parpadear, y por primera vez el sótano parece un sitio donde terminar algo.']],
            failEffects: [['noise', 'laboratorio', 3], ['fear', 8], ['health', -6, 'Una chispa del generador te quemó la mano y te obligó a soltar el cable antes de terminar.'],
              ['log', 'danger', 'El generador escupe chispas y se calla de golpe, dejando el sótano en una oscuridad que huele a cable quemado. Podrás volver a intentarlo, o buscar una pieza de repuesto, pero hoy el sitio no está listo.']] },
          effects: s.items.includes('fusible')
            ? [['removeItem', 'fusible'], ['flag', 'labGeneradorReparado'], ['noise', 'laboratorio', 1],
              ['log', 'narr', 'El fusible nuevo encaja con un clic seco y el generador despierta con un zumbido firme. La luz azul de las neveras deja de parpadear, y el sótano vuelve a ser un sitio donde trabajar.']]
            : [] });
      } else if (!labListo(s)) {
        o.push({ id: 'preparar_laboratorio', label: 'Preparar el sótano: luz, frío y puerta defendida', cost: 2, goto: 'laboratorio',
          requiresKnowledge: { verdad: 2 },
          effects: [['flag', 'laboratorioPreparado'], ['flag', 'laboratorioAcceso'], ['prepared', 'laboratorio', true],
            ['cure', 'laboratorio'], ['noise', 'laboratorio', 1], ['tired', 8]]
            .concat(s.items.includes('tablones') ? [['removeItem', 'tablones'], ['flag', 'labBarricado']] : [])
            .concat([['log', 'narr', 'Dejas las neveras estables, la campana respirando sobre la mesa y la puerta lista para aguantar lo que la ciudad mande contra ella. Al cerrar la puerta, el sótano suena distinto: ya no parece un refugio, sino un taller donde terminar algo.']]) });
      }
      // Vía Lucía completa: cuaderno legible + frascos + Lucía viva, conocida
      // y convencida con coste. Sin eso, no hay alternativa que valga.
      if (!s.cure.alternativa && s.npcs.lucia.alive && s.npcs.lucia.met &&
          s.items.includes('cuaderno') && !s.flags.cuadernoDanado && s.items.includes('reactivos') &&
          (s.flags.planLuciaConocido || know(s, 'verdad', 3) || !s.npcs.elena.alive)) {
        var costeLuciaVia = s.items.includes('comida')
          ? [['removeItem', 'comida']] : [['stat', 'promesas', 'quedarte con Lucía hasta el final'], ['tired', 6]];
        o.push({ id: 'convencer_lucia_alternativa', label: 'Traer a Lucía con el cuaderno y sus frascos, y quedarte con ella', cost: 2, goto: 'laboratorio',
          requiresKnowledge: { verdad: 2 },
          check: { label: 'Persuasión (que Lucía lo intente)', npc: 'lucia', base: 42, threshold: 58,
            bonuses: [{ flag: 'andresResuelto', value: 14, label: 'la ayudaste con Andrés' },
              { flag: 'avisasteLucia', value: 10, label: 'la avisaste' },
              { tag: 'persuasion', value: 12, label: 'persuasión' },
              { tag: 'medicina', value: 10, label: 'puedes ayudarla en la mesa' }],
            successGoto: 'laboratorio', failGoto: 'laboratorio',
            successEffects: costeLuciaVia.concat([['cure', 'alternativa'], ['know', 'verdad', 3], ['cure', 'verdad'],
              ['prepared', 'alternativa', true], ['trust', 'lucia', 12],
              ['log', 'narr', 'Lucía se recoge el pelo, abre el cuaderno junto a sus frascos y respira hondo antes de tocar nada. «Lo entiendo», dice por fin, y no suena a alivio, sino a sentencia. «Tardaré más y saldrá peor que con ella, pero puede salir, y no pienso hacerlo sola».']]),
            failEffects: costeLuciaVia.concat([['trust', 'lucia', -4],
              ['log', 'narr', 'Lucía mira el cuaderno, mira sus frascos y niega con la cabeza sin dejar de temblar. «Hoy no puedo», dice. «Vuelve cuando el sitio esté preparado y puedas prometerme que te quedarás hasta el final».']]) } });
      }
      if (know(s, 'verdad', 2) && !know(s, 'verdad', 3) && s.knowledgeDay && s.knowledgeDay.verdad < s.day) {
        o.push({ id: 'repasar_protocolo', label: 'Repasar el protocolo con lo que has dormido sobre ello', cost: 1, goto: 'laboratorio',
          effects: [['know', 'verdad', 3], ['fear', 4],
            ['log', 'narr', 'Repasas el protocolo en voz baja, paso a paso, y lo que ayer era una lista de horrores hoy encaja como una máquina: qué va primero, qué no puede tocarse y qué pasará si la puerta cede. Comprenderlo no lo hace menos terrible, pero ya no es un rumor con bata blanca.']] });
      }
      if (cadenaCura(s) && !s.cure.sintetizada) {
        o.push({ id: 'sintetizar', label: intentosSintesis(s) > 0
            ? 'Intentarlo otra vez, sabiendo lo que cuesta fallar'
            : 'Empezar el procedimiento y defender la puerta', cost: 2, goto: 'sintesis',
          requiresKnowledge: { verdad: 3 }, effects: [['flag', 'sintesisEnMarcha']] });
      } else if (know(s, 'verdad', 2) && !s.cure.sintetizada) {
        o.push({ id: 'sintetizar_bloqueado', label: 'Empezar el procedimiento', cost: 2, goto: 'laboratorio',
          requiresKnowledge: { verdad: 2 },
          blocked: 'Todavía falta ' + faltaCura(s).join(', ') + ', y empezar así solo serviría para perder lo poco que habéis reunido.',
          effects: [] });
      }
      var r = registrar(s, 'laboratorio', (s.flags.planLuciaConocido || know(s, 'verdad', 3))
        ? ['reactivos', 'vendas', null] : ['vendas', 'antibioticos', null], 'Registrar neveras y armarios');
      if (r) o.push(r);
      o.push({ id: 'subir_hospital', label: 'Subir al hospital', cost: 1, move: true, goto: 'hospital', effects: [['place', 'hospital']] });
      return cap5(o);
    },
  };
  SCENES.sintesis = {
    title: 'El procedimiento', place: 'laboratorio',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR! ¡PIIIP!', bubble: '¡No dejes que entren!' },
    text: function (s) {
      var quien = cientificaViva(s) ? 'Elena trabaja sin levantar la vista de la mesa, con la gorra roja calada y la voz contando pasos como quien cuenta escalones en la oscuridad.'
        : 'Lucía trabaja con la bata abrochada hasta arriba y la voz contando pasos en voz baja, como si cada número pudiera sujetar la mesa.';
      return 'La campana de extracción ruge sobre la mesa, los viales cambian de color bajo la luz azul y, como si la ciudad entera pudiera olerlo, algo empieza a golpear la puerta del sótano. Son golpes lentos y constantes, con ritmo de hambre y uñas contra la madera. ' + quien +
        ' Quien está en la mesa no puede parar ahora sin perderlo todo, así que defender la puerta te toca a ti. Si la puerta cede, no habrá mesa que salvar.';
    },
    options: function (s) {
      var o = [];
      var pulses = 10 + (intentosSintesis(s) > 0 ? 1 : 0) - (s.flags.labBarricado ? 1 : 0);
      var viaLucia = !cientificaViva(s) && luciaVia(s);
      o.push(combatOpt('defender_lab', 'Defender la puerta mientras trabajan', 1, {
        enemy: 'Muertos en la puerta del sótano', pulses: pulses, noisePlace: 'laboratorio', noise: 3,
        actions: [{ id: 'empujon', partial: 5, total: 8 }, { id: 'cuerpo', partial: 6, total: 10 },
          { id: 'esquiva', partial: 5, total: 8 }, { id: 'huida', partial: 5, total: 9 }],
        winGoto: 'final_cura', partialGoto: 'dosis_parcial', loseGoto: 'sintesis_fallida',
        winEffects: [['attempt', 'sintesis'], ['cure', 'sintetizada'], ['prepared', 'cura', true], ['fear', -10]],
        partialEffects: [['attempt', 'sintesis'], ['flag', 'dosisParcial'], ['health', -12], ['fear', 10],
          ['log', 'danger', 'La puerta aguanta a medias y la mesa se sacude justo en el paso que no admitía sacudidas. Lo que sale no es la cura entera, sino una dosis incompleta que tiembla en el vial como una promesa a medias.']],
        loseEffects: [['attempt', 'sintesis'], ['flag', 'sintesisFallida'], ['health', -20, 'Los muertos entraron en el sótano y sus manos frías te arrastraron lejos de la mesa antes de que pudieras cerrar la puerta.'],
          ['fear', 18]]
          .concat(viaLucia
            ? [['removeItem', 'reactivos'], ['flag', 'luciaHerida', true], ['flag', 'luciaReactivosPreparados', false]]
            : [['flag', 'muestraDanada', true], ['flag', 'elenaHerida', true]])
          .concat([['log', 'danger', viaLucia
            ? 'Los frascos de Lucía se rompen contra el suelo y ella sale de la mesa herida y llorando de rabia. El intento se ha consumido, y repetirlo exigirá frascos nuevos, curarla y volver a convencerla.'
            : 'El vial se agrieta contra la mesa y Elena sale herida de entre los cristales, con la gorra torcida y la rabia intacta. El intento se ha consumido, y repetirlo exigirá otro vial, curarla y defender mejor la puerta.']]),
      }));
      if (s.items.includes('tablones') && !s.flags.labBarricado) o.push({ id: 'barricar_lab', label: 'Barricar la puerta y ganar minutos', cost: 1, goto: 'sintesis',
        effects: [['removeItem', 'tablones'], ['flag', 'labBarricado'], ['fear', -8], ['noise', 'laboratorio', 2],
          ['log', 'narr', 'Clavas los tablones cruzados sobre la puerta y la madera cruje prometiendo aguantar un poco más; el martilleo, eso sí, resonará por los pasillos y llamará a todo lo que aún se mueva en el hospital.']] });
      if (s.day < 7) o.push({ id: 'abortar_sintesis', label: 'Abortar antes de empezar y salir con las piezas', cost: 1, goto: 'laboratorio',
        effects: [['fear', 8], ['log', 'narr', 'Sales por la puerta de servicio con las piezas apretadas contra el pecho y el ruido de los golpes alejándose a tu espalda. No habéis consumido el intento, pero la ciudad no os va a regalar muchas más tardes tranquilas.']] });
      else o.push({ id: 'abortar_final', label: 'Abortar: ya no hay mañana para esto', cost: 0, goto: 'final',
        effects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Abortaste el procedimiento al amanecer y saliste del sótano con los datos bajo el brazo, pero sin lo que la ciudad necesitaba.' }]] });
      return o;
    },
  };
  SCENES.dosis_parcial = {
    title: 'Una dosis a medias', place: 'laboratorio',
    art: { priority: 'descubrimiento', actors: [], ono: '¡PIIIP…', bubble: null },
    text: function (s) {
      return 'El vial final no tiene el azul limpio que debería tener, sino un color turbio que se mueve despacio, como si dudara. No es la cura de la ciudad y nadie en la mesa finge que lo sea: es una dosis incompleta, suficiente quizá para una persona, insuficiente para abrir el cordón. Fuera, la horda sigue gimiendo contra las paredes y el amanecer no va a esperar a que os pongáis de acuerdo sobre lo que vale una sola vida.';
    },
    options: function (s) {
      var o = [];
      o.push({ id: 'entregar_dosis_parcial', label: 'Usar la dosis en una sola persona y contar la verdad', cost: 0, goto: 'final',
        effects: [['finish', { id: 'cura_parcial', title: 'Una sola persona', cause: 'La dosis incompleta no salvó la ciudad. Devolvió a una persona a los suyos, que no es poco, y dejó una prueba que nadie pudo tapar del todo.' }]] });
      var puedeCompletar = s.day < 6 && cadenaCura(s);
      if (puedeCompletar) o.push({ id: 'completar_dosis', label: 'Guardar la dosis y preparar otro intento, pagando el precio', cost: 2, goto: 'laboratorio',
        effects: [['flag', 'dosisParcialGuardada'], ['fear', 8], ['tired', 8]]
          .concat(s.items.includes('comida') ? [['removeItem', 'comida']] : [['stat', 'promesas', 'volver al sótano a terminarlo']])
          .concat([['log', 'narr', 'Guardáis la dosis turbia en la nevera y os repartís la comida, el miedo y la lista de lo que habrá que reunir otra vez. Lo perdido no vuelve, y la próxima vez la puerta tendrá que aguantar mejor, pero todavía quedan días para intentarlo.']]) });
      else o.push({ id: 'completar_dosis_bloqueado', label: 'Completar la dosis con otro intento', cost: 0, goto: 'dosis_parcial',
        blocked: s.day >= 6
          ? 'Ya no queda tiempo de reunir piezas, curar a quien trabaja y defender la puerta otra vez antes del amanecer.'
          : 'Falta ' + faltaCura(s).join(', ') + ', y sin eso completar la dosis solo serviría para perder también la que tenéis.',
        effects: [] });
      o.push({ id: 'amanecer_dosis', label: 'Salir al amanecer con la dosis en el bolsillo', cost: 0, goto: 'amanecer_final', effects: [] });
      return o;
    },
  };
  SCENES.sintesis_fallida = {
    title: 'Cristales en el suelo', place: 'laboratorio',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡CRAC!', bubble: null },
    text: function (s) {
      return 'El sótano huele a desinfectante derramado y a sangre, y los cristales crujen bajo tus suelas con cada paso. El intento se ha perdido entre cristales y gemidos, y lo que falta ahora no es voluntad, sino piezas en buen estado, una persona curada y tiempo para defender mejor la puerta. La ciudad sigue cercada, la horda sigue aprendiendo vuestro olor y el amanecer, cuando llegue, no aceptará excusas.';
    },
    options: function (s) {
      var o = [];
      if (s.day < 7) {
        o.push({ id: 'reparar_cadena', label: 'Salir a reparar la cadena: piezas, persona y puerta', cost: 1, goto: 'hospital',
          effects: [['place', 'hospital'], ['fear', 6],
            ['log', 'narr', 'Subes al hospital con la lista de lo roto escrita en la cabeza: ' + faltaCura(s).join(', ') + '. Nada de eso se arregla solo, pero todo eso tiene un sitio y un precio en esta ciudad.']] });
        o.push({ id: 'entregar_datos', label: 'Entregar los datos a Sara y cerrar tu historia así', cost: 0, goto: 'final',
          effects: [['finish', { id: 'datos_sin_cura', title: 'Los datos', cause: 'No conseguiste terminar el procedimiento, pero los datos salieron del sótano en manos de quien sabía contarlos, y la ciudad no murió en silencio.' }]] });
      }
      o.push({ id: 'amanecer_fallida', label: 'Ir al amanecer con lo que quede', cost: 0, goto: 'amanecer_final', effects: [] });
      return o;
    },
  };
  SCENES.final_cura = {
    title: 'La cura', place: 'laboratorio',
    art: { priority: 'descubrimiento', actors: [], ono: '¡PIIIP! ✓', bubble: null },
    text: function (s) {
      var quien = cientificaViva(s) ? 'Elena se quita los guantes despacio, como quien se quita un peso de varios días, y por primera vez su gorra roja parece solo una gorra.'
        : 'Lucía se quita los guantes despacio y llora riéndose, con la foto de Andrés asomando del bolsillo de la bata.';
      return 'El vial final es de un azul tan limpio que parece mentira en esta ciudad cubierta de humo y de hedor. No es un milagro, sino algo mejor y más frágil: un procedimiento que funciona, una dosis que se puede replicar y una noticia que el ejército no podrá tapar si llega a las radios correctas. ' + quien +
        ' La ciudad sigue rodeada, pero por primera vez el cordón tiene una puerta, y lleva vuestros nombres.';
    },
    options: [
      { id: 'cerrar_cura', label: 'Entregar la cura y contar la historia entera', cost: 0, goto: 'final',
        effects: [['finish', { id: 'cura', title: 'La cura', cause: 'Completaste el procedimiento en el sótano del hospital, con la puerta aguantando y las manos que sabían hacerlo, y la ciudad cercada tuvo por fin una salida que nadie pudo tapar.' }]] },
    ],
  };

  SCENES.cerco = {
    title: 'El cordón militar', place: 'cerco',
    art: { priority: 'peligro', actors: ['soldado'], ono: '¡ALTO! ¡NO CRUCEN!', bubble: 'Nadie sale. Órdenes.' },
    text: function (s) {
      if (s.day < 2) return 'Todavía no hay un cordón que se pueda ver entero, solo una rotonda, un control de tráfico demasiado serio para la hora que es y militares de paisano que fingen mirar el móvil. La ciudad aún cree que puede salir de sí misma cuando quiera, y esa inocencia ya huele a pasado.';
      var base = 'Hay vallas, focos que ciegan, un blindado con el motor en marcha y soldados muy jóvenes con el miedo metido dentro del uniforme. El cordón no es un muro, sino una decisión tomada lejos de aquí y vestida con alambrada. Al otro lado se extiende la carretera vacía, y un altavoz repite que todo esto es por vuestra seguridad. Dentro, nadie se lo cree ya.';
      if (!routeDirect(s, 'cerco') && s.day < routeDay(s, 'cerco')) {
        base += ' Los turnos cambian cada pocas horas y los relevos llegan con órdenes distintas, así que lo que observes hoy puede no valer mañana; la vía no está cerrada, pero todavía no se deja leer.';
      }
      if (s.flags.oficialTeDebe && s.day >= 5 && !s.flags.paseConfirmado) {
        base += ' El oficial que te debe una mira el reloj de la garita más de lo normal, y entiendes sin que lo diga que su promesa caduca con el amanecer si no la confirmáis antes.';
      }
      return base;
    },
    options: function (s) {
      var o = [];
      if (s.day >= 2) {
        var turnosFiables = routeDirect(s, 'cerco') || s.day >= routeDay(s, 'cerco');
        o.push({ id: 'observar_cerco', label: turnosFiables
            ? 'Observar los turnos y los puntos débiles'
            : 'Observar unos turnos que no dejan de cambiar', cost: 2, goto: 'cerco',
          effects: turnosFiables
            ? [['flag', 'conocesCerco'], ['know', 'cerco', 2], ['know', 'militares', 1], ['prepared', 'cerco', true],
              ['clue', 'El cordón militar se cerrará del todo al amanecer, con más focos y órdenes peores.'],
              ['log', 'narr', 'Observando los relevos entiendes qué focos ciegan de verdad, qué tramo queda en sombra y cuándo el cordón se cerrará del todo al amanecer. Saberlo no abre la valla, pero convierte la huida en un plan y no en una apuesta.']]
            : [['know', 'cerco', 1], ['know', 'militares', 1], ['flag', 'cercoTurnosCambian'], ['fear', 6],
              ['log', 'narr', 'Cuentas relevos, focos y sombras, y cuando crees tener el patrón, llega un camión y lo cambia todo otra vez. Has aprendido el cordón a medias, que es otra forma de decir que tendrás que volver a mirarlo cuando los turnos se asienten.']] });
        if (!s.flags.oficialTeDebe) {
          var oficialAusente = !routeDirect(s, 'militares') && s.day < routeDay(s, 'militares');
          if (oficialAusente) o.push({ id: 'negociar_cerco_bloqueado', label: 'Negociar con el oficial de la valla', cost: 1, goto: 'cerco',
            blocked: 'El oficial que manda aquí todavía no ha llegado y los soldados de la garita no negocian nada que no venga firmado de fuera.',
            effects: [] });
          else o.push({ id: 'negociar_cerco', label: know(s, 'verdad', 2)
              ? 'Negociar con el oficial: lo que sabes por una salida'
              : 'Negociar con el oficial: información por salida', cost: 1, goto: 'cerco',
            check: { label: 'Persuasión (oficial de la valla)', base: 30, threshold: 66,
              bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' },
                { flag: 'conocesCerco', value: 12, label: 'conoces sus turnos' },
                { flag: 'almacenPista', value: 12, label: 'sabes qué escapó de la planta' }],
              successGoto: 'cerco', failGoto: 'cerco',
              successEffects: [['flag', 'oficialTeDebe'], ['know', 'militares', 2], ['know', 'cerco', 1],
                ['prepared', 'militares', true], ['rumor', 1],
                ['log', 'narr', 'El oficial se acerca a la valla y baja la voz para que no lo oigan sus propios soldados. «Si traes algo que de verdad valga la pena, miraré a otro lado una vez, solo una», dice. «Y no tardes en confirmarlo, porque las promesas aquí caducan con el amanecer».']],
              failEffects: [['know', 'militares', 1], ['fear', 8],
                ['log', 'narr', 'El oficial niega sin mirarte del todo y repite que nadie sale, que son órdenes, como quien necesita escuchárselo a sí mismo para seguir creyéndoselo.']] } });
        } else if (!s.flags.paseConfirmado) {
          o.push({ id: 'confirmar_pase', label: s.items.includes('comida')
              ? 'Confirmar lo prometido y dejarle comida a la garita'
              : 'Confirmar lo prometido antes de que caduque', cost: 1, goto: 'cerco',
            effects: [['flag', 'paseConfirmado'], ['know', 'militares', 2], ['prepared', 'militares', true]]
              .concat(s.items.includes('comida') ? [['removeItem', 'comida']] : [['stat', 'promesas', 'no nombrar al oficial']])
              .concat([['log', 'narr', 'El oficial asiente una sola vez junto a la valla, sin bajar la visera ni decir palabra. No es una promesa escrita en ningún sitio, pero en una ciudad cercada un gesto confirmado vale casi tanto como una llave.']]) });
        }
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
      return 'La noche cae de golpe sobre la ciudad cercada y te alcanza en ' + E.placePhrase(s, s.place) + ', porque en la oscuridad los gemidos se escuchan antes de ver de dónde vienen. ' +
        (seguro ? 'Donde estás puedes dormir con la puerta cerrada y alguien de guardia al otro lado, y tu cuerpo lo sabe, porque empieza a apagarse solo en cuanto te sientas.' :
          'Donde estás no es un buen sitio para dormir: fuera, los ruidos ya no son de gente viva. Dormir aquí es una apuesta contra la horda, y aguantar despierto hasta el amanecer es otra todavía peor.') +
        ' Cuando amanezca será el día ' + (s.day + 1) + (s.day + 1 >= 7 ? ', el amanecer en el que todo se decide de una vez.' : ' de una ciudad que cada mañana amanece un poco menos ciudad.') +
        (s.day >= 5 && s.flags.elenaHerida ? ' En el hospital, Elena duerme herida y nadie sabe si mañana podrá levantarse, así que curarla ya no puede esperar a que sobre tiempo.' : '') +
        (s.day >= 5 && s.flags.luciaHerida ? ' En la farmacia, Lucía descansa herida entre las estanterías, y su plan se apaga con ella si nadie la cura antes del amanecer.' : '') +
        (s.day >= 5 && s.flags.oficialTeDebe && !s.flags.paseConfirmado ? ' La promesa del oficial de la valla caduca con la luz si no la confirmáis, y los dos lo sabéis.' : '') +
        (s.day >= 5 && s.flags.cuadernoDanado ? ' El cuaderno dañado espera en tu mochila con las páginas pegadas, recordándote que un papel mojado también puede cerrar una historia.' : '');
    },
    options: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' || (s.flags.refugioFarmacia && s.place === 'farmacia');
      var o = [
        { id: 'dormir', label: seguro ? 'Dormir aquí, a salvo' : 'Dormir aquí, sea lo que sea', cost: 0, goto: '__return__',
          effects: [['sleep', seguro ? 'seguro' : (s.place === 'casa' || s.place === 'farmacia' ? 'regular' : 'intemperie')]] },
      ];
      if (s.day < 6 && s.flags.nocheRobada !== s.day) o.push({ id: 'seguir_despierto', label: 'Seguir despierto unas horas más (miedo y errores)', cost: 0, goto: '__return__',
        effects: [['actions', 4], ['fear', 12], ['tired', 20], ['health', -4, 'Tu cuerpo, exhausto y sin dormir, dijo basta en mitad de la noche y te obligó a sentarte contra la pared.'], ['log', 'mech', 'Le robas unas horas a la noche a fuerza de café frío y de miedo, y cada ruido de la calle te mantiene despierto un poco más; mañana tu cuerpo te pasará la factura entera.']] });
      return o;
    },
  };

  // ================= BEATS DEL DIRECTOR =================
  SCENES.beat_furgonetas = {
    title: 'Por lo tanto… las furgonetas', place: 'calle',
    art: { priority: 'descubrimiento', actors: ['sara'], ono: '¡CLIC!', bubble: '¿Has visto eso? ¡Grábalo!' },
    text: 'Tres furgonetas sin rotular cruzan la calle en convoy, demasiado despacio para ser tráfico normal y demasiado deprisa para ser cualquier otra cosa inocente. Sara, la periodista, las graba con el móvil desde el portal, con la respiración contenida. «Esto no es un incidente», dice sin dejar de grabar. «Esto es gente sacando algo sin querer que lo veamos». Una de las furgonetas lleva el logotipo tapado con cinta adhesiva, como si alguien hubiera querido borrar su nombre con prisa.',
    options: [
      { id: 'seguir_furgonetas', label: 'Seguir el convoy hasta el polígono', cost: 2, goto: 'poligono',
        effects: [['clue', 'Un convoy de furgonetas sin rotular se dirigía hacia la planta con el logotipo tapado con cinta.'], ['place', 'poligono'], ['fear', 5]] },
      { id: 'hablar_sara_beat', label: 'Quedarte con Sara y comparar notas', cost: 1, goto: '__return__',
        effects: [['met', 'sara'], ['flag', 'hablasteSara'], ['know', 'verdad', 1], ['rumor', 2], ['clue', 'Sara tenía una fuente dentro de la planta que dejó de contestar la noche del escape.'], ['trust', 'sara', 10]] },
      { id: 'ignorar_furgonetas', label: 'Ignorarlo. Hoy ya has tenido suficiente', cost: 1, goto: '__return__',
        effects: [['fear', 4], ['log', 'info', 'Apartas la mirada del convoy y sigues con tu día como si nada hubiera pasado, aunque sabes que es otra señal que dejas escapar y que la ciudad no te lo va a perdonar gratis.']] },
    ],
  };
  SCENES.beat_brote = {
    title: 'Pero… el brote', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR! ¡CORRE!', bubble: null },
    text: 'El brote estalla en plena calle y la ciudad ya no finge normalidad. En la esquina, un hombre con la gorra de la planta se abalanza sobre un repartidor que grita que lo conoce, que es su primo y que le suelte, por favor. Pero ya no es su primo: es carne muerta con la cara de su primo, y muerde sin prisa y sin hambre, como quien cumple un encargo. La gente echa a correr en todas direcciones y tú estás demasiado cerca para fingir que no lo has visto.',
    options: [
      combatOpt('pelea_brote', 'Interponerte: empujar, golpear, lo que sea', 1, {
        enemy: 'El primer zombi, a plena luz', pulses: 7, noisePlace: 'calle', noise: 3,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: '__return__', partialGoto: '__return__', loseGoto: 'casa',
        winEffects: [['stat', 'ayudaste', 'el repartidor de la esquina'], ['fear', -4]],
        partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -16, 'El primer zombi te alcanzó en plena calle y sus dientes te rozaron la ropa antes de que pudieras empujarlo.'], ['fear', 16], ['place', 'casa']],
      }),
      { id: 'huir_brote', label: 'Correr. Hoy no eres un héroe', cost: 1, goto: '__return__',
        effects: [['fear', 12], ['tired', 10], ['log', 'narr', 'Corres con los demás sin mirar atrás, mientras el grito del repartidor se corta de una forma brusca y húmeda que sabes que no vas a olvidar nunca.']] },
      { id: 'mirar_brote', label: 'Quedarte mirando: necesitas entenderlo', cost: 1, goto: '__return__',
        effects: [['clue', 'Los mordidos se levantan en cuestión de horas, porque la mordida contagia.'], ['know', 'verdad', 1], ['fear', 14],
          ['log', 'narr', 'Te quedas mirando un segundo de más y aprendes algo horrible y útil: no muerden por hambre. Muerden para contagiar, y cada mordida es una sentencia que camina.']] },
    ],
  };
  SCENES.beat_cerco = {
    title: 'Por lo tanto… el cordón', place: 'calle',
    art: { priority: 'descubrimiento', actors: ['soldado'], ono: '¡ATENCIÓN!', bubble: 'La ciudad queda en cuarentena.' },
    text: 'Al amanecer, los altavoces del ejército despiertan al barrio entero con una frase que se repite hasta perder el sentido: la ciudad queda en cuarentena, nadie entra y nadie sale, y todo es por vuestra seguridad. En la rotonda ya han levantado vallas y focos que barren las fachadas, y Marta, desde la puerta del bar con la cuchara en la mano, lo resume mejor que ningún altavoz: «Nos han encerrado con el problema dentro y han tirado la llave fuera».',
    options: function (s) {
      var o = [
        { id: 'ir_cerco_beat', label: 'Ir a ver el cordón con tus propios ojos', cost: 2, goto: 'cerco',
          effects: [['place', 'cerco'], ['know', 'cerco', 1], ['know', 'militares', 1], ['clock', 'cerco', 2]] },
        { id: 'organizar_beat', label: 'Ayudar a organizar el barrio: refugios y turnos', cost: 2, goto: '__return__',
          effects: [['know', 'refugio', 1], ['know', 'cerco', 1], ['trust', 'marta', 12], ['trust', 'lucia', 8],
            ['stat', 'ayudaste', 'el barrio el día del cordón'], ['fear', -8]] },
      ];
      if (know(s, 'verdad', 2)) o.push({ id: 'buscar_gorra_beat', label: 'Buscar a la técnica de la gorra roja', cost: 2, goto: 'hospital',
        requiresKnowledge: { verdad: 2 }, effects: [['place', 'hospital']] });
      else if (know(s, 'verdad', 1)) o.push({ id: 'contrastar_rumor_beat', label: 'Contrastar el rumor con quien lo haya oído también', cost: 1, goto: '__return__',
        requiresKnowledge: { verdad: 1 },
        effects: [['fear', 4], ['log', 'narr', 'Tres vecinos cuentan tres versiones del mismo miedo y una cuarta que podría ser verdad, pero ninguna encaja entera con la tuya. El rumor sigue siendo rumor, y la ciudad cercada se llena de puertas que nadie sabe si abrir.']] });
      return o;
    },
  };
  SCENES.beat_convivencia = {
    title: 'Por lo tanto… aprender a convivir', place: 'colegio',
    art: { priority: 'npc', actors: ['marta', 'sara'], ono: '¡TOC TOC!', bubble: 'Aquí se duerme por turnos. Y se reparte por turnos.' },
    text: 'En el día 3, el gimnasio del colegio huele a sopa aguada, a mantas húmedas y a lejía de fregar los baños entre turno y turno. Marta ha escrito los turnos de guardia y de cocina en la pizarra, bajo la lista de raciones, y Sara apunta los nombres de quienes han llegado durante la noche con la libreta apoyada en las rodillas. Entonces llaman a la puerta con los nudillos, despacio, como llama quien teme que al otro lado ya no quede nadie vivo: es una familia del bloque de al lado, con una niña dormida en brazos y una mochila vacía. «Si entran, la comida dura menos», dice un hombre desde su colchoneta, sin levantar la voz. Marta te mira a ti antes de contestar, con la cuchara en la mano: «Aquí nadie sobra, pero tampoco sobra nada, así que dime tú cómo lo repartimos».',
    options: function (s) {
      var tieneComida = s.items.includes('comida');
      return [
        { id: 'convivencia_turno', label: 'Apuntarte a la guardia y a la cocina', cost: 2, goto: '__return__',
          effects: [['flag', 'convivenciaTurno'], ['know', 'refugio', 2], ['prepared', 'refugio', true], ['trust', 'marta', 12], ['trust', 'sara', 8], ['fear', -8], ['tired', 6],
            ['stat', 'ayudaste', 'el refugio en la convivencia'],
            ['log', 'narr', 'Pasas la tarde fregando ollas, repartiendo agua y haciendo guardia junto a la puerta mientras la familia nueva se instala entre las colchonetas. Marta lo apunta todo en su libreta, también tu nombre, y dice: «Quien ayuda hoy, mañana no cena solo».']] },
        { id: 'convivencia_compartir', label: tieneComida ? 'Compartir tu comida y que entren' : 'Defender que entren y repartir las raciones', cost: 1, goto: '__return__',
          effects: [['flag', 'convivenciaAbierta'], ['know', 'refugio', 2], ['prepared', 'refugio', true], ['trust', 'marta', 8], ['trust', 'sara', 10], ['fear', -4],
            ['stat', 'ayudaste', 'la familia que llegó al refugio']].concat(tieneComida ? [['removeItem', 'comida']] : [['tired', 6]]).concat([
            ['log', 'narr', tieneComida
              ? 'Dejas tu comida sobre la mesa común y la niña se despierta con el olor de la sopa, mirándote como si hubieras hecho un truco de magia. Sara lo escribe en su libreta y murmura: «Esto, cuando todo acabe, va a importar más que los titulares».'
              : 'Defiendes en voz alta que la puerta se abra y que las raciones se repartan entre todos, aunque toquen a menos. Marta asiente y sirve la primera cucharada a la niña, y el hombre de la colchoneta baja la mirada y le hace sitio sin decir nada.']]) },
        { id: 'convivencia_apartado', label: 'Guardar lo tuyo y dormir apartado', cost: 1, goto: '__return__',
          effects: [['flag', 'convivenciaApartado'], ['know', 'refugio', 1], ['trust', 'marta', -8], ['fear', -4], ['tired', -10],
            ['log', 'narr', 'Te apartas a un rincón del gimnasio con tus cosas bien pegadas al cuerpo y duermes de un tirón, como no dormías desde que empezó todo. Al despertar, la familia nueva ya forma parte del refugio y Marta te sirve la sopa sin mirarte, que en su idioma es una frase entera.']] },
      ];
    },
  };
  SCENES.beat_elena_llega = {
    title: 'Por lo tanto… una gorra roja', place: 'hospital',
    art: { priority: 'npc', actors: ['elena'], ono: null, bubble: '¿Me estabas buscando?' },
    text: function (s) {
      return 'Entre las camillas del hospital aparece por fin una gorra roja, con ojeras de varios días sin dormir y la ropa de quien ha dormido escondida o retenida. ' +
        (!routeDirect(s, 'cura')
          ? 'Llega tarde porque la planta y el cordón la han tenido vigilada, sin acceso y sin manera segura de cruzar la ciudad, y se disculpa sin disculparse: «Si esperabas que apareciera el primer día, ellos también lo esperaban».'
          : 'Lleva días ayudando donde puede y escondiéndose donde debe, y al verte buscarla entiende antes de que hables que ya sabes lo suficiente para que esconder el nombre no sirva de nada.');
    },
    options: [
      { id: 'hablar_elena_llega', label: 'Hablar con ella, sin rodeos', cost: 1, goto: 'elena_cura',
        requiresKnowledge: { verdad: 2 }, effects: [['met', 'elena'], ['know', 'elena', 2], ['flag', 'hablasteElena']] },
      { id: 'dejar_elena_llega', label: 'Dejarla trabajar y volver luego', cost: 1, goto: '__return__',
        effects: [['met', 'elena'], ['know', 'elena', 2], ['flag', 'hablasteElena'], ['fear', 4],
          ['log', 'narr', 'La gorra roja se pierde entre las camillas ayudando a quien puede, y sabes que podrás volver a buscarla en el hospital cuando traigas algo más que preguntas.']] },
    ],
  };
  SCENES.beat_fractura = {
    title: 'Pero… la fractura', place: 'hospital',
    art: { priority: 'peligro', actors: ['elena', 'zombi'], ono: '¡ELENA!', bubble: '¡La taquilla! ¡Mis papeles!' },
    text: 'El hospital pierde una planta entera antes de que la megafonía termine su frase de calma: un paciente que figuraba como estable se levanta en la sala de espera con los ojos blancos y el pánico hace el resto, entre camillas volcadas y gritos que se pisan. Elena queda atrapada al fondo, con su gorra roja visible sobre la multitud que empuja. Te ve entre la gente y grita por encima del ruido: «¡La taquilla, acuérdate de la taquilla! ¡Si no salgo de aquí, coge mi cuaderno!»',
    options: function (s) {
      var evidencia = s.items.includes('muestra') || s.items.includes('cuaderno');
      return [
        combatOpt('rescatar_elena', 'Abrirte paso hasta Elena', 1, {
          enemy: 'La sala de espera se levanta', pulses: 9, noisePlace: 'hospital', noise: 3,
          actions: [{ id: 'empujon', partial: 5, total: 8 }, { id: 'cuerpo', partial: 6, total: 10 },
            { id: 'esquiva', partial: 5, total: 8 }, { id: 'huida', partial: 5, total: 9 }],
          winGoto: 'hospital', partialGoto: 'hospital', loseGoto: 'calle',
          winEffects: [['trust', 'elena', 25], ['stat', 'ayudaste', 'Elena en el hospital'], ['flag', 'elenaRescatada']]
            .concat(evidencia ? [['cure', 'cientifica'], ['know', 'verdad', 3], ['prepared', 'cientifica', true]] : [])
            .concat([['log', 'narr', evidencia
              ? 'La sacas de entre las camillas a empujones, con su gorra roja torcida y la respiración rota. Al ver lo que llevas en la mochila, Elena asiente con gravedad: «Vale. A partir de ahora tú mandas y yo trabajo».'
              : 'La sacas de entre las camillas a empujones, con su gorra roja torcida y la respiración rota. «Gracias», dice, agarrándose a tu brazo. «Ahora tráeme las piezas y hablaremos de si esto tiene arreglo».']]),
          partialEffects: [['health', -12], ['fear', 12], ['trust', 'elena', 15], ['flag', 'elenaRescatada'], ['flag', 'elenaHerida', true],
            ['log', 'danger', 'Sales con Elena a cuestas, pero ella sale herida y tú sales tocado, entre camillas volcadas y gemidos. Una científica herida no podrá trabajar hasta que alguien la cure y la deje descansar.']],
          loseEffects: [['health', -20, 'La sala de espera convertida en horda te venció a empujones y arañazos, y saliste del hospital sangrando y sin Elena.'], ['fear', 18], ['place', 'calle'],
            ['npcAlive', 'elena', false], ['cure', 'cientifica', false],
            ['log', 'danger', 'Elena no consigue salir del hospital y su gorra roja desaparece entre la multitud que gime. Su cuaderno sigue guardado en la taquilla, así que la historia no muere con ella, aunque a partir de ahora todo será más difícil y más triste.']],
        }),
        { id: 'cuaderno_beat', label: 'Ir a por el cuaderno de la taquilla', cost: 1, goto: 'hospital',
          effects: [['item', 'cuaderno'], ['cure', 'cuaderno'], ['know', 'elena', 2], ['npcAlive', 'elena', false],
            ['cure', 'cientifica', false], ['fear', 14]]
            .concat(!routeDirect(s, 'cura') ? [['flag', 'cuadernoDanado', true]] : [])
            .concat([['log', 'danger', !routeDirect(s, 'cura')
              ? 'Coges el cuaderno de entre las bolsas mojadas de la taquilla revuelta, con las páginas pegadas y la tinta corrida, mientras detrás de ti la sala de espera se apaga entre gemidos. Habrá que reconstruirlo con Lucía si quieres que sirva de algo.'
              : 'Coges el cuaderno de la taquilla y también su gorra roja de repuesto, mientras detrás de ti la sala de espera se apaga entre gemidos. Si esto sigue adelante, tendrá que ser Lucía quien lo intente con estos datos.']]) },
        { id: 'huir_fractura', label: 'Huir del hospital', cost: 1, goto: 'calle',
          effects: [['npcAlive', 'elena', false], ['cure', 'cientifica', false], ['know', 'elena', 2], ['fear', 16], ['place', 'calle'],
            ['log', 'danger', 'Corres fuera del hospital sin mirar atrás, y la gorra roja de Elena se queda perdida entre la multitud. Su cuaderno, guardado en la taquilla, esperará a quien se atreva a volver a por él.']] },
      ];
    },
  };
  SCENES.beat_crisis_hospital = {
    title: 'Pero… el hospital se rompe', place: 'hospital',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR!', bubble: null },
    text: function (s) {
      return 'Primero se oye una camilla volcándose y después ya no se distingue nada: un paciente que figuraba como estable se ha levantado en la sala de espera con los ojos blancos, y el pánico empuja a la gente entre gritos que se pisan. ' +
        (know(s, 'verdad', 2)
          ? 'Buscas una gorra roja entre la multitud y no la encuentras, porque quien se llevó los papeles todavía no ha aparecido o ya no puede aparecer. La crisis no espera a que la historia se ordene, y eso también es una respuesta.'
          : 'Nadie sabe explicar qué ha pasado ni quién debería saberlo, y la sala se vacía entre empujones, vendas pisoteadas y un gemido que ya no se corta con la megafonía.');
    },
    options: function (s) {
      var o = [
        combatOpt('ayudar_crisis_hospital', 'Abrirte paso y sacar a quien puedas', 1, {
          enemy: 'La sala de espera se levanta', pulses: 9, noisePlace: 'hospital', noise: 3,
          actions: [{ id: 'empujon', partial: 5, total: 8 }, { id: 'cuerpo', partial: 6, total: 10 },
            { id: 'esquiva', partial: 5, total: 8 }, { id: 'huida', partial: 5, total: 9 }],
          winGoto: 'hospital', partialGoto: 'hospital', loseGoto: 'calle',
          winEffects: [['stat', 'ayudaste', 'la crisis del hospital'], ['know', 'refugio', 1], ['fear', -4]],
          partialEffects: [['health', -12], ['fear', 12]],
          loseEffects: [['health', -18, 'La sala de espera convertida en horda te venció a empujones y saliste del hospital sangrando y sin nadie a cuestas.'], ['fear', 16], ['place', 'calle']],
        }),
        { id: 'huir_crisis_hospital', label: 'Huir del hospital', cost: 1, goto: 'calle',
          effects: [['fear', 14], ['place', 'calle'],
            ['log', 'narr', 'Corres fuera del hospital sin mirar atrás, con la megafonía repitiendo calma sobre los gemidos. La ciudad cercada acaba de perder otro sitio donde fingir que alguien manda.']] },
      ];
      if (know(s, 'verdad', 2) && !s.items.includes('cuaderno')) o.push({ id: 'buscar_papeles_crisis', label: 'Buscar los papeles entre las camillas volcadas', cost: 2, goto: 'hospital',
        requiresKnowledge: { verdad: 2 },
        effects: [['flag', 'taquillaPista'], ['know', 'elena', 2], ['noise', 'hospital', 2], ['fear', 10],
          ['log', 'narr', 'Entre las camillas encuentras una gorra roja de repuesto y una etiqueta de taquilla arrancada, con un nombre escrito a mano que por fin puedes leer. Los papeles siguen guardados, pero ya sabes de quién son y dónde duermen.']] });
      return o;
    },
  };
  SCENES.beat_sara = {
    title: 'Por lo tanto… Sara te busca', place: null,
    art: { priority: 'npc', actors: ['sara'], ono: null, bubble: 'Te he estado buscando. Escucha.' },
    text: function (s) {
      return 'Sara te encuentra donde estés, con la libreta empapada por la humedad de la calle y la grabadora en alto, como una antorcha pequeña. ' +
        (know(s, 'verdad', 1)
          ? '«He contrastado mis notas con lo que tú ya has oído y las piezas encajan demasiado bien para seguir llamándolo rumor», dice sin darte tiempo a saludar. «Pero mi fuente sigue siendo mi fuente, así que si quieres que lo pongamos en común, tendrás que pagar el precio de protegerla».'
          : '«Llevo días juntando furgonetas, horas y silencios, y todo apunta a la planta», dice sin darte tiempo a saludar. «No sé qué escapó de ahí dentro, pero sé que nadie de arriba quiere que lo sepamos, y eso ya es una historia».');
    },
    options: function (s) {
      var coste = s.items.includes('comida')
        ? [['removeItem', 'comida']] : [['stat', 'promesas', 'proteger la grabación de Sara'], ['fear', 6]];
      var o = [];
      if (!know(s, 'verdad', 2)) o.push({ id: 'pedir_sara_beat', label: s.items.includes('comida')
          ? 'Compartir tu comida y contrastar las notas con Sara'
          : 'Prometerle proteger su grabación y contrastar las notas', cost: 1, goto: '__return__',
        check: { label: 'Persuasión (notas de Sara)', npc: 'sara', base: 40, threshold: s.items.includes('comida') ? 56 : 62,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' },
            { flag: 'almacenPista', value: 10, label: 'ya oíste lo del almacén' }],
          successGoto: '__return__', failGoto: '__return__',
          successEffects: coste.concat([['know', 'verdad', 2], ['know', 'elena', 1], ['cure', 'verdad'],
            ['flag', 'saraConfirmo'], ['flag', 'saraTeEmpujo'], ['trust', 'sara', 14],
            ['log', 'narr', 'Sara contrasta horas, matrículas y el último mensaje de su fuente, y las piezas encajan con un clic que da miedo: algo escapó de la planta, quedó guardado en frío en el almacén lateral y una técnica de gorra roja se llevó unos papeles que otros querían quemar. «El nombre no te lo doy todavía», dice, cerrando la libreta.']]),
          failEffects: coste.concat([['trust', 'sara', -4], ['flag', 'saraTeEmpujo'],
            ['log', 'narr', 'Sara cierra la libreta con un golpe seco. «Protejo a mi fuente», dice, «y tú todavía no me has dado una razón para dejar de hacerlo». Fuera, la planta sigue ahí, con las luces encendidas y nadie explicando nada.']]) } });
      o.push({ id: 'rechazar_sara', label: 'Rechazarlo: quieres salir, no salvar la ciudad', cost: 1, goto: '__return__',
        effects: [['trust', 'sara', -15], ['fear', 6], ['flag', 'saraTeEmpujo'],
          ['log', 'narr', 'Sara te mira como se mira un titular triste antes de imprimirlo. «Entonces corre todo lo que quieras», dice, «pero el cordón no tiene puerta y tú lo sabes tan bien como yo».']] });
      return o;
    },
  };
  SCENES.beat_preparacion = {
    title: 'Pero… preparar el final', place: 'bar',
    art: { priority: 'npc', actors: ['marta', 'sara'], ono: '¡TOC TOC!', bubble: 'Hoy se prepara todo. Mañana ya veremos.' },
    text: function (s) {
      var memoria = s.flags.convivenciaTurno || s.flags.convivenciaAbierta
        ? 'La gente del refugio te hace sitio en la mesa sin preguntar, porque todavía recuerdan quién ayudó cuando la comida empezó a faltar y quién defendió que la puerta se abriera.'
        : s.flags.convivenciaApartado
          ? 'La gente del refugio te deja un hueco en la mesa, pero es un hueco estrecho, y Marta te mira como se mira a quien durmió apartado mientras los demás repartían lo poco que había.'
          : 'La gente del refugio te hace sitio en la mesa entre latas, pilas y vendas ordenadas como si fueran la carta del día.';
      var plan = know(s, 'verdad', 2)
        ? ' Sara lee en voz baja lo que falta para terminar lo de la planta y lo que sobra para huir, sin nombrar a nadie que no deba ser nombrado delante de la patrulla.'
        : ' Sara lee en voz alta lo que falta para salir, para quedarse y para negociar, y cada vecino escucha la lista que más miedo le da.';
      var perdidas = '';
      if (s.flags.elenaHerida) perdidas += ' En el hospital, Elena sigue herida, y su crisis ya no es un aviso: es una pieza del plan que se apaga si nadie la cura hoy.';
      if (s.flags.luciaHerida) perdidas += ' En la farmacia, Lucía descansa herida entre las estanterías, y su plan se apaga con ella si nadie la cura hoy.';
      if (s.flags.oficialTeDebe && !s.flags.paseConfirmado) perdidas += ' La promesa del oficial caduca con el amanecer si no la confirmáis, y Marta lo apunta en la libreta como quien apunta una deuda.';
      return 'El bar de Marta se ha convertido en una mesa de trueque y de planes, con el olor de la sopa mezclado con el de la lejía y el humo que entra cada vez que se abre la puerta. ' + memoria + plan +
        ' Entonces una patrulla militar golpea el cristal desde la calle, porque el oficial quiere hablar con quien represente al barrio, y algunos vecinos ya murmuran que entregar lo que se sabe podría comprar una salida.' + perdidas +
        ' Marta golpea la barra con la cuchara y te mira: «Hoy se prepara el final, cariño, así que elige bien qué preparamos, porque aquí ya nadie regala nada».';
    },
    options: function (s) {
      var o = [];
      // Revisar el plan no regala la pieza clave: solo ayuda si conoces el
      // plan o a la persona, y conseguirla cuesta comida, promesa o riesgo.
      if (know(s, 'verdad', 2)) {
        var faltaReactivos = !s.items.includes('reactivos') &&
          (s.flags.planLuciaConocido || know(s, 'verdad', 3)) && s.npcs.lucia.alive && s.npcs.lucia.met;
        if (faltaReactivos) {
          var costeFrascos = s.items.includes('comida')
            ? [['removeItem', 'comida']] : [['stat', 'promesas', 'devolver el favor del trueque'], ['fear', 6]];
          o.push({ id: 'preparacion_frascos', label: s.items.includes('comida')
              ? 'Cambiar tu comida por los frascos que Lucía necesita'
              : 'Prometer un favor grande por los frascos que Lucía necesita', cost: 2, goto: '__return__',
            requiresKnowledge: { verdad: 2 },
            check: { label: 'Trueque (frascos para Lucía)', base: 40, threshold: 56,
              bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' },
                { flag: 'convivenciaTurno', value: 10, label: 'el refugio te respalda' },
                { flag: 'convivenciaAbierta', value: 10, label: 'el refugio te respalda' }],
              successGoto: '__return__', failGoto: '__return__',
              successEffects: costeFrascos.concat([['item', 'reactivos'], ['flag', 'planCuraRevisado'],
                ['prepared', 'reactivosLucia', true], ['trust', 'sara', 8],
                ['log', 'narr', 'Del trueque salen unos frascos envueltos para que no tintineen, y Marta los empuja hacia ti sin hacer preguntas. «Para Lucía», dice, «y que conste que hoy nadie te ha regalado nada».']]),
              failEffects: costeFrascos.concat([['fear', 6],
                ['log', 'narr', 'El dueño de los frascos niega despacio y se los guarda otra vez bajo la mesa. «Sin un plan claro no salen de aquí», dice, y vuelve a sentarse sobre su caja como quien guarda un tesoro que no sabe gastar.']]) } });
        } else {
          o.push({ id: 'preparacion_plan_cura', label: 'Revisar el plan, pieza a pieza, con Sara', cost: 2, goto: '__return__',
            requiresKnowledge: { verdad: 2 },
            effects: [['flag', 'planCuraRevisado'], ['trust', 'sara', 10], ['fear', -6], ['tired', 4],
              ['log', 'narr', 'Sara despliega su libreta sobre la barra y repasáis en voz baja lo que falta: ' + faltaCura(s).join(', ') + '. Revisar el plan no trae ninguna pieza a la mesa, pero evita descubrir mañana, con la horda en la puerta, que la pieza importante era otra.']] });
        }
      } else {
        o.push({ id: 'preparacion_plan_salida', label: 'Revisar las salidas que sí conoces', cost: 1, goto: '__return__',
          effects: [['know', 'cerco', 1], ['know', 'refugio', 1], ['know', 'vehiculo', 1], ['fear', -4],
            ['log', 'narr', 'Repasáis el cordón, el refugio y el rumor de un conductor que guarda una salida en vehículo, sin que nadie pueda prometer que alguna de esas puertas se abra. Preparar lo conocido no es rendirse: es no llegar al amanecer con las manos vacías.']] });
      }
      if (!s.flags.oficialTeDebe) o.push({ id: 'preparacion_negociar_patrulla', label: 'Hablar con la patrulla en nombre del barrio', cost: 1, goto: '__return__',
        check: { label: 'Persuasión (patrulla del cordón)', base: 32, threshold: 64,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'conocesCerco', value: 10, label: 'conoces sus turnos' },
            { flag: 'convivenciaTurno', value: 10, label: 'el refugio te respalda' }, { flag: 'convivenciaAbierta', value: 10, label: 'el refugio te respalda' },
            { flag: 'mesaComun', value: 6, label: 'te sentaste a la mesa común' },
            { flag: 'almacenPista', value: 10, label: 'sabes qué escapó de la planta' }],
          successGoto: '__return__', failGoto: '__return__',
          successEffects: [['flag', 'oficialTeDebe'], ['know', 'militares', 2], ['know', 'cerco', 1],
            ['prepared', 'militares', true], ['rumor', 1], ['trust', 'marta', 8],
            ['log', 'narr', 'El oficial escucha con la visera baja y, cuando sus soldados miran hacia la rotonda, baja la voz. «Si traes algo que de verdad valga la pena, miraré a otro lado una vez», dice. «Y confírmalo antes del amanecer, porque las promesas aquí caducan con la luz».']],
          failEffects: [['know', 'militares', 1], ['fear', 8], ['trust', 'marta', -4],
            ['log', 'narr', 'El oficial niega sin bajar la visera y la patrulla se aleja calle abajo entre el ruido de las botas. Sara cierra la libreta de golpe y murmura que el cordón, de momento, no tiene puerta para vosotros.']] } });
      else if (!s.flags.paseConfirmado) o.push({ id: 'preparacion_confirmar_cerco', label: 'Confirmar con la patrulla lo prometido, antes de que caduque', cost: 1, goto: '__return__',
        effects: [['flag', 'paseConfirmado'], ['flag', 'planCercoRevisado'], ['know', 'militares', 2],
          ['prepared', 'militares', true], ['fear', -6]]
          .concat(s.items.includes('comida') ? [['removeItem', 'comida']] : [['stat', 'promesas', 'no nombrar al oficial']])
          .concat([['log', 'narr', 'El oficial te reconoce junto a la valla y asiente una sola vez, sin bajar la visera ni decir palabra. No es una promesa escrita en ningún sitio, pero confirmada a tiempo vale casi tanto como una llave.']]) });
      // Salidas comunes conocidas o preparadas, accesibles desde preparación.
      var salidas = [];
      if ((s.flags.vehiculoListo || know(s, 'vehiculo', 2)) && escenaExiste('salida_mateo')) {
        salidas.push({ id: 'preparacion_salida_mateo', label: 'Ir a preparar la salida en vehículo', cost: 1, goto: 'salida_mateo', effects: [] });
      }
      if ((s.flags.refugioProtegido || know(s, 'refugio', 2)) && escenaExiste('defensa_refugio')) {
        salidas.push({ id: 'preparacion_defensa_refugio', label: 'Ir a preparar la defensa del refugio', cost: 1, goto: 'defensa_refugio', effects: [] });
      }
      if ((s.flags.oficialTeDebe || know(s, 'militares', 2)) && escenaExiste('trato_militares')) {
        salidas.push({ id: 'preparacion_trato_militares', label: 'Ir a cerrar el trato con los militares', cost: 1, goto: 'trato_militares', effects: [] });
      }
      var tieneComida = s.items.includes('comida');
      if (salidas.length < 2) o.push({ id: 'preparacion_trueque', label: tieneComida ? 'Cambiar tu comida por tablones y pilas' : 'Ayudar en el trueque y el inventario', cost: tieneComida ? 1 : 2, goto: '__return__',
        effects: [['flag', 'truequePreparacion'], ['know', 'vehiculo', 1], ['trust', 'marta', 10], ['fear', -4]].concat(
          tieneComida ? [['removeItem', 'comida'], ['item', 'tablones']] : [['item', 'comida'], ['tired', 6]]).concat([
          ['log', 'narr', tieneComida
            ? 'Tu comida pasa a la despensa común y a cambio te llevas tablones y clavos para barricar una puerta cuando haga falta. Entre trueque y trueque, alguien menciona a un conductor que guarda una salida en vehículo, y el rumor se queda flotando sobre la mesa.'
            : 'Pasas la tarde contando latas, pilas y vendas con Marta, y al terminar te entrega comida de la despensa común a cambio de tu trabajo. Entre trueque y trueque, alguien menciona a un conductor que guarda una salida en vehículo, y el rumor se queda flotando sobre la mesa.']]) });
      if (salidas.length < 3) o.push({ id: 'preparacion_refugio', label: 'Preparar el refugio con los vecinos', cost: 2, goto: '__return__',
        effects: [['flag', 'refugioPreparado'], ['know', 'refugio', 2], ['prepared', 'refugio', true],
          ['trust', 'marta', s.flags.convivenciaApartado ? 6 : 12], ['fear', -8], ['tired', 6],
          ['stat', 'ayudaste', 'preparar el refugio']]
          .concat(s.items.includes('tablones') ? [['removeItem', 'tablones']] : [['stat', 'promesas', 'hacer guardia en el refugio']])
          .concat([['log', 'narr', s.flags.convivenciaApartado
            ? 'Esta vez te quedas hasta el final, moviendo mesas, contando agua y reforzando la puerta del bar junto a los vecinos. Marta te sirve la sopa mirándote a los ojos, y ese gesto, en su idioma, también es una frase entera.'
            : 'Movéis mesas, contáis el agua y reforzáis la puerta del bar entre todos, con la radio pirata de Sara sonando bajito al fondo. Cuando termináis, el refugio sigue siendo frágil, pero ya es un plan y no solo un sitio donde esperar.']]) });
      return o.concat(salidas).slice(0, 5);
    },
  };
  SCENES.beat_cuenta = {
    title: 'Pero… la cuenta atrás', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR! ¡GRRR!', bubble: null },
    text: function (s) {
      var base = 'La horda deriva hacia el barrio siguiendo el rastro de ruido, humo y sangre de toda la semana, mientras el ejército refuerza el cordón preparándose para el amanecer de mañana. Marta lo dice desde la puerta del bar, con la cuchara en la mano como una batuta de directora de orquesta: «Hoy se decide todo, porque mañana solo se cobra».';
      if (know(s, 'verdad', 2) && !s.cure.sintetizada) {
        base += ' Lo que falta para terminar lo de la planta es ' + faltaCura(s).join(', ') + ', y tendrás que conseguirlo hoy, porque ya no habrá una mañana tranquila para buscarlo.';
      } else if (!s.cure.sintetizada) {
        base += ' Lo que te falte para salir, quedarte o negociar tendrás que conseguirlo hoy, porque ya no habrá una mañana tranquila para buscarlo.';
      }
      if (s.flags.elenaHerida) base += ' Elena sigue herida en el hospital, y cada hora sin curarla acerca el momento en que ya no podrá levantarse.';
      if (s.flags.luciaHerida) base += ' Lucía sigue herida en la farmacia, y su plan se apaga con ella si nadie la cura hoy.';
      if (s.flags.oficialTeDebe && !s.flags.paseConfirmado) base += ' La promesa del oficial caduca con el amanecer si no la confirmas hoy.';
      return base;
    },
    options: function (s) {
      var o = [];
      if (know(s, 'verdad', 2) && labAcceso(s)) o.push({ id: 'preparar_final', label: 'Bajar al sótano del hospital, hoy', cost: 2, goto: 'laboratorio',
        requiresKnowledge: { verdad: 2 }, effects: [['place', 'laboratorio']] });
      else if (know(s, 'verdad', 2)) o.push({ id: 'preparar_final_hospital', label: 'Ir al hospital a por lo que falta', cost: 2, goto: 'hospital',
        requiresKnowledge: { verdad: 2 }, effects: [['place', 'hospital']] });
      o.push({ id: 'buscar_falta', label: 'Buscar lo que te falta, sin parar', cost: 1, goto: '__return__',
        effects: [['fear', 6], ['clock', 'horda', 2]] });
      o.push({ id: 'despedirse', label: 'Despedirte de quien quede', cost: 1, goto: '__return__',
        effects: [['fear', -10], ['trust', 'marta', 10], ['trust', 'lucia', 10],
          ['log', 'narr', 'Te despides con abrazos dados con prisa y promesas que todos saben que tienen fecha de caducidad, entre olor a sopa y a calle quemada. Por un momento breve, la ciudad cercada vuelve a parecer simplemente un barrio.']] });
      return o;
    },
  };

  // ================= DESENLACE FORZADO / FINAL =================
  SCENES.amanecer_final = {
    title: 'Amanecer', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi', 'soldado'], ono: '¡ALTO! ¡GRRR!', bubble: null },
    text: function (s) {
      if (s.cure.sintetizada) {
        return 'Amanece con la cura guardada contra tu pecho y las radios de la ciudad despertando una a una con la noticia. Ante eso, el cordón militar tendrá que abrirse o dar explicaciones que nadie le va a aceptar, y la horda, por primera vez, suena a pasado.';
      }
      if (cadenaCura(s)) {
        return 'Amanece con el cordón cerrándose entre focos y alambradas, y con la horda ya ocupando las calles del barrio. La cadena está completa y quedan unas pocas horas robadas al ejército. La elección es sencilla y terrible: bajar al sótano y defender la puerta, o usar otra salida y dejar la ciudad como está.';
      }
      var cierre = know(s, 'verdad', 2)
        ? 'Lo que faltó para terminar lo de la planta fue ' + faltaCura(s).join(', ') + ', y el amanecer no acepta promesas a cambio de piezas que no están.'
        : know(s, 'verdad', 1)
          ? 'El rumor de la planta nunca llegó a convertirse en descubrimiento, y la ciudad se guarda su secreto entre furgonetas, puertas cerradas y una gorra roja que quizá nunca existió para ti.'
          : 'Nunca llegaste a saber qué había empezado todo aquello, y la ciudad se guarda su secreto entre sirenas cortadas y furgonetas sin rotular.';
      var preparadas = [];
      if (s.flags.vehiculoListo || know(s, 'vehiculo', 2)) preparadas.push('la salida en vehículo');
      if (s.flags.refugioProtegido || (s.prepared && s.prepared.refugio)) preparadas.push('el refugio defendido');
      if (s.flags.oficialTeDebe) preparadas.push(s.flags.paseConfirmado ? 'la promesa confirmada del oficial' : 'la promesa sin confirmar del oficial, ya caducando con la luz');
      if (s.flags.conocesCerco) preparadas.push('los turnos del cordón que aprendiste a leer');
      return 'Amanece y el cordón se cierra del todo, con los blindados ocupando las rotondas y los altavoces ya sin frases amables. ' + cierre +
        (preparadas.length
          ? ' Lo que sí preparaste sigue en pie: ' + preparadas.join(', ') + ', y cada salida cobrará su precio en quien se queda atrás.'
          : ' Tampoco preparaste otra salida, así que el destino de la ciudad se decidirá entre la horda que gime en las calles y el ejército que espera fuera, contigo justo en medio.');
    },
    options: function (s) {
      var o = [];
      if (s.cure.sintetizada) {
        o.push({ id: 'entregar_amanecer', label: 'Entregar la cura al amanecer', cost: 0, goto: 'final',
          effects: [['finish', { id: 'cura', title: 'La cura', cause: 'La cura salió del sótano contra tu pecho, entre radios que despertaban una a una, y el cordón tuvo que abrirse o dar explicaciones que nadie le aceptó.' }]] });
        return o;
      }
      if (cadenaCura(s)) o.push({ id: 'ultima_sintesis', label: 'Último intento en el sótano, sin reintento gratis', cost: 0, goto: 'sintesis',
        requiresKnowledge: { verdad: 3 }, effects: [] });
      else if (know(s, 'verdad', 2)) o.push({ id: 'ultima_sintesis_bloqueada', label: 'Intentar terminar lo de la planta al amanecer', cost: 0, goto: 'amanecer_final',
        requiresKnowledge: { verdad: 2 },
        blocked: 'Falta ' + faltaCura(s).join(', ') + ', y al amanecer ya no queda tiempo de reunirlo sin perder también las salidas que sí tienes.',
        effects: [] });
      if (s.flags.dosisParcial) o.push({ id: 'entregar_dosis_amanecer', label: 'Usar la dosis a medias en una sola persona', cost: 0, goto: 'final',
        effects: [['finish', { id: 'cura_parcial', title: 'Una sola persona', cause: 'La dosis incompleta no salvó la ciudad, pero devolvió a una persona a los suyos y dejó una prueba que nadie pudo tapar del todo.' }]] });
      // Salidas válidas con matices según lo preparado; ninguna es premio de
      // consolación y cada una deja a alguien o algo atrás.
      if (s.flags.vehiculoListo || know(s, 'vehiculo', 2)) {
        o.push(salidaComun(s, 'salida_vehiculo_final', 'salida_mateo',
          s.flags.vehiculoListo ? 'Salir en el vehículo preparado' : 'Buscar la salida en vehículo que conoces',
          { id: 'salida_vehiculo', title: 'La última ruta',
            cause: s.flags.vehiculoListo
              ? 'El vehículo preparado cruzó la ciudad al amanecer con la lista de nombres que cupieron, y cada asiento vacío siguió doliendo en la carretera.'
              : 'Conocías la salida en vehículo, pero sin prepararla del todo la ruta cobró su precio en tiempo, ruido y gente que no llegó a la parada.' }));
      }
      if (s.flags.refugioProtegido || know(s, 'refugio', 2)) {
        o.push(salidaComun(s, 'defensa_refugio_final', 'defensa_refugio',
          s.flags.refugioProtegido ? 'Defender el refugio protegido' : 'Aguantar en el refugio que conoces',
          { id: 'defensa_refugio', title: 'Aguantar la puerta',
            cause: s.flags.refugioProtegido
              ? 'El refugio protegido aguantó el amanecer con la puerta defendida y la lista de nombres pasada en voz baja, nombre a nombre.'
              : 'Conocías el refugio, pero sin protegerlo del todo la defensa costó comida, sueño y una puerta que ya nunca volverá a cerrar bien.' }));
      }
      if (s.flags.oficialTeDebe || know(s, 'militares', 2)) {
        o.push(salidaComun(s, 'trato_militares_final', 'trato_militares',
          s.flags.paseConfirmado ? 'Cobrar la promesa confirmada del oficial'
            : s.flags.oficialTeDebe ? 'Cobrar la promesa del oficial, ya caducando'
            : 'Intentar el trato con los militares',
          { id: 'trato_militares', title: 'Mirar a otro lado',
            cause: s.flags.paseConfirmado
              ? 'El oficial miró a otro lado una sola vez, como había prometido, y esa única vez bastó para cruzar con lo que llevabas encima.'
              : 'La promesa del oficial llegó caducando al amanecer, y cobrarla costó entregar más de lo que habías pensado entregar.' }));
      }
      var turnosCambiaron = !routeDirect(s, 'cerco') && !s.flags.conocesCerco;
      o.push({ id: 'huir_cerco_final', label: s.flags.conocesCerco
          ? 'Cruzar el cordón por el tramo que aprendiste'
          : 'Intentar cruzar el cordón', cost: 0, goto: 'final',
        check: { label: 'Huida final (cordón)', base: 34, threshold: turnosCambiaron ? 70 : 62,
          bonuses: [{ flag: 'conocesCerco', value: 18, label: 'conoces los turnos' },
            { flag: 'paseConfirmado', value: 14, label: 'promesa confirmada' },
            { tag: 'huida', value: 12, label: 'piernas y barrio' }],
          successGoto: 'final', failGoto: 'final',
          successEffects: [['finish', { id: 'huida_amarga', title: 'Huida amarga',
            cause: know(s, 'verdad', 2)
              ? 'Cruzaste el cordón al amanecer y dejaste la ciudad atrás, con vida y con el secreto de la planta ardiendo en la mochila.'
              : 'Cruzaste el cordón al amanecer y dejaste la ciudad atrás, con vida y sin saber nunca qué había empezado todo aquello.' }]],
          failEffects: [['finish', { id: 'muerte_cerco', title: 'El cordón',
            cause: turnosCambiaron
              ? 'Los turnos habían cambiado otra vez y el tramo en sombra ya no estaba en sombra; entre los focos, las alambradas y los gemidos de la horda se acabó tu historia.'
              : 'El cordón no se abrió para ti. Entre los focos que ciegan, la alambrada que corta y los gemidos que se acercaban por detrás, se acabó tu historia.' }]] } });
      o.push({ id: 'quedarse_final', label: (s.prepared && s.prepared.refugio)
          ? 'Quedarte en el refugio preparado, con los tuyos'
          : 'Quedarte con los tuyos hasta el final', cost: 0, goto: 'final',
        effects: [['finish', { id: 'quedarse', title: 'Quedarse',
          cause: (s.prepared && s.prepared.refugio)
            ? 'Elegiste quedarte en el refugio preparado, repartiendo agua y guardias con los tuyos mientras el cordón decidía fuera.'
            : 'Elegiste quedarte con los tuyos hasta el final. Salir solo de la ciudad cercada te pareció otra forma de perder, y esta, al menos, la elegiste tú.' }]] });
      return o.slice(0, 5);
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
    title: '¡Que vienen!', place: null,
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR!', bubble: null },
    text: function (s) {
      return 'El silencio de ' + E.placePhrase(s, s.place) +
        ' se rompe por el sitio equivocado: una figura se incorpora con la lentitud pesada de quien ya no tiene prisa porque ya no tiene nada que perder. Levanta la cabeza, husmea el aire con la boca entreabierta y sabes que te ha olido. Con eso no hay negociación posible, solo queda moverse, y moverse rápido.';
    },
    options: function (s) { return [
      combatOpt('pelea_encuentro', 'Plantarte: empujar, golpear, esquivar, huir', 0, {
        enemy: 'Un zombi que te ha olido', pulses: 8, noisePlace: s.place, noise: 2,
        actions: [{ id: 'empujon', partial: 4, total: 7 }, { id: 'cuerpo', partial: 5, total: 9 },
          { id: 'esquiva', partial: 4, total: 7 }, { id: 'huida', partial: 4, total: 8 }],
        winGoto: '__return__', partialGoto: '__return__', loseGoto: '__return__',
        winEffects: [['fear', -4], ['log', 'narr', 'Lo dejas atrás entre los coches, tendido de espaldas y mirando al cielo con los ojos abiertos, como si todavía buscara algo; tú sigues tu camino sin bajar la guardia.']],
        partialEffects: [['health', -8], ['fear', 10]],
        loseEffects: [['health', -16, 'El muerto te alcanzó en mitad de la calle y su peso frío te tiró contra un coche antes de que pudieras soltarte.'], ['fear', 14]],
      }),
      { id: 'huir_encuentro', label: 'Echar a correr sin mirar atrás', cost: 1, goto: '__return__',
        check: { label: 'Huida (encuentro)', base: 40, threshold: 56,
          bonuses: [{ tag: 'huida', value: 16, label: 'piernas/barrio' }, { tag: 'calma', value: 8, label: 'sangre fría' }],
          successGoto: '__return__', failGoto: '__return__',
          successEffects: [['fear', 8], ['tired', 10], ['log', 'narr', 'Corres hasta que el gruñido se queda atrapado en otra calle y solo se escucha tu respiración; hoy, al menos, tus piernas han hecho bien su trabajo.']],
          failEffects: [['health', -12, 'Su mano muerta se cerró sobre tu mochila y tiró de ti hacia atrás con una fuerza que no parecía de un cuerpo roto.'], ['fear', 14], ['log', 'danger', 'Consigues soltarte dejando media mochila entre sus manos muertas, y mientras corres te duele todo el cuerpo. El orgullo también, pero ese no sangra.']] } },
    ]; },
  };

  // ================= DIRECTOR =================
  var DIRECTOR = [
    { id: 'furgonetas', kind: 'por_lo_tanto', once: true, scene: 'beat_furgonetas',
      why: 'Al caer la tarde del primer día, la planta deja su señal en forma de convoy aunque decidas no perseguirla.',
      when: function (s) { return s.day === 0 && s.actionsLeft <= 7 && s.sceneId !== 'inicio'; } },
    { id: 'brote', kind: 'pero', once: true, scene: 'beat_brote',
      why: 'El brote se hace visible a plena luz y te toca de cerca, para que ya no puedas fingir que es un rumor.',
      when: function (s) { return s.day === 1; } },
    { id: 'cerco', kind: 'por_lo_tanto', once: true, scene: 'beat_cerco',
      why: 'El ejército cierra la ciudad con un cordón y convierte la huida en un problema con alambrada.',
      when: function (s) { return s.day === 2; } },
    { id: 'convivencia', kind: 'por_lo_tanto', once: true, scene: 'beat_convivencia',
      why: 'Los refugios se organizan y la ciudad aprende a convivir, con turnos, raciones y decisiones que volverán cuando falte de todo.',
      when: function (s) { return s.day === 3; } },
    { id: 'elena_llega', kind: 'por_lo_tanto', once: true, scene: 'beat_elena_llega',
      why: 'La técnica de la gorra roja aparece cuando la vía se abre y ya sabes lo suficiente para buscarla; si la vía es tardía, llega tarde.',
      when: function (s) {
        return s.day >= 2 && s.day <= 6 && s.npcs.elena.alive && !s.npcs.elena.met &&
          know(s, 'verdad', 2) && s.day >= elenaDesde(s);
      } },
    { id: 'fractura', kind: 'pero', once: true, scene: 'beat_fractura',
      why: 'Elena, ya conocida, queda atrapada en el hospital y la cadena entra en su peor crisis.',
      when: function (s) {
        return s.day === 4 && s.npcs.elena.alive && s.npcs.elena.met && know(s, 'elena', 2);
      } },
    { id: 'crisis_hospital', kind: 'pero', once: true, scene: 'beat_crisis_hospital',
      why: 'El hospital se rompe aunque la técnica aún no haya aparecido o no la conozcas; la crisis no espera a la historia.',
      when: function (s) {
        return s.day === 4 && !(s.npcs.elena.alive && s.npcs.elena.met && know(s, 'elena', 2));
      } },
    { id: 'sara_busca', kind: 'por_lo_tanto', once: true, scene: 'beat_sara',
      why: 'Sara, a quien ya conoces, sale a buscarte para contrastar el rumor; no regala la verdad ni el nombre de su fuente.',
      when: function (s) {
        return s.day >= 4 && s.day <= 5 && s.npcs.sara.alive && s.npcs.sara.met &&
          s.flags.hablasteSara && !know(s, 'verdad', 2);
      } },
    { id: 'preparacion', kind: 'pero', once: true, scene: 'beat_preparacion',
      why: 'La escasez y la patrulla obligan a preparar el final hoy, con lo que conozcas y pagando lo que consigas.',
      when: function (s) { return s.day === 5; } },
    { id: 'cuenta_atras', kind: 'pero', once: true, scene: 'beat_cuenta',
      why: 'La horda que se acerca y el cordón que se refuerza fuerzan la decisión final antes del amanecer.',
      when: function (s) { return s.day === 6; } },
  ];

  // Conceptos ocultos hasta descubrirlos: el personaje no puede nombrar lo
  // que no sabe que existe. La verdad se revela al confirmarla; las demás
  // vías, al oír su rumor.
  var CONCEPTS = {
    verdad: { revealAt: 2, terms: [
      ['\\bmuestra del patógeno\\b', 'vial con la etiqueta azul'],
      ['\\bprotocolo de antídoto\\b', 'papeles de la planta'],
      ['\\bsintetizar la cura\\b', 'preparar lo que sea que preparan'],
      ['\\bpatógeno\\b', 'contagio'],
      ['\\bantídoto\\b', 'remedio del que nadie habla claro'],
      ['\\bprotocolo\\b', 'papeles de la planta'],
      ['\\bsíntesis\\b', 'preparación'],
      ['\\bsintetizar\\b', 'preparar'],
      ['\\bmuestra\\b', 'vial con la etiqueta azul'],
      ['\\breactivos\\b', 'frascos de la farmacia'],
      ['\\bcura\\b', 'salida'],
      ['\\blaboratorio\\b', 'sótano cerrado'],
    ] },
    elena: { revealAt: 2, terms: [
      ['\\bElena\\b', 'la técnica de la gorra roja'],
    ] },
    cerco: { revealAt: 1, terms: [
      ['\\bcerco militar\\b', 'cordón de controles'],
      ['\\bcerco\\b', 'cordón'],
    ] },
    vehiculo: { revealAt: 1, terms: [
      ['\\bruta de evacuación\\b', 'camino del que hablan en voz baja'],
      ['\\búltima ruta\\b', 'salida en vehículo'],
      ['\\bvehículo listo\\b', 'trasto que aún arranca'],
    ] },
    refugio: { revealAt: 1, terms: [
      ['\\brefugio protegido\\b', 'sitio defendido'],
      ['\\bdefensa del refugio\\b', 'aguantar la puerta'],
    ] },
    militares: { revealAt: 1, terms: [
      ['\\boficial del cerco\\b', 'uniformado de la valla'],
      ['\\btrato con los militares\\b', 'hablar con los uniformados'],
      ['\\bpase militar\\b', 'papel de la valla'],
    ] },
  };
  var ROUTES = [
    { id: 'cura', title: 'Lo que escapó de la planta', concept: 'verdad', level: 2,
      text: 'Lo que escapó tiene nombre y tiene papeles. Para deshacerlo hacen falta el vial y el cuaderno con Elena viva y comprometida, o el cuaderno y los frascos con Lucía viva y convencida, y el sótano del hospital preparado, con luz, frío y la puerta defendida.' },
    { id: 'cerco', title: 'Cruzar el cordón', concept: 'cerco', level: 1,
      text: 'El cordón se cierra del todo al amanecer; aprender sus turnos convierte la huida en un plan, aunque los turnos pueden cambiar y dejarte sin sombra.' },
    { id: 'vehiculo', title: 'La salida en vehículo', concept: 'vehiculo', level: 1,
      text: 'Alguien guarda un vehículo y un camino que el cordón vigila mal; conocerlo no basta, porque la lista de quien cabe también se prepara.' },
    { id: 'refugio', title: 'Aguantar el refugio', concept: 'refugio', level: 1,
      text: 'Quedarse también es una vía si el refugio se prepara y se defiende, repartiendo agua, guardias y nombres en voz baja.' },
    { id: 'militares', title: 'El trato con los militares', concept: 'militares', level: 1,
      text: 'Un oficial puede mirar a otro lado una sola vez si traes algo que valga la pena, pero su promesa caduca con el amanecer si no la confirmas.' },
  ];

  E.registerOrigin({
    id: 'laboratorio', name: 'Laboratorio', accent: '#2470ff',
    startScene: 'inicio', startPlace: 'casa', truthConcept: 'verdad',
    npcs: NPCS, places: PLACES, items: ITEMS, scenes: SCENES, director: DIRECTOR,
    concepts: CONCEPTS,
    routeIds: ['cura', 'cerco', 'vehiculo', 'refugio', 'militares'],
    routes: ROUTES, routeAudit: { cura: faltaCura, cerco: faltaCerco },
    thread: [['verdad', 'Confirmar qué escapó de la planta', 'verdad', 1],
      ['muestra', 'Conseguir el vial de la etiqueta azul', 'verdad', 2],
      ['cuaderno', 'Recuperar el cuaderno de Elena', 'elena', 2],
      ['cientifica', 'Convencer a Elena de que lo intente', 'elena', 2],
      ['alternativa', 'Preparar la vía de Lucía con el cuaderno y sus frascos', 'verdad', 3],
      ['sintetizada', 'Terminar el procedimiento en el sótano del hospital', 'verdad', 3]],
  });
})(typeof window !== 'undefined' ? window : globalThis);
