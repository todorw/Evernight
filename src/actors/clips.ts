/**
 * Clip library + procedural layer shared by every humanoid rig (knight,
 * wizards, skeletons, bosses …). Clips are authored against the joint names
 * created by parts.humanJoints(); joints a rig does not have are ignored, so
 * robed figures simply skip the leg channels.
 *
 * Melee timing (fractions of the clip): 'attack' and 'attack2' strike at 0.47,
 * 'heavy' at 0.55, 'cast' releases at 0.52. See STRIKE_AT.
 */
import type { AnimName } from '../core/contracts';
import { mirror, sym, type ClipDef, type Pose, type ProcFn } from './anim';
import type { LayerFn } from './rig';

export type Stance = 'side' | 'clasp' | 'weapon' | 'twoHand' | 'staff' | 'claws' | 'float';
export type DeathStyle = 'fall' | 'collapse' | 'sink';

/** Fraction of the clip at which the blow lands / the spell leaves the hand. */
export const STRIKE_AT: Record<'attack' | 'attack2' | 'heavy' | 'cast', number> = { attack: 0.47, attack2: 0.47, heavy: 0.55, cast: 0.52 };

/** Ground speed (m/s, for a rig of scale 1) at which the walk / run cycles do not slide, at play speed 1. */
export const LOCO_SPEED = { walk: 1.6, run: 5.4 };

export interface HumanoidAnimCfg {
  stance: Stance;
  death: DeathStyle;
  /** Rest pelvis height (unscaled metres) and pelvis height when seated. */
  hipY: number;
  seatY: number;
  /** Leg swing multiplier. */
  stride?: number;
  armSwing?: number;
  /** Time multiplier for action clips: > 1 is slower and heavier. */
  weight?: number;
  /** Raises both arms to cast (wizards, wraiths) instead of a one-handed thrust. */
  caster?: boolean;
  /** Glides instead of stepping (wraith). */
  floaty?: boolean;
  /** Undead twitchiness 0..1. */
  jitter?: number;
  /** Constant forward lean on locomotion (ghoul). */
  hunch?: number;
  /** Legs splayed wide when seated (the Dark Lord's sprawl). */
  sprawl?: number;
}

const TAU = Math.PI * 2;

const STANCES: Record<Stance, Pose> = {
  side: sym({ 'arm*': [0.04, 0, 0.09], 'fore*': [0.18, 0, 0] }),
  clasp: sym({ 'arm*': [0.2, 1.15, 0.12], 'fore*': [1.35, 0, 0], 'hand*': [0.1, 0, 0] }),
  weapon: { armR: [0.1, 0, 0.16], foreR: [0.45, 0, 0], handR: [0.1, 0, 0], armL: [0.08, 0, -0.14], foreL: [0.4, 0, 0] },
  twoHand: { armR: [0.3, 0.35, 0.14], foreR: [0.95, 0, 0], handR: [-0.35, 0, 0], armL: [0.45, -0.95, -0.08], foreL: [1.15, 0, 0] },
  staff: { armR: [0.2, 0, 0.26], foreR: [1.38, 0, 0], armL: [0.04, 0, -0.1], foreL: [0.2, 0, 0] },
  claws: sym({ 'arm*': [0.45, 0, 0.18], 'fore*': [0.75, 0, 0], 'hand*': [0.3, 0, 0] }),
  float: sym({ 'arm*': [0.15, 0, 0.3], 'fore*': [0.45, 0, 0] }),
};

