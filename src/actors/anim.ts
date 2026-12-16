/**
 * Procedural pose / clip animation.
 *
 * A pose is a map of joint name → euler offset from the joint's rest rotation
 * ("armR": [rx, ry, rz]); a key ending in "@" is a position offset from rest
 * ("hips@": [x, y, z]). A clip is a timed list of poses with per-key easing,
 * optionally layered over a constant base pose and a procedural function
 * (walk cycles etc. are functions of phase). The Animator cross-fades between
 * clips by blending from a snapshot of the last evaluated pose.
 *
 * Sign conventions (character faces -Z, right side is +X):
 *   rx > 0  pitches up  — a hanging limb swings forward, a torso leans back
 *   ry > 0  turns left
 *   rz > 0  swings a hanging limb toward +X (the character's right)
 */
import type { AnimName } from '../core/contracts';

export type Ease = 'lin' | 'in' | 'out' | 'io' | 'snap' | 'back';
export type Pose = Record<string, readonly number[]>;

export interface KeyDef {
  t: number;
  pose: Pose;
  /** Easing of the segment that ARRIVES at this key. */
  ease?: Ease;
}

/** t = seconds into the clip, phase = t / duration. Writes are additive. */
export type ProcFn = (t: number, phase: number, w: PoseWriter) => void;

export interface ClipDef {
  duration: number;
  /** Loops forever unless played with once. */
  loop?: boolean;
  /** Non-looping clip that keeps its last pose (die, sit, block) instead of returning to idle. */
  hold?: boolean;
  /** Cross-fade-in time, seconds. */
  fade?: number;
  base?: Pose;
  keys?: KeyDef[];
  proc?: ProcFn;
}

interface SparsePose {
  idx: Uint16Array;
  val: Float32Array;
}

interface CompiledKey extends SparsePose {
  t: number;
  ease: Ease;
}

export interface Clip {
  duration: number;
  loop: boolean;
  hold: boolean;
  fade: number;
  base: SparsePose | null;
  keys: CompiledKey[] | null;
  proc: ProcFn | null;
}

export type ClipSet = Record<AnimName, Clip>;

export const CHANNELS_PER_JOINT = 6;

/** Additive writer into a pose buffer, addressed by joint name. Unknown joints are ignored. */
export class PoseWriter {
  buf: Float32Array = new Float32Array(0);
  constructor(private readonly index: Map<string, number>) {}

  rot(joint: string, x: number, y = 0, z = 0): void {
    const i = this.index.get(joint);
    if (i === undefined) return;
    const o = i * CHANNELS_PER_JOINT;
    const b = this.buf;
    b[o] += x;
    b[o + 1] += y;
    b[o + 2] += z;
  }

  pos(joint: string, x: number, y: number, z: number): void {
    const i = this.index.get(joint);
    if (i === undefined) return;
    const o = i * CHANNELS_PER_JOINT + 3;
    const b = this.buf;
    b[o] += x;
    b[o + 1] += y;
    b[o + 2] += z;
  }

  /** Resolved joint index, or -1. */
  joint(name: string): number {
    return this.index.get(name) ?? -1;
  }
}

function compilePose(pose: Pose, index: Map<string, number>): SparsePose {
  const idx: number[] = [];
  const val: number[] = [];
  for (const key of Object.keys(pose)) {
    const isPos = key.endsWith('@');
    const name = isPos ? key.slice(0, -1) : key;
    const j = index.get(name);
    if (j === undefined) continue;
    const v = pose[key];
    const o = j * CHANNELS_PER_JOINT + (isPos ? 3 : 0);
    for (let k = 0; k < 3; k++) {
      const x = v[k] ?? 0;
      if (x === 0) continue;
      idx.push(o + k);
      val.push(x);
    }
  }
  return { idx: Uint16Array.from(idx), val: Float32Array.from(val) };
}

