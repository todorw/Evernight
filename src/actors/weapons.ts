/**
 * Procedural weapons and shields.
 *
 * All pieces are modelled in hand-slot space: grip at the origin, the weapon
 * extending along +Y, cutting edge toward -Z, flats facing ±X. In that space
 * +Z runs back up the forearm, so shields sit at +Z and face -X (the outside
 * of a left arm).
 *
 * Builders return material-keyed pieces so the same code feeds both actor
 * blueprints (built-in weapons) and loose Object3Ds (player equipment).
 */
import * as THREE from 'three';
import type { ArtAPI, MaterialOpts, TexName } from '../core/contracts';
import * as G from './geo';
import type { Builder } from './rig';

export interface WeaponPiece {
  key: string;
  tex: TexName;
  opts: MaterialOpts;
  geo: G.Geo;
}

export interface WeaponLook {
  /** Blade / head metal. */
  tex: TexName;
  color: number;
  emissive?: number;
  emissiveIntensity?: number;
  /** Guard, pommel, fittings. */
  trimTex: TexName;
  trimColor: number;
  gripTex: TexName;
  gripColor: number;
}

export const LOOK_STEEL: WeaponLook = { tex: 'metal', color: 0xd0d6e4, trimTex: 'metalDark', trimColor: 0xb0a890, gripTex: 'woodDark', gripColor: 0xa08060 };
export const LOOK_RUST: WeaponLook = { tex: 'metalDark', color: 0xd09868, trimTex: 'metalDark', trimColor: 0x9a7050, gripTex: 'woodDark', gripColor: 0x806850 };
export const LOOK_BLACK: WeaponLook = { tex: 'metalDark', color: 0x9098b8, trimTex: 'metalDark', trimColor: 0x606478, gripTex: 'clothBlack', gripColor: 0x888888 };

const PI = Math.PI;

function mats(look: WeaponLook): { blade: Omit<WeaponPiece, 'geo'>; trim: Omit<WeaponPiece, 'geo'>; grip: Omit<WeaponPiece, 'geo'> } {
  const bladeOpts: MaterialOpts = { color: look.color };
  if (look.emissive !== undefined) {
    bladeOpts.emissive = look.emissive;
    bladeOpts.emissiveIntensity = look.emissiveIntensity ?? 0.6;
  }
  return {
    blade: { key: 'wBlade', tex: look.tex, opts: bladeOpts },
    trim: { key: 'wTrim', tex: look.trimTex, opts: { color: look.trimColor } },
    grip: { key: 'wGrip', tex: look.gripTex, opts: { color: look.gripColor } },
  };
}

/** Diamond-section blade standing on y = y0. */
function bladeGeo(len: number, width: number, thick: number, y0: number, taper = 0.72): G.Geo[] {
  const body = len * 0.84;
  return [
    G.xf(G.uv(G.cyl(1, taper, body, 4), 0.6, len * 1.2), { s: [thick, 1, width / 2], p: [0, y0, 0] }),
    G.xf(G.uv(G.cone(taper, len - body, 4), 0.6, 0.2), { s: [thick, 1, width / 2], p: [0, y0 + body, 0] }),
  ];
}

export interface SwordOpts {
  len?: number;
  width?: number;
  grip?: number;
  guard?: number;
  /** Chipped, notched edge (rusty blades). */
  notched?: boolean;
}

export function sword(look: WeaponLook, o: SwordOpts = {}): WeaponPiece[] {
  const m = mats(look);
  const len = o.len ?? 0.86;
  const width = o.width ?? 0.056;
  const grip = o.grip ?? 0.17;
  const guard = o.guard ?? 0.21;
  const out: WeaponPiece[] = [];
  let blade = bladeGeo(len, width, 0.011, 0.105);
  if (o.notched) {
    blade = blade.map((g) =>
      G.deform(g, (v) => {
        const h = Math.sin(v.y * 71.3) * 43758.5453;
        v.z *= 1 - 0.25 * (h - Math.floor(h));
      }),
    );
  }
  for (const g of blade) out.push({ ...m.blade, geo: g });
  out.push({ ...m.grip, geo: G.xf(G.uv(G.cyl(0.017, 0.016, grip, 6), 0.4, 0.6), { p: [0, -grip + 0.08, 0] }) });
  out.push({ ...m.trim, geo: G.xf(G.uv(G.ball(0.027, 6, 4), 0.2, 0.2), { p: [0, -grip + 0.065, 0] }) });
  out.push({ ...m.trim, geo: G.xf(G.uv(G.tbox(0.028, guard * 0.9, 0.034, guard, 0.03), 0.3, 0.2), { p: [0, 0.095, 0] }) });
  return out;
}

