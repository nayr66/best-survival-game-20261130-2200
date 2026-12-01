// Staged scenes for screenshots: each ?shot= name sets up a readable moment
// of real gameplay (same world, same systems, deterministic seed).
import { ITEM } from './inventory.js';
import { createWolf } from './threats.js';

export function stageShot(state, shot) {
  const { world, player, inventory } = state;
  // A lived-in start: some gathered goods already in the pack.
  inventory.add(ITEM.WOOD, 5);
  inventory.add(ITEM.BERRY, 3);
  inventory.add(ITEM.STONE, 2);
  inventory.add(ITEM.FIBER, 2);
  inventory.add(ITEM.AXE, 1);
  inventory.add(ITEM.TORCH, 1);
  // A camp already raised near the spawn clearing.
  state.buildings.push({ kind: 'campfire', x: player.x + 70, y: player.y + 30, hp: 999, lit: true });
  state.buildings.push({ kind: 'wall', x: player.x + 40, y: player.y - 55, hp: 30, lit: true });
  state.buildings.push({ kind: 'wall', x: player.x + 80, y: player.y - 55, hp: 30, lit: true });

  if (shot === 'day') {
    world.clock = 0.3;
    player.hunger = 74;
    state.toast = 'Day 1 — gather before dark';
  } else if (shot === 'night') {
    world.clock = 0.78;
    player.hunger = 41;
    player.health = 86;
    state.torchLit = true;
    state.wolves.push(createWolf(player.x - 190, player.y - 60));
    state.wolves.push(createWolf(player.x + 230, player.y + 90));
    state.toast = 'Night — stay in the firelight';
  } else if (shot === 'craft') {
    world.clock = 0.45;
    player.hunger = 63;
    state.craftOpen = true;
    state.toast = 'Gathered goods become shelter';
  } else if (shot === 'dusk') {
    world.clock = 0.585;
    world.raining = true;
    world.rainTimer = 20;
    player.hunger = 58;
    state.torchLit = true;
    state.wolves.push(createWolf(player.x + 260, player.y - 40));
    state.toast = 'Dusk rain — wolves at the treeline';
  }
  state.screen = 'play';
}
