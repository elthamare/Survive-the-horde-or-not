# Survive the Horde or Not — Diseño 1.0

> Documento de diseño cerrado antes de programar, acordado con Ithmn el 26 de diciembre de 2026.
> Puerta: no se escribe código del juego hasta que este diseño esté repasado y aprobado.
> Repo: https://github.com/elthamare/Survive-the-horde-or-not (publicación en GitHub Pages cuando exista versión jugable).

---

## 1. Visión

Supervivencia zombi **arcade con alma de simulación**: inspirado en Project Zomboid, The Walking Dead y CDDA, pero sin mil barras ni crafteo de muebles. La tensión viene de las hordas que se mueven, del ruido que haces y de decidir hasta dónde te alejas de tu base antes de que caiga la noche o el cansancio — no de gestionar hambre, sed y temperatura.

**La moneda que une todos los sistemas es el tiempo y el ruido.** Cada acción en tiempo real hace avanzar el mundo por turnos; disparar atrae hordas; asegurar losetas compra rutas seguras, pero el mundo se mueve y puede quitártelas. Salir, saquear, volver. Cada vez un poco más lejos. Hasta que consigas escapar de la ciudad… o no.

### Nombre

«Survive the Horde or Not» funciona como repo, pero es largo y poco simpático como título. Alternativas:

| Nombre | Tono |
|---|---|
| **¡Que vienen!** | Directo, simpático, muy español; dice exactamente lo que pasa cuando una horda se mueve |
| **La última loseta** | Poético, guiño al mapa de losetas |
| **Palo y a correr** | Humor arcade; resume el combate cuerpo a cuerpo |
| **Ciudad loseta** | Descriptivo y con personalidad |
| **No te duermas** | Guiño al cansancio y a la base |

**Recomendación: «¡Que vienen!»** como título visible del juego, manteniendo el repo como está. Es corto, se recuerda, y cada vez que una horda entra en tu loseta el juego puede gritarlo. Decisión final de Ithmn.

### Pilares de diseño

1. **Dos modos que se alimentan**: exploración por turnos para pensar, acción lateral en tiempo real para sudar.
2. **Mundo persistente y coherente**: cada loseta es siempre la misma; lo que aseguras, atrancas o saqueas queda así.
3. **Pelear es el último recurso**: empujar y huir siempre es opción; solo la cabeza mata.
4. **El mundo se mueve sin ti**: hordas y NPC con vida propia, simulados en abstracto lejos y en detalle cerca.
5. **Arcade, no hoja de cálculo**: un solo valor de cansancio, crafteo de segundos, atributos que suben usándolos.
6. **Muerte permanente, mundo que recuerda**: mueres tú, no tu partida.

---

## 2. El bucle de juego

1. Despiertas en tu **base** (o en el punto de inicio). Revisas el mapa: dónde están las hordas conocidas, qué comercios te faltan, qué misión tienes pendiente.
2. Sales por tu **corredor seguro** hasta la frontera y entras en modo acción en losetas nuevas: investigas, saqueas, peleas o huyes.
3. Decides: ¿aseguro esta loseta y extiendo el corredor, o cojo lo que hay y vuelvo? El cansancio y la luz del día ponen el reloj.
4. Vuelves a la base, descansas, crafteas, curas heridas, hablas con NPC, preparas la siguiente salida.
5. A medio plazo: localizas una **vía de escape**, buscas sus piezas y a su especialista, y preparas la huida final mientras las hordas presionan.

Una sesión típica: salidas de 5-15 minutos de acción entre descansos. Una partida completa hasta escapar: varias horas repartidas en sesiones, guardando siempre.

---

## 3. Los dos modos y el tiempo

### 3.1 Modo exploración (por turnos)

