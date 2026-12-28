// Each camera sees name tags above the other people’s karts.
import { onLanguageChange, t } from '../i18n/i18n.js';
import * as THREE from 'three';
import { scene } from '../world/scene.js';
import { PLAYERS } from '../util.js';
import { portraitPicture } from './portrait.js';
import { giantScale } from '../powers/transformations.js';

const COLORS = ['#1f7fe0', '#d6336c']; // Matches --player-one and --player-two in the stylesheet.
const LAYER = 5; // Each camera only sees the other player's layer.
const DISTANT = 130; // Hide the name tag beyond this distance.
const ELEVATION = 4.3;

function drawTag(partColor, player) {
  const screen = document.createElement('canvas');
  screen.width = 320; screen.height = 80;
  const x = screen.getContext('2d');
  x.fillStyle = partColor;
  x.beginPath(); x.roundRect(4, 4, 312, 58, 29); x.fill();
  x.beginPath(); x.moveTo(146, 60); x.lineTo(160, 78); x.lineTo(174, 60); x.fill();
  x.fillStyle = '#ffffff';
  x.font = '800 42px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(t('common.player', { player }), 160, 35, 280);
  const texture = new THREE.CanvasTexture(screen);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
// Online, the face and the name tell who each person is.
const HERO_TAG = { width: 512, height: 112 };
function drawHeroTag(hero) {
  const screen = document.createElement('canvas'), { width, height } = HERO_TAG;
  screen.width = width; screen.height = height;
  const x = screen.getContext('2d'), face = 88, middle = 48;
  x.font = '800 46px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
  const name = t(`heroes.${hero.id}`);
  const long = Math.min(width - 4, face + x.measureText(name).width + 40), left = (width - long) / 2;
  x.fillStyle = '#fffaf0'; x.strokeStyle = '#2b2456'; x.lineWidth = 6;
  x.beginPath(); x.moveTo(width / 2 - 14, 90); x.lineTo(width / 2, 108); x.lineTo(width / 2 + 14, 90); x.stroke(); x.fill();
  x.beginPath(); x.roundRect(left + 3, 5, long - 6, 86, 43); x.stroke(); x.fill();
  x.beginPath(); x.moveTo(width / 2 - 14, 88); x.lineTo(width / 2 + 14, 88); x.lineTo(width / 2, 104); x.fill();
  x.fillStyle = '#2b2456'; x.textBaseline = 'middle';
  x.fillText(name, left + face + 14, middle + 2, long - face - 30);
  x.beginPath(); x.arc(left + face / 2 + 4, middle, face / 2 - 5, 0, Math.PI * 2); x.stroke(); x.clip();
  x.drawImage(portraitPicture(hero), left + 4, middle - face / 2, face, face);
  const texture = new THREE.CanvasTexture(screen);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const taggedKarts = new Set();
const drawNameTag = (k) => k.number === undefined ? drawTag(COLORS[k.slot], k.slot + 1) : drawHeroTag(k.hero);

onLanguageChange(() => {
  for (const k of taggedKarts) {
    const material = k.nameTag.material;
    material.map.dispose();
    material.map = drawNameTag(k);
  }
});

export const nameTagLayer = (k) => LAYER + (k.number === undefined ? k.slot : k.id);

export function createNameTag(k) {
  const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: drawNameTag(k), transparent: true, depthWrite: false, fog: false }));
  e.center.set(0.5, 0);
  e.layers.set(nameTagLayer(k));
  if (k.number === undefined) k.camera.layers.enable(LAYER + 1 - k.slot);
  k.nameTag = e;
  taggedKarts.add(k);
  scene.add(e);
}
export function removeNameTag(k) {
  if (!k.nameTag) return;
  scene.remove(k.nameTag);
  taggedKarts.delete(k);
  k.nameTag.material.map.dispose();
  k.nameTag.material.dispose();
  k.nameTag = null;
}

// Before rendering for this viewer, scale the tag with distance so it stays readable.
export function scaleNameTag(other, viewer) {
  const e = other.nameTag, g = other.m.group.position;
  e.position.set(g.x, g.y + ELEVATION * giantScale(other), g.z);
  const distant = e.position.distanceTo(viewer.camera.position);
  let high = Math.max(0.6, distant * 0.055), near = 1, shape = 4;
  // Up to five tags share the screen online, so they shrink on a narrow one and fade right beside the camera.
  if (other.number !== undefined) {
    shape = HERO_TAG.width / HERO_TAG.height;
    // A short view, such as a phone's, needs larger tags to keep the names readable.
    const short = Math.min(1.6, Math.max(1, (620 * PLAYERS) / innerHeight));
    high *= 1.25 * short * Math.min(1, Math.max(0.6, viewer.camera.aspect));
    near = Math.min(1, Math.max(0, (distant - 5) / 4));
  }
  e.scale.set(high * shape, high, 1);
  e.material.opacity = (other.number === undefined ? 0.88 : 1) * near * Math.min(1, Math.max(0, (DISTANT - distant) / 30));
}
