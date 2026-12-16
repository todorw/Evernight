import * as THREE from 'three';
import type { GameAPI, GameContext, PointOfInterest } from '../core/contracts';
import type { RegionId } from '../core/regions';
import { mulberry32 } from '../core/rng';
import { AI } from './ai';
import { Bosses } from './bosses';
import { Combat } from './combat';
import { ITEMS } from './data/items';
import { MISSION_INFO, installMissions } from './data/missions';
import { SPELLS } from './data/spells';
import { Dialogs } from './dialog';
import { Entities } from './entities';
import type { Hub } from './hub';
import { Interactions } from './interact';
import { Inventory } from './inventory';
import { Magic } from './magic';
import { Quests } from './quests';
import { Saves } from './save';
import { Stats, freshState } from './stats';

const P = new THREE.Vector3();

export function createGame(ctx: GameContext): GameAPI {
  installMissions();
  ctx.state = freshState();
  const rand = mulberry32(0x5eed1e);
  let populated = false;

  const api = {
    items: ITEMS,
    spells: SPELLS,
    entities: [],
    dialog: null,
    shop: null,
    boss: null,
    inCombat: false,
  } as unknown as GameAPI;

  const hub = {
    ctx,
    api,
    rand,
    flag: (name: string) => {
      const v = ctx.state.flags[name];
      return v === true || (typeof v === 'number' && v > 0);
    },
    num: (name: string) => {
      const v = ctx.state.flags[name];
      return typeof v === 'number' ? v : v === true ? 1 : 0;
    },
    setFlag(name: string, value: boolean | number = true) {
      if (ctx.state.flags[name] === value) return;
      ctx.state.flags[name] = value;
      hub.quests.onFlag(name);
    },
    toast(text, kind) {
      ctx.ui?.toast(text, kind);
    },
    sfx(name, pos, volume, pitch) {
      ctx.audio?.play(name, { pos, volume, pitch });
    },
    burst(pos, color, count, speed, life, size, gravity, tex) {
      ctx.art.fx.burst(pos, { color, count, speed, life, size, gravity, tex });
    },
    ring(pos, color, radius, life) {
      ctx.art.fx.ring(pos, color, radius, life);
    },
    lightning(from, to, color, life) {
      ctx.art.fx.lightning(from, to, color, life);
    },
    flash(color, strength, duration) {
      ctx.art.pipeline.flash(color, strength, duration);
    },
    ground(x, z) {
      return Math.max(ctx.world.seaLevel, ctx.world.heightAt(x, z));
    },
    findSpot(x, z, rMin, rMax, seed) {
      const r = mulberry32(seed >>> 0);
      for (let i = 0; i < 40; i++) {
        const a = r() * Math.PI * 2;
        // widen the search if the first tries fail
        const d = rMin + (rMax - rMin) * Math.sqrt(r()) * (i < 24 ? 1 : 1 + (i - 24) * 0.25);
        const px = x + Math.cos(a) * d;
        const pz = z + Math.sin(a) * d;
        if (!ctx.world.isWalkable(px, pz)) continue;
        P.set(px, 0, pz);
        if (ctx.world.resolveCollision(P, 0.6)) {
          if (!ctx.world.isWalkable(P.x, P.z)) continue;
          return { x: P.x, z: P.z };
        }
        return { x: px, z: pz };
      }
      return { x, z };
    },
    findPoi(tags, region) {
      const pois = ctx.world.pois;
      for (const exact of [true, false]) {
        for (const t of tags) {
          const tl = t.toLowerCase();
          for (const p of pois) {
            if (region && p.region !== region) continue;
            const pt = p.tag.toLowerCase();
            if (exact ? pt === tl : pt.startsWith(tl)) return p;
          }
        }
      }
      return undefined;
    },
  } as Hub;

  hub.stats = new Stats(hub);
  hub.inv = new Inventory(hub);
  hub.quests = new Quests(hub);
  hub.talk = new Dialogs(hub);
  hub.ents = new Entities(hub);
  hub.ai = new AI(hub);
  hub.combat = new Combat(hub);
  hub.magic = new Magic(hub);
  hub.bosses = new Bosses(hub);
  hub.world = new Interactions(hub);
  hub.saves = new Saves(hub);

  api.entities = hub.ents.list;
  // Internals for the scripted test harnesses in tools/ (not part of the GameAPI contract).
  (api as unknown as { debug: unknown }).debug = { hub, missions: MISSION_INFO };

  const checkpointPoi = (): PointOfInterest | undefined =>
    ctx.world.poi(ctx.state.checkpoint) ?? ctx.world.poi('start') ?? hub.findPoi(['playerStart', 'shrine']);

  /** The cartographer's count: named regions set foot in (the open coast does not count). */
  const syncRegionCount = (): void => {
    hub.setFlag('regions_found', ctx.state.discoveredRegions.filter((r) => r !== 'coast').length);
  };

  /** Rebuilds everything that lives in the world from ctx.state. */
  const populate = (): void => {
    hub.talk.reset();
    hub.combat.reset();
    hub.magic.clear();
    hub.ents.build();
    hub.bosses.build();
    hub.world.build();
    hub.stats.recompute();
    hub.inv.syncVisual();
    hub.quests.markDirty();
    api.boss = null;
    syncRegionCount();
    populated = true;
  };

  const place = (x: number, z: number, yaw: number): void => {
    const pl = ctx.actors.player;
    pl.revive();
    pl.teleport(x, z, yaw);
    hub.ents.scan(true);
  };

  api.newGame = () => {
    ctx.state = freshState();
    populate();
    const start = ctx.world.poi('start') ?? hub.findPoi(['playerStart']);
    const x = start?.position.x ?? 0;
    const z = start?.position.z ?? 150;
    ctx.state.position = { x, z, yaw: start?.yaw ?? 0 };
    place(x, z, start?.yaw ?? 0);
    hub.stats.restoreAll();
    hub.quests.start('mq1_wake');
    hub.toast('You wake beneath a sky that has forgotten the sun.', 'info');
  };

  api.hasSave = () => hub.saves.has();
  api.save = () => {
    hub.saves.save();
    hub.toast('Your journey is recorded.', 'info');
  };
  api.load = () => {
    if (!hub.saves.load()) return false;
    populate();
    const p = ctx.state.position;
    place(p.x, p.z, p.yaw);
    ctx.events.emit('game:loaded', {});
    return true;
  };

  api.requestAction = (kind) => hub.stats.request(kind);
  api.damagePlayer = (amount, type, from, source) => hub.combat.damagePlayer(amount, type, from, source);
  api.damageEntity = (e, amount, type, from) => hub.combat.damageEntity(e, amount, type, from);
  api.entityById = (id) => hub.ents.get(id);
  api.findTarget = (origin, aim, maxDist) => hub.combat.findTarget(origin, aim, maxDist);

  api.currentInteractable = () => hub.world.current();
  api.interact = () => hub.world.interact();

  api.chooseDialog = (i) => hub.talk.choose(i);
  api.buy = (id) => hub.talk.buy(id);
  api.sell = (id) => hub.talk.sell(id);
  api.closeShop = () => hub.talk.closeShop();

  api.useItem = (id) => hub.inv.use(id);
  api.equip = (id) => hub.inv.equip(id);
  api.unequip = (slot) => hub.inv.unequip(slot);
  api.dropItem = (id) => hub.inv.drop(id);
  api.addItem = (id, qty) => hub.inv.add(id, qty ?? 1);
  api.itemCount = (id) => hub.inv.count(id);
  api.selectSpell = (id) => hub.magic.select(id);
  api.cycleSpell = (dir) => hub.magic.cycle(dir);
  api.spellCooldown = (id) => hub.magic.cooldown(id);
  api.spendAttrPoint = (attr) => hub.stats.spendAttr(attr);

  api.questViews = () => hub.quests.views();
  api.trackedQuest = () => hub.quests.tracked();

  api.respawn = () => {
    const st = ctx.state;
    hub.combat.clearDeath();
    hub.bosses.reset();
    api.boss = null;
    hub.magic.clear();
    const lost = Math.floor(st.player.gold * 0.2);
    if (lost > 0) hub.stats.addGold(-lost);
    const poi = checkpointPoi();
    hub.ents.resetEnemies();
    place(poi?.position.x ?? 0, poi?.position.z ?? 150, poi?.yaw ?? 0);
    hub.stats.restoreAll();
    ctx.setMode('playing');
    ctx.events.emit('player:respawned', {});
    hub.toast(lost > 0 ? `You wake at the wayshrine. ${lost} gold is gone.` : 'You wake at the wayshrine.', 'warn');
  };

  ctx.events.on('player:swing', (ev) => hub.combat.onSwing(ev));
  ctx.events.on('player:cast', (ev) => hub.magic.onCast(ev));
  ctx.events.on('region:entered', ({ region, first }) => {
    const st = ctx.state;
    const known = st.discoveredRegions.includes(region.id as RegionId);
    if (!known) {
      st.discoveredRegions.push(region.id);
      syncRegionCount();
    }
    if (region.id !== 'coast' || !known) ctx.ui?.banner(region.name, region.subtitle || undefined);
    if (!known && first && populated && region.id !== 'hollowmere') hub.stats.gainXp(10 + region.level * 4);
  });

  api.update = (dt) => {
    if (!populated) return;
    const playing = ctx.mode === 'playing';
    if (playing) {
      const input = ctx.input;
      if (input.gameplayActive) {
        if (input.keyPressed('KeyE')) hub.world.interact();
        if (input.keyPressed('KeyQ')) hub.magic.cycle(1);
        for (let n = 1; n <= 4; n++) if (input.keyPressed(`Digit${n}`)) hub.inv.quickUse(n);
      }
      ctx.state.playtime += dt;
      hub.stats.update(dt);
      hub.inv.update(dt);
    }
    hub.ents.update(dt, playing);
    if (playing) {
      hub.combat.update(dt);
      hub.magic.update(dt);
      hub.bosses.update(dt);
      hub.world.update(dt);
      hub.saves.update(dt);
    }
  };

  return api;
}
