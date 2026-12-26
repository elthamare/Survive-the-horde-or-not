# ¡Que vienen! (Survive the Horde or Not)

Supervivencia zombi arcade para web (móvil y PC): ciudad de **36×36 losetas** por distritos con semilla, exploración por turnos y acción lateral 2.5D pixelada tipo cómic. Solo la cabeza mata: derriba y remata, o empuja y corre.

**Estado: fases 0 y 1 jugables** (esqueleto de ciudad + una loseta viva). Diseño completo en [DISENO-1.0.md](DISENO-1.0.md).

## Cómo jugar

Abre `index.html` servido por HTTP (GitHub Pages o `python3 -m http.server`). Despiertas en un piso abandonado: rompe un mueble con **E** para hacerte un palo, saquea contenedores, y sal por los bordes eligiendo loseta adyacente. En el mapa (**M**) te mueves por turnos de 10 minutos; el río solo se cruza por los puentes y los iconos son lugares importantes (hospital, farmacias, armería…). La partida se guarda sola en el navegador; **↻ Nueva** permite elegir semilla.

- **PC**: A/D moverse · Shift correr · C agacharse · Espacio saltar · E saquear/romper · J o clic atacar · F empujar · W/S escaleras · M mapa · flechas en exploración.
- **Móvil**: joystick virtual izquierdo y botones grandes de atacar/usar/empujar/saltar; en el mapa, toca una loseta amarilla adyacente.

## Qué hay en fases 0-1

Mapa híbrido por distritos (río con 3 puentes, costa, centro, residencial, sanitario, industrial, puerto, estación, bosque) con lugares importantes de distrito fijo y posición variable por semilla; losetas laterales por tipo (inicio, casa/piso, comercio/farmacia, bosque, calle y variantes) con plantas y escaleras, contenedores saqueables persistentes, muebles rompibles, zombis que deambulan, oyen ruido, persiguen y atacan, combate con la regla de la cabeza del diseño §6.1, salud/cansancio básicos, inventario simple y guardado en `localStorage`.

## Arte: novela gráfica pintada

Presentación en `js/art.js` (sin tocar la lógica): tinta cálida, acuarela y tramado, cámara cercana (vista mundo 356×200 sobre lienzo 960×540) y fondos pintados por tipo de loseta con parallax, iluminación por hora, fuentes de luz, sombras y partículas.

Los personajes y el atrezo no se dibujan como vectores en pantalla: cada frame de animación (zancada en 12 pasos, ataque en 6, zombis por variante y estado, contenedores y muebles) se **pre-renderiza a un sprite fuera de pantalla y se le pinta encima** —lavados de acuarela, pinceladas visibles, tramado de sombra, grano y fibras de papel, erosión de pincel seco y borde de tinta irregular—, se cachea en un atlas LRU y en pantalla solo hay un `drawImage` por personaje. El ciclo del jugador se pre-genera en tiempo idle para que ningún frame dé un tirón en plena acción. Sobre toda la escena va además una capa de papel pintado (fibras, lavados y pinceladas secas en dos escalas) para que fondos y props tampoco se lean vectoriales. Calidad adaptativa si baja el framerate.

## Tests

```bash
node --check js/logic.js && node --check js/art.js && node --check js/game.js
node test/logic.test.js   # generación de ciudad y probabilidades de combate
```

## Siguiente: fase 2

Cansancio que obliga a volver, base y dormir, heridas, crafteo simple, asegurar losetas y corredores seguros (diseño §18).
