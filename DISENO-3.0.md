# «¡Que vienen!» — Diseño 3.0 (por turnos y zonas)

Aprobado por Ithmn el 31 de diciembre de 2026 («Adelante»), tras descartar el
modo cenital en tiempo real de la 2.0 («creo que no funciona el modo actual»).
El código 2.0 se retira, no se apila: `js/logic.js`, `js/game.js` y
`js/audio.js` son nuevos. El guardado pasa a la versión 3
(`que-vienen-3-save`) y el guardado 2.0 (`que-vienen-2-save`) se borra
explícitamente al cargar; no se migra, porque el mundo continuo ya no existe.
DISENO-1.0.md y DISENO-2.0.md quedan como historia.

## Decisiones cerradas con Ithmn

1. Interacciones con NPC desde el principio: avisarles, pedir comida/ayuda y
   que te sigan un rato si confían.
2. El jugador empieza en un punto **al azar** de la ciudad.
3. El foco de infección arranca en un punto **aleatorio** cada partida.

## El sistema

- **Turnos**: cada acción del jugador avanza el reloj; 1 turno ≈ 5 minutos.
  Costes: moverse 1 (ventana 2, con ruido), registrar 2, hablar 1, cerrar
  puerta 1, barricar 6, descansar 12, dormir 72. Hora visible y luz ambiental
  según la hora. Las acciones largas se interrumpen si un zombi entra en tu zona.
- **Zonas-áreas, no casillas**: grafo de habitaciones, entradas, tramos de
  calle, callejones, patios y azoteas con conexiones puerta/ventana/calle/
  escalera. Ciudad de 7×6 manzanas, un edificio por manzana, ~250-320 zonas.
  Generación por semilla validada por BFS: todas las zonas alcanzables.
- **Edificios por tipos** con plano y muebles fijos por tipo, para aprender el
  mundo: 12 tipos de casa, 8 de tienda, 6 de oficina y especiales (farmacia,
  comisaría, taller mecánico, bar, colegio, hospital). Cada instancia varía en
  loot, ocupantes y estado, no en plano. Los muebles son contenedores con loot
  escaso por categoría; el icono genérico se ve antes y el texto desvela el
  objeto al recogerlo.
- **Día 0**: la infección arranca en un foco aleatorio con 3 zombis y se
  propaga zona a zona. El jugador despierta lejos del foco.
- **NPC con vida**: 56 vecinos con casa, trabajo y rutina día/noche (duermen
  en casa, trabajan, vuelven). Simulación detallada cerca del jugador y
  abstracta lejos (mismo grafo, sin render). Los zombis intentan infectarlos;
  huyen, se encierran o pelean según carácter y si están avisados; si los
  muerden, se convierten en 3-6 horas.
- **Combate por ritmo**: al entrar en una zona hay mensaje descriptivo; si hay
  zombis, aparece el botón que toca (atacar, esquivar o empujar) con un anillo
  que se cierra sobre un círculo. Acertar golpea/aparta y abre opciones
  (rematar, huir, cerrar la puerta); fallar sube el marcador de miedo, que
  estrecha la ventana buena y acelera el anillo. El miedo baja al huir de la
  zona y al descansar, no al matar.
- **Huir** siempre a una zona adyacente, con coste de turnos y ruido que atrae.
- **Barricadas** en puertas/ventanas con madera (resistencia 8; con clavos 14);
  los zombis las bajan a golpes por turno y se oye cerca. El martilleo hace
  ruido y atrae.
- **Ítems pocos y con mecánica**: comida/bebida contra el cansancio (única
  necesidad), medicinas, armas cuerpo a cuerpo y pistola escasa con balas,
  ropa como armadura/evasión, madera y clavos, linterna y pilas, mochila que
  amplía capacidad, pieza de escape. Nada decorativo.
- **Interfaz móvil vertical a una mano**: arriba hora/estado/minimapa de
  barrio, centro la zona ilustrada con personajes, abajo botones grandes
  (salidas, registrar, hablar, barricar, cerrar, descansar, dormir, mochila).
- **Gráficos**: novela gráfica pintada en canvas con blur en zonas vecinas y
  fondo del combate, reflejos (suelo mojado, cristal de ventana), iluminación
  radial (ventana y linterna), partículas (polvo, lluvia, impacto), sombras
  suaves direccionales y pinceladas. Nada de vectores limpios ni pelotitas.
- **Se conserva**: sonido procedural WebAudio y los 5 gemidos grabados
  CC0/dominio público de `assets/audio/` (créditos en CREDITOS.md), iconos por
  categoría, permadeath con mundo persistente y cadáver saqueable, objetivo de
  escapar con escapes como lugares concretos (helipuerto del hospital, puerto
  fluvial, estación, campo de fiestas con globo).

## Fase siguiente (fuera de esta versión, dicho claramente)

- **Huida final completa**: reparar el transporte con su pieza y convencer al
  especialista. Los escapes ya existen como lugares localizables en el mapa y
  la pieza se puede recoger; el juego lo dice al llegar.
- Guerra entre grupos NPC, misiones encadenadas y orígenes jugables.

## Verificación

- `node test/logic.test.js` — plantillas, BFS de todas las zonas en varias
  semillas, arranque día 0 lejos del foco, costes de turno, barricadas bajo
  golpes, rutinas NPC noche/mañana, conversión y propagación, interacciones,
  combate/miedo, huida/descanso, ítems, guardado v3 y retirada del 2.0,
  permadeath persistente.
- `node test/audio.test.js` — WebAudio simulado, eventos, gemidos presentes,
  silencio/volumen persistidos.
- Apertura jugada en navegador real sobre la versión publicada.
- Solo el móvil de Ithmn confirma: sensación del combate por ritmo,
  legibilidad vertical, rendimiento con efectos y mezcla de audio.
