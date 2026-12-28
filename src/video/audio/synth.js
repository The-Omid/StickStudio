'use strict';

// Deterministic offline procedural audio synthesizer. No samples, no network,
// no external dependencies and no human voice: music is instrumental, effects
// are physical/foley-like synthesis and ambiences are filtered noise/drones.

const registry = require('./registry');

const SR = 48000;

function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed() {
  let h = 2166136261;
  for (let i = 0; i < arguments.length; i++) {
    const s = String(arguments[i] === undefined ? '' : arguments[i]);
    for (let j = 0; j < s.length; j++) { h ^= s.charCodeAt(j); h = Math.imul(h, 16777619); }
  }
  return h >>> 0;
}

class Stereo {
  constructor(seconds) {
    this.sr = SR;
    this.n = Math.max(1, Math.ceil(seconds * SR));
    this.L = new Float32Array(this.n);
    this.R = new Float32Array(this.n);
  }
}

function clampSample(v) { return v > 1 ? 1 : (v < -1 ? -1 : v); }

function addSample(track, i, v, pan) {
  if (i < 0 || i >= track.n) return;
  const p = pan === undefined ? 0 : Math.max(-1, Math.min(1, pan));
  const lg = Math.cos((p + 1) * Math.PI / 4);
  const rg = Math.sin((p + 1) * Math.PI / 4);
  track.L[i] += v * lg;
  track.R[i] += v * rg;
}

function addMono(track, samples, startSec, gain, pan) {
  const start = Math.round((startSec || 0) * SR);
  const g = gain === undefined ? 1 : gain;
  for (let i = 0; i < samples.length; i++) addSample(track, start + i, samples[i] * g, pan);
}

function fadeEdges(samples, sr, fadeIn, fadeOut) {
  const fi = Math.min(samples.length, Math.round((fadeIn || 0) * sr));
  const fo = Math.min(samples.length, Math.round((fadeOut || 0) * sr));
  for (let i = 0; i < fi; i++) samples[i] *= i / Math.max(1, fi);
  for (let i = 0; i < fo; i++) samples[samples.length - 1 - i] *= i / Math.max(1, fo);
  return samples;
}

function addTone(out, sr, o) {
  const t0 = o.t0 || 0;
  const dur = Math.max(0.005, o.dur || 0.2);
  const start = Math.round(t0 * sr);
  const n = Math.min(out.length - Math.max(0, start), Math.round(dur * sr));
  if (n <= 0) return;
  const f0 = o.f0 === undefined ? 440 : o.f0;
  const f1 = o.f1 === undefined ? f0 : o.f1;
  const attack = Math.max(0.001, o.attack === undefined ? 0.008 : o.attack);
  const decay = o.decay === undefined ? null : o.decay;
  const release = o.release === undefined ? 0.05 : o.release;
  const curve = o.curve || 'exp';
  const type = o.type || 'sine';
  const gain = o.gain === undefined ? 0.4 : o.gain;
  const detune = o.detune || 0;
  const vibrato = o.vibrato || 0;
  const vibratoRate = o.vibratoRate || 5.5;
  let phase = 0;
  let phase2 = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const t = i / sr;
    const freq = curve === 'exp' ? f0 * Math.pow(f1 / Math.max(1, f0), u) : f0 + (f1 - f0) * u;
    const fm = freq * (1 + Math.sin(t * Math.PI * 2 * vibratoRate) * vibrato);
    phase += (2 * Math.PI * fm) / sr;
    if (detune) phase2 += (2 * Math.PI * fm * (1 + detune)) / sr;
    let s;
    const p = phase % (Math.PI * 2);
    if (type === 'sine') s = Math.sin(phase);
    else if (type === 'triangle') s = (2 / Math.PI) * Math.asin(Math.sin(phase));
    else if (type === 'saw') s = (2 / Math.PI) * (p > Math.PI ? p / Math.PI - 1.5 : p / Math.PI - 0.5) * Math.PI / 1.5;
    else if (type === 'square') s = Math.sin(phase) >= 0 ? 1 : -1;
    else s = Math.sin(phase) + 0.5 * Math.sin(phase2);
    if (detune) s = (s + Math.sin(phase2)) * 0.5;
    let env = 1;
    if (t < attack) env = t / attack;
    else if (decay !== null) env = Math.exp(-(t - attack) * decay);
    const left = dur - t;
    if (left < release) env *= Math.max(0, left / release);
    const fadeOutAtEnd = Math.min(1, (n - 1 - i) / Math.max(1, sr * 0.004));
    out[start + i] += s * env * gain * fadeOutAtEnd;
  }
}

function makeNoise(n, rnd) {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rnd() * 2 - 1;
  return out;
}

function filterLowpass(buf, sr, cutoff) {
  const alpha = 1 - Math.exp(-2 * Math.PI * cutoff / sr);
  let y = 0;
  for (let i = 0; i < buf.length; i++) { y += alpha * (buf[i] - y); buf[i] = y; }
  return buf;
}

function filterHighpass(buf, sr, cutoff) {
  const alpha = 1 - Math.exp(-2 * Math.PI * cutoff / sr);
  let y = 0;
  for (let i = 0; i < buf.length; i++) { y += alpha * (buf[i] - y); buf[i] = buf[i] - y; }
  return buf;
}

function filterBandpass(buf, sr, center, q) {
  const w0 = 2 * Math.PI * Math.max(20, center) / sr;
  const alpha = Math.sin(w0) / (2 * Math.max(0.5, q || 1));
  const b0 = alpha, b2 = -alpha, a0 = 1 + alpha, a1 = -2 * Math.cos(w0), a2 = 1 - alpha;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x0 = buf[i];
    const y0 = (b0 * x0 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
    buf[i] = y0;
  }
  return buf;
}

function addNoise(out, sr, o) {
  const t0 = o.t0 || 0;
  const dur = Math.max(0.005, o.dur || 0.2);
  const start = Math.round(t0 * sr);
  const n = Math.min(out.length - Math.max(0, start), Math.round(dur * sr));
  if (n <= 0) return;
  const rnd = o.rnd || mulberry32(hashSeed('noise', o.seed || 1, t0, dur));
  const buf = o.buf ? o.buf.subarray(0, Math.min(n, o.buf.length)) : makeNoise(n, rnd);
  if (o.filter === 'low') filterLowpass(buf, sr, o.freq || 500);
  else if (o.filter === 'high') filterHighpass(buf, sr, o.freq || 2000);
  else if (o.filter === 'band') filterBandpass(buf, sr, o.freq || 1000, o.q || 1.4);
  const gain = o.gain === undefined ? 0.25 : o.gain;
  const attack = o.attack === undefined ? 0.004 : o.attack;
  const decay = o.decay;
  let hp = 0;
  for (let i = 0; i < buf.length; i++) {
    const t = i / sr;
    let env = 1;
    if (t < attack) env = t / attack;
    else if (decay) env = Math.exp(-(t - attack) * decay);
    const tail = Math.min(1, (n - 1 - i) / Math.max(1, sr * 0.004));
    if (i >= n) break;
    out[start + i] += buf[i] * env * gain * tail;
  }
}

function addPing(out, sr, t0, freq, dur, gain, decay) {
  addTone(out, sr, { t0, dur, f0: freq, f1: freq * 0.995, type: 'sine', gain, attack: 0.002, decay: decay || 10, release: 0.02 });
  addTone(out, sr, { t0, dur: dur * 0.6, f0: freq * 2.02, f1: freq * 1.98, type: 'sine', gain: gain * 0.32, attack: 0.001, decay: (decay || 10) * 1.6, release: 0.01 });
}

