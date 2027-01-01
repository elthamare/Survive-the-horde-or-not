# «¡Que vienen!» — Diseño 4.0 (elige tu propia aventura)

Aprobado en dirección por Ithmn el 31 de diciembre de 2026 («Me encaja.
Cambia el estilo gráfico a zombies/horror tipo comic»), tras no convencerle
el 3.0 de plano por zonas. Este documento es **solo diseño**: no se programa
nada todavía y el juego 3.0 publicado queda intacto hasta que Ithmn dé el
«adelante» a construir. DISENO-1.0.md, DISENO-2.0.md y DISENO-3.0.md quedan
como historia.

## 1. Visión y pilares

«¡Que vienen!» 4.0 es un **elige tu propia aventura de supervivencia zombi
enfocado al texto**: entras en un lugar, lees qué hay, decides qué hacer y
asumes las consecuencias. La ilustración apoya lo que dice el texto, no lo
sustituye. Una partida dura **7 días** dentro de una ciudad que se viene
abajo, con un origen de la infección secreto y un desenlace garantizado:
huir, escapar en helicóptero o encontrar la cura.

Pilares, en orden de prioridad cuando choquen:

1. **El texto manda.** Al entrar en una zona, lo importante es la
   descripción, lo que hay y las acciones posibles. Todo lo demás —mapa,
   log, números— es apoyo.
2. **Una historia, no una simulación.** Un director narrativo crea una
   línea argumental al inicio según el origen y la hace avanzar escena a
   escena hasta el desenlace. No se simula la vida de 56 vecinos; se
   recuerda lo que importa.
3. **Siempre hay un fin alcanzable.** Nunca puede ocurrir que falten los
   personajes, objetos o eventos necesarios para algún desenlace. Si una
   vía se cierra, otra se abre, más cara o más peligrosa.
4. **Las acciones tienen consecuencias y el mundo empuja.** No se puede
   dar vueltas por las mismas zonas ni inspeccionarlo todo: el ruido, los
   dueños, la infección y el cerco militar obligan a seguir moviéndose.
5. **La gente se comporta como gente.** Nadie deja que un desconocido entre
   en su casa a registrar los cajones. Los NPC ignoran, niegan, se
   esconden, se agrupan o protegen a los suyos según avance la infección.
6. **Horror de cómic.** Tinta, tramado y viñetas; nada de vector limpio ni
   pelotitas. El miedo se dibuja y se escribe, no se calcula en silencio:
   el log explica las mecánicas.

Tono: realista y tenso, con humor negro ocasional en boca de los NPC, sin
parodia. Lo sobrenatural solo existe en las partidas del grimorio.

## 2. Pantalla e interfaz

Interfaz móvil vertical, a una mano, sin desplazamiento de página. De arriba
abajo:

1. **Barra de estado compacta**: día (Día 0–7), fase del día
   (mañana / mediodía / tarde / anochecer / noche), acciones que quedan
   hoy como marcas de tinta, salud/heridas, miedo y acompañante si lo hay.
   La hora exacta solo aparece si llevas reloj o la ves en escena.
2. **Viñeta de escena**: la ilustración cómic de lo que está pasando
   (ver §3). Ocupa el tercio superior, aproximadamente. En combate se
   convierte en el escenario de los pulsadores de ritmo (§10).
3. **Texto de la escena**: descripción al entrar (80–150 palabras en
   lugares importantes) y respuestas más cortas tras cada acción. La
   narración no lleva números; los números viven en el log.
4. **Opciones**: 3–5 acciones claras, redactadas como decisiones, no como
   comandos («Llamar a la puerta y pedir ayuda», no «Hablar»). Cada opción
   puede indicar su coste en acciones del día si es mayor de uno. Las
   opciones imposibles no se muestran como botones muertos: lo no
   descubierto se oculta y lo conocido pero incompleto se muestra
   bloqueado, con el motivo tras un icono de ayuda «?» (§19 y §20). Si
   hay más opciones de las que caben, la lista scrollea por dentro con
   indicador de que sigue (§20).
5. **Log plegable**: resumen de una línea; al tocarlo se despliega con el
   historial y las mecánicas explicadas (§11). Al tocarlo otra vez se
   pliega y se recupera la pantalla completa.

Reglas de lectura:

- Al cambiar de escena, el texto nuevo aparece completo y legible; nada de
  texto diminuto ni truncado con «…» en la narración principal.
- Las opciones nunca empujan el texto fuera de pantalla: si el texto es
  largo, se desplaza dentro de su recuadro.
- Botones con respuesta visual inmediata al pulsar (tinta que se hunde,
  borde que se marca), como ya se pidió en el 3.0.
- Accesibilidad: contraste alto entre tinta y papel, tamaño de texto
  ajustable, respeto a `prefers-reduced-motion` en animaciones y
  onomatopeyas, y combate con ventana de ritmo ampliable en ajustes sin
  penalización narrativa.

## 3. Dirección de arte: cómic de zombis/horror

Estilo gráfico cerrado por Ithmn: **zombies/horror tipo cómic**. Referencia
de espíritu: cómic de terror en blanco y negro con color sucio, no novela
gráfica pintada ni vector limpio.

### Lenguaje visual

- **Tinta negra marcada**: contornos gruesos e irregulares, como trazados a
  plumilla; sombras por **tramado** (rayado cruzado, puntos de semitono),
  no por degradados suaves.
- **Paleta limitada y sucia**: papel amarillento de fondo, negros rotos,
  grises verdosos, verde enfermizo para lo infectado y **rojo sangre** como
  único color que grita. Acentos puntuales según origen: azul eléctrico
  (laboratorio), violeta de meteorito, dorado apagado de grimorio.
- **Viñetas con bordes irregulares**: el marco de la escena no es un
  rectángulo perfecto; se tuerce, se rompe o se tiñe según el peligro.
  En escenas de pánico, la viñeta se estrecha; en escenas seguras, respira.
- **Onomatopeyas dibujadas**: ¡CRAC!, ¡TOC TOC!, ¡GRRR!, ¡PUM! integradas en
  la viñeta, con tipografía de cómic. Nunca como texto de interfaz.
- **Bocadillos** para las frases cortas de NPC en la viñeta; el diálogo
  largo va en el texto de la escena. Bocadillo tembloroso = miedo; borde
  dentado = grito; bocadillo negro con letra blanca = infectado hablando
  cuando aún puede.
- **Tipografía**: titulares y onomatopeyas con letra de cómic; el texto
  narrativo en una serif legible sobre papel, como caja de narración
  clásica. Nada de fuentes de interfaz genéricas en la escena.
- **Luz por fase del día**: mañana pálida, mediodía duro, tarde ocre,
  anochecer rojo sucio, noche casi monocroma con un foco (linterna, farola,
  ventana). La noche no es «lo mismo pero oscuro»: es otro dibujo.

### Composición por capas

Cada viñeta se compone por capas para no necesitar una imagen única por
combinación:

1. **Fondo de lugar**: cocina, despensa, mostrador de farmacia, calle,
   tejado, bosque… Cada lugar tiene su fondo base y variantes de estado
   (intacto / saqueado / barricado / quemado / infectado).
2. **Personajes en primer plano**: protagonista de espaldas o de perfil,
   NPC y zombis con poses según estado (normal, asustado, herido,
   infectado, zombi). Siluetas reconocibles: cada NPC importante tiene
   rasgos fijos —gorra, gafas, bufanda— para reconocerlo al reaparecer.
