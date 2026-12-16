/**
 * Reusable humanoid body parts. Each function adds low-poly geometry to the
 * joints created by humanJoints(). Dimensions are metres for a ~1.8 m figure;
 * taller kinds are built at these proportions and scaled as a whole.
 */
import * as G from './geo';
import type { V3 } from './geo';
import type { Builder } from './rig';

export interface Body {
  /** Pelvis height above the ground. */
  hipY: number;
  /** hips → spine joint, spine → chest joint, chest → neck base, neck → head joint. */
  spine: number;
  chest: number;
  neck: number;
  head: number;
  /** Shoulder joint offset from the chest joint. */
  shX: number;
  shY: number;
  upper: number;
  fore: number;
  hipX: number;
  thigh: number;
  shin: number;
  /** Ankle height. */
  foot: number;
}

export const HUMAN: Body = {
  hipY: 0.96, spine: 0.13, chest: 0.19, neck: 0.27, head: 0.09,
  shX: 0.2, shY: 0.2, upper: 0.29, fore: 0.26,
  hipX: 0.1, thigh: 0.43, shin: 0.43, foot: 0.08,
};

export type Side = 1 | -1;
const sfx = (side: Side) => (side > 0 ? 'R' : 'L');
const PI = Math.PI;

export interface JointOpts {
  /** Rest-pose rotation overrides, e.g. a hunched spine. */
  rest?: Record<string, V3>;
  hat?: { pos: V3; rot: V3; tipPos: V3; tipRot: V3 };
}

/**
 * Creates the standard humanoid skeleton:
 *   hips ─ robe, skirt ─ skirt2, thigh/shin/foot ×2
 *        └ spine ─ chest ─ cape, slotBack, arm/fore/hand ×2 (─ slotHand)
 *                        └ neck ─ head ─ jaw, hair, beard, slotHead, [hat ─ hatTip]
 */
export function humanJoints(b: Builder, B: Body, o: JointOpts = {}): void {
  const r = (name: string): V3 => o.rest?.[name] ?? [0, 0, 0];
  b.joint('hips', null, [0, B.hipY, 0], r('hips'));
  b.joint('robe', 'hips', [0, 0, 0]);
  b.joint('skirt', 'hips', [0, 0.02, -0.03]);
  b.joint('skirt2', 'skirt', [0, -B.thigh, 0]);
  b.joint('spine', 'hips', [0, B.spine, 0], r('spine'));
  b.joint('chest', 'spine', [0, B.chest, 0], r('chest'));
  b.joint('cape', 'chest', [0, B.shY + 0.02, 0.1], r('cape'));
  b.joint('slotBack', 'chest', [0, 0.12, 0.16]);
  b.joint('neck', 'chest', [0, B.neck, 0], r('neck'));
  b.joint('head', 'neck', [0, B.head, 0], r('head'));
  b.joint('jaw', 'head', [0, 0.05, -0.01]);
  b.joint('hair', 'head', [0, 0.12, 0.04]);
  b.joint('beard', 'head', [0, 0.045, -0.075]);
  b.joint('slotHead', 'head', [0, 0.24, 0]);
  if (o.hat) {
    b.joint('hat', 'head', o.hat.pos, o.hat.rot);
    b.joint('hatTip', 'hat', o.hat.tipPos, o.hat.tipRot);
  }
  for (const side of [1, -1] as Side[]) {
    const s = sfx(side);
    b.joint('arm' + s, 'chest', [side * B.shX, B.shY, 0], r('arm' + s));
    b.joint('fore' + s, 'arm' + s, [0, -B.upper, 0], r('fore' + s));
    b.joint('hand' + s, 'fore' + s, [0, -B.fore, 0], r('hand' + s));
    b.joint('slotHand' + s, 'hand' + s, [0, -0.075, -0.01], [-PI / 2, 0, 0]);
    b.joint('thigh' + s, 'hips', [side * B.hipX, -0.02, 0], r('thigh' + s));
    b.joint('shin' + s, 'thigh' + s, [0, -B.thigh, 0], r('shin' + s));
    b.joint('foot' + s, 'shin' + s, [0, -B.shin, 0], r('foot' + s));
  }
}

// ───────────────────────────── cloth ─────────────────────────────

export interface TorsoOpts {
  waist?: number;
  belly?: number;
  chest?: number;
  shoulder?: number;
  depth?: number;
  segs?: number;
  /** Front opening in radians (shows what is underneath). */
  open?: number;
  /** How far the torso reaches below the chest joint, default down into the pelvis. */
  low?: number;
}

/** Cloth / flesh torso from the pelvis to the collar, on the chest joint. */
export function torso(b: Builder, mat: string, B: Body, o: TorsoOpts = {}): void {
  const waist = o.waist ?? 0.15;
  const chest = o.chest ?? 0.185;
  const sh = o.shoulder ?? 0.195;
  const low = o.low ?? -(B.chest + B.spine) - 0.05;
  const prof: [number, number][] = [
    [waist * 0.96, low],
    [o.belly ?? waist, -B.chest - 0.02],
    [chest * 0.95, -0.04],
    [chest, 0.08],
    [sh, B.shY - 0.05],
    [sh * 0.82, B.shY + 0.035],
    [0.068, B.neck - 0.01],
    [0.052, B.neck + 0.035],
  ];
  const segs = o.segs ?? 10;
  const g = o.open ? G.twoSided(G.latheOpenFront(prof, segs, o.open)) : G.lathe(prof, segs);
  b.add('chest', mat, G.uv(g, 2, 1), { s: [1, 1, o.depth ?? 0.68] });
}

export interface RobeOpts {
  /** Top of the skirt relative to the pelvis. */
  top?: number;
  topR?: number;
  bottomR?: number;
  segs?: number;
  /** Ragged hem depth in metres. */
  tatter?: number;
  depth?: number;
  /** Gap between hem and floor. */
  floor?: number;
  flare?: number;
  seed?: number;
  joint?: string;
}