export function compileClip(def: ClipDef, index: Map<string, number>): Clip {
  let keys: CompiledKey[] | null = null;
  if (def.keys && def.keys.length) {
    keys = def.keys
      .map((k) => ({ ...compilePose(k.pose, index), t: k.t, ease: k.ease ?? 'io' }))
      .sort((a, b) => a.t - b.t);
  }
  return {
    duration: def.duration,
    loop: !!def.loop,
    hold: !!def.hold,
    fade: def.fade ?? 0.15,
    base: def.base ? compilePose(def.base, index) : null,
    keys,
    proc: def.proc ?? null,
  };
}

/** Mirrors a pose left ↔ right: swaps the trailing R/L of joint names and negates yaw/roll (and x offsets). */
export function mirror(pose: Pose): Pose {
  const out: Record<string, readonly number[]> = {};
  for (const key of Object.keys(pose)) {
    const isPos = key.endsWith('@');
    const name = isPos ? key.slice(0, -1) : key;
    const last = name[name.length - 1];
    const swapped = last === 'R' ? name.slice(0, -1) + 'L' : last === 'L' ? name.slice(0, -1) + 'R' : name;
    const v = pose[key];
    out[swapped + (isPos ? '@' : '')] = isPos ? [-(v[0] ?? 0), v[1] ?? 0, v[2] ?? 0] : [v[0] ?? 0, -(v[1] ?? 0), -(v[2] ?? 0)];
  }
  return out;
}

/** Expands "arm": [...] style symmetric entries: keys ending in "*" are written to both sides (mirrored on L). */
export function sym(pose: Pose): Pose {
  const out: Record<string, readonly number[]> = {};
  for (const key of Object.keys(pose)) {
    if (!key.endsWith('*')) {
      out[key] = pose[key];
      continue;
    }
    const name = key.slice(0, -1);
    const v = pose[key];
    out[name + 'R'] = v;
    out[name + 'L'] = [v[0] ?? 0, -(v[1] ?? 0), -(v[2] ?? 0)];
  }
  return out;
}

function ease(kind: Ease, t: number): number {
  switch (kind) {
    case 'lin':
      return t;
    case 'in':
      return t * t;
    case 'out':
      return 1 - (1 - t) * (1 - t);
    case 'snap': {
      const u = 1 - t;
      return 1 - u * u * u * u;
    }
    case 'back': {
      const c = 1.70158;
      const u = t - 1;
      return 1 + (c + 1) * u * u * u + c * u * u;
    }
    default:
      return t * t * (3 - 2 * t);
  }
}

function addSparse(out: Float32Array, p: SparsePose, w: number): void {
  const idx = p.idx;
  const val = p.val;
  for (let i = 0; i < idx.length; i++) out[idx[i]] += val[i] * w;
}

/** Evaluates a clip at time t into out (overwrites). */
export function evalClip(clip: Clip, t: number, out: Float32Array, writer: PoseWriter): void {
  out.fill(0);
  if (clip.base) addSparse(out, clip.base, 1);
  const keys = clip.keys;
  if (keys) {
    const n = keys.length;
    if (t <= keys[0].t) addSparse(out, keys[0], 1);
    else if (t >= keys[n - 1].t) addSparse(out, keys[n - 1], 1);
    else {
      let i = 0;
      while (i < n - 2 && keys[i + 1].t <= t) i++;
      const a = keys[i];
      const b = keys[i + 1];
      const span = b.t - a.t;
      const w = span > 1e-6 ? ease(b.ease, (t - a.t) / span) : 1;
      addSparse(out, a, 1 - w);
      addSparse(out, b, w);
    }
  }
  if (clip.proc) {
    writer.buf = out;
    clip.proc(t, clip.duration > 0 ? t / clip.duration : 0, writer);
  }
}

const PI = Math.PI;
const TAU = Math.PI * 2;

export interface PlayOpts {
  once?: boolean;
  speed?: number;
  onDone?: () => void;
  force?: boolean;
}

/**
 * Plays clips for one actor. `pose` always holds the current cross-faded
 * clip result (rest-relative channel values), before procedural layers.
 */
