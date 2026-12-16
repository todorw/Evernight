/**
 * Forests, rocks and grass.
 *
 * Trees and rocks are placed once, deterministically, on a jittered grid with
 * noise clumping, then baked into InstancedMeshes split by 128 m cells so
 * each cell frustum-culls on its own. Grass is a pool of instanced patches
 * that follows the player, regenerated from hashes as patches come into
 * range, with wind sway and distance fade in the vertex shader.
 */
import * as THREE from 'three';
import type { Collider, GameContext } from '../core/contracts';
import { REGIONS } from '../core/regions';
import type { RegionId } from '../core/regions';
import { fbm2, hash2, lerp, mulberry32, smoothstep } from '../core/rng';
import { CollisionWorld } from './collision';
import { ShadowDecals } from './decals';
import {
  CHAPEL, HALF_SIZE, LAKE, LAKE_BASIN_R, MERE, PLAZAS, POOL, REGION_COUNT, RI, SEA_LEVEL, SWAMP,
  SWAMP_BASIN_R, VILLAGE, inClearing, regionWeights,
} from './layout';
import { Terrain, waterLevelAt } from './terrain';
import {
  makeAutumnTree, makeBroadleaf, makeColossus, makeDeadTree, makeGrassTuft, makeHeroDeadTree, makePine, makeRock,
  makeShard, makeWillow,
} from './trees';
import type { TreeModel } from './trees';

const TREE_CELL = 128;
const TREE_DIM = (HALF_SIZE * 2) / TREE_CELL;

type Tint = [number, number, number];

interface Bucket {
  model: TreeModel;
  mats: number[];
  wood: number[];
  leaf: number[];
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();
const _rw = new Float32Array(REGION_COUNT);

class Instancer {
  private buckets = new Map<string, Bucket>();
  count = 0;

  constructor(private models: Map<string, TreeModel>) {}

  add(kind: string, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number, wood: Tint, leaf: Tint, leanX = 0, leanZ = 0): void {
    const model = this.models.get(kind);
    if (!model) return;
    const cx = Math.max(0, Math.min(TREE_DIM - 1, Math.floor((x + HALF_SIZE) / TREE_CELL)));
    const cz = Math.max(0, Math.min(TREE_DIM - 1, Math.floor((z + HALF_SIZE) / TREE_CELL)));
    const key = `${kind}|${cz * TREE_DIM + cx}`;
    let b = this.buckets.get(key);
    if (!b) this.buckets.set(key, (b = { model, mats: [], wood: [], leaf: [] }));
    _e.set(leanX, yaw, leanZ, 'YXZ');
    _q.setFromEuler(_e);
    _m.compose(_pos.set(x, y, z), _q, _scl.set(sx, sy, sz));
    const el = _m.elements;
    for (let i = 0; i < 16; i++) b.mats.push(el[i]);
    b.wood.push(wood[0], wood[1], wood[2]);
    b.leaf.push(leaf[0], leaf[1], leaf[2]);
    this.count++;
  }

  build(ctx: GameContext, group: THREE.Group): void {
    for (const b of this.buckets.values()) {
      const n = b.mats.length / 16;
      for (const part of b.model.parts) {
        const mesh = new THREE.InstancedMesh(part.geo, ctx.art.mat(part.tex, part.opts), n);
        (mesh.instanceMatrix.array as Float32Array).set(b.mats);
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(part.leaf ? b.leaf : b.wood), 3);
        mesh.matrixAutoUpdate = false;
        mesh.computeBoundingSphere();
        group.add(mesh);
      }
    }
    this.buckets.clear();
  }
}

interface RegionForest {
  density: number;
  clumpMin: number;
  kinds: [string, number][];
}

