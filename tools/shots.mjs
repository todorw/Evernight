// Headless screenshot + smoke-test harness.
//
//   node tools/shots.mjs                      → one shot per region centre, into ./shots
//   node tools/shots.mjs name:x,z[,yawDeg[,pitchDeg]] ...   → custom viewpoints
//   node tools/shots.mjs --title              → also capture the title screen
//   node tools/shots.mjs --play=20            → hold W + click attack for N seconds, then shoot (smoke test)
//
// Starts its own Vite dev server on a free port. Prints every console error /
// page error it sees and exits non-zero if there were any.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')).map(([k, v]) => [k, v ?? true]));
const custom = args.filter((a) => !a.startsWith('--'));
const outDir = resolve(flags.out ?? 'shots');
mkdirSync(outDir, { recursive: true });

const DEFAULT_VIEWS = [
  'hollowmere:0,150,0', 'witchwood:-340,90,60', 'emberwood:340,110,-60', 'gravemoor:-270,-230,30',
  'glasslake:320,-220,-30', 'kingsrest:0,-170,0', 'spires:0,-450,0', 'skyfall:170,400,150',
];

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0];

const browser = await chromium.launch({
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: Number(flags.w ?? 1280), height: Number(flags.h ?? 720) } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}\n${e.stack ?? ''}`));

const shoot = async (name) => {
  const file = resolve(outDir, `${name}.png`);
  await page.screenshot({ path: file });
  console.log(`shot ${file}`);
};

try {
  if (flags.title) {
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__game?.mode === 'title', null, { timeout: 120000 });
    await page.waitForTimeout(2500);
    await shoot('title');
  }

  await page.goto(`${url}?autostart=1`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game?.mode === 'playing', null, { timeout: 120000 });
  await page.waitForTimeout(1500);

  if (flags.play) {
    await page.mouse.click(640, 360);
    await page.keyboard.down('KeyW');
    const until = Date.now() + Number(flags.play) * 1000;
    let i = 0;
    while (Date.now() < until) {
      await page.mouse.down(); await page.mouse.up();
      if (i % 5 === 2) await page.keyboard.press('Space');
      if (i % 7 === 3) await page.keyboard.press('KeyR');
      if (i % 9 === 4) await page.keyboard.press('KeyE');
      await page.mouse.move(640 + Math.sin(i) * 200, 360);
      await page.waitForTimeout(400);
      i++;
    }
    await page.keyboard.up('KeyW');
    await shoot('play');
    for (const key of ['KeyI', 'KeyJ', 'KeyM', 'KeyC']) {
      await page.keyboard.press(key);
      await page.waitForTimeout(500);
      await shoot(`menu-${key}`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
    }
  }

  for (const v of custom.length ? custom : flags.play ? [] : DEFAULT_VIEWS) {
    // name:x,z[,yaw,pitch,camYawOffset]   or   name:@poiTagPrefix[#index][,dist,pitch,camYawOffset] (stands dist metres south of the POI, facing it)
    const [name, ...rest] = v.split(':');
    const parts = rest.join(':').split(',');
    let x, z, yawDeg = 0, pitchDeg = 8, camOff = 0;
    if (parts[0].startsWith('@')) {
      const [tag, idx = '0'] = parts[0].slice(1).split('#');
      const dist = Number(parts[1] ?? 6);
      pitchDeg = Number(parts[2] ?? 8);
      camOff = Number(parts[3] ?? 0);
      const p = await page.evaluate(([tag, idx]) => {
        const list = window.__game.world.poisByTag(tag);
        const poi = list[Math.min(idx, list.length - 1)];
        return poi ? { x: poi.position.x, z: poi.position.z } : null;
      }, [tag, Number(idx)]);
      if (!p) { errors.push(`harness: no POI with tag ${tag}`); continue; }
      x = p.x; z = p.z + dist;
    } else {
      [x, z, yawDeg = 0, pitchDeg = 8, camOff = 0] = parts.map(Number);
    }
    await page.evaluate(([x, z, yaw, pitch, off]) => {
      const g = window.__game;
      g.actors.player.teleport(x, z, yaw);
      g.actors.player.cameraYaw = yaw + off;
      g.actors.player.cameraPitch = pitch;
    }, [x, z, (yawDeg * Math.PI) / 180, (pitchDeg * Math.PI) / 180, (camOff * Math.PI) / 180]);
    await page.waitForTimeout(Number(flags.settle ?? 2500));
    await shoot(name);
  }

  const fps = await page.evaluate(() => new Promise((res) => {
    let n = 0; const t0 = performance.now();
    const tick = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(tick) : res(Math.round(n / 2)); };
    requestAnimationFrame(tick);
  }));
  console.log(`fps ~${fps} (headless)`);
} catch (e) {
  errors.push(`harness: ${e.message}`);
} finally {
  await browser.close();
  await server.close();
}

if (errors.length) {
  console.log(`\n${errors.length} error(s):\n` + [...new Set(errors)].slice(0, 30).join('\n'));
  process.exit(1);
}
console.log('no runtime errors');
