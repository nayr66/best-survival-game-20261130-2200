// Rendering: the island, its creatures and a HUD carved from the same wood.
import { CONFIG } from './config.js';
import { TILE } from './world.js';
import { ITEM_NAMES } from './inventory.js';
import { RECIPES, canCraft } from './crafting.js';

const TILE_COLORS = ['#2e6f8e', '#d9c48f', '#7fae56', '#5d8a44', '#8d8d94'];
const ITEM_ICONS = { wood: '🪵', berry: '🫐', stone: '🪨', fiber: '🌾', axe: '🪓', torch: '🔥', bandage: '🩹', meal: '🍲' };
const VIEW = 2.05; // camera zoom: the survivor and the wolves read at a glance

export function drawGame(ctx, state, W, H) {
  const { world, player } = state;
  const ts = CONFIG.tileSize;
  const vw = W / VIEW, vh = H / VIEW;
  const camX = clamp(player.x - vw / 2, 0, world.size * ts - vw);
  const camY = clamp(player.y - vh / 2, 0, world.size * ts - vh);
  ctx.fillStyle = TILE_COLORS[0];
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.scale(VIEW, VIEW);

  // Terrain.
  const x0 = Math.max(0, Math.floor(camX / ts)), y0 = Math.max(0, Math.floor(camY / ts));
  const x1 = Math.min(world.size - 1, x0 + Math.ceil(vw / ts) + 1);
  const y1 = Math.min(world.size - 1, y0 + Math.ceil(vh / ts) + 1);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = world.tileAt(x, y);
      ctx.fillStyle = TILE_COLORS[t];
      ctx.fillRect(x * ts - camX, y * ts - camY, ts + 1, ts + 1);
      if (t === TILE.WATER && ((x * 7 + y * 13) % 5 === 0)) {
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x * ts - camX + 8, y * ts - camY + 18, 16, 3);
      }
      if (t === TILE.GRASS && ((x * 11 + y * 5) % 4 === 0)) {
        ctx.fillStyle = 'rgba(0,0,0,0.07)';
        ctx.fillRect(x * ts - camX + 10, y * ts - camY + 12, 4, 10);
        ctx.fillRect(x * ts - camX + 24, y * ts - camY + 22, 4, 10);
      }
      if (t === TILE.GRASS && ((x * 17 + y * 29) % 9 === 0)) {
        // Wildflowers: a bright dab of color so the meadow reads alive.
        const fx = x * ts - camX + 14 + ((x * 7) % 12), fy = y * ts - camY + 16 + ((y * 11) % 10);
        ctx.fillStyle = '#e86a92';
        ctx.beginPath(); ctx.arc(fx, fy, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath(); ctx.arc(fx + 8, fy + 5, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff3f8';
        ctx.beginPath(); ctx.arc(fx + 3, fy + 9, 2.4, 0, Math.PI * 2); ctx.fill();
      }
      if (t === TILE.GRASS && ((x * 13 + y * 7) % 11 === 0)) {
        ctx.fillStyle = 'rgba(30,80,30,0.16)';
        ctx.fillRect(x * ts - camX, y * ts - camY, ts + 1, ts + 1);
      }
    }
  }

  // Gather nodes, drawn back to front with everything else by y.
  const drawables = [];
  for (const nd of state.nodes) if (nd.hp > 0) drawables.push({ y: nd.y, fn: () => drawNode(ctx, nd, camX, camY, state.time) });
  for (const b of state.buildings) drawables.push({ y: b.y, fn: () => drawBuilding(ctx, b, camX, camY, state.time) });
  for (const w of state.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, w, camX, camY) });
  drawables.push({ y: player.y, fn: () => drawPlayer(ctx, player, camX, camY, state) });
  drawables.sort((a, b) => a.y - b.y).forEach((d) => d.fn());

  // Gather highlight ring on the targeted node.
  if (state.gatherTarget) {
    const nd = state.gatherTarget;
    ctx.strokeStyle = '#ffe9a3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nd.x - camX, nd.y - camY, 24, 0, Math.PI * 2);
    ctx.stroke();
    if (state.gatherProgress > 0) {
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(nd.x - camX, nd.y - camY, 28, -Math.PI / 2, -Math.PI / 2 + state.gatherProgress / 0.55 * Math.PI * 2);
      ctx.stroke();
    }
  }

  // Night overlay with firelight cut out.
  const dark = world.darkness();
  if (dark > 0.02) {
    ctx.fillStyle = `rgba(10,14,38,${(dark * 0.72).toFixed(3)})`;
    ctx.fillRect(0, 0, vw, vh);
    ctx.globalCompositeOperation = 'lighter';
    for (const b of state.buildings) {
      if (b.kind === 'campfire' && b.lit) glow(ctx, b.x - camX, b.y - camY, 150, dark);
    }
    if (state.torchLit) glow(ctx, player.x - camX, player.y - camY, 100, dark);
    ctx.globalCompositeOperation = 'source-over';
  }

  // Floating pickup/damage text: big, outlined, readable at thumbnail size.
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20,12,4,0.85)';
  for (const f of state.floaters) {
    ctx.strokeText(f.text, f.x - camX, f.y - camY - f.t * 26);
    ctx.fillStyle = f.bad ? '#ff6b57' : '#ffe9a3';
    ctx.fillText(f.text, f.x - camX, f.y - camY - f.t * 26);
  }
  ctx.restore();

  if (world.raining) drawRain(ctx, W, H, state.time);
  drawHud(ctx, state, W, H);
  if (state.craftOpen) drawCraftMenu(ctx, state, W, H);
  if (player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200,30,20,${(player.hurtFlash * 0.5).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function glow(ctx, x, y, r, dark) {
  const g = ctx.createRadialGradient(x, y, 6, x, y, r);
  g.addColorStop(0, `rgba(255,180,80,${0.5 * dark})`);
  g.addColorStop(1, 'rgba(255,140,40,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawRain(ctx, W, H, time) {
  ctx.strokeStyle = 'rgba(180,205,255,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137 + time * 420) % (W + 40)) - 20;
    const y = ((i * 251 + time * 640) % (H + 40)) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 16);
  }
  ctx.stroke();
}

function drawNode(ctx, nd, camX, camY, time) {
  const x = nd.x - camX, y = nd.y - camY;
  const sway = Math.sin(time * 1.6 + nd.sway) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 8, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
  if (nd.kind === 'pine') {
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(x - 5, y - 6, 10, 18);
    ctx.fillStyle = '#2f6b35';
    for (let i = 0; i < 3; i++) {
      const w = 38 - i * 8, yy = y - 8 - i * 15;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + sway * (i + 1) * 0.4, yy);
      ctx.lineTo(x + w / 2 + sway * (i + 1) * 0.4, yy);
      ctx.lineTo(x + sway * (i + 1) * 0.4, yy - 24);
      ctx.closePath(); ctx.fill();
    }
  } else if (nd.kind === 'berry') {
    ctx.fillStyle = '#3f7d3a';
    ctx.beginPath(); ctx.arc(x, y - 5, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5b4bd6';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(i * 1.1 + nd.sway) * 11, y - 5 + Math.sin(i * 1.7) * 8, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (nd.kind === 'boulder') {
    ctx.fillStyle = '#7c7c86';
    ctx.beginPath();
    ctx.moveTo(x - 19, y + 9); ctx.lineTo(x - 12, y - 14); ctx.lineTo(x + 10, y - 19);
    ctx.lineTo(x + 20, y + 2); ctx.lineTo(x + 14, y + 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.moveTo(x - 12, y - 14); ctx.lineTo(x + 10, y - 19); ctx.lineTo(x + 5, y - 5); ctx.closePath(); ctx.fill();
  } else {
    ctx.strokeStyle = '#c9b458';
    ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 5, y + 8);
      ctx.quadraticCurveTo(x + i * 5 + sway, y - 6, x + i * 6 + sway * 1.6, y - 16);
      ctx.stroke();
    }
  }
  if (nd.hp < nd.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 14, y - 34, 28, 5);
    ctx.fillStyle = '#8be06b';
    ctx.fillRect(x - 14, y - 34, 28 * (nd.hp / nd.maxHp), 5);
  }
}

