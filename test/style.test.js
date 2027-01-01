// Estilo literario (guía §17 de DISENO-4.0.md): las descripciones y las
// consecuencias deben ser frases completas, no fragmentos telegráficos.
// Heurística deliberadamente conservadora: caza frases largas sin ningún
// verbo reconocible y patrones robóticos conocidos. Excepciones
// justificadas: onomatopeyas, rótulos, diálogo entrecortado por el miedo
// y etiquetas de interfaz (no se escanean aquí).
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const E = require('../js/engine.js');
require('../js/content-lab.js');
require('../js/content-meteorito.js');
require('../js/content-grimorio.js');
require('../js/content-ampliacion.js');

let n = 0;
function ok(cond, msg) { assert(cond, msg); n++; }

// Verbos frecuentes en el juego (formas conjugadas que aparecen en los
// textos). Si una frase larga no contiene ninguno ni un sufijo verbal
// claro, es sospechosa de fragmento sin verbo.
const VERBS = new Set(('es son era eran fue fueron está están estaba estaban hay había ' +
  'tiene tienen tenía tenían hace hacen hizo hicieron dice dicen dijo dijeron ' +
  'puede pueden podía podían quiere quieren quería querían sabe saben sabía ' +
  'va van iba iban viene vienen vino vinieron llega llegan llegó llegaron ' +
  'sale salen salió salieron entra entran entró entraron queda quedan quedó ' +
  'parece parecen parecía sigue siguen siguió mira miran miró oye oyen oyó ' +
  'escucha escuchan huele huelen olía suena suenan sonó suenan late laten ' +
  'camina caminan camina corre corren duerme duermen dormía despierta ' +
  'cierra cierran cerró abre abren abrió guarda guardan deja dejan dejó ' +
  'lleva llevan llevó trae traen trajo pone ponen puso quita quitan ' +
  'busca buscan encontró encuentra encuentran pierde pierden ganó gana ' +
  'muere mueren murió vive viven vivía mata matan muerde muerden araña ' +
  'grita gritan susurra susurran llora lloran ríe ríen tiembla tiemblan ' +
  'siente sienten piensa piensan recuerda recuerdan olvida olvidan ' +
  'conoce conocen conocía cree creen creía espera esperan esperaba ' +
  'necesita necesitan falta faltan sobra sobran queda valen vale ' +
  'empieza empiezan empezó termina terminan acabó acaba acaban ' +
  'vuelve vuelven volvió regresa regresan pasa pasan pasó ocurre ' +
  'crece crecen baja bajan sube suben cae caen cayó levanta levantan ' +
  'sienta sientan acuesta apaga apagan enciende encienden arde arden ' +
  'huele apesta brilla brillan tiembla cruje crujen golpea golpean ' +
  'toca tocan agarra agarran suelta sueltan empuja empujan tira tiran ' +
  'dispara disparan apunta apuntan esconde esconden protege protegen ' +
  'ayuda ayudan ayudó pide piden pidió ofrece ofrecen acepta aceptan ' +
  'niega niegan promete prometen jura juran confiesa confiesan ' +
  'cuenta cuentan contó explica explican pregunta preguntan responde ' +
  'contesta contestan asiente asienten niega encoge encogen ' +
  'respira respiran tose tosen sangra sangran suda sudan ' +
  'debe deben debería deberían habría habrían sería serían ' +
  'estás estoy estamos tenéis tienes tengo tenemos quieres quiero ' +
  'puedes puedo podemos sabes sé sabemos vas voy vamos ves veo vemos ' +
  'oyes oigo oímos sientes siento sentimos recuerdas recuerdan ' +
  'haces hago hacemos dices digo decimos escribe escriben habéis oído finge fingen repite repiten bastara escrito negocia negocian inventa seca entrega dependa llevas manda mandan dibujan tranquiliza zumba vigila ordena muestra encárgate quite amanece recita recitan persigues perseguirá limpiará vuelto sales corres bebe enderezan conoces preguntas cansa cargas empujas aguantas golpeándote').split(/\s+/));
const VERB_SUFFIX = /(ando|iendo|ado|ada|ados|adas|ido|ida|idos|idas|aron|aban|ían|aste|amos|áis|ar|er|ir|ó|é|í|aba|ía|asteis|arais|rá|rás|rán|ré|ría|rías|rían|ara|aras|aran|ase|ases|asen)$/;

