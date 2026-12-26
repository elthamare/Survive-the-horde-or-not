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
- **Escala x2:** habitaciones, edificios, calles y espacios abiertos duplican su tamaño lineal respecto a la primera versión cenital; jugadores y NPC mantienen el suyo. Salir por una puerta y cruzar una calle ancha (236 unidades) lleva tiempo y te deja expuesto, como una decisión, sin volverse tedioso.
- Calles como red transitable; edificios con **interior realista por habitaciones** —salón, cocina, dormitorio, baño y equivalentes por tipo— con muebles coherentes. Al entrar o mirar por una ventana, el tejado se desvanece. **Los muros bloquean de verdad**, sin traspasarlos ni parcialmente, para jugador, zombis y NPC.
- **Estructuras validadas:** ningún hueco cae en una esquina ni junto a un cruce de muros, los muebles quedan fuera del barrido de las hojas, la puerta mira hacia donde hay sitio (preferiblemente la calle) con su zona de acceso reservada frente a edificios, árboles y coches posteriores, y cada edificio generado pasa un **recorrido BFS** —entrada por la puerta con las ventanas bloqueadas, cada habitación alcanzable, salida y hojas que abren en ambos sentidos— antes de aceptarse; si falla, se regenera el interior o se prueba otro lado para la puerta. El mismo recorrido corre en los tests sobre todos los edificios de varias semillas.
- **Puertas abatibles y ventanas:** todas las puertas —de la calle y entre habitaciones— están **cerradas por defecto** y se empujan al pasar: la hoja se abre en el sentido de tu paso, oscila y se cierra suave tras ti, con ruido leve andando y claro si entras corriendo. Empujarla frena un poco; al zombi le cuesta más. Con E atrancas la puerta exterior con muebles: entonces bloquea y los zombis la golpean hasta romperla; sin atrancar, empujan y pasan despacio. Colarse por una ventana es mucho más lento, ruidoso y se ve el gesto. Por las ventanas se ve según la luz: un interior encendido delata, uno oscuro protege.
- Coches, furgonetas y camiones abandonados como atrezzo y contenedores saqueables; algunos bloquean calles y crean cuellos de botella.
- Lugares importantes señalados al descubrirlos: hospital, farmacia, armería, comisaría, puerto, estación, campo de fiestas.

## 5. Movimiento libre, giro costoso

Jugador, zombis y NPC comparten física: **el desplazamiento responde al instante** —aceleración y frenada ágiles, nada de barco— y **lo que cuesta es girar**: el cuerpo tarda en encarar la nueva dirección, más cuanto más rápido vas (andando encaras antes que corriendo) y moverte de espaldas o de lado a tu orientación es más lento hasta completar el giro. Cada paso cuenta: el cuerpo se inclina al girar, los pies se plantan, correr es ruidoso y cansa, agacharse es lento y silencioso.

- Andar: silencioso y sostenible. Correr: rápido, ruidoso, cansa y gira peor.
- Un zombi que te persigue gira peor que tú: esquivar usando esquinas y puertas abatibles es una habilidad real.
- **Bicicleta/patines:** más velocidad, giro aún más amplio e inercia propia, ruido de ruedas según superficie, caída si chocas fuerte. Se montan y desmontan; no entran en interiores.
- En móvil, joystick con la misma respuesta; en PC, WASD con la misma física.

## 6. Zombis: visión mala, oído fino

- **Visión corta** y peor de noche o si estás quieto/agachado; mejor si te mueves, corres o llevas la linterna encendida.
- **Oído sensible:** correr, saquear a golpes, romper, pelear y sobre todo disparar generan radio de ruido que atrae zombis cercanos y da «interés» a las hordas del mapa.
- Al verte aparece **«¡!» sobre su cabeza** y tardan un instante en lanzarse a por ti; al oír un ruido sin verte, **«?»** e investigan. Ese instante es tu ventana para romper línea de visión.
- La visión respeta muros, puertas cerradas y ventanas: no ven a través de una pared.
- Si te pierden, van al último ruido y deambulan. No se cansan; tú sí.
- Tipos: caminante, rápido recién muerto (raro), gordo que fuerza puertas, y con casco (la cabeza cuesta más).

## 7. Combate: empujar fácil, matar difícil

- **Cuerpo a cuerpo automático con golpe al ritmo:** al acercarse un enemigo el personaje golpea solo si no haces nada, pero un anillo se cierra sobre ti y pulsar el botón de golpe (👊 en móvil, J en PC) justo cuando llega al círculo pega más fuerte, apunta mejor a la cabeza y entrena más Fuerza y Agilidad; pulsar fuera de ritmo deja un empujón débil. Empujar y derribar es fácil y crea espacio; **matar exige acertar en la cabeza**, probabilidad según Fuerza/Puntería, arma y si el zombi está derribado (remate mucho más fiable).
- **Disparo manual:** tocar/pulsar sobre un enemigo o botón de disparo al más cercano/último objetivo. Armas raras, munición contada, ruido enorme que atrae hordas.
- Heridas: arañazos, hemorragia e infección con antibiótico como única salida. Pelear es el último recurso; huir, esconderse y cerrar puertas es el juego.

