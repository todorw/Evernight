/**
 * Procedural tree / rock models in the chunky early-2000s style: tapered
 * tube trunks, jagged cone skirts, and alpha-tested foliage cards. Each model
 * is a handful of geometries (one per material) meant to be instanced.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MaterialOpts, TexName } from '../core/contracts';
import { hash2, lerp, mulberry32 } from '../core/rng';
import { Geo } from './geo';

export interface ModelPart {
  geo: THREE.BufferGeometry;
  tex: TexName;
  opts: MaterialOpts;
  /** Foliage parts take the leaf tint, wood parts the bark tint. */
  leaf: boolean;
}

export interface TreeModel {
  parts: ModelPart[];
  /** Trunk collision radius at scale 1. */
  collideR: number;
  /** Canopy shadow radius at scale 1. */
  shadowR: number;
  height: number;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const CARD: MaterialOpts = { alphaTest: 0.5 };
const CONE: MaterialOpts = { alphaTest: 0.5, doubleSide: true };

type Rng = () => number;

/** A wandering, tapering limb. Returns its path so children can sprout from it. */
function limb(g: Geo, rng: Rng, from: THREE.Vector3, dir: THREE.Vector3, len: number, r0: number, r1: number, segs: number, bend: number, sides: number, droop = 0, uRep = 1, vScale = 2): THREE.Vector3[] {
  const pts = [from.clone()];
  const radii = [r0];
  const d = dir.clone().normalize();
  const p = from.clone();
  for (let i = 1; i <= segs; i++) {
    d.x += (rng() - 0.5) * bend;
    d.y += (rng() - 0.5) * bend * 0.6 - droop;
    d.z += (rng() - 0.5) * bend;
    d.normalize();
    p.addScaledVector(d, len / segs);
    pts.push(p.clone());
    radii.push(lerp(r0, r1, i / segs));
  }
  g.tube(pts, radii, sides, { uRep, vScale });
  return pts;
}

function outward(rng: Rng, up: number): THREE.Vector3 {
  const a = rng() * Math.PI * 2;
  return V(Math.sin(a), up, Math.cos(a)).normalize();
}

/** Two or three crossed foliage cards centred on a point, shaded as if part of a sphere around `centre`. */
function leafClump(g: Geo, rng: Rng, at: THREE.Vector3, size: number, centre: THREE.Vector3, cards = 3): void {
  const n = at.clone().sub(centre);
  n.y += size * 0.6;
  n.normalize();
  const a0 = rng() * Math.PI;
  for (let i = 0; i < cards; i++) {
    const a = a0 + (i / cards) * Math.PI;
    const right = V(Math.cos(a), 0, Math.sin(a));
    const tilt = (rng() - 0.5) * 0.7;
    const up = V(-Math.sin(a) * tilt, 1, Math.cos(a) * tilt).normalize();
    const base = at.clone().addScaledVector(up, -size / 2);
    g.card(base, right, up, size, size, n);
  }
  // one flat-ish card so the clump reads from below too
  const right = V(Math.cos(a0), 0, Math.sin(a0));
  const fwd = V(-Math.sin(a0), 0.15, Math.cos(a0)).normalize();
  g.card(at.clone().addScaledVector(fwd, -size / 2), right, fwd, size, size, n);
}

// ───────────────────────────── pine ─────────────────────────────

export function makePine(seed: number): TreeModel {
  const rng = mulberry32(seed);
  const wood = new Geo();
  const leaf = new Geo();
  const lean = (rng() - 0.5) * 0.3;
  wood.tube([V(0, -0.8, 0), V(lean * 0.3, 3, 0), V(lean * 0.6, 7, 0.05), V(lean, 11, 0)], [0.36, 0.27, 0.15, 0.03], 5, { uRep: 2, vScale: 2.5 });
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1);
    const y0 = 1.8 + f * 6.6;
    const r = lerp(3.0, 0.8, f) * (0.88 + rng() * 0.24);
    const hgt = lerp(3.6, 2.5, f);
    leaf.raggedCone(lean * (y0 / 11), 0, y0, y0 + hgt, r, 7, 0.55 * (1 - f * 0.5), 3, rng() * 6.28);
  }
  return {
    parts: [
      { geo: wood.build(), tex: 'barkDark', opts: {}, leaf: false },
      { geo: leaf.build(), tex: 'foliagePine', opts: CONE, leaf: true },
    ],
    collideR: 0.45,
    shadowR: 3.0,
    height: 11.5,
  };
}

// ───────────────────────────── Emberwood autumn tree ─────────────────────────────

