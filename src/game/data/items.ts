/**
 * Every item on the isle of Vael.
 *
 * Ids are lowercase_snake and CONTAIN their type keyword ('sword', 'greatsword', 'axe', 'mace',
 * 'staff', 'dagger', 'shield', 'armor') because the player controller picks visuals from the id.
 */
import type { ItemDef } from '../../core/contracts';

const list: ItemDef[] = [
  // ───────────── swords ─────────────
  {
    id: 'rusted_sword', name: 'Rusted Sword', type: 'weapon', slot: 'weapon', rarity: 'common', icon: 'sword',
    damage: 8, damageType: 'physical', value: 6,
    desc: 'Salt has eaten the edge. It was in your hand when you woke, and you do not remember drawing it.',
  },
  {
    id: 'iron_sword', name: 'Iron Sword', type: 'weapon', slot: 'weapon', rarity: 'common', icon: 'sword',
    damage: 13, damageType: 'physical', value: 60,
    desc: 'Plain Hollowmere iron. It asks nothing of you and promises nothing.',
  },
  {
    id: 'knights_sword', name: "Knight's Longsword", type: 'weapon', slot: 'weapon', rarity: 'fine', icon: 'sword',
    damage: 19, damageType: 'physical', value: 190,
    desc: 'The crest on the pommel has been filed away. Whoever carried it did not wish to be remembered.',
  },
  {
    id: 'moonsteel_sword', name: 'Moonsteel Sword', type: 'weapon', slot: 'weapon', rarity: 'rare', icon: 'sword',
    damage: 26, damageType: 'physical', value: 520, bonus: { grace: 1 },
    desc: 'Forged in the last year of the sun and quenched in Glasslake. It is cold even in the hand.',
  },
  {
    id: 'wyrmfang_sword', name: 'Wyrmfang', type: 'weapon', slot: 'weapon', rarity: 'relic', icon: 'sword',
    damage: 36, damageType: 'fire', value: 1400, bonus: { might: 2 },
    desc: 'A tooth of the Glasslake wyrm, bound in black iron. The blade remembers the fire it grew beside.',
  },
  // ───────────── greatswords ─────────────
  {
    id: 'iron_greatsword', name: 'Iron Greatsword', type: 'weapon', slot: 'weapon', rarity: 'fine', icon: 'sword',
    damage: 24, damageType: 'physical', value: 260,
    desc: 'More bar than blade. It ends arguments slowly, but it ends them.',
  },
  {
    id: 'kingsbane_greatsword', name: 'Kingsbane', type: 'weapon', slot: 'weapon', rarity: 'relic', icon: 'sword',
    damage: 33, damageType: 'shadow', value: 1200, bonus: { vigor: 2 },
    desc: 'The sword of a king who would not lie down. It hums faintly, like a held breath.',
  },
  // ───────────── axes ─────────────
  {
    id: 'woodcutter_axe', name: "Woodcutter's Axe", type: 'weapon', slot: 'weapon', rarity: 'common', icon: 'axe',
    damage: 11, damageType: 'physical', value: 40,
    desc: 'The Emberwood has no more need of woodcutters. The axe has found other work.',
  },
  {
    id: 'gravewarden_axe', name: "Gravewarden's Axe", type: 'weapon', slot: 'weapon', rarity: 'rare', icon: 'axe',
    damage: 25, damageType: 'shadow', value: 600,
    desc: 'A crescent of black iron on a yew haft. It was made to keep the dead in the ground.',
  },
  // ───────────── maces ─────────────
  {
    id: 'iron_mace', name: 'Iron Mace', type: 'weapon', slot: 'weapon', rarity: 'common', icon: 'mace',
    damage: 12, damageType: 'physical', value: 70,
    desc: 'Bone does not bleed, but it breaks. The smith swears by it.',
  },
  {
    id: 'templar_mace', name: 'Templar Mace', type: 'weapon', slot: 'weapon', rarity: 'rare', icon: 'mace',
    damage: 21, damageType: 'holy', value: 560,
    desc: 'The flanges are stamped with a sun. The order that bore it is gone; the sun followed after.',
  },
  // ───────────── daggers ─────────────
  {
    id: 'bone_dagger', name: 'Bone Dagger', type: 'weapon', slot: 'weapon', rarity: 'common', icon: 'dagger',
    damage: 7, damageType: 'physical', value: 30, bonus: { grace: 1 },
    desc: 'Whittled from a thigh bone. Quick in the hand, and it finds the gaps.',
  },
  {
    id: 'shadow_dagger', name: 'Duskfang Dagger', type: 'weapon', slot: 'weapon', rarity: 'rare', icon: 'dagger',
    damage: 17, damageType: 'shadow', value: 480, bonus: { grace: 3 },
    desc: 'It casts no reflection. Those who carried it rarely needed a second stroke.',
  },
  // ───────────── staves ─────────────
  {
    id: 'apprentice_staff', name: "Apprentice's Staff", type: 'weapon', slot: 'weapon', rarity: 'common', icon: 'staff',
    damage: 6, damageType: 'physical', value: 80, bonus: { arcana: 2 },
    desc: 'Ash wood, worn smooth where a nervous hand has gripped it.',
  },
  {
    id: 'witchwood_staff', name: 'Witchwood Staff', type: 'weapon', slot: 'weapon', rarity: 'fine', icon: 'staff',
    damage: 10, damageType: 'shadow', value: 280, bonus: { arcana: 4, maxMp: 15 },
    desc: 'Cut from a drowned tree. Water still beads on it, though it has been dry for years.',
  },
  {
    id: 'archmage_staff', name: 'Staff of the Circle', type: 'weapon', slot: 'weapon', rarity: 'rare', icon: 'staff',
    damage: 14, damageType: 'lightning', value: 700, bonus: { arcana: 6, maxMp: 30 },
    desc: 'Nine wizards carved their names along it. Seven of the names have been scratched out.',
  },
  // ───────────── shields ─────────────
  {
    id: 'wooden_shield', name: 'Wooden Shield', type: 'shield', slot: 'offhand', rarity: 'common', icon: 'shield',
    armor: 2, value: 20,
    desc: 'Planks and a strap. It has stopped one blow already, by the look of it.',
  },
  {
    id: 'iron_shield', name: 'Iron Round Shield', type: 'shield', slot: 'offhand', rarity: 'common', icon: 'shield',
    armor: 4, value: 110,
    desc: 'Heavy, dented, honest.',
  },
  {
    id: 'knights_shield', name: "Knight's Kite Shield", type: 'shield', slot: 'offhand', rarity: 'fine', icon: 'shield',
    armor: 6, value: 320,
    desc: 'The paint is gone but the shape of a tower can still be felt under the thumb.',
  },
  {
    id: 'dragonscale_shield', name: 'Dragonscale Shield', type: 'shield', slot: 'offhand', rarity: 'relic', icon: 'shield',
    armor: 9, value: 1100, bonus: { maxHp: 25 },
    desc: 'A single scale from the wyrm of Glasslake, rimmed in iron. Fire slides from it like rain.',
  },
  // ───────────── armour ─────────────
  {
    id: 'padded_armor', name: 'Padded Jack', type: 'armor', slot: 'armor', rarity: 'common', icon: 'armor',
    armor: 3, value: 35,
    desc: 'Quilted wool, stiff with old sweat. Better than skin.',
  },
  {
    id: 'leather_armor', name: 'Leather Hauberk', type: 'armor', slot: 'armor', rarity: 'common', icon: 'armor',
    armor: 5, value: 120,
    desc: 'Boiled leather laced with cord. It creaks when you breathe.',
  },
  {
    id: 'chain_armor', name: 'Chain Hauberk', type: 'armor', slot: 'armor', rarity: 'fine', icon: 'armor',
    armor: 9, value: 340,
    desc: 'Ten thousand rings, each one closed by hand, in a year when there was still daylight to work by.',
  },
  {
    id: 'knights_plate_armor', name: "Knight's Plate", type: 'armor', slot: 'armor', rarity: 'rare', icon: 'armor',
    armor: 14, value: 800, bonus: { vigor: 1 },
    desc: 'Plate of the old order. The straps have been mended many times by many hands.',
  },
  {
    id: 'arcane_robe_armor', name: 'Robe of the Circle', type: 'armor', slot: 'armor', rarity: 'fine', icon: 'armor',
    armor: 4, value: 380, bonus: { arcana: 4, maxMp: 20 },
    desc: 'Violet wool, marbled with silver thread that moves when it is not watched.',
  },
  {
    id: 'obsidian_plate_armor', name: 'Obsidian Plate', type: 'armor', slot: 'armor', rarity: 'relic', icon: 'armor',
    armor: 19, value: 1600, bonus: { vigor: 2, might: 1 },
    desc: 'Midnight-blue plate from the Spires. It fits as though it had been waiting.',
  },
  // ───────────── trinkets ─────────────
  {
    id: 'lucky_acorn', name: 'Lucky Acorn', type: 'trinket', slot: 'trinket', rarity: 'fine', icon: 'gem',
    value: 150, bonus: { grace: 3 },
    desc: 'A gnome has polished it for forty years. He says it has not yet decided to become a tree.',
  },
  {
    id: 'widows_ring', name: "Widow's Ring", type: 'trinket', slot: 'trinket', rarity: 'fine', icon: 'ring',
    value: 160, bonus: { vigor: 3 },
    desc: 'A thin silver band. Inside: "Until morning."',
  },
  {
    id: 'monks_charm', name: "Brothers' Charm", type: 'trinket', slot: 'trinket', rarity: 'fine', icon: 'ring',
    value: 200, bonus: { maxHp: 30, vigor: 1 },
    desc: 'An apple seed sealed in wax and blessed. The brothers say it is a small sun.',
  },
  {
    id: 'scholars_circlet', name: "Scholar's Circlet", type: 'trinket', slot: 'trinket', rarity: 'rare', icon: 'ring',
    value: 420, bonus: { arcana: 4, maxMp: 20 },
    desc: 'Worn by those who read the stones. It presses at the temples like a thought half remembered.',
  },
  {
    id: 'ring_of_embers', name: 'Ring of Embers', type: 'trinket', slot: 'trinket', rarity: 'rare', icon: 'ring',
    value: 450, bonus: { might: 3 },
    desc: 'A coal that never went out, set in iron. Warm on the coldest road.',
  },
  {
    id: 'glasslake_charm', name: 'Glasslake Charm', type: 'trinket', slot: 'trinket', rarity: 'rare', icon: 'gem',
    value: 500, bonus: { maxMp: 35, arcana: 2, grace: 1 },
    desc: 'A drop of the lake that will not fall. The hermit gave it up without a word.',
  },
  {
    id: 'gnome_kings_buckle', name: 'Buckle of the Under-Hill', type: 'trinket', slot: 'trinket', rarity: 'fine', icon: 'ring',
    value: 220, bonus: { maxStamina: 30 },
    desc: 'Far too small for any belt of yours. It works regardless. Do not ask the gnomes how.',
  },
  {
    id: 'reapers_hourglass', name: "Reaper's Hourglass", type: 'trinket', slot: 'trinket', rarity: 'relic', icon: 'gem',
    value: 900, bonus: { maxHp: 20, maxMp: 20, maxStamina: 20 },
    desc: 'The sand runs upward. You suspect it is yours.',
  },
  // ───────────── consumables ─────────────
  {
    id: 'health_potion', name: 'Red Draught', type: 'consumable', rarity: 'common', icon: 'potion',
    heal: 60, value: 30, stackable: true,
    desc: 'Bitter, thick, and red. It closes wounds and opens the eyes.',
  },
  {
    id: 'greater_health_potion', name: 'Crimson Elixir', type: 'consumable', rarity: 'fine', icon: 'potion',
    heal: 140, value: 85, stackable: true,
    desc: "Morwen's own recipe. She will not say what the red is.",
  },
  {
    id: 'mana_potion', name: 'Blue Draught', type: 'consumable', rarity: 'common', icon: 'potion',
    restoreMp: 40, value: 35, stackable: true,
    desc: 'Tastes of rain on slate. The mind clears; the fingertips prickle.',
  },
  {
    id: 'greater_mana_potion', name: 'Azure Elixir', type: 'consumable', rarity: 'fine', icon: 'potion',
    restoreMp: 100, value: 95, stackable: true,
    desc: 'Distilled starlight, or so the label claims. There is a great deal of starlight to spare.',
  },
  {
    id: 'red_apple', name: 'Red Apple', type: 'consumable', rarity: 'common', icon: 'apple',
    heal: 12, value: 4, stackable: true,
    desc: 'Crisp and red. The orchards of Hollowmere fruit without a sun, and nobody asks why.',
  },
  {
    id: 'black_bread', name: 'Black Bread', type: 'consumable', rarity: 'common', icon: 'food',
    heal: 20, value: 6, stackable: true,
    desc: 'Dense as a paving stone and nearly as old.',
  },
  {
    id: 'hearth_stew', name: 'Hearth Stew', type: 'consumable', rarity: 'common', icon: 'food',
    heal: 40, restoreMp: 10, value: 14, stackable: true,
    desc: "Orla's stew. Turnip, barley, and something she calls rabbit.",
  },
  {
    id: 'gnome_cider', name: 'Gnome Cider', type: 'consumable', rarity: 'common', icon: 'potion',
    heal: 22, restoreMp: 22, value: 16, stackable: true,
    desc: 'It fizzes. It hums. Once, the gnomes insist, a bottle of it sang.',
  },
  {
    id: 'holy_water', name: 'Skyfall Water', type: 'consumable', rarity: 'fine', icon: 'potion',
    heal: 45, restoreMp: 45, value: 60, stackable: true,
    desc: 'Caught where the heavens pour. It glows faintly blue in the flask.',
  },
  // ───────────── spell tomes ─────────────
  {
    id: 'tome_firebolt', name: 'Tome: Firebolt', type: 'spell', rarity: 'common', icon: 'scroll',
    spellId: 'firebolt', value: 80,
    desc: 'The first cantrip of the Circle. The margins are scorched.',
  },
  {
    id: 'tome_frost_shard', name: 'Tome: Frost Shard', type: 'spell', rarity: 'fine', icon: 'scroll',
    spellId: 'frost_shard', value: 180,
    desc: 'The pages are stiff and cold. Three slivers of winter, flung from the palm.',
  },
  {
    id: 'tome_chain_lightning', name: 'Tome: Chain Lightning', type: 'spell', rarity: 'rare', icon: 'scroll',
    spellId: 'chain_lightning', value: 420,
    desc: 'Do not read it in the rain. Ioren learned this, once.',
  },
  {
    id: 'tome_heal', name: 'Tome: Mending', type: 'spell', rarity: 'fine', icon: 'scroll',
    spellId: 'heal', value: 220,
    desc: 'A hedge-prayer set down by someone with poor handwriting and a kind heart.',
  },
  {
    id: 'tome_shadow_lance', name: 'Tome: Shadow Lance', type: 'spell', rarity: 'rare', icon: 'scroll',
    spellId: 'shadow_lance', value: 460,
    desc: 'Written in a hand that slants away from the candle. The lance passes through all it meets.',
  },
  {
    id: 'tome_holy_nova', name: 'Tome: Dawnburst', type: 'spell', rarity: 'relic', icon: 'scroll',
    spellId: 'holy_nova', value: 900,
    desc: 'A memory of sunrise, pressed between pages like a flower.',
  },
  // ───────────── quest items ─────────────
  {
    id: 'chapel_relic', name: 'Relic of the Old Faith', type: 'quest', rarity: 'relic', icon: 'key',
    value: 0,
    desc: 'A reliquary of tarnished silver, cold as a well. Something inside it shifts when the moon is high.',
  },
  {
    id: 'moon_sigil', name: 'Moon Sigil', type: 'quest', rarity: 'relic', icon: 'key',
    value: 0,
    desc: 'Half of a key, forged by the Witch of the Drowned Wood. It is shaped like a waning moon.',
  },
  {
    id: 'crown_shard', name: 'Crown Shard', type: 'quest', rarity: 'relic', icon: 'gem',
    value: 0,
    desc: 'A spike of black iron from the crown of a king who would not die. It is heavier than it should be.',
  },
  {
    id: 'spire_key', name: 'Key-Sigil of the Spires', type: 'quest', rarity: 'relic', icon: 'key',
    value: 0,
    desc: 'Moon and crown, joined. The wall of night at the Obsidian Spires will know it.',
  },
  {
    id: 'still_water_draught', name: 'Draught of Still Water', type: 'quest', rarity: 'rare', icon: 'potion',
    value: 0,
    desc: 'Poured near the wyrm while it rests, it will carry the beast down into a sleep without a floor. Use it from your pack.',
  },
  {
    id: 'gnome_hat', name: 'Stolen Gnome Hat', type: 'quest', rarity: 'common', icon: 'gem',
    value: 0, stackable: true,
    desc: 'Tall, red, and pointed. It smells of woodsmoke and indignation.',
  },
  {
    id: 'lost_staff_of_ioren', name: "Ioren's Lost Staff", type: 'quest', rarity: 'rare', icon: 'staff',
    value: 0,
    desc: 'The staff of an archmage, slick with swamp water. It tugs gently toward Hollowmere.',
  },
  {
    id: 'grave_lily', name: 'Grave-Lily', type: 'quest', rarity: 'common', icon: 'gem',
    value: 0, stackable: true,
    desc: 'A pale flower that opens only in graveyards. Its scent is the scent of a closed room.',
  },
  // ───────────── loot ─────────────
  {
    id: 'iron_ore', name: 'Iron Ore', type: 'misc', rarity: 'common', icon: 'gem',
    value: 9, stackable: true,
    desc: 'A fist of red-brown rock. The smith in Hollowmere would be glad of it.',
  },
  {
    id: 'wraith_essence', name: 'Wraith Essence', type: 'misc', rarity: 'fine', icon: 'gem',
    value: 22, stackable: true,
    desc: 'What is left when a drowned thing forgets itself. It is neither wet nor dry.',
  },
  {
    id: 'bone_fragment', name: 'Bone Fragment', type: 'misc', rarity: 'common', icon: 'bone',
    value: 3, stackable: true,
    desc: 'It twitches now and then, out of habit.',
  },
  {
    id: 'ghoul_claw', name: 'Ghoul Claw', type: 'misc', rarity: 'common', icon: 'bone',
    value: 6, stackable: true,
    desc: 'Black and hooked. Apothecaries pay for them and do not say why.',
  },
  {
    id: 'old_coin', name: 'Old Crown', type: 'misc', rarity: 'common', icon: 'gem',
    value: 15, stackable: true,
    desc: 'A coin from before the night. The king on its face has been worn featureless.',
  },
  {
    id: 'knight_emblem', name: 'Blackened Emblem', type: 'misc', rarity: 'fine', icon: 'gem',
    value: 28, stackable: true,
    desc: 'The badge of an order that swore to the wrong lord.',
  },
  {
    id: 'amethyst_shard', name: 'Amethyst Shard', type: 'misc', rarity: 'fine', icon: 'gem',
    value: 45, stackable: true,
    desc: 'It holds a little violet light, the way a cup holds water.',
  },
  {
    id: 'silver_candlestick', name: 'Silver Candlestick', type: 'misc', rarity: 'fine', icon: 'gem',
    value: 70, stackable: true,
    desc: 'Chapel silver. The wax on it is green.',
  },
  {
    id: 'dragon_scale', name: 'Wyrm Scale', type: 'misc', rarity: 'rare', icon: 'gem',
    value: 120, stackable: true,
    desc: 'Broad as a hand and warm to the touch.',
  },
];

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(list.map((i) => [i.id, i]));

