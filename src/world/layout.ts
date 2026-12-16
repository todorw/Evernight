/**
 * The hand-authored map of Vael: where every settlement, basin, road and
 * clearing sits. Pure data + tiny helpers; terrain, vegetation and structures
 * all read from here so they agree with each other.
 *
 * Coordinates: +X east, -Z north, metres.
 */
import * as THREE from 'three';
import { REGIONS } from '../core/regions';
import type { RegionDef, RegionId } from '../core/regions';
import { smoothstep } from '../core/rng';

export const WORLD_SIZE = 1280;
export const HALF_SIZE = WORLD_SIZE / 2;
export const SEA_LEVEL = 0;
export const SEA_FLOOR = -14;

// ───────────────────────────── regions ─────────────────────────────

export const RI = Object.fromEntries(REGIONS.map((r, i) => [r.id, i])) as Record<RegionId, number>;
export const REGION_COUNT = REGIONS.length;

/** Soft per-region weights at x,z (sum to 1; the coast takes whatever is left). */
export function regionWeights(x: number, z: number, out: Float32Array): Float32Array {
  let sum = 0;
  const coast = RI.coast;
  for (let i = 0; i < REGION_COUNT; i++) {
    const r = REGIONS[i];
    if (i === coast || r.radius <= 0) {
      out[i] = 0;
      continue;
    }
    const dx = x - r.x;
    const dz = z - r.z;
    const lim = r.radius * 1.12;
    const d2 = dx * dx + dz * dz;
    if (d2 >= lim * lim) {
      out[i] = 0;
      continue;
    }
    const w = 1 - smoothstep(0.7, 1.12, Math.sqrt(d2) / r.radius);
    out[i] = w;
    sum += w;
  }
  if (sum > 1) {
    const k = 1 / sum;
    for (let i = 0; i < REGION_COUNT; i++) out[i] *= k;
    out[coast] = 0;
  } else {
    out[coast] = 1 - sum;
  }
  return out;
}