export function makeAutumnTree(seed: number, leafy: boolean): TreeModel {
  const rng = mulberry32(seed);
  const wood = new Geo();
  const leaf = new Geo();
  const height = leafy ? 15 + rng() * 2 : 18 + rng() * 3;
  const trunk = limb(wood, rng, V(0, -0.6, 0), V((rng() - 0.5) * 0.08, 1, (rng() - 0.5) * 0.08), height, 0.34, 0.06, 7, 0.07, 5, 0, 2, 3);
  const crown = trunk[trunk.length - 1].clone();
  crown.y -= height * 0.2;
  const branches = leafy ? 7 : 9;
  for (let b = 0; b < branches; b++) {
    const k = 3 + Math.floor(rng() * (trunk.length - 3));
    const from = trunk[k];
    const dir = outward(rng, leafy ? 0.9 : 1.5);
    const len = (leafy ? 3.2 : 2.6) + rng() * 3;
    const pts = limb(wood, rng, from, dir, len, 0.1, 0.012, 3, 0.35, 3, 0, 1, 2);
    // fine twigs
    for (let t = 0; t < 2; t++) {
      const tf = pts[1 + Math.floor(rng() * 2)];
      limb(wood, rng, tf, outward(rng, 1.2), 1.2 + rng() * 1.4, 0.03, 0.006, 2, 0.5, 3);
    }
    if (leafy || b % 3 === 0) {
      leafClump(leaf, rng, pts[pts.length - 1], 3.2 + rng() * 1.8, crown, 2);
      if (leafy) leafClump(leaf, rng, pts[2], 2.6 + rng() * 1.4, crown, 2);
    }
  }
  leafClump(leaf, rng, trunk[trunk.length - 1], leafy ? 4.2 : 2.6, crown, 2);
  return {
    parts: [
      { geo: wood.build(), tex: 'barkDark', opts: {}, leaf: false },
      { geo: leaf.build(), tex: 'foliageAutumn', opts: CARD, leaf: true },
    ],
    collideR: 0.4,
    shadowR: leafy ? 3.4 : 2.0,
    height,
  };
}

// ───────────────────────────── gnarled dead tree ─────────────────────────────

function deadTreeGeo(seed: number, detail: number): Geo {
  const rng = mulberry32(seed);
  const wood = new Geo();
  const lean = outward(rng, 3.2);
  const trunk = limb(wood, rng, V(0, -0.7, 0), lean, 5.6, 0.48, 0.27, 5, 0.34, 6 + detail, 0, 2, 2.2);
  // root flare
  for (let i = 0; i < 4 + detail; i++) {
    limb(wood, rng, V(0, 0.5, 0), outward(rng, -0.25), 1.5 + rng() * 0.6, 0.2, 0.05, 2, 0.3, 4, 0.2, 1, 1.5);
  }
  const main = 5 + detail * 2;
  for (let b = 0; b < main; b++) {
    const k = 2 + Math.floor(rng() * (trunk.length - 2));
    const top = b < 2;
    const from = top ? trunk[trunk.length - 1] : trunk[k];
    const dir = outward(rng, top ? 1.1 : 0.45);
    const pts = limb(wood, rng, from, dir, 2.8 + rng() * 2.4, top ? 0.26 : 0.19, 0.035, 4, 0.75, 4 + (detail > 0 ? 1 : 0), -0.06, 1, 2);
    const subs = 2 + detail;
    for (let s = 0; s < subs; s++) {
      const sf = pts[1 + Math.floor(rng() * 3)];
      const sp = limb(wood, rng, sf, outward(rng, 0.5 + rng()), 1.3 + rng() * 1.3, 0.07, 0.012, 3, 0.8, 3);
      if (detail > 0) limb(wood, rng, sp[2], outward(rng, 0.2 + rng()), 0.8 + rng() * 0.8, 0.03, 0.006, 2, 0.8, 3);
    }
  }
  return wood;
}

export function makeDeadTree(seed: number): TreeModel {
  return {
    parts: [{ geo: deadTreeGeo(seed, 0).build(), tex: 'barkDark', opts: {}, leaf: false }],
    collideR: 0.5,
    shadowR: 1.6,
    height: 9,
  };
}

/** The enormous tree that claws at the moon beside the Gravemoor chapel (unit model, scale it up). */
export function makeHeroDeadTree(seed: number): THREE.BufferGeometry {
  return deadTreeGeo(seed, 2).build();
}

// ───────────────────────────── Witchwood colossus ─────────────────────────────