function makeSfx(name, params, seed) {
  const rnd = mulberry32(hashSeed('sfx', name, seed || 1));
  const p = params || {};
  const sr = SR;
  const def = registry.SFX[name] || { dur: 0.6 };
  const dur = Number(p.dur) > 0 ? Number(p.dur) : def.dur;
  const out = new Float32Array(Math.ceil((dur + 0.15) * sr));
  const gain = p.intensity === undefined ? 1 : Math.max(0.2, Math.min(2, Number(p.intensity) || 1));
  const pitch = p.pitch === undefined ? 1 : Math.max(0.5, Math.min(2, Number(p.pitch) || 1));
  const g = gain;
  switch (name) {
    case 'impact':
    case 'thud':
    case 'hit': {
      const heavy = name === 'impact' || name === 'hit';
      addTone(out, sr, { t0: 0, dur: heavy ? 0.42 : 0.24, f0: 130 * pitch, f1: 38 * pitch, type: 'sine', gain: 0.75 * g, attack: 0.002, decay: heavy ? 6 : 10 });
      addNoise(out, sr, { t0: 0, dur: 0.13, gain: (heavy ? 0.48 : 0.28) * g, filter: 'low', freq: 480, decay: 22, rnd });
      if (heavy) addNoise(out, sr, { t0: 0, dur: 0.05, gain: 0.3 * g, filter: 'band', freq: 2200, q: 0.8, decay: 40, rnd });
      break;
    }
    case 'whoosh': {
      // swept noise (bandpass approximated by crossfaded filtered bursts)
      for (let k = 0; k < 7; k++) {
        const u = k / 6;
        const seg = 0.13;
        const freq = 240 + Math.pow(u, 1.6) * 1600;
        const buf = makeNoise(Math.round(seg * sr), rnd);
        filterBandpass(buf, sr, freq, 1.1);
        const amp = 0.38 * g * Math.sin(Math.PI * Math.min(1, u * 1.05)) * (0.6 + 0.4 * u);
        const start = Math.round((u * 0.36) * sr);
        for (let i = 0; i < buf.length && start + i < out.length; i++) {
          const win = Math.sin(Math.PI * i / buf.length);
          out[start + i] += buf[i] * amp * win;
        }
      }
      addTone(out, sr, { t0: 0.08, dur: 0.3, f0: 180, f1: 420, type: 'sine', gain: 0.06 * g, attack: 0.1, decay: 5 });
      break;
    }
    case 'doorSlam': {
      addTone(out, sr, { t0: 0, dur: 0.42, f0: 105 * pitch, f1: 44, type: 'sine', gain: 0.8 * g, attack: 0.002, decay: 7 });
      addNoise(out, sr, { t0: 0, dur: 0.2, gain: 0.55 * g, filter: 'low', freq: 900, decay: 18, rnd });
      addNoise(out, sr, { t0: 0.01, dur: 0.1, gain: 0.18 * g, filter: 'band', freq: 2800, q: 2, decay: 30, rnd });
      addPing(out, sr, 0.06, 310, 0.3, 0.05 * g, 14);
      break;
    }
    case 'doorOpen': {
      addNoise(out, sr, { t0: 0, dur: 0.05, gain: 0.22 * g, filter: 'band', freq: 1600, q: 2, decay: 30, rnd });
      addTone(out, sr, { t0: 0.08, dur: 0.45, f0: 190, f1: 250, type: 'saw', gain: 0.12 * g, attack: 0.08, release: 0.18, vibrato: 0.02, vibratoRate: 9 });
      addNoise(out, sr, { t0: 0.1, dur: 0.4, gain: 0.08 * g, filter: 'band', freq: 1100, q: 3, rnd });
      break;
    }
    case 'doorClose': {
      addTone(out, sr, { t0: 0, dur: 0.22, f0: 150, f1: 60, type: 'sine', gain: 0.5 * g, attack: 0.003, decay: 12 });
      addNoise(out, sr, { t0: 0, dur: 0.12, gain: 0.28 * g, filter: 'low', freq: 700, decay: 26, rnd });
      addNoise(out, sr, { t0: 0.09, dur: 0.04, gain: 0.26 * g, filter: 'band', freq: 1900, q: 2.5, decay: 40, rnd });
      break;
    }
    case 'doorCreak': {
      const steps = 26;
      for (let k = 0; k < steps; k++) {
        const u = k / (steps - 1);
        const t0 = u * 0.85;
        const f = (150 + Math.sin(u * 9.5) * 34 + u * 70) * pitch;
        addTone(out, sr, { t0, dur: 0.09, f0: f, f1: f * 1.04, type: 'saw', gain: 0.11 * g * (0.4 + 0.6 * Math.sin(Math.PI * u)), attack: 0.02, release: 0.03 });
        addNoise(out, sr, { t0, dur: 0.08, gain: 0.05 * g, filter: 'band', freq: f * 6, q: 2.5, rnd });
      }
      break;
    }
    case 'doorHandle': {
      addNoise(out, sr, { t0: 0, dur: 0.05, gain: 0.25 * g, filter: 'band', freq: 2400, q: 3, decay: 30, rnd });
      addTone(out, sr, { t0: 0.04, dur: 0.28, f0: 520, f1: 760, type: 'sine', gain: 0.13 * g, attack: 0.01, decay: 8 });
      addNoise(out, sr, { t0: 0.08, dur: 0.25, gain: 0.15 * g, filter: 'band', freq: 1500, q: 2, rnd });
      break;
    }
    case 'knock':
    case 'knockThree':
    case 'knockSlow':
    case 'glassKnock':
    case 'glassKnockThree': {
      const isGlass = name.startsWith('glass');
      const count = /Three/.test(name) ? 3 : 1;
      const spacing = name === 'knockSlow' ? 0.46 : (name === 'knockThree' ? 0.29 : (name === 'glassKnockThree' ? 0.31 : 0));
      const each = isGlass ? 0.3 : 0.22;
      for (let k = 0; k < count; k++) {
        const t0 = k * spacing;
        const amp = (0.85 + 0.15 * k) * g;
        if (isGlass) {
          addNoise(out, sr, { t0, dur: 0.09, gain: 0.42 * amp, filter: 'band', freq: (1250 + k * 70) * pitch, q: 2.6, decay: 34, rnd });
          addPing(out, sr, t0, (760 + k * 24) * pitch, each, 0.26 * amp, 12);
          addPing(out, sr, t0 + 0.012, (1790 + k * 40) * pitch, each * 0.6, 0.12 * amp, 18);
          addTone(out, sr, { t0, dur: 0.16, f0: 95 * pitch, f1: 70, type: 'sine', gain: 0.22 * amp, attack: 0.002, decay: 14 });
        } else {
          addTone(out, sr, { t0, dur: 0.18, f0: (150 + k * 4) * pitch, f1: 96 * pitch, type: 'sine', gain: 0.55 * amp, attack: 0.002, decay: 16 });
          addTone(out, sr, { t0, dur: 0.1, f0: (265 + k * 6) * pitch, f1: 205 * pitch, type: 'triangle', gain: 0.24 * amp, attack: 0.002, decay: 26 });
          addNoise(out, sr, { t0, dur: 0.05, gain: 0.32 * amp, filter: 'low', freq: 1300, decay: 40, rnd });
        }
      }
      break;
    }
    case 'glassPressure': {
      // low stress groan + creak under a palm on frosted glass
      for (let k = 0; k < 14; k++) {
        const u = k / 13;
        addTone(out, sr, { t0: u * 0.7, dur: 0.14, f0: (120 + u * 36) * pitch, f1: (126 + u * 42) * pitch, type: 'saw', gain: 0.13 * g, attack: 0.03, release: 0.05 });
        addTone(out, sr, { t0: u * 0.7 + 0.02, dur: 0.1, f0: 440 + u * 110, type: 'sine', gain: 0.05 * g, attack: 0.02, decay: 8 });
      }
      addNoise(out, sr, { t0: 0.05, dur: 0.75, gain: 0.12 * g, filter: 'band', freq: 1800, q: 2, rnd });
      break;
    }
    case 'glassCrack': {
      for (let k = 0; k < 5; k++) addNoise(out, sr, { t0: 0.05 + k * 0.07, dur: 0.05, gain: 0.25 * g, filter: 'high', freq: 2600, decay: 40, rnd });
      addPing(out, sr, 0.08, 2100, 0.35, 0.1 * g, 16);
      break;
    }
    case 'canDrop': {
      addNoise(out, sr, { t0: 0, dur: 0.12, gain: 0.28 * g, filter: 'band', freq: 2100, q: 2, decay: 30, rnd });
      addPing(out, sr, 0.01, 690 * pitch, 0.3, 0.22 * g, 14);
      addPing(out, sr, 0.03, 1340 * pitch, 0.24, 0.12 * g, 18);
      addTone(out, sr, { t0: 0, dur: 0.15, f0: 120, f1: 60, type: 'sine', gain: 0.25 * g, decay: 18 });
      break;
    }
    case 'canRoll': {
      const steps = 11;
      for (let k = 0; k < steps; k++) {
        const u = k / (steps - 1);
        const t0 = 0.06 + u * 1.22;
        const amp = g * Math.pow(1 - u * 0.78, 1.4);
        const f = (620 + Math.sin(k * 2.3) * 90) * pitch;
        addPing(out, sr, t0, f, 0.26, 0.16 * amp, 12 + k);
        addNoise(out, sr, { t0, dur: 0.12, gain: 0.1 * amp, filter: 'band', freq: 1700 + (k % 3) * 180, q: 2.4, decay: 24, rnd });
        addTone(out, sr, { t0, dur: 0.14, f0: 240, f1: 180, type: 'sine', gain: 0.09 * amp, attack: 0.005, decay: 24 });
      }
      break;
    }
    case 'cartRoll': {
      addNoise(out, sr, { t0: 0, dur: 1.45, gain: 0.34 * g, filter: 'low', freq: 420, attack: 0.08, decay: 1.2, rnd });
      for (let k = 0; k < 9; k++) {
        const t0 = 0.12 + k * 0.15;
        const amp = g * (0.35 + 0.2 * Math.sin(k * 1.7)) * Math.max(0.25, 1 - k * 0.06);
        addTone(out, sr, { t0, dur: 0.17, f0: (760 + Math.sin(k * 2.1) * 140) * pitch, f1: (690 + Math.sin(k * 2.1) * 160) * pitch, type: 'saw', gain: 0.1 * amp, attack: 0.02, release: 0.05 });
        addNoise(out, sr, { t0, dur: 0.12, gain: 0.09 * amp, filter: 'band', freq: 1600, q: 2, rnd });
      }
      addNoise(out, sr, { t0: 0, dur: 0.1, gain: 0.22 * g, filter: 'low', freq: 700, decay: 28, rnd });
      break;
    }
    case 'boxDrop':
    case 'boxStack': {
      const n = name === 'boxStack' ? 3 : 1;
      for (let k = 0; k < n; k++) {
        const t0 = k * 0.24;
        addTone(out, sr, { t0, dur: 0.24, f0: 130 - k * 8, f1: 62, type: 'sine', gain: 0.42 * g, attack: 0.003, decay: 12 });
        addNoise(out, sr, { t0, dur: 0.16, gain: 0.24 * g, filter: 'low', freq: 680, decay: 20, rnd });
        addNoise(out, sr, { t0: t0 + 0.01, dur: 0.08, gain: 0.1 * g, filter: 'band', freq: 1600, q: 1.2, rnd });
      }
      break;
    }
    case 'shopping': {
      addNoise(out, sr, { t0: 0, dur: 0.18, gain: 0.16 * g, filter: 'band', freq: 1700, q: 1.2, rnd });
      addNoise(out, sr, { t0: 0.3, dur: 0.15, gain: 0.14 * g, filter: 'band', freq: 2100, q: 1.4, rnd });
      addTone(out, sr, { t0: 0.32, dur: 0.16, f0: 140, f1: 80, type: 'sine', gain: 0.2 * g, decay: 16 });
      break;
    }
    case 'phoneBuzz': {
      for (let k = 0; k < 2; k++) {
        const t0 = k * 0.37;
        for (let i = 0; i < Math.round(0.28 * sr); i++) {
          const t = i / sr;
          const mod = Math.sin(t * Math.PI * 2 * 24) > 0 ? 1 : 0.25;
          const env = Math.min(1, t / 0.02) * Math.min(1, (0.28 - t) / 0.03);
          const s = Math.sin(t * Math.PI * 2 * 132 + Math.sin(t * 2 * Math.PI * 24) * 1.4) * mod * env * 0.26 * g;
          const idx = Math.round(t0 * sr) + i;
          if (idx < out.length) out[idx] += s;
        }
      }
      break;
    }
    case 'notification': {
      addTone(out, sr, { t0: 0.01, dur: 0.42, f0: 880, f1: 880, type: 'sine', gain: 0.32 * g, attack: 0.004, decay: 9, release: 0.08 });
      addTone(out, sr, { t0: 0.16, dur: 0.42, f0: 1318.5, f1: 1318.5, type: 'sine', gain: 0.28 * g, attack: 0.004, decay: 8, release: 0.08 });
      addTone(out, sr, { t0: 0.01, dur: 0.2, f0: 1760, f1: 1760, type: 'sine', gain: 0.06 * g, attack: 0.004, decay: 14 });
      break;
    }
    case 'click':
    case 'buttonPress':
    case 'switchFlick': {
      addNoise(out, sr, { t0: 0, dur: 0.025, gain: 0.3 * g, filter: 'band', freq: 2600, q: 2.4, decay: 60, rnd });
      addTone(out, sr, { t0: 0, dur: 0.05, f0: 900, f1: 620, type: 'square', gain: 0.06 * g, attack: 0.001, decay: 40 });
      if (name !== 'click') { addNoise(out, sr, { t0: 0.045, dur: 0.02, gain: 0.18 * g, filter: 'band', freq: 1900, q: 2.4, decay: 60, rnd }); }
      break;
    }
    case 'heartbeat':
    case 'heartbeatSlow': {
      const beats = [[0, 0.55], [0.3, 0.38]];
      for (const [t0, amp] of beats) {
        addTone(out, sr, { t0, dur: 0.24, f0: 72 * pitch, f1: 40, type: 'sine', gain: amp * 0.62 * g, attack: 0.01, decay: 10 });
        addTone(out, sr, { t0, dur: 0.16, f0: 120 * pitch, f1: 56, type: 'sine', gain: amp * 0.2 * g, attack: 0.005, decay: 16 });
      }
      break;
    }
    case 'powerDown': {
      addTone(out, sr, { t0: 0, dur: 0.9, f0: 240 * pitch, f1: 34, type: 'saw', gain: 0.2 * g, attack: 0.01, release: 0.2 });
      addTone(out, sr, { t0: 0, dur: 0.8, f0: 480 * pitch, f1: 68, type: 'sine', gain: 0.14 * g, attack: 0.01, release: 0.2 });
      addNoise(out, sr, { t0: 0.02, dur: 0.8, gain: 0.1 * g, filter: 'low', freq: 600, rnd });
      break;
    }
    case 'electricFlicker': {
      for (let k = 0; k < 5; k++) {
        const t0 = k * 0.13;
        const dur = 0.04 + (k % 2) * 0.05;
        addNoise(out, sr, { t0, dur, gain: 0.28 * g, filter: 'band', freq: 3200, q: 1.5, decay: 30, rnd });
        addTone(out, sr, { t0, dur, f0: 120, f1: 118, type: 'saw', gain: 0.12 * g, attack: 0.002, release: 0.01 });
        addTone(out, sr, { t0, dur, f0: 240, f1: 236, type: 'square', gain: 0.05 * g, attack: 0.002, release: 0.01 });
      }
      break;
    }
    case 'tvStatic': {
      addNoise(out, sr, { t0: 0, dur: 0.7, gain: 0.28 * g, filter: 'band', freq: 1600, q: 0.7, attack: 0.01, rnd });
      for (let k = 0; k < 6; k++) addNoise(out, sr, { t0: 0.05 + k * 0.1, dur: 0.03, gain: 0.25 * g, filter: 'high', freq: 3500, decay: 40, rnd });
      break;
    }
    case 'calendarFlip':
    case 'calendarFlipFast': {
      const count = name === 'calendarFlipFast' ? 4 : 1;
      for (let k = 0; k < count; k++) {
        const t0 = k * 0.21;
        addNoise(out, sr, { t0, dur: 0.22, gain: 0.2 * g, filter: 'band', freq: 2400 + k * 120, q: 0.9, attack: 0.04, decay: 8, rnd });
        addNoise(out, sr, { t0: t0 + 0.02, dur: 0.08, gain: 0.1 * g, filter: 'high', freq: 3600, decay: 20, rnd });
      }
      break;
    }
    case 'footstep':
    case 'footsteps':
    case 'slowSteps': {
      const steps = name === 'footstep' ? 1 : (name === 'slowSteps' ? 3 : 4);
      const gap = name === 'slowSteps' ? 0.64 : (name === 'footsteps' ? 0.34 : 0);
      for (let k = 0; k < steps; k++) {
        const t0 = k * gap;
        const a = 0.8 + 0.2 * Math.sin(k * 2.1) * g;
        addTone(out, sr, { t0, dur: 0.1, f0: 130 - (k % 2) * 12, f1: 62, type: 'sine', gain: 0.28 * a, attack: 0.002, decay: 30 });
        addNoise(out, sr, { t0, dur: 0.09, gain: 0.14 * a, filter: 'band', freq: 900 + (k % 3) * 160, q: 1.4, decay: 30, rnd });
      }
      break;
    }
    case 'rise': {
      addNoise(out, sr, { t0: 0, dur: 1.4, gain: 0.16 * g, filter: 'band', freq: 1200, q: 0.8, attack: 0.9, decay: 0.2, rnd });
      addTone(out, sr, { t0: 0, dur: 1.35, f0: 90 * pitch, f1: 420 * pitch, type: 'saw', gain: 0.13 * g, attack: 0.8, release: 0.12, vibrato: 0.01 });
      addTone(out, sr, { t0: 0, dur: 1.35, f0: 180 * pitch, f1: 840 * pitch, type: 'sine', gain: 0.07 * g, attack: 0.9, release: 0.12 });
      break;
    }
    case 'scarySting':
    case 'bassDrop':
    case 'finalHit': {
      const big = name === 'finalHit';
      addTone(out, sr, { t0: 0, dur: big ? 0.9 : 0.7, f0: 120 * pitch, f1: 30, type: 'sine', gain: 0.72 * g, attack: 0.003, decay: 4 });
      addNoise(out, sr, { t0: 0, dur: big ? 0.5 : 0.3, gain: 0.35 * g, filter: 'low', freq: 600, decay: 10, rnd });
      const cluster = name === 'bassDrop' ? [138, 146] : [311, 329, 466, 493, 622];
      cluster.forEach((f, i) => addTone(out, sr, { t0: 0.01, dur: big ? 1.0 : 0.75, f0: f * pitch, f1: f * pitch * 0.985, type: 'saw', gain: (name === 'bassDrop' ? 0.08 : 0.09) * g, attack: 0.004, decay: 3 + i * 0.5, release: 0.15, vibrato: 0.008, vibratoRate: 7 + i }));
      if (name === 'scarySting' || big) addNoise(out, sr, { t0: 0.02, dur: 0.35, gain: 0.2 * g, filter: 'high', freq: 3600, decay: 12, rnd });
      break;
    }
    case 'monsterRumble': {
      // low non-vocal guttural rumble: sub + gravel noise, no speech formants
      addTone(out, sr, { t0: 0, dur: dur, f0: 48 * pitch, f1: 40 * pitch, type: 'saw', gain: 0.34 * g, attack: 0.12, release: 0.25, vibrato: 0.03, vibratoRate: 11 });
      addTone(out, sr, { t0: 0, dur: dur, f0: 72 * pitch, f1: 58 * pitch, type: 'sine', gain: 0.22 * g, attack: 0.15, release: 0.25, vibrato: 0.04, vibratoRate: 7 });
      addNoise(out, sr, { t0: 0, dur: dur * 0.9, gain: 0.16 * g, filter: 'band', freq: 260, q: 1.1, attack: 0.12, rnd });
      break;
    }
    case 'tinFall': {
      for (let k = 0; k < 5; k++) {
        const t0 = k * 0.1 + 0.02;
        addPing(out, sr, t0, (520 + k * 95) * pitch, 0.3, 0.12 * g, 14);
        addNoise(out, sr, { t0, dur: 0.08, gain: 0.15 * g, filter: 'band', freq: 1800 + k * 140, q: 2, decay: 30, rnd });
      }
      addTone(out, sr, { t0: 0, dur: 0.2, f0: 120, f1: 56, type: 'sine', gain: 0.26 * g, decay: 14 });
      break;
    }
    case 'batPickup': {
      addNoise(out, sr, { t0: 0, dur: 0.2, gain: 0.18 * g, filter: 'band', freq: 2400, q: 1.4, attack: 0.03, rnd });
      addTone(out, sr, { t0: 0.04, dur: 0.3, f0: 520, f1: 780, type: 'triangle', gain: 0.12 * g, attack: 0.01, decay: 8 });
      addNoise(out, sr, { t0: 0.12, dur: 0.16, gain: 0.12 * g, filter: 'high', freq: 2800, rnd });
      break;
    }
    case 'shadowReveal': {
      addTone(out, sr, { t0: 0, dur: 1.4, f0: 44, f1: 58, type: 'saw', gain: 0.22 * g, attack: 0.7, release: 0.4, vibrato: 0.02, vibratoRate: 3 });
      addTone(out, sr, { t0: 0.1, dur: 1.3, f0: 116, f1: 138, type: 'sine', gain: 0.1 * g, attack: 0.5, release: 0.4 });
      addNoise(out, sr, { t0: 0, dur: 1.45, gain: 0.12 * g, filter: 'band', freq: 480, q: 0.9, attack: 0.6, rnd });
      break;
    }
    case 'lightBeam': {
      [620, 932, 1244, 1864].forEach((f, i) => addTone(out, sr, { t0: i * 0.05, dur: 1.5, f0: f, f1: f * 1.01, type: 'sine', gain: 0.05 * g, attack: 0.4, decay: 1.5, release: 0.4, vibrato: 0.006, vibratoRate: 4 + i }));
      addNoise(out, sr, { t0: 0, dur: 1.4, gain: 0.06 * g, filter: 'high', freq: 4200, attack: 0.5, rnd });
      break;
    }
    case 'zip': {
      addNoise(out, sr, { t0: 0, dur: 0.28, gain: 0.2 * g, filter: 'band', freq: 1800, q: 2.5, attack: 0.05, rnd });
      addTone(out, sr, { t0: 0, dur: 0.22, f0: 260, f1: 520, type: 'saw', gain: 0.07 * g, attack: 0.03, release: 0.03 });
      break;
    }
    case 'phoneError': {
      for (let k = 0; k < 3; k++) {
        addTone(out, sr, { t0: 0.02 + k * 0.27, dur: 0.16, f0: 620 - k * 60, f1: 620 - k * 60, type: 'sine', gain: 0.24 * g, attack: 0.004, decay: 12, release: 0.03 });
        addTone(out, sr, { t0: 0.02 + k * 0.27, dur: 0.12, f0: 1240 - k * 120, f1: 1240 - k * 120, type: 'sine', gain: 0.07 * g, attack: 0.004, decay: 16, release: 0.03 });
      }
      break;
    }
    case 'clothRustle': {
      addNoise(out, sr, { t0: 0, dur: 0.36, gain: 0.16 * g, filter: 'band', freq: 1400, q: 0.8, attack: 0.05, rnd });
      addNoise(out, sr, { t0: 0.08, dur: 0.24, gain: 0.1 * g, filter: 'band', freq: 2600, q: 1.2, attack: 0.04, rnd });
      break;
    }
    case 'shelfCreak': {
      addTone(out, sr, { t0: 0, dur: 0.4, f0: 210, f1: 240, type: 'triangle', gain: 0.08 * g, attack: 0.08, release: 0.12, vibrato: 0.02, vibratoRate: 9 });
      addNoise(out, sr, { t0: 0.05, dur: 0.3, gain: 0.07 * g, filter: 'band', freq: 1200, q: 2, rnd });
      break;
    }
    case 'clockTick': {
      addNoise(out, sr, { t0: 0, dur: 0.025, gain: 0.12 * g, filter: 'band', freq: 3200, q: 3, decay: 60, rnd });
      addTone(out, sr, { t0: 0, dur: 0.03, f0: 1200, f1: 900, type: 'square', gain: 0.025 * g, attack: 0.001, decay: 50 });
      break;
    }
    case 'carCreak': {
      addTone(out, sr, { t0: 0, dur: 0.32, f0: 150, f1: 120, type: 'triangle', gain: 0.18 * g, attack: 0.04, decay: 9, release: 0.1 });
      addNoise(out, sr, { t0: 0.02, dur: 0.3, gain: 0.1 * g, filter: 'low', freq: 700, decay: 12, rnd });
      break;
    }
    case 'softTap': {
      addTone(out, sr, { t0: 0, dur: 0.12, f0: 180, f1: 110, type: 'sine', gain: 0.2 * g, attack: 0.004, decay: 22 });
      addNoise(out, sr, { t0: 0, dur: 0.06, gain: 0.06 * g, filter: 'low', freq: 800, decay: 40, rnd });
      break;
    }
    case 'carDoor': {
      addTone(out, sr, { t0: 0, dur: 0.2, f0: 110, f1: 54, type: 'sine', gain: 0.55 * g, attack: 0.003, decay: 12 });
      addNoise(out, sr, { t0: 0, dur: 0.12, gain: 0.28 * g, filter: 'low', freq: 850, decay: 22, rnd });
      addNoise(out, sr, { t0: 0.06, dur: 0.04, gain: 0.2 * g, filter: 'band', freq: 2100, q: 2, decay: 40, rnd });
      break;
    }
    case 'engineStart': {
      addTone(out, sr, { t0: 0, dur: 0.8, f0: 42, f1: 68, type: 'saw', gain: 0.16 * g, attack: 0.08, release: 0.15, vibrato: 0.04, vibratoRate: 9 });
      addNoise(out, sr, { t0: 0, dur: 0.5, gain: 0.15 * g, filter: 'low', freq: 360, attack: 0.08, rnd });
      break;
    }
    default: {
      addNoise(out, sr, { t0: 0, dur: dur, gain: 0.2 * g, filter: 'band', freq: 900, q: 1.2, rnd });
      break;
    }
  }
  return fadeEdges(out, sr, 0.002, 0.03);
}

