/**
 * Terrain of Vael. An analytic height function (noise + hand-placed shaping)
 * is baked once into a 2.5 m grid; every runtime query interpolates that grid
 * with the same triangle split the render mesh uses, so actors stand exactly
 * on what is drawn.
 */
import * as THREE from 'three';
import { clamp, fbm2, noise2, ridged2, smoothstep } from '../core/rng';
import {
  ARENA, BOWLS, HALF_SIZE, LAKE, LAKE_BASIN_R, PADS, RI, REGION_COUNT, ROADS, SEA_FLOOR, SEA_LEVEL, SWAMP,
  SWAMP_BASIN_R, WATER_BODIES, WORLD_SIZE, regionWeights,
} from './layout';
import { RoadNet, makeRoadSample } from './roads';

export const GRID_N = 512;
export const CELL = WORLD_SIZE / GRID_N;
const GV = GRID_N + 1;

const DECK_CELL = 32;
const DECK_DIM = WORLD_SIZE / DECK_CELL;

/** Local water surface level at x,z (lake/swamp/pool if inside one, else the sea). */
export function waterLevelAt(x: number, z: number): number {
  for (let i = 0; i < WATER_BODIES.length; i++) {
    const b = WATER_BODIES[i];
    const dx = x - b.x;
    const dz = z - b.z;
    if (dx * dx + dz * dz < b.r * b.r) return b.level;
  }
  return SEA_LEVEL;
}

function roadFloor(x: number, z: number): number {
  for (let i = 0; i < WATER_BODIES.length; i++) {
    const b = WATER_BODIES[i];
    const dx = x - b.x;
    const dz = z - b.z;
    const r = b.r + 4;
    if (dx * dx + dz * dz < r * r) return b.level + 0.75;
  }
  return 1.0;
}

const _rw = new Float32Array(REGION_COUNT);

/** Natural ground before roads are cut in and before the island falls into the sea. */
function preRoadHeight(x: number, z: number): number {
  const rw = regionWeights(x, z, _rw);

  // rolling moor
  const n = fbm2(x / 170 + 11.3, z / 170 - 4.7, 4, 101);
  let h = 4.5 + 16 * n * n + (fbm2(x / 31, z / 31, 3, 202) - 0.5) * 2.0;

  // wild ridges between the named places
  const wild = rw[RI.coast];
  if (wild > 0.01) {
    const r = ridged2(x / 150 + 5.2, z / 150 + 9.1, 4, 303);
    h += wild * 30 * r * r;
  }
  const ember = rw[RI.emberwood];
  if (ember > 0.01) h += ember * (fbm2(x / 52, z / 52, 2, 404) - 0.5) * 10;
  const grave = rw[RI.gravemoor];
  if (grave > 0.01) h += grave * (fbm2(x / 36, z / 36, 2, 505) - 0.5) * 4;

  // Obsidian Spires: a wasteland studded with needles
  const sp = rw[RI.spires];
  if (sp > 0.01) {
    const c = noise2(x / 21 + 3.3, z / 21 + 1.7, 606);
    if (c > 0.62) h += sp * Math.pow((c - 0.62) / 0.38, 1.4) * 44;
    h += sp * ridged2(x / 60, z / 60, 3, 607) * 6;
  }

  // Glasslake: needle mountains ringing the lake, open to the south
  {
    const dx = x - LAKE.x;
    const dz = z - LAKE.z;
    const d = Math.hypot(dx, dz);
    if (d > 120 && d < 295) {
      const a = Math.abs(Math.atan2(dx, dz));
      const gap = smoothstep(0.42, 0.8, a);
      const ring = smoothstep(128, 180, d) * (1 - smoothstep(225, 292, d));
      const k = gap * ring;
      if (k > 0) {
        const r = ridged2(x / 95 + 1.7, z / 95 + 8.2, 5, 707);
        const jag = ridged2(x / 27 + 4.1, z / 27 + 0.6, 3, 708);
        h += k * (26 + 108 * Math.pow(r, 1.5) + 14 * jag);
      }
    }
  }

  // The wall of spires around the Dark Lord's arena, with one gate to the south
  {
    const dx = x - ARENA.x;
    const dz = z - ARENA.z;
    const d = Math.hypot(dx, dz);
    if (d > 50 && d < 140) {
      const a = Math.abs(Math.atan2(dx, dz));
      const gap = smoothstep(0.2, 0.44, a);
      const ring = smoothstep(52, 76, d) * (1 - smoothstep(104, 138, d));
      const k = gap * ring;
      if (k > 0) {
        const r = ridged2(x / 36 + 2.2, z / 36 + 6.1, 4, 808);
        h += k * (22 + 80 * Math.pow(r, 1.3));
      }
    }
  }

  // Witchwood swamp basin
  {
    const dx = x - SWAMP.x;
    const dz = z - SWAMP.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < 135 * 135) {
      const dn = Math.sqrt(d2) + (fbm2(x / 50, z / 50, 2, 909) - 0.5) * 24;
      const t = 1 - smoothstep(SWAMP_BASIN_R - 26, SWAMP_BASIN_R, dn);
      if (t > 0) {
        const floor = SWAMP.level - 1.05 + (fbm2(x / 21, z / 21, 3, 910) - 0.5) * 1.6;
        const hummock = smoothstep(0.6, 0.72, fbm2(x / 34 + 3, z / 34 + 1, 2, 911)) * 1.7;
        h += (floor + hummock - h) * t;
      }
    }
  }

  // Glasslake basin
  {
    const dx = x - LAKE.x;
    const dz = z - LAKE.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < 140 * 140) {
      const dn = Math.sqrt(d2) + (fbm2(x / 45, z / 45, 2, 912) - 0.5) * 26;
      const shore = 1 - smoothstep(LAKE_BASIN_R, LAKE_BASIN_R + 36, dn);
      h += (LAKE.level + 0.8 - h) * shore;
      // shallow enough that the bed stays above sea level (the sea plane is culled under land)
      h -= (1 - smoothstep(LAKE_BASIN_R - 34, LAKE_BASIN_R, dn)) * 3.2;
    }
  }

  // flattened pads for settlements and arenas
  for (let i = 0; i < PADS.length; i++) {
    const p = PADS[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const d2 = dx * dx + dz * dz;
    if (d2 >= p.r1 * p.r1) continue;
    const w = 1 - smoothstep(p.r0, p.r1, Math.sqrt(d2));
    h += (p.h - h) * w;
  }
  return h;
}

