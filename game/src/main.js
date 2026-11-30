// Emberwood — entry point. Boots the canvas, runs the fixed-step loop,
// and hands staged screenshots to shots.js when the URL asks for one.
import { VIEW_W, VIEW_H, DEFAULT_SEED } from './config.js';
import { createWorld, updateWorld, addToast } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { setupShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') || String(DEFAULT_SEED), 10) || DEFAULT_SEED;

const world = createWorld(seed);
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
const statusEl = document.getElementById('status');

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
  document.title = `Emberwood — ${text}`;
}

let shotReady = false;

if (shotName) {
  // Staged screenshot: build the scene, render one composed frame, signal.
  // The status line is hidden so the frame is exactly the game.
  if (statusEl) statusEl.style.display = 'none';
  world.started = true;
  setupShot(world, shotName);
  renderer.draw(world);
  shotReady = true;
  window.__shotReady = true;
  setStatus(`Shot ready: ${shotName}`);
} else {
  setStatus('Title. Press Space to begin.');
}

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  world.elapsed += elapsed;
  if (!shotName) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      tick(STEP);
    }
    renderer.draw(world);
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

function tick(dt) {
  if (!world.started) {
    if (input.wasPressed('Space', 'Enter') || input.mouse.clicked) {
      world.started = true;
      audio.unlock();
      addToast(world, 'Gather wood and stone, then build a campfire before dark.', 5);
      setStatus('Playing. Gather wood and stone before dark.');
    }
    return;
  }
  if (world.over) {
    if (input.wasPressed('KeyR')) {
      window.location.reload();
    }
    return;
  }
  updateWorld(world, input, audio, dt);
  if (world.over) {
    setStatus(world.won ? 'You survived Emberwood.' : 'The night took you. Press R.');
  }
}

window.__emberwood = { world, get shotReady() { return shotReady; } };
requestAnimationFrame(frame);