- Mapa de cuadrícula visto desde arriba, estilo plano de ciudad ilustrado tipo cómic.
- Te mueves a una loseta adyacente (4 direcciones) por turno. Cada turno = **10 minutos** de mundo.
- Desde el mapa se ven los **edificios importantes** con icono y nombre cuando los has descubierto o están en distritos conocidos: hospital, farmacia, armería, comisaría, puerto, estación, helipuerto…
- Las losetas muestran estado: inexplorada, explorada, asegurada, corredor, base, peligro conocido (horda vista), comercio saqueado.
- Moverse por losetas **aseguradas** es rápido y sin entrar en acción: puedes trazar ruta por tu corredor y el personaje la recorre turno a turno, parando si algo cambia (emboscada, horda que reocupa, evento).
- Entrar en una loseta no asegurada = modo acción. También puedes entrar en acción en una asegurada si quieres saquear o interactuar.
- En exploración también ocurren encuentros: NPC que se cruza, refugio descubierto, horda visible a lo lejos, evento aleatorio.

### 3.2 Modo acción (tiempo real)

- Vista **lateral 2D con renderizado 3D pixelado**, como un diorama o corte transversal de edificio: ves plantas, sótano y tejado a la vez, con profundidad 2.5D decorativa (fondo, calle, siluetas).
- Desplazamiento lateral con variedad de acciones: correr, agacharse/esconderse, saltar huecos y vallas, subir escaleras y escalas, bajar a sótanos, salir al tejado, abrir/atrancar puertas, romper ventanas y muebles, empujar muebles para bloquear o alcanzar, esconderse en armarios, apagar/encender luces.
- Al llegar a un borde del escenario eliges a qué loseta adyacente avanzar (norte/sur/este/oeste según salidas reales de la loseta: calle, puerta trasera, tejado al edificio vecino, alcantarilla…).
- El tiempo de mundo avanza en tiempo real: **1 segundo real = 1 minuto de mundo** en acción. Una loseta bien investigada lleva 3-8 minutos reales = 3-8 horas de mundo. La luz del día cambia, las hordas se mueven, los NPC actúan.
- Ruido: correr, romper, pelear y sobre todo disparar generan radio de ruido que atrae zombis de la loseta y, si es grande, de las adyacentes.

### 3.3 Ciclo día/noche

- Día completo = 24 h de mundo. Amanecer 7:00, anochecer 20:00 (ajustable por estación ficticia, fijo en 1.0).
- De noche: visibilidad corta en acción, zombis más activos y sensibles al ruido, NPC refugiados en sus bases. Dormir de noche es lo natural; salir de noche es posible y muy rentable en sigilo visual, pero peligroso.
- La hora se muestra siempre; el mapa de exploración tiñe el mundo según la hora.

---

## 4. El mapa: recomendación híbrida

Ithmn dudaba entre procedural con sentido o un único mundo grande con inicios y eventos variables. **Recomendación: híbrido**, que es lo mejor de ambos:

- **Una ciudad grande diseñada por distritos**, con geografía fija en lo importante: río que la cruza, costa al sur, colinas con bosque al norte, autopista de circunvalación, centro denso, barrios residenciales, zona industrial, puerto, estación, hospital general. La ciudad se aprende y se recuerda entre partidas y entre personajes muertos.
- **Losetas generadas proceduralmente por semilla dentro de cada distrito**: qué casa exacta, qué comercio, cuántas plantas, qué botín y qué zombis hay varía por partida y por semilla. La estructura de una loseta, una vez generada, es **siempre la misma** en esa partida.
- **Lugares importantes fijos por distrito pero con posición exacta variable** dentro de él: el hospital siempre está en el distrito sanitario, pero no siempre en la misma loseta. Se ven desde exploración al descubrir el distrito.
- **Varios puntos de inicio** (cabaña en el bosque, piso abandonado en residencial, trastero en industrial, caseta en el puerto…), elegidos al azar o por el jugador entre los desbloqueados.
- **Eventos, NPC y salidas de escape variables** por partida: qué especialistas viven dónde, qué refugios existen, qué 2-3 escapes están activos.
- Semilla compartible: misma semilla = misma ciudad. Ideal para comparar partidas.

### Tamaño y distritos

