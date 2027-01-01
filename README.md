# ¡Que vienen! (Survive the Horde or Not)

**Elige tu propia aventura de supervivencia zombi** en cómic de horror, para web
(móvil en vertical y PC). Es el **día 0**: la radio se corta a mitad de frase,
algo —una fuga de laboratorio, una luz en el cielo o un libro que nadie debió
abrir— ha empezado a pudrir la ciudad. Nadie lo cree todavía. Tienes **siete días** —indicios, brote,
cerco militar, convivencia, fractura, preparación y cuenta atrás— y un
desenlace garantizado al amanecer del octavo.

**Estado: diseño 4.0 completo** (aprobado por Ithmn el 31 de diciembre de
2026; ampliado el 1 de enero de 2027 a 7 días, con tres personajes y
lugares nuevos, y cerrado ese mismo día con conocimiento como estado
propio, azar de rutas y finales que se pueden perder; ritmo recalibrado
el 1 de enero de 2027 tras el log de la semilla 14185841: ninguna ruta
cierra el día 3, la directa madura hacia el día 5-6 y la tardía al 6-7).
Diseño en [DISENO-4.0.md](DISENO-4.0.md); los diseños 1.0–3.0 quedan como
historia. El origen se elige en secreto en cada partida y no se enumera
aquí ni en la ayuda: se descubre jugando.

## Cómo jugar

Abre `index.html` servido por HTTP (GitHub Pages o `python3 -m http.server`).
En móvil se juega **en vertical, a una mano**: arriba, la **viñeta cómic de
horror** de la escena con **ilustraciones generadas** de personajes y lugares
(tinta gruesa, colores saturados, semitono, onomatopeyas y bocadillos;
peligro > NPC > descubrimiento > estancia); la **descripción del evento** se
abre en un **modal delante, con todo el foco**, al llegar a cada escena (y
queda una franja resumen para reabrirla); debajo, **3-5 decisiones**. En las
descripciones no salen mecánicas: los números viven en el registro. El **registro 📜** explica las mecánicas con números y el
**diario 📓** guarda solo lo que tu personaje sabe: señales, lo que busca, salidas conocidas y relaciones.

- **Protagonista**: una profesión y dos rasgos con efecto real en opciones,
  persuasión, percepción y combate. El repertorio es amplio (14 profesiones
  y 15 rasgos) y en la portada se ofrece una **muestra aleatoria** —4 y 6,
  como siempre— distinta en cada visita.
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
- **Combate de círculos simultáneos**: aparecen **varios círculos
  cerrándose a la vez**, cada uno en una acción (disparo, empujón, cuerpo a
  cuerpo, esquiva, huida…), saliendo con una diferencia pequeña entre ellos
  para tener que pulsar repetidamente y elegir a cuál atender. Cuanto más
  duro el enemigo, más círculos y más rápido se cierran. La puntuación es
  **gradual**: cuando un círculo entra en la zona verde ya suma, y cuanto
  más cerca del centro lo toques, más puntos (hasta +4); no hace falta ser
  ultra preciso. Dejar que se cierre sin tocarlo sube un poco la amenaza.
  No hace falta atenderlos todos: cada medidor
  tiene marca parcial y total, y al acabarse los círculos se resuelve la
  acción principal y, si da, una segunda combinada. En la portada hay un
  botón **«Probar el combate»** para practicar sin consecuencias.
- **Salidas que se descubren y se pueden perder**: nadie te cuenta de qué
  va esto; el conocimiento llega por señales, rumores y conversaciones, y
  lo no descubierto no aparece en opciones ni en el diario. Cada partida
  el azar hace una o dos vías más directas que las demás —alguien tarda en
  aparecer, un evento no ocurre, una pieza está rota—, así que conocer un
  camino no basta para repetirlo. Puedes perder una salida por no
  conseguir lo que pedía y aun así terminar de la manera que puedas: cada
  final tiene su cadena y sus matices. Tras el brote, llevar demasiado tiempo sin
  combatir también tiene precio: algo te huele. **Permadeath** con epílogo
  de decisiones y destino de los NPC. Guardado local v4.

- **PC**: clic o teclas 1-5. Ajustes de tamaño de texto (tres niveles),
  ventana de ritmo amplia, sonido y vibración en «?». La portada guarda la
  **galería de finales descubiertos** entre partidas.

## Arquitectura

- `js/engine.js` — motor narrativo genérico: estado, banderas, relojes,
  director de escenas-carta, chequeos sociales con números, presión, combate
  por medidores, guardado v4. No sabe nada del laboratorio.
- `js/content-lab.js`, `js/content-meteorito.js`, `js/content-grimorio.js` —
  los tres orígenes como **datos**: NPC, lugares, objetos, escenas y cartas
  del director, cada uno con su hilo y sus finales.
- `js/content-ampliacion.js` — ampliación a siete días: Vera, Mateo y Clara
  con variantes, barrio, subestación, cochera, residencia y mercado de
  trueque, comunes a los tres orígenes.
