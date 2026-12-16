/**
 * The living: knight (the player), wizards, villagers, monks, the maiden,
 * gnomes and the merchant.
 */
import type { ActorKind } from '../core/contracts';
import { humanoidClips, humanoidLayer, type HumanoidAnimCfg } from './clips';
import * as G from './geo';
import * as P from './parts';
import { HUMAN, type Body, type Side } from './parts';
import { Builder, type Blueprint } from './rig';

const SIDES: Side[] = [1, -1];
const PI = Math.PI;

export interface HumanoidMeta {
  height: number;
  radius: number;
  scale?: number;
  shadow?: number;
}

/** Compiles the shared humanoid clip set for this body and finishes the blueprint. */
export function finishHumanoid(b: Builder, kind: ActorKind, B: Body, cfg: Omit<HumanoidAnimCfg, 'hipY' | 'seatY'> & { seatY?: number }, meta: HumanoidMeta, tweak?: (clips: ReturnType<typeof humanoidClips>) => void): Blueprint {
  const full: HumanoidAnimCfg = { hipY: B.hipY, seatY: B.shin + B.foot + 0.05, ...cfg };
  const clips = humanoidClips(full);
  if (tweak) tweak(clips);
  return b.finish({ kind, height: meta.height, radius: meta.radius, scale: meta.scale, shadow: meta.shadow, clips, layer: humanoidLayer(full) });
}

// ───────────────────────────── knight ─────────────────────────────

export function buildKnight(variant: number): Blueprint {
  const b = new Builder();
  const B = HUMAN;
  P.humanJoints(b, B);
  const clothLook = [
    { tex: 'clothBlue', color: 0x7078e0 },
    { tex: 'clothRed', color: 0xd05048 },
    { tex: 'clothGreen', color: 0x70b068 },
  ] as const;
  const cl = clothLook[((variant % clothLook.length) + clothLook.length) % clothLook.length];
  const m: P.PlateMats = {
    plate: b.mat('plate', 'metal', { color: 0xc6cee6 }),
    under: b.mat('under', 'metalDark', { color: 0x8890a8 }),
    trim: b.mat('trim', 'gold', { color: 0xd8b468 }),
  };
  const cloth = b.mat('cloth', cl.tex, { color: cl.color });
  const belt = b.mat('belt', 'woodDark', { color: 0xb08050 });
  const dark = b.mat('dark', 'clothBlack', { color: 0x040406, unlit: true });

  P.cuirass(b, m, belt, B);
  P.knightHelm(b, m, dark);
  for (const side of SIDES) {
    P.pauldron(b, side, m, { guard: true, size: 1.06 });
    P.plateArm(b, side, m, B);
    P.gauntlet(b, side, m.plate);
    P.plateLeg(b, side, m, B, { cloth });
  }
  // Cloth tasset: front flap swings with the stride, back flap with the hips.
  P.panel(b, 'skirt', cloth, -B.thigh * 0.95, 0.03, 0.215, 0.2, 0.62, true, 0, { s: [1, 1, 0.82] });
  P.panel(b, 'robe', cloth, -B.thigh * 0.98, 0.04, 0.23, 0.2, 0.9, false, 0, { s: [1, 1, 0.82] });
  // Belt tongue hanging at the left hip.
  b.add('hips', belt, G.uv(G.box(0.012, 0.22, 0.035), 0.1, 0.5), { p: [-0.155, -0.07, -0.075], r: [0.1, 0, -0.08] });

  return finishHumanoid(b, 'knight', B, { stance: 'weapon', death: 'fall' }, { height: 1.86, radius: 0.4 });
}

// ───────────────────────────── wizard ─────────────────────────────

