/**
 * Small one-shot synthesis primitives shared by the sfx bank and the music
 * instruments. Every function schedules its own nodes against AudioContext
 * time and lets them be garbage-collected once their source has stopped.
 */

export interface Out {
  ac: AudioContext;
  dest: AudioNode;
  white: AudioBuffer;
  brown: AudioBuffer;
}

export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const FLOOR = 0.0001;

/** Linear attack → optional hold → exponential decay reaching silence at t + dur. */
export function envelope(param: AudioParam, t: number, attack: number, peak: number, dur: number, hold = 0): void {
  const p = Math.max(FLOOR * 2, peak);
  const a = Math.min(attack, dur * 0.6);
  param.setValueAtTime(FLOOR, t);
  param.linearRampToValueAtTime(p, t + a);
  if (hold > 0) param.setValueAtTime(p, t + Math.min(a + hold, dur * 0.9));
  param.exponentialRampToValueAtTime(FLOOR, t + dur);
}

export interface ToneOpts {
  type?: OscillatorType;
  f: number;
  /** End frequency (exponential glide). */
  f1?: number;
  /** Seconds the glide takes (default: whole duration). */
  sweep?: number;
  gain: number;
  attack?: number;
  hold?: number;
  detune?: number;
}

export function tone(o: Out, t: number, dur: number, p: ToneOpts): void {
  const osc = o.ac.createOscillator();
  osc.type = p.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(1, p.f), t);
  if (p.f1 !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, p.f1), t + (p.sweep ?? dur));
  if (p.detune) osc.detune.value = p.detune;
  const g = o.ac.createGain();
  envelope(g.gain, t, p.attack ?? 0.004, p.gain, dur, p.hold);
  osc.connect(g);
  g.connect(o.dest);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export interface NoiseOpts {
  type?: BiquadFilterType;
  f: number;
  /** Either the end frequency, or (when f2 is given) the mid-point of an up-then-down sweep. */
  f1?: number;
  f2?: number;
  q?: number;
  gain: number;
  attack?: number;
  hold?: number;
  brown?: boolean;
  rate?: number;
}

export function noise(o: Out, t: number, dur: number, p: NoiseOpts): void {
  const src = o.ac.createBufferSource();
  const buf = p.brown ? o.brown : o.white;
  src.buffer = buf;
  src.loop = true;
  if (p.rate) src.playbackRate.value = p.rate;
  const f = o.ac.createBiquadFilter();
  f.type = p.type ?? 'bandpass';
  f.Q.value = p.q ?? 1;
  f.frequency.setValueAtTime(Math.max(10, p.f), t);
  if (p.f1 !== undefined && p.f2 !== undefined) {
    f.frequency.exponentialRampToValueAtTime(Math.max(10, p.f1), t + dur * 0.4);
    f.frequency.exponentialRampToValueAtTime(Math.max(10, p.f2), t + dur);
  } else if (p.f1 !== undefined) {
    f.frequency.exponentialRampToValueAtTime(Math.max(10, p.f1), t + dur);
  }
  const g = o.ac.createGain();
  envelope(g.gain, t, p.attack ?? 0.003, p.gain, dur, p.hold);
  src.connect(f);
  f.connect(g);
  g.connect(o.dest);
  src.start(t, Math.random() * (buf.duration - 0.1));
  src.stop(t + dur + 0.05);
}

export interface FmOpts {
  f: number;
  /** Modulator frequency = f * ratio. Non-integer ratios sound metallic. */
  ratio: number;
  /** Peak modulation index. */
  index: number;
  gain: number;
  attack?: number;
  /** Fraction of the duration over which the index collapses (default 0.6). */
  indexDecay?: number;
  f1?: number;
}

