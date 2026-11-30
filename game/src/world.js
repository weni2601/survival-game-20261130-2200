// Emberwood — the world: terrain, resources, creatures, the day-night
// clock, and every rule that makes the loop survive. Pure state plus an
// update step; drawing lives in render.js.
import {
  WORLD_W,
  WORLD_H,
  DAY_LENGTH,
  PHASES,
  PLAYER_SPEED,
  PLAYER_RADIUS,
  GATHER_RANGE,
  GATHER_TIME,
  COSTS,
  FIRE_LIGHT_RADIUS,
  FIRE_SAFE_RADIUS,
  TORCH_LIGHT_RADIUS,
  TORCH_SECONDS,
  FIRE_FUEL_SECONDS,
  WOLF_STALK_SPEED,
  WOLF_CHASE_SPEED,
  WOLF_BITE_DAMAGE,
  WOLF_BITE_COOLDOWN,
  HUNGER_DRAIN_PER_SEC,
  HUNGER_STARVE_DAMAGE_PER_SEC,
  HEALTH_REGEN_PER_SEC,
  MEAL_HUNGER,
  BERRY_HUNGER,
} from './config.js';
import { mulberry32, range, int, clamp, dist, angleTo } from './random.js';

export function phaseAt(time) {
  const t = ((time % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH;
  for (const phase of PHASES) {
    if (t >= phase.from && t < phase.to) return phase.name;
  }
  return 'night';
}

// 1.0 at noon, ~0.22 at deep night. Drives the lighting overlay.
export function daylightAt(time) {
  const t = ((time % DAY_LENGTH) + DAY_LENGTH) % DAY_LENGTH;
  if (t < 20) return 0.35 + (0.65 * t) / 20; // dawn
  if (t < 110) return 1.0; // day
  if (t < 150) return 1.0 - (0.78 * (t - 110)) / 40; // dusk
  if (t < 175) return 0.22; // night
  return 0.22 + (0.13 * (t - 175)) / 25; // late night easing into dawn
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const nodes = [];
  const pond = { x: 1280, y: 260, rx: 190, ry: 110 };

  function onPond(x, y) {
    const dx = (x - pond.x) / pond.rx;
    const dy = (y - pond.y) / pond.ry;
    return dx * dx + dy * dy < 1.05;
  }

  function scatter(count, kind, minGap) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 40) {
      guard += 1;
      const x = range(rng, 70, WORLD_W - 70);
      const y = range(rng, 70, WORLD_H - 70);
      if (onPond(x, y)) continue;
      if (dist(x, y, WORLD_W / 2, WORLD_H / 2) < 90) continue;
      if (placed.some((p) => dist(x, y, p.x, p.y) < minGap)) continue;
      placed.push({ x, y });
    }
    return placed;
  }

  for (const p of scatter(46, 'tree', 74)) {
    nodes.push({ kind: 'tree', x: p.x, y: p.y, yields: 3, maxYields: 3, size: range(rng, 0.85, 1.25) });
  }
  for (const p of scatter(18, 'rock', 90)) {
    nodes.push({ kind: 'rock', x: p.x, y: p.y, yields: 3, maxYields: 3, size: range(rng, 0.8, 1.2) });
  }
  for (const p of scatter(14, 'bush', 90)) {
    nodes.push({ kind: 'bush', x: p.x, y: p.y, yields: 3, maxYields: 3, size: range(rng, 0.85, 1.2) });
  }

  // A winding dirt path across the map, for the eye to follow.
  const path = [];
  for (let i = 0; i <= 24; i += 1) {
    const t = i / 24;
    path.push({
      x: 60 + t * (WORLD_W - 120) + Math.sin(t * 9.2) * 90,
      y: 720 - t * 330 + Math.sin(t * 5.1) * 60,
    });
  }

  const deer = [];
  for (let i = 0; i < 3; i += 1) {
    deer.push({
      x: range(rng, 200, WORLD_W - 200),
      y: range(rng, 150, WORLD_H - 150),
      dir: range(rng, 0, Math.PI * 2),
      graze: range(rng, 0, 3),
      flee: 0,
    });
  }

  const raining = rng() < 0.35;
  const clouds = [];
  for (let i = 0; i < 6; i += 1) {
    clouds.push({ x: range(rng, 0, WORLD_W), y: range(rng, 40, 320), s: range(rng, 90, 190), v: range(rng, 4, 9) });
  }
  const fireflies = [];
  for (let i = 0; i < 26; i += 1) {
    fireflies.push({ x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H), p: range(rng, 0, Math.PI * 2) });
  }
  const grassTufts = [];
  for (let i = 0; i < 240; i += 1) {
    grassTufts.push({ x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H), s: range(rng, 3, 7) });
  }

  return {
    seed,
    pond,
    path,
    nodes,
    deer,
    clouds,
    fireflies,
    grassTufts,
    raining,
    time: 26, // mid-morning of day 1
    day: 1,
    player: {
      x: WORLD_W / 2,
      y: WORLD_H / 2 + 60,
      facing: -Math.PI / 2,
      moving: false,
      health: 100,
      hunger: 100,
      torchTime: 0,
    },
    inv: { wood: 0, stone: 0, berry: 0, meal: 0 },
    campfire: null,
    wolves: [],
    particles: [],
    toasts: [],
    gather: null, // { node, progress }
    started: false,
    over: false,
    won: false,
    elapsed: 0,
    stats: { gathered: 0, crafted: 0, eaten: 0, nights: 0 },
  };
}

