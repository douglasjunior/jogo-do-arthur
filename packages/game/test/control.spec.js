import { describe, expect, it } from '@rstest/core';

import { CONTROL_TIMEOUT_MS, createHostControl, isNewer } from '../src/net/control.js';

describe('control', () => {
  it('compares wrapping 8-bit control numbers', () => {
    expect(isNewer(1, 0)).toBe(true);
    expect(isNewer(127, 0)).toBe(true);
    expect(isNewer(0, 255)).toBe(true);
    expect(isNewer(5, 250)).toBe(true);

    expect(isNewer(0, 0)).toBe(false);
    expect(isNewer(0, 1)).toBe(false);
    expect(isNewer(128, 0)).toBe(false);
    expect(isNewer(255, 0)).toBe(false);
  });

  it('tracks ownership, takes over silent devices, and returns control on matching number', () => {
    const ctrl = createHostControl();
    ctrl.own(4, 'dev-a');
    ctrl.own(5, 'dev-a');

    expect(ctrl.owner(4)).toBe('dev-a');
    expect(ctrl.owner(0)).toBeNull();
    expect(ctrl.control(4)).toBe(0);
    expect(ctrl.control(0)).toBe(0);
    expect(ctrl.hosted(4)).toBe(false);
    expect(ctrl.hosted(0)).toBe(false);

    ctrl.heard('dev-a', 1000);
    expect(ctrl.due(1000 + CONTROL_TIMEOUT_MS)).toEqual([]);
    expect(ctrl.accept(4, 'dev-a', 0)).toBe('sample');
    expect(ctrl.accept(4, 'dev-b', 0)).toBe('ignore');
    expect(ctrl.accept(4, 'dev-a', 1)).toBe('ignore');
    expect(ctrl.accept(99, 'dev-a', 0)).toBe('ignore');

    expect(ctrl.due(1000 + CONTROL_TIMEOUT_MS + 1)).toEqual([4, 5]);
    expect(ctrl.hosted(4)).toBe(true);
    expect(ctrl.control(4)).toBe(1);
    expect(ctrl.control(5)).toBe(1);

    // Already hosted karts are not taken over again.
    expect(ctrl.due(5000)).toEqual([]);

    // Old control number is ignored while hosted.
    expect(ctrl.accept(4, 'dev-a', 0)).toBe('ignore');
    expect(ctrl.hosted(4)).toBe(true);

    // Matching current control number hands the kart back.
    expect(ctrl.accept(4, 'dev-a', 1)).toBe('return');
    expect(ctrl.hosted(4)).toBe(false);
    expect(ctrl.accept(4, 'dev-a', 1)).toBe('sample');
  });

  it('takes over a device that was never heard from and wraps control numbers past 255', () => {
    const ctrl = createHostControl(100);
    ctrl.own(2, 'dev-late');

    expect(ctrl.due(0)).toEqual([2]);
    expect(ctrl.control(2)).toBe(1);

    for (let i = 1; i < 256; i++) {
      expect(ctrl.accept(2, 'dev-late', i)).toBe('return');
      ctrl.heard('dev-late', i * 200);
      expect(ctrl.due(i * 200 + 101)).toEqual([2]);
    }
    expect(ctrl.control(2)).toBe(0);
  });
});