function locomotion(cfg: HumanoidAnimCfg, run: boolean): ProcFn {
  const stride = cfg.stride ?? 1;
  const A = (run ? 0.82 : 0.5) * stride;
  const K = run ? 1.55 : 0.95;
  const armsLocked = cfg.stance === 'clasp';
  const armed = cfg.stance === 'weapon' || cfg.stance === 'twoHand' || cfg.stance === 'staff';
  const swing = (run ? 0.85 : 0.42) * (cfg.armSwing ?? 1) * (armsLocked ? 0.12 : 1);
  const swingR = swing * (armed ? 0.45 : 1);
  const swingL = swing * (cfg.stance === 'twoHand' ? 0.35 : 1);
  const bob = run ? 0.055 : 0.025;
  const lean = (run ? -0.2 : -0.05) - (cfg.hunch ?? 0) * (run ? 0.25 : 0.1);
  if (cfg.floaty) {
    return (_t, ph, w) => {
      const a = ph * TAU;
      const s = Math.sin(a);
      w.rot('spine', run ? -0.3 : -0.14, 0, 0.03 * s);
      w.rot('head', run ? 0.22 : 0.1, 0, 0);
      w.rot('armR', run ? -0.5 : -0.15, 0, 0.1 + 0.05 * s);
      w.rot('armL', run ? -0.5 : -0.15, 0, -0.1 + 0.05 * s);
      w.rot('robe', (run ? 0.3 : 0.12) + 0.04 * Math.sin(a * 2), 0, 0.05 * s);
      w.pos('hips', 0, 0.03 * Math.sin(a * 2), 0);
    };
  }
  return (_t, ph, w) => {
    const a = ph * TAU;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const swingRt = Math.max(0, c);
    const swingLt = Math.max(0, -c);
    w.rot('thighR', A * s + 0.06, 0, 0);
    w.rot('thighL', -A * s + 0.06, 0, 0);
    w.rot('shinR', -(0.1 + K * swingRt * swingRt), 0, 0);
    w.rot('shinL', -(0.1 + K * swingLt * swingLt), 0, 0);
    w.rot('footR', 0.28 * s - 0.15 * swingRt, 0, 0);
    w.rot('footL', -0.28 * s - 0.15 * swingLt, 0, 0);
    w.pos('hips', 0, -bob * s * s - (run ? 0.03 : 0), 0);
    w.rot('hips', 0, 0.14 * A * s, 0.035 * c);
    w.rot('spine', lean, -0.1 * A * s, -0.03 * c);
    w.rot('chest', 0, -0.14 * A * s, 0);
    w.rot('head', -lean * 0.7, 0.1 * A * s, 0);
    w.rot('armR', -swingR * s, 0, 0);
    w.rot('armL', swingL * s, 0, 0);
    w.rot('foreR', swingR * (run ? 0.9 : 0.25) * (0.6 - 0.4 * s), 0, 0);
    w.rot('foreL', swingL * (run ? 0.9 : 0.25) * (0.6 + 0.4 * s), 0, 0);
    // Cloth follows the legs.
    w.rot('robe', 0.025 * Math.sin(a * 2) * stride, 0, 0.035 * s * stride);
    w.rot('skirt', 0.45 * A * Math.abs(s), 0, 0);
    w.rot('skirt2', -0.3 * A * Math.abs(s), 0, 0);
  };
}

function idleProc(cfg: HumanoidAnimCfg): ProcFn {
  const armed = cfg.stance === 'weapon' || cfg.stance === 'twoHand';
  return (_t, ph, w) => {
    const a = ph * TAU;
    const s = Math.sin(a);
    w.pos('hips', 0, -0.006 * (1 + Math.sin(a * 2)), 0);
    w.rot('hips', 0, 0, -0.012 * s);
    w.rot('spine', 0, 0, 0.012 * s);
    w.rot('thighR', 0, 0, 0.012 * s);
    w.rot('thighL', 0, 0, 0.012 * s);
    if (armed) w.rot('foreR', 0.03 * Math.sin(a * 2), 0, 0);
  };
}