export function addToast(world, text, seconds = 4) {
  world.toasts.push({ text, left: seconds });
  if (world.toasts.length > 3) world.toasts.shift();
}

export function spawnWolves(world, rng) {
  const nightCount = 1 + world.day;
  const cx = world.player.x;
  const cy = world.player.y;
  for (let i = 0; i < nightCount; i += 1) {
    const a = (i / nightCount) * Math.PI * 2 + rng() * 0.8;
    world.wolves.push({
      x: clamp(cx + Math.cos(a) * 560, 40, WORLD_W - 40),
      y: clamp(cy + Math.sin(a) * 420, 40, WORLD_H - 40),
      state: 'stalk',
      biteAt: 0,
      growlAt: 0,
      seed: rng(),
    });
  }
}

function nearestNode(world, kind) {
  const p = world.player;
  let best = null;
  let bestD = Infinity;
  for (const node of world.nodes) {
    if (kind && node.kind !== kind) continue;
    if (node.yields <= 0) continue;
    const d = dist(p.x, p.y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return bestD <= GATHER_RANGE + 14 ? { node: best, d: bestD } : null;
}

function lightAt(world, x, y) {
  if (world.campfire && world.campfire.lit) {
    if (dist(x, y, world.campfire.x, world.campfire.y) < FIRE_SAFE_RADIUS) return true;
  }
  if (world.player.torchTime > 0) {
    if (dist(x, y, world.player.x, world.player.y) < TORCH_LIGHT_RADIUS) return true;
  }
  return false;
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 20,
      life: 0.5 + Math.random() * 0.4,
      max: 0.9,
      color,
      size: 2 + Math.random() * 2.5,
    });
  }
}