const FOREST: Record<RegionId, RegionForest | null> = {
  hollowmere: { density: 0.2, clumpMin: 0.35, kinds: [['pine', 0.45], ['oak', 0.45], ['willow', 0.1]] },
  witchwood: { density: 0.5, clumpMin: 0.7, kinds: [['colossus', 0.15], ['swamp', 0.5], ['willow', 0.19], ['dead', 0.16]] },
  emberwood: { density: 0.76, clumpMin: 0.72, kinds: [['autumnLeafy', 0.55], ['autumnBare', 0.45]] },
  gravemoor: { density: 0.07, clumpMin: 0.5, kinds: [['dead', 0.85], ['pine', 0.15]] },
  glasslake: { density: 0.11, clumpMin: 0.2, kinds: [['pine', 1]] },
  kingsrest: { density: 0.08, clumpMin: 0.4, kinds: [['dead', 0.5], ['pine', 0.3], ['oak', 0.2]] },
  spires: null,
  skyfall: { density: 0.07, clumpMin: 0.3, kinds: [['oak', 0.7], ['pine', 0.3]] },
  coast: { density: 0.2, clumpMin: 0.12, kinds: [['pine', 0.55], ['oak', 0.27], ['willow', 0.08], ['dead', 0.1]] },
};

const VARIANTS: Record<string, string[]> = {
  pine: ['pine1', 'pine2'],
  oak: ['oak1', 'oak2'],
  willow: ['willow1', 'willow2'],
  dead: ['dead1', 'dead2', 'dead3'],
  autumnLeafy: ['autumnA', 'autumnB'],
  autumnBare: ['autumnC', 'autumnD'],
  colossus: ['colossus1', 'colossus2'],
  swamp: ['colossus1', 'colossus2'],
};

const ROCK_DENSITY: Record<RegionId, number> = {
  hollowmere: 0.04, witchwood: 0.05, emberwood: 0.03, gravemoor: 0.09, glasslake: 0.26, kingsrest: 0.16,
  spires: 0.24, skyfall: 0.3, coast: 0.07,
};

/** grass tufts per candidate (candidates are 1.6 m apart) */
const GRASS_DENSITY: Record<RegionId, number> = {
  hollowmere: 0.8, witchwood: 0.4, emberwood: 0.2, gravemoor: 0.42, glasslake: 0.3, kingsrest: 0.36, spires: 0,
  skyfall: 0.26, coast: 0.5,
};
const GRASS_TINT: Record<RegionId, Tint> = {
  hollowmere: [0.95, 1.25, 0.55],
  witchwood: [0.6, 1.05, 0.8],
  emberwood: [1.5, 0.9, 0.42],
  gravemoor: [0.7, 0.76, 0.84],
  glasslake: [1.2, 1.15, 0.7],
  kingsrest: [0.7, 0.86, 0.86],
  spires: [0.6, 0.6, 1.0],
  skyfall: [0.6, 1.1, 0.85],
  coast: [0.8, 1.0, 0.92],
};
const GRASS_HEIGHT: Record<RegionId, number> = {
  hollowmere: 1, witchwood: 1.25, emberwood: 0.85, gravemoor: 1.35, glasslake: 0.9, kingsrest: 1.1, spires: 1,
  skyfall: 0.9, coast: 1.05,
};

