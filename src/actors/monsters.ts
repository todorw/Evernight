/**
 * The dead and the damned: skeletons, robed skeletons, wraiths, the reaper,
 * ghouls, dark knights and the two throne-bound lords.
 */
import * as G from './geo';
import { finishHumanoid } from './humanoids';
import * as P from './parts';
import { HUMAN, type Body, type Side } from './parts';
import { Builder, type Blueprint } from './rig';
import { LOOK_BLACK, LOOK_RUST, addPieces, greatsword, scythe, sword } from './weapons';

const SIDES: Side[] = [1, -1];
const PI = Math.PI;
const pick = <T>(list: readonly T[], variant: number): T => list[((variant % list.length) + list.length) % list.length];

// ───────────────────────────── skeleton ─────────────────────────────

export function buildSkeleton(variant: number): Blueprint {
  const b = new Builder();
  const B = HUMAN;
  P.humanJoints(b, B);
  const bone = b.mat('bone', 'bone', { color: pick([0xf0e8d0, 0xd8e0a8, 0xc8c0b0], variant) });
  const dark = b.mat('dark', 'clothBlack', { color: 0x040405, unlit: true });
  P.skull(b, bone, dark);
  P.ribcage(b, bone, B);
  P.pelvis(b, bone);
  for (const side of SIDES) {
    P.boneArm(b, side, bone, B);
    P.boneLeg(b, side, bone, B);
  }
  if (variant % 3 === 1) {
    // a rag of loincloth
    const rag = b.mat('cloth', 'clothBrown', { color: 0x8a7860 });
    P.panel(b, 'skirt', rag, -0.42, 0.02, 0.15, 0.13, 0.5, true, 0.1, { s: [1, 1, 0.8] });
  }
  addPieces(b, 'slotHandR', sword(LOOK_RUST, { notched: true }));
  return finishHumanoid(b, 'skeleton', B, { stance: 'weapon', death: 'collapse', jitter: 0.6 }, { height: 1.8, radius: 0.36 });
}

// ───────────────────────────── robed skeleton ─────────────────────────────

export function buildSkeletonRobed(variant: number): Blueprint {
  const b = new Builder();
  const B = HUMAN;
  P.humanJoints(b, B);
  const look = pick([
    { tex: 'clothBrown', color: 0xc89858, bone: 0xf0e8c8, eye: 0xffd040 },
    { tex: 'clothGreen', color: 0x6a8a58, bone: 0xb8d090, eye: 0x60ff50 },
    { tex: 'clothPurple', color: 0x9a80c0, bone: 0xe0d8e8, eye: 0xc060ff },
  ] as const, variant);
  const bone = b.mat('bone', 'bone', { color: look.bone });
  const cloth = b.mat('cloth', look.tex, { color: look.color });
  const dark = b.mat('dark', 'clothBlack', { color: 0x040405, unlit: true });
  const eye = b.mat('eye', 'snow', { color: look.eye, unlit: true });
  P.skull(b, bone, dark, { eye });
  P.ribcage(b, bone, B);
  // rotting robe hanging from the hips, tied with a strip of the same cloth
  P.robe(b, cloth, B, { topR: 0.15, bottomR: 0.42, flare: 1.35, tatter: 0.16, seed: variant + 3 });
  b.add('hips', cloth, G.uv(G.lathe([[0.16, -0.01], [0.168, 0.05], [0.15, 0.1]], 9), 3, 0.3), { s: [1, 1, 0.84] });
  for (const side of SIDES) P.boneArm(b, side, bone, B, 1.05);
  return finishHumanoid(b, 'skeletonRobed', B, { stance: 'claws', death: 'collapse', caster: true, jitter: 0.4, stride: 0.6 }, { height: 1.82, radius: 0.42 });
}

// ───────────────────────────── wraith ─────────────────────────────

export function buildWraith(variant: number): Blueprint {
  const b = new Builder();
  const B = HUMAN;
  P.humanJoints(b, B);
  const look = pick([
    { tex: 'clothRed', color: 0xd06848, eye: 0x70ff40, maw: true },
    { tex: 'clothBlue', color: 0x8890ff, eye: 0x4080ff, maw: false },
    { tex: 'clothPurple', color: 0xa890d8, eye: 0xff60d0, maw: false },
  ] as const, variant);
  const cloth = b.mat('cloth', look.tex, { color: look.color });
  const voidM = b.mat('void', 'clothBlack', { color: 0x000000, unlit: true });
  const eye = b.mat('eye', 'snow', { color: look.eye, unlit: true });
  const hands = b.mat('hands', 'clothBlack', { color: 0x30303a });
  P.robe(b, cloth, B, { topR: 0.17, bottomR: 0.36, flare: 1.1, tatter: 0.22, seed: variant + 11, floor: 0.02 });
  P.torso(b, cloth, B, { waist: 0.16, chest: 0.19, shoulder: 0.2, depth: 0.74 });
  for (const side of SIDES) {
    P.sleeve(b, side, cloth, B, { r: 0.07, cuff: 0.11, shoulder: 0.095 });
    P.hand(b, side, hands, 1.15);
  }
  P.hood(b, cloth, B, { r: 0.145, gap: 1.7, peak: 0.34, mantle: 0.24 });
  P.voidFace(b, voidM, eye, { eye: 0.024, maw: look.maw });
  return finishHumanoid(b, 'wraith', B, { stance: 'float', death: 'sink', caster: true, floaty: true }, { height: 1.9, radius: 0.42 });
}