export function updateWorld(world, input, audio, dt) {
  if (!world.started || world.over) return;
  world.elapsed += dt;
  const prevPhase = phaseAt(world.time);
  world.time += dt;
  const phase = phaseAt(world.time);

  if (phase === 'dawn' && prevPhase === 'night') {
    world.day += 1;
    world.stats.nights += 1;
    for (const node of world.nodes) {
      if (node.yields < node.maxYields) node.yields += 1;
    }
    world.wolves = [];
    addToast(world, `Dawn breaks. You survived the night — day ${world.day} begins.`, 5);
    audio.dawn();
  }
  if (phase === 'night' && prevPhase === 'dusk') {
    spawnWolves(world, mulberry32(world.seed * 1000 + world.day * 77));
    addToast(world, 'Night falls. The wolves are coming — stay near the light.', 5);
  }
  if (phase === 'day' && prevPhase === 'dawn' && world.day === 1) {
    addToast(world, 'Gather wood and stone, then build a campfire before dark.', 5);
  }

  // Daylight scout wolf on day one: a silhouette at the treeline.
  if (world.day === 1 && phase === 'day' && world.wolves.length === 0 && world.elapsed > 12) {
    world.wolves.push({
      x: world.player.x + 420,
      y: world.player.y - 260,
      state: 'scout',
      biteAt: 0,
      growlAt: 0,
      seed: 0.5,
    });
  }

  const p = world.player;
  const move = input.axis();
  p.moving = move.x !== 0 || move.y !== 0;
  if (p.moving) {
    p.facing = Math.atan2(move.y, move.x);
    p.x = clamp(p.x + move.x * PLAYER_SPEED * dt, 24, WORLD_W - 24);
    p.y = clamp(p.y + move.y * PLAYER_SPEED * dt, 24, WORLD_H - 24);
    // Keep the player out of the pond.
    const pond = world.pond;
    const dx = (p.x - pond.x) / pond.rx;
    const dy = (p.y - pond.y) / pond.ry;
    if (dx * dx + dy * dy < 1) {
      const a = Math.atan2(dy, dx);
      p.x = pond.x + Math.cos(a) * pond.rx * 1.02;
      p.y = pond.y + Math.sin(a) * pond.ry * 1.02;
    }
  }

  // Gathering: hold E near a node.
  const near = nearestNode(world, null);
  if (input.isDown('KeyE') && near) {
    if (!world.gather || world.gather.node !== near.node) {
      world.gather = { node: near.node, progress: 0 };
    }
    world.gather.progress += dt / GATHER_TIME;
    if (world.gather.progress >= 1) {
      const node = world.gather.node;
      node.yields -= 1;
      const gain = { tree: 'wood', rock: 'stone', bush: 'berry' }[node.kind];
      world.inv[gain] += 1;
      world.stats.gathered += 1;
      burst(world, node.x, node.y - 10, gain === 'wood' ? '#8a5a2e' : gain === 'stone' ? '#b9b9c0' : '#d84a6a', 8, 70);
      audio.chop();
      world.gather = null;
    }
  } else {
    world.gather = null;
  }

  // Crafting.
  if (input.wasPressed('Digit1')) tryCraft(world, audio, 'campfire');
  if (input.wasPressed('Digit2')) tryCraft(world, audio, 'torch');
  if (input.wasPressed('Digit3')) tryCraft(world, audio, 'roast');
  if (input.wasPressed('KeyQ')) tryEat(world, audio);

  // Campfire fuel.
  if (world.campfire && world.campfire.lit) {
    world.campfire.fuel -= dt;
    if (Math.random() < dt * 6) {
      burst(world, world.campfire.x + (Math.random() - 0.5) * 26, world.campfire.y - 8, Math.random() < 0.5 ? '#ff8c2e' : '#ffd23e', 1, 26);
    }
    if (world.campfire.fuel <= 0) {
      world.campfire.lit = false;
      addToast(world, 'The campfire has burned out.', 4);
      audio.stopFireCrackle();
    }
  }
  if (p.torchTime > 0) p.torchTime -= dt;

  // Hunger and health.
  p.hunger = clamp(p.hunger - HUNGER_DRAIN_PER_SEC * dt, 0, 100);
  if (p.hunger <= 0) {
    p.health -= HUNGER_STARVE_DAMAGE_PER_SEC * dt;
  } else if (p.hunger > 40 && (!world.campfire || !world.campfire.lit || dist(p.x, p.y, world.campfire.x, world.campfire.y) < FIRE_LIGHT_RADIUS)) {
    p.health = clamp(p.health + HEALTH_REGEN_PER_SEC * dt, 0, 100);
  }
  if (p.health <= 0) {
    p.health = 0;
    world.over = true;
    world.won = false;
  }
  if (world.day >= 3 && phase === 'dawn') {
    world.over = true;
    world.won = true;
  }

  updateWolves(world, audio, dt);
  updateDeer(world, dt);

  for (const cloud of world.clouds) {
    cloud.x += cloud.v * dt;
    if (cloud.x - cloud.s > WORLD_W) cloud.x = -cloud.s;
  }
  for (const fly of world.fireflies) {
    fly.p += dt * 0.7;
    fly.x += Math.cos(fly.p) * 12 * dt;
    fly.y += Math.sin(fly.p * 1.3) * 10 * dt;
  }
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const pt = world.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 40 * dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.toasts.length - 1; i >= 0; i -= 1) {
    world.toasts[i].left -= dt;
    if (world.toasts[i].left <= 0) world.toasts.splice(i, 1);
  }
}

