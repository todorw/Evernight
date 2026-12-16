/**
 * The synthesised sound-effect bank + voice manager.
 *
 * Each effect is a function that schedules primitives into a per-voice gain
 * node and returns how long it rings. The player handles de-duplication,
 * voice limiting, distance attenuation and stereo panning.
 */
import type * as THREE from 'three';
import type { SfxName } from '../core/contracts';
import type { AudioEngine } from './engine';
import { bell, BELL_PARTIALS, CHIME_PARTIALS, crackle, fm, formantVoice, mtof, noise, rand, tone, type Out } from './synth';

interface SfxDef {
  /** Base level. */
  gain: number;
  /** Reverb send 0..1. */
  wet: number;
  /** Distance (m) at which a positional sound is at half level. */
  ref: number;
  /** Low-priority sounds are the first to be dropped when the mix is busy. */
  low?: boolean;
  /** Schedules the sound; p is a pitch multiplier. Returns the tail length in seconds. */
  fn(o: Out, t: number, p: number): number;
}

/** Rolling thunder — also used by the music ambience layer. */
export function thunderSynth(o: Out, t: number, p: number, level = 1): number {
  noise(o, t, 0.22, { type: 'highpass', f: 1600 * p, gain: 0.45 * level, attack: 0.004 });
  noise(o, t, 0.6, { type: 'bandpass', f: 800 * p, f1: 160 * p, q: 0.7, gain: 0.7 * level, attack: 0.01 });
  let at = t + 0.08;
  for (let i = 0; i < 5; i++) {
    noise(o, at, rand(1.3, 2.3), { type: 'lowpass', brown: true, f: rand(170, 330) * p, f1: 55, q: 0.5, gain: (0.95 - i * 0.15) * level, attack: 0.14 });
    at += rand(0.28, 0.62);
  }
  tone(o, t, 2.4, { f: 52 * p, f1: 28, gain: 0.5 * level, attack: 0.06 });
  return 4.6;
}

const arp = (o: Out, t: number, notes: readonly number[], step: number, dur: number, gain: number, p: number) => {
  for (let i = 0; i < notes.length; i++) bell(o, t + i * step, mtof(notes[i]) * p, dur, gain, CHIME_PARTIALS);
};