3. **Luz y atmósfera**: velo de color por fase, tramado de sombra, lluvia,
   humo, polvo, brillos del origen.
4. **Efectos de cómic**: líneas de velocidad, onomatopeyas, bocadillos,
   salpicaduras, marco irregular.

### Qué se dibuja: prioridad de la ilustración

La ilustración apoya el contenido del texto, con esta prioridad:

1. **Peligro inmediato**: primer plano del zombi o de la amenaza.
2. **Conversación importante**: los NPC implicados, con bocadillo si hay
   frase clave.
3. **Descubrimiento**: el objeto, la pista o el lugar secreto encontrado.
4. **La estancia sola**: cocina vacía, despensa, mostrador de la farmacia,
   calle desierta. El silencio también se dibuja.

Prohibido: vectores limpios, formas geométricas como personajes, pelotitas,
iconos genéricos flotando sobre la escena y cualquier cosa que parezca
infografía. Si un elemento no puede dibujarse con dignidad de cómic, se
cuenta en el texto y no se dibuja.

## 4. Estructura por actos y días

Una partida son **7 días** de juego (día 0 a día 6) y un desenlace forzado
al amanecer del octavo, el día 7, si el jugador no ha cerrado antes su
final. Cada día es un acto con su función narrativa; el director (§7)
rellena los actos con escenas según el origen, las banderas y la
aleatoriedad. La ampliación del 1 de enero de 2027 añadió dos días porque
con cinco todo sucedía demasiado rápido y las subtramas se perdían: ahora
hay un día para convivir antes de que todo se rompa y otro para preparar
el final antes de la cuenta atrás.

| Día | Acto | Qué pasa |
|---|---|---|
| 0 | **Indicios** | La vida normal con grietas. Señales del origen según su tipo (§5). Nadie cree nada todavía. Se conocen NPC en su vida normal. |
| 1 | **Brote** | Primeros ataques visibles. Pánico, rumores contradictorios, primeras huidas. La ciudad aún finge que es un incidente. |
| 2 | **Cerco** | El ejército rodea la ciudad y no deja salir. Grupos de vecinos, refugios, saqueos. Las vías de final empiezan a concretarse. |
| 3 | **Convivencia** | Los refugios aprenden a repartir comida, guardias y silencios. Cenas, encargos con dilema, reencuentros y decisiones que volverán. Las subtramas respiran y la gente importa antes de perderse. |
| 4 | **Fractura** | Facciones, escasez, familiares infectados protegidos en secreto. Crisis del personaje clave y origen descubierto del todo. |
| 5 | **Preparación** | Trueque con escasez, vecinos contra militares, revisión del plan y despedidas que nadie nombra como tales. Cada grupo afila su salida. |
| 6 | **Cuenta atrás** | La horda, el ejército o el ritual fuerzan la decisión. Últimos preparativos del final elegido o impuesto. |
| 7 (amanecer) | **Desenlace** | Huida, helicóptero, cura, muerte o final amargo. Resumen de la historia. |

La fase del día también narra: la mañana es para moverse y negociar; el
mediodía, para lugares concurridos; la tarde, para preparar; el anochecer,
para decidir dónde dormir; la noche, para el peligro, los ruidos y lo que
se mueve fuera. Dormir mal o no dormir cuesta acciones y miedo al día
siguiente.

## 5. Orígenes e indicios del día 0

Al empezar, el juego elige en secreto uno de tres orígenes. El jugador lo
descubre por indicios durante todo el día 0 y lo confirma, si quiere,
investigando en días posteriores. El origen cambia los indicios, algunos
NPC clave, el acento de color y qué final de cura es posible.

### Laboratorio

- Indicios día 0: furgonetas sin rotular, un comunicado de radio que se
  corta, vecinos que hablan de «un escape en la planta», militares
  discretos cerca del polígono, un técnico que no volvió a casa.
- Verdad: un patógeno experimental escapó; hay datos, una muestra y gente
  que quiere taparlo. La cura es científica: muestra + laboratorio +
  alguien que sepa.
- NPC semilla: técnica de laboratorio, guardia de seguridad, periodista.

### Meteorito

- Indicios día 0: destellos en el cielo la noche anterior, un cráter
  acordonado en el bosque, brillos extraños entre los árboles, animales
  que huyen en silencio, radio con interferencias.
- Verdad: el fragmento emite algo que reanima y atrae; los zombis se
  orientan hacia él. La «cura» es destruir, aislar o alejar el fragmento.
- NPC semilla: astrónoma aficionada, guarda forestal, cazador que tocó el
  fragmento.

### Grimorio maldito

- Indicios día 0: una casa con las persianas cerradas y olor a incienso,
  campanas que suenan sin viento, un vecino que recita algo dormido,
  brillos extraños en la lejanía del bosque, cuervos quietos mirando.
- Verdad: alguien leyó el hechizo equivocado; los muertos obedecen una
  llamada. La «cura» es el contrahechizo: grimorio + lugar + precio.
  Único origen con sobrenatural explícito.
- NPC semilla: bibliotecaria, el que leyó el hechizo, cura que no cree en
  nada hasta que lo ve.

Regla de indicios: durante **todo el día 0** cada escena importante deja al
menos una señal del origen —locución de radio o TV, comentario de vecino,
militares por la calle, meteoritos visibles, brillos en el bosque— aunque
el jugador no la persiga. Ignorarlas es una decisión válida; el juego las
recuerda en el log («Tercera vez que oyes hablar de las furgonetas»).

## 6. Finales y garantía de desenlace

Tres familias de final, con variantes según cómo se llegue:

1. **Huir de la ciudad**: la ciudad está rodeada por el ejército, que no
   deja salir a nadie. Hay que encontrar un punto débil del cerco —un
   túnel, un convoy, un soborno, una distracción— y cruzarlo. Final de
   sigilo, negociación o sacrificio.
2. **Huir en helicóptero**: hay un helicóptero (hospital, base improvisada,
   tejado) que necesita combustible, una pieza o un piloto convencido.
   Final de preparación y defensa mientras despega.
3. **Encontrar la cura**: según el origen, sintetizar el antídoto, destruir
   el fragmento o leer el contrahechizo. Final de investigación; puede
   salvar la ciudad o solo a una persona.

### Garantía de desenlace

- Cada partida nace con **dos vías de final viables** según el origen y la
  semilla; la tercera puede abrirse o cerrarse por los actos del jugador.
- Ninguna vía depende de un único personaje, objeto o evento irrepetible.
  Si el piloto muere, hay otro que puede volar si le debes un favor; si la
  muestra se pierde, queda el cuaderno de notas; si el túnel se derrumba,
  el convoy sale mañana. La vía alternativa es **más cara o más
  peligrosa**, nunca imposible.
- El director vigila el reloj: si el jugador se entretiene, el cerco se
  cierra, la horda llega o el ritual culmina, y el acto final se impone
  con lo que el jugador tenga. Morir también es un desenlace, con su
  resumen; quedarse sin fin, no.
- El final se narra con las banderas acumuladas: quién te acompaña, quién
  quedó atrás, qué prometiste y qué rompiste. Dos jugadores con el mismo
  final no leen el mismo epílogo.

## 7. Director narrativo y banderas

