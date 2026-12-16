/**
 * Sky dome: gradient, two layers of streaky domain-warped nebula cloud,
 * crunchy twinkling stars, and a cratered moon with phase and halo. Every
 * colour is a uniform driven by the blended region palette.
 */
import * as THREE from 'three';
import { MOON_DIR } from './layout';
import type { BlendedPalette } from './atmosphere';

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAG = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uCloud;
uniform vec3 uCloudAlt;
uniform vec3 uFog;
uniform vec3 uMoonColor;
uniform vec3 uMoonDir;
uniform float uMoonSize;
uniform float uMoonPhase;
uniform float uStars;
uniform float uTime;

float hash21(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.y);
}
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = ROT * p * 2.03 + 11.7;
    a *= 0.5;
  }
  return s / 0.96875;
}
float fbm3(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 3; i++) {
    s += a * vnoise(p);
    p = ROT * p * 2.1 + 5.3;
    a *= 0.5;
  }
  return s / 0.875;
}

void main() {
  vec3 d = normalize(vDir);
  float y = d.y;

  // gradient
  float t = pow(smoothstep(-0.02, 0.8, y), 0.62);
  vec3 col = mix(uHorizon, uTop, t);

  // ── clouds: projected onto a plane so they streak toward the horizon ──
  vec2 cuv = d.xz / (max(y, 0.0) + 0.2);
  float lowFade = smoothstep(-0.02, 0.09, y);
  vec2 q = cuv * 0.5 + vec2(uTime * 0.0065, uTime * 0.0021);
  vec2 warp = vec2(fbm3(q * 1.4 + 3.1), fbm3(q * 1.4 + vec2(7.7, 1.3))) - 0.5;

  // layer 1: broad dark masses
  float c1 = fbm(vec2(q.x * 0.55, q.y * 1.5) + warp * 1.7);
  float m1 = smoothstep(0.4, 0.68, c1) * lowFade;
  col = mix(col, uCloudAlt, m1 * 0.88);

  // layer 2: bright streaky nebula
  vec2 q2 = cuv * 0.85 + vec2(-uTime * 0.0115, uTime * 0.0043) + warp * 0.9;
  float c2 = fbm(vec2(q2.x * 0.42, q2.y * 1.9) + 11.0);
  float m2 = smoothstep(0.47, 0.74, c2) * lowFade;
  float core = smoothstep(0.62, 0.86, c2) * lowFade;
  col = mix(col, uCloud, m2 * 0.82);
  col += uCloud * core * 0.55;
  // ragged dark fringes where the two layers meet
  col *= 1.0 - 0.35 * m1 * (1.0 - m2);

  float cover = clamp(m1 * 0.9 + m2, 0.0, 1.0);

  // ── stars ──
  if (uStars > 0.01 && y > -0.02) {
    vec3 sp = d * 70.0;
    vec3 id = floor(sp);
    vec3 f = fract(sp) - 0.5;
    float h = hash31(id);
    float density = 0.11 * clamp(uStars * 1.4, 0.0, 1.0);
    if (h > 1.0 - density) {
      float h2 = hash31(id + 17.0);
      float h3 = hash31(id + 43.0);
      vec3 off = (vec3(h2, h3, hash31(id + 71.0)) - 0.5) * 0.5;
      float r = 0.1 + 0.13 * h2 * h2;
      float s = 1.0 - smoothstep(r * 0.4, r, length(f - off));
      float tw = 0.65 + 0.35 * sin(uTime * (1.5 + 4.0 * h3) + h2 * 40.0);
      vec3 sc = mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.86, 0.95), h3);
      col += sc * s * tw * (0.6 + 1.1 * h2) * sqrt(uStars) * (1.0 - cover) * lowFade;
    }
  }

  // ── moon ──
  vec3 md = normalize(uMoonDir);
  vec3 mr = normalize(cross(vec3(0.0, 1.0, 0.0), md));
  vec3 mu = cross(md, mr);
  float facing = dot(d, md);
  if (facing > 0.0) {
    float rad = 0.043 * uMoonSize;
    vec2 mp = vec2(dot(d, mr), dot(d, mu));
    float ang = length(mp);
    vec2 mq = mp / rad;
    float m2d = dot(mq, mq);
    // halo
    float halo = exp(-pow(ang / (rad * 2.3), 1.25)) * 0.42 + exp(-ang / (rad * 7.0)) * 0.14;
    float phaseDim = 1.0 - 0.65 * uMoonPhase;
    col += uMoonColor * halo * phaseDim;
    if (m2d < 1.0) {
      float z = sqrt(1.0 - m2d);
      vec3 n = vec3(mq, z);
      float maria = fbm(mq * 1.7 + 4.0);
      float pits = fbm(mq * 5.5 + 19.0);
      float ring = abs(fbm3(mq * 9.0 + 2.0) - 0.5);
      vec3 surf = uMoonColor;
      surf *= 1.0 - 0.5 * smoothstep(0.46, 0.62, maria);
      surf *= 0.8 + 0.4 * pits;
      surf *= 0.86 + 0.6 * smoothstep(0.0, 0.08, ring) * 0.25;
      surf *= 0.62 + 0.38 * z;
      float a = uMoonPhase * 2.6;
      vec3 L = normalize(vec3(sin(a) * 0.94, sin(a) * 0.34, cos(a)));
      float lit = smoothstep(-0.03, 0.1, dot(n, L));
      float edge = 1.0 - smoothstep(0.9, 1.0, m2d);
      col = mix(col, surf * 1.3, lit * edge);
    }
  }

  // melt into the fog at and below the horizon
  col = mix(uFog, col, smoothstep(-0.05, 0.07, y));

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class Sky {
  readonly mesh: THREE.Mesh;
  private uniforms: Record<string, THREE.IUniform>;

  constructor() {
    this.uniforms = {
      uTop: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uCloud: { value: new THREE.Color() },
      uCloudAlt: { value: new THREE.Color() },
      uFog: { value: new THREE.Color() },
      uMoonColor: { value: new THREE.Color() },
      uMoonDir: { value: MOON_DIR.clone() },
      uMoonSize: { value: 1 },
      uMoonPhase: { value: 0 },
      uStars: { value: 0 },
      uTime: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: this.uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
    });
    const geo = new THREE.SphereGeometry(1800, 32, 20);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'sky';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1000;
  }

  update(dt: number, camera: THREE.Camera, pal: BlendedPalette): void {
    const u = this.uniforms;
    u.uTime.value += dt;
    (u.uTop.value as THREE.Color).copy(pal.skyTop);
    (u.uHorizon.value as THREE.Color).copy(pal.skyHorizon);
    (u.uCloud.value as THREE.Color).copy(pal.cloud);
    (u.uCloudAlt.value as THREE.Color).copy(pal.cloudAlt);
    (u.uFog.value as THREE.Color).copy(pal.fog);
    (u.uMoonColor.value as THREE.Color).copy(pal.moon);
    u.uMoonSize.value = pal.moonSize;
    u.uMoonPhase.value = pal.moonPhase;
    u.uStars.value = pal.stars;
    this.mesh.position.copy(camera.position);
  }
}
