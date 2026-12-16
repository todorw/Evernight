/**
 * Effects: one pooled additive point-sprite particle system plus a few
 * short-lived helper meshes (lightning, rings, slashes, orbs).
 */
import * as THREE from 'three';
import type { FxAPI, GameContext, TexName } from '../core/contracts';
import type { AnyTex } from './textures';

const MAX = 3000;

const P_VERT = /* glsl */ `
attribute vec4 aColor;
attribute float aSize;
uniform float uScale;
varying vec4 vColor;
void main() {
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uScale / max(0.1, -mv.z), 0.0, 96.0);
}`;

const P_FRAG = /* glsl */ `
varying vec4 vColor;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d) * 4.0;
  if (r > 1.0) discard;
  float a = (1.0 - r);
  gl_FragColor = vec4(vColor.rgb * (a * a * vColor.a + step(r, 0.08) * vColor.a * 0.6), 1.0);
}`;

interface Emitter {
  position: THREE.Vector3;
  color: THREE.Color;
  rate: number;
  speed: number;
  life: number;
  size: number;
  rise: number;
  spread: number;
  dim: number;
  acc: number;
  dead: boolean;
}

interface Transient {
  obj: THREE.Mesh;
  life: number;
  age: number;
  tick(t: number, obj: THREE.Mesh): void;
}

