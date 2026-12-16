/**
 * Retro post chain: the scene is rendered to a low-resolution target with no
 * anti-aliasing, then one full-screen pass adds glow, grades, dithers and
 * upscales with nearest sampling so pixels stay crunchy.
 */
import * as THREE from 'three';
import type { GameContext, PostGrade, RetroPipeline } from '../core/contracts';
import { damp } from '../core/rng';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tScene;
uniform vec2 uRes;
uniform vec3 uTint;
uniform float uSaturation;
uniform float uContrast;
uniform float uBloom;
uniform float uVignette;
uniform vec4 uFlash;
uniform float uFade;
varying vec2 vUv;

float bayer(vec2 p) {
  vec2 q = floor(mod(p, 4.0));
  float i = q.x + q.y * 4.0;
  float v = 0.0;
  if (i < 0.5) v = 0.0; else if (i < 1.5) v = 8.0; else if (i < 2.5) v = 2.0; else if (i < 3.5) v = 10.0;
  else if (i < 4.5) v = 12.0; else if (i < 5.5) v = 4.0; else if (i < 6.5) v = 14.0; else if (i < 7.5) v = 6.0;
  else if (i < 8.5) v = 3.0; else if (i < 9.5) v = 11.0; else if (i < 10.5) v = 1.0; else if (i < 11.5) v = 9.0;
  else if (i < 12.5) v = 15.0; else if (i < 13.5) v = 7.0; else if (i < 14.5) v = 13.0; else v = 5.0;
  return v / 16.0 - 0.5;
}

vec3 bright(vec2 uv) {
  vec3 c = texture2D(tScene, uv).rgb;
  float l = max(c.r, max(c.g, c.b));
  return c * smoothstep(0.55, 1.0, l);
}

void main() {
  vec2 px = floor(vUv * uRes);
  vec2 uv = (px + 0.5) / uRes;
  vec3 col = texture2D(tScene, uv).rgb;

  if (uBloom > 0.001) {
    vec2 t = 1.0 / uRes;
    vec3 g = vec3(0.0);
    g += bright(uv + t * vec2( 2.0,  0.0)) + bright(uv + t * vec2(-2.0,  0.0));
    g += bright(uv + t * vec2( 0.0,  2.0)) + bright(uv + t * vec2( 0.0, -2.0));
    g += bright(uv + t * vec2( 3.0,  3.0)) + bright(uv + t * vec2(-3.0,  3.0));
    g += bright(uv + t * vec2( 3.0, -3.0)) + bright(uv + t * vec2(-3.0, -3.0));
    g += (bright(uv + t * vec2( 6.0,  0.0)) + bright(uv + t * vec2(-6.0,  0.0))) * 0.6;
    g += (bright(uv + t * vec2( 0.0,  6.0)) + bright(uv + t * vec2( 0.0, -6.0))) * 0.6;
    col += g * (uBloom / 6.0);
  }

  // linear → display
  col = pow(max(col, 0.0), vec3(1.0 / 2.2));

  float l = dot(col, vec3(0.3, 0.55, 0.15));
  col = mix(vec3(l), col, uSaturation);
  col = (col - 0.42) * uContrast + 0.42;
  col *= uTint;

  vec2 d = vUv - 0.5;
  col *= 1.0 - uVignette * smoothstep(0.25, 0.95, dot(d, d) * 2.2);

  // Mild quantisation with ordered dither: banding flavour, not a palette filter.
  col = floor(col * 40.0 + bayer(px) + 0.5) / 40.0;

  col = mix(col, uFlash.rgb, uFlash.a);
  col *= 1.0 - uFade;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export function createPipeline(ctx: GameContext): RetroPipeline {
  const { renderer } = ctx;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the composite pass does the display transform
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.autoClear = true;

  let resH = 540;
  let canvasW = 1280;
  let canvasH = 720;
  const target = new THREE.WebGLRenderTarget(960, 540, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthBuffer: true,
    type: THREE.HalfFloatType,
  });

  const grade: PostGrade = { tint: 0xffffff, saturation: 1.2, contrast: 1.15, bloom: 0.6, vignette: 0.55 };
  const tintTarget = new THREE.Color(0xffffff);
  const uniforms = {
    tScene: { value: target.texture },
    uRes: { value: new THREE.Vector2(960, 540) },
    uTint: { value: new THREE.Color(0xffffff) },
    uSaturation: { value: grade.saturation },
    uContrast: { value: grade.contrast },
    uBloom: { value: grade.bloom },
    uVignette: { value: grade.vignette },
    uFlash: { value: new THREE.Vector4(1, 1, 1, 0) },
    uFade: { value: 0 },
  };
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, depthTest: false, depthWrite: false }),
  );
  quad.frustumCulled = false;
  const postScene = new THREE.Scene();
  postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const flashColor = new THREE.Color();
  let flashStrength = 0;
  let flashTime = 0;
  let flashDur = 1;

  const applySize = (): void => {
    const h = resH <= 0 ? canvasH : Math.min(resH, canvasH);
    const w = Math.max(2, Math.round((h * canvasW) / canvasH));
    target.setSize(w, h);
    uniforms.uRes.value.set(w, h);
  };

  return {
    render(dt: number): void {
      const k = damp(1.6, dt);
      uniforms.uSaturation.value += (grade.saturation - uniforms.uSaturation.value) * k;
      uniforms.uContrast.value += (grade.contrast - uniforms.uContrast.value) * k;
      uniforms.uBloom.value += (grade.bloom - uniforms.uBloom.value) * k;
      uniforms.uVignette.value += (grade.vignette - uniforms.uVignette.value) * k;
      uniforms.uTint.value.lerp(tintTarget, k);

      if (flashTime > 0) {
        flashTime -= dt;
        const a = Math.max(0, flashTime / flashDur) * flashStrength;
        uniforms.uFlash.value.set(flashColor.r, flashColor.g, flashColor.b, a);
      } else {
        uniforms.uFlash.value.w = 0;
      }

      renderer.setRenderTarget(target);
      renderer.render(ctx.scene, ctx.camera);
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
    },
    resize(width: number, height: number): void {
      canvasW = Math.max(2, width);
      canvasH = Math.max(2, height);
      applySize();
    },
    setGrade(g: Partial<PostGrade>): void {
      if (g.tint !== undefined) {
        grade.tint = g.tint;
        tintTarget.set(g.tint);
      }
      if (g.saturation !== undefined) grade.saturation = g.saturation;
      if (g.contrast !== undefined) grade.contrast = g.contrast;
      if (g.bloom !== undefined) grade.bloom = g.bloom;
      if (g.vignette !== undefined) grade.vignette = g.vignette;
    },
    flash(color: THREE.ColorRepresentation, strength: number, duration: number): void {
      flashColor.set(color);
      flashStrength = Math.min(1, strength);
      flashDur = Math.max(0.01, duration);
      flashTime = flashDur;
    },
    setFade(amount: number): void {
      uniforms.uFade.value = Math.min(1, Math.max(0, amount));
    },
    setResolution(height: number): void {
      resH = height;
      applySize();
    },
  };
}