export function buildWizard(variant: number): Blueprint {
  const b = new Builder();
  const B = HUMAN;
  P.humanJoints(b, B, { hat: P.WIZARD_HAT });
  const looks = [
    { tex: 'clothPurple', color: 0xffffff, band: 0xd0b060, beard: 0xdcdcf0 },
    { tex: 'clothBrown', color: 0xc8b0a0, band: 0x7a6a5a, beard: 0xb8b0b8 },
    { tex: 'clothBlue', color: 0xffffff, band: 0xc8d0e8, beard: 0xe8e8f0 },
    { tex: 'clothRed', color: 0xf0e0e0, band: 0xd0a040, beard: 0xd0c8c0 },
  ] as const;
  const L = looks[((variant % looks.length) + looks.length) % looks.length];
  const cloth = b.mat('cloth', L.tex, { color: L.color });
  const band = b.mat('band', 'gold', { color: L.band });
  const skin = b.mat('skin', 'skin', { color: 0xc0b0c0 });
  const beardM = b.mat('beard', 'hair', { color: L.beard });
  const dark = b.mat('dark', 'clothBlack', { color: 0x101014 });

  P.robe(b, cloth, B, { bottomR: 0.44, topR: 0.175, flare: 1.15 });
  P.torso(b, cloth, B, { waist: 0.168, chest: 0.19, shoulder: 0.2, depth: 0.74 });
  // Soft collar.
  b.add('chest', cloth, G.uv(G.lathe([[0.16, B.shY + 0.0], [0.12, B.shY + 0.07], [0.085, B.neck + 0.05]], 9), 2, 0.3), { s: [1, 1, 0.8] });
  for (const side of SIDES) {
    P.sleeve(b, side, cloth, B, { r: 0.076, cuff: 0.128, shoulder: 0.1 });
    P.hand(b, side, skin, 1.08);
  }
  P.head(b, skin, { eyes: dark, brow: beardM, nose: 1.35 });
  P.beard(b, beardM, 0.44, 0.09);
  P.hair(b, beardM, 'long', 1, 0.3);
  P.wizardHat(b, cloth, band);

  return finishHumanoid(b, 'wizard', B, { stance: 'clasp', death: 'fall', caster: true, stride: 0.6 }, { height: 1.95, radius: 0.45, scale: 1.04 });
}

// ───────────────────────────── villager ─────────────────────────────

export function buildVillager(variant: number): Blueprint {
  const b = new Builder();
  const v = ((variant % 4) + 4) % 4;
  const woman = v === 1 || v === 3;
  const B: Body = woman ? { ...HUMAN, shX: 0.175, hipY: 0.94 } : HUMAN;
  P.humanJoints(b, B);
  const skinTones = [0xe0b090, 0xd8a888, 0xc89878, 0xe8b898];
  const skin = b.mat('skin', 'skin', { color: skinTones[v] });
  const dark = b.mat('dark', 'clothBlack', { color: 0x101014 });
  const hairM = b.mat('hair', 'hair', { color: [0x6a4a30, 0x4a3020, 0x2a2420, 0xb07840][v] });
  const boots = b.mat('boots', 'woodDark', { color: 0x8a6848 });

  if (v === 0) {
    // Farmhand: belted brown tunic over trousers.
    const tunic = b.mat('cloth', 'clothBrown', { color: 0xd8b888 });
    const trousers = b.mat('legs', 'clothGreen', { color: 0x687860 });
    P.torso(b, tunic, B, { waist: 0.16, chest: 0.185 });
    P.robe(b, tunic, B, { floor: B.hipY - 0.36, topR: 0.165, bottomR: 0.24, flare: 1, segs: 10 });
    b.add('hips', boots, G.uv(G.lathe([[0.172, 0.03], [0.176, 0.055], [0.172, 0.08]], 9), 3, 0.2), { s: [1, 1, 0.84] });
    for (const side of SIDES) {
      P.sleeve(b, side, tunic, B, { r: 0.058, cuff: 0.064, len: 0.55 });
      P.arm(b, side, skin, B, 0.04);
      P.hand(b, side, skin);
      P.leg(b, side, trousers, boots, B);
    }
    P.head(b, skin, { eyes: dark, brow: hairM });
    P.hair(b, hairM, 'short');
  } else if (v === 2) {
    // Tall man in a long dark-red tunic.
    const tunic = b.mat('cloth', 'clothRed', { color: 0xa85848 });
    P.torso(b, tunic, B, { waist: 0.155, chest: 0.19, shoulder: 0.2 });
    P.robe(b, tunic, B, { topR: 0.16, bottomR: 0.3, flare: 1.1, floor: 0.06 });
    for (const side of SIDES) {
      P.sleeve(b, side, tunic, B, { r: 0.06, cuff: 0.066, len: 0.25 });
      P.arm(b, side, skin, B, 0.043);
      P.hand(b, side, skin);
      P.boot(b, side, boots, B, 0.07);
    }
    P.head(b, skin, { eyes: dark, brow: hairM });
    P.hair(b, hairM, 'short');
  } else {
    // Women: long dress, v3 adds an apron and headscarf.
    const dress = b.mat('cloth', v === 1 ? 'clothOrange' : 'clothGreen', { color: v === 1 ? 0xf0a868 : 0x88b078 });
    P.torso(b, dress, B, { waist: 0.125, chest: 0.165, shoulder: 0.17, depth: 0.72 });
    P.robe(b, dress, B, { topR: 0.135, bottomR: 0.4, flare: 1.4 });
    b.add('hips', boots, G.uv(G.lathe([[0.142, 0.05], [0.146, 0.07], [0.142, 0.09]], 9), 3, 0.2), { s: [1, 1, 0.84] });
    for (const side of SIDES) {
      P.sleeve(b, side, dress, B, { r: 0.05, cuff: 0.058, len: v === 1 ? 0.3 : 1, puff: v === 1 ? 0.07 : 0 });
      if (v === 1) P.arm(b, side, skin, B, 0.036);
      P.hand(b, side, skin, 0.9);
    }
    P.head(b, skin, { eyes: dark, brow: hairM, soft: true, k: 0.96 });
    if (v === 3) {
      const linen = b.mat('linen', 'plaster', { color: 0xd8d0b8 });
      P.panel(b, 'robe', linen, -B.hipY + 0.2, 0.08, 0.33, 0.145, 0.7, true, 0, { s: [1, 1, 0.86] });
      P.hood(b, linen, B, { r: 0.123, gap: 2.0, peak: 0.02, mantle: 0 });
      P.hair(b, hairM, 'short', 0.96);
    } else {
      P.hair(b, hairM, 'bun', 0.96);
    }
  }
  return finishHumanoid(b, 'villager', B, { stance: 'side', death: 'fall', stride: woman ? 0.7 : 1 }, { height: woman ? 1.72 : 1.8, radius: 0.38, scale: woman ? 0.95 : 1 });
}

