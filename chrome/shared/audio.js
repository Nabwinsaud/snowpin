// All sounds are synthesized with the Web Audio API. Nothing plays before a user gesture.
(function () {
  const SP = (globalThis.SP = globalThis.SP || {});
  let ctx = null, master = null, volume = 0.5, on = true;
  let carolTimer = null, fireTimer = null, fireNodes = null;

  function unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.connect(ctx.destination);
      master.gain.value = on ? volume : 0;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function armGesture(target) {
    const h = () => { unlock(); };
    target.addEventListener('pointerdown', h, { capture: true, passive: true });
    target.addEventListener('keydown', h, { capture: true, passive: true });
  }

  function setVolume(v, enabled) {
    volume = v; on = enabled;
    if (master) master.gain.value = on ? volume : 0;
    if (!on) { stopCarol(); fire(false); }
  }

  const ready = () => ctx && on && ctx.state === 'running';

  function tone(freq, start, dur, o = {}) {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, start + dur);
    const peak = o.gain == null ? 0.25 : o.gain;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + (o.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g); g.connect(o.dest || master);
    osc.start(start); osc.stop(start + dur + 0.05);
    return osc;
  }

  let noiseBuf = null;
  function noise(start, dur, o = {}) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = o.filter || 'bandpass'; f.frequency.value = o.freq || 3000; f.Q.value = o.q || 1;
    const peak = o.gain == null ? 0.2 : o.gain;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(peak, start + (o.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(f); f.connect(g); g.connect(o.dest || master);
    src.start(start, Math.random() * 0.5); src.stop(start + dur + 0.05);
    return src;
  }

  const SOUNDS = {
    tink(t) {
      tone(2093, t, 0.25, { gain: 0.15 }); tone(3136, t, 0.18, { gain: 0.08 });
    },
    bells(t) {
      for (let i = 0; i < 14; i++) {
        const s = t + i * 0.11 + Math.random() * 0.03;
        noise(s, 0.12, { freq: 7000 + Math.random() * 2500, q: 6, gain: 0.12 });
        tone(2600 + Math.random() * 900, s, 0.16, { gain: 0.05, type: 'triangle' });
      }
    },
    pop(t) { tone(500, t, 0.12, { slide: 1200, gain: 0.2 }); },
    boom(t) {
      noise(t, 1.2, { filter: 'lowpass', freq: 400, q: 0.7, gain: 0.5, attack: 0.01 });
      tone(90, t, 0.6, { slide: 40, gain: 0.3 });
      for (let i = 0; i < 6; i++) noise(t + 0.25 + Math.random() * 0.6, 0.06, { freq: 5000, q: 3, gain: 0.08 });
    },
    chime(t) {
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.09, 0.7, { gain: 0.12, type: 'triangle' }));
    },
    splat(t) { noise(t, 0.18, { filter: 'lowpass', freq: 900, gain: 0.35 }); },
    whoosh(t) { noise(t, 0.5, { freq: 800, q: 0.6, gain: 0.15, attack: 0.15 }); },
    gift(t) {
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.07, 0.4, { gain: 0.12, type: 'triangle' }));
    }
  };

  function play(name) {
    if (!ready() || !SOUNDS[name]) return;
    SOUNDS[name](ctx.currentTime + 0.01);
  }

  // Public domain melodies. Format: NOTE/beats, R = rest.
  const CAROLS = {
    jingle: { title: 'Jingle Bells', bpm: 200, notes:
      'E4/1 E4/1 E4/2 E4/1 E4/1 E4/2 E4/1 G4/1 C4/1.5 D4/0.5 E4/4 ' +
      'F4/1 F4/1 F4/1.5 F4/0.5 F4/1 E4/1 E4/1 E4/0.5 E4/0.5 E4/1 D4/1 D4/1 E4/1 D4/2 G4/2 ' +
      'E4/1 E4/1 E4/2 E4/1 E4/1 E4/2 E4/1 G4/1 C4/1.5 D4/0.5 E4/4 ' +
      'F4/1 F4/1 F4/1.5 F4/0.5 F4/1 E4/1 E4/1 E4/0.5 E4/0.5 G4/1 G4/1 F4/1 D4/1 C4/4' },
    silent: { title: 'Silent Night', bpm: 100, notes:
      'G4/1.5 A4/0.5 G4/1 E4/3 G4/1.5 A4/0.5 G4/1 E4/3 D5/2 D5/1 B4/3 C5/2 C5/1 G4/3 ' +
      'A4/2 A4/1 C5/1.5 B4/0.5 A4/1 G4/1.5 A4/0.5 G4/1 E4/3 A4/2 A4/1 C5/1.5 B4/0.5 A4/1 ' +
      'G4/1.5 A4/0.5 G4/1 E4/3 D5/2 D5/1 F5/1.5 D5/0.5 B4/1 C5/3 E5/3 ' +
      'C5/1 G4/1 E4/1 G4/1.5 F4/0.5 D4/1 C4/6' },
    deck: { title: 'Deck the Halls', bpm: 150, notes:
      'G4/1.5 F4/0.5 E4/1 D4/1 C4/1 D4/1 E4/1 C4/1 D4/0.5 E4/0.5 F4/0.5 D4/0.5 E4/1.5 D4/0.5 C4/1 B3/1 C4/2 R/2 ' +
      'G4/1.5 F4/0.5 E4/1 D4/1 C4/1 D4/1 E4/1 C4/1 D4/0.5 E4/0.5 F4/0.5 D4/0.5 E4/1.5 D4/0.5 C4/1 B3/1 C4/2 R/2 ' +
      'D4/1.5 E4/0.5 F4/1 D4/1 E4/1.5 F4/0.5 G4/1 D4/1 E4/0.5 F#4/0.5 G4/1 A4/0.5 B4/0.5 C5/1 B4/1 A4/1 G4/2 R/2 ' +
      'G4/1.5 F4/0.5 E4/1 D4/1 C4/1 D4/1 E4/1 C4/1 A4/0.5 A4/0.5 A4/0.5 A4/0.5 G4/1.5 F4/0.5 E4/1 D4/1 C4/3' },
    wish: { title: 'We Wish You a Merry Christmas', bpm: 170, notes:
      'C4/1 F4/1 F4/0.5 G4/0.5 F4/0.5 E4/0.5 D4/1 D4/1 D4/1 G4/1 G4/0.5 A4/0.5 G4/0.5 F4/0.5 ' +
      'E4/1 C4/1 C4/1 A4/1 A4/0.5 Bb4/0.5 A4/0.5 G4/0.5 F4/1 D4/1 C4/0.5 C4/0.5 D4/1 G4/1 E4/1 F4/3' }
  };

  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freqOf(n) {
    const m = /^([A-G])([#b]?)(\d)$/.exec(n);
    if (!m) return 0;
    const midi = 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  let carolBus = null;
  function musicBox(freq, t, dur) {
    const dest = carolBus;
    tone(freq, t, Math.max(0.6, dur * 1.6), { gain: 0.16, type: 'sine', dest });
    tone(freq * 2, t, 0.5, { gain: 0.05, type: 'triangle', dest });
    tone(freq * 3.01, t, 0.25, { gain: 0.02, dest });
  }

  function playCarol(name, onEnd) {
    unlock(); stopCarol();
    const c = CAROLS[name];
    if (!c || !ctx) return;
    carolBus = ctx.createGain(); carolBus.connect(master);
    const beat = 60 / c.bpm;
    let t = ctx.currentTime + 0.1;
    for (const tok of c.notes.trim().split(/\s+/)) {
      const [n, b] = tok.split('/');
      const dur = parseFloat(b) * beat;
      if (n !== 'R' && on) musicBox(freqOf(n), t, dur);
      t += dur;
    }
    carolTimer = setTimeout(() => { carolTimer = null; onEnd && onEnd(); }, (t - ctx.currentTime) * 1000);
  }

  function stopCarol() {
    if (carolTimer) { clearTimeout(carolTimer); carolTimer = null; }
    // Scheduled notes can't be cancelled one by one; dropping their bus silences them.
    if (carolBus) { carolBus.disconnect(); carolBus = null; }
  }

  // Crackling fireplace: low rumble plus random pops.
  function fire(enable) {
    if (!enable) {
      if (fireTimer) clearInterval(fireTimer);
      fireTimer = null;
      if (fireNodes) { try { fireNodes.stop(); } catch (e) { /* already stopped */ } fireNodes = null; }
      return;
    }
    unlock();
    if (!ctx || fireTimer) return;
    const t = ctx.currentTime;
    fireNodes = noise(t, 36000, { filter: 'lowpass', freq: 250, q: 0.5, gain: 0.08, attack: 1 });
    fireTimer = setInterval(() => {
      if (!ready()) return;
      const n = 1 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        noise(ctx.currentTime + Math.random() * 0.25, 0.02 + Math.random() * 0.04,
          { freq: 1500 + Math.random() * 4000, q: 2, gain: 0.05 + Math.random() * 0.12 });
      }
    }, 280);
  }

  SP.Audio = { unlock, armGesture, setVolume, play, playCarol, stopCarol, fire, CAROLS };
})();
