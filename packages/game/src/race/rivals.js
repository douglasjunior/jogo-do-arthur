// Rival driving skill is drawn for each race.
import * as P from '../world/track.js';
import { limit } from '../util.js';

const LEVELS = [1, 0.85, 0.6, 0.35, 0.1]; // 1 is skilled and 0 is clumsy.
const between = (a, b) => a + Math.random() * (b - a);

export function assignRivalSkills(karts) {
  const levels = [...LEVELS];
  for (const k of karts) {
    k.skill = 0.6;
    if (!k.human) {
      const [level] = levels.splice(Math.floor(Math.random() * levels.length), 1);
      k.skill = limit((level ?? Math.random()) + between(-0.1, 0.1), 0, 1);
    }
    k.distracted = 0;
    k.nextMistakeAt = timeToMistake(k);
  }
}
// In seconds. A clumsy rival makes about one mistake per lap, and a skilled one may finish a race without any.
const timeToMistake = (k) => (45 + 115 * k.skill ** 1.5) * between(0.7, 1.4);

export function rivalInput(k, { dt, clock, leader, powers }) {
  const h = k.skill;
  let target = Math.sin(clock * 0.35 + k.phase) * P.ROAD_HALF_WIDTH * (0.65 - 0.3 * h);

  // Skilled rivals aim for bonus boxes.
  if (!k.power && h > 0.3) {
    let near = 65;
    for (const c of powers.boxes) {
      const ds = P.signedTrackDistance(c.s, k.s);
      if (!powers.isBoxAvailable(c) || ds <= 2 || ds > 45) continue;
      const cost = ds + Math.abs(c.d - k.d) * 1.5;
      if (cost < near) { near = cost; target = c.d; }
    }
  }
  target = powers.dodge(k, target);

  // A distracted rival drifts onto the grass and hits the wall if it is close.
  k.nextMistakeAt -= dt;
  if (k.nextMistakeAt <= 0) {
    k.distracted = 1.6 + (1 - h);
    k.mistakeSide = k.d > 0 ? 1 : -1;
    k.nextMistakeAt = k.distracted + timeToMistake(k);
  }
  if (k.distracted > 0) {
    k.distracted -= dt;
    const barrierWall = P.limitAt(k.s, k.mistakeSide);
    target = k.mistakeSide * (Math.min(barrierWall, P.ROAD_HALF_WIDTH + 6) + 4);
    if (Math.abs(k.d) >= barrierWall - 0.05) { k.distracted = 0; k.v *= 0.35; }
  }

  // Vary the pace gradually so rivals drive more like people, always close to all that the kart can do.
  let rhythm = 0.95 + 0.04 * h + 0.01 * Math.sin(clock * 0.09 + k.phase * 2);
  // Rivals ease off a little with a big lead, especially the clumsy ones. Rivals far behind speed up.
  rhythm -= (0.03 + 0.05 * (1 - h)) * limit((k.s - leader - 40) / 110, 0, 1);
  rhythm = Math.min(1, rhythm + 0.03 * limit((leader - k.s - 40) / 80, 0, 1));
  return { side: limit((target - k.d) * 0.35, -1, 1), throttle: true, brake: false, rhythm };
}