function tryCraft(world, audio, what) {
  const p = world.player;
  if (what === 'campfire') {
    if (world.campfire && world.campfire.lit) {
      addToast(world, 'The campfire is already burning.', 3);
      return;
    }
    if (world.inv.wood < COSTS.campfire.wood || world.inv.stone < COSTS.campfire.stone) {
      addToast(world, `Campfire needs ${COSTS.campfire.wood} wood and ${COSTS.campfire.stone} stone.`, 3);
      return;
    }
    world.inv.wood -= COSTS.campfire.wood;
    world.inv.stone -= COSTS.campfire.stone;
    world.campfire = { x: p.x + Math.cos(p.facing) * 34, y: p.y + Math.sin(p.facing) * 34, fuel: FIRE_FUEL_SECONDS, lit: true };
    world.stats.crafted += 1;
    burst(world, world.campfire.x, world.campfire.y - 6, '#ff8c2e', 16, 90);
    addToast(world, 'Campfire built. Its light keeps the wolves back.', 4);
    audio.craft();
    audio.startFireCrackle();
  }
  if (what === 'torch') {
    if (world.inv.wood < COSTS.torch.wood) {
      addToast(world, `A torch needs ${COSTS.torch.wood} wood.`, 3);
      return;
    }
    world.inv.wood -= COSTS.torch.wood;
    p.torchTime = TORCH_SECONDS;
    world.stats.crafted += 1;
    addToast(world, 'Torch lit — a small circle of safety follows you.', 4);
    audio.craft();
  }
  if (what === 'roast') {
    const nearFire = world.campfire && world.campfire.lit
      && dist(p.x, p.y, world.campfire.x, world.campfire.y) < FIRE_LIGHT_RADIUS;
    if (!nearFire) {
      addToast(world, 'Roast berries only beside a lit campfire.', 3);
      return;
    }
    if (world.inv.berry < COSTS.roast.berry) {
      addToast(world, `Roasting needs ${COSTS.roast.berry} berries.`, 3);
      return;
    }
    world.inv.berry -= COSTS.roast.berry;
    world.inv.meal += 1;
    world.stats.crafted += 1;
    addToast(world, 'Roast berries ready. Press Q to eat.', 4);
    audio.craft();
  }
}

function tryEat(world, audio) {
  const p = world.player;
  if (world.inv.meal > 0) {
    world.inv.meal -= 1;
    p.hunger = clamp(p.hunger + MEAL_HUNGER, 0, 100);
    world.stats.eaten += 1;
    addToast(world, 'You eat a warm roast meal.', 3);
    audio.eat();
    return;
  }
  if (world.inv.berry > 0) {
    world.inv.berry -= 1;
    p.hunger = clamp(p.hunger + BERRY_HUNGER, 0, 100);
    world.stats.eaten += 1;
    addToast(world, 'You eat a raw berry. Better than nothing.', 3);
    audio.eat();
    return;
  }
  addToast(world, 'Nothing to eat. Gather berries first.', 3);
}