export class Animator {
  current: AnimName = 'idle';
  time = 0;
  speed = 1;
  readonly pose: Float32Array;
  private readonly from: Float32Array;
  private readonly tmp: Float32Array;
  private clip: Clip;
  private once = false;
  private finished = false;
  private onDone: (() => void) | null = null;
  private fade = 1;
  private fadeDur = 0.15;

  constructor(private readonly clips: ClipSet, private readonly writer: PoseWriter, jointCount: number) {
    const n = jointCount * CHANNELS_PER_JOINT;
    this.pose = new Float32Array(n);
    this.from = new Float32Array(n);
    this.tmp = new Float32Array(n);
    this.clip = clips.idle;
    evalClip(this.clip, 0, this.pose, writer);
  }

  /** 0..1 position within the current clip. */
  get phase(): number {
    const d = this.clip.duration;
    return d > 0 ? Math.min(this.time / d, 1) : 0;
  }

  /** True while a one-shot clip is still running. */
  get playingOnce(): boolean {
    return !this.finished && (this.once || !this.clip.loop);
  }

  duration(anim: AnimName): number {
    return this.clips[anim].duration;
  }

  play(anim: AnimName, opts?: PlayOpts): void {
    const speed = opts?.speed ?? 1;
    const once = !!opts?.once;
    if (anim === this.current && !opts?.force) {
      // Same clip requested again (AI calling play('walk') every frame, a held block, a corpse):
      // keep playing / holding it, just refresh speed and callback. Use force to restart.
      // Exception: a one-shot action re-requested in its recovery half chains into a fresh one.
      const chain = !this.clip.loop && !this.clip.hold && this.time > this.clip.duration * 0.5;
      if (!chain) {
        this.speed = speed;
        if (!this.finished) {
          if (opts?.onDone) this.onDone = opts.onDone;
          if (this.clip.loop && once) this.once = true;
        }
        return;
      }
    }
    this.start(anim, speed, once, opts?.onDone ?? null);
  }

  private start(anim: AnimName, speed: number, once: boolean, onDone: (() => void) | null): void {
    // Snapshot the current pose as the cross-fade source; unwrap full turns (rolls) so we never spin back.
    const from = this.from;
    const pose = this.pose;
    for (let i = 0; i < pose.length; i += CHANNELS_PER_JOINT) {
      for (let k = 0; k < 3; k++) {
        let v = pose[i + k];
        if (v > PI || v < -PI) {
          v = ((((v + PI) % TAU) + TAU) % TAU) - PI;
        }
        from[i + k] = v;
      }
      from[i + 3] = pose[i + 3];
      from[i + 4] = pose[i + 4];
      from[i + 5] = pose[i + 5];
    }
    this.clip = this.clips[anim];
    this.current = anim;
    this.time = 0;
    this.speed = speed;
    this.once = once;
    this.finished = false;
    this.onDone = onDone;
    this.fadeDur = this.clip.fade;
    this.fade = this.fadeDur > 0 ? 0 : 1;
  }

  update(dt: number): void {
    const clip = this.clip;
    let done = false;
    if (!this.finished) {
      this.time += dt * this.speed;
      const d = clip.duration;
      if (clip.loop && !this.once) {
        if (d > 0 && this.time >= d) this.time %= d;
      } else if (this.time >= d) {
        this.time = d;
        this.finished = true;
        done = true;
      }
    }
    if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + dt / this.fadeDur);
      evalClip(clip, this.time, this.tmp, this.writer);
      const w = this.fade * this.fade * (3 - 2 * this.fade);
      const from = this.from;
      const tmp = this.tmp;
      const pose = this.pose;
      for (let i = 0; i < pose.length; i++) pose[i] = from[i] + (tmp[i] - from[i]) * w;
    } else {
      evalClip(clip, this.time, this.pose, this.writer);
    }
    if (done) {
      const cb = this.onDone;
      this.onDone = null;
      if (!clip.hold) this.start('idle', 1, false, null);
      if (cb) cb();
    }
  }
}