// ───────────────────────────── monk ─────────────────────────────

export function buildMonk(variant: number): Blueprint {
  const b = new Builder();
  const B = HUMAN;
  P.humanJoints(b, B);
  const green = ((variant % 2) + 2) % 2 === 1;
  const cloth = b.mat('cloth', green ? 'clothGreen' : 'clothBlack', { color: green ? 0x78b880 : 0x565468 });
  const cowl = b.mat('cowl', 'clothBlack', { color: 0x4a4858 });
  const skin = b.mat('skin', 'skin', { color: green ? 0xd8b098 : 0xe0b898 });
  const hairM = b.mat('hair', 'hair', { color: 0x2a2424 });
  const dark = b.mat('dark', 'clothBlack', { color: 0x101014 });
  const rope = b.mat('rope', 'thatch', { color: 0xc8b080 });

  P.robe(b, cloth, B, { bottomR: 0.4, topR: 0.185, flare: 1.05, floor: 0.05 });
  P.torso(b, cloth, B, { waist: 0.18, chest: 0.2, shoulder: 0.205, depth: 0.76 });
  b.add('hips', rope, G.uv(G.ring(0.188, 0.014, 10, 4), 4, 0.3), { p: [0, 0.07, 0], s: [1, 1, 0.84] });
  b.add('hips', rope, G.uv(G.tube(0.012, 0.016, 0.3, 4), 0.3, 1), { p: [0.07, 0.07, -0.16] });
  for (const side of SIDES) {
    // Deep bell sleeves.
    P.sleeve(b, side, cloth, B, { r: 0.08, cuff: 0.165, shoulder: 0.105 });
    P.hand(b, side, skin, 1.05);
    P.boot(b, side, cowl, B, 0.068);
  }
  P.head(b, skin, { eyes: dark, brow: hairM });
  if (green) {
    P.hood(b, cowl, B, { r: 0.123, gap: 1.95, peak: 0.04, mantle: 0.215 });
  } else {
    P.hair(b, hairM, 'short');
    b.add('chest', cloth, G.uv(G.lathe([[0.15, B.shY + 0.01], [0.11, B.shY + 0.07], [0.08, B.neck + 0.05]], 9), 2, 0.3), { s: [1, 1, 0.8] });
  }
  return finishHumanoid(b, 'monk', B, { stance: green ? 'side' : 'clasp', death: 'fall', stride: 0.65, caster: true }, { height: 1.84, radius: 0.42 });
}

// ───────────────────────────── maiden ─────────────────────────────