/** Floor-length cone robe — the smooth lathe silhouette of an old RPG wizard. Hangs from the 'robe' joint. */
export function robe(b: Builder, mat: string, B: Body, o: RobeOpts = {}): void {
  const top = o.top ?? 0.07;
  const y0 = -B.hipY + (o.floor ?? 0.015);
  const topR = o.topR ?? 0.165;
  const botR = o.bottomR ?? 0.4;
  const rings = 6;
  const prof: [number, number][] = [[botR * 0.975, y0]];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    prof.push([topR + (botR - topR) * Math.pow(1 - t, o.flare ?? 1.25), y0 + 0.03 + (top - y0 - 0.03) * t]);
  }
  const segs = o.segs ?? 12;
  let g = G.lathe(prof, segs);
  if (o.tatter) g = G.tatter(g, y0 + 0.05, o.tatter, segs, o.seed ?? 1);
  b.add(o.joint ?? 'robe', mat, G.uv(g, 2, 1.5), { s: [1, 1, o.depth ?? 0.84] });
}

/** Hanging cloth panel (tabard / loincloth) on skirt (+ skirt2 for the lower half) or the back. */
export function panel(b: Builder, joint: string, mat: string, y0: number, y1: number, r0: number, r1: number, half: number, front: boolean, ragged = 0, t?: G.Xf): void {
  const prof: [number, number][] = [
    [r0, y0],
    [(r0 + r1) / 2, (y0 + y1) / 2],
    [r1, y1],
  ];
  let g = G.lathePanel(prof, 5, half, front);
  if (ragged) g = G.tatter(g, y0 + 0.03, ragged, 16, 3);
  b.add(joint, mat, G.uv(G.twoSided(g), 1, 1), t);
}

export interface SleeveOpts {
  r?: number;
  cuff?: number;
  /** Fraction of the forearm covered. */
  len?: number;
  shoulder?: number;
  /** Puffed upper sleeve. */
  puff?: number;
}

export function sleeve(b: Builder, side: Side, mat: string, B: Body, o: SleeveOpts = {}): void {
  const s = sfx(side);
  const r = o.r ?? 0.07;
  const cuff = o.cuff ?? 0.1;
  b.add('arm' + s, mat, G.uv(G.ball(o.shoulder ?? r * 1.28, 7, 5), 0.8, 0.5), { p: [0, -0.01, 0] });
  if (o.puff) b.add('arm' + s, mat, G.uv(G.ball(1, 8, 6), 1, 0.6), { s: [o.puff, B.upper * 0.55, o.puff], p: [0, -B.upper * 0.45, 0] });
  b.add('arm' + s, mat, G.uv(G.tube(r * 1.1, r, B.upper + 0.02, 7), 1, 0.5));
  b.add('fore' + s, mat, G.uv(G.ball(r * 1.04, 6, 4), 0.6, 0.4));
  b.add('fore' + s, mat, G.uv(G.tube(r, cuff, B.fore * (o.len ?? 1), 8), 1, 0.5));
}

/** Chunky mitten hand: flat palm facing the body, thumb forward. */
export function hand(b: Builder, side: Side, mat: string, k = 1): void {
  const j = 'hand' + sfx(side);
  b.add(j, mat, G.uv(G.ball(1, 6, 4), 0.35, 0.3), { s: [0.03 * k, 0.062 * k, 0.045 * k], p: [0, -0.05 * k, 0] });
  b.add(j, mat, G.uv(G.ball(1, 6, 4), 0.35, 0.3), { s: [0.027 * k, 0.052 * k, 0.042 * k], p: [-side * 0.008 * k, -0.125 * k, -0.006 * k], r: [0, 0, -side * 0.25] });
  b.add(j, mat, G.uv(G.ball(1, 5, 3), 0.2, 0.2), { s: [0.016 * k, 0.04 * k, 0.017 * k], p: [-side * 0.01 * k, -0.075 * k, -0.045 * k], r: [-0.5, 0, 0] });
}

/** Bare (or sleeved) arm tubes without the wide cuff. */
export function arm(b: Builder, side: Side, mat: string, B: Body, r = 0.045): void {
  const s = sfx(side);
  b.add('arm' + s, mat, G.uv(G.ball(r * 1.3, 6, 4), 0.5, 0.4));
  b.add('arm' + s, mat, G.uv(G.tube(r * 1.15, r * 0.95, B.upper + 0.01, 7), 1, 0.5));
  b.add('fore' + s, mat, G.uv(G.ball(r * 0.98, 6, 4), 0.4, 0.3));
  b.add('fore' + s, mat, G.uv(G.tube(r * 0.95, r * 0.7, B.fore, 7), 1, 0.5));
}

/** Trousered leg with a boot. */
export function leg(b: Builder, side: Side, mat: string, bootMat: string, B: Body, r = 0.075): void {
  const s = sfx(side);
  b.add('thigh' + s, mat, G.uv(G.tube(r * 1.12, r * 0.82, B.thigh + 0.02, 7), 1, 0.7), { p: [0, 0.03, 0] });
  b.add('shin' + s, mat, G.uv(G.ball(r * 0.84, 6, 4), 0.5, 0.3));
  b.add('shin' + s, mat, G.uv(G.tube(r * 0.8, r * 0.62, B.shin * 0.55, 7), 1, 0.5));
  // Boot: shaft + foot.
  b.add('shin' + s, bootMat, G.uv(G.tube(r * 0.86, r * 0.74, B.shin * 0.5, 7), 1, 0.5), { p: [0, -B.shin * 0.5, 0] });
  boot(b, side, bootMat, B, r);
}

export function boot(b: Builder, side: Side, mat: string, B: Body, r = 0.075, toe = 0.2): void {
  const j = 'foot' + sfx(side);
  b.add(j, mat, G.uv(G.ball(r * 0.8, 6, 4), 0.4, 0.3), { p: [0, -0.01, 0.01] });
  b.add(j, mat, G.uv(G.tbox(r * 1.3, r * 1.9, r * 1.5, toe + r * 1.3, B.foot + 0.01), 0.5, 0.3), { p: [0, -B.foot / 2 + 0.002, -toe / 2 + 0.02] });
}

// ───────────────────────────── heads ─────────────────────────────

export interface HeadOpts {
  k?: number;
  /** Material for the eye dots; null for none (hidden under a hat). */
  eyes?: string | null;
  /** Material for the brows; defaults to skin. */
  brow?: string;
  nose?: number;
  ears?: boolean;
  neck?: boolean;
  /** Narrower, softer jaw. */
  soft?: boolean;
}

