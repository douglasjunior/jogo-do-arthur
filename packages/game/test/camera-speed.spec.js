import { expect, it } from '@rstest/core';
import { baseFov, boostFov, followSpeed, newChase } from '../src/race/camera-speed.js';

const turbo = boostFov(false, true, false), drift = boostFov(false, false, true);
const run = (view, boost, frames, fps = 60) => {
  for (let i = 0; i < frames; i++) followSpeed(view, 2, 1, boost, 1 / fps);
  return view;
};

it('narrows continuously across wide views', () => {
  expect(baseFov(0.9)).toBe(78);
  expect(baseFov(1)).toBe(68);
  expect(baseFov(2.55)).toBeCloseTo(65.5);
  for (const [aspect, fov] of [[2.2, 68], [2.9, 63]]) {
    expect(baseFov(aspect - 0.001)).toBeCloseTo(fov, 3);
    expect(baseFov(aspect + 0.001)).toBeCloseTo(fov, 3);
  }
});

it('opens slowly at first and takes only the strongest boost', () => {
  const view = newChase(2);
  for (const [speed, fov] of [[0, 62], [0.5, 64.5], [1, 72]]) {
    followSpeed(view, 2, speed, 0, 5);
    expect(view.fov).toBeCloseTo(fov);
  }
  expect(boostFov(true, true, true)).toBe(20);
  expect(boostFov(false, true, true)).toBe(12);
  expect(drift).toBe(6);
  expect(boostFov(false, false, false)).toBe(0);
});

it('keeps the kart the same projected size in turbo after the kick', () => {
  const view = run(newChase(2), 0, 240);
  const size = () => 1 / (view.back * Math.tan(view.fov * Math.PI / 360));
  const before = size();
  run(view, turbo, 60);
  expect(view.fov).toBeCloseTo(84);
  expect(size()).toBeCloseTo(before, 6);
});

it('matches at 30 and 60 frames per second even during the kick', () => {
  const a = run(newChase(2), turbo, 3, 30), b = run(newChase(2), turbo, 6);
  for (const key of ['fov', 'back', 'height']) expect(a[key]).toBeCloseTo(b[key], 10);
});

it('replaces the kick on restart and settles while the boost is held', () => {
  const view = newChase(2), quiet = newChase(2);
  for (const [boost, frames, expected] of [[drift, 7, 1.5], [0, 1, null], [turbo, 7, 3], [turbo, 14, 0], [turbo, 20, 0]]) {
    run(view, boost, frames);
    for (let i = 0; i < frames; i++) followSpeed(quiet, 2, 1, boost, 1 / 60, true);
    if (expected === null) continue;
    expect(view.fov - quiet.fov).toBeCloseTo(expected, 8);
    expect(view.back - quiet.back).toBeCloseTo(expected * 0.55 / 3, 8);
  }
});

it('lowers the view with speed and leaves the rocket pullback uncompensated', () => {
  const view = newChase(2);
  followSpeed(view, 2, 0, 0, 1);
  const still = view.height;
  run(view, 0, 240);
  const cruising = view.back;
  expect(still - view.height).toBeCloseTo(0.7);
  run(view, turbo, 60);
  expect(still - view.height).toBeCloseTo(1);
  run(view, boostFov(true, false, false), 240);
  expect(view.back).toBeCloseTo(cruising);
  expect(view.fov).toBeCloseTo(92);
});
