import { HEART, ARTHUR, NORTH_POLE, NORTH_POLE_CROSSINGS, STARS, MOTHERBOARD, WATERFALLS, MUSHROOMS } from './layouts.js';

// The usual lap, so races take about the same time. A track whose drawing needs more room sets its own length.
export const LAP = 1550; // Meters.
export const ROAD_HALF_WIDTH = 19; // Distance from center to asphalt edge, the same on every track.
export const CURB_WIDTH = 1; // The striped curb starts where the asphalt ends.
const wave = (u, times) => Math.sin(u * times * Math.PI * 2);

// Each North Pole loop goes up or down a level so one road passes through a tunnel and the other goes over it.
// The three loops go up, down, and up, so the wide outer loop drops the final level.
const FLOOR = 11.5;
const PLANE = 0.008; // Straight stretch near each crossing.
const RAMPS = NORTH_POLE_CROSSINGS.map(([a, b], i) => [a, b, i % 2 ? -1 : 1]);
RAMPS.push([RAMPS.at(-1)[1], RAMPS[0][0] + 1, -1]);
const northPoleHeight = (u) => {
  const fromHere = u < RAMPS[0][0] ? u + 1 : u;
  return RAMPS.reduce((y, [a, b, side]) => {
    const t = Math.max(0, Math.min(1, (fromHere - a - PLANE) / (b - a - PLANE * 2)));
    // The ramp is nearly straight with rounded transitions at both ends.
    const k = 0.22, ramp = t < k ? (t * t) / (2 * k) : t > 1 - k ? 1 - k - ((1 - t) ** 2) / (2 * k) : t - k / 2;
    return y + side * FLOOR * (ramp / (1 - k));
  }, 0);
};

// Shape is a function from 0 to 1 returning [x, z], or a point list. Height is a function from 0 to 1.
// Grass width in meters is base on straights plus outside on the outside of curves,
// plus shortcut on the inside and wave, which varies around the lap.
// Grass narrows where space is tight, including bridges, tunnels, nearby roads, and tight turns.
export const TRACKS = [
  {
    id: 'clouds', // A figure eight with a bridge.
    grass: { base: 3, outside: 16, shortcut: 24, wave: 9 },
    shape: (u) => { const t = 1.25 + u * Math.PI * 2; return [150 * Math.sin(t) - 10 * Math.sin(3 * t), 85 * Math.sin(2 * t) + 12 * Math.sin(5 * t)]; },
    height: (u) => { const t = 1.25 + u * Math.PI * 2; return 9 * Math.cos(t) + 3 * Math.sin(3 * t); },
    start: 0,
  },
  {
    id: 'candy',
    grass: { base: 3, outside: 24, shortcut: 30, wave: 14 },
    shape: HEART,
    height: (u) => 2.4 * wave(u, 3) + 1.2 * wave(u, 5),
  },
  {
    id: 'blocks', // Arthur drew this track on paper.
    grass: { base: 2.5, outside: 20, shortcut: 20, wave: 14 },
    shape: ARTHUR,
    height: (u) => 1.1 * wave(u, 4) + 0.6 * wave(u, 7),
  },
  {
    id: 'northPole', // Arthur also drew these three loops with tunnels, including an outer loop.
    grass: { base: 2.5, outside: 22, shortcut: 26, wave: 11 },
    shape: NORTH_POLE,
    height: northPoleHeight,
    start: 0,
  },
  {
    id: 'stars', // Arthur drew this one too, start line included.
    grass: { base: 2.5, outside: 20, shortcut: 22, wave: 12 },
    shape: STARS,
    height: (u) => 1.6 * wave(u, 3) + 0.9 * wave(u, 5),
    start: 0,
  },
  {
    id: 'motherboard', // Arthur drew this star, and the road runs inside a computer.
    length: 1750, // The arms of the star need the room to turn around at their tips.
    grass: { base: 2.5, outside: 20, shortcut: 22, wave: 12 },
    shape: MOTHERBOARD,
    height: (u) => 1.2 * wave(u, 4) + 0.6 * wave(u, 7),
  },
  {
    id: 'waterfalls', // Arthur drew this one, and the road goes through the water of a fall.
    length: 2100, // Four tips and long sides between them.
    grass: { base: 2.5, outside: 20, shortcut: 22, wave: 12 },
    shape: WATERFALLS,
    height: (u) => 1.6 * wave(u, 3) + 0.9 * wave(u, 5),
    start: 0,
  },
  {
    id: 'mushrooms', // Arthur drew this mushroom, and the road goes around a town of mushrooms.
    length: 1700, // The stem needs the room to turn around at its foot.
    grass: { base: 2.5, outside: 20, shortcut: 22, wave: 12 },
    shape: MUSHROOMS,
    height: (u) => 1.6 * wave(u, 3) + 0.9 * wave(u, 5),
    start: 0,
  },
];
