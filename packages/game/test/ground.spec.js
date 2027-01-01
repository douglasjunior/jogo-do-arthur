import { expect, it, rs } from '@rstest/core';
import * as pc from 'playcanvas';
import { groundMaterial } from '../src/draw/materials.js';

rs.mock('../src/draw/screen.js', () => ({}));

it('keeps the grain or board on UV0 and reads the linear shade on UV1', () => {
  const picture = {}, shade = {}, tiling = new pc.Vec2(1 / 15, 1 / 15);
  const ground = groundMaterial(picture, shade, tiling);
  expect(ground.useLighting).toBe(false);
  expect(ground.diffuseMap).toBe(picture);
  expect(ground.diffuseMapUv).toBe(0);
  expect(ground.diffuseMapTiling).toEqual(tiling);
  expect(ground.diffuseVertexColor).toBe(true);
  expect(ground.diffuse.clone().linear().r).toBeCloseTo(2);
  expect(ground.lightMap).toBe(shade);
  expect(ground.lightMapUv).toBe(1);
  expect(ground.lightMapChannel).toBe('rrr');
  expect(ground.onUpdateShader({ lightMapEncoding: 'srgb' }).lightMapEncoding).toBe('linear');
});
