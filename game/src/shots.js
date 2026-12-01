// Staged scenes for screenshots: each ?shot= name sets up a readable moment
// of real gameplay (same world, same systems, deterministic seed). Every
// scene is composed so the survival loop reads at thumbnail size: the
// survivor mid-gather, a built camp corner, wolves close enough to fear.
import { ITEM } from './inventory.js';
import { createWolf } from './threats.js';

export function stageShot(state, shot) {
  const { world, player, inventory } = state;
  // A lived-in start: gathered goods already in the pack.
  inventory.add(ITEM.WOOD, 6);
  inventory.add(ITEM.BERRY, 4);
  inventory.add(ITEM.STONE, 3);
  inventory.add(ITEM.FIBER, 2);
  inventory.add(ITEM.AXE, 1);
  inventory.add(ITEM.TORCH, 1);

  // Stand the survivor beside the nearest pine, axe work in progress.
  let pine = null, bestD = 1e9;
  for (const nd of state.nodes) {
    if (nd.kind !== 'pine') continue;
    const d = Math.hypot(nd.x - player.x, nd.y - player.y);
    if (d < bestD) { bestD = d; pine = nd; }
  }
  if (pine) {
    player.x = pine.x - 34;
    player.y = pine.y + 14;
    player.facing = 1;
    pine.hp = 1; // two swings already landed: the node's hp bar shows it
  }

  // A built camp corner near the survivor: lit campfire and a lean-to tent
  // inside an L of pine walls, open toward the camera so the shelter reads.
  const px = player.x, py = player.y;
  state.buildings.push({ kind: 'campfire', x: px + 95, y: py + 45, hp: 999, lit: true });
  state.buildings.push({ kind: 'tent', x: px + 105, y: py - 38, hp: 50, lit: true });
  state.buildings.push({ kind: 'wall', x: px + 30, y: py - 75, hp: 30, lit: true });
  state.buildings.push({ kind: 'wall', x: px + 74, y: py - 75, hp: 30, lit: true });
  state.buildings.push({ kind: 'wall', x: px + 118, y: py - 75, hp: 30, lit: true });
  state.buildings.push({ kind: 'wall', x: px + 142, y: py - 30, hp: 30, lit: true });
  state.buildings.push({ kind: 'wall', x: px + 142, y: py + 14, hp: 30, lit: true });

  if (shot === 'day') {
    world.clock = 0.3;
    player.hunger = 74;
    player.gatherSwing = 0.2;
    if (pine) state.floaters.push({ x: pine.x, y: pine.y - 30, text: '+1 wood', t: -2 });
    state.floaters.push({ x: px + 95, y: py + 8, text: 'campfire lit', t: -2.5 });
    state.toast = 'Day 1 — gather before dark';
  } else if (shot === 'night') {
    world.clock = 0.78;
    world.day = 2;
    player.hunger = 36;
    player.health = 72;
    player.hurtFlash = 0.2;
    state.torchLit = true;
    const w1 = createWolf(px - 118, py - 42); w1.facing = 1;
    const w2 = createWolf(px + 138, py + 58); w2.facing = -1;
    const w3 = createWolf(px + 28, py - 128); w3.facing = -1;
    state.wolves.push(w1, w2, w3);
    state.floaters.push({ x: px, y: py - 36, text: '-9 HP', t: -1.5, bad: true });
    state.toast = 'Night — stay in the firelight';
  } else if (shot === 'craft') {
    world.clock = 0.45;
    world.day = 2;
    player.hunger = 63;
    state.craftOpen = true;
    // A second fire and wall above the menu: what the recipes become.
    state.buildings.push({ kind: 'campfire', x: px - 70, y: py - 175, hp: 999, lit: true });
    state.buildings.push({ kind: 'wall', x: px - 20, y: py - 175, hp: 30, lit: true });
    state.toast = 'Gathered goods become shelter';
  } else if (shot === 'dusk') {
    world.clock = 0.585;
    world.day = 2;
    world.raining = true;
    world.rainTimer = 20;
    player.hunger = 58;
    player.health = 88;
    state.torchLit = true;
    const w1 = createWolf(px + 132, py - 28); w1.facing = -1;
    const w2 = createWolf(px - 126, py + 62); w2.facing = 1;
    state.wolves.push(w1, w2);
    state.toast = 'Dusk rain — wolves at the treeline';
  }
  state.screen = 'play';
}
