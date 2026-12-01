// The night threat: ember wolves hunt after dark and fear open flame.
import { CONFIG } from './config.js';
import { hurtPlayer } from './player.js';
import { range } from './random.js';

export function createWolf(x, y) {
  return { x, y, vx: 0, vy: 0, facing: 1, walkPhase: 0, biteCd: 0, hp: 3, flee: 0 };
}

// Where firelight makes the ground safe: lit campfires and a held torch.
export function safeZones(state) {
  const zones = [];
  for (const b of state.buildings) {
    if (b.kind === 'campfire' && b.lit) zones.push({ x: b.x, y: b.y, r: CONFIG.campfireSafeRadius });
  }
  if (state.torchLit) zones.push({ x: state.player.x, y: state.player.y, r: CONFIG.torchSafeRadius });
  return zones;
}

export function updateThreats(state, dt, rng) {
  const { world, player, wolves } = state;
  const dark = world.darkness();
  // Wolves arrive with the dark and thin out toward dawn.
  const wanted = dark > 0.7 ? 2 + Math.floor(world.day / 2) : dark > 0.35 ? 1 : 0;
  if (wolves.length < wanted && rng() < dt * 0.5) {
    const a = rng() * Math.PI * 2;
    wolves.push(createWolf(player.x + Math.cos(a) * 520, player.y + Math.sin(a) * 520));
  }
  if (dark < 0.2) wolves.length = 0;

  const zones = safeZones(state);
  for (const w of wolves) {
    w.biteCd = Math.max(0, w.biteCd - dt);
    w.flee = Math.max(0, w.flee - dt);
    let tx = player.x, ty = player.y;
    // A wolf will not cross firelight: it circles the ring instead.
    for (const z of zones) {
      const d = Math.hypot(w.x - z.x, w.y - z.y);
      if (d < z.r + 14) {
        const away = Math.atan2(w.y - z.y, w.x - z.x) + 0.9;
        tx = z.x + Math.cos(away) * (z.r + 26);
        ty = z.y + Math.sin(away) * (z.r + 26);
        w.flee = 0.4;
      }
    }
    const dx = tx - w.x, dy = ty - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = CONFIG.wolfSpeed * (w.flee > 0 ? 1.15 : 1);
    w.x += (dx / dist) * speed * dt;
    w.y += (dy / dist) * speed * dt;
    w.facing = dx >= 0 ? 1 : -1;
    w.walkPhase += dt * 10;
    const pd = Math.hypot(player.x - w.x, player.y - w.y);
    if (pd < 30 && w.biteCd <= 0 && w.flee <= 0) {
      w.biteCd = CONFIG.wolfBiteCooldownSec;
      hurtPlayer(player, CONFIG.wolfDamage);
      state.floaters.push({ x: player.x, y: player.y - 34, text: '-' + CONFIG.wolfDamage + ' HP', t: 0, bad: true });
    }
  }
  // Player can fight back: swing with Space near a wolf.
  if (state.input.justPressed('Space')) {
    for (const w of wolves) {
      if (Math.hypot(player.x - w.x, player.y - w.y) < 52) {
        w.hp -= 1;
        w.flee = 0.8;
        w.x += (w.x - player.x) * 0.4;
        w.y += (w.y - player.y) * 0.4;
      }
    }
    player.gatherSwing = 0.28;
  }
  state.wolves = wolves.filter((w) => w.hp > 0);
}
