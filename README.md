# ¡Que vienen! (Survive the Horde or Not)

Supervivencia zombi **por turnos y zonas** para web (móvil en vertical y PC):
es el **día 0** de la infección, tus vecinos aún hacen su vida —duermen en
casa, van a trabajar, abren la tienda— y en un punto al azar de la ciudad algo
ha empezado a morder. Tú despiertas en otro punto al azar. Cada acción tuya
avanza el reloj cinco minutos y el mundo se mueve contigo.

**Estado: versión jugable del diseño 3.0** (aprobado el 31 de diciembre de
2026; sustituye al cenital en tiempo real de la 2.0, cuyo código y guardado se
retiran). Diseño completo en [DISENO-3.0.md](DISENO-3.0.md); DISENO-1.0.md y
DISENO-2.0.md quedan como historia.

## Cómo jugar

Abre `index.html` servido por HTTP (GitHub Pages o `python3 -m http.server`).
En móvil se juega **en vertical, a una mano**: la parte principal, arriba,
es el **plano completo del escenario** —la planta del edificio con sus
habitaciones y la calle— dibujado en novela gráfica cenital, con tres tonos
de visibilidad: tu zona en claro, las adyacentes a medias según la puerta
esté abierta, cerrada o barricada (o haya ventana), y el resto a oscuras;
lo que ya has pisado se recuerda atenuado, sin gente en directo. **Te
mueves tocando la habitación o salida destino en el propio plano** (contorno
dorado pulsante), no con una lista de salidas, y tu personaje **se desplaza
caminando** hasta allí (los vecinos y zombis que cambian de zona también se
mueven a la vista); abajo quedan los botones de
registrar, hablar, barricar, descansar y mochila, con efecto visual al
pulsarlos. Al entrar en una sala, su descripción sale **en grande** —muebles,
salidas con su coste, quién hay y qué intuyes de al lado—: **tócala para
dejarla en una línea y tócala otra vez para reabrirla**. El **registro**
inferior se amplía igual y cuenta las mecánicas con números (⚙): persuasión
y su umbral, miedo que sube o baja y cuánto, ruido que atrae zombis,
barricadas que pierden resistencia, vecinos que huyen o pelean y por qué.
En las zonas adyacentes en penumbra distingues a **algunos, a todos o a
ninguno** de los actores según la conexión, tu **percepción** 👁️, la luz, tu
miedo y el ruido de cada uno; si solo los oyes, un «?» sin revelar cuántos
son. Registra
muebles (loot escaso, icono por categoría y texto que desvela el objeto),
habla con la gente —avísales, pídeles comida, que te sigan—, barrica puertas
con tablones y clavos, descansa antes de caer rendido y busca una salida:
helipuerto del hospital, puerto fluvial, estación o globo del campo de
fiestas.

Si un zombi entra en tu zona, combate por ritmo: pulsa el botón que se pide
—atacar, esquivar o empujar— cuando el anillo toque el círculo. Fallar sube
el miedo, que estrecha la ventana y acelera el anillo; huir a una zona
adyacente lo baja. Los edificios son de tipos que se repiten con el mismo
plano y muebles (12 casas, 8 tiendas, 6 oficinas y especiales: farmacia,
comisaría, taller, bar, colegio, hospital), así que aprendes la ciudad entre
partidas. La partida se guarda sola; si mueres, otro superviviente hereda la
misma ciudad y tu cadáver saqueable.

- **PC**: clic en la habitación destino del plano, o teclas 1-9, I mochila,
  M mapa, N sonido, espacio en combate.

**Fase siguiente, dicho claramente:** la huida final completa (reparar el
transporte con su pieza y convencer al especialista). Los escapes ya son
lugares concretos localizables en el mapa y la pieza se puede recoger.

## Qué hay en esta versión

Ciudad por semilla de 7×6 manzanas y ~250-320 zonas-áreas en grafo, validada
por BFS (todas alcanzables); 56 NPC con casa, trabajo, rutina día/noche,
carácter y confianza, que huyen, se encierran o pelean y se convierten en
horas si los muerden; infección que arranca en un foco aleatorio el día 0 y se
propaga zona a zona; zombis que oyen el ruido (martillar, disparar, huir,
colarse por ventanas) y rompen barricadas a golpes audibles; combate por
ritmo con marcador de miedo; cansancio como única necesidad, con comida y
bebida recuperando un poco; ítems pocos y todos con mecánica; arte de novela
gráfica pintada en canvas: plano cenital con blur y penumbra en zonas
vecinas y recordadas, reflejos de
suelo mojado y cristal, iluminación radial de ventana y linterna, partículas
de polvo/lluvia/impacto y sombras suaves direccionales; sonido WebAudio casi
todo procedural con **gemidos de zombi grabados** libres (CC0/dominio
público, `assets/audio/`, créditos en [CREDITOS.md](CREDITOS.md)).

## Tests

```bash
node --check js/logic.js && node --check js/audio.js && node --check js/plan.js && node --check js/game.js
node test/logic.test.js   # plantillas, BFS todas las zonas, día 0, costes, barricadas, rutinas, infección, interacciones, combate/miedo, ítems, guardado v3, permadeath, descripción detallada, actores en penumbra según percepción, log con mecánicas
node test/audio.test.js   # WebAudio simulado: eventos, gemidos presentes, silencio/volumen
node test/plan.test.js    # toque en el centro de cada zona adyacente dibujada: mueve y cuesta turno (varias semillas/posiciones/tamaños); tonos de visibilidad; toggle texto/log; interpolación del desplazamiento
```