/** A living face: skull, jaw, nose wedge, brow, eye dots, ears, neck. */
export function head(b: Builder, skin: string, o: HeadOpts = {}): void {
  const k = o.k ?? 1;
  b.add('head', skin, G.uv(G.ball(1, 10, 8), 1, 1), { s: [0.094 * k, 0.115 * k, 0.105 * k], p: [0, 0.1 * k, 0] });
  const jw = o.soft ? 0.066 : 0.078;
  b.add('head', skin, G.uv(G.ball(1, 8, 5), 0.8, 0.5), { s: [jw * k, 0.07 * k, 0.082 * k], p: [0, 0.04 * k, -0.018 * k] });
  const nose = (o.nose ?? 1) * k;
  b.add('head', skin, G.uv(G.cone(0.021 * nose, 0.058 * nose, 4), 0.2, 0.2), { r: [-1.95, 0, 0], p: [0, 0.103 * k, -0.088 * k] });
  b.add('head', o.brow ?? skin, G.uv(G.box(0.14 * k, 0.016 * k, 0.03 * k), 0.3, 0.1), { p: [0, 0.129 * k, -0.089 * k] });
  if (o.eyes) {
    for (const x of [1, -1]) b.add('head', o.eyes, G.disc(0.0135 * k, 6), { p: [x * 0.037 * k, 0.108 * k, -0.1005 * k], r: [0, -x * 0.25, 0] });
  }
  if (o.ears !== false) {
    for (const x of [1, -1]) b.add('head', skin, G.uv(G.ball(1, 5, 4), 0.2, 0.2), { s: [0.012 * k, 0.028 * k, 0.02 * k], p: [x * 0.094 * k, 0.095 * k, 0.012 * k] });
  }
  if (o.neck !== false) b.add('neck', skin, G.uv(G.tube(0.05 * k, 0.06 * k, 0.17, 7), 0.6, 0.3), { p: [0, 0.12, 0] });
}

export type HairStyle = 'short' | 'bun' | 'long' | 'tonsure' | 'bald';

export function hair(b: Builder, mat: string, style: HairStyle, k = 1, length = 0.55): void {
  if (style === 'bald') return;
  if (style === 'tonsure') {
    // Ring of hair around a bare crown.
    b.add('head', mat, G.uv(G.twoSided(G.shell(1, 10, 3, 0, PI * 0.3, PI * 0.26)), 1.5, 0.4), { s: [0.101 * k, 0.122 * k, 0.112 * k], p: [0, 0.1 * k, 0.004 * k], r: [0.3, 0, 0] });
    return;
  }
  // Cap over the crown, tipped back so the hairline sits above the brow.
  b.add('head', mat, G.uv(G.shell(1, 10, 5, 0, 0, PI * 0.5), 1.5, 0.8), { s: [0.101 * k, 0.123 * k, 0.113 * k], p: [0, 0.1 * k, 0.006 * k], r: [0.4, 0, 0] });
  // Sides and nape.
  b.add('head', mat, G.uv(G.twoSided(G.shell(1, 10, 3, 2.7, PI * 0.3, PI * 0.36)), 1.5, 0.5), { s: [0.102 * k, 0.12 * k, 0.114 * k], p: [0, 0.1 * k, 0.006 * k] });
  if (style === 'bun') {
    b.add('head', mat, G.uv(G.ball(0.05 * k, 7, 5), 0.6, 0.5), { p: [0, 0.14 * k, 0.11 * k] });
  } else if (style === 'long') {
    // Straight curtain down the back, on its own joint so it sways.
    const prof: [number, number][] = [
      [0.135, -length],
      [0.13, -length * 0.55],
      [0.118, -0.12],
      [0.108, 0.0],
      [0.09, 0.07],
    ];
    b.add('hair', mat, G.uv(G.twoSided(G.lathePanel(prof, 8, 1.75)), 1.2, 1.4), { p: [0, 0, -0.045], s: [1, 1, 0.9] });
  }
}

/** Long cone beard on the 'beard' joint, plus a moustache. */
export function beard(b: Builder, mat: string, len: number, width = 0.085, k = 1): void {
  let g = G.cone(1, 1, 8);
  g = G.deform(g, (v) => {
    // Wavy, slightly forked tip.
    const t = v.y;
    v.x += Math.sin(t * 9) * 0.06 * t;
    v.z += Math.sin(t * 6 + 1) * 0.05 * t;
  });
  b.add('beard', mat, G.uv(g, 1, 1.2), { s: [width * k, len, width * 0.62 * k], r: [PI + 0.08, 0, 0], p: [0, 0.035 * k, 0.012 * k] });
  // Jaw-line whiskers and moustache.
  b.add('beard', mat, G.uv(G.ball(1, 7, 4), 0.8, 0.4), { s: [0.086 * k, 0.05 * k, 0.07 * k], p: [0, 0.008 * k, 0.05 * k] });
  for (const x of [1, -1]) {
    b.add('beard', mat, G.uv(G.ball(1, 5, 3), 0.3, 0.2), { s: [0.042 * k, 0.016 * k, 0.02 * k], p: [x * 0.032 * k, 0.04 * k, -0.02 * k], r: [0, 0, -x * 0.45] });
  }
}

export const WIZARD_HAT = { pos: [0, 0.168, 0.005] as V3, rot: [-0.1, 0, 0.06] as V3, tipPos: [0, 0.275, 0] as V3, tipRot: [0.3, 0, 0.5] as V3 };

/** Wide wavy brim + tall crooked cone (the tip is its own joint so it flops). Needs the hat joints. */
export function wizardHat(b: Builder, mat: string, band: string, k = 1): void {
  let brim = G.lathe([[0.37, -0.045], [0.3, -0.02], [0.2, 0.0], [0.122, 0.012]], 12);
  brim = G.deform(brim, (v) => {
    const r = Math.hypot(v.x, v.z) / 0.37;
    v.y += Math.sin(Math.atan2(v.x, v.z) * 3 + 0.6) * 0.03 * r * r;
  });
  b.add('hat', mat, G.uv(G.twoSided(brim), 2, 0.6), { s: k });
  b.add('hat', mat, G.uv(G.lathe([[0.125, 0.008], [0.118, 0.06], [0.1, 0.16], [0.078, 0.28]], 10), 1.5, 0.8), { s: k });
  b.add('hat', band, G.uv(G.lathe([[0.129, 0.012], [0.124, 0.062]], 10), 2, 0.2), { s: k });
  let tip = G.lathe([[0.078, -0.012], [0.056, 0.1], [0.03, 0.2], [0.0, 0.31]], 8);
  tip = G.deform(tip, (v) => {
    v.x += v.y * v.y * 1.6;
  });
  b.add('hatTip', mat, G.uv(tip, 1.2, 0.8), { s: k });
}

