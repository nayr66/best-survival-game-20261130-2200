// Gathering: walk up to a node, hold E, swing until it gives up its goods.
import { CONFIG } from './config.js';
import { ITEM } from './inventory.js';

const YIELDS = {
  pine: ITEM.WOOD,
  berry: ITEM.BERRY,
  boulder: ITEM.STONE,
  reeds: ITEM.FIBER,
};

export function nearestNode(nodes, x, y, range) {
  let best = null, bestD = range;
  for (const nd of nodes) {
    if (nd.hp <= 0) continue;
    const d = Math.hypot(nd.x - x, nd.y - y);
    if (d < bestD) { bestD = d; best = nd; }
  }
  return best;
}

export function updateGathering(state, input, dt) {
  const { nodes, player, inventory } = state;
  for (const nd of nodes) {
    if (nd.hp <= 0 && nd.regrow > 0) {
      nd.regrow -= dt;
      if (nd.regrow <= 0) nd.hp = nd.maxHp;
    }
  }
  state.gatherTarget = nearestNode(nodes, player.x, player.y, CONFIG.gatherRange);
  if (!state.gatherTarget) { state.gatherProgress = 0; return; }
  if (!(input.down('KeyE') || input.mouseDown)) { state.gatherProgress = 0; return; }
  const boost = inventory.has(ITEM.AXE) ? CONFIG.axeGatherBoost : 1;
  state.gatherProgress += dt * boost;
  player.gatherSwing = 0.28;
  if (state.gatherProgress >= 0.55) {
    state.gatherProgress = 0;
    const nd = state.gatherTarget;
    nd.hp -= 1;
    const got = YIELDS[nd.kind];
    inventory.add(got, 1);
    state.floaters.push({ x: nd.x, y: nd.y - 26, text: '+1 ' + got, t: 0 });
    if (nd.hp <= 0) nd.regrow = nd.kind === 'berry' ? 40 : 75;
  }
}