Mapa de **36 × 36 losetas = 1.296 losetas**. Suficiente para horas de juego sin que la simulación abstracta sufra; cada loseta de acción mide unos 60-120 m de escenario lateral según tipo.

| Distrito | Carácter | Losetas típicas | Botín estrella |
|---|---|---|---|
| Centro | Denso, edificios altos, oficinas | Oficinas, bancos, hoteles, metro | Electrónica, dinero inútil, algún arma en seguridad |
| Residencial norte/sur | Casas y pisos, jardines | Viviendas, parques, colegio, supermercado | Comida, herramientas, palos y muebles |
| Sanitario | Hospital y clínicas | Hospital, farmacias, residencia | Antibióticos, vendas, morfina |
| Industrial | Naves y talleres | Talleres, almacenes, desguace | Piezas, combustible, herramientas serias |
| Puerto y costa | Muelles, playa, faro | Barcos, lonja, almacenes, faro | Piezas de barco, redes, pescado |
| Estación y vías | Tren y andenes | Estación, vagones, depósito | Piezas de tren, carbón/diésel |
| Colinas y bosque | Naturaleza, cabañas | Bosque, lago, mirador, camping | Madera, caza menor, tranquilidad |
| Río y puentes | Cruces estratégicos | Puentes, depuradora, molino | Control de paso entre mitades |

El río parte la ciudad: los puentes son cuellos de botella que las hordas también usan. Asegurar un puente es una decisión estratégica de verdad.

### Tipos de loseta

Cada loseta tiene: tipo, distrito, estructura fija generada por semilla (plantas, habitaciones, accesos), botín inicial, población zombi inicial, estado (inexplorada/explorada/asegurada/reocupada), accesos atrancados y coherencia con vecinas (una calle continúa en la siguiente loseta; un edificio alto se ve desde el mapa y desde los tejados vecinos; la costa siempre da al mar).

Tipos 1.0: casa, piso/bloque, tienda de barrio, supermercado, farmacia, ferretería, armería (rara), comisaría, hospital (varias losetas), colegio, oficina, taller, almacén, parque, bosque, río/puente, lago, costa/playa, puerto, estación, iglesia, cementerio, gasolinera, restaurante, hotel, metro (entrada), alcantarilla (acceso), cabaña, granja, faro, depuradora.

Los **comercios** son losetas con botín temático garantizado pero más zombis y a menudo alarma o cristales que hacen ruido al entrar.

---

## 5. Saqueo y botín

- Contenedores investigables: muebles, neveras, estanterías, cajas, cadáveres, coches. Investigar lleva unos segundos y hace algo de ruido si se rompe.
- Botín por categorías: comida/bebida (recuperan un poco de cansancio), medicinas, materiales (madera, tela, metal, cable, cinta, clavos), herramientas, armas cuerpo a cuerpo, armas de fuego y munición (raras), piezas de escape, objetos de misión, llaves.
- **Arma de mano fácil al inicio**: romper una silla o una mesa da un palo; una cocina da un cuchillo; un garaje, una llave inglesa. El inicio nunca te deja desarmado si buscas.
- **Armas de fuego**: pistola en comisaría/armería/casa de policía, escopeta en granja/caza, rifle muy raro. Munición contada en unidades, nunca sobra. Disparar es potentísimo y carísimo en ruido.
- Inventario con peso simple: mochila con huecos y límite blando; la Fuerza aumenta carga. En la base hay almacén ilimitado.
- El botín no reaparece: lo saqueado, saqueado queda. La escasez empuja a explorar más lejos. Los NPC también saquean en abstracto y pueden vaciar un comercio antes que tú.

---

## 6. Combate y zombis

### 6.1 Regla de la cabeza

- Los golpes al cuerpo **acumulan daño que ralentiza, tambalea y derriba** al zombi; no lo matan.
- Cada impacto tiene **probabilidad de acertar en la cabeza**, que es lo que mata:
  - Cuerpo a cuerpo, zombi de pie: base 25 % + 4 % por punto de Fuerza/Puntería según arma, máx. 60 %.
  - Zombi derribado en el suelo: remate 85 % (es el momento Walking Dead: derribar y rematar).
  - Disparo: 35 % a media distancia + 5 % por Puntería, −15 % si el zombi se mueve rápido o tú corres; a bocajarro 70 %.
  - Sigilo por la espalda sin ser visto: ejecución automática si tienes arma adecuada, con ruido mínimo.
