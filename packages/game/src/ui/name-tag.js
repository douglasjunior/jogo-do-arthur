// Each view shows name tags above the other people’s karts.
import { onLanguageChange, t } from '../i18n/i18n.js';
import * as pc from 'playcanvas';
import { viewLayer, viewRotation } from '../draw/screen.js';
import { card, flat, show, textureOf } from '../draw/materials.js';
import { PLAYERS } from '../util.js';
import { portraitPicture } from './portrait.js';
import { giantScale } from '../powers/transformations.js';

const COLORS = ['#1f7fe0', '#d6336c']; // Matches --player-one and --player-two in the stylesheet.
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
  return textureOf(screen);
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
  return textureOf(screen);
}
const taggedKarts = new Set();
const drawNameTag = (k) => k.number === undefined ? drawTag(COLORS[k.slot], k.slot + 1) : drawHeroTag(k.hero);
function paint({ look }, k) {
  look.emissiveMap?.destroy();
  look.emissiveMap = look.opacityMap = drawNameTag(k);
  look.opacityMapChannel = 'a';
  look.update();
}
onLanguageChange(() => { for (const k of taggedKarts) paint(k.nameTag, k); });

let paper;
export function createNameTag(k) {
  k.nameTag = { look: flat({ blendType: pc.BLEND_NORMAL, depthWrite: false, useFog: false }), views: new Map() };
  paint(k.nameTag, k);
  taggedKarts.add(k);
}
export function removeNameTag(k) {
  if (!k.nameTag) return;
  taggedKarts.delete(k);
  for (const e of k.nameTag.views.values()) e.destroy();
  k.nameTag.look.emissiveMap.destroy();
  k.nameTag.look.destroy();
  k.nameTag = null;
}

// Before rendering for this viewer, scale the tag with distance so it stays readable.
export function scaleNameTag(other, viewer) {
  const { look, views } = other.nameTag, { x, y, z } = other.m.position, { from, aspect } = viewer.camera;
  if (!views.has(viewer)) views.set(viewer, show(paper ??= card(0), look, { solid: false, always: true, layers: [viewLayer(viewer.slot)] }));
  const e = views.get(viewer), top = y + ELEVATION * giantScale(other), distant = Math.hypot(x - from.x, top - from.y, z - from.z);
  e.setPosition(x, top, z);
  e.setRotation(viewRotation(viewer.slot));
  let high = Math.max(0.6, distant * 0.055), near = 1, shape = 4;
  // Up to five tags share the screen online, so they shrink on a narrow one and fade right beside the camera.
  if (other.number !== undefined) {
    shape = HERO_TAG.width / HERO_TAG.height;
    // A short view, such as a phone's, needs larger tags to keep the names readable.
    const short = Math.min(1.6, Math.max(1, (620 * PLAYERS) / innerHeight));
    high *= 1.25 * short * Math.min(1, Math.max(0.6, aspect));
    near = Math.min(1, Math.max(0, (distant - 5) / 4));
  }
  e.setLocalScale(high * shape, high, 1);
  e.render.meshInstances[0].setParameter('material_opacity', (other.number === undefined ? 0.88 : 1) * near * Math.min(1, Math.max(0, (DISTANT - distant) / 30)));
}