El juego crea una **línea narrativa al inicio**, en función del origen, y va
creando escenarios que siguen uno de dos esquemas:

- **«Ocurre algo → por lo tanto ocurre otra cosa»**: consecuencia. Avisaste
  a la farmacéutica el día 0; por lo tanto, el día 2 su farmacia es un
  refugio y te abre la puerta trasera.
- **«Ocurre algo → pero ocurre algo que lo contrapone»**: complicación.
  Conseguiste el combustible; pero el dueño del helicóptero ha desaparecido
  y su hija no se fía de ti.

El director no es un árbol de ramas escritas a mano. Es un sistema de
**escenas-carta** con requisitos y efectos, elegido según el estado:

- **Banderas de estado**: hechos recordados (`avisaste_farmaceutica`,
  `deuda_con_piloto`, `muestra_en_mochila`, `ruido_en_barrio_alto`,
  `hermano_infectado_oculto`…). Cada escena lee banderas y escribe
  banderas.
- **Relojes**: infección, cerco, horda, ritual, confianza de facciones.
  Avanzan con las acciones y fuerzan escenas cuando se llenan.
- **Hilos**: cada NPC importante y cada vía de final tienen un hilo con
  fases (presentación → complicación → crisis → resolución). El director
  garantiza que los hilos de las dos vías viables avanzan aunque el
  jugador no los persiga activamente: alguien viene a buscarte, una
  locución lo menciona, un rumor te llega.
- **Aleatoriedad con memoria**: los encuentros son aleatorios dentro de lo
  que las banderas permiten. La misma semilla con decisiones distintas da
  historias distintas; la misma decisión en contextos distintos no repite
  el mismo texto.

Regla de oro del director: **ninguna escena existe solo para rellenar**.
Cada escena avanza un hilo, gasta un recurso, crea una deuda, sube un
reloj o cambia una relación. Si no hace nada de eso, no entra.

## 8. Sistema de acciones y tiempo

- Cada día ofrece **12–16 acciones útiles** (valor inicial a afinar en
  pruebas: 14). Moverse entre lugares, registrar, hablar en serio,
  negociar, barricar o descansar consumen acciones; mirar, leer el log o
  revisar la mochila, no.
- Las acciones largas cuestan más: cruzar la ciudad (2), registrar a fondo
  (2), barricar bien (2), dormir (cierra el día). El coste se anuncia en
  la opción antes de elegirla.
- **Fases del día**: mañana, mediodía, tarde, anochecer y noche. La fase
  se deduce de las acciones gastadas y siempre se muestra. La **hora
  exacta** solo se sabe con reloj (objeto) o al verla en escena (un reloj
  de pared, una locución). Sin reloj, planificas por fases, como en la
  vida real cuando se va la luz.
- Al agotarse las acciones, cae la noche: hay que haber decidido dónde
  dormir o asumir las consecuencias de seguir despierto (miedo, errores,
  encuentros). Dormir en lugar seguro recupera; dormir a la intemperie,
  no tanto.
- Las acciones son las equivalentes a las del 3.0 —moverse, registrar,
  hablar, pedir, barricar, cerrar, descansar, usar objetos— pero expresadas
  como decisiones narrativas con contexto, no como botones genéricos.

### Mapa

No hay movimiento habitación a habitación salvo que una escena lo pida
(escapar de una casa, registrar un piso con el dueño fuera). El mundo es un
conjunto de **lugares conectados por decisiones de texto**: tu casa, la
calle, la farmacia, el bar, la comisaría, el colegio, el hospital, el
bosque, el cerco… Un **pequeño mapa de memoria** —dibujado a tinta, como
garabateado por el protagonista— permite orientarse y ver qué lugares
conoces, cuáles están marcados como peligrosos y dónde dejaste a alguien.
El mapa informa; no se juega sobre él.

## 9. Presión anti-bucle y propiedad social

### Presión: el motor obliga a moverse

Las acciones tienen consecuencias que fuerzan a no recorrer las mismas
zonas dando vueltas ni a inspeccionarlo todo:

- **Ruido**: registrar, forzar y pelear hacen ruido que queda en el lugar
  y atrae zombis y miradas en escenas posteriores.
- **Agotamiento**: lo útil de un lugar se acaba. La segunda visita rinde
  menos; la tercera, casi nada, y el texto lo dice sin rodeos.
- **Olor y rastro**: quedarte mucho en un sitio te marca; la horda deriva
  hacia donde huele a gente.
- **Memoria social**: los dueños y vecinos recuerdan si ayudaste, robaste
  o forzaste. Volver a un barrio donde te conocen mal es una decisión,
  no un trámite.
- **Infección y relojes**: cada acción hace avanzar la infección, el cerco
  y los hilos. Los eventos caducan: el convoy sale a su hora estés o no.
- **Noche**: el día se acaba. No hay farmeo nocturno seguro.

Registrar sigue mereciendo la pena —ahí están la comida, las medicinas, el
reloj, las balas—, pero cada registro es una apuesta: tiempo, ruido y
riesgo a cambio de recursos escasos. Todos los objetos tienen mecánica;
nada decorativo en la mochila.

### Propiedad social realista

- **Con el dueño dentro no se entra a buscar.** Puede no dejarte entrar,
  enfadarse o incluso atacar si entras en su casa. La escena ofrece
  opciones sociales antes que físicas: llamar a la puerta, hablar, pedir
  refugio o ayuda, negociar un intercambio, contarle la verdad o mentir.
- Si te deja entrar porque llamaste, **tampoco le parecerá bien que
  busques en sus cosas**: registrar delante de él rompe la confianza, te
  echa o te marca en el barrio. Pedir algo concreto puede funcionar;
  saquear, no.
- Colarse o forzar es posible y a veces necesario, con consecuencias:
  ruido, alarma, dueño que vuelve, reputación. El juego no lo prohíbe;
  lo cobra.
- La confianza es una bandera con memoria por persona y por barrio:
  ayudaste, cumpliste, robaste, mentiste, volviste. Las opciones sociales
  muestran su precio en el log después, no antes: primero decides como
  persona, luego ves los números si quieres.

## 10. NPC, arcos y protagonista

### NPC con realismo narrativo

Los NPC no siguen un ciclo de vida simulado; los presenta el hilo
narrativo. Cada NPC importante tiene:

- **Personalidad y rasgos visibles** (para reconocerlo en la viñeta),
  familia o vínculo, un miedo concreto y un secreto.
- **Arco propio en fases**: presentación en su vida normal (día 0),
  complicación, crisis y resolución, que puede cruzarse con tus finales.
- **Memoria de encuentros**: el juego recuerda que te encontraste con
  alguien y, si la narrativa lo ofrece, vuelve a encontrarlo más adelante
  siguiendo su propia historia: la farmacéutica que avisaste lidera un
  refugio; el vecino que ignoraste protege a su mujer infectada; el
  técnico que ayudaste aparece convertido, con su gorra inconfundible.

Comportamiento según la fase de la infección:

| Fase | Conducta típica |
|---|---|
| Día 0 | Ignorarla, bromear, culpar a la radio. |
| Brote | Negación, compras de pánico, llamar a familiares. |
| Cerco | Esconderse, agruparse para defenderse, refugios con normas. |
| Fractura | Proteger a familiares infectados en secreto, facciones, desconfianza. |
| Cuenta atrás | Huir, sacrificarse, volverse peligroso o rendirse. |

