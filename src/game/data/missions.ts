/**
 * The second book of tasks: fifteen further side missions, the named monsters
 * some of them hunt, and the rewards they pay.
 *
 * Everything here is data. installMissions() folds it into the quest list, the
 * item table and the givers' dialog trees, so the rest of the game treats these
 * exactly like the original quests.
 */
import type { ItemDef } from '../../core/contracts';
import type { RegionId } from '../../core/regions';
import { DIALOGS, type DOption, type DQ } from './dialogs';
import { ITEMS } from './items';
import { QUESTS, QUEST_BY_ID, QUEST_DROPS, type QuestDef, type QuestDrop } from './quests';

// ───────────────────────────── rewards ─────────────────────────────

const NEW_ITEMS: ItemDef[] = [
  {
    id: 'captains_greatsword', name: "Black Captain's Greatsword", type: 'weapon', slot: 'weapon', rarity: 'rare', icon: 'sword',
    damage: 30, damageType: 'physical', value: 780, bonus: { might: 1 },
    desc: 'Vey carried it for the king, then for no one. The fuller is worn bright where a thumb rested for eleven years.',
  },
  {
    id: 'bogmother_dagger', name: "Bog-Mother's Tooth", type: 'weapon', slot: 'weapon', rarity: 'rare', icon: 'dagger',
    damage: 21, damageType: 'shadow', value: 460, bonus: { grace: 2 },
    desc: 'Longer than a hand and still wet. Morwen bound the root in cord and would not touch it again.',
  },
  {
    id: 'edrics_shield', name: "Edric's Shield", type: 'shield', slot: 'offhand', rarity: 'rare', icon: 'shield',
    armor: 8, value: 560, bonus: { vigor: 1 },
    desc: 'It came back from the last patrol without him. The widow kept it under the bed, face down.',
  },
  {
    id: 'order_tabard_armor', name: 'Tabard of the Old Order', type: 'armor', slot: 'armor', rarity: 'fine', icon: 'armor',
    armor: 11, value: 480, bonus: { grace: 1 },
    desc: 'Mail under blue cloth, the tower of Hollowmere stitched small over the heart. The Elder had it folded away with lavender.',
  },
  {
    id: 'vigil_amulet', name: 'Amulet of the Hours', type: 'trinket', slot: 'trinket', rarity: 'rare', icon: 'amulet',
    value: 480, bonus: { maxHp: 45, arcana: 1 },
    desc: 'Twenty-four beads of candle wax on a cord. One for each hour of a day the brothers have agreed to go on believing in.',
  },
  {
    id: 'pilgrim_lantern', name: "Pilgrim's Lantern", type: 'trinket', slot: 'trinket', rarity: 'rare', icon: 'gem',
    value: 520, bonus: { maxStamina: 25, maxHp: 20, grace: 2 },
    desc: 'A thimble of wayshrine flame under glass. It leans toward the nearest road.',
  },
  {
    id: 'cartographers_ring', name: "Cartographer's Ring", type: 'trinket', slot: 'trinket', rarity: 'rare', icon: 'ring',
    value: 500, bonus: { grace: 3, maxStamina: 25 },
    desc: 'The whole coast of Vael, engraved round a finger. Ioren says it is accurate to within a wizard.',
  },
];

// ───────────────────────────── named monsters ─────────────────────────────

/** A unique creature that exists only while its quest is active (and stays dead once slain). */
export interface EliteDef {
  key: string;
  /** Enemy definition id (enemies.ts). */
  def: string;
  name: string;
  region: RegionId;
  x: number;
  z: number;
  level: number;
  scale: number;
  hpMult: number;
  variant?: number;
  quest: string;
  deathFlag: string;
}

