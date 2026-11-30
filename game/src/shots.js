// The screenshot scenes behind ?shot=day|night|craft|dawn (and start). Each one is the real
// game, played forward from a fresh world with a fixed seed: the day scene by an autopilot
// that walks to the nearest tree and bush and gathers, the later scenes from the plausible
// state that play would have reached (a built campfire, a stocked satchel, wolves circling
// the light), then stepped forward a few seconds so every flame, wolf and firefly is mid-life.
// The same seed always gives the same frame.

import { DAY, STEP, VIEW, WORLD } from './config.js';
import { EVENT_OVER, PHASE_DAWN, PHASE_DAY, PHASE_DUSK, PHASE_NIGHT } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = 1 / 30;

function aimAt(state, tx, ty) {
  const p = state.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 4) return { mx: 0, my: 0, gather: false };
  return { mx: dx / d, my: dy / d, gather: d < 70 };
}

function nearestGatherable(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  const consider = (x, y, ref) => {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < bestD) { bestD = d; best = ref; }
  };
  for (const t of state.trees) if (t.alive) consider(t.x, t.y, t);
  for (const b of state.bushes) if (b.berries > 0) consider(b.x, b.y, b);
  for (const r of state.rocks) if (r.alive) consider(r.x, r.y, r);
  return best;
}

/** Play forward `seconds` with the gather autopilot steering. */
function playFor(world, seconds) {
  const state = world.state;
  for (let t = 0; t < seconds / STEP; t += 1) {
    const target = nearestGatherable(state);
    const input = target ? aimAt(state, target.x, target.y) : { mx: 0, my: 0, gather: false };
    if (world.step(STEP, { ...input, actions: 0, aim: null }, false) & EVENT_OVER) break;
  }
}

function setClock(world, day, phase, secondsInto) {
  const state = world.state;
  state.day = day;
  let base = 0;
  if (phase === PHASE_DAWN) base = 0;
  else if (phase === PHASE_DAY) base = DAY.dawn;
  else if (phase === PHASE_DUSK) base = DAY.dawn + DAY.day;
  else base = DAY.dawn + DAY.day + DAY.dusk;
  state.dayTime = base + secondsInto;
  state.phase = phase;
}

function buildCampfireAt(world, x, y) {
  const state = world.state;
  // Never build on the water: slide the fire to dry ground.
  const pond = state.pond;
  if (x > pond.x - 30 && x < pond.x + pond.w + 30 && y > pond.y - 30 && y < pond.y + pond.h + 30) {
    x = pond.x - 70;
  }
  state.campfires.push({ x, y, flicker: 0.7 });
  state.player.x = x;
  state.player.y = y + 90;
  state.player.facing = -Math.PI / 2;
}

function circleWolves(world, count, radius) {
  const state = world.state;
  const fire = state.campfires[0];
  for (let i = 0; i < count; i += 1) {
    const ang = (i / count) * Math.PI * 2 + 0.6;
    const w = world.spawnWolf(fire.x + Math.cos(ang) * radius, fire.y + Math.sin(ang) * radius, false);
    w.state = 'stalk';
    w.angle = ang + Math.PI / 2;
  }
}

