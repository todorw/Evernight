/**
 * Water: the sea around Vael and the inland bodies (Witchwood swamp,
 * Glasslake, Skyfall pool, the mere) at their own levels. One shader — two
 * scrolling layers of the 'water' texture, a moon glint, depth-based
 * shoreline band and opacity.
 */
import * as THREE from 'three';
import type { GameContext } from '../core/contracts';
import { REGION_BY_ID } from '../core/regions';
import { MOON_DIR, SEA_LEVEL, WATER_BODIES } from './layout';
import type { BlendedPalette } from './atmosphere';
import { Terrain } from './terrain';
import { pushTriUp } from './terrainMesh';

const VERT = /* glsl */ `
attribute float aDepth;
uniform float uTime;
uniform float uWave;
varying vec2 vUv1;
varying vec2 vUv2;
varying float vDepth;
varying vec3 vWorld;
#include <fog_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  wp.y += (sin(wp.x * 0.21 + uTime * 1.1) + sin(wp.z * 0.17 - uTime * 0.9)) * uWave;
  vWorld = wp.xyz;
  vUv1 = wp.xz * 0.115 + vec2(uTime * 0.016, uTime * 0.024);
  vUv2 = wp.zx * 0.052 + vec2(-uTime * 0.012, uTime * 0.009);
  vDepth = aDepth;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAG = /* glsl */ `
uniform sampler2D uTex;
uniform vec3 uColor;
uniform vec3 uLight;
uniform vec3 uSky;
uniform vec3 uMoonDir;
uniform float uGlow;
varying vec2 vUv1;
varying vec2 vUv2;
varying float vDepth;
varying vec3 vWorld;
#include <fog_pars_fragment>
void main() {
  vec3 t1 = texture2D(uTex, vUv1).rgb;
  vec3 t2 = texture2D(uTex, vUv2).rgb;
  float l1 = dot(t1, vec3(0.3333));
  float l2 = dot(t2, vec3(0.3333));
  float rip = l1 - l2;

  vec3 V = normalize(cameraPosition - vWorld);
  vec3 N = normalize(vec3(rip * 0.9, 1.0, (t1.r - t2.b) * 0.9));
  float fres = pow(1.0 - max(dot(V, N), 0.0), 3.0);

  // body colour, rippled
  vec3 col = uColor * (0.62 + 0.55 * (l1 + l2) + 1.3 * rip) * uGlow;
  // deep water darkens, shallows brighten into a pale shoreline band
  col *= mix(1.25, 0.72, smoothstep(0.0, 5.0, vDepth));
  float shore = 1.0 - smoothstep(0.0, 0.75, vDepth);
  col = mix(col, col * 1.5 + uColor * 0.25 + 0.03, shore * 0.6);
  // sky sheen at grazing angles
  col = mix(col, uSky, fres * 0.4);
  // moon glint
  vec3 R = reflect(-V, N);
  float spec = pow(max(dot(R, normalize(uMoonDir)), 0.0), 34.0);
  float glint = smoothstep(0.1, 0.32, rip);
  col += uLight * (spec * 0.85 + glint * spec * 1.4 + glint * 0.05);

  float alpha = mix(0.45, 0.93, smoothstep(0.0, 2.4, vDepth));
  alpha = max(alpha, fres * 0.9);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

interface WaterSurface {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
  /** Fixed colour for inland bodies; null follows the blended palette. */
  fixed: THREE.Color | null;
}

/** Grid of water quads at `level` over the given axis coordinates, skipping quads that are entirely under land. */
function buildSurface(terrain: Terrain, xs: number[], zs: number[], level: number, skipAbove: number, clip?: { x: number; z: number; r: number }): THREE.BufferGeometry | null {
  const nx = xs.length;
  const nz = zs.length;
  const pos = new Float32Array(nx * nz * 3);
  const depth = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const v = j * nx + i;
      pos[v * 3] = xs[i];
      pos[v * 3 + 1] = level;
      pos[v * 3 + 2] = zs[j];
      let d = level - terrain.groundAt(xs[i], zs[j]);
      if (clip) {
        const dd = Math.hypot(xs[i] - clip.x, zs[j] - clip.z);
        if (dd > clip.r) d = -5;
      }
      depth[v] = Math.max(-5, Math.min(8, d));
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      if (depth[a] < skipAbove && depth[b] < skipAbove && depth[c] < skipAbove && depth[d] < skipAbove) continue;
      pushTriUp(idx, pos, a, c, b);
      pushTriUp(idx, pos, b, c, d);
    }
  }
  if (idx.length === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  const n = Math.round((to - from) / step);
  for (let i = 0; i <= n; i++) out.push(from + i * step);
  return out;
}

export class Water {
  readonly group = new THREE.Group();
  private surfaces: WaterSurface[] = [];
  private time = 0;

  constructor(ctx: GameContext, terrain: Terrain) {
    this.group.name = 'water';
    const tex = ctx.art.tex('water');
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;

    const make = (geo: THREE.BufferGeometry | null, wave: number, fixed: THREE.Color | null, glow: number) => {
      if (!geo) return;
      const uniforms: Record<string, THREE.IUniform> = THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uColor: { value: new THREE.Color(0x2030a0) },
          uLight: { value: new THREE.Color(0xffffff) },
          uSky: { value: new THREE.Color(0x202040) },
          uMoonDir: { value: MOON_DIR.clone() },
          uTime: { value: 0 },
          uWave: { value: wave },
          uGlow: { value: glow },
        },
      ]);
      uniforms.uTex = { value: tex };
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms,
        transparent: true,
        depthWrite: false,
        fog: true,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.matrixAutoUpdate = false;
      mesh.renderOrder = 3;
      this.group.add(mesh);
      this.surfaces.push({ mesh, uniforms, fixed });
    };

    // the sea: fine grid over the island, one huge skirt of quads to the horizon
    const inner = range(-760, 760, 8);
    const axis = [-3400, -1500, ...inner, 1500, 3400];
    make(buildSurface(terrain, axis, axis, SEA_LEVEL, -0.15), 0.07, null, 1);

    // inland bodies keep the colour of the region they belong to
    for (const b of WATER_BODIES) {
      const step = b.r > 60 ? 4 : 1.5;
      const xs = range(b.x - b.r, b.x + b.r, step);
      const zs = range(b.z - b.r, b.z + b.r, step);
      const col = new THREE.Color(REGION_BY_ID[b.region].palette.water);
      const glow = b.id === 'lake' ? 1.2 : b.id === 'pool' ? 1.35 : 1;
      make(buildSurface(terrain, xs, zs, b.level, -0.4, b), b.r > 60 ? 0.02 : 0, col, glow);
    }
  }

  update(dt: number, pal: BlendedPalette): void {
    this.time += dt;
    for (const s of this.surfaces) {
      const u = s.uniforms;
      u.uTime.value = this.time;
      const c = u.uColor.value as THREE.Color;
      if (s.fixed) c.copy(s.fixed).lerp(pal.water, 0.15);
      else c.copy(pal.water);
      (u.uLight.value as THREE.Color).copy(pal.light).multiplyScalar(0.55 * pal.lightIntensity);
      (u.uSky.value as THREE.Color).copy(pal.skyHorizon).lerp(pal.cloud, 0.25);
    }
  }
}