export type WeaponClass = 'greatsword' | 'sword' | 'axe' | 'mace' | 'staff' | 'dagger' | 'fist';

/** Weapon family derived from the id keyword (the same keyword the player controller uses for visuals). */
export function weaponClass(id: string | null): WeaponClass {
  if (!id) return 'fist';
  if (id.includes('greatsword')) return 'greatsword';
  if (id.includes('sword')) return 'sword';
  if (id.includes('axe')) return 'axe';
  if (id.includes('mace')) return 'mace';
  if (id.includes('staff')) return 'staff';
  if (id.includes('dagger')) return 'dagger';
  return 'sword';
}

/** Per-family feel: reach (m), poise damage multiplier, crit bonus, block strength without a shield. */
export const WEAPON_FEEL: Record<WeaponClass, { reach: number; poise: number; crit: number; arc: number }> = {
  fist: { reach: 1.7, poise: 0.6, crit: 0, arc: 1.6 },
  dagger: { reach: 2.1, poise: 0.6, crit: 0.18, arc: 1.5 },
  sword: { reach: 2.6, poise: 1.0, crit: 0.03, arc: 1.92 },
  axe: { reach: 2.5, poise: 1.3, crit: 0.05, arc: 1.92 },
  mace: { reach: 2.4, poise: 1.6, crit: 0, arc: 1.8 },
  staff: { reach: 2.9, poise: 0.8, crit: 0, arc: 2.0 },
  greatsword: { reach: 3.2, poise: 1.8, crit: 0.02, arc: 2.2 },
};