export function greatsword(look: WeaponLook, o: { len?: number; width?: number; jagged?: boolean } = {}): WeaponPiece[] {
  const m = mats(look);
  const len = o.len ?? 1.45;
  const width = o.width ?? 0.105;
  const out: WeaponPiece[] = [];
  let blade = bladeGeo(len, width, 0.016, 0.22, 0.8);
  if (o.jagged) {
    blade = blade.map((g) =>
      G.deform(g, (v) => {
        // Saw-toothed, flame-like edge.
        v.z *= 1 + 0.22 * Math.sin(v.y * 19);
      }),
    );
  }
  for (const g of blade) out.push({ ...m.blade, geo: g });
  // Ricasso block, long grip, heavy pommel, wide down-swept guard.
  out.push({ ...m.blade, geo: G.xf(G.uv(G.box(0.03, 0.09, width * 0.7), 0.2, 0.2), { p: [0, 0.25, 0] }) });
  out.push({ ...m.grip, geo: G.xf(G.uv(G.cyl(0.021, 0.019, 0.38, 6), 0.4, 1), { p: [0, -0.2, 0] }) });
  out.push({ ...m.trim, geo: G.xf(G.uv(G.ball(0.04, 6, 4), 0.3, 0.3), { p: [0, -0.22, 0] }) });
  out.push({ ...m.trim, geo: G.xf(G.uv(G.tbox(0.04, 0.34, 0.046, 0.4, 0.04), 0.4, 0.2), { p: [0, 0.195, 0] }) });
  for (const z of [1, -1]) out.push({ ...m.trim, geo: G.xf(G.uv(G.cone(0.022, 0.11, 4), 0.2, 0.3), { r: [PI + z * 0.5, 0, 0], p: [0, 0.19, z * 0.19] }) });
  return out;
}

export function dagger(look: WeaponLook): WeaponPiece[] {
  return sword(look, { len: 0.32, width: 0.045, grip: 0.13, guard: 0.11 });
}

export function axe(look: WeaponLook, o: { double?: boolean; len?: number } = {}): WeaponPiece[] {
  const m = mats(look);
  const len = o.len ?? 0.82;
  const top = len - 0.16;
  const out: WeaponPiece[] = [];
  out.push({ ...m.grip, geo: G.xf(G.uv(G.cyl(0.019, 0.017, len, 6), 0.4, 1.2), { p: [0, -0.16, 0] }) });
  const head = (dir: number): G.Geo =>
    G.uv(
      G.slab(
        [
          [dir * -0.015, top - 0.2],
          [dir * -0.07, top - 0.21],
          [dir * -0.2, top - 0.27],
          [dir * -0.235, top - 0.12],
          [dir * -0.2, top + 0.03],
          [dir * -0.07, top - 0.03],
          [dir * -0.015, top - 0.04],
        ],
        0.022,
      ),
      2,
    );
  out.push({ ...m.blade, geo: head(1) });
  if (o.double) out.push({ ...m.blade, geo: head(-1) });
  else out.push({ ...m.blade, geo: G.xf(G.uv(G.cone(0.03, 0.1, 4), 0.2, 0.3), { r: [PI / 2, 0, 0], p: [0, top - 0.12, 0.015], s: [0.6, 1, 1] }) });
  out.push({ ...m.trim, geo: G.xf(G.uv(G.cyl(0.026, 0.026, 0.2, 6), 0.3, 0.3), { p: [0, top - 0.22, 0] }) });
  return out;
}

