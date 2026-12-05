/*
 * The House of Yog — ambient soundscape
 * ------------------------------------------------------------
 * Everything here is synthesised live with the Web Audio API.
 * No audio files are needed, and the sound never loops or repeats.
 *
 *   • Waves          (slow swells that rise, break and wash back)
 *   • Singing bowls  (struck every so often, in a calm pentatonic set)
 *   • Temple bells   (rare by day, more often in the night/aarti sections)
 */
(() => {
  "use strict";
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { window.HOYSound = null; return; }

  const BOWL_ROOT = 196;                      // G3: the lowest bowl
  const BOWL_RATIOS = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2]; // a soft major pentatonic
  const MASTER_LEVEL = 1.3;
  const BOWL_EVERY = [10, 18];                // seconds between bowls (random within)
  const BELL_EVERY_DAY = [28, 50];            // seconds between bells in daytime sections

  let ctx, master, reverbSend, bellBus, waveScene, foamScene;
  let waveGain, waveFilter, foamGain;
  let built = false, on = false, timer = null;
  let nextWave = 0, nextBowl = 0, nextBell = 0;
  let night = 0;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function noiseBuffer(seconds, brown) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        if (brown) { last = (last + 0.02 * white) / 1.02; d[i] = last * 3.5; }
        else d[i] = white;
      }
      const fade = Math.floor(ctx.sampleRate * 0.5); // seamless loop
      for (let i = 0; i < fade; i++) {
        const k = i / fade;
        d[i] = d[i] * k + d[len - fade + i] * (1 - k);
      }
    }
    return buf;
  }

  function impulse(seconds, decay) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  /* iPhone/iPad: Web Audio is muted by the silent switch unless the page
     declares itself as media playback. Must run inside the click. */
  let unlocked = false;
  function unlockIOS() {
    if (unlocked) return;
    unlocked = true;
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* ignore */ }
    try {
      // a tiny silent looping <audio> switches older iOS into playback mode
      const rate = 8000, n = rate / 2, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
      const w = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
      w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt ");
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
      w(36, "data"); v.setUint32(40, n * 2, true);
      const el = new Audio(URL.createObjectURL(new Blob([buf], { type: "audio/wav" })));
      el.loop = true; el.setAttribute("playsinline", ""); el.volume = 0.01;
      const pr = el.play(); if (pr && pr.catch) pr.catch(() => {});
    } catch { /* ignore */ }
  }

  function build() {
    ctx = new AC();

    master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20; comp.ratio.value = 3; comp.attack.value = 0.05; comp.release.value = 0.4;
    master.connect(comp).connect(ctx.destination);

    // long, soft space for the bowls and bells to bloom into
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(6, 2.6);
    const wet = ctx.createGain(); wet.gain.value = 0.65;
    reverb.connect(wet).connect(master);
    reverbSend = reverb;

    bellBus = ctx.createGain();
    bellBus.connect(master);
    const bSend = ctx.createGain(); bSend.gain.value = 0.9;
    bellBus.connect(bSend).connect(reverbSend);

    // waves: deep rolling body …
    const body = ctx.createBufferSource();
    body.buffer = noiseBuffer(9, true);
    body.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 50;
    waveFilter = ctx.createBiquadFilter(); waveFilter.type = "lowpass"; waveFilter.frequency.value = 320; waveFilter.Q.value = 0.4;
    waveGain = ctx.createGain(); waveGain.gain.value = 0.05;
    waveScene = ctx.createGain(); waveScene.gain.value = 1;
    body.connect(hp).connect(waveFilter).connect(waveGain).connect(waveScene).connect(master);
    const waveSend = ctx.createGain(); waveSend.gain.value = 0.15;
    waveScene.connect(waveSend).connect(reverbSend);
    body.start();

    // … and the foamy hiss as each wave washes over the sand
    const foam = ctx.createBufferSource();
    foam.buffer = noiseBuffer(7, false);
    foam.loop = true;
    const fBand = ctx.createBiquadFilter(); fBand.type = "bandpass"; fBand.frequency.value = 2400; fBand.Q.value = 0.5;
    const fLow = ctx.createBiquadFilter(); fLow.type = "lowpass"; fLow.frequency.value = 6000;
    foamGain = ctx.createGain(); foamGain.gain.value = 0.001;
    foamScene = ctx.createGain(); foamScene.gain.value = 1;
    foam.connect(fBand).connect(fLow).connect(foamGain).connect(foamScene).connect(master);
    foam.start();

    document.addEventListener("visibilitychange", () => {
      if (!on) return;
      if (document.hidden) ctx.suspend();
      else ctx.resume();
    });
    built = true;
  }

  /* one wave: swell → break → wash back. Returns its length in seconds. */
  function wave(t) {
    const len = rnd(8, 13);
    const crest = t + len * rnd(0.38, 0.48);
    const peak = rnd(0.16, 0.26);
    const g = waveGain.gain, f = waveFilter.frequency, h = foamGain.gain;

    g.setValueAtTime(0.05, t);
    g.linearRampToValueAtTime(peak, crest);
    g.linearRampToValueAtTime(peak * 0.55, crest + len * 0.18);
    g.linearRampToValueAtTime(0.05, t + len);

    f.setValueAtTime(300, t);
    f.linearRampToValueAtTime(rnd(1100, 1600), crest);
    f.linearRampToValueAtTime(420, crest + len * 0.3);
    f.linearRampToValueAtTime(300, t + len);

    const foamPeak = peak * rnd(0.12, 0.2);
    h.setValueAtTime(0.001, t);
    h.linearRampToValueAtTime(0.002, crest - 0.6);
    h.linearRampToValueAtTime(foamPeak, crest + 0.5);
    h.linearRampToValueAtTime(foamPeak * 0.35, crest + len * 0.25);
    h.linearRampToValueAtTime(0.001, t + len);
    return len;
  }

  /* singing bowl: inharmonic partials with a slow beating shimmer */
  function bowl(t, f, vol) {
    const parts = [[1, 1, 16], [2.71, 0.3, 10], [5.12, 0.1, 6], [8.21, 0.03, 3.5]];
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const dest = pan || bellBus;
    if (pan) { pan.pan.value = rnd(-0.5, 0.5); pan.connect(bellBus); }
    for (const [ratio, amp, decay] of parts) {
      for (const det of [1, 1.0028]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = f * ratio * det;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * amp * 0.5), t + 0.09); // a soft swell, not a sharp strike
        g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        o.connect(g).connect(dest);
        o.start(t);
        o.stop(t + decay + 0.1);
      }
    }
  }

  /* small brass temple bell, as rung during Ganga Aarti */
  function templeBell(t, vol) {
    const f = pick([880, 932, 988]);
    const parts = [[1, 1, 3.4], [2.4, 0.5, 2.3], [3.9, 0.35, 1.5], [5.4, 0.2, 0.9], [6.8, 0.12, 0.6]];
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const dest = pan || bellBus;
    if (pan) { pan.pan.value = rnd(-0.7, 0.7); pan.connect(bellBus); }
    for (const [ratio, amp, decay] of parts) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f * ratio * rnd(0.998, 1.002);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * amp), t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g).connect(dest);
      o.start(t);
      o.stop(t + decay + 0.1);
    }
  }

  function schedule() {
    const now = ctx.currentTime;
    if (nextWave < now - 1) nextWave = now + 0.1; // after the tab was hidden
    const ahead = now + 0.5;

    while (nextWave < ahead) nextWave += wave(nextWave);

    if (nextBowl < ahead) {
      const t = Math.max(now, nextBowl);
      const f = BOWL_ROOT * pick(BOWL_RATIOS);
      bowl(t, f, rnd(0.035, 0.05));
      // now and then a second, softer bowl answers the first
      if (Math.random() < 0.35) bowl(t + rnd(3, 5.5), BOWL_ROOT * pick(BOWL_RATIOS), rnd(0.02, 0.03));
      nextBowl = now + rnd(...BOWL_EVERY);
    }

    if (nextBell < ahead) {
      const t = Math.max(now, nextBell);
      const vol = 0.025 + 0.035 * night;
      const n = night > 0.4 && Math.random() < 0.6 ? 3 : 1; // aarti: little clusters of bells
      for (let i = 0; i < n; i++) templeBell(t + i * rnd(0.32, 0.45), vol);
      nextBell = night > 0.25 ? now + rnd(7, 13) / night : now + rnd(...BELL_EVERY_DAY);
    }
  }

  function ramp(param, value, time) {
    const now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(value, now + time);
  }

  const api = {
    isOn: () => on,
    start() {
      unlockIOS();
      if (!built) build();
      const r = ctx.resume(); if (r && r.catch) r.catch(() => {});
      if (on) return;
      on = true;
      const now = ctx.currentTime;
      nextWave = now + 0.2;
      nextBowl = now + 0.05;    // a single bowl to welcome the visitor
      nextBell = now + rnd(8, 14);
      ramp(master.gain, MASTER_LEVEL, 4);
      clearInterval(timer);
      timer = setInterval(schedule, 150);
      schedule();
    },
    stop() {
      if (!built || !on) return;
      on = false;
      ramp(master.gain, 0, 1.6);
      setTimeout(() => { if (!on) { clearInterval(timer); ctx.suspend(); } }, 1800);
    },
    toggle() { on ? api.stop() : api.start(); return on; },
    /* river: 0–1 how present the waves are · nightness: 0 = morning, 1 = night at the aarti */
    setScene({ river = 1, nightness = 0 } = {}) {
      if (!built) return;
      const wasDay = night <= 0.25;
      night = nightness;
      if (wasDay && night > 0.25) nextBell = Math.min(nextBell, ctx.currentTime + 2);
      ramp(waveScene.gain, 0.55 + 0.45 * river, 1.2);
      ramp(foamScene.gain, 0.5 + 0.5 * river, 1.2);
    },
    bowl() { if (on) bowl(ctx.currentTime + 0.02, BOWL_ROOT * 2, 0.05); },
    bell() { if (on) [0, 0.4, 0.8].forEach((d) => templeBell(ctx.currentTime + d, 0.07)); },
  };
  window.HOYSound = api;
})();