const SFX: Record<SfxName, SfxDef> = {
  // ── melee ──
  swing: {
    gain: 0.75, wet: 0.08, ref: 9, fn(o, t, p) {
      noise(o, t, 0.24, { f: 480 * p, f1: 2700 * p, f2: 650 * p, q: 1.5, gain: 0.6, attack: 0.05 });
      noise(o, t + 0.03, 0.14, { type: 'highpass', f: 3400 * p, gain: 0.1, attack: 0.04 });
      return 0.3;
    },
  },
  swingHeavy: {
    gain: 0.85, wet: 0.1, ref: 10, fn(o, t, p) {
      noise(o, t, 0.42, { f: 220 * p, f1: 1500 * p, f2: 260 * p, q: 1.2, gain: 0.75, attack: 0.12 });
      noise(o, t + 0.08, 0.3, { type: 'bandpass', f: 900 * p, f1: 3000 * p, f2: 900 * p, q: 2.5, gain: 0.22, attack: 0.08 });
      tone(o, t + 0.05, 0.3, { f: 95 * p, f1: 48, gain: 0.3, attack: 0.08 });
      return 0.5;
    },
  },
  hitFlesh: {
    gain: 0.95, wet: 0.08, ref: 10, fn(o, t, p) {
      tone(o, t, 0.14, { f: 170 * p, f1: 48, gain: 0.9, attack: 0.002 });
      noise(o, t, 0.09, { type: 'lowpass', f: 1100 * p, f1: 300, gain: 0.7, attack: 0.001 });
      noise(o, t + 0.004, 0.035, { f: 2200 * p, q: 1.2, gain: 0.35, attack: 0.001 });
      noise(o, t + 0.03, 0.12, { type: 'lowpass', brown: true, f: 500, gain: 0.5, attack: 0.01 });
      return 0.25;
    },
  },
  hitBone: {
    gain: 0.9, wet: 0.14, ref: 10, fn(o, t, p) {
      tone(o, t, 0.07, { type: 'triangle', f: 560 * p, f1: 300 * p, gain: 0.5, attack: 0.001 });
      let at = t;
      for (let i = 0; i < 5; i++) {
        noise(o, at, 0.03, { f: rand(1500, 3400) * p, q: 7, gain: 0.7 - i * 0.1, attack: 0.001 });
        tone(o, at, 0.035, { type: 'square', f: rand(700, 1300) * p, gain: 0.1, attack: 0.001 });
        at += rand(0.018, 0.045);
      }
      noise(o, t, 0.05, { type: 'lowpass', f: 700, gain: 0.4, attack: 0.001 });
      return 0.3;
    },
  },
  hitMetal: {
    gain: 0.8, wet: 0.22, ref: 12, fn(o, t, p) {
      fm(o, t, 0.55, { f: 640 * p, ratio: 2.76, index: 5, gain: 0.5, indexDecay: 0.35 });
      fm(o, t, 0.4, { f: 1510 * p, ratio: 1.41, index: 3, gain: 0.3, indexDecay: 0.3 });
      fm(o, t, 0.28, { f: 2890 * p, ratio: 1.19, index: 2, gain: 0.14 });
      noise(o, t, 0.03, { type: 'highpass', f: 4000, gain: 0.5, attack: 0.001 });
      tone(o, t, 0.08, { f: 150 * p, f1: 70, gain: 0.4 });
      return 0.6;
    },
  },
  block: {
    gain: 0.85, wet: 0.18, ref: 12, fn(o, t, p) {
      fm(o, t, 0.4, { f: 310 * p, ratio: 3.13, index: 6, gain: 0.5, indexDecay: 0.3 });
      fm(o, t, 0.25, { f: 890 * p, ratio: 1.73, index: 3, gain: 0.25, indexDecay: 0.3 });
      tone(o, t, 0.16, { f: 120 * p, f1: 55, gain: 0.7 });
      noise(o, t, 0.06, { type: 'lowpass', f: 1800, f1: 400, gain: 0.6, attack: 0.001 });
      return 0.45;
    },
  },
  roll: {
    gain: 0.6, wet: 0.06, ref: 8, fn(o, t, p) {
      noise(o, t, 0.36, { brown: true, type: 'bandpass', f: 320 * p, f1: 780 * p, f2: 240 * p, q: 0.8, gain: 0.9, attack: 0.08 });
      noise(o, t + 0.05, 0.2, { f: 1800 * p, f1: 900 * p, q: 1.5, gain: 0.12, attack: 0.06 });
      tone(o, t + 0.24, 0.1, { f: 100 * p, f1: 55, gain: 0.35 });
      return 0.42;
    },
  },
  step: {
    gain: 0.34, wet: 0.05, ref: 7, low: true, fn(o, t, p) {
      const v = p * rand(0.88, 1.12);
      noise(o, t, rand(0.05, 0.08), { type: 'lowpass', f: rand(650, 1000) * v, f1: 240, gain: 0.8, attack: 0.002 });
      tone(o, t, 0.055, { f: 95 * v, f1: 55, gain: 0.5, attack: 0.002 });
      noise(o, t + 0.01, 0.04, { f: rand(2400, 3800) * v, q: 1.2, gain: 0.1, attack: 0.004 });
      return 0.12;
    },
  },
  jump: {
    gain: 0.4, wet: 0.05, ref: 8, fn(o, t, p) {
      noise(o, t, 0.16, { f: 380 * p, f1: 1300 * p, q: 1.1, gain: 0.5, attack: 0.03 });
      noise(o, t, 0.05, { type: 'lowpass', f: 700 * p, gain: 0.45, attack: 0.002 });
      return 0.2;
    },
  },
  land: {
    gain: 0.6, wet: 0.08, ref: 8, fn(o, t, p) {
      tone(o, t, 0.17, { f: 125 * p, f1: 40, gain: 0.9, attack: 0.002 });
      noise(o, t, 0.11, { type: 'lowpass', f: 900 * p, f1: 200, gain: 0.7, attack: 0.002 });
      noise(o, t + 0.02, 0.16, { brown: true, type: 'lowpass', f: 400, gain: 0.4, attack: 0.02 });
      return 0.25;
    },
  },

  // ── magic ──
  castFire: {
    gain: 0.8, wet: 0.2, ref: 14, fn(o, t, p) {
      noise(o, t, 0.55, { f: 280 * p, f1: 2300 * p, f2: 500 * p, q: 0.9, gain: 0.7, attack: 0.1 });
      noise(o, t, 0.5, { brown: true, type: 'lowpass', f: 500 * p, f1: 160, gain: 0.7, attack: 0.05 });
      tone(o, t, 0.4, { type: 'sawtooth', f: 90 * p, f1: 260 * p, gain: 0.12, attack: 0.08 });
      crackle(o, t + 0.04, 0.45, 9, 1800, 5200, 0.35);
      return 0.65;
    },
  },
  castFrost: {
    gain: 0.7, wet: 0.35, ref: 14, fn(o, t, p) {
      noise(o, t, 0.5, { type: 'highpass', f: 7000 * p, f1: 2600 * p, gain: 0.28, attack: 0.03 });
      const fs = [2349, 3136, 3951, 4699];
      for (let i = 0; i < fs.length; i++) {
        bell(o, t + i * 0.035, fs[i] * p * rand(0.99, 1.01), 0.7, 0.2, CHIME_PARTIALS);
      }
      tone(o, t, 0.5, { f: 1800 * p, f1: 620 * p, gain: 0.14, attack: 0.02 });
      crackle(o, t + 0.1, 0.4, 6, 5000, 9000, 0.2);
      return 0.9;
    },
  },
  castLightning: {
    gain: 0.85, wet: 0.3, ref: 18, fn(o, t, p) {
      noise(o, t, 0.06, { type: 'highpass', f: 3000, gain: 1.0, attack: 0.001 });
      noise(o, t, 0.34, { f: 6000 * p, f1: 700 * p, q: 0.8, gain: 0.6, attack: 0.002 });
      // Buzzing arc: a saw chopped by a fast square.
      const ac = o.ac;
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110 * p, t);
      osc.frequency.exponentialRampToValueAtTime(48 * p, t + 0.4);
      const chop = ac.createOscillator();
      chop.type = 'square';
      chop.frequency.setValueAtTime(63, t);
      chop.frequency.linearRampToValueAtTime(31, t + 0.4);
      const chopDepth = ac.createGain();
      chopDepth.gain.value = 0.5;
      const amp = ac.createGain();
      amp.gain.value = 0.5;
      chop.connect(chopDepth);
      chopDepth.connect(amp.gain);
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 500;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      osc.connect(amp);
      amp.connect(hp);
      hp.connect(g);
      g.connect(o.dest);
      osc.start(t);
      chop.start(t);
      osc.stop(t + 0.45);
      chop.stop(t + 0.45);
      crackle(o, t + 0.02, 0.3, 8, 2500, 8000, 0.5);
      noise(o, t + 0.05, 0.9, { brown: true, type: 'lowpass', f: 300, f1: 70, gain: 0.5, attack: 0.05 });
      return 1.0;
    },
  },
  castHeal: {
    gain: 0.6, wet: 0.45, ref: 12, fn(o, t, p) {
      arp(o, t, [72, 76, 79, 84], 0.07, 1.1, 0.22, p);
      noise(o, t, 0.9, { f: 2600 * p, f1: 6500 * p, q: 1.5, gain: 0.07, attack: 0.3 });
      tone(o, t, 1.0, { f: 261.6 * p, f1: 523.2 * p, sweep: 0.5, gain: 0.12, attack: 0.25 });
      tone(o, t, 1.0, { f: 392 * p, gain: 0.08, attack: 0.3 });
      return 1.4;
    },
  },
  explode: {
    gain: 1.0, wet: 0.3, ref: 28, fn(o, t, p) {
      tone(o, t, 0.95, { f: 92 * p, f1: 26, gain: 1.0, attack: 0.003 });
      noise(o, t, 1.1, { brown: true, type: 'lowpass', f: 1400 * p, f1: 90, gain: 1.0, attack: 0.004 });
      noise(o, t, 0.35, { f: 1800 * p, f1: 300, q: 0.6, gain: 0.7, attack: 0.002 });
      noise(o, t, 0.05, { type: 'highpass', f: 2500, gain: 0.6, attack: 0.001 });
      crackle(o, t + 0.15, 0.7, 10, 900, 4000, 0.25);
      return 1.3;
    },
  },
  thunder: { gain: 1.0, wet: 0.4, ref: 60, fn: (o, t, p) => thunderSynth(o, t, p, 1) },

  // ── voices ──
  hurt: {
    gain: 0.7, wet: 0.1, ref: 9, fn(o, t, p) {
      const v = p * rand(0.94, 1.06);
      formantVoice(o, t, 0.24, { f: 190 * v, f1: 105 * v, formants: [640, 1150, 2500], gain: 1.3, attack: 0.012 });
      noise(o, t, 0.12, { f: 1400, q: 0.9, gain: 0.12, attack: 0.01 });
      tone(o, t, 0.09, { f: 140, f1: 60, gain: 0.35 });
      return 0.32;
    },
  },
  death: {
    gain: 0.85, wet: 0.5, ref: 12, fn(o, t, p) {
      formantVoice(o, t, 1.5, { f: 205 * p, f1: 58 * p, formants: [560, 980, 2400], gain: 1.2, attack: 0.05 });
      formantVoice(o, t + 0.05, 1.6, { f: 137 * p, f1: 40 * p, formants: [320, 800, 2200], gain: 0.8, attack: 0.2 });
      tone(o, t + 0.2, 2.4, { f: 62, f1: 30, gain: 0.7, attack: 0.3 });
      noise(o, t + 0.3, 2.2, { brown: true, type: 'lowpass', f: 260, f1: 60, gain: 0.6, attack: 0.5 });
      bell(o, t + 0.9, 98, 3.5, 0.3, BELL_PARTIALS);
      return 4.5;
    },
  },
  enemyDie: {
    gain: 0.7, wet: 0.3, ref: 12, fn(o, t, p) {
      const v = p * rand(0.85, 1.15);
      noise(o, t, 0.65, { f: 2600 * v, f1: 280 * v, q: 1.8, gain: 0.5, attack: 0.02 });
      formantVoice(o, t, 0.55, { f: 310 * v, f1: 62 * v, formants: [500, 1400, 2900], gain: 0.9, attack: 0.02, rough: 34 });
      noise(o, t + 0.25, 0.6, { brown: true, type: 'lowpass', f: 420, f1: 80, gain: 0.5, attack: 0.1 });
      crackle(o, t + 0.2, 0.5, 6, 1200, 3600, 0.2);
      return 0.95;
    },
  },
  bossRoar: {
    gain: 1.0, wet: 0.55, ref: 50, fn(o, t, p) {
      formantVoice(o, t, 2.0, { f: 92 * p, f1: 54 * p, formants: [420, 860, 2100], gain: 1.6, attack: 0.18, rough: 27 });
      formantVoice(o, t + 0.04, 2.1, { f: 69 * p, f1: 41 * p, formants: [300, 640, 1700], gain: 1.4, attack: 0.25, rough: 19 });
      formantVoice(o, t + 0.1, 1.5, { f: 184 * p, f1: 96 * p, formants: [900, 1700, 3100], gain: 0.5, attack: 0.3, rough: 41 });
      noise(o, t, 2.1, { brown: true, type: 'lowpass', f: 180, f1: 480, f2: 90, gain: 1.0, attack: 0.3 });
      noise(o, t + 0.1, 1.6, { f: 1200, f1: 2600, f2: 700, q: 0.7, gain: 0.16, attack: 0.4 });
      tone(o, t, 2.2, { f: 46, f1: 30, gain: 0.7, attack: 0.2 });
      return 2.8;
    },
  },
  dragonBreath: {
    gain: 0.95, wet: 0.3, ref: 40, fn(o, t, p) {
      noise(o, t, 1.5, { f: 380 * p, f1: 1700 * p, f2: 500 * p, q: 0.6, gain: 0.9, attack: 0.18, hold: 0.6 });
      noise(o, t, 1.5, { brown: true, type: 'lowpass', f: 300, f1: 700, f2: 150, gain: 1.0, attack: 0.15, hold: 0.6 });
      noise(o, t + 0.1, 1.2, { type: 'highpass', f: 4200, gain: 0.12, attack: 0.3 });
      formantVoice(o, t, 1.3, { f: 74 * p, f1: 50 * p, formants: [380, 900], gain: 0.8, attack: 0.2, rough: 23 });
      crackle(o, t + 0.1, 1.3, 26, 1500, 6000, 0.4);
      return 1.8;
    },
  },

  // ── items / world ──
  pickup: {
    gain: 0.5, wet: 0.15, ref: 8, fn(o, t, p) {
      noise(o, t, 0.03, { f: 2400, q: 2, gain: 0.3, attack: 0.001 });
      tone(o, t, 0.09, { type: 'triangle', f: 659 * p, gain: 0.4, attack: 0.004 });
      tone(o, t + 0.06, 0.16, { type: 'triangle', f: 988 * p, gain: 0.4, attack: 0.004 });
      tone(o, t + 0.06, 0.2, { f: 1976 * p, gain: 0.1, attack: 0.004 });
      return 0.3;
    },
  },
  gold: {
    gain: 0.45, wet: 0.2, ref: 8, fn(o, t, p) {
      let at = t;
      for (let i = 0; i < 4; i++) {
        const f = rand(2500, 4300) * p;
        fm(o, at, rand(0.09, 0.2), { f, ratio: 1.51, index: 1.6, gain: 0.3, indexDecay: 0.4 });
        tone(o, at, 0.12, { f: f * 2.02, gain: 0.08 });
        at += rand(0.035, 0.07);
      }
      return 0.45;
    },
  },
  potion: {
    gain: 0.6, wet: 0.1, ref: 8, fn(o, t, p) {
      // Cork pop, then three gulps.
      tone(o, t, 0.06, { f: 520 * p, f1: 1100 * p, gain: 0.5, attack: 0.001 });
      noise(o, t, 0.03, { f: 1500, q: 2, gain: 0.4, attack: 0.001 });
      for (let i = 0; i < 3; i++) {
        const at = t + 0.14 + i * 0.13;
        tone(o, at, 0.1, { f: (240 + i * 25) * p, f1: (560 + i * 40) * p, sweep: 0.07, gain: 0.5, attack: 0.012 });
        noise(o, at, 0.07, { type: 'lowpass', f: 500, gain: 0.25, attack: 0.01 });
      }
      bell(o, t + 0.5, 1568 * p, 0.6, 0.1, CHIME_PARTIALS);
      return 1.0;
    },
  },
  equip: {
    gain: 0.6, wet: 0.12, ref: 8, fn(o, t, p) {
      noise(o, t, 0.1, { f: 1100 * p, f1: 2400 * p, q: 1.2, gain: 0.4, attack: 0.02 });
      fm(o, t + 0.07, 0.22, { f: 930 * p, ratio: 2.4, index: 3, gain: 0.3, indexDecay: 0.3 });
      fm(o, t + 0.1, 0.16, { f: 1720 * p, ratio: 1.33, index: 2, gain: 0.14 });
      tone(o, t + 0.07, 0.07, { f: 160, f1: 80, gain: 0.4 });
      return 0.35;
    },
  },
  chest: {
    gain: 0.7, wet: 0.3, ref: 10, fn(o, t, p) {
      creak(o, t, 0.42, 82 * p, 150 * p, 0.5);
      tone(o, t + 0.4, 0.14, { f: 130, f1: 60, gain: 0.7 });
      noise(o, t + 0.4, 0.08, { type: 'lowpass', f: 900, gain: 0.5, attack: 0.002 });
      arp(o, t + 0.52, [79, 83, 86, 91], 0.06, 0.9, 0.14, p);
      return 1.5;
    },
  },
  door: {
    gain: 0.7, wet: 0.3, ref: 12, fn(o, t, p) {
      creak(o, t, 0.75, 70 * p, 128 * p, 0.55);
      tone(o, t + 0.78, 0.2, { f: 105, f1: 45, gain: 0.9 });
      noise(o, t + 0.78, 0.14, { type: 'lowpass', f: 700, f1: 200, gain: 0.7, attack: 0.002 });
      fm(o, t + 0.8, 0.12, { f: 1400, ratio: 2.1, index: 2, gain: 0.08 });
      return 1.1;
    },
  },
  levelUp: {
    gain: 0.7, wet: 0.5, ref: 20, fn(o, t, p) {
      const notes = [60, 64, 67, 72, 76, 79];
      for (let i = 0; i < notes.length; i++) bell(o, t + i * 0.085, mtof(notes[i]) * p, 1.6, 0.26, BELL_PARTIALS);
      const chord = [72, 76, 79, 84];
      for (let i = 0; i < chord.length; i++) {
        bell(o, t + 0.62, mtof(chord[i]) * p, 2.6, 0.22, CHIME_PARTIALS);
        tone(o, t + 0.62, 2.2, { type: 'triangle', f: mtof(chord[i] - 12) * p, gain: 0.07, attack: 0.25 });
      }
      noise(o, t + 0.55, 1.6, { type: 'highpass', f: 6000, gain: 0.05, attack: 0.3 });
      tone(o, t + 0.62, 1.4, { f: mtof(36) * p, gain: 0.4, attack: 0.02 });
      return 3.4;
    },
  },
  questDone: {
    gain: 0.65, wet: 0.5, ref: 20, fn(o, t, p) {
      const notes = [62, 69, 74, 78];
      for (let i = 0; i < notes.length; i++) bell(o, t + i * 0.12, mtof(notes[i]) * p, 1.8, 0.28, BELL_PARTIALS);
      const chord = [74, 78, 81, 86];
      for (let i = 0; i < chord.length; i++) bell(o, t + 0.6, mtof(chord[i]) * p, 2.4, 0.2, CHIME_PARTIALS);
      tone(o, t + 0.6, 1.8, { type: 'triangle', f: mtof(50) * p, gain: 0.18, attack: 0.1 });
      tone(o, t + 0.6, 1.8, { type: 'triangle', f: mtof(57) * p, gain: 0.12, attack: 0.1 });
      return 3.2;
    },
  },
  shrine: {
    gain: 0.7, wet: 0.6, ref: 20, fn(o, t, p) {
      bell(o, t, mtof(50) * p, 3.6, 0.5, BELL_PARTIALS);
      const pad = [62, 69, 74, 78, 81];
      for (let i = 0; i < pad.length; i++) {
        tone(o, t + 0.15 + i * 0.12, 2.8, { f: mtof(pad[i]) * p, gain: 0.1, attack: 0.9, detune: rand(-6, 6) });
      }
      noise(o, t + 0.2, 2.4, { f: 3000, f1: 7000, q: 2, gain: 0.04, attack: 1.0 });
      bell(o, t + 1.1, mtof(86) * p, 1.6, 0.1, CHIME_PARTIALS);
      return 4.0;
    },
  },

  // ── interface ──
  uiMove: {
    gain: 0.35, wet: 0.04, ref: 8, low: true, fn(o, t, p) {
      noise(o, t, 0.022, { f: 1900 * p, q: 4, gain: 0.8, attack: 0.001 });
      tone(o, t, 0.035, { type: 'triangle', f: 720 * p, f1: 560 * p, gain: 0.3, attack: 0.001 });
      return 0.06;
    },
  },
  uiSelect: {
    gain: 0.45, wet: 0.08, ref: 8, fn(o, t, p) {
      noise(o, t, 0.025, { f: 1500 * p, q: 3.5, gain: 0.8, attack: 0.001 });
      tone(o, t, 0.05, { type: 'triangle', f: 520 * p, gain: 0.4, attack: 0.001 });
      tone(o, t + 0.045, 0.1, { type: 'triangle', f: 880 * p, gain: 0.35, attack: 0.002 });
      noise(o, t + 0.045, 0.02, { f: 2600 * p, q: 4, gain: 0.4, attack: 0.001 });
      return 0.18;
    },
  },
  uiBack: {
    gain: 0.42, wet: 0.06, ref: 8, fn(o, t, p) {
      noise(o, t, 0.03, { f: 1200 * p, q: 3, gain: 0.8, attack: 0.001 });
      tone(o, t, 0.06, { type: 'triangle', f: 600 * p, f1: 380 * p, gain: 0.4, attack: 0.001 });
      tone(o, t + 0.05, 0.09, { type: 'triangle', f: 330 * p, f1: 250 * p, gain: 0.3, attack: 0.002 });
      return 0.16;
    },
  },
  uiOpen: {
    gain: 0.45, wet: 0.1, ref: 8, fn(o, t, p) {
      // Parchment rustle + a soft wooden thock.
      noise(o, t, 0.2, { f: 2200 * p, f1: 4800 * p, f2: 1800 * p, q: 0.9, gain: 0.35, attack: 0.05 });
      crackle(o, t, 0.16, 6, 2500, 6000, 0.2);
      tone(o, t + 0.02, 0.09, { type: 'triangle', f: 210 * p, f1: 150 * p, gain: 0.5, attack: 0.002 });
      noise(o, t + 0.02, 0.03, { f: 900 * p, q: 3, gain: 0.5, attack: 0.001 });
      return 0.26;
    },
  },
  talk: {
    gain: 0.45, wet: 0.12, ref: 8, fn(o, t, p) {
      const base = rand(150, 230) * p;
      let at = t;
      const n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) {
        const d = rand(0.07, 0.12);
        const vowel = Math.random() < 0.5 ? [650, 1100, 2500] : [380, 1700, 2500];
        formantVoice(o, at, d, { f: base * rand(0.92, 1.12), f1: base * rand(0.85, 1.05), formants: vowel, gain: 0.9, attack: 0.012, type: 'sawtooth' });
        at += d + rand(0.01, 0.04);
      }
      return 0.45;
    },
  },
};