Puede acompañarte **una persona** de forma estable; otros NPC ayudan en
escenas concretas. El acompañante tiene opinión: puede negarse a una
decisión, aportar una opción que tú no tienes o irse si rompes tu palabra.
Su muerte o infección es un hilo, no un número que baja.

### Protagonista

Al empezar eliges **una profesión y dos rasgos**. Ejemplos: enfermera,
repartidor, profesora, mecánico, bibliotecaria; rasgos como buena
negociadora, manos firmes, conoce el barrio, mala corriendo, oído fino,
estómago débil. Afectan a:

- opciones disponibles (la enfermera puede estabilizar; el mecánico,
  diagnosticar el helicóptero);
- percepción (qué indicios y detalles ves antes);
- persuasión y confianza inicial;
- combate (qué pulsadores rinden más, cuánto miedo aguantas).

Sin ficha complicada: profesión + dos rasgos + lo que lleves encima + lo
que hayas hecho. Eso eres.

## 11. Combate por ritmo con medidores

Las escenas de combate mantienen la idea y las mecánicas de juego de ritmo,
pero las opciones **no salen en botones**: salen en la interfaz como
**pulsadores de ritmo**, uno por acción posible en ese momento: disparo,
empujón, cuerpo a cuerpo, huida, esquiva, usar objeto… Solo aparecen los
que tienen sentido (sin pistola no hay disparo; sin salida no hay huida,
o la hay a un precio).

### Cómo se juega

1. La viñeta muestra la amenaza en primer plano. Cada pulsador tiene su
   **medidor** visible, con marcas de éxito parcial y éxito total.
2. Llegan **eventos de ritmo** (pulsos): un anillo que se cierra, un golpe
   en la puerta, el zombi que se abalanza. En cada pulso puedes pulsar
   **un** pulsador en el momento adecuado, o no pulsar ninguno.
   **No es necesario pulsarlos todos**: elegir dónde gastar tus aciertos
   es la decisión.
3. Acertar en la ventana buena llena el medidor de esa acción; acertar
   perfecto llena más; fallar o pulsar a destiempo sube el **miedo** y da
   ventaja al enemigo (su propio medidor de amenaza).
4. Pasado un número determinado de eventos de ritmo —**6 a 12**, según la
   dificultad del enemigo—, se revisan los niveles y el juego indica la
   acción realizada por el jugador y su resultado.

### Resolución

- La acción con el medidor más alto por encima de su umbral es la acción
  principal. Una segunda acción que supere su umbral parcial puede
  combinarse: empujón total + huida parcial = lo apartas y escapas, pero
  pierdes la mochila; disparo parcial + esquiva total = fallas el tiro,
  no te toca, y el ruido atrae a otros.
- Si ningún medidor supera su umbral, manda el medidor de amenaza del
  enemigo: herida, agarre, caída, objeto perdido. **Fallar no mata al
  instante**: mata la acumulación de heridas, miedo y malas decisiones.
- Los umbrales y el llenado dependen de reglas claras pero complejas:
  niveles de cada acción, objeto usado (arma, munición, herramienta),
  características del personaje (profesión, rasgos), distancia, luz,
  miedo acumulado, heridas y número de enemigos. Todo se explica en el
  log con números (§12).

### Ejemplo numérico

Zombi en la despensa, dificultad media: **8 pulsos**. Llevas una sartén
(cuerpo a cuerpo +2 por pulso acertado), rasgo «manos firmes» (ventana
buena más ancha), miedo 30 (ventana ligeramente más estrecha). Medidores:
Empujón umbral parcial 4 / total 7; Sartén 5/9; Huida 4/8. Amenaza del
zombi: umbral 6.

| Pulso | Tu elección | Resultado | Empujón | Sartén | Huida | Amenaza |
|---|---|---|---|---|---|---|
| 1 | Empujón | acierto | 2 | 0 | 0 | 0 |
| 2 | Empujón | perfecto | 5 | 0 | 0 | 0 |
| 3 | — | dejas pasar | 5 | 0 | 0 | 1 |
| 4 | Sartén | acierto | 5 | 3 | 0 | 1 |
| 5 | Sartén | fallo | 5 | 3 | 0 | 3 |
| 6 | Huida | acierto | 5 | 3 | 2 | 3 |
| 7 | Empujón | acierto | 7 | 3 | 2 | 3 |
| 8 | Huida | perfecto | 7 | 3 | 5 | 3 |

Resolución: Empujón llega a total (7/7) y Huida supera el parcial (5 ≥ 4).
Acción realizada: **lo empujas contra las estanterías y sales por la puerta
trasera**, pero la mochila queda dentro. Miedo +5 por el fallo y el agarre
evitado; ruido +2 por las latas caídas, que el barrio oirá esta noche. El
log lo cuenta con estos números.

## 12. Log de mecánicas

El log inferior, plegable y ampliable, añade **todos los detalles** y
muestra las mecánicas con números y causas. La narración principal no lleva
números; el log es el cuaderno de bitácora de quien quiere entender el
sistema:

- Persuasión: «Persuasión fallida: confianza 35 + rasgo negociadora 10 =
  45 < umbral 60. Le faltó creerte lo del cerco.»
- Combate: medidores, umbrales, diferencias y miedo resultante, como en
  el ejemplo de §11.
- Miedo: «Miedo +12 por ver a Marta convertida; ventana de ritmo −10 %
  hasta descansar.»
- Presión: «Ruido en la farmacia: 3. La horda derivará hacia el barrio
  esta noche.» «Tercera visita: ya no queda casi nada útil.»
- Relojes e hilos: «El cerco se cierra: quedan 2 días.» «Hilo de Lucía:
  ahora protege a alguien en el piso de arriba.»
- Indicios: «Indicio del origen registrado (furgonetas sin rotular).»

Tipos de entrada distinguidos por color y borde: narrativa, mecánica,
peligro e información. El log nunca bloquea el juego: se consulta cuando
se quiere y se pliega con un toque.

## 13. Muerte, guardado y rejugabilidad

- **Permadeath**: si mueres, la partida termina con un resumen de tu
  historia —días sobrevividos, a quién ayudaste, qué final rozaste, cómo
  moriste— narrado como última página del cómic. Nada de cargar antes del
  combate para repetir hasta acertar.
- Guardado automático al cerrar cada escena, para jugar a ratos en el
  móvil. Una partida en curso por vez; empezarla de nuevo la sustituye,
  avisando antes.
- Nueva partida = otra ciudad (semilla nueva), otro origen posible, otro
  reparto de NPC y otra línea narrativa. La rejugabilidad viene de las
  banderas y los hilos, no de memorizar un mapa.

## 14. Escena de ejemplo completa

Contexto: día 1, tarde. Origen secreto: laboratorio. Eres repartidora con
rasgos «conoce el barrio» y «oído fino». Ayer oíste lo de las furgonetas y
avisaste a Lucía, la farmacéutica. Te quedan 5 acciones hoy. Necesitas
antibióticos para tu acompañante, herido en casa.

### Viñeta

Prioridad 2 (conversación importante) con amenaza latente: mostrador de la
farmacia en tinta y tramado, Lucía tras el cristal con la persiana a medio
bajar, bocadillo tembloroso: «¿Eres tú? No te acerques a la puerta de
atrás». Al fondo, entre estanterías, una silueta con gorra —su marido—
demasiado quieta. Acento azul eléctrico en el rótulo de neón parpadeante.
Onomatopeya pequeña junto a la persiana: *¡CLANC!* con cada golpe de
viento. Tarde ocre; la mitad derecha de la viñeta, en sombra tramada.