function drawBuilding(ctx, b, camX, camY, time) {
  const x = b.x - camX, y = b.y - camY;
  if (b.kind === 'campfire') {
    ctx.fillStyle = '#5a4632';
    ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a8a92';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 18, y + Math.sin(a) * 18, 6, 0, Math.PI * 2); ctx.fill();
    }
    // Smoke puffs drifting up: the camp reads lived-in from far away.
    for (let i = 0; i < 3; i++) {
      const ph = ((time * 0.35 + i * 0.33) % 1);
      ctx.fillStyle = `rgba(200,200,210,${(0.35 * (1 - ph)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x + Math.sin(ph * 6 + i * 2) * 6, y - 30 - ph * 46, 5 + ph * 9, 0, Math.PI * 2);
      ctx.fill();
    }
    const fl = 1 + Math.sin(time * 9 + x) * 0.18;
    ctx.fillStyle = '#ff8c2e';
    ctx.beginPath(); ctx.moveTo(x - 14, y + 6); ctx.quadraticCurveTo(x, y - 46 * fl, x + 14, y + 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.moveTo(x - 8, y + 5); ctx.quadraticCurveTo(x, y - 27 * fl, x + 8, y + 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.moveTo(x - 3.5, y + 4); ctx.quadraticCurveTo(x, y - 14 * fl, x + 3.5, y + 4); ctx.closePath(); ctx.fill();
    // Sparks: tiny embers riding the heat.
    ctx.fillStyle = '#ffb02e';
    for (let i = 0; i < 4; i++) {
      const ph = ((time * 0.8 + i * 0.27) % 1);
      ctx.beginPath();
      ctx.arc(x + Math.sin(i * 3.7 + ph * 9) * 9, y - 12 - ph * 34, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (b.kind === 'tent') {
    // A lean-to shelter: canvas triangle, dark doorway, guy ropes.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(x, y + 14, 30, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a8834f';
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 14); ctx.lineTo(x, y - 30); ctx.lineTo(x + 30, y + 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c19a5e';
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 14); ctx.lineTo(x, y - 30); ctx.lineTo(x + 6, y + 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2c1e10';
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 14); ctx.lineTo(x, y - 8); ctx.lineTo(x + 8, y + 14);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5d4429'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - 30); ctx.lineTo(x, y - 38); ctx.stroke();
    ctx.fillStyle = '#e0483c';
    ctx.fillRect(x, y - 38, 9, 5);
  } else if (b.kind === 'wall') {
    ctx.fillStyle = '#7a5a36';
    ctx.fillRect(x - 22, y - 26, 44, 34);
    ctx.fillStyle = '#966f42';
    ctx.fillRect(x - 22, y - 26, 44, 7);
    ctx.fillRect(x - 22, y - 9, 44, 5);
    ctx.fillRect(x - 22, y + 2, 44, 5);
    ctx.fillStyle = '#5d4429';
    ctx.fillRect(x - 22, y - 26, 5, 34);
    ctx.fillRect(x + 17, y - 26, 5, 34);
  }
}

function drawPlayer(ctx, p, camX, camY, state) {
  const x = p.x - camX, y = p.y - camY;
  const S = 1.45; // the survivor reads big and clear at thumbnail size
  const step = Math.sin(p.walkPhase) * 3 * S;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(x, y + 16 * S, 15 * S, 6 * S, 0, 0, Math.PI * 2); ctx.fill();
  // Backpack behind the coat, then legs, tunic, head: a survivor mid-journey.
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(x - p.facing * 12 * S - 5 * S, y - 12 * S, 10 * S, 14 * S);
  ctx.fillStyle = '#4a3a2c';
  ctx.fillRect(x - 8 * S + step * 0.4, y + 5 * S, 6 * S, 11 * S);
  ctx.fillRect(x + 2 * S - step * 0.4, y + 5 * S, 6 * S, 11 * S);
  ctx.fillStyle = '#c2512f';
  ctx.fillRect(x - 9 * S, y - 13 * S, 18 * S, 20 * S);
  ctx.fillStyle = '#8a3a24';
  ctx.fillRect(x - 9 * S, y + 2 * S, 18 * S, 4 * S);
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(x, y - 20 * S, 8.5 * S, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath(); ctx.arc(x, y - 23 * S, 8.5 * S, Math.PI, Math.PI * 2); ctx.fill();
  // Scarf: a bright band so the survivor pops against the green.
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(x - 7 * S, y - 14 * S, 14 * S, 3.5 * S);
  // Arm + tool swing while gathering or fighting; the stone axe shows in hand.
  const swing = p.gatherSwing > 0 ? Math.sin((0.28 - p.gatherSwing) / 0.28 * Math.PI) * 0.9 : 0;
  const hx = x + p.facing * (14 + swing * 7) * S, hy = y - (2 + swing * 9) * S;
  ctx.strokeStyle = '#f0c297';
  ctx.lineWidth = 4 * S;
  ctx.beginPath();
  ctx.moveTo(x + p.facing * 8 * S, y - 8 * S);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  if (state.inventory.has('axe') && !state.torchLit) {
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3 * S;
    ctx.beginPath(); ctx.moveTo(hx, hy + 6 * S); ctx.lineTo(hx + p.facing * 3 * S, hy - 8 * S); ctx.stroke();
    ctx.fillStyle = '#c8c8d2';
    ctx.fillRect(hx + p.facing * 3 * S - 2 * S, hy - 12 * S, 8 * S, 6 * S);
  }
  if (state.torchLit) {
    const tx = x + p.facing * 16 * S, ty = y - 14 * S;
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3 * S;
    ctx.beginPath(); ctx.moveTo(tx, ty + 10 * S); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath(); ctx.arc(tx, ty - 3 * S, 5.5 * S, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(tx, ty - 4 * S, 3 * S, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWolf(ctx, w, camX, camY) {
  const x = w.x - camX, y = w.y - camY;
  const S = 1.35; // ember wolves loom: a threat you can read at a glance
  const step = Math.sin(w.walkPhase) * 3 * S;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y + 14 * S, 24 * S, 7 * S, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a4658';
  ctx.fillRect(x - 21 * S, y - 9 * S, 42 * S, 17 * S);             // body
  ctx.fillRect(x + w.facing * 15 * S, y - 18 * S, 16 * S, 13 * S); // head
  ctx.fillRect(x + w.facing * 17 * S, y - 24 * S, 4 * S, 7 * S);   // ear
  ctx.fillRect(x - w.facing * 30 * S, y - 15 * S, 10 * S, 6 * S);  // tail
  // Raised hackles along the back: a jagged ridge that reads as danger.
  ctx.fillStyle = '#35323f';
  for (let i = 0; i < 5; i++) {
    const hx = x - 18 * S + i * 8 * S;
    ctx.beginPath();
    ctx.moveTo(hx, y - 9 * S); ctx.lineTo(hx + 4 * S, y - 16 * S); ctx.lineTo(hx + 8 * S, y - 9 * S);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(x - 16 * S + step * 0.5, y + 6 * S, 6 * S, 11 * S);
  ctx.fillRect(x + 10 * S - step * 0.5, y + 6 * S, 6 * S, 11 * S);
  // Ember eyes: a glowing halo around a hot core, unmistakable in the dark.
  const ex = x + w.facing * 25 * S, ey = y - 12 * S;
  const halo = ctx.createRadialGradient(ex, ey, 1, ex, ey, 9 * S);
  halo.addColorStop(0, 'rgba(255,120,40,0.55)');
  halo.addColorStop(1, 'rgba(255,80,20,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(ex, ey, 9 * S, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath(); ctx.arc(ex, ey, 3.4 * S, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff3b1f';
  ctx.beginPath(); ctx.arc(ex, ey, 1.9 * S, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8e2d0';                        // fangs
  ctx.fillRect(x + w.facing * 27 * S, y - 6 * S, 2.5 * S, 4.5 * S);
  ctx.fillRect(x + w.facing * 23 * S, y - 6 * S, 2 * S, 3.5 * S);
}

function drawHud(ctx, state, W, H) {
  const { player, world, inventory } = state;
  // Wooden panel, bottom-left: health and hunger bars.
  panel(ctx, 14, H - 104, 300, 90);
  bar(ctx, 26, H - 92, 220, 20, player.health / player.maxHealth, '#e0483c', '♥ HEALTH ' + Math.ceil(player.health));
  bar(ctx, 26, H - 64, 220, 20, player.hunger / player.maxHunger, '#e08a3c', '🍗 HUNGER ' + Math.ceil(player.hunger));
  ctx.fillStyle = '#f3e2c2';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.raining ? '🌧 Rain' : '', 26, H - 24);

  // Day clock, top-center: sun/moon dial with the day count.
  panel(ctx, W / 2 - 104, 12, 208, 52);
  ctx.fillStyle = '#f3e2c2';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const phase = world.isNight() ? '🌙 Night' : '☀ Day';
  ctx.fillText(`${phase} · Day ${world.day}`, W / 2, 40);
  const dialX = W / 2 - 80, dialW = 160;
  ctx.fillStyle = '#241a10';
  ctx.fillRect(dialX, 52, dialW, 6);
  ctx.fillStyle = world.isNight() ? '#8fa8ff' : '#ffd23e';
  ctx.fillRect(dialX, 52, dialW * world.clock, 6);

  // Hotbar, bottom-center: six wooden slots.
  const slot = 60, gap = 6;
  const total = 6 * slot + 5 * gap;
  const hx = W / 2 - total / 2, hy = H - slot - 14;
  for (let i = 0; i < 6; i++) {
    const x = hx + i * (slot + gap);
    panel(ctx, x, hy, slot, slot);
    if (inventory.selected === i) {
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
      ctx.strokeRect(x + 2, hy + 2, slot - 4, slot - 4);
    }
    const s = inventory.slots[i];
    ctx.font = '28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (s) {
      ctx.fillText(ITEM_ICONS[s.item] || '?', x + slot / 2, hy + 36);
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillStyle = '#fff';
      ctx.fillText(String(s.count), x + slot - 11, hy + slot - 7);
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillStyle = '#f3e2c2';
      ctx.fillText(ITEM_NAMES[s.item].split(' ')[0], x + slot / 2, hy + slot - 6);
    }
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = '#cbb98f';
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 1), x + 5, hy + 14);
  }

  // Hint line, bottom-right.
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,244,214,0.92)';
  ctx.textAlign = 'right';
  const hint = state.gatherTarget ? 'Hold E — gather' : 'WASD move · E gather · C craft · F use · Space fight';
  ctx.fillText(hint, W - 16, H - 16);
  if (state.toast) {
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,12,4,0.7)';
    ctx.strokeText(state.toast, W / 2, 98);
    ctx.fillStyle = '#ffe9a3';
    ctx.fillText(state.toast, W / 2, 98);
  }
}

function drawCraftMenu(ctx, state, W, H) {
  const { inventory, player } = state;
  const nearFire = state.buildings.some((b) => b.kind === 'campfire' && Math.hypot(b.x - player.x, b.y - player.y) < 90);
  const mw = 380, mh = 70 + RECIPES.length * 52;
  const mx = W / 2 - mw / 2, my = H / 2 - mh / 2;
  panel(ctx, mx, my, mw, mh);
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🔨 Craft & Build', W / 2, my + 32);
  RECIPES.forEach((r, i) => {
    const y = my + 52 + i * 52;
    const ok = canCraft(r, inventory, nearFire);
    ctx.fillStyle = ok ? 'rgba(255,210,62,0.16)' : 'rgba(0,0,0,0.25)';
    ctx.fillRect(mx + 12, y, mw - 24, 46);
    ctx.fillStyle = ok ? '#fff3d6' : '#9a8b6d';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const cost = Object.entries(r.cost).map(([k, n]) => `${ITEM_ICONS[k]}×${n}`).join(' ');
    ctx.fillText(`${i + 1}. ${r.name}  ${cost}${r.needsFire && !nearFire ? '  (needs fire)' : ''}`, mx + 22, y + 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(r.why, mx + 22, y + 38);
  });
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#cbb98f';
  ctx.fillText('Press 1–7 to craft · C to close', W / 2, my + mh - 10);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(74,52,30,0.88)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#2c1e10';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,220,160,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = '#241a10';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), h - 4);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 7, y + h - 5);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