export function mace(look: WeaponLook): WeaponPiece[] {
  const m = mats(look);
  const out: WeaponPiece[] = [];
  out.push({ ...m.grip, geo: G.xf(G.uv(G.cyl(0.019, 0.017, 0.62, 6), 0.4, 1), { p: [0, -0.14, 0] }) });
  out.push({ ...m.blade, geo: G.xf(G.uv(G.ball(0.07, 7, 5), 0.6, 0.5), { p: [0, 0.53, 0] }) });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2;
    const flange = G.xf(G.uv(G.cone(0.03, 0.075, 4), 0.2, 0.3), { r: [PI / 2, 0, 0], p: [0, 0, 0.05] });
    out.push({ ...m.blade, geo: G.xf(flange, { r: [0, a, 0], p: [0, 0.53, 0] }) });
  }
  out.push({ ...m.blade, geo: G.xf(G.uv(G.cone(0.028, 0.1, 4), 0.2, 0.3), { p: [0, 0.58, 0] }) });
  out.push({ ...m.trim, geo: G.xf(G.uv(G.ball(0.026, 5, 4), 0.2, 0.2), { p: [0, -0.15, 0] }) });
  return out;
}

export function staff(look: WeaponLook, orb: number): WeaponPiece[] {
  const m = mats(look);
  const out: WeaponPiece[] = [];
  out.push({
    ...m.grip,
    geo: G.uv(G.sweep([[0, -0.78, 0], [0.012, -0.2, 0], [-0.012, 0.4, 0.01], [0, 0.86, 0], [0.0, 0.98, -0.03]], [0.02, 0.023, 0.021, 0.02, 0.024], 6), 0.5, 1),
  });
  // Gnarled claw cradling the orb.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.4;
    const prong = G.sweep([[0, 0.94, 0], [0.07, 1.0, 0], [0.085, 1.09, 0], [0.045, 1.17, 0]], [0.014, 0.012, 0.01, 0.003], 4);
    out.push({ ...m.grip, geo: G.xf(G.uv(prong, 0.3, 1), { r: [0, a, 0], p: [0, 0, -0.02] }) });
  }
  out.push({ key: 'wOrb', tex: 'glow', opts: { color: orb, unlit: true }, geo: G.xf(G.uvPoint(G.ball(0.055, 8, 6)), { p: [0, 1.08, -0.02] }) });
  return out;
}

export function scythe(look: WeaponLook): WeaponPiece[] {
  const m = mats(look);
  const out: WeaponPiece[] = [];
  out.push({
    ...m.grip,
    geo: G.uv(G.sweep([[0, -0.95, 0.02], [0, -0.3, -0.01], [0, 0.45, 0.012], [0, 1.0, 0.0], [0, 1.2, -0.02]], [0.021, 0.023, 0.022, 0.021, 0.02], 6), 0.5, 1),
  });
  out.push({
    ...m.blade,
    geo: G.uv(
      G.slab(
        [
          [0.05, 1.12],
          [0.02, 1.2],
          [-0.25, 1.235],
          [-0.52, 1.17],
          [-0.72, 1.04],
          [-0.86, 0.86],
          [-0.66, 0.985],
          [-0.47, 1.06],
          [-0.24, 1.1],
          [0.0, 1.085],
        ],
        0.014,
      ),
      1.5,
    ),
  });
  out.push({ ...m.trim, geo: G.xf(G.uv(G.cyl(0.03, 0.028, 0.14, 6), 0.3, 0.3), { p: [0, 1.07, 0] }) });
  out.push({ ...m.trim, geo: G.xf(G.uv(G.cyl(0.027, 0.027, 0.05, 6), 0.3, 0.2), { p: [0, -0.97, 0.02] }) });
  return out;
}

export interface ShieldOpts {
  round?: boolean;
  size?: number;
  /** Colour of the painted face. */
  faceTex?: TexName;
  face?: number;
}

