/**
 * Inline SVG icon set, keyed by ItemDef.icon / SpellDef.icon. Hand-drawn on a
 * 24×24 grid with thick dark outlines so they read at slot size, like the
 * chunky inventory glyphs of an early-2000s RPG.
 */

const S = '#cfd6e2'; // steel
const SD = '#8791a6'; // steel shade
const G = '#e2ba5e'; // gold
const GD = '#9a7430'; // gold shade
const W = '#8a5c34'; // wood
const B = '#ebe1c6'; // bone
const R = '#cc2a3c'; // red
const BL = '#3d6fe6'; // blue
const GR = '#52b04c'; // green
const V = '#a274ee'; // violet
const INK = '#0a0608';

const hi = (d: string, o = 0.5) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity="${o}" stroke-width=".8"/>`;
const shade = (d: string, o = 0.28) => `<path d="${d}" fill="#000" fill-opacity="${o}" stroke="none"/>`;
/** Several overlapping shapes sharing one outline. */
const merged = (shapes: string, fill: string) =>
  `<g fill="${INK}" stroke="${INK}" stroke-width="1.8">${shapes}</g><g fill="${fill}" stroke="none">${shapes}</g>`;

const flask = (liquid: string) =>
  `<path fill="${W}" d="M10.2 1.2h3.6v2.3h-3.6z"/>` +
  `<path fill="#d9d4c8" fill-opacity=".55" d="M10.4 3.5h3.2V8l4.6 7.6c1.3 2.5-.3 5.4-3.2 5.4H9c-2.900 0-4.500-2.900-3.200-5.400L10.4 8z"/>` +
  `<path fill="${liquid}" d="M8.200 12.800h7.600l2 3.400c.800 1.600-.300 3.300-2.200 3.300H8.400c-1.900 0-3-1.700-2.200-3.300z"/>` +
  hi('M9 14.500l-1.300 2.300', 0.7) +
  `<circle cx="13.500" cy="16.500" r=".8" fill="#fff" fill-opacity=".5" stroke="none"/>`;

const BONE_SHAPES =
  '<path d="M6 10.600h12v2.800H6z"/><circle cx="5" cy="9.800" r="2.300"/><circle cx="5" cy="14.200" r="2.300"/><circle cx="19" cy="9.800" r="2.300"/><circle cx="19" cy="14.200" r="2.300"/>';
const PETALS =
  '<circle cx="12" cy="4.800" r="3"/><circle cx="16.800" cy="8.300" r="3"/><circle cx="15" cy="13.800" r="3"/><circle cx="9" cy="13.800" r="3"/><circle cx="7.200" cy="8.300" r="3"/>';
const FLAKE =
  'M12 2v20M3.300 7l17.400 10M3.300 17L20.700 7M12 5.500l-2-2M12 5.500l2-2M12 18.500l-2 2M12 18.500l2 2M6.300 8.700l-2.700.7M6.300 8.700l.7-2.700M17.700 15.300l2.700-.7M17.700 15.300l-.7 2.700M6.300 15.300l-2.700-.7M6.300 15.300l.7 2.700M17.700 8.700l2.700.7M17.700 8.700l-.7-2.700';

const ICONS: Record<string, string> = {
  sword:
    `<path fill="${S}" d="M21.500 2.500h-2.800L8.200 13.200l2.600 2.600L21.500 5.300z"/>` +
    hi('M19.800 4.200L10 14') +
    `<path fill="${G}" d="M5.200 11.600l7.200 7.200-1.500 1.500-7.200-7.200z"/>` +
    `<path fill="${W}" d="M6.600 15.900l1.500 1.500-3.200 3.200-1.500-1.500z"/>` +
    `<circle fill="${G}" cx="3.700" cy="20.300" r="1.500"/>`,
  greatsword:
    `<path fill="${S}" d="M12 1l2.600 3.200v11.300H9.400V4.200z"/>` +
    shade('M12 1l2.600 3.200v11.300H12z') +
    `<path fill="${G}" d="M5.500 15.300h13v2.200h-13z"/>` +
    `<path fill="${W}" d="M10.900 17.500h2.200v3.700h-2.200z"/>` +
    `<circle fill="${G}" cx="12" cy="21.800" r="1.500"/>`,
  dagger:
    `<path fill="${S}" d="M19.500 4.500l-1.300 4.800-6.200 6.200-2.500-2.500 6.200-6.200z"/>` +
    hi('M17.800 6.200l-6.500 6.500') +
    `<path fill="${G}" d="M8 11.600l4.400 4.400-1.400 1.400L6.600 13z"/>` +
    `<path fill="${W}" d="M8 15l1.200 1.200-3.800 3.800-1.200-1.200z"/>`,
  axe:
    `<path fill="${W}" d="M4 21.800l-1.600-1.600L15.200 7.400l1.600 1.600z"/>` +
    `<path fill="${S}" d="M12.500 5.500C15 2.400 19.600 2 21.600 4.500c1 3.500-.6 7-4.100 9l-1.700-3.700z"/>` +
    shade('M21.600 4.500c1 3.500-.6 7-4.100 9l-.8-1.800c2.600-1.700 4-4.300 3.400-7.200z') +
    hi('M14.500 5c1.600-1.500 3.800-1.900 5.500-1'),
  mace:
    `<path fill="${W}" d="M3.600 21.800l-1.300-1.300L12.800 10l1.300 1.300z"/>` +
    `<path fill="${S}" d="M16.500 1l1.200 3h-2.400zM23 7.500l-3 1.200V6.300zM16.500 14l-1.200-3h2.400zM10 7.500l3-1.200v2.400zM21.100 2.900l-.9 3.100-2.200-2.200zM21.100 12.100l-3.100-.9 2.200-2.200zM11.900 2.900l3.100.9-2.200 2.200z"/>` +
    `<circle fill="${SD}" cx="16.500" cy="7.500" r="4.200"/>` +
    `<circle cx="15.200" cy="6.200" r="1.300" fill="#fff" fill-opacity=".45" stroke="none"/>`,
  staff:
    `<path fill="${W}" d="M4.600 22L3 20.400 14.800 8.600l1.600 1.600z"/>` +
    `<path fill="${G}" d="M13.600 8.200c-1.800-2.400-.300-6.200 3.700-6.400 3.400-.1 5.300 3 4.200 6-.600-2.300-2.200-3.800-4.200-3.600-1.900.2-3 1.900-2.300 4.400z"/>` +
    `<circle fill="${V}" cx="17.600" cy="6.600" r="2.400"/>` +
    `<circle cx="16.900" cy="5.900" r=".8" fill="#fff" fill-opacity=".7" stroke="none"/>`,
  shield:
    `<path fill="${SD}" d="M12 1.800l8.200 2.600v6.800c0 5-3.500 9-8.200 11-4.700-2-8.200-6-8.200-11V4.400z"/>` +
    `<path fill="${R}" d="M12 4.200l5.800 1.900v5.100c0 3.800-2.400 6.900-5.800 8.600-3.400-1.700-5.800-4.800-5.800-8.600V6.100z"/>` +
    shade('M12 4.200l5.800 1.900v5.100c0 3.800-2.400 6.900-5.800 8.600z') +
    `<path fill="${G}" d="M11.200 4.300h1.600v15.400h-1.600zM6.300 9.600h11.400v1.600H6.300z"/>`,
  armor:
    `<path fill="${S}" d="M7 2.800l3 1.600h4l3-1.600 4.200 3.200-2.600 3.600V20c-2 1.400-4.200 2-6.600 2s-4.600-.6-6.600-2V9.600L2.800 6z"/>` +
    shade('M12 4.400h2l3-1.600 4.200 3.200-2.600 3.600V20c-2 1.400-4.200 2-6.600 2z') +
    `<path fill="none" d="M8.300 13h7.400M8.800 16.500h6.400M12 4.600V11"/>` +
    `<path fill="${G}" d="M10.500 4.400h3L12 7.200z"/>`,
  helm:
    `<path fill="${R}" d="M12 3c.5-1.800 2.600-2.600 5-2.200-1.600 1-2.200 2.200-2 3.800z"/>` +
    `<path fill="${S}" d="M12 2.800c5 0 8 3.600 8 8.600V21h-5.200v-6.500H9.200V21H4v-9.600c0-5 3-8.600 8-8.600z"/>` +
    shade('M12 2.800c5 0 8 3.600 8 8.600V21h-5.200v-6.500H12z') +
    `<path fill="${INK}" d="M6.800 10.200h10.400v2.200H6.800z"/>` +
    `<path fill="${G}" d="M11.200 2.900h1.600v8h-1.600z"/>`,
  ring:
    `<path fill="${G}" fill-rule="evenodd" d="M12 7.600a7 7 0 100 14 7 7 0 000-14zm0 3a4 4 0 110 8 4 4 0 010-8z"/>` +
    `<path fill="${R}" d="M12 1.800l3.200 3.200-3.200 3.600L8.800 5z"/>` +
    hi('M10.200 5l1.800-1.800', 0.8),
  amulet:
    `<path fill="none" stroke="${INK}" stroke-width="2.600" d="M4.800 2c0 6 3 9.500 7.200 11 4.200-1.500 7.200-5 7.200-11"/>` +
    `<path fill="none" stroke="${G}" stroke-width="1.200" stroke-dasharray="1.400 1" d="M4.800 2c0 6 3 9.500 7.200 11 4.200-1.500 7.200-5 7.200-11"/>` +
    `<path fill="${G}" d="M12 10.800l4.800 5.400-4.800 6.200-4.800-6.200z"/>` +
    `<path fill="${BL}" d="M12 13.600l2.400 2.700-2.400 3.200-2.400-3.200z"/>` +
    hi('M10.800 16l1.200-1.300', 0.8),
  potion: flask(R),
  potionBlue: flask(BL),
  apple:
    `<path fill="${W}" d="M11.400 7.600c0-2.200.6-3.800 2.200-5.200l1.200.9c-1.300 1.200-1.700 2.500-1.700 4.300z"/>` +
    `<path fill="${GR}" d="M13.600 4.600c1.500-2.100 3.600-2.500 5.700-1.600-1.100 2.200-3.200 2.900-5.700 1.600z"/>` +
    `<path fill="${R}" d="M12 7.200c2.100-1.900 6.100-1.600 7.600 1.500 1.600 3.500-.5 9-3.600 11.400-1.500 1-2.800.3-4 .3s-2.500.7-4-.3C4.900 17.700 2.800 12.200 4.400 8.700 5.900 5.600 9.900 5.300 12 7.200z"/>` +
    shade('M12 7.200c2.100-1.900 6.100-1.600 7.600 1.500 1.600 3.500-.5 9-3.600 11.400-1.500 1-2.800.3-4 .3z', 0.2) +
    `<ellipse cx="8.300" cy="11" rx="1.300" ry="2.200" fill="#fff" fill-opacity=".45" stroke="none" transform="rotate(20 8.300 11)"/>`,
  food:
    `<path fill="${B}" d="M9.300 14.300l1.900 1.900-3.900 3.900c.5 1.200-.2 2.300-1.400 2.300-.9 0-1.500-.7-1.500-1.500-1 0-1.600-.7-1.600-1.500 0-1.200 1.100-1.900 2.300-1.400z"/>` +
    `<path fill="#b9683a" d="M14 2.800c4.200 0 7.200 3 7.200 6.700 0 4-3.600 6.700-7.700 6.200-1.500-.1-2.600.4-3.600 1.400L7.800 15c1-1 1.500-2.100 1.400-3.600C8.800 7 10.300 2.800 14 2.800z"/>` +
    shade('M21.200 9.500c0 4-3.600 6.700-7.700 6.200-1.500-.1-2.600.4-3.600 1.400l-.9-.9c5 .2 10-2.200 12.200-6.700z', 0.3) +
    hi('M12.500 5.500c.8-.9 1.800-1.300 3-1.200', 0.6),
  scroll:
    `<path fill="#e7d7a9" d="M6 5h12v14H6z"/>` +
    `<path fill="#c9b47e" d="M4 2.800h16c.9 0 1.600 1 1.600 2.200s-.7 2.200-1.600 2.200H4c-.9 0-1.600-1-1.600-2.200S3.100 2.800 4 2.800zM4 16.800h16c.9 0 1.600 1 1.600 2.200s-.7 2.200-1.600 2.200H4c-.9 0-1.600-1-1.600-2.200s.7-2.200 1.600-2.200z"/>` +
    `<path fill="none" stroke="#5a3a20" stroke-width=".9" d="M8.500 9.800h7M8.500 12h7M8.500 14.200h4.500"/>`,
  tome:
    `<path fill="#5c2d86" d="M5 2.800h12.600c.9 0 1.400.6 1.400 1.400V21H6.600c-.9 0-1.600-.7-1.600-1.600z"/>` +
    `<path fill="#e7d7a9" d="M6.600 18h12.400v3H6.600c-.9 0-1.600-.7-1.600-1.500S5.700 18 6.600 18z"/>` +
    `<path fill="${G}" d="M12 6l1.300 2.600 2.900.4-2.100 2 .5 2.900-2.600-1.400-2.600 1.400.5-2.900-2.100-2 2.900-.4z"/>` +
    shade('M5 2.800h2V18H6.600c-.9 0-1.600.7-1.600 1.400z', 0.35),
  key:
    `<g transform="rotate(45 12 12)">` +
    merged(
      '<path fill-rule="evenodd" d="M6 7.300a4.700 4.700 0 110 9.400 4.700 4.700 0 010-9.400zm0 2.800a1.900 1.900 0 100 3.800 1.900 1.900 0 000-3.800z"/><path d="M10 11h12.500v2H10z"/><path d="M17 13h2v3.200h-2zM20.500 13h2v2.400h-2z"/>',
      G,
    ) +
    `</g>`,
  gem:
    `<path fill="${BL}" d="M7 3h10l5 6-10 12.500L2 9z"/>` +
    `<path fill="#fff" fill-opacity=".38" stroke="none" d="M7 3l2.500 6H2zM14.500 9h-5L12 3z"/>` +
    shade('M14.500 9H22L12 21.500z', 0.3) +
    `<path fill="none" stroke-width=".6" d="M2 9h20M7 3l2.500 6L12 21.500 14.500 9 17 3M9.500 9L12 3l2.500 6"/>`,
  bone: `<g transform="rotate(-40 12 12)">${merged(BONE_SHAPES, B)}</g>`,
  skull:
    `<path fill="${B}" d="M12 2.300c5.100 0 8.700 3.400 8.700 8 0 2.700-1.200 4.800-3.100 6.100v3.300c0 .9-.7 1.600-1.600 1.600H8c-.9 0-1.600-.7-1.600-1.600v-3.300c-1.900-1.300-3.100-3.400-3.100-6.100 0-4.600 3.600-8 8.700-8z"/>` +
    shade('M12 2.300c5.100 0 8.700 3.400 8.700 8 0 2.700-1.200 4.800-3.100 6.100v3.300c0 .9-.7 1.600-1.600 1.600h-4z', 0.16) +
    `<path fill="${INK}" d="M6.400 10.600a2.400 2.400 0 104.800 0 2.400 2.400 0 00-4.800 0zM12.800 10.600a2.400 2.400 0 104.800 0 2.400 2.400 0 00-4.800 0zM12 13.400l1.300 2.600h-2.600z"/>` +
    `<path fill="none" d="M9.600 18.200v3M12 18.200v3M14.400 18.200v3"/>`,
  crown:
    `<path fill="${G}" d="M2.800 7.600l4.700 4.200L12 4.500l4.500 7.300 4.700-4.200-1.600 10.600H4.400z"/>` +
    shade('M12 4.500l4.500 7.300 4.700-4.200-1.600 10.600H12z', 0.2) +
    `<path fill="${GD}" d="M4.400 18.200h15.200v2.600H4.400z"/>` +
    `<circle fill="${R}" cx="12" cy="14.600" r="1.600"/><circle fill="${BL}" cx="7.400" cy="15.200" r="1"/><circle fill="${BL}" cx="16.600" cy="15.200" r="1"/>`,
  feather:
    `<path fill="#ebe7f3" d="M20.800 2.400c-7.300 0-12.800 4.100-13.800 12.200L3.400 20.800 5 21.900l3.100-5.600c8.700-.5 12.200-6.100 12.700-13.900z"/>` +
    shade('M20.800 2.400c-.5 7.800-4 13.400-12.700 13.900L18 5z', 0.22) +
    `<path fill="none" stroke-width=".7" d="M18 5L8 16.500M12 8.500l-.5 3.500M15 6.500l-.3 3M11 13.500l3.500-.5"/>`,
  flower:
    `<path fill="none" stroke="${INK}" stroke-width="3" d="M12 13v9M12 19.500c-2.200 0-3.800-1-4.400-2.800"/>` +
    `<path fill="none" stroke="${GR}" stroke-width="1.500" d="M12 13v9M12 19.500c-2.200 0-3.800-1-4.400-2.800"/>` +
    merged(PETALS, '#e86aa8') +
    `<circle fill="${G}" cx="12" cy="9.400" r="2.400"/>`,
  ore:
    `<path fill="#6c6c7c" d="M3.600 14l3.200-7.200L13 3.600l6.200 4.200 2.200 7.200-4.200 5.400H7.600z"/>` +
    shade('M13 3.600l6.200 4.200 2.200 7.200-4.200 5.400-2.400-8.200z', 0.32) +
    hi('M7.400 8.200L13 5.200', 0.4) +
    `<path fill="#ffb347" d="M8 11.200l2.200-1.200 1.200 2.200-2.200 1.200zM13.600 14.200l2.200-.6.6 2.200-2.200.6zM10.600 16.400l1.700-.5.5 1.700-1.700.5z"/>`,
  coin:
    `<circle fill="${G}" cx="12" cy="12" r="9.200"/>` +
    `<circle fill="none" stroke="${GD}" stroke-width="1.200" cx="12" cy="12" r="6.800"/>` +
    `<path fill="${GD}" stroke="none" d="M12 7.600l1.300 2.800 3 .4-2.200 2.100.6 3-2.700-1.500-2.700 1.500.6-3-2.200-2.100 3-.4z"/>` +
    hi('M6 9.500c1-2.300 3-3.800 5.500-4', 0.7),
  fire:
    `<path fill="#ff7a1c" d="M12 1.800c1 3.600 5.700 6.200 5.700 11.800 0 4.200-2.500 8.200-5.700 8.200s-5.700-4-5.700-8.200c0-2.600 1.200-4.200 2.600-5.700.2 2.100 1 3.100 2 3.600-.5-3 -.400-6.700 1.100-9.700z"/>` +
    `<path fill="#ffe36e" stroke="none" d="M12 12c.8 1.600 2.600 2.600 2.600 5.200 0 2-1.200 3.600-2.600 3.600s-2.600-1.600-2.600-3.600c0-2.100 1.600-3.300 2.600-5.200z"/>`,
  frost:
    `<path fill="none" stroke="${INK}" stroke-width="3.400" d="${FLAKE}"/>` +
    `<path fill="none" stroke="#a6e4ff" stroke-width="1.600" d="${FLAKE}"/>` +
    `<circle fill="#fff" cx="12" cy="12" r="1.600" stroke="none"/>`,
  lightning: `<path fill="#ffe84a" d="M14.200 1.400L4.400 13.600h6.400L8.800 22.600 19.600 9.400h-6.400z"/>` + hi('M13 4L7 12', 0.7),
  heal:
    `<path fill="#5fe07a" d="M9.400 2.800h5.200v6.600h6.600v5.200h-6.600v6.600H9.400v-6.600H2.800V9.400h6.600z"/>` +
    shade('M14.600 9.400h6.600v5.200h-6.600v6.600H12V9.400z', 0.2) +
    hi('M10.600 4v6.500H4', 0.6),
  shadow:
    `<path fill="#6b3cba" d="M15 2.400A9.600 9.600 0 1021.600 15 7.600 7.600 0 0115 2.400z"/>` +
    hi('M6.500 9.500c.8-2 2.300-3.500 4.200-4.300', 0.4) +
    `<circle fill="#d6a8ff" cx="18" cy="6.400" r="1.300"/><circle fill="#d6a8ff" cx="20.800" cy="10" r=".7"/>`,
  holy:
    `<path fill="#ffe9a0" d="M12 1l2 6.200 5.800-3-3 5.800 6.200 2-6.200 2 3 5.800-5.800-3-2 6.200-2-6.200-5.800 3 3-5.800L1 12l6.200-2-3-5.800 5.800 3z"/>` +
    `<circle fill="#fff" cx="12" cy="12" r="3.200" stroke="${GD}" stroke-width=".8"/>`,
};

const FALLBACK =
  `<path fill="${W}" d="M8.400 4c1.100-1.600 6.100-1.600 7.200 0l-1 3.200H9.400z"/>` +
  `<path fill="#9d7c4c" d="M8.200 6.800h7.600l-1 2.400c3.600 2 5.200 5.600 4.700 8.600-.5 2.900-2.600 4.200-7.500 4.200s-7-1.300-7.500-4.200c-.5-3 1.100-6.600 4.700-8.600z"/>` +
  shade('M15.800 6.800l-1 2.400c3.600 2 5.200 5.600 4.700 8.600-.5 2.900-2.600 4.200-7.500 4.200z', 0.22) +
  `<path fill="none" stroke="${G}" stroke-width="1.100" d="M9 9.200h6"/>`;

/** Loose aliases so slightly different ids from the data still get a fitting glyph. */
const ALIAS: Record<string, string> = {
  blade: 'sword', longsword: 'sword', hammer: 'mace', club: 'mace', wand: 'staff', bow: 'dagger', knife: 'dagger',
  chest: 'armor', robe: 'armor', cloak: 'armor', helmet: 'helm', hat: 'helm', necklace: 'amulet', trinket: 'amulet', charm: 'amulet',
  potionRed: 'potion', health: 'potion', mana: 'potionBlue', potionMana: 'potionBlue', elixir: 'potionBlue',
  bread: 'food', meat: 'food', cheese: 'food', book: 'tome', spellbook: 'tome', letter: 'scroll', note: 'scroll', map: 'scroll',
  crystal: 'gem', jewel: 'gem', shard: 'gem', herb: 'flower', gold: 'coin', coins: 'coin', ice: 'frost', shock: 'lightning',
  light: 'holy', dark: 'shadow', physical: 'sword', flame: 'fire', bolt: 'lightning', restore: 'heal',
};

const cache = new Map<string, string>();

/** SVG markup for an icon id. Unknown ids get a generic pouch. */
export function icon(id: string | undefined | null): string {
  const key = id ?? '';
  let svg = cache.get(key);
  if (svg) return svg;
  const body = ICONS[key] ?? ICONS[ALIAS[key] ?? ''] ?? FALLBACK;
  svg = `<svg class="en-ico" viewBox="0 0 24 24" aria-hidden="true"><g stroke="${INK}" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
  cache.set(key, svg);
  return svg;
}

