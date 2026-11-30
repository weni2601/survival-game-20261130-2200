// Emberwood — shared tuning constants. One place for every number the
// game balances on, so a tweak never means hunting through the logic.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 1760;
export const WORLD_H = 1000;

// A full day is 200 seconds: dawn, day, dusk, night.
export const DAY_LENGTH = 200;
export const PHASES = [
  { name: 'dawn', from: 0, to: 20 },
  { name: 'day', from: 20, to: 110 },
  { name: 'dusk', from: 110, to: 150 },
  { name: 'night', from: 150, to: 200 },
];

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 14;
export const GATHER_RANGE = 52;
export const GATHER_TIME = 0.9;

export const COSTS = {
  campfire: { wood: 5, stone: 3 },
  torch: { wood: 2 },
  roast: { berry: 3 },
};
export const FIRE_LIGHT_RADIUS = 200;
export const FIRE_SAFE_RADIUS = 150;
export const TORCH_LIGHT_RADIUS = 95;
export const TORCH_SECONDS = 45;
export const FIRE_FUEL_SECONDS = 240;

export const WOLF_STALK_SPEED = 118;
export const WOLF_CHASE_SPEED = 168;
export const WOLF_BITE_DAMAGE = 8;
export const WOLF_BITE_COOLDOWN = 1.2;

export const HUNGER_DRAIN_PER_SEC = 0.32;
export const HUNGER_STARVE_DAMAGE_PER_SEC = 1.6;
export const HEALTH_REGEN_PER_SEC = 1.1;
export const MEAL_HUNGER = 35;
export const BERRY_HUNGER = 12;

// The seed every staged screenshot and every deterministic run uses.
export const DEFAULT_SEED = 7;

export const COLORS = {
  grassA: '#4d7a3a',
  grassB: '#557f40',
  dirt: '#8a6b46',
  pond: '#3f6d8e',
  pondEdge: '#6d9cbd',
  trunk: '#6b4a2f',
  leaf: '#2f6b2a',
  leafLight: '#3f8a35',
  rock: '#8d8d94',
  rockDark: '#6f6f77',
  berryBush: '#2c5c2f',
  berry: '#d84a6a',
  playerShirt: '#c96f2e',
  playerSkin: '#e8b98a',
  playerHat: '#7a4a22',
  wolf: '#5a5f6b',
  wolfDark: '#3c4048',
  deer: '#a9804f',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireEdge: '#e84a1f',
  hudPanel: 'rgba(24, 18, 10, 0.72)',
  hudText: '#f2e6c8',
};