## 8. Loot automático e inventario limitado

- Al pasar sobre algo útil se **recoge automáticamente** y entra en el inventario. Hay **pocos objetos** en el mundo y cada uno importa. En el suelo cada objeto muestra solo su **tipo** con un icono genérico dibujado y color propio —comida, bebida, medicina, material, arma, munición, herramienta o pieza de escape—; el texto al recogerlo y en la mochila desvela qué es en concreto («Medicina: Antibiótico»).
- Inventario con huecos/peso limitados. Si no cabe, **aviso claro** y dos salidas sencillas: **craftear** algo útil con lo que llevas —venda, palo con clavos, antorcha, molotov, en segundos— o **descartar para siempre** lo que elijas.
- Categorías: comida/bebida (recuperan un poco de cansancio), medicinas, materiales, herramientas, armas, munición, piezas de escape, objetos de misión.
- El botín no reaparece. Saquear un comercio entero es una expedición, no una rutina.

## 9. Cansancio y descanso sin base perpetua

- **Solo cansancio** como necesidad. Sube despierto, corriendo, peleando y cargando; no te ralentiza en combate, te obliga a parar. Comida y bebida dan un empujón pequeño.
- Se descansa donde se pueda: edificio con cama, cabaña, cueva, refugio de NPC. Calidad según seguridad: puerta atrancada y sin zombis cerca = dormir bien y curar; sitio abierto = siesta mala y riesgo de despertar con visita.
- No hay base perpetua: puedes volver al mismo sitio, pero las hordas se mueven y ningún lugar es seguro para siempre.

## 10. Noche y linterna

La noche es muy peligrosa: ves poco, los zombis oyen igual y las hordas se mueven más. La linterna te deja ver y saquear, pero **te delata** a distancia. Lo natural es refugiarse y dormir; salir de noche es sigilo visual a cambio de no ver lo que te oye.

**Líneas de visión:** lo que el personaje no ve queda en penumbra, con oclusión real por muros, edificios y puertas cerradas —también de día: tras una esquina no hay visión—. Lo ya explorado se recuerda atenuado; lo nunca visto, casi negro, y quien no se ve no se dibuja. De noche tu visión es un **círculo alrededor hasta el límite de la pantalla** y la linterna lo alarga en cono hacia donde encarás. Las luces del mundo —farolas, ventanas encendidas, fuego— solo abren hueco si de verdad las ves.

**Clima por zonas y días, sutil:** lluvia fina que tapa pasos y deja charcos, nieve discreta que ralentiza y amortigua, niebla ligera que recorta la visión de todos, viento con pocas hojas que altera el ruido y rayos ocasionales y tenues en tormenta. Ambienta sin tapar la acción. **Iluminación dinámica** contenida en rendimiento: farolas, ventanas encendidas, fuego y linterna abren huecos cálidos en la oscuridad; el interior es más oscuro que el exterior y la calidad se adapta si el móvil sufre.

## 11. NPC, refugios y acompañantes

- Núcleo de NPC escritos con historia trágica, atributos y misiones: antibióticos, encontrar a alguien perdido, recuperar un objeto. Pueden morir y las misiones fallar si una horda llega antes.
- **Refugios** con varios supervivientes alrededor de una hoguera o en un sofá abandonado: trueque, rumores, descanso seguro.
- **Acompañantes** (máx. 2): combaten con el mismo cuerpo a cuerpo automático, cargan botín, hacen ruido y tienen moral. Si la cosa se pone fea, **huyen**; el Carisma decide cuánto aguantan. Órdenes simples: sígueme / espera / huye.
- Un NPC agredido responde según número y miedo: huir es lo habitual; atacar, si está acorralado o te odia.

## 12. Hordas, fauna y mundo vivo

**Fauna que huye:** pájaros, conejos, gatos y ratas repartidos por densidad de zona —bosque y granjas llenos de vida, centro casi vacío—. Huyen de ti y de los zombis (correr o ir en bici espanta más; agachado, menos): los pájaros salen volando con aleteo y chillidos, y esa bandada es **ruido y señal visual** de que algo se mueve ahí, también puede delatarte a ti; los mamíferos salen corriendo con un roce discreto. Lejos de ti duermen sin coste de simulación.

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