// ───────────────────────────── reaper ─────────────────────────────

export function buildReaper(_variant: number): Blueprint {
  const b = new Builder();
  const B = HUMAN;
  P.humanJoints(b, B);
  // bones that glow a sickly green from within
  const bone = b.mat('bone', 'bone', { color: 0x70f0b0, emissive: 0x1c9a60, emissiveIntensity: 0.9 });
  const cloth = b.mat('cloth', 'clothBlack', { color: 0x6a6478 });
  const dark = b.mat('dark', 'clothBlack', { color: 0x020203, unlit: true });
  const gold = b.mat('gold', 'gold', { color: 0xb09050 });
  P.skull(b, bone, dark, { k: 1.05 });
  P.ribcage(b, bone, B, 1.05);
  // open-fronted shroud: the ribs show through
  P.torso(b, cloth, B, { waist: 0.19, chest: 0.215, shoulder: 0.225, depth: 0.82, open: 1.35 });
  P.robe(b, cloth, B, { topR: 0.19, bottomR: 0.46, flare: 1.2, tatter: 0.12, seed: 5 });
  b.add('hips', dark, G.uv(G.lathe([[0.198, 0.0], [0.204, 0.045], [0.198, 0.09]], 10), 3, 0.2), { s: [1, 1, 0.84] });
  b.add('hips', gold, G.uv(G.cyl(0.075, 0.075, 0.02, 9), 0.6, 0.6), { r: [PI / 2, 0, 0], p: [0, 0.04, -0.172] });
  b.add('hips', gold, G.uv(G.ring(0.05, 0.008, 9, 4), 2, 0.2), { r: [PI / 2, 0, 0], p: [0, 0.04, -0.186] });
  for (const side of SIDES) {
    P.sleeve(b, side, cloth, B, { r: 0.075, cuff: 0.13, shoulder: 0.1, len: 0.8 });
    P.boneArm(b, side, bone, B, 1.05);
  }
  P.hood(b, cloth, B, { r: 0.15, gap: 1.75, peak: 0.36, mantle: 0.26 });
  P.cape(b, cloth, 1.25, 0.28, 0.14);
  addPieces(b, 'slotHandR', scythe(LOOK_BLACK));
  const scale = 1.22;
  return finishHumanoid(b, 'reaper', B, { stance: 'twoHand', death: 'collapse', weight: 1.1, jitter: 0.2 }, { height: 1.95 * scale, radius: 0.5, scale });
}

// ───────────────────────────── ghoul ─────────────────────────────

const GHOUL: Body = { ...HUMAN, hipY: 0.84, upper: 0.36, fore: 0.36, shX: 0.215, thigh: 0.38, shin: 0.38, neck: 0.24 };

