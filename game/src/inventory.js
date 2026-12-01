// The pack: six slots the survivor carries, and using what is in them.
import { CONFIG } from './config.js';

export const ITEM = {
  WOOD: 'wood', BERRY: 'berry', STONE: 'stone', FIBER: 'fiber',
  AXE: 'axe', TORCH: 'torch', BANDAGE: 'bandage', MEAL: 'meal',
};

export const ITEM_NAMES = {
  wood: 'Pine wood', berry: 'Berries', stone: 'Stone', fiber: 'Reed fiber',
  axe: 'Stone axe', torch: 'Torch', bandage: 'Bandage', meal: 'Cooked meal',
};

export function createInventory() {
  return {
    slots: [null, null, null, null, null, null],
    selected: 0,
    add(item, count = 1) {
      for (const s of this.slots) {
        if (s && s.item === item) { s.count += count; return true; }
      }
      const i = this.slots.findIndex((s) => !s);
      if (i < 0) return false;
      this.slots[i] = { item, count };
      return true;
    },
    count(item) {
      const s = this.slots.find((x) => x && x.item === item);
      return s ? s.count : 0;
    },
    take(item, count = 1) {
      const s = this.slots.find((x) => x && x.item === item);
      if (!s || s.count < count) return false;
      s.count -= count;
      if (s.count <= 0) this.slots[this.slots.indexOf(s)] = null;
      return true;
    },
    has(item) { return this.count(item) > 0; },
  };
}

// Use the selected slot: eat, heal, or hold the torch up.
export function useSelected(inventory, player, state) {
  const s = inventory.slots[inventory.selected];
  if (!s) return null;
  if (s.item === ITEM.BERRY) {
    inventory.take(ITEM.BERRY);
    player.hunger = Math.min(player.maxHunger, player.hunger + CONFIG.berryHunger);
    return 'Ate berries (+hunger)';
  }
  if (s.item === ITEM.MEAL) {
    inventory.take(ITEM.MEAL);
    player.hunger = Math.min(player.maxHunger, player.hunger + CONFIG.cookedHunger);
    player.health = Math.min(player.maxHealth, player.health + 6);
    return 'Ate a cooked meal';
  }
  if (s.item === ITEM.BANDAGE) {
    inventory.take(ITEM.BANDAGE);
    player.health = Math.min(player.maxHealth, player.health + CONFIG.bandageHeal);
    return 'Bandaged (+health)';
  }
  if (s.item === ITEM.TORCH) {
    state.torchLit = !state.torchLit;
    return state.torchLit ? 'Torch lit' : 'Torch out';
  }
  return null;
}
