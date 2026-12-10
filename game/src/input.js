// Keyboard input for a turn-based game: every keypress is one queued action, taken once by the
// loop, so a press between two frames is never lost and never counted twice. Movement keys
// repeat while held (each repeat is another turn); choice keys do not.
//
// One key does two jobs: S walks down, and S also answers "sneak" while an encounter is open.
// The world ignores moves while a choice is open, so main.js translates a down-move into a
// sneak answer only in that context — the two meanings never collide.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';

const MOVES = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export function createInput(target) {
  const queue = [];

  window.addEventListener('keydown', (event) => {
    const move = MOVES[event.code];
    if (move) {
      queue.push({ type: 'move', dx: move[0], dy: move[1] });
    } else if (event.code === 'KeyF') {
      if (!event.repeat) queue.push({ type: 'fight' });
    } else if (event.code === 'KeyL') {
      if (!event.repeat) queue.push({ type: 'lure' });
    } else if (event.code === 'KeyE') {
      if (!event.repeat) queue.push({ type: 'eat' });
    } else if (event.code === 'KeyB') {
      if (!event.repeat) queue.push({ type: 'break' });
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) queue.push({ type: 'pause' });
    } else if (event.code === 'Space' || event.code === 'Enter') {
      if (!event.repeat) queue.push({ type: 'confirm' });
    } else if (event.code === 'KeyR') {
      if (!event.repeat) queue.push({ type: 'restart' });
    } else {
      return;
    }
    event.preventDefault();
  });
  // A tap on the canvas confirms (start, restart).
  target.addEventListener('pointerdown', () => {
    queue.push({ type: 'confirm' });
  });

  return {
    /** The queued actions since the last call, in order. */
    takeActions() {
      return queue.splice(0, queue.length);
    },
  };
}