export function fm(o: Out, t: number, dur: number, p: FmOpts): void {
  const car = o.ac.createOscillator();
  const mod = o.ac.createOscillator();
  const modGain = o.ac.createGain();
  car.frequency.setValueAtTime(p.f, t);
  if (p.f1 !== undefined) car.frequency.exponentialRampToValueAtTime(Math.max(1, p.f1), t + dur);
  mod.frequency.value = p.f * p.ratio;
  const dev = Math.max(1, p.index * p.f * p.ratio);
  modGain.gain.setValueAtTime(dev, t);
  modGain.gain.exponentialRampToValueAtTime(Math.max(0.5, dev * 0.02), t + dur * (p.indexDecay ?? 0.6));
  mod.connect(modGain);
  modGain.connect(car.frequency);
  const g = o.ac.createGain();
  envelope(g.gain, t, p.attack ?? 0.002, p.gain, dur);
  car.connect(g);
  g.connect(o.dest);
  car.start(t);
  mod.start(t);
  car.stop(t + dur + 0.05);
  mod.stop(t + dur + 0.05);
}

/** [frequency ratio, relative amplitude, relative decay] */
type Partial3 = readonly [number, number, number];

export const BELL_PARTIALS: readonly Partial3[] = [
  [0.5, 0.35, 1.0],
  [1, 1, 0.9],
  [2.0, 0.55, 0.6],
  [2.76, 0.34, 0.45],
  [4.07, 0.2, 0.3],
  [5.43, 0.12, 0.2],
];

export const CHIME_PARTIALS: readonly Partial3[] = [
  [1, 1, 1],
  [2.01, 0.4, 0.6],
  [3.98, 0.16, 0.35],
  [6.1, 0.06, 0.2],
];

/** Additive struck-metal tone. */
export function bell(o: Out, t: number, freq: number, dur: number, gain: number, partials: readonly Partial3[] = BELL_PARTIALS): void {
  for (let i = 0; i < partials.length; i++) {
    const p = partials[i];
    const f = freq * p[0];
    if (f > 14000) continue;
    tone(o, t, Math.max(0.08, dur * p[2]), { f, gain: gain * p[1], attack: 0.003 });
  }
}

/** A handful of sharp filtered clicks spread over `dur` — fire crackle, bone rattle, embers. */
export function crackle(o: Out, t: number, dur: number, count: number, fLo: number, fHi: number, gain: number): void {
  for (let i = 0; i < count; i++) {
    noise(o, t + Math.random() * dur, rand(0.008, 0.03), {
      type: 'bandpass',
      f: rand(fLo, fHi),
      q: rand(2, 7),
      gain: gain * rand(0.4, 1),
      attack: 0.001,
    });
  }
}

/** Vowel-ish voice: sawtooth through parallel formant band-passes. Used for grunts, moans and roars. */
export function formantVoice(
  o: Out,
  t: number,
  dur: number,
  p: { f: number; f1: number; formants: readonly number[]; gain: number; attack?: number; type?: OscillatorType; rough?: number },
): void {
  const ac = o.ac;
  const osc = ac.createOscillator();
  osc.type = p.type ?? 'sawtooth';
  osc.frequency.setValueAtTime(p.f, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, p.f1), t + dur);
  const pre = ac.createGain();
  pre.gain.value = 1;
  osc.connect(pre);
  let lfo: OscillatorNode | null = null;
  if (p.rough) {
    // Amplitude roughness (growl).
    lfo = ac.createOscillator();
    lfo.type = 'sawtooth';
    lfo.frequency.value = p.rough;
    const depth = ac.createGain();
    depth.gain.value = 0.7;
    lfo.connect(depth);
    depth.connect(pre.gain);
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
  }
  const g = ac.createGain();
  envelope(g.gain, t, p.attack ?? 0.02, p.gain, dur, dur * 0.3);
  for (let i = 0; i < p.formants.length; i++) {
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = p.formants[i];
    bp.Q.value = 5;
    const fg = ac.createGain();
    fg.gain.value = 1 / (1 + i * 0.9);
    pre.connect(bp);
    bp.connect(fg);
    fg.connect(g);
  }
  g.connect(o.dest);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}
