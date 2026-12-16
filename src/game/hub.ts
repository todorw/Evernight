/**
 * Shared internals of the game module: the Hub that ties the subsystems together,
 * the internal entity record, and small maths / safety helpers.
 */
import * as THREE from 'three';
import type {
  ActorKind, AnimName, Entity, GameAPI, GameContext, PointOfInterest, SfxName, TexName,
} from '../core/contracts';
import type { RegionId } from '../core/regions';
import type { AttackDef, EnemyDef, BossId } from './data/enemies';
import type { NpcDef } from './data/npcs';
import type { Stats } from './stats';
import type { Inventory } from './inventory';
import type { Quests } from './quests';
import type { Dialogs } from './dialog';
import type { Entities } from './entities';
import type { AI } from './ai';
import type { Combat } from './combat';
import type { Magic } from './magic';
import type { Bosses } from './bosses';
import type { Interactions } from './interact';
import type { Saves } from './save';

export type AIState =
  | 'dormant' | 'idle' | 'wander' | 'chase' | 'windup' | 'recover' | 'stagger' | 'return' | 'special' | 'dead' | 'asleep';

/** A place where something lives. Entities are materialised from slots when the player is near. */
export interface Slot {
  key: string;
  role: 'enemy' | 'npc';
  def: EnemyDef | null;
  npc: NpcDef | null;
  /** NPC role id (named NPCs) for quest markers. */
  npcRole: string | null;
  bossId: BossId | null;
  kind: ActorKind;
  name: string;
  x: number;
  z: number;
  yaw: number;
  /** Wander / spawn scatter radius. */
  radius: number;
  /** Boss arena centre + radius. */
  arenaX: number;
  arenaZ: number;
  arenaR: number;
  level: number;
  region: RegionId;
  variant: number;
  scale: number;
  hpMult: number;
  ent: Ent | null;
  /** ctx.time.elapsed at which a slain occupant may return (Infinity = never). */
  deadUntil: number;
  /** True until first materialised after a reset — lets it appear even when the player is close. */
  fresh: boolean;
  /** Extra condition for existing at all. */
  cond: (() => boolean) | null;
  /** Flag set when the occupant dies (and which keeps it dead). */
  deathFlag: string | null;
  seed: number;
}

/** Internal entity record (superset of the public Entity). */
export interface Ent extends Entity {
  slot: Slot | null;
  def: EnemyDef | null;
  npc: NpcDef | null;
  radius: number;
  damage: number;
  xp: number;
  home: THREE.Vector3;
  homeYaw: number;
  homeRadius: number;
  ai: AIState;
  aiTime: number;
  aggro: boolean;
  /** Current attack + timing. */
  attack: AttackDef | null;
  attackDur: number;
  hitDone: boolean;
  lungeLeft: number;
  cooldown: number;
  /** Per-attack ready times (ctx.time.elapsed). */
  attackReady: Record<string, number>;
  /** Wander. */
  tx: number;
  tz: number;
  wait: number;
  /** Knockback velocity. */
  kx: number;
  kz: number;
  poiseDmg: number;
  slowUntil: number;
  flashTime: number;
  /** Line-of-sight cache. */
  losTimer: number;
  los: boolean;
  /** Stuck handling. */
  stuck: number;
  sidestep: number;
  sideDir: number;
  strafeDir: number;
  /** Death / fade. */
  deadTime: number;
  opacity: number;
  inScene: boolean;
  summoned: boolean;
  /** Extra vertical offset above the ground (hover, flight). */
  lift: number;
  /** Id of the last player swing / spell that hit (once-per-swing). */
  lastHitId: number;
  /** Boss state. */
  phase: number;
  brain: Record<string, number>;
  talking: boolean;
  seed: number;
  invulnerable: boolean;
}

export interface Hub {
  ctx: GameContext;
  api: GameAPI;
  rand: () => number;

  stats: Stats;
  inv: Inventory;
  quests: Quests;
  talk: Dialogs;
  ents: Entities;
  ai: AI;
  combat: Combat;
  magic: Magic;
  bosses: Bosses;
  world: Interactions;
  saves: Saves;

  flag(name: string): boolean;
  num(name: string): number;
  setFlag(name: string, value?: boolean | number): void;

  toast(text: string, kind?: 'info' | 'item' | 'quest' | 'warn'): void;
  sfx(name: SfxName, pos?: THREE.Vector3, volume?: number, pitch?: number): void;
  burst(pos: THREE.Vector3, color: number, count?: number, speed?: number, life?: number, size?: number, gravity?: number, tex?: TexName): void;
  ring(pos: THREE.Vector3, color: number, radius: number, life?: number): void;
  lightning(from: THREE.Vector3, to: THREE.Vector3, color?: number, life?: number): void;
  flash(color: number, strength: number, duration: number): void;
  /** Ground height, never below sea level. */
  ground(x: number, z: number): number;
  /** Finds a walkable spot near x,z between rMin and rMax metres away. */
  findSpot(x: number, z: number, rMin: number, rMax: number, seed: number): { x: number; z: number };
  /** First POI matching one of the tags (exact, then prefix; case-insensitive), optionally within a region. */
  findPoi(tags: string[], region?: RegionId): PointOfInterest | undefined;
}

// ───────────────────────── helpers ─────────────────────────

/** Yaw (0 faces -Z) that looks along dx,dz. */
export const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz);
export const dirX = (yaw: number) => -Math.sin(yaw);
export const dirZ = (yaw: number) => -Math.cos(yaw);

export function dist2(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return Math.sqrt(dx * dx + dz * dz);
}

export function setAnim(e: Ent, anim: AnimName, speed = 1): void {
  if (e.model.current !== anim) e.model.play(anim, { speed });
}

/** String hash → uint32. */
export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const warned = new Set<string>();
export function warnOnce(msg: string): void {
  if (warned.has(msg)) return;
  warned.add(msg);
  console.warn(`[game] ${msg}`);
}

export const TMP_A = new THREE.Vector3();
export const TMP_B = new THREE.Vector3();
export const TMP_C = new THREE.Vector3();
