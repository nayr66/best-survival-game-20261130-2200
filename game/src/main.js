// Emberwild — a small island survival game. Fixed-step loop, title and
// death screens, and the wiring between world, survivor and night.
import { createWorld, scatterNodes } from './world.js';
import { createPlayer, updatePlayer } from './player.js';
import { createInventory, useSelected } from './inventory.js';
import { updateGathering } from './gathering.js';
import { RECIPES, craft } from './crafting.js';
import { updateThreats } from './threats.js';
import { createInput } from './input.js';
import { makeRng } from './random.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

function resize() {
  canvas.width = Math.min(1280, window.innerWidth);
  canvas.height = Math.min(800, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

function newGame() {
  const world = createWorld(seed);
  const rng = makeRng(seed * 31 + 5);
  const state = {
    world,
    player: createPlayer(world),
    inventory: createInventory(),
    nodes: scatterNodes(world, rng),
    buildings: [],
    wolves: [],
    floaters: [],
    input: createInput(canvas),
    gatherTarget: null,
    gatherProgress: 0,
    torchLit: false,
    craftOpen: false,
    toast: null,
    toastTimer: 0,
    time: 0,
    screen: shot ? 'play' : 'title',
    rngLive: makeRng(seed * 101 + 13),
  };
  if (shot) stageShot(state, shot);
  return state;
}

let state = newGame();

function step(dt) {
  const { input, player } = state;
  state.time += dt;
  if (state.toastTimer > 0) {
    state.toastTimer -= dt;
    if (state.toastTimer <= 0) state.toast = null;
  }
  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter((f) => f.t < 1.1);

  if (state.screen === 'title') {
    if (input.justPressed('Enter') || input.clicked) state.screen = 'play';
    input.endStep();
    return;
  }
  if (state.screen === 'dead') {
    if (input.justPressed('KeyR')) state = newGame();
    input.endStep();
    return;
  }

  state.world.update(dt, state.rngLive);
  updatePlayer(player, state.world, input, dt, state.buildings);
  updateGathering(state, input, dt);
  updateThreats(state, dt, state.rngLive);

  for (let i = 0; i < 6; i++) {
    if (input.justPressed('Digit' + (i + 1))) {
      if (state.craftOpen) {
        const msg = craft(RECIPES[i], state);
        if (msg) showToast(msg);
      } else {
        state.inventory.selected = i;
      }
    }
  }
  if (input.justPressed('KeyC')) state.craftOpen = !state.craftOpen;
  if (input.justPressed('KeyF') || input.justPressed('KeyQ')) {
    const msg = useSelected(state.inventory, player, state);
    if (msg) showToast(msg);
  }
  if (player.dead) state.screen = 'dead';
  statusEl.textContent = `Day ${state.world.day}. Health ${Math.ceil(player.health)}, hunger ${Math.ceil(player.hunger)}.`;
  input.endStep();
}

function showToast(msg) {
  state.toast = msg;
  state.toastTimer = 2.4;
}

function drawTitle(W, H) {
  ctx.fillStyle = '#1c2b1e';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('🔥 EMBERWILD', W / 2, H / 2 - 70);
  ctx.fillStyle = '#f3e2c2';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Gather by day. Build before dark. Outlive the ember wolves.', W / 2, H / 2 - 26);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD move · hold E gather · C craft & build · F use item · Space fight', W / 2, H / 2 + 16);
  ctx.fillText('Berries feed you. Fire keeps the wolves back. Hunger does not wait.', W / 2, H / 2 + 44);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a3';
  ctx.fillText('Press Enter to wash ashore', W / 2, H / 2 + 96);
}

function drawDead(W, H) {
  ctx.fillStyle = 'rgba(8,6,10,0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ff7a6b';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('The island keeps you', W / 2, H / 2 - 30);
  ctx.fillStyle = '#f3e2c2';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(`You survived to day ${state.world.day}.`, W / 2, H / 2 + 12);
  ctx.fillText('Press R to wash ashore again', W / 2, H / 2 + 52);
}

// Fixed-step loop: simulation at 60 Hz, render every frame.
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
function frame(now) {
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  while (acc >= STEP) { step(STEP); acc -= STEP; }
  if (state.screen === 'title') drawTitle(canvas.width, canvas.height);
  else {
    drawGame(ctx, state, canvas.width, canvas.height);
    if (state.screen === 'dead') drawDead(canvas.width, canvas.height);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
