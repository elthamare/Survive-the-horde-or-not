# ¡Que vienen! (Survive the Horde or Not)

Supervivencia zombi **cenital en tiempo real** para web (móvil y PC): espíritu CDDA, movimiento continuo y pesado, huir como juego. Ciudad con alrededores agrestes, zombis que ven mal pero oyen muy bien, loot escaso y automático, cansancio como único reloj, noche que obliga a refugiarse y escapes por reparar.

**Estado: primera versión jugable del diseño 2.0.** Diseño completo en [DISENO-2.0.md](DISENO-2.0.md) (el [DISENO-1.0.md](DISENO-1.0.md) de losetas queda como historia).

## Cómo jugar

Abre `index.html` servido por HTTP (GitHub Pages o `python3 -m http.server`). Despiertas en un piso abandonado: escucha, sal despacio, saquea lo poco que haya —se recoge solo al pasar—, y antes de la noche busca cama, cabaña, cueva o refugio y atranca la puerta. El cuerpo a cuerpo es automático al acercarte: empujar es fácil, matar exige la cabeza. La partida se guarda sola; si mueres, otro superviviente hereda tu mundo.

- **PC**: WASD moverse · Shift correr (ruidoso) · C agacharse · E puerta/bici/gente · F linterna (delata) · Q o clic en un zombi disparar · R descansar · M mapa · Tab mochila/crafteo.
- **Móvil**: joystick virtual con inercia y botones de disparar/usar/correr/luz/dormir; toca un zombi para dispararle.

## Qué hay en esta versión

Mundo continuo ciudad+alrededores por semilla (distritos, río con puentes, costa, bosque, granjas), edificios con interior al entrar y puertas atrancables, coches atrezzo saqueables, bicicleta/patines con física propia, movimiento pesado con inercia y giro amplio para jugador/zombis/NPC, zombis por visión corta y ruido, loot automático escaso con inventario limitado y craftear/descartar, cansancio y descanso oportunista, comida que recupera un poco, combate automático con regla de la cabeza y disparo al más cercano con armas raras, atributos que suben usándolos y descansando, NPC en refugios con acompañante y moral/huida, hordas abstractas que se mueven y se materializan cerca, día/noche con linterna que delata, arte cenital novela gráfica pintada y calidad adaptativa.

**Fuera todavía, señalado en el mapa:** la huida final completa de los escapes (piezas y especialistas están en el mundo; reparar, convencer y escapar llega en la siguiente versión), guerra entre grupos NPC y orígenes jugables.

## Tests

```bash
node --check js/logic.js && node --check js/game.js
node test/logic.test.js   # generación, inercia/giro, visión/ruido, inventario/crafteo
```
