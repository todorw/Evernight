/**
 * Road network: smooth polylines resampled from the control points in layout.ts,
 * with a coarse grid so "how far is the nearest road and how high is it there"
 * is cheap. Roads flatten the terrain under them, become raised causeways over
 * water, and are drawn as cobble ribbons by terrainMesh.ts.
 */
import type { RoadDef } from './layout';
import { HALF_SIZE, WORLD_SIZE } from './layout';

const SPACING = 4;
const GRID_CELL = 32;
const GRID_DIM = WORLD_SIZE / GRID_CELL;
/** Segments are registered into every cell within this distance of their edge. */
const REACH = 13;

export interface RoadSample {
  /** Distance from the road centre line (metres). */
  dist: number;
  /** dist - halfWidth: negative on the road surface. */
  edge: number;
  /** Index into RoadNet.defs of the nearest road. */
  road: number;
  halfWidth: number;
  /** Road surface height, blended between nearby roads. */
  height: number;
}

export function makeRoadSample(): RoadSample {
  return { dist: Infinity, edge: Infinity, road: -1, halfWidth: 0, height: 0 };
}

export interface RoadPath {
  def: RoadDef;
  x: Float32Array;
  z: Float32Array;
  h: Float32Array;
  /** Cumulative length at each node. */
  s: Float32Array;
}

function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function resample(pts: [number, number][]): { x: number[]; z: number[] } {
  const xs: number[] = [];
  const zs: number[] = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const a = pts[Math.max(i - 1, 0)];
    const b = pts[i];
    const c = pts[i + 1];
    const d = pts[Math.min(i + 2, n - 1)];
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const steps = Math.max(1, Math.ceil(len / SPACING));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      xs.push(catmull(a[0], b[0], c[0], d[0], t));
      zs.push(catmull(a[1], b[1], c[1], d[1], t));
    }
  }
  xs.push(pts[n - 1][0]);
  zs.push(pts[n - 1][1]);
  return { x: xs, z: zs };
}

export class RoadNet {
  readonly paths: RoadPath[] = [];
  // flattened segments
  private sx0: number[] = [];
  private sz0: number[] = [];
  private sx1: number[] = [];
  private sz1: number[] = [];
  private sRoad: number[] = [];
  private sNode: number[] = [];
  private grid: (number[] | undefined)[] = new Array(GRID_DIM * GRID_DIM);

  constructor(readonly defs: RoadDef[]) {
    for (let r = 0; r < defs.length; r++) {
      const def = defs[r];
      const { x, z } = resample(def.pts);
      const n = x.length;
      const s = new Float32Array(n);
      for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]);
      this.paths.push({ def, x: Float32Array.from(x), z: Float32Array.from(z), h: new Float32Array(n), s });
      for (let i = 0; i < n - 1; i++) {
        const idx = this.sx0.length;
        this.sx0.push(x[i]);
        this.sz0.push(z[i]);
        this.sx1.push(x[i + 1]);
        this.sz1.push(z[i + 1]);
        this.sRoad.push(r);
        this.sNode.push(i);
        const pad = def.halfWidth + REACH;
        const minX = Math.min(x[i], x[i + 1]) - pad;
        const maxX = Math.max(x[i], x[i + 1]) + pad;
        const minZ = Math.min(z[i], z[i + 1]) - pad;
        const maxZ = Math.max(z[i], z[i + 1]) + pad;
        const cx0 = Math.max(0, Math.floor((minX + HALF_SIZE) / GRID_CELL));
        const cx1 = Math.min(GRID_DIM - 1, Math.floor((maxX + HALF_SIZE) / GRID_CELL));
        const cz0 = Math.max(0, Math.floor((minZ + HALF_SIZE) / GRID_CELL));
        const cz1 = Math.min(GRID_DIM - 1, Math.floor((maxZ + HALF_SIZE) / GRID_CELL));
        for (let cz = cz0; cz <= cz1; cz++) {
          for (let cx = cx0; cx <= cx1; cx++) {
            const k = cz * GRID_DIM + cx;
            (this.grid[k] ??= []).push(idx);
          }
        }
      }
    }
  }

  /**
   * Gives every road node a height: the natural ground, heavily smoothed along
   * the road, never lower than floorAt (which lifts causeways out of the water).
   */
  computeHeights(ground: (x: number, z: number) => number, floorAt: (x: number, z: number) => number): void {
    for (const p of this.paths) {
      const n = p.x.length;
      const h = p.h;
      for (let i = 0; i < n; i++) h[i] = Math.max(ground(p.x[i], p.z[i]), floorAt(p.x[i], p.z[i]));
      const tmp = new Float32Array(n);
      const smooth = (passes: number) => {
        for (let k = 0; k < passes; k++) {
          tmp.set(h);
          for (let i = 1; i < n - 1; i++) h[i] = (tmp[i - 1] + 2 * tmp[i] + tmp[i + 1]) * 0.25;
        }
      };
      smooth(10);
      for (let i = 0; i < n; i++) h[i] = Math.max(h[i], floorAt(p.x[i], p.z[i]));
      smooth(2);
      for (let i = 0; i < n; i++) h[i] = Math.max(h[i], floorAt(p.x[i], p.z[i]));
    }
  }

  /** Nearest road info. Returns false (and edge = Infinity) if no road is within reach. */
  sample(x: number, z: number, out: RoadSample): boolean {
    out.dist = Infinity;
    out.edge = Infinity;
    out.road = -1;
    const cx = Math.floor((x + HALF_SIZE) / GRID_CELL);
    const cz = Math.floor((z + HALF_SIZE) / GRID_CELL);
    if (cx < 0 || cz < 0 || cx >= GRID_DIM || cz >= GRID_DIM) return false;
    const list = this.grid[cz * GRID_DIM + cx];
    if (!list) return false;
    let wSum = 0;
    let hSum = 0;
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      const ax = this.sx0[i];
      const az = this.sz0[i];
      const bx = this.sx1[i];
      const bz = this.sz1[i];
      const ex = bx - ax;
      const ez = bz - az;
      const l2 = ex * ex + ez * ez;
      let t = l2 > 0 ? ((x - ax) * ex + (z - az) * ez) / l2 : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax + ex * t;
      const pz = az + ez * t;
      const d = Math.hypot(x - px, z - pz);
      const r = this.sRoad[i];
      const path = this.paths[r];
      const hw = path.def.halfWidth;
      const edge = d - hw;
      if (edge > REACH) continue;
      const node = this.sNode[i];
      const hh = path.h[node] + (path.h[node + 1] - path.h[node]) * t;
      const w = 1 / (0.3 + d * d);
      wSum += w;
      hSum += w * hh;
      if (edge < out.edge) {
        out.edge = edge;
        out.dist = d;
        out.road = r;
        out.halfWidth = hw;
      }
    }
    if (out.road < 0) return false;
    out.height = hSum / wSum;
    return true;
  }

  /** Signed distance to the nearest road edge (Infinity if none nearby). */
  edgeDistance(x: number, z: number): number {
    this.sample(x, z, _tmp);
    return _tmp.edge;
  }
}

const _tmp = makeRoadSample();