export function hasIcon(id: string): boolean {
  return id in ICONS || id in ALIAS;
}

// ── interface glyphs (not item icons) ──

/** Ornamental rule: line — diamond — line with little curls. */
export function ruleSvg(cls = 'en-rule'): string {
  return (
    `<svg class="${cls}" viewBox="0 0 400 20" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
    `<g fill="none" stroke="currentColor" stroke-width="1.400" stroke-linecap="round">` +
    `<path d="M6 10h150M244 10h150"/>` +
    `<path d="M156 10c8 0 10-6 16-6s6 6 0 6M244 10c-8 0-10-6-16-6s-6 6 0 6"/>` +
    `<path d="M156 10c8 0 10 6 16 6M244 10c-8 0-10 6-16 6"/>` +
    `</g>` +
    `<path fill="currentColor" d="M200 2l8 8-8 8-8-8z"/>` +
    `<path fill="currentColor" d="M182 10l4-4 4 4-4 4zM210 10l4-4 4 4-4 4zM2 10l4-3 4 3-4 3zM390 10l4-3 4 3-4 3z"/>` +
    `</svg>`
  );
}

/** Corner flourish for big panels (drawn for the top-left; CSS mirrors it). */
export function cornerSvg(): string {
  return (
    `<svg viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round">` +
    `<path d="M3 37V12C3 7 7 3 12 3h25"/>` +
    `<path d="M8 30V15c0-4 3-7 7-7h15"/>` +
    `<path d="M8 15c5 0 8 3 8 8s-6 5-6 1 4-3 4-1"/>` +
    `</g><path fill="currentColor" d="M3 3l4 4-4 4-4-4zM37 0l3 3-3 3-3-3zM3 34l3 3-3 3-3-3z" transform="translate(2 2) scale(.9)"/></svg>`
  );
}