export function buildGhoul(variant: number): Blueprint {
  const b = new Builder();
  const B = GHOUL;
  P.humanJoints(b, B, { rest: { spine: [-0.45, 0, 0], neck: [0.3, 0, 0], head: [0.25, 0, 0], thighR: [0.35, 0, 0], thighL: [0.35, 0, 0], shinR: [-0.6, 0, 0], shinL: [-0.6, 0, 0], footR: [0.25, 0, 0], footL: [0.25, 0, 0] } });
  const tone = pick([0x8ac070, 0x70a888, 0xa0a868], variant);
  const skin = b.mat('skin', 'skin', { color: tone });
  const rag = b.mat('cloth', 'clothBrown', { color: 0x705a48 });
  const dark = b.mat('dark', 'clothBlack', { color: 0x050505, unlit: true });
  const eye = b.mat('eye', 'snow', { color: 0xfff060, unlit: true });
  const claw = b.mat('claw', 'bone', { color: 0xc8c0a0 });
  P.torso(b, skin, B, { waist: 0.13, belly: 0.12, chest: 0.19, shoulder: 0.2, depth: 0.7 });
  // knobbly spine ridge down the hunched back
  b.add('chest', skin, G.uv(P.vertebrae(B.neck + B.chest, 0.03, 7), 0.5, 1), { p: [0, -B.chest, 0.115] });
  P.panel(b, 'skirt', rag, -0.36, 0.03, 0.17, 0.14, 0.75, true, 0.12, { s: [1, 1, 0.8] });
  P.panel(b, 'robe', rag, -0.34, 0.03, 0.18, 0.15, 0.8, false, 0.12, { s: [1, 1, 0.8] });
  for (const side of SIDES) {
    const s = side > 0 ? 'R' : 'L';
    P.arm(b, side, skin, B, 0.046);
    P.hand(b, side, skin, 1.3);
    for (let i = 0; i < 4; i++) b.add('hand' + s, claw, G.uv(G.cone(0.011, 0.09, 4), 0.2, 0.4), { r: [PI + 0.2, 0, side * 0.3], p: [-side * 0.02, -0.15, (i - 1.5) * 0.024] });
    b.add('thigh' + s, skin, G.uv(G.tube(0.075, 0.055, B.thigh + 0.02, 6), 1, 0.5), { p: [0, 0.02, 0] });
    b.add('shin' + s, skin, G.uv(G.tube(0.052, 0.036, B.shin, 6), 1, 0.5));
    b.add('foot' + s, skin, G.uv(G.tbox(0.06, 0.1, 0.09, 0.24, B.foot), 0.3, 0.3), { p: [0, -B.foot / 2, -0.06] });
  }
  P.head(b, skin, { eyes: null, brow: skin, nose: 0.5, k: 1.05 });
  for (const x of [1, -1]) {
    b.add('head', dark, G.disc(0.022, 6), { p: [x * 0.036, 0.118, -0.098] });
    b.add('head', eye, G.uvPoint(G.ball(0.011, 6, 4)), { p: [x * 0.036, 0.118, -0.096] });
    // bat ears
    b.add('head', skin, G.uv(G.cone(0.03, 0.12, 4), 0.3, 0.4), { s: [0.4, 1, 1], r: [0, 0, -x * 0.9], p: [x * 0.095, 0.14, 0.01] });
  }
  b.add('jaw', skin, G.uv(G.tbox(0.09, 0.07, 0.06, 0.05, 0.035), 0.3, 0.2), { p: [0, -0.035, -0.04] });
  for (let i = -2; i <= 2; i++) b.add('jaw', claw, G.uv(G.cone(0.007, 0.03, 3), 0.1, 0.2), { p: [i * 0.015, -0.02, -0.075] });
  return finishHumanoid(b, 'ghoul', B, { stance: 'claws', death: 'fall', hunch: 1, jitter: 0.8, stride: 1.1, armSwing: 0.6 }, { height: 1.55, radius: 0.42 });
}

// ───────────────────────────── dark knight ─────────────────────────────

export function buildDarkKnight(variant: number): Blueprint {
  const b = new Builder();
  const B = HUMAN;
  P.humanJoints(b, B);
  const m: P.PlateMats = {
    plate: b.mat('plate', 'metalDark', { color: 0xb0b4d0 }),
    under: b.mat('under', 'clothBlack', { color: 0x30303c }),
    trim: b.mat('trim', 'metalDark', { color: 0x8088b0 }),
  };
  const belt = b.mat('belt', 'woodDark', { color: 0x504038 });
  const dark = b.mat('dark', 'clothBlack', { color: 0x020203, unlit: true });
  const eye = b.mat('eye', 'snow', { color: pick([0xff3020, 0x9040ff, 0x40b0ff], variant), unlit: true });
  const cloth = b.mat('cloth', 'clothBlack', { color: 0x5a5468 });
  P.cuirass(b, m, belt, B, 1.06);
  P.darkHelm(b, m, dark, { eye, horns: [[0.1, 0.17, 0], [0.19, 0.2, 0.01], [0.24, 0.3, -0.02], [0.22, 0.42, -0.05]], hornR: 0.03 });
  for (const side of SIDES) {
    P.pauldron(b, side, m, { size: 1.15, spikes: 1, spikeLen: 0.18 });
    P.plateArm(b, side, m, B, { spike: true });
    P.gauntlet(b, side, m.plate, 1.05);
    P.plateLeg(b, side, m, B, { kneeSpike: true });
  }
  P.cape(b, cloth, 1.15, 0.27, 0.16);
  addPieces(b, 'slotHandR', greatsword(LOOK_BLACK, { len: 1.35 }));
  const scale = 1.08;
  return finishHumanoid(b, 'darkKnight', B, { stance: 'twoHand', death: 'fall', weight: 1.15 }, { height: 2.0 * scale, radius: 0.46, scale });
}

