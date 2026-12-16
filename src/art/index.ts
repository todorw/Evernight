import * as THREE from 'three';
import type { ArtAPI, BuiltProp, GameContext, MaterialOpts, PropKind, TexName } from '../core/contracts';
import { createFx } from './fx';
import { Builder, type PropLib } from './geo';
import { MaterialLibrary } from './materials';
import { createPipeline } from './pipeline';
import * as buildings from './props_buildings';
import * as grave from './props_grave';
import * as ruins from './props_ruins';
import * as village from './props_village';
import { TextureLibrary } from './textures';

type PropFn = (b: Builder, variant: number) => void;

const PROPS: Record<PropKind, PropFn> = {
  house: buildings.house,
  houseTall: buildings.houseTall,
  tavern: buildings.tavern,
  wizardTower: buildings.wizardTower,
  treehouse: buildings.treehouse,
  chapel: buildings.chapel,
  keepRuin: ruins.keepRuin,
  castleGate: ruins.castleGate,
  wallSegment: ruins.wallSegment,
  towerRound: ruins.towerRound,
  pillar: ruins.pillar,
  brokenPillar: ruins.brokenPillar,
  arch: ruins.arch,
  obelisk: ruins.obelisk,
  spire: ruins.spire,
  gravestone: grave.gravestone,
  cross: grave.cross,
  crypt: grave.crypt,
  throne: grave.throne,
  altar: grave.altar,
  shrine: grave.shrine,
  statue: grave.statue,
  portal: grave.portal,
  well: village.well,
  marketStall: village.marketStall,
  tent: village.tent,
  lanternPost: village.lanternPost,
  brazier: village.brazier,
  fence: village.fence,
  bridge: village.bridge,
  signpost: village.signpost,
  chest: village.chest,
  barrel: village.barrel,
  crate: village.crate,
  appleBasket: village.appleBasket,
  campfire: village.campfire,
};

export function createArt(ctx: GameContext): ArtAPI {
  const textures = new TextureLibrary(ctx.renderer);
  const materials = new MaterialLibrary(textures);
  const clock = { t: 0 };

  const flames: Record<string, THREE.Material> = {};
  const glows = new Map<string, THREE.SpriteMaterial>();
  const lib: PropLib = {
    mat: (name, opts) => materials.get(name, opts),
    flame(blue) {
      const key = blue ? 'flameBlue' : 'flame';
      return (flames[key] ??= materials.get(key, { unlit: true, transparent: true, doubleSide: true, boost: 1.4 }));
    },
    glowSprite(color, opacity) {
      const key = `${color}|${opacity}`;
      let m = glows.get(key);
      if (!m) {
        m = new THREE.SpriteMaterial({ map: textures.get('glow'), color, opacity, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
        glows.set(key, m);
      }
      return m;
    },
    clock,
  };

  const fx = createFx(ctx, (n) => textures.get(n));
  const pipeline = createPipeline(ctx);

  return {
    tex: (name: TexName) => textures.get(name),
    mat: (name: TexName, opts?: MaterialOpts) => materials.get(name, opts),
    prop(kind: PropKind, opts = {}): BuiltProp {
      const fn = PROPS[kind];
      const variant = opts.variant ?? 0;
      const b = new Builder(lib, opts.scale ?? 1, variant * 131 + kind.length * 17 + kind.charCodeAt(0), opts.lit ?? true);
      fn(b, variant);
      return b.build(kind);
    },
    fx,
    pipeline,
    update(dt: number): void {
      clock.t += dt;
      fx.update(dt);
    },
  };
}