export function makeColossus(seed: number): TreeModel {
  const rng = mulberry32(seed);
  const wood = new Geo();
  const leaf = new Geo();
  const hang = new Geo();
  const bx = (rng() - 0.5) * 2.4;
  const bz = (rng() - 0.5) * 2.4;
  const pts = [
    V(0, -3, 0), V(0, 0.4, 0), V(bx * 0.1, 3, bz * 0.1), V(bx * 0.4, 7.5, bz * 0.4), V(bx, 13, bz),
    V(bx * 0.7, 19, bz * 0.5), V(bx * 0.2, 25, -bz * 0.3), V(-bx * 0.3, 30, -bz * 0.6),
  ];
  const radii = [5.6, 3.9, 2.9, 2.4, 2.15, 1.9, 1.65, 1.35];
  wood.tube(pts, radii, 10, { uRep: 4, vScale: 6, lobes: 4, lobeAmp: 0.17, lobeTwist: 0.55 });
  // buttress roots wading into the water
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.6;
    limb(wood, rng, V(Math.sin(a) * 1.6, 2.2, Math.cos(a) * 1.6), V(Math.sin(a), -0.28, Math.cos(a)), 6.5 + rng() * 2.5, 0.95, 0.28, 4, 0.3, 5, 0.1, 1, 3);
  }
  const top = pts[pts.length - 1];
  const crown = top.clone();
  crown.y += 2;
  const limbs = 4;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + rng() * 0.9;
    const from = i === 0 ? pts[5] : top;
    const lp = limb(wood, rng, from, V(Math.sin(a), 0.55 + rng() * 0.5, Math.cos(a)), 10 + rng() * 5, 1.05, 0.2, 5, 0.42, 6, 0.02, 2, 4);
    for (let s = 0; s < 2; s++) {
      const sp = limb(wood, rng, lp[2 + s], outward(rng, 0.3 + rng() * 0.6), 5 + rng() * 3, 0.36, 0.05, 4, 0.6, 4);
      leafClump(leaf, rng, sp[sp.length - 1], 6 + rng() * 2.5, crown, 2);
    }
    const tip = lp[lp.length - 1];
    leafClump(leaf, rng, tip, 8 + rng() * 3, crown, 3);
    // hanging curtains of moss
    for (let hgi = 0; hgi < 3; hgi++) {
      const hp = lp[2 + hgi];
      const ha = rng() * Math.PI;
      const len = 6 + rng() * 6;
      const right = V(Math.cos(ha), 0, Math.sin(ha));
      const n = V(-Math.sin(ha) * 0.4, 0.9, Math.cos(ha) * 0.4).normalize();
      hang.card(V(hp.x, hp.y - len, hp.z), right, UP, 3 + rng() * 2, len, n);
    }
  }
  leafClump(leaf, rng, crown, 9, crown.clone().setY(crown.y - 4), 3);
  return {
    parts: [
      { geo: wood.build(), tex: 'bark', opts: {}, leaf: false },
      { geo: leaf.build(), tex: 'foliageLeaf', opts: CARD, leaf: true },
      { geo: hang.build(), tex: 'foliageWillow', opts: CARD, leaf: true },
    ],
    collideR: 3.1,
    shadowR: 7,
    height: 38,
  };
}

// ───────────────────────────── willow ─────────────────────────────

export function makeWillow(seed: number): TreeModel {
  const rng = mulberry32(seed);
  const wood = new Geo();
  const leaf = new Geo();
  const trunk = limb(wood, rng, V(0, -0.5, 0), outward(rng, 4), 4.6, 0.5, 0.3, 4, 0.25, 6, 0, 2, 2.2);
  const top = trunk[trunk.length - 1];
  const crown = top.clone();
  crown.y += 1.5;
  const tips: THREE.Vector3[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng();
    const lp = limb(wood, rng, top, V(Math.sin(a), 0.8, Math.cos(a)), 3.4 + rng() * 1.4, 0.2, 0.04, 4, 0.3, 4, 0.12);
    tips.push(lp[lp.length - 1], lp[2]);
  }
  // drooping curtains
  const curtains = 14;
  for (let i = 0; i < curtains; i++) {
    const a = (i / curtains) * Math.PI * 2 + rng() * 0.3;
    const rad = 2.4 + rng() * 1.6;
    const topY = crown.y + 1.6 - (rad - 2.4) * 0.5 + rng() * 0.6;
    const len = topY - 0.6 - rng() * 1.2;
    const cx = top.x + Math.sin(a) * rad;
    const cz = top.z + Math.cos(a) * rad;
    const right = V(Math.cos(a), 0, -Math.sin(a));
    const n = V(Math.sin(a) * 0.6, 0.8, Math.cos(a) * 0.6).normalize();
    leaf.card(V(cx, topY - len, cz), right, UP, 2.6 + rng() * 0.8, len, n);
  }
  for (const t of tips) {
    const a = rng() * Math.PI;
    const right = V(Math.cos(a), 0, Math.sin(a));
    const len = 3 + rng() * 2;
    leaf.card(V(t.x, t.y - len + 0.6, t.z), right, UP, 2.4, len, V(0, 1, 0));
  }
  // cap
  {
    const right = V(1, 0, 0);
    const fwd = V(0, 0.2, 1).normalize();
    leaf.card(V(crown.x, crown.y + 1.4, crown.z - 2.6), right, fwd, 5.2, 5.2, V(0, 1, 0));
  }
  return {
    parts: [
      { geo: wood.build(), tex: 'bark', opts: {}, leaf: false },
      { geo: leaf.build(), tex: 'foliageWillow', opts: CARD, leaf: true },
    ],
    collideR: 0.6,
    shadowR: 3.8,
    height: 8,
  };
}