function snapCamera(state) {
  state.camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, state.player.x - VIEW.width / 2));
  state.camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, state.player.y - VIEW.height / 2));
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best run to show.
 * Unknown names stage the title screen.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name === 'start' || !name) {
    for (let i = 0; i < 5 / SAMPLE; i += 1) world.step(SAMPLE, { mx: 0, my: 0, gather: false, actions: 0, aim: null }, true);
    return { screen: SCREEN_TITLE, best: 2 };
  }

  if (name === 'day') {
    // A morning of real play: chop the nearest tree, pick the nearest bush, while the scout
    // wolf watches from the treeline and a deer grazes nearby. The frame is then set so the
    // player is caught mid-chop, gather ring showing, the wolf in view.
    setClock(world, 1, PHASE_DAY, 20);
    playFor(world, 26);
    const tree = state.trees.find((t) => t.alive) ?? state.trees[0];
    const p = state.player;
    p.x = tree.x + 52;
    p.y = tree.y + 18;
    p.facing = Math.atan2(tree.y - p.y, tree.x - p.x);
    p.gatherTarget = tree;
    p.gatherProgress = 0.32;
    const scout = state.wolves.find((w) => w.state === 'scout');
    if (scout) {
      scout.x = p.x - 260;
      scout.y = p.y - 150;
    }
    snapCamera(state);
    world.pushToast('Gather wood and stone — build a campfire before dark.');
    return { screen: SCREEN_PLAY, best: 2 };
  }

  if (name === 'night') {
    // Night one, by the fire: wood and stone gathered, the torch lit, two wolves circling
    // the light's edge under the moon.
    setClock(world, 1, PHASE_DAY, 60);
    playFor(world, 30);
    state.inventory.wood = 12;
    state.inventory.stone = 6;
    state.inventory.berries = 9;
    state.player.torchLit = true;
    buildCampfireAt(world, state.player.x, state.player.y - 90);
    setClock(world, 1, PHASE_NIGHT, 12);
    circleWolves(world, 2, 285);
    for (let i = 0; i < 8 / SAMPLE; i += 1) {
      world.step(SAMPLE, { mx: 0, my: 0, gather: false, actions: 0, aim: null }, false);
    }
    state.player.health = 88;
    state.player.hunger = 55;
    snapCamera(state);
    world.pushToast('Night falls. The wolves are coming — stay near the fire.');
    return { screen: SCREEN_PLAY, best: 2 };
  }

  if (name === 'craft') {
    // Dusk, day two: the satchel is full, a meal is roasting at the fire, and a wolf that
    // tried the light is slinking away.
    setClock(world, 2, PHASE_DAY, 40);
    playFor(world, 24);
    state.inventory.wood = 18;
    state.inventory.stone = 10;
    state.inventory.berries = 12;
    state.inventory.meals = 2;
    state.player.torchLit = true;
    buildCampfireAt(world, state.player.x, state.player.y - 90);
    setClock(world, 2, PHASE_DUSK, 10);
    circleWolves(world, 1, 285);
    for (let i = 0; i < 6 / SAMPLE; i += 1) {
      world.step(SAMPLE, { mx: 0, my: 0, gather: false, actions: 0, aim: null }, false);
    }
    // Keep the wolf where the eye can find it: at the light's edge, upper-left of the fire.
    const wolf = state.wolves[0];
    if (wolf) {
      wolf.x = state.campfires[0].x - 250;
      wolf.y = state.campfires[0].y - 70;
      wolf.state = 'stalk';
      wolf.angle = Math.atan2(state.campfires[0].y - wolf.y, state.campfires[0].x - wolf.x);
    }
    state.player.health = 92;
    state.player.hunger = 70;
    snapCamera(state);
    world.pushToast('Roast berries ready. Press Q to eat.');
    return { screen: SCREEN_PLAY, best: 2 };
  }

  // dawn: the morning of day three. The wolves are gone, the fire is low, the deer are back.
  setClock(world, 3, PHASE_DAY, 30);
  playFor(world, 20);
  state.inventory.wood = 15;
  state.inventory.stone = 8;
  state.inventory.berries = 6;
  state.inventory.meals = 1;
  buildCampfireAt(world, state.player.x, state.player.y - 90);
  setClock(world, 3, PHASE_DAWN, 12);
  // A deer grazes back into the clearing at dawn, to show the world waking up.
  const deer = state.deer[0];
  if (deer) {
    deer.x = state.campfires[0].x + 200;
    deer.y = state.campfires[0].y - 90;
    deer.state = 'wander';
  }
  for (let i = 0; i < 6 / SAMPLE; i += 1) {
    world.step(SAMPLE, { mx: 0, my: 0, gather: false, actions: 0, aim: null }, false);
  }
  state.player.health = 96;
  state.player.hunger = 64;
  snapCamera(state);
  world.pushToast('Dawn breaks. You survived the night.');
  return { screen: SCREEN_PLAY, best: 2 };
}
