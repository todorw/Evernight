/**
 * EVERNIGHT — shared contracts.
 *
 * Every subsystem is built against these interfaces. Each module directory
 * exports ONE factory from its index.ts:
 *
 *   src/art/index.ts     createArt(ctx): ArtAPI          textures, materials, props, fx, post pipeline
 *   src/world/index.ts   createWorld(ctx): WorldAPI      terrain, sky, water, vegetation, structures, colliders, lights
 *   src/actors/index.ts  createActors(ctx): ActorsAPI    character models + animation, player controller, camera
 *   src/audio/index.ts   createAudio(ctx): AudioAPI      procedural music + sfx (WebAudio)
 *   src/game/index.ts    createGame(ctx): GameAPI        stats, combat, AI, items, quests, dialog, save
 *   src/ui/index.ts      createUI(ctx): UIAPI            HUD + menus (DOM overlay in #ui-root)
 *
 * main.ts creates them in exactly that order and assigns each onto ctx, so a
 * factory may use anything created before it at construction time, and anything
 * at all from inside update()/event handlers.
 *
 * Coordinates: Y up, metres. +X east, -Z north. World is an island roughly
 * x,z in [-600, 600]; sea level is y = 0. Angles are radians; yaw 0 faces -Z.
 */
import type * as THREE from 'three';
import type { EventBus } from './events';
import type { Input } from './input';
import type { RegionDef, RegionId } from './regions';

// ───────────────────────────── context ─────────────────────────────

export type GameMode = 'loading' | 'title' | 'playing' | 'menu' | 'dialog' | 'dead' | 'ending';

export interface GameContext {
  canvas: HTMLCanvasElement;
  uiRoot: HTMLElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  events: EventBus;
  input: Input;
  /** Seconds since start of play; does not advance while paused. */
  time: { elapsed: number; dt: number };
  mode: GameMode;
  /** Changes mode and emits 'mode:changed'. Gameplay simulation only runs in 'playing'. */
  setMode(mode: GameMode): void;
  /** Serializable save data. Owned/mutated by the game module; read by UI. */
  state: GameState;

  art: ArtAPI;
  world: WorldAPI;
  actors: ActorsAPI;
  audio: AudioAPI;
  game: GameAPI;
  ui: UIAPI;
}

// ───────────────────────────── art ─────────────────────────────

/** Procedural, tileable, grainy early-2000s style textures. All RepeatWrapping. */
export type TexName =
  | 'grass' | 'grassDark' | 'moss' | 'dirt' | 'leaves' | 'sand' | 'snow' | 'swampMud'
  | 'cobble' | 'cobbleMoss' | 'flagstone' | 'stoneWall' | 'stoneWallMoss' | 'darkStone' | 'obsidian' | 'rock' | 'cliff'
  | 'wood' | 'woodDark' | 'bark' | 'barkDark' | 'thatch' | 'roofSlate' | 'plaster'
  | 'clothPurple' | 'clothBlack' | 'clothRed' | 'clothGreen' | 'clothBrown' | 'clothBlue' | 'clothOrange'
  | 'metal' | 'metalDark' | 'gold' | 'bone' | 'skin' | 'scales' | 'hair'
  | 'water' | 'windowGlow' | 'windowGreen' | 'foliagePine' | 'foliageLeaf' | 'foliageAutumn' | 'foliageWillow' | 'grassBlade'
  | 'glow' | 'spark' | 'smoke';

export interface MaterialOpts {
  color?: number;
  emissive?: number;
  emissiveIntensity?: number;
  repeat?: [number, number];
  transparent?: boolean;
  alphaTest?: number;
  doubleSide?: boolean;
  flat?: boolean;
  /** Unlit (MeshBasicMaterial) — for glowing windows, sky objects, fx. */
  unlit?: boolean;
}

