/**
 * Prop builder: primitives with world-scaled UVs, baked vertex tint / fake AO,
 * noise wobble, and per-material merging so a finished prop is a handful of
 * draw calls.
 *
 * Conventions: Y up, metres, prop "front" faces +Z. Primitives sit with their
 * BASE at p.y unless noted. Everything is authored at scale 1; the builder
 * scales positions, colliders, lights and anchors at build() and keeps texel
 * density constant by scaling UVs with it.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuiltProp, Collider, LightSource } from '../core/contracts';
import { mulberry32, noise2 } from '../core/rng';
import type { InternalMatOpts } from './materials';
import type { AnyTex } from './textures';

export interface P {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  /** Parent matrix applied after the local placement. */
  m?: THREE.Matrix4;
  /** sRGB colour multiplied into the texture (baked in vertex colours). */
  tint?: number;
  /** 0..1 darkening toward the bottom of the piece (grime / contact shadow). */
  ao?: number;
  /** 0..1 darkening toward the top (under eaves). */
  aoTop?: number;
  /** Metres per texture tile. */
  tile?: number;
  /** Noise displacement amplitude in metres, and its frequency. */
  wob?: number;
  wobF?: number;
  /** Sideways bend that grows with height squared: [dx, dz] at the top. */
  bend?: [number, number];
  /** Explicit UV offset (tiles); random per piece when omitted. */
  uvo?: [number, number];
  /** Rotate the texture a quarter turn (horizontal planks etc). */
  swap?: boolean;
  /** Large-scale vertex-colour mottling amount (default 0.22). */
  dirt?: number;
  /** Box only: keep the bottom face. */
  bottom?: boolean;
}

export type ArchKind = 'gothic' | 'round' | 'rect';

/** What the builder needs from the art module. */
export interface PropLib {
  mat(name: AnyTex, opts?: InternalMatOpts): THREE.Material;
  flame(blue: boolean): THREE.Material;
  glowSprite(color: number, opacity: number): THREE.SpriteMaterial;
  /** Art clock in seconds (advances with ArtAPI.update). */
  clock: { t: number };
}

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export function M4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): THREE.Matrix4 {
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  return new THREE.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
}

function matrixOf(p: P): THREE.Matrix4 {
  const local = M4(p.x ?? 0, p.y ?? 0, p.z ?? 0, p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, p.sx ?? 1, p.sy ?? 1, p.sz ?? 1);
  return p.m ? p.m.clone().multiply(local) : local;
}

const n3 = (x: number, y: number, z: number, seed: number): number => noise2(x + y * 0.71 + 13.7, z - y * 0.53 + 7.1, seed);

/** Outline of an arch/window opening as [x,y] points from bottom-left, over the top, to bottom-right. Base centre at origin. */
export function archPts(w: number, h: number, kind: ArchKind, n = 6): [number, number][] {
  const hw = w / 2;
  const pts: [number, number][] = [[-hw, 0]];
  if (kind === 'rect') {
    pts.push([-hw, h], [hw, h], [hw, 0]);
    return pts;
  }
  if (kind === 'round') {
    const ys = Math.max(0, h - hw);
    for (let i = 0; i <= n * 2; i++) {
      const a = Math.PI - (i / (n * 2)) * Math.PI;
      pts.push([Math.cos(a) * hw, ys + Math.sin(a) * (h - ys)]);
    }
  } else {
    const rise = Math.min(h * 0.75, w * 0.95);
    const ys = h - rise;
    // Pointed arch: two arcs struck from the opposite springing points, squashed to the wanted rise.
    const k = rise / (w * 0.866);
    for (let i = 0; i <= n; i++) {
      const a = Math.PI - (i / n) * (Math.PI / 3);
      pts.push([hw + Math.cos(a) * w, ys + Math.sin(a) * w * k]);
    }
    for (let i = 1; i <= n; i++) {
      const a = Math.PI / 3 - (i / n) * (Math.PI / 3);
      pts.push([-hw + Math.cos(a) * w, ys + Math.sin(a) * w * k]);
    }
  }
  pts.push([hw, 0]);
  return pts;
}

export class Builder {
  readonly S: number;
  readonly rng: () => number;
  readonly lit: boolean;
  tile = 2.5;
  colliders: Collider[] = [];
  lights: LightSource[] = [];
  anchors: Record<string, THREE.Vector3> = {};
  private buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private extras: THREE.Object3D[] = [];
  private seed: number;

