/** Small procedural geometry builder used for trees, rocks and decals. */
import * as THREE from 'three';

const _t = new THREE.Vector3();
const _ref = new THREE.Vector3();
const _n1 = new THREE.Vector3();
const _n2 = new THREE.Vector3();
const _d = new THREE.Vector3();
const _p = new THREE.Vector3();

export interface TubeOpts {
  /** Texture repeats around the circumference. */
  uRep?: number;
  /** Metres of length per texture repeat. */
  vScale?: number;
  /** Fluting: number of lobes, their depth (0..1) and twist per ring (radians). */
  lobes?: number;
  lobeAmp?: number;
  lobeTwist?: number;
}

export class Geo {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  idx: number[] = [];

  get count(): number {
    return this.pos.length / 3;
  }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, v);
    return this.pos.length / 3 - 1;
  }

  /** Generalised cylinder along a polyline. Faces point outward. */
  tube(pts: THREE.Vector3[], radii: number[], sides: number, o: TubeOpts = {}): void {
    const n = pts.length;
    const base = this.count;
    const uRep = o.uRep ?? 1;
    const vScale = o.vScale ?? 2;
    const lobes = o.lobes ?? 0;
    const lobeAmp = o.lobeAmp ?? 0;
    const lobeTwist = o.lobeTwist ?? 0;
    let vAcc = 0;
    for (let i = 0; i < n; i++) {
      _t.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
      if (Math.abs(_t.x) < 0.9) _ref.set(1, 0, 0);
      else _ref.set(0, 0, 1);
      _n1.crossVectors(_t, _ref).normalize();
      _n2.crossVectors(_t, _n1);
      if (i > 0) vAcc += pts[i].distanceTo(pts[i - 1]);
      for (let j = 0; j <= sides; j++) {
        const a = (j / sides) * Math.PI * 2;
        const lobe = lobes > 0 ? 1 + lobeAmp * Math.sin(lobes * a + lobeTwist * i) : 1;
        _d.copy(_n1).multiplyScalar(Math.cos(a)).addScaledVector(_n2, Math.sin(a));
        _p.copy(pts[i]).addScaledVector(_d, radii[i] * lobe);
        this.vert(_p.x, _p.y, _p.z, _d.x, _d.y, _d.z, (j / sides) * uRep, vAcc / vScale);
      }
    }
    const ring = sides + 1;
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < sides; j++) {
        const a = base + i * ring + j;
        const b = a + 1;
        const c = a + ring;
        const d = c + 1;
        this.idx.push(a, b, c, b, d, c);
      }
    }
  }

  /** A skirt of foliage: cone with a jagged, drooping hem. Apex at y1. */
  raggedCone(cx: number, cz: number, y0: number, y1: number, r: number, sides: number, droop: number, uRep: number, phase: number): void {
    const n = sides * 2;
    const base = this.count;
    const hgt = y1 - y0;
    for (let j = 0; j <= n; j++) {
      const a = (j / n) * Math.PI * 2 + phase;
      const outer = j % 2 === 0;
      const rr = outer ? r : r * 0.6;
      const sx = Math.sin(a);
      const sz = Math.cos(a);
      const len = Math.hypot(hgt, r);
      const nx = (sx * hgt) / len;
      const nz = (sz * hgt) / len;
      const ny = r / len;
      const u = (j / n) * uRep;
      this.vert(cx + sx * rr, outer ? y0 - droop : y0 + droop * 0.4, cz + sz * rr, nx, ny, nz, u, 0);
      this.vert(cx, y1, cz, nx * 0.5, 0.85, nz * 0.5, u, 1);
    }
    for (let j = 0; j < n; j++) {
      const a = base + j * 2;
      this.idx.push(a, a + 2, a + 1);
    }
  }

  /**
   * A flat card visible from both sides with one shared normal (so both faces
   * are lit alike under a single-sided material). `base` is the bottom centre.
   */
  card(base: THREE.Vector3, right: THREE.Vector3, up: THREE.Vector3, w: number, h: number, normal: THREE.Vector3, u0 = 0, v0 = 0, u1 = 1, v1 = 1): void {
    const hw = w / 2;
    const nx = normal.x, ny = normal.y, nz = normal.z;
    const a = this.vert(base.x - right.x * hw, base.y - right.y * hw, base.z - right.z * hw, nx, ny, nz, u0, v0);
    const b = this.vert(base.x + right.x * hw, base.y + right.y * hw, base.z + right.z * hw, nx, ny, nz, u1, v0);
    const c = this.vert(base.x + right.x * hw + up.x * h, base.y + right.y * hw + up.y * h, base.z + right.z * hw + up.z * h, nx, ny, nz, u1, v1);
    const d = this.vert(base.x - right.x * hw + up.x * h, base.y - right.y * hw + up.y * h, base.z - right.z * hw + up.z * h, nx, ny, nz, u0, v1);
    this.idx.push(a, b, c, a, c, d, a, c, b, a, d, c);
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}