export type PropKind =
  | 'house' | 'houseTall' | 'tavern' | 'wizardTower' | 'treehouse' | 'chapel' | 'keepRuin' | 'castleGate'
  | 'wallSegment' | 'towerRound' | 'pillar' | 'brokenPillar' | 'arch' | 'obelisk' | 'spire'
  | 'gravestone' | 'cross' | 'crypt' | 'throne' | 'altar' | 'shrine' | 'well' | 'marketStall' | 'tent'
  | 'lanternPost' | 'brazier' | 'fence' | 'bridge' | 'signpost' | 'chest' | 'barrel' | 'crate' | 'appleBasket'
  | 'campfire' | 'statue' | 'portal';

export interface Collider {
  /** 'circle' uses r; 'box' is an oriented rectangle with half-extents hx,hz rotated by rot about Y. */
  type: 'circle' | 'box';
  x: number;
  z: number;
  r?: number;
  hx?: number;
  hz?: number;
  rot?: number;
  /** Top of the collider in world Y; actors above it are not blocked. Omit for infinite. */
  top?: number;
}

export interface LightSource {
  position: THREE.Vector3;
  color: number;
  intensity: number;
  range: number;
  flicker?: boolean;
}

export interface BuiltProp {
  object: THREE.Object3D;
  /** In the prop's LOCAL space (before the caller positions/rotates object); the world module transforms them. */
  colliders: Collider[];
  /** Local-space light sources (torches, glowing windows). */
  lights: LightSource[];
  /** Local-space points of interest, e.g. { door: Vector3, seat: Vector3 }. */
  anchors: Record<string, THREE.Vector3>;
}

export interface FxAPI {
  /** One-shot particle burst. */
  burst(pos: THREE.Vector3, opts: { color: number; count?: number; speed?: number; life?: number; size?: number; gravity?: number; tex?: TexName }): void;
  /** Continuous emitter (campfire smoke, torch flame, magic motes). Returns a handle to stop it. */
  emitter(pos: THREE.Vector3, opts: { color: number; rate: number; speed?: number; life?: number; size?: number; rise?: number; spread?: number; tex?: TexName }): { stop(): void; position: THREE.Vector3 };
  /** Jagged lightning bolt between two points, fades over life seconds. */
  lightning(from: THREE.Vector3, to: THREE.Vector3, color?: number, life?: number): void;
  /** Glowing additive orb mesh for projectiles; caller moves it and removes it from its parent when done. */
  orb(color: number, size: number): THREE.Object3D;
  /** Expanding ground ring (shockwave / heal). */
  ring(pos: THREE.Vector3, color: number, radius: number, life?: number): void;
  /** Weapon swing arc trail in front of an actor. */
  slash(pos: THREE.Vector3, yaw: number, color?: number, scale?: number): void;
  update(dt: number): void;
}

export interface PostGrade {
  /** Multiplies final colour. */
  tint: THREE.ColorRepresentation;
  saturation: number;
  contrast: number;
  /** 0..1 strength of glow/bloom. */
  bloom: number;
  vignette: number;
}

export interface RetroPipeline {
  /** Renders ctx.scene with ctx.camera through the low-res retro post chain. */
  render(dt: number): void;
  resize(width: number, height: number): void;
  /** Smoothly blended toward by the world module as the player crosses regions. */
  setGrade(grade: Partial<PostGrade>): void;
  /** Full-screen flash (hit, lightning). */
  flash(color: THREE.ColorRepresentation, strength: number, duration: number): void;
  /** Fade to/from black: 0 = clear, 1 = black. */
  setFade(amount: number): void;
  /** Vertical internal resolution (default ~540). */
  setResolution(height: number): void;
}

export interface ArtAPI {
  tex(name: TexName): THREE.Texture;
  /** Cached retro material (Lambert-lit, fog-enabled) for a texture. Same args → same instance. */
  mat(name: TexName, opts?: MaterialOpts): THREE.Material;
  /** Build a structure/prop. variant picks deterministic variations; scale is uniform. */
  prop(kind: PropKind, opts?: { variant?: number; scale?: number; lit?: boolean }): BuiltProp;
  fx: FxAPI;
  pipeline: RetroPipeline;
  update(dt: number): void;
}

// ───────────────────────────── world ─────────────────────────────

