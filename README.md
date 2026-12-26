# ¡Que vienen! (Survive the Horde or Not)

Supervivencia zombi **cenital en tiempo real** para web (móvil y PC): espíritu CDDA, movimiento continuo libre con giro costoso, huir como juego. Ciudad con alrededores agrestes, zombis que ven mal pero oyen muy bien, loot escaso y automático, cansancio como único reloj, noche que obliga a refugiarse y escapes por reparar.

**Estado: versión jugable del diseño 2.0 con espacios x2, cámara alejada x3, estructuras validadas por recorrido BFS y misión inicial.** Diseño completo en [DISENO-2.0.md](DISENO-2.0.md) (el [DISENO-1.0.md](DISENO-1.0.md) de losetas queda como historia).

## Cómo jugar

Abre `index.html` servido por HTTP (GitHub Pages o `python3 -m http.server`). Al entrar, una historia breve te pone en situación y el juego arranca a pantalla completa —en móvil, en horizontal forzado con aviso de girar—. Despiertas en un piso abandonado y has visto una luz encendida a lo lejos: la flecha marca la dirección en línea recta hacia el objetivo —luz, refugio, escape y su pieza—, pero el movimiento es libre. Sal despacio, cruza las calles anchas expuesto, empuja las puertas abatibles de las viviendas —salón, cocina, dormitorio y baño, todo cerrado por defecto y en penumbra hasta que lo ves—, saquea lo poco que haya —se recoge solo al pasar— y antes de la noche busca cama, cabaña, cueva o refugio y atranca la puerta con E. El cuerpo a cuerpo es automático al acercarte, pero un anillo se cierra sobre ti: pulsa el botón de golpe justo cuando llegue para pegar más fuerte y entrenar tus atributos. Empujar es fácil, matar exige la cabeza. La partida se guarda sola; si mueres, otro superviviente hereda tu mundo.

- **PC**: WASD moverse · Shift correr (ruidoso y gira peor) · C agacharse · J golpe al ritmo · E atrancar puerta/bici/gente (las puertas se empujan al pasar) · F linterna (delata) · Q o clic en un zombi disparar · R descansar · M mapa · Tab mochila/crafteo.
- **Móvil**: horizontal forzado a pantalla completa, joystick virtual y botón grande de golpe al ritmo más disparar/usar/correr/luz/dormir compactos; toca un zombi para dispararle. HUD mínimo: salud, cansancio, hora y objetivo; el resto a un toque.

## Qué hay en esta versión

Mundo continuo ciudad+alrededores por semilla (distritos, río con puentes, costa, bosque, granjas) con habitaciones, edificios, calles y espacios abiertos **x2** y jugadores/NPC de su tamaño, casas y calles enormes con aceras y pasos de cebra, interiores realistas por habitaciones con muebles y muros sólidos que no se traspasan, puertas abatibles cerradas por defecto que se empujan en el sentido del paso y se cierran tras ti —ruido leve, más corriendo—, atrancables con E y rompibles a golpes, ventanas por las que colarse lento y ruidoso y ver según la luz, líneas de visión con oclusión real por muros y puertas cerradas —lo no visto en penumbra, lo explorado atenuado, de noche círculo hasta el límite de la pantalla y linterna en cono—, entorno apagado con interactuables saturados y con borde fuerte, coches atrezzo saqueables, bicicleta/patines con física propia, movimiento libre e inmediato con giro costoso según velocidad para jugador/zombis/NPC —el zombi gira peor—, zombis por visión corta y ruido con «¡!» al verte e instante de reacción y «?» al oírte, misión inicial de la luz con flecha y cadena de objetivos, loot automático escaso con inventario limitado y craftear/descartar, cansancio y descanso oportunista, combate automático con regla de la cabeza y disparo al más cercano con armas raras, atributos que suben usándolos y descansando, NPC en refugios con acompañante y moral/huida, hordas abstractas que se mueven y se materializan cerca, lluvia/nieve/niebla/viento con efecto en visión/ruido/pasos, iluminación dinámica de farolas, ventanas encendidas, fuego y linterna, cámara **alejada x3** respecto a la anterior (~1920×1080 unidades visibles) para ver venir el peligro y planear la huida, golpe corto hacia delante con el peso del torso, personajes cenitales de verdad —cabecita, hombros y pies al andar— con sombra de contacto, clima sutil, arte novela gráfica pintada y calidad adaptativa con índice espacial de colisiones.

**Fuera todavía, señalado en el mapa:** la huida final completa de los escapes (piezas y especialistas están en el mundo; reparar, convencer y escapar llega en la siguiente versión), guerra entre grupos NPC y orígenes jugables.

## Tests

```bash
node --check js/logic.js && node --check js/game.js
node test/logic.test.js   # generación/escala x2, giro vs desplazamiento, puertas abatibles, oclusión de visión, clima, objetivos, inventario y recorrido BFS de todos los edificios de 6 semillas (entrada, habitaciones, salida, hojas y esquinas)
```