/** Slow stick-slip wooden creak: a rising saw chopped by an irregular low square, through a resonant band-pass. */
function creak(o: Out, t: number, dur: number, f0: number, f1: number, gain: number): void {
  const ac = o.ac;
  const osc = ac.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.linearRampToValueAtTime(f1, t + dur * 0.7);
  osc.frequency.linearRampToValueAtTime(f0 * 1.1, t + dur);
  const chop = ac.createOscillator();
  chop.type = 'square';
  chop.frequency.setValueAtTime(17, t);
  chop.frequency.linearRampToValueAtTime(31, t + dur * 0.6);
  chop.frequency.linearRampToValueAtTime(12, t + dur);
  const depth = ac.createGain();
  depth.gain.value = 0.5;
  const amp = ac.createGain();
  amp.gain.value = 0.5;
  chop.connect(depth);
  depth.connect(amp.gain);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 4;
  bp.frequency.setValueAtTime(700, t);
  bp.frequency.linearRampToValueAtTime(1500, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + dur * 0.2);
  g.gain.setValueAtTime(gain, t + dur * 0.8);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp);
  amp.connect(bp);
  bp.connect(g);
  g.connect(o.dest);
  osc.start(t);
  chop.start(t);
  osc.stop(t + dur + 0.05);
  chop.stop(t + dur + 0.05);
}

