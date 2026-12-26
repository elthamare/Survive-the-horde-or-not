# ¡Que vienen! — Diseño 2.0

> Reescritura acordada con Ithmn el 26 de diciembre de 2026. Sustituye al diseño 1.0 de losetas y vista lateral. Repo: https://github.com/elthamare/Survive-the-horde-or-not

## 1. La idea en una frase

Supervivencia zombi **realista y en tiempo real**, espíritu CDDA con control continuo: una ciudad con alrededores agrestes vista desde arriba, donde **huir es el juego**, el ruido te delata, cada paso pesa y escapar exige reparar un transporte y convencer a quien sabe pilotarlo.

No es arcade: no hay oleadas, puntuación ni pelear por pelear. La tensión sale de tres relojes que se cruzan: **el cansancio, la noche y las hordas que se mueven**.

## 2. Qué se conserva y qué muere del 1.0

**Se conserva:** nombre «¡Que vienen!»; ciudad por distritos con lugares importantes; hordas y supervivientes moviéndose por el mapa; NPC con historias, refugios y acompañantes con moral y huida; escapes con piezas + especialista; solo la cabeza mata; armas de fuego raras y munición escasa; seis atributos que suben usándolos; permadeath con mundo persistente; estilo novela gráfica pintada; web sin instalar para móvil y PC.

**Muere:** losetas y los dos modos exploración/acción; vista lateral y escaleras; asegurar losetas y corredores; base perpetua; vehículos conducibles (coches, furgonetas y camiones son atrezzo saqueable); crafteo amplio; hambre/sed y demás barras.

**Nace:** mundo continuo cenital siempre en tiempo real; movimiento pesado con inercia para jugador, zombis y NPC; loot automático escaso con inventario limitado; descanso oportunista donde se pueda; bicicleta/patines con física propia; noche que obliga a refugiarse y linterna que delata.

## 3. El bucle

Despiertas en un piso o cabaña y **has visto una luz encendida a lo lejos**: una flecha marca la dirección en línea recta hacia el objetivo actual —la luz, luego el refugio, luego un escape y su pieza— sin quitar libertad de movimiento. Sales a buscar comida, medicina, un arma mejor y pistas de escape. Cada objeto que recoges ocupa sitio; cada ruido acerca zombis; cada hora te cansa. Antes de la noche buscas un sitio con puerta que atrancar y duermes, o sigues a oscuras con la linterna encendida sabiendo que te ven. Día a día te alejas más, conoces refugios, ayudas a quien puede sacarte de aquí, juntas piezas y preparas la huida. Si mueres, otro superviviente hereda tu mundo: tus saqueos, tus muertos y tu cadáver.

## 4. Mundo

- **Continuo, no por losetas.** Ciudad central por distritos —centro, residencial, sanitario con hospital, industrial, puerto y estación— rodeada de alrededores agrestes: bosque, granjas, cabañas, cuevas, río y costa.
- Generación por **semilla**: distritos y geografía reconocibles, posición exacta de edificios importantes, botín, refugios, especialistas y escapes variables por partida.
- **Escala amplia:** casas, edificios y calles grandes, con aceras y pasos de cebra; salir por una puerta y cruzar una calle ancha lleva tiempo y te deja expuesto, como una decisión.
- Calles como red transitable; edificios con **interior realista por habitaciones** —salón, cocina, dormitorio, baño y equivalentes por tipo— con muebles coherentes. Al entrar o mirar por una ventana, el tejado se desvanece. **Los muros bloquean de verdad**, sin traspasarlos ni parcialmente, para jugador, zombis y NPC.
- **Puertas y ventanas importan:** cruzar una puerta frena y hace algo de ruido; colarse por una ventana es mucho más lento, ruidoso y se ve el gesto. Las puertas se abren, cierran y atrancan, y los zombis las usan o las golpean hasta romperlas. Por las ventanas se ve según la luz: un interior encendido delata, uno oscuro protege.
- Coches, furgonetas y camiones abandonados como atrezzo y contenedores saqueables; algunos bloquean calles y crean cuellos de botella.
- Lugares importantes señalados al descubrirlos: hospital, farmacia, armería, comisaría, puerto, estación, campo de fiestas.

## 5. Movimiento pesado

Jugador, zombis y NPC comparten física: **aceleración con peso, frenada con inercia, giro con radio amplio según velocidad**, afinado tras la primera prueba para sentirse menos pesado sin convertirse en pelota. Cada paso cuenta: el cuerpo se inclina al girar, los pies se plantan, correr es ruidoso y cansa, agacharse es lento y silencioso.

