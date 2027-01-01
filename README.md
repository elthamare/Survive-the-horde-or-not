# ¡Que vienen! (Survive the Horde or Not)

**Elige tu propia aventura de supervivencia zombi** en cómic de horror, para web
(móvil en vertical y PC). Es el **día 0**: la radio se corta a mitad de frase,
algo —una fuga de laboratorio, una luz en el cielo o un libro que nadie debió
abrir— ha empezado a pudrir la ciudad. Nadie lo cree todavía. Tienes **cinco días** —indicios, brote,
cerco militar, fractura y cuenta atrás— y un desenlace garantizado al amanecer
del sexto.

**Estado: diseño 4.0 completo** (aprobado por Ithmn el 31 de diciembre de
2026; ampliado el 1 de enero de 2027 tras su primera prueba en el móvil).
Diseño en [DISENO-4.0.md](DISENO-4.0.md); los diseños 1.0–3.0 quedan como
historia. Incluye los **tres orígenes** —laboratorio, meteorito y grimorio
maldito—, elegidos en secreto en cada partida, con finales de **cura,
helicóptero, cruzar el cerco y ritual inverso**, dos vías viables por
partida y desenlace siempre alcanzable.

## Cómo jugar

Abre `index.html` servido por HTTP (GitHub Pages o `python3 -m http.server`).
En móvil se juega **en vertical, a una mano**: arriba, la **viñeta cómic de
horror** de la escena con **ilustraciones generadas** de personajes y lugares
(tinta gruesa, colores saturados, semitono, onomatopeyas y bocadillos;
peligro > NPC > descubrimiento > estancia); debajo, el **texto del evento**,
que se **amplía y encoge con un toque** como el registro; y **3-5
decisiones**. El **registro 📜** explica las mecánicas con números y el
**diario 📓** guarda indicios, hilos, vías de final y relaciones con los NPC.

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
- **Final garantizado**: cada origen tiene dos vías viables y alternativa
  más cara si muere el personaje clave. Si te entretienes, el cerco y la
  horda fuerzan el desenlace. Tras el brote, llevar demasiado tiempo sin
  combatir también tiene precio: algo te huele. **Permadeath** con epílogo
  de decisiones y destino de los NPC. Guardado local v4.

- **PC**: clic o teclas 1-5. Ajustes de tamaño de texto (tres niveles) y
  ventana de ritmo amplia en «?».

## Arquitectura

- `js/engine.js` — motor narrativo genérico: estado, banderas, relojes,
  director de escenas-carta, chequeos sociales con números, presión, combate
  por medidores, guardado v4. No sabe nada del laboratorio.
- `js/content-lab.js`, `js/content-meteorito.js`, `js/content-grimorio.js` —
  los tres orígenes como **datos**: NPC, lugares, objetos, escenas y cartas
  del director, cada uno con su hilo y sus finales.
- `js/images.js` + `assets/img/*.webp` — 24 paneles cómic generados
  (personajes con personalidad, zombis, fondos identificables), recortados
  de cuatro láminas y comprimidos a WebP; embebidos para publicar por
  snapshot sin binarios sueltos.
- `js/art.js` — viñeta sobre la ilustración generada: luz por fase,
  semitono, onomatopeyas, bocadillos y marco irregular de tinta.
- `js/game.js` — interfaz móvil vertical y combate.
- `js/audio.js` — WebAudio procedural + gemidos de zombi grabados libres
  (CC0/dominio público, `assets/audio/`, créditos en [CREDITOS.md](CREDITOS.md)).
- `js/logic.js` y `js/plan.js` — retirados del 3.0 (la publicación por
  snapshot no borra archivos; quedan como nota).

## Tests

```bash
for f in js/*.js; do node --check "$f"; done
node test/engine.test.js   # tres orígenes: rutas, garantía de desenlace, muerte de personaje clave, presión, propiedad social, combate, diario, fuzz por origen
node test/art.test.js      # 24 imágenes generadas, prioridad de ilustración y viñeta en todas las fases
node test/audio.test.js    # WebAudio simulado: eventos, gemidos presentes, silencio/volumen
```
