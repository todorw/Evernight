// Walks every added mission end to end: offer → accept → objectives → turn-in → reward.
//   node tools/missiontest.mjs
// Named monsters are really spawned and really slain; kill-count and counter objectives are advanced directly.
import { chromium } from 'playwright';
import { createServer } from 'vite';

const GIVERS = {
  innkeeper: ['npc:innkeeper', 'Orla'],
  blacksmith: ['npc:blacksmith', 'Hale'],
  monk: ['npc:monk', 'Aldric'],
  merchant: ['npc:merchant', 'Tobin'],
  archmage: ['npc:wizard', 'Ioren'],
  witch: ['npc:witch', 'Morwen'],
  gnomeChief: ['npc:gnomeChief', 'Bramblecap'],
  widow: ['npc:villager', 'Anselme'],
  hermit: ['npc:hermit', 'Hermit'],
  maiden: ['npc:maiden', 'Maiden'],
  elder: ['npc:elder', 'Maren'],
};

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

/** Stands next to a named NPC and opens their dialog. Returns false if they could not be found. */
async function talk(tag, name) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const ok = await ev(([tag, name]) => {
      const g = window.__game;
      if (g.mode === 'dialog') return true;
      const e = g.game.entities.find((x) => x.alive && x.faction === 'friendly' && x.name.includes(name));
      const pl = g.actors.player;
      if (!e) {
        const poi = g.world.poisByTag(tag)[0];
        if (poi) pl.teleport(poi.position.x, poi.position.z + 2, 0);
        return false;
      }
      if (e.position.distanceTo(pl.position) > 2.2) {
        pl.teleport(e.position.x, e.position.z + 1.6, 0);
        return false;
      }
      g.game.interact();
      return g.mode === 'dialog';
    }, [tag, name]);
    if (ok) return true;
    await wait(350);
  }
  return false;
}

/** Picks the dialog option whose text matches, or option 0. Returns the text of the node that was showing. */
const choose = (text) => ev((text) => {
  const g = window.__game;
  const d = g.game.dialog;
  if (!d) return null;
  const i = text === null ? 0 : d.options.findIndex((o) => o.text === text);
  const shown = d.text;
  g.game.chooseDialog(i < 0 ? 0 : i);
  return i < 0 && text !== null ? `MISSING OPTION "${text}" among [${d.options.map((o) => o.text).join(' | ')}]` : shown;
}, text);

const closeDialog = async () => {
  for (let i = 0; i < 12 && (await ev(() => window.__game.mode)) === 'dialog'; i++) {
    await ev(() => { const g = window.__game; g.game.chooseDialog(g.game.dialog.options.length - 1); });
    await wait(80);
  }
};
const status = (id) => ev((id) => window.__game.state.quests[id]?.status ?? 'inactive', id);

try {
  await page.goto(`${url}?autostart=1`, { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${url}?autostart=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game?.mode === 'playing', null, { timeout: 120000 });
  await wait(1000);
  // a knight strong enough that nothing interrupts the walk-through
  // (and one who has already had the Elder's opening speech, as any real player has by now)
  await ev(() => {
    const g = window.__game;
    const p = g.state.player;
    p.maxHp = p.hp = 100000;
    for (const id of ['mq1_wake', 'mq2_dead']) g.state.quests[id] = { status: 'turnedIn', stage: 0, progress: 0 };
    g.game.debug.hub.quests.markDirty();
  });
  const missions = await ev(() => window.__game.game.debug.missions);
  console.log(`${missions.length} missions`);

  for (const m of missions) {
    const [tag, name] = GIVERS[m.tree];
    const note = [];
    let ok = true;
    const fail = (why) => { ok = false; note.push(why); };

    await ev((after) => { const g = window.__game; for (const id of after) g.state.quests[id] = { status: 'turnedIn', stage: 0, progress: 0 }; g.game.debug.hub.quests.markDirty(); g.state.player.hp = 100000; }, m.after);

    // offer + accept
    if (!(await talk(tag, name))) fail('could not reach the giver');
    else {
      const a = await choose(m.ask);
      if (typeof a === 'string' && a.startsWith('MISSING')) fail(a);
      else {
        const b = await choose(m.accept);
        if (typeof b === 'string' && b.startsWith('MISSING')) fail(b);
      }
      await closeDialog();
      if ((await status(m.id)) !== 'active') fail(`not active after accepting (${await status(m.id)})`);
    }

    // objectives
    for (const o of ok ? m.objectives : []) {
      if (o.item) await ev(([item, n]) => window.__game.game.addItem(item, n), [o.item, o.count]);
      else if (o.kill) await ev((id) => window.__game.game.debug.hub.quests.advance(id), m.id);
      else if (o.flag && o.count > 1) await ev(([f, n]) => window.__game.game.debug.hub.setFlag(f, n), [o.flag, o.count]);
      else if (o.flag) {
        // a named monster: go to the quest marker, wait for it to appear, slay it
        const marker = await ev((id) => window.__game.game.questViews().find((q) => q.id === id)?.marker ?? null, m.id);
        if (!marker) { fail('no quest marker for the hunt'); break; }
        await ev((mk) => window.__game.actors.player.teleport(mk.x, mk.z + 6, 0), marker);
        let foe = null;
        for (let i = 0; i < 20 && !foe; i++) {
          await wait(300);
          foe = await ev((mk) => {
            const g = window.__game;
            const e = g.game.entities.find((x) => x.alive && x.faction === 'hostile' && Math.hypot(x.position.x - mk.x, x.position.z - mk.z) < 4 && x.maxHp > 150);
            return e ? { id: e.id, name: e.name, hp: e.maxHp } : null;
          }, marker);
        }
        if (!foe) { fail('named monster did not appear at the marker'); break; }
        note.push(`${foe.name} (${foe.hp} hp)`);
        await ev((id) => { const g = window.__game; const e = g.game.entityById(id); g.game.damageEntity(e, 1e7, 'holy'); }, foe.id);
        await wait(400);
        if (!(await ev((f) => !!window.__game.state.flags[f], o.flag))) { fail(`flag ${o.flag} not set by the kill`); break; }
      }
      await wait(60);
    }
    if (ok && (await status(m.id)) !== 'complete') fail(`objectives done but status is ${await status(m.id)}`);

    // turn-in + reward
    if (ok) {
      await ev(() => { const g = window.__game; g.game.entities.forEach((e) => { if (e.faction === 'hostile') e.aggro = false; }); });
      if (!(await talk(tag, name))) fail('could not reach the giver for turn-in');
      else {
        const t = await choose(m.thanks);
        if (typeof t === 'string' && t.startsWith('MISSING')) fail(t);
        await closeDialog();
        if ((await status(m.id)) !== 'turnedIn') fail(`not turned in (${await status(m.id)})`);
        const missing = await ev((ids) => ids.filter((id) => window.__game.game.itemCount(id) < 1), m.rewards);
        if (missing.length) fail(`reward missing: ${missing.join(', ')}`);
      }
    }
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${m.id}${note.length ? ' — ' + note.join('; ') : ''}`);
    if (!ok) fails.push(m.id);
  }
  console.log(`journal entries: ${await ev(() => window.__game.game.questViews().length)}`);
} catch (e) {
  errors.push(`harness: ${e.message}`);
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) console.log(`\n${errors.length} error(s):\n` + [...new Set(errors)].slice(0, 20).join('\n'));
if (fails.length) console.log(`\nFAILED: ${fails.join(', ')}`);
process.exit(errors.length || fails.length ? 1 : 0);
