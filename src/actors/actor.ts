/**
 * ActorModel implementation: instantiates a Blueprint into a tree of joint
 * Groups with rigid low-poly meshes, drives it with an Animator plus a
 * procedural layer, and owns per-instance material clones (so flash / fade
 * never leak onto other actors) and a blob shadow.
 */
import * as THREE from 'three';
import type { ActorKind, ActorModel, AnimName, AttachSlot, GameContext } from '../core/contracts';
import { Animator, CHANNELS_PER_JOINT, PoseWriter, type PlayOpts } from './anim';
import type { Blueprint, LayerState } from './rig';

const FLASH_TIME = 0.16;
const UP = new THREE.Vector3(0, 1, 0);
const _n = new THREE.Vector3();

let shadowTexture: THREE.Texture | null = null;
let shadowGeometry: THREE.BufferGeometry | null = null;

function blobTexture(): THREE.Texture {
  if (shadowTexture) return shadowTexture;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.85)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.6)');
  grad.addColorStop(0.8, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  // A little dither so the blob has the same grain as everything else.
  const img = g.getImageData(0, 0, size, size);
  let seed = 1234567;
  for (let i = 3; i < img.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const n = (seed >>> 24) / 255 - 0.5;
    img.data[i] = Math.max(0, Math.min(255, img.data[i] * (1 + n * 0.35)));
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  shadowTexture = tex;
  return tex;
}

function blobGeometry(): THREE.BufferGeometry {
  if (shadowGeometry) return shadowGeometry;
  const g = new THREE.PlaneGeometry(2, 2);
  g.rotateX(-Math.PI / 2);
  shadowGeometry = g;
  return g;
}

interface MatRec {
  key: string;
  mat: THREE.Material;
  emissive: THREE.Color | null;
  baseEmissive: THREE.Color;
  baseIntensity: number;
  baseOpacity: number;
  baseTransparent: boolean;
}

type LitMaterial = THREE.Material & { emissive?: THREE.Color; emissiveIntensity?: number; color?: THREE.Color };

export class ActorImpl implements ActorModel {
  readonly kind: ActorKind;
  readonly root: THREE.Group;
  readonly height: number;
  readonly radius: number;
  /**
   * How far below the feet the blob shadow sits, in metres. The owner sets it
   * while the root is airborne (the player controller does when jumping).
   */
  shadowDrop = 0;

  private readonly body: THREE.Group;
  private readonly joints: THREE.Group[] = [];
  private readonly rest: Float32Array;
  private readonly out: Float32Array;
  private readonly writer: PoseWriter;
  private readonly animator: Animator;
  private readonly mats: MatRec[] = [];
  private readonly shadow: THREE.Mesh;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly state: LayerState;
  private readonly totalScale: number;
  private opacity = 1;
  private flashT = 0;
  private readonly flashColor = new THREE.Color();
  private flashing = false;
  private lastX = NaN;
  private lastZ = NaN;
  private normalX = NaN;
  private normalZ = NaN;
  private disposed = false;

  constructor(private readonly ctx: GameContext, private readonly bp: Blueprint, scale: number) {
    this.kind = bp.kind;
    this.totalScale = bp.scale * scale;
    this.height = bp.height * scale;
    this.radius = bp.radius * scale;

    this.root = new THREE.Group();
    this.root.name = `actor:${bp.kind}`;
    this.body = new THREE.Group();
    this.body.scale.setScalar(this.totalScale);
    this.root.add(this.body);

    const n = bp.joints.length;
    this.rest = new Float32Array(n * CHANNELS_PER_JOINT);
    this.out = new Float32Array(n * CHANNELS_PER_JOINT);
    for (let i = 0; i < n; i++) {
      const def = bp.joints[i];
      const g = new THREE.Group();
      g.name = def.name;
      g.position.set(def.pos[0], def.pos[1], def.pos[2]);
      g.rotation.set(def.rot[0], def.rot[1], def.rot[2], 'XYZ');
      const o = i * CHANNELS_PER_JOINT;
      this.rest[o] = def.rot[0];
      this.rest[o + 1] = def.rot[1];
      this.rest[o + 2] = def.rot[2];
      this.rest[o + 3] = def.pos[0];
      this.rest[o + 4] = def.pos[1];
      this.rest[o + 5] = def.pos[2];
      (def.parent < 0 ? this.body : this.joints[def.parent]).add(g);
      this.joints.push(g);
    }

    const byKey = new Map<string, THREE.Material>();
    for (const key of Object.keys(bp.mats)) {
      const def = bp.mats[key];
      const src = ctx.art.mat(def.tex, def.opts);
      const mat = src.clone();
      // Material.clone() drops shader hooks; keep whatever the art module installed.
      mat.onBeforeCompile = src.onBeforeCompile;
      mat.customProgramCacheKey = src.customProgramCacheKey;
      const lit = mat as LitMaterial;
      const emissive = lit.emissive && (lit.emissive as THREE.Color).isColor ? lit.emissive : null;
      this.mats.push({
        key,
        mat,
        emissive,
        baseEmissive: emissive ? emissive.clone() : new THREE.Color(0),
        baseIntensity: lit.emissiveIntensity ?? 1,
        baseOpacity: mat.opacity,
        baseTransparent: mat.transparent,
      });
      byKey.set(key, mat);
    }
    for (const part of bp.parts) {
      const mesh = new THREE.Mesh(part.geo, byKey.get(part.mat)!);
      mesh.name = part.mat;
      this.joints[part.joint].add(mesh);
    }

    this.shadowMat = new THREE.MeshBasicMaterial({
      map: blobTexture(),
      color: 0x000000,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    this.shadow = new THREE.Mesh(blobGeometry(), this.shadowMat);
    this.shadow.name = 'blobShadow';
    this.shadow.scale.setScalar(bp.shadow * scale);
    this.shadow.position.y = 0.05;
    this.shadow.renderOrder = -1;
    this.root.add(this.shadow);

    this.writer = new PoseWriter(bp.index);
    this.animator = new Animator(bp.clips, this.writer, n);
    const seed = Math.random();
    this.state = { t: seed * 20, dt: 0, anim: 'idle', move: 0, fwd: 0, side: 0, seed };
    this.animator.time = seed * this.animator.duration('idle');
    this.update(0);
  }

  get current(): AnimName {
    return this.animator.current;
  }

  /** 0..1 position within the current clip (walk/run: footfalls land at 0.25 and 0.75). */
  get phase(): number {
    return this.animator.phase;
  }

  /** Seconds into the current clip. */
  get clipTime(): number {
    return this.animator.time;
  }

  /**
   * Cross-fades to an animation. Looping clips loop unless once is set; action
   * clips always play through once and then return to idle; die / sit / block
   * hold their final pose. onDone fires exactly once, on natural completion
   * only — it is dropped (not called) if another play() interrupts the clip.
   * Re-requesting the clip that is already playing does not restart it unless
   * force is set (or it is an action clip already in its recovery half).
   */
  play(anim: AnimName, opts?: PlayOpts): void {
    this.animator.play(anim, opts);
  }

  duration(anim: AnimName): number {
    return this.animator.duration(anim);
  }

  update(dt: number): void {
    if (this.disposed) return;
    const st = this.state;
    const p = this.root.position;
    if (dt > 1e-5 && this.lastX === this.lastX) {
      const vx = (p.x - this.lastX) / dt;
      const vz = (p.z - this.lastZ) / dt;
      if (vx * vx + vz * vz < 900) {
        const yaw = this.root.rotation.y;
        const s = Math.sin(yaw);
        const c = Math.cos(yaw);
        const inv = 1 / this.totalScale;
        const k = 1 - Math.exp(-9 * dt);
        st.fwd += ((-vx * s - vz * c) * inv - st.fwd) * k;
        st.side += ((vx * c - vz * s) * inv - st.side) * k;
        st.move = Math.min(1, Math.hypot(st.fwd, st.side) / 3);
      }
    }
    this.lastX = p.x;
    this.lastZ = p.z;
    st.t += dt;
    st.dt = dt;

    this.animator.update(dt);
    st.anim = this.animator.current;
    const out = this.out;
    out.set(this.animator.pose);
    if (this.bp.layer) {
      this.writer.buf = out;
      this.bp.layer(st, this.writer);
    }
    const rest = this.rest;
    const joints = this.joints;
    for (let i = 0, o = 0; i < joints.length; i++, o += CHANNELS_PER_JOINT) {
      const j = joints[i];
      j.rotation.set(rest[o] + out[o], rest[o + 1] + out[o + 1], rest[o + 2] + out[o + 2]);
      j.position.set(rest[o + 3] + out[o + 3], rest[o + 4] + out[o + 4], rest[o + 5] + out[o + 5]);
    }

    if (this.flashing) {
      this.flashT -= dt;
      const k = Math.max(0, this.flashT / FLASH_TIME);
      this.applyFlash(k);
      if (k <= 0) this.flashing = false;
    }
    this.updateShadow();
  }

  private applyFlash(k: number): void {
    for (const r of this.mats) {
      if (!r.emissive) continue;
      const lit = r.mat as LitMaterial;
      if (k <= 0) {
        r.emissive.copy(r.baseEmissive);
        lit.emissiveIntensity = r.baseIntensity;
      } else {
        // Blend from the resting emissive toward the flash colour, in "intensity 1" space.
        const b = r.baseIntensity;
        r.emissive.setRGB(
          r.baseEmissive.r * b + (this.flashColor.r - r.baseEmissive.r * b) * k,
          r.baseEmissive.g * b + (this.flashColor.g - r.baseEmissive.g * b) * k,
          r.baseEmissive.b * b + (this.flashColor.b - r.baseEmissive.b * b) * k,
        );
        lit.emissiveIntensity = 1;
      }
    }
  }

  private updateShadow(): void {
    const p = this.root.position;
    const sh = this.shadow;
    const world = this.ctx.world;
    // Re-sample the ground normal only when the actor has moved a little.
    if (world && (this.normalX !== this.normalX || Math.abs(p.x - this.normalX) + Math.abs(p.z - this.normalZ) > 0.3)) {
      this.normalX = p.x;
      this.normalZ = p.z;
      world.normalAt(p.x, p.z, _n);
      if (_n.y > 0.2) {
        _n.applyAxisAngle(UP, -this.root.rotation.y);
        sh.quaternion.setFromUnitVectors(UP, _n);
      }
    }
    sh.position.y = 0.05 - this.shadowDrop;
    const fade = this.shadowDrop > 0 ? Math.max(0.15, 1 - this.shadowDrop / 6) : 1;
    this.shadowMat.opacity = 0.8 * this.opacity * fade;
  }

  /** Brief additive colour flash on every lit material of this actor. null clears it. */
  flash(color: number | null): void {
    if (color === null) {
      this.flashing = false;
      this.flashT = 0;
      this.applyFlash(0);
      return;
    }
    this.flashColor.set(color);
    this.flashT = FLASH_TIME;
    this.flashing = true;
    this.applyFlash(1);
  }

  setOpacity(alpha: number): void {
    const a = Math.max(0, Math.min(1, alpha));
    if (a === this.opacity) return;
    this.opacity = a;
    for (const r of this.mats) {
      const transparent = r.baseTransparent || a < 0.999;
      if (r.mat.transparent !== transparent) {
        r.mat.transparent = transparent;
        r.mat.needsUpdate = true;
      }
      r.mat.opacity = r.baseOpacity * a;
    }
    this.body.visible = a > 0.004;
    this.shadow.visible = a > 0.004;
    this.shadowMat.opacity = 0.8 * a;
  }

  /** Recolours one of the blueprint's materials on this instance only (equipment tints). */
  tint(key: string, color: number): void {
    for (const r of this.mats) {
      if (r.key !== key) continue;
      const c = (r.mat as LitMaterial).color;
      if (c && c.isColor) c.set(color);
    }
  }

  /**
   * Replaces whatever is in a slot (including the built-in weapon). Objects
   * for the hand slots should be modelled with the grip at the origin and the
   * weapon extending along +Y; -Z is the cutting / leading edge. In slot space
   * +Z runs up the forearm, so a shield sits at +Z facing ∓X (outer side).
   */
  attach(slot: AttachSlot, obj: THREE.Object3D | null): void {
    const j = this.joints[this.bp.slots[slot]];
    for (let i = j.children.length - 1; i >= 0; i--) j.remove(j.children[i]);
    if (obj) j.add(obj);
  }

  slotWorld(slot: AttachSlot, out: THREE.Vector3): THREE.Vector3 {
    const j = this.joints[this.bp.slots[slot]];
    j.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(j.matrixWorld);
  }

  /** World position of any joint (unknown names fall back to the root). */
  jointWorld(name: string, out: THREE.Vector3): THREE.Vector3 {
    const i = this.bp.index.get(name);
    const j: THREE.Object3D = i === undefined ? this.root : this.joints[i];
    j.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(j.matrixWorld);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    for (const r of this.mats) r.mat.dispose();
    this.shadowMat.dispose();
  }
}
