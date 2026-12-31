// ¡Que vienen! 4.0 — sonido WebAudio procedural + gemidos grabados CC0
// (assets/audio/, créditos en CREDITOS.md). Arranca tras gesto del jugador.
(function (root) {
  'use strict';
  const GROAN_FILES = ['assets/audio/gemido-1.ogg', 'assets/audio/gemido-2.ogg',
    'assets/audio/gemido-20.ogg', 'assets/audio/gemido-21.ogg', 'assets/audio/gemido-moan.ogg'];
  let ctx = null, master = null, muted = false, volume = 0.8, groans = [], voices = 0;
  const MAX_VOICES = 18;
  try {
    muted = root.localStorage && root.localStorage.getItem('qv4-muted') === '1';
    const v = root.localStorage && parseFloat(root.localStorage.getItem('qv4-vol'));
    if (!isNaN(v)) volume = Math.max(0, Math.min(1, v));
  } catch (e) { /* sin storage */ }
  function ensure() {
    if (ctx) { if (ctx.resume) ctx.resume(); return true; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : volume;
    master.connect(ctx.destination);
    if (root.fetch && ctx.decodeAudioData) {
      GROAN_FILES.forEach(function (f) {
        root.fetch(f).then(r => r.arrayBuffer()).then(buf => ctx.decodeAudioData(buf))
          .then(decoded => { groans.push(decoded); }).catch(() => { /* síntesis de reserva */ });
      });
    }
    return true;
  }
  function env(node, t0, peak, dur) {
    node.gain.setValueAtTime(0.0001, t0);
    node.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + 0.02);
    node.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }
  function tone(freq, dur, type, peak, slideTo, pan) {
    if (!ctx || voices >= MAX_VOICES) return;
    voices++;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env(g, t0, peak || 0.12, dur);
    let out = g;
    if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
    osc.connect(g); out.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
    osc.onended = function () { voices--; };
  }
  function noiseBurst(dur, peak, filterFreq, pan) {
    if (!ctx || voices >= MAX_VOICES) return;
    voices++;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = filterFreq || 900;
    const g = ctx.createGain(); env(g, t0, peak || 0.15, dur);
    let out = g;
    if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
    src.connect(filter); filter.connect(g); out.connect(master);
    src.start(t0);
    src.onended = function () { voices--; };
  }
  function groan(distance, pan) {
    if (!ctx) return;
    const gain = Math.max(0.02, 0.5 / (1 + (distance || 0)));
    if (groans.length && voices < MAX_VOICES) {
      voices++;
      const src = ctx.createBufferSource();
      src.buffer = groans[Math.floor(Math.random() * groans.length)];
      src.playbackRate.value = 0.85 + Math.random() * 0.35;
      const g = ctx.createGain(); g.gain.value = gain;
      let out = g;
      if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); out = p; }
      src.connect(g); out.connect(master); src.start();
      src.onended = function () { voices--; };
    } else {
      // síntesis de garganta de reserva
      tone(82 + Math.random() * 30, 0.9, 'sawtooth', gain * 0.5, 55, pan);
      tone(123, 0.7, 'triangle', gain * 0.3, 70, pan);
    }
  }
  const EVENTS = {
    paso: () => noiseBurst(0.09, 0.05, 500),
    puerta: () => { tone(180, 0.25, 'triangle', 0.06, 120); noiseBurst(0.15, 0.04, 700); },
    ventana: () => { noiseBurst(0.3, 0.1, 1800); tone(660, 0.2, 'sine', 0.04, 440); },
    registrar: () => { noiseBurst(0.25, 0.07, 1200); tone(320, 0.12, 'triangle', 0.04); },
    recoger: () => tone(620, 0.14, 'sine', 0.09, 880),
    hablar: () => { tone(240, 0.12, 'triangle', 0.06, 200); setTimeout(() => tone(280, 0.12, 'triangle', 0.05, 220), 140); },
    martillo: () => { for (let i = 0; i < 4; i++) setTimeout(() => noiseBurst(0.08, 0.16, 2400), i * 260); },
    golpe: () => { noiseBurst(0.16, 0.2, 600); tone(90, 0.2, 'sine', 0.18, 50); },
    perfecto: () => { tone(880, 0.18, 'sine', 0.1, 1320); noiseBurst(0.12, 0.12, 900); },
    fallo: () => { tone(160, 0.35, 'sawtooth', 0.1, 80); groan(0, 0); },
    esquiva: () => noiseBurst(0.22, 0.08, 1600),
    empuje: () => { noiseBurst(0.25, 0.14, 500); tone(110, 0.25, 'triangle', 0.1, 70); },
    disparo: () => { noiseBurst(0.35, 0.32, 3200); tone(70, 0.4, 'sine', 0.22, 40); setTimeout(() => groan(2, 0.3), 500); },
    barricadaGolpe: () => noiseBurst(0.18, 0.14, 800),
    alarma: () => { tone(988, 0.16, 'square', 0.05); setTimeout(() => tone(988, 0.16, 'square', 0.05), 200); },
    latido: () => { tone(55, 0.16, 'sine', 0.2, 40); setTimeout(() => tone(50, 0.14, 'sine', 0.14, 38), 220); },
    comer: () => noiseBurst(0.2, 0.06, 1000),
    curar: () => tone(520, 0.25, 'sine', 0.07, 780),
    linterna: () => tone(1400, 0.05, 'square', 0.04),
    muerte: () => { tone(220, 1.4, 'triangle', 0.14, 55); groan(1, 0); },
    amanecer: () => { tone(523, 0.5, 'sine', 0.05); setTimeout(() => tone(659, 0.6, 'sine', 0.05), 300); },
  };
  let ambienceTimer = null, ambienceState = { daylight: 1, inside: true, danger: 0 };
  function ambience(state) {
    ambienceState = state || ambienceState;
    if (!ctx || ambienceTimer) return;
    ambienceTimer = setInterval(function () {
      if (!ctx || muted) return;
      const s = ambienceState;
      if (s.danger > 0 && Math.random() < 0.75) groan(s.danger, Math.random() * 1.6 - 0.8);
      else if (s.daylight > 0.4 && !s.inside && Math.random() < 0.4) tone(2400 + Math.random() * 1200, 0.12, 'sine', 0.015, 1800); // pájaros
      else if (s.daylight < 0.15 && Math.random() < 0.35) tone(4200, 0.08, 'sine', 0.012); // grillos
      if (s.danger > 0 && s.danger <= 2) EVENTS.latido();
    }, 3400);
  }
  root.QueVienenAudio = {
    start: ensure,
    event: function (name, opts) { if (ensure() && EVENTS[name]) EVENTS[name](opts || {}); },
    groan: function (distance, pan) { if (ensure()) groan(distance, pan); },
    ambience,
    setMuted: function (m) {
      muted = !!m;
      if (master) master.gain.value = muted ? 0 : volume;
      try { root.localStorage.setItem('qv4-muted', muted ? '1' : '0'); } catch (e) {}
      return muted;
    },
    isMuted: () => muted,
    setVolume: function (v) {
      volume = Math.max(0, Math.min(1, v));
      if (master && !muted) master.gain.value = volume;
      try { root.localStorage.setItem('qv4-vol', String(volume)); } catch (e) {}
      return volume;
    },
    getVolume: () => volume,
    groanFiles: GROAN_FILES.slice(),
    _voices: () => voices,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.QueVienenAudio;
})(typeof window !== 'undefined' ? window : globalThis);
