// The survivor: movement, health and hunger, and what the body does to itself.
import { CONFIG } from './config.js';

export function createPlayer(world) {
  const ts = CONFIG.tileSize;
  const cx = (world.size / 2) * ts, cy = (world.size / 2) * ts;
  return {
    x: cx, y: cy,
    vx: 0, vy: 0,
    facing: 1,          // 1 right, -1 left (sprite flip)
    walkPhase: 0,
    health: 100, maxHealth: 100,
    hunger: 82, maxHunger: 100,
    gatherSwing: 0,     // seconds left in the swing animation
    hurtFlash: 0,
    dead: false,
  };
}

export function updatePlayer(player, world, input, dt, buildings = []) {
  let mx = 0, my = 0;
  if (input.down('KeyA') || input.down('ArrowLeft')) mx -= 1;
  if (input.down('KeyD') || input.down('ArrowRight')) mx += 1;
  if (input.down('KeyW') || input.down('ArrowUp')) my -= 1;
  if (input.down('KeyS') || input.down('ArrowDown')) my += 1;
  const len = Math.hypot(mx, my) || 1;
  const speed = CONFIG.playerSpeed * (player.hunger <= 0 ? 0.72 : 1);
  const nx = player.x + (mx / len) * speed * dt;
  const ny = player.y + (my / len) * speed * dt;
  // Slide along the shore instead of sticking to it.
  if (world.walkablePx(nx, player.y)) player.x = nx;
  if (world.walkablePx(player.x, ny)) player.y = ny;
  if (mx !== 0) player.facing = mx > 0 ? 1 : -1;
  if (mx !== 0 || my !== 0) player.walkPhase += dt * 9;
  player.gatherSwing = Math.max(0, player.gatherSwing - dt);
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);

  // Resting under a lean-to roof steadies the body: hunger drains slower.
  const sheltered = buildings.some((b) => b.kind === 'tent' && Math.hypot(b.x - player.x, b.y - player.y) < 80);
  player.hunger = Math.max(0, player.hunger - CONFIG.hungerDrainPerSec * (sheltered ? 0.55 : 1) * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - CONFIG.starveDamagePerSec * dt);
  } else if (player.hunger > 55 && player.health < player.maxHealth) {
    player.health = Math.min(player.maxHealth, player.health + 0.9 * dt);
  }
  if (player.health <= 0) player.dead = true;
}

export function hurtPlayer(player, amount) {
  player.health = Math.max(0, player.health - amount);
  player.hurtFlash = 0.35;
  if (player.health <= 0) player.dead = true;
}