  constructor(readonly lib: PropLib, scale: number, seed: number, lit: boolean) {
    this.S = scale;
    this.seed = seed;
    this.rng = mulberry32(seed * 7919 + 17);
    this.lit = lit;
  }

  /** Random in [a,b). */
  r(a = 0, b = 1): number {
    return a + this.rng() * (b - a);
  }

  /** Prop material (vertex colours on). */
  m(name: AnyTex, opts: InternalMatOpts = {}): THREE.Material {
    return this.lib.mat(name, { ...opts, vertexColors: true });
  }

  // ───────────── core ─────────────

  private uvScale(p: P): number {
    return this.S / (p.tile ?? this.tile);
  }

  private uvOff(p: P): [number, number] {
    return p.uvo ?? [Math.floor(this.rng() * 16) / 16, Math.floor(this.rng() * 16) / 16];
  }

  /** Adds a finished geometry (UVs final) to a material bucket, baking placement, wobble and colour. */
  add(mat: THREE.Material, geo: THREE.BufferGeometry, p: P = {}): void {
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const count = pos.count;
    if (!geo.index) {
      const idx = new Uint32Array(count);
      for (let i = 0; i < count; i++) idx[i] = i;
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
    }
    geo.morphAttributes = {};
    geo.clearGroups();

    if (p.swap) {
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
    }

    // Local-space bounds drive bend + AO gradients.
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < count; i++) {
      const y = pos.getY(i);
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const span = Math.max(1e-4, y1 - y0);

    if (p.bend) {
      for (let i = 0; i < count; i++) {
        const t = (pos.getY(i) - y0) / span;
        pos.setX(i, pos.getX(i) + p.bend[0] * t * t);
        pos.setZ(i, pos.getZ(i) + p.bend[1] * t * t);
      }
    }

    const col = new Float32Array(count * 3);
    _c.setHex(p.tint ?? 0xffffff);
    const ao = p.ao ?? 0;
    const aoTop = p.aoTop ?? 0;
    for (let i = 0; i < count; i++) {
      const t = (pos.getY(i) - y0) / span;
      const k = (1 - ao * (1 - t) * (1 - t)) * (1 - aoTop * t * t);
      col[i * 3] = _c.r * k;
      col[i * 3 + 1] = _c.g * k;
      col[i * 3 + 2] = _c.b * k;
    }

    geo.applyMatrix4(matrixOf(p));

    const wob = p.wob ?? 0;
    if (wob > 0) {
      const f = p.wobF ?? 0.6;
      const sd = this.seed;
      for (let i = 0; i < count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        pos.setXYZ(
          i,
          x + (n3(x * f, y * f, z * f, sd + 1) - 0.5) * 2 * wob,
          y + (n3(x * f, y * f, z * f, sd + 2) - 0.5) * wob,
          z + (n3(x * f, y * f, z * f, sd + 3) - 0.5) * 2 * wob,
        );
      }
    }

    const dirt = p.dirt ?? 0.22;
    if (dirt > 0) {
      const sd = this.seed + 40;
      for (let i = 0; i < count; i++) {
        const k = 1 + (n3(pos.getX(i) * 0.45, pos.getY(i) * 0.45, pos.getZ(i) * 0.45, sd) - 0.5) * 2 * dirt;
        col[i * 3] *= k;
        col[i * 3 + 1] *= k;
        col[i * 3 + 2] *= k;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));

    let list = this.buckets.get(mat);
    if (!list) this.buckets.set(mat, (list = []));
    list.push(geo);
  }

  /** Adds a non-merged child (animated or separately transformable). Authored at scale 1. */
  child(obj: THREE.Object3D): void {
    this.extras.push(obj);
  }

  // ───────────── primitives ─────────────

