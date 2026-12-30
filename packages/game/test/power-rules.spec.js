import { beforeAll, describe, expect, it } from '@rstest/core';
import { t } from '../src/i18n/i18n.js';
import { showIcon } from '../src/powers/effects/icons.js';
import { BIG_JUMP, CELEBRATION_DURATION, HOP } from '../src/powers/transformations.js';
import { initialPowers, loadPowerRules } from './power-fixture.js';

let createPowers, LENGTH, frame, limitAt, newFrame, onTrack;
beforeAll(async () => {
  createPowers = await loadPowerRules();
  ({ LENGTH, frame, limitAt, newFrame, onTrack } = await import('../src/world/track.js'));
});

function setup() {
  const events = [];
  const karts = [0, 1].map((id) => ({
    ...initialPowers(), id, skill: 1, human: true, driver: 'local', place: id + 1,
    s: id * 10, d: 0, h: 0, v: 30, a: 0, finished: 0,
  }));
  const [owner, rival] = karts;
  const powers = createPowers(() => karts, () => true, () => true, (e) => events.push(e));
  const activate = (kart, kind, aim) => {
    expect(powers.grant(kart, kind)).toBe(true);
    expect(powers.use(kart, aim)).toBe(true);
  };
  return { powers, karts, owner, rival, events, activate };
}

describe('comet contact', () => {
  it.each([false, true])('should tumble a kart with giant active = %s and take its held power', (giant) => {
    const { powers, owner, rival, events, activate } = setup();
    if (giant) activate(rival, 'giant');
    powers.grant(rival, 'shield');
    activate(owner, 'comet');
    powers.runOver(owner, rival);
    expect(rival).toMatchObject({ tumble: 1, jump: HOP, giant: 0, power: '' });
    expect(owner.celebration).toBe(CELEBRATION_DURATION);
    expect(events.slice(-3)).toEqual([
      { kind: 'lost', who: rival.id },
      { kind: 'struck', who: rival.id, owner: owner.id },
      { kind: 'hit', withPower: 'comet', who: rival.id, owner: owner.id },
    ]);
  });

  it('should consume a shield and leave comets and rockets alone', () => {
    const { powers, owner, rival, events, activate } = setup();
    activate(owner, 'comet');
    activate(rival, 'shield');
    powers.runOver(owner, rival);
    expect(rival.shield).toBe(0);
    expect(rival.tumble).toBe(0);
    expect(events.at(-1).kind).toBe('blocked');
    powers.step(2, false);
    activate(rival, 'comet');
    powers.runOver(owner, rival);
    activate(rival, 'rocket');
    powers.runOver(owner, rival);
    expect(rival.tumble).toBe(0);
    expect(owner.celebration).toBe(0);
  });
});

