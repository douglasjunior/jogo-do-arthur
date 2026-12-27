// Each camera sees name tags above the other people’s karts.
import * as THREE from 'three';
import { scene } from '../world/scene.js';
import { clothingColor } from './player-list.js';
import { giantScale } from '../powers/transformations.js';

const COLORS = ['#1f7fe0', '#d6336c']; // Matches --player-one and --player-two in the stylesheet.
const LAYER = 5; // Each camera only sees the other player's layer.
const DISTANT = 130; // Hide the name tag beyond this distance.
const ELEVATION = 4.3;

function drawTag(partColor, number) {
  const screen = document.createElement('canvas');
  screen.width = 320; screen.height = 80;
  const x = screen.getContext('2d');
  x.fillStyle = partColor;
  x.beginPath(); x.roundRect(4, 4, 312, 58, 29); x.fill();
  x.beginPath(); x.moveTo(146, 60); x.lineTo(160, 78); x.lineTo(174, 60); x.fill();
  x.fillStyle = '#ffffff';
  x.font = '800 42px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(`Jogador ${number}`, 160, 35);
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const drawings = COLORS.map((color, slot) => drawTag(color, slot + 1));

export const nameTagLayer = (k) => LAYER + (k.number === undefined ? k.slot : k.id);

export function createNameTag(k) {
  const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: k.number === undefined ? drawings[k.slot] : drawTag(clothingColor(k.hero), k.number), transparent: true, depthWrite: false, fog: false }));
  e.center.set(0.5, 0);
  e.layers.set(nameTagLayer(k));
  if (k.number === undefined) k.camera.layers.enable(LAYER + 1 - k.slot);
  k.nameTag = e;
  scene.add(e);
}
export function removeNameTag(k) {
  if (!k.nameTag) return;
  scene.remove(k.nameTag);
  if (k.number !== undefined) k.nameTag.material.map.dispose();
  k.nameTag.material.dispose();
}

// Before rendering for this viewer, scale the tag with distance so it stays readable.
export function scaleNameTag(other, viewer) {
  const e = other.nameTag, g = other.m.group.position;
  e.position.set(g.x, g.y + ELEVATION * giantScale(other), g.z);
  const distant = e.position.distanceTo(viewer.camera.position);
  let high = Math.max(0.6, distant * 0.055), near = 1;
  // Up to five tags share the screen online, so they shrink on a narrow one and fade right beside the camera.
  if (other.number !== undefined) {
    high *= Math.min(1, Math.max(0.6, viewer.camera.aspect));
    near = Math.min(1, Math.max(0, (distant - 5) / 4));
  }
  e.scale.set(high * 4, high, 1);
  e.material.opacity = 0.88 * near * Math.min(1, Math.max(0, (DISTANT - distant) / 30));
}