function onPlaza(x: number, z: number, margin: number): boolean {
  for (let i = 0; i < PLAZAS.length; i++) {
    const p = PLAZAS[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const r = p.r + margin;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

// ───────────────────────────── grass ─────────────────────────────

const PATCH = 24;
const GRASS_RADIUS = 78;
const GRASS_STEP = 1.6;
const PATCH_CAP = 256;
const GRASS_POOL = 60;

interface GrassSlot {
  mesh: THREE.InstancedMesh;
  key: number;
}

class GrassField {
  readonly group = new THREE.Group();
  private slots: GrassSlot[] = [];
  private active = new Map<number, GrassSlot>();
  private queue: number[] = [];
  private lastX = Infinity;
  private lastZ = Infinity;
  private uTime = { value: 0 };
  private uFocus = { value: new THREE.Vector3() };
  private densities = new Float32Array(REGION_COUNT);
  private tints = new Float32Array(REGION_COUNT * 3);
  private heights = new Float32Array(REGION_COUNT);

  constructor(ctx: GameContext, private terrain: Terrain) {
    this.group.name = 'grass';
    REGIONS.forEach((r, i) => {
      this.densities[i] = GRASS_DENSITY[r.id];
      this.tints.set(GRASS_TINT[r.id], i * 3);
      this.heights[i] = GRASS_HEIGHT[r.id];
    });

    const base = ctx.art.mat('grassBlade', { alphaTest: 0.5 });
    const mat = base.clone();
    const uTime = this.uTime;
    const uFocus = this.uFocus;
    const far = GRASS_RADIUS.toFixed(1);
    const near = (GRASS_RADIUS * 0.7).toFixed(1);
    mat.onBeforeCompile = (shader, renderer) => {
      if (typeof base.onBeforeCompile === 'function') base.onBeforeCompile(shader, renderer);
      shader.uniforms.uGTime = uTime;
      shader.uniforms.uGFocus = uFocus;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uGTime;\nuniform vec3 uGFocus;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec2 gW = instanceMatrix[3].xz;
  float gH = max(position.y, 0.0) / 0.82;
  float gFade = 1.0 - smoothstep(${near}, ${far}, distance(gW, uGFocus.xz));
  transformed *= gFade;
  float gPh = uGTime * 1.8 + gW.x * 0.31 + gW.y * 0.27;
  transformed.x += (sin(gPh) + 0.5 * sin(gPh * 2.3 + 1.7)) * 0.09 * gH * gH;
  transformed.z += cos(gPh * 0.8) * 0.06 * gH * gH;
#endif`,
        );
    };
    mat.customProgramCacheKey = () => 'evernight-grass';

    const geo = makeGrassTuft();
    for (let i = 0; i < GRASS_POOL; i++) {
      const mesh = new THREE.InstancedMesh(geo, mat, PATCH_CAP);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PATCH_CAP * 3), 3);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.visible = false;
      mesh.matrixAutoUpdate = false;
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), PATCH);
      this.group.add(mesh);
      this.slots.push({ mesh, key: -1 });
    }
  }

  private static keyOf(px: number, pz: number): number {
    return (pz + 512) * 1024 + (px + 512);
  }

  private fill(slot: GrassSlot, key: number): void {
    const px = (key % 1024) - 512;
    const pz = Math.floor(key / 1024) - 512;
    const x0 = px * PATCH;
    const z0 = pz * PATCH;
    const t = this.terrain;
    const mesh = slot.mesh;
    const mats = mesh.instanceMatrix.array as Float32Array;
    const cols = mesh.instanceColor!.array as Float32Array;
    const per = Math.round(PATCH / GRASS_STEP);
    let n = 0;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let j = 0; j < per && n < PATCH_CAP; j++) {
      for (let i = 0; i < per && n < PATCH_CAP; i++) {
        const gx = px * 64 + i;
        const gz = pz * 64 + j;
        const x = x0 + (i + hash2(gx, gz, 301)) * GRASS_STEP;
        const z = z0 + (j + hash2(gx, gz, 302)) * GRASS_STEP;
        const rw = regionWeights(x, z, _rw);
        let dens = 0;
        for (let r = 0; r < REGION_COUNT; r++) dens += rw[r] * this.densities[r];
        if (dens <= 0.01) continue;
        dens *= lerp(0.3, 1, smoothstep(0.3, 0.6, fbm2(x / 14, z / 14, 2, 91)));
        if (hash2(gx, gz, 303) >= dens) continue;
        const h = t.groundAt(x, z);
        if (h > 44) continue;
        const wl = waterLevelAt(x, z);
        if (wl - h > 0.25) continue;
        if (wl === SEA_LEVEL && h < 1.3) continue;
        if (t.flatness(x, z) < 0.74) continue;
        if (t.roads.edgeDistance(x, z) < 0.45) continue;
        if (onPlaza(x, z, 0.3)) continue;

        let tr = 0, tg = 0, tb = 0, th = 0;
        for (let r = 0; r < REGION_COUNT; r++) {
          const w = rw[r];
          if (w <= 0) continue;
          tr += this.tints[r * 3] * w;
          tg += this.tints[r * 3 + 1] * w;
          tb += this.tints[r * 3 + 2] * w;
          th += this.heights[r] * w;
        }
        const rnd = hash2(gx, gz, 304);
        const s = 0.75 + 0.8 * rnd;
        const lum = 0.75 + 0.5 * hash2(gx, gz, 305);
        _e.set(0, rnd * 6.283, 0);
        _q.setFromEuler(_e);
        _m.compose(_pos.set(x, h, z), _q, _scl.set(s, s * th * (0.8 + 0.5 * hash2(gx, gz, 306)), s));
        mats.set(_m.elements, n * 16);
        cols[n * 3] = tr * lum;
        cols[n * 3 + 1] = tg * lum;
        cols[n * 3 + 2] = tb * lum;
        if (h < minY) minY = h;
        if (h > maxY) maxY = h;
        n++;
      }
    }
    mesh.count = n;
    mesh.visible = n > 0;
    if (n > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
      const bs = mesh.boundingSphere!;
      bs.center.set(x0 + PATCH / 2, (minY + maxY) / 2, z0 + PATCH / 2);
      bs.radius = PATCH * 0.75 + (maxY - minY) / 2 + 2;
    }
    slot.key = key;
    this.active.set(key, slot);
  }

  private retarget(focus: THREE.Vector3): void {
    const reach = GRASS_RADIUS + PATCH * 0.72;
    const cpx = Math.floor(focus.x / PATCH);
    const cpz = Math.floor(focus.z / PATCH);
    const span = Math.ceil(reach / PATCH) + 1;
    const wanted = new Set<number>();
    const fresh: { key: number; d: number }[] = [];
    for (let dz = -span; dz <= span; dz++) {
      for (let dx = -span; dx <= span; dx++) {
        const px = cpx + dx;
        const pz = cpz + dz;
        const d = Math.hypot((px + 0.5) * PATCH - focus.x, (pz + 0.5) * PATCH - focus.z);
        if (d > reach) continue;
        const key = GrassField.keyOf(px, pz);
        wanted.add(key);
        if (!this.active.has(key)) fresh.push({ key, d });
      }
    }
    for (const [key, slot] of this.active) {
      if (wanted.has(key)) continue;
      slot.key = -1;
      slot.mesh.count = 0;
      slot.mesh.visible = false;
      this.active.delete(key);
    }
    fresh.sort((a, b) => a.d - b.d);
    this.queue.length = 0;
    for (const f of fresh) this.queue.push(f.key);
  }

  update(dt: number, focus: THREE.Vector3): void {
    this.uTime.value += dt;
    this.uFocus.value.copy(focus);
    const moved = Math.hypot(focus.x - this.lastX, focus.z - this.lastZ);
    if (!(moved < 5)) {
      // a long jump (teleport, first frame) fills everything nearby at once
      const jump = !(moved < 60);
      this.lastX = focus.x;
      this.lastZ = focus.z;
      this.retarget(focus);
      if (jump) this.drain(24);
    }
    this.drain(2);
  }

  private drain(max: number): void {
    let done = 0;
    while (done < max && this.queue.length > 0) {
      const key = this.queue.shift()!;
      if (this.active.has(key)) continue;
      const slot = this.slots.find((s) => s.key === -1);
      if (!slot) {
        this.queue.length = 0;
        return;
      }
      this.fill(slot, key);
      done++;
    }
  }
}