/** Shield for the left hand slot: strapped to the forearm, face toward -X. */
export function shield(look: WeaponLook, o: ShieldOpts = {}): WeaponPiece[] {
  const m = mats(look);
  const k = o.size ?? 1;
  const face: Omit<WeaponPiece, 'geo'> = { key: 'wFace', tex: o.faceTex ?? 'wood', opts: { color: o.face ?? 0xb0a090 } };
  const out: WeaponPiece[] = [];
  const at: G.Xf = { p: [-0.085, 0.02, 0.08] };
  if (o.round) {
    const r = 0.3 * k;
    const dome = G.twoSided(G.lathe([[r, 0], [r * 0.93, 0.02], [r * 0.55, 0.05], [0.09, 0.065]], 10));
    out.push({ ...face, geo: G.xf(G.xf(G.uv(dome, 2, 1), { r: [0, 0, PI / 2] }), at) });
    out.push({ ...m.trim, geo: G.xf(G.xf(G.uv(G.ring(r, 0.016, 12, 4), 4, 0.3), { r: [0, 0, PI / 2] }), at) });
    out.push({ ...m.blade, geo: G.xf(G.xf(G.uv(G.shell(0.09, 7, 3, 0, 0, PI / 2), 0.5, 0.3), { r: [0, 0, PI / 2], p: [-0.05, 0, 0] }), at) });
  } else {
    const outline: [number, number][] = [
      [0.36 * k, -0.25 * k],
      [0.39 * k, 0],
      [0.36 * k, 0.25 * k],
      [0.08 * k, 0.255 * k],
      [-0.16 * k, 0.175 * k],
      [-0.34 * k, 0],
      [-0.16 * k, -0.175 * k],
      [0.08 * k, -0.255 * k],
    ];
    out.push({ ...face, geo: G.xf(G.uv(G.slab(outline, 0.03), 1.6), at) });
    // Steel rim and a raised cross.
    const rim = outline.map((p) => [p[0] * 1.045, p[1] * 1.06] as [number, number]);
    out.push({ ...m.trim, geo: G.xf(G.uv(G.slab(rim, 0.016), 2), { p: [-0.079, 0.02, 0.08] }) });
    out.push({ ...m.blade, geo: G.xf(G.uv(G.box(0.012, 0.07 * k, 0.5 * k), 0.2, 0.8), { p: [-0.105, 0.02, 0.1] }) });
    out.push({ ...m.blade, geo: G.xf(G.uv(G.box(0.012, 0.36 * k, 0.07 * k), 0.8, 0.2), { p: [-0.105, 0.02, 0.19 * k + 0.08] }) });
  }
  return out;
}

/** Adds weapon pieces to a blueprint joint (built-in weapons). */
export function addPieces(b: Builder, joint: string, pieces: WeaponPiece[], prefix = ''): void {
  for (const p of pieces) {
    const key = prefix + p.key;
    b.mat(key, p.tex, p.opts);
    b.add(joint, key, p.geo);
  }
}

/** Builds a standalone Object3D from pieces using the shared art materials. */
export function toObject(art: ArtAPI, pieces: WeaponPiece[], name: string): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  const buckets = new Map<string, { piece: WeaponPiece; geos: G.Geo[] }>();
  for (const p of pieces) {
    let bucket = buckets.get(p.key);
    if (!bucket) buckets.set(p.key, (bucket = { piece: p, geos: [] }));
    bucket.geos.push(p.geo);
  }
  for (const bucket of buckets.values()) {
    const mesh = new THREE.Mesh(G.merge(bucket.geos), art.mat(bucket.piece.tex, bucket.piece.opts));
    mesh.name = bucket.piece.key;
    group.add(mesh);
  }
  return group;
}

/** Frees the geometry of an object built with toObject (materials are shared and stay). */
export function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) mesh.geometry.dispose();
  });
}

const has = (s: string, ...words: string[]) => words.some((w) => s.includes(w));

