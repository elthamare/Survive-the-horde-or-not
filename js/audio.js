// ¡Que vienen! — sonido y ambientación con WebAudio.
// Casi todo procedural (clima, fuego, pisadas, puertas, combate, tensión);
// los gemidos de zombi usan grabaciones libres CC0/dominio público de
// assets/audio/ (ver CREDITOS.md) con síntesis de respaldo si no cargan.
// Arranca tras el primer gesto (política del navegador) y limita las voces
// simultáneas para que el móvil no sufra. El silencio también juega: en
// calma la música casi desaparece y mandan el clima y los gemidos lejanos.
(function (root) {
  'use strict';
  const L = root.QueVienenLogic || {};
  const clamp = L.clamp || ((v, a, b) => Math.max(a, Math.min(b, v)));
  const PREF_KEY = 'que-vienen-audio';
  const MAX_VOICES = 22;

  let ctx = null, master = null, sfxBus = null, ambBus = null, musicBus = null;
  let echoSend = null, noiseBuf = null, brownBuf = null;
  let unlocked = false, muted = false, volume = 0.8, voices = 0;
  let listener = { x: 0, y: 0, angle: 0 };
  let loops = null;              // fuentes continuas de clima/fuego/ruedas
  let state = { weather: 'clear', inside: false, night: false, tension: 0,
    health: 100, fatigue: 0, paused: false, fire: null, water: 1e9,
    bikeSpeed: 0, bikeKind: null, surface: 'grass' };
  // Gemidos grabados (CC0/dominio público, CREDITOS.md): se cargan tras el
  // primer gesto y se reproducen posicionales con variación de tono según
  // la variante del zombi. Si la red o el formato fallan, manda la síntesis.
  const GROAN_FILES = ['assets/audio/gemido-1.ogg', 'assets/audio/gemido-2.ogg',
    'assets/audio/gemido-20.ogg', 'assets/audio/gemido-21.ogg',
    'assets/audio/gemido-moan.ogg'];
  let groanBuffers = [], groanLoadTried = false;
  function loadGroans() {
    if (groanLoadTried || !ctx || typeof fetch !== 'function') return;
    groanLoadTried = true;
    for (const url of GROAN_FILES) {
      fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(buf => ctx.decodeAudioData(buf))
        .then(decoded => { groanBuffers.push(decoded); })
        .catch(() => { /* sin archivo: la síntesis cubre el gemido */ });
    }
  }
  function playGroanSample(o, vol, rateMul) {
    if (!groanBuffers.length || !claim(o.priority)) return false;
    const seed = Math.abs(o.seed || 0);
    const buf = groanBuffers[seed % groanBuffers.length];
    const src = ctx.createBufferSource(); src.buffer = buf;
    // Cada zombi suena a sí mismo: tono por variante y tipo (gordo grave,
    // rápido agudo), con un pelín de azar para que no se repita clavado.
    let rate = 0.86 + ((seed * 37) % 30) / 100;
    if (o.kind === 'gordo') rate *= 0.78;
    if (o.kind === 'rapido') rate *= 1.14;
    src.playbackRate.value = rate * (rateMul || 1) * R(0.97, 1.03);
    const env = gainNode(0), t = ctx.currentTime + (o.delay || 0);
    const dur = buf.duration / src.playbackRate.value;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.05);
    env.gain.setValueAtTime(Math.max(0.0002, vol), t + Math.max(0.06, dur - 0.18));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    // Un toque de aire grave bajo la grabación: cuerpo sin taparla.
    src.connect(env); env.connect(out(Object.assign({ maxDistance: 1150 }, o), 1).input);
    src.start(t); src.stop(t + dur + 0.05); release(src);
    return true;
  }
  let schedT = 0, musicT = 2, birdT = 3, cricketT = 0.4, dripT = 4,
    crackleT = 0.2, heartT = 0, breathT = 0, chainT = 0, padNodes = [];
  const rnd = Math.random;

  try {
    const p = JSON.parse(root.localStorage && root.localStorage.getItem(PREF_KEY));
    if (p) { muted = !!p.muted; if (p.volume != null) volume = clamp(p.volume, 0, 1); }
  } catch (e) {}
  function savePrefs() {
    try { root.localStorage.setItem(PREF_KEY, JSON.stringify({ muted, volume })); } catch (e) {}
  }

  function makeBuffer(brown) {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = rnd() * 2 - 1;
      if (brown) { last = (last + 0.02 * white) / 1.02; d[i] = last * 3.2; }
      else d[i] = white;
    }
    return buf;
  }
  function gainNode(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
  function filter(type, freq, q) {
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    if (q != null) f.Q.value = q; return f;
  }
  function loopSource(buf, type, freq, q) {
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = filter(type, freq, q), g = gainNode(0);
    src.connect(f); f.connect(g); g.connect(ambBus); src.start();
    return { src, filter: f, gain: g };
  }

  function buildGraph() {
    master = gainNode(muted ? 0 : volume);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 6;
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = gainNode(0.95); sfxBus.connect(master);
    ambBus = gainNode(0.8); ambBus.connect(master);
    musicBus = gainNode(0.5); musicBus.connect(master);
    // Eco corto para disparos, truenos y golpes en la calle.
    const delay = ctx.createDelay(1); delay.delayTime.value = 0.16;
    const fb = gainNode(0.32), damp = filter('lowpass', 1800), wet = gainNode(0.5);
    echoSend = gainNode(0);
    echoSend.connect(delay); delay.connect(damp); damp.connect(fb); fb.connect(delay);
    delay.connect(wet); wet.connect(sfxBus);
    noiseBuf = makeBuffer(false); brownBuf = makeBuffer(true);
    loops = {
      rain: loopSource(noiseBuf, 'bandpass', 2600, 0.45),
      rainLow: loopSource(brownBuf, 'lowpass', 900),
      wind: loopSource(noiseBuf, 'lowpass', 420),
      snow: loopSource(noiseBuf, 'lowpass', 650),
      fog: loopSource(brownBuf, 'lowpass', 300),
      room: loopSource(brownBuf, 'lowpass', 240),
      fire: loopSource(noiseBuf, 'bandpass', 520, 0.7),
      water: loopSource(noiseBuf, 'bandpass', 750, 0.5),
      roll: loopSource(noiseBuf, 'bandpass', 900, 0.8),
    };
    // El viento respira: LFO lento sobre filtro y ganancia.
    const lfo = ctx.createOscillator(), lfoG = gainNode(150);
    lfo.frequency.value = 0.07; lfo.connect(lfoG); lfoG.connect(loops.wind.filter.frequency);
    lfo.start();
    const lfo2 = ctx.createOscillator(), lfo2G = gainNode(0.012);
    lfo2.frequency.value = 0.11; lfo2.connect(lfo2G); lfo2G.connect(loops.wind.gain.gain);
    lfo2.start();
    // Fuego y agua se panean según dónde estén respecto a ti.
    for (const k of ['fire', 'water']) {
      if (ctx.createStereoPanner) {
        const pan = ctx.createStereoPanner();
        loops[k].gain.disconnect(); loops[k].gain.connect(pan); pan.connect(ambBus);
        loops[k].pan = pan;
      }
    }
  }

  function unlock() {
    try {
      if (!ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC(); buildGraph();
      }
      if (ctx.state === 'suspended') ctx.resume();
      unlocked = true;
      loadGroans();
      return true;
    } catch (e) { return false; }
  }
  function applyMaster() {
    if (!master) return;
    master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
  }
  function setMuted(m) { muted = !!m; savePrefs(); applyMaster(); return muted; }
  function toggleMute() { unlock(); return setMuted(!muted); }
  function setVolume(v) { volume = clamp(v, 0, 1); if (volume > 0) muted = false; savePrefs(); applyMaster(); return volume; }

  // ---------- Voces posicionales con límite ----------
  function spatial(opts) {
    if (opts.x == null) return { pan: opts.pan || 0, gain: 1, muffle: opts.muffle || 0, distance: 0 };
    if (L.spatialAudio) return L.spatialAudio(listener, opts,
      { maxDistance: opts.maxDistance || 900, occluded: !!opts.occluded });
    const d = Math.hypot(opts.x - listener.x, opts.y - listener.y);
    return { distance: d, pan: clamp((opts.x - listener.x) / 650, -0.9, 0.9),
      gain: clamp(1 - d / (opts.maxDistance || 900), 0, 1), muffle: opts.occluded ? 0.8 : 0 };
  }
  // Cadena de salida de una voz: ganancia -> (filtro si apagado) -> paneo -> bus.
  function out(opts, vol) {
    const sp = spatial(opts);
    const g = gainNode(Math.max(0, vol * sp.gain));
    let head = g;
    if (sp.muffle > 0.12) {
      const f = filter('lowpass', 7200 - sp.muffle * 6200);
      g.connect(f); head = f;
    }
    if (ctx.createStereoPanner && Math.abs(sp.pan) > 0.01) {
      const p = ctx.createStereoPanner(); p.pan.value = sp.pan;
      head.connect(p); head = p;
    }
    head.connect(opts.music ? musicBus : sfxBus);
    if (opts.echo && echoSend) {
      const send = gainNode(opts.echo * sp.gain);
      g.connect(send); send.connect(echoSend);
    }
    return { input: g, sp };
  }
  function claim(priority) {
    if (!ctx || muted) return false;
    if (voices >= MAX_VOICES && (priority || 0) < 2) return false;
    if (voices >= MAX_VOICES + 6) return false;
    voices++; return true;
  }
  function release(src) {
    let done = false;
    const dec = () => { if (!done) { done = true; voices = Math.max(0, voices - 1); } };
    src.onended = dec;
    setTimeout(dec, 4000); // red de seguridad si onended no llega
  }
  function tone(opts) {
    if (!claim(opts.priority)) return;
    const t = ctx.currentTime + (opts.delay || 0);
    const osc = ctx.createOscillator(), env = gainNode(0);
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq, t);
    if (opts.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), t + opts.dur);
    if (opts.detune) osc.detune.value = opts.detune;
    const peak = opts.vol == null ? 0.2 : opts.vol;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + (opts.attack || 0.012));
    env.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    let head = osc;
    if (opts.filterFreq) { const f = filter(opts.filterType || 'lowpass', opts.filterFreq, opts.q); osc.connect(f); head = f; }
    head.connect(env); env.connect(out(opts, 1).input);
    osc.start(t); osc.stop(t + opts.dur + 0.05); release(osc);
  }
  function noiseHit(opts) {
    if (!claim(opts.priority)) return;
    const t = ctx.currentTime + (opts.delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = opts.brown ? brownBuf : noiseBuf; src.loop = true;
    src.playbackRate.value = opts.rate || 1;
    const f = filter(opts.filterType || 'bandpass', opts.freq || 1200, opts.q == null ? 0.8 : opts.q);
    if (opts.freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(30, opts.freqEnd), t + opts.dur);
    const env = gainNode(0);
    const peak = opts.vol == null ? 0.2 : opts.vol;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + (opts.attack || 0.008));
    env.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    src.connect(f); f.connect(env); env.connect(out(opts, 1).input);
    src.start(t, rnd() * 1.5); src.stop(t + opts.dur + 0.05); release(src);
  }
  const R = (a, b) => a + rnd() * (b - a);

  // ---------- Voces con nombre ----------
  function groan(o, base, dur, vol) {
    // Primero la grabación libre; si aún no cargó, síntesis mejorada:
    // garganta con dos formantes que se mueven, vibrato irregular, subgrave
    // y respiración raspada. Cada zombi suena distinto según su variante.
    const rateMul = base < 80 ? 0.82 : base > 120 ? 1.12 : 1;
    if (playGroanSample(o, vol * 2.6, rateMul)) return;
    const seed = o.seed || 0, f = base * (0.82 + ((seed * 37) % 40) / 100);
    tone(Object.assign({}, o, { type: 'sawtooth', freq: f * R(0.94, 1.05), freqEnd: f * R(0.68, 0.88),
      dur, vol, attack: dur * 0.28, filterFreq: 560, q: 3.1 }));
    tone(Object.assign({}, o, { type: 'sawtooth', freq: f * 2.02, freqEnd: f * 1.55,
      dur: dur * 0.92, vol: vol * 0.34, attack: dur * 0.34, filterFreq: 980, q: 4.2 }));
    tone(Object.assign({}, o, { type: 'triangle', freq: f * 3.1, freqEnd: f * 2.3,
      dur: dur * 0.7, delay: dur * 0.12, vol: vol * 0.16, attack: dur * 0.3, filterFreq: 1500, q: 5 }));
    tone(Object.assign({}, o, { type: 'sine', freq: f * 0.5, freqEnd: f * 0.4,
      dur, vol: vol * 0.55, attack: dur * 0.3 }));
    noiseHit(Object.assign({}, o, { dur: dur * 0.85, freq: 620, freqEnd: 340, q: 0.7,
      vol: vol * 0.4, attack: dur * 0.3 }));
    noiseHit(Object.assign({}, o, { dur: dur * 0.4, delay: dur * 0.55, freq: 1900,
      freqEnd: 900, q: 1.1, vol: vol * 0.14, attack: dur * 0.12 }));
  }
  function stepSound(o) {
    const surf = o.surface || 'grass';
    const speedF = clamp((o.speed || 120) / 200, 0.35, 1.5);
    let vol = (o.actor === 'zombie' ? 0.16 : o.actor === 'npc' ? 0.13 : 0.17) * speedF;
    if (o.crouched) vol *= 0.35;
    const table = {
      asphalt: [2100, 'highpass', 0.07], concrete: [1700, 'bandpass', 0.08],
      gravel: [2600, 'bandpass', 0.13], dirt: [700, 'lowpass', 0.1],
      grass: [1100, 'bandpass', 0.11], leaves: [3200, 'bandpass', 0.16],
      sand: [900, 'lowpass', 0.13], wood: [520, 'bandpass', 0.1],
      tile: [2400, 'highpass', 0.06], stone: [900, 'bandpass', 0.09],
      water: [1500, 'bandpass', 0.18],
    };
    const c = table[surf] || table.grass;
    noiseHit(Object.assign({}, o, { dur: c[2], freq: c[0] * R(0.85, 1.15), filterType: c[1],
      q: 0.7, vol, maxDistance: o.actor === 'player' ? 10 : 780 }));
    if (surf === 'wood') tone(Object.assign({}, o, { type: 'sine', freq: R(95, 135),
      dur: 0.09, vol: vol * 0.8, maxDistance: o.actor === 'player' ? 10 : 780 }));
    if (o.actor === 'zombie') { // arrastre de pie tras la pisada
      noiseHit(Object.assign({}, o, { dur: 0.22, delay: 0.05, freq: 800, q: 0.5,
        vol: vol * 0.55, maxDistance: 780 }));
    }
  }
  const EVENTS = {
    step: stepSound,
    door(o) { // hoja abatible empujada: bisagra y madera
      noiseHit(Object.assign({}, o, { dur: 0.34, freq: R(700, 950), freqEnd: 420, q: 3, vol: 0.13, maxDistance: 760 }));
      tone(Object.assign({}, o, { type: 'sine', freq: R(280, 380), freqEnd: R(190, 240), dur: 0.3, vol: 0.045, maxDistance: 760 }));
    },
    doorRun(o) {
      EVENTS.door(o);
      noiseHit(Object.assign({}, o, { dur: 0.16, delay: 0.1, freq: 320, filterType: 'lowpass', vol: 0.3, maxDistance: 900 }));
    },
    barricade(o) {
      for (let i = 0; i < 3; i++) noiseHit(Object.assign({}, o, { dur: 0.14, delay: i * 0.16,
        freq: R(500, 800), q: 1.2, vol: 0.22, maxDistance: 820 }));
      tone(Object.assign({}, o, { type: 'triangle', freq: 120, freqEnd: 70, dur: 0.35, delay: 0.42, vol: 0.16 }));
    },
    unbarricade(o) {
      noiseHit(Object.assign({}, o, { dur: 0.5, freq: 900, freqEnd: 500, q: 1, vol: 0.16, maxDistance: 820 }));
      tone(Object.assign({}, o, { type: 'sine', freq: 210, freqEnd: 150, dur: 0.3, delay: 0.2, vol: 0.07 }));
    },
    doorBang(o) {
      noiseHit(Object.assign({}, o, { dur: 0.18, freq: 260, filterType: 'lowpass', vol: 0.42, maxDistance: 1150, echo: 0.25 }));
      tone(Object.assign({}, o, { type: 'sine', freq: 82, freqEnd: 48, dur: 0.28, vol: 0.3, maxDistance: 1150 }));
      noiseHit(Object.assign({}, o, { dur: 0.1, delay: 0.03, freq: 1400, q: 1, vol: 0.12, maxDistance: 900 }));
    },
    doorBreak(o) {
      EVENTS.doorBang(o);
      for (let i = 0; i < 4; i++) noiseHit(Object.assign({}, o, { dur: R(0.12, 0.3), delay: 0.05 + i * 0.07,
        freq: R(900, 2200), q: 1.4, vol: 0.2, maxDistance: 1200, echo: 0.3 }));
    },
    window(o) { // colarse: ropa, marco y cristal que tiembla
      noiseHit(Object.assign({}, o, { dur: 0.55, freq: 1800, freqEnd: 900, q: 0.6, vol: 0.13, maxDistance: 820 }));
      tone(Object.assign({}, o, { type: 'sine', freq: R(2600, 3400), dur: 0.22, delay: 0.12, vol: 0.035, maxDistance: 820 }));
      noiseHit(Object.assign({}, o, { dur: 0.12, delay: 0.4, freq: 600, filterType: 'lowpass', vol: 0.12, maxDistance: 820 }));
    },
    loot(o) {
      noiseHit(Object.assign({}, o, { dur: 0.16, freq: 2400, q: 0.7, vol: 0.1 }));
      tone(Object.assign({}, o, { type: 'triangle', freq: 660, freqEnd: 880, dur: 0.14, delay: 0.05, vol: 0.07 }));
    },
    lootAmmo(o) {
      for (let i = 0; i < 3; i++) tone(Object.assign({}, o, { type: 'square', freq: R(2100, 2900),
        dur: 0.05, delay: i * 0.055, vol: 0.035, filterFreq: 4200 }));
      EVENTS.loot(o);
    },
    lootPart(o) {
      [523, 659, 784].forEach((f, i) => tone(Object.assign({}, o, { type: 'triangle', freq: f,
        dur: 0.34, delay: i * 0.11, vol: 0.09 })));
    },
    full(o) { tone(Object.assign({}, o, { type: 'square', freq: 196, dur: 0.16, vol: 0.06, filterFreq: 900 })); },
    craft(o) {
      for (let i = 0; i < 3; i++) noiseHit(Object.assign({}, o, { dur: 0.09, delay: i * 0.13,
        freq: R(1200, 1900), q: 1.4, vol: 0.13 }));
      tone(Object.assign({}, o, { type: 'triangle', freq: 740, dur: 0.18, delay: 0.42, vol: 0.07 }));
    },
    drop(o) { noiseHit(Object.assign({}, o, { dur: 0.14, freq: 700, filterType: 'lowpass', vol: 0.12 })); },
    eat(o) {
      for (let i = 0; i < 3; i++) noiseHit(Object.assign({}, o, { dur: 0.09, delay: i * 0.17,
        freq: R(900, 1400), q: 1, vol: 0.09 }));
    },
    drink(o) {
      tone(Object.assign({}, o, { type: 'sine', freq: 520, freqEnd: 300, dur: 0.3, vol: 0.08 }));
      noiseHit(Object.assign({}, o, { dur: 0.24, freq: 1600, q: 0.6, vol: 0.05 }));
    },
    medicine(o) {
      noiseHit(Object.assign({}, o, { dur: 0.2, freq: 2800, q: 0.8, vol: 0.07 }));
      tone(Object.assign({}, o, { type: 'triangle', freq: 587, dur: 0.25, delay: 0.14, vol: 0.07 }));
    },
    zombieGroan(o) { groan(o, o.kind === 'gordo' ? 62 : 92, R(0.9, 1.7), 0.16); },
    zombieSee(o) { // «¡!»: gruñido que se corta y sube, con golpe grave
      groan(o, 118, 0.75, 0.24);
      tone(Object.assign({}, o, { type: 'sine', freq: 196, freqEnd: 98, dur: 0.5, vol: 0.12, priority: 2 }));
    },
    zombieHear(o) { groan(o, 104, 0.55, 0.13); }, // «?»: murmullo corto
    zombieChase(o) { groan(o, o.kind === 'rapido' ? 138 : 108, R(0.7, 1.1), 0.2); },
    zombieDown(o) {
      noiseHit(Object.assign({}, o, { dur: 0.3, freq: 300, filterType: 'lowpass', vol: 0.3, maxDistance: 900 }));
      groan(o, 84, 0.8, 0.15);
    },
    zombieDie(o) {
      groan(o, 76, 1.15, 0.2);
      noiseHit(Object.assign({}, o, { dur: 0.42, delay: 0.08, freq: 240, filterType: 'lowpass', vol: 0.26, maxDistance: 950 }));
    },
    headHit(o) {
      noiseHit(Object.assign({}, o, { dur: 0.16, freq: 900, freqEnd: 300, q: 1.1, vol: 0.34, priority: 2 }));
      tone(Object.assign({}, o, { type: 'sine', freq: 150, freqEnd: 55, dur: 0.3, vol: 0.3, priority: 2 }));
    },
    meleeSwing(o) { noiseHit(Object.assign({}, o, { dur: 0.18, freq: 1500, freqEnd: 620, q: 1.6, vol: 0.09 })); },
    meleeHit(o) {
      EVENTS.meleeSwing(o);
      noiseHit(Object.assign({}, o, { dur: 0.15, delay: 0.05, freq: 520, filterType: 'lowpass', vol: 0.3, maxDistance: 950 }));
      tone(Object.assign({}, o, { type: 'sine', freq: 118, freqEnd: 60, dur: 0.22, delay: 0.05, vol: 0.24 }));
    },
    rhythmPerfect(o) {
      EVENTS.meleeHit(o);
      tone(Object.assign({}, o, { type: 'triangle', freq: 988, dur: 0.22, delay: 0.06, vol: 0.1, priority: 2 }));
      tone(Object.assign({}, o, { type: 'triangle', freq: 1319, dur: 0.3, delay: 0.13, vol: 0.09, priority: 2 }));
    },
    rhythmGood(o) {
      EVENTS.meleeHit(o);
      tone(Object.assign({}, o, { type: 'triangle', freq: 784, dur: 0.18, delay: 0.06, vol: 0.07 }));
    },
    rhythmBad(o) { // empujón flojo: roce y queja
      noiseHit(Object.assign({}, o, { dur: 0.2, freq: 800, freqEnd: 420, q: 1, vol: 0.14 }));
      tone(Object.assign({}, o, { type: 'sine', freq: 220, freqEnd: 165, dur: 0.2, vol: 0.05 }));
    },
    shove(o) { noiseHit(Object.assign({}, o, { dur: 0.24, freq: 650, freqEnd: 300, q: 0.8, vol: 0.2 })); },
    bite(o) {
      noiseHit(Object.assign({}, o, { dur: 0.14, freq: 1900, q: 1.2, vol: 0.26, priority: 3 }));
      tone(Object.assign({}, o, { type: 'sawtooth', freq: 330, freqEnd: 180, dur: 0.34, vol: 0.13,
        filterFreq: 1400, priority: 3 }));
      groan(o, 126, 0.6, 0.18);
    },
    hurt(o) { EVENTS.bite(o); },
    shot(o) {
      noiseHit(Object.assign({}, o, { dur: 0.32, freq: 3200, freqEnd: 500, filterType: 'highpass',
        q: 0.4, vol: 0.65, maxDistance: 2600, echo: 0.85, priority: 3 }));
      noiseHit(Object.assign({}, o, { dur: 0.5, brown: true, freq: 420, filterType: 'lowpass',
        vol: 0.6, maxDistance: 2600, echo: 0.7, priority: 3 }));
      tone(Object.assign({}, o, { type: 'sine', freq: 92, freqEnd: 40, dur: 0.42, vol: 0.42,
        maxDistance: 2600, priority: 3 }));
      tone(Object.assign({}, o, { type: 'square', freq: 2500, dur: 0.06, delay: 0.24, vol: 0.04, filterFreq: 5000 }));
    },
    dryFire(o) {
      tone(Object.assign({}, o, { type: 'square', freq: 1700, dur: 0.045, vol: 0.06, filterFreq: 3600 }));
      noiseHit(Object.assign({}, o, { dur: 0.05, delay: 0.04, freq: 2200, q: 2, vol: 0.05 }));
    },
    bikeMount(o) {
      tone(Object.assign({}, o, { type: 'square', freq: 2200, dur: 0.07, vol: 0.045, filterFreq: 4200 }));
      noiseHit(Object.assign({}, o, { dur: 0.18, delay: 0.06, freq: 1000, q: 1, vol: 0.08 }));
    },
    bikeFall(o) {
      noiseHit(Object.assign({}, o, { dur: 0.4, freq: 1500, freqEnd: 350, q: 0.8, vol: 0.3, echo: 0.3, priority: 2 }));
      tone(Object.assign({}, o, { type: 'triangle', freq: 620, freqEnd: 240, dur: 0.5, vol: 0.1 }));
      EVENTS.hurt(o);
    },
    chainClick(o) { tone(Object.assign({}, o, { type: 'square', freq: R(2600, 3400), dur: 0.03, vol: 0.025, filterFreq: 5200 })); },
    flashlight(o) {
      tone(Object.assign({}, o, { type: 'square', freq: o.on ? 1900 : 1400, dur: 0.045, vol: 0.055, filterFreq: 4200 }));
    },
    rest(o) { // acostarse: tela, respiración que baja y el mundo se aleja
      noiseHit(Object.assign({}, o, { dur: 0.9, freq: 900, freqEnd: 450, q: 0.5, vol: 0.1, attack: 0.25 }));
      tone(Object.assign({}, o, { type: 'sine', freq: 262, freqEnd: 196, dur: 1.5, delay: 0.25, vol: 0.07, attack: 0.4 }));
      tone(Object.assign({}, o, { type: 'sine', freq: 392, freqEnd: 294, dur: 1.4, delay: 0.55, vol: 0.045, attack: 0.4 }));
    },
    wake(o) {
      [392, 523].forEach((f, i) => tone(Object.assign({}, o, { type: 'triangle', freq: f,
        dur: 0.5, delay: i * 0.16, vol: 0.07, attack: 0.08 })));
      noiseHit(Object.assign({}, o, { dur: 0.5, freq: 1200, q: 0.5, vol: 0.05, attack: 0.15 }));
    },
    objective(o) {
      [659, 880].forEach((f, i) => tone(Object.assign({}, o, { type: 'triangle', freq: f,
        dur: 0.42, delay: i * 0.13, vol: 0.09 })));
    },
    discovered(o) { tone(Object.assign({}, o, { type: 'triangle', freq: 587, dur: 0.3, vol: 0.06 })); },
    levelUp(o) {
      [523, 659, 784, 1047].forEach((f, i) => tone(Object.assign({}, o, { type: 'triangle', freq: f,
        dur: 0.36, delay: i * 0.09, vol: 0.07 })));
    },
    horde(o) { // coro lejano: varios gemidos desfasados + golpe grave
      for (let i = 0; i < 5; i++) {
        groan(Object.assign({}, o, { seed: i * 7 + 3, delay: i * R(0.14, 0.3), maxDistance: 3200 }),
          R(66, 96), R(1.2, 2), 0.17);
      }
      tone(Object.assign({}, o, { type: 'sine', freq: 65, freqEnd: 44, dur: 1.6, vol: 0.2, priority: 2 }));
    },
    thunder(o) {
      noiseHit(Object.assign({}, o, { dur: 2.6, brown: true, freq: 260, freqEnd: 70,
        filterType: 'lowpass', vol: 0.5, attack: 0.06, echo: 0.5, priority: 2 }));
      noiseHit(Object.assign({}, o, { dur: 0.5, freq: 2400, filterType: 'highpass', vol: 0.14, echo: 0.4 }));
    },
    talk(o) { // murmullo humano breve, sin palabras
      for (let i = 0; i < 3; i++) tone(Object.assign({}, o, { type: 'triangle',
        freq: R(150, 230), freqEnd: R(120, 180), dur: 0.16, delay: i * 0.17, vol: 0.055, maxDistance: 620 }));
    },
    companionJoin(o) { EVENTS.talk(o); EVENTS.objective(o); },
    companionFlee(o) {
      tone(Object.assign({}, o, { type: 'sawtooth', freq: 440, freqEnd: 660, dur: 0.3, vol: 0.07, filterFreq: 1600 }));
      EVENTS.talk(o);
    },
    breath(o) { // jadeo con cansancio/salud baja
      noiseHit(Object.assign({}, o, { dur: 0.5, freq: 1000, freqEnd: 650, q: 0.6, vol: 0.09, attack: 0.16 }));
      noiseHit(Object.assign({}, o, { dur: 0.42, delay: 0.55, freq: 850, freqEnd: 600, q: 0.6, vol: 0.07, attack: 0.14 }));
    },
    infected(o) {
      tone(Object.assign({}, o, { type: 'sine', freq: 233, freqEnd: 175, dur: 0.9, vol: 0.11, attack: 0.1 }));
      tone(Object.assign({}, o, { type: 'sine', freq: 466, freqEnd: 350, dur: 0.8, delay: 0.1, vol: 0.04 }));
    },
    death(o) {
      tone(Object.assign({}, o, { type: 'sine', freq: 147, freqEnd: 49, dur: 2.4, vol: 0.26, attack: 0.05, priority: 3 }));
      noiseHit(Object.assign({}, o, { dur: 1.6, brown: true, freq: 300, freqEnd: 80,
        filterType: 'lowpass', vol: 0.24, attack: 0.2, priority: 3 }));
    },
    birdFlush(o) { // bandada que sale: aleteo y chillidos cortos, discreto
      for (let i = 0; i < 4; i++) noiseHit(Object.assign({}, o, { dur: 0.13, delay: i * 0.07,
        freq: R(1100, 1700), freqEnd: 700, q: 0.8, vol: 0.07, maxDistance: 900 }));
      for (let i = 0; i < 3; i++) tone(Object.assign({}, o, { type: 'sine',
        freq: R(2800, 3900), freqEnd: R(2100, 2700), dur: 0.11, delay: 0.04 + i * 0.13,
        vol: 0.045, maxDistance: 900 }));
    },
    animalFlee(o) { // roce de hierba y, según especie, un sonido breve
      noiseHit(Object.assign({}, o, { dur: 0.32, freq: R(1500, 2300), freqEnd: 800,
        q: 0.6, vol: 0.06, maxDistance: 620 }));
      if (o.kind === 'gato') tone(Object.assign({}, o, { type: 'sawtooth', freq: 620,
        freqEnd: 880, dur: 0.22, delay: 0.05, vol: 0.028, filterFreq: 1800, maxDistance: 620 }));
      else if (o.kind === 'rata') tone(Object.assign({}, o, { type: 'sine', freq: R(3400, 4200),
        freqEnd: 2600, dur: 0.09, delay: 0.03, vol: 0.03, maxDistance: 520 }));
      else for (let i = 0; i < 3; i++) noiseHit(Object.assign({}, o, { dur: 0.07,
        delay: i * 0.16, freq: 700, filterType: 'lowpass', vol: 0.05, maxDistance: 620 }));
    },
    ui(o) { tone(Object.assign({}, o, { type: 'triangle', freq: 740, dur: 0.09, vol: 0.045 })); },
    paper(o) { noiseHit(Object.assign({}, o, { dur: 0.22, freq: 2600, q: 0.5, vol: 0.05 })); },
  };
  function event(name, opts) {
    if (!ctx || !unlocked || muted) return false;
    const fn = EVENTS[name]; if (!fn) return false;
    try { fn(opts || {}); return true; } catch (e) { return false; }
  }

  // ---------- Ambientación continua + música generativa ----------
  function setLoop(loop, value, tc) {
    if (!loop) return;
    loop.gain.gain.setTargetAtTime(clamp(value, 0, 0.6), ctx.currentTime, tc || 0.7);
  }
  function birdChirp() {
    const pan = R(-0.8, 0.8), f = R(2400, 4200);
    for (let i = 0; i < 2 + Math.floor(rnd() * 3); i++) {
      tone({ type: 'sine', freq: f * R(0.92, 1.12), freqEnd: f * R(0.75, 0.95),
        dur: 0.13, delay: i * 0.16, vol: 0.028, pan });
    }
  }
  function cricket() {
    const pan = R(-0.85, 0.85);
    for (let i = 0; i < 5; i++) tone({ type: 'sine', freq: R(4200, 4800), dur: 0.045,
      delay: i * 0.075, vol: 0.016, pan });
  }
  function drip() {
    tone({ type: 'sine', freq: R(900, 1400), freqEnd: R(420, 620), dur: 0.16,
      vol: 0.035, pan: R(-0.7, 0.7), echo: 0.35 });
  }
  function crackle(fire) {
    noiseHit({ x: fire.x, y: fire.y, dur: R(0.03, 0.09), freq: R(1400, 3400), q: 1.6,
      vol: R(0.05, 0.16), maxDistance: 820 });
    if (rnd() < 0.3) tone({ x: fire.x, y: fire.y, type: 'sine', freq: R(180, 320),
      freqEnd: 90, dur: 0.12, vol: 0.05, maxDistance: 820 });
  }
  function heartbeat(intensity) {
    const v = 0.1 + intensity * 0.22;
    tone({ type: 'sine', freq: 58, freqEnd: 42, dur: 0.16, vol: v, priority: 2 });
    tone({ type: 'sine', freq: 52, freqEnd: 40, dur: 0.13, delay: 0.21, vol: v * 0.7, priority: 2 });
  }
  const SCALE = [110, 130.81, 146.83, 164.81, 196, 220, 261.63]; // La menor
  function musicNote(tension) {
    // Pad grave y nota suelta: en calma casi nada; con peligro, pulso y
    // disonancia suave (segunda menor) que aprieta sin convertirse en arcade.
    const base = SCALE[Math.floor(rnd() * 4)];
    const vol = 0.012 + tension * 0.075;
    tone({ music: true, type: 'triangle', freq: base, dur: 5.5, vol, attack: 1.6, filterFreq: 700 });
    tone({ music: true, type: 'sine', freq: base * 1.5, dur: 5, delay: 0.4, vol: vol * 0.55, attack: 1.8 });
    if (tension > 0.25) {
      tone({ music: true, type: 'sine', freq: SCALE[3 + Math.floor(rnd() * 4)],
        dur: 2.6, delay: R(0.6, 1.6), vol: vol * 0.8, attack: 0.5 });
    }
    if (tension > 0.55) {
      tone({ music: true, type: 'sawtooth', freq: base * 2 * 1.059, dur: 3.4,
        delay: 0.8, vol: vol * 0.32, attack: 1.2, filterFreq: 900 });
      for (let i = 0; i < 4; i++) tone({ music: true, type: 'sine', freq: 55,
        freqEnd: 41, dur: 0.22, delay: i * (1.05 - tension * 0.35), vol: 0.05 + tension * 0.08 });
    }
  }
  function update(next, dt) {
    if (next) state = Object.assign({}, state, next);
    if (!ctx || !unlocked || !loops) return;
    schedT += dt || 0;
    if (schedT < 0.09) return;
    const step = schedT; schedT = 0;
    const paused = state.paused || muted;
    const mix = L.weatherAudioMix
      ? L.weatherAudioMix(state.weather, { inside: state.inside, night: state.night })
      : { rain: 0, wind: 0.14, snow: 0, fog: 0, room: 0, birds: 0, crickets: 0 };
    const duck = paused ? 0.12 : 1;
    setLoop(loops.rain, mix.rain * 0.16 * duck);
    setLoop(loops.rainLow, mix.rain * 0.1 * duck);
    loops.rain.filter.frequency.setTargetAtTime(state.inside ? 1100 : 2600, ctx.currentTime, 0.8);
    setLoop(loops.wind, (0.018 + mix.wind * 0.075) * duck);
    loops.wind.filter.frequency.setTargetAtTime(
      (state.inside ? 260 : 420) + mix.wind * 260, ctx.currentTime, 0.8);
    setLoop(loops.snow, mix.snow * 0.035 * duck);
    setLoop(loops.fog, mix.fog * 0.045 * duck);
    setLoop(loops.room, mix.room * 0.05 * duck);
    // Fuego cercano y agua (río/costa): posicionales con paneo.
    let fireGain = 0;
    if (state.fire) {
      const sp = spatial({ x: state.fire.x, y: state.fire.y, maxDistance: 850 });
      fireGain = sp.gain * 0.14 * duck;
      if (loops.fire.pan) loops.fire.pan.pan.setTargetAtTime(sp.pan, ctx.currentTime, 0.2);
      crackleT -= step;
      if (!paused && sp.gain > 0.04 && crackleT <= 0) {
        crackleT = R(0.08, 0.5) / Math.max(0.25, sp.gain);
        crackle(state.fire);
      }
    }
    setLoop(loops.fire, fireGain, 0.25);
    const waterGain = clamp(1 - state.water / 900, 0, 1) * (state.inside ? 0.25 : 1);
    setLoop(loops.water, waterGain * 0.07 * duck, 0.4);
    // Ruedas de bici/patines según velocidad y superficie.
    const rollF = clamp(state.bikeSpeed / 330, 0, 1);
    const surfF = { asphalt: 1, concrete: 0.9, gravel: 1.35, dirt: 0.7, grass: 0.45,
      leaves: 0.8, sand: 0.5, wood: 1.1, tile: 0.9, stone: 1, water: 1.2 }[state.surface] || 0.8;
    setLoop(loops.roll, paused ? 0 : rollF * 0.11 * surfF, 0.12);
    loops.roll.filter.frequency.setTargetAtTime(
      (state.bikeKind === 'patines' ? 1500 : 850) * surfF + rollF * 500, ctx.currentTime, 0.15);
    if (!paused && rollF > 0.25) {
      chainT -= step * rollF;
      if (chainT <= 0) { chainT = R(0.5, 1.4); event(state.bikeKind === 'patines' ? 'chainClick' : 'chainClick', {}); }
    }
    if (paused) return;
    // Vida pequeña: pájaros de día, grillos de noche, gotas en niebla/interior.
    birdT -= step;
    if (mix.birds > 0 && birdT <= 0) { birdT = R(2.5, 9) / mix.birds; birdChirp(); }
    cricketT -= step;
    if (mix.crickets > 0 && cricketT <= 0) { cricketT = R(0.5, 1.8) / mix.crickets; cricket(); }
    dripT -= step;
    if ((mix.fog > 0.2 || (state.inside && mix.rain > 0.1)) && dripT <= 0) {
      dripT = R(2, 7); drip();
    }
    // Latido y respiración: salud baja, cansancio o peligro pegado.
    const heartI = clamp(Math.max(
      state.health < 45 ? (45 - state.health) / 45 : 0,
      state.fatigue > 80 ? (state.fatigue - 80) / 20 * 0.7 : 0,
      state.tension > 0.72 ? (state.tension - 0.72) / 0.28 : 0), 0, 1);
    heartT -= step;
    if (heartI > 0.08 && heartT <= 0) {
      heartT = 1.05 - heartI * 0.42; heartbeat(heartI);
    }
    breathT -= step;
    if ((state.fatigue > 84 || state.health < 30) && breathT <= 0) {
      breathT = R(2.6, 4.2); event('breath', {});
    }
    // Música generativa: silencio en calma, tensión cuando vienen.
    musicT -= step;
    if (musicT <= 0) {
      musicT = state.tension < 0.12 ? R(9, 16) : R(4.5, 7.5) - state.tension * 2;
      if (state.tension >= 0.08 || rnd() < 0.4) musicNote(state.tension);
    }
    if (musicBus) musicBus.gain.setTargetAtTime(0.32 + state.tension * 0.55, ctx.currentTime, 0.8);
  }

  if (root.document && root.document.addEventListener) {
    root.document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (root.document.hidden) ctx.suspend();
      else if (unlocked) ctx.resume();
    });
  }

  root.QueVienenAudio = {
    unlock, event, update,
    setListener(x, y, angle) { listener = { x, y, angle }; },
    setMuted, toggleMute, setVolume,
    isMuted: () => muted, getVolume: () => volume,
    isUnlocked: () => unlocked,
    _voices: () => voices, _maxVoices: MAX_VOICES,
    _groanFiles: GROAN_FILES.slice(), _groansLoaded: () => groanBuffers.length,
    _events: Object.keys(EVENTS),
  };
})(typeof window !== 'undefined' ? window : globalThis);