// ───────────────────────────── vegetation ─────────────────────────────

export class Vegetation {
  readonly group = new THREE.Group();
  private grass: GrassField;
  treeCount = 0;

  constructor(
    private ctx: GameContext,
    private terrain: Terrain,
    private collision: CollisionWorld,
    private decals: ShadowDecals,
  ) {
    this.group.name = 'vegetation';
    const models = new Map<string, TreeModel>();
    models.set('pine1', makePine(11));
    models.set('pine2', makePine(12));
    models.set('oak1', makeBroadleaf(21));
    models.set('oak2', makeBroadleaf(22));
    models.set('willow1', makeWillow(31));
    models.set('willow2', makeWillow(32));
    models.set('dead1', makeDeadTree(41));
    models.set('dead2', makeDeadTree(42));
    models.set('dead3', makeDeadTree(43));
    models.set('autumnA', makeAutumnTree(51, true));
    models.set('autumnB', makeAutumnTree(52, true));
    models.set('autumnC', makeAutumnTree(53, false));
    models.set('autumnD', makeAutumnTree(54, false));
    models.set('colossus1', makeColossus(61));
    models.set('colossus2', makeColossus(62));
    const rockPart = (geo: THREE.BufferGeometry, tex: 'rock' | 'obsidian' | 'cliff'): TreeModel => ({
      parts: [{ geo, tex, opts: {}, leaf: false }],
      collideR: 0.8,
      shadowR: 1.3,
      height: 1,
    });
    models.set('rock1', rockPart(makeRock(71), 'rock'));
    models.set('rock2', rockPart(makeRock(72), 'rock'));
    models.set('crag', rockPart(makeRock(73), 'cliff'));
    models.set('shard1', rockPart(makeShard(81), 'obsidian'));
    models.set('shard2', rockPart(makeShard(82), 'obsidian'));

    const inst = new Instancer(models);
    // the colossi go in first so the lesser swamp trees pack in around them
    const demoted = new Set<number>();
    this.plantTrees(inst, models, 0, demoted);
    this.plantTrees(inst, models, 1, demoted);
    this.plantShoreWillows(inst, models);
    this.scatterRocks(inst);
    this.treeCount = inst.count;
    inst.build(ctx, this.group);
    this.plantHeroTree();

    this.grass = new GrassField(ctx, terrain);
    this.group.add(this.grass.group);
  }