### Texto de la escena

> La farmacia huele a alcohol y a cerrado. Lucía ha bajado la persiana
> hasta la cintura y habla a través del hueco, con la bata abrochada hasta
> arriba y las manos escondidas. Ayer se rio de ti por lo de las
> furgonetas; hoy no se ríe.
>
> «Mi marido volvió anoche de la planta con fiebre. Está durmiendo atrás.
> No entres, por favor. Y no hagas ruido.»
>
> Detrás de ella, entre las estanterías, algo se mueve con la lentitud de
> quien no quiere ser oído. O de quien ya no sabe oír. En el mostrador,
> a su alcance, hay una caja de antibióticos. En la calle, a lo lejos,
> suena una sirena que se corta a mitad.

### Opciones

1. **Pedirle los antibióticos y contarle la verdad** (1 acción).
   Persuasión con la confianza de ayer.
2. **Ofrecerle un intercambio**: tu comida y tu linterna por medicinas y
   un sitio donde dormir esta noche (1 acción).
3. **Preguntarle por su marido** (1 acción). Puede abrir su hilo… o
   cerrarte la puerta.
4. **Colarte por la puerta trasera** mientras habla (2 acciones). Ruido,
   riesgo y, si te ve, se acabó Lucía.
5. **Irte y buscar en otro sitio** (1 acción). El reloj del cerco no
   espera y tu acompañante tampoco.

### Consecuencias según la elección

- **1, éxito**: te da los antibióticos y, bajando la voz, el nombre de la
  técnica que no volvió a casa. Banderas: `lucia_confia`, hilo de la cura
  avanza. Log: «Persuasión: confianza 55 (avisaste ayer +20) + conoce el
  barrio 10 = 65 ≥ umbral 60. Éxito por 5.»
- **1, fallo**: «No puedo. Si se despierta…» Te pide que te vayas.
  Banderas: `lucia_asustada`; mañana su hilo entra en crisis y la farmacia
  puede ser refugio o trampa. Log con la diferencia exacta que faltó.
- **2**: acepta la comida, no la linterna («la necesitarás»). Dormís en el
  almacén si volvéis antes del anochecer; pero de noche se oye algo tras
  la puerta de atrás. Escena nocturna garantizada: proteger, huir o
  mirar. Humor negro de Lucía al cenar: «Menú degustación del fin del
  mundo».
- **3**: se echa a llorar y confiesa que su marido no duerme: está atado a
  una silla y muerde el aire. Puedes ayudarla a decidir qué hacer con él
  —hilo completo de «proteger a un familiar infectado»— o marcharte. Si la
  ayudas, Lucía se convierte en aliada mayor; si la dejas, reaparecerá el
  día 3, y no de buena manera.
- **4**: entras, coges medicinas y algo más, pero el marido se suelta con
  el ruido: combate por ritmo en la despensa (§11) o huida con la alarma
  sonando. Lucía te marca: `robaste_farmacia`. El barrio lo sabrá.
- **5**: gastas la tarde en la tienda de la esquina, saqueada. Vuelves con
  las manos vacías y una locución nueva: el ejército cierra el puente al
  amanecer. Reloj del cerco +1; hilo de Lucía avanza sin ti.

En todas las ramas la historia sigue, el fin sigue siendo alcanzable y el
log explica por qué pasó lo que pasó.

## 15. Fuera de alcance

Para que la primera versión sea construible, queda fuera expresamente:

- Simulación de vida de NPC, ciudad por zonas y plano jugable (eso era el
  3.0; el mapa del 4.0 es solo de memoria).
- Multijugador, cuentas, nube y cualquier coste de servidor: juego web
  estático, como hasta ahora, publicable en GitHub Pages.
- Generación de texto por IA en tiempo de juego: las escenas son cartas
  escritas y parametrizadas por banderas, para que el hilo sea coherente
  y el juego funcione sin conexión.
- Inventario complejo, crafteo y necesidades múltiples: mochila pequeña,
  objetos con mecánica, cansancio y miedo como únicos medidores personales
  además de las heridas.
- Más de un acompañante estable y romance como sistema.
- Finales infinitos: tres familias de final con variantes narradas por
  banderas, no un final único por combinación.

## 16. Criterios para dar el diseño por bueno

Antes de programar, este diseño se considera cerrado si Ithmn confirma:

1. La pantalla manda el texto, con viñeta cómic horror arriba y 3–5
   opciones; el log explica las mecánicas sin estorbar.
2. La dirección de arte de §3 es la que quiere ver: tinta, tramado,
   paleta sucia, rojo sangre, viñetas irregulares y onomatopeyas.
3. Duración de 7 días, 14 acciones por día y desenlace forzado al
   amanecer del octavo.
4. Dos vías de final viables por partida y garantía de desenlace aunque
   muera un personaje clave.
5. El combate por ritmo con medidores de §11, incluido el ejemplo
   numérico, se entiende y le gusta como regla.
6. La escena de ejemplo de §14 suena al juego que quiere jugar: tono,
   opciones, consecuencias y log.

Y, ya en construcción, la primera versión jugable deberá demostrar en el
móvil de Ithmn —no solo en tests— que el texto se lee cómodo, que las
opciones se entienden de un vistazo, que la viñeta apoya sin tapar y que
el combate por ritmo se siente justo. Hasta entonces, nada se da por
validado.

## 17. Guía de estilo de textos (revisión del 1 de enero de 2027)

La última revisión de Ithmn, tras pasarse el grimorio con el
contrahechizo, fijó cómo deben sonar los textos del juego. Esta guía
manda sobre cualquier texto nuevo:

- **Frases completas siempre que sea posible.** Nada de fragmentos
  telegráficos («Solo polvo y papeles», «Sin aviso: te ha olido») ni
  plantillas robóticas repetidas. Cada descripción y cada consecuencia
  se escribe como una frase con sujeto, verbo y respiración.
- **Vocabulario del género, con naturalidad.** Horda, gemido, carne
  muerta, barricada, cerco, contagio, mordida, pánico, hedor, silencio:
  las palabras del terror zombi aparecen cuando la escena las pide, sin
  saturar ni convertir cada párrafo en un catálogo.
- **Detalle sensorial concreto.** En las escenas importantes se huele,
  se oye, se toca y se ve algo preciso (incienso en una rendija, uñas
  rotas, café frío, focos barriendo la calle), sin inflar el texto ni
  perder ritmo de lectura en el móvil.
- **Voz coherente y diálogos con dueño.** Segunda persona para el
  protagonista, pasado o presente sostenido en cada bloque, y cuando un
  NPC habla se nota quién habla: guion de diálogo o atribución clara,
  con la personalidad de cada personaje y variante.
- **La ficción no enseña las tripas.** En descripciones y consecuencias
  no aparecen cifras, umbrales ni nombres de sistemas; los números
  viven en el registro y en el diario. Las opciones pueden insinuar
  coste o riesgo en lenguaje narrativo («te llevará un buen rato»).
