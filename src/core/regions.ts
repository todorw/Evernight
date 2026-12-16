/**
 * The regions of the isle of Vael. Shared, static data: the world module shapes
 * terrain/sky from it, the game module populates it, the audio module scores it.
 *
 * Each region has its own strongly-coloured sky and mood — the look is
 * "one place, one palette", saturated and nocturnal. Colours are sRGB hex.
 */
export type RegionId =
  | 'hollowmere' | 'witchwood' | 'emberwood' | 'gravemoor' | 'glasslake' | 'kingsrest' | 'spires' | 'skyfall' | 'coast';

export interface RegionPalette {
  skyTop: number;
  skyHorizon: number;
  /** Nebula / cloud tint. */
  cloud: number;
  cloudAlt: number;
  fog: number;
  /** Fog distance: metres at which things are fully fogged. */
  fogFar: number;
  ambient: number;
  /** Directional "moonlight" colour + intensity. */
  light: number;
  lightIntensity: number;
  moon: number;
  /** Apparent moon size multiplier (1 = normal, 4 = looming). */
  moonSize: number;
  /** 0 full disc … 1 thin crescent. */
  moonPhase: number;
  stars: number;
  /** Water colour in/near this region. */
  water: number;
  /** Post grade. */
  saturation: number;
  contrast: number;
}

export interface RegionDef {
  id: RegionId;
  name: string;
  subtitle: string;
  /** Centre and influence radius in world x,z. */
  x: number;
  z: number;
  radius: number;
  /** Suggested enemy level. */
  level: number;
  /** One-paragraph art direction for whoever builds/populates it. */
  brief: string;
  palette: RegionPalette;
}