  private addCollider(c: Collider): void {
    this.collision.add(c);
  }

  private plantOne(inst: Instancer, models: Map<string, TreeModel>, abstractKind: string, x: number, z: number, seed: number, regionId: RegionId): boolean {
    const t = this.terrain;
    const variants = VARIANTS[abstractKind];
    const kind = variants[Math.floor(hash2(seed, 5, 401) * variants.length) % variants.length];
    const model = models.get(kind)!;
    const r1 = hash2(seed, 6, 402);
    const r2 = hash2(seed, 7, 403);
    const r3 = hash2(seed, 8, 404);

    let s = 0.8 + 0.5 * r1;
    if (abstractKind === 'colossus') s = 0.85 + 0.4 * r1;
    else if (abstractKind === 'swamp') s = 0.24 + 0.2 * r1;
    else if (abstractKind === 'dead') s = 0.8 + 0.9 * r1 * r1;
    else if (abstractKind === 'pine') s = 0.75 + 0.75 * r1;
    const cr = model.collideR * s;

    const h = t.groundAt(x, z);
    const wl = waterLevelAt(x, z);
    const depth = wl - h;
    const wet = abstractKind === 'colossus' || abstractKind === 'swamp';
    if (wet) {
      if (depth > 2.3) return false;
    } else if (abstractKind === 'dead') {
      if (depth > 0.45) return false;
    } else if (depth > -0.25) return false;
    if (wl === SEA_LEVEL && h < 1.4) return false;
    if (h > 40) return false;
    if (t.flatness(x, z) < (abstractKind === 'pine' ? 0.76 : 0.83)) return false;
    if (t.roads.edgeDistance(x, z) < cr + 1.7) return false;
    if (inClearing(x, z, cr)) return false;
    if (onPlaza(x, z, cr + 1)) return false;
    if (this.collision.overlaps(x, z, cr + (abstractKind === 'colossus' ? 4 : 1.3))) return false;
    if (t.deckAt(x, z) > -Infinity) return false;

    // tints
    let wood: Tint = [0.85 + r2 * 0.3, 0.85 + r2 * 0.3, 0.85 + r2 * 0.3];
    let leaf: Tint = [0.8 + r3 * 0.4, 0.85 + r3 * 0.35, 0.8 + r2 * 0.3];
    if (wet) {
      wood = r3 > 0.45 ? [0.6 + r2 * 0.3, 1.0 + r2 * 0.25, 0.55 + r2 * 0.2] : [1.05 + r2 * 0.3, 0.8 + r2 * 0.2, 0.6];
      leaf = [0.55 + r3 * 0.3, 0.9 + r3 * 0.3, 0.75 + r2 * 0.3];
    } else if (abstractKind === 'autumnLeafy' || abstractKind === 'autumnBare') {
      wood = [0.55 + r2 * 0.25, 0.5 + r2 * 0.2, 0.5 + r2 * 0.2];
      leaf = [1.0 + r3 * 0.45, 0.7 + r2 * 0.4, 0.6 + r3 * 0.3];
    } else if (abstractKind === 'pine') {
      leaf = regionId === 'glasslake' ? [0.8 + r3 * 0.3, 0.95 + r3 * 0.3, 0.7] : [0.6 + r3 * 0.35, 0.8 + r3 * 0.35, 0.75 + r2 * 0.3];
    } else if (abstractKind === 'dead') {
      wood = regionId === 'gravemoor' ? [0.55 + r2 * 0.2, 0.75 + r2 * 0.2, 0.7 + r2 * 0.2] : [0.7 + r2 * 0.3, 0.7 + r2 * 0.3, 0.75 + r2 * 0.3];
    } else if (regionId === 'hollowmere') {
      leaf = [0.9 + r3 * 0.3, 1.1 + r3 * 0.3, 0.6 + r2 * 0.2];
    }

    const yaw = r2 * Math.PI * 2;
    const sy = s * (0.88 + 0.3 * r3);
    const lean = abstractKind === 'dead' || wet ? 0.12 : 0.05;
    inst.add(kind, x, h - 0.1 * s, z, yaw, s, sy, s, wood, leaf, (r1 - 0.5) * lean, (r3 - 0.5) * lean);
    this.addCollider({ type: 'circle', x, z, r: Math.max(0.3, cr) });

    if (depth < 0) {
      const sr = model.shadowR * s;
      if (abstractKind === 'autumnLeafy' || abstractKind === 'autumnBare') {
        this.decals.streak(x, z, 9 + 8 * r1, 0.32 * s, 0.6);
        if (abstractKind === 'autumnLeafy') this.decals.blob(x + 1.5, z + 3, sr, sr, 0, 0.28);
      } else if (abstractKind === 'dead') {
        this.decals.streak(x, z, 5 + 5 * r1, 0.4 * s, 0.5);
      } else {
        this.decals.blob(x - 0.4, z + sr * 0.45, sr, sr * 1.25, 0, 0.5);
      }
    }
    return true;
  }

