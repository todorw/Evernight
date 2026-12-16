# Evernight

A third-person open-world dark-fantasy action RPG that runs in the browser.

The isle of Vael lies under a night that never ends. You wake as a nameless knight in the village of Hollowmere and set out across swamp, graveyard, ruined keep and glass-still lake toward the Obsidian Spires.

Everything is procedural. Every texture, model, animation, sound effect and piece of music is generated in code at runtime. There are no asset files, and the only runtime dependency is [three.js](https://threejs.org/).

The look aims at early-2000s PC RPGs: grainy high-contrast textures, low-poly figures, oversaturated night skies, one colour palette per region, low-resolution rendering with no anti-aliasing.

## Running it

Requires Node.js 18 or newer.

```
npm install
npm run dev        # http://localhost:5173
```

To build a static version:

```
npm run build      # output in dist/
npm run preview
```

Add `?autostart=1` to the URL to skip the title screen.

## Controls

| Key | Action |
|---|---|
| W A S D | move |
| Mouse | look |
| Space | jump |
| Shift | sprint |
| Ctrl / Alt | roll |
| Left mouse | attack (hold for heavy attack, or F) |
| Right mouse | block |
| R | cast spell |
| Q | cycle spell |
| E | interact / talk |
| Tab / middle mouse | lock on |
| 1–4 | quick items |
| I / J / M / C / K | inventory, journal, map, character, spells |
| Esc | pause menu |

## The world

- **Hollowmere**: the starting village, safe ground
- **the Witchwood**: swamp and treehouses
- **Emberwood**: an autumn forest, with a gnome camp
- **Gravemoor**: a graveyard and a green-lit chapel under a blood moon
- **Glasslake Vale**: a turquoise lake, a tower, and a dragon
- **King's Rest**: a ruined keep
- **Skyfall Rise**: a waterfall from the sky
- **the Obsidian Spires**: the end of the road

There is a main quest in eight parts, four bosses, and 26 side quests, including hunts for named monsters.

## Project layout

```
src/core     contracts between modules, event bus, input, region palettes
src/art      procedural textures, materials, props and buildings, post-processing
src/world    terrain, roads, sky, water, vegetation, collision, placement
src/actors   skeleton rig, animation, characters, monsters, player controller
src/audio    WebAudio synth, generative music, sound effects
src/game     stats, combat, AI, bosses, magic, quests, dialogue, save/load
src/ui       HUD, menus, dialogue box, shop, title and ending screens
tools        headless test and screenshot scripts (Playwright)
```

Modules are created in order in `src/main.ts` and talk to each other through a shared context and a typed event bus. `src/core/contracts.ts` is the place to start reading.

## Tests

The tools start their own dev server and drive the game headlessly:

```
node tools/playtest.mjs     # core loop: talk, fight, cast, loot, shop, rest, die, respawn
node tools/missiontest.mjs  # every side mission from offer to reward
node tools/shots.mjs        # screenshots of each region into shots/
```

Run `npx playwright install chromium` once before the first run.

## License

[MIT](LICENSE)