- **Empujar** siempre disponible: crea espacio, derriba a veces, no gasta arma. Huir siempre es opción: los zombis son más lentos que tú corriendo, pero no se cansan.

### 6.2 Zombis

- Sentidos: vista corta de día, muy corta de noche; oído por radio de ruido; olfato solo a quemarropa. Si te pierden, deambulan hacia el último ruido.
- Tipos 1.0: caminante normal; **rápido** (recién muerto, corre, raro); **gordo** (lento, derriba puertas, mucho daño corporal necesario); **trepador** (sube por fachadas y entra por ventanas, raro y temido); zombi con chaleco/casco (la cabeza cuesta más: −20 % a cabeza hasta quitarle el casco a golpes).
- Daño al jugador: arañazos y mordiscos. Mordisco = herida grave + riesgo de infección que exige antibiótico en 24 h de mundo o mueres. Sin barra de infección visible: síntomas y avisos.
- Las armas se desgastan y se rompen; reparar con materiales y Manitas.

### 6.3 Ruido

Radios orientativos en losetas: caminar agachado 0, caminar 0,2, correr 0,5, pelear 0,7, romper cristal 1, pistola 3, escopeta 4, alarma de comercio 2 sostenido. El ruido atrae zombis de la loseta y suma «interés» a las hordas cercanas en el mapa.

---

## 7. Crafteo simple

Segundos, no minutos. Recetas conocidas desde el inicio las básicas; otras se aprenden de libros, NPC o experimentando con materiales evidentes. Sin banco especial salvo excepciones (soldar, recargar munición — fuera de 1.0).

Ejemplos 1.0:

| Receta | Materiales | Tiempo | Uso |
|---|---|---|---|
| Palo con clavos | Palo + clavos | 5 s | Arma mejor |
| Lanza | Palo largo + cuchillo + cinta | 8 s | Alcance, remate seguro |
| Venda | Tela | 3 s | Curar arañazos |
| Torniquete | Tela + palo | 5 s | Parar hemorragia |
| Molotov | Botella + trapo + alcohol/combustible | 6 s | Área, ruido y fuego |
| Barricada | 3 madera + clavos | 20 s | Atrancar puerta/ventana |
| Mochila mejorada | Mochila + tela + cuerda | 15 s | Más huecos |
| Antorcha | Palo + tela + combustible | 5 s | Luz de noche, espanta un poco |
| Trampa de ruido | Lata + cuerda + piedras | 8 s | Alarma en tu base/corredor |
| Reparar arma | Material del arma + cinta | 10 s | Restaura desgaste |

Nada de muebles, nada de fundir metal, nada de agricultura en 1.0. Si una receta no se usa en la misma salida o la siguiente, sobra.

---

## 8. Base, descanso y cansancio

- **Un solo valor: cansancio** (0-100). Sube con el tiempo despierto, correr, pelear y cargar peso. **No ralentiza ni limita en combate**: su función es obligarte a volver a la base o descansar. Al llegar a 100 no te duermes de golpe: empiezas a cabecear, la pantalla se oscurece a pulsos y, si sigues, te desplomas donde estés (muy peligroso). Avisos claros desde 70.
- Recuperación: dormir en tu **base** = recuperación completa y curación de heridas leves; dormir en cama de loseta asegurada ajena = recuperación parcial (60 %) y sin curación; siesta en sofá/suelo = 30 % y riesgo de despertar con visita. Comida y bebida dan un empujón pequeño (+5-10) y no sustituyen dormir.
- **Base**: eliges una loseta asegurada como base. Allí: almacén, cama de verdad, crafteo tranquilo, NPC aliados pueden quedarse, defensas (barricadas, trampas de ruido). Cambiar de base es posible pero lleva tiempo trasladar el almacén en abstracto.
- Heridas: arañazos (venda), hemorragia (torniquete o mueres en minutos), fractura (férula, cojeas hasta dormir en base), infección (antibiótico o muerte en 24 h). Sin simulación médica profunda.