  private colossi: number[] = [];

  private plantTrees(inst: Instancer, models: Map<string, TreeModel>, pass: number, demoted: Set<number>): void {
    const STEP = 5;
    const colossi = this.colossi;
    for (let gz = -600; gz <= 600; gz += STEP) {
      for (let gx = -600; gx <= 600; gx += STEP) {
        const x = gx + (hash2(gx, gz, 11) - 0.5) * STEP * 0.9;
        const z = gz + (hash2(gx, gz, 12) - 0.5) * STEP * 0.9;
        const rw = regionWeights(x, z, _rw);
        // dithered region pick so forests interleave at their borders
        const pick = hash2(gx, gz, 13);
        let ri = RI.coast;
        let acc = 0;
        for (let i = 0; i < REGION_COUNT; i++) {
          acc += rw[i];
          if (pick < acc) {
            ri = i;
            break;
          }
        }
        const region = REGIONS[ri];
        const cfg = FOREST[region.id];
        if (!cfg) continue;
        // the whole Spires region is barren, even where another region's weight leaks in
        if (rw[RI.spires] > 0.35) continue;
        const clump = smoothstep(0.34, 0.62, fbm2(x / 70 + 1.3, z / 70 + 4.4, 3, 77));
        let p = cfg.density * lerp(cfg.clumpMin, 1, clump);
        if (region.id === 'hollowmere' && Math.hypot(x - VILLAGE.x, z - VILLAGE.z) < 64) p *= 0.4;
        if (region.id === 'witchwood') {
          // dense inside the basin, thinner on the dry rim
          const d = Math.hypot(x - SWAMP.x, z - SWAMP.z);
          if (d > SWAMP_BASIN_R) p *= 0.45;
        }
        if (hash2(gx, gz, 14) >= p) continue;

        let kr = hash2(gx, gz, 15);
        let kind = cfg.kinds[cfg.kinds.length - 1][0];
        for (const [k, w] of cfg.kinds) {
          if (kr < w) {
            kind = k;
            break;
          }
          kr -= w;
        }
        const seed = (gx + 700) * 2048 + (gz + 700);
        if (pass === 0) {
          if (kind !== 'colossus') continue;
          let crowded = false;
          for (let i = 0; i < colossi.length; i += 2) {
            const dx = colossi[i] - x;
            const dz = colossi[i + 1] - z;
            if (dx * dx + dz * dz < 17 * 17) {
              crowded = true;
              break;
            }
          }
          if (crowded || !this.plantOne(inst, models, 'colossus', x, z, seed, region.id)) demoted.add(seed);
          else colossi.push(x, z);
          continue;
        }
        if (kind === 'colossus') {
          if (!demoted.has(seed)) continue;
          kind = 'swamp';
        }
        this.plantOne(inst, models, kind, x, z, seed, region.id);
      }
    }
  }