function updateWolves(world, audio, dt) {
  const p = world.player;
  const phase = phaseAt(world.time);
  for (const wolf of world.wolves) {
    const d = dist(wolf.x, wolf.y, p.x, p.y);
    const inLight = lightAt(world, wolf.x, wolf.y);
    if (wolf.state === 'scout') {
      // Day-one watcher: keeps its distance, never attacks.
      if (phase === 'night') wolf.state = 'stalk';
      continue;
    }
    if (inLight) {
      wolf.state = 'flee';
    } else if (d < 230 && phase === 'night') {
      wolf.state = 'chase';
    } else if (wolf.state === 'chase' && d > 320) {
      wolf.state = 'stalk';
    }
    if (wolf.state === 'stalk') {
      const a = angleTo(wolf.x, wolf.y, p.x, p.y) + Math.sin(world.elapsed * 0.6 + wolf.seed * 9) * 0.9;
      wolf.x += Math.cos(a) * WOLF_STALK_SPEED * 0.55 * dt;
      wolf.y += Math.sin(a) * WOLF_STALK_SPEED * 0.55 * dt;
      wolf.x = clamp(wolf.x, 30, WORLD_W - 30);
      wolf.y = clamp(wolf.y, 30, WORLD_H - 30);
    } else if (wolf.state === 'chase') {
      const a = angleTo(wolf.x, wolf.y, p.x, p.y);
      wolf.x += Math.cos(a) * WOLF_CHASE_SPEED * dt;
      wolf.y += Math.sin(a) * WOLF_CHASE_SPEED * dt;
      if (d < 34 && world.elapsed - wolf.biteAt > WOLF_BITE_COOLDOWN) {
        wolf.biteAt = world.elapsed;
        p.health = clamp(p.health - WOLF_BITE_DAMAGE, 0, 100);
        p.x = clamp(p.x + Math.cos(a) * 26, 24, WORLD_W - 24);
        p.y = clamp(p.y + Math.sin(a) * 26, 24, WORLD_H - 24);
        burst(world, p.x, p.y, '#c94a4a', 10, 80);
        audio.bite();
        addToast(world, 'A wolf bites you! Get to the firelight!', 3);
      }
      if (world.elapsed - wolf.growlAt > 7 && Math.random() < dt * 0.3) {
        wolf.growlAt = world.elapsed;
        audio.growl();
      }
    } else if (wolf.state === 'flee') {
      const a = angleTo(p.x, p.y, wolf.x, wolf.y);
      wolf.x += Math.cos(a) * WOLF_CHASE_SPEED * 1.05 * dt;
      wolf.y += Math.sin(a) * WOLF_CHASE_SPEED * 1.05 * dt;
      wolf.x = clamp(wolf.x, 30, WORLD_W - 30);
      wolf.y = clamp(wolf.y, 30, WORLD_H - 30);
      if (d > 380) wolf.state = 'stalk';
    }
  }
}

function updateDeer(world, dt) {
  const p = world.player;
  for (const deer of world.deer) {
    const d = dist(deer.x, deer.y, p.x, p.y);
    if (d < 130) deer.flee = 1.6;
    if (deer.flee > 0) {
      deer.flee -= dt;
      const a = angleTo(p.x, p.y, deer.x, deer.y);
      deer.x = clamp(deer.x + Math.cos(a) * 150 * dt, 30, WORLD_W - 30);
      deer.y = clamp(deer.y + Math.sin(a) * 150 * dt, 30, WORLD_H - 30);
      deer.dir = a;
    } else {
      deer.graze -= dt;
      if (deer.graze <= 0) {
        deer.graze = 2 + Math.random() * 3;
        deer.dir = Math.random() * Math.PI * 2;
      }
      deer.x = clamp(deer.x + Math.cos(deer.dir) * 14 * dt, 30, WORLD_W - 30);
      deer.y = clamp(deer.y + Math.sin(deer.dir) * 14 * dt, 30, WORLD_H - 30);
    }
  }
}
