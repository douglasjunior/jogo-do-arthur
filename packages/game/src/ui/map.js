// The corner minimap shows the outline from above and a dot for every kart.
import * as P from '../world/track.js';
import { flagColor } from '../kart/flag.js';

const NS = 'http://www.w3.org/2000/svg', q = P.newFrame();
const create = (parent, name, attributes) => {
  const el = document.createElementNS(NS, name);
  for (const [a, v] of Object.entries(attributes)) el.setAttribute(a, v);
  parent.append(el);
  return el;
};

// Draw a top-down outline of the track with the start line.
export function drawTrackOutline(parent, { frame, LENGTH }) {
  const points = Array.from({ length: 200 }, (_, i) => { frame((i / 200) * LENGTH, q); return [q.p.x, q.p.z]; });
  const [x0, x1, z0, z1] = [0, 1].flatMap((e) => [Math.min(...points.map((p) => p[e])), Math.max(...points.map((p) => p[e]))]);
  const CLEARANCE = 24, d = `M${points.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`;
  const svg = create(parent, 'svg', { class: 'minimap', 'aria-hidden': 'true', viewBox: `${x0 - CLEARANCE} ${z0 - CLEARANCE} ${x1 - x0 + CLEARANCE * 2} ${z1 - z0 + CLEARANCE * 2}` });
  create(svg, 'path', { d, class: 'border' });
  create(svg, 'path', { d, class: 'road' });
  frame(0, q);
  create(svg, 'line', { class: 'start', x1: q.p.x - q.r.x * 13, y1: q.p.z - q.r.z * 13, x2: q.p.x + q.r.x * 13, y2: q.p.z + q.r.z * 13 });
  return svg;
}

// Returns the function that updates the dots.
export function createMinimap(parent, karts, locals) {
  const svg = drawTrackOutline(parent, P);
  // Draw local karts last so their dots appear on top.
  const mine = (k) => locals.includes(k);
  const markers = [...karts].sort((a, b) => mine(a) - mine(b)).map((k) => {
    return [k, create(svg, 'circle', { r: mine(k) ? 15 : 9, class: mine(k) ? 'self' : '', fill: `#${flagColor(k.hero).toString(16).padStart(6, '0')}` })];
  });
  return () => {
    for (const [k, marker] of markers) {
      P.frame(k.s, q);
      marker.setAttribute('cx', (q.p.x + q.r.x * k.d).toFixed(1));
      marker.setAttribute('cy', (q.p.z + q.r.z * k.d).toFixed(1));
    }
  };
}