  /** Willows trailing into the mere, the swamp rim and the lake's south shore. */
  private plantShoreWillows(inst: Instancer, models: Map<string, TreeModel>): void {
    const rng = mulberry32(9917);
    const ring = (cx: number, cz: number, r0: number, r1: number, count: number, region: RegionId, a0 = 0, a1 = Math.PI * 2) => {
      for (let i = 0; i < count; i++) {
        const a = a0 + ((i + rng() * 0.8) / count) * (a1 - a0);
        for (let tries = 0; tries < 6; tries++) {
          const r = r0 + rng() * (r1 - r0);
          const x = cx + Math.sin(a) * r;
          const z = cz + Math.cos(a) * r;
          if (this.plantOne(inst, models, 'willow', x, z, Math.floor(rng() * 1e6), region)) break;
        }
      }
    };
    ring(MERE.x, MERE.z, 19, 27, 9, 'hollowmere');
    ring(SWAMP.x, SWAMP.z, SWAMP_BASIN_R - 8, SWAMP_BASIN_R + 10, 30, 'witchwood');
    ring(LAKE.x, LAKE.z, LAKE_BASIN_R + 2, LAKE_BASIN_R + 14, 7, 'glasslake', -0.9, 0.9);
    ring(POOL.x, POOL.z, 15, 22, 3, 'skyfall');
  }