export const GLYPH = {
  quest:
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.500l8.500 10.500L12 22.500 3.500 12z" fill="#ffd24a" stroke="#0a0608" stroke-width="1.400" stroke-linejoin="round"/>` +
    `<path d="M11 6h2l-.4 8h-1.200zM11 15.800h2v2h-2z" fill="#3a2000"/></svg>`,
  shrine:
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.500 5 5.500 5 10.500 0 3.500-2.200 7-5 7s-5-3.500-5-7c0-2.200 1-3.600 2.200-4.900.2 1.800.9 2.700 1.800 3.100-.5-2.600-.3-6 1-8.700z" fill="#7fe8ff" stroke="#0a0608" stroke-width="1.300" stroke-linejoin="round"/>` +
    `<path d="M6 21.500h12" stroke="#0a0608" stroke-width="3" stroke-linecap="round"/><path d="M6 21.500h12" stroke="#cfd6e2" stroke-width="1.400" stroke-linecap="round"/></svg>`,
  arrow:
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.500l7.500 19-7.500-4.500-7.500 4.500z" fill="#fff3c8" stroke="#0a0608" stroke-width="1.600" stroke-linejoin="round"/></svg>`,
  reticle:
    `<svg viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="#0a0608" stroke-width="3.600" stroke-linejoin="round"><path d="M24 3l7 7M24 3l-7 7M24 45l7-7M24 45l-7-7M3 24l7 7M3 24l7-7M45 24l-7 7M45 24l-7-7"/></g>` +
    `<g fill="none" stroke="#ffe9a8" stroke-width="1.800" stroke-linejoin="round"><path d="M24 3l7 7M24 3l-7 7M24 45l7-7M24 45l-7-7M3 24l7 7M3 24l7-7M45 24l-7 7M45 24l-7-7"/></g></svg>`,
  star:
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l2.600 6.600 7 .500-5.400 4.500 1.800 6.900-6-3.900-6 3.900 1.800-6.900-5.400-4.500 7-.5z" fill="#e2ba5e" stroke="#0a0608" stroke-width="1.200" stroke-linejoin="round"/></svg>`,
} as const;
