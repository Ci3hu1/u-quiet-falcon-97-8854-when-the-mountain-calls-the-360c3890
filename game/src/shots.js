// The screenshot scenes behind ?shot=start|play|back|end. Each one plays the real rules
// forward from a fresh world, steered by an autopilot that walks the seeded mountain with
// breadth-first paths and answers every encounter by fighting, so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { findPath, neighbours } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Fight until the open encounter is answered (a wolf takes two hits, a warden three). */
function fightUntilClear(world) {
  let guard = 12;
  while (world.state.encounter && guard > 0) {
    guard -= 1;
    world.step({ type: 'fight' });
  }
}

/** Walk the player to a tile of the current region. Returns 'arrived', 'moved-region'
//  (the step crossed a door), or false. Encounters on the way are fought through. */
function walkToTile(world, x, y, budget) {
  const startRegion = world.state.current;
  let guard = budget ?? 500;
  while (guard > 0) {
    guard -= 1;
    if (world.state.phase === 'over') return false;
    if (world.state.encounter) {
      fightUntilClear(world);
      continue;
    }
    if (world.state.current !== startRegion) return 'moved-region';
    const p = world.state.player;
    if (p.x === x && p.y === y) return 'arrived';
    const path = findPath(world.region(), [p.x, p.y], [x, y], false);
    if (!path || path.length < 2) return false;
    const [nx, ny] = path[1];
    world.step({ type: 'move', dx: nx - p.x, dy: ny - p.y });
  }
  return false;
}

/** The route of regions from `from` to `to` across the 3x3 pass, as a list to enter. */
function regionRoute(from, to) {
  const prev = new Map();
  const queue = [from];
  prev.set(from, null);
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur === to) break;
    for (const nb of Object.values(neighbours(cur))) {
      if (!prev.has(nb)) {
        prev.set(nb, cur);
        queue.push(nb);
      }
    }
  }
  if (!prev.has(to)) return null;
  const route = [];
  let cur = to;
  while (cur !== from) {
    route.unshift(cur);
    cur = prev.get(cur);
  }
  return route;
}

/** Walk the adventurer into `target` region, door by door. */
function goToRegion(world, target, budget) {
  let guard = budget ?? 1500;
  while (world.state.current !== target && guard > 0) {
    guard -= 1;
    if (world.state.phase === 'over') return false;
    if (world.state.encounter) {
      fightUntilClear(world);
      continue;
    }
    const route = regionRoute(world.state.current, target);
    if (!route || route.length === 0) return false;
    const next = route[0];
    const entry = Object.entries(world.region().doors).find(([, d]) => d.to === next);
    if (!entry) return false;
    const [, door] = entry;
    if (!walkToTile(world, door.x, door.y, 400)) return false;
  }
  return world.state.current === target;
}

/** The nearest reachable monster of the current region (the beast only when asked). */
function nearestMonster(world, includeBeast) {
  const p = world.state.player;
  let best = null;
  let bestDist = Infinity;
  for (const m of world.region().monsters) {
    if (m.kind === 'beast' && !includeBeast) continue;
    const path = findPath(world.region(), [p.x, p.y], [m.x, m.y], false);
    if (path && path.length - 1 < bestDist) {
      bestDist = path.length - 1;
      best = m;
    }
  }
  return best;
}

/** Walk up to a monster and stop the moment it bars the way (the choice stays open). */
function walkToEncounter(world, budget) {
  let guard = budget ?? 600;
  while (guard > 0) {
    guard -= 1;
    if (world.state.phase === 'over') return false;
    if (world.state.encounter) return true;
    const m = nearestMonster(world, false);
    if (!m) return false;
    const p = world.state.player;
    const path = findPath(world.region(), [p.x, p.y], [m.x, m.y], false);
    if (!path || path.length < 2) return false;
    const [nx, ny] = path[1];
    world.step({ type: 'move', dx: nx - p.x, dy: ny - p.y });
  }
  return world.state.encounter !== null;
}

/** A reckless run: always walk at the nearest monster and always fight, never eat. */
function recklessRun(world) {
  let guard = 3000;
  while (world.state.phase !== 'over' && guard > 0) {
    guard -= 1;
    if (world.state.encounter) {
      fightUntilClear(world);
      continue;
    }
    const m = nearestMonster(world, true);
    if (m) {
      const p = world.state.player;
      const path = findPath(world.region(), [p.x, p.y], [m.x, m.y], false);
      if (path && path.length >= 2) {
        const [nx, ny] = path[1];
        world.step({ type: 'move', dx: nx - p.x, dy: ny - p.y });
        continue;
      }
    }
    // Nothing reachable here: cross to the next region, east first, then south.
    const doors = world.region().doors;
    const dir = ['east', 'south', 'west', 'north'].find((d) => doors[d] !== undefined);
    if (!dir) break;
    const door = doors[dir];
    if (!walkToTile(world, door.x, door.y, 400)) break;
  }
  return world.state.phase === 'over';
}

/**
 * Set `world` to the named scene (start, play, back or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.start();
    goToRegion(world, 1);
    walkToEncounter(world);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'back') {
    world.start();
    // Clue-stone in region 2, lantern in region 3, then back through region 2: the re-entry
    // is where the pass has changed, and the banner is still up when the frame is taken.
    const clue = world.state.regions[1].items.find((it) => it.kind === 'clue');
    if (clue) {
      goToRegion(world, 1);
      walkToTile(world, clue.x, clue.y);
    }
    const lantern = world.state.regions[2].items.find((it) => it.kind === 'chest' && it.gear === 'lantern');
    if (lantern) {
      goToRegion(world, 2);
      walkToTile(world, lantern.x, lantern.y);
    }
    goToRegion(world, 1);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    world.start();
    recklessRun(world);
    return { screen: world.state.phase === 'over' ? SCREEN_OVER : SCREEN_PLAY, best: world.state.phase === 'over' ? world.state.outcome.score : 0 };
  }
  return { screen: SCREEN_TITLE, best: 0 };
}
