// Rendering: the island, its creatures and a HUD carved from the same wood.
import { CONFIG } from './config.js';
import { TILE } from './world.js';
import { ITEM_NAMES } from './inventory.js';
import { RECIPES, canCraft } from './crafting.js';

const TILE_COLORS = ['#2e6f8e', '#d9c48f', '#7fae56', '#5d8a44', '#8d8d94'];
const ITEM_ICONS = { wood: '🪵', berry: '🫐', stone: '🪨', fiber: '🌾', axe: '🪓', torch: '🔥', bandage: '🩹', meal: '🍲' };
const VIEW = 1.6; // camera zoom: the survivor and the wolves read at a glance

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

  // Floating pickup/damage text.
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.fillStyle = f.bad ? '#ff7a6b' : '#ffe9a3';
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
    ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a8a92';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * 15, y + Math.sin(a) * 15, 5, 0, Math.PI * 2); ctx.fill();
    }
    const fl = 1 + Math.sin(time * 9 + x) * 0.18;
    ctx.fillStyle = '#ff8c2e';
    ctx.beginPath(); ctx.moveTo(x - 11, y + 5); ctx.quadraticCurveTo(x, y - 36 * fl, x + 11, y + 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.moveTo(x - 6, y + 4); ctx.quadraticCurveTo(x, y - 21 * fl, x + 6, y + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.moveTo(x - 2.5, y + 3); ctx.quadraticCurveTo(x, y - 11 * fl, x + 2.5, y + 3); ctx.closePath(); ctx.fill();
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
  const step = Math.sin(p.walkPhase) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(x, y + 16, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
  // Backpack behind the coat, then legs, tunic, head: a survivor mid-journey.
  ctx.fillStyle = '#7a5a36';
  ctx.fillRect(x - p.facing * 12 - 5, y - 12, 10, 14);
  ctx.fillStyle = '#4a3a2c';
  ctx.fillRect(x - 8 + step * 0.4, y + 5, 6, 11);
  ctx.fillRect(x + 2 - step * 0.4, y + 5, 6, 11);
  ctx.fillStyle = '#b0482e';
  ctx.fillRect(x - 9, y - 13, 18, 20);
  ctx.fillStyle = '#8a3a24';
  ctx.fillRect(x - 9, y + 2, 18, 4);
  ctx.fillStyle = '#f0c297';
  ctx.beginPath(); ctx.arc(x, y - 20, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath(); ctx.arc(x, y - 23, 8.5, Math.PI, Math.PI * 2); ctx.fill();
  // Arm + tool swing while gathering or fighting; the stone axe shows in hand.
  const swing = p.gatherSwing > 0 ? Math.sin((0.28 - p.gatherSwing) / 0.28 * Math.PI) * 0.9 : 0;
  const hx = x + p.facing * (14 + swing * 7), hy = y - 2 - swing * 9;
  ctx.strokeStyle = '#f0c297';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + p.facing * 8, y - 8);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  if (state.inventory.has('axe') && !state.torchLit) {
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy + 6); ctx.lineTo(hx + p.facing * 3, hy - 8); ctx.stroke();
    ctx.fillStyle = '#9a9aa2';
    ctx.fillRect(hx + p.facing * 3 - 2, hy - 12, 8, 6);
  }
  if (state.torchLit) {
    const tx = x + p.facing * 16, ty = y - 14;
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx, ty + 10); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath(); ctx.arc(tx, ty - 3, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath(); ctx.arc(tx, ty - 4, 3, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWolf(ctx, w, camX, camY) {
  const x = w.x - camX, y = w.y - camY;
  const step = Math.sin(w.walkPhase) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y + 14, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a4658';
  ctx.fillRect(x - 21, y - 9, 42, 17);             // body
  ctx.fillRect(x + w.facing * 15, y - 18, 16, 13); // head
  ctx.fillRect(x + w.facing * 17, y - 24, 4, 7);   // ear
  ctx.fillRect(x - w.facing * 30, y - 15, 10, 6);  // tail
  ctx.fillStyle = '#35323f';
  ctx.fillRect(x - 16 + step * 0.5, y + 6, 6, 11);
  ctx.fillRect(x + 10 - step * 0.5, y + 6, 6, 11);
  // Ember eyes: a hot orange ring around a red core, readable in the dark.
  ctx.fillStyle = '#ffb02e';
  ctx.beginPath(); ctx.arc(x + w.facing * 25, y - 12, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff3b1f';
  ctx.beginPath(); ctx.arc(x + w.facing * 25, y - 12, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8e2d0';                        // fangs
  ctx.fillRect(x + w.facing * 27, y - 6, 2.5, 4);
}

function drawHud(ctx, state, W, H) {
  const { player, world, inventory } = state;
  // Wooden panel, bottom-left: health and hunger bars.
  panel(ctx, 14, H - 92, 264, 78);
  bar(ctx, 26, H - 80, 190, 16, player.health / player.maxHealth, '#e0483c', '♥ HEALTH ' + Math.ceil(player.health));
  bar(ctx, 26, H - 56, 190, 16, player.hunger / player.maxHunger, '#e08a3c', '🍗 HUNGER ' + Math.ceil(player.hunger));
  ctx.fillStyle = '#f3e2c2';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.raining ? '🌧 Rain' : '', 26, H - 24);

  // Day clock, top-center: sun/moon dial with the day count.
  panel(ctx, W / 2 - 92, 12, 184, 46);
  ctx.fillStyle = '#f3e2c2';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const phase = world.isNight() ? '🌙 Night' : '☀ Day';
  ctx.fillText(`${phase} · Day ${world.day}`, W / 2, 40);
  const dialX = W / 2 - 70, dialW = 140;
  ctx.fillStyle = '#241a10';
  ctx.fillRect(dialX, 48, dialW, 5);
  ctx.fillStyle = world.isNight() ? '#8fa8ff' : '#ffd23e';
  ctx.fillRect(dialX, 48, dialW * world.clock, 5);

  // Hotbar, bottom-center: six wooden slots.
  const slot = 52, gap = 6;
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
    ctx.font = '24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (s) {
      ctx.fillText(ITEM_ICONS[s.item] || '?', x + slot / 2, hy + 32);
      ctx.font = 'bold 13px system-ui, sans-serif';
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
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a3';
    ctx.fillText(state.toast, W / 2, 92);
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
  ctx.fillText('Press 1–6 to craft · C to close', W / 2, my + mh - 10);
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
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 6, y + h - 4);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