export interface PointOfInterest {
  id: string;
  /** Free-form category the game module queries by, e.g. 'npc:merchant', 'spawn:skeleton', 'boss:darkLord', 'chest', 'shrine', 'playerStart'. */
  tag: string;
  region: RegionId;
  position: THREE.Vector3;
  yaw: number;
  /** For spawn areas. */
  radius?: number;
  data?: Record<string, unknown>;
}

export interface WorldAPI {
  readonly size: number;
  readonly seaLevel: number;
  regions: RegionDef[];
  /** Terrain height (world Y) at x,z. Cheap; call freely. */
  heightAt(x: number, z: number): number;
  /** Unit surface normal at x,z written into out. */
  normalAt(x: number, z: number, out: THREE.Vector3): THREE.Vector3;
  regionAt(x: number, z: number): RegionDef;
  /** True if an actor may stand here (not deep water, not too steep, inside the island). */
  isWalkable(x: number, z: number): boolean;
  /** Pushes pos (x,z only) out of static colliders for a body of the given radius. Returns true if it was moved. */
  resolveCollision(pos: THREE.Vector3, radius: number): boolean;
  /** True if the straight segment a→b (at roughly chest height) is blocked by terrain or colliders. */
  lineBlocked(a: THREE.Vector3, b: THREE.Vector3): boolean;
  addCollider(c: Collider): void;
  removeCollider(c: Collider): void;
  /** Registers a point light source; the world keeps a small pool of real lights on the nearest ones. */
  addLight(l: LightSource): LightSource;
  removeLight(l: LightSource): void;
  pois: PointOfInterest[];
  poi(id: string): PointOfInterest | undefined;
  poisByTag(tagPrefix: string): PointOfInterest[];
  /** Region the camera/player is currently in (blended sky/fog follows it). */
  currentRegion: RegionDef;
  /** focus = player position; drives region blending, light pool, vegetation culling, sky. */
  update(dt: number, focus: THREE.Vector3): void;
}

// ───────────────────────────── actors ─────────────────────────────

export type ActorKind =
  | 'knight' | 'wizard' | 'villager' | 'monk' | 'maiden' | 'gnome' | 'merchant'
  | 'skeleton' | 'skeletonRobed' | 'wraith' | 'reaper' | 'ghoul' | 'darkKnight'
  | 'skeletonKing' | 'darkLord' | 'dragon';

export type AnimName =
  | 'idle' | 'walk' | 'run' | 'attack' | 'attack2' | 'heavy' | 'cast' | 'block' | 'roll'
  | 'hit' | 'die' | 'sit' | 'talk' | 'cheer' | 'fly' | 'breath' | 'rise';

export type AttachSlot = 'handR' | 'handL' | 'back' | 'head';

export interface ActorModel {
  kind: ActorKind;
  /** Add this to the scene. Origin at the feet; faces -Z at rotation.y = 0. */
  root: THREE.Group;
  height: number;
  radius: number;
  current: AnimName;
  /** Cross-fades to an animation. once → plays through then calls onDone and holds/returns to idle (die holds last pose). */
  play(anim: AnimName, opts?: { once?: boolean; speed?: number; onDone?: () => void; force?: boolean }): void;
  /** Duration in seconds of a one-shot animation at speed 1. */
  duration(anim: AnimName): number;
  update(dt: number): void;
  /** Brief colour flash (damage feedback). null clears. */
  flash(color: number | null): void;
  setOpacity(alpha: number): void;
  attach(slot: AttachSlot, obj: THREE.Object3D | null): void;
  /** World position of a slot (e.g. to spawn spell at hand). */
  slotWorld(slot: AttachSlot, out: THREE.Vector3): THREE.Vector3;
  dispose(): void;
}

export interface ActorOpts {
  /** Colour variant, e.g. wizard robes: 0 purple, 1 brown, 2 blue... */
  variant?: number;
  scale?: number;
}

export type PlayerActionKind = 'attack' | 'heavy' | 'cast' | 'roll' | 'block' | 'jump' | 'sprint';

