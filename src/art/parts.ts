/**
 * Reusable building parts shared by the prop files: windows, doors, chimneys,
 * broken masonry, fire baskets, barrels, crates.
 */
import * as THREE from 'three';
import { archPts, Builder, M4, type ArchKind, type P } from './geo';
import type { AnyTex } from './textures';

export const WARM = 0xffa040;
export const GREEN = 0x60ff50;
export const TAU = Math.PI * 2;

export interface WinOpts {
  green?: boolean;
  /** Stays dark even when the prop is lit. */
  dark?: boolean;
  frame?: AnyTex;
  frameTint?: number;
  /** Frame bar width / depth. */
  t?: number;
  depth?: number;
  sill?: boolean;
  shutters?: boolean;
  boost?: number;
}

function circlePts(r: number, n: number, cy: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    pts.push([Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

/**
 * A glowing window. m = wall frame at the window's bottom centre with +Z pointing out of the wall.
 * kind 'circle' uses w as the diameter.
 */
export function win(b: Builder, m: THREE.Matrix4, w: number, h: number, kind: ArchKind | 'circle', o: WinOpts = {}): void {
  const lit = b.lit && !o.dark;
  const glass = lit ? b.m(o.green ? 'windowGreen' : 'windowGlow', { unlit: true, boost: o.boost ?? 1.35 }) : b.m('windowGlow');
  const tint = lit ? undefined : 0x1c2030;
  const frame = b.m(o.frame ?? 'woodDark');
  const t = o.t ?? 0.1;
  const depth = o.depth ?? 0.14;
  const gz = depth * 0.45;
  const fp: P = { m, tint: o.frameTint, tile: 1.6 };
  if (kind === 'circle') {
    const r = w / 2;
    b.disc(glass, r, 14, { m, y: r, z: gz, tint });
    b.band(frame, circlePts(r, 14, r), t, depth, fp, true);
    return;
  }
  b.archPanel(glass, w, h, kind, { m, z: gz, tint });
  b.band(frame, archPts(w, h, kind), t, depth, fp);
  if (o.sill !== false) b.box(frame, w + t * 2 + 0.12, 0.1, depth + 0.1, { m, y: -0.1, z: (depth + 0.1) / 2 - 0.02, tint: o.frameTint, tile: 1.6 });
  if (o.shutters) {
    const wood = b.m('wood');
    const sw = w * 0.5;
    for (const s of [-1, 1]) {
      b.box(wood, sw, h * 0.96, 0.06, { m, x: s * (w / 2 + t + sw / 2 + 0.02), y: 0.02, z: 0.05, ry: s * 0.18, tint: 0x8a7a66, tile: 1.4 });
    }
  }
}

export interface DoorOpts {
  frame?: AnyTex;
  frameTint?: number;
  tint?: number;
  /** Doorway spills light (chapel): the panel becomes an emissive pane. */
  glow?: 'warm' | 'green';
  step?: boolean;
  t?: number;
}

/** Plank door with frame, iron hinges, ring handle and a stone step. m = wall frame at the threshold centre, +Z out. */
export function door(b: Builder, m: THREE.Matrix4, w: number, h: number, kind: ArchKind, o: DoorOpts = {}): void {
  const t = o.t ?? 0.16;
  if (o.glow && b.lit) {
    b.archPanel(b.m(o.glow === 'green' ? 'windowGreen' : 'windowGlow', { unlit: true, boost: 1.5 }), w, h, kind, { m, z: 0.03 });
  } else {
    b.archPanel(b.m('woodDark'), w, h, kind, { m, z: 0.06, tint: o.tint ?? 0xb8a898, tile: 1.3 }, true);
    const iron = b.m('metalDark');
    for (const fy of [0.22, 0.68]) b.boxC(iron, w * 0.72, 0.07, 0.03, { m, x: -w * 0.1, y: h * fy, z: 0.09, tile: 1 });
    b.torus(iron, 0.085, 0.022, 8, 5, { m, x: w * 0.3, y: h * 0.45, z: 0.1, tile: 1 });
  }
  b.band(b.m(o.frame ?? 'wood'), archPts(w, h, kind), t, 0.22, { m, tint: o.frameTint ?? 0x6a5a4a, tile: 1.6 });
  if (o.step !== false) b.box(b.m('flagstone'), w + 0.7, 0.16, 0.7, { m, z: 0.35, tint: 0x9a9a90, bottom: false });
}

/** Stone chimney stack with a cap and clay pots. Returns nothing; adds anchors.chimney at the top. */
export function chimney(b: Builder, x: number, z: number, w: number, d: number, y0: number, y1: number, mat: THREE.Material, tint = 0xb0b0a8): void {
  const h = y1 - y0;
  b.box(mat, w, h, d, { x, y: y0, z, tint, ao: 0.25 });
  b.box(mat, w + 0.22, 0.18, d + 0.22, { x, y: y1, z, tint: 0x8a8a84 });
  const clay = b.m('plaster');
  const n = w > 1 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    b.cyl(clay, 0.13, 0.17, 0.4, 7, { x: x + (n === 1 ? 0 : (i - 0.5) * 0.42), y: y1 + 0.18, z, tint: 0x9a4a28, tile: 1.2 }, 'none');
  }
  b.anchor('chimney', x, y1 + 0.6, z);
}

/** Jagged prongs along a broken top: n tapering 4-sided stubs spread over a w × d footprint at height y. */
export function brokenTop(b: Builder, mat: THREE.Material, w: number, d: number, y: number, n: number, maxH: number, p: P = {}): void {
  const parent = p.m ?? new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const fx = n === 1 ? 0 : i / (n - 1) - 0.5;
    const pw = (w / n) * b.r(0.7, 1.15);
    const h = maxH * b.r(0.25, 1) * (i % 2 === 0 ? 1 : 0.55);
    const x = fx * (w - pw * 0.8) + b.r(-0.05, 0.05);
    const z = b.r(-0.3, 0.3) * Math.max(0, d - pw);
    b.cyl(mat, pw * 0.16, Math.min(pw, d) * 0.72, h, 4, { m: parent, x, y, z, ry: Math.PI / 4 + b.r(-0.25, 0.25), rz: b.r(-0.06, 0.06), tint: p.tint, tile: p.tile, wob: 0.05, wobF: 1.3, sz: Math.min(1.6, d / Math.max(0.2, pw)) }, 'top');
  }
}

/** A heap of fallen stones around (x,z). */
export function rubble(b: Builder, mat: THREE.Material, x: number, z: number, radius: number, count: number, size = 0.45, tint?: number): void {
  for (let i = 0; i < count; i++) {
    const a = b.r(0, TAU);
    const r = Math.sqrt(b.rng()) * radius;
    const s = size * b.r(0.5, 1.3);
    if (i % 3 === 0) {
      b.box(mat, s * 1.6, s * 0.8, s * 1.1, { x: x + Math.cos(a) * r, y: -s * 0.15, z: z + Math.sin(a) * r, ry: b.r(0, TAU), rx: b.r(-0.4, 0.4), rz: b.r(-0.3, 0.3), tint, wob: 0.04, wobF: 2, bottom: true });
    } else {
      b.rock(mat, s * 0.7, { x: x + Math.cos(a) * r, y: s * 0.3, z: z + Math.sin(a) * r, sy: 0.7, ry: b.r(0, TAU), tint }, 0);
    }
  }
}

/**
 * Iron fire basket: bowl, rim, bars, glowing coals and a flame. Origin = bottom of the bowl.
 * chains > 0 hangs it from a point that high above the rim. Returns the flame height (local y).
 */
export function fireBasket(b: Builder, x: number, y: number, z: number, r: number, chains = 0, lightRange = 12): number {
  const iron = b.m('metalDark', { doubleSide: true });
  const depth = r * 0.75;
  b.lathe(iron, [[0.04, 0], [r * 0.5, 0.03], [r * 0.85, depth * 0.45], [r, depth]], 10, { x, y, z, tint: 0xb0b0b8, tile: 1.2, dirt: 0.1 });
  b.torus(iron, r, r * 0.07, 12, 5, { x, y: y + depth, z, rx: Math.PI / 2, tile: 1 });
  b.torus(iron, r * 0.72, r * 0.05, 10, 4, { x, y: y + depth * 0.38, z, rx: Math.PI / 2, tile: 1 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    b.box(iron, r * 0.07, depth * 1.25, r * 0.07, { x: x + Math.sin(a) * r * 1.02, y: y + depth * 0.1, z: z + Math.cos(a) * r * 1.02, ry: a, rx: -0.12, tile: 1 });
  }
  if (chains > 0) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      const px = Math.sin(a) * r;
      const pz = Math.cos(a) * r;
      const len = Math.hypot(r, chains);
      b.box(iron, 0.035, len, 0.035, { x: x + px, y: y + depth, z: z + pz, ry: a, rx: -Math.atan2(r, chains), tile: 0.5 });
    }
    b.torus(iron, 0.07, 0.02, 8, 4, { x, y: y + depth + chains + 0.05, z, tile: 1 });
  }
  const fy = y + depth * 0.7;
  if (b.lit) {
    b.sphere(b.m('ember', { unlit: true, boost: 1.4 }), r * 0.86, 8, 5, { x, y: fy, z, sy: 0.32, dirt: 0 });
    b.flame(x, fy + r * 0.1, z, r * 2.3);
    b.light(x, fy + r * 0.8, z, WARM, 1.6, lightRange, true);
  } else {
    b.sphere(b.m('rock'), r * 0.86, 8, 5, { x, y: fy, z, sy: 0.3, tint: 0x30302c });
  }
  return fy + r * 0.2;
}