describe('orbit', () => {
  it('shows only the held power, and keeps the touch buttons for the orbit', async () => {
    const { createHud } = await import('../src/powers/effects/hud.js');
    const { owner, karts, powers, activate } = setup();
    function icon() {
      const classes = new Set();
      return { dataset: {}, classes, setAttribute() {},
        classList: { toggle(name, on) { if (on) classes.add(name); else classes.delete(name); } } };
    }
    const button = icon(), reverse = icon();
    Object.assign(owner, { local: true, powerIcon: icon(), danger: {} });
    const hud = createHud({}, button, reverse, () => karts, () => powers);
    activate(owner, 'missile3');
    powers.use(owner);
    hud.showTouch(owner, true, powers.time);
    expect(button.hidden).toBe(false);
    expect(button.dataset.kind).toBe('missile');
    hud.updateHud(owner, karts, powers, 0);
    expect(owner.powerIcon.dataset.kind).toBe('');
    owner.drawUntil = 0.8;
    hud.showTouch(owner, true, powers.time);
    expect(reverse.hidden).toBe(false);
    expect(reverse.dataset.action).toBe('backward');
    powers.grant(owner, 'web');
    hud.showTouch(owner, true, powers.time);
    hud.updateHud(owner, karts, powers, 0);
    for (const el of [button, owner.powerIcon]) expect(el.dataset.kind).toBe('web');
    expect(reverse.dataset.action).toBe('backward');
    powers.use(owner);
    powers.use(owner);
    hud.showTouch(owner, true, powers.time);
    expect(reverse.dataset.action).toBe('forward');
  });

  it('picks up a box and launches during the draw without restarting it', () => {
    const { powers, owner, activate } = setup();
    activate(owner, 'boomerang3');
    powers.boxes.push({ s: owner.s, d: owner.d, hiddenUntil: 0 });
    powers.step(0.01, true);
    const deadline = owner.drawUntil;
    expect(deadline).toBeGreaterThan(powers.time);
    expect(powers.use(owner)).toBe(true);
    expect(powers.boomerangs[0].s).toBeGreaterThan(owner.s);
    expect(owner).toMatchObject({ drawUntil: deadline, orbitCount: 2 });
    powers.step(deadline - powers.time, true);
    expect(owner.power).toBeTruthy();
    expect(owner.orbitCount).toBe(2);
  });

  it('deploys the waiting triple only on the press after the last launch', () => {
    const { powers, owner, activate } = setup();
    activate(owner, 'missile3');
    powers.grant(owner, 'boomerang3');
    for (let remaining = 2; remaining >= 0; remaining--) {
      expect(powers.use(owner, -1)).toBe(true);
      expect(owner).toMatchObject({ orbitCount: remaining, power: 'boomerang3', uses: 3 });
    }
    expect(powers.missiles).toHaveLength(3);
    expect(powers.use(owner)).toBe(true);
    expect(owner).toMatchObject({ orbit: 'boomerang', orbitCount: 3, power: '', uses: 0 });
  });

  it('loses both powers with a single notification', () => {
    const { powers, owner, rival, events, activate } = setup();
    activate(owner, 'missile3');
    powers.grant(owner, 'turbo3');
    activate(rival, 'comet');
    powers.runOver(rival, owner);
    expect(owner).toMatchObject({ orbit: '', orbitCount: 0, power: '', uses: 0 });
    expect(owner.orbitStartedAt).toBeUndefined();
    expect(events.filter((e) => e.kind === 'lost')).toEqual([{ kind: 'lost', who: owner.id }]);
  });

  it.each(['launch', 'contact'])('starts the bot shield delay after the last %s', (end) => {
    const { powers, owner, rival, activate } = setup();
    owner.driver = 'bot';
    activate(owner, 'boomerang3');
    const deadline = owner.useDeadline;
    powers.grant(owner, 'shield');
    expect(owner.useDeadline).toBe(deadline);
    powers.use(owner, -1);
    powers.use(owner, -1);
    if (end === 'contact') rival.s = owner.s + 4;
    owner.useDeadline = powers.time;
    powers.step(0.01, true);
    expect(owner).toMatchObject({ orbitCount: 0, power: 'shield', shield: 0 });
    expect(owner.useDeadline - powers.time).toBeGreaterThanOrEqual(3.8);
    expect(owner.useDeadline - powers.time).toBeLessThanOrEqual(11.3);
  });

  it.each(['boomerang', 'missile'])('should deploy three and launch each %s separately', (base) => {
    const { powers, owner, events, activate } = setup();
    activate(owner, base + '3', -1);
    expect(owner).toMatchObject({ power: '', uses: 0, orbit: base, orbitCount: 3, orbitStartedAt: 0 });
    expect(events).toEqual([{ kind: 'activated', who: owner.id, withPower: base + '3' }]);
    const items = powers[base + 's'];
    expect(items).toHaveLength(0);
    for (let remaining = 2; remaining >= 0; remaining--) {
      expect(powers.use(owner, -1)).toBe(true);
      expect(owner.orbitCount).toBe(remaining);
      expect(items).toHaveLength(3 - remaining);
      expect(items.at(-1).s).toBeLessThan(owner.s);
      expect(events.at(-1)).toMatchObject({ kind: 'launched', withPower: base });
    }
    expect(owner.power).toBe('');
    expect(owner.orbitStartedAt).toBeUndefined();
  });

  it.each([false, true])('should apply mutual orbit hits with the grid reversed = %s', (reverse) => {
    const { powers, karts, owner, rival, events, activate } = setup();
    rival.s = owner.s + 4;
    activate(owner, 'boomerang3');
    activate(rival, 'missile3');
    if (reverse) karts.reverse();
    powers.step(0.01, true);
    expect(owner.jump).toBe(BIG_JUMP);
    expect(rival.jump).toBe(HOP);
    for (const k of karts) {
      expect(k.power).toBe('');
      expect(k.orbitStartedAt).toBeUndefined();
    }
    const bursts = events.filter(({ kind }) => kind === 'burst');
    expect(bursts.map(({ n, owner }) => [n, owner])).toEqual([[1, 0], [2, 1]]);
  });

  it('should spend a missile against a shield and knock down the kart on another contact', () => {
    const { powers, owner, rival, events, activate } = setup();
    rival.s = owner.s + 4;
    activate(owner, 'missile3');
    activate(rival, 'shield');
    powers.step(0.01, true);
    expect(owner.orbitCount).toBe(2);
    expect(rival.shield).toBe(0);
    expect(rival.tumble).toBe(0);
    expect(events.at(-1).kind).toBe('blocked');
    powers.step(1.21, true);
    expect(owner.orbitCount).toBe(1);
    expect(owner.celebration).toBeGreaterThan(0);
    expect(rival.jump).toBe(BIG_JUMP);
  });

  it.each(['missile', 'boomerang', 'web', 'trap'])('should intercept an enemy %s before it hits the owner', (kind) => {
    const { powers, owner, rival, events, activate } = setup();
    activate(owner, 'boomerang3');
    activate(rival, kind, -1);
    const items = powers[kind + 's'];
    const obstacle = items[0];
    const obstacleNumber = obstacle.n;
    obstacle.s = owner.s + 1;
    powers.step(0.01, true);
    expect(items).toHaveLength(0);
    expect(owner).toMatchObject({ orbitCount: 2, tumble: 0, stuck: 0 });
    expect(events).toContainEqual({
      kind: 'burst', n: obstacleNumber + 1, withPower: 'boomerang', owner: owner.id, collided: true, s: owner.s, d: owner.d, h: 1.5,
    });
  });

  it('should ignore immune karts and end if the orbit owner is squashed or finishes', () => {
    const { powers, owner, rival, activate } = setup();
    rival.s = owner.s + 4;
    activate(owner, 'boomerang3');
    activate(rival, 'giant');
    powers.step(0.01, true);
    expect(owner.orbitCount).toBe(3);
    expect(rival.tumble).toBe(0);
    powers.squash(rival, owner);
    expect(owner.orbitStartedAt).toBeUndefined();
    expect(owner.power).toBe('');
    owner.squashed = 0;
    activate(owner, 'missile3');
    powers.grant(owner, 'shield');
    owner.finished = 1;
    powers.step(0.01, true);
    expect(owner.power).toBe('shield');
    expect(owner.orbitStartedAt).toBeUndefined();
    expect(owner.orbitCount).toBe(0);
  });

  it('should keep the orbit when caught in a web outside the reach of an interception', () => {
    const { powers, owner, rival, activate } = setup();
    activate(rival, 'web');
    Object.assign(powers.webs[0], { s: owner.s, d: owner.d });
    powers.step(0.01, true);
    expect(owner.stuck).toBeGreaterThan(0);
    activate(owner, 'boomerang3');
    powers.step(0.01, true);
    expect(owner.orbitCount).toBe(3);
    expect(owner.orbitStartedAt).toBeDefined();
  });

  it('should delay a rival missile launch refused by the cooldown', () => {
    const { powers, owner, rival, activate } = setup();
    Object.assign(owner, { human: false, driver: 'bot' });
    activate(owner, 'missile');
    activate(owner, 'missile3');
    expect(powers.missiles).toHaveLength(1);
    owner.useDeadline = powers.time;
    powers.step(0.01, true);
    expect(owner.orbitCount).toBe(3);
    expect(owner.useDeadline - powers.time).toBeGreaterThanOrEqual(1.2);
    expect(powers.missiles).toHaveLength(1);
    expect(rival.tumble).toBe(0);
  });
});