export const RARITY_COLOR: Record<ItemDef['rarity'], number> = {
  common: 0xd8d0b0,
  fine: 0x60e080,
  rare: 0x60a0ff,
  relic: 0xffb040,
};

/** Chest loot pools by tier (1 = village outskirts … 4 = the Spires). */
export const CHEST_TIERS: { gold: [number, number]; picks: number; pool: [string, number][] }[] = [
  {
    gold: [15, 40], picks: 2,
    pool: [['health_potion', 4], ['red_apple', 3], ['black_bread', 2], ['mana_potion', 2], ['iron_ore', 2], ['bone_dagger', 1], ['padded_armor', 1], ['woodcutter_axe', 1], ['old_coin', 2]],
  },
  {
    gold: [40, 90], picks: 3,
    pool: [['health_potion', 4], ['mana_potion', 3], ['iron_ore', 3], ['old_coin', 3], ['iron_mace', 1], ['iron_shield', 1], ['leather_armor', 1], ['apprentice_staff', 1], ['tome_frost_shard', 1], ['amethyst_shard', 2], ['gnome_cider', 2]],
  },
  {
    gold: [80, 160], picks: 3,
    pool: [['greater_health_potion', 4], ['greater_mana_potion', 3], ['amethyst_shard', 3], ['silver_candlestick', 2], ['chain_armor', 1], ['knights_shield', 1], ['iron_greatsword', 1], ['witchwood_staff', 1], ['tome_heal', 1], ['ring_of_embers', 1], ['gnome_kings_buckle', 1], ['holy_water', 2]],
  },
  {
    gold: [150, 300], picks: 4,
    pool: [['greater_health_potion', 4], ['greater_mana_potion', 4], ['holy_water', 3], ['amethyst_shard', 3], ['moonsteel_sword', 1], ['templar_mace', 1], ['shadow_dagger', 1], ['knights_plate_armor', 1], ['archmage_staff', 1], ['obsidian_plate_armor', 1], ['dragon_scale', 2]],
  },
];
