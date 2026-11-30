// Keyboard and pointer input. Held keys give a steering direction; one-shot presses (gather,
// attack, craft, eat, pause) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. The mouse aims the hatchet swing.

export const ACTION_GATHER = 1;
export const ACTION_ATTACK = 2;
export const ACTION_PAUSE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_CRAFT_FIRE = 16;
export const ACTION_CRAFT_TORCH = 32;
export const ACTION_CRAFT_ROAST = 64;
export const ACTION_EAT = 128;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);

export function createInput(canvas) {
  const held = { up: false, down: false, left: false, right: false, gather: false };
  let actions = 0;
  let mouse = null;

  function keyDown(event) {
    if (UP.has(event.code)) held.up = true;
    else if (DOWN.has(event.code)) held.down = true;
    else if (LEFT.has(event.code)) held.left = true;
    else if (RIGHT.has(event.code)) held.right = true;
    else if (event.code === 'KeyE') { held.gather = true; if (!event.repeat) actions |= ACTION_GATHER; }
    else if (event.code === 'Space') { if (!event.repeat) actions |= ACTION_ATTACK; }
    else if (event.code === 'Digit1') { if (!event.repeat) actions |= ACTION_CRAFT_FIRE; }
    else if (event.code === 'Digit2') { if (!event.repeat) actions |= ACTION_CRAFT_TORCH; }
    else if (event.code === 'Digit3') { if (!event.repeat) actions |= ACTION_CRAFT_ROAST; }
    else if (event.code === 'KeyQ') { if (!event.repeat) actions |= ACTION_EAT; }
    else if (event.code === 'Enter') { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (event.code === 'KeyP' || event.code === 'Escape') { if (!event.repeat) actions |= ACTION_PAUSE; }
    else return;
    event.preventDefault();
  }
  function keyUp(event) {
    if (UP.has(event.code)) held.up = false;
    else if (DOWN.has(event.code)) held.down = false;
    else if (LEFT.has(event.code)) held.left = false;
    else if (RIGHT.has(event.code)) held.right = false;
    else if (event.code === 'KeyE') held.gather = false;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    held.up = held.down = held.left = held.right = held.gather = false;
    mouse = null;
  });
  canvas.addEventListener('pointerdown', (event) => {
    mouse = { x: event.clientX, y: event.clientY };
    actions |= ACTION_ATTACK;
  });
  canvas.addEventListener('pointermove', (event) => {
    mouse = { x: event.clientX, y: event.clientY };
  });

  return {
    /** Steering as {x, y}, each -1, 0 or 1, normalised by the caller. */
    steer() {
      return { x: (held.right ? 1 : 0) - (held.left ? 1 : 0), y: (held.down ? 1 : 0) - (held.up ? 1 : 0) };
    },
    /** Whether E is held down (chopping and mining are hold-to-work). */
    gatherHeld() {
      return held.gather;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Last pointer position in client pixels, or null. */
    aim() {
      return mouse;
    },
  };
}