/** Plain tall cone hat (gnomes). Needs the hat joints. */
export function coneHat(b: Builder, mat: string, r: number, h: number, split = 0.6): void {
  const lower: [number, number][] = [[r * 1.04, -0.01], [r, 0.02], [r * (1 - split * 0.55), h * split * 0.55], [r * (1 - split) * 1.05, h * split]];
  b.add('hat', mat, G.uv(G.lathe(lower, 9), 1.5, 1));
  const rt = r * (1 - split) * 1.05;
  let tip = G.lathe([[rt, -0.01], [rt * 0.55, h * (1 - split) * 0.5], [0, h * (1 - split)]], 8);
  tip = G.deform(tip, (v) => {
    v.z += v.y * v.y * 0.9;
  });
  b.add('hatTip', mat, G.uv(tip, 1, 0.8));
}

export interface HoodOpts {
  r?: number;
  /** Width of the face opening in radians. */
  gap?: number;
  peak?: number;
  /** Shoulder mantle radius; 0 for none. */
  mantle?: number;
}

/** Deep hood around the head (double-sided so the dark inside shows) plus a shoulder mantle. */
export function hood(b: Builder, mat: string, B: Body, o: HoodOpts = {}): void {
  const r = o.r ?? 0.14;
  const peak = o.peak ?? 0.3;
  let g = G.shell(1, 10, 7, o.gap ?? 1.5, 0, PI * 0.8);
  g = G.deform(g, (v) => {
    if (v.z > 0) {
      v.y += peak * 0.35 * v.z * Math.max(0, v.y + 0.3);
      v.z *= 1.12 + peak * Math.max(0, v.y);
    } else {
      v.z *= 1.22;
      v.y -= 0.06 * -v.z;
    }
  });
  b.add('head', mat, G.uv(G.twoSided(g), 1.5, 1), { s: [r, r * 1.2, r * 1.1], p: [0, 0.105, 0.005] });
  const m = o.mantle ?? 0.25;
  if (m > 0) {
    const prof: [number, number][] = [[m, B.shY - 0.12], [m * 0.95, B.shY - 0.03], [m * 0.6, B.shY + 0.06], [0.1, B.neck + 0.03], [0.085, B.neck + 0.09]];
    b.add('chest', mat, G.uv(G.lathe(prof, 10), 2, 0.6), { s: [1, 1, 0.74] });
  }
}

/** Unlit black void filling a hood, with two glowing eyes (and optionally a fanged glowing maw). */
export function voidFace(b: Builder, voidMat: string, eyeMat: string, o: { eye?: number; maw?: boolean; k?: number } = {}): void {
  const k = o.k ?? 1;
  b.add('head', voidMat, G.ball(1, 8, 6), { s: [0.105 * k, 0.125 * k, 0.1 * k], p: [0, 0.1 * k, 0.012 * k] });
  const e = (o.eye ?? 0.02) * k;
  for (const x of [1, -1]) b.add('head', eyeMat, G.uvPoint(G.ball(1, 6, 4)), { s: [e * 1.2, e, e * 0.6], p: [x * 0.04 * k, 0.115 * k, -0.082 * k], r: [0, 0, x * 0.2] });
  if (o.maw) {
    // Two rows of little fangs.
    for (let i = -2; i <= 2; i++) {
      b.add('head', eyeMat, G.uvPoint(G.cone(0.008 * k, 0.035 * k, 3)), { p: [i * 0.016 * k, 0.03 * k, -0.088 * k], s: [1, 1, 0.5] });
      if (i !== 0) b.add('head', eyeMat, G.uvPoint(G.cone(0.007 * k, 0.03 * k, 3)), { p: [i * 0.014 * k, 0.078 * k, -0.09 * k], r: [PI, 0, 0], s: [1, 1, 0.5] });
    }
  }
}

// ───────────────────────────── bones ─────────────────────────────

export interface SkullOpts {
  k?: number;
  /** Glow material for eyes in the sockets, or null. */
  eye?: string | null;
}

/** Skull with dark sockets, nasal hole, teeth and a hinged jaw on the 'jaw' joint. */
export function skull(b: Builder, bone: string, dark: string, o: SkullOpts = {}): void {
  const k = o.k ?? 1;
  b.add('head', bone, G.uv(G.ball(1, 10, 7), 1, 0.8), { s: [0.086 * k, 0.096 * k, 0.102 * k], p: [0, 0.128 * k, 0.012 * k] });
  b.add('head', bone, G.uv(G.tbox(0.132 * k, 0.1 * k, 0.088 * k, 0.07 * k, 0.078 * k), 0.5, 0.3), { p: [0, 0.068 * k, -0.044 * k] });
  b.add('head', bone, G.uv(G.box(0.152 * k, 0.02 * k, 0.03 * k), 0.4, 0.1), { p: [0, 0.12 * k, -0.083 * k] });
  for (const x of [1, -1]) {
    // Cheekbones.
    b.add('head', bone, G.uv(G.ball(1, 5, 3), 0.2, 0.2), { s: [0.022 * k, 0.014 * k, 0.03 * k], p: [x * 0.064 * k, 0.074 * k, -0.06 * k] });
    b.add('head', dark, G.disc(0.027 * k, 7), { p: [x * 0.036 * k, 0.097 * k, -0.0995 * k], s: [1, 0.95, 1] });
    if (o.eye) b.add('head', o.eye, G.uvPoint(G.ball(0.012 * k, 6, 4)), { p: [x * 0.036 * k, 0.097 * k, -0.094 * k] });
  }
  b.add('head', dark, G.disc(0.015 * k, 3), { p: [0, 0.064 * k, -0.0965 * k], r: [0, 0, PI / 6], s: [0.8, 1.2, 1] });
  // Mouth cavity + upper teeth.
  b.add('head', dark, G.box(0.078 * k, 0.03 * k, 0.012 * k), { p: [0, 0.026 * k, -0.0745 * k] });
  for (let i = -2; i <= 2; i++) b.add('head', bone, G.uv(G.box(0.012 * k, 0.017 * k, 0.012 * k), 0.1, 0.1), { p: [i * 0.0155 * k, 0.034 * k, -0.081 * k] });
  // Jaw.
  b.add('jaw', bone, G.uv(G.tbox(0.1 * k, 0.085 * k, 0.07 * k, 0.06 * k, 0.03 * k), 0.4, 0.2), { p: [0, -0.04 * k, -0.035 * k] });
  for (const x of [1, -1]) b.add('jaw', bone, G.uv(G.box(0.012 * k, 0.062 * k, 0.026 * k), 0.1, 0.3), { p: [x * 0.052 * k, -0.005 * k, 0.012 * k], r: [0.25, 0, 0] });
  for (let i = -2; i <= 2; i++) b.add('jaw', bone, G.uv(G.box(0.011 * k, 0.015 * k, 0.011 * k), 0.1, 0.1), { p: [i * 0.0145 * k, -0.02 * k, -0.07 * k] });
  // Cervical vertebrae.
  b.add('neck', bone, G.uv(vertebrae(0.19, 0.02, 5), 0.5, 1), { p: [0, -0.06, 0.02] });
}

