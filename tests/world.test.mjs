// Rules, tested without a browser: seeded generation is reproducible, each seed sets exactly
// one quest, every region stays walkable, gear gates the danger it is meant to gate, the pass
// changes behind you, encounters resolve by the choice you make, and a run ends with a report.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRandom, rollInt } from '../game/src/random.js';
import { FIELD, GEAR, MONSTERS, QUESTS, TILE } from '../game/src/config.js';
import { applyRegionChange, bfsPath, generateRegion } from '../game/src/gen.js';
import { createWorld } from '../game/src/world.js';

function worldWith(seed) {
  return createWorld(createRandom(seed), seed);
}

function gridSummary(region) {
  return region.grid.map((row) => row.join('')).join('\n');
}

function moveTo(world, x, y) {
  // Put the adventurer next to (x, y) and step onto it: a scripted turn, not a teleport.
  const p = world.state.player;
  const dx = Math.sign(x - p.x);
  const dy = Math.sign(y - p.y);
  world.step({ type: 'move', dx, dy });
}

describe('seeds', () => {
  it('the same seed always builds the same mountain', () => {
    const a = worldWith(7);
    const b = worldWith(7);
    assert.equal(a.state.questKey, b.state.questKey);
    for (let i = 0; i < 9; i += 1) {
      assert.equal(gridSummary(a.state.regions[i]), gridSummary(b.state.regions[i]), `region ${i + 1}`);
      assert.deepEqual(a.state.regions[i].monsters, b.state.regions[i].monsters, `region ${i + 1} monsters`);
      assert.deepEqual(a.state.regions[i].items, b.state.regions[i].items, `region ${i + 1} items`);
    }
  });

  it('the same seed and the same turns always play the same run', () => {
    const play = (world) => {
      world.start();
      const moves = [[1, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 0], [0, 1], [1, 0], [0, 1], [-1, 0]];
      for (const [dx, dy] of moves) world.step({ type: 'move', dx, dy });
      const s = world.state;
      return [s.player.x, s.player.y, s.player.hp, s.player.rations, s.turns, s.message, s.log.join('|')];
    };
    assert.deepEqual(play(worldWith(7)), play(worldWith(7)));
  });

  it('every seed sets exactly one quest, and all three quests occur', () => {
    const seen = new Set();
    for (let seed = 0; seed < 30; seed += 1) {
      const w = worldWith(seed);
      assert.ok(['relic', 'curse', 'beast'].includes(w.state.questKey));
      assert.equal(w.state.quest, QUESTS[w.state.questKey]);
      seen.add(w.state.questKey);
    }
    assert.deepEqual([...seen].sort(), ['beast', 'curse', 'relic']);
  });

  it('mulberry32 is deterministic', () => {
    const a = createRandom(42);
    const b = createRandom(42);
    assert.deepEqual(Array.from({ length: 20 }, () => rollInt(a, 100)), Array.from({ length: 20 }, () => rollInt(b, 100)));
  });
});

describe('regions', () => {
  it('every door, chest, clue, relic and curse-stone is reachable from its region entrance', () => {
    for (let seed = 0; seed < 10; seed += 1) {
      const w = worldWith(seed);
      for (let i = 0; i < 9; i += 1) {
        const region = w.state.regions[i];
        const start = i === 0 ? [40, 30] : [region.doors.west?.x ?? region.doors.north?.x ?? 40, region.doors.west?.y ?? region.doors.north?.y ?? 17];
        const targets = [];
        for (const d of Object.values(region.doors)) targets.push([d.x, d.y]);
        for (const it of region.items) targets.push([it.x, it.y]);
        for (const m of region.monsters) targets.push([m.x, m.y]);
        for (const [tx, ty] of targets) {
          const path = bfsPath(region.grid, start, [tx, ty], true);
          assert.ok(path, `seed ${seed} region ${i + 1}: ${tx},${ty} unreachable`);
        }
      }
    }
  });

  it('regions are a 3x3 pass with doors only between neighbours', () => {
    const w = worldWith(3);
    for (let i = 0; i < 9; i += 1) {
      const doors = w.state.regions[i].doors;
      const row = Math.floor(i / 3);
      const col = i % 3;
      assert.equal(doors.east !== undefined, col < 2);
      assert.equal(doors.west !== undefined, col > 0);
      assert.equal(doors.south !== undefined, row < 2);
      assert.equal(doors.north !== undefined, row > 0);
      if (doors.east) assert.equal(doors.east.to, i + 1);
      if (doors.south) assert.equal(doors.south.to, i + 3);
    }
  });
});

