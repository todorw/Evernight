/**
 * Instruments of the score engine: plucked strings (Karplus-Strong), glass
 * chimes, a brass-like horn, formant choir, pad chords, drone, drums and the
 * looping noise ambiences.
 */
import { bell, BELL_PARTIALS, CHIME_PARTIALS, envelope, mtof, noise, tone, type Out } from './synth';

export type PluckVoice = 'harp' | 'lute';
export type Vowel = 'ah' | 'oo' | 'ee';

const FORMANTS: Record<Vowel, readonly [number, number, number]> = {
  ah: [700, 1150, 2700],
  oo: [320, 800, 2300],
  ee: [300, 2100, 2900],
};
const FORMANT_GAIN: readonly number[] = [1, 0.45, 0.16];

export interface PadOpts {
  wave: OscillatorType;
  gain: number;
  cutoff: number;
  lfoRate: number;
  /** 0..1 fraction of cutoff the LFO sweeps. */
  lfoDepth: number;
  /** Cents of detune between the paired oscillators. */
  detune: number;
  attack: number;
  release: number;
}

/** Something that keeps sounding until stopped (drone, ambience loops). */
export interface Sustained {
  stop(at: number): void;
}

export class Instruments {
  private ks = new Map<number, AudioBuffer>();

  constructor(private ac: AudioContext) {}

  // ── plucked strings ──

  pluck(o: Out, t: number, midi: number, gain: number, voice: PluckVoice): void {
    // One rendered string per minor third, re-pitched by playback rate.
    const base = Math.round(midi / 3) * 3;
    const key = base * 2 + (voice === 'harp' ? 0 : 1);
    let buf = this.ks.get(key);
    if (!buf) {
      buf = this.renderString(mtof(base), voice);
      this.ks.set(key, buf);
    }
    const src = this.ac.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.pow(2, (midi - base) / 12);
    const g = this.ac.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(o.dest);
    src.start(t);
  }

  private renderString(freq: number, voice: PluckVoice): AudioBuffer {
    const sr = this.ac.sampleRate;
    const seconds = voice === 'harp' ? 2.6 : 1.7;
    const len = Math.floor(sr * seconds);
    const buf = this.ac.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const period = Math.max(2, Math.round(sr / freq - 0.5));
    const line = new Float32Array(period);
    // Excitation: noise, smoothed more for the darker lute.
    const smooth = voice === 'harp' ? 0.55 : 0.28;
    let lp = 0;
    for (let i = 0; i < period; i++) {
      lp += (Math.random() * 2 - 1 - lp) * smooth;
      line[i] = lp;
    }
    // Remove DC from the excitation so the string does not thump.
    let mean = 0;
    for (let i = 0; i < period; i++) mean += line[i];
    mean /= period;
    for (let i = 0; i < period; i++) line[i] -= mean;

    const decay = voice === 'harp' ? 0.9982 : 0.9945;
    const blend = voice === 'harp' ? 0.5 : 0.56;
    let idx = 0;
    let peak = 0.0001;
    for (let i = 0; i < len; i++) {
      const cur = line[idx];
      const nxt = line[idx + 1 === period ? 0 : idx + 1];
      d[i] = cur;
      line[idx] = decay * (blend * cur + (1 - blend) * nxt);
      idx = idx + 1 === period ? 0 : idx + 1;
      const a = cur < 0 ? -cur : cur;
      if (a > peak) peak = a;
    }
    const norm = 0.9 / peak;
    const fadeFrom = Math.floor(len * 0.8);
    for (let i = 0; i < len; i++) {
      let v = d[i] * norm;
      if (i > fadeFrom) v *= 1 - (i - fadeFrom) / (len - fadeFrom);
      d[i] = v;
    }
    // Lute: a little body thump on the attack.
    if (voice === 'lute') {
      const n = Math.min(len, Math.floor(sr * 0.03));
      for (let i = 0; i < n; i++) d[i] += Math.sin((i / sr) * 2 * Math.PI * 140) * 0.25 * (1 - i / n);
    }
    return buf;
  }

