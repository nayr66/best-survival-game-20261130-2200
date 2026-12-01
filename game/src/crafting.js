// Crafting and building: gathered things become answers to the night.
import { ITEM } from './inventory.js';

// Each recipe: what it costs, what you get, and why it matters after dark.
export const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 3, stone: 2 }, kind: 'build',
    why: 'A lit fire keeps wolves back and cooks meals.' },
  { id: 'wall', name: 'Pine wall', cost: { wood: 2 }, kind: 'build',
    why: 'A wall segment blocks a wolf path.' },
  { id: 'tent', name: 'Lean-to tent', cost: { wood: 4, fiber: 2 }, kind: 'build',
    why: 'A roof over your head: hunger drains slower inside camp.' },
  { id: 'axe', name: 'Stone axe', cost: { wood: 1, stone: 2 }, kind: 'item', item: ITEM.AXE,
    why: 'Gather almost twice as fast.' },
  { id: 'torch', name: 'Torch', cost: { wood: 1, fiber: 1 }, kind: 'item', item: ITEM.TORCH,
    why: 'Carry a small safe ring of light.' },
  { id: 'bandage', name: 'Bandage', cost: { fiber: 2 }, kind: 'item', item: ITEM.BANDAGE,
    why: 'Restores health after a bite.' },
  { id: 'meal', name: 'Cooked meal', cost: { berry: 2 }, kind: 'item', item: ITEM.MEAL, needsFire: true,
    why: 'Berries cooked at a fire feed you twice as well.' },
];

export function canCraft(recipe, inventory, nearFire) {
  if (recipe.needsFire && !nearFire) return false;
  return Object.entries(recipe.cost).every(([item, n]) => inventory.count(item) >= n);
}

export function craft(recipe, state) {
  const { inventory, player } = state;
  const nearFire = state.buildings.some((b) => b.kind === 'campfire' && Math.hypot(b.x - player.x, b.y - player.y) < 90);
  if (!canCraft(recipe, inventory, nearFire)) return null;
  for (const [item, n] of Object.entries(recipe.cost)) inventory.take(item, n);
  if (recipe.kind === 'item') {
    inventory.add(recipe.item, 1);
    return 'Crafted ' + recipe.name;
  }
  // Buildings go down just in front of the survivor, snapped to the tile grid.
  const ts = 40;
  const bx = Math.round((player.x + player.facing * 44) / ts) * ts;
  const by = Math.round(player.y / ts) * ts;
  state.buildings.push({ kind: recipe.id, x: bx, y: by, hp: recipe.id === 'wall' ? 30 : 999, lit: true });
  return 'Built ' + recipe.name;
}