describe('gear gates danger', () => {
  it('the vault door holds without the Ember Lantern and opens with it', () => {
    const w = worldWith(3); // 3 % 3 = 0 -> relic quest
    assert.equal(w.state.questKey, 'relic');
    w.start();
    w.state.current = 8;
    const p = w.state.player;
    p.x = 68;
    p.y = 10; // just below the vault door at (68, 9)
    w.step({ type: 'move', dx: 0, dy: -1 });
    assert.equal(p.y, 10, 'blocked without the lantern');
    assert.match(w.state.message, /Lantern/);
    p.gear.push('lantern');
    w.step({ type: 'move', dx: 0, dy: -1 });
    assert.equal(p.y, 9, 'the lantern opens the vault');
  });

  it('the curse-stone breaks only with the Iron Hammer, and breaking it wins', () => {
    const w = worldWith(4); // 4 % 3 = 1 -> curse quest
    assert.equal(w.state.questKey, 'curse');
    w.start();
    w.state.current = 7;
    const stone = w.state.regions[7].items.find((it) => it.kind === 'curse');
    assert.ok(stone, 'the curse-stone is in region 8');
    const p = w.state.player;
    p.x = stone.x;
    p.y = stone.y + 1;
    w.step({ type: 'break' });
    assert.equal(w.state.phase, 'play', 'bare hands do nothing');
    p.gear.push('hammer');
    w.step({ type: 'break' });
    assert.equal(w.state.phase, 'over');
    assert.equal(w.state.outcome.won, true);
  });

  it('the Hollow Beast wounds without the Wolfbone Charm and flees with it', () => {
    const w = worldWith(5); // 5 % 3 = 2 -> beast quest
    assert.equal(w.state.questKey, 'beast');
    w.start();
    w.state.current = 8;
    const beast = w.state.regions[8].monsters.find((m) => m.kind === 'beast');
    assert.ok(beast, 'the beast is in region 9');
    const p = w.state.player;
    p.x = beast.x;
    p.y = beast.y + 1;
    const hp = p.hp;
    w.step({ type: 'move', dx: 0, dy: -1 });
    assert.equal(p.hp, hp - MONSTERS.beast.dmg, 'the beast strikes');
    assert.equal(w.state.phase, 'play');
    p.gear.push('charm');
    w.step({ type: 'move', dx: 0, dy: -1 });
    assert.equal(w.state.phase, 'over');
    assert.equal(w.state.outcome.won, true);
  });
});

describe('the pass changes behind you', () => {
  it('a rockfall keeps every door-to-door path open and adds new monsters', () => {
    const random = createRandom(11);
    const region = generateRegion(random, 11, 4, 'relic');
    const before = region.monsters.length;
    applyRegionChange(random, region);
    assert.ok(region.grid.flat().filter((t) => t === TILE.rockfall).length >= 4, 'rockfall appears');
    const doors = Object.values(region.doors);
    for (let i = 0; i < doors.length; i += 1) {
      for (let j = i + 1; j < doors.length; j += 1) {
        assert.ok(bfsPath(region.grid, [doors[i].x, doors[i].y], [doors[j].x, doors[j].y], false), 'doors stay connected');
      }
    }
    assert.ok(region.monsters.length > before, 'new wolves move in');
  });

  it('re-entering a visited region after three regions changes it and raises the banner', () => {
    const w = worldWith(7);
    w.start();
    w.state.visitedCount = 3;
    w.state.current = 1;
    w.state.regions[1].visited = true;
    const before = gridSummary(w.state.regions[0]);
    const door = w.state.regions[1].doors.west;
    const p = w.state.player;
    p.x = door.x + 1;
    p.y = door.y;
    w.step({ type: 'move', dx: -1, dy: 0 });
    assert.equal(w.state.current, 0, 'back in region 1');
    assert.notEqual(gridSummary(w.state.regions[0]), before, 'region 1 is not the region you left');
    assert.ok(w.state.banner && /CHANGED/.test(w.state.banner.text), 'the banner says so');
  });
});