// ───────────────────────────── the Skeleton King ─────────────────────────────

export function buildSkeletonKing(_variant: number): Blueprint {
  const b = new Builder();
  const B = HUMAN;
  P.humanJoints(b, B);
  const bone = b.mat('bone', 'bone', { color: 0xe8f0d0, emissive: 0x304a30, emissiveIntensity: 0.35 });
  const dark = b.mat('dark', 'clothBlack', { color: 0x020203, unlit: true });
  const iron = b.mat('iron', 'metalDark', { color: 0x8890a8 });
  const shroud = b.mat('cloth', 'clothBlack', { color: 0x4a4658 });
  const eye = b.mat('eye', 'snow', { color: 0xb8ffd0, unlit: true });
  P.skull(b, bone, dark, { k: 1.08, eye });
  P.spikeCrown(b, iron, 0.098, 0.2, 1.5);
  P.ribcage(b, bone, B, 1.05);
  P.pelvis(b, bone);
  for (const side of SIDES) {
    P.boneArm(b, side, bone, B, 1.1);
    P.boneLeg(b, side, bone, B, 1.1);
  }
  // the black shroud: over the shoulders, open down the breast, pooling behind
  P.torso(b, shroud, B, { waist: 0.2, chest: 0.22, shoulder: 0.235, depth: 0.84, open: 1.7 });
  P.hood(b, shroud, B, { r: 0.155, gap: 2.3, peak: 0.1, mantle: 0.27 });
  P.cape(b, shroud, 1.45, 0.34, 0.2);
  P.panel(b, 'robe', shroud, -0.9, 0.05, 0.36, 0.2, 1.25, false, 0.18, { s: [1, 1, 0.9] });
  addPieces(b, 'slotHandR', greatsword(LOOK_BLACK, { len: 1.5, width: 0.12 }));
  const scale = 1.42;
  return finishHumanoid(b, 'skeletonKing', B, { stance: 'twoHand', death: 'collapse', weight: 1.3, jitter: 0.15 }, { height: 1.86 * scale, radius: 0.62, scale, shadow: 1.1 });
}

// ───────────────────────────── the Dark Lord ─────────────────────────────

export function buildDarkLord(_variant: number): Blueprint {
  const b = new Builder();
  const B: Body = { ...HUMAN, shX: 0.225 };
  P.humanJoints(b, B);
  const m: P.PlateMats = {
    plate: b.mat('plate', 'metal', { color: 0x38448c }),
    under: b.mat('under', 'metalDark', { color: 0x5058a0 }),
    trim: b.mat('trim', 'metal', { color: 0x2a3070 }),
  };
  const belt = b.mat('belt', 'metalDark', { color: 0x7078b8 });
  const dark = b.mat('dark', 'clothBlack', { color: 0x010102, unlit: true });
  const eye = b.mat('eye', 'snow', { color: 0xff1808, unlit: true });
  P.cuirass(b, m, belt, B, 1.14);
  P.darkHelm(b, m, dark, { eye, tall: 1.12, horns: [[0.085, 0.2, 0.01], [0.12, 0.3, 0.02], [0.115, 0.42, 0.0], [0.09, 0.56, -0.04]], hornR: 0.032 });
  // jagged ridges across the breast and back
  for (const x of [1, -1]) {
    b.add('chest', m.trim, G.uv(G.cone(0.045, 0.2, 4), 0.3, 0.5), { s: [1, 1, 0.5], r: [-0.5, 0, -x * 0.5], p: [x * 0.1, 0.16, -0.13] });
    b.add('chest', m.trim, G.uv(G.cone(0.05, 0.3, 4), 0.3, 0.5), { s: [1, 1, 0.5], r: [0.7, 0, -x * 0.35], p: [x * 0.09, 0.2, 0.13] });
  }
  for (const side of SIDES) {
    P.pauldron(b, side, m, { size: 1.32, spikes: 3, spikeLen: 0.24 });
    P.plateArm(b, side, m, B, { spike: true, r: 1.12 });
    P.gauntlet(b, side, m.plate, 1.18, 0.13);
    P.plateLeg(b, side, m, B, { kneeSpike: true, talons: true, r: 1.12 });
  }
  addPieces(b, 'slotHandR', greatsword({ ...LOOK_BLACK, color: 0x8a78e0, emissive: 0x3a0a90, emissiveIntensity: 0.8 }, { len: 1.55, width: 0.13, jagged: true }));
  const scale = 1.62;
  return finishHumanoid(b, 'darkLord', B, { stance: 'twoHand', death: 'fall', weight: 1.35, sprawl: 1 }, { height: 2.0 * scale, radius: 0.72, scale, shadow: 1.3 });
}