/** Bumpy spine column standing on the origin. */
export function vertebrae(len: number, r: number, count: number): G.Geo {
  const prof: [number, number][] = [[0.001, 0]];
  for (let i = 0; i < count; i++) {
    const y0 = (i / count) * len;
    const h = len / count;
    prof.push([r * 1.25, y0 + h * 0.12], [r * 1.25, y0 + h * 0.55], [r * 0.6, y0 + h * 0.72], [r * 0.6, y0 + h * 0.98]);
  }
  prof.push([0.001, len]);
  return G.lathe(prof, 5);
}

/** Ribcage, sternum, collar bones and the lumbar spine. */
export function ribcage(b: Builder, bone: string, B: Body, k = 1): void {
  b.add('spine', bone, G.uv(vertebrae(B.spine + B.chest + 0.02, 0.026, 5), 0.5, 1.2), { p: [0, -B.spine, 0.045] });
  b.add('chest', bone, G.uv(vertebrae(B.neck + 0.03, 0.022, 6), 0.5, 1.2), { p: [0, -0.01, 0.06] });
  const widths = [0.105, 0.14, 0.158, 0.16, 0.15, 0.13, 0.11];
  for (let i = 0; i < widths.length; i++) {
    const y = 0.2 - i * 0.042;
    const rx = widths[i] * k;
    const rz = (0.085 + 0.02 * Math.sin((i / (widths.length - 1)) * PI)) * k;
    const floating = i >= 5;
    const path: V3[] = [];
    const steps = 7;
    const end = floating ? 0.72 : 0.97;
    for (let s = 0; s <= steps; s++) {
      const u = (s / steps) * end;
      const ang = 0.06 + u * (PI - 0.12);
      path.push([Math.max(0.012, rx * Math.sin(ang)), y + 0.02 - 0.06 * u - 0.03 * u * u, rz * Math.cos(ang) + 0.012]);
    }
    const rib = G.uv(G.sweep(path, [0.011, 0.012, 0.012, 0.011, 0.01, 0.01, 0.009, 0.008], 4, 1.5), 0.3, 1);
    b.add('chest', bone, rib);
    b.add('chest', bone, G.mirrorX(rib));
  }
  b.add('chest', bone, G.uv(G.tbox(0.05, 0.022, 0.028, 0.016, 0.2), 0.2, 0.5), { p: [0, 0.075, -0.094 * k], r: [0.1, 0, 0] });
  for (const x of [1, -1]) {
    b.add('chest', bone, G.uv(G.sweep([[x * 0.015, 0.2, -0.085], [x * 0.1, 0.225, -0.05], [x * (B.shX - 0.01), B.shY + 0.01, 0]], 0.012, 4), 0.3, 1));
    // Shoulder blade.
    b.add('chest', bone, G.uv(G.ball(1, 5, 3), 0.4, 0.4), { s: [0.05, 0.07, 0.012], p: [x * 0.1, 0.12, 0.1], r: [0.15, x * 0.4, x * 0.2] });
  }
}

export function pelvis(b: Builder, bone: string): void {
  for (const x of [1, -1]) {
    b.add('hips', bone, G.uv(G.ball(1, 6, 4), 0.5, 0.4), { s: [0.075, 0.068, 0.026], p: [x * 0.078, 0.025, 0.02], r: [0.1, -x * 0.55, -x * 0.35] });
  }
  b.add('hips', bone, G.uv(G.tbox(0.075, 0.04, 0.03, 0.03, 0.11), 0.3, 0.3), { p: [0, 0.0, 0.05] });
  b.add('hips', bone, G.uv(G.sweep([[-0.105, -0.03, 0.0], [-0.055, -0.085, -0.05], [0.055, -0.085, -0.05], [0.105, -0.03, 0.0]], 0.016, 4), 0.3, 1));
}

/** Long bone hanging from the joint origin: knobbed ends, thin shaft. */
export function longBone(len: number, r: number): G.Geo {
  const prof: [number, number][] = [
    [0.001, -len],
    [r * 1.7, -len + 0.012],
    [r * 1.55, -len + 0.04],
    [r, -len + 0.08],
    [r * 0.85, -len * 0.5],
    [r, -0.075],
    [r * 1.6, -0.038],
    [r * 1.8, -0.012],
    [0.001, 0],
  ];
  return G.uv(G.lathe(prof, 5), 0.4, 1);
}

/** Bone arm (single humerus, paired forearm bones) + skeletal hand. */
export function boneArm(b: Builder, side: Side, bone: string, B: Body, k = 1): void {
  const s = sfx(side);
  b.add('arm' + s, bone, longBone(B.upper, 0.016 * k));
  b.add('fore' + s, bone, longBone(B.fore, 0.011 * k), { p: [0, 0, -0.012] });
  b.add('fore' + s, bone, longBone(B.fore, 0.01 * k), { p: [0, 0, 0.012] });
  boneHand(b, side, bone, k);
}

export function boneHand(b: Builder, side: Side, bone: string, k = 1): void {
  const j = 'hand' + sfx(side);
  b.add(j, bone, G.uv(G.tbox(0.02 * k, 0.04 * k, 0.022 * k, 0.066 * k, 0.062 * k), 0.2, 0.2), { p: [0, -0.036 * k, 0] });
  const zs = [-0.028, -0.01, 0.009, 0.027];
  for (let i = 0; i < 4; i++) {
    const z = zs[i] * k;
    const l = (i === 1 ? 0.125 : i === 3 ? 0.085 : 0.11) * k;
    b.add(j, bone, G.uv(G.sweep([[0, -0.066 * k, z], [-side * 0.006 * k, -0.066 * k - l * 0.55, z * 1.3 - 0.008 * k], [-side * 0.022 * k, -0.066 * k - l, z * 1.45 - 0.02 * k]], [0.0085 * k, 0.007 * k, 0.003 * k], 4), 0.2, 1));
  }
  b.add(j, bone, G.uv(G.sweep([[0, -0.03 * k, -0.025 * k], [-side * 0.008 * k, -0.06 * k, -0.055 * k], [-side * 0.02 * k, -0.1 * k, -0.07 * k]], [0.009 * k, 0.0075 * k, 0.003 * k], 4), 0.2, 1));
}