- **Consecuencia y escena, separadas.** Lo que acaba de pasar y dónde
  estás ahora se leen en bloques distintos; la descripción anterior, si
  se conserva, va plegada en gris como «Antes», nunca mezclada con la
  vigente. Si sigues en el mismo sitio, la escena se resume en su
  primera frase en vez de repetirse entera.
- **Excepciones justificadas.** Onomatopeyas de viñeta, rótulos de
  lugar, nombres de objeto, etiquetas de opción y diálogo entrecortado
  por el miedo pueden ser fragmentos, porque en un cómic de horror eso
  también es lenguaje. Todo lo demás, frase completa.


## 18. Ampliación a siete días (1 de enero de 2027)

Feedback literal de Ithmn tras pasarse meteorito y grimorio: «Aumenta en
dos los días de los escenarios. Recalcula todo, añade diálogos y
situaciones para dar cabida a los dos días. El problema con 5 días es que
sucede todo muy rápido y se pierden subtramas. Añade esos dos días y añade
dos o tres personajes más con su historia asociada. Incluye las
localizaciones que sean necesarias con diferentes versiones como hasta
ahora. Si se te ocurre alguna cosa más para añadir variedad adelante».

### Ritmo recalculado

- **Actos**: indicios (0), brote (1), cerco (2), convivencia (3),
  fractura (4), preparación (5), cuenta atrás (6) y desenlace al
  amanecer del día 7.
- **Director**: señal el día 0, brote el 1, cerco el 2, beat de
  convivencia el 3, crisis del personaje clave el 4, búsqueda de la
  verdad desde el 4, beat de preparación el 5 y cuenta atrás el 6, en
  los tres orígenes con escenas propias.
- **Presión**: se mantienen 14 acciones por día, pero el riesgo alto de
  registrar y moverse llega más tarde (días 4 y 5), el encuentro forzado
  por llevar demasiado sin combatir pide más acciones sin pelea y el
  vínculo personal se presenta en la noche de convivencia. Los lugares
  siguen agotándose y haciendo ruido, así que dos días más no son un
  paseo: son más gente a la que ayudar, más promesas y más noche.
- **Plazos**: noche, síntesis, ritual, convoy, rutas y amanecer final
  apuntan al día 7; los textos de cada lugar evolucionan los siete días.

### Personajes y lugares nuevos

Tres personajes comunes a los tres orígenes, con nombre aleatorio,
variantes «iguales pero diferentes», arco, secreto, habilidad de
acompañante y destino en el epílogo:

- **Vera**, la electricista de la subestación (variantes: fontanera del
  depósito y operadora de la centralita). Desvía energía al refugio y
  el día 5 decide contigo quién tendrá luz la última noche.
- **Mateo**, el conductor de autobús (variantes: maquinista de
  cercanías y el de la gasolinera). Guarda una ruta de evacuación y el
  día 5 se decide a quién llevará la última ruta.
- **Clara**, la cuidadora de la residencia (variantes: entrenadora del
  polideportivo y voluntaria del centro cívico). Protege a sus mayores
  y esconde a dos residentes mordidos que aún hablan.

Lugares nuevos con textos e imágenes cómic propias: calles del barrio
como nodo, subestación/depósito, cochera/estación, residencia/
polideportivo y mercado de trueque del patio desde el día 3. Cada
personaje cruza su historia con el origen: Vera nota el pico de la
planta, el pulso del fragmento o el canto de los cables; Mateo vio las
furgonetas, la procesión hacia el bosque o pasajeros que recitaban;
Clara conoce al residente de la planta, el despertar con el pulso o la
residente que recita dormida.

### Variedad extra y compatibilidad

- **Clima por días** determinista por partida (despejado, lluvia, viento,
  calor, tormenta): tiñe las escenas del barrio, sale en el diario y al
  amanecer en el registro, y mueve la probabilidad de encuentro (la
  lluvia apaga pasos; la tormenta tapa unos ruidos y finge otros).
- **Trueque con escasez** en el mercado y en los beats de preparación,
  con promesas que quedan apuntadas, y **facción vecinos contra
  militares** en la preparación de cada origen.
- **Migración de guardados**: una partida de cinco días no se pierde.
  Quien estaba en su amanecer final antiguo despierta en el día de
  preparación con objetos, relaciones y galería de finales intactos, y
  los personajes y lugares nuevos se añaden sin renombrar a nadie.
- Fuera de esta ampliación: más orígenes, más finales y un segundo
  acompañante; el alcance era dar aire a las subtramas, no otra capa.

## 19. Cierre de historias: conocimiento, azar de rutas y finales válidos (1 de enero de 2027)

Aprobado por Ithmn tras el análisis de fugas («Adelante con ese plan»).
Sustituye la garantía de «final siempre alcanzable» de §1/§6 por una más
honesta: **siempre hay un desenlace, pero ningún final concreto está
garantizado ni ofrecido de antemano**. Se puede perder el final principal
por no conseguir los objetos, y eso se narra con lo que faltó.

### Conocimiento como estado propio

Saber no es tener. Cada concepto (la verdad, la cura, el fragmento, el
ritual, el vehículo, el refugio, el trato con los militares…) tiene nivel
propio: **0 nada → 1 rumor → 2 confirmado → 3 comprendido**, separado de
objetos, pasos de preparación en un lugar concreto y relaciones.

La cadena de cada hilo es: señales → rumor → descubrimiento →
comprensión → obtención → preparación → ejecución. Al principio el
personaje no sabe que existe un grimorio, una muestra o un fragmento, y
por tanto no puede elegir buscarlos ni nombrarlos:

- Lo no descubierto se **oculta** en opción, etiqueta, texto de escena,
  diario, rumores e iconos. El diario es memoria del personaje, no índice
  de la solución: sin objetivos futuros, sin «???», sin rutas no
  conocidas. La ayuda explica controles y combate, nunca orígenes ni
  finales, para que un origen o final nuevo entre sin ser conocido.
- Lo conocido pero incompleto se muestra **bloqueado con motivo**
  («falta el cuaderno», «sin la página no leo ni una sílaba»).
- Las fuentes de objetos clave están cerradas hasta saber qué se busca;
  antes solo hay botín genérico. Los requisitos que el texto promete en
  AND se comprueban en AND. Las personas muertas dejan de contar.
- Los beats de rescate ya no regalan la verdad ni el objeto que falta:
  solo ayudan si conoces a esa persona, y con coste.
- El epílogo cuenta lo descubierto; si nunca supiste el origen, el juego
  tampoco te lo revela al final.

### Azar de rutas, sin ventana forzada

No hay día obligatorio para cerrar. En cada partida el azar hace **una o
dos vías más directas** que las demás: un personaje aparece pronto o
tarda, un evento tiene lugar o no, una pieza está entera o rota, una
ruta se abre o se encarece. Las vías tardías no se cierran del todo,
pero exigen más tiempo, más pasos o más riesgo. Así, con el mismo
origen se exploran caminos distintos y conocer el camino de una partida
no basta para repetirlo en la siguiente.

### Todos los finales son válidos

Ningún final es el premio de consolación. La cura, el ritual, el
fragmento, el helicóptero, cruzar el cerco, salir por tierra con Mateo,
defender el refugio de Clara y entregar lo que sabes a los militares a
cambio de paso tienen cada uno su cadena, sus matices según lo preparado
(la luz de Vera, el vehículo listo, el refugio protegido, la deuda del
oficial) y su epílogo propio. Perder la síntesis o el ritual consume el
intento y da un cierre intermedio narrado, no un reintento gratis ni el
final bueno por un parcial. Al terminar, el jugador debe pensar que ha
conseguido algo y que ha terminado de la manera que ha podido, no que se
ha dejado el final bueno por el camino. Las pérdidas se telegrafían en
los días 5-6 para que perder sea legible y no una trampa.

