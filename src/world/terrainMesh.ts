/**
 * Render side of the terrain: chunked grid mesh with a 12-layer splat-blended
 * Lambert material, plus the cobble road ribbons, mossy causeway kerbs and
 * plaza discs that lie on top of it.
 */
import * as THREE from 'three';
import type { GameContext, TexName } from '../core/contracts';
import { fbm2, noise2, smoothstep } from '../core/rng';
import {
  HALF_SIZE, PLAZAS, REGION_COUNT, RI, SWAMP, SWAMP_BASIN_R, regionWeights,
} from './layout';
import type { RoadKind } from './layout';
import { makeRoadSample } from './roads';
import { CELL, GRID_N, Terrain, waterLevelAt } from './terrain';

// splat layer indices
const G = 0, M = 1, D = 2, L = 3, SA = 4, SN = 5, MU = 6, RK = 7, CL = 8, OB = 9, CO = 10, FL = 11;
const LAYERS: TexName[] = [
  'grass', 'moss', 'dirt', 'leaves', 'sand', 'snow', 'swampMud', 'rock', 'cliff', 'obsidian', 'cobble', 'flagstone',
];
/** UV scale (1/metres per tile) of each layer. */
const SCALES = [0.33, 0.34, 0.29, 0.37, 0.31, 0.2, 0.29, 0.23, 0.15, 0.2, 0.31, 0.25];

// per-region multiplicative tints, indexed by region index (see RI)
function tintTable(entries: Partial<Record<keyof typeof RI, [number, number, number]>>): Float32Array {
  const t = new Float32Array(REGION_COUNT * 3).fill(1);
  for (const k of Object.keys(entries) as (keyof typeof RI)[]) {
    const v = entries[k]!;
    t.set(v, RI[k] * 3);
  }
  return t;
}
const GROUND_TINT = tintTable({
  hollowmere: [1.0, 1.1, 0.82],
  witchwood: [0.78, 0.96, 0.92],
  emberwood: [1.18, 0.95, 0.78],
  gravemoor: [0.86, 0.8, 0.96],
  glasslake: [1.15, 1.1, 0.95],
  kingsrest: [0.74, 0.88, 0.92],
  spires: [0.8, 0.86, 1.3],
  skyfall: [0.5, 1.05, 0.8],
  coast: [0.85, 0.96, 1.02],
});
const CLIFF_TINT = tintTable({
  hollowmere: [0.8, 0.9, 0.8],
  witchwood: [0.6, 0.72, 0.8],
  emberwood: [1.0, 0.8, 0.62],
  gravemoor: [0.8, 0.7, 0.86],
  glasslake: [0.5, 0.62, 1.18],
  kingsrest: [0.6, 0.75, 0.82],
  spires: [0.55, 0.6, 1.35],
  skyfall: [0.42, 0.95, 0.7],
  coast: [0.6, 0.66, 0.96],
});
const ROAD_TINT = tintTable({
  hollowmere: [1.0, 1.06, 0.94],
  witchwood: [1.6, 0.96, 0.44],
  emberwood: [1.22, 1.0, 0.78],
  gravemoor: [1.32, 0.84, 1.22],
  glasslake: [1.1, 1.1, 1.05],
  kingsrest: [0.8, 0.95, 1.02],
  spires: [0.74, 0.8, 1.5],
  skyfall: [0.85, 1.1, 1.0],
  coast: [0.95, 0.95, 1.12],
});

const _rw = new Float32Array(REGION_COUNT);
const _rs = makeRoadSample();

function blendTint(table: Float32Array, rw: Float32Array, out: Float32Array): void {
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < REGION_COUNT; i++) {
    const w = rw[i];
    if (w <= 0) continue;
    r += table[i * 3] * w;
    g += table[i * 3 + 1] * w;
    b += table[i * 3 + 2] * w;
  }
  out[0] = r;
  out[1] = g;
  out[2] = b;
}