export const ELITES: EliteDef[] = [
  { key: 'elite_bogmother', def: 'ghoul', name: 'The Bog-Mother', region: 'witchwood', x: -404, z: 72, level: 4, scale: 1.7, hpMult: 4.5, quest: 'sq_bogmother', deathFlag: 'bogmother_dead' },
  { key: 'elite_cinder', def: 'skeletonRobed', name: 'The Cinder Wight', region: 'emberwood', x: 300, z: 195, level: 3, scale: 1.45, hpMult: 5, variant: 0, quest: 'sq_wight', deathFlag: 'cinder_wight_dead' },
  { key: 'elite_captain', def: 'darkKnight', name: 'Captain Vey of the Black Guard', region: 'kingsrest', x: -16, z: -246, level: 8, scale: 1.3, hpMult: 3.2, quest: 'sq_captain', deathFlag: 'captain_vey_dead' },
  { key: 'elite_pale', def: 'wraith', name: 'The Pale Lady', region: 'gravemoor', x: -325, z: -185, level: 6, scale: 1.35, hpMult: 4.5, variant: 1, quest: 'sq_pale', deathFlag: 'pale_lady_dead' },
  { key: 'elite_warden', def: 'reaper', name: 'The Shore Warden', region: 'glasslake', x: 415, z: -235, level: 6, scale: 1.2, hpMult: 2.6, quest: 'sq_warden', deathFlag: 'shore_warden_dead' },
];

// ───────────────────────────── missions ─────────────────────────────

interface Mission {
  quest: QuestDef;
  /** Dialog tree of the giver (the quest is also turned in there). */
  tree: string;
  /** Quests that must be finished before this is offered. */
  after?: string[];
  when?: (q: DQ) => boolean;
  /** Hub option that opens the offer, the offer itself, and the two answers. */
  ask: string;
  pitch: string;
  accept: string;
  decline: string;
  /** Hub option + reply while the work is unfinished. */
  waitAsk: string;
  waiting: string;
  /** Turn-in speech and the knight's reply. */
  done: string;
  thanks: string;
  /** Items handed over at turn-in. */
  take?: [string, number][];
}

