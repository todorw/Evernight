/**
 * Bestiary of Vael: stats, attack patterns, resistances and loot for every hostile kind.
 * Levels scale stats by the region level the creature spawns in (see scaleHp/scaleDamage/scaleXp).
 */
import type { ActorKind, AnimName, DamageType, SfxName } from '../../core/contracts';
import type { RegionId } from '../../core/regions';

export interface AttackDef {
  id: string;
  kind: 'melee' | 'projectile' | 'special';
  anim: AnimName;
  /** Begin the attack when the target is no further than this (edge to edge). */
  range: number;
  minRange?: number;
  /** Distance (edge to edge) the blow still connects at on the hit frame. */
  reach: number;
  /** Full arc in radians in front of the attacker that the blow covers. */
  arc: number;
  /** Multiplier on the creature's base damage. */
  mult: number;
  type?: DamageType;
  /** Fraction of the animation at which the hit lands. */
  hitFrac: number;
  animSpeed?: number;
  /** Recovery after the animation before the next action. */
  cooldown: number;
  weight: number;
  /** Metres stepped forward during the wind-up. */
  lunge?: number;
  knock?: number;
  special?: string;
  projSpeed?: number;
  projColor?: number;
  /** Seconds before this particular attack may be chosen again. */
  every?: number;
  /** Follow-up attack id chained without recovery. */
  chain?: string;
  chainChance?: number;
  minPhase?: number;
  /** Never picked at random; only used as a chain follow-up. */
  chainOnly?: boolean;
}

export interface LootEntry {
  id: string;
  chance: number;
  min?: number;
  max?: number;
}

export interface EnemyDef {
  id: string;
  kind: ActorKind;
  name: string;
  hp: number;
  damage: number;
  xp: number;
  walk: number;
  run: number;
  /** Turn rate, rad/s. */
  turn: number;
  sight: number;
  leash: number;
  /** Casters try to hold this distance. */
  prefer?: number;
  type: DamageType;
  resist: Partial<Record<DamageType, number>>;
  /** Extra multiplier taken from maces. */
  blunt?: number;
  poise: number;
  staggerTime: number;
  attacks: AttackDef[];
  loot: LootEntry[];
  gold: [number, number];
  hitSfx: SfxName;
  dust: number;
  /** Seconds until a slain one walks again. */
  respawn: number;
  hover?: number;
  scale?: number;
  variant?: number;
  boss?: boolean;
  seated?: boolean;
  eye?: number;
}

const D = Math.PI / 180;

const melee = (
  id: string, anim: AnimName, range: number, reach: number, arcDeg: number, mult: number, hitFrac: number, cooldown: number, weight: number,
  extra: Partial<AttackDef> = {},
): AttackDef => ({ id, kind: 'melee', anim, range, reach, arc: arcDeg * D, mult, hitFrac, cooldown, weight, ...extra });

const bolt = (
  id: string, range: number, minRange: number, mult: number, type: DamageType, color: number, speed: number, cooldown: number, weight: number,
  extra: Partial<AttackDef> = {},
): AttackDef => ({
  id, kind: 'projectile', anim: 'cast', range, minRange, reach: range, arc: Math.PI, mult, type, hitFrac: 0.6, cooldown, weight,
  projSpeed: speed, projColor: color, ...extra,
});

const special = (id: string, anim: AnimName, range: number, minRange: number, every: number, weight: number, extra: Partial<AttackDef> = {}): AttackDef => ({
  id, kind: 'special', special: id, anim, range, minRange, reach: range, arc: Math.PI * 2, mult: 1, hitFrac: 0.6, cooldown: 1.2, weight, every, ...extra,
});