const MAX_VOICES = 26;
const HARD_CAP = 40;
/** Two requests for the same name inside this window are treated as one. */
const DEDUPE_MS = 60;
/** Beyond this many reference distances a positional sound is not worth a voice. */
const CULL_REFS = 9;

export class SfxPlayer {
  private active = 0;
  private last: Partial<Record<SfxName, number>> = {};

  constructor(private engine: AudioEngine, private camera: THREE.PerspectiveCamera) {}

  play(name: SfxName, opts?: { pos?: THREE.Vector3; volume?: number; pitch?: number }): void {
    const g = this.engine.graph;
    if (!g || g.ac.state !== 'running') return;
    const def = SFX[name];
    if (!def) return;

    const nowMs = performance.now();
    const prev = this.last[name];
    if (prev !== undefined && nowMs - prev < DEDUPE_MS) return;

    if (this.active >= HARD_CAP) return;
    if (this.active >= MAX_VOICES && def.low) return;

    let vol = opts?.volume ?? 1;
    if (!(vol > 0)) return;
    let pan = 0;
    const pos = opts?.pos;
    if (pos) {
      const m = this.camera.matrixWorld.elements;
      const dx = pos.x - m[12];
      const dy = pos.y - m[13];
      const dz = pos.z - m[14];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > def.ref * CULL_REFS) return;
      const k = d / def.ref;
      vol *= 1 / (1 + k * k);
      if (d > 0.5) {
        // Camera right vector is the first column of its world matrix.
        const side = (dx * m[0] + dy * m[1] + dz * m[2]) / d;
        pan = Math.max(-0.85, Math.min(0.85, side * 0.9));
      }
    }
    if (vol < 0.004) return;
    this.last[name] = nowMs;