export interface PlayerAPI {
  model: ActorModel;
  /** Feet position. */
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  /** Facing of the character body. */
  yaw: number;
  /** Camera orbit yaw/pitch. */
  cameraYaw: number;
  cameraPitch: number;
  grounded: boolean;
  /** True during roll i-frames. */
  invulnerable: boolean;
  blocking: boolean;
  /** Busy = mid attack/cast/roll/stagger, cannot start a new action. */
  busy: boolean;
  /** Entity id currently locked on (Tab / middle mouse), or null. */
  lockTargetId: number | null;
  teleport(x: number, z: number, yaw?: number): void;
  /** Stagger the player (plays hit anim, interrupts action). */
  stagger(fromDir?: THREE.Vector3, strength?: number): void;
  /** Plays death anim; controls disabled until revive(). */
  kill(): void;
  revive(): void;
  /** Change held weapon / shield visuals; ids are ItemDef ids, null = empty hand. */
  setEquipmentVisual(weaponId: string | null, offhandId: string | null, armorId: string | null): void;
  /** Cinematic lock (dialog): camera frames the target point, movement disabled. */
  setFocus(target: THREE.Vector3 | null): void;
  update(dt: number): void;
}

export interface ActorsAPI {
  create(kind: ActorKind, opts?: ActorOpts): ActorModel;
  player: PlayerAPI;
  /** Updates player + camera. (Other ActorModels are updated by whoever owns them.) */
  update(dt: number): void;
}

// ───────────────────────────── audio ─────────────────────────────

export type SfxName =
  | 'swing' | 'swingHeavy' | 'hitFlesh' | 'hitBone' | 'hitMetal' | 'block' | 'roll' | 'step' | 'jump' | 'land'
  | 'castFire' | 'castFrost' | 'castLightning' | 'castHeal' | 'explode' | 'thunder'
  | 'hurt' | 'death' | 'enemyDie' | 'bossRoar' | 'dragonBreath'
  | 'pickup' | 'gold' | 'potion' | 'equip' | 'chest' | 'door' | 'levelUp' | 'questDone' | 'shrine'
  | 'uiMove' | 'uiSelect' | 'uiBack' | 'uiOpen' | 'talk';

export type MusicCue = RegionId | 'title' | 'combat' | 'boss' | 'death' | 'ending' | 'silence';

export interface AudioAPI {
  /** Must be called from a user gesture once (main.ts does it on first click/key). */
  resume(): void;
  /** Positional if pos given (attenuated/panned relative to the camera). */
  play(name: SfxName, opts?: { pos?: THREE.Vector3; volume?: number; pitch?: number }): void;
  /** Cross-fades the procedural music/ambience bed. */
  setMusic(cue: MusicCue): void;
  setVolumes(v: { master?: number; music?: number; sfx?: number }): void;
  update(dt: number): void;
}

// ───────────────────────────── game data ─────────────────────────────

export type ItemType = 'weapon' | 'shield' | 'armor' | 'trinket' | 'consumable' | 'spell' | 'quest' | 'misc';
export type EquipSlot = 'weapon' | 'offhand' | 'armor' | 'trinket';
export type Rarity = 'common' | 'fine' | 'rare' | 'relic';
export type DamageType = 'physical' | 'fire' | 'frost' | 'lightning' | 'shadow' | 'holy';
export type Attribute = 'might' | 'vigor' | 'arcana' | 'grace';

export interface ItemDef {
  id: string;
  name: string;
  type: ItemType;
  rarity: Rarity;
  /** Flavour text, written in-world. */
  desc: string;
  value: number;
  /** Single emoji-free glyph id for the UI icon set, e.g. 'sword','axe','staff','shield','potion','scroll','ring','key','gem','bone','apple'. */
  icon: string;
  slot?: EquipSlot;
  damage?: number;
  damageType?: DamageType;
  armor?: number;
  /** Flat bonuses while equipped. */
  bonus?: Partial<Record<Attribute | 'maxHp' | 'maxMp' | 'maxStamina', number>>;
  /** Consumables. */
  heal?: number;
  restoreMp?: number;
  /** type 'spell': using it teaches spellId. */
  spellId?: string;
  stackable?: boolean;
}

export interface SpellDef {
  id: string;
  name: string;
  desc: string;
  icon: string;
  mpCost: number;
  cooldown: number;
  damageType: DamageType;
}