it.each(['boomerang3', 'missile3'])('should draw the remaining %s uses and label them', (kind) => {
  const power = t(`powers.${kind}`);
  const attributes = {};
  const icon = { dataset: {}, setAttribute(key, value) { attributes[key] = value; } };
  showIcon(icon, kind, 2);
  expect(icon.innerHTML.match(/<g /g)).toHaveLength(2);
  expect(attributes['aria-label']).toBe(t('race.powerUses', { power, count: 2 }));
  showIcon(icon, kind, 1);
  expect(icon.innerHTML.match(/<g /g)).toHaveLength(1);
  expect(attributes['aria-label']).toBe(t('race.powerUses', { power, count: 1 }));
});

describe('boomerang against the wall', () => {
  it('should keep flying when launched along the wall anywhere on the lap', () => {
    const { powers, owner, rival, activate } = setup();
    rival.finished = 1; // Out of the way.
    const lostAt = [];
    for (let s = 0; s < LENGTH; s += 5) {
      for (const side of [-1, 1]) for (const angle of [0, 0.05, 0.2]) {
        Object.assign(owner, { s, d: onTrack(s, side * 100), a: side * angle });
        activate(owner, 'boomerang');
        for (let i = 0; i < 66; i++) powers.step(1 / 60, true);
        if (!powers.boomerangs.length) lostAt.push([s, side, angle]);
        powers.boomerangs.length = 0;
      }
    }
    expect(lostAt).toEqual([]);
  });

  it('should leave the wall and count the bounce after a direct hit', () => {
    const { powers, owner, events, activate } = setup();
    Object.assign(owner, { s: 0, d: onTrack(0, 100), a: Math.PI / 2 });
    activate(owner, 'boomerang');
    powers.step(1 / 60, true);
    const [boomerang] = powers.boomerangs;
    expect(boomerang.bounces).toBe(1);
    expect(events.at(-1).kind).toBe('bounced');
    const edge = boomerang.d;
    powers.step(1 / 60, true);
    expect(boomerang.d).toBeLessThan(edge);
  });
});