export function buildMaiden(variant: number): Blueprint {
  const b = new Builder();
  const B: Body = { ...HUMAN, shX: 0.17, hipY: 0.95 };
  P.humanJoints(b, B);
  const v = ((variant % 3) + 3) % 3;
  const gown = b.mat('cloth', v === 1 ? 'clothBlue' : v === 2 ? 'clothGreen' : 'clothRed', { color: v === 0 ? 0xff5a48 : 0xffffff });
  const trim = b.mat('trim', v === 1 ? 'clothBlue' : v === 2 ? 'clothGreen' : 'clothRed', { color: 0x70303a });
  const sash = b.mat('sash', 'clothGreen', { color: 0x4a7a50 });
  const skin = b.mat('skin', 'skin', { color: 0xf0c8a8 });
  const hairM = b.mat('hair', 'hair', { color: 0xf4dc5c });
  const gold = b.mat('gold', 'gold', { color: 0xf0c860 });
  const dark = b.mat('dark', 'clothBlack', { color: 0x181418 });

  P.robe(b, gown, B, { topR: 0.125, bottomR: 0.46, flare: 1.55, segs: 14 });
  // Patterned hem and a second band above it.
  const y0 = -B.hipY + 0.015;
  b.add('robe', trim, G.uv(G.lathe([[0.468, y0], [0.455, y0 + 0.07], [0.43, y0 + 0.14]], 14), 6, 0.3), { s: [1, 1, 0.84] });
  b.add('robe', trim, G.uv(G.lathe([[0.372, y0 + 0.3], [0.36, y0 + 0.335]], 14), 6, 0.15), { s: [1, 1, 0.84] });
  P.torso(b, gown, B, { waist: 0.115, chest: 0.158, shoulder: 0.165, depth: 0.72 });
  b.add('hips', sash, G.uv(G.lathe([[0.136, 0.03], [0.128, 0.1]], 10), 3, 0.2), { s: [1, 1, 0.84] });
  P.panel(b, 'robe', sash, -0.34, 0.05, 0.25, 0.14, 0.42, false, 0, { s: [1, 1, 0.86] });
  for (const side of SIDES) {
    P.sleeve(b, side, gown, B, { r: 0.048, cuff: 0.066, puff: 0.072, shoulder: 0.066 });
    b.add('fore' + (side > 0 ? 'R' : 'L'), trim, G.uv(G.tube(0.068, 0.07, 0.035, 8), 2, 0.1), { p: [0, -B.fore + 0.04, 0] });
    P.hand(b, side, skin, 0.86);
  }
  P.head(b, skin, { eyes: dark, brow: hairM, soft: true, k: 0.95, nose: 0.8 });
  P.hair(b, hairM, 'long', 0.95, 0.66);
  // Circlet.
  b.add('head', gold, G.uv(G.ring(0.097, 0.006, 12, 4), 3, 0.2), { p: [0, 0.145, 0.006], r: [0.18, 0, 0], s: [1, 1, 1.12] });

  return finishHumanoid(b, 'maiden', B, { stance: 'side', death: 'fall', stride: 0.6, caster: true }, { height: 1.72, radius: 0.4, scale: 0.95 });
}

// ───────────────────────────── gnome ─────────────────────────────

const GNOME: Body = {
  hipY: 0.36, spine: 0.07, chest: 0.11, neck: 0.15, head: 0.05,
  shX: 0.135, shY: 0.1, upper: 0.15, fore: 0.14,
  hipX: 0.075, thigh: 0.15, shin: 0.14, foot: 0.05,
};