/** A bulging stave barrel with iron hoops, standing at (x, y, z). */
export function barrelPart(b: Builder, x: number, y: number, z: number, r = 0.42, h = 1.0, p: P = {}): void {
  const wood = b.m('wood');
  const iron = b.m('metalDark');
  const m = M4(x, y, z, p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
  const prof: [number, number][] = [[r * 0.82, 0], [r * 0.95, h * 0.2], [r, h * 0.5], [r * 0.95, h * 0.8], [r * 0.82, h]];
  b.lathe(wood, prof, 10, { m, tint: p.tint ?? 0xc8b8a0, tile: 1.4, ao: 0.3 });
  b.disc(wood, r * 0.8, 10, { m, y: h - 0.04, rx: -Math.PI / 2, tint: 0x9a8a72, tile: 1.4 }, true);
  b.disc(wood, r * 0.8, 10, { m, y: 0.03, rx: Math.PI / 2, tint: 0x6a5a4a, tile: 1.4 }, true);
  for (const f of [0.14, 0.5, 0.86]) {
    const rr = f === 0.5 ? r * 1.01 : r * 0.94;
    b.cyl(iron, rr, rr, 0.06, 10, { m, y: h * f - 0.03, tile: 1 }, 'none');
  }
}

/** A plank crate with corner battens and a diagonal brace, sitting at (x, y, z). */
export function cratePart(b: Builder, x: number, y: number, z: number, s = 0.9, ry = 0, tint = 0xb8a890): void {
  const wood = b.m('wood');
  const m = M4(x, y, z, 0, ry, 0);
  b.box(wood, s, s, s, { m, tint, tile: 1.3, ao: 0.3, swap: true });
  const bt = s * 0.1;
  const dark = 0x7a6a56;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) b.box(wood, bt, s + 0.02, bt, { m, x: sx * (s / 2 - bt * 0.3), z: sz * (s / 2 - bt * 0.3), tint: dark, tile: 1.3 });
  }
  for (const sz of [-1, 1]) {
    b.box(wood, s + 0.03, bt, bt * 0.6, { m, y: s - bt, z: sz * (s / 2 + bt * 0.1), tint: dark, tile: 1.3, swap: true });
    b.box(wood, s + 0.03, bt, bt * 0.6, { m, y: 0, z: sz * (s / 2 + bt * 0.1), tint: dark, tile: 1.3, swap: true });
    b.boxC(wood, s * 1.25, bt, bt * 0.5, { m, y: s / 2, z: sz * (s / 2 + bt * 0.1), rz: sz * 0.76, tint: dark, tile: 1.3, swap: true });
  }
}

/** Wall-frame matrices for an axis-aligned block centred on (cx, cz) with half extents hw, hd. */
export function wallFrames(cx: number, cz: number, hw: number, hd: number): { front: (x: number, y: number) => THREE.Matrix4; back: (x: number, y: number) => THREE.Matrix4; right: (z: number, y: number) => THREE.Matrix4; left: (z: number, y: number) => THREE.Matrix4 } {
  return {
    front: (x, y) => M4(cx + x, y, cz + hd, 0, 0, 0),
    back: (x, y) => M4(cx + x, y, cz - hd, 0, Math.PI, 0),
    right: (z, y) => M4(cx + hw, y, cz + z, 0, Math.PI / 2, 0),
    left: (z, y) => M4(cx - hw, y, cz + z, 0, -Math.PI / 2, 0),
  };
}

/** Frame on a round wall at angle th (0 = +Z), radius r, height y. */
export function ringFrame(cx: number, cz: number, r: number, th: number, y: number): THREE.Matrix4 {
  return M4(cx + Math.sin(th) * r, y, cz + Math.cos(th) * r, 0, th, 0);
}