---

## 9. Asegurar losetas y corredores

- **Asegurar** una loseta = eliminar todos los zombis presentes + atrancar sus accesos principales (puertas/ventanas con barricada o cerradura). Investigar todos los espacios confirma que no queda ninguno escondido.
- Las losetas aseguradas adyacentes forman **corredores seguros**: movimiento rápido en exploración sin entrar en acción, con paradas solo si algo cambia.
- **Reocupación como evento, no rutina**: una horda puede forzar una loseta asegurada si pasa por encima con tamaño suficiente, si haces mucho ruido cerca o si dejas accesos sin atrancar. Te enteras por trampas de ruido, por NPC o al llegar. Perder un tramo de corredor debe doler y contarse como historia, no pasar cada día.
- Emboscadas: en losetas aseguradas con accesos débiles o tras eventos, puede haber 1-3 zombis dentro al atravesarlas. Raro y telegrafiado por sonidos en el mapa.

---

## 10. Hordas y simulación del mundo

### 10.1 Simulación abstracta (lejos)

- Las **hordas** son fichas en el mapa: tamaño (10-300), posición, dirección y «interés» (ruido reciente, migraciones). Se mueven por turnos con coste según terreno: calles y puentes rápido, bosque y río lento, edificios las frenan y dispersan.
- Nacen de la población inicial de la ciudad y de eventos (un disparo lejano, una alarma, un incendio). Se fusionan y se dividen. Tienden a derivar hacia ruido y hacia zonas con NPC.
- Los **grupos NPC** lejos también son fichas: refugio, tamaño, recursos, moral. Saquean en abstracto, se desplazan si una horda los presiona, combaten entre sí o con hordas por probabilidad ponderada. Te enteras por rumores, cadáveres, refugios vacíos o humo en el mapa.
- Cadencia: el mundo abstracto avanza 1 turno por cada 10 min de mundo, tanto en exploración como en acción.

### 10.2 Simulación completa (cerca)

- En tu loseta y las adyacentes, todo es real: zombis individuales, NPC con nombre, combates visibles, horda que entra por la calle.
- Al entrar en acción, la loseta se puebla según su estado persistente + lo que la simulación abstracta diga que ha llegado (una horda cercana puede estar cruzándola).
- Los combates NPC contra zombis o entre NPC en tu presencia se juegan de verdad, con huida si se ven superados.

### 10.3 Presión creciente

Con los días, las hordas grandes se forman más y la ciudad se vacía de botín fácil: el juego empuja a escapar o a fortificarse de verdad. Sin temporizador duro; la presión es emergente.

---

## 11. NPC, misiones, refugios y acompañantes

### 11.1 Núcleo escrito a mano

12-16 NPC con nombre, historia trágica, atributos y arco de misiones. Ejemplos de diseño:

- **Lucía, enfermera**: busca antibióticos para su hermano infectado en el hospital; si llegas tarde, el hermano muere o se convierte. Es la especialista que puede estabilizar a un herido en la huida final.
- **Capitán Iker, expatrón de pesca**: sabe llevar el barco del puerto; su misión es recuperar la brújula y el diario de su mujer del faro.
- **Piloto Sara, exrescate aéreo**: puede volar el helicóptero del hospital; necesita que rescates a su copiloto atrapado en la azotea de enfrente.
- **Maquinista Bruno**: puede arrancar el tren; quiere que su hija, en un refugio del otro lado del río, venga con él.
- **Globosista/exmilitar Vera**: conoce el globo del campo de fiestas; pide recuperar las bombonas de propano del industrial.
- **Herrero Tomás**: repara armas y piezas; busca a su perro.
- **Niño mensajero, anciana del refugio, saqueador arrepentido, médico que cobra en medicinas…** cada uno con su qué y su precio.

