// Emberwood — staged screenshots. Each shot composes the world into one
// fixed, readable frame: the player mid-action, the HUD legible, and the
// threat on screen. Deterministic: same seed, same frame.
import { addToast } from './world.js';

function placePlayer(world, x, y, facing) {
  world.player.x = x;
  world.player.y = y;
  world.player.facing = facing;
}

function setTime(world, day, time) {
  world.day = day;
  world.time = time;
}

function addWolf(world, x, y, state) {
  world.wolves.push({ x, y, state, biteAt: 0, growlAt: 0, seed: 0.25 });
}

function findNode(world, kind, nearX, nearY) {
  let best = null;
  let bestD = Infinity;
  for (const node of world.nodes) {
    if (node.kind !== kind) continue;
    const d = Math.hypot(node.x - nearX, node.y - nearY);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

export function setupShot(world, name) {
  const p = world.player;
  if (name === 'day') {
    // Day one, mid-morning: the player chopping a tree, a scout wolf
    // watching from the treeline, a deer grazing nearby.
    setTime(world, 1, 58);
    const tree = findNode(world, 'tree', 880, 560);
    placePlayer(world, tree.x - 44, tree.y + 26, 0.1);
    world.gather = { node: tree, progress: 0.55 };
    world.inv.wood = 12;
    world.inv.stone = 6;
    world.inv.berry = 4;
    p.health = 100;
    p.hunger = 82;
    // Scout wolf, placed relative to the player so it is in frame.
    addWolf(world, p.x + 330, p.y - 190, 'scout');
    addToast(world, 'Gather wood and stone, then build a campfire before dark.', 6);
  } else if (name === 'night') {
    // Night one: the campfire burns, two wolves pace at the edge of the
    // light, the torch is lit, the moon is up.
    setTime(world, 1, 172);
    placePlayer(world, 880, 560, -Math.PI / 2);
    world.campfire = { x: 880, y: 480, fuel: 200, lit: true };
    p.torchTime = 40;
    world.inv.wood = 8;
    world.inv.stone = 2;
    world.inv.berry = 6;
    world.inv.meal = 1;
    p.health = 88;
    p.hunger = 55;
    addWolf(world, 880, 300, 'stalk');
    addWolf(world, 1080, 660, 'stalk');
    addToast(world, 'Night falls. The wolves are coming — stay near the light.', 6);
  } else if (name === 'craft') {
    // Dusk, day two: a full pack, the fire lit, a roast just finished,
    // a wolf testing the light.
    setTime(world, 2, 132);
    placePlayer(world, 880, 560, -Math.PI / 2);
    world.campfire = { x: 880, y: 480, fuel: 180, lit: true };
    world.inv.wood = 18;
    world.inv.stone = 10;
    world.inv.berry = 12;
    world.inv.meal = 2;
    p.health = 96;
    p.hunger = 71;
    addWolf(world, 700, 320, 'stalk');
    addToast(world, 'Roast berries ready. Press Q to eat.', 6);
  } else if (name === 'dawn') {
    // Dawn of day three: the fire burns low, the deer return, the night
    // is survived.
    setTime(world, 3, 8);
    placePlayer(world, 880, 560, -Math.PI / 2);
    world.campfire = { x: 880, y: 480, fuel: 22, lit: true };
    world.inv.wood = 6;
    world.inv.stone = 4;
    world.inv.berry = 9;
    world.inv.meal = 1;
    p.health = 92;
    p.hunger = 64;
    addToast(world, 'Dawn breaks. You survived the night.', 6);
  } else {
    setTime(world, 1, 58);
    addToast(world, 'Emberwood — survive the long night.', 5);
  }
}

export const SHOT_NAMES = ['day', 'night', 'craft', 'dawn'];
