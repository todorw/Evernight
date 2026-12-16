import type { GameContext, SfxName, UIAPI } from '../core/contracts';
import { div } from './dom';
import { Hud } from './hud';
import { Notify } from './notify';
import { DialogBox, Menu, ShopScreen } from './panels';
import { DeathScreen, EndingScreen, LoadingScreen, TitleScreen } from './screens';
import { Tooltip, applyResolution, itemDef, loadSettings, type Shared } from './shared';
import { injectStyles } from './styles';
import { WorldSpace } from './worldspace';

export function createUI(ctx: GameContext): UIAPI {
  const root = div('en-ui');
  ctx.uiRoot.appendChild(root);
  injectStyles(root);

  const { settings } = loadSettings();
  const shared: Shared = {
    ctx,
    root,
    sound(name: SfxName) {
      ctx.audio.play(name);
    },
    tip: null as unknown as Tooltip,
    settings,
  };

  // Back-to-front: world-space widgets, HUD, notifications, panels, full-screen moments, tooltip.
  const worldspace = new WorldSpace(shared);
  const hud = new Hud(shared);
  const notify = new Notify(shared);
  const dialog = new DialogBox(shared);
  const shop = new ShopScreen(shared);
  const menu = new Menu(shared);
  const death = new DeathScreen(shared);
  const ending = new EndingScreen(shared);
  const title = new TitleScreen(shared);
  const loading = new LoadingScreen(shared);
  shared.tip = new Tooltip(root);

  ctx.audio.setVolumes({ master: settings.master, music: settings.music, sfx: settings.sfx });
  applyResolution(ctx, settings.resolution);

  const ev = ctx.events;
  ev.on('item:added', ({ id, qty }) => {
    const def = itemDef(ctx, id);
    notify.toast(qty > 1 ? `${def.name} ×${qty}` : def.name, 'item', def.icon, def.name);
  });
  let goldAcc = 0;
  let goldTimer = 0;
  ev.on('gold:changed', ({ amount }) => {
    goldAcc += amount;
    goldTimer = 0.35;
  });
  ev.on('quest:started', ({ title: t }) => notify.showBanner(t, '', 'quest', 'A Road Opens'));
  ev.on('quest:completed', ({ title: t }) => notify.showBanner(t, '', 'quest', 'It Is Done'));
  ev.on('player:levelup', ({ level }) => notify.showBanner(`Level ${level}`, 'Thy strength grows. Spend thy point in the Character page.', 'level', 'Risen'));
  ev.on('mode:changed', () => shared.tip.hide());

  // Esc while the mouse is captured only releases it (the browser swallows the key),
  // so losing the capture during play is what opens the pause menu.
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && ctx.mode === 'playing' && !menu.active) menu.open('system');
  });

  const ui: UIAPI = {
    showTitle(opts) {
      title.show(opts);
    },
    openMenu(tab) {
      menu.open(tab);
    },
    closeMenu() {
      menu.close();
    },
    toast(text, kind) {
      notify.toast(text, kind);
    },
    banner(t, subtitle) {
      notify.showBanner(t, subtitle ?? '', 'region');
    },
    damageNumber(pos, amount, kind) {
      worldspace.damageNumber(pos, amount, kind);
    },
    showDeath(onContinue) {
      menu.close();
      death.show(onContinue);
    },
    showEnding(lines, onDone) {
      menu.close();
      ending.show(lines, onDone);
    },
    setLoading(progress, label) {
      loading.set(progress, label);
    },
    update(dt) {
      const mode = ctx.mode;
      if (goldTimer > 0) {
        goldTimer -= dt;
        if (goldTimer <= 0 && goldAcc !== 0) {
          notify.toast(`${goldAcc > 0 ? '+' : ''}${goldAcc} gold`, goldAcc > 0 ? 'item' : 'warn', 'coin', 'gold');
          goldAcc = 0;
        }
      }
      loading.update(dt);
      title.update(dt);
      death.update(dt);
      ending.update(dt);
      notify.update(dt);
      hud.update(dt, mode === 'playing');
      worldspace.update(dt, mode === 'playing' || mode === 'dialog');
      dialog.update(dt);
      shop.update();
      menu.update();
    },
  };
  return ui;
}
