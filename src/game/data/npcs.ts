/**
 * The living folk of Vael: who they are, where the world should have put them
 * (POI tags, with fallbacks) and what they sell.
 */
import type { ActorKind } from '../../core/contracts';
import type { RegionId } from '../../core/regions';

export interface NpcDef {
  role: string;
  /** POI tags that may host this NPC, in priority order (compared case-insensitively). */
  tags: string[];
  kind: ActorKind;
  variant?: number;
  scale?: number;
  name: string;
  dialog: string;
  region: RegionId;
  /** Fallback position as an offset from the region centre when the world gives no POI. */
  offset: [number, number];
  /** Wander radius in metres (0 = stands in place). */
  wander: number;
}

/** Named, quest-bearing NPCs. Always present, POI or not. */
export const NAMED_NPCS: NpcDef[] = [
  { role: 'elder', tags: ['npc:elder'], kind: 'wizard', variant: 1, name: 'Elder Maren', dialog: 'elder', region: 'hollowmere', offset: [4, -6], wander: 0 },
  { role: 'merchant', tags: ['npc:merchant', 'npc:trader', 'npc:appleSeller'], kind: 'merchant', name: 'Tobin the Apple-Seller', dialog: 'merchant', region: 'hollowmere', offset: [-9, 5], wander: 0 },
  { role: 'blacksmith', tags: ['npc:blacksmith', 'npc:smith'], kind: 'villager', variant: 2, name: 'Hale the Smith', dialog: 'blacksmith', region: 'hollowmere', offset: [14, 8], wander: 0 },
  { role: 'innkeeper', tags: ['npc:innkeeper', 'npc:tavern', 'npc:barkeep'], kind: 'villager', variant: 1, name: 'Orla of the Lantern Inn', dialog: 'innkeeper', region: 'hollowmere', offset: [-14, -10], wander: 0 },
  { role: 'archmage', tags: ['npc:archmage', 'npc:wizard'], kind: 'wizard', variant: 0, name: 'Archmage Ioren', dialog: 'archmage', region: 'hollowmere', offset: [20, -16], wander: 0 },
  { role: 'widow', tags: ['npc:widow', 'npc:villager'], kind: 'villager', variant: 3, name: 'Widow Anselme', dialog: 'widow', region: 'hollowmere', offset: [-4, 16], wander: 2 },
  { role: 'monk', tags: ['npc:monk', 'npc:brother'], kind: 'monk', variant: 0, name: 'Brother Aldric', dialog: 'monk', region: 'hollowmere', offset: [10, 20], wander: 0 },
  { role: 'witch', tags: ['npc:witch'], kind: 'wizard', variant: 3, name: 'Morwen, Witch of the Drowned Wood', dialog: 'witch', region: 'witchwood', offset: [0, 0], wander: 0 },
  { role: 'gnomeChief', tags: ['npc:gnomeChief', 'npc:chief', 'npc:gnomeKing', 'npc:gnome'], kind: 'gnome', variant: 1, scale: 1.2, name: 'Chief Bramblecap', dialog: 'gnomeChief', region: 'emberwood', offset: [0, 0], wander: 0 },
  { role: 'hermit', tags: ['npc:hermit'], kind: 'wizard', variant: 2, name: 'The Hermit of Glasslake', dialog: 'hermit', region: 'glasslake', offset: [-40, 50], wander: 0 },
  { role: 'maiden', tags: ['npc:maiden'], kind: 'maiden', name: 'The Maiden of Skyfall', dialog: 'maiden', region: 'skyfall', offset: [0, 0], wander: 0 },
];

/** Templates for any other 'npc:<x>' POI the world places. */
export const GENERIC_NPCS: Record<string, Omit<NpcDef, 'tags' | 'region' | 'offset' | 'role'>> = {
  wizard: { kind: 'wizard', name: 'Wizard of the Circle', dialog: 'wizard', wander: 0 },
  villager: { kind: 'villager', name: 'Villager', dialog: 'villager', wander: 5 },
  gnome: { kind: 'gnome', name: 'Gnome', dialog: 'gnome', wander: 6 },
  monk: { kind: 'monk', name: 'Brother of the Hours', dialog: 'monkGeneric', wander: 2 },
  merchant: { kind: 'merchant', name: 'Peddler', dialog: 'peddler', wander: 0 },
  guard: { kind: 'knight', name: 'Lantern Guard', dialog: 'guard', wander: 0 },
  knight: { kind: 'knight', name: 'Lantern Guard', dialog: 'guard', wander: 0 },
};

