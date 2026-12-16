/**
 * Low-poly geometry helpers for character parts.
 *
 * Everything returned here has position / normal / uv so the grainy art
 * textures show, and can be fed straight into merge(). Characters face -Z,
 * their right side is +X.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = readonly [number, number, number];
export type Geo = THREE.BufferGeometry;

export interface Xf {
  p?: V3;
  /** Euler XYZ, radians. */
  r?: V3;
  s?: V3 | number;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const TAU = Math.PI * 2;

/** Reverses triangle winding in place (needed after mirroring). */
export function flipWinding(geo: Geo): Geo {
  const index = geo.getIndex();
  if (index) {
    const a = index.array as Uint16Array | Uint32Array;
    for (let i = 0; i < a.length; i += 3) {
      const t = a[i + 1];
      a[i + 1] = a[i + 2];
      a[i + 2] = t;
    }
    index.needsUpdate = true;
    return geo;
  }
  for (const name of Object.keys(geo.attributes)) {
    const attr = geo.getAttribute(name) as THREE.BufferAttribute;
    const n = attr.itemSize;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < attr.count; i += 3) {
      const b = (i + 1) * n;
      const c = (i + 2) * n;
      for (let k = 0; k < n; k++) {
        const t = arr[b + k];
        arr[b + k] = arr[c + k];
        arr[c + k] = t;
      }
    }
    attr.needsUpdate = true;
  }
  return geo;
}

/** Applies scale → rotation → translation in place. Handles mirrored scales. */
export function xf(geo: Geo, t?: Xf): Geo {
  if (!t) return geo;
  const s = t.s;
  if (s === undefined) _s.set(1, 1, 1);
  else if (typeof s === 'number') _s.set(s, s, s);
  else _s.set(s[0], s[1], s[2]);
  if (t.r) _e.set(t.r[0], t.r[1], t.r[2], 'XYZ');
  else _e.set(0, 0, 0, 'XYZ');
  _q.setFromEuler(_e);
  if (t.p) _p.set(t.p[0], t.p[1], t.p[2]);
  else _p.set(0, 0, 0);
  _m.compose(_p, _q, _s);
  geo.applyMatrix4(_m);
  if (_s.x * _s.y * _s.z < 0) flipWinding(geo);
  return geo;
}

/** Scales (and offsets) UVs so texel density stays chunky on small parts. */
export function uv(geo: Geo, su: number, sv = su, ou = 0, ov = 0): Geo {
  const a = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!a) return geo;
  for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * su + ou, a.getY(i) * sv + ov);
  a.needsUpdate = true;
  return geo;
}

/** Collapses every UV onto one texel (used for solid glow colours). */
export function uvPoint(geo: Geo, u = 0.5, v = 0.5): Geo {
  const a = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!a) return geo;
  for (let i = 0; i < a.count; i++) a.setXY(i, u, v);
  a.needsUpdate = true;
  return geo;
}

/** Moves vertices through fn and rebuilds normals. */
export function deform(geo: Geo, fn: (v: THREE.Vector3) => void, keepNormals = false): Geo {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    fn(v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  if (!keepNormals) geo.computeVertexNormals();
  return geo;
}

/**
 * Surface of revolution about Y. profile is [radius, y] pairs listed bottom → top
 * (that order gives outward-facing triangles). phi 0 is +Z (the back), PI is the front.
 */
export function lathe(profile: readonly (readonly [number, number])[], segs = 10, phiStart = 0, phiLen = TAU): Geo {
  const pts = profile.map((p) => new THREE.Vector2(Math.max(p[0], 0.0001), p[1]));
  return new THREE.LatheGeometry(pts, segs, phiStart, phiLen);
}

/** Lathe with an opening of `gap` radians centred on the front (-Z). */
export function latheOpenFront(profile: readonly (readonly [number, number])[], segs: number, gap: number): Geo {
  return lathe(profile, segs, Math.PI + gap / 2, TAU - gap);
}

/** Lathe panel covering ±half radians around the back (+Z) or the front (-Z). */
export function lathePanel(profile: readonly (readonly [number, number])[], segs: number, half: number, front = false): Geo {
  return lathe(profile, segs, (front ? Math.PI : 0) - half, half * 2);
}

/** Tapered cylinder hanging from the origin down to y = -len. */
export function tube(rTop: number, rBot: number, len: number, segs = 8, open = false): Geo {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, segs, 1, open);
  g.translate(0, -len / 2, 0);
  return g;
}

/** Tapered cylinder standing on the origin up to y = h. */
export function cyl(rBot: number, rTop: number, h: number, segs = 8, open = false): Geo {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, segs, 1, open);
  g.translate(0, h / 2, 0);
  return g;
}

export function box(w: number, h: number, d: number): Geo {
  return new THREE.BoxGeometry(w, h, d);
}