// ---------- music ----------

const NOTE = (semi) => 440 * Math.pow(2, semi / 12);

function musicScale(mode) {
  if (mode === 'major') return [0, 2, 4, 5, 7, 9, 11];
  if (mode === 'phrygian') return [0, 1, 3, 5, 7, 8, 10];
  return [0, 2, 3, 5, 7, 8, 10];
}

function makeMusic(moodName, duration, seed, params) {
  const info = registry.MUSIC[moodName] || registry.MUSIC.calm;
  const p = params || {};
  const sr = SR;
  const dur = Math.max(0.3, Number(duration) || 4);
  if (moodName === 'silence' || !info.bpm) return new Float32Array(Math.ceil(dur * sr));
  const out = new Float32Array(Math.ceil((dur + 0.05) * sr));
  const rnd = mulberry32(hashSeed('music-v2', moodName, seed || 1));
  const scale = musicScale(info.mode);
  const rootMap = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
  const rootSemi = rootMap[info.key] === undefined ? 0 : rootMap[info.key];
  const intensity = p.intensity === undefined ? 1 : Math.max(0.25, Math.min(1.6, Number(p.intensity) || 1));
  const degreeFreq = (deg, oct) => NOTE(rootSemi + scale[((deg % 7) + 7) % 7] + 12 * (oct === undefined ? 3 : oct));
  const hot = ['upbeat', 'funny', 'chase', 'triumph', 'epic'].includes(moodName);
  const sad = moodName === 'sad';

  if (!hot) {
    // Evolving atmospheric score: slow-moving harmony, sparse motifs, soft
    // swells and no looping drum/bass ostinato. Never repeats the same bar.
    const padRoot = noiseSeed(moodName, seed);
    const sectionLen = moodName === 'horror' || moodName === 'eerie' ? Math.min(4.2, Math.max(2.4, dur / 2.4)) : Math.min(3.4, Math.max(2.0, dur / 3));
    const progressions = moodName === 'horror' || moodName === 'eerie'
      ? [[0, 2, 4], [1, 3, 5], [0, 2, 6], [5, 0, 2]]
      : moodName === 'mystery'
        ? [[0, 2, 4], [5, 0, 2], [2, 4, 6], [3, 5, 0]]
        : sad ? [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]]
          : [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]];
    const sections = Math.max(1, Math.ceil(dur / sectionLen));
    for (let sIdx = 0; sIdx < sections; sIdx++) {
      const t0 = sIdx * sectionLen;
      const len = Math.min(sectionLen + 0.5, dur - t0 + 0.3);
      if (len <= 0.15) break;
      const chord = progressions[(sIdx + padRoot) % progressions.length];
      const padG = (moodName === 'calm' || sad ? 0.042 : 0.036) * intensity;
      // layered soft pad with slow attack/release and gentle detune
      for (let ci = 0; ci < chord.length; ci++) {
        const deg = chord[ci];
        for (const oct of [-1, 0]) {
          const f = degreeFreq(deg, oct + 2) * (moodName === 'horror' && ci === 2 ? (sIdx % 2 ? 1.012 : 0.994) : 1);
          addTone(out, sr, {
            t0, dur: len, f0: f, f1: f * (1 + (rnd() - 0.5) * 0.003), type: oct < 0 ? 'triangle' : 'sine',
            gain: padG * (oct < 0 ? 1.15 : 0.8), attack: Math.min(1.1, len * 0.42), release: Math.min(1.2, len * 0.4),
            detune: 0.003, vibrato: 0.0018, vibratoRate: 0.18 + ci * 0.04
          });
        }
      }
      // low warm drone (not a distorted sub)
      const droneF = degreeFreq(chord[0], 1);
      addTone(out, sr, { t0, dur: len, f0: droneF, f1: droneF, type: 'sine', gain: 0.045 * intensity, attack: Math.min(1.0, len * 0.4), release: 0.9, vibrato: 0.002, vibratoRate: 0.13 });
      // airy filtered noise swell
      addNoise(out, sr, { t0, dur: len, gain: (moodName === 'horror' || moodName === 'eerie' ? 0.028 : 0.018) * intensity, filter: 'band', freq: 620 + rnd() * 520, q: 0.7, attack: len * 0.45, rnd });
      // sparse glassy motif: 2-4 notes per section, varied placement/heights
      const notes = moodName === 'horror' || moodName === 'eerie' ? 2 : 3;
      for (let n = 0; n < notes; n++) {
        const nt = t0 + len * (0.12 + rnd() * 0.72);
        if (nt > dur - 0.25) continue;
        const deg = chord[Math.floor(rnd() * chord.length)] + (rnd() < 0.3 ? 7 : 0);
        const f = degreeFreq(deg, 4 + (rnd() < 0.25 ? 1 : 0));
        addTone(out, sr, { t0: nt, dur: 1.4 + rnd() * 1.2, f0: f, f1: f, type: 'sine', gain: (moodName === 'mystery' ? 0.034 : 0.024) * intensity, attack: 0.02, decay: 2.4 + rnd() * 2, release: 0.6, vibrato: 0.003, vibratoRate: 3.2 + rnd() * 2 });
        if (rnd() < 0.5) addTone(out, sr, { t0: nt + 0.03, dur: 1.1, f0: f * 2.003, f1: f * 2.003, type: 'sine', gain: 0.011 * intensity, attack: 0.03, decay: 4, release: 0.5 });
      }
      // distant breathy low swell on some sections
      if (moodName === 'horror' || moodName === 'tension' || moodName === 'suspense') {
        if (rnd() < 0.65) addNoise(out, sr, { t0: t0 + len * (0.2 + rnd() * 0.3), dur: Math.min(2.2, len * 0.7), gain: 0.035 * intensity, filter: 'low', freq: 150 + rnd() * 120, attack: 0.7, rnd });
        if (sIdx === 0 && rnd() < 0.5) addTone(out, sr, { t0: 0.02, dur: Math.min(1.6, dur), f0: NOTE(rootSemi - 12 + 24), f1: NOTE(rootSemi - 12 + 12), type: 'sine', gain: 0.06 * intensity, attack: 0.02, decay: 3, release: 0.5 });
      }
      void padRoot;
    }
    // soft entrance/exit fades
    fadeBuffer(out, sr, Math.min(0.25, dur * 0.1), Math.min(0.45, dur * 0.14));
    return out;
  }

  // Upbeat/funny/chase/epic: varied chord progression + phrase-based melody
  const beat = 60 / info.bpm;
  const bar = beat * 4;
  const majorProg = [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8], [0, 2, 4], [2, 4, 6], [5, 7, 9], [3, 5, 7]];
  const minorProg = [[0, 2, 4], [5, 0, 2], [2, 4, 6], [6, 1, 3], [0, 2, 4], [3, 5, 0], [4, 6, 1], [5, 0, 2]];
  const progression = info.mode === 'major' ? majorProg : minorProg;
  const startOffset = Math.floor(rnd() * progression.length);
  const bars = Math.ceil(dur / bar);
  for (let b = 0; b < bars; b++) {
    const barStart = b * bar;
    const chord = progression[(b + startOffset) % progression.length];
    // soft chord pad
    for (const deg of chord) {
      for (const oct of [-1, 0]) {
        addTone(out, sr, { t0: barStart, dur: Math.min(bar + 0.1, Math.max(0.2, dur - barStart + 0.1)), f0: degreeFreq(deg, oct + 2), f1: degreeFreq(deg, oct + 2) * 1.001, type: oct < 0 ? 'triangle' : 'sine', gain: 0.026 * intensity, attack: 0.08, release: 0.18, detune: 0.003 });
      }
    }
    // bouncy bass on beats 1/3 with passing note
    const bassDeg = chord[0];
    const bassSteps = moodName === 'chase' || moodName === 'epic' ? 8 : 4;
    for (let e = 0; e < bassSteps; e++) {
      if (moodName === 'funny' && e % 2 === 1 && rnd() < 0.4) continue;
      const deg = bassDeg + (e === bassSteps - 1 && rnd() < 0.5 ? 4 : 0);
      const f = degreeFreq(deg, 1);
      addTone(out, sr, { t0: barStart + e * bar / bassSteps, dur: (bar / bassSteps) * (moodName === 'funny' ? 0.5 : 0.72), f0: f, f1: f, type: 'triangle', gain: 0.075 * intensity, attack: 0.006, decay: 8, release: 0.05 });
    }
    // light percussion
    for (let q = 0; q < 4; q++) {
      const t0 = barStart + q * beat;
      if (t0 >= dur) break;
      if (q === 0 || q === 2) addTone(out, sr, { t0, dur: 0.16, f0: 105, f1: 58, type: 'sine', gain: 0.16 * intensity, attack: 0.003, decay: 18 });
      else addNoise(out, sr, { t0, dur: 0.1, gain: 0.07 * intensity, filter: 'band', freq: 1900, q: 0.9, decay: 28, rnd });
      addNoise(out, sr, { t0: t0 + beat / 2, dur: 0.04, gain: 0.035 * intensity, filter: 'high', freq: 6800, decay: 60, rnd });
    }
    // Phrase melody: 2-bar phrases with varied contour, rests and octave jumps
    const noteLen = beat / 2;
    const phraseIndex = Math.floor(b / 2);
    const contour = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 5, 7, 4, 2, 0];
    const eighth = Math.round(bar / noteLen);
    for (let n = 0; n < eighth; n++) {
      const t0 = barStart + n * noteLen;
      if (t0 >= dur - 0.04) break;
      const dense = moodName === 'funny' ? 0.68 : 0.55;
      if (rnd() > dense) continue;
      const step = contour[(n + phraseIndex * 5 + startOffset) % contour.length] + (phraseIndex % 2 === 1 && n % 4 === 3 ? 7 : 0);
      const deg = chord[0] + step;
      const f = degreeFreq(deg, 3);
      addTone(out, sr, {
        t0, dur: noteLen * (moodName === 'funny' ? 0.6 : 0.85), f0: f, f1: f,
        type: moodName === 'funny' ? 'sine' : 'triangle', gain: (moodName === 'funny' ? 0.062 : 0.045) * intensity,
        attack: 0.004, decay: 10 + rnd() * 4, release: 0.08
      });
      if (phraseIndex % 3 === 2 && n % 4 === 0) addTone(out, sr, { t0: t0 + 0.02, dur: noteLen * 1.4, f0: f * 1.5, f1: f * 1.5, type: 'sine', gain: 0.018 * intensity, attack: 0.005, decay: 12, release: 0.08 });
    }
  }
  fadeBuffer(out, sr, Math.min(0.15, dur * 0.08), Math.min(0.3, dur * 0.1));
  return out;
}