export interface InventoryEntry {
  id: string;
  qty: number;
}

export interface PlayerState {
  name: string;
  level: number;
  xp: number;
  xpNext: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  stamina: number;
  maxStamina: number;
  attrs: Record<Attribute, number>;
  attrPoints: number;
  gold: number;
  /** Derived, recomputed by the game module on equip/level. */
  attackPower: number;
  spellPower: number;
  armor: number;
}

export type QuestStatus = 'inactive' | 'active' | 'complete' | 'turnedIn';

export interface QuestState {
  status: QuestStatus;
  /** Current objective index. */
  stage: number;
  /** Counters, e.g. kills. */
  progress: number;
}

export interface GameState {
  version: number;
  player: PlayerState;
  inventory: InventoryEntry[];
  equipment: Record<EquipSlot, string | null>;
  spells: string[];
  selectedSpell: string | null;
  quests: Record<string, QuestState>;
  /** Story/world flags: bosses slain, chests opened, npcs met. */
  flags: Record<string, boolean | number>;
  /** Last shrine rested at (poi id) — respawn point. */
  checkpoint: string;
  position: { x: number; z: number; yaw: number };
  discoveredRegions: RegionId[];
  playtime: number;
}

// ───────────────────────────── game ─────────────────────────────

export type Faction = 'player' | 'friendly' | 'hostile';

/** A living thing in the world other than the player (NPC or enemy). */
export interface Entity {
  id: number;
  kind: ActorKind;
  name: string;
  faction: Faction;
  model: ActorModel;
  position: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  level: number;
  alive: boolean;
  isBoss: boolean;
}

export interface Interactable {
  /** e.g. 'Talk', 'Open', 'Rest', 'Take', 'Read', 'Enter'. */
  verb: string;
  label: string;
  position: THREE.Vector3;
}

export interface DialogView {
  speaker: string;
  /** Portrait is drawn from the actor kind. */
  speakerKind: ActorKind;
  text: string;
  options: { text: string; disabled?: boolean }[];
}

export interface ShopView {
  merchant: string;
  stock: { id: string; price: number; qty: number }[];
  /** Price the merchant pays for an item id. */
  sellPrice(id: string): number;
}

export interface QuestView {
  id: string;
  title: string;
  giver: string;
  summary: string;
  status: QuestStatus;
  /** Current objective line, e.g. "Slay the restless dead (3/6)". */
  objective: string;
  /** Where to go, for the compass/map; null if not applicable. */
  marker: { x: number; z: number } | null;
  main: boolean;
  reward: string;
}

export interface GameAPI {
  items: Record<string, ItemDef>;
  spells: Record<string, SpellDef>;
  entities: Entity[];
  /** Initialise a fresh ctx.state and spawn the world's inhabitants. */
  newGame(): void;
  hasSave(): boolean;
  save(): void;
  /** Loads ctx.state from localStorage and rebuilds the world's inhabitants. Returns false if no valid save. */
  load(): boolean;

  /**
   * Called by the player controller BEFORE starting an action. Checks and spends
   * stamina/mana/cooldowns. Returns false if the action is not allowed.
   * 'sprint' and 'block' are polled every frame while held (dt-scaled drain is the game's job via update).
   */
  requestAction(kind: PlayerActionKind): boolean;
  /** Damage the player (the game applies armor, block, i-frames, death). */
  damagePlayer(amount: number, type: DamageType, from?: THREE.Vector3, source?: Entity): void;
  /** Damage an entity; returns actual damage dealt. */
  damageEntity(e: Entity, amount: number, type: DamageType, from?: THREE.Vector3): number;
  entityById(id: number): Entity | undefined;
  /** Best lock-on candidate: hostile, alive, within maxDist, preferring those near the aim direction. */
  findTarget(origin: THREE.Vector3, aimDir: THREE.Vector3, maxDist: number): Entity | null;

  /** Nearest thing the player can interact with right now, or null. */
  currentInteractable(): Interactable | null;
  /** Performs the current interaction (E key). */
  interact(): void;

  dialog: DialogView | null;
  chooseDialog(index: number): void;
  shop: ShopView | null;
  buy(id: string): boolean;
  sell(id: string): boolean;
  closeShop(): void;