/** A walkable raised surface (bridge deck) layered over the terrain. */
export interface Deck {
  x: number;
  z: number;
  /** Unit vector along the deck's length. */
  ux: number;
  uz: number;
  halfLen: number;
  halfWid: number;
  /** Surface heights sampled evenly from -halfLen to +halfLen. */
  heights: Float32Array;
}

export class Terrain {
  readonly heights = new Float32Array(GV * GV);
  readonly roads = new RoadNet(ROADS);
  readonly decks: Deck[] = [];
  private deckGrid: (Deck[] | undefined)[] = new Array(DECK_DIM * DECK_DIM);
  private rs = makeRoadSample();

  constructor() {
    this.roads.computeHeights(preRoadHeight, roadFloor);
    const hts = this.heights;
    for (let iz = 0; iz < GV; iz++) {
      const z = -HALF_SIZE + iz * CELL;
      for (let ix = 0; ix < GV; ix++) {
        const x = -HALF_SIZE + ix * CELL;
        hts[iz * GV + ix] = this.finalHeight(x, z);
      }
    }
  }

  private finalHeight(x: number, z: number): number {
    let h = preRoadHeight(x, z);

    const rs = this.rs;
    if (this.roads.sample(x, z, rs)) {
      const inSwamp = (x - SWAMP.x) ** 2 + (z - SWAMP.z) ** 2 < SWAMP.r * SWAMP.r;
      const fall = inSwamp ? 4.2 : 6;
      const w = 1 - smoothstep(rs.halfWidth + 0.4, rs.halfWidth + 0.4 + fall, rs.dist);
      h += (rs.height - h) * w;
    }

    for (let i = 0; i < BOWLS.length; i++) {
      const b = BOWLS[i];
      const dx = x - b.x;
      const dz = z - b.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < b.r1 * b.r1) h -= b.depth * (1 - smoothstep(b.r0, b.r1, Math.sqrt(d2)));
    }