export const REGIONS: RegionDef[] = [
  {
    id: 'hollowmere',
    name: 'Hollowmere',
    subtitle: 'The last lit hearth',
    x: 0, z: 150, radius: 150, level: 1,
    brief:
      'Starting village. Mossy fieldstone houses with slate roofs and ivy, a cobbled square with a well, market stall with a basket of red apples, tavern, a ring of robed wizards under hanging braziers, lantern posts. Safe zone. Dark green-teal overcast sky, yellow-green moonlit moss.',
    palette: {
      skyTop: 0x06221f, skyHorizon: 0x1d5a4a, cloud: 0x2f7a63, cloudAlt: 0x0b2a33, fog: 0x12392f, fogFar: 260,
      ambient: 0x3d5a44, light: 0xd8e6a0, lightIntensity: 1.0, moon: 0xc8e8b0, moonSize: 1.6, moonPhase: 0.15, stars: 0.35,
      water: 0x12b89a, saturation: 1.25, contrast: 1.15,
    },
  },
  {
    id: 'witchwood',
    name: 'The Witchwood',
    subtitle: 'Lanterns in the drowned trees',
    x: -340, z: 90, radius: 170, level: 3,
    brief:
      'Swamp of colossal twisted trunks standing in deep ultramarine water. Crooked treehouses with conical thatch/moss roofs and warm glowing round windows, winding orange cobble causeways edged in bright moss, rickety fences and bridges. Ghouls and wraiths between the trees. Indigo-violet cloudy night, a hidden moon behind clouds.',
    palette: {
      skyTop: 0x0a0624, skyHorizon: 0x2a1a5c, cloud: 0x4a3a8c, cloudAlt: 0x120a30, fog: 0x161040, fogFar: 200,
      ambient: 0x3a3466, light: 0xa8a0ff, lightIntensity: 0.8, moon: 0xdcd8ff, moonSize: 1.8, moonPhase: 0.0, stars: 0.3,
      water: 0x1420b0, saturation: 1.3, contrast: 1.2,
    },
  },
  {
    id: 'emberwood',
    name: 'Emberwood',
    subtitle: 'Where autumn never ends',
    x: 340, z: 110, radius: 170, level: 2,
    brief:
      'Endless autumn forest: tall thin black trunks with fine bare branches and rust-red leaves, ground carpeted in orange leaf litter, long shadows. A gnome camp of red-and-green tents on the shore with pointy-hatted gnomes. Amber-sepia dusk sky with dark ragged clouds.',
    palette: {
      skyTop: 0x4a2c10, skyHorizon: 0xc88a3a, cloud: 0xe0a850, cloudAlt: 0x2a1a0c, fog: 0x6a4420, fogFar: 240,
      ambient: 0x6a4a2a, light: 0xffc070, lightIntensity: 1.1, moon: 0xffd890, moonSize: 1.2, moonPhase: 0.0, stars: 0.0,
      water: 0x2a3ab0, saturation: 1.2, contrast: 1.25,
    },
  },
  {
    id: 'gravemoor',
    name: 'Gravemoor',
    subtitle: 'Where the dead do not rest',
    x: -270, z: -230, radius: 160, level: 5,
    brief:
      'Haunted graveyard on a moor. A crooked black chapel with a needle spire and sickly green light pouring from its door and slit windows, leaning gravestones, crypts, a huge gnarled dead tree, pink-violet moonlit cobble path. Skeletons, robed skeletons and reapers. Crimson-magenta streaked sky with an enormous cratered blood-orange moon.',
    palette: {
      skyTop: 0x2a0418, skyHorizon: 0x7a1038, cloud: 0xa01848, cloudAlt: 0x30061c, fog: 0x3a0a24, fogFar: 220,
      ambient: 0x5a3050, light: 0xff9ac8, lightIntensity: 0.9, moon: 0xff7a3a, moonSize: 4.5, moonPhase: 0.0, stars: 0.1,
      water: 0x3a1060, saturation: 1.35, contrast: 1.2,
    },
  },
  {
    id: 'glasslake',
    name: 'Glasslake Vale',
    subtitle: 'Still water under the white star',
    x: 320, z: -220, radius: 180, level: 4,
    brief:
      'A wide luminous turquoise lake ringed by jagged dark-blue needle mountains with a pale glacier between them, sparse dark pines on pale grey-tan rock with tufts of grass. A lone round black tower with a spire stands in the water. Bright cobalt sky, white streaky clouds, a blazing white moon — the one "bright" region.',
    palette: {
      skyTop: 0x0a1a8c, skyHorizon: 0x2a5ae0, cloud: 0xe8f0ff, cloudAlt: 0x3a5ac8, fog: 0x2a4ab0, fogFar: 420,
      ambient: 0x5a6aa0, light: 0xe8f4ff, lightIntensity: 1.5, moon: 0xffffff, moonSize: 2.2, moonPhase: 0.0, stars: 0.05,
      water: 0x18d0c8, saturation: 1.3, contrast: 1.2,
    },
  },
  {
    id: 'kingsrest',
    name: "King's Rest",
    subtitle: 'A crown that would not die',
    x: 0, z: -170, radius: 130, level: 7,
    brief:
      'Ruined hilltop keep of dark teal-grey stone: broken square pillars, shattered walls, a cracked flagstone court and a stone throne where the Skeleton King sits, crowned in black iron spikes and draped in a black shroud. Dark knights patrol. Heavy slate-violet storm clouds, almost monochrome.',
    palette: {
      skyTop: 0x0c0a18, skyHorizon: 0x3a3460, cloud: 0x5a5488, cloudAlt: 0x08060e, fog: 0x1a182c, fogFar: 230,
      ambient: 0x3a4050, light: 0xa8b8d8, lightIntensity: 0.9, moon: 0xd0d8f0, moonSize: 1.4, moonPhase: 0.5, stars: 0.05,
      water: 0x203060, saturation: 0.95, contrast: 1.3,
    },
  },
  {
    id: 'spires',
    name: 'The Obsidian Spires',
    subtitle: 'The throne at the end of night',
    x: 0, z: -450, radius: 170, level: 10,
    brief:
      'End-game wasteland of towering jagged indigo-blue crystal/rock spires, blue-violet flagstone causeway leading to a rough stone throne where the horned, red-eyed Dark Lord in midnight-blue plate waits. Roiling magenta-and-violet sky like a storm seen from inside. No vegetation.',
    palette: {
      skyTop: 0x1a0440, skyHorizon: 0xb020c0, cloud: 0xe030d0, cloudAlt: 0x2a0a70, fog: 0x3a1480, fogFar: 260,
      ambient: 0x4a3a90, light: 0xb090ff, lightIntensity: 1.1, moon: 0xff60e0, moonSize: 1.0, moonPhase: 0.0, stars: 0.0,
      water: 0x4a10a0, saturation: 1.4, contrast: 1.2,
    },
  },
  {
    id: 'skyfall',
    name: 'Skyfall Rise',
    subtitle: 'Where the heavens pour',
    x: 170, z: 400, radius: 120, level: 2,
    brief:
      'Quiet plateau of smooth dark-green marbled rock under a black star-crowded sky. A column of glowing blue water falls from a pale ring of cloud high above into a pool — a holy place with a shrine, standing stones, a maiden in a red gown, blue butterflies. A crescent moon.',
    palette: {
      skyTop: 0x02020c, skyHorizon: 0x14143a, cloud: 0x2a2a66, cloudAlt: 0x06061a, fog: 0x0a0c24, fogFar: 320,
      ambient: 0x2a4a4a, light: 0x90d0c0, lightIntensity: 0.9, moon: 0xf0e8ff, moonSize: 0.9, moonPhase: 0.8, stars: 1.0,
      water: 0x2050ff, saturation: 1.3, contrast: 1.2,
    },
  },
  {
    id: 'coast',
    name: 'The Shrouded Coast',
    subtitle: '',
    x: 0, z: 0, radius: 0, level: 1,
    brief:
      'Fallback for everywhere else: rolling moonlit moor and shoreline, deep blue sea with needle sea-stacks, weeping willows, purple-blue starry night with a pink crescent moon and violet nebula clouds.',
    palette: {
      skyTop: 0x0a0630, skyHorizon: 0x3a1a8c, cloud: 0x6a2ac0, cloudAlt: 0x1a0a50, fog: 0x1a1250, fogFar: 300,
      ambient: 0x40407a, light: 0xb0a8ff, lightIntensity: 1.0, moon: 0xffb0e0, moonSize: 1.3, moonPhase: 0.75, stars: 0.8,
      water: 0x1a2ac0, saturation: 1.3, contrast: 1.15,
    },
  },
];

export const REGION_BY_ID = Object.fromEntries(REGIONS.map((r) => [r.id, r])) as Record<RegionId, RegionDef>;
