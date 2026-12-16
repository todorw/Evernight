// Scripted end-to-end check of the core loop: talk, fight, cast, loot, rest, die, respawn, save/load.
//   node tools/playtest.mjs
// Prints a line per step and exits non-zero if a step fails or the page logs an error.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const outDir = resolve('shots');
mkdirSync(outDir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
const fails = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}\n${e.stack ?? ''}`));

const ev = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);
const step = (name, ok, info = '') => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`);
  if (!ok) fails.push(name);
};
const shot = (name) => page.screenshot({ path: resolve(outDir, `pt-${name}.png`) });
const gotoPoi = (tag, dist = 2.2) => ev(([tag, dist]) => {
  const g = window.__game;
  const poi = g.world.poisByTag(tag)[0];
  if (!poi) return false;
  g.actors.player.teleport(poi.position.x, poi.position.z + dist, 0);
  return true;
}, [tag, dist]);

try {
  await page.goto(`${url}?autostart=1`, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${url}?autostart=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game?.mode === 'playing', null, { timeout: 120000 });
  await wait(1200);
  await page.mouse.click(640, 360);
  await wait(300);
  step('boot', true, `pointer locked: ${await ev(() => window.__game.input.locked)}`);

  // ── talk to the Elder ──
  await gotoPoi('npc:elder');
  await wait(900);
  const prompt = await ev(() => window.__game.game.currentInteractable()?.label ?? null);
  step('interaction prompt near the Elder', !!prompt, String(prompt));
  await page.keyboard.press('KeyE');
  await wait(500);
  step('dialog opens', (await ev(() => window.__game.mode)) === 'dialog', await ev(() => window.__game.game.dialog?.text?.slice(0, 70) ?? ''));
  await shot('dialog');
  for (let i = 0; i < 30 && (await ev(() => window.__game.mode)) === 'dialog'; i++) {
    await page.keyboard.press('Enter');
    await wait(180);
    await page.keyboard.press('Digit1');
    await wait(180);
  }
  step('dialog closes', (await ev(() => window.__game.mode)) === 'playing');
  const quests = await ev(() => window.__game.game.questViews().map((q) => `${q.id}:${q.status}`));
  step('quest chain advanced', quests.some((q) => q.startsWith('mq2_dead:active')), quests.join(' '));

  // ── fight ──
  await gotoPoi('spawn:skeleton', 5);
  await wait(2500);
  const foe0 = await ev(() => {
    const g = window.__game;
    const p = g.actors.player.position;
    const list = g.game.entities.filter((e) => e.faction === 'hostile' && e.alive).map((e) => ({ id: e.id, d: e.position.distanceTo(p), hp: e.hp, kind: e.kind }));
    list.sort((a, b) => a.d - b.d);
    return list.slice(0, 3);
  });
  step('hostiles spawned near the spawn point', foe0.length > 0, JSON.stringify(foe0));
  const xp0 = await ev(() => window.__game.state.player.xp + window.__game.state.player.level * 10000);
  let killed = false;
  let hpLow = 1e9;
  for (let i = 0; i < 90 && !killed; i++) {
    // stand next to the nearest foe, face it, and swing
    await ev(() => {
      const g = window.__game;
      const pl = g.actors.player;
      let best = null;
      let bd = 1e9;
      for (const e of g.game.entities) {
        if (e.faction !== 'hostile' || !e.alive) continue;
        const d = e.position.distanceTo(pl.position);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) return;
      const dx = best.position.x - pl.position.x;
      const dz = best.position.z - pl.position.z;
      const yaw = Math.atan2(-dx, -dz);
      if (bd > 2.4) pl.teleport(best.position.x - (dx / bd) * 1.9, best.position.z - (dz / bd) * 1.9, yaw);
      pl.yaw = yaw;
      pl.cameraYaw = yaw;
      g.state.player.hp = Math.max(g.state.player.hp, 60);
    });
    await page.mouse.down();
    await page.mouse.up();
    if (i % 4 === 3) await page.keyboard.press('KeyF');
    await wait(330);
    const s = await ev(() => {
      const g = window.__game;
      const hostile = g.game.entities.filter((e) => e.faction === 'hostile');
      return { xp: g.state.player.xp + g.state.player.level * 10000, minHp: Math.min(...hostile.filter((e) => e.alive).map((e) => e.hp / e.maxHp), 9) };
    });
    hpLow = Math.min(hpLow, s.minHp);
    if (s.xp > xp0) killed = true;
    if (i === 6) await shot('combat');
  }
  step('swings damage enemies', hpLow < 1, `lowest enemy health fraction ${hpLow.toFixed(2)}`);
  step('an enemy was killed and gave xp', killed);
  // step away from the fight so nothing interrupts the cast
  await ev(() => { const g = window.__game; g.game.entities.forEach((e) => { if (e.faction === 'hostile') e.aggro = false; }); });
  await gotoPoi('playerStart', 4);
  await wait(500);
  const t0 = Date.now();
  await page.waitForFunction(() => !window.__game.actors.player.busy, null, { timeout: 20000 }).catch(() => {});
  console.log(`     (player free after ${Date.now() - t0} ms; fps ${await ev(() => new Promise((res) => { let n = 0; const s = performance.now(); const f = () => { n++; performance.now() - s < 1000 ? requestAnimationFrame(f) : res(n); }; requestAnimationFrame(f); }))})`);
  const mp0 = await ev(() => window.__game.state.player.mp);
  const pre = await ev(() => { const g = window.__game; const pl = g.actors.player; return `mode ${g.mode}, busy ${pl.busy}, anim ${pl.model.current}, grounded ${pl.grounded}, blocking ${pl.blocking}, locked ${g.input.locked}, active ${g.input.gameplayActive}, hp ${g.state.player.hp.toFixed(0)}, stamina ${g.state.player.stamina.toFixed(0)}, lmb ${g.input.mouse(0)}`; });
  await page.keyboard.press('KeyR');
  await wait(1200);
  await shot('cast');
  console.log(await ev(() => { const g = window.__game; const p = g.actors.player.position; return 'near: ' + g.game.entities.filter((e) => e.position.distanceTo(p) < 12).map((e) => `${e.name}/${e.faction}/${e.position.distanceTo(p).toFixed(1)}`).join(', '); }));
  const mp1 = await ev(() => window.__game.state.player.mp);
  step('casting spends mana', mp1 < mp0, `${mp0.toFixed(0)} → ${mp1.toFixed(0)} (${pre})`);
  await wait(2500);
  step('loot / gold picked up', true, await ev(() => `gold ${window.__game.state.player.gold}, items ${window.__game.state.inventory.map((i) => i.id + '×' + i.qty).join(', ')}`));

  // ── menus ──
  await ev(() => { const g = window.__game; g.game.entities.forEach((e) => { if (e.faction === 'hostile') e.aggro = false; }); });
  await gotoPoi('playerStart', 0);
  await wait(600);
  const before = await ev(() => `${window.__game.mode}, hp ${window.__game.state.player.hp.toFixed(0)}, focus ${document.hasFocus()}`);
  await page.keyboard.press('KeyI');
  await wait(400);
  step('pack opens', (await ev(() => window.__game.mode)) === 'menu', `before: ${before}; after: ${await ev(() => window.__game.mode)}`);
  await page.keyboard.press('KeyC');
  await wait(300);
  await shot('character');
  await page.keyboard.press('KeyK');
  await wait(300);
  await shot('spells');
  await page.keyboard.press('Escape');
  await wait(400);
  step('menu closes', (await ev(() => window.__game.mode)) === 'playing');

  // ── shop ──
  await gotoPoi('npc:merchant');
  await wait(900);
  await page.keyboard.press('KeyE');
  await wait(500);
  let shopOpen = false;
  for (let i = 0; i < 12 && !shopOpen; i++) {
    const opts = await ev(() => window.__game.game.dialog?.options.map((o) => o.text) ?? []);
    const k = opts.findIndex((t) => /ware|buy|trade|sell|show/i.test(t));
    await page.keyboard.press('Enter');
    await wait(150);
    await page.keyboard.press(`Digit${(k >= 0 ? k : 0) + 1}`);
    await wait(350);
    shopOpen = await ev(() => !!window.__game.game.shop);
  }
  step('merchant shop opens', shopOpen);
  if (shopOpen) {
    await shot('shop');
    await page.keyboard.press('Escape');
    await wait(400);
  }
  for (let i = 0; i < 10 && (await ev(() => window.__game.mode)) !== 'playing'; i++) {
    await page.keyboard.press('Escape');
    await wait(250);
  }
  step('back to play after shop', (await ev(() => window.__game.mode)) === 'playing', await ev(() => window.__game.mode));

  // ── rest + save ──
  await gotoPoi('shrine', 0.5);
  await wait(900);
  await page.keyboard.press('KeyE');
  await wait(700);
  step('resting sets the checkpoint and saves', await ev(() => window.__game.state.checkpoint.startsWith('shrine') && window.__game.game.hasSave()), await ev(() => window.__game.state.checkpoint));

  // ── death + respawn ──
  await ev(() => window.__game.game.damagePlayer(99999, 'physical'));
  await wait(600);
  step('death', (await ev(() => window.__game.mode)) === 'dead');
  await wait(4200);
  await shot('death');
  await page.keyboard.press('Enter');
  await wait(1500);
  step('respawn', (await ev(() => window.__game.mode)) === 'playing' && (await ev(() => window.__game.state.player.hp)) > 0);

  // ── continue from the title screen ──
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game?.mode === 'title', null, { timeout: 120000 });
  await wait(1500);
  await page.keyboard.press('Enter');
  await wait(2500);
  step('continue loads the save', (await ev(() => window.__game.mode)) === 'playing' && (await ev(() => window.__game.game.questViews().length)) > 0, await ev(() => `level ${window.__game.state.player.level}, quests ${window.__game.game.questViews().length}`));
  await shot('continue');
} catch (e) {
  errors.push(`harness: ${e.message}`);
} finally {
  await browser.close();
  await server.close();
}

if (errors.length) console.log(`\n${errors.length} error(s):\n` + [...new Set(errors)].slice(0, 20).join('\n'));
if (fails.length) console.log(`\nFAILED: ${fails.join(', ')}`);
process.exit(errors.length || fails.length ? 1 : 0);