Los NPC **pueden morir de verdad** —por hordas, por tus disparos, por llegar tarde— y las misiones fallan. Si muere un especialista, su vía de escape se cierra y quedan las otras.

### 11.2 Relleno procedural y refugios

Refugios con varios NPC alrededor de una hoguera o en un sofá abandonado: nombres, oficios y frases generados, comercio simple (trueque), rumores del mapa, misiones genéricas (trae comida, limpia la calle de al lado, escolta a alguien dos losetas). Los refugios pueden caer si una horda los presiona: llegas y hay cenizas y cadáveres, o llegas a tiempo y ayudas a defenderlos.

### 11.3 Acompañantes

Sí pueden acompañarte y combatir. Diseño para que sumen sin romper el juego:

- **Máximo 2 acompañantes** a la vez. Cada uno con su arma, mochila pequeña y atributos.
- **Órdenes simples** con un botón/tecla: *Sígueme / Espera aquí / Huye a la base*. Nada de microgestión.
- **Moral y miedo**: cada NPC tiene valentía. Si la cosa se pone fea —muchos zombis, herido, tú caído—, puede **huir hacia el fondo de la pantalla** aprovechando el 2.5D: se pierde entre la escenografía y reaparece en tu base o en su refugio, enfadado o agradecido según cómo lo trataras. Huir no es traición automática; es supervivencia.
- **Costes**: hacen ruido (más si disparan), consumen comida/medicinas que les des, ocupan botín que cargan para ti (ventaja), y si mueren, su historia muere con ellos.
- **Carisma** afecta a reclutar, a que obedezcan órdenes peligrosas y a que no huyan a la primera.
- En exploración se mueven contigo por el corredor; en acción te siguen lateralmente, atacan lo que se acerca y rematan derribados si pueden.

### 11.4 Reacciones

Un NPC agredido —por ti, por zombis o por otros NPC— responde según número, miedo y relación contigo: huir es lo habitual si se ve superado; atacar si es valiente, está acorralado o te odia. Disparar a un NPC tiene memoria: su refugio lo sabrá.

---

## 12. Escapar: el objetivo final no fijo

Cada partida activa **2-3 vías de escape** según distritos y especialistas vivos. Todas exigen: encontrar el vehículo, reunir **piezas** repartidas por la ciudad, convencer al **especialista** con su misión, y una **huida final** jugable con presión de horda atraída por el ruido de arranque.

| Vía | Dónde | Piezas (ejemplos) | Especialista | Ruta y riesgos |
|---|---|---|---|---|
| **Helicóptero** | Azotea del hospital | Batería, combustible de aviación, rotor de cola | Piloto Sara (rescatar a su copiloto) | Subir el hospital entero; el arranque atrae media ciudad; despegue con defensa de azotea |
| **Barco** | Puerto, costa sur | Hélice, diésel, brújula | Capitán Iker (diario del faro) | Cruce del puerto abierto; mareas por hora; zombis en muelles y en el propio barco |
| **Tren** | Estación, vías al este | Válvula, carbón/diésel, palanca de agujas | Maquinista Bruno (traer a su hija) | Despejar agujas en varias losetas; el tren arrolla lo que haya en la vía, pero hace un ruido enorme |
| **Globo aerostático** | Campo de fiestas / colinas | Lona parcheada, quemador, bombonas de propano | Vera (recuperar propano del industrial) | Silencioso pero lento y a merced del viento; hay que defender el inflado al amanecer |

Ganar = escapar con quien hayas convencido de venir. Pantalla final con días sobrevividos, zombis rematados, NPC salvados/muertos, losetas aseguradas y la historia de tu personaje. También puedes **quedarte**: seguir jugando sin fin tras rechazar la huida, con puntuación por días.

---

## 13. Muerte y persistencia