/** Hard region lookup: the region whose normalised distance is smallest and < limit, else the coast. */
export function regionAtXZ(x: number, z: number, limit = 1): RegionDef {
  let best = REGIONS[RI.coast];
  let bestD = limit;
  for (let i = 0; i < REGION_COUNT; i++) {
    const r = REGIONS[i];
    if (r.radius <= 0) continue;
    const d = Math.hypot(x - r.x, z - r.z) / r.radius;
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

// ───────────────────────────── celestial ─────────────────────────────

const MOON_AZ = 0.26; // radians east of due north
const MOON_EL = 0.46; // ≈ 26° above the horizon
/** Unit vector pointing from the world toward the moon (north, low). */
export const MOON_DIR = new THREE.Vector3(
  Math.sin(MOON_AZ) * Math.cos(MOON_EL),
  Math.sin(MOON_EL),
  -Math.cos(MOON_AZ) * Math.cos(MOON_EL),
).normalize();
const _sh = Math.hypot(MOON_DIR.x, MOON_DIR.z);
/** Horizontal direction shadows are cast toward (away from the moon). */
export const SHADOW_DIR = { x: -MOON_DIR.x / _sh, z: -MOON_DIR.z / _sh };

// ───────────────────────────── key places ─────────────────────────────

export const VILLAGE = { x: 0, z: 150, h: 9 };
export const KINGS = { x: 0, z: -170, h: 34 };
export const ARENA = { x: 0, z: -460, h: 14 };
export const CAMP = { x: 468, z: 150, h: 2.8 };
export const SKYFALL = { x: 172, z: 402, h: 28 };
export const CHAPEL = { x: -270, z: -272, h: 12.2 };
export const GRAVEYARD = { x: -270, z: -238, h: 11 };
export const WITCH_HUB = { x: -335, z: 95, h: 3.0 };
export const TOWER_ISLET = { x: 330, z: -189, h: 4.3 };
export const DRAGON = { x: 330, z: -340, h: 4.6 };

export interface WaterBody {
  id: string;
  region: RegionId;
  x: number;
  z: number;
  /** Radius of the water disc mesh; terrain is guaranteed above `level` at this distance. */
  r: number;
  level: number;
}

export const SWAMP: WaterBody = { id: 'swamp', region: 'witchwood', x: -335, z: 95, r: 138, level: 2.2 };
export const LAKE: WaterBody = { id: 'lake', region: 'glasslake', x: 330, z: -225, r: 126, level: 3.0 };
export const POOL: WaterBody = { id: 'pool', region: 'skyfall', x: 180, z: 410, r: 13.5, level: 27.45 };
export const MERE: WaterBody = { id: 'mere', region: 'hollowmere', x: -62, z: 222, r: 27, level: 7.5 };
export const WATER_BODIES: WaterBody[] = [SWAMP, LAKE, POOL, MERE];

/** Basin radii (the wet part) — smaller than the disc radius above. */
export const SWAMP_BASIN_R = 118;
export const LAKE_BASIN_R = 86;

// ───────────────────────────── pads & bowls ─────────────────────────────

/** Terrain is pulled to height h inside r0, blending back to natural ground by r1. Applied in order. */
export interface Pad {
  x: number;
  z: number;
  r0: number;
  r1: number;
  h: number;
}

export interface TreehouseSite {
  x: number;
  z: number;
  /** Where its causeway spur ends (door side). */
  ax: number;
  az: number;
}

export const TREEHOUSES: TreehouseSite[] = [
  { x: -311, z: 71, ax: -317, az: 77 },
  { x: -299, z: 125, ax: -297, az: 119 },
  { x: -372, z: 158, ax: -367, az: 153 },
  { x: -417, z: 50, ax: -412, az: 58 },
  { x: -371, z: 105, ax: -369, az: 98 },
  { x: -367, z: 39, ax: -361, az: 44 },
  { x: -326, z: 17, ax: -334, az: 17 },
];

export const PADS: Pad[] = [
  // sea inlet that gives the gnome camp its shore (before the camp pad so the camp wins)
  { x: 528, z: 166, r0: 22, r1: 56, h: -4 },
  { x: VILLAGE.x, z: VILLAGE.z, r0: 62, r1: 125, h: VILLAGE.h },
  { x: MERE.x, z: MERE.z, r0: 30, r1: 52, h: 8.2 },
  { x: KINGS.x, z: KINGS.z, r0: 37, r1: 114, h: KINGS.h },
  { x: 0, z: -194, r0: 4.5, r1: 8.5, h: KINGS.h + 0.9 },
  { x: ARENA.x, z: ARENA.z, r0: 42, r1: 62, h: ARENA.h },
  { x: 0, z: -485, r0: 6, r1: 11, h: ARENA.h + 1.1 },
  { x: CAMP.x, z: CAMP.z, r0: 24, r1: 40, h: CAMP.h },
  { x: SKYFALL.x, z: SKYFALL.z, r0: 48, r1: 100, h: SKYFALL.h },
  { x: GRAVEYARD.x, z: GRAVEYARD.z, r0: 68, r1: 122, h: GRAVEYARD.h },
  { x: CHAPEL.x, z: CHAPEL.z, r0: 13, r1: 24, h: CHAPEL.h },
  { x: WITCH_HUB.x, z: WITCH_HUB.z, r0: 10, r1: 16, h: WITCH_HUB.h },
  ...TREEHOUSES.map((t) => ({ x: t.x, z: t.z, r0: 8.5, r1: 14, h: 3.05 })),
  { x: TOWER_ISLET.x, z: TOWER_ISLET.z, r0: 9, r1: 15, h: TOWER_ISLET.h },
  { x: DRAGON.x, z: DRAGON.z, r0: 27, r1: 46, h: DRAGON.h },
  // hermit's shore camp
  { x: 344, z: -124, r0: 9, r1: 20, h: 4.4 },
];

/** Subtracted after roads: depth at the centre, fading to 0 at r1. */
export interface Bowl {
  x: number;
  z: number;
  r0: number;
  r1: number;
  depth: number;
}
export const BOWLS: Bowl[] = [
  { x: POOL.x, z: POOL.z, r0: 5, r1: 12, depth: 2.2 },
  { x: MERE.x, z: MERE.z, r0: 8, r1: 25, depth: 2.6 },
];

// ───────────────────────────── roads ─────────────────────────────

export type RoadKind = 'cobble' | 'flagstone' | 'dirt';
export interface RoadDef {
  id: string;
  pts: [number, number][];
  halfWidth: number;
  kind: RoadKind;
  /** Raised mossy kerbs (the Witchwood causeways). */
  kerb?: boolean;
}

export const ROADS: RoadDef[] = [
  {
    id: 'west', kind: 'cobble', halfWidth: 2.6, kerb: true,
    pts: [[0, 150], [-45, 152], [-95, 146], [-150, 132], [-200, 120], [-245, 112], [-285, 102], [-335, 95]],
  },
  {
    id: 'gravemoor', kind: 'cobble', halfWidth: 2.6, kerb: true,
    pts: [[-335, 95], [-350, 55], [-345, 10], [-335, -25], [-322, -80], [-300, -130], [-278, -175], [-270, -215], [-270, -256]],
  },
  {
    id: 'east', kind: 'cobble', halfWidth: 2.6,
    pts: [[0, 150], [50, 150], [105, 142], [165, 130], [230, 118], [290, 112], [340, 110], [400, 124], [446, 144], [462, 150]],
  },
  {
    id: 'glasslake', kind: 'cobble', halfWidth: 2.4,
    pts: [[340, 110], [348, 60], [340, 5], [332, -50], [328, -100], [329, -136], [330, -156]],
  },
  {
    id: 'north', kind: 'cobble', halfWidth: 2.6,
    pts: [[0, 150], [0, 100], [-12, 45], [-4, -15], [18, -70], [34, -105], [30, -128], [12, -140], [0, -146], [0, -170]],
  },
  {
    id: 'kingsNorth', kind: 'cobble', halfWidth: 2.4,
    pts: [[0, -170], [-13, -180], [-20, -196], [-19, -214], [-15, -240], [-14, -266], [-8, -298], [0, -330]],
  },
  {
    id: 'spires', kind: 'flagstone', halfWidth: 4.2,
    pts: [[0, -330], [0, -370], [0, -410], [0, -438], [0, -460]],
  },
  {
    id: 'skyfall', kind: 'cobble', halfWidth: 2.4,
    pts: [[0, 150], [22, 190], [52, 240], [88, 292], [118, 338], [140, 368], [158, 388], [170, 400]],
  },
  // Witchwood causeways
  { id: 'cw_t1', kind: 'cobble', halfWidth: 1.9, kerb: true, pts: [[-335, 95], [-325, 85], [-317, 77]] },
  { id: 'cw_t2', kind: 'cobble', halfWidth: 1.9, kerb: true, pts: [[-289, 103], [-294, 112], [-297, 119]] },
  { id: 'cw_west_a', kind: 'cobble', halfWidth: 1.9, kerb: true, pts: [[-335, 95], [-356, 92], [-378, 87]] },
  { id: 'cw_west_b', kind: 'cobble', halfWidth: 1.9, kerb: true, pts: [[-392, 81], [-404, 72], [-412, 58]] },
  { id: 'cw_t5', kind: 'cobble', halfWidth: 1.7, kerb: true, pts: [[-365, 90], [-367, 94], [-369, 98]] },
  { id: 'cw_south_a', kind: 'cobble', halfWidth: 1.9, kerb: true, pts: [[-335, 95], [-339, 112], [-344, 124]] },
  { id: 'cw_south_b', kind: 'cobble', halfWidth: 1.9, kerb: true, pts: [[-352, 138], [-360, 148], [-367, 153]] },
  { id: 'cw_t6', kind: 'cobble', halfWidth: 1.7, kerb: true, pts: [[-349, 52], [-355, 48], [-361, 44]] },
  { id: 'cw_t7', kind: 'cobble', halfWidth: 1.7, kerb: true, pts: [[-345, 15], [-340, 16], [-334, 17]] },
];

/** Gaps in the causeways / shore that are crossed by a chain of bridge props. */
export interface BridgeSpan {
  ax: number;
  az: number;
  bx: number;
  bz: number;
}
export const BRIDGES: BridgeSpan[] = [
  { ax: -378, az: 87, bx: -392, bz: 81 },
  { ax: -344, az: 124, bx: -352, bz: 138 },
  { ax: 330, az: -155, bx: 330, bz: -180 },
];

export interface Plaza {
  x: number;
  z: number;
  r: number;
  kind: RoadKind;
}
export const PLAZAS: Plaza[] = [
  { x: VILLAGE.x, z: VILLAGE.z, r: 24, kind: 'cobble' },
  { x: KINGS.x, z: KINGS.z, r: 31, kind: 'flagstone' },
  { x: ARENA.x, z: ARENA.z, r: 41, kind: 'flagstone' },
  { x: CHAPEL.x, z: CHAPEL.z + 17, r: 11, kind: 'cobble' },
  { x: WITCH_HUB.x, z: WITCH_HUB.z, r: 8, kind: 'cobble' },
  { x: CAMP.x, z: CAMP.z, r: 9, kind: 'dirt' },
];

// ───────────────────────────── clearings ─────────────────────────────

/** Circles where no trees or rocks grow. Structures push more in as they are built. */
export interface Clearing {
  x: number;
  z: number;
  r: number;
}
export const CLEARINGS: Clearing[] = [
  { x: VILLAGE.x, z: VILLAGE.z, r: 36 },
  { x: CAMP.x, z: CAMP.z, r: 24 },
  { x: KINGS.x, z: KINGS.z, r: 39 },
  { x: ARENA.x, z: ARENA.z, r: 50 },
  { x: CHAPEL.x, z: CHAPEL.z + 16, r: 24 },
  { x: POOL.x, z: POOL.z, r: 27 },
  { x: DRAGON.x, z: DRAGON.z, r: 31 },
  { x: WITCH_HUB.x, z: WITCH_HUB.z, r: 13 },
  { x: TOWER_ISLET.x, z: TOWER_ISLET.z, r: 16 },
  { x: 344, z: -124, r: 12 },
  ...TREEHOUSES.map((t) => ({ x: t.x, z: t.z, r: 11 })),
];

export function inClearing(x: number, z: number, margin = 0): boolean {
  for (let i = 0; i < CLEARINGS.length; i++) {
    const c = CLEARINGS[i];
    const dx = x - c.x;
    const dz = z - c.z;
    const r = c.r + margin;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

/** yaw (rotation.y) that makes an actor — which faces -Z at yaw 0 — look along (dx,dz). */
export function yawToFace(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}