  /** Box with its base centre at p; UVs follow world size on every face. */
  box(mat: THREE.Material, w: number, h: number, d: number, p: P = {}): void {
    const k = this.uvScale(p);
    const [ou, ov] = this.uvOff(p);
    const hw = w / 2;
    const hd = d / 2;
    const P_: number[] = [];
    const N: number[] = [];
    const U: number[] = [];
    const I: number[] = [];
    const face = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number, nx: number, ny: number, nz: number, uw: number, vh: number, u0: number, v0: number): void => {
      const b = P_.length / 3;
      P_.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      N.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
      U.push(u0 * k + ou, v0 * k + ov, (u0 + uw) * k + ou, v0 * k + ov, (u0 + uw) * k + ou, (v0 + vh) * k + ov, u0 * k + ou, (v0 + vh) * k + ov);
      I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    // +Z, -Z, +X, -X, +Y, -Y  (a = bottom-left, b = bottom-right, c = top-right, d = top-left as seen from outside)
    face(-hw, 0, hd, hw, 0, hd, hw, h, hd, -hw, h, hd, 0, 0, 1, w, h, 0, 0);
    face(hw, 0, -hd, -hw, 0, -hd, -hw, h, -hd, hw, h, -hd, 0, 0, -1, w, h, w + d, 0);
    face(hw, 0, hd, hw, 0, -hd, hw, h, -hd, hw, h, hd, 1, 0, 0, d, h, w, 0);
    face(-hw, 0, -hd, -hw, 0, hd, -hw, h, hd, -hw, h, -hd, -1, 0, 0, d, h, w * 2 + d, 0);
    face(-hw, h, hd, hw, h, hd, hw, h, -hd, -hw, h, -hd, 0, 1, 0, w, d, 0, h);
    if (p.bottom) face(-hw, 0, -hd, hw, 0, -hd, hw, 0, hd, -hw, 0, hd, 0, -1, 0, w, d, 0, h + d);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    this.add(mat, g, p);
  }

  /** Box centred on p. */
  boxC(mat: THREE.Material, w: number, h: number, d: number, p: P = {}): void {
    const local = M4(0, -h / 2, 0);
    this.box(mat, w, h, d, { ...p, bottom: true, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sx: 1, sy: 1, sz: 1, m: matrixOf(p).multiply(local) });
  }