export function buildGnome(variant: number): Blueprint {
  const b = new Builder();
  const B = GNOME;
  P.humanJoints(b, B, { hat: { pos: [0, 0.135, 0.005], rot: [-0.14, 0, 0.04], tipPos: [0, 0.26, 0], tipRot: [-0.3, 0, 0.25] } });
  const v = ((variant % 3) + 3) % 3;
  const hatLook = [
    { tex: 'clothGreen', color: 0x80c868 },
    { tex: 'clothOrange', color: 0xf0a050 },
    { tex: 'clothRed', color: 0xe86050 },
  ] as const;
  const coatLook = [
    { tex: 'clothBrown', color: 0xd09860 },
    { tex: 'clothOrange', color: 0xd08848 },
    { tex: 'clothBlue', color: 0x8898c8 },
  ] as const;
  const hat = b.mat('hat', hatLook[v].tex, { color: hatLook[v].color });
  const coat = b.mat('cloth', coatLook[v].tex, { color: coatLook[v].color });
  const skin = b.mat('skin', 'skin', { color: 0xe0a888 });
  const beardM = b.mat('beard', 'hair', { color: 0xf0f0e8 });
  const boots = b.mat('boots', 'clothRed', { color: 0xe04838 });
  const pack = b.mat('pack', 'clothBlue', { color: 0x6078d8 });
  const strap = b.mat('strap', 'woodDark', { color: 0x9a7850 });
  const trousers = b.mat('legs', 'clothGreen', { color: 0x607050 });

  // Stout coat: barrel torso flaring into a skirt at the knees.
  const prof: [number, number][] = [[0.13, -B.chest - B.spine - 0.03], [0.15, -B.chest], [0.158, 0.0], [0.15, B.shY - 0.02], [0.1, B.shY + 0.04], [0.06, B.neck - 0.02]];
  b.add('chest', coat, G.uv(G.lathe(prof, 9), 2, 0.8), { s: [1, 1, 0.82] });
  P.robe(b, coat, B, { floor: B.hipY - 0.17, top: 0.05, topR: 0.14, bottomR: 0.2, flare: 0.9, segs: 9 });
  b.add('hips', strap, G.uv(G.lathe([[0.15, 0.04], [0.154, 0.06], [0.15, 0.08]], 9), 3, 0.2), { s: [1, 1, 0.84] });
  for (const side of SIDES) {
    P.sleeve(b, side, coat, B, { r: 0.046, cuff: 0.058, shoulder: 0.06 });
    P.hand(b, side, skin, 0.82);
    const s = side > 0 ? 'R' : 'L';
    b.add('thigh' + s, trousers, G.uv(G.tube(0.062, 0.052, B.thigh + 0.02, 6), 1, 0.4), { p: [0, 0.02, 0] });
    b.add('shin' + s, boots, G.uv(G.tube(0.056, 0.05, B.shin, 6), 1, 0.4));
    b.add('shin' + s, boots, G.uv(G.lathe([[0.062, -0.03], [0.066, 0.005]], 6), 1, 0.1));
    P.boot(b, side, boots, B, 0.052, 0.11);
  }
  // Big head, bulbous nose, the hat pulled down over the eyes.
  P.head(b, skin, { k: 1.22, eyes: null, nose: 1.9, neck: false });
  P.beard(b, beardM, 0.26, 0.13, 1.22);
  b.add('head', beardM, G.uv(G.twoSided(G.shell(1, 9, 3, 2.4, PI * 0.42, PI * 0.3)), 1.5, 0.4), { s: [0.125, 0.15, 0.135], p: [0, 0.12, 0.01] });
  P.coneHat(b, hat, 0.168, 0.5, 0.52);
  // Backpack with a bedroll.
  b.add('chest', pack, G.uv(G.tbox(0.17, 0.1, 0.2, 0.13, 0.2), 0.8, 0.8), { p: [0, 0.03, 0.17] });
  b.add('chest', coat, G.uv(G.cyl(0.045, 0.045, 0.24, 7), 1, 0.5), { r: [0, 0, PI / 2], p: [0.12, 0.155, 0.17] });
  for (const x of [1, -1]) b.add('chest', strap, G.uv(G.box(0.022, 0.2, 0.012), 0.1, 0.5), { p: [x * 0.085, 0.04, -0.128], r: [0.12, 0, 0] });

  return finishHumanoid(b, 'gnome', B, { stance: 'side', death: 'fall', stride: 1.15, armSwing: 1.3 }, { height: 1.0, radius: 0.3 });
}

// ───────────────────────────── merchant ─────────────────────────────

