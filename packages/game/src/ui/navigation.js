const DIRECTIONS = {
  left: ['x', 'y', -1], right: ['x', 'y', 1],
  up: ['y', 'x', -1], down: ['y', 'x', 1],
};

export function nextButton(points, from, direction) {
  const [axis, cross, sign] = DIRECTIONS[direction];
  const start = points[from];
  let best = from, closest = Infinity;
  for (const [index, point] of points.entries()) {
    const forward = sign * (point[axis] - start[axis]);
    if (forward <= 0) continue;
    const sideways = Math.abs(point[cross] - start[cross]);
    // Favor rows and columns when a diagonal would cut across another group of buttons.
    const distance = Math.hypot(forward, 2 * sideways);
    if (distance < closest) { best = index; closest = distance; }
  }
  return best;
}

export const usableButton = (button) => !!button?.matches('button:enabled') &&
  button.getClientRects().length > 0 && getComputedStyle(button).visibility === 'visible';

function focusButton(button) {
  button.focus({ preventScroll: true, focusVisible: true });
  button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

let panel, primary, primaryEnabled, chosen;

export function selectButton(nextPanel, main, selector = 'button') {
  const enabled = usableButton(main);
  if (nextPanel !== panel || main !== primary || enabled !== primaryEnabled || !usableButton(chosen)) {
    clearSelection();
    panel = nextPanel;
    primary = main;
    primaryEnabled = enabled;
    const next = enabled ? main : [...panel.querySelectorAll(selector)].find(usableButton);
    if (next) chooseButton(next);
  }
  return chosen;
}

export function clearSelection() {
  chosen?.classList.remove('pad-focus');
  if (chosen && chosen === document.activeElement) chosen.blur();
  panel = primary = chosen = null;
}

export function walkButtons(direction, selector = 'button') {
  if (!chosen) return;
  const buttons = [...panel.querySelectorAll(selector)].filter(usableButton);
  const points = buttons.map((button) => {
    const { left, top, width, height } = button.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  });
  const from = buttons.indexOf(chosen);
  if (from < 0) return;
  const next = buttons[nextButton(points, from, direction)];
  chooseButton(next);
}

export function chooseButton(button) {
  if (button === chosen || !panel?.contains(button) || !usableButton(button)) return;
  chosen?.classList.remove('pad-focus');
  chosen = button;
  chosen.classList.add('pad-focus');
  focusButton(chosen);
}
