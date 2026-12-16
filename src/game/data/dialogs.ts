/**
 * Branching dialog trees. Conditions read the world through DQ; effects act on it through DA.
 * The runtime (dialog.ts) implements both.
 */
import type { Attribute } from '../../core/contracts';

/** Read-only queries available to dialog conditions and dynamic text. */
export interface DQ {
  flag(name: string): boolean;
  num(name: string): number;
  has(item: string, n?: number): boolean;
  count(item: string): number;
  notStarted(quest: string): boolean;
  active(quest: string): boolean;
  /** Active and at exactly this objective index. */
  at(quest: string, stage: number): boolean;
  /** Objectives done, waiting to be turned in. */
  ready(quest: string): boolean;
  done(quest: string): boolean;
  attr(a: Attribute): number;
  level: number;
  gold: number;
  /** Stable per-NPC number for picking varied lines. */
  seed: number;
  /** How many lore stones the world holds. */
  loreStones: number;
}

/** Effects a dialog option may cause. */
export interface DA {
  start(quest: string): void;
  advance(quest: string): void;
  turnIn(quest: string): void;
  give(item: string, n?: number): void;
  take(item: string, n?: number): void;
  gold(n: number): void;
  xp(n: number): void;
  flag(name: string, value?: boolean | number): void;
  heal(): void;
  shop(id: string): void;
  toast(text: string): void;
}

export interface DOption {
  text: string;
  /** Next node id; omitted = the conversation ends. */
  to?: string;
  /** Hidden unless true. */
  when?: (q: DQ) => boolean;
  /** Shown greyed out unless true. */
  enabled?: (q: DQ) => boolean;
  do?: (a: DA, q: DQ) => void;
}

export interface DNode {
  text: string | ((q: DQ) => string);
  options?: DOption[];
}

export interface DTree {
  entry: (q: DQ) => string;
  nodes: Record<string, DNode>;
}

const bye = (text = 'Farewell.'): DOption => ({ text });
const back = (text = 'Something else.'): DOption => ({ text, to: 'hub' });
const pick = (lines: string[], seed: number) => lines[Math.abs(Math.floor(seed)) % lines.length];

function elderGuidance(q: DQ): string {
  if (q.flag('dawn')) return 'There is nowhere you must go. That is what morning means. Go and stand in it.';
  if (q.active('mq2_dead')) return 'The dead walk the fields beyond our lanterns. Begin there. Greater griefs can wait their turn.';
  if (q.ready('mq2_dead')) return 'You have done what I asked. Let me say what I have to say.';
  if (q.active('mq3_witch')) return 'West, into the Witchwood. Keep to the cobbles and trust no light that moves. Morwen lives where the lanterns hang still.';
  if (q.active('mq4_relic') || q.ready('mq4_relic')) return 'Gravemoor lies north of the Witchwood, under a red moon. The chapel is black and its windows are green. You will not mistake it. I am sorry.';
  if (q.active('mq5_crown')) return "King's Rest stands on the hill north of here. Aldous was a good king. What sits in his chair now has only his stubbornness.";
  if (q.active('mq6_hermit')) return 'East and north, where the water is bright. The hermit will pretend not to know you. Hold out what you carry; his hands will remember.';
  if (q.active('mq7_maiden')) return 'South, past our orchards, the land rises to Skyfall. I went there as a girl. I have not been clean since, by comparison.';
  if (q.active('mq8_lord')) return 'North. Past the keep, up the causeway, to the end of it. I have nothing left to tell you, knight. Only — come back, if you can.';
  return 'Rest. Trim your blade. The night is long, and it is not going anywhere without you.';
}