// ───────────────────────────── broadleaf ─────────────────────────────

export function makeBroadleaf(seed: number): TreeModel {
  const rng = mulberry32(seed);
  const wood = new Geo();
  const leaf = new Geo();
  const trunk = limb(wood, rng, V(0, -0.5, 0), outward(rng, 5), 4.4, 0.42, 0.26, 4, 0.22, 6, 0, 2, 2.2);
  const top = trunk[trunk.length - 1];
  const crown = top.clone();
  crown.y += 2.2;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng();
    const lp = limb(wood, rng, top, V(Math.sin(a), 0.7 + rng() * 0.6, Math.cos(a)), 3 + rng() * 1.6, 0.2, 0.03, 4, 0.5, 4);
    leafClump(leaf, rng, lp[lp.length - 1], 3.6 + rng() * 1.4, crown, 3);
    if (i % 2 === 0) leafClump(leaf, rng, lp[2], 3 + rng(), crown, 2);
  }
  leafClump(leaf, rng, crown.clone().setY(crown.y + 1.2), 4.6, crown, 3);
  return {
    parts: [
      { geo: wood.build(), tex: 'bark', opts: {}, leaf: false },
      { geo: leaf.build(), tex: 'foliageLeaf', opts: CARD, leaf: true },
    ],
    collideR: 0.55,
    shadowR: 4.2,
    height: 9.5,
  };
}

// ───────────────────────────── rocks ─────────────────────────────

/** Lumpy boulder, radius ≈ 1, sunk a little so it can sit on slopes. */
export function makeRock(seed: number): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 1);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const k = 0.72 + 0.56 * hash2(Math.round(x * 97 + z * 31), Math.round(y * 89 - z * 53), seed);
    x *= k;
    y *= k * 0.82;
    z *= k;
    if (y < -0.45) y = -0.45 + (y + 0.45) * 0.3;
    pos.setXYZ(i, x, y, z);
    uv[i * 2] = Math.atan2(x, z) / (Math.PI * 2) * 3 + 0.5;
    uv[i * 2 + 1] = y * 0.75 + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/** Jagged crystal shard for the Obsidian Spires, ≈ 5 m tall at scale 1. */
export function makeShard(seed: number): THREE.BufferGeometry {
  const rng = mulberry32(seed);
  const g = new Geo();
  const lean = outward(rng, 6);
  const p0 = V(0, -0.8, 0);
  const p1 = p0.clone().addScaledVector(lean, 2.4);
  const p2 = p1.clone().addScaledVector(lean, 2.2);
  const p3 = p2.clone().addScaledVector(lean, 1.6);
  g.tube([p0, p1, p2, p3], [0.85, 0.7, 0.36, 0.0], 5, { uRep: 2, vScale: 3, lobes: 5, lobeAmp: 0.18, lobeTwist: 1.1 });
  // a smaller sibling
  const s0 = V(0.5, -0.6, 0.3);
  const sl = outward(rng, 2.2);
  g.tube([s0, s0.clone().addScaledVector(sl, 1.4), s0.clone().addScaledVector(sl, 2.6)], [0.45, 0.3, 0.0], 4, { uRep: 1, vScale: 3 });
  return g.build();
}

/** Crossed grass-blade cards, ≈ 1 m wide × 0.8 m tall. Normals point up so it is lit like the ground. */
export function makeGrassTuft(): THREE.BufferGeometry {
  const g = new Geo();
  const n = V(0, 1, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI + 0.3;
    const right = V(Math.cos(a), 0, Math.sin(a));
    const up = V(-Math.sin(a) * 0.18, 1, Math.cos(a) * 0.18).normalize();
    g.card(V(0, -0.06, 0), right, up, 1.0, 0.82, n);
  }
  return g.build();
}
