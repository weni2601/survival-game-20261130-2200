// Emberwood's rules and state, with no drawing and no browser in it: the player, the world
// (trees, rocks, berry bushes, a pond), the day/night cycle, weather, wolves and deer,
// gathering, crafting, combat, hunger and health. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react (sounds, announcements) without the
// world knowing about screens or sound. Nothing here allocates after createWorld returns,
// and every random choice comes from the seeded generator, so a seed replays identically.

import {
  BERRY_FOOD, BUSH, CRAFT, DAY, DEER, PLAYER, ROCK, TREE, VIEW, WEATHER, WOLF, WORLD,
  WORLD_GEN,
} from './config.js';
import { ACTION_ATTACK, ACTION_CRAFT_FIRE, ACTION_CRAFT_ROAST, ACTION_CRAFT_TORCH, ACTION_EAT } from './input.js';

export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_CRAFT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_OVER = 16;
export const EVENT_NIGHT = 32;
export const EVENT_DAWN = 64;
export const EVENT_EAT = 128;
export const EVENT_FAIL = 256;

export const KIND_TREE = 0;
export const KIND_ROCK = 1;
export const KIND_BUSH = 2;

export const PHASE_DAWN = 'dawn';
export const PHASE_DAY = 'day';
export const PHASE_DUSK = 'dusk';
export const PHASE_NIGHT = 'night';

const POOL_PARTICLES = 256;