/** Bone leg: femur, paired shin bones, kneecap and a splayed foot. */
export function boneLeg(b: Builder, side: Side, bone: string, B: Body, k = 1): void {
  const s = sfx(side);
  b.add('thigh' + s, bone, longBone(B.thigh, 0.019 * k));
  b.add('shin' + s, bone, longBone(B.shin, 0.015 * k), { p: [0, 0, -0.008] });
  b.add('shin' + s, bone, longBone(B.shin, 0.009 * k), { p: [side * 0.022, 0, 0.012] });
  b.add('shin' + s, bone, G.uv(G.ball(0.022 * k, 5, 4), 0.2, 0.2), { p: [0, 0.005, -0.03 * k] });
  const j = 'foot' + s;
  b.add(j, bone, G.uv(G.ball(1, 5, 4), 0.2, 0.2), { s: [0.026 * k, 0.03 * k, 0.04 * k], p: [0, -B.foot + 0.03, 0.025] });
  b.add(j, bone, G.uv(G.tbox(0.04 * k, 0.06 * k, 0.07 * k, 0.1 * k, 0.03), 0.2, 0.2), { p: [0, -B.foot + 0.03, -0.05] });
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.019 * k;
    b.add(j, bone, G.uv(G.sweep([[x, -B.foot + 0.03, -0.09], [x * 1.4, -B.foot + 0.018, -0.16 * (i === 0 || i === 3 ? 0.9 : 1)], [x * 1.6, -B.foot + 0.006, -0.21 * (i === 3 ? 0.85 : 1)]], [0.009 * k, 0.007 * k, 0.003 * k], 4), 0.2, 1));
  }
}

// ───────────────────────────── plate armour ─────────────────────────────

export interface PlateMats {
  plate: string;
  /** Darker under-layer (mail / gambeson) showing in the joints. */
  under: string;
  trim: string;
}

/** Keeled breastplate + gorget on the chest, fauld and belt on the hips. */
export function cuirass(b: Builder, m: PlateMats, belt: string, B: Body, bulk = 1): void {
  const prof: [number, number][] = [
    [0.172 * bulk, -B.chest - 0.1],
    [0.152 * bulk, -B.chest - 0.03],
    [0.19 * bulk, -0.02],
    [0.207 * bulk, 0.09],
    [0.2 * bulk, B.shY - 0.04],
    [0.135 * bulk, B.shY + 0.045],
    [0.086, B.neck - 0.005],
    [0.094, B.neck + 0.04],
  ];
  let g = G.lathe(prof, 10);
  g = G.deform(g, (v) => {
    // Keel down the middle of the breast.
    if (v.z < 0 && v.y < B.shY) v.z -= 0.03 * Math.max(0, 1 - Math.abs(v.x) / 0.12) * Math.min(1, (v.y + B.chest + 0.1) / 0.15);
  });
  b.add('chest', m.plate, G.uv(g, 2, 1), { s: [1, 1, 0.74] });
  // Fauld (hip plates) with a lower lame.
  b.add('hips', m.plate, G.uv(G.lathe([[0.2 * bulk, -0.11], [0.19 * bulk, -0.03], [0.166 * bulk, 0.07]], 10), 2, 0.4), { s: [1, 1, 0.8] });
  b.add('hips', m.under, G.uv(G.lathe([[0.15, -0.16], [0.17, -0.02]], 8), 2, 0.3), { s: [1, 1, 0.8] });
  b.add('hips', belt, G.uv(G.lathe([[0.176 * bulk, 0.025], [0.181 * bulk, 0.05], [0.176 * bulk, 0.078]], 10), 3, 0.2), { s: [1, 1, 0.8] });
  b.add('hips', m.trim, G.uv(G.box(0.055, 0.05, 0.02), 0.2, 0.2), { p: [0, 0.05, -0.145 * bulk] });
}

export interface PauldronOpts {
  size?: number;
  /** Raised neck guard along the inner edge. */
  guard?: boolean;
  /** Number of spikes sticking out (dark armour). */
  spikes?: number;
  spikeLen?: number;
}

export function pauldron(b: Builder, side: Side, m: PlateMats, o: PauldronOpts = {}): void {
  const j = 'arm' + sfx(side);
  const k = o.size ?? 1;
  b.add(j, m.plate, G.uv(G.shell(1, 8, 4, 0, 0, PI * 0.56), 1, 0.6), { s: [0.118 * k, 0.1 * k, 0.125 * k], p: [side * 0.015, 0.035, 0], r: [0, 0, -side * 0.5] });
  b.add(j, m.plate, G.uv(G.shell(1, 8, 3, 0, 0, PI * 0.5), 1, 0.5), { s: [0.1 * k, 0.09 * k, 0.108 * k], p: [side * 0.05, -0.035, 0], r: [0, 0, -side * 0.95] });
  b.add(j, m.under, G.uv(G.ball(0.07, 6, 4), 0.5, 0.4), { p: [0, -0.01, 0] });
  if (o.guard) b.add(j, m.plate, G.uv(G.tbox(0.014, 0.15, 0.014, 0.17, 0.075), 0.3, 0.2), { p: [-side * 0.04, 0.115, 0], r: [0, 0, side * 0.3] });
  const n = o.spikes ?? 0;
  for (let i = 0; i < n; i++) {
    const a = n === 1 ? 0 : (i / (n - 1) - 0.5) * 1.5;
    const len = (o.spikeLen ?? 0.16) * (1 - Math.abs(a) * 0.3);
    b.add(j, m.plate, G.uv(G.cone(0.03 * k, len, 4), 0.3, 0.5), { r: [a, 0, -side * 0.75], p: [side * (0.06 + 0.02 * k), 0.07 * k, Math.sin(a) * 0.09 * k] });
  }
}

