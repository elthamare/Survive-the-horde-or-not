// ¡Que vienen! 4.0 — contenido del origen LABORATORIO (final: la cura).
// Calendario de 7 días: 0 indicios, 1 brote, 2 cerco, 3 convivencia,
// 4 fractura, 5 preparación, 6 cuenta atrás y 7 amanecer/desenlace.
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
        (p.looted === 1 ? ' (ya revolviste aquí y queda poco por encontrar)' : p.looted >= 2 ? ' (ya casi no queda nada que merezca la pena)' : ''),
      cost: 2, goto: place,
      effects: [['loot', place], ['noise', place, noise]].concat(item ? [['item', item]] : [['log', 'info', 'Solo encuentras polvo, papeles arrugados y un olor agrio y dulzón que prefieres no identificar, porque en esta ciudad todo lo que huele así ha estado demasiado cerca de la carne muerta.']]) };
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
    lucia: { name: 'Lucía, la farmacéutica', trust0: 45, look: 'Lleva gafas, la bata siempre abrochada hasta arriba y el pelo recogido con manos que tiemblan solo cuando nadie mira.', fear: 'Teme que alguien descubra lo que esconde tras la puerta de atrás de la farmacia.', secret: 'Su marido volvió infectado de la planta y ella lo mantiene encerrado, atado y con la esperanza puesta en una cura que aún no existe.' },
    andres: { name: 'Andrés, marido de Lucía', trust0: 40, look: 'Aún lleva puesta la gorra de la planta y una barba de tres días sobre una piel que ya no parece suya.', fear: 'Ya no teme a nada que pueda nombrarse con palabras de persona.', secret: 'Trabajaba en la planta y vio el escape desde dentro, demasiado cerca para contarlo entero.' },
    elena: { name: 'Elena, técnica de laboratorio', trust0: 35, look: 'Su gorra roja se reconoce desde el otro extremo de la calle, sobre unas ojeras que llevan días sin dormir.', fear: 'Teme que la empresa la convierta en la culpable oficial del escape para tapar a los de arriba.', secret: 'Sacó los datos del protocolo antes de que cerraran la planta, sabiendo que eso podía costarle el trabajo o algo peor.' },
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
    tablones: { name: 'Tablones y clavos', desc: 'Con estos tablones y un puñado de clavos puedes barricar una puerta y dormir sin escuchar cada arañazo de la escalera, aunque solo te alcanzan para defender un sitio y una noche de cada vez.' },
    muestra: { name: 'Muestra del patógeno', desc: 'Es un vial frío al tacto, con una etiqueta azul escrita a mano, y dentro duerme el patógeno que vació la ciudad; sin él no hay antídoto que sintetizar.' },
    cuaderno: { name: 'Cuaderno de Elena', desc: 'Sus páginas guardan los datos y el protocolo de Elena, escritos con una letra que tiembla cada vez más hacia el final; sin este cuaderno, la muestra es solo un vial que da miedo.' },
    reactivos: { name: 'Reactivos', desc: 'Son frascos que tintinean en la mochila y huelen a laboratorio cerrado; con ellos, Lucía podría intentar la síntesis si Elena ya no puede hacerlo.' },
    llave: { name: 'Llave de la planta', desc: 'Esta llave abre el almacén de la planta y pesa en el bolsillo más de lo que debería pesar un trozo de metal, como si supiera lo que guarda al otro lado.' },
    radio: { name: 'Radio a pilas', desc: 'Entre interferencias y locuciones grabadas, la radio deja escapar rumores, nombres de calles y, de vez en cuando, una verdad a medias que vale más que el silencio.' },
    vendas: { name: 'Vendas', desc: 'Son tiras limpias y ásperas que sirven para cerrar una herida antes de que el olor de la sangre llame a lo que ronda por las calles.' },
  };

  var SCENES = {};

  // ================= INICIO / DÍA 0 =================
  SCENES.inicio = {
    title: 'Día 0 — Tu cocina', place: 'casa',
    art: { priority: 'estancia', actors: [], ono: '¡BZZZT!', bubble: '…repetimos: eviten la zona del polígono…' },
    text: 'La radio de la cocina escupe entre interferencias una locución que se corta a mitad de frase: «…un incidente contenido en la planta de biotecnología. No hay riesgo para la población. Repetimos: eviten…». Fuera, tras el cristal empañado, una furgoneta sin rotular pasa despacio por segunda vez esta mañana, con el motor sonando demasiado bajo. El café se te enfría entre las manos. En el grupo del barrio alguien escribe: «¿Habéis oído lo de anoche?». Nadie contesta durante un minuto entero. Luego, tres personas escriben a la vez, y ninguna dice lo mismo.',
    options: [
      { id: 'escuchar', label: 'Escuchar la radio hasta que digan algo de verdad', cost: 1, goto: 'calle',
        effects: [['clue', 'La locución oficial sobre la planta se cortaba a mitad de frase, como si alguien hubiera apagado el micrófono.'], ['item', 'radio'], ['place', 'calle'],
          ['log', 'info', 'La locución vuelve a empezar, palabra por palabra, con la misma tos grabada al fondo; a la segunda vez ya ni siquiera fingen que alguien esté hablando en directo.']] },
      { id: 'ventana', label: 'Mirar por la ventana: contar furgonetas', cost: 1, goto: 'calle',
        effects: [['clue', 'Varias furgonetas sin rotular recorrían el barrio camino del polígono.'], ['place', 'calle'],
          ['log', 'info', 'Cuentas tres furgonetas en diez minutos, todas sin rotular y todas mirando hacia el polígono; una de ellas lleva el logotipo tapado con cinta adhesiva, como si alguien hubiera querido borrar su nombre con prisa.']] },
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
        'La escalera se ha organizado a su manera, con turnos para vigilar el portal, una garrafa de agua compartida en el rellano y notas pegadas en las puertas para saber quién sigue dentro. Tu casa ya no es solo tuya, porque ahora forma parte de un refugio pequeño y frágil que se sostiene a base de favores, sopa recalentada y puertas que se abren solo cuando la voz de fuera es conocida.',
        'De noche, la casa cruje como si respirara con pulmones de madera vieja, y cada ruido en la escalera se convierte en una pregunta que no quieres responder. Alguien ha dejado de bajar a su turno de guardia y nadie quiere decir en voz alta lo que eso significa. Puedes barricar la puerta, descansar un rato o salir a la calle; en realidad, ya no queda mucho más donde elegir.',
        'Hoy toca preparar la casa como quien prepara una mochila grande: agua junto a la puerta, las llaves localizadas, la linterna cargada y una nota sobre la mesa por si alguien entra buscándote. Fuera, el barrio hace lo mismo en voz baja, entre trueques de comida y rumores sobre lo que el ejército hará cuando amanezca el día 7.',
        'Esta es la última jornada completa que pasarás en esta casa, porque mañana al amanecer todo se decidirá fuera de estas paredes. La vivienda todavía guarda la forma de una vida que ya no vuelve, con sus fotos y sus marcas en el marco de la puerta, y lo que hagas hoy decidirá si sales de aquí corriendo, negociando o con una cura en la mano.',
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
          'Sara lee en la radio pirata una lista de trueques y necesidades de los refugios, desde reactivos y vendas hasta alguien que sepa arreglar un generador. «Preparad hoy lo que necesitéis mañana», dice, «porque al amanecer del día 7 nadie va a tener tiempo de improvisar».',
          'La radio pirata repite una sola frase con la voz de Sara ya casi sin aire: «Mañana, al amanecer del día 7, se decide todo, así que traed lo que tengáis». Después suena una canción antigua, y por un momento parece increíble que alguien, en alguna parte, haya decidido poner música.',
        ])]] });
      if (s.items.includes('comida')) o.push({ id: 'comer', label: 'Comer algo caliente, como una persona', cost: 1, goto: 'casa',
        effects: [['removeItem', 'comida'], ['tired', -18], ['fear', -8], ['log', 'info', 'Comes despacio, saboreando el calor como si fuera un lujo de antes, y durante un rato el mundo casi parece normal otra vez.']] });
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
        'La calle ya no finge nada. Hay una maleta abierta sobre la acera, con la ropa desparramada, un coche con todas las puertas abiertas y, al fondo, una figura que camina arrastrando un pie, como si le hubieran arrancado el manual de instrucciones del cuerpo. La gente corre en una dirección y el problema, con su gemido bajo, viene exactamente de la otra.',
        'Los contenedores volcados forman barricadas improvisadas entre cristales rotos, un todoterreno militar vigila desde la esquina y el zumbido de un helicóptero que nunca aterriza se mete en los dientes. El ejército ha dibujado un cerco alrededor de la ciudad y vosotros, quieras o no, estáis dentro del dibujo.',
        'La calle se ha llenado de colas silenciosas y de gente que se mueve en grupos pequeños, pegada a las paredes y con las manos cerca de cualquier cosa que sirva de arma. En los portales se reparten turnos de guardia y garrafas de agua, y hasta los desconocidos se saludan con la cabeza, porque convivir también es una forma de barricada.',
        'La calle pertenece ahora a quien la cruza rápido y sin hacer ruido. Tras la caída del hospital, los grupos se han roto en familias que discuten en los portales sobre si quedarse en los refugios o probar suerte en el cerco, y lo que queda en las tiendas se defiende a golpes o se abandona a la horda.',
        'La calle huele a humo, a lejía y a comida recalentada en hornillos de camping. Los vecinos intercambian tablones, pilas y latas en las esquinas, mientras una patrulla militar observa desde la rotonda sin intervenir, como si ya solo estuviera contando cuántos quedáis dentro.',
        'El humo sube en dos direcciones y tiñe la luz de un gris sucio, mientras la horda deriva calle abajo siguiendo el ruido de anoche, arrastrando los pies sobre el asfalto. Hoy, en el día 6, la calle ya no es un lugar al que ir, sino una cuenta atrás con aceras.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day === 0 && !s.flags.hablasteTomas0) o.push({ id: 'tomas0', label: 'Preguntarle a Tomás qué ha oído', cost: 1, goto: 'calle',
        effects: [['met', 'tomas'], ['flag', 'hablasteTomas0'], ['clue', 'El marido de Lucía, técnico de la planta, no volvió a casa la noche del escape.'],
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
        bubble: s.day === 0 ? '¿Tú también con lo de las furgonetas?' : 'No te acerques a la puerta de atrás.' };
    },
    text: function (s) {
      if (!s.npcs.lucia.alive) return 'La farmacia está abierta de par en par y vacía de una forma que duele mirar. La persiana cuelga arrancada de un lado, el suelo cruje bajo cristales y cajas pisoteadas, y detrás del mostrador la bata de Lucía sigue doblada con cuidado, como si fuera a volver a ponérsela. Nadie va a volver.';
      return dia(s, [
        'La farmacia huele a alcohol sanitario y a local cerrado demasiado tiempo. Lucía ha bajado la persiana hasta la cintura y habla por el hueco con la bata abrochada hasta arriba, como una armadura blanca. «Mi marido volvió anoche de la planta con fiebre y está durmiendo atrás», dice. «No entres, por favor, y sobre todo no hagas ruido». Detrás de ella, entre las estanterías en penumbra, algo se mueve con la lentitud torpe de quien ya no sabe escuchar.',
        'Lucía te mira a través del cristal con los ojos hinchados de quien no ha dormido en toda la noche. La persiana sigue a medio bajar y una silla atranca la puerta de atrás, con las patas encajadas bajo el pomo. «Sigue durmiendo», dice demasiado rápido, antes incluso de que preguntes. Sobre el mostrador hay una caja de antibióticos y, en la calle, una sirena se corta a mitad de su aullido.',
        'La farmacia se ha convertido en un puesto de socorro sin permiso, con vendas y bolsas de suero sobre el mostrador y gente sentada en el suelo entre las estanterías. Lucía manda con voz baja y manos firmes, repartiendo lo poco que queda. Al fondo, la puerta de atrás sigue atrancada y de vez en cuando se escucha un golpe sordo; nadie pregunta ya qué hay detrás, porque todos lo saben.',
        'La farmacia funciona ya como una pequeña cocina de refugio, con turnos para calentar agua, una libreta de raciones junto a la caja y vecinos que duermen entre las estanterías. Lucía reparte lo poco que hay y apunta cada nombre con letra clara, como si escribirlo pudiera hacerlo justo, y de vez en cuando mira la puerta de atrás y se obliga a seguir trabajando.',
        'Quedan las estanterías medio vacías y Lucía detrás del mostrador, porque todo lo demás se lo ha llevado la ciudad a mordiscos. Desde que el hospital se rompió, la gente llega con heridas peores y con menos paciencia, y ella sigue repartiendo y apuntando nombres, aunque la libreta ya tiene páginas que nadie quiere releer.',
        'Lucía ha puesto sobre el mostrador los reactivos que le quedan, la libreta de nombres y una lista escrita a mano con lo que haría falta para intentar la síntesis si Elena no pudiera hacerla. «Hoy se prepara todo», dice, ajustándose las gafas. «Mañana solo quedará decidir, y pasado, al amanecer, ya no habrá ni eso».',
        'Lucía ha preparado una mochila pequeña, la libreta de nombres y la foto de Andrés, y lo ha dejado todo junto a la puerta como quien ensaya una despedida. «Mañana al amanecer tengo que haber decidido si me voy o si me quedo a terminar esto», dice, mirándote a los ojos. «Y la verdad es que depende de lo que traigas tú».',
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
              ['log', 'narr', 'Lucía se ríe por inercia y la risa se le muere a mitad de camino. «Andrés me dijo que, si pasaba algo en la planta, no abriera nunca la puerta de atrás», confiesa. «Pensé que era una de esas bromas macabras que hacen allí dentro».']],
            failEffects: [['met', 'lucia'], ['flag', 'avisasteLucia'], ['trust', 'lucia', -5],
              ['log', 'narr', '—Estás viendo demasiadas series, cariño —dice Lucía, y baja la persiana un palmo más, aunque no llega a cerrarla del todo.']] } });
        if (!s.items.includes('antibioticos') && !s.flags.antibioticosDados) o.push({ id: 'pedir_antibioticos', label: 'Pedirle antibióticos y contarle la verdad', cost: 1, goto: 'farmacia',
          check: { label: 'Persuasión (antibióticos)', npc: 'lucia', base: 40, threshold: 60,
            bonuses: [{ flag: 'avisasteLucia', value: 20, label: 'la avisaste ayer' }, { tag: 'persuasion', value: 12, label: 'persuasión' }, { tag: 'medicina', value: 10, label: 'sabes de qué hablas' }],
            successGoto: 'farmacia', failGoto: 'farmacia',
            successEffects: [['item', 'antibioticos'], ['flag', 'antibioticosDados'], ['trust', 'lucia', 8],
              ['log', 'narr', 'Lucía te entrega la caja de antibióticos y baja la voz hasta convertirla en un hilo: «La técnica que no volvió a casa se llama Elena, y si alguien sabe qué es esto que nos está matando, es ella».'], ['cure', 'verdad']],
            failEffects: [['trust', 'lucia', -4], ['log', 'narr', '—No puedo darte nada, ¿entiendes? Si se despierta… —dice Lucía, y te pide que te vayas justo cuando la puerta de atrás deja escapar un ruido pequeño, húmedo y horrible.']] } });
        if (s.day >= 5 && !s.flags.luciaReactivosPreparados) o.push({ id: 'lucia_prepara_reactivos', label: 'Ayudar a Lucía a dejar listos los reactivos', cost: 2, goto: 'farmacia',
          effects: [['flag', 'luciaReactivosPreparados'], ['item', 'reactivos'], ['trust', 'lucia', 12], ['cure', 'verdad'],
            ['log', 'narr', 'Lucía etiqueta cada frasco con pulso de farmacéutica y te los entrega envueltos para que no tintineen en la mochila. «Si Elena no puede sintetizar la cura, lo intentaré yo con su cuaderno», dice. «Pero no me dejes sola con la decisión, ¿vale?».']] });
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
    text: 'Lucía se echa a llorar sin hacer ruido, con la práctica triste de quien ya ha llorado así muchas veces. «No está durmiendo», dice al fin. «Está atado a una silla y muerde el aire, y a veces dice mi nombre como antes, y a veces solo hace… eso». Detrás de la puerta atrancada, algo tira de una cuerda con paciencia de animal encerrado y deja escapar un gemido que se parece demasiado a una voz. «No me pidas que lo mate», suplica Lucía. «Pídeme cualquier otra cosa».',
    options: function (s) {
      var o = [
        { id: 'ayudar_andres', label: 'Ayudarla a decidir: encerrarlo bien y despedirse', cost: 2, goto: 'farmacia',
          effects: [['flag', 'andresResuelto'], ['trust', 'lucia', 25], ['stat', 'ayudaste', 'Lucía con Andrés'], ['fear', 10], ['cure', 'verdad'],
            ['log', 'narr', 'Refuerzas la puerta con las manos temblando mientras Lucía le habla a través de la madera y se despide de él como de la persona que fue, no como de la cosa que araña al otro lado. Después, ya sin lágrimas, te cuenta todo lo que Andrés alcanzó a decirle de la planta: el escape, la muestra guardada en el almacén y el nombre de Elena.']] },
      ];
      if (E.hasTag(s, 'medicina')) o.push({ id: 'sedar_andres', label: 'Sedarlo y tomar una muestra de sangre (enfermera)', cost: 2, goto: 'farmacia',
        effects: [['flag', 'andresResuelto'], ['item', 'muestra'], ['cure', 'muestra'], ['trust', 'lucia', 18], ['fear', 8],
          ['log', 'mech', 'Consigues una muestra de su sangre sin tener que entrar en la planta, con Lucía sujetándole la mano a través de la rendija; es una vía más humana que forzar el almacén, y también mucho más triste.']] });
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
        effects: [['flag', 'dejasteLucia'], ['trust', 'lucia', -12], ['place', 'calle'],
          ['log', 'narr', 'La persiana baja entre vosotros con un chirrido metálico y Lucía se queda a solas con su secreto, mientras tú te alejas con la sensación amarga de haber llegado demasiado tarde a todo.']] });
      return o;
    },
  };

  SCENES.farmacia_trasera = {
    title: 'Trastienda de la farmacia', place: 'farmacia',
    art: { priority: 'peligro', actors: ['andres'], ono: '¡CRAC!', bubble: null },
    text: 'La puerta trasera cede con un crujido que en el silencio de la calle suena casi como un disparo. Dentro huele a fiebre, a desinfectante y a carne que ya no debería estar caliente. Coges las medicinas de la estantería con las manos rápidas y, justo entonces, la silla del rincón se arrastra sobre el suelo. Andrés, atado y con la gorra de la planta todavía puesta, abre los ojos y te mira sin reconocerte, porque ya no son ojos de persona despierta.',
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
        'Quedan doce personas durmiendo entre las mesas y una nevera que zumba a ratos, como si también ella tuviera miedo de callarse. Marta reparte sopa caliente y turnos de guardia con la misma cuchara, mientras su hermano, el que oficialmente «está de viaje», duerme escondido en el almacén y no sale nunca a la calle; es un desertor, aunque nadie pronuncia esa palabra en voz alta.',
        'El bar huele a humanidad encerrada, a sopa, a sudor y a ropa que lleva días sin lavarse. Dos grupos discuten a media voz si el ejército vendrá a rescatarlos o a limpiar la ciudad con ellos dentro, hasta que Marta golpea la barra con una cuchara: «Aquí se discute cenando y sin levantar la voz; el que quiera gritar, que salga a la calle, que allí ya gritan otros».',
        'El bar se ha partido en dos mesas que ya no se miran: unos quieren negociar con el ejército entregando lo que saben de la planta, y otros dicen que eso es vender a Elena y a la ciudad entera. Marta sirve la sopa en silencio, con la cuchara golpeando la olla como un metrónomo, y su hermano escucha desde el almacén sin atreverse a salir.',
        'Marta ha convertido la barra en una mesa de trueque y de planes, con latas, pilas, vendas y tablones ordenados como si fueran la carta del día. «Hoy se prepara todo lo que mañana no se podrá improvisar», anuncia, mientras Sara apunta quién necesita qué y quién puede darlo sin quedarse sin nada.',
        'Marta anuncia que es la última noche de bar abierto y cuelga el cartel de cerrado al revés, para que solo se lea desde dentro. «Mañana, al amanecer del día 7, cada uno buscará su final como pueda», dice sirviendo la sopa, «pero hoy cenamos como personas».',
      ]);
    },
    options: function (s) {
      var o = [];
      if (!s.flags.hablasteSara) o.push({ id: 'sara', label: 'Hablar con Sara, la periodista', cost: 1, goto: 'bar',
        effects: [['met', 'sara'], ['flag', 'hablasteSara'], ['clue', 'Sara tenía una fuente dentro de la planta que dejó de contestar la noche del escape.'],
          ['log', 'narr', s.day === 0 ? 'Sara te enseña el último mensaje de su fuente y baja la voz: «Dejó de contestar anoche, pero antes me mandó esto: no es un escape, es una fuga de datos y de bicho, en ese orden».' : 'Sara te enseña su libreta, llena de nombres, horas y matrículas de furgonetas escritas con letra apretada. «Si salimos de esta, esto vale una portada», dice, «y si no salimos, al menos valdrá como epitafio con fuentes».']] });
      if (s.flags.hablasteSara && !s.cure.verdad && s.day >= 2) o.push({ id: 'sara_verdad', label: 'Pedirle a Sara todo lo que sabe de la planta', cost: 1, goto: 'bar',
        check: { label: 'Persuasión (fuente de Sara)', npc: 'sara', base: 42, threshold: 58,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { item: 'comida', value: 8, label: 'le ofreces comida' }],
          successGoto: 'bar', failGoto: 'bar',
          successEffects: [['cure', 'verdad'], ['trust', 'sara', 12], ['log', 'narr', 'Sara pasa las páginas hasta encontrar el nombre subrayado dos veces: «Elena, la técnica, sacó los datos antes de que cerraran la planta. Si sigue viva estará en el hospital, y si no… su cuaderno seguirá guardado en su taquilla».']],
          failEffects: [['log', 'narr', '—Protejo a mi fuente —dice Sara, cerrando la libreta, aunque su fuente lleve días sin contestar; hay lealtades que sobreviven incluso al fin del mundo.']] } });
      if (s.day === 3 && !s.flags.mesaComun) o.push({ id: 'mesa_comun', label: 'Sentarte a la mesa común y repartir los turnos', cost: 2, goto: 'bar',
        effects: [['flag', 'mesaComun'], ['trust', 'marta', 10], ['trust', 'sara', 8], ['fear', -8], ['stat', 'ayudaste', 'la mesa común del bar'],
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
        effects: [['flag', 'ayudasteBar'], ['trust', 'marta', 18], ['stat', 'ayudaste', 'el refugio del bar'], ['tired', 8], ['fear', -8],
          ['log', 'narr', 'Pasas dos horas fregando platos, apuntando raciones de agua y diciéndole «tranquila» a gente que no lo está en absoluto, mientras fuera se oye de vez en cuando un gemido lejano. Marta lo apunta todo en su libreta, también tu ayuda, porque en su bar nadie queda sin registrar.']] });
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
        'Tomás ha empezado a participar en los turnos de la escalera sin salir de casa, dejando sopa en el rellano y apuntando en su libreta quién ha hecho guardia y quién debe un favor. Su mujer tose en la habitación del fondo, un sonido húmedo que atraviesa las paredes, y él baja la voz: «Está mala, pero mala normal, ¿eh?, mala de las de antes».',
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
        effects: [['flag', 'tomasResuelto'], ['flag', 'prometisteCura'], ['trust', 'tomas', 20], ['stat', 'promesas', 'la cura a Tomás'], ['cure', 'verdad'],
          ['log', 'narr', 'Tomás se seca la cara con la manga y te entrega su linterna buena y la llave de su trastero. «Elena, la de la planta, decía que existía un protocolo para curar esto», dice. «Si alguien puede hacerlo es ella, así que encuéntrala, por lo que más quieras».']] },
      { id: 'ayudar_tomas_mujer', label: 'Ayudarle a encerrarla bien y a despedirse', cost: 2, goto: 'casa_tomas',
        effects: [['flag', 'tomasResuelto'], ['trust', 'tomas', 25], ['stat', 'ayudaste', 'Tomás con su mujer'], ['fear', 10], ['item', 'tablones'],
          ['log', 'narr', 'Claváis la puerta del dormitorio entre los dos, golpe a golpe y sin decir palabra, mientras al otro lado el gruñido se acelera con el ruido; es como construir un ataúd y una promesa al mismo tiempo.']] },
      { id: 'dejar_tomas', label: 'Irte. No es tu familia, no es tu problema', cost: 1, goto: 'calle',
        effects: [['flag', 'tomasResuelto'], ['flag', 'dejasteTomas'], ['trust', 'tomas', -20], ['place', 'calle'], ['fear', 6],
          ['log', 'narr', 'Te alejas por la calle con la televisión de Tomás sonando todavía a tu espalda, y bajo ese ruido, inconfundible, sigue escuchándose el gruñido de su mujer encerrada.']] },
    ],
  };

  SCENES.poligono = {
    title: 'Polígono y planta de biotecnología', place: 'poligono',
    art: function (s) { return { priority: s.day >= 2 ? 'peligro' : 'descubrimiento', actors: s.day >= 2 ? ['zombi'] : ['bruno', 'elena'], ono: s.day === 0 ? '¡ALTO!' : '¡GRRR!', bubble: s.day === 0 ? 'Circulen. No hay nada que ver.' : null }; },
    text: function (s) {
      return dia(s, [
        'El polígono huele a gasoil, a asfalto caliente y a un desinfectante tan fuerte que pica en la garganta. Las furgonetas sin rotular entran y salen por una puerta lateral sin detenerse nunca del todo, mientras Bruno, el guardia, fuma mirando hacia otro lado con disciplina profesional. Junto a la valla, una mujer con gorra roja discute a gritos con un militar de paisano: «¡Yo misma firmé ese protocolo, así que no me digas que esto está contenido!»',
        'La planta mantiene todas las luces encendidas, aunque ya no quede nadie dentro que pueda apagarlas. La valla está cortada por un sitio y remendada con alambre por otro, y Bruno ya no fuma: vigila con la porra en la mano y la cara de quien no ha dormido en dos noches. «Anoche salieron tres furgonetas y ninguna volvió», dice. «Haz tú las cuentas».',
        'El ejército ha levantado un control en la rotonda y la planta ha quedado dentro del cerco, como todo lo demás que importa. Tras la valla se mueven siluetas con bata blanca, lentas y sin rumbo, y una de ellas parece llevar una gorra roja, o al menos la llevaba cuando aún era una persona.',
        'El polígono se ha convertido en una frontera dentro de la frontera, con vecinos que vigilan la valla por turnos y militares que fingen no verlos. Bruno reparte café de un termo entre quien haga guardia y dice, sin mirar la planta: «Aquí dentro ya solo convivimos nosotros, ellos y lo que sea que dejaran encerrado».',
        'La planta se ha convertido en un mausoleo con aire acondicionado, zumbando en mitad del polígono vacío. El almacén lateral sigue cerrado con llave y dentro, según cuenta Bruno en voz baja, duerme en frío «lo que sea que empezara todo esto».',
        'Una patrulla militar ha empezado a cargar cajas en un camión junto a la planta, mientras los vecinos miran desde la valla y discuten si están evacuando pruebas o borrándolas. Bruno se acerca a la alambrada y susurra: «Hoy preparan su salida; si vas a necesitar algo de ahí dentro, no esperes a la cuenta atrás».',
        'Una columna de humo negro se levanta sobre la planta, porque alguien está quemando papeles o porque el edificio ha empezado a arder por dentro. El almacén lateral sigue en pie entre el olor a plástico quemado, y la muestra, si todavía existe, está a una sola puerta de distancia.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (!s.flags.hablasteElena && s.npcs.elena.alive && s.day <= 1) o.push({ id: 'elena_poligono', label: 'Acercarte a la mujer de la gorra roja', cost: 1, goto: 'elena_escena', effects: [['met', 'elena']] });
      if (!s.flags.hablasteBruno) o.push({ id: 'bruno', label: 'Hablar con Bruno, el guardia', cost: 1, goto: 'poligono',
        effects: [['met', 'bruno'], ['flag', 'hablasteBruno'], ['clue', 'Bruno vio salir tres furgonetas de la planta la noche del escape y nadie le firmó el parte.'],
          ['log', 'narr', 'Bruno apaga el cigarrillo contra la garita y habla sin mirarte: «Yo solo abro y cierro la barrera, pero la noche del escape la abrí tres veces y nadie me firmó el parte; en mi oficio, eso es lo más parecido a una confesión».']] });
      if (!s.cure.muestra && !s.flags.almacenAbierto) {
        if (s.items.includes('llave')) o.push({ id: 'almacen_llave', label: 'Abrir el almacén con la llave de la planta', cost: 1, goto: 'almacen',
          effects: [['flag', 'almacenAbierto']] });
        else o.push({ id: 'forzar_almacen', label: 'Forzar el almacén lateral', cost: 2, goto: 'almacen',
          effects: [['flag', 'almacenAbierto'], ['noise', 'poligono', 4], ['stat', 'robaste', 'el almacén de la planta'],
            ['log', 'mech', 'Fuerzas la cerradura del almacén y el metal chirría tan alto que el sonido rebota entre las naves vacías. ' + (E.hasTag(s, 'manitas') ? 'Tus manos de taller lo resuelven limpio y rápido, aunque el estruendo ya está hecho.' : 'La cerradura grita más que tú, y cualquier cosa con oídos en el polígono sabe ahora dónde estás.')]] });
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
    text: 'Elena lleva la gorra roja calada hasta las cejas, ojeras de tres días sin dormir y la rabia fría de quien firmó un protocolo que otros decidieron romper. «Trabajo en la planta, o trabajaba hasta anoche», dice. «El patógeno escapó por una válvula que yo misma marqué en rojo en mi informe, y existe un protocolo de antídoto, una muestra en el almacén y un cuaderno con todos los datos; lo que no hay es tiempo, ni nadie al mando que quiera escucharlo». Te estudia de arriba abajo antes de preguntar: «¿Y tú de qué lado estás?»',
    options: function (s) {
      return [
        { id: 'creer_elena', label: 'Creerla y ofrecerte a ayudar', cost: 1, goto: 'poligono',
          effects: [['flag', 'hablasteElena'], ['cure', 'verdad'], ['trust', 'elena', 20], ['stat', 'ayudaste', 'Elena'],
            ['log', 'narr', 'Elena asiente una sola vez, como quien firma un contrato: «Entonces escúchame bien: necesitamos la muestra del almacén, mi cuaderno y un laboratorio con luz y frío; yo pongo la cabeza y tú pones las manos y las piernas».']] },
        { id: 'dudar_elena', label: 'Pedirle pruebas antes de meterte en esto', cost: 1, goto: 'poligono',
          check: { label: 'Persuasión (que Elena te enseñe pruebas)', npc: 'elena', base: 44, threshold: 56,
            bonuses: [{ tag: 'medicina', value: 14, label: 'hablas su idioma' }, { tag: 'persuasion', value: 10, label: 'persuasión' }],
            successGoto: 'poligono', failGoto: 'poligono',
            successEffects: [['flag', 'hablasteElena'], ['cure', 'verdad'], ['trust', 'elena', 10],
              ['log', 'narr', 'Elena te enseña en el móvil las fotos que sacó antes de que le quitaran el acceso: la válvula agrietada, el parte de incidencias y la firma de otro al pie. «¿Te basta como prueba?», pregunta. «Pues a trabajar, que el contagio no espera».']],
            failEffects: [['flag', 'hablasteElena'], ['trust', 'elena', -8],
              ['log', 'narr', '—Pruebas, claro, todo el mundo quiere pruebas —dice Elena, guardándose el móvil—. Vuelve a buscarme cuando muerdan a alguien que quieras. Y se marcha hacia el hospital sin mirar atrás.']] } },
        { id: 'dejar_elena', label: 'Alejarte: esto te queda grande', cost: 1, goto: 'calle',
          effects: [['flag', 'hablasteElena'], ['place', 'calle'], ['fear', 5],
            ['log', 'narr', 'La gorra roja de Elena se pierde entre las furgonetas que entran y salen de la planta, y algo te dice que volverá a cruzarse en tu camino, quieras o no quieras meterte en esto.']] },
      ];
    },
  };
  SCENES.almacen = {
    title: 'Almacén de la planta', place: 'poligono',
    art: { priority: 'descubrimiento', actors: [], ono: '¡FSSSH!', bubble: null },
    text: 'El almacén huele a frío industrial, a ozono y a ese aire de nevera que se pega a la ropa. Las cámaras llevan etiquetas azules, el registro de entradas sigue abierto por la noche del escape y, en la nevera del fondo, los viales esperan alineados como soldados en formación. Uno de ellos lleva una pegatina escrita a mano que dice «NO ABRIR SIN PROTOCOLO», y debajo, con otra letra mucho menos firme, alguien añadió una sola palabra: «perdón».',
    options: function (s) {
      var o = [];
      if (!s.cure.muestra) o.push({ id: 'coger_muestra', label: 'Coger la muestra del patógeno', cost: 1, goto: 'poligono',
        effects: [['item', 'muestra'], ['cure', 'muestra'], ['fear', 6],
          ['log', 'mech', 'Guardas la muestra envuelta y protegida, con el vial frío quemándote la palma a través del guante; sin los datos de Elena ni un laboratorio donde trabajar, de momento solo es un frasco que da miedo llevar encima.']] });
      var r = registrar(s, 'poligono', ['reactivos', 'llave', null], 'Registrar neveras y estanterías');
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
    art: function (s) { return { priority: s.npcs.elena.alive && s.day >= 2 ? 'npc' : 'estancia', actors: s.day >= 2 ? ['elena'] : [], ono: '¡PIIIP… PIIIP…', bubble: null }; },
    text: function (s) {
      return dia(s, [
        'Urgencias huele a desinfectante, a sudor y a una espera que ya dura demasiado. Un celador repite que se trata de «un brote de gripe agresiva» sin mirar a nadie a los ojos, mientras en la sala de espera un hombre con la gorra de la planta duerme con la boca abierta y la piel de un gris imposible. Nadie se sienta a su lado, y el hueco vacío dice más que el celador.',
        'El hospital es un barco que se hunde con muy buena megafonía, porque la orden de mantener la calma suena en bucle sobre las camillas que bloquean el pasillo. Elena, con su gorra roja, ayuda a clasificar heridos como si todavía tuviera un puesto allí, y en cierto modo lo tiene: es la única persona que sabe de verdad a qué se enfrentan.',
        'Solo quedan dos plantas con luz estable y una tercera que respira gracias a un generador que tose en el sótano. El laboratorio de abajo sigue cerrado con llave y con el frío funcionando dentro, mientras en el tejado el helicóptero sanitario espera a un piloto que ya no va a venir.',
        'El hospital se ha convertido en un refugio con camas, donde los heridos de verdad conviven con quienes fingen estarlo para no tener que salir a la calle. Elena duerme a ratos en una camilla, con el cuaderno escondido bajo la almohada, si es que todavía consigue dormir.',
        'El hospital ya no consigue fingir que es un hospital: una planta entera está cerrada con camillas cruzadas en las puertas y los pasillos huelen a desinfectante, a sangre seca y a miedo. Quien puede andar ayuda a quien no puede, y Elena, si sigue en pie, se mueve entre la gente con la gorra roja como una señal que todos buscan sin decirlo.',
        'Hoy el hospital se prepara para lo que venga, con el generador revisado, las camillas contadas y una lista de evacuación pegada junto a los ascensores que no funcionan. Abajo, el laboratorio del sótano sigue frío y en silencio, esperando la muestra, los datos y unas manos capaces de convertirlos en una cura.',
        'Esta es la última jornada en que el hospital funcionará como hospital, porque mañana al amanecer el cerco y la horda decidirán por todos. Quien puede andar se marcha con lo puesto, y quien no puede se queda con quien decida quedarse a su lado. Abajo, el laboratorio del sótano zumba alimentado por el generador, una última oportunidad bañada en luz azul.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.npcs.elena.alive && s.day >= 1 && !s.cure.cientifica) o.push({ id: 'elena_hospital', label: 'Hablar con Elena: la cura, en serio', cost: 1, goto: 'elena_cura', effects: [['met', 'elena']] });
      if (!s.cure.cuaderno) o.push({ id: 'taquilla_elena', label: 'Buscar la taquilla de Elena', cost: 2, goto: 'hospital',
        effects: [['item', 'cuaderno'], ['cure', 'cuaderno'], ['noise', 'hospital', 1],
          ['log', 'narr', s.npcs.elena.alive ? 'Elena te ve salir con su cuaderno bajo el brazo y asiente despacio: «Si me pasa algo ahí fuera, prométeme que eso no se perderá».' : 'En la taquilla de Elena encuentras su gorra roja de repuesto, una foto doblada y el cuaderno con todos los datos; la cura sigue siendo posible aunque ella ya no esté para sintetizarla.']] });
      var r = registrar(s, 'hospital', ['vendas', 'antibioticos', null], 'Registrar urgencias y almacenes');
      if (r) o.push(r);
      if (E.hasTag(s, 'medicina') && !s.flags.estabilizaste) o.push({ id: 'estabilizar', label: 'Estabilizar a un herido (enfermera)', cost: 2, goto: 'hospital',
        effects: [['flag', 'estabilizaste'], ['stat', 'ayudaste', 'un herido del hospital'], ['trust', 'elena', 15], ['fear', -6],
          ['log', 'narr', 'Tus manos saben lo que hacen incluso con el ruido de la sala de espera de fondo, y el herido vuelve a respirar con un ritmo más tranquilo. Elena te observa trabajar y te mira como se mira a un colega, no a un extraño que pasaba por allí.']] });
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
      return 'Elena despliega el protocolo sobre una camilla manchada como quien abre el mapa de un tesoro que nadie más quiere buscar. «El antídoto existe sobre el papel», dice, «pero para hacerlo real necesito la muestra, los datos y un laboratorio con frío y luz». ' +
        (falta.length ? '«Todavía nos falta ' + falta.join(' y ') + ', y sin eso no puedo ni empezar».' : '«Lo tenemos todo, así que solo falta bajar al laboratorio y conseguir que nadie nos interrumpa, ni los vivos ni los muertos».') +
        ' Se ajusta la gorra roja con un gesto seco y te mira sin pestañear: «Yo pongo la cabeza, y tú te encargas de que nadie me la quite».';
    },
    options: function (s) {
      return [
        { id: 'comprometer_elena', label: 'Comprometerte: tú traes lo que falta y la cubres', cost: 1, goto: 'hospital',
          check: { label: 'Persuasión (que Elena se comprometa)', npc: 'elena', base: 44, threshold: 58,
            bonuses: [{ flag: 'hablasteElena', value: 12, label: 'la creíste el día 0' }, { tag: 'medicina', value: 12, label: 'colega de oficio' }, { tag: 'persuasion', value: 10, label: 'persuasión' }, { item: 'muestra', value: 14, label: 'ya traes la muestra' }],
            successGoto: 'hospital', failGoto: 'hospital',
            successEffects: [['cure', 'cientifica'], ['cure', 'verdad'], ['trust', 'elena', 15], ['stat', 'promesas', 'cubrir a Elena'],
              ['log', 'narr', 'Elena te estrecha la mano con fuerza de taller: «Trato hecho, y escúchame bien: si caigo yo, coges mi cuaderno y buscas a Lucía, la farmacéutica, porque ella puede intentarlo; saldrá peor, pero puede salir».']],
            failEffects: [['trust', 'elena', -5], ['log', 'narr', '—No me fío de los héroes de un solo día —dice Elena, cruzándose de brazos—. Trae la muestra y entonces hablamos en serio. Todavía puede salir bien, aunque cada día que pasa costará más convencerla.']] } },
        { id: 'preguntar_alternativa', label: 'Preguntarle qué pasa si ella no puede hacerlo', cost: 1, goto: 'hospital',
          effects: [['cure', 'verdad'], ['log', 'narr', 'Elena baja la voz para que no la oiga la sala entera: «Si yo no puedo, Lucía la farmacéutica podría intentarlo con mi cuaderno y unos reactivos; tardaría más y saldría peor, pero saldría. Que nadie dependa de una sola persona, ni siquiera de mí».']] },
        { id: 'dejar_elena_cura', label: 'Dejarlo para luego', cost: 1, goto: 'hospital', effects: [['fear', 3]] },
      ];
    },
  };

  SCENES.colegio = {
    title: 'Colegio — refugio', place: 'colegio',
    art: { priority: 'npc', actors: ['sara'], ono: null, bubble: 'Aquí dormimos cuarenta. Roncamos en coro.' },
    text: function (s) {
      return dia(s, [
        'El colegio huele a tiza, a pasillo encerado y a bocadillos de media mañana. Hoy todavía es solo un colegio, aunque el conserje mira la radio de su garita como si el aparato le debiera dinero y no pensara pagárselo.',
        'El gimnasio del colegio se ha convertido en un refugio de colchonetas alineadas, mantas prestadas y cuarenta personas que duermen con un ojo abierto. En la pizarra cuelga la lista de turnos de guardia, Sara entrevista a quien se deja grabar y los niños dibujan zombis con sonrisas enormes, que también es una forma de domar el miedo.',
        'El refugio del colegio tiene normas escritas a mano, una cocina que nunca se apaga del todo y un patio vigilado por turnos. También tiene miedo, pero es un miedo organizado, que siempre es mejor que el pánico suelto. Dormir aquí es seguro; quedarse para siempre, en cambio, es imposible, porque la comida manda y se está acabando.',
        'Dos familias se marcharon de noche hacia el cerco con las mochilas a la espalda y nadie sabe si llegaron a alguna parte. En la pizarra del gimnasio alguien ha escrito con tiza grande «DÍA TRES: SEGUIMOS», y debajo, con una letra mucho más pequeña, otra mano ha añadido: «de momento».',
        'El refugio del colegio se ha agrietado por dentro, porque unas familias quieren marcharse hacia el cerco y otras acusan a quien se va de abandonar a los niños y a los viejos. En la pizarra, bajo el «DÍA TRES: SEGUIMOS» de ayer, que nadie ha borrado, alguien ha escrito con tiza temblorosa: «¿Seguimos quiénes?».',
        'Hoy el gimnasio huele a sopa, a mantas húmedas y a mochilas preparadas junto a cada colchoneta. Sara ayuda a repartir comida, vendas y pilas según la lista de la pizarra, mientras los niños dibujan mapas de salida con ceras de colores y los adultos fingen que esos mapas son solo un juego.',
        'El colegio se va vaciando porque cada grupo prepara su propio final y nadie quiere quedarse a esperar el de los demás. Quedan las colchonetas en filas, los dibujos de zombis sonrientes pegados en la pared y una pizarra que nadie se atreve a borrar antes del amanecer de mañana.',
      ]);
    },
    options: function (s) {
      var o = [];
      if (s.day >= 5 && !s.flags.planEvacuacionColegio) o.push({ id: 'plan_colegio', label: 'Revisar mochilas y salidas con Sara', cost: 1, goto: 'colegio',
        effects: [['flag', 'planEvacuacionColegio'], ['trust', 'sara', 12], ['fear', -8], ['item', 'comida'],
          ['clue', 'Sara anotó las salidas del colegio y los turnos del cerco que se ven desde el patio.'],
          ['log', 'narr', 'Sara recorre el gimnasio contigo, mochila a mochila, comprobando agua, comida y quién puede caminar sin ayuda cuando llegue el amanecer. «Preparar la salida no es rendirse», dice, cerrando la libreta. «Es darle a la gente una oportunidad de seguir siendo gente».']] });
      if (s.day >= 1 && !s.flags.ayudasteColegio) o.push({ id: 'ayudar_colegio', label: 'Ayudar en el refugio: guardia, cocina, niños', cost: 2, goto: 'colegio',
        effects: [['flag', 'ayudasteColegio'], ['stat', 'ayudaste', 'el refugio del colegio'], ['fear', -10], ['tired', 6],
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
    title: 'Laboratorio del hospital', place: 'laboratorio',
    art: function (s) { return { priority: 'descubrimiento', actors: s.cure.cientifica ? ['elena'] : s.cure.alternativa ? ['lucia'] : [], ono: '¡PIIIP!', bubble: null }; },
    text: function (s) {
      var listo = (s.cure.muestra || s.cure.cuaderno) && (s.cure.cientifica || s.cure.alternativa);
      return 'El laboratorio del sótano zumba con el generador y huele a frío, a metal y a desinfectante viejo. La luz azul de las neveras tiñe las paredes, la campana de extracción respira sobre la mesa y todo el cuarto guarda ese silencio tenso de los sitios donde el futuro se decide con guantes de látex. ' +
        (listo ? 'Todo lo necesario está ya sobre la mesa, o casi, y solo falta ponerse a trabajar y conseguir que la ciudad aguante en pie mientras la síntesis termina.' :
          'Sin la muestra, sin los datos o sin alguien que sepa leerlos, este laboratorio no es más que una habitación fría con muy buena iluminación para morir.');
    },
    options: function (s) {
      var o = [];
      var puede = (s.cure.muestra || s.cure.cuaderno) && (s.cure.cientifica || s.cure.alternativa);
      if (puede && !s.cure.sintetizada) o.push({ id: 'sintetizar', label: 'Sintetizar la cura (defender el laboratorio mientras tanto)', cost: 2, goto: 'sintesis',
        effects: [['flag', 'sintesisEnMarcha']] });
      if (!s.cure.alternativa && !s.cure.cientifica && s.cure.cuaderno && s.items.includes('reactivos')) o.push({ id: 'lucia_alternativa', label: 'Traer a Lucía con el cuaderno y los reactivos', cost: 2, goto: 'laboratorio',
        effects: [['cure', 'alternativa'], ['trust', 'lucia', 10],
          ['log', 'mech', 'Lucía se recoge el pelo, abre el cuaderno de Elena junto a los reactivos y respira hondo antes de tocar nada; su camino será más lento y el resultado peor, pero la cura sigue siendo posible aunque Elena ya no pueda hacerla.']] });
      var r = registrar(s, 'laboratorio', ['reactivos', 'vendas', null], 'Registrar neveras y armarios');
      if (r) o.push(r);
      o.push({ id: 'subir_hospital', label: 'Subir al hospital', cost: 1, move: true, goto: 'hospital', effects: [['place', 'hospital']] });
      return cap5(o);
    },
  };
  SCENES.sintesis = {
    title: 'La síntesis', place: 'laboratorio',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR! ¡PIIIP!', bubble: '¡No dejes que entren!' },
    text: 'La campana de extracción ruge sobre la mesa, los viales cambian de color bajo la luz azul y, como si la ciudad entera pudiera olerlo, algo empieza a golpear la puerta del laboratorio. Son golpes lentos y constantes, con ritmo de hambre y uñas contra la madera. Quien está sintetizando la cura no puede parar ahora sin perderlo todo, así que defender la puerta te toca a ti.',
    options: [
      combatOpt('defender_lab', 'Defender la puerta del laboratorio', 1, {
        enemy: 'Zombis en la puerta del laboratorio', pulses: 10, noisePlace: 'laboratorio', noise: 3,
        actions: [{ id: 'empujon', partial: 5, total: 8 }, { id: 'cuerpo', partial: 6, total: 10 },
          { id: 'esquiva', partial: 5, total: 8 }, { id: 'huida', partial: 5, total: 9 }],
        winGoto: 'final_cura', partialGoto: 'final_cura', loseGoto: 'hospital',
        winEffects: [['cure', 'sintetizada'], ['fear', -10]],
        partialEffects: [['cure', 'sintetizada'], ['health', -12], ['fear', 10],
          ['log', 'danger', 'La cura sale adelante entre el ruido de la campana, pero tú sales de la puerta tocado y con la madera astillada a tu espalda.']],
        loseEffects: [['health', -22, 'Los muertos entraron en el laboratorio y sus manos frías te arrastraron lejos de la mesa antes de que pudieras cerrar la puerta.'], ['fear', 18], ['place', 'hospital'],
          ['log', 'danger', 'La síntesis se interrumpe entre cristales rotos y gemidos, aunque no se pierde todo: los datos quedan a salvo para otro intento, si la ciudad te deja volver al laboratorio antes del amanecer del día 7.']],
      }),
      { id: 'barricar_lab', label: 'Barricar la puerta y ganar minutos', cost: 1, goto: 'sintesis',
        if: function (st) { return st.items.includes('tablones') && !st.flags.labBarricado; },
        effects: [['removeItem', 'tablones'], ['flag', 'labBarricado'], ['fear', -8], ['noise', 'laboratorio', 2],
          ['log', 'mech', 'Clavas los tablones cruzados sobre la puerta del laboratorio y la madera cruje prometiendo aguantar un poco más; el martilleo, eso sí, resonará por los pasillos y llamará a todo lo que aún se mueva en el hospital.']] },
      { id: 'abortar_sintesis', label: 'Abortar y huir con los datos', cost: 1, goto: 'hospital',
        if: function (st) { return st.day < 7; },
        effects: [['fear', 8], ['place', 'hospital'], ['log', 'narr', 'Sales por la puerta de servicio con el cuaderno apretado contra el pecho y el ruido de los golpes alejándose a tu espalda; la cura puede esperar un día más, pero la horda no espera a nadie.']] },
      { id: 'abortar_final', label: 'Abortar: ya no hay mañana para la cura', cost: 0, goto: 'final',
        if: function (st) { return st.day >= 7; },
        effects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Abortaste la síntesis al amanecer del día 7 y saliste del laboratorio con los datos bajo el brazo, pero sin la cura que la ciudad necesitaba.' }]] },
    ],
  };
  SCENES.final_cura = {
    title: 'La cura', place: 'laboratorio',
    art: { priority: 'descubrimiento', actors: [], ono: '¡PIIIP! ✓', bubble: null },
    text: 'El vial final es de un azul tan limpio que parece mentira en esta ciudad cubierta de humo y de hedor. No es un milagro, sino algo mejor y más frágil: un protocolo que funciona, una dosis que se puede replicar y una noticia que el ejército no podrá tapar si llega a las radios correctas. Sara ya está grabando con la voz temblándole de alegría y Lucía llora riéndose, con las manos aún enguantadas. La ciudad sigue rodeada por el cerco, pero por primera vez ese cerco tiene una puerta, y lleva tu nombre.',
    options: [
      { id: 'cerrar_cura', label: 'Entregar la cura y contar la historia entera', cost: 0, goto: 'final',
        effects: [['finish', { id: 'cura', title: 'La cura', cause: 'Sintetizaste el antídoto en el laboratorio del hospital y la ciudad cercada tuvo por fin una salida.' }]] },
    ],
  };

  SCENES.cerco = {
    title: 'El cerco militar', place: 'cerco',
    art: { priority: 'peligro', actors: ['soldado'], ono: '¡ALTO! ¡NO CRUCEN!', bubble: 'Nadie sale. Órdenes.' },
    text: function (s) {
      if (s.day < 2) return 'Todavía no hay cerco que se pueda ver, solo una rotonda, un control de tráfico demasiado serio para la hora que es y militares de paisano que fingen mirar el móvil. La ciudad aún cree que puede salir de sí misma cuando quiera, y esa inocencia ya huele a pasado.';
      return 'Hay vallas, focos que ciegan, un blindado con el motor en marcha y soldados muy jóvenes con el miedo metido dentro del uniforme. El cerco no es un muro, sino una decisión tomada lejos de aquí y vestida con alambrada. Al otro lado se extiende la carretera vacía y el mundo que sigue girando sin vosotros, mientras un altavoz repite que todo esto es por vuestra seguridad y nadie, dentro, se lo cree ya.';
    },
    options: function (s) {
      var o = [];
      if (s.day >= 2) {
        o.push({ id: 'observar_cerco', label: 'Observar el cerco: turnos, puntos débiles', cost: 2, goto: 'cerco',
          effects: [['flag', 'conocesCerco'], ['clue', 'El cerco militar se cerrará del todo al amanecer del día 7.'],
            ['log', 'mech', 'Observando los turnos entiendes que el cerco se cerrará del todo al amanecer del día 7, con más focos, más soldados y órdenes mucho peores; después de eso no habrá ni cura que entregar ni huida que intentar, solo la limpieza que el ejército no se atreve a nombrar.']] });
        o.push({ id: 'negociar_cerco', label: 'Negociar con el oficial: información por salida', cost: 1, goto: 'cerco',
          check: { label: 'Persuasión (oficial del cerco)', base: 30, threshold: 70,
            bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'conocesCerco', value: 10, label: 'conoces sus turnos' }],
            successGoto: 'cerco', failGoto: 'cerco',
            successEffects: [['flag', 'oficialTeDebe'], ['log', 'narr', 'El oficial se acerca a la valla y baja la voz para que no lo oigan sus propios soldados: «Si traes algo que de verdad valga la pena, miraré a otro lado una vez, solo una».']],
            failEffects: [['fear', 8], ['log', 'narr', '—Nadie sale, son órdenes —dice el oficial, y lo repite como quien necesita escuchárselo a sí mismo para seguir creyéndoselo.']] } });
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
      return 'La noche cae de golpe sobre la ciudad cercada y las calles cambian de dueño, porque en la oscuridad los gemidos se escuchan antes de ver de dónde vienen. ' +
        (seguro ? 'Donde estás puedes dormir con la puerta cerrada y alguien de guardia al otro lado, y tu cuerpo lo sabe, porque empieza a apagarse solo en cuanto te sientas.' :
          'Donde estás no es un buen sitio para dormir y lo sabes perfectamente, porque fuera los ruidos ya no son de gente viva. Dormir aquí es una apuesta contra la horda, y seguir despierto hasta el amanecer es otra apuesta todavía peor.') +
        ' Cuando amanezca será el día ' + (s.day + 1) + (s.day + 1 >= 7 ? ', el amanecer en el que todo se decide de una vez.' : ' de una ciudad que cada mañana amanece un poco menos ciudad.');
    },
    options: function (s) {
      var seguro = (s.flags.casaBarricada && s.place === 'casa') || s.place === 'colegio' || s.place === 'bar' || (s.flags.refugioFarmacia && s.place === 'farmacia');
      var o = [
        { id: 'dormir', label: seguro ? 'Dormir aquí, a salvo' : 'Dormir aquí, sea lo que sea', cost: 0, goto: '__return__',
          effects: [['sleep', seguro ? 'seguro' : (s.place === 'casa' || s.place === 'farmacia' ? 'regular' : 'intemperie')]] },
      ];
      if (s.day < 6) o.push({ id: 'seguir_despierto', label: 'Seguir despierto unas horas más (miedo y errores)', cost: 0, goto: '__return__',
        effects: [['actions', 4], ['fear', 12], ['tired', 20], ['health', -4, 'Tu cuerpo, exhausto y sin dormir, dijo basta en mitad de la noche y te obligó a sentarte contra la pared.'], ['log', 'mech', 'Le robas unas horas a la noche a fuerza de café frío y de miedo, y cada ruido de la calle te mantiene despierto un poco más; mañana tu cuerpo te pasará la factura entera.']] });
      return o;
    },
  };

  // ================= BEATS DEL DIRECTOR =================
  SCENES.beat_furgonetas = {
    title: 'Por lo tanto… las furgonetas', place: 'calle',
    art: { priority: 'descubrimiento', actors: ['sara'], ono: '¡CLIC!', bubble: '¿Has visto eso? ¡Grábalo!' },
    text: 'Tres furgonetas sin rotular cruzan la calle en convoy, demasiado despacio para ser tráfico normal y demasiado deprisa para ser cualquier otra cosa inocente. Sara, la periodista, las graba con el móvil desde el portal, con la respiración contenida. «Esto no es un incidente», dice sin dejar de grabar. «Esto es la evacuación de algo que no quieren que veamos». Una de las furgonetas lleva el logotipo tapado con cinta, y debajo, a medias, todavía se lee el principio de una palabra: BIO—.',
    options: [
      { id: 'seguir_furgonetas', label: 'Seguir el convoy hasta el polígono', cost: 2, goto: 'poligono',
        effects: [['clue', 'Un convoy de furgonetas sin rotular se dirigía hacia la planta con el logotipo tapado con cinta.'], ['place', 'poligono'], ['fear', 5]] },
      { id: 'hablar_sara_beat', label: 'Quedarte con Sara y comparar notas', cost: 1, goto: '__return__',
        effects: [['met', 'sara'], ['flag', 'hablasteSara'], ['clue', 'Sara tenía una fuente dentro de la planta que dejó de contestar la noche del escape.'], ['trust', 'sara', 10]] },
      { id: 'ignorar_furgonetas', label: 'Ignorarlo. Hoy ya has tenido suficiente', cost: 1, goto: '__return__',
        effects: [['fear', 4], ['log', 'info', 'Apartas la mirada del convoy y sigues con tu día como si nada hubiera pasado, aunque sabes que es otra señal que dejas escapar y que la ciudad no te lo va a perdonar gratis.']] },
    ],
  };
  SCENES.beat_brote = {
    title: 'Pero… el brote', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR! ¡CORRE!', bubble: null },
    text: 'Amanece el primer día del brote y la ciudad ya no finge normalidad. En la esquina, un hombre con la gorra de la planta se abalanza sobre un repartidor que grita que lo conoce, que es su primo y que le suelte, por favor. Pero ya no es su primo: es carne muerta con la cara de su primo, y muerde buscando contagio, no comida. La gente echa a correr en todas direcciones y tú estás demasiado cerca para fingir que no lo has visto.',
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
        effects: [['clue', 'Los mordidos se levantan en cuestión de horas, porque la mordida contagia.'], ['fear', 14],
          ['log', 'mech', 'Te quedas mirando un segundo de más y aprendes algo horrible y útil: esos muertos no muerden por hambre, porque muerden para contagiar, y cada mordida es una sentencia que camina.']] },
    ],
  };
  SCENES.beat_cerco = {
    title: 'Por lo tanto… el cerco', place: 'calle',
    art: { priority: 'descubrimiento', actors: ['soldado'], ono: '¡ATENCIÓN!', bubble: 'La ciudad queda en cuarentena.' },
    text: 'Al amanecer del segundo día, los altavoces del ejército despiertan al barrio entero: «La ciudad queda en cuarentena, nadie entra y nadie sale, es por su seguridad». En la rotonda ya han levantado vallas y focos que barren las fachadas, y Marta, desde la puerta del bar con la cuchara en la mano, lo resume mejor que ningún altavoz: «Nos han encerrado con el problema dentro y han tirado la llave fuera».',
    options: [
      { id: 'ir_cerco_beat', label: 'Ir a ver el cerco con tus propios ojos', cost: 2, goto: 'cerco', effects: [['place', 'cerco'], ['clock', 'cerco', 2]] },
      { id: 'organizar_beat', label: 'Ayudar a organizar el barrio: refugios y turnos', cost: 2, goto: '__return__',
        effects: [['trust', 'marta', 12], ['trust', 'lucia', 8], ['stat', 'ayudaste', 'el barrio el día del cerco'], ['fear', -8]] },
      { id: 'buscar_elena_beat', label: 'Buscar a Elena: si hay cura, es ahora', cost: 2, goto: 'hospital', effects: [['place', 'hospital']] },
    ],
  };
  SCENES.beat_convivencia = {
    title: 'Por lo tanto… aprender a convivir', place: 'colegio',
    art: { priority: 'npc', actors: ['marta', 'sara'], ono: '¡TOC TOC!', bubble: 'Aquí se duerme por turnos. Y se reparte por turnos.' },
    text: 'En el día 3, el gimnasio del colegio huele a sopa aguada, a mantas húmedas y a humanidad que lleva demasiado tiempo durmiendo con un ojo abierto. Marta ha escrito los turnos de guardia y de cocina en la pizarra, bajo la lista de raciones, y Sara apunta los nombres de quienes han llegado durante la noche con la libreta apoyada en las rodillas. Entonces llaman a la puerta con los nudillos, despacio, como llama quien teme que al otro lado ya no quede nadie vivo: es una familia del bloque de al lado, con una niña dormida en brazos y una mochila vacía. «Si entran, la comida dura menos», dice un hombre desde su colchoneta, sin levantar la voz. Marta te mira a ti antes de contestar, con la cuchara en la mano: «Aquí nadie sobra, pero tampoco sobra nada, así que dime tú cómo lo repartimos».',
    options: function (s) {
      var tieneComida = s.items.includes('comida');
      return [
        { id: 'convivencia_turno', label: 'Apuntarte a la guardia y a la cocina', cost: 2, goto: '__return__',
          effects: [['flag', 'convivenciaTurno'], ['trust', 'marta', 12], ['trust', 'sara', 8], ['fear', -8], ['tired', 6],
            ['stat', 'ayudaste', 'el refugio en la convivencia'],
            ['log', 'narr', 'Pasas la tarde fregando ollas, repartiendo agua y haciendo guardia junto a la puerta mientras la familia nueva se instala entre las colchonetas. Marta lo apunta todo en su libreta, también tu nombre, y dice: «Quien ayuda hoy, mañana no cena solo».']] },
        { id: 'convivencia_compartir', label: tieneComida ? 'Compartir tu comida y que entren' : 'Defender que entren y repartir las raciones', cost: 1, goto: '__return__',
          effects: [['flag', 'convivenciaAbierta'], ['trust', 'marta', 8], ['trust', 'sara', 10], ['fear', -4],
            ['stat', 'ayudaste', 'la familia que llegó al refugio']].concat(tieneComida ? [['removeItem', 'comida']] : [['tired', 6]]).concat([
            ['log', 'narr', tieneComida
              ? 'Dejas tu comida sobre la mesa común y la niña se despierta con el olor de la sopa, mirándote como si hubieras hecho un truco de magia. Sara lo escribe en su libreta y murmura: «Esto, cuando todo acabe, va a importar más que los titulares».'
              : 'Defiendes en voz alta que la puerta se abra y que las raciones se repartan entre todos, aunque toquen a menos. Marta asiente y sirve la primera cucharada a la niña, y el hombre de la colchoneta baja la mirada y le hace sitio sin decir nada.']]) },
        { id: 'convivencia_apartado', label: 'Guardar lo tuyo y dormir apartado', cost: 1, goto: '__return__',
          effects: [['flag', 'convivenciaApartado'], ['trust', 'marta', -8], ['fear', -4], ['tired', -10],
            ['log', 'narr', 'Te apartas a un rincón del gimnasio con tus cosas bien pegadas al cuerpo y duermes de un tirón, como no dormías desde que empezó todo. Al despertar, la familia nueva ya forma parte del refugio y Marta te sirve la sopa sin mirarte, que en su idioma es una frase entera.']] },
      ];
    },
  };
  SCENES.beat_fractura = {
    title: 'Pero… la fractura', place: 'hospital',
    art: { priority: 'peligro', actors: ['elena', 'zombi'], ono: '¡ELENA!', bubble: '¡La taquilla! ¡El cuaderno!' },
    text: 'En el día 4, el hospital pierde una planta entera en menos de una hora: un paciente que figuraba como «estable» se levanta en la sala de espera con los ojos blancos y el pánico hace el resto, entre camillas volcadas y gritos que se pisan. Elena queda atrapada al fondo, con su gorra roja visible sobre la multitud que empuja. Te ve entre la gente y grita por encima del ruido: «¡La taquilla, acuérdate de la taquilla! ¡Si no salgo de aquí, coge el cuaderno!»',
    options: [
      combatOpt('rescatar_elena', 'Abrirte paso hasta Elena', 1, {
        enemy: 'La sala de espera se levanta', pulses: 9, noisePlace: 'hospital', noise: 3,
        actions: [{ id: 'empujon', partial: 5, total: 8 }, { id: 'cuerpo', partial: 6, total: 10 },
          { id: 'esquiva', partial: 5, total: 8 }, { id: 'huida', partial: 5, total: 9 }],
        winGoto: 'hospital', partialGoto: 'hospital', loseGoto: 'calle',
        winEffects: [['trust', 'elena', 25], ['cure', 'cientifica'], ['stat', 'ayudaste', 'Elena en el hospital'],
          ['log', 'narr', 'La sacas de entre las camillas a empujones, con su gorra roja torcida y la respiración rota. «Vale», dice Elena, agarrándose a tu brazo. «A partir de ahora tú mandas y yo sintetizo».']],
        partialEffects: [['health', -12], ['fear', 12], ['trust', 'elena', 15], ['cure', 'cientifica']],
        loseEffects: [['health', -20, 'La sala de espera convertida en horda te venció a empujones y arañazos, y saliste del hospital sangrando y sin Elena.'], ['fear', 18], ['place', 'calle'],
          ['npcAlive', 'elena', false], ['log', 'danger', 'Elena no consigue salir del hospital y su gorra roja desaparece entre la multitud que gime. Su cuaderno sigue guardado en la taquilla, así que la cura no muere con ella, aunque a partir de ahora todo será más difícil.']],
      }),
      { id: 'cuaderno_beat', label: 'Ir a por el cuaderno de la taquilla', cost: 1, goto: 'hospital',
        effects: [['item', 'cuaderno'], ['cure', 'cuaderno'], ['npcAlive', 'elena', false], ['fear', 14],
          ['log', 'danger', 'Coges el cuaderno de la taquilla y también su gorra roja de repuesto, mientras detrás de ti la sala de espera se apaga entre gemidos. Si la cura sigue adelante, tendrá que ser Lucía quien la intente con estos datos.']] },
      { id: 'huir_fractura', label: 'Huir del hospital', cost: 1, goto: 'calle',
        effects: [['npcAlive', 'elena', false], ['fear', 16], ['place', 'calle'],
          ['log', 'danger', 'Corres fuera del hospital sin mirar atrás, y la gorra roja de Elena se queda perdida entre la multitud. Su cuaderno, guardado en la taquilla, esperará a quien se atreva a volver a por él.']] },
    ],
  };
  SCENES.beat_sara = {
    title: 'Por lo tanto… Sara te busca', place: 'bar',
    art: { priority: 'npc', actors: ['sara'], ono: null, bubble: 'Te he estado buscando. Escucha.' },
    text: 'Sara te encuentra donde estés, con la libreta empapada por la humedad de la calle y la grabadora en alto, como una antorcha pequeña. «Llevo días juntando piezas y todas apuntan a lo mismo: la planta, Elena, una muestra y un protocolo de antídoto», dice sin darte tiempo a saludar. «Si no lo persigues tú no lo perseguirá nadie, y al amanecer del día 7 el ejército limpiará la ciudad con nosotros dentro». Te deja en la mano una nota con tres nombres y una dirección, y añade, ya marchándose: «No me hagas escribir tu obituario».',
    options: [
      { id: 'aceptar_sara', label: 'Aceptar: perseguir la cura en serio', cost: 1, goto: '__return__',
        effects: [['cure', 'verdad'], ['trust', 'sara', 15], ['flag', 'saraTeEmpujo'],
          ['log', 'mech', 'Aceptas el encargo de Sara y la verdad de la planta deja de ser un rumor para convertirse en tu responsabilidad; ahora te faltan la muestra o los datos, y unas manos capaces de sintetizar el antídoto.']] },
      { id: 'preguntar_sara_elena', label: 'Preguntarle dónde está Elena exactamente', cost: 1, goto: '__return__',
        effects: [['cure', 'verdad'], ['trust', 'sara', 8],
          ['log', 'narr', 'Sara ni siquiera consulta la libreta para responderte: «Elena estará en el hospital si sigue viva, y si no, su cuaderno seguirá en su taquilla; la gorra roja no se pierde, se hereda».']] },
      { id: 'rechazar_sara', label: 'Rechazarlo: quieres salir, no salvar la ciudad', cost: 1, goto: '__return__',
        effects: [['trust', 'sara', -15], ['fear', 6],
          ['log', 'narr', 'Sara te mira como se mira un titular triste antes de imprimirlo. «Entonces corre todo lo que quieras», dice, «pero el cerco no tiene puerta y tú lo sabes tan bien como yo».']] },
    ],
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
      return 'En el día 5, el bar de Marta se ha convertido en una mesa de trueque y de planes, con el olor de la sopa mezclado con el de la lejía y el humo que entra cada vez que se abre la puerta. ' + memoria +
        ' Sara lee en voz alta lo que falta para la cura y lo que sobra para huir, y entonces una patrulla militar golpea el cristal desde la calle: el oficial quiere hablar con quien represente al barrio, y algunos vecinos ya murmuran que entregar lo que se sabe de la planta podría comprar una salida. Marta golpea la barra con la cuchara y te mira: «Hoy se prepara el final, cariño, así que elige bien qué preparamos».';
    },
    options: function (s) {
      var o = [];
      var itemCura = !s.items.includes('reactivos') ? 'reactivos' : 'vendas';
      o.push({ id: 'preparacion_plan_cura', label: 'Revisar el plan de la cura, pieza a pieza', cost: 2, goto: '__return__',
        effects: [['flag', 'planCuraRevisado'], ['cure', 'verdad'], ['item', itemCura], ['trust', 'sara', 10], ['fear', -6],
          ['log', 'narr', 'Sara despliega su libreta sobre la barra y repasáis en voz baja la muestra, el cuaderno, el laboratorio y quién puede sintetizar la cura si Elena ya no puede hacerlo. ' +
            (itemCura === 'reactivos'
              ? 'Del trueque de la mesa salen unos reactivos envueltos para que no tintineen, y Marta los empuja hacia ti: «Para Lucía, por si tiene que intentarlo ella».'
              : 'Del trueque de la mesa salen vendas limpias y pilas para la linterna, y Marta las empuja hacia ti: «Para el laboratorio, que allí abajo la luz también se acaba».')]] });
      if (!s.flags.oficialTeDebe) o.push({ id: 'preparacion_negociar_patrulla', label: 'Hablar con la patrulla en nombre del barrio', cost: 1, goto: '__return__',
        check: { label: 'Persuasión (patrulla del cerco)', base: 32, threshold: 64,
          bonuses: [{ tag: 'persuasion', value: 12, label: 'persuasión' }, { flag: 'conocesCerco', value: 10, label: 'conoces sus turnos' },
            { flag: 'convivenciaTurno', value: 10, label: 'el refugio te respalda' }, { flag: 'convivenciaAbierta', value: 10, label: 'el refugio te respalda' },
            { flag: 'mesaComun', value: 6, label: 'te sentaste a la mesa común' }],
          successGoto: '__return__', failGoto: '__return__',
          successEffects: [['flag', 'oficialTeDebe'], ['flag', 'conocesCerco'], ['trust', 'marta', 8],
            ['log', 'narr', 'El oficial escucha con la visera baja y, cuando sus soldados miran hacia la rotonda, baja la voz: «Si traes la cura o algo que de verdad valga la pena, miraré a otro lado una vez; no me hagas arrepentirme». Marta, desde la puerta, asiente como quien apunta una deuda en la libreta.']],
          failEffects: [['fear', 8], ['trust', 'marta', -4],
            ['log', 'narr', '—Nadie sale y nadie negocia, son órdenes —dice el oficial, y la patrulla se aleja calle abajo entre el ruido de las botas. Sara cierra la libreta de golpe: «Pues entonces la cura, porque el cerco no tiene puerta».']] } });
      else o.push({ id: 'preparacion_confirmar_cerco', label: 'Confirmar con la patrulla lo prometido', cost: 1, goto: '__return__',
        effects: [['flag', 'planCercoRevisado'], ['flag', 'conocesCerco'], ['fear', -6],
          ['log', 'narr', 'El oficial te reconoce junto a la valla y asiente una sola vez, sin bajar la visera ni decir palabra. No es una promesa escrita en ningún sitio, pero en una ciudad cercada un gesto así vale casi tanto como una llave.']] });
      var tieneComida = s.items.includes('comida');
      o.push({ id: 'preparacion_trueque', label: tieneComida ? 'Cambiar tu comida por tablones y pilas' : 'Ayudar en el trueque y el inventario', cost: tieneComida ? 1 : 2, goto: '__return__',
        effects: [['flag', 'truequePreparacion'], ['trust', 'marta', 10], ['fear', -4]].concat(
          tieneComida ? [['removeItem', 'comida'], ['item', 'tablones']] : [['item', 'comida'], ['tired', 6]]).concat([
          ['log', 'narr', tieneComida
            ? 'Tu comida pasa a la despensa común y a cambio te llevas tablones y clavos para barricar una puerta cuando haga falta. Marta lo apunta en la libreta y dice: «Trato justo, que es lo único que nos queda por inventar».'
            : 'Pasas la tarde contando latas, pilas y vendas con Marta, y al terminar te entrega comida de la despensa común sin apuntarla como deuda. «Hoy se prepara todo», dice, «y nadie prepara nada con el estómago vacío».']]) });
      o.push({ id: 'preparacion_refugio', label: 'Preparar el refugio con los vecinos', cost: 2, goto: '__return__',
        effects: [['flag', 'refugioPreparado'], ['trust', 'marta', s.flags.convivenciaApartado ? 6 : 12], ['fear', -8], ['tired', 6],
          ['stat', 'ayudaste', 'preparar el refugio'],
          ['log', 'narr', s.flags.convivenciaApartado
            ? 'Esta vez te quedas hasta el final, moviendo mesas, contando agua y reforzando la puerta del bar junto a los vecinos. Marta te sirve la sopa mirándote a los ojos, y ese gesto, en su idioma, también es una frase entera.'
            : 'Movís mesas, contáis el agua y reforzáis la puerta del bar entre todos, con la radio pirata de Sara sonando bajito al fondo. Cuando termináis, el refugio sigue siendo frágil, pero ya es un plan y no solo un sitio donde esperar.']] });
      return o;
    },
  };
  SCENES.beat_cuenta = {
    title: 'Pero… la cuenta atrás', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi'], ono: '¡GRRR! ¡GRRR!', bubble: null },
    text: 'En el día 6, la horda deriva hacia el barrio siguiendo el rastro de ruido, humo y sangre de toda la semana, mientras el ejército refuerza el cerco preparándose para el amanecer de mañana. Marta lo dice desde la puerta del bar, con la cuchara en la mano como una batuta de directora de orquesta: «Hoy se decide todo, porque mañana, al amanecer del día 7, solo se cobra». Lo que te falte para completar la cura tendrás que conseguirlo hoy, porque ya no habrá un mañana tranquilo para buscarlo.',
    options: [
      { id: 'preparar_final', label: 'Preparar el final: laboratorio, hoy', cost: 2, goto: 'laboratorio', effects: [['place', 'laboratorio']] },
      { id: 'buscar_falta', label: 'Buscar lo que te falta, sin parar', cost: 1, goto: '__return__', effects: [['fear', 6], ['clock', 'horda', 2]] },
      { id: 'despedirse', label: 'Despedirte de quien quede', cost: 1, goto: '__return__',
        effects: [['fear', -10], ['trust', 'marta', 10], ['trust', 'lucia', 10],
          ['log', 'narr', 'Te despides con abrazos dados con prisa y promesas que todos saben que tienen fecha de caducidad, entre olor a sopa y a calle quemada. Por un momento breve, la ciudad cercada vuelve a parecer simplemente un barrio.']] },
    ],
  };

  // ================= DESENLACE FORZADO / FINAL =================
  SCENES.amanecer_final = {
    title: 'Amanecer del día 7', place: 'calle',
    art: { priority: 'peligro', actors: ['zombi', 'soldado'], ono: '¡ALTO! ¡GRRR!', bubble: null },
    text: function (s) {
      var listo = (s.cure.muestra || s.cure.cuaderno) && (s.cure.cientifica || s.cure.alternativa);
      if (s.cure.sintetizada) return 'Amanece el día 7 con la cura guardada contra tu pecho y las radios de la ciudad despertando una a una con la noticia; ante eso, el cerco militar tendrá que abrirse o dar explicaciones que nadie le va a aceptar.';
      if (listo) return 'Amanece el día 7 con el cerco cerrándose entre focos y alambradas, y con la horda ya ocupando las calles del barrio. Tienes lo necesario para sintetizar la cura y unas pocas horas robadas al ejército, así que la elección es sencilla y terrible: el laboratorio o nada.';
      return 'Amanece el día 7 y el cerco se cierra del todo, con los blindados ocupando las rotondas y los altavoces ya sin frases amables. Sin la cura lista, el destino de la ciudad se decidirá entre la horda que gime en las calles y el ejército que espera fuera, y tú estás justo en medio con lo que hayas conseguido reunir estos días.';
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
            successEffects: [['finish', { id: 'huida_amarga', title: 'Huida amarga', cause: 'Cruzaste el cerco al amanecer y dejaste la ciudad atrás, viva pero sin la cura que podría haberla salvado.' }]],
            failEffects: [['finish', { id: 'muerte_cerco', title: 'El cerco', cause: 'El cerco no se abrió para ti, y entre los focos, las alambradas y los gemidos de la horda se acabó tu historia.' }]] } });
        o.push({ id: 'quedarse_final', label: 'Quedarte con los tuyos hasta el final', cost: 0, goto: 'final',
          effects: [['finish', { id: 'quedarse', title: 'Quedarse', cause: 'Elegiste quedarte con los tuyos hasta el final, porque salir solo de la ciudad cercada te pareció otra forma de perder.' }]] });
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
    text: 'El silencio de la calle se rompe por el sitio equivocado: entre dos coches abandonados, una figura se incorpora con la lentitud pesada de quien ya no tiene prisa porque ya no tiene nada que perder. Levanta la cabeza, husmea el aire con la boca entreabierta y sabes que te ha olido. Con eso no hay negociación posible, solo queda moverse, y moverse rápido.',
    options: [
      combatOpt('pelea_encuentro', 'Plantarte: empujar, golpear, esquivar, huir', 0, {
        enemy: 'Un zombi que te ha olido', pulses: 8, noisePlace: 'calle', noise: 2,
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
          failEffects: [['health', -12, 'Su mano muerta se cerró sobre tu mochila y tiró de ti hacia atrás con una fuerza que no parecía de un cuerpo roto.'], ['fear', 14], ['log', 'danger', 'Consigues soltarte dejando media mochila entre sus manos muertas, y mientras corres te duele todo el cuerpo, incluido el orgullo, que también ha salido arañado.']] } },
    ],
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
      why: 'El ejército cierra la ciudad con un cerco y convierte la huida en un problema con alambrada.',
      when: function (s) { return s.day === 2; } },
    { id: 'convivencia', kind: 'por_lo_tanto', once: true, scene: 'beat_convivencia',
      why: 'Los refugios se organizan y la ciudad aprende a convivir, con turnos, raciones y decisiones que volverán cuando falte de todo.',
      when: function (s) { return s.day === 3; } },
    { id: 'fractura', kind: 'pero', once: true, scene: 'beat_fractura',
      why: 'Elena queda atrapada en el hospital y el hilo de la cura entra en su peor crisis.',
      when: function (s) { return s.day === 4 && s.npcs.elena.alive; } },
    { id: 'sara_busca', kind: 'por_lo_tanto', once: true, scene: 'beat_sara',
      why: 'El hilo de la cura no puede morir por inacción, así que Sara sale a buscarte con todo lo que ha averiguado.',
      when: function (s) { return s.day >= 4 && !s.cure.verdad; } },
    { id: 'preparacion', kind: 'pero', once: true, scene: 'beat_preparacion',
      why: 'La escasez y la patrulla obligan a preparar el final hoy, revisando el plan de la cura o negociando con el cerco.',
      when: function (s) { return s.day === 5; } },
    { id: 'cuenta_atras', kind: 'pero', once: true, scene: 'beat_cuenta',
      why: 'La horda que se acerca y el cerco que se refuerza fuerzan la decisión final antes del amanecer del día 7.',
      when: function (s) { return s.day === 6; } },
  ];

  E.registerOrigin({
    id: 'laboratorio', name: 'Laboratorio', accent: '#2470ff',
    startScene: 'inicio', startPlace: 'casa',
    npcs: NPCS, places: PLACES, items: ITEMS, scenes: SCENES, director: DIRECTOR,
    thread: [['verdad', 'Descubrir la verdad de lo que escapó de la planta'], ['muestra', 'Conseguir la muestra del patógeno'],
      ['cuaderno', 'Recuperar el cuaderno de Elena con el protocolo'], ['cientifica', 'Convencer a Elena de que sintetice la cura'],
      ['alternativa', 'Preparar la vía alternativa con Lucía y los reactivos'], ['sintetizada', 'Sintetizar la cura en el laboratorio del hospital']],
    routes: ['Puedes perseguir la cura reuniendo la muestra o el cuaderno de Elena, convenciendo a Elena de sintetizarla —o a Lucía si Elena ya no puede— y defendiendo el laboratorio del hospital mientras trabaja.',
      'También puedes intentar cruzar el cerco militar al amanecer del día 7, una salida posible pero amarga, porque te marcharías sin cura para los que se quedan dentro.'],
  });
})(typeof window !== 'undefined' ? window : globalThis);
