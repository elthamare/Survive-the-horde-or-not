// Humo del motor de sonido con WebAudio simulado: node test/audio.test.js
// Verifica arranque tras gesto, eventos, límite de voces, mezcla de clima,
// silencio/volumen persistidos y que ningún evento explota sin contexto.
const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

function param(v) {
  return { value: v || 0, setValueAtTime() {}, setTargetAtTime() {},
    exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} };
}
let nodesCreated = 0;
class FakeNode {
  constructor() { nodesCreated++; this.gain = param(1); this.frequency = param(440);
    this.Q = param(1); this.pan = param(0); this.detune = param(0);
    this.delayTime = param(0); this.playbackRate = param(1);
    this.threshold = param(0); this.ratio = param(1); }
  connect() {} disconnect() {} start() {} stop() {}
}
class FakeAudioContext {
  constructor() { this.currentTime = 0; this.sampleRate = 44100; this.state = 'suspended';
    this.destination = new FakeNode(); }
  createGain() { return new FakeNode(); }
  createOscillator() { const o = new FakeNode(); o.type = 'sine'; return o; }
  createBufferSource() { return new FakeNode(); }
  createBiquadFilter() { const f = new FakeNode(); f.type = 'lowpass'; return f; }
  createStereoPanner() { return new FakeNode(); }
  createDelay() { return new FakeNode(); }
  createDynamicsCompressor() { return new FakeNode(); }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  decodeAudioData(buf) { return Promise.resolve({ duration: 1.1, length: buf.byteLength }); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
}
const store = {};
const fsAssets = require('fs');
const sandbox = {
  console, setTimeout, clearTimeout, Math, JSON,
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  },
  document: { hidden: false, addEventListener() {} },
  AudioContext: FakeAudioContext,
  fetch: url => Promise.resolve({ ok: true,
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(2048)) }),
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const dir = path.join(__dirname, '..', 'js');
vm.runInContext(fs.readFileSync(path.join(dir, 'logic.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(dir, 'audio.js'), 'utf8'), sandbox);
const A = sandbox.QueVienenAudio;
ok(A, 'motor de sonido expuesto');
ok(A._events.length >= 30, 'catálogo de eventos amplio: ' + A._events.length);
ok(A.event('shot', {}) === false, 'sin gesto no suena nada (política del navegador)');
ok(A.unlock() === true && A.isUnlocked(), 'arranca tras el primer gesto');
A.setListener(1000, 1000, 0);

// Todos los eventos suenan sin explotar, posicionales y no posicionales.
for (const name of A._events) {
  ok(A.event(name, { x: 1150, y: 980, seed: 3, kind: 'gordo', surface: 'wood',
    speed: 180, actor: 'zombie', on: true }) === true, 'evento ' + name);
}
// Límite de voces: una horda de gemidos no crea nodos sin fin.
const before = nodesCreated;
for (let i = 0; i < 200; i++) A.event('zombieGroan', { x: 1100, y: 1000, seed: i });
ok(A._voices() <= A._maxVoices + 6, 'voces acotadas: ' + A._voices());
ok(nodesCreated - before < 500, 'nodos acotados en ráfaga: ' + (nodesCreated - before));

// Ambientación continua: climas, interior, fuego, bici, tensión y pausa.
for (const weather of ['clear', 'rain', 'snow', 'fog', 'wind']) {
  A.update({ weather, inside: false, night: false, tension: 0.1, health: 90,
    fatigue: 10, paused: false, fire: { x: 1080, y: 1000 }, water: 300,
    bikeSpeed: 0, surface: 'asphalt' }, 0.2);
  A.update({ weather, inside: true, night: true, tension: 0.85, health: 25,
    fatigue: 90, paused: false, fire: null, water: 5000,
    bikeSpeed: 300, bikeKind: 'bicicleta', surface: 'gravel' }, 0.2);
}
ok(true, 'mezcla de clima/día-noche/interior sin errores');
for (let i = 0; i < 40; i++) {
  A.update({ weather: 'rain', inside: false, night: true, tension: 0.9,
    health: 20, fatigue: 95, paused: false, fire: { x: 1050, y: 1000 },
    water: 100, bikeSpeed: 320, bikeKind: 'patines', surface: 'water' }, 0.25);
}
ok(A._voices() <= A._maxVoices + 6, 'latido/música/crepitación acotados: ' + A._voices());
A.update({ paused: true }, 0.2);
ok(true, 'pausa amortigua sin errores');

// Silencio y volumen: persisten y silencian de verdad.
ok(A.setVolume(0.35) === 0.35 && !A.isMuted(), 'volumen ajustable');
ok(A.toggleMute() === true && A.isMuted(), 'silencio activado');
ok(A.event('shot', {}) === false, 'silenciado no suena');
const prefs = JSON.parse(store['que-vienen-audio']);
ok(prefs.muted === true && Math.abs(prefs.volume - 0.35) < 1e-9, 'preferencias persistidas');
ok(A.toggleMute() === false && A.event('ui', {}) === true, 'al desilenciar vuelve el sonido');
ok(A.setVolume(2) === 1 && A.setVolume(-1) === 0, 'volumen acotado 0..1');

// Gemidos grabados CC0/dominio público: archivos presentes y cargados.
ok(A._groanFiles.length >= 4, 'gemidos grabados declarados: ' + A._groanFiles.join(', '));
for (const f of A._groanFiles) {
  const full = path.join(__dirname, '..', f);
  ok(fsAssets.existsSync(full) && fsAssets.statSync(full).size > 4000,
    'archivo de gemido presente y con peso: ' + f);
}
ok(fsAssets.existsSync(path.join(__dirname, '..', 'CREDITOS.md')), 'CREDITOS.md con licencias');
// La carga es asíncrona: al resolverse, los gemidos usan la grabación.
setTimeout(() => {
  ok(A._groansLoaded() === A._groanFiles.length,
    'gemidos grabados decodificados: ' + A._groansLoaded());
  ok(A.event('zombieGroan', { x: 1120, y: 1000, seed: 5 }) === true, 'gemido grabado suena posicional');
  ok(A.event('birdFlush', { x: 1100, y: 900 }) === true, 'bandada que sale volando suena');
  ok(A.event('animalFlee', { x: 1080, y: 1000, kind: 'gato' }) === true, 'gato que huye suena discreto');
  console.log('OK — ' + n + ' comprobaciones de sonido');
}, 30);