/** Builds the full AnimName → clip table for a humanoid. */
export function humanoidClips(cfg: HumanoidAnimCfg): Record<AnimName, ClipDef> {
  const S = STANCES[cfg.stance];
  const P = (p: Pose): Pose => ({ ...S, ...sym(p) });
  const wt = cfg.weight ?? 1;
  const drop = cfg.hipY;
  const two = cfg.stance === 'twoHand' || cfg.stance === 'staff';

  // ── melee ──
  // Light attack: right-to-left horizontal cut driven mostly by the torso.
  const a1Wind = P({
    hips: [0, -0.2, 0], spine: [0.04, -0.35, 0], chest: [0, -0.5, 0], neck: [0, 0.4, 0], head: [0, 0.4, 0],
    armR: [1.0, -0.4, 0.95], foreR: [1.0, 0, 0], handR: [-0.5, 0, 0],
    armL: two ? [1.0, -1.3, -0.1] : [0.3, 0, -0.35], foreL: two ? [0.9, 0, 0] : [0.9, 0, 0],
    thighR: [-0.2, 0, 0.06], shinR: [-0.15, 0, 0], thighL: [0.25, 0, -0.06], shinL: [-0.3, 0, 0],
    'hips@': [0, -0.04, 0.05], skirt: [0.2, 0, 0], cape: [-0.15, 0.2, 0],
  });
  const a1Strike = P({
    hips: [0, 0.2, 0], spine: [-0.16, 0.25, 0], chest: [0, 0.4, 0], neck: [0, -0.3, 0], head: [0.1, -0.3, 0],
    armR: [1.25, 0.45, 0.3], foreR: [0.2, 0, 0], handR: [-1.15, 0, 0],
    armL: two ? [1.2, -0.75, 0] : [-0.2, 0, -0.5], foreL: two ? [0.5, 0, 0] : [0.7, 0, 0],
    thighR: [-0.4, 0, 0.05], shinR: [-0.25, 0, 0], thighL: [0.55, 0, -0.05], shinL: [-0.65, 0, 0],
    'hips@': [0, -0.09, -0.16], skirt: [0.5, 0, 0], skirt2: [-0.4, 0, 0], cape: [-0.3, -0.2, 0],
  });
  const a1Follow = P({
    hips: [0, 0.3, 0], spine: [-0.14, 0.4, 0], chest: [0, 0.55, 0], neck: [0, -0.4, 0], head: [0.1, -0.4, 0],
    armR: [1.05, 1.1, 0.05], foreR: [0.55, 0, 0], handR: [-0.9, 0, 0],
    armL: two ? [1.0, -0.3, -0.2] : [-0.3, 0, -0.5], foreL: two ? [0.9, 0, 0] : [0.7, 0, 0],
    thighR: [-0.4, 0, 0.05], shinR: [-0.3, 0, 0], thighL: [0.55, 0, -0.05], shinL: [-0.65, 0, 0],
    'hips@': [0, -0.08, -0.14], skirt: [0.5, 0, 0], skirt2: [-0.4, 0, 0], cape: [-0.2, -0.3, 0],
  });
  const dA = 0.56 * wt;
  const attack: ClipDef = {
    duration: dA, fade: 0.08,
    keys: [
      { t: 0, pose: S },
      { t: dA * 0.27, pose: a1Wind, ease: 'out' },
      { t: dA * 0.47, pose: a1Strike, ease: 'snap' },
      { t: dA * 0.64, pose: a1Follow, ease: 'out' },
      { t: dA, pose: S, ease: 'io' },
    ],
  };

  // Second attack: backhand, left-to-right.
  const a2Wind = P({
    hips: [0, 0.2, 0], spine: [0.03, 0.3, 0], chest: [0, 0.45, 0], neck: [0, -0.35, 0], head: [0, -0.35, 0],
    armR: [1.15, 1.25, 0.0], foreR: [1.15, 0, 0], handR: [-0.6, 0, 0],
    armL: two ? [0.9, -0.2, -0.3] : [0.1, 0, -0.3], foreL: two ? [1.3, 0, 0] : [0.6, 0, 0],
    thighR: [0.2, 0, 0.05], shinR: [-0.3, 0, 0], thighL: [-0.15, 0, -0.05], shinL: [-0.15, 0, 0],
    'hips@': [0, -0.04, 0.03], skirt: [0.2, 0, 0], cape: [-0.15, -0.2, 0],
  });
  const a2Strike = P({
    hips: [0, -0.2, 0], spine: [-0.14, -0.25, 0], chest: [0, -0.4, 0], neck: [0, 0.3, 0], head: [0.1, 0.3, 0],
    armR: [1.3, -0.25, 0.75], foreR: [0.12, 0, 0], handR: [-1.2, 0, 0],
    armL: two ? [1.3, -1.2, 0] : [0.2, 0, -0.5], foreL: two ? [0.5, 0, 0] : [0.9, 0, 0],
    thighR: [0.55, 0, 0.05], shinR: [-0.65, 0, 0], thighL: [-0.4, 0, -0.05], shinL: [-0.25, 0, 0],
    'hips@': [0, -0.09, -0.16], skirt: [0.5, 0, 0], skirt2: [-0.4, 0, 0], cape: [-0.3, 0.2, 0],
  });
  const a2Follow = P({
    hips: [0, -0.3, 0], spine: [-0.1, -0.4, 0], chest: [0, -0.55, 0], neck: [0, 0.4, 0], head: [0.1, 0.4, 0],
    armR: [1.0, -0.5, 1.15], foreR: [0.4, 0, 0], handR: [-0.9, 0, 0],
    armL: two ? [1.0, -1.3, 0] : [0.3, 0, -0.4], foreL: two ? [0.8, 0, 0] : [0.9, 0, 0],
    thighR: [0.55, 0, 0.05], shinR: [-0.65, 0, 0], thighL: [-0.4, 0, -0.05], shinL: [-0.3, 0, 0],
    'hips@': [0, -0.08, -0.14], skirt: [0.5, 0, 0], skirt2: [-0.4, 0, 0], cape: [-0.2, 0.3, 0],
  });
  const dA2 = 0.6 * wt;
  const attack2: ClipDef = {
    duration: dA2, fade: 0.08,
    keys: [
      { t: 0, pose: S },
      { t: dA2 * 0.27, pose: a2Wind, ease: 'out' },
      { t: dA2 * 0.47, pose: a2Strike, ease: 'snap' },
      { t: dA2 * 0.64, pose: a2Follow, ease: 'out' },
      { t: dA2, pose: S, ease: 'io' },
    ],
  };

  // Heavy: two-handed overhead chop.
  const hRaise = P({
    spine: [0.2, 0, 0], chest: [0.12, 0, 0], head: [-0.2, 0, 0],
    armR: [2.75, 0, 0.2], foreR: [0.8, 0, 0], handR: [0.2, 0, 0],
    armL: [2.65, 0, -0.25], foreL: [0.9, 0, 0],
    thighL: [0.15, 0, 0], shinL: [-0.2, 0, 0], thighR: [-0.1, 0, 0],
    'hips@': [0, 0.02, 0.06], cape: [0.1, 0, 0], robe: [-0.05, 0, 0],
  });
  const hSlam = P({
    spine: [-0.5, 0, 0], chest: [-0.2, 0, 0], head: [0.4, 0, 0],
    armR: [0.85, 0.25, 0.1], foreR: [0.2, 0, 0], handR: [-1.1, 0, 0],
    armL: [0.85, -0.45, -0.1], foreL: [0.45, 0, 0],
    thighL: [0.75, 0, 0], shinL: [-0.95, 0, 0], thighR: [-0.35, 0, 0], shinR: [-0.5, 0, 0],
    'hips@': [0, -0.17, -0.22], skirt: [0.7, 0, 0], skirt2: [-0.6, 0, 0], cape: [-0.5, 0, 0], robe: [0.12, 0, 0],
  });
  const hSettle: Pose = { ...hSlam, ...sym({ spine: [-0.44, 0, 0], armR: [0.8, 0.25, 0.1], cape: [-0.2, 0, 0] }) };
  const dH = 0.95 * wt;
  const heavy: ClipDef = {
    duration: dH, fade: 0.1,
    keys: [
      { t: 0, pose: S },
      { t: dH * 0.38, pose: hRaise, ease: 'io' },
      { t: dH * 0.55, pose: hSlam, ease: 'snap' },
      { t: dH * 0.74, pose: hSettle, ease: 'out' },
      { t: dH, pose: S, ease: 'io' },
    ],
  };

  // ── cast ──
  let cast: ClipDef;
  if (cfg.caster) {
    const d = 1.0 * wt;
    const gather = P({ 'arm*': [2.3, 0, 0.55], 'fore*': [0.7, 0, 0], 'hand*': [0, 0, 0], spine: [0.15, 0, 0], head: [0.25, 0, 0], 'hips@': [0, 0.03, 0], robe: [-0.04, 0, 0] });
    const release = P({ 'arm*': [1.45, 0.25, 0.15], 'fore*': [0.1, 0, 0], 'hand*': [0.6, 0, 0], spine: [-0.22, 0, 0], head: [0.1, 0, 0], 'hips@': [0, -0.04, -0.08], robe: [0.08, 0, 0] });
    cast = {
      duration: d, fade: 0.1,
      keys: [
        { t: 0, pose: S },
        { t: d * 0.38, pose: gather, ease: 'io' },
        { t: d * 0.52, pose: release, ease: 'snap' },
        { t: d * 0.74, pose: release, ease: 'lin' },
        { t: d, pose: S, ease: 'io' },
      ],
    };
  } else {
    const d = 0.8 * wt;
    const gather = P({
      chest: [0, 0.35, 0], spine: [0.08, 0.15, 0], head: [0, -0.4, 0],
      armL: [0.5, 0, -0.5], foreL: [1.7, 0, 0], armR: [-0.1, 0, 0.3],
      'hips@': [0, -0.03, 0.04],
    });
    const release = P({
      chest: [0, -0.4, 0], spine: [-0.14, -0.15, 0], head: [0, 0.45, 0],
      armL: [1.5, 0.15, -0.1], foreL: [0.08, 0, 0], handL: [0.5, 0, 0], armR: [-0.3, 0, 0.35],
      thighL: [0.4, 0, 0], shinL: [-0.5, 0, 0], thighR: [-0.25, 0, 0], shinR: [-0.15, 0, 0],
      'hips@': [0, -0.06, -0.1], skirt: [0.35, 0, 0], skirt2: [-0.3, 0, 0],
    });
    cast = {
      duration: d, fade: 0.1,
      keys: [
        { t: 0, pose: S },
        { t: d * 0.36, pose: gather, ease: 'io' },
        { t: d * 0.52, pose: release, ease: 'snap' },
        { t: d * 0.74, pose: release, ease: 'lin' },
        { t: d, pose: S, ease: 'io' },
      ],
    };
  }

  // ── defence / reactions ──
  const blockPose = P({
    spine: [-0.1, 0.25, 0], chest: [0, 0.2, 0], head: [0.05, -0.4, 0],
    armL: [1.0, -0.75, -0.15], foreL: [1.45, 0, 0], armR: [-0.25, 0, 0.3], foreR: [0.9, 0, 0],
    thighL: [0.35, 0, 0], shinL: [-0.5, 0, 0], thighR: [-0.2, 0, 0.1], shinR: [-0.35, 0, 0],
    'hips@': [0, -0.08, 0], skirt: [0.3, 0, 0], skirt2: [-0.25, 0, 0],
  });
  const block: ClipDef = { duration: 0.15, hold: true, fade: 0.12, keys: [{ t: 0, pose: blockPose }] };

  const tuck: Pose = sym({
    spine: [-0.7, 0, 0], chest: [-0.35, 0, 0], neck: [-0.3, 0, 0], head: [-0.3, 0, 0],
    'arm*': [0.9, 0, 0.2], 'fore*': [1.7, 0, 0], 'thigh*': [1.9, 0, 0], 'shin*': [-2.1, 0, 0],
    skirt: [1.6, 0, 0], skirt2: [-1.2, 0, 0], cape: [-0.6, 0, 0],
  });
  const roll: ClipDef = {
    duration: 0.62, fade: 0.06,
    keys: [
      { t: 0, pose: S },
      { t: 0.1, pose: { ...tuck, hips: [-0.9, 0, 0], 'hips@': [0, -0.4, -0.1] }, ease: 'out' },
      { t: 0.46, pose: { ...tuck, hips: [-5.3, 0, 0], 'hips@': [0, -0.5, 0] }, ease: 'lin' },
      { t: 0.62, pose: P({ hips: [-TAU, 0, 0], 'hips@': [0, -0.24, 0], 'thigh*': [0.9, 0, 0], 'shin*': [-1.3, 0, 0], spine: [-0.3, 0, 0] }), ease: 'out' },
    ],
  };

  const flinch = P({
    spine: [0.28, 0.12, 0], chest: [0.12, 0, 0], head: [0.3, -0.2, 0.12],
    armR: [-0.3, 0, 0.5], armL: [-0.25, 0, -0.55],
    thighR: [0.25, 0, 0], shinR: [-0.45, 0, 0], thighL: [-0.1, 0, 0], shinL: [-0.25, 0, 0],
    'hips@': [0, -0.05, 0.1], jaw: [-0.3, 0, 0], robe: [-0.1, 0, 0], cape: [0.3, 0, 0],
  });
  const hit: ClipDef = {
    duration: 0.36, fade: 0.04,
    keys: [
      { t: 0, pose: S },
      { t: 0.08, pose: flinch, ease: 'out' },
      { t: 0.36, pose: S, ease: 'io' },
    ],
  };

  let die: ClipDef;
  if (cfg.death === 'collapse') {
    const heap = sym({
      hips: [-0.3, 0, 0.1], 'hips@': [0, -(drop - 0.13), 0.05],
      spine: [-1.0, 0, 0.2], chest: [-0.5, 0, 0.1], neck: [-0.5, 0, 0.2], head: [-0.6, 0.3, 0.5], jaw: [-0.5, 0, 0],
      thighR: [1.5, 0, 0.5], shinR: [-2.5, 0, 0], thighL: [1.4, 0, -0.6], shinL: [-2.4, 0, 0],
      armR: [0.4, 0, 0.9], foreR: [1.2, 0, 0], armL: [0.2, 0, -1.1], foreL: [0.9, 0, 0], handR: [0.6, 0, 0],
      robe: [0.9, 0, 0], skirt: [1.3, 0, 0], skirt2: [-1.0, 0, 0], cape: [-0.4, 0, 0],
    });
    die = {
      duration: 1.1, hold: true, fade: 0.06,
      keys: [
        { t: 0, pose: S },
        { t: 0.18, pose: P({ spine: [0.25, 0, 0], head: [0.35, 0, 0.3], jaw: [-0.6, 0, 0], 'arm*': [-0.3, 0, 0.7], 'hips@': [0, 0.03, 0.05] }), ease: 'out' },
        { t: 0.7, pose: heap, ease: 'in' },
        { t: 0.82, pose: { ...heap, 'hips@': [0, -(drop - 0.17), 0.05], head: [-0.4, 0.3, 0.4] }, ease: 'out' },
        { t: 1.1, pose: heap, ease: 'io' },
      ],
    };
  } else if (cfg.death === 'sink') {
    const sunk = sym({
      'hips@': [0, -drop * 0.9, 0], spine: [-1.1, 0, 0], chest: [-0.5, 0, 0], head: [-0.6, 0, 0],
      'arm*': [0.6, 0, 0.5], 'fore*': [1.4, 0, 0], robe: [0.1, 0, 0], cape: [-0.3, 0, 0],
    });
    die = {
      duration: 1.4, hold: true, fade: 0.08,
      keys: [
        { t: 0, pose: S },
        { t: 0.3, pose: sym({ spine: [0.4, 0, 0], head: [0.5, 0, 0], 'arm*': [1.2, 0, 1.2], 'fore*': [0.4, 0, 0], 'hips@': [0, 0.18, 0] }), ease: 'out' },
        { t: 1.4, pose: sunk, ease: 'in' },
      ],
    };
  } else {
    const flat = sym({
      hips: [1.52, 0, 0.06], 'hips@': [0, -(drop - 0.14), 0.35],
      spine: [0.03, 0, 0], head: [-0.15, 0.4, 0],
      armR: [-0.3, 0, 1.2], foreR: [0.3, 0, 0], armL: [-0.2, 0, -0.9], foreL: [0.5, 0, 0],
      thighR: [0.12, 0, 0.16], shinR: [-0.2, 0, 0], thighL: [0.35, 0, -0.1], shinL: [-0.55, 0, 0],
      skirt: [0.15, 0, 0], cape: [0.1, 0, 0],
    });
    die = {
      duration: 1.3, hold: true, fade: 0.06,
      keys: [
        { t: 0, pose: S },
        { t: 0.24, pose: P({ spine: [0.35, 0, 0], head: [0.4, 0, 0], 'arm*': [-0.4, 0, 0.6], 'hips@': [0, -0.1, 0.1], thighR: [0.3, 0, 0], shinR: [-0.7, 0, 0], thighL: [0.2, 0, 0], shinL: [-0.6, 0, 0] }), ease: 'out' },
        { t: 0.66, pose: sym({ hips: [1.1, 0, 0], 'hips@': [0, -(drop - 0.38), 0.25], spine: [0.1, 0, 0], head: [0.3, 0, 0], 'arm*': [-0.7, 0, 0.8], 'thigh*': [0.5, 0, 0], 'shin*': [-0.5, 0, 0] }), ease: 'in' },
        { t: 0.84, pose: flat, ease: 'in' },
        { t: 0.96, pose: { ...flat, 'hips@': [0, -(drop - 0.19), 0.35], hips: [1.46, 0, 0.06] }, ease: 'out' },
        { t: 1.3, pose: flat, ease: 'io' },
      ],
    };
  }

  // ── throne ──
  const sprawl = cfg.sprawl ?? 0.2;
  const sitPose = sym({
    'hips@': [0, -(drop - cfg.seatY), 0.1], hips: [0.1, 0, 0], spine: [0.02, 0, 0], head: [-0.12, 0, 0],
    thighR: [1.5, 0, sprawl], thighL: [1.5, 0, -sprawl], 'shin*': [-1.45, 0, 0], 'foot*': [-0.05, 0, 0],
    armR: [0.35, 0, 0.42], foreR: [1.1, 0.0, 0], handR: [-0.9, 0, 0],
    armL: [0.35, 0, -0.42], foreL: [1.1, 0, 0], handL: [0.2, 0, 0],
    robe: [0.55, 0, 0], skirt: [1.4, 0, 0], skirt2: [-1.4, 0, 0], cape: [0.12, 0, 0],
  });
  const sit: ClipDef = { duration: 0.6, hold: true, fade: 0.35, keys: [{ t: 0, pose: sitPose }] };
  const dR = 1.7 * Math.max(1, wt * 0.9);
  const rise: ClipDef = {
    duration: dR, fade: 0.1,
    keys: [
      { t: 0, pose: sitPose },
      { t: dR * 0.3, pose: { ...sitPose, ...sym({ spine: [-0.45, 0, 0], head: [0.35, 0, 0], 'arm*': [0.5, 0, 0.3], 'fore*': [0.9, 0, 0] }) }, ease: 'io' },
      { t: dR * 0.62, pose: P({ spine: [-0.15, 0, 0], head: [0.15, 0, 0], 'thigh*': [0.3, 0, 0.08], 'shin*': [-0.45, 0, 0], 'hips@': [0, -0.1, -0.1] }), ease: 'io' },
      { t: dR * 0.8, pose: P({ spine: [0.12, 0, 0], chest: [0.1, 0, 0], head: [-0.1, 0, 0], armR: [0.2, 0, 0.7], armL: [0.2, 0, -0.7], 'hips@': [0, 0.01, -0.12] }), ease: 'out' },
      { t: dR, pose: S, ease: 'io' },
    ],
  };

  // ── social ──
  const clasp = cfg.stance === 'clasp';
  const talk: ClipDef = {
    duration: 3.2, loop: true, base: S,
    proc: (_t, ph, w) => {
      const a = ph * TAU;
      const g = Math.max(0, Math.sin(a)) ** 2;
      const g2 = Math.max(0, Math.sin(a * 2 + 1.2)) ** 2;
      w.rot('head', 0.07 * Math.sin(a * 3), 0.1 * Math.sin(a), 0.03 * Math.sin(a * 2));
      w.rot('jaw', -0.12 * Math.abs(Math.sin(a * 9)), 0, 0);
      w.rot('spine', -0.03 * g, 0.04 * Math.sin(a), 0);
      if (clasp) {
        w.rot('armR', 0.25 * g, -0.75 * g, 0.1 * g);
        w.rot('foreR', -0.25 * g, 0, 0);
        w.rot('handR', 0.3 * g, 0, 0);
      } else if (cfg.stance === 'weapon' || cfg.stance === 'twoHand' || cfg.stance === 'staff') {
        w.rot('armL', 0.35 * g, 0, -0.12 * g);
        w.rot('foreL', 0.9 * g + 0.15 * g2, 0, 0);
      } else {
        w.rot('armR', 0.35 * g, 0, 0.12 * g);
        w.rot('foreR', 1.0 * g, 0, 0);
        w.rot('handR', 0.3 * Math.sin(a * 4) * g, 0, 0);
        w.rot('armL', 0.15 * g2, 0, -0.08 * g2);
        w.rot('foreL', 0.6 * g2, 0, 0);
      }
    },
  };
  const cheer: ClipDef = {
    duration: 1.0, loop: true,
    base: P({ 'arm*': [2.7, 0, 0.35], 'fore*': [0.35, 0, 0], head: [0.2, 0, 0], spine: [0.08, 0, 0] }),
    proc: (_t, ph, w) => {
      const a = ph * TAU;
      const s = Math.sin(a * 2);
      w.rot('armR', 0.15 * s, 0, 0.12 * Math.sin(a));
      w.rot('armL', 0.15 * s, 0, 0.12 * Math.sin(a));
      w.rot('foreR', 0.25 * s, 0, 0);
      w.rot('foreL', 0.25 * s, 0, 0);
      w.pos('hips', 0, -0.03 + 0.03 * s, 0);
      w.rot('thighR', 0.12 - 0.12 * s, 0, 0);
      w.rot('thighL', 0.12 - 0.12 * s, 0, 0);
      w.rot('shinR', -0.24 + 0.24 * s, 0, 0);
      w.rot('shinL', -0.24 + 0.24 * s, 0, 0);
      w.rot('robe', 0, 0, 0.03 * Math.sin(a));
    },
  };

  // 'fly' doubles as the airborne (jump / fall) pose for things that cannot fly.
  const fly: ClipDef = cfg.floaty
    ? {
        duration: 2, loop: true,
        base: P({ spine: [-0.35, 0, 0], head: [0.3, 0, 0], 'arm*': [-0.5, 0, 0.35], robe: [0.35, 0, 0] }),
        proc: (_t, ph, w) => w.pos('hips', 0, 0.15 + 0.06 * Math.sin(ph * TAU), 0),
      }
    : {
        duration: 1.2, loop: true, fade: 0.12,
        base: P({
          spine: [-0.1, 0, 0], head: [0.08, 0, 0],
          armR: [0.2, 0, 0.55], foreR: [0.6, 0, 0], armL: [0.1, 0, -0.75], foreL: [0.5, 0, 0],
          thighR: [0.65, 0, 0.05], shinR: [-1.0, 0, 0], thighL: [0.1, 0, -0.05], shinL: [-0.55, 0, 0],
          skirt: [0.4, 0, 0], skirt2: [-0.3, 0, 0], cape: [0.5, 0, 0], robe: [0.05, 0, 0],
        }),
        proc: (_t, ph, w) => {
          const s = Math.sin(ph * TAU);
          w.rot('armL', 0, 0, 0.06 * s);
          w.rot('armR', 0, 0, -0.06 * s);
          w.rot('cape', 0.1 * s, 0, 0);
        },
      };

  return {
    idle: { duration: 4, loop: true, base: S, proc: idleProc(cfg) },
    walk: { duration: 1.0, loop: true, base: S, proc: locomotion(cfg, false) },
    run: { duration: 0.64, loop: true, base: S, proc: locomotion(cfg, true), fade: 0.18 },
    attack,
    attack2,
    heavy,
    cast,
    block,
    roll,
    hit,
    die,
    sit,
    talk,
    cheer,
    fly,
    breath: cast,
    rise,
  };
}

