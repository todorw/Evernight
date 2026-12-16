import * as THREE from 'three';
import type { GameContext, GameMode, GameState } from './core/contracts';
import { EventBus } from './core/events';
import { Input } from './core/input';
import { createArt } from './art';
import { createWorld } from './world';
import { createActors } from './actors';
import { createAudio } from './audio';
import { createGame } from './game';
import { createUI } from './ui';

const params = new URLSearchParams(location.search);

function boot(): void {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui-root') as HTMLElement;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 2400);
  const events = new EventBus();
  const input = new Input(canvas);

  const ctx = {
    canvas,
    uiRoot,
    renderer,
    scene,
    camera,
    events,
    input,
    time: { elapsed: 0, dt: 0 },
    mode: 'loading' as GameMode,
    setMode(mode: GameMode) {
      if (ctx.mode === mode) return;
      const prev = ctx.mode;
      ctx.mode = mode;
      input.setGameplay(mode === 'playing');
      events.emit('mode:changed', { mode, prev });
    },
    state: null as unknown as GameState,
  } as GameContext;

  // Order matters — see contracts.ts.
  ctx.art = createArt(ctx);
  ctx.world = createWorld(ctx);
  ctx.actors = createActors(ctx);
  ctx.audio = createAudio(ctx);
  ctx.game = createGame(ctx);
  ctx.ui = createUI(ctx);

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    ctx.art.pipeline.resize(w, h);
  });
  ctx.art.pipeline.resize(window.innerWidth, window.innerHeight);

  const unlockAudio = () => ctx.audio.resume();
  window.addEventListener('pointerdown', unlockAudio);
  window.addEventListener('keydown', unlockAudio);

  const start = (fresh: boolean) => {
    if (fresh || !ctx.game.load()) ctx.game.newGame();
    ctx.setMode('playing');
    events.emit('game:started', { fresh });
  };

  // Debug / automation hooks (used by tools/shots.mjs): ?autostart skips the title screen.
  (window as any).__game = ctx;
  if (params.has('autostart')) {
    start(true);
  } else {
    ctx.setMode('title');
    ctx.ui.showTitle({
      canContinue: ctx.game.hasSave(),
      onNew: () => start(true),
      onContinue: () => start(false),
    });
  }

  const clock = new THREE.Clock();
  const frame = () => {
    requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    ctx.time.dt = dt;

    const playing = ctx.mode === 'playing';
    // The world keeps breathing behind dialog and the title screen; menus/death freeze the simulation.
    const simulate = playing || ctx.mode === 'dialog';
    if (simulate) {
      ctx.time.elapsed += dt;
      ctx.game.update(dt);
    }
    if (simulate || ctx.mode === 'title' || ctx.mode === 'dead' || ctx.mode === 'ending') {
      ctx.actors.update(dt);
      ctx.world.update(dt, ctx.actors.player.position);
      ctx.art.update(dt);
    }
    ctx.audio.update(dt);
    ctx.ui.update(dt);
    ctx.art.pipeline.render(dt);
    input.endFrame();
  };
  frame();
}

boot();
