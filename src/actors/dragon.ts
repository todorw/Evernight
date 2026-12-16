/**
 * The dragon of Glasslake: a quadruped rig of its own — long neck, horned head
 * with a hinged jaw, membrane wings held high, a whip of a tail.
 * Faces -Z like everything else; about nine metres nose to tail.
 */
import type { AnimName } from '../core/contracts';
import type { ClipDef, Pose, ProcFn } from './anim';
import * as G from './geo';
import type { V3 } from './geo';
import { Builder, type Blueprint, type LayerFn } from './rig';

const PI = Math.PI;
const TAU = PI * 2;
const NECK = ['neck1', 'neck2', 'neck3', 'neck4'];
const TAIL = ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'];

/** Same rotation on every joint of a chain. */
function chain(names: string[], r: V3, falloff = 1): Pose {
  const p: Record<string, V3> = {};
  names.forEach((n, i) => {
    const k = Math.pow(falloff, i);
    p[n] = [r[0] * k, r[1] * k, r[2] * k];
  });
  return p;
}

export function buildDragon(variant: number): Blueprint {
  const b = new Builder();
  const hide = b.mat('hide', 'scales', { color: variant % 2 ? 0x7088b0 : 0xa8b848 });
  const belly = b.mat('belly', 'scales', { color: variant % 2 ? 0xc8d8f0 : 0xf4d860 });
  const wing = b.mat('wing', 'scales', { color: variant % 2 ? 0x485878 : 0x5c7030, doubleSide: true });
  const horn = b.mat('horn', 'bone', { color: 0x5a5040 });
  const tooth = b.mat('tooth', 'bone', { color: 0xf4ecd0 });
  const mouth = b.mat('mouth', 'clothRed', { color: 0xff5040 });
  const eye = b.mat('eye', 'snow', { color: 0xffe040, unlit: true });

  // ── joints ──
  b.joint('body', null, [0, 1.9, 0]);
  b.joint('slotBack', 'body', [0, 1.0, 0]);
  b.joint('chest', 'body', [0, 0.1, -1.25]);
  let prev = 'chest';
  NECK.forEach((n, i) => {
    b.joint(n, prev, i === 0 ? [0, 0.3, -0.45] : [0, 0.42, -0.5], [i === 0 ? 0.25 : 0.12, 0, 0]);
    prev = n;
  });
  b.joint('head', 'neck4', [0, 0.4, -0.45], [-0.75, 0, 0]);
  b.joint('jaw', 'head', [0, -0.12, -0.1]);
  b.joint('slotHead', 'head', [0, 0.3, 0]);
  b.joint('slotHandR', 'head', [0, -0.1, -1.25]);
  prev = 'body';
  TAIL.forEach((n, i) => {
    b.joint(n, prev, i === 0 ? [0, 0.0, 1.45] : [0, -0.06, 0.95], [i === 0 ? -0.18 : 0.05, 0, 0]);
    prev = n;
  });
  for (const side of [1, -1]) {
    const s = side > 0 ? 'R' : 'L';
    b.joint('wing' + s, 'chest', [side * 0.6, 0.7, 0.35], [0, -side * 0.3, side * 0.75]);
    b.joint('wing2' + s, 'wing' + s, [side * 2.4, 0.3, 0], [0, -side * 0.25, -side * 0.55]);
    b.joint('arm' + s, 'chest', [side * 0.8, -0.3, 0.1], [0.45, 0, side * 0.12]);
    b.joint('fore' + s, 'arm' + s, [0, -0.9, 0], [-0.85, 0, 0]);
    b.joint('hand' + s, 'fore' + s, [0, -0.85, 0], [0.4, 0, 0]);
    b.joint('thigh' + s, 'body', [side * 0.85, -0.25, 1.0], [0.6, 0, side * 0.14]);
    b.joint('shin' + s, 'thigh' + s, [0, -0.95, 0], [-1.1, 0, 0]);
    b.joint('foot' + s, 'shin' + s, [0, -0.8, 0], [0.5, 0, 0]);
  }
  b.joint('slotHandL', 'handL', [0, 0, 0]);

  // ── torso ──
  b.add('body', hide, G.uv(G.sweep([[0, 0.12, -1.55], [0, 0.12, -0.8], [0, 0.02, 0], [0, -0.04, 0.9], [0, 0, 1.65]], [0.72, 0.98, 1.02, 0.86, 0.52], 10), 3, 2));
  b.add('body', belly, G.uv(G.sweep([[0, -0.32, -1.45], [0, -0.36, -0.5], [0, -0.4, 0.5], [0, -0.3, 1.4]], [0.5, 0.72, 0.7, 0.4], 8), 2, 2), { s: [1, 0.85, 1] });
  b.add('chest', hide, G.uv(G.sweep([[0, 0.02, 0.5], [0, 0.12, -0.1], [0, 0.3, -0.5]], [0.8, 0.74, 0.5], 9), 3, 1));
  b.add('chest', belly, G.uv(G.sweep([[0, -0.3, 0.4], [0, -0.14, -0.2], [0, 0.12, -0.55]], [0.52, 0.5, 0.36], 8), 2, 1));
  // dorsal spines
  for (let i = 0; i < 7; i++) {
    const z = -1.3 + i * 0.45;
    b.add('body', horn, G.uv(G.cone(0.12, 0.42 - Math.abs(i - 2) * 0.03, 4), 0.4, 0.5), { s: [0.45, 1, 1], r: [0.35, 0, 0], p: [0, 0.98 - Math.abs(i - 2.5) * 0.05, z] });
  }

  // ── neck ──
  NECK.forEach((n, i) => {
    const r0 = 0.5 - i * 0.07;
    const r1 = r0 - 0.07;
    b.add(n, hide, G.uv(G.sweep([[0, -0.1, 0.12], [0, 0.2, -0.24], [0, 0.46, -0.54]], [r0, (r0 + r1) / 2, r1], 8), 2, 1));
    b.add(n, belly, G.uv(G.sweep([[0, -0.2, 0.0], [0, 0.3, -0.56]], [r0 * 0.62, r1 * 0.62], 6), 1.5, 1), { p: [0, -0.07, -0.07] });
    b.add(n, horn, G.uv(G.cone(0.09, 0.3, 4), 0.3, 0.4), { s: [0.45, 1, 1], r: [0.5, 0, 0], p: [0, 0.28 + r1 * 0.75, -0.12] });
  });

  // ── head ──
  b.add('head', hide, G.uv(G.sweep([[0, 0.02, 0.25], [0, 0.06, -0.2], [0, 0.0, -0.75], [0, -0.06, -1.2]], [0.3, 0.36, 0.25, 0.15], 8), 2, 1.2));
  b.add('head', hide, G.uv(G.tbox(0.34, 0.3, 0.5, 0.42, 0.2), 0.8, 0.4), { p: [0, 0.2, -0.22] });
  for (const x of [1, -1]) {
    // brow ridge, eye, nostril bump
    b.add('head', hide, G.uv(G.cone(0.1, 0.34, 4), 0.3, 0.4), { s: [1, 1, 0.5], r: [-1.1, 0, -x * 0.25], p: [x * 0.2, 0.24, -0.34] });
    b.add('head', eye, G.uvPoint(G.ball(1, 6, 4)), { s: [0.03, 0.045, 0.075], p: [x * 0.275, 0.14, -0.4], r: [0, x * 0.25, 0] });
    b.add('head', hide, G.uv(G.ball(0.07, 5, 4), 0.3, 0.3), { p: [x * 0.09, 0.07, -1.12] });
    // horns sweeping back, and a smaller pair of cheek spikes
    b.add('head', horn, G.uv(G.sweep([[x * 0.18, 0.26, 0.05], [x * 0.3, 0.5, 0.45], [x * 0.34, 0.86, 0.75], [x * 0.3, 1.2, 0.85]], [0.11, 0.09, 0.055, 0.01], 5), 0.5, 1.5));
    b.add('head', horn, G.uv(G.sweep([[x * 0.28, 0.0, 0.1], [x * 0.5, -0.02, 0.4], [x * 0.58, 0.06, 0.7]], [0.07, 0.045, 0.01], 4), 0.4, 1));
    for (let i = 0; i < 6; i++) {
      const z = -0.3 - i * 0.16;
      const w = 0.2 - i * 0.022;
      b.add('head', tooth, G.uv(G.cone(0.03, 0.15 - i * 0.008, 4), 0.2, 0.3), { r: [PI, 0, 0], p: [x * w, -0.12, z] });
    }
  }
  b.add('head', mouth, G.uv(G.box(0.36, 0.02, 0.9), 0.6, 1), { p: [0, -0.115, -0.6] });
  for (let i = 0; i < 4; i++) b.add('head', horn, G.uv(G.cone(0.06, 0.22, 4), 0.3, 0.4), { s: [0.45, 1, 1], r: [0.7, 0, 0], p: [0, 0.34, -0.1 + i * 0.12] });
  // jaw
  b.add('jaw', hide, G.uv(G.sweep([[0, -0.04, 0.2], [0, -0.08, -0.4], [0, -0.04, -1.02]], [0.24, 0.22, 0.11], 7), 2, 1), { s: [1, 0.6, 1] });
  b.add('jaw', mouth, G.uv(G.box(0.32, 0.02, 0.85), 0.6, 1), { p: [0, 0.02, -0.5] });
  for (const x of [1, -1]) {
    for (let i = 0; i < 5; i++) b.add('jaw', tooth, G.uv(G.cone(0.026, 0.12, 4), 0.2, 0.3), { p: [x * (0.18 - i * 0.022), 0.0, -0.28 - i * 0.16] });
  }

  // ── tail ──
  TAIL.forEach((n, i) => {
    const r0 = 0.5 - i * 0.095;
    const r1 = Math.max(0.05, r0 - 0.095);
    b.add(n, hide, G.uv(G.sweep([[0, 0.02, -0.1], [0, -0.03, 0.5], [0, -0.06, 0.98]], [r0, (r0 + r1) / 2, r1], 7), 2, 1));
    b.add(n, horn, G.uv(G.cone(0.07, 0.24 - i * 0.03, 4), 0.3, 0.4), { s: [0.45, 1, 1], r: [0.6, 0, 0], p: [0, r0 * 0.8, 0.35] });
  });
  b.add('tail5', horn, G.uv(G.cone(0.26, 0.8, 4), 0.5, 0.8), { s: [1, 1, 0.22], r: [PI / 2, 0, 0], p: [0, -0.06, 0.9] });

  // ── wings ──
  for (const side of [1, -1]) {
    const s = side > 0 ? 'R' : 'L';
    const x = (v: number): number => v * side;
    b.add('wing' + s, hide, G.uv(G.sweep([[0, 0, 0], [x(1.2), 0.2, -0.05], [x(2.4), 0.3, 0]], [0.2, 0.14, 0.11], 6), 1, 1.5));
    b.add('wing' + s, wing, G.uv(G.poly([[0, -0.05, 0], [x(2.4), 0.28, 0], [x(2.5), -0.5, 2.5], [x(1.2), -0.75, 2.0], [x(0.1), -0.6, 1.5]], 0.6), 1, 1));
    b.add('wing2' + s, hide, G.uv(G.sweep([[0, 0, 0], [x(1.7), 0.35, 0.1], [x(3.3), 0.6, 0.35]], [0.11, 0.08, 0.02], 5), 1, 1.5));
    b.add('wing2' + s, hide, G.uv(G.sweep([[0, 0, 0], [x(1.3), -0.1, 1.5], [x(2.3), -0.5, 3.0]], [0.07, 0.05, 0.015], 4), 1, 1.5));
    b.add('wing2' + s, hide, G.uv(G.sweep([[0, 0, 0], [x(0.3), -0.3, 1.4], [x(0.3), -0.8, 2.6]], [0.07, 0.05, 0.015], 4), 1, 1.5));
    b.add('wing2' + s, wing, G.uv(G.poly([[0, 0, 0], [x(3.3), 0.6, 0.35], [x(2.8), -0.1, 2.0], [x(2.3), -0.5, 3.0], [x(1.2), -0.5, 2.5], [x(0.3), -0.8, 2.6], [x(0.1), -0.5, 1.4]], 0.6), 1, 1));
    b.add('wing2' + s, horn, G.uv(G.cone(0.07, 0.4, 4), 0.3, 0.5), { r: [0.4, 0, -side * 0.6], p: [x(0.02), 0.05, -0.02] });

    // ── legs ──
    b.add('arm' + s, hide, G.uv(G.sweep([[0, 0.15, 0], [0, -0.45, 0.02], [0, -0.92, 0]], [0.4, 0.34, 0.24], 7), 1.5, 1));
    b.add('fore' + s, hide, G.uv(G.sweep([[0, 0.05, 0], [0, -0.45, -0.02], [0, -0.87, 0]], [0.25, 0.2, 0.16], 6), 1.2, 1));
    b.add('thigh' + s, hide, G.uv(G.sweep([[0, 0.25, 0], [0, -0.45, 0.04], [0, -0.97, 0]], [0.5, 0.42, 0.26], 7), 1.5, 1));
    b.add('shin' + s, hide, G.uv(G.sweep([[0, 0.05, 0], [0, -0.4, 0.03], [0, -0.82, 0]], [0.27, 0.2, 0.15], 6), 1.2, 1));
    for (const j of ['hand' + s, 'foot' + s]) {
      b.add(j, hide, G.uv(G.tbox(0.3, 0.36, 0.44, 0.62, 0.2), 0.8, 0.4), { p: [0, -0.1, -0.16] });
      for (const a of [-0.4, 0, 0.4]) {
        b.add(j, horn, G.uv(G.cone(0.065, 0.34, 4), 0.3, 0.5), { s: [1, 1, 0.6], r: [-PI / 2 - 0.25, a, 0], p: [Math.sin(-a) * 0.14, -0.1, -0.42] });
      }
    }
  }

  // ── animation ──
  const idle: ProcFn = (_t, ph, w) => {
    const a = ph * TAU;
    const s = Math.sin(a);
    w.pos('body', 0, 0.04 * s, 0);
    for (let i = 0; i < NECK.length; i++) w.rot(NECK[i], 0.03 * Math.sin(a + i * 0.6), 0.06 * Math.sin(a * 0.5 + i * 0.5), 0);
    w.rot('head', 0.04 * Math.sin(a + 2), 0.08 * Math.sin(a * 0.5 + 2.2), 0);
    for (let i = 0; i < TAIL.length; i++) w.rot(TAIL[i], 0, 0.14 * Math.sin(a + i * 0.8), 0);
    w.rot('wingR', 0, 0, 0.05 * s);
    w.rot('wingL', 0, 0, -0.05 * s);
    w.rot('jaw', -0.05 - 0.04 * s, 0, 0);
  };
  const loco = (run: boolean): ProcFn => (_t, ph, w) => {
    const a = ph * TAU;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const A = run ? 0.6 : 0.38;
    w.rot('armR', A * s, 0, 0);
    w.rot('thighL', A * s, 0, 0);
    w.rot('armL', -A * s, 0, 0);
    w.rot('thighR', -A * s, 0, 0);
    w.rot('foreR', -A * 0.9 * Math.max(0, c), 0, 0);
    w.rot('shinL', -A * 0.9 * Math.max(0, c), 0, 0);
    w.rot('foreL', -A * 0.9 * Math.max(0, -c), 0, 0);
    w.rot('shinR', -A * 0.9 * Math.max(0, -c), 0, 0);
    w.pos('body', 0, 0.06 * Math.sin(a * 2), 0);
    w.rot('body', 0, 0.06 * s, 0.03 * c);
    for (let i = 0; i < NECK.length; i++) w.rot(NECK[i], run ? -0.08 : 0, -0.04 * s, 0);
    for (let i = 0; i < TAIL.length; i++) w.rot(TAIL[i], 0, 0.16 * Math.sin(a - i * 0.7), 0);
    w.rot('wingR', 0, 0, 0.08 * Math.sin(a * 2));
    w.rot('wingL', 0, 0, -0.08 * Math.sin(a * 2));
  };
  const flap: ProcFn = (_t, ph, w) => {
    const a = ph * TAU;
    const f = Math.sin(a);
    const g = Math.sin(a - 0.7);
    w.rot('wingR', 0, 0, 0.85 * f - 0.2);
    w.rot('wingL', 0, 0, -0.85 * f + 0.2);
    w.rot('wing2R', 0, 0, 0.55 * g);
    w.rot('wing2L', 0, 0, -0.55 * g);
    w.pos('body', 0, -0.3 * f, 0);
    for (let i = 0; i < TAIL.length; i++) w.rot(TAIL[i], 0.05 * Math.sin(a - i * 0.6), 0.08 * Math.sin(a * 0.5 + i), 0);
  };
  const sweepHead: ProcFn = (_t, ph, w) => {
    const k = Math.sin(Math.min(1, Math.max(0, (ph - 0.28) / 0.55)) * PI);
    const y = Math.sin(ph * TAU * 1.5) * 0.3 * k;
    w.rot('neck3', 0, y, 0);
    w.rot('neck4', 0, y, 0);
    w.rot('head', 0, y * 0.6, 0);
  };

  const tucked: Pose = { armR: [0.7, 0, 0], armL: [0.7, 0, 0], foreR: [-1.3, 0, 0], foreL: [-1.3, 0, 0], thighR: [0.7, 0, 0], thighL: [0.7, 0, 0], shinR: [-1.2, 0, 0], shinL: [-1.2, 0, 0] };
  const lying: Pose = {
    'body@': [0, -1.15, 0], ...tucked, ...chain(NECK, [-0.3, 0.12, 0]), head: [0.75, 0.2, 0],
    wingR: [0, 0, -0.95], wingL: [0, 0, 0.95], wing2R: [0, 0, -0.5], wing2L: [0, 0, 0.5], ...chain(TAIL, [0.04, 0.3, 0]),
  };
  const roar: Pose = { ...chain(NECK, [0.22, 0, 0]), head: [0.2, 0, 0], jaw: [-0.8, 0, 0], wingR: [0, 0, 0.3], wingL: [0, 0, -0.3] };

  const bite: ClipDef = {
    duration: 1.2,
    keys: [
      { t: 0, pose: {} },
      { t: 0.42, pose: { ...chain(NECK, [0.3, 0, 0]), head: [-0.1, 0, 0], jaw: [-0.75, 0, 0], 'body@': [0, 0.05, 0.3] }, ease: 'out' },
      { t: 0.56, pose: { ...chain(NECK, [-0.42, 0, 0]), head: [0.6, 0, 0], jaw: [-0.05, 0, 0], 'body@': [0, -0.25, -0.8] }, ease: 'snap' },
      { t: 0.8, pose: { ...chain(NECK, [-0.36, 0, 0]), head: [0.5, 0, 0], 'body@': [0, -0.2, -0.6] } },
      { t: 1.2, pose: {} },
    ],
  };
  const claw: ClipDef = {
    duration: 1.1,
    keys: [
      { t: 0, pose: {} },
      { t: 0.4, pose: { armR: [1.3, 0, 0.4], foreR: [0.5, 0, 0], body: [0.12, 0.3, 0], ...chain(NECK, [0.1, 0.1, 0]) }, ease: 'out' },
      { t: 0.54, pose: { armR: [0.3, 0, -0.3], foreR: [0.2, 0, 0], body: [-0.05, -0.35, 0], 'body@': [0, -0.1, -0.5] }, ease: 'snap' },
      { t: 0.75, pose: { armR: [0.2, 0, -0.2], body: [0, -0.25, 0] } },
      { t: 1.1, pose: {} },
    ],
  };
  const tailSweep: ClipDef = {
    duration: 1.7,
    keys: [
      { t: 0, pose: {} },
      { t: 0.6, pose: { body: [0, 0.75, 0], ...chain(TAIL, [0, 0.4, 0]), ...chain(NECK, [0, -0.25, 0]) }, ease: 'out' },
      { t: 0.94, pose: { body: [0, -1.5, 0], ...chain(TAIL, [0, -0.6, 0]), ...chain(NECK, [0, 0.3, 0]) }, ease: 'snap' },
      { t: 1.25, pose: { body: [0, -1.3, 0], ...chain(TAIL, [0, -0.4, 0]) } },
      { t: 1.7, pose: {} },
    ],
  };
  const breath: ClipDef = {
    duration: 2.8,
    proc: sweepHead,
    keys: [
      { t: 0, pose: {} },
      { t: 0.6, pose: { ...chain(NECK, [0.3, 0, 0]), head: [-0.2, 0, 0], jaw: [-0.15, 0, 0], wingR: [0, 0, 0.25], wingL: [0, 0, -0.25] }, ease: 'out' },
      { t: 0.85, pose: { ...chain(NECK, [-0.2, 0, 0]), head: [0.45, 0, 0], jaw: [-0.85, 0, 0], 'body@': [0, -0.15, -0.2] }, ease: 'snap' },
      { t: 2.3, pose: { ...chain(NECK, [-0.2, 0, 0]), head: [0.45, 0, 0], jaw: [-0.85, 0, 0], 'body@': [0, -0.15, -0.2] } },
      { t: 2.8, pose: {} },
    ],
  };
  const hit: ClipDef = {
    duration: 0.5,
    fade: 0.06,
    keys: [{ t: 0, pose: {} }, { t: 0.14, pose: { ...chain(NECK, [0.2, 0.08, 0]), jaw: [-0.5, 0, 0], 'body@': [0, 0, 0.25] }, ease: 'out' }, { t: 0.5, pose: {} }],
  };
  const die: ClipDef = {
    duration: 2.6,
    hold: true,
    keys: [
      { t: 0, pose: {} },
      { t: 0.7, pose: roar, ease: 'out' },
      { t: 1.7, pose: { ...lying, body: [0, 0, 0.2] }, ease: 'in' },
      { t: 2.6, pose: { ...lying, body: [0, 0, 0.22], jaw: [-0.25, 0, 0] } },
    ],
  };
  const roarClip: ClipDef = { duration: 1.8, keys: [{ t: 0, pose: {} }, { t: 0.5, pose: roar, ease: 'out' }, { t: 1.3, pose: roar }, { t: 1.8, pose: {} }] };
  const idleClip: ClipDef = { duration: 5, loop: true, proc: idle };

  const clips: Record<AnimName, ClipDef> = {
    idle: idleClip,
    walk: { duration: 1.5, loop: true, proc: loco(false) },
    run: { duration: 0.9, loop: true, proc: loco(true) },
    attack: bite,
    attack2: claw,
    heavy: tailSweep,
    cast: breath,
    breath,
    block: { duration: 0.6, hold: true, keys: [{ t: 0, pose: {} }, { t: 0.6, pose: { wingR: [0, 0.6, -0.4], wingL: [0, -0.6, 0.4], ...chain(NECK, [0.15, 0, 0]) } }] },
    roll: hit,
    hit,
    die,
    sit: { duration: 1, hold: true, base: lying, proc: (_t, ph, w) => w.pos('body', 0, 0.03 * Math.sin(ph * TAU), 0) },
    rise: { duration: 2, keys: [{ t: 0, pose: lying }, { t: 0.9, pose: roar, ease: 'out' }, { t: 1.5, pose: roar }, { t: 2, pose: {} }] },
    talk: idleClip,
    cheer: roarClip,
    fly: { duration: 0.95, loop: true, base: { ...tucked, body: [0.22, 0, 0], ...chain(NECK, [-0.12, 0, 0]), head: [0.3, 0, 0], ...chain(TAIL, [0.06, 0, 0]) }, proc: flap },
  };

  const layer: LayerFn = (st, w) => {
    // the neck and tail trail behind sideways movement
    const k = Math.max(-1, Math.min(1, st.side * 0.25));
    for (let i = 0; i < TAIL.length; i++) w.rot(TAIL[i], 0, -k * 0.12, 0);
    for (let i = 0; i < NECK.length; i++) w.rot(NECK[i], 0, k * 0.05, 0);
  };

  return b.finish({ kind: 'dragon', height: 4.6, radius: 2.3, shadow: 4.2, clips, layer });
}