describe('encounters', () => {
  function wolfEncounter(seed) {
    const w = worldWith(seed);
    w.start();
    // Put a wolf next to the adventurer and bump it: the choice opens.
    w.state.current = 1;
    const wolf = w.state.regions[1].monsters.find((m) => m.kind === 'wolf');
    assert.ok(wolf, 'region 2 has a wolf');
    const p = w.state.player;
    p.x = wolf.x;
    p.y = wolf.y + 1;
    w.step({ type: 'move', dx: 0, dy: -1 });
    assert.ok(w.state.encounter, 'the wolf bars the way');
    return { w, wolf };
  }

  it('a move does nothing while a choice is open', () => {
    const { w } = wolfEncounter(7);
    const p = w.state.player;
    const px = p.x;
    const py = p.y;
    w.step({ type: 'move', dx: 1, dy: 0 });
    assert.equal(p.x, px, 'the adventurer does not slip past');
    assert.equal(p.y, py);
    assert.ok(w.state.encounter, 'the choice is still open');
  });

  it('fighting kills the wolf in two hits and costs one counter-strike', () => {
    const { w, wolf } = wolfEncounter(7);
    const hp = w.state.player.hp;
    w.step({ type: 'fight' });
    assert.equal(wolf.hp, MONSTERS.wolf.hp - 2, 'first hit lands');
    assert.equal(w.state.player.hp, hp - MONSTERS.wolf.dmg, 'the wolf answers');
    w.step({ type: 'fight' });
    assert.equal(w.state.encounter, null, 'the choice is closed');
    assert.equal(w.state.kills, 1);
    assert.ok(!w.state.regions[1].monsters.includes(wolf), 'the wolf is gone');
  });

  it('luring spends a ration and clears the encounter', () => {
    const { w } = wolfEncounter(7);
    const rations = w.state.player.rations;
    w.step({ type: 'lure' });
    assert.equal(w.state.player.rations, rations - 1);
    assert.equal(w.state.encounter, null);
  });

  it('sneaking resolves the encounter one way or the other', () => {
    const { w } = wolfEncounter(7);
    const hp = w.state.player.hp;
    w.step({ type: 'sneak' });
    assert.equal(w.state.encounter, null, 'the choice is closed');
    assert.ok(w.state.player.hp <= hp, 'a caught sneak costs health');
  });

  it('a wolf without rations cannot be lured', () => {
    const { w } = wolfEncounter(7);
    w.state.player.rations = 0;
    w.step({ type: 'lure' });
    assert.ok(w.state.encounter, 'the choice stays open');
  });
});

describe('the run ends with a report', () => {
  it('death at zero health ends the run with the outcome', () => {
    const w = worldWith(7);
    w.start();
    w.state.current = 1;
    const wolf = w.state.regions[1].monsters.find((m) => m.kind === 'wolf');
    const p = w.state.player;
    p.hp = 1;
    p.x = wolf.x;
    p.y = wolf.y + 1;
    w.step({ type: 'move', dx: 0, dy: -1 });
    w.step({ type: 'fight' });
    assert.equal(w.state.phase, 'over');
    assert.equal(w.state.outcome.won, false);
    assert.match(w.state.outcome.reason, /Slain/);
    assert.equal(w.state.outcome.seed, 7);
    assert.equal(w.state.outcome.quest, w.state.quest.title);
  });

  it('carrying the relic home wins the run', () => {
    const w = worldWith(3); // relic quest
    w.start();
    w.state.relicCarried = true;
    w.state.current = 1;
    w.state.regions[1].visited = true;
    const door = w.state.regions[1].doors.west;
    const p = w.state.player;
    p.x = door.x + 1;
    p.y = door.y;
    w.step({ type: 'move', dx: -1, dy: 0 });
    assert.equal(w.state.phase, 'over');
    assert.equal(w.state.outcome.won, true);
    assert.match(w.state.outcome.reason, /Relic is home/);
  });

  it('eating a ration heals and costs a turn', () => {
    const w = worldWith(7);
    w.start();
    const p = w.state.player;
    p.hp = 6;
    const turns = w.state.turns;
    w.step({ type: 'eat' });
    assert.equal(p.hp, 10);
    assert.equal(p.rations, 2);
    assert.equal(w.state.turns, turns + 1);
  });

  it('the gear list names what was found', () => {
    assert.equal(GEAR.lantern.name, 'Ember Lantern');
    assert.equal(GEAR.hammer.name, 'Iron Hammer');
    assert.equal(GEAR.charm.name, 'Wolfbone Charm');
    assert.equal(FIELD.cols, 80);
    assert.equal(FIELD.rows, 34);
  });
});