- **Permadeath del personaje**: si mueres, ese superviviente se acabó. Puede convertirse en zombi con tu mochila puesta.
- **El mundo persiste**: base, corredores, losetas aseguradas, botín saqueado, NPC vivos/muertos y hordas siguen como estaban.
- Empiezas como **otro superviviente** en otro punto de inicio, con atributos nuevos. Puedes encontrar tu base, tu cadáver y tu propia historia. Los NPC que te conocían reaccionan a la cara nueva.
- Guardado automático continuo en el navegador (localStorage/IndexedDB); una partida = un mundo con su semilla. Exportar/importar partida como archivo, deseable en 1.0 si es barato.

---

## 14. Atributos y progresión

Seis atributos, de 1 a 10, **suben usándolos** (sin puntos que repartir en menús):

| Atributo | Qué hace | Sube… |
|---|---|---|
| **Fuerza** | Daño y derribo cuerpo a cuerpo, carga, empujar muebles | Peleando, cargando, rompiendo |
| **Agilidad** | Velocidad, salto, esquiva, menos ruido al moverte | Corriendo, trepando, escabulléndote |
| **Puntería** | Probabilidad de cabeza con armas de fuego y arrojadizas | Disparando y acertando |
| **Resistencia** | Aguante de cansancio, heridas que soportas, infección más lenta | Sobreviviendo días, curándote |
| **Manitas** | Velocidad y calidad de crafteo, reparaciones, barricadas | Crafteando y reparando |
| **Carisma** | Reclutar, convencer, trueque, moral de acompañantes | Hablando, cumpliendo misiones |

Inicio: atributos según origen elegido (enfermera, mecánico, deportista, profesora…) con 2-3 puntos de ventaja repartidos. Progresión lenta: subir un atributo lleva días de mundo de uso real.

---

## 15. Controles e interfaz

### PC
- Acción: **A/D** o flechas moverse, **W/S** subir/bajar/escaleras, **Shift** correr, **Ctrl o C** agacharse, **Espacio** saltar, **E** interactuar, **F** empujar, **ratón** apuntar y clic atacar/disparar, **R** recargar, **Tab** inventario, **M** mapa, **Q** orden a acompañantes.
- Exploración: clic en loseta adyacente o flechas; clic en ruta de corredor para viajar; rueda para zoom del mapa.

### Móvil
- Acción: joystick virtual izquierdo (moverse, agacharse, subir/bajar según dirección), botones grandes a la derecha: **atacar, interactuar, correr, saltar**; toque en pantalla para apuntar disparos.
- Exploración: tocar loseta adyacente o trazar ruta por el corredor; pellizcar para zoom.
- Inventario, crafteo y diálogo en paneles táctiles grandes, sin texto pequeño.

### Interfaz
- HUD mínimo en acción: cansancio, heridas con iconos, arma y munición, hora, ruido que haces (icono que crece), acompañantes con su moral.
- Mapa de exploración claro: distritos con color, iconos de lugares, hordas conocidas con tamaño aproximado, tu corredor en verde, base marcada.
- Diario: misiones, rumores, NPC conocidos y qué sabes de cada escape. Todo lo importante queda escrito; el jugador no debe memorizar.

---

## 16. Arte y sonido

- **3D pixelado tipo cómic**: modelos 3D sencillos con texturas pixeladas y paleta viva, contornos marcados, dioramas laterales con capas de fondo. Noche y niebla tiñen y tensan sin apagar el color.
- Personajes y zombis legibles de un vistazo: silueta, color de ropa, animaciones claras de tambaleo, derribo y remate.
- Losetas con identidad: cada distrito se reconoce por color y arquitectura; cada comercio, por su rótulo.
- Sonido generado sin archivos, como en los otros juegos: ambiente por distrito, gruñidos con dirección, disparos que se oyen lejos, música mínima que entra en peligro y en refugios. El silencio también juega: escuchar una horda antes de verla.

---

## 17. Guardado y técnica (sin código aún, solo decisiones)

- Web sin instalar, jugable en móvil y PC, publicada en GitHub Pages desde el repo.
- Mundo generado por semilla; estado persistente guardado en el navegador.
- Rendimiento: simulación abstracta barata lejos, detalle solo cerca; render 3D pixelado con resolución interna baja escalada, que además da el estilo.
- Sin servidor ni cuentas en 1.0. Multijugador: fuera, ni se plantea.