- **Sin botón «usar»: contexto automático.** Acercarte y quedarte un instante —con cartela que lo anuncia y se cancela al moverte— habla con la gente y se une a tu grupo, monta la bici/patines (y te baja si te paras del todo), atranca la puerta exterior si es de noche, hay peligro o el cansancio aprieta (empujar contra la atrancada desde dentro la desatranca) y descansa si hay cama/refugio y el cansancio manda. Las puertas se empujan al pasar y el loot se recoge solo, como siempre. Solo quedan botones con **decisión real**: golpe al ritmo, disparo, correr y linterna (más mapa/mochila/ayuda/sonido en el HUD).
- **PC:** WASD/flechas moverse, Shift correr, Ctrl/C agacharse, J golpe al ritmo, F linterna, clic en enemigo o Q/Espacio disparar al más cercano, Tab inventario y crafteo, M mapa, N silenciar sonido y +/− volumen; E y R quedan como atajos manuales del contexto automático.
- **Móvil en horizontal forzado y a pantalla completa** (con aviso de girar si está en vertical): **joystick flotante** —la base nace donde apoyas el pulgar en la mitad izquierda y sigue el arrastre si te pasas del radio; al soltar desaparece—, botón grande de golpe al ritmo y botones compactos de disparar, correr y linterna; tocar un enemigo para dispararle; paneles táctiles de inventario/crafteo/mapa.
- **Entrada e interfaz:** al abrir hay una historia breve que dice qué hacer —seguir la luz, huir, refugiarse de noche y escapar— antes de jugar. En partida el HUD es mínimo: salud, cansancio y hora en pastillas pequeñas, objetivo y lugar en una cartela baja, y mapa/mochila/ayuda/sonido con deslizador de volumen/pantalla completa a un toque. El juego ocupa toda la pantalla, sin cabecera ni pie.

## 17. Arte y sonido

Novela gráfica pintada cenital: texturas procedurales con pincelada y grano de papel, luz cálida/fría por hora, sombras largas, lluvia/nieve/niebla/hojas y charcos. **Contraste de interactuables:** el entorno —suelo, calles, tejados, árboles— va apagado y desaturado, mientras muros, puertas, ventanas, objetos saqueables, coches y bici se dibujan saturados, con borde oscuro grueso y resaltado, para leerse de un vistazo como lo que se puede usar, cruzar o saquear. Cámara alejada x3 respecto a la primera versión cenital (se ven unas 1920×1080 unidades del mundo x2) para ver venir hordas y planear rutas; el golpe cuerpo a cuerpo es corto y hacia delante, con el peso del torso, sin aspavientos. Personajes **cenitales de verdad**: cabecita con pelo vista desde arriba, hombros con chaqueta y mochila, brazos discretos a los lados y pies que asoman alternativamente al andar, con sombra de contacto; nada de figura tumbada ni pelotitas flotando; zombis demacrados con brazos caídos o alzados y marcas «¡!» / «?» integradas. **Sonido y ambientación (WebAudio):** casi todo procedural y coste cero, salvo los **gemidos de zombi grabados** de `assets/audio/` —«Zombies Sound Pack» de artisticdude (OpenGameArt, CC0) y «Zombie Moan» de gregoryweir (dominio público), 5 archivos OGG de 58 KB en total, créditos y licencias en `CREDITOS.md`— reproducidos posicionales con tono según variante y tipo (gordo grave, rápido agudo) y síntesis de garganta como respaldo si no cargan; fauna con aleteo/chillidos y roces discretos; arranca tras el primer toque y se controla con botón 🔊/🔇 y deslizador de volumen en el HUD (N y +/− en PC; preferencias persistidas aparte del guardado). Capas: **clima** —lluvia, viento que respira, nieve que amortigua, niebla con gotas, pájaros de día y grillos de noche, todo amortiguado dentro de casa con tono de habitación—; **cercanos posicionales** con paneo y atenuación por distancia, apagados tras muros —hoguera con crepitación, río/costa, pisadas propias y ajenas según superficie (asfalto, madera, baldosa, hojas, charco…) y velocidad, arrastre de zombi, puertas abatibles que crujen, atranco y rotura, ventana al colarse, loot, ruedas de bici/patines—; **acción** —«¡!» y «?» con gruñido distinto, persecución, golpes y ritmo acertado/fallado, derribo, remate, mordida, disparo con eco, descanso y despertar, objetivo, aviso de horda como coro lejano, trueno tras el rayo—; y **tensión** —música generativa en La menor casi inaudible en calma que sube con peligro cercano, latido y respiración con salud baja/cansancio, silencio como herramienta—. Límite de voces simultáneas y amortiguación en pausa para cuidar el móvil.

## 18. Alcance de la primera versión jugable

Núcleo primero: mundo continuo ciudad+alrededores, movimiento libre con giro costoso, huir y ruido, puertas abatibles, líneas de visión con oclusión y memoria de lo explorado, entrar/saquear con loot automático, cansancio/descanso, noche/linterna, combate automático y disparo, hordas, NPC/refugio y acompañante simple, bicicleta, guardado. Los escapes completos —piezas, especialista y huida final— quedan señalados en el mapa como objetivo para la siguiente versión si el alcance lo exige; no se fingen hechos.

## 19. Riesgos

| Riesgo | Mitigación |
|---|---|
| Giro costoso que frustra en móvil | Desplazamiento inmediato, giro afinable por velocidad y Agilidad, probar en teléfono real |
| Mundo continuo caro de simular | Abstracto lejos, detalle cerca, generación por semilla |
| Loot automático que llena de basura | Pocos objetos, categorías útiles, craftear/descartar sencillo |
| Realista pero aburrido | Decisiones constantes: ruido/velocidad, luz/visibilidad, descansar/avanzar |
| Noche injugable | Linterna útil pero delatora; refugios y descanso como salida |