export function createFx(ctx: GameContext, texture: (name: AnyTex) => THREE.Texture): FxAPI {
  const pos = new Float32Array(MAX * 3);
  const col = new Float32Array(MAX * 4);
  const size = new Float32Array(MAX);
  const vel = new Float32Array(MAX * 3);
  const life = new Float32Array(MAX);
  const maxLife = new Float32Array(MAX);
  const grav = new Float32Array(MAX);
  const base = new Float32Array(MAX * 4);
  const baseSize = new Float32Array(MAX);
  let cursor = 0;

  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aCol = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  const aSize = new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', aPos);
  geo.setAttribute('aColor', aCol);
  geo.setAttribute('aSize', aSize);
  const pMat = new THREE.ShaderMaterial({
    vertexShader: P_VERT,
    fragmentShader: P_FRAG,
    uniforms: { uScale: { value: 500 } },
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, pMat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.onBeforeRender = (renderer, _s, camera) => {
    const rt = renderer.getRenderTarget();
    const h = rt ? rt.height : renderer.domElement.height;
    pMat.uniforms.uScale.value = h * 0.5 * (camera as THREE.PerspectiveCamera).projectionMatrix.elements[5];
  };
  ctx.scene.add(points);

  const spawn = (x: number, y: number, z: number, vx: number, vy: number, vz: number, c: THREE.Color, a: number, s: number, l: number, g: number): void => {
    const i = cursor;
    cursor = (cursor + 1) % MAX;
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    vel[i * 3] = vx;
    vel[i * 3 + 1] = vy;
    vel[i * 3 + 2] = vz;
    base[i * 4] = c.r;
    base[i * 4 + 1] = c.g;
    base[i * 4 + 2] = c.b;
    base[i * 4 + 3] = a;
    baseSize[i] = s;
    life[i] = l;
    maxLife[i] = l;
    grav[i] = g;
  };

  const emitters: Emitter[] = [];
  const transients: Transient[] = [];
  const _c = new THREE.Color();
  const dimOf = (tex?: TexName): number => (tex === 'smoke' ? 0.35 : 1);

  const addTransient = (obj: THREE.Mesh, lifeS: number, tick: Transient['tick']): void => {
    obj.renderOrder = 4;
    ctx.scene.add(obj);
    transients.push({ obj, life: lifeS, age: 0, tick });
  };

  const additive = (color: number, map?: THREE.Texture): THREE.MeshBasicMaterial =>
    new THREE.MeshBasicMaterial({ color, map: map ?? null, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });

  const glowMats = new Map<number, THREE.SpriteMaterial>();
  const glowMat = (color: number): THREE.SpriteMaterial => {
    let m = glowMats.get(color);
    if (!m) {
      m = new THREE.SpriteMaterial({ map: texture('glow'), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
      glowMats.set(color, m);
    }
    return m;
  };

  /** Crossed ribbons along a jagged path. */
  const boltGeometry = (pts: THREE.Vector3[], width: number): THREE.BufferGeometry => {
    const P: number[] = [];
    const U: number[] = [];
    const I: number[] = [];
    const dir = new THREE.Vector3();
    const side = new THREE.Vector3();
    const up = new THREE.Vector3();
    for (let pass = 0; pass < 2; pass++) {
      const b0 = P.length / 3;
      for (let i = 0; i < pts.length; i++) {
        dir.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]).normalize();
        up.set(pass === 0 ? 1 : 0, 0, pass === 0 ? 0 : 1);
        side.crossVectors(dir, up).normalize().multiplyScalar(width * (1 - (i / pts.length) * 0.4));
        P.push(pts[i].x - side.x, pts[i].y - side.y, pts[i].z - side.z, pts[i].x + side.x, pts[i].y + side.y, pts[i].z + side.z);
        U.push(i * 0.5, 0, i * 0.5, 1);
        if (i > 0) {
          const k = b0 + i * 2;
          I.push(k - 2, k - 1, k, k - 1, k + 1, k);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    return g;
  };

  const jag = (from: THREE.Vector3, to: THREE.Vector3, segs: number, amp: number): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(from, to, t);
      const k = Math.sin(t * Math.PI) * amp;
      if (i > 0 && i < segs) p.add(new THREE.Vector3((Math.random() - 0.5) * 2 * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * 2 * k));
      pts.push(p);
    }
    return pts;
  };

  const api: FxAPI = {
    burst(p, o) {
      const n = Math.min(o.count ?? 14, 200);
      const sp = o.speed ?? 3;
      const l = o.life ?? 0.6;
      const s = o.size ?? 0.25;
      const g = o.gravity ?? 4;
      _c.setHex(o.color);
      const dim = dimOf(o.tex);
      for (let i = 0; i < n; i++) {
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(Math.random() * 2 - 1);
        const v = sp * (0.35 + Math.random() * 0.65);
        spawn(p.x, p.y, p.z, Math.sin(ph) * Math.cos(th) * v, Math.abs(Math.cos(ph)) * v * 0.9 + sp * 0.15, Math.sin(ph) * Math.sin(th) * v, _c, dim, s * (0.6 + Math.random() * 0.8), l * (0.5 + Math.random() * 0.5), g);
      }
    },
    emitter(p, o) {
      const e: Emitter = {
        position: p.clone(),
        color: new THREE.Color(o.color),
        rate: o.rate,
        speed: o.speed ?? 0.4,
        life: o.life ?? 1.2,
        size: o.size ?? 0.25,
        rise: o.rise ?? 0.8,
        spread: o.spread ?? 0.2,
        dim: dimOf(o.tex),
        acc: Math.random(),
        dead: false,
      };
      emitters.push(e);
      return {
        position: e.position,
        stop() {
          e.dead = true;
        },
      };
    },
    lightning(from, to, color = 0x9ab8ff, lifeS = 0.35) {
      const len = from.distanceTo(to);
      const pts = jag(from, to, Math.max(6, Math.round(len / 1.6)), Math.min(2.2, len * 0.09));
      const core = new THREE.Mesh(boltGeometry(pts, Math.max(0.12, len * 0.012)), additive(0xffffff, texture('beam')));
      const halo = new THREE.Mesh(boltGeometry(pts, Math.max(0.5, len * 0.04)), additive(color, texture('beam')));
      core.add(halo);
      for (let b = 0; b < 3; b++) {
        const at = pts[1 + Math.floor(Math.random() * (pts.length - 2))];
        const end = at.clone().add(new THREE.Vector3((Math.random() - 0.5) * len * 0.35, -Math.random() * len * 0.25, (Math.random() - 0.5) * len * 0.35));
        core.add(new THREE.Mesh(boltGeometry(jag(at, end, 5, len * 0.03), Math.max(0.08, len * 0.006)), halo.material));
      }
      addTransient(core, lifeS, (t, o) => {
        const a = (1 - t) * (0.6 + 0.4 * Math.sin(t * 60));
        (o.material as THREE.MeshBasicMaterial).opacity = a;
        (halo.material as THREE.MeshBasicMaterial).opacity = a * 0.8;
      });
      _c.setHex(color);
      for (let i = 0; i < 16; i++) spawn(to.x, to.y + 0.2, to.z, (Math.random() - 0.5) * 9, Math.random() * 7, (Math.random() - 0.5) * 9, _c, 1, 0.3, 0.5, 9);
    },
    orb(color, s) {
      const g = new THREE.Group();
      const outer = new THREE.Sprite(glowMat(color));
      outer.scale.setScalar(s * 3.2);
      const core = new THREE.Sprite(glowMat(0xffffff));
      core.scale.setScalar(s * 1.2);
      g.add(outer, core);
      return g;
    },
    ring(p, color, radius, lifeS = 0.6) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), additive(color));
      m.rotation.x = -Math.PI / 2;
      m.position.set(p.x, p.y + 0.12, p.z);
      addTransient(m, lifeS, (t, o) => {
        const r = radius * (0.15 + 0.85 * (1 - (1 - t) * (1 - t)));
        o.scale.set(r, r, 1);
        (o.material as THREE.MeshBasicMaterial).opacity = 1 - t;
      });
    },
    slash(p, yaw, color = 0xdfe8ff, scale = 1) {
      const g = new THREE.RingGeometry(0.9 * scale, 1.75 * scale, 14, 1, -Math.PI * 0.42, Math.PI * 0.84);
      const m = new THREE.Mesh(g, additive(color));
      // Ring lies in XY with its arc centred on +X: lay it flat with the arc pointing along the facing (-Z at yaw 0).
      m.rotation.set(-Math.PI / 2, 0, Math.PI / 2, 'YXZ');
      m.rotation.y = yaw;
      m.position.set(p.x, p.y, p.z);
      addTransient(m, 0.2, (t, o) => {
        (o.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.7;
        o.rotation.z = Math.PI / 2 + (t - 0.5) * 0.9;
      });
    },
    update(dt) {
      for (let e = emitters.length - 1; e >= 0; e--) {
        const em = emitters[e];
        if (em.dead) {
          emitters.splice(e, 1);
          continue;
        }
        // Skip emitters far from the camera — nobody can see them.
        const dx = em.position.x - ctx.camera.position.x;
        const dz = em.position.z - ctx.camera.position.z;
        if (dx * dx + dz * dz > 110 * 110) continue;
        em.acc += em.rate * dt;
        while (em.acc >= 1) {
          em.acc -= 1;
          const sp = em.spread;
          spawn(
            em.position.x + (Math.random() - 0.5) * 2 * sp, em.position.y + (Math.random() - 0.5) * sp, em.position.z + (Math.random() - 0.5) * 2 * sp,
            (Math.random() - 0.5) * 2 * em.speed, em.rise * (0.6 + Math.random() * 0.8), (Math.random() - 0.5) * 2 * em.speed,
            em.color, em.dim, em.size * (0.6 + Math.random() * 0.8), em.life * (0.6 + Math.random() * 0.6), 0,
          );
        }
      }

      for (let i = 0; i < MAX; i++) {
        if (life[i] <= 0) {
          if (size[i] !== 0) size[i] = 0;
          continue;
        }
        life[i] -= dt;
        const t = Math.max(0, life[i] / maxLife[i]);
        vel[i * 3 + 1] -= grav[i] * dt;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const fade = Math.min(1, t * 2.5) * Math.min(1, (1 - t) * 8 + 0.2);
        col[i * 4] = base[i * 4];
        col[i * 4 + 1] = base[i * 4 + 1];
        col[i * 4 + 2] = base[i * 4 + 2];
        col[i * 4 + 3] = base[i * 4 + 3] * fade;
        size[i] = life[i] > 0 ? baseSize[i] * (0.5 + 0.5 * t) : 0;
      }
      aPos.needsUpdate = true;
      aCol.needsUpdate = true;
      aSize.needsUpdate = true;

      for (let i = transients.length - 1; i >= 0; i--) {
        const tr = transients[i];
        tr.age += dt;
        if (tr.age >= tr.life) {
          ctx.scene.remove(tr.obj);
          tr.obj.traverse((o) => {
            const m = o as THREE.Mesh;
            if (m.geometry) m.geometry.dispose();
          });
          (tr.obj.material as THREE.Material).dispose();
          transients.splice(i, 1);
        } else {
          tr.tick(tr.age / tr.life, tr.obj);
        }
      }
    },
  };
  return api;
}
