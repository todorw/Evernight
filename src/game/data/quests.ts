/**
 * Quest definitions. A quest is a list of work objectives followed by an optional
 * turn-in ("Return to …") which a dialog completes.
 */
import type { ActorKind } from '../../core/contracts';
import type { RegionId } from '../../core/regions';
import type { BossId } from './enemies';

export interface MarkerSpec {
  /** NPC role (see npcs.ts). */
  npc?: string;
  boss?: BossId;
  /** First POI found with one of these tag prefixes. */
  poi?: string[];
  /** A named special spawn slot. */
  slot?: string;
  region?: RegionId;
}

export interface ObjectiveDef {
  text: string;
  count?: number;
  /** Progress on kills of these kinds (optionally only inside these regions). */
  kill?: ActorKind[];
  killRegions?: RegionId[];
  /** Progress mirrors the number of this item carried. */
  item?: string;
  /** Done when this flag is true, or (numeric flags) reaches count. */
  flag?: string;
  /** Done by a dialog calling advance(). */
  talk?: string;
  marker?: MarkerSpec;
}

export interface QuestDef {
  id: string;
  title: string;
  giver: string;
  summary: string;
  main: boolean;
  objectives: ObjectiveDef[];
  turnIn?: { npc: string; text: string };
  rewards: { gold?: number; xp?: number; items?: [string, number][] };
  /** Quest started automatically when this one is finished. */
  next?: string;
}

/** Drops that only appear while a quest wants them. */
export interface QuestDrop {
  quest: string;
  item: string;
  kinds?: ActorKind[];
  regions?: RegionId[];
  chance: number;
  /** Stop dropping once this many are carried. */
  max: number;
  /** Guaranteed after this many dry kills. */
  pity?: number;
}