function distance(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const state = {
    player: {
      x: 0, y: 0, facing: 0, health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
      invulnerable: 0, swingTimer: 0, swingAngle: 0, torchLit: false,
      gatherTarget: null, gatherProgress: 0, moving: false,
    },
    inventory: { wood: 0, stone: 0, berries: 0, meals: 0 },
    trees: [],
    rocks: [],
    bushes: [],
    campfires: [],
    wolves: [],
    deer: [],
    flowers: [],
    particles: [],
    clouds: [],
    fireflies: [],
    rainDrops: [],
    pond: { x: 0, y: 0, w: 0, h: 0 },
    toasts: [],
    day: 1,
    dayTime: DAY.dawn + 10,
    phase: PHASE_DAY,
    raining: false,
    rainTimer: 0,
    wolfSpawnTimer: 0,
    scoutSpawned: false,
    stats: { gathered: 0, wolvesDrivenOff: 0, mealsCooked: 0, treesFelled: 0 },
    camera: { x: 0, y: 0 },
    elapsed: 0,
    over: false,
  };

  for (let i = 0; i < POOL_PARTICLES; i += 1) {
    state.particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff', gravity: 0 });
  }
  for (let i = 0; i < 6; i += 1) state.clouds.push({ x: 0, y: 0, speed: 0, size: 0 });
  for (let i = 0; i < 26; i += 1) state.fireflies.push({ x: 0, y: 0, phase: 0, speed: 0 });
  for (let i = 0; i < 60; i += 1) state.rainDrops.push({ x: 0, y: 0, speed: 0, len: 0 });

  function freeParticle() {
    for (let i = 0; i < state.particles.length; i += 1) if (!state.particles[i].active) return state.particles[i];
    return null;
  }

  function spawnParticle(x, y, vx, vy, life, size, color, gravity) {
    const p = freeParticle();
    if (p === null) return;
    p.active = true;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life; p.size = size; p.color = color; p.gravity = gravity;
  }

  function burst(x, y, count, color, speed, size, gravity) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const s = speed * (0.4 + random() * 0.8);
      spawnParticle(x, y, Math.cos(a) * s, Math.sin(a) * s - speed * 0.3, 0.4 + random() * 0.4, size, color, gravity);
    }
  }

  function pushToast(text) {
    state.toasts.push({ text, ttl: 4.5 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function placeClear(x, y, minGap, others) {
    for (const o of others) if (distance(x, y, o.x, o.y) < minGap) return false;
    return true;
  }

  function scatter(count, minGap, margin) {
    const spots = [];
    let guard = 0;
    while (spots.length < count && guard < count * 40) {
      guard += 1;
      const x = margin + random() * (WORLD.width - margin * 2);
      const y = margin + random() * (WORLD.height - margin * 2);
      if (x > state.pond.x - 40 && x < state.pond.x + state.pond.w + 40 && y > state.pond.y - 40 && y < state.pond.y + state.pond.h + 40) continue;
      if (distance(x, y, WORLD.width / 2, WORLD.height / 2) < 70) continue;
      if (placeClear(x, y, minGap, spots)) spots.push({ x, y });
    }
    return spots;
  }

  function generate() {
    state.pond = { x: WORLD.width - 420, y: 60, w: 340, h: 210 };
    const treeSpots = scatter(WORLD_GEN.trees, 110, 70);
    state.trees = treeSpots.map((s) => ({ x: s.x, y: s.y, kind: random() < 0.55 ? 'pine' : 'oak', hits: TREE.hits, alive: true, regrow: 0, sway: random() * Math.PI * 2 }));
    const rockSpots = scatter(WORLD_GEN.rocks, 130, 70);
    state.rocks = rockSpots.map((s) => ({ x: s.x, y: s.y, hits: ROCK.hits, alive: true, regrow: 0 }));
    const bushSpots = scatter(WORLD_GEN.bushes, 140, 70);
    state.bushes = bushSpots.map((s) => ({ x: s.x, y: s.y, berries: BUSH.berries, regrow: 0 }));
    state.flowers = scatter(WORLD_GEN.flowers, 40, 50).map((s) => ({ x: s.x, y: s.y, color: random() < 0.5 ? '#e8b84b' : '#d97ba8' }));
    state.campfires = [];
    state.wolves = [];
    state.deer = scatter(WORLD_GEN.deer, 200, 120).map((s) => ({ x: s.x, y: s.y, angle: random() * Math.PI * 2, state: 'wander', fleeTimer: 0, bob: random() * Math.PI * 2 }));
    for (const c of state.clouds) {
      c.x = random() * WORLD.width; c.y = 40 + random() * 220; c.speed = 6 + random() * 10; c.size = 90 + random() * 130;
    }
    for (const f of state.fireflies) {
      f.x = random() * WORLD.width; f.y = random() * WORLD.height; f.phase = random() * Math.PI * 2; f.speed = 0.4 + random() * 0.8;
    }
    for (const d of state.rainDrops) {
      d.x = random() * WORLD.width; d.y = random() * WORLD.height; d.speed = 420 + random() * 200; d.len = 12 + random() * 10;
    }
  }

  function phaseOf(t) {
    if (t < DAY.dawn) return PHASE_DAWN;
    if (t < DAY.dawn + DAY.day) return PHASE_DAY;
    if (t < DAY.dawn + DAY.day + DAY.dusk) return PHASE_DUSK;
    return PHASE_NIGHT;
  }

  /** 1 in full daylight, about 0.22 in the deep night. */
  function lightLevel() {
    const t = state.dayTime;
    if (t < DAY.dawn) return 0.45 + 0.55 * (t / DAY.dawn);
    if (t < DAY.dawn + DAY.day) return 1;
    if (t < DAY.dawn + DAY.day + DAY.dusk) return 1 - 0.78 * ((t - DAY.dawn - DAY.day) / DAY.dusk);
    return 0.22;
  }

  function nearestFire(x, y) {
    let best = Infinity;
    for (const f of state.campfires) best = Math.min(best, distance(x, y, f.x, f.y));
    return best;
  }

  function isNight() {
    return state.phase === PHASE_NIGHT;
  }

  function nearestResource() {
    const p = state.player;
    let best = null;
    let bestD = PLAYER.gatherRange;
    for (const t of state.trees) {
      if (!t.alive) continue;
      const d = distance(p.x, p.y, t.x, t.y);
      if (d < bestD) { bestD = d; best = { kind: KIND_TREE, ref: t, d }; }
    }
    for (const r of state.rocks) {
      if (!r.alive) continue;
      const d = distance(p.x, p.y, r.x, r.y);
      if (d < bestD) { bestD = d; best = { kind: KIND_ROCK, ref: r, d }; }
    }
    for (const b of state.bushes) {
      if (b.berries <= 0) continue;
      const d = distance(p.x, p.y, b.x, b.y);
      if (d < bestD) { bestD = d; best = { kind: KIND_BUSH, ref: b, d }; }
    }
    return best;
  }

  function spawnWolf(x, y, scout) {
    const w = { x, y, hp: WOLF.hp, state: scout ? 'scout' : 'stalk', biteTimer: 0, angle: 0, seed: random() * Math.PI * 2 };
    state.wolves.push(w);
    return w;
  }

  function spawnNightWolves() {
    const count = Math.min(2 + (state.day - 1), 5);
    for (let i = 0; i < count; i += 1) {
      const edge = Math.floor(random() * 4);
      let x = 0;
      let y = 0;
      if (edge === 0) { x = random() * WORLD.width; y = 40; }
      else if (edge === 1) { x = random() * WORLD.width; y = WORLD.height - 40; }
      else if (edge === 2) { x = 40; y = random() * WORLD.height; }
      else { x = WORLD.width - 40; y = random() * WORLD.height; }
      if (distance(x, y, state.player.x, state.player.y) < 500) { x = WORLD.width - x; y = WORLD.height - y; }
      spawnWolf(x, y, false);
    }
  }

  function reset() {
    const p = state.player;
    p.x = WORLD.width / 2; p.y = WORLD.height / 2 + 60;
    p.facing = -Math.PI / 2; p.health = PLAYER.maxHealth; p.hunger = PLAYER.maxHunger;
    p.invulnerable = 0; p.swingTimer = 0; p.torchLit = false;
    p.gatherTarget = null; p.gatherProgress = 0; p.moving = false;
    state.inventory = { wood: 0, stone: 0, berries: 0, meals: 0 };
    state.day = 1;
    state.dayTime = DAY.dawn + 10;
    state.phase = PHASE_DAY;
    state.raining = false;
    state.rainTimer = 0;
    state.wolfSpawnTimer = 0;
    state.scoutSpawned = false;
    state.stats = { gathered: 0, wolvesDrivenOff: 0, mealsCooked: 0, treesFelled: 0 };
    state.toasts = [];
    state.over = false;
    state.elapsed = 0;
    for (const pt of state.particles) pt.active = false;
    generate();
    state.camera.x = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
    state.camera.y = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
  }

  function movePlayer(dx, dy, dt) {
    const p = state.player;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.01) { p.moving = false; return; }
    p.moving = true;
    p.facing = Math.atan2(dy, dx);
    const nx = p.x + (dx / len) * PLAYER.speed * dt;
    const ny = p.y + (dy / len) * PLAYER.speed * dt;
    p.x = Math.max(PLAYER.radius, Math.min(WORLD.width - PLAYER.radius, nx));
    p.y = Math.max(PLAYER.radius, Math.min(WORLD.height - PLAYER.radius, ny));
    // The pond is too deep to wade: push the player out along the shallowest side.
    const pond = state.pond;
    if (p.x > pond.x - PLAYER.radius && p.x < pond.x + pond.w + PLAYER.radius && p.y > pond.y - PLAYER.radius && p.y < pond.y + pond.h + PLAYER.radius) {
      const left = p.x - (pond.x - PLAYER.radius);
      const right = (pond.x + pond.w + PLAYER.radius) - p.x;
      const top = p.y - (pond.y - PLAYER.radius);
      const bottom = (pond.y + pond.h + PLAYER.radius) - p.y;
      const m = Math.min(left, right, top, bottom);
      if (m === left) p.x = pond.x - PLAYER.radius;
      else if (m === right) p.x = pond.x + pond.w + PLAYER.radius;
      else if (m === top) p.y = pond.y - PLAYER.radius;
      else p.y = pond.y + pond.h + PLAYER.radius;
    }
    // Trunks and boulders block the way.
    for (const t of state.trees) {
      if (!t.alive) continue;
      const d = distance(p.x, p.y, t.x, t.y);
      if (d < PLAYER.radius + 12 && d > 0.01) {
        p.x = t.x + ((p.x - t.x) / d) * (PLAYER.radius + 12);
        p.y = t.y + ((p.y - t.y) / d) * (PLAYER.radius + 12);
      }
    }
    for (const r of state.rocks) {
      if (!r.alive) continue;
      const d = distance(p.x, p.y, r.x, r.y);
      if (d < PLAYER.radius + 16 && d > 0.01) {
        p.x = r.x + ((p.x - r.x) / d) * (PLAYER.radius + 16);
        p.y = r.y + ((p.y - r.y) / d) * (PLAYER.radius + 16);
      }
    }
  }

  function gather(dt) {
    const p = state.player;
    const target = nearestResource();
    if (target === null) { p.gatherTarget = null; p.gatherProgress = 0; return 0; }
    if (p.gatherTarget !== target.ref) { p.gatherTarget = target.ref; p.gatherProgress = 0; }
    p.gatherProgress += dt;
    if (p.gatherProgress < PLAYER.chopTime) return 0;
    p.gatherProgress = 0;
    let events = EVENT_GATHER;
    if (target.kind === KIND_TREE) {
      const t = target.ref;
      t.hits -= 1;
      state.inventory.wood += TREE.woodPerHit;
      state.stats.gathered += TREE.woodPerHit;
      burst(t.x, t.y - 10, 6, '#8a6b4a', 120, 3, 300);
      burst(t.x, t.y - 30, 4, '#4a7a35', 60, 3, 120);
      if (t.hits <= 0) {
        t.alive = false;
        t.regrow = TREE.regrowSeconds;
        state.stats.treesFelled += 1;
        burst(t.x, t.y - 20, 14, '#6b4a2f', 160, 4, 300);
        pushToast('A tree falls. Wood gathered.');
      }
    } else if (target.kind === KIND_ROCK) {
      const r = target.ref;
      r.hits -= 1;
      state.inventory.stone += ROCK.stonePerHit;
      state.stats.gathered += ROCK.stonePerHit;
      burst(r.x, r.y - 8, 6, '#8d9299', 120, 3, 300);
      if (r.hits <= 0) {
        r.alive = false;
        r.regrow = ROCK.regrowSeconds;
        pushToast('The rock breaks apart. Stone gathered.');
      }
    } else {
      const b = target.ref;
      const take = Math.min(BUSH.berries, b.berries);
      b.berries -= take;
      state.inventory.berries += take;
      state.stats.gathered += take;
      burst(b.x, b.y - 8, 6, '#c94f6d', 90, 3, 200);
      if (b.berries <= 0) {
        b.regrow = BUSH.regrowSeconds;
        pushToast(`Picked ${take} berries. The bush will regrow.`);
      }
    }
    return events;
  }

  function swing(aimAngle) {
    const p = state.player;
    if (p.swingTimer > 0) return 0;
    p.swingTimer = PLAYER.swingCooldown;
    p.swingAngle = aimAngle === null ? p.facing : aimAngle;
    let events = 0;
    for (const w of state.wolves) {
      const d = distance(p.x, p.y, w.x, w.y);
      if (d > PLAYER.swingRange + 18) continue;
      const ang = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = Math.abs(ang - p.swingAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > 1.1) continue;
      w.hp -= PLAYER.swingDamage;
      const kb = 26;
      w.x += Math.cos(ang) * kb;
      w.y += Math.sin(ang) * kb;
      burst(w.x, w.y, 8, '#e8e4d8', 140, 3, 200);
      if (w.hp <= 0) {
        w.state = 'flee';
        w.hp = 1;
        state.stats.wolvesDrivenOff += 1;
        events |= EVENT_WOLF_DOWN;
        pushToast('A wolf yelps and flees into the dark.');
      }
    }
    return events;
  }

  function tryCraft(kind) {
    const inv = state.inventory;
    const p = state.player;
    if (kind === 'campfire') {
      if (inv.wood < CRAFT.campfire.wood || inv.stone < CRAFT.campfire.stone) {
        pushToast(`Campfire needs ${CRAFT.campfire.wood} wood and ${CRAFT.campfire.stone} stone.`);
        return EVENT_FAIL;
      }
      const fx = p.x + Math.cos(p.facing) * 46;
      const fy = p.y + Math.sin(p.facing) * 46;
      if (fx < 30 || fx > WORLD.width - 30 || fy < 30 || fy > WORLD.height - 30) { pushToast('No room for a fire here.'); return EVENT_FAIL; }
      for (const f of state.campfires) if (distance(fx, fy, f.x, f.y) < 130) { pushToast('Too close to another campfire.'); return EVENT_FAIL; }
      if (fx > state.pond.x - 20 && fx < state.pond.x + state.pond.w + 20 && fy > state.pond.y - 20 && fy < state.pond.y + state.pond.h + 20) { pushToast('A fire cannot burn on the water.'); return EVENT_FAIL; }
      inv.wood -= CRAFT.campfire.wood;
      inv.stone -= CRAFT.campfire.stone;
      state.campfires.push({ x: fx, y: fy, flicker: random() * Math.PI * 2 });
      burst(fx, fy, 12, '#ffb347', 90, 3, -60);
      pushToast('Campfire built. Its light keeps the wolves back.');
      return EVENT_CRAFT;
    }
    if (kind === 'torch') {
      if (p.torchLit) { pushToast('Your torch is already lit.'); return EVENT_FAIL; }
      if (inv.wood < CRAFT.torch.wood) { pushToast(`A torch needs ${CRAFT.torch.wood} wood.`); return EVENT_FAIL; }
      inv.wood -= CRAFT.torch.wood;
      p.torchLit = true;
      pushToast('Torch lit. Carry the light with you.');
      return EVENT_CRAFT;
    }
    // roast
    if (inv.berries < CRAFT.roast.berries) { pushToast(`Roasting needs ${CRAFT.roast.berries} berries.`); return EVENT_FAIL; }
    if (nearestFire(p.x, p.y) > 150) { pushToast('Roast berries at a campfire.'); return EVENT_FAIL; }
    inv.berries -= CRAFT.roast.berries;
    inv.meals += 1;
    state.stats.mealsCooked += 1;
    pushToast('Roast berries ready. Press Q to eat.');
    return EVENT_CRAFT;
  }

  function eat() {
    const inv = state.inventory;
    const p = state.player;
    if (inv.meals > 0) {
      inv.meals -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + CRAFT.roast.hunger);
      p.health = Math.min(PLAYER.maxHealth, p.health + CRAFT.roast.health);
      pushToast('You eat the roast berries. Warm and filling.');
      return EVENT_EAT;
    }
    if (inv.berries > 0) {
      inv.berries -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + BERRY_FOOD);
      pushToast('You eat a berry. A little less hungry.');
      return EVENT_EAT;
    }
    pushToast('Nothing to eat. Gather berries first.');
    return EVENT_FAIL;
  }

  function updateWolves(dt) {
    const p = state.player;
    let events = 0;
    for (const w of state.wolves) {
      if (w.biteTimer > 0) w.biteTimer -= dt;
      const d = distance(w.x, w.y, p.x, p.y);
      const fireD = nearestFire(w.x, w.y);
      const torchD = p.torchLit ? distance(w.x, w.y, p.x, p.y) : Infinity;
      if (w.state === 'scout') {
        // Daytime scout: circles far off, never attacks, watches.
        const want = 300;
        const ang = Math.atan2(w.y - p.y, w.x - p.x) + dt * 0.25;
        const tx = p.x + Math.cos(ang) * want;
        const ty = p.y + Math.sin(ang) * want;
        w.x += (tx - w.x) * Math.min(1, dt * 0.8);
        w.y += (ty - w.y) * Math.min(1, dt * 0.8);
        if (state.phase === PHASE_NIGHT) w.state = 'stalk';
        continue;
      }
      if (w.state === 'flee') {
        const ang = Math.atan2(w.y - p.y, w.x - p.x);
        w.x += Math.cos(ang) * WOLF.speed * 1.25 * dt;
        w.y += Math.sin(ang) * WOLF.speed * 1.25 * dt;
        if (w.x < 20 || w.x > WORLD.width - 20 || w.y < 20 || w.y > WORLD.height - 20) w.hp = 0;
        continue;
      }
      if (state.phase === PHASE_DAWN || state.phase === PHASE_DAY) { w.state = 'flee'; continue; }
      const nearFire = fireD < WOLF.fireKeepOut;
      const nearTorch = torchD < WOLF.torchKeepOut;
      if (nearFire || nearTorch) {
        // Circle the light, looking for an opening.
        let cx = p.x;
        let cy = p.y;
        let keepOut = WOLF.torchKeepOut;
        if (nearFire) {
          let bestD = Infinity;
          for (const f of state.campfires) {
            const d = distance(w.x, w.y, f.x, f.y);
            if (d < bestD) { bestD = d; cx = f.x; cy = f.y; }
          }
          keepOut = WOLF.fireKeepOut;
        }
        const ang = Math.atan2(w.y - cy, w.x - cx) + dt * 0.45;
        const tx = cx + Math.cos(ang) * (keepOut + 24);
        const ty = cy + Math.sin(ang) * (keepOut + 24);
        w.x += (tx - w.x) * Math.min(1, dt * 1.2);
        w.y += (ty - w.y) * Math.min(1, dt * 1.2);
        w.state = 'stalk';
        continue;
      }
      if (d < WOLF.chaseRange) {
        w.state = 'chase';
        const ang = Math.atan2(p.y - w.y, p.x - w.x);
        w.angle = ang;
        w.x += Math.cos(ang) * WOLF.speed * dt;
        w.y += Math.sin(ang) * WOLF.speed * dt;
        if (d < WOLF.attackRange && w.biteTimer <= 0 && p.invulnerable <= 0) {
          w.biteTimer = WOLF.biteCooldown;
          p.health -= WOLF.biteDamage;
          p.invulnerable = 0.8;
          events |= EVENT_HIT;
          const ka = Math.atan2(p.y - w.y, p.x - w.x);
          p.x += Math.cos(ka) * 22;
          p.y += Math.sin(ka) * 22;
          burst(p.x, p.y, 8, '#e84b3f', 130, 3, 200);
          pushToast('A wolf bites you!');
        }
      } else {
        w.state = 'stalk';
        const ang = Math.atan2(p.y - w.y, p.x - w.x);
        w.x += Math.cos(ang) * WOLF.stalkSpeed * dt;
        w.y += Math.sin(ang) * WOLF.stalkSpeed * dt;
      }
      if (w.hp <= WOLF.fleeHp) w.state = 'flee';
    }
    state.wolves = state.wolves.filter((w) => w.hp > 0);
    return events;
  }

  function updateDeer(dt) {
    const p = state.player;
    for (const d of state.deer) {
      d.bob += dt * 3;
      const dist = distance(d.x, d.y, p.x, p.y);
      if (d.state === 'flee') {
        const ang = Math.atan2(d.y - p.y, d.x - p.x);
        d.x += Math.cos(ang) * DEER.speed * 1.6 * dt;
        d.y += Math.sin(ang) * DEER.speed * 1.6 * dt;
        d.angle = ang;
        if (dist > 260) d.state = 'wander';
      } else if (dist < DEER.fleeRange) {
        d.state = 'flee';
      } else {
        d.fleeTimer -= dt;
        if (d.fleeTimer <= 0) {
          d.fleeTimer = 2 + random() * 4;
          d.angle = random() * Math.PI * 2;
        }
        d.x += Math.cos(d.angle) * DEER.speed * dt;
        d.y += Math.sin(d.angle) * DEER.speed * dt;
      }
      d.x = Math.max(24, Math.min(WORLD.width - 24, d.x));
      d.y = Math.max(24, Math.min(WORLD.height - 24, d.y));
    }
  }

  function updateParticles(dt) {
    for (const pt of state.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) { pt.active = false; continue; }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    // Campfire embers rise on their own.
    for (const f of state.campfires) {
      if (random() < dt * 14) {
        spawnParticle(f.x + (random() - 0.5) * 26, f.y - 6, (random() - 0.5) * 14, -34 - random() * 26, 0.8 + random() * 0.7, 2.5, '#ffb347', -30);
      }
    }
    for (const c of state.clouds) {
      c.x += c.speed * dt;
      if (c.x - c.size > WORLD.width) c.x = -c.size;
    }
    for (const f of state.fireflies) {
      f.phase += dt * f.speed;
      f.x += Math.cos(f.phase) * 12 * dt;
      f.y += Math.sin(f.phase * 1.3) * 10 * dt;
    }
    if (state.raining) {
      for (const d of state.rainDrops) {
        d.y += d.speed * dt;
        d.x -= d.speed * 0.18 * dt;
        if (d.y > WORLD.height) { d.y = -20; d.x = random() * WORLD.width; }
        if (d.x < -20) d.x = WORLD.width;
      }
    }
  }

  function updateRegrow(dt) {
    for (const t of state.trees) {
      if (!t.alive) {
        t.regrow -= dt;
        if (t.regrow <= 0) { t.alive = true; t.hits = TREE.hits; }
      }
    }
    for (const r of state.rocks) {
      if (!r.alive) {
        r.regrow -= dt;
        if (r.regrow <= 0) { r.alive = true; r.hits = ROCK.hits; }
      }
    }
    for (const b of state.bushes) {
      if (b.berries <= 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.berries = BUSH.berries;
      }
    }
  }

  /**
   * One fixed step. `input` is { mx, my, gather, actions, aim } where aim is a world-space
   * angle for the hatchet swing, or null to swing where the player faces. With `harmless` set
   * (the title screen's backdrop) the clock and the world move but nothing can hurt the player.
   */
  function step(dt, input, harmless) {
    let events = 0;
    if (state.over) return events;
    state.elapsed += dt;

    // --- the clock ---
    const prevPhase = state.phase;
    state.dayTime += dt;
    if (state.dayTime >= DAY.length) {
      state.dayTime -= DAY.length;
      state.day += 1;
      state.player.torchLit = false;
      if (random() < WEATHER.rainChancePerDay) {
        state.raining = true;
        state.rainTimer = WEATHER.rainSeconds;
      }
      pushToast(`Day ${state.day} dawns in Emberwood.`);
    }
    state.phase = phaseOf(state.dayTime);
    if (state.phase !== prevPhase) {
      if (state.phase === PHASE_NIGHT) {
        events |= EVENT_NIGHT;
        if (!harmless) {
          pushToast('Night falls. The wolves are coming — stay near the fire.');
          spawnNightWolves();
        }
      } else if (state.phase === PHASE_DAWN) {
        events |= EVENT_DAWN;
        if (!harmless) pushToast('Dawn breaks. You survived the night.');
      }
    }
    if (state.raining) {
      state.rainTimer -= dt;
      if (state.rainTimer <= 0) state.raining = false;
    }

    // --- the player ---
    const p = state.player;
    if (p.invulnerable > 0) p.invulnerable = Math.max(0, p.invulnerable - dt);
    if (p.swingTimer > 0) p.swingTimer = Math.max(0, p.swingTimer - dt);
    movePlayer(input.mx, input.my, dt);

    if (!harmless) {
      // Hunger, starvation and warmth.
      p.hunger = Math.max(0, p.hunger - DAY.hungerPerSecond * dt);
      const nearFire = nearestFire(p.x, p.y) < CRAFT.campfire.lightRadius;
      if (p.hunger <= 0) {
        p.health -= DAY.starvePerSecond * dt;
      } else if (p.hunger > 50) {
        p.health = Math.min(PLAYER.maxHealth, p.health + DAY.regenPerSecond * (nearFire ? 2 : 1) * dt);
      }
      if (p.health <= 0) {
        p.health = 0;
        state.over = true;
        return events | EVENT_OVER;
      }

      // Gathering (hold E) and the hatchet.
      if (input.gather) events |= gather(dt);
      else { p.gatherTarget = null; p.gatherProgress = 0; }
      if (input.actions & ACTION_ATTACK) events |= swing(input.aim);
      if (input.actions & ACTION_CRAFT_FIRE) events |= tryCraft('campfire');
      if (input.actions & ACTION_CRAFT_TORCH) events |= tryCraft('torch');
      if (input.actions & ACTION_CRAFT_ROAST) events |= tryCraft('roast');
      if (input.actions & ACTION_EAT) events |= eat();
    }

    // --- the world ---
    if (!state.scoutSpawned && state.day === 1 && !harmless) {
      state.scoutSpawned = true;
      const ang = random() * Math.PI * 2;
      spawnWolf(p.x + Math.cos(ang) * 420, p.y + Math.sin(ang) * 300, true);
      pushToast('Something watches from the treeline…');
    }
    events |= updateWolves(dt);
    updateDeer(dt);
    updateParticles(dt);
    updateRegrow(dt);

    // Toasts fade.
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      state.toasts[i].ttl -= dt;
      if (state.toasts[i].ttl <= 0) state.toasts.splice(i, 1);
    }

    // --- the camera follows the player, clamped to the world ---
    const tx = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2));
    const ty = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2));
    const k = Math.min(1, dt * 6);
    state.camera.x += (tx - state.camera.x) * k;
    state.camera.y += (ty - state.camera.y) * k;

    return events;
  }

  reset();
  return {
    state, reset, step, lightLevel, nearestFire, nearestResource, isNight, phaseOf,
    spawnWolf, pushToast,
  };
}