- `js/images.js` + `assets/img/*.webp` — 41 paneles cómic generados
  (personajes con personalidad, zombis, fondos identificables), recortados
  de láminas y comprimidos a WebP; embebidos para publicar por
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
node test/art.test.js      # imágenes generadas, prioridad de ilustración y viñeta en todas las fases
node test/audio.test.js    # WebAudio simulado: eventos, gemidos presentes, silencio/volumen
node test/style.test.js    # guía de estilo §17: frases completas, sin patrones robóticos en descripciones
node test/log.test.js      # log en crudo, traza persistida/migrada y trato con el oficial
node test/presentation.test.js # presentación definitiva: cartel/«Ahora» situados, noche, indicios, log resumido
```

## Feedback del 1 de enero de 2027 (tras pasarse meteorito/helicóptero)

- Arreglado «ahora no hay botón»: el resultado de la práctica/combate
  scrollea por dentro y sus botones quedan fijos al fondo visible.
- Opciones auditadas en los tres orígenes: máximo 5, sin duplicados de
  etiqueta ni de salida, y lo repetible beneficioso (sopa, descanso,
  observar, pedir/negociar) no se farmea el mismo día.
- Acompañante que aporta y se nota: vigila al registrar, respalda al
  negociar (+6), cubre en combate con su nombre, hace guardia de noche,
  opina en pasos clave y tiene un momento personal con su asunto pendiente.
  El diario cuenta en qué te está ayudando.
- Iconos en opciones de paso clave (🔋 🧰 ⛽ 🚁 🔑 🕯️…) y riesgo de
  encuentro con 🧟/🧟🧟/🧟🧟🧟 ligado a probabilidad real; la percepción
  (propia o del acompañante) da la estimación exacta, sin ella va con «?».
  Los encuentros se introducen con señales si se ven venir y sorpresa si no.
- Nombres aleatorios por partida sin duplicados y variantes «iguales pero
  diferentes»: la farmacéutica puede ser veterinaria, dentista o tendera
  de ultramarinos (local, imagen y líneas propias); la del bar, panadera o
  de cafetería; y variantes de oficio para el resto de roles clave.
- Profundidad extra: vínculo personal elegido al crear personaje,
  consecuencias retardadas que vuelven al día siguiente, reputación con
  vecinos/militares en el diario y rumores sin confirmar (alguno falso).

## Ampliación a siete días (1 de enero de 2027)

- La partida pasa de 5 a **7 días** (0–6) con desenlace al amanecer del
  día 7: el día 3 es de **convivencia** y el 5 de **preparación**, para
  que las subtramas respiren antes de la fractura y la cuenta atrás.
- Beats nuevos de convivencia y preparación en los tres orígenes, textos
  de lugar para los siete días y plazos recalculados.
- Tres personajes nuevos con variantes e historia: **Vera** (electricista
  / fontanera / operadora), **Mateo** (conductor / maquinista /
  gasolinera) y **Clara** (cuidadora / entrenadora / voluntaria), con
  lugares propios, mercado de trueque y clima por días.
- Las partidas guardadas de cinco días migran sin perderse y la galería
  de finales queda intacta.

## Tooltip, scroll de opciones y repaso editorial (1 de enero de 2027)

- El motivo de una opción bloqueada ya no va en rojo siempre visible:
  aparece como tooltip tras el icono de ayuda «?» de la opción, y se
  cierra tocando fuera, de nuevo o con Escape.
- Si hay más decisiones de las que caben, la lista scrollea dentro de su
  zona con indicador «▼ hay más opciones: desliza»; creación, diario,
  modal y combate también pueden scrollear por dentro en pantallas bajas.
- Repaso editorial completo de los tres orígenes, la ampliación, los
  finales comunes, diario, epílogos, motor e interfaz: amenaza que se
  insinúa antes de nombrarse, sin meta-lenguaje de sistema en la ficción,
  imágenes sin repetir entre días, voces propias por personaje y finales
  que respiran. Donde el texto ya funcionaba, no se ha tocado.

## Log en crudo y trato con el oficial (1 de enero de 2027)

- Al terminar cualquier partida, también muriendo, botón **«Copiar log
  de la partida»**: texto plano con build, semilla, origen real, plan de
  rutas, cada decisión con opciones ofrecidas (bloqueadas incluidas),
  conocimiento antes/después, objetos, NPC, combates, auditoría de
  finales y qué debería o no debería haber podido hacerse. Pensado para
  pegarlo en el chat y revisar qué chirría. Si el portapapeles falla,
  queda un cuadro seleccionable; el último log se puede volver a copiar
  desde la portada.
- El trato con el oficial ya explica por qué quiere cada prueba (el
  cuaderno de Elena incluido) y qué pierdes al entregarla. Saberlo a
  medias sin prueba no basta: hace falta comprenderlo del todo, traer
  la prueba o llevar un pase firmado.

## Versión definitiva v56 (1 de enero de 2027)

- Presentación de escena coherente: el cartel amarillo narra también
  los desvíos (beat, noche, encuentro) y el «Ahora» se regenera desde
  el lugar/día/fase reales, con el después del combate y encabezado
  situado. Noche sin retroceso de fase, indicios con nombre de
  variante y plantilla de objetos sin duplicar. Detalle en
  `DISENO-4.0.md` §22.
- Botón **«Copiar log resumido»** junto al crudo: una línea por
  decisión y combate, con auditoría de finales y anomalías, para
  pegarse entero en un mensaje.

## Limpieza de presentación v57 (1 de enero de 2027)

- Encabezado de escena sin duplicar el lugar cuando título y lugar
  coinciden, en cartel, franja resumen y modal.
- Consecuencia narrada en acciones con nombre propio: el diálogo con
  guion ya no se descarta como línea de sistema, avisar a Lucía nombra
  lo avisado y cambia su bocadillo, y la plantilla genérica desaparece.
- Escuchar la radio o mirar por la ventana al inicio narra la salida
  a la calle. El aviso «hay más opciones» solo aparece si la última
  opción queda de verdad fuera de la zona visible.
