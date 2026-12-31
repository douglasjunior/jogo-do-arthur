// The canvas, the engine that draws on it and the views, one per player.
import * as pc from 'playcanvas';
import { $ } from '../util.js';
import { readPictures } from './pictures.js';
import { HAS_MIRROR } from '../race/mirror.js';
import { soundManager } from '../sound/manager.js';

export const screen = $('screen');
export let device, app;

const VIEWS = 2, NEAR = 0.3, FAR = 1200;
const views = [];
let studio, flipped;

// WebGPU is the fastest way to draw, and the browser only offers it on a secure address. WebGL draws the same picture everywhere else.
export async function openScreen() {
  const kinds = new URLSearchParams(location.search).has('webgl') ? [pc.DEVICETYPE_WEBGL2] : [pc.DEVICETYPE_WEBGPU, pc.DEVICETYPE_WEBGL2];
  device = await pc.createGraphicsDevice(screen, { deviceTypes: kinds, antialias: true, powerPreference: 'high-performance' });
  const options = new pc.AppOptions();
  Object.assign(options, { graphicsDevice: device, soundManager, componentSystems: [pc.RenderComponentSystem, pc.CameraComponentSystem, pc.LightComponentSystem], resourceHandlers: [pc.TextureHandler, pc.ContainerHandler] });
  app = new pc.AppBase(screen);
  app.init(options);
  readPictures(app.loader.getHandler('texture'));
  app.autoRender = false; // The game asks for each picture, because a paused race needs few of them.
  app.setCanvasFillMode(pc.FILLMODE_NONE);
  app.start();
  app.scene.ambientLight = pc.Color.BLACK;
  app.scene.layers.getLayerById(pc.LAYERID_SKYBOX).enabled = false; // Each track shows its own sky.
  for (let j = 0; j < VIEWS; j++) views.push(createView(j));
  showViews(1);
  const layer = new pc.Layer({ name: 'studio' });
  app.scene.layers.push(layer);
  studio = { layer: layer.id, eye: createEye('studio', [layer.id]) };
  studio.eye.enabled = false;
  if (!HAS_MIRROR) return;
  flipped = createEye('flipped', views.flatMap((v) => [v.sky, v.layer]).concat(pc.LAYERID_WORLD), -1);
  Object.assign(flipped.camera, { flipFaces: true, rect: new pc.Vec4(0, 0, 1 / 64, 1 / 64) });
  flipped.enabled = false;
}
// The flipped faces of the mirror are another pipeline for the graphics chip. While a world rehearses, this draws it flipped too, in a
// corner that the first view then covers.
export function rehearseFlipped(on) { if (flipped) flipped.enabled = on; }

function createEye(name, layers, priority = 0) {
  const eye = new pc.Entity(name);
  eye.addComponent('camera', { priority, nearClip: NEAR, farClip: FAR, toneMapping: pc.TONEMAP_NONE, gammaCorrection: pc.GAMMA_SRGB, layers });
  app.root.addChild(eye);
  return eye;
}
// Each view has two layers that only it sees: its sky, behind everything, and what belongs to one player's part of the screen.
function createView(j) {
  const sky = new pc.Layer({ name: `sky ${j}` }), own = new pc.Layer({ name: `view ${j}` });
  app.scene.layers.insert(sky, 0);
  app.scene.layers.push(own);
  // A later view draws over the ones before it, as the mirror does.
  return { eye: createEye(`view ${j}`, [sky.id, pc.LAYERID_WORLD, own.id], j), sky: sky.id, layer: own.id, sight: new pc.Frustum() };
}
export const viewLayer = (j) => views[j].layer;
export const skyLayers = () => views.map((v) => v.sky);
export const viewRotation = (j) => views[j].eye.getRotation();
// What fits in the picture of a view, since its last `aim`.
export const viewSight = (j) => views[j].sight;
// Makes only one view draw a shape of the world.
export function showOnlyIn(j, mi) {
  const { camera } = views[j].eye.camera;
  mi.isVisibleFunc = (seer) => seer === camera;
}
export const litLayers = () => [pc.LAYERID_WORLD, ...views.map((v) => v.layer), studio.layer];
export const showViews = (count) => views.forEach(({ eye }, j) => { eye.enabled = j < count; });

export function setAir({ color, near, far }) {
  // The air is part of the shader, so whoever rehearses the world needs the same air as whoever draws it in a race.
  for (const eye of [...views.map((v) => v.eye), ...(flipped ? [flipped] : [])]) {
    const fog = eye.camera.fog = new pc.FogParams();
    Object.assign(fog, { type: pc.FOG_LINEAR, start: near, end: far });
    fog.color.copy(color);
    eye.camera.clearColor = color;
  }
}

export function resizeScreen(width, height, ratio) {
  app.setCanvasResolution(pc.RESOLUTION_FIXED, Math.round(width * ratio), Math.round(height * ratio));
}

// `box` is the place of the view on the screen: left, bottom, width and height, from 0 to 1.
// `window` draws only a part of a larger picture, or more than it: the size of that picture, then the left, top, width and height of the part.
// `mirrored` swaps left and right, as a mirror does. That turns every face around, so the camera has to flip them back.
const target = new pc.Vec3(), projection = new pc.Mat4(), toView = new pc.Mat4();
export function aim(j, { from, to, fov, box = [0, 0, 1, 1], window: part, mirrored = false }) {
  const { eye, sight } = views[j], { camera } = eye, width = screen.width * box[2], height = screen.height * box[3];
  camera.fov = fov;
  camera.rect = new pc.Vec4(...box);
  camera.flipFaces = mirrored;
  eye.setPosition(from.x, from.y, from.z);
  eye.lookAt(target.set(to.x, to.y, to.z));
  camera.calculateProjection = part || mirrored ? (matrix) => {
    const [fullWidth, fullHeight, x, y, partWidth, partHeight] = part ?? [width, height, 0, 0, width, height], high = 2 * NEAR * Math.tan((fov * Math.PI) / 360), wide = (high * fullWidth) / fullHeight;
    const left = wide * (x / fullWidth - 0.5), right = left + (wide * partWidth) / fullWidth, top = high * (0.5 - y / fullHeight);
    matrix.setFrustum(mirrored ? right : left, mirrored ? left : right, top - (high * partHeight) / fullHeight, top, NEAR, FAR);
  } : null;
  if (camera.calculateProjection) camera.calculateProjection(projection);
  else projection.setPerspective(fov, width / height, NEAR, FAR);
  sight.setFromMat4(projection.mul(toView.copy(eye.getWorldTransform()).invert()));
}

export const drawNextFrame = () => { app.renderNextFrame = true; };
export const drawNow = () => app.render();

// Takes a square photo of what is in the studio layer. It is drawn in a corner of the screen and the next picture covers it.
export const studioLayer = () => studio.layer;
export function photograph(size, { from, to, fov, color }) {
  const { eye } = studio, open = views.filter((v) => v.eye.enabled), photo = document.createElement('canvas');
  photo.width = photo.height = size;
  for (const v of open) v.eye.enabled = false;
  eye.enabled = true;
  eye.camera.fov = fov;
  eye.camera.clearColor = color;
  eye.camera.rect = new pc.Vec4(0, 0, size / screen.width, size / screen.height);
  eye.setPosition(from.x, from.y, from.z);
  eye.lookAt(target.set(to.x, to.y, to.z));
  app.render();
  photo.getContext('2d').drawImage(screen, 0, screen.height - size, size, size, 0, 0, size, size);
  eye.enabled = false;
  for (const v of open) v.eye.enabled = true;
  return photo;
}
