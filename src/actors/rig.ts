/**
 * Blueprint builder: a joint hierarchy plus merged static geometry per
 * (joint, material). Blueprints are built once per kind+variant and shared by
 * every actor instance; instances only own their joint Groups and cloned
 * materials.
 */
import type * as THREE from 'three';
import type { ActorKind, AnimName, AttachSlot, MaterialOpts, TexName } from '../core/contracts';
import { compileClip, PoseWriter, type ClipDef, type ClipSet } from './anim';
import { merge, xf, type Geo, type V3, type Xf } from './geo';

export interface JointDef {
  name: string;
  parent: number;
  pos: V3;
  rot: V3;
}

export interface MatDef {
  tex: TexName;
  opts: MaterialOpts;
}

export interface PartDef {
  joint: number;
  mat: string;
  geo: THREE.BufferGeometry;
}

/** Per-frame inputs for the procedural layer of one actor. */
export interface LayerState {
  /** Actor-local seconds (randomly offset per instance so crowds do not move in sync). */
  t: number;
  dt: number;
  anim: AnimName;
  /** Smoothed 0..1 amount of locomotion, from actual root movement. */
  move: number;
  /** Smoothed local-space velocity: forward (m/s) and to the right. */
  fwd: number;
  side: number;
  /** Per-instance random 0..1. */
  seed: number;
}

/** Additive procedural layer (breathing, cloth sway, tails) applied after the clip. */
export type LayerFn = (s: LayerState, w: PoseWriter) => void;

export interface Blueprint {
  kind: ActorKind;
  joints: JointDef[];
  index: Map<string, number>;
  parts: PartDef[];
  mats: Record<string, MatDef>;
  clips: ClipSet;
  layer: LayerFn | null;
  /** Standing height / body radius in metres AFTER scale. */
  height: number;
  radius: number;
  /** Uniform scale applied to the whole rig. */
  scale: number;
  /** Blob shadow radius in metres AFTER scale. */
  shadow: number;
  slots: Record<AttachSlot, number>;
}

export interface BlueprintMeta {
  kind: ActorKind;
  height: number;
  radius: number;
  scale?: number;
  shadow?: number;
  clips: Record<AnimName, ClipDef>;
  layer?: LayerFn | null;
  /** Joint names used for the attach slots. */
  slots?: Partial<Record<AttachSlot, string>>;
}

const SLOT_DEFAULTS: Record<AttachSlot, string> = { handR: 'slotHandR', handL: 'slotHandL', back: 'slotBack', head: 'slotHead' };

export class Builder {
  readonly joints: JointDef[] = [];
  readonly index = new Map<string, number>();
  readonly mats: Record<string, MatDef> = {};
  private readonly buckets = new Map<string, { joint: number; mat: string; geos: Geo[] }>();

  /** Adds a joint. pos / rot are the rest transform relative to the parent joint. */
  joint(name: string, parent: string | null, pos: V3, rot: V3 = [0, 0, 0]): this {
    if (this.index.has(name)) throw new Error(`[actors] duplicate joint ${name}`);
    const p = parent === null ? -1 : this.index.get(parent);
    if (p === undefined) throw new Error(`[actors] joint ${name}: unknown parent ${parent}`);
    this.index.set(name, this.joints.length);
    this.joints.push({ name, parent: p, pos, rot });
    return this;
  }

  has(name: string): boolean {
    return this.index.has(name);
  }

  /** Registers a material under a key local to this blueprint and returns the key. */
  mat(key: string, tex: TexName, opts: MaterialOpts = {}): string {
    this.mats[key] = { tex, opts };
    return key;
  }

  /** Adds geometry to a joint (in the joint's local space), optionally transformed first. */
  add(joint: string, mat: string, geo: Geo, t?: Xf): this {
    const j = this.index.get(joint);
    if (j === undefined) throw new Error(`[actors] part on unknown joint ${joint}`);
    if (!this.mats[mat]) throw new Error(`[actors] part uses unknown material ${mat}`);
    const key = `${j}|${mat}`;
    let bucket = this.buckets.get(key);
    if (!bucket) this.buckets.set(key, (bucket = { joint: j, mat, geos: [] }));
    bucket.geos.push(xf(geo, t));
    return this;
  }

  finish(meta: BlueprintMeta): Blueprint {
    const parts: PartDef[] = [];
    for (const b of this.buckets.values()) parts.push({ joint: b.joint, mat: b.mat, geo: merge(b.geos) });
    const clips = {} as ClipSet;
    for (const name of Object.keys(meta.clips) as AnimName[]) clips[name] = compileClip(meta.clips[name], this.index);
    const slots = {} as Record<AttachSlot, number>;
    for (const slot of Object.keys(SLOT_DEFAULTS) as AttachSlot[]) {
      const jn = meta.slots?.[slot] ?? SLOT_DEFAULTS[slot];
      const j = this.index.get(jn);
      if (j === undefined) throw new Error(`[actors] ${meta.kind}: missing slot joint ${jn}`);
      slots[slot] = j;
    }
    const scale = meta.scale ?? 1;
    // Only keep materials that are actually used.
    const used: Record<string, MatDef> = {};
    for (const p of parts) used[p.mat] = this.mats[p.mat];
    return {
      kind: meta.kind,
      joints: this.joints,
      index: this.index,
      parts,
      mats: used,
      clips,
      layer: meta.layer ?? null,
      height: meta.height,
      radius: meta.radius,
      scale,
      shadow: meta.shadow ?? meta.radius * 1.5,
      slots,
    };
  }
}

export { PoseWriter };