const list: EnemyDef[] = [
  {
    id: 'skeleton', kind: 'skeleton', name: 'Restless Dead',
    hp: 34, damage: 9, xp: 14, walk: 1.3, run: 3.5, turn: 5, sight: 17, leash: 36,
    type: 'physical', resist: { holy: 1.6, shadow: 0.5, frost: 0.8, lightning: 0.9 }, blunt: 1.45,
    poise: 14, staggerTime: 0.5,
    attacks: [
      melee('slash', 'attack', 2.0, 2.4, 100, 1.0, 0.5, 1.1, 3),
      melee('lunge', 'attack2', 3.6, 2.5, 70, 1.3, 0.55, 1.6, 1, { lunge: 2.2, minRange: 2.0 }),
    ],
    loot: [
      { id: 'bone_fragment', chance: 0.5 }, { id: 'old_coin', chance: 0.12 }, { id: 'iron_ore', chance: 0.12 },
      { id: 'health_potion', chance: 0.08 }, { id: 'red_apple', chance: 0.06 }, { id: 'iron_sword', chance: 0.015 },
    ],
    gold: [2, 7], hitSfx: 'hitBone', dust: 0xd8d2b0, respawn: 240,
  },
  {
    id: 'skeletonRobed', kind: 'skeletonRobed', name: 'Bone Cantor',
    hp: 28, damage: 11, xp: 20, walk: 1.2, run: 3.0, turn: 5, sight: 21, leash: 38, prefer: 11,
    type: 'shadow', resist: { holy: 1.6, shadow: 0.4, frost: 0.8 }, blunt: 1.45,
    poise: 10, staggerTime: 0.6,
    attacks: [
      bolt('hex', 19, 4, 1.0, 'shadow', 0x7aff6a, 13, 2.2, 4),
      melee('rap', 'attack', 1.9, 2.3, 90, 0.7, 0.5, 1.3, 2),
    ],
    loot: [
      { id: 'bone_fragment', chance: 0.4 }, { id: 'mana_potion', chance: 0.16 }, { id: 'amethyst_shard', chance: 0.07 },
      { id: 'old_coin', chance: 0.15 }, { id: 'apprentice_staff', chance: 0.02 },
    ],
    gold: [4, 10], hitSfx: 'hitBone', dust: 0xb8d8a0, respawn: 240,
  },
  {
    id: 'ghoul', kind: 'ghoul', name: 'Ghoul',
    hp: 46, damage: 10, xp: 18, walk: 1.5, run: 4.7, turn: 6.5, sight: 15, leash: 38,
    type: 'physical', resist: { fire: 1.4, holy: 1.2, shadow: 0.8 },
    poise: 16, staggerTime: 0.45,
    attacks: [
      melee('claw', 'attack', 1.9, 2.3, 100, 0.9, 0.45, 0.8, 3),
      melee('rake', 'attack2', 2.0, 2.4, 120, 1.1, 0.5, 1.2, 2),
      melee('pounce', 'heavy', 6.0, 2.6, 80, 1.5, 0.6, 1.9, 2, { lunge: 4.6, minRange: 3.2, every: 5 }),
    ],
    loot: [
      { id: 'ghoul_claw', chance: 0.45 }, { id: 'old_coin', chance: 0.1 }, { id: 'red_apple', chance: 0.1 },
      { id: 'health_potion', chance: 0.07 }, { id: 'black_bread', chance: 0.06 },
    ],
    gold: [1, 6], hitSfx: 'hitFlesh', dust: 0x7a9a3a, respawn: 240,
  },
  {
    id: 'wraith', kind: 'wraith', name: 'Drowned Wraith',
    hp: 40, damage: 13, xp: 26, walk: 1.4, run: 3.3, turn: 4.5, sight: 20, leash: 40, prefer: 9, hover: 0.45,
    type: 'frost', resist: { physical: 0.35, holy: 1.6, fire: 1.25, shadow: 0.25, frost: 0.5, lightning: 1.2 },
    poise: 12, staggerTime: 0.5,
    attacks: [
      bolt('wail', 17, 3.5, 1.0, 'frost', 0x7a8cff, 10.5, 2.6, 4),
      melee('touch', 'attack', 2.0, 2.5, 110, 0.9, 0.5, 1.4, 2, { type: 'shadow' }),
    ],
    loot: [
      { id: 'wraith_essence', chance: 0.6 }, { id: 'mana_potion', chance: 0.18 }, { id: 'amethyst_shard', chance: 0.1 },
    ],
    gold: [3, 9], hitSfx: 'hitFlesh', dust: 0x8a70ff, respawn: 260,
  },
  {
    id: 'darkKnight', kind: 'darkKnight', name: 'Oathless Knight',
    hp: 78, damage: 16, xp: 46, walk: 1.3, run: 3.3, turn: 4.2, sight: 19, leash: 40,
    type: 'physical', resist: { physical: 0.8, lightning: 1.4, holy: 1.15, shadow: 0.7 },
    poise: 42, staggerTime: 0.4,
    attacks: [
      melee('cut', 'attack', 2.4, 2.9, 110, 1.0, 0.5, 1.0, 3, { chain: 'backcut', chainChance: 0.45 }),
      melee('backcut', 'attack2', 2.6, 2.9, 120, 1.1, 0.5, 1.4, 1),
      melee('cleave', 'heavy', 3.6, 3.2, 60, 1.7, 0.62, 2.0, 2, { lunge: 1.8, knock: 5 }),
    ],
    loot: [
      { id: 'knight_emblem', chance: 0.4 }, { id: 'iron_ore', chance: 0.45, min: 1, max: 2 }, { id: 'health_potion', chance: 0.16 },
      { id: 'greater_health_potion', chance: 0.06 }, { id: 'knights_shield', chance: 0.025 }, { id: 'iron_greatsword', chance: 0.025 },
      { id: 'chain_armor', chance: 0.02 },
    ],
    gold: [8, 22], hitSfx: 'hitMetal', dust: 0xa8a8c8, respawn: 300,
  },
  {
    id: 'reaper', kind: 'reaper', name: 'Reaper Shade',
    hp: 120, damage: 17, xp: 70, walk: 1.5, run: 3.6, turn: 5, sight: 21, leash: 42,
    type: 'shadow', resist: { physical: 0.8, holy: 1.5, shadow: 0.3, frost: 0.8 },
    poise: 36, staggerTime: 0.4, scale: 0.9,
    attacks: [
      melee('sweep', 'attack', 2.9, 3.5, 160, 1.0, 0.5, 1.2, 3),
      melee('reap', 'heavy', 3.6, 3.8, 70, 1.5, 0.6, 1.9, 2, { lunge: 2 }),
      special('blink', 'cast', 26, 6, 11, 3),
    ],
    loot: [
      { id: 'amethyst_shard', chance: 0.4 }, { id: 'greater_mana_potion', chance: 0.2 }, { id: 'wraith_essence', chance: 0.3 },
      { id: 'shadow_dagger', chance: 0.04 }, { id: 'silver_candlestick', chance: 0.2 },
    ],
    gold: [14, 30], hitSfx: 'hitFlesh', dust: 0x503070, respawn: 360,
  },

  // ───────────────────────── bosses ─────────────────────────
  {
    id: 'boss_reaper', kind: 'reaper', name: 'The Reaper of Gravemoor',
    hp: 560, damage: 21, xp: 600, walk: 1.6, run: 3.9, turn: 5.5, sight: 30, leash: 60,
    type: 'shadow', resist: { physical: 0.85, holy: 1.45, shadow: 0.25, frost: 0.85 },
    poise: 90, staggerTime: 0.35, scale: 1.3, boss: true,
    attacks: [
      melee('sweep', 'attack', 3.3, 4.1, 170, 1.0, 0.5, 1.0, 3, { chain: 'backsweep', chainChance: 0.45 }),
      melee('backsweep', 'attack2', 3.5, 4.1, 170, 0.95, 0.5, 1.4, 1),
      melee('reap', 'heavy', 4.4, 4.5, 70, 1.6, 0.62, 1.9, 2, { lunge: 2.4, knock: 6 }),
      bolt('gravebolt', 24, 8, 0.8, 'shadow', 0x70ff60, 15, 1.4, 2, { every: 4 }),
      special('blink', 'cast', 34, 5, 9, 4),
    ],
    loot: [],
    gold: [120, 160], hitSfx: 'hitFlesh', dust: 0x503070, respawn: 0,
  },
  {
    id: 'boss_skeletonKing', kind: 'skeletonKing', name: 'The Skeleton King',
    hp: 980, damage: 29, xp: 1100, walk: 1.4, run: 3.2, turn: 4.2, sight: 30, leash: 60,
    type: 'physical', resist: { holy: 1.4, shadow: 0.4, frost: 0.8, lightning: 0.9 }, blunt: 1.3,
    poise: 140, staggerTime: 0.35, scale: 1.25, boss: true, seated: true,
    attacks: [
      melee('cleave', 'attack', 3.6, 4.5, 130, 1.0, 0.5, 0.9, 3, { chain: 'cleave2', chainChance: 0.6 }),
      melee('cleave2', 'attack2', 3.9, 4.5, 140, 1.1, 0.5, 1.2, 1, { chain: 'overhead', chainChance: 0.35 }),
      melee('overhead', 'heavy', 4.8, 4.9, 50, 1.75, 0.62, 2.0, 2, { lunge: 2.6, knock: 7 }),
      special('shockwave', 'heavy', 16, 0, 8, 3, { cooldown: 1.6 }),
    ],
    loot: [],
    gold: [220, 280], hitSfx: 'hitBone', dust: 0xd8d2b0, respawn: 0,
  },
  {
    id: 'boss_dragon', kind: 'dragon', name: 'Vharuun, Wyrm of Glasslake',
    hp: 1500, damage: 33, xp: 1600, walk: 1.8, run: 4.2, turn: 2.4, sight: 34, leash: 70,
    type: 'physical', resist: { frost: 1.5, fire: 0.15, physical: 0.9, shadow: 0.9 },
    poise: 220, staggerTime: 0.3, boss: true,
    attacks: [
      melee('bite', 'attack', 4.0, 5.2, 80, 1.1, 0.5, 1.4, 3, { lunge: 1.5 }),
      melee('tail', 'attack2', 4.6, 6.0, 360, 0.9, 0.55, 1.8, 2, { knock: 9 }),
      special('breath', 'breath', 17, 3, 7, 4, { cooldown: 1.5, type: 'fire' }),
    ],
    loot: [],
    gold: [380, 460], hitSfx: 'hitMetal', dust: 0xffa040, respawn: 0,
  },
  {
    id: 'boss_darkLord', kind: 'darkLord', name: 'The Dark Lord',
    hp: 1900, damage: 37, xp: 3000, walk: 1.5, run: 3.6, turn: 4.6, sight: 34, leash: 70,
    type: 'shadow', resist: { holy: 1.3, shadow: 0.2, physical: 0.9, fire: 0.9, frost: 0.9 },
    poise: 180, staggerTime: 0.3, scale: 1.3, boss: true, seated: true,
    attacks: [
      melee('slash', 'attack', 3.6, 4.4, 130, 1.0, 0.5, 0.9, 3, { chain: 'slash2', chainChance: 0.65, type: 'physical' }),
      melee('slash2', 'attack2', 3.9, 4.4, 140, 1.05, 0.5, 1.1, 1, { chain: 'crush', chainChance: 0.4, type: 'physical' }),
      melee('crush', 'heavy', 5.0, 4.9, 55, 1.7, 0.62, 1.9, 2, { lunge: 3, knock: 7 }),
      bolt('lance', 28, 7, 0.85, 'shadow', 0xc040ff, 22, 1.2, 3, { every: 3.5 }),
      special('lances', 'cast', 28, 6, 6, 3, { minPhase: 2 }),
      special('storm', 'cast', 40, 0, 7.5, 4, { minPhase: 2, cooldown: 1.0 }),
      special('slam', 'cast', 40, 4, 11, 4, { minPhase: 2, cooldown: 0.6 }),
    ],
    loot: [],
    gold: [0, 0], hitSfx: 'hitMetal', dust: 0x6040c0, respawn: 0,
  },
];