export function plateArm(b: Builder, side: Side, m: PlateMats, B: Body, o: { spike?: boolean; r?: number } = {}): void {
  const s = sfx(side);
  const r = o.r ?? 1;
  b.add('arm' + s, m.under, G.uv(G.tube(0.056 * r, 0.05 * r, B.upper, 7), 1, 0.5));
  b.add('arm' + s, m.plate, G.uv(G.tube(0.064 * r, 0.058 * r, B.upper * 0.5, 7), 1, 0.4), { p: [0, -B.upper * 0.38, 0] });
  // Couter (elbow cop) with a wing.
  b.add('fore' + s, m.plate, G.uv(G.ball(0.064 * r, 6, 4), 0.5, 0.4), { s: [1, 0.9, 1.1] });
  b.add('fore' + s, m.plate, G.uv(G.cone(0.045 * r, o.spike ? 0.16 : 0.07, 4), 0.3, 0.3), { r: [PI / 2 + 0.3, 0, 0], p: [0, 0, 0.03], s: [0.5, 1, 1] });
  // Vambrace + flared gauntlet cuff.
  b.add('fore' + s, m.plate, G.uv(G.tube(0.06 * r, 0.048 * r, B.fore, 7), 1, 0.5));
  b.add('fore' + s, m.plate, G.uv(G.tube(0.052 * r, 0.07 * r, 0.075, 7), 1, 0.2), { p: [0, -B.fore + 0.085, 0] });
}

/** Armoured hand. claws > 0 adds talons of that length. */
export function gauntlet(b: Builder, side: Side, mat: string, k = 1, claws = 0): void {
  const j = 'hand' + sfx(side);
  b.add(j, mat, G.uv(G.tbox(0.04 * k, 0.07 * k, 0.045 * k, 0.09 * k, 0.085 * k), 0.3, 0.3), { p: [0, -0.05 * k, 0] });
  b.add(j, mat, G.uv(G.tbox(0.04 * k, 0.085 * k, 0.03 * k, 0.075 * k, 0.07 * k), 0.3, 0.3), { p: [-side * 0.012 * k, -0.125 * k, -0.006 * k], r: [0, 0, -side * 0.3] });
  b.add(j, mat, G.uv(G.tbox(0.022 * k, 0.026 * k, 0.018 * k, 0.02 * k, 0.07 * k), 0.2, 0.2), { p: [-side * 0.012 * k, -0.075 * k, -0.052 * k], r: [-0.5, 0, 0] });
  if (claws > 0) {
    for (let i = 0; i < 4; i++) {
      const z = (i - 1.5) * 0.022 * k;
      b.add(j, mat, G.uv(G.cone(0.014 * k, claws, 4), 0.2, 0.4), { r: [PI + 0.25, 0, side * 0.45], p: [-side * 0.03 * k, -0.15 * k, z - 0.006 * k] });
    }
    b.add(j, mat, G.uv(G.cone(0.013 * k, claws * 0.8, 4), 0.2, 0.4), { r: [PI + 0.9, 0, 0], p: [-side * 0.014 * k, -0.105 * k, -0.07 * k] });
  }
}

export interface PlateLegOpts {
  /** Cloth wrapped round the thigh (the knight's split blue skirt) — material key. */
  cloth?: string;
  kneeSpike?: boolean;
  /** Three long talons instead of a rounded sabaton toe. */
  talons?: boolean;
  r?: number;
}

export function plateLeg(b: Builder, side: Side, m: PlateMats, B: Body, o: PlateLegOpts = {}): void {
  const s = sfx(side);
  const r = o.r ?? 1;
  b.add('thigh' + s, m.under, G.uv(G.tube(0.088 * r, 0.066 * r, B.thigh + 0.02, 7), 1, 0.6), { p: [0, 0.03, 0] });
  b.add('thigh' + s, m.plate, G.uv(G.tube(0.09 * r, 0.074 * r, B.thigh * 0.6, 7), 1, 0.5), { p: [0, -B.thigh * 0.36, 0] });
  if (o.cloth) {
    // Half-skirt hanging from the hip over the outside of the thigh.
    const prof: [number, number][] = [[0.125, -B.thigh * 0.82], [0.118, -B.thigh * 0.4], [0.105, 0.06]];
    b.add('thigh' + s, o.cloth, G.uv(G.twoSided(G.lathe(prof, 7, (side * PI) / 2 - 1.8, 3.6)), 1, 0.8), { p: [-side * 0.01, 0, 0] });
  }
  // Poleyn (knee) with a side fan.
  b.add('shin' + s, m.plate, G.uv(G.ball(0.078 * r, 7, 5), 0.5, 0.4), { s: [1, 1, 1.1], p: [0, 0, -0.016] });
  b.add('shin' + s, m.plate, G.uv(G.ball(1, 5, 3), 0.3, 0.3), { s: [0.012, 0.05 * r, 0.05 * r], p: [side * 0.078 * r, 0, 0] });
  if (o.kneeSpike) b.add('shin' + s, m.plate, G.uv(G.cone(0.035 * r, 0.2, 4), 0.3, 0.5), { r: [-PI / 2 + 0.5, 0, 0], p: [0, 0.02, -0.06] });
  // Greave with a calf bulge.
  const greave: [number, number][] = [[0.05 * r, -B.shin], [0.058 * r, -B.shin + 0.1], [0.076 * r, -B.shin * 0.45], [0.066 * r, -0.03]];
  b.add('shin' + s, m.plate, G.uv(G.lathe(greave, 7), 1, 0.7));
  // Sabaton.
  const j = 'foot' + s;
  b.add(j, m.plate, G.uv(G.ball(0.06 * r, 6, 4), 0.4, 0.3), { p: [0, 0, 0.01] });
  b.add(j, m.plate, G.uv(G.tbox(0.085 * r, 0.13 * r, 0.11 * r, 0.26 * r, B.foot + 0.01), 0.5, 0.3), { p: [0, -B.foot / 2 + 0.002, -0.055 * r] });
  if (o.talons) {
    for (const a of [-0.45, 0, 0.45]) {
      const talon = G.xf(G.uv(G.cone(0.04 * r, 0.3 * r * (a === 0 ? 1.15 : 0.9), 4), 0.3, 0.6), { s: [1, 1, 0.55], r: [-PI / 2 - 0.06, 0, 0] });
      b.add(j, m.plate, talon, { r: [0, a, 0], p: [Math.sin(-a) * 0.06, -B.foot + 0.035, -0.15 * r] });
    }
    b.add(j, m.plate, G.uv(G.cone(0.035 * r, 0.16 * r, 4), 0.3, 0.4), { s: [1, 1, 0.6], r: [PI / 2 - 0.5, 0, 0], p: [0, -B.foot * 0.3, 0.07 * r] });
  } else {
    b.add(j, m.plate, G.uv(G.cone(0.052 * r, 0.11 * r, 4), 0.3, 0.3), { s: [1, 1, 0.55], r: [-PI / 2, 0, 0], p: [0, -B.foot + 0.03, -0.18 * r] });
  }
}