---

## 18. Fases de construcción

Orden pensado para tener algo jugable cuanto antes y validar cada sistema jugando, no en teoría:

1. **Fase 0 — Esqueleto**: mapa de losetas por distritos con semilla, modo exploración, entrar en una loseta de acción lateral vacía y salir por los bordes. Validar: moverse por la ciudad se entiende.
2. **Fase 1 — Una loseta viva**: casa y calle con muebles rompibles, botín, palo, zombis con regla de la cabeza, empujar/huir, ruido. Validar: pelear y saquear es divertido y justo.
3. **Fase 2 — Supervivencia**: cansancio, base, dormir, heridas, crafteo simple, asegurar losetas y corredores. Validar: el bucle salir-volver engancha.
4. **Fase 3 — Mundo vivo**: hordas abstractas que se mueven y reocupan, día/noche completo, eventos. Validar: el mapa da miedo y cuenta historias.
5. **Fase 4 — NPC**: núcleo escrito, misiones, refugios, acompañantes con moral y huida 2.5D. Validar: te importan.
6. **Fase 5 — Escapes**: 2-3 vías activas por partida con piezas, especialistas y huida final; muerte permadeath con mundo persistente; pantalla final. Validar: una partida completa se puede ganar y perder con historia.
7. **Fase 6 — Pulido 1.0**: distritos completos, tipos de loseta restantes, sonido, interfaz móvil fina, equilibrio.

**Fuera de 1.0, con hueco diseñado**: vehículo cenital entre losetas (minijuego de conducción por calles atropellando/esquivando; las calles del mapa ya se diseñan como red transitable para ello), guerra abierta entre grupos NPC (en 1.0 solo en abstracto y encuentros), agricultura, construcción libre, recarga de munición, multijugador.

---

## 19. Riesgos y cómo se validan jugando

| Riesgo | Validación |
|---|---|
| Alcance enorme, proyecto que no termina | Fases jugables desde la 1; cada fase se prueba en móvil y PC antes de seguir |
| Vista lateral que se siente pasillo | Variedad de acciones por loseta desde la fase 1: plantas, tejado, sótano, atrancar, esconder |
| Regla de la cabeza frustrante | Probabilidades de §6.1 como punto de partida; ajustar con partidas reales, derribo+remate como vía fiable |
| Asegurar losetas = trámite | Corredores rápidos; reocupación como evento raro; medir tiempo medio de salida |
| Simulación invisible o cara | Abstracta lejos, detalle cerca; rumores y cadáveres cuentan lo que pasó |
| NPC relleno que no importa | Núcleo escrito corto; muerte permanente de NPC; misiones con reloj real |
| Espiral de muerte por cansancio | El cansancio no limita en combate; avisos claros; comida da empujón |
| Acompañantes que estorban | Máx. 2, órdenes simples, huida 2.5D; probar si ayudan más de lo que cuestan |
| Escapes que se sienten checklist | Piezas en distritos distintos, especialista con misión personal, huida final jugable |

---

## 20. Decisiones cerradas y abiertas

**Cerradas por Ithmn (26 dic 2026):** alcance 1.0 sin vehículo ni guerra de grupos; vista lateral con personalidad y niveles variados; combate derribo/cabeza; corredores seguros; simulación abstracta; NPC que acompañan y huyen al fondo 2.5D; experiencia arcade con un solo cansancio que obliga a volver sin limitar; seis atributos; controles móvil/PC; objetivo de escape reparando transporte + especialista; permadeath con mundo persistente; gráficos tipo cómic; mapa híbrido recomendado en §4 pendiente de su OK; nombre nuevo pendiente de su elección.

**Abiertas para antes de programar:** nombre final; OK al mapa híbrido y tamaño 36×36; qué escapes entran en 1.0 si hay que recortar (propuesta: barco, helicóptero y tren; globo si da tiempo); orígenes jugables iniciales.
