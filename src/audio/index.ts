/**
 * EVERNIGHT audio — fully synthesised WebAudio: a generative score that
 * follows the player's region and situation, and a bank of procedural sound
 * effects. Nothing here throws, and everything is silent until resume() has
 * been called from a user gesture.
 */
import type { AudioAPI, GameAPI, GameContext, MusicCue, SfxName, WorldAPI } from '../core/contracts';
import type * as THREE from 'three';
import { AudioEngine } from './engine';
import { MusicDirector } from './music';
import { SfxPlayer } from './sfx';

export function createAudio(ctx: GameContext): AudioAPI {
  const engine = new AudioEngine();
  const sfx = new SfxPlayer(engine, ctx.camera);
  const music = new MusicDirector(engine);

  /** Exploration cue: last region entered, or an explicit setMusic() override. */
  let explore: MusicCue | null = null;
  let dead = false;
  let ending = false;
  /** Seconds the game has continuously reported combat (debounces brief aggro blips). */
  let combatFor = 0;
  /** Keeps battle music going for a moment after the last foe loses interest. */
  let battleHold = 0;
  let battleCue: MusicCue = 'combat';
  let lastGoldAt = -1e9;

  /** Gameplay-driven sounds only make sense once a game is actually running. */
  const live = () => ctx.mode === 'playing' || ctx.mode === 'dialog' || ctx.mode === 'menu' || ctx.mode === 'dead';
  const auto = (name: SfxName, opts?: { pos?: THREE.Vector3; volume?: number; pitch?: number }) => {
    if (live()) sfx.play(name, opts);
  };

  const ev = ctx.events;
  ev.on('region:entered', ({ region }) => {
    explore = region.id;
  });
  ev.on('player:died', () => {
    dead = true;
    auto('death');
  });
  ev.on('player:respawned', () => {
    dead = false;
  });
  ev.on('game:started', () => {
    dead = false;
    ending = false;
    battleHold = 0;
    combatFor = 0;
  });
  ev.on('game:loaded', () => {
    dead = false;
    ending = false;
  });
  ev.on('game:ending', () => {
    ending = true;
  });
  ev.on('mode:changed', ({ mode }) => {
    if (mode === 'title') {
      dead = false;
      ending = false;
      battleHold = 0;
    }
  });

  // Safety net: these fire even if the emitting module forgets to call play().
  // SfxPlayer drops same-name requests within ~60 ms, so explicit calls never double up.
  ev.on('player:step', ({ running }) => auto('step', { volume: running ? 1 : 0.7, pitch: running ? 1.08 : 1 }));
  ev.on('player:jumped', () => auto('jump'));
  ev.on('player:landed', ({ speed }) => auto('land', { volume: Math.max(0.35, Math.min(1.4, (speed || 0) / 9)) }));
  ev.on('player:rolled', () => auto('roll'));
  ev.on('player:damaged', ({ blocked, amount }) => {
    if (blocked) auto('block');
    else if (amount > 0) auto('hurt');
  });
  ev.on('player:levelup', () => auto('levelUp'));
  ev.on('quest:completed', () => auto('questDone'));
  ev.on('item:added', () => auto('pickup'));
  ev.on('item:equipped', () => auto('equip'));
  ev.on('gold:changed', () => {
    const now = performance.now();
    if (now - lastGoldAt < 140) return;
    lastGoldAt = now;
    auto('gold');
  });
  ev.on('entity:died', ({ entity }) => auto('enemyDie', { pos: entity.position, pitch: entity.isBoss ? 0.6 : 1 }));
  ev.on('boss:started', ({ entity }) => auto('bossRoar', { pos: entity.position }));
  ev.on('checkpoint:rested', () => auto('shrine'));
  ev.on('dialog:opened', () => auto('talk'));

  function wantedCue(dt: number): MusicCue {
    const mode = ctx.mode;
    if (mode === 'loading') return 'silence';
    if (mode === 'title') return 'title';
    if (ending || mode === 'ending') return 'ending';
    if (dead || mode === 'dead') return 'death';

    const world = ctx.world as WorldAPI | undefined;
    const base: MusicCue = explore ?? world?.currentRegion?.id ?? 'coast';
    const game = ctx.game as GameAPI | undefined;
    if (game) {
      const boss = game.boss;
      if (boss && boss.alive) {
        battleCue = 'boss';
        battleHold = 4;
        return 'boss';
      }
      if (game.inCombat) {
        combatFor += dt;
        if (combatFor > 0.5) {
          battleCue = 'combat';
          battleHold = 5;
          return 'combat';
        }
      } else {
        combatFor = 0;
      }
    }
    if (battleHold > 0) {
      battleHold -= dt;
      return battleCue;
    }
    return base;
  }

  return {
    resume() {
      engine.resume();
    },
    play(name, opts) {
      sfx.play(name, opts);
    },
    setMusic(cue) {
      explore = cue;
    },
    setVolumes(v) {
      engine.setVolumes(v ?? {});
    },
    update(dt) {
      try {
        music.setCue(wantedCue(dt));
        music.update();
      } catch (err) {
        console.warn('[audio] update failed', err);
      }
    },
  };
}