/** Rounded close-helm with a pointed visor, eye slits and breath slits (the player's helm). */
export function knightHelm(b: Builder, m: PlateMats, dark: string): void {
  b.add('head', m.plate, G.uv(G.ball(1, 10, 7), 1.2, 0.8), { s: [0.118, 0.132, 0.128], p: [0, 0.115, 0.005] });
  b.add('head', m.plate, G.uv(G.sweep([[0, 0.2, -0.1], [0, 0.252, -0.03], [0, 0.25, 0.05], [0, 0.195, 0.115]], 0.011, 4, 2.2), 0.2, 1));
  // Visor snout.
  b.add('head', m.plate, G.uv(G.cone(0.108, 0.155, 6), 1, 0.6), { s: [1, 1, 0.82], r: [-PI / 2 - 0.12, 0, 0], p: [0, 0.082, -0.045] });
  for (const x of [1, -1]) {
    b.add('head', dark, G.box(0.062, 0.012, 0.02), { p: [x * 0.043, 0.15, -0.117], r: [0, -x * 0.3, x * 0.06] });
    for (let i = 0; i < 4; i++) {
      b.add('head', dark, G.box(0.006, 0.032, 0.01), { p: [x * (0.072 - i * 0.014), 0.085 - i * 0.004, -0.1 - i * 0.021], r: [0.2, -x * 0.6, 0] });
    }
  }
  // Bevor and gorget.
  b.add('head', m.plate, G.uv(G.tube(0.1, 0.112, 0.085, 8), 1, 0.2), { p: [0, 0.045, 0.006] });
  b.add('neck', m.plate, G.uv(G.lathe([[0.1, -0.04], [0.082, 0.04], [0.09, 0.1]], 8), 1, 0.3));
  b.add('neck', m.under, G.uv(G.tube(0.06, 0.07, 0.16, 6), 0.5, 0.3), { p: [0, 0.12, 0] });
}

export interface DarkHelmOpts {
  /** Horn path points for the right horn (mirrored for the left). */
  horns: V3[];
  hornR?: number;
  /** Glow material for the eyes. */
  eye: string;
  tall?: number;
}

/** Tall closed helm with a slitted face grille, slanted glowing eyes and horns. */
export function darkHelm(b: Builder, m: PlateMats, dark: string, o: DarkHelmOpts): void {
  const t = o.tall ?? 1;
  const prof: [number, number][] = [[0.1, 0.0], [0.116, 0.06], [0.12, 0.14], [0.104, 0.21 * t], [0.062, 0.265 * t], [0.0, 0.31 * t]];
  b.add('head', m.plate, G.uv(G.lathe(prof, 9), 1.2, 0.8), { s: [1, 1, 1.06] });
  // Face plate jutting forward.
  b.add('head', m.plate, G.uv(G.tbox(0.12, 0.05, 0.085, 0.04, 0.14), 0.4, 0.4), { p: [0, 0.075, -0.108] });
  for (let i = -2; i <= 2; i++) b.add('head', dark, G.box(0.008, 0.075, 0.012), { p: [i * 0.017, 0.058, -0.131 + Math.abs(i) * 0.002] });
  for (const x of [1, -1]) {
    b.add('head', dark, G.box(0.052, 0.024, 0.014), { p: [x * 0.038, 0.142, -0.127], r: [0, 0, x * 0.4] });
    b.add('head', o.eye, G.uvPoint(G.ball(1, 6, 4)), { s: [0.02, 0.011, 0.008], p: [x * 0.038, 0.142, -0.134], r: [0, 0, x * 0.4] });
    const path = o.horns.map((p) => [p[0] * x, p[1], p[2]] as V3);
    const n = path.length;
    const r0 = o.hornR ?? 0.035;
    b.add('head', m.trim, G.uv(G.sweep(path, path.map((_, i) => r0 * (1 - i / (n - 1)) ** 0.8), 5), 0.4, 1.5));
  }
  b.add('neck', m.plate, G.uv(G.lathe([[0.11, -0.05], [0.085, 0.04], [0.095, 0.1]], 8), 1, 0.3));
  b.add('neck', m.under, G.uv(G.tube(0.06, 0.07, 0.16, 6), 0.5, 0.3), { p: [0, 0.12, 0] });
}

/** Cape hanging from the 'cape' joint down to `len` below it. */
export function cape(b: Builder, mat: string, len: number, width = 0.26, ragged = 0): void {
  const prof: [number, number][] = [
    [width * 1.35, -len],
    [width * 1.2, -len * 0.6],
    [width, -len * 0.25],
    [width * 0.8, 0.0],
    [width * 0.45, 0.07],
  ];
  let g = G.lathePanel(prof, 8, 1.5);
  if (ragged) g = G.tatter(g, -len + 0.08, ragged, 20, 5);
  b.add('cape', mat, G.uv(G.twoSided(g), 1.5, 1.5), { p: [0, 0, -0.085], s: [1, 1, 0.7] });
}

/** Ring crown of tall jagged spikes (the Skeleton King's black iron crown). */
export function spikeCrown(b: Builder, mat: string, r: number, y: number, k = 1): void {
  b.add('head', mat, G.uv(G.lathe([[r * 1.02, y - 0.012], [r, y + 0.03], [r * 1.04, y + 0.045]], 10), 2, 0.2));
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2;
    const h = (0.12 + 0.13 * (0.5 + 0.5 * Math.sin(i * 2.4 + 1))) * k;
    const spike = G.xf(G.uv(G.cone(0.022, h, 4), 0.2, 0.6), { s: [1, 1, 0.55], r: [0.16 + 0.1 * Math.sin(i * 1.7), 0, 0], p: [0, 0, r] });
    b.add('head', mat, spike, { r: [0, a, 0], p: [0, y + 0.03, 0] });
  }
}
