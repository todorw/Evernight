/**
 * Fake shadows. No shadow maps (wrong era, too slow) — every static thing
 * gets a soft dark blob draped over the terrain, and tall thin trees throw a
 * long streak away from the moon. Collected per spatial cell and merged.
 */
import * as THREE from 'three';
import { HALF_SIZE, SHADOW_DIR } from './layout';
import { Terrain } from './terrain';

const CELL = 160;
const LIFT = 0.07;

const VERT = /* glsl */ `
attribute vec4 aShade;
varying vec4 vShade;
#include <fog_pars_vertex>
void main() {
  vShade = aShade;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
varying vec4 vShade;
uniform vec3 uTint;
#include <fog_pars_fragment>
void main() {
  float a;
  if (vShade.z > 0.5) {
    // streak: x across (-1..1), y along (0..1)
    a = (1.0 - vShade.x * vShade.x) * (1.0 - vShade.y) * smoothstep(0.0, 0.05, vShade.y + 0.02);
  } else {
    a = clamp(1.0 - dot(vShade.xy, vShade.xy), 0.0, 1.0);
    a = a * a * (3.0 - 2.0 * a);
  }
  a *= vShade.w;
  #ifdef USE_FOG
    a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  gl_FragColor = vec4(uTint, a);
}
`;

interface CellBuf {
  pos: number[];
  shade: number[];
  idx: number[];
}

export class ShadowDecals {
  private cells = new Map<number, CellBuf>();
  readonly group = new THREE.Group();

  constructor(private terrain: Terrain) {
    this.group.name = 'shadowDecals';
  }

  private buf(x: number, z: number): CellBuf {
    const cx = Math.floor((x + HALF_SIZE) / CELL);
    const cz = Math.floor((z + HALF_SIZE) / CELL);
    const k = cz * 64 + cx;
    let b = this.cells.get(k);
    if (!b) this.cells.set(k, (b = { pos: [], shade: [], idx: [] }));
    return b;
  }

  /** Soft elliptical blob (radii rx, rz, rotated by yaw) draped on the ground. */
  blob(x: number, z: number, rx: number, rz: number, yaw: number, strength: number): void {
    const t = this.terrain;
    if (t.waterDepth(x, z) > 0.05) return;
    const b = this.buf(x, z);
    const res = Math.max(1, Math.min(6, Math.ceil(Math.max(rx, rz) / 1.6)));
    const n = res * 2 + 1;
    const base = b.pos.length / 3;
    const cs = Math.cos(yaw);
    const sn = Math.sin(yaw);
    for (let j = 0; j < n; j++) {
      const v = (j / (n - 1)) * 2 - 1;
      for (let i = 0; i < n; i++) {
        const u = (i / (n - 1)) * 2 - 1;
        const lx = u * rx;
        const lz = v * rz;
        const wx = x + lx * cs + lz * sn;
        const wz = z - lx * sn + lz * cs;
        b.pos.push(wx, t.heightAt(wx, wz) + LIFT, wz);
        b.shade.push(u, v, 0, strength);
      }
    }
    for (let j = 0; j < n - 1; j++) {
      for (let i = 0; i < n - 1; i++) {
        const a = base + j * n + i;
        const c = a + n;
        b.idx.push(a, c, a + 1, a + 1, c, c + 1);
      }
    }
  }

  /** Long tapering shadow thrown away from the moon. */
  streak(x: number, z: number, length: number, width: number, strength: number): void {
    const t = this.terrain;
    if (t.waterDepth(x, z) > 0.05) return;
    const b = this.buf(x, z);
    const dx = SHADOW_DIR.x;
    const dz = SHADOW_DIR.z;
    const px = -dz;
    const pz = dx;
    const segs = Math.max(2, Math.ceil(length / 3));
    const base = b.pos.length / 3;
    for (let s = 0; s <= segs; s++) {
      const f = s / segs;
      const w = width * (1 + f * 1.6);
      const cx = x + dx * length * f;
      const cz = z + dz * length * f;
      for (const side of [-1, 1]) {
        const wx = cx + px * w * side;
        const wz = cz + pz * w * side;
        b.pos.push(wx, t.groundAt(wx, wz) + LIFT, wz);
        b.shade.push(side, f, 1, strength);
      }
    }
    for (let s = 0; s < segs; s++) {
      const a = base + s * 2;
      b.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }

  /** Bakes everything collected so far into one mesh per cell. Call once at the end. */
  build(): THREE.Group {
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTint: { value: new THREE.Color(0x020106) } }]),
      transparent: true,
      depthWrite: false,
      fog: true,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    for (const b of this.cells.values()) {
      if (b.idx.length === 0) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('aShade', new THREE.Float32BufferAttribute(b.shade, 4));
      g.setIndex(b.idx);
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, mat);
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = 2;
      this.group.add(mesh);
    }
    this.cells.clear();
    return this.group;
  }
}