function plazaEdge(x: number, z: number): { edge: number; kind: RoadKind } | null {
  let best: { edge: number; kind: RoadKind } | null = null;
  for (let i = 0; i < PLAZAS.length; i++) {
    const p = PLAZAS[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const lim = p.r + 6;
    const d2 = dx * dx + dz * dz;
    if (d2 > lim * lim) continue;
    const edge = Math.sqrt(d2) - p.r;
    if (!best || edge < best.edge) best = { edge, kind: p.kind };
  }
  return best;
}

/** Splat weights (12, normalised) and vertex tint for one terrain vertex. */
function computeSplat(terrain: Terrain, x: number, z: number, h: number, ny: number, W: Float32Array, tint: Float32Array): void {
  const rw = regionWeights(x, z, _rw);
  W.fill(0);
  const p1 = fbm2(x / 19, z / 19, 3, 21);
  const p2 = fbm2(x / 47 + 9, z / 47 + 3, 2, 22);

  let w = rw[RI.hollowmere];
  if (w > 0) {
    const a = smoothstep(0.42, 0.6, p1);
    W[G] += w * (1 - a);
    W[M] += w * a * 0.9;
    W[D] += w * a * 0.1;
  }
  w = rw[RI.witchwood];
  if (w > 0) {
    const a = smoothstep(0.4, 0.6, p1);
    W[MU] += w * (1 - a) * 0.8;
    W[M] += w * (a + (1 - a) * 0.2);
  }
  w = rw[RI.emberwood];
  if (w > 0) {
    const a = smoothstep(0.58, 0.72, p1);
    W[L] += w * (1 - a * 0.7);
    W[D] += w * a * 0.7;
  }
  w = rw[RI.gravemoor];
  if (w > 0) {
    const a = smoothstep(0.45, 0.62, p1);
    W[G] += w * (1 - a) * 0.7;
    W[D] += w * (a * 0.8 + 0.12);
    W[M] += w * ((1 - a) * 0.18 + a * 0.08);
  }
  w = rw[RI.glasslake];
  if (w > 0) {
    const a = smoothstep(0.5, 0.66, p1);
    W[RK] += w * (1 - a) * 0.85;
    W[G] += w * a * 0.8;
    W[SA] += w * (0.15 * (1 - a) + 0.2 * a);
  }
  w = rw[RI.kingsrest];
  if (w > 0) {
    const a = smoothstep(0.45, 0.6, p1);
    W[G] += w * (1 - a) * 0.7;
    W[RK] += w * a * 0.7;
    W[D] += w * 0.3;
  }
  w = rw[RI.spires];
  if (w > 0) {
    const a = smoothstep(0.45, 0.65, p1);
    W[OB] += w * (1 - a * 0.25);
    W[RK] += w * a * 0.25;
  }
  w = rw[RI.skyfall];
  if (w > 0) {
    const a = smoothstep(0.5, 0.68, p1);
    W[RK] += w * (1 - a * 0.5);
    W[M] += w * a * 0.5;
  }
  w = rw[RI.coast];
  if (w > 0) {
    const a = smoothstep(0.5, 0.68, p1);
    W[G] += w * (1 - a * 0.6);
    W[D] += w * a * 0.35;
    W[M] += w * a * 0.25;
  }

  blendTint(GROUND_TINT, rw, tint);

  const scaleAll = (k: number) => {
    for (let i = 0; i < 12; i++) W[i] *= k;
  };

  // shores: sand by the sea and the lake, mud in the swamp and the mere
  const wl = waterLevelAt(x, z);
  const rel = h - wl;
  const shore = 1 - smoothstep(0.45, 1.9, rel + (p1 - 0.5) * 0.8);
  if (shore > 0) {
    scaleAll(1 - shore);
    const muddy = Math.min(1, rw[RI.witchwood] * 1.4 + rw[RI.hollowmere] * 1.2);
    W[MU] += shore * muddy;
    W[SA] += shore * (1 - muddy);
  }

  // glacier
  const snow = smoothstep(46, 62, h + (p2 - 0.5) * 16) * (1 - smoothstep(0.3, 0.55, 1 - ny));
  if (snow > 0) {
    scaleAll(1 - snow);
    W[SN] += snow;
    tint[0] += (1.05 - tint[0]) * snow;
    tint[1] += (1.12 - tint[1]) * snow;
    tint[2] += (1.3 - tint[2]) * snow;
  }

  // steep ground turns to cliff
  const steep = smoothstep(0.17, 0.4, 1 - ny + (p1 - 0.5) * 0.08);
  if (steep > 0) {
    scaleAll(1 - steep);
    const ob = rw[RI.spires] * 0.75;
    W[CL] += steep * (1 - ob);
    W[OB] += steep * ob;
    blendTint(CLIFF_TINT, rw, _ct);
    tint[0] += (_ct[0] - tint[0]) * steep;
    tint[1] += (_ct[1] - tint[1]) * steep;
    tint[2] += (_ct[2] - tint[2]) * steep;
  }

  // a worn verge under and beside roads (the crisp surface is the ribbon mesh on top)
  let roadEdge = Infinity;
  let roadKind: RoadKind = 'cobble';
  if (terrain.roads.sample(x, z, _rs)) {
    roadEdge = _rs.edge;
    roadKind = terrain.roads.defs[_rs.road].kind;
  }
  const pz = plazaEdge(x, z);
  if (pz && pz.edge < roadEdge) {
    roadEdge = pz.edge;
    roadKind = pz.kind;
  }
  if (roadEdge < 4) {
    const rm = 1 - smoothstep(-0.5, 2.6, roadEdge + (noise2(x / 2.3, z / 2.3, 31) - 0.5) * 1.6);
    if (rm > 0) {
      scaleAll(1 - rm);
      const mossy = Math.min(1, rw[RI.witchwood] * 1.5 + rw[RI.hollowmere] * 0.5);
      const inner = 1 - smoothstep(-1.2, 0.4, roadEdge);
      const surf = roadKind === 'flagstone' ? FL : roadKind === 'dirt' ? D : CO;
      W[surf] += rm * inner;
      W[M] += rm * (1 - inner) * mossy;
      W[D] += rm * (1 - inner) * (1 - mossy) * (rw[RI.spires] > 0.5 ? 0 : 1);
      W[OB] += rm * (1 - inner) * (1 - mossy) * (rw[RI.spires] > 0.5 ? 1 : 0);
      if (mossy > 0.3) {
        // bright moss edging along the causeways
        const k = rm * (1 - inner) * mossy;
        tint[0] += (0.95 - tint[0]) * k;
        tint[1] += (1.45 - tint[1]) * k;
        tint[2] += (0.55 - tint[2]) * k;
      }
    }
  }

  // large-scale mottling hides the tiling; submerged ground goes dark
  let lum = 0.8 + 0.4 * p2 + (noise2(x / 7, z / 7, 33) - 0.5) * 0.14;
  if (rel < 0) lum *= 1 - 0.45 * smoothstep(0, 2.5, -rel);
  tint[0] *= lum;
  tint[1] *= lum;
  tint[2] *= lum;

  let sum = 0;
  for (let i = 0; i < 12; i++) sum += W[i];
  if (sum <= 1e-5) {
    W[D] = 1;
    sum = 1;
  }
  const inv = 1 / sum;
  for (let i = 0; i < 12; i++) W[i] *= inv;
}
const _ct = new Float32Array(3);

function makeTerrainMaterial(ctx: GameContext): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const texUniforms: Record<string, { value: THREE.Texture }> = {};
  LAYERS.forEach((name, i) => {
    const t = ctx.art.tex(name);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    texUniforms[`uSplat${i}`] = { value: t };
  });

  const samplerDecl = LAYERS.map((_, i) => `uniform sampler2D uSplat${i};`).join('\n');
  const comp = ['x', 'y', 'z', 'w'];
  const blend = LAYERS.map((_, i) => {
    const v = `vSplat${'ABC'[Math.floor(i / 4)]}.${comp[i % 4]}`;
    return `  splatCol += texture2D(uSplat${i}, vWXZ * ${SCALES[i].toFixed(3)}).rgb * ${v};`;
  }).join('\n');

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, texUniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 splatA;
attribute vec4 splatB;
attribute vec4 splatC;
varying vec4 vSplatA;
varying vec4 vSplatB;
varying vec4 vSplatC;
varying vec2 vWXZ;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vSplatA = splatA;
vSplatB = splatB;
vSplatC = splatC;
vWXZ = position.xz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
${samplerDecl}
varying vec4 vSplatA;
varying vec4 vSplatB;
varying vec4 vSplatC;
varying vec2 vWXZ;
float evHash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.y);
}
float evNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(evHash(i), evHash(i + vec2(1.0, 0.0)), f.x), mix(evHash(i + vec2(0.0, 1.0)), evHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`,
      )
      .replace(
        '#include <map_fragment>',
        `{
  vec3 splatCol = vec3(0.0);
${blend}
  float evMacro = evNoise(vWXZ * 0.043) * 0.6 + evNoise(vWXZ * 0.19 + 7.3) * 0.4;
  splatCol *= 0.7 + 0.6 * evMacro;
  diffuseColor.rgb *= splatCol;
}`,
      );
  };
  mat.customProgramCacheKey = () => 'evernight-terrain-splat';
  return mat;
}

/** Appends a triangle, flipping it if needed so it faces up. */
export function pushTriUp(idx: number[], pos: ArrayLike<number>, a: number, b: number, c: number): void {
  const ax = pos[a * 3], az = pos[a * 3 + 2];
  const e1x = pos[b * 3] - ax, e1z = pos[b * 3 + 2] - az;
  const e2x = pos[c * 3] - ax, e2z = pos[c * 3 + 2] - az;
  // y of (e1 × e2)
  const ny = e1z * e2x - e1x * e2z;
  if (ny >= 0) idx.push(a, b, c);
  else idx.push(a, c, b);
}

function surfaceMaterial(ctx: GameContext, tex: TexName, cache: Map<string, THREE.Material>): THREE.Material {
  let m = cache.get(tex);
  if (!m) {
    const base = ctx.art.mat(tex);
    m = base.clone();
    m.vertexColors = true;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
    m.polygonOffsetUnits = -2;
    if (typeof base.onBeforeCompile === 'function') m.onBeforeCompile = base.onBeforeCompile;
    if (typeof base.customProgramCacheKey === 'function') m.customProgramCacheKey = base.customProgramCacheKey;
    m.needsUpdate = true;
    cache.set(tex, m);
  }
  return m;
}

interface StripBuf {
  pos: number[];
  nor: number[];
  uv: number[];
  col: number[];
  idx: number[];
}
const newBuf = (): StripBuf => ({ pos: [], nor: [], uv: [], col: [], idx: [] });

function bufToMesh(buf: StripBuf, mat: THREE.Material, order: number): THREE.Mesh | null {
  if (buf.idx.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(buf.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
  g.setIndex(buf.idx);
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, mat);
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = order;
  return mesh;
}

const _n = new THREE.Vector3();
const _tint = new Float32Array(3);

function pushVert(buf: StripBuf, terrain: Terrain, x: number, z: number, lift: number, u: number, v: number, tintTab: Float32Array, shade = 1): number {
  const y = terrain.groundAt(x, z) + lift;
  terrain.normalAt(x, z, _n);
  buf.pos.push(x, y, z);
  buf.nor.push(_n.x, _n.y, _n.z);
  buf.uv.push(u, v);
  blendTint(tintTab, regionWeights(x, z, _rw), _tint);
  const lum = (0.86 + 0.28 * fbm2(x / 9, z / 9, 2, 51)) * shade;
  buf.col.push(_tint[0] * lum, _tint[1] * lum, _tint[2] * lum);
  return buf.pos.length / 3 - 1;
}

/** Cobble/flagstone ribbons along every road, kerbed with bright moss inside the swamp. */
function buildRoads(ctx: GameContext, terrain: Terrain, group: THREE.Group): void {
  const mats = new Map<string, THREE.Material>();
  const bufs: Record<RoadKind, StripBuf> = { cobble: newBuf(), flagstone: newBuf(), dirt: newBuf() };
  const kerb = newBuf();
  const ACROSS = 5;
  const KERB_TINT = new Float32Array(REGION_COUNT * 3);
  for (let i = 0; i < REGION_COUNT; i++) KERB_TINT.set([0.85, 1.5, 0.5], i * 3);

  terrain.roads.paths.forEach((path, roadIndex) => {
    const buf = bufs[path.def.kind];
    const n = path.x.length;
    const hw = path.def.halfWidth;
    const lift = 0.05 + (roadIndex % 5) * 0.009;
    const texScale = path.def.kind === 'flagstone' ? 1 / 4 : 1 / 3.2;
    let prevRow = -1;
    let prevKerbL = -1;
    let prevKerbR = -1;
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(n - 1, i + 1);
      let tx = path.x[i1] - path.x[i0];
      let tz = path.z[i1] - path.z[i0];
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      const cx = -tz;
      const cz = tx;
      const px = path.x[i];
      const pz = path.z[i];
      const wob = 1 + (noise2(path.s[i] / 6, roadIndex * 3.7, 61) - 0.5) * 0.22;
      const row = buf.pos.length / 3;
      for (let j = 0; j < ACROSS; j++) {
        const f = (j / (ACROSS - 1)) * 2 - 1;
        const off = f * hw * wob;
        pushVert(buf, terrain, px + cx * off, pz + cz * off, lift, (off + hw) * texScale, path.s[i] * texScale, ROAD_TINT, 1 - Math.abs(f) * 0.12);
      }
      if (prevRow >= 0) {
        for (let j = 0; j < ACROSS - 1; j++) {
          pushTriUp(buf.idx, buf.pos, prevRow + j, row + j, prevRow + j + 1);
          pushTriUp(buf.idx, buf.pos, prevRow + j + 1, row + j, row + j + 1);
        }
      }
      prevRow = row;

      // kerbs
      const inSwamp = path.def.kerb === true && Math.hypot(px - SWAMP.x, pz - SWAMP.z) < SWAMP_BASIN_R + 2;
      if (inSwamp) {
        const prof: [number, number][] = [[-0.05, 0.03], [0.1, 0.27], [0.75, 0.27], [1.25, -0.3]];
        const rows: number[] = [];
        for (const side of [-1, 1]) {
          const start = kerb.pos.length / 3;
          rows.push(start);
          for (let k = 0; k < prof.length; k++) {
            const off = side * (hw * wob + prof[k][0]);
            pushVert(kerb, terrain, px + cx * off, pz + cz * off, prof[k][1], k * 0.4, path.s[i] / 2.2, KERB_TINT, k === 0 ? 0.6 : k === 3 ? 0.7 : 1);
          }
        }
        const link = (a: number, b: number) => {
          for (let k = 0; k < prof.length - 1; k++) {
            pushTriUp(kerb.idx, kerb.pos, a + k, b + k, a + k + 1);
            pushTriUp(kerb.idx, kerb.pos, a + k + 1, b + k, b + k + 1);
          }
        };
        if (prevKerbL >= 0) {
          link(prevKerbL, rows[0]);
          link(prevKerbR, rows[1]);
        }
        prevKerbL = rows[0];
        prevKerbR = rows[1];
      } else {
        prevKerbL = prevKerbR = -1;
      }
    }
  });

  // plazas
  PLAZAS.forEach((p, pi) => {
    const buf = bufs[p.kind];
    const texScale = p.kind === 'flagstone' ? 1 / 4 : 1 / 3.2;
    const rings = [0.14, 0.3, 0.46, 0.62, 0.76, 0.89, 1.0];
    const sectors = 44;
    const lift = 0.085 + pi * 0.004;
    const centre = pushVert(buf, terrain, p.x, p.z, lift, p.x * texScale, p.z * texScale, ROAD_TINT);
    let prev = -1;
    for (let r = 0; r < rings.length; r++) {
      const start = buf.pos.length / 3;
      for (let s = 0; s < sectors; s++) {
        const a = (s / sectors) * Math.PI * 2;
        const wob = r === rings.length - 1 ? 1 + (noise2(s * 0.9, pi * 5.1, 71) - 0.5) * 0.14 : 1;
        const x = p.x + Math.sin(a) * p.r * rings[r] * wob;
        const z = p.z + Math.cos(a) * p.r * rings[r] * wob;
        pushVert(buf, terrain, x, z, lift, x * texScale, z * texScale, ROAD_TINT, r === rings.length - 1 ? 0.85 : 1);
      }
      for (let s = 0; s < sectors; s++) {
        const s1 = (s + 1) % sectors;
        if (prev < 0) pushTriUp(buf.idx, buf.pos, centre, start + s, start + s1);
        else {
          pushTriUp(buf.idx, buf.pos, prev + s, start + s, prev + s1);
          pushTriUp(buf.idx, buf.pos, prev + s1, start + s, start + s1);
        }
      }
      prev = start;
    }
  });

  const texOf: Record<RoadKind, TexName> = { cobble: 'cobble', flagstone: 'flagstone', dirt: 'dirt' };
  (Object.keys(bufs) as RoadKind[]).forEach((k) => {
    const mesh = bufToMesh(bufs[k], surfaceMaterial(ctx, texOf[k], mats), 1);
    if (mesh) group.add(mesh);
  });
  const kerbMesh = bufToMesh(kerb, surfaceMaterial(ctx, 'moss', mats), 1);
  if (kerbMesh) group.add(kerbMesh);
}

export function buildTerrainMesh(ctx: GameContext, terrain: Terrain): THREE.Group {
  const group = new THREE.Group();
  group.name = 'terrain';
  const mat = makeTerrainMaterial(ctx);

  const CH = 64;
  const CV = CH + 1;
  const chunks = GRID_N / CH;

  // shared index buffer
  const index = new Uint16Array(CH * CH * 6);
  let k = 0;
  for (let j = 0; j < CH; j++) {
    for (let i = 0; i < CH; i++) {
      const a = j * CV + i;
      const b = a + 1;
      const c = a + CV;
      const d = c + 1;
      index[k++] = a;
      index[k++] = c;
      index[k++] = b;
      index[k++] = b;
      index[k++] = c;
      index[k++] = d;
    }
  }
  const indexAttr = new THREE.BufferAttribute(index, 1);

  const W = new Float32Array(12);
  const tint = new Float32Array(3);

  for (let cz = 0; cz < chunks; cz++) {
    for (let cx = 0; cx < chunks; cx++) {
      // skip open sea
      let maxH = -Infinity;
      for (let j = 0; j < CV; j += 4) {
        for (let i = 0; i < CV; i += 4) {
          const hh = terrain.gridHeight(cx * CH + i, cz * CH + j);
          if (hh > maxH) maxH = hh;
        }
      }
      if (maxH < -5) continue;

      const pos = new Float32Array(CV * CV * 3);
      const nor = new Float32Array(CV * CV * 3);
      const col = new Float32Array(CV * CV * 3);
      const sA = new Uint8Array(CV * CV * 4);
      const sB = new Uint8Array(CV * CV * 4);
      const sC = new Uint8Array(CV * CV * 4);
      for (let j = 0; j < CV; j++) {
        const iz = cz * CH + j;
        const z = -HALF_SIZE + iz * CELL;
        for (let i = 0; i < CV; i++) {
          const ix = cx * CH + i;
          const x = -HALF_SIZE + ix * CELL;
          const v = j * CV + i;
          const h = terrain.gridHeight(ix, iz);
          pos[v * 3] = x;
          pos[v * 3 + 1] = h;
          pos[v * 3 + 2] = z;
          const hx = terrain.gridHeight(ix - 1, iz) - terrain.gridHeight(ix + 1, iz);
          const hz = terrain.gridHeight(ix, iz - 1) - terrain.gridHeight(ix, iz + 1);
          const inv = 1 / Math.sqrt(hx * hx + hz * hz + 4 * CELL * CELL);
          const ny = 2 * CELL * inv;
          nor[v * 3] = hx * inv;
          nor[v * 3 + 1] = ny;
          nor[v * 3 + 2] = hz * inv;
          computeSplat(terrain, x, z, h, ny, W, tint);
          col[v * 3] = tint[0];
          col[v * 3 + 1] = tint[1];
          col[v * 3 + 2] = tint[2];
          for (let q = 0; q < 4; q++) {
            sA[v * 4 + q] = Math.round(W[q] * 255);
            sB[v * 4 + q] = Math.round(W[4 + q] * 255);
            sC[v * 4 + q] = Math.round(W[8 + q] * 255);
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('splatA', new THREE.BufferAttribute(sA, 4, true));
      g.setAttribute('splatB', new THREE.BufferAttribute(sB, 4, true));
      g.setAttribute('splatC', new THREE.BufferAttribute(sC, 4, true));
      g.setIndex(indexAttr);
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  }

  buildRoads(ctx, terrain, group);
  return group;
}
