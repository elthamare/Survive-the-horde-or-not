# ¡Que vienen! (Survive the Horde or Not)

**Elige tu propia aventura de supervivencia zombi** en cómic de horror, para web
(móvil en vertical y PC). Es el **día 0**: la radio se corta a mitad de frase,
las furgonetas sin rotular pasan despacio y algo ha escapado de la planta de
biotecnología. Nadie lo cree todavía. Tienes **cinco días** —indicios, brote,
cerco militar, fractura y cuenta atrás— y un desenlace garantizado al amanecer
del sexto.

**Estado: primera versión jugable del diseño 4.0** (aprobado por Ithmn el 31 de
diciembre de 2026; sustituye al 3.0 de plano por zonas en la misma URL).
Diseño completo en [DISENO-4.0.md](DISENO-4.0.md); los diseños 1.0–3.0 quedan
como historia. Esta versión incluye **un origen completo (laboratorio) y un
final completo (la cura)** para probar el tono antes de abrir los otros
orígenes (meteorito y grimorio); el motor ya está preparado para añadirlos
como archivos de contenido sin reescribir.

## Cómo jugar

Abre `index.html` servido por HTTP (GitHub Pages o `python3 -m http.server`).
En móvil se juega **en vertical, a una mano**: arriba, la **viñeta cómic de
horror** de la escena (tinta, tramado, onomatopeyas, bocadillos; peligro >
NPC > descubrimiento > estancia); debajo, el **texto**; y **3-5 decisiones**
como opciones. El **registro 📜** se despliega con un toque y explica las
mecánicas con números: persuasión y su umbral, miedo, ruido, relojes e hilos.

- **Protagonista**: una profesión y dos rasgos con efecto real en opciones,
  persuasión, percepción y combate.
- **Tiempo**: 14 acciones por día; las largas cuestan 2. La fase (mañana /
  mediodía / tarde / anochecer / noche) siempre se ve; la **hora exacta solo
  con reloj**. Al acabarse el día, a dormir donde estés… o a robar horas a la
  noche pagando miedo y salud.
- **Director narrativo**: escenas «por lo tanto…» y «pero…» según banderas,
  relojes e hilos. El día 0 deja indicios del origen en cada escena
  importante, aunque los ignores.
- **Gente de verdad**: con el dueño dentro no se registra su casa. Llama,
  pide, negocia, cuélate o fuerza, y asume la memoria social. Los NPC tienen
  arcos, secretos y reapariciones; puede acompañarte una persona.
- **Presión**: registrar hace ruido y agota los lugares; la horda deriva hacia
  el ruido; los eventos caducan. Dar vueltas en círculo mata.
- **Combate por ritmo con medidores**: sin botones normales. Llegan 6-12
  pulsos; pulsa un pulsador (disparo, empujón, cuerpo a cuerpo, esquiva,
  huida…) cuando el anillo toque el círculo. No hace falta pulsarlos todos:
  cada medidor tiene umbral parcial y total, y al final se resuelve la acción
  principal y, si da, una segunda combinada. Fallar sube miedo y amenaza.
- **Final garantizado**: la cura necesita muestra o cuaderno, alguien que sepa
  (Elena, o Lucía por la vía alternativa más cara si Elena muere) y el
  laboratorio. Si te entretienes, el cerco y la horda fuerzan el desenlace.
  **Permadeath** con resumen final de tu historia. Guardado local v4
  (el guardado del 3.0 se retira sin migración).

- **PC**: clic o teclas 1-5. Ajustes de texto grande y ventana de ritmo
  amplia en «?».

## Arquitectura

- `js/engine.js` — motor narrativo genérico: estado, banderas, relojes,
  director de escenas-carta, chequeos sociales con números, presión, combate
  por medidores, guardado v4. No sabe nada del laboratorio.
- `js/content-lab.js` — origen laboratorio como **datos**: NPC, lugares,
  objetos, escenas y cartas del director. Meteorito y grimorio serán archivos
  hermanos con la misma forma.
- `js/art.js` — viñeta cómic horror en canvas por capas: fondo de lugar,
  personajes entintados con rasgos fijos, luz por fase, tramado/semitono,
  onomatopeyas, bocadillos y marco irregular.
- `js/game.js` — interfaz móvil vertical y combate.
- `js/audio.js` — WebAudio procedural + gemidos de zombi grabados libres
  (CC0/dominio público, `assets/audio/`, créditos en [CREDITOS.md](CREDITOS.md)).
- `js/logic.js` y `js/plan.js` — retirados del 3.0 (la publicación por
  snapshot no borra archivos; quedan como nota).

## Tests

```bash
node --check js/engine.js && node --check js/content-lab.js && node --check js/art.js && node --check js/audio.js && node --check js/game.js
node test/engine.test.js   # partida completa hasta la cura por varias rutas, garantía de desenlace si muere Elena, jugador que ignora todo, presión anti-bucle, propiedad social, combate por medidores, fuzz de rutas sin callejones, guardado v4
node test/art.test.js      # viñeta con canvas simulado: todos los lugares/prioridades/fases dibujan sin explotar
node test/audio.test.js    # WebAudio simulado: eventos, gemidos presentes, silencio/volumen
```
