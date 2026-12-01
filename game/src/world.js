// The island: terrain tiles, the day/night clock and the weather.
import { CONFIG } from './config.js';
import { makeRng, range, intRange } from './random.js';

export const TILE = { WATER: 0, SAND: 1, GRASS: 2, FOREST: 3, ROCK: 4 };

export function createWorld(seed) {
  const rng = makeRng(seed);
  const n = CONFIG.worldTiles;
  const tiles = new Uint8Array(n * n);
  const cx = n / 2, cy = n / 2;
  // Island blob: distance falloff plus noise so the shore is not a circle.
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = (x - cx) / (n * 0.46), dy = (y - cy) / (n * 0.46);
      const d = Math.sqrt(dx * dx + dy * dy) + (rng() - 0.5) * 0.16;
      let t = TILE.WATER;
      if (d < 0.98) t = TILE.SAND;
      if (d < 0.86) t = TILE.GRASS;
      if (d < 0.72 && rng() < 0.34) t = TILE.FOREST;
      if (d < 0.5 && rng() < 0.1) t = TILE.ROCK;
      tiles[y * n + x] = t;
    }
  }
  const world = {
    tiles, size: n, seed,
    clock: 0.12,          // 0..1 through the cycle; starts in the morning
    day: 1,
    raining: false,
    rainTimer: 0,
    isNight() {
      return world.clock > (1 - CONFIG.nightShare);
    },
    // 0 at noon, 1 at deep night: drives the light overlay and wolf spawns.
    darkness() {
      const nightStart = 1 - CONFIG.nightShare;
      if (world.clock < nightStart - 0.06) return 0;
      if (world.clock < nightStart) return (world.clock - (nightStart - 0.06)) / 0.06 * 0.55;
      const into = (world.clock - nightStart) / CONFIG.nightShare;
      if (into < 0.12) return 0.55 + into / 0.12 * 0.45;
      if (into > 0.88) return 1 - (into - 0.88) / 0.12;
      return 1;
    },
    tileAt(tx, ty) {
      if (tx < 0 || ty < 0 || tx >= n || ty >= n) return TILE.WATER;
      return tiles[ty * n + tx];
    },
    walkablePx(x, y) {
      const t = world.tileAt(Math.floor(x / CONFIG.tileSize), Math.floor(y / CONFIG.tileSize));
      return t !== TILE.WATER;
    },
    update(dt, rngLive) {
      world.clock += dt / CONFIG.dayLengthSec;
      if (world.clock >= 1) { world.clock -= 1; world.day++; }
      if (world.raining) {
        world.rainTimer -= dt;
        if (world.rainTimer <= 0) world.raining = false;
      } else if (rngLive() < dt / CONFIG.dayLengthSec * CONFIG.rainChancePerCycle * 4) {
        world.raining = true;
        world.rainTimer = range(rngLive, 12, 30);
      }
    },
  };
  return world;
}

// Scatter gather nodes on land tiles: pines give wood, berry bushes give
// berries, boulders give stone, reed beds give fiber.
export function scatterNodes(world, rng) {
  const nodes = [];
  const n = world.size;
  const ts = CONFIG.tileSize;
  for (let y = 2; y < n - 2; y++) {
    for (let x = 2; x < n - 2; x++) {
      const t = world.tileAt(x, y);
      if (t === TILE.WATER) continue;
      const roll = rng();
      let kind = null;
      if (t === TILE.FOREST && roll < 0.5) kind = 'pine';
      else if (t === TILE.GRASS && roll < 0.1) kind = 'berry';
      else if (t === TILE.ROCK && roll < 0.55) kind = 'boulder';
      else if (t === TILE.SAND && roll < 0.09) kind = 'reeds';
      else if (t === TILE.GRASS && roll < 0.16) kind = 'pine';
      if (!kind) continue;
      nodes.push({
        kind,
        x: x * ts + ts / 2 + range(rng, -8, 8),
        y: y * ts + ts / 2 + range(rng, -8, 8),
        hp: kind === 'pine' ? 3 : kind === 'boulder' ? 4 : 2,
        maxHp: kind === 'pine' ? 3 : kind === 'boulder' ? 4 : 2,
        regrow: 0,
        sway: range(rng, 0, Math.PI * 2),
      });
    }
  }
  return nodes;
}