/** Box with independent top / bottom footprints, centred on the origin. Reads as a bevelled block. */
export function tbox(wTop: number, dTop: number, wBot: number, dBot: number, h: number): Geo {
  const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, h, 4, 1, false);
  g.rotateY(Math.PI / 4);
  return deform(g, (v) => {
    const top = v.y > 0;
    v.x *= top ? wTop : wBot;
    v.z *= top ? dTop : dBot;
  });
}

export function ball(r: number, ws = 8, hs = 6): Geo {
  return new THREE.SphereGeometry(r, ws, hs);
}

/**
 * Partial sphere shell. gap opens a wedge centred on the front (-Z);
 * thetaStart/thetaLen cut it vertically (0 = top pole).
 */
export function shell(r: number, ws: number, hs: number, gap = 0, thetaStart = 0, thetaLen = Math.PI): Geo {
  return new THREE.SphereGeometry(r, ws, hs, Math.PI * 1.5 + gap / 2, TAU - gap, thetaStart, thetaLen);
}

/** Cone standing on the origin, apex at y = h. */
export function cone(r: number, h: number, segs = 6): Geo {
  const g = new THREE.ConeGeometry(r, h, segs, 1, false);
  g.translate(0, h / 2, 0);
  return g;
}

/** Flat disc facing -Z. */
export function disc(r: number, segs = 8): Geo {
  const g = new THREE.CircleGeometry(r, segs);
  g.rotateY(Math.PI);
  return g;
}

/** Ring of a torus lying in the XZ plane. */
export function ring(R: number, r: number, segs = 10, sides = 5): Geo {
  const g = new THREE.TorusGeometry(R, r, sides, segs);
  g.rotateX(Math.PI / 2);
  return g;
}

/**
 * Sweeps a polygon ring along a polyline — horns, ribs, claws, bones, tails.
 * radii is per-point (or one number). squash flattens the ring along its binormal.
 */