export const DIALOGS: Record<string, DTree> = {
  // ───────────────────────── Elder Maren ─────────────────────────
  elder: {
    entry: (q) => (q.at('mq1_wake', 0) ? 'wake' : q.ready('mq2_dead') ? 'dead_done' : 'hub'),
    nodes: {
      wake: {
        text: "So. The sleeper on the shore opens their eyes. I am Maren, elder of what is left of Hollowmere. You wear a knight's mail, though I know of no order that still rides.",
        options: [
          { text: 'Where am I?', to: 'wake2' },
          { text: 'Why is it so dark?', to: 'wake3' },
        ],
      },
      wake2: {
        text: 'The isle of Vael. There were seasons here, once. Now there is one hour, and it is always the same hour.',
        options: [{ text: 'What happened?', to: 'wake3' }],
      },
      wake3: {
        text: 'A lord came out of the north and sat upon the throne at the Obsidian Spires. The sun did not rise the next day. It has not risen since. We count the years by the candles we have burned.',
        options: [{ text: 'Can it be undone?', to: 'wake4' }],
      },
      wake4: {
        text: 'Perhaps. But first, a smaller grief. The dead walk the fields beyond our lanterns. Put five of them back in the earth, and I will believe you are more than driftwood.',
        options: [
          { text: 'I will do it.', do: (a) => a.advance('mq1_wake') },
        ],
      },
      dead_done: {
        text: 'The fields are quiet. I had forgotten the sound of it. Listen, then. In the Witchwood, west of here, lives a woman named Morwen. She remembers the old craft. If there is a road to the Spires, she knows where it begins. Take this, for the walking.',
        options: [{ text: 'I will seek her.', do: (a) => a.turnIn('mq2_dead') }],
      },
      hub: {
        text: (q) => (q.flag('dawn')
          ? 'The sun. I had thought to die without it. Look how the moss steams. Look at it.'
          : 'The lanterns hold. That is all I ask of any hour. What would you know?'),
        options: [
          { text: 'Where should I go?', to: 'guide' },
          { text: 'Tell me of the Dark Lord.', to: 'lord' },
          { text: 'Tell me of this isle.', to: 'isle' },
          { text: 'What are the carved stones along the roads?', to: 'stones', when: (q) => q.notStarted('sq_lore') && q.loreStones > 0 },
          { text: 'I have read the stones.', to: 'stones_done', when: (q) => q.ready('sq_lore') },
          bye(),
        ],
      },
      guide: { text: elderGuidance, options: [back(), bye()] },
      lord: {
        text: 'No one living has seen his face. He wears plate the colour of deep water and a helm with horns. He does not make war. He does not make demands. He sits. And while he sits, the night stays.',
        options: [back(), bye()],
      },
      isle: {
        text: "Hollowmere, here, is the last lit hearth. West is the Witchwood, drowned. East, the Emberwood, where it is always the end of autumn. North, King's Rest, and beyond it the Spires. Gravemoor in the north-west holds our dead, loosely. Glasslake shines in the north-east. And south is Skyfall, which is holy, or was.",
        options: [back(), bye()],
      },
      stones: {
        text: 'History. The masons of the old court set them along every road, so that Vael would remember itself. I read them all as a girl. I cannot walk so far now, and I find I have forgotten how the story goes. Read them for me. Tell me how it goes.',
        options: [
          { text: 'I will read them.', do: (a) => a.start('sq_lore') },
          back('Another time.'),
        ],
      },
      stones_done: {
        text: 'A stranger, a single night granted, a king who would not lie down. Yes. Yes, that is how it goes. I had hoped I was misremembering. Thank you, knight. Take this — it was my teacher\'s. It helps one hold a thought.',
        options: [{ text: 'It is a sad story.', do: (a) => a.turnIn('sq_lore') }],
      },
    },
  },

  // ───────────────────────── Tobin ─────────────────────────
  merchant: {
    entry: (q) => (q.ready('sq_road') ? 'road_done' : 'hub'),
    nodes: {
      hub: {
        text: (q) => (q.flag('dawn')
          ? 'Sun on the apples. Look at that. They were red all along — I had only half believed it.'
          : 'Apples. Red as they ever were. The trees do not know the sun is gone, or they are too stubborn to care.'),
        options: [
          { text: 'Show me your wares.', do: (a) => a.shop('merchant') },
          { text: 'How do apples grow without a sun?', to: 'apples' },
          { text: 'Any trouble on the roads?', to: 'road', when: (q) => q.notStarted('sq_road') },
          { text: 'About the ghouls...', to: 'road_wait', when: (q) => q.active('sq_road') },
          bye(),
        ],
      },
      apples: {
        text: 'The wizards say it is the Circle. The brothers say it is their prayers. My mother said an apple tree is simply too proud to stop. I sell them. I do not question them.',
        options: [back(), bye()],
      },
      road: {
        text: 'Trouble. Ha. Ghouls. They have learned what a cart is. Three loads lost this month, and they do not even eat the apples — they only want the mule. Thin them out, five of the brutes, and I will pay in coin and fruit.',
        options: [
          { text: 'Consider them thinned.', do: (a) => a.start('sq_road') },
          back('Not today.'),
        ],
      },
      road_wait: {
        text: 'Still out there. You can hear them at the edge of the lantern-light, breathing through their teeth.',
        options: [back(), bye()],
      },
      road_done: {
        text: 'Five? You counted? Good. A man of business. Here — coin, and a half-dozen of the best. The mule sends her regards.',
        options: [{ text: 'Safe roads, Tobin.', do: (a) => a.turnIn('sq_road') }],
      },
    },
  },

  // ───────────────────────── Hale ─────────────────────────
  blacksmith: {
    entry: (q) => (q.ready('sq_ore') && q.has('iron_ore', 5) ? 'ore_done' : 'hub'),
    nodes: {
      hub: {
        text: 'Forge is lit. Speak up, I have one good ear and it is the far one.',
        options: [
          { text: 'Let me see your work.', do: (a) => a.shop('blacksmith') },
          { text: 'What should I carry out there?', to: 'advice' },
          { text: 'You look short of iron.', to: 'ore', when: (q) => q.notStarted('sq_ore') },
          { text: 'About the ore...', to: 'ore_wait', when: (q) => q.active('sq_ore') },
          bye(),
        ],
      },
      advice: {
        text: 'Depends what you mean to hit. Bone does not bleed, so do not bother cutting it — break it. A mace. Knights in plate, you want weight, or lightning if you have the art. And the drowned things in the west, steel passes through like a hand through smoke. That wants a blessing, or fire.',
        options: [back(), bye()],
      },
      ore: {
        text: 'Short. I am melting hinges. The mine road went dark six years back. But the dead carry iron — buckles, nails, old blades — and those black knights on the hill are walking ore. Bring me five good lumps and I will put a real sword in your hand.',
        options: [
          { text: 'Five lumps. Done.', do: (a) => a.start('sq_ore') },
          back('Perhaps later.'),
        ],
      },
      ore_wait: {
        text: 'Five lumps. I can count to five. Come back when you can.',
        options: [back(), bye()],
      },
      ore_done: {
        text: 'That is iron. Proper iron. Give it here. ...I had this put by, half finished, waiting on a day like this. A knight\'s longsword. No crest on it. Put your own there, when you have one.',
        options: [{
          text: 'It is a fine blade.',
          do: (a) => { a.take('iron_ore', 5); a.flag('smith_stock'); a.turnIn('sq_ore'); },
        }],
      },
    },
  },

  // ───────────────────────── Orla ─────────────────────────
  innkeeper: {
    entry: (q) => (q.ready('sq_cellar') ? 'cellar_done' : 'hub'),
    nodes: {
      hub: {
        text: 'Sit, if you are staying. Stand, if you are not. The stew is hot either way.',
        options: [
          { text: 'What is in the pot?', do: (a) => a.shop('innkeeper') },
          {
            text: 'A bed for the night. (10 gold)', to: 'bed', enabled: (q) => q.gold >= 10,
            do: (a) => { a.gold(-10); a.heal(); },
          },
          { text: 'What do people say?', to: 'rumour' },
          { text: 'Something troubles you.', to: 'cellar', when: (q) => q.notStarted('sq_cellar') },
          { text: 'About your cellar...', to: 'cellar_wait', when: (q) => q.active('sq_cellar') },
          bye(),
        ],
      },
      bed: {
        text: 'It is always night. But yes. ...There. You slept like the dead — the proper kind, that stay where they are put.',
        options: [back(), bye()],
      },
      rumour: {
        text: (q) => pick([
          "They say the Skeleton King still holds court at King's Rest, to a hall of no one. They say he gives judgements. Nobody has asked what on.",
          'They say the Hermit of Glasslake was a great man at court once. They say he made something he should not have. Then they lower their voices and I cannot hear the rest.',
          'They say there is a place in the south where water falls out of the sky and a woman in red tends it. My father swore to it. My father also swore he once out-drank a gnome.',
          'They say the wraiths in the Witchwood cannot be cut. A drover tried. He came back with a clean sword and white hair.',
        ], q.seed + q.level),
        options: [back(), bye()],
      },
      cellar: {
        text: 'Something came up the cellar drain. Ate a week of stores and a good ham, and squeezed out through the coal-hatch before I got down the stairs. Grey. Long in the arm. It is nesting somewhere outside the lanterns, and it will be back when the ham wears off.',
        options: [
          { text: 'I will find it.', do: (a) => a.start('sq_cellar') },
          back('Bar the hatch.'),
        ],
      },
      cellar_wait: {
        text: 'It went out past the last lantern. It is bigger than the others. You will know it.',
        options: [back(), bye()],
      },
      cellar_done: {
        text: 'Dead? You are sure? ...Good. I will sleep tonight. I say tonight. Here, coin, and stew for the road, and my thanks, which I do not hand out.',
        options: [{ text: 'Keep the hatch barred.', do: (a) => a.turnIn('sq_cellar') }],
      },
    },
  },

  // ───────────────────────── Archmage Ioren ─────────────────────────
  archmage: {
    entry: (q) => (q.ready('sq_staff') && q.has('lost_staff_of_ioren') ? 'staff_done' : 'hub'),
    nodes: {
      hub: {
        text: 'Hm? Oh. The knight. Mind the circle. It took nine of us a year to draw, and there are fewer of us to redraw it.',
        options: [
          { text: 'What does the Circle do?', to: 'circle' },
          { text: 'Teach me something of the art.', to: 'art' },
          { text: 'Have you tomes to spare?', do: (a) => a.shop('wizard') },
          { text: 'You seem troubled.', to: 'staff', when: (q) => q.notStarted('sq_staff') },
          { text: 'About your staff...', to: 'staff_wait', when: (q) => q.active('sq_staff') },
          bye(),
        ],
      },
      circle: {
        text: 'It holds a candle against a wind. The lanterns of Hollowmere burn because we stand here and insist that they do. It is not glorious work. It is the only work.',
        options: [back(), bye()],
      },
      art: {
        text: 'Fire for flesh. Frost for the wyrm-blooded. Light — true light — for the dead. Lightning leaps, so cast it at crowds, and never in armour you are fond of. And remember a spell is a promise the mind makes to the world. Do not promise more than you have.',
        options: [back(), bye()],
      },
      staff: {
        text: 'I... mislaid something. In the Witchwood. I went to gather drowned-bark, and a wraith passed through me like a draught under a door, and when I had finished shrieking, my staff was gone. One of them carries it. Do not tell the others.',
        options: [
          { text: 'I will find it.', do: (a) => a.start('sq_staff') },
          back('Wizards.'),
        ],
      },
      staff_wait: {
        text: 'A wraith has it. They all look alike to me — I was not at my most observant. Dispel enough of them and it must turn up.',
        options: [back(), bye()],
      },
      staff_done: {
        text: 'That is — yes. Yes! Slightly chewed. No matter. You have my thanks, and my silence on how it was lost, which I trust is mutual. Take this tome. It is loud. Do not read it in the rain.',
        options: [{
          text: 'Not a word.',
          do: (a) => { a.take('lost_staff_of_ioren', 1); a.turnIn('sq_staff'); },
        }],
      },
    },
  },

  wizard: {
    entry: () => 'hub',
    nodes: {
      hub: {
        text: (q) => (q.flag('dawn')
          ? 'The Circle may rest. I do not remember how. I shall stand here a while longer, I think, and practise.'
          : pick([
            'Hush. I am holding a syllable. If I drop it, the east lantern goes out.',
            'Nine of us drew the Circle. Do not count us now. It is unkind.',
            'The stars are wrong. Not ominously. Merely wrong. Someone has moved them and not put them back.',
            'I had a prophecy this morning. It was about soup. They are not all useful.',
            'Speak to Ioren if you want tomes. Speak to no one if you want peace. I find the second more reliable.',
          ], q.seed)),
        options: [bye('I will leave you to it.')],
      },
    },
  },

  // ───────────────────────── villagers ─────────────────────────
  widow: {
    entry: (q) => (q.ready('sq_flowers') && q.has('grave_lily', 3) ? 'lily_done' : 'hub'),
    nodes: {
      hub: {
        text: (q) => (q.done('sq_flowers')
          ? 'They have not wilted. I do not think they can. He always was stubborn.'
          : 'Oh — forgive me. For a moment I took you for someone else. He wore mail too.'),
        options: [
          { text: 'Who did you take me for?', to: 'who', when: (q) => !q.done('sq_flowers') },
          { text: 'About the lilies...', to: 'lily_wait', when: (q) => q.active('sq_flowers') },
          bye('Be well.'),
        ],
      },
      who: {
        text: 'Edric. My husband. He rode out with the last patrol, eleven years gone — or twelve; it is hard to count without seasons. They buried what came back on Gravemoor. I used to walk there. My legs will not carry me so far now, and the moor is not what it was.',
        options: [
          { text: 'Is there anything I can do?', to: 'lily', when: (q) => q.notStarted('sq_flowers') },
          bye('I am sorry.'),
        ],
      },
      lily: {
        text: 'There is a flower, the grave-lily. It grows on that moor and nowhere else. If your road ever takes you there — three of them. That I might have something of that ground in the house.',
        options: [
          { text: 'You will have them.', do: (a) => a.start('sq_flowers') },
          bye('If my road allows.'),
        ],
      },
      lily_wait: {
        text: 'They are pale, and they keep close to the stones. You need not hurry. I have learned how to wait.',
        options: [bye()],
      },
      lily_done: {
        text: 'Oh. Oh, they are just as I remember. Pale as milk. ...Thank you. Take this. It was mine, and then it was his, and then it came back with what they buried. It should go out walking again.',
        options: [{
          text: 'I will carry it well.',
          do: (a) => { a.take('grave_lily', 3); a.turnIn('sq_flowers'); },
        }],
      },
    },
  },

  villager: {
    entry: () => 'hub',
    nodes: {
      hub: {
        text: (q) => (q.flag('dawn')
          ? pick([
            'Is that what colour the roofs are? I had them down as black.',
            'I keep looking up. My neck aches. I do not care.',
            'The children will not come indoors. Let them stay out. Let them burn their noses.',
          ], q.seed)
          : pick([
            'The lanterns want trimming again. They always want trimming.',
            'My grandmother saw the sun. She said it was too bright to look at. I think she made that up.',
            'Do not go north past the old keep. The knights there never stopped guarding it.',
            "Tobin's apples are the only red left in the world.",
            'They say a maiden waits in the south, where water falls out of the sky. They say many things.',
            'I dreamed of birdsong. Woke weeping. Could not tell you why.',
            'If you rest at a shrine, the flame remembers you. So the brothers say. I have never died to test it.',
          ], q.seed)),
        options: [bye('Keep your lantern lit.')],
      },
    },
  },

  guard: {
    entry: () => 'hub',
    nodes: {
      hub: {
        text: (q) => (q.flag('dawn')
          ? 'I can see the far hills. I had forgotten we had far hills.'
          : pick([
            'The lanterns are lit and the gate is watched. That is all I can promise.',
            'You have the look of the old order. Do not tell me if I am right.',
            'The dead come to the edge of the light and stand there. They do not cross. Not yet.',
          ], q.seed)),
        options: [bye('Hold the gate.')],
      },
    },
  },

  // ───────────────────────── monks ─────────────────────────
  monk: {
    entry: (q) => (q.ready('sq_monks') && q.has('red_apple', 6) ? 'apples_done' : 'hub'),
    nodes: {
      hub: {
        text: 'Peace to you, traveller. Or what passes for it.',
        options: [
          { text: 'What vigil do you keep?', to: 'vigil' },
          { text: 'A blessing, brother?', to: 'bless', do: (a) => a.heal() },
          { text: 'What can the brothers spare?', do: (a) => a.shop('monk') },
          { text: 'Is there something you need?', to: 'apples', when: (q) => q.notStarted('sq_monks') },
          { text: 'About the apples...', to: 'apples_wait', when: (q) => q.active('sq_monks') },
          bye('Peace, brother.'),
        ],
      },
      vigil: {
        text: 'We keep the Hours. Dawn-prayer, noon-prayer, dusk-prayer. There is no dawn, nor noon, nor dusk, so we mark them with apples: one red apple set upon the sill at each hour. It is a small sun. It is the only kind we have.',
        options: [back(), bye('Peace, brother.')],
      },
      bless: {
        text: 'Stand still. ...There. It will not last. Nothing does. But it is yours for now.',
        options: [back(), bye('Thank you.')],
      },
      apples: {
        text: 'Six apples. We are six short for the week. Brother Osric may not leave the cloister-walk, and I — I do not like to go into the square. People look at the hood. Would you?',
        options: [
          { text: 'Six apples. I will see to it.', do: (a) => a.start('sq_monks') },
          back('Perhaps.'),
        ],
      },
      apples_wait: {
        text: 'Tobin sells them in the square. They need not be handsome. The Hours are not particular.',
        options: [back(), bye('Peace, brother.')],
      },
      apples_done: {
        text: 'Six small suns. The Hours are kept another week. Take this — a seed, sealed and blessed — and water from where the heavens pour. We have little, but it is not nothing.',
        options: [{
          text: 'Keep your vigil.',
          do: (a) => { a.take('red_apple', 6); a.turnIn('sq_monks'); },
        }],
      },
    },
  },

  monkGeneric: {
    entry: () => 'hub',
    nodes: {
      hub: {
        text: (q) => (q.flag('dawn')
          ? 'Dawn-prayer. An actual dawn-prayer. I do not remember the words. I am saying them anyway.'
          : pick([
            'I am counting. Please do not speak; I will lose the hour.',
            'Brother Aldric handles what is given and what is asked. I only keep the count.',
            'An apple on the sill. Then a prayer. Then another apple. It is a simple faith. It has to be.',
          ], q.seed)),
        options: [bye('Peace, brother.')],
      },
    },
  },

  peddler: {
    entry: () => 'hub',
    nodes: {
      hub: {
        text: 'Roads are bad. Prices reflect it. I do not haggle, and I do not walk at night — which is to say I am always open.',
        options: [
          { text: 'Show me.', do: (a) => a.shop('peddler') },
          bye(),
        ],
      },
    },
  },

  // ───────────────────────── Morwen ─────────────────────────
  witch: {
    entry: (q) => (q.at('mq3_witch', 0)
      ? 'meet'
      : q.ready('mq4_relic') && q.has('chapel_relic')
        ? 'relic_done'
        : q.ready('sq_essence') && q.has('wraith_essence', 5)
          ? 'essence_done'
          : 'hub'),
    nodes: {
      meet: {
        text: 'A knight. I smelled the iron before I heard the boots. Maren sent you. She would. She still believes in knights.',
        options: [{ text: 'She said you know the road to the Spires.', to: 'meet2' }],
      },
      meet2: {
        text: 'The road is easy. It is the door that is hard. The Spires are sealed by a sigil of two parts: moon and crown. The moon I can forge, if I have a thing to forge it from. In the chapel on Gravemoor lies a relic of the old faith. A Reaper keeps it. He keeps everything, in the end.',
        options: [
          { text: 'I will bring it.', do: (a) => a.advance('mq3_witch') },
        ],
      },
      relic_done: {
        text: 'Give it here. ...Cold as a well. Good. Turn your back; this part is not for watching. ...There. The Moon Sigil. Half a key. The other half sits on a dead man\'s brow at King\'s Rest: a shard of the crown he would not surrender. Take it from him. Then find the hermit at Glasslake, who can join the two.',
        options: [{
          text: 'Moon and crown. I understand.',
          do: (a) => { a.take('chapel_relic', 1); a.turnIn('mq4_relic'); },
        }],
      },
      hub: {
        text: (q) => (q.flag('dawn')
          ? 'Light on the water. I had forgotten it was green under there. I had forgotten the village. ...Go away, knight. Kindly. I wish to look at it alone.'
          : 'Mind the kettle. Mind the cat. Mind what you say; the trees repeat things.'),
        options: [
          { text: 'What do you sell?', do: (a) => a.shop('witch') },
          { text: 'How do I reach Gravemoor?', to: 'moor', when: (q) => q.active('mq4_relic') },
          { text: 'Tell me of the Skeleton King.', to: 'king', when: (q) => q.active('mq5_crown') },
          { text: 'Why do you stay in this place?', to: 'stay' },
          { text: 'Have you work for me?', to: 'essence', when: (q) => q.notStarted('sq_essence') && !q.at('mq3_witch', 0) },
          { text: 'About the essences...', to: 'essence_wait', when: (q) => q.active('sq_essence') },
          bye('I will go.'),
        ],
      },
      moor: {
        text: 'North, and uphill, until the moon turns the colour of a wound. The chapel is black and leans. Do not bargain with the Reaper. He has never once lost. Strike when he has swung; move when he fades. And kill what he calls up, quickly.',
        options: [back(), bye('I will go.')],
      },
      king: {
        text: 'Aldous. He was kind to me once, when I was nobody. He will rise when you come near, and he will not tire. When he strikes the ground, do not be standing on it. And when he is half broken, his knights will come. They always did.',
        options: [back(), bye('I will go.')],
      },
      stay: {
        text: 'There was a village under this water. A mill. An orchard. I light the lanterns so that it knows someone remembers where it was. That is all. It is not a large reason. I have found the small ones last longer.',
        options: [back(), bye('I will go.')],
      },
      essence: {
        text: 'The wraiths. They were my neighbours. Now they are weather. When one comes apart it leaves an essence behind, and I can use that — for draughts, for wards, for remembering. Five. I will pay in knowledge, which is the only coin I have ever trusted.',
        options: [
          { text: 'Five essences.', do: (a) => a.start('sq_essence') },
          back('Not now.'),
        ],
      },
      essence_wait: {
        text: 'Plain steel will hardly touch them. Use fire, or light, or have your blade blessed. And knight — be quick about it. I should not like them to suffer. I do not know that they can. I should not like it anyway.',
        options: [back(), bye('I will go.')],
      },
      essence_done: {
        text: 'Five. ...That one was the miller, I think. Hush. Give them to me. Here is your payment: a spell that slants away from the candle. It will pass through whatever stands before you. I advise you never to stand before it.',
        options: [{
          text: 'I will use it with care.',
          do: (a) => { a.take('wraith_essence', 5); a.turnIn('sq_essence'); },
        }],
      },
    },
  },

  // ───────────────────────── gnomes ─────────────────────────
  gnomeChief: {
    entry: (q) => (q.ready('sq_hats') && q.has('gnome_hat', 4) ? 'hats_done' : 'hub'),
    nodes: {
      hub: {
        text: (q) => (q.flag('dawn')
          ? 'TALL-THING. The big lamp is back. We did not order it. We shall keep it. The Moot has voted: breakfast, retroactively, for eleven years.'
          : 'HALT. Tall-thing. You stand before Bramblecap, Chief of the Emberwood Gnomes, Keeper of the Big Spoon. State your business and the quality of your hat.'),
        options: [
          { text: 'I have no hat.', to: 'nohat' },
          { text: 'Is something wrong?', to: 'hats', when: (q) => q.notStarted('sq_hats') },
          { text: 'About the hats...', to: 'hats_wait', when: (q) => q.active('sq_hats') },
          { text: 'What do gnomes trade?', do: (a) => a.shop('gnome') },
          { text: 'What do gnomes make of the endless night?', to: 'night', when: (q) => !q.flag('dawn') },
          bye('Good day, Chief.'),
        ],
      },
      nohat: {
        text: 'No hat. No HAT. And yet it walks about, bold as a turnip. Extraordinary. I shall allow it, for science.',
        options: [back(), bye('Good day, Chief.')],
      },
      hats: {
        text: 'Wrong? WRONG? Four hats, tall-thing. Four! Taken in the night by the grey grabbing things in the wood. A gnome without a hat is only a small loud man. We cannot go on. Morale is at ankle height, which for us is most of the way up.',
        options: [
          { text: 'I will find your hats.', do: (a) => a.start('sq_hats') },
          back('That sounds serious.'),
        ],
      },
      hats_wait: {
        text: 'They are in the wood. In the BELLIES or the POCKETS of the grabbing things. Do grabbing things have pockets? Find out. Report back. This is now a second quest. It pays nothing.',
        options: [back(), bye('Good day, Chief.')],
      },
      hats_done: {
        text: 'One. Two. Three. FOUR. Slightly gnawed. Deeply loved. Tall-thing, you are hereby an honorary gnome, of the lowest possible rank. Take this acorn. It is lucky. It has not yet decided to become a tree, and we do not rush it.',
        options: [{
          text: 'I am honoured.',
          do: (a) => { a.take('gnome_hat', 4); a.turnIn('sq_hats'); },
        }],
      },
      night: {
        text: 'Night? Is it? We had wondered why breakfast felt so late. I shall raise it at the Moot. The Moot is in eleven years. We are a deliberate people.',
        options: [back(), bye('Good day, Chief.')],
      },
    },
  },

  gnome: {
    entry: () => 'hub',
    nodes: {
      hub: {
        text: (q) => pick([
          'A hat is a roof you can run in.',
          'I counted the leaves. All of them. There are too many. I have written a letter.',
          'Do not look at the moon directly. It is shy, and it remembers faces.',
          'My cousin became a mushroom. Voluntarily. We respect his choice.',
          'Tall-thing! Your knees are at my eye level. I find them judgemental.',
          'We have a king under the hill. Nobody has met him. He is very good.',
          'Have you seen my other shoe? No. Nobody has. It is a secret shoe.',
          'I am guarding this spot. It is a good spot. If I leave, someone else will have it.',
        ], q.seed),
        options: [bye('...Good day.')],
      },
    },
  },

  // ───────────────────────── the Hermit ─────────────────────────
  hermit: {
    entry: (q) => (q.at('mq6_hermit', 0) && q.has('moon_sigil') && q.has('crown_shard')
      ? 'meet'
      : q.ready('sq_dragon')
        ? 'dragon_done'
        : 'hub'),
    nodes: {
      meet: {
        text: 'You carry a moon and a crown, and you walk as though they weigh nothing. They will.',
        options: [{ text: 'Can you join them?', to: 'meet2' }],
      },
      meet2: {
        text: 'I made that crown. I made the seal on the Spires, too, with a blade at my throat, and then I ran, and nobody troubled to chase me. So. Yes. I can join them. It is the least of what I owe. Hold them out.',
        options: [{
          text: 'Hold out the sigil and the shard.', to: 'meet3',
          do: (a) => { a.take('moon_sigil', 1); a.take('crown_shard', 1); a.give('spire_key', 1); a.advance('mq6_hermit'); },
        }],
      },
      meet3: {
        text: 'It is done. The Key-Sigil. The wall of night will know it. But a key is not a sword, and his armour drinks plain steel. Go south, to Skyfall Rise, where the heavens pour. The Maiden there may bless your blade. Without it you will only die well.',
        options: [{ text: 'South, to Skyfall.' }],
      },
      hub: {
        text: (q) => (q.flag('dawn')
          ? 'The lake is only a lake, by daylight. I had thought it would be more. ...I think I am glad that it is not.'
          : q.at('mq6_hermit', 0)
            ? 'Bring me the moon and the crown together, or do not trouble me. I have a great deal of nothing to attend to.'
            : 'I am nobody. I mend nets. Ask your questions and go.'),
        options: [
          { text: 'What do you have to trade?', do: (a) => a.shop('hermit') },
          { text: 'There is a wyrm above the lake.', to: 'wyrm', when: (q) => q.notStarted('sq_dragon') },
          {
            text: 'I have three wraith essences for the draught.', to: 'draught',
            when: (q) => q.active('sq_dragon') && !q.has('still_water_draught') && !q.flag('dragon_resolved'),
            enabled: (q) => q.has('wraith_essence', 3),
            do: (a) => { a.take('wraith_essence', 3); a.give('still_water_draught', 1); },
          },
          { text: 'How do I fight a wyrm?', to: 'wyrm_fight', when: (q) => q.active('sq_dragon') },
          { text: 'Who were you, at court?', to: 'court' },
          bye('I will go.'),
        ],
      },
      wyrm: {
        text: 'Vharuun. Older than the crown. It sleeps on its hoard on the high shelf, and it is the reason nothing lives here but me. There are two ways to be rid of a wyrm. You may kill it — and take the tooth, which makes a sword like no other. Or I can brew a draught of still water from three wraith essences, and you may pour it where the beast can scent it, and it will sleep until the mountains wear down.',
        options: [
          { text: 'One way or the other, I will deal with it.', do: (a) => a.start('sq_dragon') },
          back('Let it sleep, for now.'),
        ],
      },
      draught: {
        text: 'Still water. Do not drink it. Carry it to the shelf while the wyrm yet drowses, and pour it out from your pack. If it has already seen you, it is too late for kindness.',
        options: [back(), bye('I will go.')],
      },
      wyrm_fight: {
        text: 'Badly, and from the side. Its fire comes after a long breath — be elsewhere. Its tail sweeps all around; leave the ground or leave its reach. When it takes wing, watch where the ground glows. And frost. It hates frost. It was a creature of the high ice, before it grew fat on kings.',
        options: [back(), bye('I will go.')],
      },
      court: {
        text: 'A smith. Corvin. I had a hall, apprentices, a name on a stone. Now I have a hut and a net. Do not pity me. I chose the net. It has never asked me to seal a door upon the sun.',
        options: [back(), bye('I will go.')],
      },
      dragon_done: {
        text: (q) => (q.flag('dragon_asleep')
          ? 'I heard it sigh. The whole vale heard. Asleep, then, and no blood on the stone. You are a stranger sort of knight than I took you for. Take this. I have carried it too long, and you have earned a gentle thing.'
          : 'I saw the fire go out on the high shelf. So it is dead, and a thing older than the crown is gone from the world. I do not blame you. I only mark it. Here — what I promised, and what I can spare.'),
        options: [{
          text: 'It is finished.',
          do: (a, q) => { if (q.flag('dragon_asleep')) a.give('glasslake_charm', 1); a.turnIn('sq_dragon'); },
        }],
      },
    },
  },

  // ───────────────────────── the Maiden ─────────────────────────
  maiden: {
    entry: (q) => (q.at('mq7_maiden', 0) ? 'meet' : 'hub'),
    nodes: {
      meet: {
        text: 'You have come a long way under a sky that does not change. Set down your blade, knight. Here, at least, it need not be in your hand.',
        options: [{ text: 'I am told you can bless it.', to: 'meet2' }],
      },
      meet2: {
        text: 'I can. The water remembers the sun; it falls from where the sun still is. Hold the blade beneath it. ...There. It will carry light now, into places that have forgotten it — and so will you. He will feel it when you cross his threshold. Let him.',
        options: [{
          text: 'Thank you, lady.', to: 'meet3',
          do: (a) => { a.flag('blessed'); a.give('tome_holy_nova', 1); a.heal(); a.advance('mq7_maiden'); },
        }],
      },
      meet3: {
        text: 'Take this also: a memory of sunrise, written down. Now go north. To the end of it. I will keep the water falling until you do — I have kept it this long.',
        options: [{ text: 'North, to the Spires.' }],
      },
      hub: {
        text: (q) => (q.flag('dawn')
          ? 'It is morning. I may stop, now. I find I do not want to. Stay a moment, and watch it fall in the light. No one has seen that in a very long time.'
          : q.flag('blessed')
            ? 'The blade is blessed, and so are you. What remains is only walking.'
            : 'Be welcome at Skyfall. The night is thin here. Rest, if you need it.'),
        options: [
          { text: 'May I rest here a while?', to: 'rest', do: (a) => a.heal() },
          { text: 'What is this place?', to: 'place' },
          { text: 'Who are you?', to: 'who' },
          bye('Farewell, lady.'),
        ],
      },
      rest: {
        text: 'Drink. Breathe. ...There. You carry less than you did.',
        options: [back(), bye('Farewell, lady.')],
      },
      place: {
        text: 'A wound in the night that would not close. When he sealed the sky, one thread of water kept falling from above it. I do not know why. I only know that someone ought to stand beside it.',
        options: [back(), bye('Farewell, lady.')],
      },
      who: {
        text: 'I was the last person to see the sun set. I was standing just here. I have not moved far since. That is all the answer there is, and you see now why they tell travellers not to ask.',
        options: [back(), bye('Farewell, lady.')],
      },
    },
  },
};