export function buildMerchant(variant: number): Blueprint {
  const b = new Builder();
  const B = HUMAN;
  P.humanJoints(b, B);
  const v = ((variant % 2) + 2) % 2;
  const coat = b.mat('cloth', v === 0 ? 'clothPurple' : 'clothGreen', { color: v === 0 ? 0xd8b8e8 : 0x90c088 });
  const shirt = b.mat('shirt', 'clothOrange', { color: 0xe8b060 });
  const gold = b.mat('gold', 'gold', { color: 0xf0c860 });
  const skin = b.mat('skin', 'skin', { color: 0xd8a078 });
  const hairM = b.mat('hair', 'hair', { color: 0x30201c });
  const boots = b.mat('boots', 'woodDark', { color: 0x8a6040 });
  const trousers = b.mat('legs', 'clothBrown', { color: 0x9a8068 });
  const dark = b.mat('dark', 'clothBlack', { color: 0x101014 });

  // Portly torso with an open coat over a bright shirt.
  P.torso(b, shirt, B, { waist: 0.2, belly: 0.225, chest: 0.2, shoulder: 0.2, depth: 0.86 });
  P.torso(b, coat, B, { waist: 0.215, belly: 0.24, chest: 0.212, shoulder: 0.208, depth: 0.88, open: 0.75, low: -(B.chest + B.spine) - 0.02 });
  // Coat skirts to the knee, split at the front, with a gilded hem.
  const skirtProf: [number, number][] = [[0.3, -0.5], [0.27, -0.25], [0.218, 0.03]];
  b.add('robe', coat, G.uv(G.twoSided(G.latheOpenFront(skirtProf, 10, 0.7)), 2, 0.8), { s: [1, 1, 0.88] });
  b.add('robe', gold, G.uv(G.twoSided(G.latheOpenFront([[0.306, -0.505], [0.3, -0.46]], 10, 0.7)), 5, 0.1), { s: [1, 1, 0.88] });
  b.add('hips', boots, G.uv(G.lathe([[0.226, 0.02], [0.232, 0.05], [0.226, 0.08]], 10), 3, 0.2), { s: [1, 1, 0.88] });
  b.add('hips', gold, G.uv(G.box(0.07, 0.065, 0.02), 0.2, 0.2), { p: [0, 0.05, -0.2] });
  // Coin purse and a chain of office.
  b.add('hips', boots, G.uv(G.ball(1, 6, 4), 0.4, 0.4), { s: [0.05, 0.06, 0.04], p: [0.17, -0.04, -0.13] });
  b.add('chest', gold, G.uv(G.ring(0.15, 0.009, 12, 4), 4, 0.2), { p: [0, 0.14, -0.045], r: [-0.95, 0, 0], s: [1, 1, 0.9] });
  b.add('chest', gold, G.uv(G.cyl(0.03, 0.03, 0.012, 7), 0.2, 0.1), { p: [0, 0.03, -0.185], r: [PI / 2, 0, 0] });
  for (const side of SIDES) {
    P.sleeve(b, side, coat, B, { r: 0.07, cuff: 0.09, shoulder: 0.095 });
    b.add('fore' + (side > 0 ? 'R' : 'L'), gold, G.uv(G.tube(0.092, 0.094, 0.03, 8), 2, 0.1), { p: [0, -B.fore + 0.035, 0] });
    P.hand(b, side, skin, 1.05);
    P.leg(b, side, trousers, boots, B, 0.082);
  }
  P.head(b, skin, { eyes: dark, brow: hairM, nose: 1.25, k: 1.03 });
  // Drooping moustache and a short beard.
  for (const x of [1, -1]) b.add('head', hairM, G.uv(G.ball(1, 5, 3), 0.3, 0.2), { s: [0.05, 0.016, 0.02], p: [x * 0.035, 0.07, -0.1], r: [0, 0, -x * 0.6] });
  b.add('head', hairM, G.uv(G.ball(1, 6, 4), 0.4, 0.3), { s: [0.06, 0.04, 0.05], p: [0, 0.0, -0.05] });
  // Turban with a jewel.
  b.add('head', shirt, G.uv(G.ball(1, 10, 6), 2, 0.8), { s: [0.135, 0.085, 0.14], p: [0, 0.185, 0.008] });
  b.add('head', shirt, G.uv(G.ring(0.115, 0.03, 10, 5), 3, 0.4), { p: [0, 0.15, 0.008], r: [0.15, 0, 0.12] });
  b.add('head', gold, G.uv(G.ball(0.022, 6, 4), 0.2, 0.2), { p: [0, 0.19, -0.13] });
  b.add('head', coat, G.uv(G.cone(0.02, 0.16, 4), 0.2, 0.5), { p: [0, 0.2, -0.125], r: [0.25, 0, 0.1], s: [1.4, 1, 0.4] });

  return finishHumanoid(b, 'merchant', B, { stance: 'side', death: 'fall', stride: 0.85 }, { height: 1.82, radius: 0.48 });
}