const MISSIONS: Mission[] = [
  // ── Orla ──
  {
    tree: 'innkeeper', after: ['mq2_dead'],
    quest: {
      id: 'sq_tally', title: 'The Bone Tally', giver: 'Orla', main: false,
      summary: 'Orla keeps a slate behind the bar: one stroke for every villager the dead have taken. She wants it answered, stroke for stroke.',
      objectives: [{ text: 'Put the walking dead back in the earth', count: 12, kill: ['skeleton', 'skeletonRobed'] }],
      turnIn: { npc: 'innkeeper', text: 'Tell Orla the tally is answered' },
      rewards: { gold: 140, xp: 220, items: [['hearth_stew', 2]] },
    },
    ask: 'What is the slate behind the bar?',
    pitch: 'A tally. One stroke for each of ours the dead have had. Twelve, since the lanterns were last moved in. I am not a vengeful woman. I only want the sum to come out even.',
    accept: 'Twelve for twelve.',
    decline: 'That is a long slate.',
    waitAsk: 'About the tally...',
    waiting: 'Not even yet. I have the chalk ready.',
    done: 'Twelve. ...There. I shall wipe it clean, and we will see how long it stays that way. Sit. Eat. This one I do not charge for.',
    thanks: 'May it stay clean.',
  },
  // ── Hale ──
  {
    tree: 'blacksmith', after: ['sq_ore'],
    quest: {
      id: 'sq_oathless', title: 'Oathbreakers', giver: 'Hale the Smith', main: false,
      summary: "Hale forged the plate the knights of King's Rest still wear. He would see it taken off them, since they have forgotten what it was for.",
      objectives: [{ text: 'Cut down the Oathless Knights', count: 6, kill: ['darkKnight'], marker: { poi: ['spawn:darkKnight'], region: 'kingsrest' } }],
      turnIn: { npc: 'blacksmith', text: 'Return to Hale the Smith' },
      rewards: { gold: 150, xp: 320, items: [['knights_shield', 1]] },
    },
    ask: 'You made the armour the black knights wear.',
    pitch: 'Every rivet. For men who swore to stand between this village and the dark. Now they stand in it, facing the wrong way. Six of them, knight. Take my work back off six of them.',
    accept: 'Six. I will see it done.',
    decline: 'They are not easy men to stop.',
    waitAsk: 'About the Oathless...',
    waiting: 'They hold the hill and the road beyond it. Lightning finds the gaps, if you have the art. If not, hit hard and do not stand still.',
    done: 'Six. I could tell you which six, from the dents. ...Take this. It was meant for one of them, before. It is honest work and it has waited long enough for an honest arm.',
    thanks: 'I will carry it well.',
  },
  {
    tree: 'blacksmith', after: ['sq_oathless'],
    quest: {
      id: 'sq_captain', title: 'The Black Captain', giver: 'Hale the Smith', main: false,
      summary: "Captain Vey led the last patrol out of Hollowmere and did not lead it back. He walks the north road beyond King's Rest still, in Hale's best plate.",
      objectives: [{ text: 'Slay Captain Vey on the road north of the keep', flag: 'captain_vey_dead', marker: { slot: 'elite_captain' } }],
      turnIn: { npc: 'blacksmith', text: 'Bring word to Hale' },
      rewards: { gold: 200, xp: 450, items: [['captains_greatsword', 1]] },
    },
    ask: 'Who led the knights, before?',
    pitch: 'Vey. Captain of the Guard. The best of them, which is why it is the worst. He walks the road north of the keep, up and down, as if he were still waiting for orders. Nobody is going to send any. End his watch.',
    accept: 'I will relieve him.',
    decline: 'Not yet.',
    waitAsk: 'About Captain Vey...',
    waiting: 'North of the keep, on the road to the Spires. He is taller than the rest. He always was.',
    done: 'Then the watch is ended. He would have wanted it ended by a knight. ...His sword came back to me years ago, without him. I have kept the edge on it. I do not know why. Here.',
    thanks: 'He is at rest, Hale.',
  },
  // ── Brother Aldric ──
  {
    tree: 'monk', after: ['sq_monks'],
    quest: {
      id: 'sq_candles', title: 'Candles Against the Dark', giver: 'Brother Aldric', main: false,
      summary: 'The chapel on Gravemoor was stripped when the dead rose. Its silver candlesticks are carried now by the things that stripped it. The brothers want three back for the vigil.',
      objectives: [{ text: 'Recover silver candlesticks from the dead of Gravemoor', count: 3, item: 'silver_candlestick', marker: { region: 'gravemoor' } }],
      turnIn: { npc: 'monk', text: 'Bring the candlesticks to Brother Aldric' },
      rewards: { xp: 260, items: [['vigil_amulet', 1], ['holy_water', 3]] },
    },
    take: [['silver_candlestick', 3]],
    ask: 'Does the vigil want for anything else?',
    pitch: 'Light. We burn tallow in clay cups. The chapel on Gravemoor had silver for it, six branches, a gift of the old queen. The cantors of bone carry them now, as though they still had an office to sing. Three would be enough. Three would be a great deal.',
    accept: 'I will bring three.',
    decline: 'Clay holds a flame as well as silver.',
    waitAsk: 'About the candlesticks...',
    waiting: 'The robed ones on the moor. They hold on to holy things without knowing why. I find I pity them. Do not let that slow your arm.',
    done: 'Oh. Oh, they are tarnished black. No matter; we have nothing but time to polish. Tonight the vigil will have silver under it for the first time since I was a novice. Take this. Each bead is an hour. Mind them.',
    thanks: 'Keep the hours, brother.',
  },
  // ── Tobin ──
  {
    tree: 'merchant', after: ['sq_road'],
    quest: {
      id: 'sq_chests', title: 'What the Dead Left Behind', giver: 'Tobin', main: false,
      summary: 'When the night came, people buried what they could not carry. Tobin reasons that a chest nobody is coming back for is a chest going to waste.',
      objectives: [{ text: 'Open old chests across Vael', count: 10, flag: 'chests_opened', marker: { poi: ['chest'] } }],
      turnIn: { npc: 'merchant', text: 'Tell Tobin what you found' },
      rewards: { gold: 250, xp: 300, items: [['greater_health_potion', 2]] },
    },
    ask: 'Is there other business to be had?',
    pitch: "There is always business. When the dark came down, folk buried their good things and ran. Most never came back for them. That is coin lying idle, and idle coin offends me. Open ten such chests — keep what is in them, I am not a thief — and tell me where the roads still go. I will pay for the telling.",
    accept: 'Ten chests. Agreed.',
    decline: 'Let them lie.',
    waitAsk: 'About the chests...',
    waiting: 'Look by ruins, camps, the backs of crypts. People hide things where they mean to remember, and then they do not live to.',
    done: 'Ten! And the roads between them still passable, more or less? That is worth more to me than what was in the boxes. Here. A fair price for a map I can keep in my head.',
    thanks: 'A pleasure, Tobin.',
  },
  // ── Archmage Ioren ──
  {
    tree: 'archmage', after: ['sq_staff'],
    quest: {
      id: 'sq_shards', title: 'Stars Under Glass', giver: 'Archmage Ioren', main: false,
      summary: 'The Circle is drawn in powdered amethyst, and the Circle is wearing thin. The dead and the drowned carry shards of it without knowing what they hold.',
      objectives: [{ text: 'Gather amethyst shards', count: 5, item: 'amethyst_shard' }],
      turnIn: { npc: 'archmage', text: 'Bring the shards to Archmage Ioren' },
      rewards: { xp: 240, items: [['arcane_robe_armor', 1]] },
    },
    take: [['amethyst_shard', 5]],
    ask: 'The Circle looks worn.',
    pitch: 'It is worn. It is drawn in amethyst dust and we have been walking round it for a century. The cantors and the wraiths carry shards — the stone is drawn to anything that ought not to be here. Five would let me redraw the eastern arc before it fails.',
    accept: 'Five shards.',
    decline: 'Tread lightly, then.',
    waitAsk: 'About the amethyst...',
    waiting: 'Cantors of bone, wraiths, the reaping shades. The stone clings to them. Five. Do not lick it; I say this from experience.',
    done: 'Five. Good colour. A little haunted, but that grinds out. The eastern arc will hold another decade, which is nine years longer than I expected to need it. This was my second-best robe. You are now better dressed than two of my colleagues.',
    thanks: 'The Circle holds.',
  },
  {
    tree: 'archmage', after: ['mq3_witch'],
    quest: {
      id: 'sq_map', title: 'The Shape of the Isle', giver: 'Archmage Ioren', main: false,
      summary: 'No map of Vael has been drawn since the sun set. Ioren wants to know the isle is still the shape he remembers — every corner of it.',
      objectives: [{ text: 'Set foot in every region of Vael', count: 8, flag: 'regions_found' }],
      turnIn: { npc: 'archmage', text: 'Describe the isle to Archmage Ioren' },
      rewards: { gold: 120, xp: 500, items: [['cartographers_ring', 1]] },
    },
    ask: 'Have you a map of the isle?',
    pitch: 'I have a map of the isle as it was. That is not the same thing. A hundred years of night; coasts wander, forests forget themselves. Walk it for me. All of it — the eight countries, from the drowned wood to the Spires. Then come and tell me whether my map is a map or a memory.',
    accept: 'I will walk it.',
    decline: 'That is a long walk.',
    waitAsk: 'About your map...',
    waiting: "Eight countries: Hollowmere, the Witchwood, Emberwood, Gravemoor, Glasslake, King's Rest, Skyfall, and the Spires. You need not enter the last. Only see it.",
    done: 'The same shape. Near enough. The swamp is larger and the lake is brighter and something has been done to the moon over Gravemoor, but the bones are the bones. I am more relieved than a wizard should admit. Here: the coast, in silver. I engraved it the year I was certain I knew everything.',
    thanks: 'It is a good map.',
  },
  // ── Morwen ──
  {
    tree: 'witch', after: ['mq3_witch'],
    quest: {
      id: 'sq_brew', title: 'A Bitter Brew', giver: 'Morwen', main: false,
      summary: "Morwen's draughts are made of unpleasant things, and she is running short of the most unpleasant.",
      objectives: [
        { text: 'Cut claws from ghouls', count: 6, item: 'ghoul_claw', marker: { poi: ['spawn:ghoul'], region: 'witchwood' } },
        { text: 'Gather bone fragments from the dead', count: 4, item: 'bone_fragment' },
      ],
      turnIn: { npc: 'witch', text: 'Bring the makings to Morwen' },
      rewards: { xp: 260, items: [['greater_health_potion', 3], ['greater_mana_potion', 3]] },
    },
    take: [['ghoul_claw', 6], ['bone_fragment', 4]],
    ask: 'What goes into your draughts?',
    pitch: 'You drink them and ask that now? Claw of ghoul, for the binding. Ground bone, for the body. I am out of both, and the ghouls will not lend. Six claws. Four pieces of bone. I will give you back more than you would care to brew yourself.',
    accept: 'Claws and bone.',
    decline: 'I would rather not know.',
    waitAsk: 'About the makings...',
    waiting: 'Six claws, four of bone. The ghouls nest along the causeways. The bone you may have from anyone who has finished with it.',
    done: 'Fresh. Good. Do not watch what I do next. ...There. Three red, three blue. They taste of the grave, because they are of the grave. They will keep you out of it.',
    thanks: 'I will not ask again.',
  },
  {
    tree: 'witch', after: ['mq3_witch'],
    quest: {
      id: 'sq_bogmother', title: 'The Bog-Mother', giver: 'Morwen', main: false,
      summary: 'The ghouls of the Witchwood have a dam. She is old and vast and lairs at the western end of the causeways, and while she lives there will always be more of them.',
      objectives: [{ text: 'Slay the Bog-Mother at the western causeway', flag: 'bogmother_dead', marker: { slot: 'elite_bogmother' } }],
      turnIn: { npc: 'witch', text: 'Return to Morwen' },
      rewards: { gold: 120, xp: 380, items: [['bogmother_dagger', 1]] },
    },
    ask: 'Why are there so many ghouls here?',
    pitch: 'Because there is one who makes them. The Bog-Mother. She came up out of the deep water the first winter, and she has whelped every year since. West, where the last causeway ends. She is three times the size of her get and has ten times the patience. Burn her, if you can. She hates it.',
    accept: 'I will end the line.',
    decline: 'Let her sleep.',
    waitAsk: 'About the Bog-Mother...',
    waiting: 'West, past the bridges, where the lanterns stop. You will smell her before the trees thin.',
    done: "Dead. I felt the water settle. They will dwindle now, year on year. I took the liberty of one tooth while you were walking back — do not ask how. It is yours. It cuts things that have no right to bleed.",
    thanks: 'The water is quieter.',
  },
  // ── Chief Bramblecap ──
  {
    tree: 'gnomeChief', after: ['sq_hats'],
    quest: {
      id: 'sq_wight', title: 'The Cinder Wight', giver: 'Chief Bramblecap', main: false,
      summary: 'Something tall walks the Emberwood setting its hands to the trees. The gnomes hold that a forest which is always autumn should at least not also be on fire.',
      objectives: [{ text: 'Slay the Cinder Wight in the Emberwood', flag: 'cinder_wight_dead', marker: { slot: 'elite_cinder' } }],
      turnIn: { npc: 'gnomeChief', text: 'Return to Chief Bramblecap' },
      rewards: { gold: 100, xp: 380, items: [['gnome_kings_buckle', 1], ['gnome_cider', 3]] },
    },
    ask: 'The hats are safe. Is the camp?',
    pitch: 'NO. There is a Tall Thin Bad One in the wood. Bones in a burnt coat. It puts its hand on a tree and the tree goes BLACK. We have lost four good trees and one bad one. A wood that is all leaves and no trees is called a HEAP. We will not live in a heap. Make it stop being.',
    accept: 'I will make it stop being.',
    decline: 'That sounds like a gnome matter.',
    waitAsk: 'About the Tall Thin Bad One...',
    waiting: 'South and west of here, where the trunks are black and the leaves have gone grey. It SINGS. Badly.',
    done: 'It has stopped being! We heard it stop! The wood is only on fire in the USUAL way now. Take the Buckle. It is an Heirloom. It is too small for you. It does not CARE. Also cider.',
    thanks: 'Long may your trees stand.',
  },
  // ── Widow Anselme ──
  {
    tree: 'widow', after: ['sq_flowers'],
    quest: {
      id: 'sq_pale', title: 'The Pale Lady', giver: 'Widow Anselme', main: false,
      summary: "Something walks among the graves on Gravemoor in the shape of a mourning woman. Anselme has seen it from the road. It was standing at Edric's stone.",
      objectives: [{ text: 'Banish the Pale Lady from Gravemoor', flag: 'pale_lady_dead', marker: { slot: 'elite_pale' } }],
      turnIn: { npc: 'widow', text: 'Return to Widow Anselme' },
      rewards: { xp: 420, items: [['edrics_shield', 1]] },
    },
    ask: 'You said the moor is not what it was.',
    pitch: 'There is a woman there. Not a woman. I went as far as the last lantern, a year ago, to look across, and she was standing at his stone, in white, with her head bowed as mine should be. She has no right. That is my place and my grief, and she is wearing it like a coat. Steel will not serve; she is of the drowned kind. Send her on.',
    accept: 'I will send her on.',
    decline: 'Perhaps she grieves too.',
    waitAsk: 'About the Pale Lady...',
    waiting: 'West of the grave rows, on the open moor. Fire, or a blessed edge. I asked the brothers. They would not go.',
    done: 'Gone? Then the stone is only a stone again, and mine to weep at, if I could walk so far. Wait. Under the bed — I could never look at it. It came back from the last patrol when he did not. Take it out of this house. Carry it somewhere he would have gone.',
    thanks: 'I will carry it north.',
  },
  // ── The Hermit ──
  {
    tree: 'hermit', after: ['mq6_hermit'],
    quest: {
      id: 'sq_warden', title: 'The Shore Warden', giver: 'The Hermit', main: false,
      summary: 'A reaping shade keeps the eastern shore of Glasslake. The Hermit knows whose shade it is. He would rather it were not there when he looks across the water.',
      objectives: [{ text: 'Unmake the Shore Warden on the eastern shore', flag: 'shore_warden_dead', marker: { slot: 'elite_warden' } }],
      turnIn: { npc: 'hermit', text: 'Return to the Hermit of Glasslake' },
      rewards: { gold: 260, xp: 520, items: [['greater_health_potion', 2], ['greater_mana_potion', 2]] },
    },
    ask: 'What do you watch for, across the water?',
    pitch: 'A tall shape on the eastern shore. With a scythe. It was the king\'s chamberlain, once; he held the door the night I did my work, and he has held to his post ever since, after his fashion. I cannot look at the lake without looking at him. I have earned that. But I am tired. Unmake him.',
    accept: 'I will cross the shore.',
    decline: 'Some debts should be looked at.',
    waitAsk: 'About the Shore Warden...',
    waiting: 'East, round the water, among the pines. He blinks from place to place. Do not chase. Let him come to you.',
    done: 'The shore is empty. I looked for an hour to be sure. I thought I would feel lighter. I feel... accurate. Take these. And my thanks, which is a poor coin, but it is the only one I have not spent.',
    thanks: 'Look at the water, old man.',
  },
  // ── The Maiden ──
  {
    tree: 'maiden',
    quest: {
      id: 'sq_vigil', title: 'The Wayshrine Vigil', giver: 'The Maiden', main: false,
      summary: 'The wayshrines of Vael were lit from the water of Skyfall, one flame carried to each. The Maiden cannot leave the pool. She asks that someone walk the old pilgrimage in her stead.',
      objectives: [{ text: 'Rest at wayshrines across Vael', count: 6, flag: 'shrines_lit', marker: { poi: ['shrine'] } }],
      turnIn: { npc: 'maiden', text: 'Return to the Maiden at Skyfall' },
      rewards: { xp: 400, items: [['pilgrim_lantern', 1], ['holy_water', 2]] },
    },
    ask: 'Who lit the wayshrines?',
    pitch: 'We did. My sisters, when there were sisters. One flame from this water, carried on foot to every road in Vael. A shrine stays lit so long as someone rests there who means to go on. I cannot leave the pool. Six shrines, knight. Rest at six, and the pilgrimage will have been walked once more in my lifetime.',
    accept: 'I will walk it.',
    decline: 'I am no pilgrim.',
    waitAsk: 'About the pilgrimage...',
    waiting: 'There is a shrine in every country of the isle, and one on the west road. Rest, and mean to go on. That is the whole of the rite.',
    done: 'Six. I felt each one — like a hand closing on mine. Thank you. This is a little of the first flame, under glass. It is not for seeing by. It is for remembering which way you were going.',
    thanks: 'The flames are kept.',
  },
  // ── Elder Maren ──
  {
    tree: 'elder', after: ['mq3_witch'],
    quest: {
      id: 'sq_emblems', title: 'The Order That Was', giver: 'Elder Maren', main: false,
      summary: 'The Knights of the Lantern swore to Hollowmere. Their emblems hang now on the Oathless. The Elder wants them home, to bury in place of the men.',
      objectives: [{ text: 'Take knightly emblems from the Oathless', count: 4, item: 'knight_emblem', marker: { poi: ['spawn:darkKnight'] } }],
      turnIn: { npc: 'elder', text: 'Bring the emblems to Elder Maren' },
      rewards: { gold: 120, xp: 300, items: [['order_tabard_armor', 1]] },
    },
    take: [['knight_emblem', 4]],
    ask: 'What order did the knights belong to?',
    pitch: 'The Lantern. Sworn to this village, not to any king — that was the point of them. Their bodies I cannot ask for; those are still walking. But each wore a small bronze tower at the throat. Bring me four. We will put them in the ground with the proper words, and that will have to do for a burial.',
    accept: 'Four emblems.',
    decline: 'Bronze is not a body.',
    waitAsk: 'About the emblems...',
    waiting: "The black knights at King's Rest, and on the roads north of it. The emblem sits at the throat. You will have to be closer than is comfortable.",
    done: 'Four towers. Smaller than I remembered. I knew these men when they were boys throwing apples at my door. We will bury them at the well tonight. And you — you should not go bare into the north. This was folded away for a knight who never came home to wear it.',
    thanks: 'They are home, Elder.',
  },
  {
    tree: 'elder', after: ['mq4_relic'],
    quest: {
      id: 'sq_wardens', title: 'Things That Should Not Be', giver: 'Elder Maren', main: false,
      summary: 'Wraiths, shades and the reaping kind hold the far roads. The Elder asks nothing clever: only that there be fewer of them between Hollowmere and the dawn.',
      objectives: [{ text: 'Banish wraiths and reaping shades', count: 10, kill: ['wraith', 'reaper'] }],
      turnIn: { npc: 'elder', text: 'Return to Elder Maren' },
      rewards: { gold: 220, xp: 480, items: [['holy_water', 3], ['greater_mana_potion', 2]] },
    },
    ask: 'What else troubles the roads?',
    pitch: 'The ones you cannot bury. Wraiths. The shades with scythes. Bone you can break and put back in the ground; these have no ground to go to. Ten fewer of them would be ten fewer between us and whatever morning you are carrying. I ask it plainly. I have nothing fine to dress it in.',
    accept: 'Ten fewer.',
    decline: 'They are hard to kill.',
    waitAsk: 'About the wraiths...',
    waiting: 'The Witchwood, the moor, the lake shore. Fire and holy things. Do not waste plain steel on smoke.',
    done: 'Ten. The lanterns burned steadier tonight; I thought it was my eyes. Take these, knight. The brothers blessed the water and Morwen, I think, cursed the other, but both will serve.',
    thanks: 'Keep the lanterns lit.',
  },
];