## 20. Tooltip de bloqueo, scroll de opciones y repaso editorial (1 de enero de 2027)

Feedback literal de Ithmn tras jugar la versión con gating: «Está
muchísimo mejor. Encuentro un problema, el texto en rojo de las acciones
que aún no se pueden hacer debería aparecer tras un icono de ayuda, como
si fuera un tooltip. Por otro lado, cuando hay demasiadas opciones para
elegir no se puede hacer scroll y ocurre que la opción que quiero escoger
está fuera de la pantalla. Por último, dale un repaso a todo el texto
como si fueras un editor para valorar un libro. Ajusta y mejora los
textos para hacerlos más narrativos, acordes al contexto y creando el
ambiente de tensión que está al 90% conseguido».

- **Motivo tras «?»**: la opción bloqueada ya no enseña el porqué en rojo
  siempre visible. Lleva un icono de ayuda «?» tocable; el motivo aparece
  como tooltip al tocarlo (o al tocar la propia opción) y se cierra
  tocando fuera, de nuevo o con Escape. El gating no cambia: el motivo
  solo nombra lo ya conocido. Accesible con `role="tooltip"`,
  `aria-expanded`, `aria-controls` y `aria-describedby`.
- **Opciones con scroll propio**: la zona de decisiones cede altura y la
  lista scrollea por dentro, con indicador «▼ hay más opciones: desliza»
  cuando quedan opciones fuera de la zona visible. La viñeta y la franja
  de texto ceden antes que las opciones en pantallas bajas, y creación,
  modal/diario/epílogo y combate pueden scrollear por dentro en vez de
  dejar botones fuera de alcance.
- **Repaso editorial completo** de los tres orígenes, la ampliación, los
  finales comunes, diario, epílogos, motor e interfaz, como editor
  valorando un libro. Lo aprendido se suma a la guía de §17: la amenaza
  se insinúa antes de nombrarse; ningún meta-lenguaje de sistema en la
  ficción («el coste ya está pagado» fuera); las imágenes no se repiten
  literales entre días; cada personaje habla con su voz y su oficio; los
  finales respiran con frases que se separan en vez de encadenarse con
  «pero»; y donde el texto ya funciona, no se toca por tocar.

## 21. Log en crudo para revisar y trato con el oficial (1 de enero de 2027)

Feedback literal de Ithmn: «Haz que al final salga un log que tú puedas
entender para ver por dónde he pasado, qué decisiones he tomado y qué
debería o no poder haber hecho. Acabo de escaparme dándole a un guardia
el diario de Elena la del hospital, pero no sé por qué quería ese diario
ni qué interés tiene. Esto en el día 3. Creo que si te puedo pegar un
log en crudo que revises y te planteo el problema que encuentro podrás
entender qué hay que mejorar».

### Log de partida en crudo

- La traza se registra **durante** la partida, no se reconstruye al
  final: cada decisión guarda día, fase, escena, lugar, texto ofrecido,
  opciones ofrecidas (incluidas bloqueadas con motivo y conocimiento
  exigido), conocimiento y objetos antes, opción elegida, chequeo,
  cambios (conocimiento antes→después, objetos ganados/perdidos, NPC,
  flags, preparación, relojes, lugares, azar) y consecuencia; cada
  combate guarda enemigo, círculos, medidores y resultado.
- La traza viaja en el save v4. Las partidas anteriores migran marcadas
  como **traza parcial**: conservan registro interno y decisiones
  previas, y el log avisa de que el detalle completo empieza al cargar
  esta build.
- Al terminar, sea cual sea el final incluida la muerte, botón
  **«Copiar log de la partida»**: texto plano estructurado (cabecera con
  build, semilla, origen real y final; personaje; reparto; plan de rutas
  directas/tardías y por qué; traza acción a acción; cierre; auditoría
  de finales disponibles/bloqueados y por qué; y qué debería o no
  debería haber podido hacer). Si el portapapeles falla, el log aparece
  en un cuadro seleccionable para copiarlo a mano. El log del último
  final sobrevive en su propia clave aunque se cierre la pantalla final,
  y la portada permite volver a copiarlo.
- El log es herramienta de revisión, no parte de la ficción: revela
  origen, plan de rutas y auditoría porque se genera al terminar, cuando
  ya no puede estropear el descubrimiento.

### El diario de Elena: opaco, no fuga

La ruta era legítima en conocimiento (para tener el cuaderno ya se ha
descubierto quién es Elena y qué escapó), pero **opaca en motivación y
coste**: la escena decía que el oficial deseaba «algo que valga la
pena» sin explicar por qué quería el cuaderno, y entregar el
conocimiento a secas con nivel confirmado daba el mismo final sin
soltar el objeto, así que la prueba era redundante. Corrección, igual
en los tres orígenes:

- El oficial compra tres cosas: **la historia entera** contada por quien
  la comprende del todo (nivel 3), **la prueba** que la sostiene con
  conocimiento confirmado (nivel 2 + objeto que prueba algo), o **su
  firma** en un pase. Saberlo a medias y sin prueba queda bloqueado con
  motivo: las palabras sin papeles no abren una valla.
- Cada prueba tiene motivación narrada en escena antes de la opción:
  el cuaderno de Elena (órdenes de recuperar los papeles de la planta;
  horas, nombres y firmas que fuerzan un corredor o entierran la
  culpa), el vial de la etiqueta azul, la libreta de Noa, lo que cayó,
  el grimorio y su transcripción (órdenes de incautarlos). Y coste
  comprensible en la escena y en la etiqueta de la opción: renunciar a
  la cura, a apagar lo que cayó o al contrahechizo.
- Lo que no prueba nada ya no compra paso: los frascos de Lucía y el
  recipiente vacío salen de la lista de pruebas.

## 22. Presentación definitiva y log resumido (v56, 1 de enero de 2027)

Última modificación pedida por Ithmn tras pegar el log de una partida
laboratorio (semilla 65427477): el cartel amarillo indicaba bien el
resultado, pero el texto inferior a veces no cuadraba con la escena o
con el resultado —salía del hospital y tras un combate el texto le
situaba otra vez en el hospital—. Con esto queda la **versión
definitiva**, sin capas nuevas.

### Causa

El «Ahora» se regeneraba desde la escena, pero tres cosas lo
descuadraban: (1) si seguías en la misma escena se resumía a la primera
frase de la descripción, estática y anterior a la acción; (2) las
intercepciones (beat del director, noche, encuentro por riesgo,
momento del acompañante) cambiaban escena y lugar sin que el cartel
narrara el desplazamiento, así que registrar el polígono terminaba en
la calle o salir del hospital acababa retenido dentro sin explicación;
(3) el efecto «place» de una salida se aplicaba antes de interceptar,
con lo que la noche o el encuentro ya te situaban en el destino sin
haber llegado. A eso se sumaban un único `returnTo` que quedaba
obsoleto o se sobrescribía, y consecuencias narrativas guardadas como
líneas mecánicas que el cartel excluía.

### Cómo queda la presentación