  private scatterRocks(inst: Instancer): void {
    const t = this.terrain;
    const STEP = 9;
    for (let gz = -600; gz <= 600; gz += STEP) {
      for (let gx = -600; gx <= 600; gx += STEP) {
        const x = gx + (hash2(gx, gz, 511) - 0.5) * STEP;
        const z = gz + (hash2(gx, gz, 512) - 0.5) * STEP;
        const rw = regionWeights(x, z, _rw);
        let dens = 0;
        let ri = 0;
        let best = 0;
        for (let i = 0; i < REGION_COUNT; i++) {
          dens += rw[i] * ROCK_DENSITY[REGIONS[i].id];
          if (rw[i] > best) {
            best = rw[i];
            ri = i;
          }
        }
        const id = REGIONS[ri].id;
        dens *= lerp(0.4, 1.5, smoothstep(0.35, 0.65, fbm2(x / 40 + 7, z / 40 + 2, 2, 513)));
        if (hash2(gx, gz, 514) >= dens) continue;
        const h = t.groundAt(x, z);
        const wl = waterLevelAt(x, z);
        if (wl - h > 0.7) continue;
        if (wl === SEA_LEVEL && h < 0.3) continue;
        if (h > 48) continue;
        const flat = t.flatness(x, z);
        if (flat < 0.6) continue;
        const r1 = hash2(gx, gz, 515);
        const r2 = hash2(gx, gz, 516);
        const r3 = hash2(gx, gz, 517);
        let s = 0.4 + 2.3 * r1 * r1 * r1;
        let sx = 1, sy = 1, sz = 1;
        let kind = r2 > 0.5 ? 'rock1' : 'rock2';
        let tint: Tint = [0.85 + r3 * 0.3, 0.85 + r3 * 0.3, 0.85 + r3 * 0.3];
        if (id === 'spires') {
          kind = r2 > 0.5 ? 'shard1' : 'shard2';
          s = 0.5 + 1.9 * r1 * r1;
          tint = [0.7 + r3 * 0.3, 0.75 + r3 * 0.3, 1.2 + r3 * 0.4];
        } else if (id === 'skyfall') {
          // tall smooth green slabs
          s = 0.8 + 2.6 * r1 * r1;
          sx = 0.9;
          sy = 1.5 + r2;
          sz = 0.6;
          tint = [0.45 + r3 * 0.15, 1.0 + r3 * 0.25, 0.72 + r3 * 0.2];
        } else if (id === 'glasslake') {
          kind = r2 > 0.6 ? 'crag' : kind;
          tint = [1.05 + r3 * 0.25, 1.0 + r3 * 0.25, 0.9 + r3 * 0.2];
        } else if (id === 'witchwood' || id === 'hollowmere') {
          tint = [0.7 + r3 * 0.2, 1.0 + r3 * 0.25, 0.7 + r3 * 0.2];
        } else if (id === 'gravemoor') {
          tint = [0.8 + r3 * 0.2, 0.72 + r3 * 0.2, 0.9 + r3 * 0.2];
        } else if (id === 'kingsrest') {
          tint = [0.65 + r3 * 0.2, 0.8 + r3 * 0.2, 0.85 + r3 * 0.2];
        }
        const cr = s * 0.78 * Math.max(sx, sz);
        if (t.roads.edgeDistance(x, z) < cr + 0.8) continue;
        if (inClearing(x, z, cr) || onPlaza(x, z, cr + 0.5)) continue;
        if (this.collision.overlaps(x, z, cr + 0.6)) continue;
        if (t.deckAt(x, z) > -Infinity) continue;
        const isShard = kind.startsWith('shard');
        const y = isShard ? h : h + s * sy * 0.12;
        inst.add(kind, x, y, z, r3 * 6.283, s * sx, s * sy, s * sz, tint, tint, (r2 - 0.5) * 0.3, (r1 - 0.5) * 0.3);
        if (s > 0.85) {
          const top = isShard ? undefined : y + s * sy * 0.8;
          this.addCollider({ type: 'circle', x, z, r: isShard ? s * 0.7 : cr, top });
        }
        if (s > 0.6) this.decals.blob(x - 0.2, z + s * 0.4, s * 1.35 * sx, s * 1.5 * sz, r3 * 6.283, 0.45);
      }
    }
  }

  /** The enormous dead tree clawing at the moon beside the chapel. */
  private plantHeroTree(): void {
    const x = CHAPEL.x - 27;
    const z = CHAPEL.z + 17;
    const t = this.terrain;
    const mesh = new THREE.Mesh(makeHeroDeadTree(4711), this.ctx.art.mat('barkDark', { repeat: [1, 1] }));
    const s = 4.4;
    mesh.position.set(x, t.groundAt(x, z) - 0.4, z);
    mesh.scale.set(s, s * 1.05, s);
    mesh.rotation.y = 2.2;
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    mesh.name = 'heroTree';
    this.group.add(mesh);
    this.addCollider({ type: 'circle', x, z, r: 0.52 * s });
    this.decals.blob(x, z + 2, 7, 9, 0, 0.55);
    this.decals.streak(x, z, 34, 2.2, 0.6);
    this.decals.streak(x + 3, z + 1, 26, 1.0, 0.4);
    this.decals.streak(x - 4, z + 2, 22, 0.8, 0.4);
  }

  update(dt: number, focus: THREE.Vector3): void {
    this.grass.update(dt, focus);
  }
}