const NEW_DROPS: QuestDrop[] = [
  { quest: 'sq_candles', item: 'silver_candlestick', kinds: ['skeletonRobed', 'reaper', 'skeleton'], regions: ['gravemoor'], chance: 0.34, max: 3, pity: 3 },
  { quest: 'sq_shards', item: 'amethyst_shard', kinds: ['skeletonRobed', 'wraith', 'reaper'], chance: 0.3, max: 5, pity: 3 },
  { quest: 'sq_emblems', item: 'knight_emblem', kinds: ['darkKnight'], chance: 0.4, max: 4, pity: 2 },
  { quest: 'sq_brew', item: 'ghoul_claw', kinds: ['ghoul'], chance: 0.35, max: 6, pity: 2 },
];

/** Plain summary of every mission, for tooling (tools/missiontest.mjs). */
export const MISSION_INFO = MISSIONS.map((m) => ({
  id: m.quest.id, tree: m.tree, after: m.after ?? [], ask: m.ask, accept: m.accept, thanks: m.thanks,
  objectives: m.quest.objectives.map((o) => ({ count: o.count ?? 1, item: o.item ?? null, flag: o.flag ?? null, kill: !!o.kill })),
  rewards: (m.quest.rewards.items ?? []).map(([id]) => id),
}));

