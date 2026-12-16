/**
 * WebAudio graph for EVERNIGHT.
 *
 *   sfx  ─┐                      ┌─ sfxWet ──┐
 *   music ┴→ master → compressor │           ├→ convolver → reverbOut → master
 *                   → destination└─ musicWet ┘
 *
 * The context is created lazily on resume() (must come from a user gesture).
 * Until then — or forever, if WebAudio is missing — `graph` is null and every
 * caller treats that as "do nothing".
 */

export interface Graph {
  ac: AudioContext;
  master: GainNode;
  music: GainNode;
  sfx: GainNode;
  /** Reverb sends; their gain tracks the matching bus volume. */
  musicWet: GainNode;
  sfxWet: GainNode;
  white: AudioBuffer;
  brown: AudioBuffer;
  hasPanner: boolean;
}

export interface Volumes {
  master: number;
  music: number;
  sfx: number;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class AudioEngine {
  graph: Graph | null = null;
  readonly volumes: Volumes = { master: 0.8, music: 0.65, sfx: 0.85 };
  private dead = false;

  /** True once sound can actually be produced. */
  get running(): boolean {
    return this.graph !== null && this.graph.ac.state === 'running';
  }

  resume(): void {
    if (this.dead) return;
    try {
      if (!this.graph) {
        this.graph = this.build();
        if (!this.graph) {
          this.dead = true;
          return;
        }
      }
      const ac = this.graph.ac;
      if (ac.state === 'suspended') {
        const p = ac.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch (err) {
      console.warn('[audio] WebAudio unavailable', err);
      this.dead = true;
      this.graph = null;
    }
  }

  setVolumes(v: Partial<Volumes>): void {
    if (typeof v.master === 'number' && isFinite(v.master)) this.volumes.master = clamp01(v.master);
    if (typeof v.music === 'number' && isFinite(v.music)) this.volumes.music = clamp01(v.music);
    if (typeof v.sfx === 'number' && isFinite(v.sfx)) this.volumes.sfx = clamp01(v.sfx);
    const g = this.graph;
    if (!g) return;
    try {
      const t = g.ac.currentTime;
      g.master.gain.setTargetAtTime(this.volumes.master, t, 0.04);
      g.music.gain.setTargetAtTime(this.volumes.music, t, 0.04);
      g.musicWet.gain.setTargetAtTime(this.volumes.music, t, 0.04);
      g.sfx.gain.setTargetAtTime(this.volumes.sfx, t, 0.04);
      g.sfxWet.gain.setTargetAtTime(this.volumes.sfx, t, 0.04);
    } catch {
      /* ignore */
    }
  }

  private build(): Graph | null {
    const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;
    const ac = new Ctor({ latencyHint: 'interactive' });

    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -15;
    comp.knee.value = 16;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    comp.connect(ac.destination);

    const master = ac.createGain();
    master.gain.value = this.volumes.master;
    master.connect(comp);

    const music = ac.createGain();
    music.gain.value = this.volumes.music;
    music.connect(master);

    const sfx = ac.createGain();
    sfx.gain.value = this.volumes.sfx;
    sfx.connect(master);

    const conv = ac.createConvolver();
    conv.buffer = makeImpulse(ac, 3.2);
    const reverbOut = ac.createGain();
    reverbOut.gain.value = 0.85;
    conv.connect(reverbOut);
    reverbOut.connect(master);

    const musicWet = ac.createGain();
    musicWet.gain.value = this.volumes.music;
    musicWet.connect(conv);
    const sfxWet = ac.createGain();
    sfxWet.gain.value = this.volumes.sfx;
    sfxWet.connect(conv);

    return {
      ac,
      master,
      music,
      sfx,
      musicWet,
      sfxWet,
      white: makeWhite(ac, 2.5),
      brown: makeBrown(ac, 4),
      hasPanner: typeof ac.createStereoPanner === 'function',
    };
  }
}

/** A stone-hall impulse: decaying stereo noise that darkens as it rings out, with a few early slaps. */
function makeImpulse(ac: AudioContext, seconds: number): AudioBuffer {
  const sr = ac.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ac.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = Math.pow(1 - t, 2.6);
      // One-pole low-pass whose coefficient shrinks over time → highs die first.
      const k = 0.55 * (1 - t) + 0.06;
      lp += (Math.random() * 2 - 1 - lp) * k;
      d[i] = lp * env;
    }
    // Early reflections, different per channel for width.
    for (let r = 0; r < 7; r++) {
      const at = Math.floor(sr * (0.011 + r * 0.013 + ch * 0.0037 + Math.random() * 0.006));
      if (at < len) d[at] += (r % 2 ? -1 : 1) * (0.7 - r * 0.08);
    }
    // Soft pre-delay fade-in so the dry transient stays crisp.
    const fade = Math.floor(sr * 0.004);
    for (let i = 0; i < fade; i++) d[i] *= i / fade;
  }
  return buf;
}

function makeWhite(ac: AudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function makeBrown(ac: AudioContext, seconds: number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  let peak = 0.0001;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last;
    const a = Math.abs(last);
    if (a > peak) peak = a;
  }
  // Normalise, and cross-fade the tail into the head so the loop point is silent.
  const xf = Math.floor(ac.sampleRate * 0.05);
  const norm = 0.95 / peak;
  for (let i = 0; i < len; i++) d[i] *= norm;
  for (let i = 0; i < xf; i++) {
    const t = i / xf;
    d[len - xf + i] = d[len - xf + i] * (1 - t) + d[i] * t;
  }
  return buf;
}
