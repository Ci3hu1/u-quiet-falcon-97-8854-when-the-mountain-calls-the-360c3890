// Boot and the one loop: this is a turn-based game, so there is no animation frame loop —
// every queued keypress is one turn, the world advances, and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the mountain. ?shot=start|play|back|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed), seed);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function paint() {
    renderer.draw(world.state, screen, best);
  }

  function handleAction(action) {
    if (action.type === 'restart') {
      if (world.state.phase === 'over') {
        world.reset(Math.floor(Math.random() * 4294967296));
        screen = SCREEN_TITLE;
        announce('A new mountain. Press Space to begin the climb.');
        paint();
      }
      return;
    }
    if (action.type === 'pause') {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      paint();
      return;
    }
    if (screen === SCREEN_PAUSED) return;
    // S is sneak while a choice is open, down otherwise.
    if (world.state.encounter && action.type === 'move' && action.dx === 0 && action.dy === 1) {
      action = { type: 'sneak' };
    }
    if (screen === SCREEN_TITLE && action.type === 'confirm') {
      world.start();
      screen = SCREEN_PLAY;
      announce('The climb begins.');
      paint();
      return;
    }
    if (screen === SCREEN_OVER && action.type === 'confirm') {
      world.reset(Math.floor(Math.random() * 4294967296));
      screen = SCREEN_TITLE;
      announce('A new mountain. Press Space to begin the climb.');
      paint();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    world.step(action);
    if (world.state.phase === 'over') {
      screen = SCREEN_OVER;
      if (world.state.outcome.score > best) {
        best = world.state.outcome.score;
        saveBest(best);
      }
      announce(world.state.outcome.won ? `Victory. ${world.state.outcome.reason}` : `Slain. ${world.state.outcome.reason}`);
    } else {
      announce(world.state.message);
    }
    paint();
  }

  // The loop only drains the action queue; the world moves one turn per keypress.
  function frame() {
    requestAnimationFrame(frame);
    for (const action of input.takeActions()) handleAction(action);
  }

  announce('When the Mountain Calls. Press Space to begin the climb.');
  paint();
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
