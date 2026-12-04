// Keyboard and mouse input: tracks held keys for the rover and ship,
// turns clicks into chart picks, and keeps the mouse position for hover
// readouts. The game modules ask it questions; it owns no game rules.

export function makeInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false },
    clicks: [],
    presses: [],
  };
  const toLocal = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  window.addEventListener('keydown', (event) => {
    if (!event.repeat) input.presses.push(event.key);
    input.keys.add(event.key);
    if (event.key.startsWith('Arrow') || event.key === ' ') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => input.keys.delete(event.key));
  canvas.addEventListener('mousemove', (event) => {
    const p = toLocal(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toLocal(event);
    input.mouse.down = true;
    input.clicks.push(p);
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  return input;
}

export function takeClicks(input) {
  const clicks = input.clicks;
  input.clicks = [];
  return clicks;
}

export function takePresses(input) {
  const presses = input.presses;
  input.presses = [];
  return presses;
}

export function pressed(input, key) {
  return input.keys.has(key);
}