  // ── pitched one-shots ──

  glass(o: Out, t: number, midi: number, gain: number): void {
    bell(o, t, mtof(midi), 2.6, gain, CHIME_PARTIALS);
  }

  bell(o: Out, t: number, midi: number, gain: number, dur = 5): void {
    bell(o, t, mtof(midi), dur, gain, BELL_PARTIALS);
    // The strike.
    noise(o, t, 0.05, { type: 'bandpass', f: mtof(midi) * 4, q: 1.5, gain: gain * 0.5, attack: 0.001 });
  }

  /** Slow-swelling brass-like tone. */
  horn(o: Out, t: number, midi: number, dur: number, gain: number): void {
    const ac = this.ac;
    const f = mtof(midi);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(220, t);
    lp.frequency.linearRampToValueAtTime(Math.min(2400, f * 5 + 500), t + Math.min(0.3, dur * 0.4));
    lp.frequency.linearRampToValueAtTime(Math.min(1400, f * 3 + 250), t + dur);
    const g = ac.createGain();
    const a = Math.min(0.2, dur * 0.3);
    const r = Math.min(0.5, dur * 0.5);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + a);
    g.gain.setValueAtTime(gain * 0.85, t + dur - r);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
    lp.connect(g);
    g.connect(o.dest);
    const dets = [-7, 6];
    for (let i = 0; i < dets.length; i++) {
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      osc.detune.value = dets[i];
      osc.connect(lp);
      osc.start(t);
      osc.stop(t + dur + 0.1);
    }
    const sub = ac.createOscillator();
    sub.type = 'triangle';
    sub.frequency.value = f / 2;
    const sg = ac.createGain();
    sg.gain.value = 0.6;
    sub.connect(sg);
    sg.connect(lp);
    sub.start(t);
    sub.stop(t + dur + 0.1);
  }

  /** Wordless voices: detuned saws with vibrato through three formant band-passes. */
  choir(o: Out, t: number, midi: number, dur: number, gain: number, vowel: Vowel): void {
    const ac = this.ac;
    const f = mtof(midi);
    const mix = ac.createGain();
    mix.gain.value = 0.34;
    const vib = ac.createOscillator();
    vib.frequency.value = 4.6 + Math.random() * 1.2;
    const vibDepth = ac.createGain();
    vibDepth.gain.value = f * 0.006;
    vib.connect(vibDepth);
    vib.start(t);
    vib.stop(t + dur + 1.6);
    const dets = [-11, 0, 9];
    for (let i = 0; i < dets.length; i++) {
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f;
      osc.detune.value = dets[i];
      vibDepth.connect(osc.frequency);
      osc.connect(mix);
      osc.start(t);
      osc.stop(t + dur + 1.6);
    }
    const g = ac.createGain();
    const a = Math.min(0.9, dur * 0.45);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + a);
    g.gain.setValueAtTime(gain, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 1.4);
    const fr = FORMANTS[vowel];
    for (let i = 0; i < 3; i++) {
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = fr[i];
      bp.Q.value = 7;
      const fg = ac.createGain();
      fg.gain.value = FORMANT_GAIN[i] * 3;
      mix.connect(bp);
      bp.connect(fg);
      fg.connect(g);
    }
    g.connect(o.dest);
  }

  /** One sustained chord of detuned oscillator pairs through a breathing low-pass. */
  padChord(o: Out, t: number, notes: readonly number[], dur: number, p: PadOpts): void {
    const ac = this.ac;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.8;
    lp.frequency.value = p.cutoff;
    const lfo = ac.createOscillator();
    lfo.frequency.value = p.lfoRate * (0.8 + Math.random() * 0.4);
    const lfoDepth = ac.createGain();
    lfoDepth.gain.value = p.cutoff * p.lfoDepth;
    lfo.connect(lfoDepth);
    lfoDepth.connect(lp.frequency);
    const end = t + dur + p.release;
    lfo.start(t);
    lfo.stop(end + 0.1);

    const g = ac.createGain();
    const peak = p.gain / Math.sqrt(Math.max(1, notes.length));
    const a = Math.min(p.attack, dur * 0.6);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + dur);
    g.gain.linearRampToValueAtTime(0, end);
    lp.connect(g);
    g.connect(o.dest);

    for (let i = 0; i < notes.length; i++) {
      const f = mtof(notes[i]);
      for (let k = 0; k < 2; k++) {
        const osc = ac.createOscillator();
        osc.type = p.wave;
        osc.frequency.value = f;
        osc.detune.value = (k === 0 ? -1 : 1) * p.detune * (0.7 + Math.random() * 0.6);
        osc.connect(lp);
        osc.start(t);
        osc.stop(end + 0.1);
      }
    }
  }

  /** Short filtered saw stab for ostinati. */
  pulse(o: Out, t: number, midi: number, dur: number, gain: number, cutoff: number): void {
    const ac = this.ac;
    const f = mtof(midi);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 3;
    lp.frequency.setValueAtTime(cutoff * 2.2, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(60, cutoff * 0.5), t + dur);
    const g = ac.createGain();
    envelope(g.gain, t, 0.005, gain, dur);
    lp.connect(g);
    g.connect(o.dest);
    for (let k = 0; k < 2; k++) {
      const osc = ac.createOscillator();
      osc.type = k === 0 ? 'sawtooth' : 'square';
      osc.frequency.value = k === 0 ? f : f / 2;
      osc.detune.value = k === 0 ? 5 : -4;
      osc.connect(lp);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  // ── drums ──

  kick(o: Out, t: number, gain: number): void {
    tone(o, t, 0.34, { f: 135, f1: 40, sweep: 0.11, gain, attack: 0.001 });
    noise(o, t, 0.03, { type: 'lowpass', f: 1800, gain: gain * 0.5, attack: 0.001 });
  }

  tom(o: Out, t: number, gain: number, f = 110): void {
    tone(o, t, 0.3, { f: f * 1.5, f1: f * 0.7, sweep: 0.14, gain, attack: 0.001 });
    noise(o, t, 0.1, { type: 'bandpass', f: f * 5, q: 1.2, gain: gain * 0.4, attack: 0.001 });
  }

  /** Big hollow war drum. */
  deep(o: Out, t: number, gain: number): void {
    tone(o, t, 0.9, { f: 78, f1: 34, sweep: 0.25, gain, attack: 0.002 });
    tone(o, t, 0.5, { type: 'triangle', f: 156, f1: 70, sweep: 0.2, gain: gain * 0.3, attack: 0.002 });
    noise(o, t, 0.4, { brown: true, type: 'lowpass', f: 380, f1: 90, gain: gain * 0.8, attack: 0.003 });
    noise(o, t, 0.04, { type: 'bandpass', f: 1300, q: 1, gain: gain * 0.3, attack: 0.001 });
  }

  shaker(o: Out, t: number, gain: number): void {
    noise(o, t, 0.05, { type: 'highpass', f: 5200, gain, attack: 0.004 });
  }

  // ── sustained layers ──

  drone(o: Out, t: number, midi: number, gain: number, cutoff: number, fifth: boolean): Sustained {
    const ac = this.ac;
    const f = mtof(midi);
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = cutoff;
    lp.Q.value = 0.7;
    const g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 4);
    // Slow swell so the drone breathes.
    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.05 + Math.random() * 0.04;
    const depth = ac.createGain();
    depth.gain.value = gain * 0.35;
    lfo.connect(depth);
    depth.connect(g.gain);
    lfo.start(t);
    lp.connect(g);
    g.connect(o.dest);
    const oscs: OscillatorNode[] = [lfo];
    const voices: [number, OscillatorType, number, number][] = [
      [f, 'sawtooth', -6, 0.5],
      [f, 'sawtooth', 7, 0.5],
      [f / 2, 'sine', 0, 0.9],
    ];
    if (fifth) voices.push([f * 1.5, 'triangle', 3, 0.3]);
    for (const [vf, type, det, vg] of voices) {
      const osc = ac.createOscillator();
      osc.type = type;
      osc.frequency.value = vf;
      osc.detune.value = det;
      const og = ac.createGain();
      og.gain.value = vg;
      osc.connect(og);
      og.connect(lp);
      osc.start(t);
      oscs.push(osc);
    }
    return {
      stop(at: number) {
        for (const osc of oscs) {
          try {
            osc.stop(at);
          } catch {
            /* already stopped */
          }
        }
      },
    };
  }

  /** Moaning wind: looped noise through a wandering band-pass. */
  wind(o: Out, t: number, gain: number): Sustained {
    const ac = this.ac;
    const src = ac.createBufferSource();
    src.buffer = o.white;
    src.loop = true;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 420;
    bp.Q.value = 1.1;
    const g = ac.createGain();
    g.gain.value = gain * 0.55;
    const lfoF = ac.createOscillator();
    lfoF.frequency.value = 0.07 + Math.random() * 0.05;
    const dF = ac.createGain();
    dF.gain.value = 240;
    lfoF.connect(dF);
    dF.connect(bp.frequency);
    const lfoG = ac.createOscillator();
    lfoG.frequency.value = 0.11 + Math.random() * 0.07;
    const dG = ac.createGain();
    dG.gain.value = gain * 0.4;
    lfoG.connect(dG);
    dG.connect(g.gain);
    // A second, lower layer for body.
    const low = ac.createBufferSource();
    low.buffer = o.brown;
    low.loop = true;
    const lowLp = ac.createBiquadFilter();
    lowLp.type = 'lowpass';
    lowLp.frequency.value = 260;
    const lowG = ac.createGain();
    lowG.gain.value = gain * 0.5;
    src.connect(bp);
    bp.connect(g);
    g.connect(o.dest);
    low.connect(lowLp);
    lowLp.connect(lowG);
    lowG.connect(o.dest);
    src.start(t, Math.random() * 2);
    low.start(t, Math.random() * 3);
    lfoF.start(t);
    lfoG.start(t);
    return stopAll([src, low, lfoF, lfoG]);
  }

  /** Lapping / trickling water: bright filtered noise with quick irregular flutter. */
  water(o: Out, t: number, gain: number): Sustained {
    const ac = this.ac;
    const src = ac.createBufferSource();
    src.buffer = o.white;
    src.loop = true;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    bp.Q.value = 0.7;
    const g = ac.createGain();
    g.gain.value = gain * 0.22;
    const l1 = ac.createOscillator();
    l1.frequency.value = 0.31;
    const l2 = ac.createOscillator();
    l2.frequency.value = 2.3;
    const d1 = ac.createGain();
    d1.gain.value = gain * 0.1;
    const d2 = ac.createGain();
    d2.gain.value = gain * 0.05;
    l1.connect(d1);
    d1.connect(g.gain);
    l2.connect(d2);
    d2.connect(g.gain);
    const dF = ac.createGain();
    dF.gain.value = 500;
    l1.connect(dF);
    dF.connect(bp.frequency);
    const low = ac.createBufferSource();
    low.buffer = o.brown;
    low.loop = true;
    const lowLp = ac.createBiquadFilter();
    lowLp.type = 'lowpass';
    lowLp.frequency.value = 480;
    const lowG = ac.createGain();
    lowG.gain.value = gain * 0.35;
    src.connect(bp);
    bp.connect(g);
    g.connect(o.dest);
    low.connect(lowLp);
    lowLp.connect(lowG);
    lowG.connect(o.dest);
    src.start(t, Math.random() * 2);
    low.start(t, Math.random() * 3);
    l1.start(t);
    l2.start(t);
    return stopAll([src, low, l1, l2]);
  }
}

function stopAll(nodes: AudioScheduledSourceNode[]): Sustained {
  return {
    stop(at: number) {
      for (const n of nodes) {
        try {
          n.stop(at);
        } catch {
          /* already stopped */
        }
      }
    },
  };
}
