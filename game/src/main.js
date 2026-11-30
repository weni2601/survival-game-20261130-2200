// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between four screens: title, play, paused and game over. Sounds answer the
// world's events; the fire's crackle follows the player's distance to the nearest campfire.
//
// ?seed=N fixes the world. ?shot=start|day|night|craft|dawn (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_CRAFT, EVENT_DAWN, EVENT_EAT, EVENT_FAIL, EVENT_GATHER, EVENT_HIT, EVENT_NIGHT,
  EVENT_OVER, EVENT_WOLF_DOWN, createWorld,
} from './world.js';
import { ACTION_ATTACK, ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world);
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
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Gather wood, stone and berries before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const nights = Math.max(0, world.state.day - 1);
    if (nights > best) {
      best = nights;
      saveBest(best);
    }
    announce(`The night takes you. You survived ${nights} ${nights === 1 ? 'night' : 'nights'}. Best ${best}.`);
  }

  function handleActions(actions) {
    // Space and click are the attack on the field, and the start button on the panels.
    if (actions & (ACTION_CONFIRM | ACTION_ATTACK) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function playSounds(events) {
    if (events & EVENT_GATHER) audio.chop();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_HIT) audio.hurt();
    if (events & EVENT_WOLF_DOWN) audio.wolfDown();
    if (events & EVENT_NIGHT) audio.night();
    if (events & EVENT_DAWN) audio.dawn();
    if (events & EVENT_FAIL) audio.fail();
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, gather: false, actions: 0, aim: null }, true);
      return;
    }
    const steer = input.steer();
    const len = Math.hypot(steer.x, steer.y) || 1;
    let aim = null;
    const mouse = input.aim();
    if (mouse !== null && (actions & ACTION_ATTACK)) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = VIEW.width / rect.width;
      const scaleY = VIEW.height / rect.height;
      const wx = (mouse.x - rect.left) * scaleX + world.state.camera.x;
      const wy = (mouse.y - rect.top) * scaleY + world.state.camera.y;
      aim = Math.atan2(wy - world.state.player.y, wx - world.state.player.x);
      audio.swing();
    } else if (actions & ACTION_ATTACK) {
      audio.swing();
    }
    const events = world.step(STEP, { mx: steer.x / len, my: steer.y / len, gather: input.gatherHeld(), actions, aim }, false);
    playSounds(events);
    const fireD = world.nearestFire(world.state.player.x, world.state.player.y);
    audio.setFireLevel(Math.max(0, 1 - fireD / 320));
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(`A wolf bites you. Health ${Math.ceil(world.state.player.health)}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // One-shot presses are read once per frame and spent on the first fixed step.
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(first ? actions : 0);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwood. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