export function sweep(path: readonly V3[], radii: number | readonly number[], sides = 5, squash = 1, caps = true): Geo {
  const n = path.length;
  const pts = path.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const rad = (i: number) => (typeof radii === 'number' ? radii : radii[Math.min(i, radii.length - 1)]);
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  // Initial normal: any vector perpendicular to the first tangent.
  T.subVectors(pts[1], pts[0]).normalize();
  N.set(1, 0, 0);
  if (Math.abs(T.x) > 0.9) N.set(0, 0, 1);
  N.addScaledVector(T, -N.dot(T)).normalize();
  let len = 0;
  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(i - 1, 0)];
    const b = pts[Math.min(i + 1, n - 1)];
    T.subVectors(b, a).normalize();
    tangents.push(T.clone());
    N.addScaledVector(T, -N.dot(T)).normalize();
    B.crossVectors(T, N).normalize();
    if (i > 0) len += pts[i].distanceTo(pts[i - 1]);
    const r = rad(i);
    for (let s = 0; s <= sides; s++) {
      const ang = (s / sides) * TAU;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      tmp.copy(pts[i]).addScaledVector(N, c * r).addScaledVector(B, sn * r * squash);
      pos.push(tmp.x, tmp.y, tmp.z);
      tmp.set(0, 0, 0).addScaledVector(N, c * squash).addScaledVector(B, sn).normalize();
      nor.push(tmp.x, tmp.y, tmp.z);
      uvs.push(s / sides, len);
    }
  }
  const ringN = sides + 1;
  for (let i = 0; i < n - 1; i++) {
    for (let s = 0; s < sides; s++) {
      const a = i * ringN + s;
      const b = a + 1;
      const d = a + ringN;
      const c = d + 1;
      idx.push(a, b, d, b, c, d);
    }
  }
  if (caps) {
    for (const end of [0, n - 1]) {
      if (rad(end) < 0.004) continue;
      const centre = pos.length / 3;
      const t = tangents[end];
      const sign = end === 0 ? -1 : 1;
      pos.push(pts[end].x, pts[end].y, pts[end].z);
      nor.push(t.x * sign, t.y * sign, t.z * sign);
      uvs.push(0.5, end === 0 ? 0 : len);
      const base = end * ringN;
      for (let s = 0; s < sides; s++) {
        if (end === 0) idx.push(centre, base + s + 1, base + s);
        else idx.push(centre, base + s, base + s + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

/**
 * Flat polygon (triangle fan around its centroid) with planar UVs — wing membranes, cloth scraps.
 * Points should be listed counter-clockwise as seen from the side the face should point to.
 */
export function poly(points: readonly V3[], uvScale = 1): Geo {
  const n = points.length;
  const c = new THREE.Vector3();
  for (const p of points) c.add(_p.set(p[0], p[1], p[2]));
  c.multiplyScalar(1 / n);
  const pos: number[] = [c.x, c.y, c.z];
  for (const p of points) pos.push(p[0], p[1], p[2]);
  const idx: number[] = [];
  for (let i = 0; i < n; i++) idx.push(0, 1 + i, 1 + ((i + 1) % n));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Planar UVs along the two dominant axes of the polygon.
  const nrm = (g.getAttribute('normal') as THREE.BufferAttribute);
  const ax = Math.abs(nrm.getX(0));
  const ay = Math.abs(nrm.getY(0));
  const az = Math.abs(nrm.getZ(0));
  const uvs: number[] = [];
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i];
    const y = pos[i + 1];
    const z = pos[i + 2];
    if (ay >= ax && ay >= az) uvs.push(x * uvScale, z * uvScale);
    else if (ax >= az) uvs.push(z * uvScale, y * uvScale);
    else uvs.push(x * uvScale, y * uvScale);
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}

/**
 * Extruded flat plate: outline is [z, y] pairs (star-convex about its centroid), thick along X.
 * Axe heads, scythe blades, heater shields, crown points.
 */
export function slab(outline: readonly (readonly [number, number])[], thick: number, uvScale = 1): Geo {
  const n = outline.length;
  let cz = 0;
  let cy = 0;
  for (const o of outline) {
    cz += o[0];
    cy += o[1];
  }
  cz /= n;
  cy /= n;
  // Ensure counter-clockwise order when viewed from +X (z right-to-left … just compute signed area).
  let area = 0;
  for (let i = 0; i < n; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % n];
    area += a[0] * b[1] - b[0] * a[1];
  }
  // Viewed from +X with y up, the horizontal screen axis is -Z; positive (z,y) area is clockwise there.
  const pts = area > 0 ? [...outline].reverse() : [...outline];
  const h = thick / 2;
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    pos.push(h * side, cy, cz);
    nor.push(side, 0, 0);
    uvs.push(cz * uvScale, cy * uvScale);
    for (const p of pts) {
      pos.push(h * side, p[1], p[0]);
      nor.push(side, 0, 0);
      uvs.push(p[0] * uvScale, p[1] * uvScale);
    }
    for (let i = 0; i < n; i++) {
      const a = base + 1 + i;
      const b = base + 1 + ((i + 1) % n);
      if (side > 0) idx.push(base, a, b);
      else idx.push(base, b, a);
    }
  }
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const base = pos.length / 3;
    const dz = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dz, dy) || 1;
    // Outward normal of a CCW-from-+X outline edge.
    const ny = dz / l;
    const nz = -dy / l;
    pos.push(h, a[1], a[0], h, b[1], b[0], -h, b[1], b[0], -h, a[1], a[0]);
    for (let k = 0; k < 4; k++) nor.push(0, ny, nz);
    uvs.push(0, 0, l * uvScale, 0, l * uvScale, thick * uvScale, 0, thick * uvScale);
    idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  return g;
}

/** Returns geo plus a back-facing copy, so thin shells render from both sides with any material. */
export function twoSided(geo: Geo): Geo {
  const back = geo.clone();
  flipWinding(back);
  const n = back.getAttribute('normal') as THREE.BufferAttribute | undefined;
  if (n) {
    for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    n.needsUpdate = true;
  }
  return merge([geo, back]);
}

/** Mirrored copy across the YZ plane (left ↔ right). */
export function mirrorX(geo: Geo): Geo {
  const g = geo.clone();
  g.scale(-1, 1, 1);
  flipWinding(g);
  return g;
}

/** Ragged hem: pushes vertices below yBelow up/down by a per-column random amount. */
export function tatter(geo: Geo, yBelow: number, amount: number, columns = 12, seed = 1): Geo {
  return deform(geo, (v) => {
    if (v.y > yBelow) return;
    const a = Math.atan2(v.x, v.z);
    const col = ((Math.round((a / TAU) * columns) % columns) + columns) % columns;
    const h = Math.sin((col + 1) * 12.9898 * seed) * 43758.5453;
    const f = h - Math.floor(h);
    v.y += f * amount;
    const k = 1 - f * 0.12;
    v.x *= k;
    v.z *= k;
  });
}

/** Merges geometries into one non-indexed position/normal/uv buffer. */
export function merge(geos: readonly Geo[]): Geo {
  const list: Geo[] = [];
  for (const src of geos) {
    const g = src.index ? src.toNonIndexed() : src;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) {
      const count = (g.getAttribute('position') as THREE.BufferAttribute).count;
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
    }
    g.morphAttributes = {};
    list.push(g);
  }
  const out = list.length === 1 ? list[0] : mergeGeometries(list, false);
  if (!out) throw new Error('[actors] geometry merge failed');
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}