export const ENEMIES: Record<string, EnemyDef> = Object.fromEntries(list.map((e) => [e.id, e]));

/** Spawn-tag aliases a world builder might reasonably use → bestiary ids. */
export const SPAWN_ALIASES: Record<string, string> = {
  skeleton: 'skeleton', skeletons: 'skeleton', undead: 'skeleton', dead: 'skeleton',
  skeletonrobed: 'skeletonRobed', skeletonmage: 'skeletonRobed', cantor: 'skeletonRobed', mage: 'skeletonRobed', cultist: 'skeletonRobed',
  ghoul: 'ghoul', ghouls: 'ghoul',
  wraith: 'wraith', wraiths: 'wraith', ghost: 'wraith', spectre: 'wraith',
  darkknight: 'darkKnight', knight: 'darkKnight', knights: 'darkKnight',
  reaper: 'reaper', reapers: 'reaper',
};

export const BOSS_IDS = ['reaper', 'skeletonKing', 'dragon', 'darkLord'] as const;
export type BossId = (typeof BOSS_IDS)[number];

export const BOSS_REGION: Record<BossId, RegionId> = {
  reaper: 'gravemoor',
  skeletonKing: 'kingsrest',
  dragon: 'glasslake',
  darkLord: 'spires',
};

/** Used only when the world provides no spawn areas for a region. */
export const FALLBACK_SPAWNS: Partial<Record<RegionId, { def: string; count: number }[]>> = {
  hollowmere: [{ def: 'skeleton', count: 3 }, { def: 'skeleton', count: 3 }, { def: 'ghoul', count: 2 }],
  emberwood: [{ def: 'ghoul', count: 3 }, { def: 'skeleton', count: 3 }, { def: 'ghoul', count: 3 }, { def: 'skeletonRobed', count: 2 }],
  witchwood: [{ def: 'ghoul', count: 3 }, { def: 'wraith', count: 3 }, { def: 'wraith', count: 2 }, { def: 'ghoul', count: 3 }],
  gravemoor: [{ def: 'skeleton', count: 4 }, { def: 'skeletonRobed', count: 3 }, { def: 'skeleton', count: 4 }, { def: 'reaper', count: 1 }],
  glasslake: [{ def: 'wraith', count: 3 }, { def: 'skeleton', count: 3 }, { def: 'darkKnight', count: 2 }],
  kingsrest: [{ def: 'darkKnight', count: 3 }, { def: 'skeletonRobed', count: 3 }, { def: 'darkKnight', count: 2 }],
  spires: [{ def: 'darkKnight', count: 3 }, { def: 'wraith', count: 3 }, { def: 'reaper', count: 1 }, { def: 'darkKnight', count: 3 }],
};

export const scaleHp = (base: number, level: number) => Math.round(base * (1 + 0.2 * (level - 1)));
export const scaleDamage = (base: number, level: number) => base * (1 + 0.13 * (level - 1));
export const scaleXp = (base: number, level: number) => Math.round(base * (1 + 0.28 * (level - 1)));