/** Material look guessed from an item id's keywords ("rusted_sword", "moonsilver_blade", "ember_axe" …). */
export function lookFromId(id: string): WeaponLook {
  const s = id.toLowerCase();
  const look: WeaponLook = { ...LOOK_STEEL };
  if (has(s, 'rust', 'old', 'worn', 'crude', 'chipped', 'broken', 'grave')) Object.assign(look, LOOK_RUST);
  else if (has(s, 'iron', 'militia', 'soldier')) look.color = 0xa8acb8;
  else if (has(s, 'bone', 'skull', 'fang')) Object.assign(look, { tex: 'bone', color: 0xe8e0c0, trimTex: 'bone', trimColor: 0xb8a880 });
  else if (has(s, 'gold', 'king', 'royal', 'crown', 'sun', 'holy', 'saint', 'relic')) Object.assign(look, { tex: 'gold', color: 0xffe9a0, trimTex: 'gold', trimColor: 0xffd060, emissive: 0x4a3000, emissiveIntensity: 0.5 });
  else if (has(s, 'silver', 'moon', 'star', 'knight', 'fine', 'steel')) Object.assign(look, { color: 0xe6ecff, trimTex: 'gold', trimColor: 0xd8c080 });
  if (has(s, 'fire', 'flame', 'ember', 'burn', 'dragon')) Object.assign(look, { color: 0xffb070, emissive: 0xc03a00, emissiveIntensity: 0.9 });
  else if (has(s, 'frost', 'ice', 'glass', 'winter', 'rime')) Object.assign(look, { color: 0xa8e8ff, emissive: 0x0a5a90, emissiveIntensity: 0.8 });
  else if (has(s, 'storm', 'lightning', 'thunder', 'spark')) Object.assign(look, { color: 0xc8c8ff, emissive: 0x3030c0, emissiveIntensity: 0.8 });
  else if (has(s, 'shadow', 'night', 'dark', 'obsidian', 'void', 'lord', 'black', 'doom', 'wraith')) Object.assign(look, { tex: 'metalDark', color: 0x8a78e0, trimTex: 'metalDark', trimColor: 0x6a60a0, emissive: 0x2a0a60, emissiveIntensity: 0.7 });
  else if (has(s, 'venom', 'poison', 'witch', 'swamp', 'ghoul')) Object.assign(look, { color: 0xa8e880, emissive: 0x1a5a10, emissiveIntensity: 0.6 });
  return look;
}

/** Weapon mesh pieces for an item id; unknown ids get a plain sword. */
export function weaponFromId(id: string): WeaponPiece[] {
  const s = id.toLowerCase();
  const look = lookFromId(id);
  const rusty = has(s, 'rust', 'chipped', 'broken', 'old');
  if (has(s, 'greatsword', 'claymore', 'zweihander', 'great_sword', 'greatblade')) return greatsword(look, { jagged: has(s, 'shadow', 'dark', 'lord', 'doom') });
  if (has(s, 'greataxe', 'great_axe', 'battleaxe', 'battle_axe')) return axe(look, { double: true, len: 1.05 });
  if (has(s, 'axe', 'hatchet', 'cleaver')) return axe(look);
  if (has(s, 'mace', 'hammer', 'club', 'morningstar', 'flail', 'maul')) return mace(look);
  if (has(s, 'scythe', 'reaper')) return scythe(look);
  if (has(s, 'staff', 'wand', 'rod', 'stave', 'crook')) {
    const orb = look.emissive !== undefined ? new THREE.Color(look.emissive).lerp(new THREE.Color(0xffffff), 0.45).getHex() : 0x9a70ff;
    return staff({ ...look, gripTex: 'woodDark', gripColor: 0xa08868 }, orb);
  }
  if (has(s, 'dagger', 'knife', 'dirk', 'shiv', 'stiletto')) return dagger(look);
  if (has(s, 'long', 'bastard', 'blade', 'saber', 'sabre', 'rapier')) return sword(look, { len: 1.0, width: 0.058, grip: 0.2, guard: 0.24, notched: rusty });
  return sword(look, { notched: rusty });
}

/** Shield pieces for an item id; anything that is not obviously round becomes a heater shield. */
export function shieldFromId(id: string): WeaponPiece[] {
  const s = id.toLowerCase();
  const look = lookFromId(id);
  const round = has(s, 'buckler', 'round', 'targe', 'wooden', 'wood', 'plank');
  let face = 0x4858b0;
  let faceTex: TexName = 'clothBlue';
  if (round) {
    faceTex = 'wood';
    face = 0xb89870;
  } else if (has(s, 'iron', 'steel', 'tower', 'knight', 'silver')) {
    faceTex = 'metal';
    face = look.color;
  } else if (has(s, 'gold', 'king', 'royal', 'holy', 'sun', 'relic')) {
    faceTex = 'clothRed';
    face = 0xe05040;
  } else if (has(s, 'shadow', 'dark', 'obsidian', 'night', 'black')) {
    faceTex = 'metalDark';
    face = 0x7a70c0;
  } else if (has(s, 'moss', 'forest', 'green', 'witch')) {
    faceTex = 'clothGreen';
    face = 0x70b060;
  }
  return shield(look, { round, size: has(s, 'buckler') ? 0.75 : has(s, 'tower', 'great') ? 1.2 : 1, face, faceTex });
}
