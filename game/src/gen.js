// The seeded mountain: nine connected regions, their doors, their contents, and the change
// the pass suffers when the adventurer walks back through it. Pure functions over a seeded
// random() — the same seed builds the same mountain, every time.
import { FIELD, GEAR, MONSTERS, QUESTS, REGIONS, TILE } from './config.js';
import { rollInt } from './random.js';

const COLS = FIELD.cols;
const ROWS = FIELD.rows;

/** The four neighbours of a region in the 3x3 layout, 0-based index. */
export function neighbours(index) {
  const r = Math.floor(index / 3);
  const c = index % 3;
  const out = {};
  if (r > 0) out.north = index - 3;
  if (r < 2) out.south = index + 3;
  if (c > 0) out.west = index - 1;
  if (c < 2) out.east = index + 1;
  return out;
}

function blankGrid() {
  const grid = [];
  for (let y = 0; y < ROWS; y += 1) {
    const row = new Array(COLS).fill(TILE.floor);
    grid.push(row);
  }
  return grid;
}

function isBorder(x, y) {
  return x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
}

/** Breadth-first walkable path between two tiles; null when none. Walls, rockfall and the
 *  closed vault door block; doors, floor, water and specials are open. */
export function bfsPath(grid, from, to, passVault) {
  const key = (x, y) => y * COLS + x;
  const prev = new Map();
  const queue = [from];
  prev.set(key(from[0], from[1]), null);
  const open = (x, y) => {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
    const t = grid[y][x];
    if (t === TILE.wall || t === TILE.rockfall) return false;
    if (t === TILE.vaultDoor && !passVault) return false;
    return true;
  };
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    if (x === to[0] && y === to[1]) {
      const path = [];
      let cur = [x, y];
      while (cur) {
        path.unshift(cur);
        cur = prev.get(key(cur[0], cur[1]));
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!open(nx, ny) || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  return null;
}

/** Carve an L-shaped floor corridor between two tiles (used to guarantee the pass connects).
 *  The vault door is never carved: the lantern must stay the only way into the vault. */
function carve(grid, from, to) {
  let [x, y] = from;
  while (x !== to[0]) {
    if (!isBorder(x, y) && grid[y][x] !== TILE.vaultDoor) grid[y][x] = TILE.floor;
    x += Math.sign(to[0] - x);
  }
  while (y !== to[1]) {
    if (!isBorder(x, y) && grid[y][x] !== TILE.vaultDoor) grid[y][x] = TILE.floor;
    y += Math.sign(to[1] - y);
  }
}

/** Every point the region must connect: its doors, its specials and its entry tile. */
function mustConnect(region) {
  const points = Object.values(region.doors).map((d) => [d.x, d.y]);
  for (const item of region.items) points.push([item.x, item.y]);
  return points;
}

/** Make sure every must-connect point is reachable from the first door (or from the start tile
 *  in region 1), carving corridors where the seeded pillars sealed the way. */
function ensureConnected(region) {
  const start = region.index === 0 ? [40, 30] : Object.values(region.doors)[0];
  const startPt = [start.x ?? start[0], start.y ?? start[1]];
  for (const pt of mustConnect(region)) {
    if (!bfsPath(region.grid, startPt, pt, true)) carve(region.grid, startPt, pt);
  }
}

function freeFloor(grid, random, avoid) {
  for (let tries = 0; tries < 400; tries += 1) {
    const x = 2 + rollInt(random, COLS - 4);
    const y = 2 + rollInt(random, ROWS - 4);
    if (grid[y][x] !== TILE.floor) continue;
    if (avoid.some(([ax, ay]) => Math.abs(ax - x) < 3 && Math.abs(ay - y) < 3)) continue;
    return [x, y];
  }
  return [40, 18];
}

/**
 * Generate one region. `quest` is the quest key; `random` is the seeded generator, consumed in
 * a fixed order so the same seed always builds the same region.
 */
export function generateRegion(random, seed, index, quest) {
  const grid = blankGrid();
  const region = {
    index,
    name: REGIONS[index].name,
    dark: REGIONS[index].dark,
    grid,
    doors: {},
    monsters: [],
    items: [],
    visited: false,
    changed: false,
    changeCount: 0,
  };

  // Border walls with a door gap on every shared edge.
  for (let x = 0; x < COLS; x += 1) {
    grid[0][x] = TILE.wall;
    grid[ROWS - 1][x] = TILE.wall;
  }
  for (let y = 0; y < ROWS; y += 1) {
    grid[y][0] = TILE.wall;
    grid[y][COLS - 1] = TILE.wall;
  }
  const nb = neighbours(index);
  const doorAt = {};
  if (nb.north !== undefined) doorAt.north = [36 + rollInt(random, 9), 0];
  if (nb.south !== undefined) doorAt.south = [36 + rollInt(random, 9), ROWS - 1];
  if (nb.west !== undefined) doorAt.west = [0, 14 + rollInt(random, 9)];
  if (nb.east !== undefined) doorAt.east = [COLS - 1, 14 + rollInt(random, 9)];
  for (const [dir, [x, y]] of Object.entries(doorAt)) {
    grid[y][x] = TILE.door;
    region.doors[dir] = { x, y, to: nb[dir] };
  }

  // Seeded pillars: rock teeth that break up the room but never seal it (ensureConnected fixes
  // the rest). Region 4, the Dark Hollow, is denser; region 7, the Flooded Stair, has water.
  const pillars = index === 3 ? 18 : 12;
  for (let i = 0; i < pillars; i += 1) {
    const x = 3 + rollInt(random, COLS - 6);
    const y = 3 + rollInt(random, ROWS - 6);
    const wide = random() < 0.4;
    grid[y][x] = TILE.wall;
    if (wide && x + 1 < COLS - 1) grid[y][x + 1] = TILE.wall;
  }
  if (index === 6) {
    for (let i = 0; i < 5; i += 1) {
      const x = 4 + rollInt(random, COLS - 8);
      const y = 4 + rollInt(random, ROWS - 8);
      for (let dy = 0; dy < 2; dy += 1) for (let dx = 0; dx < 3; dx += 1) grid[y + dy][x + dx] = TILE.water;
    }
  }

  // The quest's own furniture, and the gear chests.
  const avoid = [[40, 30]];
  if (index === 1) {
    const [x, y] = freeFloor(grid, random, avoid);
    region.items.push({ kind: 'clue', x, y });
    grid[y][x] = TILE.clueStone;
  }
  const gearAt = { 2: 'lantern', 3: 'hammer', 5: 'charm' };
  if (gearAt[index] !== undefined) {
    const [x, y] = freeFloor(grid, random, avoid);
    region.items.push({ kind: 'chest', gear: gearAt[index], x, y });
    grid[y][x] = TILE.chest;
  }
  if (index === 7 && quest === 'curse') {
    const [x, y] = freeFloor(grid, random, avoid);
    region.items.push({ kind: 'curse', x, y });
    grid[y][x] = TILE.curseStone;
  }
  if (index === 8) {
    // The dark vault in the north-east corner, holding the relic. Its door is the vault door.
    const vx0 = 62;
    const vy0 = 3;
    const vx1 = 74;
    const vy1 = 9;
    for (let x = vx0; x <= vx1; x += 1) {
      grid[vy0][x] = TILE.wall;
      grid[vy1][x] = TILE.wall;
    }
    for (let y = vy0; y <= vy1; y += 1) {
      grid[y][vx0] = TILE.wall;
      grid[y][vx1] = TILE.wall;
    }
    grid[vy1][68] = TILE.vaultDoor;
    grid[vy0 + 3][68] = TILE.relic;
    region.items.push({ kind: 'relic', x: 68, y: vy0 + 3 });
    region.vault = { x0: vx0, y0: vy0, x1: vx1, y1: vy1, door: [68, vy1] };
  }
  // False whispers: grey text tiles that point the wrong way.
  const whisperRegions = { 4: 0, 6: 1, 7: 2 };
  if (whisperRegions[index] !== undefined) {
    const [x, y] = freeFloor(grid, random, avoid);
    region.items.push({ kind: 'whisper', x, y, text: QUESTS[quest].falseClue });
    grid[y][x] = TILE.whisper;
  }

  // Monsters: wolves in every region but the first; a warden in the deep regions; the beast in
  // region 9 when the quest is to drive it out, a warden there otherwise.
  const wolves = index === 0 ? 0 : index < 4 ? 2 : 3;
  for (let i = 0; i < wolves; i += 1) {
    const [x, y] = freeFloor(grid, random, avoid);
    region.monsters.push({ id: `w${index}-${i}`, kind: 'wolf', x, y, hp: MONSTERS.wolf.hp, calm: 0, alerted: false });
  }
  if (index >= 4 && index !== 8) {
    const [x, y] = freeFloor(grid, random, avoid);
    region.monsters.push({ id: `W${index}`, kind: 'warden', x, y, hp: MONSTERS.warden.hp, calm: 0, alerted: false });
  }
  if (index === 8) {
    if (quest === 'beast') {
      region.monsters.push({ id: 'beast', kind: 'beast', x: 68, y: 13, hp: MONSTERS.beast.hp, calm: 0, alerted: false });
    } else {
      const [x, y] = freeFloor(grid, random, avoid);
      region.monsters.push({ id: 'W8', kind: 'warden', x, y, hp: MONSTERS.warden.hp, calm: 0, alerted: false });
    }
  }

  ensureConnected(region);
  return region;
}

/**
 * The pass changes behind the adventurer: when a visited region is entered again on the return
 * leg, rockfall seals the old way, new wolves move in, and a cut opens through the pillars.
 * Deterministic per (seed, region, changeCount) because it draws from the same seeded random.
 */
export function applyRegionChange(random, region) {
  region.changed = true;
  region.changeCount += 1;
  const avoid = [];
  for (const d of Object.values(region.doors)) avoid.push([d.x, d.y]);
  for (const item of region.items) avoid.push([item.x, item.y]);
  // Rockfall: eight new walls on floor that is not on a door-to-door path.
  const doors = Object.values(region.doors).map((d) => [d.x, d.y]);
  let placed = 0;
  for (let tries = 0; tries < 120 && placed < 8; tries += 1) {
    const x = 2 + rollInt(random, COLS - 4);
    const y = 2 + rollInt(random, ROWS - 4);
    if (region.grid[y][x] !== TILE.floor) continue;
    if (avoid.some(([ax, ay]) => ax === x && ay === y)) continue;
    // Keep every door reachable from every other door.
    region.grid[y][x] = TILE.rockfall;
    let ok = true;
    for (let a = 0; a < doors.length && ok; a += 1) {
      for (let b = a + 1; b < doors.length && ok; b += 1) {
        if (!bfsPath(region.grid, doors[a], doors[b], true)) ok = false;
      }
    }
    if (ok) placed += 1;
    else region.grid[y][x] = TILE.floor;
  }
  // A new cut: clear a horizontal corridor through the pillars.
  const cutY = 4 + rollInt(random, ROWS - 8);
  for (let x = 2; x < COLS - 2; x += 1) {
    if (region.grid[cutY][x] === TILE.wall) region.grid[cutY][x] = TILE.floor;
  }
  // Two new wolves move into the changed pass.
  for (let i = 0; i < 2; i += 1) {
    const [x, y] = freeFloor(region.grid, random, avoid);
    region.monsters.push({ id: `w${region.index}-c${region.changeCount}-${i}`, kind: 'wolf', x, y, hp: MONSTERS.wolf.hp, calm: 0, alerted: false });
  }
  return region;
}
