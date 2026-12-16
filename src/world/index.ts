import * as THREE from 'three';
import type { Collider, GameContext, LightSource, PointOfInterest, WorldAPI } from '../core/contracts';
import { REGIONS } from '../core/regions';
import type { RegionDef, RegionId } from '../core/regions';
import { Atmosphere } from './atmosphere';
import { CollisionWorld } from './collision';
import { ShadowDecals } from './decals';
import { SEA_LEVEL, WORLD_SIZE, regionAtXZ } from './layout';
import { Sky } from './sky';
import { Structures } from './structures';
import { Terrain } from './terrain';
import { buildTerrainMesh } from './terrainMesh';
import { Vegetation } from './vegetation';
import { Water } from './water';

/** Drifting ambient particles per region: [colour, per-second rate, rise speed, size, life]. */
const MOTES: Partial<Record<RegionId, [number, number, number, number, number]>> = {
  hollowmere: [0xc8ff70, 7, 0.15, 0.1, 4],
  witchwood: [0x8affc0, 9, 0.12, 0.11, 4.5],
  emberwood: [0xff8a2a, 10, -0.9, 0.13, 4],
  gravemoor: [0x9aff7a, 4, 0.2, 0.09, 4],
  spires: [0xff50c8, 12, 1.1, 0.1, 3],
  skyfall: [0x8ab8ff, 9, 0.3, 0.1, 5],
  coast: [0xb0a8ff, 3, 0.15, 0.08, 4],
};

export function createWorld(ctx: GameContext): WorldAPI {
  const terrain = new Terrain();
  const collision = new CollisionWorld();
  const decals = new ShadowDecals(terrain);
  const atmosphere = new Atmosphere(ctx);
  const sky = new Sky();
  ctx.scene.add(sky.mesh);

  // Structures first: bridges add decks to the terrain and everything registers
  // colliders/clearings that the forests then grow around.
  const structures = new Structures(ctx, terrain, collision, decals, atmosphere);
  ctx.scene.add(buildTerrainMesh(ctx, terrain));
  ctx.scene.add(structures.group);
  const water = new Water(ctx, terrain);
  ctx.scene.add(water.group);
  const vegetation = new Vegetation(ctx, terrain, collision, decals);
  ctx.scene.add(vegetation.group);
  ctx.scene.add(decals.build());

  const pois = structures.pois;
  const byId = new Map<string, PointOfInterest>(pois.map((p) => [p.id, p]));
  const seen = new Set<RegionId>();
  const fallback = REGIONS[REGIONS.length - 1];
  let current: RegionDef = fallback;
  let started = false;
  let candidate: RegionDef = fallback;
  let candidateTime = 0;
  let moteAcc = 0;
  const lastFocus = new THREE.Vector3(1e9, 0, 1e9);
  const _p = new THREE.Vector3();

  const world: WorldAPI = {
    size: WORLD_SIZE,
    seaLevel: SEA_LEVEL,
    regions: REGIONS,
    heightAt: (x, z) => terrain.heightAt(x, z),
    normalAt: (x, z, out) => terrain.normalAt(x, z, out),
    regionAt: (x, z) => regionAtXZ(x, z),
    isWalkable: (x, z) => terrain.isWalkable(x, z),
    resolveCollision: (pos, radius) => collision.resolve(pos, radius),
    lineBlocked(a, b) {
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      const steps = Math.min(40, Math.ceil(len / 2.5));
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        if (terrain.groundAt(a.x + dx * t, a.z + dz * t) > a.y + (b.y - a.y) * t + 0.15) return true;
      }
      return collision.segmentBlocked(a.x, a.y, a.z, b.x, b.y, b.z);
    },
    addCollider: (c: Collider) => collision.add(c),
    removeCollider: (c: Collider) => collision.remove(c),
    addLight: (l: LightSource) => atmosphere.addLight(l),
    removeLight: (l: LightSource) => atmosphere.removeLight(l),
    pois,
    poi: (id) => byId.get(id),
    poisByTag: (prefix) => pois.filter((p) => p.tag.startsWith(prefix)),
    get currentRegion() {
      return current;
    },
    update(dt, focus) {
      // teleports jump the sky straight to the new place
      if (lastFocus.distanceToSquared(focus) > 60 * 60) atmosphere.snap();
      lastFocus.copy(focus);

      atmosphere.update(dt, focus);
      sky.update(dt, ctx.camera, atmosphere.palette);
      water.update(dt, atmosphere.palette);
      vegetation.update(dt, focus);
      structures.update(dt);

      const here = regionAtXZ(focus.x, focus.z);
      if (!started) {
        // announced once the game is actually being played
        if (ctx.mode === 'playing') {
          started = true;
          current = here;
          seen.add(here.id);
          ctx.events.emit('region:entered', { region: here, first: true });
        } else {
          current = here;
        }
      } else if (here !== current) {
        if (here !== candidate) {
          candidate = here;
          candidateTime = 0;
        }
        candidateTime += dt;
        if (candidateTime > 1.2) {
          current = here;
          const first = !seen.has(here.id);
          seen.add(here.id);
          ctx.events.emit('region:entered', { region: here, first });
        }
      } else {
        candidate = here;
      }

      const m = MOTES[current.id];
      if (m) {
        moteAcc += m[1] * dt;
        while (moteAcc >= 1) {
          moteAcc -= 1;
          const a = Math.random() * Math.PI * 2;
          const r = 4 + Math.random() * 26;
          const x = focus.x + Math.cos(a) * r;
          const z = focus.z + Math.sin(a) * r;
          const falling = m[2] < 0;
          _p.set(x, terrain.heightAt(x, z) + (falling ? 6 + Math.random() * 8 : 0.4 + Math.random() * 3.5), z);
          ctx.art.fx.burst(_p, { color: m[0], count: 1, speed: 0.35, life: m[4], size: m[3], gravity: -m[2] * 0.6 });
        }
      }
    },
  };
  return world;
}
