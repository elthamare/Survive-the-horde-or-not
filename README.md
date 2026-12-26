# ¡Que vienen! (Survive the Horde or Not)

Supervivencia zombi arcade para web (móvil y PC): ciudad de **36×36 losetas** por distritos con semilla, exploración por turnos y acción lateral 2.5D pixelada tipo cómic. Solo la cabeza mata: derriba y remata, o empuja y corre.

**Estado: fases 0 y 1 jugables** (esqueleto de ciudad + una loseta viva). Diseño completo en [DISENO-1.0.md](DISENO-1.0.md).

## Cómo jugar

Abre `index.html` servido por HTTP (GitHub Pages o `python3 -m http.server`). Despiertas en un piso abandonado: rompe un mueble con **E** para hacerte un palo, saquea contenedores, y sal por los bordes eligiendo loseta adyacente. En el mapa (**M**) te mueves por turnos de 10 minutos; el río solo se cruza por los puentes y los iconos son lugares importantes (hospital, farmacias, armería…). La partida se guarda sola en el navegador; **↻ Nueva** permite elegir semilla.

- **PC**: A/D moverse · Shift correr · C agacharse · Espacio saltar · E saquear/romper · J o clic atacar · F empujar · W/S escaleras · M mapa · flechas en exploración.
- **Móvil**: joystick virtual izquierdo y botones grandes de atacar/usar/empujar/saltar; en el mapa, toca una loseta amarilla adyacente.

## Qué hay en fases 0-1

Mapa híbrido por distritos (río con 3 puentes, costa, centro, residencial, sanitario, industrial, puerto, estación, bosque) con lugares importantes de distrito fijo y posición variable por semilla; losetas laterales por tipo (inicio, casa/piso, comercio/farmacia, bosque, calle y variantes) con plantas y escaleras, contenedores saqueables persistentes, muebles rompibles, zombis que deambulan, oyen ruido, persiguen y atacan, combate con la regla de la cabeza del diseño §6.1, salud/cansancio básicos, inventario simple y guardado en `localStorage`.

## Arte cómic

Presentación en `js/art.js` (sin tocar la lógica): personajes articulados con animaciones de andar/correr/agacharse/saltar/atacar/empujar/saquear/herido y zombis variados con andar arrastrado, brazos alzados, derribo con estrellitas y bocadillo «¡GRR!»; fondos detallados por tipo de loseta con parallax multicapa (interiores con papel pintado, ventanas con haces de luz, cuadros y estanterías; calles con edificios, coches, farolas y carteles; bosque en capas; costa con mar); iluminación por hora con sol/luna, fuentes de luz con resplandor, oscuridad con huecos de luz, sombras de contacto, viñeta, grano y líneas de velocidad; partículas (sangre cómic, polvo, astillas, destellos, hojas, lluvia ocasional) y onomatopeyas (¡PAM!, ¡CRAC!, ¡ZAS!); HUD, mapa, menús y portada en estilo cómic con bocadillos y cartelas. Render interno 960×540 sobre coordenadas 480×270, con calidad adaptativa si baja el framerate.

## Tests

```bash
node --check js/logic.js && node --check js/art.js && node --check js/game.js
node test/logic.test.js   # generación de ciudad y probabilidades de combate
```

## Siguiente: fase 2

Cansancio que obliga a volver, base y dormir, heridas, crafteo simple, asegurar losetas y corredores seguros (diseño §18).