- Andar: silencioso y sostenible. Correr: rápido, ruidoso, cansa.
- Un zombi que te persigue no gira en seco: esquivar usando esquinas y puertas es una habilidad real.
- **Bicicleta/patines:** más velocidad, giro aún más amplio, ruido de ruedas según superficie, caída si chocas fuerte. Se montan y desmontan; no entran en interiores.
- En móvil, joystick con la misma inercia; en PC, WASD con la misma física. Nada de pelota deslizándose.

## 6. Zombis: visión mala, oído fino

- **Visión corta** y peor de noche o si estás quieto/agachado; mejor si te mueves, corres o llevas la linterna encendida.
- **Oído sensible:** correr, saquear a golpes, romper, pelear y sobre todo disparar generan radio de ruido que atrae zombis cercanos y da «interés» a las hordas del mapa.
- Al verte aparece **«¡!» sobre su cabeza** y tardan un instante en lanzarse a por ti; al oír un ruido sin verte, **«?»** e investigan. Ese instante es tu ventana para romper línea de visión.
- La visión respeta muros, puertas cerradas y ventanas: no ven a través de una pared.
- Si te pierden, van al último ruido y deambulan. No se cansan; tú sí.
- Tipos: caminante, rápido recién muerto (raro), gordo que fuerza puertas, y con casco (la cabeza cuesta más).

## 7. Combate: empujar fácil, matar difícil

- **Cuerpo a cuerpo automático** al acercarse un enemigo: el personaje golpea solo con cadencia y acierto según atributos y arma. Empujar y derribar es fácil y crea espacio; **matar exige acertar en la cabeza**, probabilidad según Fuerza/Puntería, arma y si el zombi está derribado (remate mucho más fiable).
- **Disparo manual:** tocar/pulsar sobre un enemigo o botón de disparo al más cercano/último objetivo. Armas raras, munición contada, ruido enorme que atrae hordas.
- Heridas: arañazos, hemorragia e infección con antibiótico como única salida. Pelear es el último recurso; huir, esconderse y cerrar puertas es el juego.

## 8. Loot automático e inventario limitado

- Al pasar sobre algo útil se **recoge automáticamente** y entra en el inventario. Hay **pocos objetos** en el mundo y cada uno importa.
- Inventario con huecos/peso limitados. Si no cabe, **aviso claro** y dos salidas sencillas: **craftear** algo útil con lo que llevas —venda, palo con clavos, antorcha, molotov, en segundos— o **descartar para siempre** lo que elijas.
- Categorías: comida/bebida (recuperan un poco de cansancio), medicinas, materiales, herramientas, armas, munición, piezas de escape, objetos de misión.
- El botín no reaparece. Saquear un comercio entero es una expedición, no una rutina.

## 9. Cansancio y descanso sin base perpetua

- **Solo cansancio** como necesidad. Sube despierto, corriendo, peleando y cargando; no te ralentiza en combate, te obliga a parar. Comida y bebida dan un empujón pequeño.
- Se descansa donde se pueda: edificio con cama, cabaña, cueva, refugio de NPC. Calidad según seguridad: puerta atrancada y sin zombis cerca = dormir bien y curar; sitio abierto = siesta mala y riesgo de despertar con visita.
- No hay base perpetua: puedes volver al mismo sitio, pero las hordas se mueven y ningún lugar es seguro para siempre.

## 10. Noche y linterna

La noche es muy peligrosa: ves poco, los zombis oyen igual y las hordas se mueven más. La linterna te deja ver y saquear, pero **te delata** a distancia. Lo natural es refugiarse y dormir; salir de noche es sigilo visual a cambio de no ver lo que te oye.

**Clima por zonas y días:** lluvia que tapa pasos pero oscurece y deja charcos con salpicaduras, nieve que ralentiza y amortigua, niebla que recorta la visión de todos, viento con hojas que altera el ruido y rayos ocasionales en tormenta. **Iluminación dinámica** contenida en rendimiento: farolas, ventanas encendidas, fuego y linterna abren huecos cálidos en la oscuridad; el interior es más oscuro que el exterior y la calidad se adapta si el móvil sufre.

## 11. NPC, refugios y acompañantes