export const QUESTS: QuestDef[] = [
  // ───────────────────────── main ─────────────────────────
  {
    id: 'mq1_wake', title: 'The Unending Night', giver: 'None', main: true,
    summary: 'You woke on the shore below Hollowmere with no name and a rusted blade. The village elder may know what has become of this land.',
    objectives: [{ text: 'Speak with Elder Maren in Hollowmere', talk: 'elder', marker: { npc: 'elder' } }],
    rewards: { xp: 30 },
    next: 'mq2_dead',
  },
  {
    id: 'mq2_dead', title: 'The Restless Dead', giver: 'Elder Maren', main: true,
    summary: 'The dead walk the fields beyond the lanterns of Hollowmere. The Elder will not speak of greater things until they are put back in the earth.',
    objectives: [{
      text: 'Slay the restless dead beyond the lanterns', count: 5, kill: ['skeleton', 'skeletonRobed', 'ghoul'],
      marker: { poi: ['spawn:skeleton', 'spawn:ghoul', 'spawn:'], region: 'hollowmere' },
    }],
    turnIn: { npc: 'elder', text: 'Return to Elder Maren' },
    rewards: { gold: 60, xp: 120, items: [['iron_sword', 1], ['health_potion', 2]] },
    next: 'mq3_witch',
  },
  {
    id: 'mq3_witch', title: 'Lanterns in the Drowned Trees', giver: 'Elder Maren', main: true,
    summary: 'West of Hollowmere lies the Witchwood, where a woman named Morwen keeps the old craft. If there is a road to the Obsidian Spires, she knows where it begins.',
    objectives: [{ text: 'Find Morwen the Witch in the Witchwood', talk: 'witch', marker: { npc: 'witch' } }],
    rewards: { xp: 90 },
    next: 'mq4_relic',
  },
  {
    id: 'mq4_relic', title: 'The Chapel Relic', giver: 'Morwen', main: true,
    summary: 'The Spires are sealed by a sigil of two parts. Morwen can forge the first from a relic of the old faith, kept in the black chapel on Gravemoor — and kept there by a Reaper.',
    objectives: [{ text: 'Take the relic from the Reaper of Gravemoor', count: 1, item: 'chapel_relic', marker: { boss: 'reaper' } }],
    turnIn: { npc: 'witch', text: 'Bring the relic to Morwen' },
    rewards: { gold: 150, xp: 350, items: [['moon_sigil', 1], ['greater_health_potion', 2]] },
    next: 'mq5_crown',
  },
  {
    id: 'mq5_crown', title: 'A Crown That Would Not Die', giver: 'Morwen', main: true,
    summary: "The second half of the key sits on a dead man's brow. At King's Rest the Skeleton King keeps his throne, and a shard of the crown he would not surrender.",
    objectives: [{ text: 'Take the Crown Shard from the Skeleton King', count: 1, item: 'crown_shard', marker: { boss: 'skeletonKing' } }],
    rewards: { xp: 300 },
    next: 'mq6_hermit',
  },
  {
    id: 'mq6_hermit', title: 'The Smith Who Fled', giver: 'Morwen', main: true,
    summary: 'Moon and crown must be joined by one who served the old court. A hermit lives by the bright water of Glasslake Vale; Morwen says his hands remember the work, even if he would rather they did not.',
    objectives: [{ text: 'Bring the Moon Sigil and the Crown Shard to the Hermit of Glasslake', talk: 'hermit', marker: { npc: 'hermit' } }],
    rewards: { xp: 250 },
    next: 'mq7_maiden',
  },
  {
    id: 'mq7_maiden', title: 'Where the Heavens Pour', giver: 'The Hermit', main: true,
    summary: "A key is not a sword. The Dark Lord's armour drinks plain steel. On Skyfall Rise, far to the south, a Maiden keeps the place where the heavens pour; she may bless your blade.",
    objectives: [{ text: 'Seek the Maiden at Skyfall Rise', talk: 'maiden', marker: { npc: 'maiden' } }],
    rewards: { xp: 300 },
    next: 'mq8_lord',
  },
  {
    id: 'mq8_lord', title: 'The Throne at the End of Night', giver: 'The Maiden', main: true,
    summary: 'The key is forged and the blade is blessed. North, past King\'s Rest, the causeway climbs to the Obsidian Spires, where he has sat since the last sunset.',
    objectives: [
      { text: 'Pass the wall of night at the Obsidian Spires', flag: 'spires_open', marker: { boss: 'darkLord' } },
      { text: 'Slay the Dark Lord', flag: 'boss_darkLord_dead', marker: { boss: 'darkLord' } },
    ],
    rewards: { xp: 2000 },
  },

  // ───────────────────────── side ─────────────────────────
  {
    id: 'sq_dragon', title: 'The Wyrm of Glasslake', giver: 'The Hermit', main: false,
    summary: 'A wyrm sleeps on its hoard above the bright water. It may be slain — or, with a draught brewed from three wraith essences, stilled forever without a blow.',
    objectives: [{ text: "Slay the wyrm, or still it with the Hermit's draught", flag: 'dragon_resolved', marker: { boss: 'dragon' } }],
    turnIn: { npc: 'hermit', text: 'Return to the Hermit of Glasslake' },
    rewards: { gold: 300, xp: 600 },
  },
  {
    id: 'sq_hats', title: 'The Matter of the Hats', giver: 'Chief Bramblecap', main: false,
    summary: 'Something in the Emberwood has been making off with gnome hats. A gnome without a hat is, the Chief explains, "only a small loud man".',
    objectives: [{ text: 'Recover stolen hats from the creatures of the Emberwood', count: 4, item: 'gnome_hat', marker: { region: 'emberwood' } }],
    turnIn: { npc: 'gnomeChief', text: 'Return the hats to Chief Bramblecap' },
    rewards: { gold: 80, xp: 150, items: [['lucky_acorn', 1], ['gnome_cider', 3]] },
  },
  {
    id: 'sq_ore', title: 'Iron for the Forge', giver: 'Hale the Smith', main: false,
    summary: 'The mines are lost to the dark, and Hale cannot forge from nothing. The dead still carry iron, and so do the knights at King\'s Rest.',
    objectives: [{ text: 'Gather iron ore', count: 5, item: 'iron_ore' }],
    turnIn: { npc: 'blacksmith', text: 'Bring the ore to Hale the Smith' },
    rewards: { xp: 180, items: [['knights_sword', 1]] },
  },
  {
    id: 'sq_cellar', title: 'The Thing in the Cellar', giver: 'Orla', main: false,
    summary: "Something came up through the cellar drain of the Lantern Inn, ate a week of stores, and went to ground outside the village. Orla wants it dead before it comes back hungry.",
    objectives: [{ text: 'Hunt down the Cellar Ghoul outside Hollowmere', flag: 'cellar_ghoul_dead', marker: { slot: 'cellar_ghoul' } }],
    turnIn: { npc: 'innkeeper', text: 'Tell Orla it is done' },
    rewards: { gold: 70, xp: 120, items: [['hearth_stew', 3]] },
  },
  {
    id: 'sq_monks', title: 'Apples for the Brothers', giver: 'Brother Aldric', main: false,
    summary: 'The brothers keep a vigil that needs red apples — one for each hour of a day that no longer comes. They are six short.',
    objectives: [{ text: 'Gather red apples', count: 6, item: 'red_apple', marker: { npc: 'merchant' } }],
    turnIn: { npc: 'monk', text: 'Bring the apples to Brother Aldric' },
    rewards: { xp: 120, items: [['monks_charm', 1], ['holy_water', 2]] },
  },
  {
    id: 'sq_staff', title: 'The Lost Staff', giver: 'Archmage Ioren', main: false,
    summary: 'Ioren of the Circle went into the Witchwood with a staff and came out without one. A wraith has it now. He would rather the Circle did not hear of this.',
    objectives: [{ text: "Recover Ioren's staff from the wraiths of the Witchwood", count: 1, item: 'lost_staff_of_ioren', marker: { poi: ['spawn:wraith'], region: 'witchwood' } }],
    turnIn: { npc: 'archmage', text: 'Return the staff to Archmage Ioren' },
    rewards: { gold: 60, xp: 220, items: [['tome_chain_lightning', 1]] },
  },
  {
    id: 'sq_flowers', title: 'Flowers for the Grave', giver: 'Widow Anselme', main: false,
    summary: "Anselme's husband lies on Gravemoor, where she can no longer walk. She asks for three grave-lilies from the moor, that she may keep something of him in the house.",
    objectives: [{ text: 'Gather grave-lilies on Gravemoor', count: 3, item: 'grave_lily', marker: { region: 'gravemoor' } }],
    turnIn: { npc: 'widow', text: 'Bring the lilies to Widow Anselme' },
    rewards: { xp: 160, items: [['widows_ring', 1]] },
  },
  {
    id: 'sq_essence', title: 'Essence of the Drowned', giver: 'Morwen', main: false,
    summary: 'The wraiths of the Witchwood were people once. What is left of them, Morwen can put to use. She does not say this kindly, nor unkindly.',
    objectives: [{ text: 'Collect wraith essence', count: 5, item: 'wraith_essence', marker: { poi: ['spawn:wraith'], region: 'witchwood' } }],
    turnIn: { npc: 'witch', text: 'Bring the essences to Morwen' },
    rewards: { xp: 240, items: [['tome_shadow_lance', 1], ['mana_potion', 3]] },
  },
  {
    id: 'sq_lore', title: 'The Stones Remember', giver: 'Elder Maren', main: false,
    summary: 'Along the old roads stand stones cut with the history of Vael. The Elder can no longer walk to them. Read them, and carry back what they say.',
    objectives: [{ text: 'Read the old stones of Vael', count: 5, flag: 'lore_read', marker: { poi: ['lore'] } }],
    turnIn: { npc: 'elder', text: 'Tell Elder Maren what the stones say' },
    rewards: { gold: 100, xp: 300, items: [['scholars_circlet', 1]] },
  },
  {
    id: 'sq_road', title: 'The Apple Road', giver: 'Tobin', main: false,
    summary: "Ghouls have taken to the roads and have developed, Tobin says bitterly, a taste for his carts. He will pay to have them thinned.",
    objectives: [{ text: 'Slay ghouls on the roads', count: 5, kill: ['ghoul'], marker: { poi: ['spawn:ghoul'] } }],
    turnIn: { npc: 'merchant', text: 'Return to Tobin the apple-seller' },
    rewards: { gold: 120, xp: 150, items: [['red_apple', 6]] },
  },
];

export const QUEST_BY_ID: Record<string, QuestDef> = Object.fromEntries(QUESTS.map((q) => [q.id, q]));

export const QUEST_DROPS: QuestDrop[] = [
  { quest: 'sq_hats', item: 'gnome_hat', regions: ['emberwood'], chance: 0.6, max: 4, pity: 2 },
  { quest: 'sq_ore', item: 'iron_ore', kinds: ['skeleton', 'skeletonRobed', 'darkKnight', 'ghoul'], chance: 0.35, max: 5, pity: 3 },
  { quest: 'sq_staff', item: 'lost_staff_of_ioren', kinds: ['wraith'], chance: 0.34, max: 1, pity: 3 },
];