export interface ShopDef {
  id: string;
  /** Multiplier on item value when buying. */
  markup: number;
  stock: { id: string; qty: number; flag?: string }[];
}

export const SHOPS: Record<string, ShopDef> = {
  merchant: {
    id: 'merchant', markup: 1,
    stock: [
      { id: 'red_apple', qty: 24 }, { id: 'black_bread', qty: 10 }, { id: 'health_potion', qty: 6 }, { id: 'mana_potion', qty: 4 },
      { id: 'wooden_shield', qty: 1 }, { id: 'padded_armor', qty: 1 }, { id: 'bone_dagger', qty: 1 }, { id: 'woodcutter_axe', qty: 1 },
    ],
  },
  blacksmith: {
    id: 'blacksmith', markup: 1,
    stock: [
      { id: 'iron_sword', qty: 1 }, { id: 'iron_mace', qty: 1 }, { id: 'woodcutter_axe', qty: 1 }, { id: 'iron_shield', qty: 1 },
      { id: 'leather_armor', qty: 1 }, { id: 'chain_armor', qty: 1 }, { id: 'iron_greatsword', qty: 1 },
      { id: 'knights_shield', qty: 1, flag: 'smith_stock' }, { id: 'knights_plate_armor', qty: 1, flag: 'smith_stock' },
      { id: 'moonsteel_sword', qty: 1, flag: 'smith_stock' },
    ],
  },
  innkeeper: {
    id: 'innkeeper', markup: 1,
    stock: [{ id: 'hearth_stew', qty: 8 }, { id: 'black_bread', qty: 12 }, { id: 'gnome_cider', qty: 5 }, { id: 'red_apple', qty: 8 }],
  },
  wizard: {
    id: 'wizard', markup: 1,
    stock: [
      { id: 'mana_potion', qty: 6 }, { id: 'tome_frost_shard', qty: 1 }, { id: 'tome_heal', qty: 1 }, { id: 'apprentice_staff', qty: 1 },
      { id: 'arcane_robe_armor', qty: 1 },
    ],
  },
  witch: {
    id: 'witch', markup: 1,
    stock: [
      { id: 'greater_health_potion', qty: 5 }, { id: 'greater_mana_potion', qty: 5 }, { id: 'health_potion', qty: 6 }, { id: 'mana_potion', qty: 6 },
      { id: 'witchwood_staff', qty: 1 }, { id: 'tome_heal', qty: 1 }, { id: 'shadow_dagger', qty: 1 },
    ],
  },
  gnome: {
    id: 'gnome', markup: 1,
    stock: [{ id: 'gnome_cider', qty: 10 }, { id: 'red_apple', qty: 10 }, { id: 'gnome_kings_buckle', qty: 1 }, { id: 'health_potion', qty: 4 }],
  },
  monk: {
    id: 'monk', markup: 1,
    stock: [{ id: 'holy_water', qty: 4 }, { id: 'health_potion', qty: 5 }, { id: 'black_bread', qty: 6 }, { id: 'templar_mace', qty: 1 }],
  },
  hermit: {
    id: 'hermit', markup: 1,
    stock: [
      { id: 'greater_health_potion', qty: 6 }, { id: 'greater_mana_potion', qty: 6 }, { id: 'holy_water', qty: 3 },
      { id: 'moonsteel_sword', qty: 1 }, { id: 'ring_of_embers', qty: 1 }, { id: 'knights_plate_armor', qty: 1 },
    ],
  },
  peddler: {
    id: 'peddler', markup: 1.15,
    stock: [{ id: 'health_potion', qty: 4 }, { id: 'mana_potion', qty: 4 }, { id: 'black_bread', qty: 6 }, { id: 'red_apple', qty: 6 }],
  },
};