    try {
      const ac = g.ac;
      const voice = ac.createGain();
      voice.gain.value = Math.min(2, vol) * def.gain;
      let tail: AudioNode = voice;
      if (pan !== 0 && g.hasPanner) {
        const panner = ac.createStereoPanner();
        panner.pan.value = pan;
        voice.connect(panner);
        tail = panner;
      }
      tail.connect(g.sfx);
      let send: GainNode | null = null;
      if (def.wet > 0) {
        send = ac.createGain();
        // Distant sounds are proportionally wetter.
        send.gain.value = Math.min(1, def.wet * (pos ? 1.4 : 1));
        tail.connect(send);
        send.connect(g.sfxWet);
      }
      const out: Out = { ac, dest: voice, white: g.white, brown: g.brown };
      const pitch = Math.max(0.25, Math.min(4, opts?.pitch ?? 1));
      const life = def.fn(out, ac.currentTime + 0.004, pitch);
      this.active++;
      window.setTimeout(() => {
        this.active--;
        try {
          tail.disconnect();
          if (tail !== voice) voice.disconnect();
          if (send) send.disconnect();
        } catch {
          /* already gone */
        }
      }, (life + 0.25) * 1000);
    } catch (err) {
      // Never let a synthesis hiccup reach gameplay code.
      console.warn('[audio] sfx failed', name, err);
    }
  }
}