let installed = false;

/** Folds the missions into the quest list, item table and dialog trees. Safe to call more than once. */
export function installMissions(): void {
  if (installed) return;
  installed = true;

  for (const item of NEW_ITEMS) ITEMS[item.id] = item;
  QUEST_DROPS.push(...NEW_DROPS);

  for (const m of MISSIONS) {
    const id = m.quest.id;
    QUESTS.push(m.quest);
    QUEST_BY_ID[id] = m.quest;

    const tree = DIALOGS[m.tree];
    const hub = tree?.nodes.hub;
    if (!tree || !hub) {
      console.warn(`[game] mission ${id}: no dialog hub "${m.tree}"`);
      continue;
    }
    const offered = (q: DQ): boolean => q.notStarted(id) && (m.after ?? []).every((p) => q.done(p)) && (!m.when || m.when(q));
    const hasAll = (q: DQ): boolean => (m.take ?? []).every(([item, n]) => q.has(item, n));

    tree.nodes[`${id}_offer`] = {
      text: m.pitch,
      options: [
        { text: m.accept, do: (a) => a.start(id) },
        { text: m.decline, to: 'hub' },
      ],
    };
    tree.nodes[`${id}_wait`] = { text: m.waiting, options: [{ text: 'Something else.', to: 'hub' }, { text: 'Farewell.' }] };
    tree.nodes[`${id}_done`] = {
      text: m.done,
      options: [{
        text: m.thanks,
        do: (a) => {
          for (const [item, n] of m.take ?? []) a.take(item, n);
          a.turnIn(id);
        },
      }],
    };

    // new options sit just above the giver's farewell
    const options: DOption[] = (hub.options ??= []);
    const at = Math.max(0, options.length - 1);
    options.splice(
      at, 0,
      { text: m.ask, to: `${id}_offer`, when: offered },
      { text: m.waitAsk, to: `${id}_wait`, when: (q) => q.active(id) },
    );

    const prev = tree.entry;
    tree.entry = (q) => (q.ready(id) && hasAll(q) ? `${id}_done` : prev(q));
  }
}
