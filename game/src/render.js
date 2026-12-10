// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. The map
// is drawn as ASCII glyphs on a grid; the HUD names the seed, the region, the quest, the clue
// and the gear, so every thing the brief requires reads on screen at a glance.
import { FIELD, FONT, GEAR, MONSTERS, PALETTE, TILE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const MAP_X = 0;
const MAP_Y = FIELD.topBar;

function glyphColor(tile, state) {
  switch (tile) {
    case TILE.wall: return PALETTE.wall;
    case TILE.floor: return PALETTE.floor;
    case TILE.door: return PALETTE.door;
    case TILE.vaultDoor: return PALETTE.vaultDoor;
    case TILE.chest: return PALETTE.chest;
    case TILE.clueStone: return PALETTE.clue;
    case TILE.relic: return PALETTE.relic;
    case TILE.curseStone: return PALETTE.curse;
    case TILE.whisper: return PALETTE.whisper;
    case TILE.water: return PALETTE.water;
    case TILE.rockfall: return PALETTE.rockfall;
    default: return PALETTE.text;
  }
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align ?? 'left';
    context.fillText(value, x, y);
  }

  function drawMap(state) {
    const region = state.regions[state.current];
    const px = state.player.x;
    const py = state.player.y;
    const dark = region.dark && !state.player.gear.includes('lantern');
    context.textBaseline = 'middle';
    for (let y = 0; y < FIELD.rows; y += 1) {
      for (let x = 0; x < FIELD.cols; x += 1) {
        const tile = region.grid[y][x];
        const cx = MAP_X + x * FIELD.cellW;
        const cy = MAP_Y + y * FIELD.cellH;
        // Checkerboard floor, so the map reads as ground, not a void.
        context.fillStyle = (x + y) % 2 === 0 ? PALETTE.floor : PALETTE.floorAlt;
        context.fillRect(cx, cy, FIELD.cellW, FIELD.cellH);
        const dist = Math.abs(x - px) + Math.abs(y - py);
        if (dark && dist > 4) {
          context.fillStyle = PALETTE.backdrop;
          context.fillRect(cx, cy, FIELD.cellW, FIELD.cellH);
          continue;
        }
        if (tile === TILE.floor || tile === TILE.water) {
          if (tile === TILE.water) text(',', cx + FIELD.cellW / 2, cy + FIELD.cellH / 2 + 1, 16, PALETTE.water, 'center');
          continue;
        }
        text(tile, cx + FIELD.cellW / 2, cy + FIELD.cellH / 2 + 1, 16, glyphColor(tile, state), 'center', tile !== TILE.wall);
      }
    }
    // Monsters, then the adventurer on top.
    for (const m of region.monsters) {
      const cx = MAP_X + m.x * FIELD.cellW;
      const cy = MAP_Y + m.y * FIELD.cellH;
      if (dark && Math.abs(m.x - px) + Math.abs(m.y - py) > 4) continue;
      text(MONSTERS[m.kind].glyph, cx + FIELD.cellW / 2, cy + FIELD.cellH / 2 + 1, 16, MONSTERS[m.kind].color, 'center', true);
    }
    context.fillStyle = PALETTE.player;
    context.fillRect(MAP_X + px * FIELD.cellW + 2, MAP_Y + py * FIELD.cellH + 2, FIELD.cellW - 4, FIELD.cellH - 4);
    text(TILE.player, MAP_X + px * FIELD.cellW + FIELD.cellW / 2, MAP_Y + py * FIELD.cellH + FIELD.cellH / 2 + 1, 16, '#14100c', 'center', true);
  }

  function drawMiniMap(state) {
    const x0 = FIELD.width - 118;
    const y0 = 30;
    const s = 12;
    for (let i = 0; i < 9; i += 1) {
      const cx = x0 + (i % 3) * (s + 2);
      const cy = y0 + Math.floor(i / 3) * (s + 2);
      const visited = state.regions[i].visited;
      context.fillStyle = i === state.current ? PALETTE.gold : visited ? PALETTE.panelEdge : '#2a241c';
      context.fillRect(cx, cy, s, s);
      text(String(i + 1), cx + s / 2, cy + s / 2 + 1, 9, i === state.current ? '#14100c' : PALETTE.muted, 'center', i === state.current);
    }
  }

  function drawHud(state) {
    const region = state.regions[state.current];
    const p = state.player;
    context.textBaseline = 'alphabetic';
    text(`SEED ${state.seed}  ·  REGION ${state.current + 1}/9 — ${region.name}`, 16, 22, 16, PALETTE.text, 'left', true);
    text(`HP ${p.hp}  ·  RATIONS ${p.rations}  ·  TURNS ${state.turns}  ·  SCORE ${p.score}`, FIELD.width - 140, 22, 15, PALETTE.muted, 'right');
    const questLine = `QUEST: ${state.quest.title} — ${state.quest.act}`;
    text(questLine, 16, 44, 15, PALETTE.gold, 'left');
    drawMiniMap(state);
    // Bottom bar: the clue, then the gear and the last message.
    const clue = state.clueRevealed
      ? `TRUE CLUE: ${state.quest.trueClue}`
      : 'CLUE: find the clue-stone ! in region 2 — the mountain speaks true only once.';
    text(clue, 16, FIELD.height - 34, 14, state.clueRevealed ? PALETTE.gold : PALETTE.muted, 'left');
    const gearNames = p.gear.length === 0 ? 'none yet' : p.gear.map((g) => GEAR[g].name).join(', ');
    text(`GEAR: ${gearNames}`, 16, FIELD.height - 12, 14, PALETTE.green, 'left');
    text(state.message, FIELD.width - 16, FIELD.height - 12, 14, PALETTE.text, 'right');
    if (state.banner && state.banner.turns > 0) {
      context.fillStyle = PALETTE.gold;
      context.fillRect(0, FIELD.topBar, FIELD.width, 22);
      text(state.banner.text, FIELD.width / 2, FIELD.topBar + 15, 14, '#14100c', 'center', true);
    }
  }

  function drawPanel(title, lines, prompt, titleColor) {
    const width = 680;
    const height = 120 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, width - 2, height - 2);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 56, 30, titleColor ?? PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 96 + i * 30, 16, PALETTE.muted, 'center');
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 24, 16, PALETTE.gold, 'center');
  }

  function drawEncounter(state) {
    const m = state.encounter;
    if (!m) return;
    const def = MONSTERS[m.kind];
    const dmg = 2 + (state.player.gear.includes('hammer') ? 1 : 0);
    drawPanel(`A ${def.name.toUpperCase()} BARS THE WAY!`, [
      `${def.glyph}  Health ${m.hp}  ·  Its strike: ${def.dmg} damage`,
      `[F] Fight — your blade, ${dmg} damage; it answers with ${def.dmg}`,
      `[L] Lure — spend 1 ration, it pads off after the food`,
      `[S] Sneak — 60% it never sees you; caught, it strikes`,
      `Your HP ${state.player.hp}  ·  Rations ${state.player.rations}`,
    ], 'Choose: F, L or S', PALETTE.red);
  }

  const MOUNTAIN = [
    '          /\\          ',
    '         /  \\    /\\   ',
    '        /    \\  /  \\  ',
    '       /  /\\  \\/    \\ ',
    '      /  /  \\  /\\    \\',
    '     /__/    \\/  \\____\\',
  ];

  function drawTitle(state) {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.textBaseline = 'alphabetic';
    for (let i = 0; i < MOUNTAIN.length; i += 1) {
      text(MOUNTAIN[i], FIELD.width / 2, 120 + i * 30, 26, PALETTE.wall, 'center', true);
    }
    text('WHEN THE MOUNTAIN CALLS', FIELD.width / 2, 340, 44, PALETTE.gold, 'center', true);
    text('An ASCII roguelike in nine regions — one @, one quest, one keyboard turn at a time.', FIELD.width / 2, 378, 17, PALETTE.text, 'center');
    text(`SEED ${state.seed}  ·  QUEST: ${state.quest.title}`, FIELD.width / 2, 420, 18, PALETTE.gold, 'center', true);
    text('Move with arrows or WASD. Bump a monster and choose: fight, lure, or sneak.', FIELD.width / 2, 458, 16, PALETTE.muted, 'center');
    text('E eats a ration. B breaks the curse-stone. The pass changes behind you.', FIELD.width / 2, 484, 16, PALETTE.muted, 'center');
    text('ASCII art: original  ·  No third-party assets  ·  Built for make.fun', FIELD.width / 2, 540, 14, PALETTE.muted, 'center');
    text('Press Space to begin the climb', FIELD.width / 2, 600, 20, PALETTE.gold, 'center', true);
  }

  function drawOver(state) {
    const o = state.outcome;
    const lines = [
      o.reason,
      '',
      `Turns ${o.turns}  ·  Foes slain ${o.kills}  ·  Score ${o.score}`,
      `Gear: ${o.gear.length === 0 ? 'none' : o.gear.join(', ')}  ·  Regions crossed ${o.regionsVisited}/9`,
      `Quest: ${o.quest}  ·  Seed ${o.seed}`,
      '',
      'ASCII art: original  ·  No third-party assets  ·  Built for make.fun',
    ];
    drawPanel(o.won ? 'THE RUN ENDS — THE MOUNTAIN LETS YOU GO' : 'THE RUN ENDS — SLAIN', lines, 'Press R for a new mountain, Space to climb again', o.won ? PALETTE.gold : PALETTE.red);
  }

  /** Paint one frame: the map and HUD, then a panel for the screen the game is on. */
  function draw(state, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawTitle(state);
      return;
    }
    drawMap(state);
    drawHud(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The mountain waits.'], 'Press P to climb on', PALETTE.text);
    } else if (screen === SCREEN_OVER) {
      drawOver(state);
    } else if (state.encounter) {
      drawEncounter(state);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