function noiseSeed(name, seed) {
  return Math.floor(mulberry32(hashSeed('seedonly', name, seed || 1))() * 8);
}

function fadeBuffer(out, sr, fadeInSec, fadeOutSec) {
  const fi = Math.min(out.length, Math.round((fadeInSec || 0) * sr));
  const fo = Math.min(out.length, Math.round((fadeOutSec || 0) * sr));
  for (let i = 0; i < fi; i++) out[i] *= i / Math.max(1, fi);
  for (let i = 0; i < fo; i++) out[out.length - 1 - i] *= i / Math.max(1, fo);
  return out;
}

// ---------- ambience ----------

function makeAmbience(type, duration, seed) {
  const sr = SR;
  const dur = Math.max(0.2, Number(duration) || 4);
  const n = Math.ceil((dur + 0.02) * sr);
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  if (type === 'silence') return { L: outL, R: outR };
  const rnd = mulberry32(hashSeed('amb', type, seed || 1));
  const rnd2 = mulberry32(hashSeed('amb2', type, seed || 1));
  const nL = makeNoise(n, rnd);
  const nR = makeNoise(n, rnd2);
  const setNoise = (filter, freq, q, gain, lfoRate, lfoAmt, attackSec) => {
    const a = nL.slice(), b = nR.slice();
    const L = filter === 'low' ? filterLowpass(a, sr, freq) : filter === 'high' ? filterHighpass(a, sr, freq) : filterBandpass(a, sr, freq, q || 1);
    const R = filter === 'low' ? filterLowpass(b, sr, freq) : filter === 'high' ? filterHighpass(b, sr, freq) : filterBandpass(b, sr, freq, q || 1);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      const lfo = lfoAmt ? 1 + Math.sin(t * Math.PI * 2 * (lfoRate || 0.15) + 1.3) * lfoAmt : 1;
      const env = Math.min(1, t / Math.max(0.05, attackSec || 0.4)) * Math.min(1, (dur - t) / 0.4);
      outL[i] += L[i] * gain * lfo * env;
      outR[i] += R[i] * gain * lfo * env;
    }
  };
  if (type === 'wind') {
    setNoise('low', 380, 1, 0.25, 0.09, 0.45, 0.5);
    setNoise('band', 780, 0.6, 0.07, 0.14, 0.5, 0.5);
  } else if (type === 'rain') {
    setNoise('high', 1800, 1, 0.14, 0, 0, 0.3);
    setNoise('low', 500, 1, 0.1, 0, 0, 0.3);
    for (let k = 0; k < 45; k++) {
      const t0 = rnd() * Math.max(0.1, dur - 0.1);
      const f = 1600 + rnd() * 2400;
      const buf = makeNoise(Math.round(0.02 * sr), rnd);
      filterBandpass(buf, sr, f, 2);
      for (let i = 0; i < buf.length; i++) { const idx = Math.round(t0 * sr) + i; if (idx < n) outL[idx] += buf[i] * 0.1; }
    }
  } else if (type === 'room') {
    setNoise('low', 220, 1, 0.12, 0, 0, 0.2);
    addHum(outL, outR, sr, 60, 0.022, n);
    addHum(outL, outR, sr, 120, 0.012, n);
  } else if (type === 'supermarket') {
    setNoise('low', 900, 1, 0.06, 0, 0, 0.2);
    addHum(outL, outR, sr, 120, 0.05, n);
    addHum(outL, outR, sr, 240, 0.022, n);
    addHum(outL, outR, sr, 60, 0.03, n);
  } else if (type === 'freezer') {
    addHum(outL, outR, sr, 50, 0.085, n);
    addHum(outL, outR, sr, 100, 0.035, n);
    setNoise('high', 3200, 1, 0.03, 0, 0, 0.4);
    setNoise('low', 160, 1, 0.08, 0.12, 0.25, 0.4);
  } else if (type === 'city') {
    setNoise('low', 260, 1, 0.18, 0.05, 0.3, 0.5);
    setNoise('band', 600, 0.5, 0.04, 0.08, 0.4, 0.5);
  } else if (type === 'night') {
    setNoise('low', 300, 1, 0.12, 0.06, 0.3, 0.5);
    // sparse insect chirps (non-vocal)
    for (let k = 0; k < Math.max(2, Math.floor(dur * 0.8)); k++) {
      const t0 = 0.3 + rnd() * Math.max(0.2, dur - 0.8);
      for (let c = 0; c < 3; c++) addTone(outL, sr, { t0: t0 + c * 0.07, dur: 0.045, f0: 4200 + rnd() * 500, f1: 4100, type: 'sine', gain: 0.018, attack: 0.01, release: 0.02 });
    }
    // mirror a bit of chirps to R
    for (let i = 0; i < n; i++) outR[i] += outL[i] * 0.25;
  } else if (type === 'waves') {
    setNoise('low', 520, 1, 0.28, 0.11, 0.65, 0.6);
    setNoise('band', 240, 0.7, 0.1, 0.11, 0.5, 0.6);
  } else if (type === 'horrorDrone') {
    addHum(outL, outR, sr, 43, 0.09, n);
    addHum(outL, outR, sr, 45.5, 0.06, n);
    setNoise('low', 200, 1, 0.1, 0.07, 0.4, 0.6);
    setNoise('band', 700, 1.4, 0.025, 0.1, 0.6, 0.6);
  }
  return { L: outL, R: outR };
}

