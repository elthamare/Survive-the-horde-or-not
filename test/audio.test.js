// Humo del motor de sonido 4.0 con WebAudio simulado: node test/audio.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
let n = 0;
function ok(c, m) { assert(c, m); n++; }

// los 5 gemidos CC0 siguen en el repo
['gemido-1.ogg','gemido-2.ogg','gemido-20.ogg','gemido-21.ogg','gemido-moan.ogg'].forEach(f => {
  const p = path.join(__dirname, '..', 'assets', 'audio', f);
  ok(fs.existsSync(p) && fs.statSync(p).size > 1000, f + ' presente');
});
ok(fs.existsSync(path.join(__dirname, '..', 'CREDITOS.md')), 'CREDITOS.md presente');

// WebAudio simulado
class FakeParam { constructor() { this.value = 0; } setValueAtTime() {} exponentialRampToValueAtTime() {} }
class FakeNode { connect() {} }
class FakeOsc extends FakeNode {
  constructor() { super(); this.frequency = new FakeParam(); this.type = 'sine'; }
  start() {} stop() { if (this.onended) this.onended(); }
}
class FakeBufferSource extends FakeNode {
  constructor() { super(); this.playbackRate = new FakeParam(); }
  start() { if (this.onended) this.onended(); }
}
global.AudioContext = class {
  constructor() { this.currentTime = 0; this.sampleRate = 44100; this.destination = new FakeNode(); }
  createGain() { const g = new FakeNode(); g.gain = new FakeParam(); return g; }
  createOscillator() { return new FakeOsc(); }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  createBufferSource() { return new FakeBufferSource(); }
  createBiquadFilter() { const f = new FakeNode(); f.frequency = new FakeParam(); return f; }
  createStereoPanner() { const p = new FakeNode(); p.pan = new FakeParam(); return p; }
  decodeAudioData() { return Promise.resolve({}); }
  resume() {}
};
global.fetch = () => Promise.resolve({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) });
const store = {};
global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };

const A = require('../js/audio.js');
ok(A.groanFiles.length === 5, '5 archivos de gemido');
ok(A.start() === true, 'arranca tras gesto');
['paso','puerta','ventana','registrar','recoger','hablar','martillo','golpe','perfecto','fallo',
 'esquiva','empuje','disparo','barricadaGolpe','alarma','latido','comer','curar','linterna','muerte','amanecer']
  .forEach(ev => { A.event(ev); ok(true, 'evento ' + ev + ' no explota'); });
A.groan(0, 0); A.groan(5, -0.5); ok(true, 'gemidos posicionales');
A.ambience({ daylight: 0, inside: false, danger: 1 }); ok(true, 'ambiente nocturno con peligro');
ok(A.setMuted(true) === true && A.isMuted(), 'silencio');
ok(store['qv4-muted'] === '1', 'silencio persistido');
ok(A.setMuted(false) === false, 'des-silencio');
ok(A.setVolume(0.5) === 0.5 && A.getVolume() === 0.5, 'volumen');
ok(A.setVolume(2) === 1, 'volumen limitado a 1');
console.log('audio.test.js OK — ' + n + ' comprobaciones');
process.exit(0);
