// Keyboard and mouse state, sampled once per fixed step by the loop.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    pressed: new Set(), // keys pressed since the last step (edge trigger)
    clicked: false,
    down(code) { return keys.has(code); },
    justPressed(code) { return input.pressed.has(code); },
    endStep() { input.pressed.clear(); input.clicked = false; },
  };
  window.addEventListener('keydown', (e) => {
    if (!keys.has(e.code)) input.pressed.add(e.code);
    keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', () => { input.mouseDown = true; input.clicked = true; });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  return input;
}