function addHum(L, R, sr, freq, gain, n) {
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.4) * Math.min(1, ((n - i) / sr) / 0.4);
    const s = (Math.sin(t * Math.PI * 2 * freq) + 0.25 * Math.sin(t * Math.PI * 2 * freq * 2 + 0.6)) * gain * env;
    L[i] += s; R[i] += s * 0.92;
  }
}

// ---------- plan mixing ----------

function mixPlan(plan, options) {
  const opts = options || {};
  const sr = SR;
  const duration = Math.max(0.2, Number(plan.durationSec) || 1);
  const n = Math.ceil(duration * sr);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const cues = (plan.cues || []).slice().sort((a, b) => (a.at || 0) - (b.at || 0));
  const master = { music: 0.82, sfx: 1.0, ambience: 0.72 };
  if (opts.mix && typeof opts.mix === 'object') Object.assign(master, opts.mix);
  for (const cue of cues) {
    const layer = cue.layer || 'sfx';
    const gain = (cue.gain === undefined ? 1 : cue.gain) * (master[layer] === undefined ? 1 : master[layer]);
    if (gain <= 0.0001) continue;
    const seed = hashSeed(cue.name, cue.sceneIndex, cue.at, cue.index || 0);
    const pan = cue.pan === undefined ? 0 : cue.pan;
    if (layer === 'sfx') {
      const samples = makeSfx(cue.name, Object.assign({}, cue.params || {}, { pitch: cue.pitch, intensity: cue.intensity, dur: cue.dur }), seed);
      const start = Math.round((cue.at || 0) * sr);
      for (let i = 0; i < samples.length && start + i < n; i++) {
        const idx = start + i;
        if (idx < 0) continue;
        const v = samples[i] * gain;
        const gl = Math.cos((pan + 1) * Math.PI / 4);
        const gr = Math.sin((pan + 1) * Math.PI / 4);
        L[idx] += v * gl * 1.414;
        R[idx] += v * gr * 1.414;
      }
    } else if (layer === 'ambience') {
      const dur = Math.min(duration - (cue.at || 0), cue.dur || (duration - (cue.at || 0)));
      if (dur <= 0.02) continue;
      const amb = makeAmbience(cue.name, dur, seed);
      const start = Math.round((cue.at || 0) * sr);
      const fi = Math.min(amb.L.length, Math.round((cue.fadeIn === undefined ? 0.35 : cue.fadeIn) * sr));
      const fo = Math.min(amb.L.length, Math.round((cue.fadeOut === undefined ? 0.5 : cue.fadeOut) * sr));
      for (let i = 0; i < amb.L.length && start + i < n; i++) {
        let e = gain;
        if (i < fi) e *= i / Math.max(1, fi);
        const left = amb.L.length - 1 - i;
        if (left < fo) e *= left / Math.max(1, fo);
        L[start + i] += amb.L[i] * e;
        R[start + i] += amb.R[i] * e;
      }
    } else if (layer === 'music') {
      const dur = Math.min(duration - (cue.at || 0), cue.dur || (duration - (cue.at || 0)));
      if (dur <= 0.05) continue;
      const samples = makeMusic(cue.name, dur, seed, cue.params || {});
      const start = Math.round((cue.at || 0) * sr);
      const fi = Math.min(samples.length, Math.round((cue.fadeIn === undefined ? 0.35 : cue.fadeIn) * sr));
      const fo = Math.min(samples.length, Math.round((cue.fadeOut === undefined ? 0.6 : cue.fadeOut) * sr));
      for (let i = 0; i < samples.length && start + i < n; i++) {
        let e = gain;
        if (i < fi) e *= i / Math.max(1, fi);
        const left = samples.length - 1 - i;
        if (left < fo) e *= left / Math.max(1, fo);
        L[start + i] += samples[i] * e;
        R[start + i] += samples[i] * e * 0.96;
      }
    }
  }
  // Master bus: DC/sub removal, gentle compressor and a clean look-ahead-free
  // gain-envelope limiter (no waveshaping, so bass stays clean). Final loudness
  // is set by ffmpeg loudnorm in mix.js.
  let hpL = 0, hpR = 0;
  const hpA = 1 - Math.exp(-2 * Math.PI * 28 / sr);
  for (let i = 0; i < n; i++) {
    hpL += hpA * (L[i] - hpL); L[i] -= hpL;
    hpR += hpA * (R[i] - hpR); R[i] -= hpR;
  }
  const measure = () => {
    let peak = 0, energy = 0;
    for (let i = 0; i < n; i++) {
      const l = L[i], r = R[i];
      const e = Math.abs(l) > Math.abs(r) ? Math.abs(l) : Math.abs(r);
      if (e > peak) peak = e;
      energy += l * l + r * r;
    }
    return { peak, rms: Math.sqrt(energy / Math.max(1, n * 2)) };
  };
  const m0 = measure();
  if (m0.rms > 1e-5) {
    // Gentle bus compression
    const threshold = Math.max(0.03, m0.rms * 1.28);
    const ratio = 3.4;
    const attack = 1 - Math.exp(-1 / (0.014 * sr));
    const release = 1 - Math.exp(-1 / (0.24 * sr));
    let env = 0;
    for (let i = 0; i < n; i++) {
      const l = L[i], r = R[i];
      const level = Math.max(Math.abs(l), Math.abs(r));
      env += (level > env ? attack : release) * (level - env);
      const gr = env > threshold ? (threshold + (env - threshold) / ratio) / Math.max(1e-6, env) : 1;
      L[i] = l * gr; R[i] = r * gr;
    }
    const targetRms = 0.145;
    const ceiling = 0.42;
    const limitPass = () => {
      // Look-ahead peak limiter (pure gain envelope, no waveshaping).
      const look = Math.max(8, Math.round(0.004 * sr));
      const target = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const pk = Math.max(Math.abs(L[i]), Math.abs(R[i]));
        target[i] = pk > ceiling ? ceiling / pk : 1;
      }
      // sliding minimum over [i, i + look] using a monotonic deque
      const minNext = new Float32Array(n);
      const dq = new Int32Array(n);
      let head = 0, tail = 0;
      for (let i = n - 1; i >= 0; i--) {
        while (tail > head && target[dq[tail - 1]] >= target[i]) tail--;
        dq[tail++] = i;
        while (dq[head] > i + look) head++;
        minNext[i] = target[dq[head]];
      }
      let genv = 1;
      const att = 1 - Math.exp(-1 / (0.0008 * sr));
      const rel = 1 - Math.exp(-1 / (0.14 * sr));
      let touched = false;
      for (let i = 0; i < n; i++) {
        const desired = Math.min(minNext[i], 1);
        genv += (desired < genv ? att : rel) * (desired - genv);
        if (genv < 0.99995) { L[i] *= genv; R[i] *= genv; touched = true; }
      }
      // ensure no residual overshoot from the attack smoothing
      const m = measure();
      if (m.peak > ceiling) {
        const sc = ceiling / m.peak;
        for (let i = 0; i < n; i++) { L[i] *= sc; R[i] *= sc; }
      }
      return touched;
    };
    const pre = measure();
    if (pre.rms > 1e-7) {
      const g = targetRms / pre.rms;
      for (let i = 0; i < n; i++) { L[i] *= g; R[i] *= g; }
      limitPass();
    }
  }
  const m1 = measure();
  let peak = m1.peak;
  let rms = m1.rms;
  if (peak > 0.97) {
    const scale = 0.97 / peak;
    for (let i = 0; i < n; i++) { L[i] *= scale; R[i] *= scale; }
    peak *= scale; rms *= scale;
  }
  return { sampleRate: sr, channels: 2, frameCount: n, L, R, durationSec: duration, peak, rms };
}

function writeWav(filePath, mixed) {
  const n = mixed.frameCount;
  const channels = 2;
  const bytesPerSample = 2;
  const dataSize = n * channels * bytesPerSample;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + dataSize, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(channels, 22);
  buf.writeUInt32LE(mixed.sampleRate, 24); buf.writeUInt32LE(mixed.sampleRate * channels * bytesPerSample, 28);
  buf.writeUInt16LE(channels * bytesPerSample, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(dataSize, 40);
  let off = 44;
  for (let i = 0; i < n; i++) {
    let l = mixed.L[i], r = mixed.R[i];
    l = l > 1 ? 1 : (l < -1 ? -1 : l);
    r = r > 1 ? 1 : (r < -1 ? -1 : r);
    buf.writeInt16LE(Math.round(l * 32767), off);
    buf.writeInt16LE(Math.round(r * 32767), off + 2);
    off += 4;
  }
  require('fs').writeFileSync(filePath, buf);
  return filePath;
}

module.exports = { SR, makeSfx, makeMusic, makeAmbience, mixPlan, writeWav, hashSeed, mulberry32 };
