// Every tuning number and colour in one place. The world is 1760x1000 logical units; the
// camera shows a 1280x720 window of it and follows the player, so the danger is always in
// view before it arrives. The renderer scales the window to the browser size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 1760, height: 1000 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 210,
  swingRange: 78,
  swingDamage: 25,
  swingCooldown: 0.35,
  gatherRange: 64,
  chopTime: 0.55,
  maxHealth: 100,
  maxHunger: 100,
};

export const DAY = {
  /** Seconds in one full day/night cycle. */
  length: 200,
  dawn: 30,
  day: 110,
  dusk: 25,
  night: 35,
  /** Hunger lost per second while awake. */
  hungerPerSecond: 0.55,
  /** Health lost per second while starving, and regained per second while fed and warm. */
  starvePerSecond: 2.5,
  regenPerSecond: 1.6,
};

export const TREE = { hits: 3, woodPerHit: 2, regrowSeconds: 90 };
export const ROCK = { hits: 3, stonePerHit: 2, regrowSeconds: 150 };
export const BUSH = { berries: 3, regrowSeconds: 60 };

export const CRAFT = {
  campfire: { wood: 5, stone: 3, lightRadius: 270, label: 'Campfire' },
  torch: { wood: 2, lightRadius: 130, label: 'Torch' },
  roast: { berries: 3, hunger: 45, health: 5, label: 'Roast berries' },
};
export const BERRY_FOOD = 10;

export const WOLF = {
  hp: 50,
  speed: 165,
  stalkSpeed: 70,
  chaseRange: 330,
  attackRange: 34,
  biteDamage: 10,
  biteCooldown: 0.9,
  /** How close a wolf dares to come to a campfire's light. */
  fireKeepOut: 250,
  /** How close a wolf dares to come to a lit torch. */
  torchKeepOut: 95,
  fleeHp: 15,
};

export const DEER = { speed: 90, fleeRange: 130 };

/** How many of each thing the world starts with. */
export const WORLD_GEN = { trees: 38, rocks: 16, bushes: 16, deer: 3, flowers: 60 };

export const WEATHER = { rainChancePerDay: 0.3, rainSeconds: 28 };

export const PALETTE = {
  backdrop: '#0d0f14',
  grassDay: '#5d8a4a',
  grassNight: '#1d2b33',
  grassDry: '#7d9a52',
  dirt: '#8a6b4a',
  dirtDark: '#6b5138',
  water: '#3f7d9e',
  waterNight: '#1c3d52',
  pine: '#2c5a34',
  pineDark: '#1e4025',
  oak: '#4a7a35',
  oakTrunk: '#6b4a2f',
  rock: '#8d9299',
  rockDark: '#6e737a',
  berry: '#c94f6d',
  bush: '#3f7038',
  flower: '#e8b84b',
  player: '#e8a34c',
  playerHood: '#7a4a2b',
  wolf: '#79808f',
  wolfDark: '#4a505c',
  wolfEye: '#ff5a45',
  deer: '#a9805a',
  fireCore: '#ffd23f',
  fireMid: '#ff7b2f',
  fireEdge: '#e84b1f',
  ember: '#ffb347',
  hudPanel: 'rgba(16, 20, 26, 0.78)',
  hudBorder: '#3a4556',
  text: '#f2ead8',
  muted: '#b8b09a',
  health: '#e84b3f',
  hunger: '#e8a34c',
  gold: '#f2c94c',
  nightOverlay: 'rgba(8, 12, 34, 0.55)',
  duskOverlay: 'rgba(58, 24, 40, 0.28)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberwood.best-days';
