import { race as currentRace } from './state.js';
import { HOP, BIG_JUMP } from '../powers/transformations.js';

// Types also define the binary format. Timestamps use their corresponding clock.
export const RACE_FIELDS = {
  state: 'state', before: 'state', countdown: 'float', clock: 'clock',
  greenLightAt: 'raceTimestamp', finishCount: 'finish', resultsDelay: 'float', standings: 'standings',
};

export const KART_FIELDS = {
  id: 'kart', s: 'float', d: 'float', a: 'float', steering: 'float', v: 'float', h: 'float',
  turbo: 'float', dizzy: 'float', place: 'place', finished: 'finish', time: 'float', lap: 'lap',
  phase: 'float', skill: 'float', distracted: 'float', nextMistakeAt: 'float', mistakeSide: 'sign?',
  power: 'power', drawUntil: 'powerTimestamp', useDeadline: 'useDeadline', uses: 'uses', goldenTurboUntil: 'powerTimestamp',
  orbit: 'power', orbitCount: 'uses', orbitStartedAt: 'powerTimestamp?',
  stuck: 'float', tumble: 'float', protectedUntil: 'powerTimestamp', jump: 'jump', tumbleStartHeight: 'float?',
  giant: 'float', giantStartScale: 'float?', squashed: 'float', squashedBy: 'id?', recoveryTimer: 'float',
  comet: 'float', rocket: 'float', rocketStartedAt: 'powerTimestamp?', shield: 'float', shieldStartedAt: 'powerTimestamp?',
  celebration: 'float', knockback: 'float', collisions: 'collisions', gotLaunchBoost: 'boolean?',
};

export const JUMPS = [undefined, HOP, BIG_JUMP];

function select(object, fields) {
  const data = {};
  for (const field of Object.keys(fields)) if (field in object) data[field] = object[field];
  return data;
}

export function takeSnapshot(race = currentRace) {
  const data = select(race, RACE_FIELDS);
  data.standings = race.karts.length ? race.standings?.map((k) => k.id) ?? null : null;
  const karts = race.karts.map((k) => ({
    ...select(k, KART_FIELDS),
    jump: k.jump ? JUMPS.indexOf(k.jump) : 0,
    collisions: [...k.collisions].map(([other, when]) => [other.id, when]),
  }));
  return { race: data, karts, powers: race.powers.copy() };
}

export function applySnapshot(snapshot, race = currentRace) {
  const karts = new Map(race.karts.map((k) => [k.id, k]));
  if (snapshot.karts.length !== karts.size || snapshot.karts.some((k) => !karts.has(k.id)))
    throw new RangeError('The snapshot must contain the same karts as the race.');

  Object.assign(race, select(snapshot.race, RACE_FIELDS));
  race.standings = snapshot.race.standings?.map((id) => karts.get(id)) ?? null;
  for (const data of snapshot.karts) {
    const k = karts.get(data.id);
    for (const field of Object.keys(KART_FIELDS)) {
      if (field === 'collisions' || field === 'jump') continue;
      if (field in data) k[field] = data[field];
      else delete k[field];
    }
    if (data.jump) k.jump = JUMPS[data.jump];
    else delete k.jump;
    k.collisions.clear();
    for (const [id, when] of data.collisions) k.collisions.set(karts.get(id), when);
  }
  race.powers.restore(snapshot.powers);
  const inMotion = race.state === 'racing' || race.state === 'finished' || race.state === 'paused';
  race.effects.restore(race.powers, inMotion);
  race.effects.showTouch(race.locals[0], race.state === 'racing');
}