  useItem(id: string): boolean;
  equip(id: string): boolean;
  unequip(slot: EquipSlot): void;
  dropItem(id: string): void;
  addItem(id: string, qty?: number): void;
  itemCount(id: string): number;
  selectSpell(id: string): void;
  /** Cycle selected spell (Q key / wheel). */
  cycleSpell(dir: number): void;
  /** Remaining cooldown seconds for a spell. */
  spellCooldown(id: string): number;
  spendAttrPoint(attr: Attribute): boolean;

  questViews(): QuestView[];
  /** Quest the HUD tracker shows. */
  trackedQuest(): QuestView | null;

  /** Active boss fight for the HUD boss bar, or null. */
  boss: Entity | null;
  /** True while any hostile is aggroed on the player (drives combat music). */
  inCombat: boolean;

  /** Respawn at checkpoint after death. */
  respawn(): void;
  update(dt: number): void;
}

// ───────────────────────────── ui ─────────────────────────────

export type MenuTab = 'inventory' | 'character' | 'quests' | 'map' | 'spells' | 'system';

export interface UIAPI {
  /** Title screen; resolves the player's choice via callbacks. */
  showTitle(opts: { canContinue: boolean; onNew(): void; onContinue(): void }): void;
  openMenu(tab?: MenuTab): void;
  closeMenu(): void;
  /** Small transient message, bottom-centre ("Picked up Rusted Key"). */
  toast(text: string, kind?: 'info' | 'item' | 'quest' | 'warn'): void;
  /** Big serif area title card ("GRAVEMOOR — where the dead do not rest"). */
  banner(title: string, subtitle?: string): void;
  /** Floating combat number at a world position. */
  damageNumber(pos: THREE.Vector3, amount: number, kind?: 'damage' | 'crit' | 'heal' | 'player' | 'block'): void;
  /** "YOU DIED" / "VICTORY" style full-screen moments. */
  showDeath(onContinue: () => void): void;
  showEnding(lines: string[], onDone: () => void): void;
  setLoading(progress: number, label?: string): void;
  update(dt: number): void;
}

// ───────────────────────────── events ─────────────────────────────

/** Typed event map for ctx.events. */
export interface GameEvents {
  'mode:changed': { mode: GameMode; prev: GameMode };
  'region:entered': { region: RegionDef; first: boolean };

  /** Emitted by the player controller at the hit frame of a melee swing. The game module resolves hits. */
  'player:swing': { origin: THREE.Vector3; dir: THREE.Vector3; heavy: boolean; combo: number };
  /** Emitted at the release frame of a cast. The game module spawns the selected spell. */
  'player:cast': { origin: THREE.Vector3; dir: THREE.Vector3; targetId: number | null };
  'player:rolled': {};
  'player:jumped': {};
  'player:landed': { speed: number };
  'player:step': { running: boolean };
  'player:damaged': { amount: number; blocked: boolean; hp: number };
  'player:died': {};
  'player:respawned': {};
  'player:levelup': { level: number };
  'player:xp': { amount: number };

  'entity:spawned': { entity: Entity };
  'entity:damaged': { entity: Entity; amount: number; type: DamageType; crit: boolean };
  'entity:died': { entity: Entity };
  'boss:started': { entity: Entity };
  'boss:defeated': { entity: Entity };

  'item:added': { id: string; qty: number };
  'item:used': { id: string };
  'item:equipped': { id: string; slot: EquipSlot };
  'gold:changed': { amount: number; total: number };
  'quest:started': { id: string; title: string };
  'quest:updated': { id: string; objective: string };
  'quest:completed': { id: string; title: string };
  'dialog:opened': { view: DialogView };
  'dialog:changed': { view: DialogView };
  'dialog:closed': {};
  'shop:opened': { view: ShopView };
  'shop:closed': {};
  'spell:cast': { id: string };
  'spell:selected': { id: string };
  'checkpoint:rested': { poiId: string };
  'game:saved': {};
  'game:loaded': {};
  'game:started': { fresh: boolean };
  'game:ending': {};
}