- Núcleo de NPC escritos con historia trágica, atributos y misiones: antibióticos, encontrar a alguien perdido, recuperar un objeto. Pueden morir y las misiones fallar si una horda llega antes.
- **Refugios** con varios supervivientes alrededor de una hoguera o en un sofá abandonado: trueque, rumores, descanso seguro.
- **Acompañantes** (máx. 2): combaten con el mismo cuerpo a cuerpo automático, cargan botín, hacen ruido y tienen moral. Si la cosa se pone fea, **huyen**; el Carisma decide cuánto aguantan. Órdenes simples: sígueme / espera / huye.
- Un NPC agredido responde según número y miedo: huir es lo habitual; atacar, si está acorralado o te odia.

## 12. Hordas y mundo vivo

Lejos, las hordas son fichas abstractas con tamaño, dirección e interés que se mueven por coste de terreno —calles rápido, bosque y río lento— y derivan hacia ruido y refugios. Cerca, son zombis reales con la misma física pesada. Los grupos NPC lejos saquean, se desplazan y caen en abstracto; te enteras por rumores, humo o cadáveres. La presión crece con los días y el botín fácil se agota: el juego empuja a escapar.

## 13. Escapar

Cada partida activa 2-3 vías; todas exigen vehículo + piezas repartidas + especialista convencido con su misión + huida final jugable con la horda atraída por el arranque:

| Vía | Dónde | Piezas | Especialista |
|---|---|---|---|
| Helicóptero | Azotea del hospital | Batería, combustible de aviación, rotor de cola | Piloto Sara: rescatar a su copiloto |
| Barco | Puerto | Hélice, diésel, brújula | Capitán Iker: el diario del faro |
| Tren | Estación | Válvula, combustible, palanca de agujas | Maquinista Bruno: traer a su hija |
| Globo | Campo de fiestas | Lona, quemador, propano | Vera: recuperar el propano |

## 14. Atributos

Seis, de 1 a 10, suben **usándolos**, con algún loot especial y al descansar bien: **Fuerza** (derribo, carga), **Agilidad** (giro, ruido, bici), **Puntería** (cabeza con armas), **Resistencia** (cansancio, heridas), **Manitas** (crafteo, atrancar, reparar), **Carisma** (NPC y moral). Sin puntos que repartir en menús.

## 15. Muerte y persistencia

Permadeath del personaje; el mundo persiste —saqueos, muertos, refugios, hordas— y empiezas como otro superviviente que puede encontrar su propio cadáver con su mochila. Guardado automático en el navegador.

## 16. Controles

- **PC:** WASD/flechas moverse, Shift correr, Ctrl/C agacharse, E interactuar/puerta/bici, F linterna, clic en enemigo o Q/Espacio disparar al más cercano, R descansar, Tab/C inventario y crafteo, M mapa.
- **Móvil:** joystick virtual con inercia, botones grandes de disparar, interactuar, correr, linterna y descansar; tocar un enemigo para dispararle; paneles táctiles de inventario/crafteo/mapa.

## 17. Arte y sonido

Novela gráfica pintada cenital: texturas procedurales con pincelada y grano de papel, luz cálida/fría por hora, sombras largas, lluvia/nieve/niebla/hojas y charcos. Personajes con **cuerpo de verdad** —cabeza con rostro y pelo, hombros, torso con ropa y mochila, brazos con codo y mano, piernas y pies que se plantan, sombra de contacto—, nada de pelotitas flotando; zombis demacrados con brazos caídos o alzados y marcas «¡!» / «?» integradas. Sonido generado: pasos según superficie, gruñidos con dirección, disparos que se oyen lejos, silencio que también juega.

## 18. Alcance de la primera versión jugable

Núcleo primero: mundo continuo ciudad+alrededores, movimiento pesado, huir y ruido, entrar/saquear con loot automático, cansancio/descanso, noche/linterna, combate automático y disparo, hordas, NPC/refugio y acompañante simple, bicicleta, guardado. Los escapes completos —piezas, especialista y huida final— quedan señalados en el mapa como objetivo para la siguiente versión si el alcance lo exige; no se fingen hechos.

## 19. Riesgos

| Riesgo | Mitigación |
|---|---|
| Movimiento pesado que frustra en móvil | Inercia afinable, giro asistido leve, probar en teléfono real |
| Mundo continuo caro de simular | Abstracto lejos, detalle cerca, generación por semilla |
| Loot automático que llena de basura | Pocos objetos, categorías útiles, craftear/descartar sencillo |
| Realista pero aburrido | Decisiones constantes: ruido/velocidad, luz/visibilidad, descansar/avanzar |
| Noche injugable | Linterna útil pero delatora; refugios y descanso como salida |