const EXCEPTIONS = [
  /^[¡¿]/, // onomatopeya o pregunta entrecortada
  /^[—«"]/, // diálogo: puede entrecortarse por el miedo
  /^(FIN|DÍA \d|NO ABRIR|perdón)/i, // rótulos dentro del mundo
  /^\d+\./, // normas escritas en una pizarra
];

function sentences(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…])\s+/)
    .map(s => s.trim())
    .filter(Boolean);
}
function suspicious(sentence) {
  if (EXCEPTIONS.some(re => re.test(sentence.trim()))) return false;
  const clean = sentence.replace(/[«»"“”()]/g, ' ').trim();
  if (EXCEPTIONS.some(re => re.test(clean))) return false;
  const words = clean.toLowerCase().replace(/[^a-záéíóúüñ\s-]/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length < 6) return false; // frase corta: puede ser remate válido
  if (words.some(w => VERBS.has(w))) return false;
  if (words.some(w => w.length > 4 && VERB_SUFFIX.test(w))) return false;
  return true;
}
const failures = [];
function scan(text, where) {
  for (const s of sentences(text)) {
    n++;
    if (suspicious(s)) failures.push(where + ': «' + s.slice(0, 160) + '»');
  }
}

// Patrones robóticos que la revisión eliminó: no deben volver.
const ROBOTIC = [
  /Consecuencia retardada:/i,
  /Vía alternativa activada:/i,
  /El director garantiza/i,
  /El juego lo recuerda/i,
  /Piloto conseguido\.?$/i,
  /\+4 acciones/i,
  /ruido \+\d/i,
  /Sin aviso:/i,
  /Solo polvo, papeles/i,
];
function scanRobotic(text, where) {
  if (!text) return;
  for (const re of ROBOTIC) { n++; if (re.test(text)) failures.push('patrón robótico en ' + where + ' [' + re + ']: ' + String(text).slice(0, 160)); }
}

for (const origin of ['laboratorio', 'meteorito', 'grimorio']) {
  const def = E.ORIGINS[origin];
  Object.values(def.items).forEach(it => { scan(it.desc, origin + ' objeto ' + it.name); scanRobotic(it.desc, origin); });
  for (let day = 0; day <= 7; day++) {
    const s = E.newGame({ seed: 123, origin, profession: 'enfermera', traits: ['negociadora', 'oido_fino'] });
    s.day = day;
    for (const [id, sc] of Object.entries(def.scenes)) {
      try {
        const text = typeof sc.text === 'function' ? sc.text(s) : sc.text;
        scan(text, origin + '/' + id + ' día ' + day);
        scanRobotic(text, origin + '/' + id);
      } catch (e) {
        if (/frase sospechosa|patrón robótico/.test(e.message)) throw e;
      }
    }
  }
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'content-' +
    (origin === 'laboratorio' ? 'lab' : origin) + '.js'), 'utf8');
  for (const m of src.matchAll(/\['log', '(?:narr|info|danger)', '((?:[^'\\]|\\.)*)'\]/g)) {
    scan(m[1], origin + ' consecuencia');
    scanRobotic(m[1], origin + ' consecuencia');
  }
}
{
  const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'content-ampliacion.js'), 'utf8');
  for (const m of src.matchAll(/\['log', '(?:narr|info|danger)', '((?:[^'\\]|\\.)*)'\]/g)) {
    scan(m[1], 'ampliación consecuencia');
    scanRobotic(m[1], 'ampliación consecuencia');
  }
}
Object.values(E.PROFESSIONS).forEach(p => scan(p.desc, 'profesión ' + p.name));
Object.values(E.TRAITS).forEach(t => scan(t.desc, 'rasgo ' + t.name));
Object.values(E.BONDS).forEach(b => { scan(b.desc, 'vínculo'); scan(b.line, 'vínculo noche'); });
E.CHAPTERS.forEach(c => scan(c.line, 'capítulo ' + c.title));

// La guía de estilo vive en el diseño, para que el tono no se pierda.
const diseno = fs.readFileSync(path.join(__dirname, '..', 'DISENO-4.0.md'), 'utf8');
ok(diseno.includes('## 17. Guía de estilo de textos'), 'guía de estilo en DISENO-4.0.md');
ok(diseno.includes('Frases completas siempre que sea posible'), 'guía: frases completas');

assert(failures.length === 0, 'frases sospechosas o robóticas:\n' + failures.slice(0, 40).join('\n'));
console.log('style.test.js: ' + n + ' comprobaciones OK');