    // the island falls away into the sea
    const ax = Math.abs(x);
    const az = Math.abs(z);
    const d4 = Math.sqrt(Math.sqrt(ax * ax * ax * ax + az * az * az * az));
    if (d4 > 440) {
      const cn = (fbm2(x / 85 + 20, z / 85 + 20, 3, 1001) - 0.5) * 60;
      const m = 1 - smoothstep(505, 595, d4 + cn);
      h = SEA_FLOOR + (h - SEA_FLOOR) * m;
      if (m < 0.42) {
        // needle sea-stacks
        const band = (1 - smoothstep(0.3, 0.42, m)) * (1 - smoothstep(606, 634, Math.max(ax, az)));
        if (band > 0) {
          const c = noise2(x / 15 + 7.7, z / 15 + 2.9, 1100);
          if (c > 0.8) h += Math.pow((c - 0.8) / 0.2, 1.2) * 46 * band;
        }
      }
    }
    return h;
  }

  /** Ground height (terrain only, ignoring bridge decks). */
  groundAt(x: number, z: number): number {
    const fx = (x + HALF_SIZE) / CELL;
    const fz = (z + HALF_SIZE) / CELL;
    if (!(fx >= 0 && fz >= 0 && fx < GRID_N && fz < GRID_N)) return SEA_FLOOR;
    const ix = fx | 0;
    const iz = fz | 0;
    const tx = fx - ix;
    const tz = fz - iz;
    const hts = this.heights;
    const i = iz * GV + ix;
    const h10 = hts[i + 1];
    const h01 = hts[i + GV];
    if (tx + tz <= 1) {
      const h00 = hts[i];
      return h00 + (h10 - h00) * tx + (h01 - h00) * tz;
    }
    const h11 = hts[i + GV + 1];
    return h11 + (h01 - h11) * (1 - tx) + (h10 - h11) * (1 - tz);
  }

  /** Height of a bridge deck at x,z or -Infinity when not over one. */
  deckAt(x: number, z: number): number {
    const cx = Math.floor((x + HALF_SIZE) / DECK_CELL);
    const cz = Math.floor((z + HALF_SIZE) / DECK_CELL);
    if (cx < 0 || cz < 0 || cx >= DECK_DIM || cz >= DECK_DIM) return -Infinity;
    const list = this.deckGrid[cz * DECK_DIM + cx];
    if (!list) return -Infinity;
    let best = -Infinity;
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      const dx = x - d.x;
      const dz = z - d.z;
      const along = dx * d.ux + dz * d.uz;
      if (along < -d.halfLen || along > d.halfLen) continue;
      const across = -dx * d.uz + dz * d.ux;
      if (across < -d.halfWid || across > d.halfWid) continue;
      const n = d.heights.length;
      const f = ((along + d.halfLen) / (2 * d.halfLen)) * (n - 1);
      const i0 = Math.min(n - 2, Math.floor(f));
      const t = f - i0;
      const hh = d.heights[i0] + (d.heights[i0 + 1] - d.heights[i0]) * t;
      if (hh > best) best = hh;
    }
    return best;
  }

  /** Walkable surface height: terrain or a bridge deck above it. */
  heightAt(x: number, z: number): number {
    const g = this.groundAt(x, z);
    if (this.decks.length === 0) return g;
    const d = this.deckAt(x, z);
    return d > g ? d : g;
  }

  addDeck(deck: Deck): void {
    this.decks.push(deck);
    const ext = Math.hypot(deck.halfLen, deck.halfWid);
    const cx0 = Math.max(0, Math.floor((deck.x - ext + HALF_SIZE) / DECK_CELL));
    const cx1 = Math.min(DECK_DIM - 1, Math.floor((deck.x + ext + HALF_SIZE) / DECK_CELL));
    const cz0 = Math.max(0, Math.floor((deck.z - ext + HALF_SIZE) / DECK_CELL));
    const cz1 = Math.min(DECK_DIM - 1, Math.floor((deck.z + ext + HALF_SIZE) / DECK_CELL));
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) (this.deckGrid[cz * DECK_DIM + cx] ??= []).push(deck);
    }
  }

  /** Unit normal of the ground. */
  normalAt(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    const e = 1.25;
    const hx = this.groundAt(x + e, z) - this.groundAt(x - e, z);
    const hz = this.groundAt(x, z + e) - this.groundAt(x, z - e);
    return out.set(-hx, 2 * e, -hz).normalize();
  }

  /** Y component of the ground normal (1 = flat). */
  flatness(x: number, z: number): number {
    const e = 1.25;
    const hx = this.groundAt(x + e, z) - this.groundAt(x - e, z);
    const hz = this.groundAt(x, z + e) - this.groundAt(x, z - e);
    return (2 * e) / Math.sqrt(hx * hx + hz * hz + 4 * e * e);
  }

  /** Depth of standing water above the ground here (<= 0 when dry). */
  waterDepth(x: number, z: number): number {
    return waterLevelAt(x, z) - this.groundAt(x, z);
  }

  isWalkable(x: number, z: number): boolean {
    if (Math.abs(x) > HALF_SIZE - 20 || Math.abs(z) > HALF_SIZE - 20) return false;
    if (this.decks.length > 0 && this.deckAt(x, z) > -Infinity) return true;
    const h = this.groundAt(x, z);
    if (waterLevelAt(x, z) - h > 0.9) return false;
    return this.flatness(x, z) >= 0.63;
  }

  /** Index helper for mesh building. */
  gridHeight(ix: number, iz: number): number {
    return this.heights[clamp(iz, 0, GRID_N) * GV + clamp(ix, 0, GRID_N)];
  }
}