- **Cartel amarillo (consecuencia)**: consecuencia primero y situación
  después. Si algo te desvía, lo narra («No llegas a salir del
  hospital…», «Antes de llegar a donde ibas, el día te desvía y acabas
  en la calle», «Te corta el paso en…»). Incluye la narrativa larga
  aunque el contenido la guarde como línea mecánica y colapsa la
  plantilla de objetos: preparar la mochila ya no repite «Guardas X en
  la mochila…» por objeto antes del resumen.
- **«Ahora»**: regenerado siempre desde el lugar/día/fase reales tras
  la acción, con encabezado situado («Ahora · título · lugar · día X,
  fase») también en la franja resumen. Si sigues en la misma escena,
  muestra las frases que han cambiado respecto a la descripción
  anterior; tras un combate añade el después según el resultado
  (victoria/parcial/derrota) nombrando el lugar real, en vez de repetir
  la descripción de antes como si nada hubiera pasado.
- **«Antes» en gris**: conserva título, lugar y día de la descripción
  anterior, plegada, nunca mezclada con la vigente.
- **Encuentro y noche** nombran el lugar real donde estás (ya no fuerzan
  calle ni callejón); los beats «te encuentra donde estés» no imponen
  lugar; brote/señal ya no narran una hora que puede no ser la fase.
- **Retornos**: pila de destinos en vez de un hueco único; salir por un
  goto fijo limpia lo obsoleto y entrar en un encuentro explícito fija
  su retorno.
- **Noche**: seguir despierto roba horas sin retroceder la fase a
  anochecer (las acciones robadas cuentan como gastadas), no se puede
  robar dos veces la misma noche y dormir resetea el bonus. Dormir en
  la residencia o la cochera ya no cuenta como intemperie.
- **Indicios** se guardan ya con el nombre de la variante («El marido
  de Rosa…», «Manuel vio…»), con migración única de guardados antiguos;
  compatibilidad de partidas intacta.

### Log resumido

Junto a «Copiar log de la partida» (crudo, como estaba) hay **«Copiar
log resumido (para pegar en un mensaje)»**: cabecera con build,
semilla, origen y final, personaje, rutas en una línea, una línea por
decisión y por combate con día/fase/escena@lugar/elección/cambios
clave, auditoría de finales y anomalías. Pensado para pegarse entero
en un mensaje de WhatsApp, que cortaba el crudo. El último resumen
también se puede recopiar desde la portada.

Regresiones en `test/presentation.test.js`: semilla de Ithmn, salida
del hospital retenida por beat, combate en cada resultado con «Ahora»
coincidiendo en lugar/día/fase, encuentro dentro de un edificio, noche
sin retroceso en los tres orígenes, indicios con variante, log
resumido completo y corto, migración de guardados y UI.

## 23. Limpieza de presentación (v57, 1 de enero de 2027)

Pasada en navegador real sobre la v56: encabezado que duplicaba el
lugar («La calle · La calle»), aviso de Lucía con consecuencia genérica
y bocadillo sin cambiar, radio de la cocina que dejaba al personaje en
la calle sin narrarlo y aviso de más opciones con la última ya visible.
Correcciones: `sceneHeading` deduplica título/lugar en cartel, franja
y modal; el filtro de líneas de sistema solo excluye el marcador de
entrada de escena, no el diálogo con guion; avisar nombra lo avisado
en los tres orígenes y el bocadillo reacciona; el inicio narra la
salida a la calle; el indicador de opciones mide la última opción real
contra el borde visible. Sin capas nuevas: versión definitiva limpia.

## 24. Recalibración de ritmo (v58, 1 de enero de 2027)

Ithmn pegó el log resumido de la semilla 14185841 (grimorio, ritual y
cerco directos) y cerró el contrahechizo el día 3: «No acaba de
funcionar. He conseguido leer el contrahechizo del grimorio en el día
3». La auditoría de rutas óptimas por origen confirmó que ni siquiera
era óptimo: cura y ritual cerraban el día 1, fragmento, helicóptero y
militares el día 2, refugio el 4 y vehículo el 5 solo por una puerta
de día pelada; la vía tardía apenas retrasaba (bypasses en ritual y
cerco, vehículo tardío el mismo día 5).

Calibración, sin ventana temporal arbitraria ni «no puedes hasta el
día X» pelado:

- **Maduración diegética del desenlace** (`MATURATION` en el motor):
  cada salida madura en la ficción —la llamada crece noche a noche, el
  cultivo de la cura incuba, el pulso del fragmento se estabiliza, el
  tejado y el relevo de la valla coinciden, los turnos del cerco se
  aprenden observando, la ruta de Mateo se prueba de noche, la guardia
  de Clara aguanta sus relevos, el oficial que escucha toma la valla—.
  Ruta directa bien jugada: el desenlace madura el **día 5** y cierra
  hacia el 5-6. Ruta tardía: su complicación empuja la maduración al
  **día 6** y el cierre al 6-7. Preparar pronto da ventaja (subtramas,
  matices, gente a salvo), no saltarse la semana. La maduración se ve
  en el diario («En marcha», solo lo ya conocido), en el log de cada
  amanecer y en el motivo de bloqueo de la opción de ejecución; entra
  en la `falta` de cada ruta y en la auditoría del log. Las puertas de
  día peladas de ejecución (salida de Mateo, defensa de Clara, trato
  con el oficial, decisiones de Mateo y Vera) se retiraron: bloquea la
  cadena más la maduración, con motivo narrado.
- **Conocimiento sin saltos**: en juego normal ningún concepto sube más
  de un nivel por decisión (`learn` con `step` en los efectos), y
  comprender del todo (nivel 3) exige haber dormido sobre lo confirmado
  (`knowledgeDay`): el rumor se oye, la confirmación se ve y la
  comprensión llega al amanecer siguiente, con opción de repaso en el
  lugar de ejecución de cada origen. El salto 1→3 de
  `comprometer_ines` y equivalentes (Ruiz, rescate de Inés, crisis de
  Clara sin conocerla, ayudar a Mateo/Clara/Vera sin haber hablado)
  quedan partidos o con puerta de conocido.
- **Cadena del grimorio**: comprometer a Inés confirma (nivel 2), no
  comprende; marcharse o preguntar por la alternativa ya no enseña;
  Lucía da velas y la sal hay que buscarla (cocina de casa, marido,
  mochila); la llave de Inés no sale el día 0 solo por creerla.
- **Ruido de la traza**: `ruiz_alternativa` y preguntas de precio, una
  vez al día; el atajo del callejón ataja de verdad a la biblioteca
  (antes forzaba un encuentro sin mover) y una vez al día; robar horas
  a la noche se paga con 4 acciones menos al día siguiente y sin
  intercepciones de encuentro en cadena durante la noche robada.

Compatibilidad: guardados v4 cargan igual (`knowledgeDay` y deuda de
sueño se inicializan al migrar); galería intacta. Regresiones en
`test/ritmo.test.js`: sin saltos, comprensión tras dormir, maduración
directa 5 / tardía 6 en los tres orígenes, auditoría con maduración,
semilla 14185841 reproducida sin cierre el día 3 y sin anomalía, deuda
de sueño y migración. Cerco en laboratorio/meteorito y quedarse siguen
cerrando al amanecer del día 7: no hay cruce preparado anticipado en
esos orígenes, solo la desesperada del desenlace.
