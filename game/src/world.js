// The game's rules and state, with no drawing and no browser in it: the seeded mountain, the
// adventurer, the monsters, the one quest, the gear that gates danger, the pass that changes
// behind you, and the run's end. step() advances one keyboard turn and returns what happened as
// bit flags, so the caller can react without the world knowing about screens or sound.
import { FIELD, GEAR, MONSTERS, PLAYER, QUESTS, TILE } from './config.js';
import { applyRegionChange, bfsPath, generateRegion, neighbours } from './gen.js';
import { createRandom, rollInt } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;
export const EVENT_GEAR = 16;
export const EVENT_CLUE = 32;

const QUEST_KEYS = ['relic', 'curse', 'beast'];

function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

export function createWorld(random, seed) {
  const questKey = QUEST_KEYS[((seed % 3) + 3) % 3];
  const quest = QUESTS[questKey];
  const regions = [];
  for (let index = 0; index < 9; index += 1) regions.push(generateRegion(random, seed, index, questKey));

  const state = {
    seed,
    questKey,
    quest,
    regions,
    current: 0,
    player: { x: 40, y: 30, hp: PLAYER.hp, rations: PLAYER.rations, gear: [], score: 0 },
    turns: 0,
    kills: 0,
    phase: 'title', // title | play | over
    outcome: null,
    encounter: null, // the monster barring the way, while a choice is open
    message: 'Press Space to begin the climb.',
    log: [],
    banner: null, // { text, turns }
    clueRevealed: false,
    returnLeg: false,
    relicCarried: false,
    visitedCount: 0,
  };
  regions[0].visited = true;
  state.visitedCount = 1;

  function region() {
    return regions[state.current];
  }

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= FIELD.cols || y >= FIELD.rows) return TILE.wall;
    return region().grid[y][x];
  }

  function monsterAt(x, y) {
    return region().monsters.find((m) => m.x === x && m.y === y) ?? null;
  }

  function itemAt(x, y) {
    return region().items.find((it) => it.x === x && it.y === y) ?? null;
  }

  function hasGear(key) {
    return state.player.gear.includes(key);
  }

  function say(text) {
    state.message = text;
    state.log.unshift(text);
    if (state.log.length > 3) state.log.length = 3;
  }

  function walkable(x, y) {
    const t = tileAt(x, y);
    if (t === TILE.wall || t === TILE.rockfall || t === TILE.curseStone) return false;
    if (t === TILE.vaultDoor && !hasGear('lantern')) return false;
    return true;
  }

  function endRun(won, reason) {
    state.phase = 'over';
    state.outcome = {
      won,
      reason,
      turns: state.turns,
      kills: state.kills,
      score: state.player.score,
      gear: state.player.gear.map((g) => GEAR[g].name),
      regionsVisited: state.visitedCount,
      seed: state.seed,
      quest: quest.title,
    };
  }

  function checkDeath(byName) {
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      endRun(false, `Slain by ${byName} in region ${state.current + 1} — ${region().name}.`);
      return true;
    }
    return false;
  }

  /** The mountain answers a step: after the player's action, each monster moves once. */
  function monstersAct() {
    if (state.phase !== 'play' || state.encounter) return;
    for (const m of region().monsters) {
      if (m.calm > 0) {
        m.calm -= 1;
        continue;
      }
      const d = manhattan(m.x, m.y, state.player.x, state.player.y);
      if (d === 1) continue; // adjacent: the encounter, not a free hit, decides what happens
      let dx = 0;
      let dy = 0;
      if (d <= 6) {
        dx = Math.sign(state.player.x - m.x);
        dy = Math.sign(state.player.y - m.y);
      } else {
        dx = rollInt(random, 3) - 1;
        dy = dx === 0 ? rollInt(random, 3) - 1 : 0;
      }
      const tryStep = (sx, sy) => {
        const nx = m.x + sx;
        const ny = m.y + sy;
        if (!walkable(nx, ny) || monsterAt(nx, ny)) return false;
        if (nx === state.player.x && ny === state.player.y) return false;
        m.x = nx;
        m.y = ny;
        return true;
      };
      if (dx !== 0 && !tryStep(dx, 0) && dy !== 0) tryStep(0, dy);
      else if (dy !== 0) tryStep(0, dy);
    }
    // Anything that ended up next to the adventurer bars the way: the choice opens.
    // A monster just dealt with this turn (calm > 0) does not bar the way again at once.
    const near = region().monsters.find((m) => m.kind !== 'beast' && m.calm === 0 && manhattan(m.x, m.y, state.player.x, state.player.y) === 1);
    if (near) {
      state.encounter = near;
      say(`A ${MONSTERS[near.kind].name} bars the way.`);
    }
  }

  function enterRegion(to, fromDir) {
    const target = regions[to];
    const opposite = { north: 'south', south: 'north', west: 'east', east: 'west' }[fromDir];
    const door = target.doors[opposite];
    state.current = to;
    state.player.x = door.x + (opposite === 'west' ? 1 : opposite === 'east' ? -1 : 0);
    state.player.y = door.y + (opposite === 'north' ? 1 : opposite === 'south' ? -1 : 0);
    if (!target.visited) {
      target.visited = true;
      state.visitedCount += 1;
    } else if (state.returnLeg || state.visitedCount >= 3) {
      // Backtracking: the pass has changed behind the adventurer.
      const changeRandom = createRandom(seed * 1000 + to * 10 + target.changeCount + 1);
      applyRegionChange(changeRandom, target);
      state.banner = { text: 'THE PASS HAS CHANGED — rockfall seals the old way, a new cut opens.', turns: 4 };
      state.returnLeg = true;
      say(`Region ${to + 1}, ${target.name}. The pass has changed behind you.`);
    } else {
      say(`Region ${to + 1}, ${target.name}.`);
    }
    if (questKey === 'relic' && state.relicCarried && to === 0) {
      state.player.score += 50;
      endRun(true, 'The Sunken Relic is home at the Gate of Pines. The mountain lets you go.');
    }
  }

  function collect(item) {
    const p = state.player;
    if (item.kind === 'chest') {
      p.gear.push(item.gear);
      p.score += 25;
      region().grid[item.y][item.x] = TILE.floor;
      region().items = region().items.filter((it) => it !== item);
      say(`Found the ${GEAR[item.gear].name} — ${GEAR[item.gear].note}.`);
      return EVENT_GEAR;
    }
    if (item.kind === 'clue') {
      state.clueRevealed = true;
      region().grid[item.y][item.x] = TILE.floor;
      region().items = region().items.filter((it) => it !== item);
      say(`TRUE CLUE — ${quest.trueClue}`);
      return EVENT_CLUE;
    }
    if (item.kind === 'whisper') {
      say(`A whisper: ${item.text}`);
      return 0;
    }
    if (item.kind === 'relic') {
      state.relicCarried = true;
      state.returnLeg = true;
      p.score += 25;
      region().grid[item.y][item.x] = TILE.floor;
      region().items = region().items.filter((it) => it !== item);
      say('The Sunken Relic is yours. Carry it back to the Gate of Pines — the pass will have changed.');
      return EVENT_GEAR;
    }
    return 0;
  }

  function resolveFight() {
    const m = state.encounter;
    const dmg = PLAYER.attack + (hasGear('hammer') ? 1 : 0);
    m.hp -= dmg;
    state.turns += 1;
    if (m.hp <= 0) {
      region().monsters = region().monsters.filter((x) => x !== m);
      state.kills += 1;
      state.player.score += 10;
      state.encounter = null;
      say(`The ${MONSTERS[m.kind].name} falls.`);
      return EVENT_KILL;
    }
    state.player.hp -= MONSTERS[m.kind].dmg;
    say(`You strike for ${dmg}. The ${MONSTERS[m.kind].name} answers for ${MONSTERS[m.kind].dmg}.`);
    state.encounter = null;
    if (checkDeath(MONSTERS[m.kind].name)) return EVENT_HIT | EVENT_OVER;
    monstersAct();
    return EVENT_HIT;
  }

  function resolveLure() {
    const m = state.encounter;
    if (state.player.rations <= 0) {
      say('No rations left to lure with.');
      return 0;
    }
    state.player.rations -= 1;
    state.turns += 1;
    // The monster wanders off to a far floor tile and loses interest for a while.
    for (let tries = 0; tries < 60; tries += 1) {
      const x = 2 + rollInt(random, FIELD.cols - 4);
      const y = 2 + rollInt(random, FIELD.rows - 4);
      if (tileAt(x, y) === TILE.floor && !monsterAt(x, y) && manhattan(x, y, state.player.x, state.player.y) >= 5) {
        m.x = x;
        m.y = y;
        break;
      }
    }
    m.calm = 10;
    state.encounter = null;
    say(`You toss a ration. The ${MONSTERS[m.kind].name} pads off after it.`);
    monstersAct();
    return 0;
  }

  function resolveSneak() {
    const m = state.encounter;
    state.turns += 1;
    if (random() < 0.6) {
      m.calm = 3;
      state.encounter = null;
      say(`You slip past the ${MONSTERS[m.kind].name}. It never sees you.`);
      monstersAct();
      return 0;
    }
    state.player.hp -= MONSTERS[m.kind].dmg;
    m.alerted = true;
    m.calm = 2; // it struck and is satisfied for a moment: the way is open again
    state.encounter = null;
    say(`The ${MONSTERS[m.kind].name} catches you sneaking — ${MONSTERS[m.kind].dmg} damage.`);
    if (checkDeath(MONSTERS[m.kind].name)) return EVENT_HIT | EVENT_OVER;
    monstersAct();
    return EVENT_HIT;
  }

  /**
   * One keyboard turn. Actions: {type:'move',dx,dy} | 'fight' | 'lure' | 'sneak' | 'eat' |
   * 'break' | 'wait' | 'confirm'. Returns EVENT_* flags. Blocked moves cost no turn.
   */
  function step(action) {
    if (state.phase === 'over') return 0;
    if (state.phase === 'title') {
      if (action.type === 'confirm') {
        state.phase = 'play';
        say('The climb begins. Find the clue-stone in region 2.');
      }
      return 0;
    }
    if (state.banner && state.banner.turns > 0) state.banner.turns -= 1;
    if (state.encounter) {
      if (action.type === 'fight') return resolveFight();
      if (action.type === 'lure') return resolveLure();
      if (action.type === 'sneak') return resolveSneak();
      return 0; // a choice is open: only F, L or S answers it
    }

    const p = state.player;
    if (action.type === 'eat') {
      if (p.rations <= 0) {
        say('No rations left.');
        return 0;
      }
      if (p.hp >= PLAYER.hp) {
        say('Already at full health.');
        return 0;
      }
      p.rations -= 1;
      p.hp = Math.min(PLAYER.hp, p.hp + PLAYER.rationHeal);
      state.turns += 1;
      say(`You eat. Health ${p.hp}.`);
      monstersAct();
      return 0;
    }
    if (action.type === 'break') {
      const stone = region().items.find((it) => it.kind === 'curse' && manhattan(it.x, it.y, p.x, p.y) === 1);
      if (!stone) {
        say('Nothing here to break.');
        return 0;
      }
      if (!hasGear('hammer')) {
        say('The curse-stone will not break bare-handed. The Iron Hammer could do it.');
        return 0;
      }
      state.turns += 1;
      state.player.score += 50;
      endRun(true, 'The curse-stone breaks. The Cairn is quiet, and the pass lets you go.');
      return EVENT_WIN;
    }
    if (action.type === 'wait') {
      state.turns += 1;
      monstersAct();
      return 0;
    }
    if (action.type !== 'move') return 0;

    const nx = p.x + action.dx;
    const ny = p.y + action.dy;
    const t = tileAt(nx, ny);
    if (t === TILE.wall || t === TILE.rockfall || t === TILE.curseStone) {
      say(t === TILE.curseStone ? 'The curse-stone stands cold and unbroken.' : 'Stone. No way through.');
      return 0;
    }
    if (t === TILE.vaultDoor && !hasGear('lantern')) {
      say('It is dark inside the vault. The Ember Lantern would light it.');
      return 0;
    }
    const monster = monsterAt(nx, ny);
    if (monster) {
      if (monster.kind === 'beast') {
        state.turns += 1;
        if (hasGear('charm')) {
          state.player.score += 50;
          endRun(true, 'The Hollow Beast smells the Wolfbone Charm and flees the mountain. The pass is yours.');
          return EVENT_WIN;
        }
        p.hp -= MONSTERS.beast.dmg;
        say(`The Hollow Beast turns — ${MONSTERS.beast.dmg} damage. It will not be driven out without the Wolfbone Charm.`);
        if (checkDeath('the Hollow Beast')) return EVENT_HIT | EVENT_OVER;
        return EVENT_HIT;
      }
      // An ordinary encounter: the monster bars the way and the choice opens.
      state.encounter = monster;
      say(`A ${MONSTERS[monster.kind].name} bars the way.`);
      return 0;
    }
    if (t === TILE.door) {
      const dir = Object.entries(region().doors).find(([, d]) => d.x === nx && d.y === ny)[0];
      state.turns += 1;
      enterRegion(region().doors[dir].to, dir);
      if (state.phase === 'over') return EVENT_WIN;
      monstersAct();
      return 0;
    }
    // Step onto the tile; collect what is there.
    p.x = nx;
    p.y = ny;
    state.turns += 1;
    let events = 0;
    const item = itemAt(nx, ny);
    if (item) events |= collect(item);
    if (state.phase === 'over') return events | EVENT_WIN;
    monstersAct();
    return events;
  }

  function reset(newSeed) {
    const fresh = createWorld(createRandom(newSeed), newSeed);
    Object.assign(state, fresh.state);
  }

  return {
    state,
    region,
    tileAt,
    monsterAt,
    itemAt,
    hasGear,
    walkable,
    step,
    reset,
    start: () => step({ type: 'confirm' }),
  };
}

/** Shortest walkable route between two tiles of a region (for the screenshot autopilot). */
export function findPath(region, from, to, passVault) {
  return bfsPath(region.grid, from, to, passVault);
}

export { neighbours };