  /** Cylinder / frustum / cone with its base centre at p. cap: which ends to close. */
  cyl(mat: THREE.Material, rTop: number, rBot: number, h: number, seg: number, p: P = {}, cap: 'both' | 'top' | 'none' = 'top', hseg = 1): void {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, hseg, cap === 'none');
    g.translate(0, h / 2, 0);
    const k = this.uvScale(p);
    const [ou, ov] = this.uvOff(p);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const side = (seg + 1) * (hseg + 1);
    const rAvg = Math.max(rTop, rBot);
    const uRep = Math.max(1, Math.round(Math.PI * 2 * rAvg * k));
    const slant = Math.hypot(h, rBot - rTop);
    for (let i = 0; i < uv.count; i++) {
      if (i < side) uv.setXY(i, uv.getX(i) * uRep + ou, uv.getY(i) * slant * k + ov);
      else uv.setXY(i, (uv.getX(i) - 0.5) * 2 * rAvg * k + ou, (uv.getY(i) - 0.5) * 2 * rAvg * k + ov);
    }
    if (cap === 'top' && rBot > 0) {
      // Drop the bottom cap: it is the last (seg * 3) indices.
      const idx = g.index!;
      const keep = idx.count - seg * 3;
      g.setIndex(Array.from(idx.array as ArrayLike<number>).slice(0, keep));
    }
    this.add(mat, g, p);
  }

  cone(mat: THREE.Material, r: number, h: number, seg: number, p: P = {}, hseg = 1): void {
    this.cyl(mat, 0, r, h, seg, p, 'none', hseg);
  }

  /** Surface of revolution from a [radius, y] profile (bottom → top), smooth outward normals. */
  lathe(mat: THREE.Material, prof: [number, number][], seg: number, p: P = {}): void {
    const k = this.uvScale(p);
    const [ou, ov] = this.uvOff(p);
    const n = prof.length;
    let rMax = 0;
    const len: number[] = [0];
    for (let j = 0; j < n; j++) {
      rMax = Math.max(rMax, prof[j][0]);
      if (j > 0) len.push(len[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]));
    }
    const uRep = Math.max(1, Math.round(Math.PI * 2 * rMax * k));
    const pos: number[] = [];
    const nor: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j < n; j++) {
      const a = prof[Math.max(0, j - 1)];
      const b = prof[Math.min(n - 1, j + 1)];
      let nr = b[1] - a[1];
      let ny = -(b[0] - a[0]);
      const nl = Math.hypot(nr, ny) || 1;
      nr /= nl;
      ny /= nl;
      for (let i = 0; i <= seg; i++) {
        const th = (i / seg) * Math.PI * 2;
        const sn = Math.sin(th);
        const cs = Math.cos(th);
        pos.push(prof[j][0] * sn, prof[j][1], prof[j][0] * cs);
        nor.push(nr * sn, ny, nr * cs);
        uvs.push((i / seg) * uRep + ou, len[j] * k + ov);
      }
    }
    for (let j = 0; j < n - 1; j++) {
      for (let i = 0; i < seg; i++) {
        const a = j * (seg + 1) + i;
        const b = a + 1;
        const c = b + seg + 1;
        const d = a + seg + 1;
        idx.push(a, b, c, a, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    this.add(mat, g, p);
  }

  /** Sphere centred on p. */
  sphere(mat: THREE.Material, r: number, wseg: number, hseg: number, p: P = {}): void {
    const g = new THREE.SphereGeometry(r, wseg, hseg);
    this.scaleUV(g, Math.max(1, Math.round(Math.PI * 2 * r * this.uvScale(p))), Math.max(0.5, Math.PI * r * this.uvScale(p)), p);
    this.add(mat, g, p);
  }

  /** Lumpy faceted rock centred on p. */
  rock(mat: THREE.Material, r: number, p: P = {}, detail = 1): void {
    const g = new THREE.IcosahedronGeometry(r, detail);
    this.scaleUV(g, Math.max(1, Math.round(Math.PI * 2 * r * this.uvScale(p))), Math.max(0.5, Math.PI * r * this.uvScale(p)), p);
    this.add(mat, g, { wob: r * 0.28, wobF: 1.4 / r, ...p });
  }

  /** Torus: lies in the XY plane (axis Z) unless rotated. */
  torus(mat: THREE.Material, R: number, r: number, seg: number, tubeSeg: number, p: P = {}, arc = Math.PI * 2): void {
    const g = new THREE.TorusGeometry(R, r, tubeSeg, seg, arc);
    const k = this.uvScale(p);
    this.scaleUV(g, Math.max(1, Math.round(arc * R * k)), Math.max(1, Math.round(Math.PI * 2 * r * k)), p);
    this.add(mat, g, p);
  }

  private scaleUV(g: THREE.BufferGeometry, su: number, sv: number, p: P): void {
    const [ou, ov] = this.uvOff(p);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su + ou, uv.getY(i) * sv + ov);
  }

  /** Flat quad centred on p facing +Z with 0..1 UVs (windows, signs, cut-out cards). tiled → world-scaled UVs instead. */
  quad(mat: THREE.Material, w: number, h: number, p: P = {}, tiled = false): void {
    const g = new THREE.PlaneGeometry(w, h);
    if (tiled) {
      const k = this.uvScale(p);
      this.scaleUV(g, w * k, h * k, p);
    }
    this.add(mat, g, { dirt: tiled ? undefined : 0, ...p });
  }

  /** Disc centred on p facing +Z, 0..1 UVs. */
  disc(mat: THREE.Material, r: number, seg: number, p: P = {}, tiled = false): void {
    const g = new THREE.CircleGeometry(r, seg);
    if (tiled) {
      const k = this.uvScale(p);
      this.scaleUV(g, 2 * r * k, 2 * r * k, p);
    }
    this.add(mat, g, { dirt: tiled ? undefined : 0, ...p });
  }

  /** Flat arch-shaped panel (base centre at p, facing +Z) with 0..1 UVs across its bounding box — glowing windows and doors. */
  archPanel(mat: THREE.Material, w: number, h: number, kind: ArchKind, p: P = {}, tiled = false): void {
    const pts = archPts(w, h, kind);
    const k = this.uvScale(p);
    const [ou, ov] = tiled ? this.uvOff(p) : [0, 0];
    const pos: number[] = [0, h * 0.4, 0];
    const uvs: number[] = tiled ? [ou, h * 0.4 * k + ov] : [0.5, 0.4];
    const idx: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      pos.push(pts[i][0], pts[i][1], 0);
      if (tiled) uvs.push(pts[i][0] * k + ou, pts[i][1] * k + ov);
      else uvs.push(pts[i][0] / w + 0.5, pts[i][1] / h);
      // outline runs clockwise seen from +Z (left, over the top, right) → fan it reversed for CCW
      if (i > 0) idx.push(0, i + 1, i);
    }
    idx.push(0, 1, pts.length);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.add(mat, g, { dirt: tiled ? undefined : 0, ...p });
  }

  /**
   * Chunky frame following an outline in the XY plane: a rectangular bar of
   * width t (outward from the outline) and depth dep (toward +Z). closed joins the ends.
   */
  band(mat: THREE.Material, pts: [number, number][], t: number, dep: number, p: P = {}, closed = false): void {
    const k = this.uvScale(p);
    const [ou, ov] = this.uvOff(p);
    const n = pts.length;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    // signed area → which side is "outside"
    let area = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      area += a[0] * b[1] - b[0] * a[1];
    }
    const sgn = area > 0 ? 1 : -1;
    let run = 0;
    const ring = closed ? n + 1 : n;
    for (let ii = 0; ii < ring; ii++) {
      const i = ii % n;
      const prev = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
      const next = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      let tx = next[0] - prev[0];
      let ty = next[1] - prev[1];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      const nx = ty * sgn;
      const ny = -tx * sgn;
      if (ii > 0) {
        const q = pts[(ii - 1) % n];
        run += Math.hypot(pts[i][0] - q[0], pts[i][1] - q[1]);
      }
      const ix = pts[i][0];
      const iy = pts[i][1];
      const ox = ix + nx * t;
      const oy = iy + ny * t;
      const u = run * k + ou;
      // 4 verts per section, duplicated per face strip so shading stays hard: inner side, front, outer side
      pos.push(ix, iy, 0, ix, iy, dep, ix, iy, dep, ox, oy, dep, ox, oy, dep, ox, oy, 0);
      uvs.push(u, ov, u, dep * k + ov, u, dep * k + ov, u, (dep + t) * k + ov, u, (dep + t) * k + ov, u, (dep * 2 + t) * k + ov);
    }
    for (let i = 0; i < ring - 1; i++) {
      for (let s = 0; s < 3; s++) {
        const a = i * 6 + s * 2;
        const b = a + 1;
        const c = b + 6;
        const d = a + 6;
        if (sgn < 0) idx.push(a, b, c, a, c, d);
        else idx.push(a, c, b, a, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.add(mat, g, p);
  }

  /** Triangular gable wall facing +Z, base centre at p, apex at height h. */
  gable(mat: THREE.Material, w: number, h: number, p: P = {}): void {
    const k = this.uvScale(p);
    const [ou, ov] = this.uvOff(p);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, 0, h, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([ou, ov, w * k + ou, ov, (w / 2) * k + ou, h * k + ov], 2));
    g.setIndex([0, 1, 2]);
    this.add(mat, g, p);
  }

  /**
   * Gabled roof: ridge along local X, eaves along ±Z. w = ridge length, d = span,
   * h = rise, over = overhang past the walls. Base (wall-top level) at p.
   */
  roof(mat: THREE.Material, w: number, d: number, h: number, over: number, p: P = {}, thick = 0.16): void {
    const parent = matrixOf(p);
    const a = Math.atan2(h, d / 2);
    const run = d / 2 + over;
    const L = run / Math.cos(a);
    const inner: P = { tint: p.tint, ao: 0, aoTop: 0, tile: p.tile, dirt: p.dirt, wob: p.wob, wobF: p.wobF };
    for (let s = 0; s < 2; s++) {
      const flip = M4(0, 0, 0, 0, s * Math.PI, 0);
      // slab centred mid-slope, its underside on the roof plane
      const midZ = run / 2;
      const midY = h - midZ * Math.tan(a);
      const local = M4(0, midY, midZ, a, 0, 0);
      this.box(mat, w + over * 2, thick, L, { ...inner, bottom: true, m: parent.clone().multiply(flip).multiply(local) });
    }
    // ridge cap
    this.box(mat, w + over * 2 + 0.1, 0.14, 0.34, { ...inner, tint: p.tint ?? 0xb0b0b0, m: parent, y: h + thick * 0.6 });
  }

  /** Extruded 2D shape (XY plane, depth toward +Z), world-scaled UVs. */
  extrude(mat: THREE.Material, shape: THREE.Shape, depth: number, p: P = {}, curveSegments = 8): void {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments });
    const k = this.uvScale(p);
    this.scaleUV(g, k, k, p);
    this.add(mat, g, p);
  }

  /** A scatter of cut-out leaf cards hugging a wall plane that faces +Z in p's frame. */
  ivy(mat: THREE.Material, w: number, h: number, count: number, p: P = {}): void {
    const parent = matrixOf(p);
    for (let i = 0; i < count; i++) {
      const t = this.rng();
      const s = this.r(1.1, 1.9);
      // climbs: wide at the bottom, thinning toward the top
      const y = t * t * h + s * 0.35;
      const x = (this.rng() - 0.5) * w * (1 - t * 0.6);
      const g = 0.75 + this.rng() * 0.5;
      const tint = new THREE.Color(0.75 * g, g, 0.7 * g).getHex();
      this.quad(mat, s, s, { m: parent, x, y, z: 0.06 + this.rng() * 0.1, rz: this.r(-3.1, 3.1), rx: this.r(-0.12, 0.12), ry: this.r(-0.15, 0.15), tint });
    }
  }

  // ───────────── gameplay metadata ─────────────

  circle(x: number, z: number, r: number, top?: number): void {
    this.colliders.push({ type: 'circle', x, z, r, top });
  }

  rect(x: number, z: number, hx: number, hz: number, rot = 0, top?: number): void {
    this.colliders.push({ type: 'box', x, z, hx, hz, rot, top });
  }

  light(x: number, y: number, z: number, color: number, intensity: number, range: number, flicker = false): void {
    if (!this.lit) return;
    this.lights.push({ position: new THREE.Vector3(x, y, z), color, intensity, range, flicker });
  }

  anchor(name: string, x: number, y: number, z: number): void {
    this.anchors[name] = new THREE.Vector3(x, y, z);
  }

  /** Animated flame cards + halo at a point (skipped when the prop is unlit). */
  flame(x: number, y: number, z: number, size: number, blue = false): void {
    if (!this.lit) return;
    const mesh = new THREE.Mesh(flameGeometry(), this.lib.flame(blue));
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(size);
    mesh.renderOrder = 2;
    const ph = this.rng() * 100;
    const clock = this.lib.clock;
    const base = size * this.S;
    mesh.onBeforeRender = () => {
      const t = clock.t + ph;
      const f = 1 + 0.16 * Math.sin(t * 13.1) + 0.1 * Math.sin(t * 23.7 + 1.3) + 0.06 * Math.sin(t * 41.3);
      mesh.scale.set(base * (1.04 - (f - 1) * 0.5), base * f, base * (1.04 - (f - 1) * 0.5));
      mesh.rotation.y = t * 1.7;
      mesh.rotation.z = 0.07 * Math.sin(t * 7.3);
    };
    this.extras.push(mesh);
    const halo = new THREE.Sprite(this.lib.glowSprite(blue ? 0x5a9cff : 0xff8a2a, 0.55));
    halo.position.set(x, y + size * 0.45, z);
    halo.scale.setScalar(size * 3.6);
    halo.renderOrder = 1;
    this.extras.push(halo);
  }

  /** Soft additive halo sprite (lit windows, portals, embers). */
  halo(x: number, y: number, z: number, size: number, color: number, opacity = 0.5): void {
    if (!this.lit) return;
    const s = new THREE.Sprite(this.lib.glowSprite(color, opacity));
    s.position.set(x, y, z);
    s.scale.setScalar(size);
    s.renderOrder = 1;
    this.extras.push(s);
  }

  // ───────────── finish ─────────────

  /** Merges every bucket into one mesh per material and returns an Object3D authored at scale S. */
  group(name: string): THREE.Group {
    const S = this.S;
    const root = new THREE.Group();
    root.name = name;
    for (const [mat, geos] of this.buckets) {
      const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
      if (!merged) continue;
      if (geos.length > 1) for (const g of geos) g.dispose();
      if (S !== 1) merged.scale(S, S, S);
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.name = mat.name;
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
    }
    this.buckets.clear();
    for (const o of this.extras) {
      o.position.multiplyScalar(S);
      o.scale.multiplyScalar(S);
      root.add(o);
    }
    this.extras = [];
    return root;
  }

  build(name: string): BuiltProp {
    const S = this.S;
    const object = this.group(name);
    for (const c of this.colliders) {
      c.x *= S;
      c.z *= S;
      if (c.r !== undefined) c.r *= S;
      if (c.hx !== undefined) c.hx *= S;
      if (c.hz !== undefined) c.hz *= S;
      if (c.top !== undefined) c.top *= S;
    }
    for (const l of this.lights) {
      l.position.multiplyScalar(S);
      l.range *= Math.max(1, Math.sqrt(S));
    }
    for (const k of Object.keys(this.anchors)) this.anchors[k].multiplyScalar(S);
    return { object, colliders: this.colliders, lights: this.lights, anchors: this.anchors };
  }
}

let _flameGeo: THREE.BufferGeometry | null = null;
/** Two crossed unit quads standing on their base — shared by every flame. */
function flameGeometry(): THREE.BufferGeometry {
  if (_flameGeo) return _flameGeo;
  const a = new THREE.PlaneGeometry(0.8, 1);
  a.translate(0, 0.5, 0);
  const b = a.clone().rotateY(Math.PI / 2);
  _flameGeo = mergeGeometries([a, b], false)!;
  return _flameGeo;
}
