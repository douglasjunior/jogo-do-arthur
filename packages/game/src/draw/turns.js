// Rotations in radians. Each turn happens around an axis that the one before already turned, first x, then y, then z.
import * as pc from 'playcanvas';

const DEGREES = 180 / Math.PI, whole = new pc.Quat(), step = new pc.Quat();
const around = (axis, angle) => step.setFromAxisAngle(axis, angle * DEGREES);

export function turn(entity, x, y = 0, z = 0) {
  entity.setLocalRotation(whole.setFromAxisAngle(pc.Vec3.RIGHT, x * DEGREES).mul(around(pc.Vec3.UP, y)).mul(around(pc.Vec3.BACK, z)));
}
// Points the front of something along the road, and then turns it on the surface: y, then x for a tumble.
export function face(entity, way, y = 0, x = 0) {
  whole.setFromAxisAngle(pc.Vec3.UP, Math.atan2(way.x, way.z) * DEGREES).mul(around(pc.Vec3.RIGHT, -Math.asin(Math.max(-1, Math.min(1, way.y)))));
  entity.setRotation(whole.mul(around(pc.Vec3.UP, y)).mul(around(pc.Vec3.RIGHT, x)));
}
export const moveTo = (entity, { x, y, z }) => entity.setPosition(x, y, z);
export const resize = (entity, x, y = x, z = x) => entity.setLocalScale(x, y, z);
