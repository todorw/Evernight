import type { ActorKind, ActorModel, ActorOpts, ActorsAPI, GameContext } from '../core/contracts';
import { ActorImpl } from './actor';
import { buildDragon } from './dragon';
import { buildGnome, buildKnight, buildMaiden, buildMerchant, buildMonk, buildVillager, buildWizard } from './humanoids';
import {
  buildDarkKnight, buildDarkLord, buildGhoul, buildReaper, buildSkeleton, buildSkeletonKing, buildSkeletonRobed, buildWraith,
} from './monsters';
import { createPlayer } from './player';
import type { Blueprint } from './rig';

const BUILDERS: Record<ActorKind, (variant: number) => Blueprint> = {
  knight: buildKnight,
  wizard: buildWizard,
  villager: buildVillager,
  monk: buildMonk,
  maiden: buildMaiden,
  gnome: buildGnome,
  merchant: buildMerchant,
  skeleton: buildSkeleton,
  skeletonRobed: buildSkeletonRobed,
  wraith: buildWraith,
  reaper: buildReaper,
  ghoul: buildGhoul,
  darkKnight: buildDarkKnight,
  skeletonKing: buildSkeletonKing,
  darkLord: buildDarkLord,
  dragon: buildDragon,
};

export function createActors(ctx: GameContext): ActorsAPI {
  // Blueprints (geometry + clips) are built once per kind+variant and shared by every instance.
  const blueprints = new Map<string, Blueprint>();
  const blueprint = (kind: ActorKind, variant: number): Blueprint => {
    const v = ((Math.round(variant) % 6) + 6) % 6;
    const key = `${kind}|${v}`;
    let bp = blueprints.get(key);
    if (!bp) {
      bp = (BUILDERS[kind] ?? buildVillager)(v);
      blueprints.set(key, bp);
    }
    return bp;
  };
  const create = (kind: ActorKind, opts: ActorOpts = {}): ActorModel => new ActorImpl(ctx, blueprint(kind, opts.variant ?? 0), opts.scale ?? 1);

  const player = createPlayer(ctx, create('knight') as ActorImpl);
  return {
    create,
    player,
    update: (dt) => player.update(dt),
  };
}