/** Mirrors every keyed pose of a clip (left-handed variant of an attack). */
export function mirrorClip(def: ClipDef): ClipDef {
  return {
    ...def,
    base: def.base ? mirror(def.base) : undefined,
    keys: def.keys?.map((k) => ({ ...k, pose: mirror(k.pose) })),
  };
}

const fract = (x: number) => x - Math.floor(x);

/** Breathing, idle glances, cloth drag and undead twitches, layered on top of whatever clip is playing. */
export function humanoidLayer(cfg: HumanoidAnimCfg): LayerFn {
  const jitter = cfg.jitter ?? 0;
  const floaty = !!cfg.floaty;
  return (s, w) => {
    const t = s.t;
    const dead = s.anim === 'die';
    const drag = Math.max(-3, Math.min(8, s.fwd));
    if (!dead) {
      const br = Math.sin(t * 1.7 + s.seed * 6.3);
      w.rot('chest', 0.018 * br, 0, 0);
      w.rot('armR', 0, 0, 0.012 * br);
      w.rot('armL', 0, 0, -0.012 * br);
      w.rot('head', -0.012 * br, 0, 0);
      if (s.anim === 'idle' || s.anim === 'talk' || s.anim === 'sit') {
        const look = Math.sin(t * 0.31 + s.seed * 40) * Math.sin(t * 0.13 + s.seed * 17);
        w.rot('head', 0.03 * Math.sin(t * 0.43 + s.seed * 9), 0.2 * look, 0);
        w.rot('neck', 0, 0.1 * look, 0);
      }
      if (jitter > 0) {
        const h = fract(Math.sin(Math.floor(t * 8) * 91.7 + s.seed * 13.1) * 43758.5453);
        if (h > 0.84) {
          const k = (h - 0.92) * jitter;
          w.rot('head', k * 0.6, k * 1.2, k * 1.6);
          w.rot('jaw', -Math.abs(k) * 3, 0, 0);
          w.rot('foreL', k, 0, 0);
        }
      }
      if (floaty) {
        w.pos('hips', 0, 0.07 * Math.sin(t * 1.5 + s.seed * 9), 0);
        w.rot('robe', 0.04 * Math.sin(t * 1.1), 0, 0.035 * Math.sin(t * 0.8 + 1));
        w.rot('handR', 0.15 * Math.sin(t * 1.3), 0, 0);
        w.rot('handL', 0.15 * Math.sin(t * 1.3 + 1.7), 0, 0);
      }
    }
    const wind = dead ? 0.25 : 1;
    w.rot('robe', (-0.012 * drag + 0.008 * Math.sin(t * 1.3 + s.seed * 5)) * wind, 0, (0.01 * Math.sin(t * 0.9 + 1) - 0.012 * s.side) * wind);
    w.rot('skirt', 0.02 * Math.sin(t * 1.2 + s.seed * 3) * wind, 0, 0);
    w.rot('cape', (-0.055 * drag - 0.03 * Math.sin(t * 1.9 + s.seed * 7) * (0.4 + s.move)) * wind, 0, (0.02 * Math.sin(t * 1.3) + 0.03 * s.side) * wind);
    w.rot('hair', (-0.03 * drag + 0.015 * Math.sin(t * 1.5 + s.seed * 2)) * wind, 0, 0.012 * Math.sin(t * 1.1) * wind);
    w.rot('hatTip', (0.04 * Math.sin(t * 1.3 + s.seed * 8) + 0.02 * drag) * wind, 0, 0.05 * Math.sin(t * 0.9 + s.seed * 4) * wind);
    w.rot('beard', (0.025 * Math.sin(t * 1.4 + s.seed) - 0.015 * drag) * wind, 0, 0.02 * Math.sin(t * 1.0) * wind);
  };
}
