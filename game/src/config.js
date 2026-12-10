// Every tuning number and name in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// The map is an 80x34 ASCII grid (16x18 px cells) with a 54 px HUD bar top and bottom:
// the top bar names the seed, the region and the quest and carries the true clue; the bottom
// bar names the gear, the health and the last message.
export const FIELD = { width: 1280, height: 720, topBar: 54, bottomBar: 54, cols: 80, rows: 34, cellW: 16, cellH: 18 };

// Region layout: 3x3, numbered 1..9 in reading order.
export const REGIONS = [
  { name: 'Gate of Pines', dark: false },
  { name: 'Whisper Gallery', dark: false },
  { name: 'Scree Field', dark: false },
  { name: 'Dark Hollow', dark: true },
  { name: 'Bell Shrine', dark: false },
  { name: 'Wolf Den', dark: false },
  { name: 'Flooded Stair', dark: false },
  { name: 'Cursed Cairn', dark: false },
  { name: 'Hollow Throne', dark: false },
];

// The three quests; the seed picks exactly one. Each names its target region, the gear that
// opens it, and the act that finishes the run.
export const QUESTS = {
  relic: {
    key: 'relic',
    title: 'Recover the Sunken Relic',
    targetRegion: 8, // 0-based: region 9
    gear: 'lantern',
    act: 'carry the relic back to the Gate of Pines',
    trueClue: 'the relic sleeps in the Hollow Throne, region 9. The Cairn whisper lies.',
    falseClue: 'a whisper says the relic drowned in the Flooded Stair, region 7.',
  },
  curse: {
    key: 'curse',
    title: 'Break the Curse-Stone',
    targetRegion: 7, // region 8
    gear: 'hammer',
    act: 'break the stone with the Iron Hammer',
    trueClue: 'the curse-stone stands in the Cursed Cairn, region 8. The Gallery whisper lies.',
    falseClue: 'a whisper says the curse hides in the Wolf Den, region 6.',
  },
  beast: {
    key: 'beast',
    title: 'Drive Out the Hollow Beast',
    targetRegion: 8, // region 9
    gear: 'charm',
    act: 'drive the beast out with the Wolfbone Charm',
    trueClue: 'the beast nests in the Hollow Throne, region 9. The Stair whisper lies.',
    falseClue: 'a whisper says the beast dens in the Dark Hollow, region 4.',
  },
};

// Gear: where it is found, what it opens, and what it does besides.
export const GEAR = {
  lantern: { name: 'Ember Lantern', region: 2, glyph: 'L', note: 'lights the dark vault and the Hollow' },
  hammer: { name: 'Iron Hammer', region: 3, glyph: 'H', note: 'breaks the curse-stone; +1 damage' },
  charm: { name: 'Wolfbone Charm', region: 5, glyph: 'C', note: 'the beast flees from it; wolves keep their distance' },
};

export const PLAYER = { hp: 10, rations: 3, attack: 2, rationHeal: 4 };

// Monsters. The wolf is the ordinary encounter: the game's first-place measure lives here.
export const MONSTERS = {
  wolf: { glyph: 'w', name: 'Cave Wolf', hp: 3, dmg: 1, color: '#c9a227' },
  warden: { glyph: 'W', name: 'Stone Warden', hp: 5, dmg: 2, color: '#e5534b' },
  beast: { glyph: 'B', name: 'Hollow Beast', hp: 99, dmg: 3, color: '#ff5e7a' },
};

// Glyphs on the map.
export const TILE = {
  wall: '#',
  floor: '.',
  door: 'D',
  vaultDoor: 'V',
  chest: '+',
  clueStone: '!',
  relic: '*',
  curseStone: 'O',
  whisper: '~',
  water: ',',
  rockfall: 'X',
  player: '@',
};

export const PALETTE = {
  backdrop: '#14100c',
  floor: '#2a241c',
  floorAlt: '#241f17',
  wall: '#6b5d43',
  door: '#8fb8d8',
  vaultDoor: '#ffd75e',
  chest: '#7ee0a3',
  clue: '#ffd75e',
  relic: '#ffd75e',
  curse: '#c77dff',
  whisper: '#8b93a3',
  water: '#3d6b8e',
  rockfall: '#8a6d3b',
  player: '#ffd75e',
  wolf: '#c9a227',
  warden: '#e5534b',
  beast: '#ff5e7a',
  panel: '#1d1812',
  panelEdge: '#6b5d43',
  text: '#eef1f5',
  muted: '#a8a08e',
  gold: '#ffd75e',
  red: '#e5534b',
  green: '#7ee0a3',
};

export const FONT = '"DejaVu Sans Mono", "Courier New", monospace';
export const BEST_KEY = 'mountain-calls.best';