describe('barrier thrown forward', () => {
  // Turns a point of the track into a point of the world.
  const inWorld = ({ s, d }) => {
    const { p, r } = frame(s, newFrame());
    return [p.x + r.x * d, p.z + r.z * d];
  };

  it.each(['web', 'trap'])('should send the %s in a straight line until it lands or meets the wall', (kind) => {
    const { powers, owner, rival, activate } = setup();
    rival.finished = 1; // Out of the way.
    const list = powers[kind + 's'];
    let landed = 0, stopped = 0;
    for (let s = 0; s < LENGTH; s += 25) {
      Object.assign(owner, { s, d: 0, a: 0.1, v: 35 });
      activate(owner, kind, 1);
      const [item] = list, path = [inWorld(item)];
      while (item.airborne > 0) {
        powers.step(1 / 60, true);
        if (item.vs || item.vd) path.push(inWorld(item));
      }
      if (item.vs || item.vd) landed++;
      else {
        stopped++;
        expect(Math.abs(item.d)).toBeCloseTo(limitAt(item.s, item.d), 5);
      }
      const [x, z] = path[0], [ex, ez] = path.at(-1), length = Math.hypot(ex - x, ez - z);
      for (const [px, pz] of path) expect(Math.abs((px - x) * (ez - z) - (pz - z) * (ex - x)) / length).toBeLessThan(0.6);
      list.length = 0;
    }
    expect(landed).toBeGreaterThan(0);
    expect(stopped).toBeGreaterThan(0);
  });
});
