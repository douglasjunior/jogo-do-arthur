// In duo, each player sees a small name tag above the other player's kart.
import * as THREE from 'three';
import { scene } from '../world/scene.js';
import { giantScale } from '../powers/transformations.js';

const COLORS = ['#1f7fe0', '#d6336c']; // Matches --player-one and --player-two in the stylesheet.
const LAYER = 5; // Each camera only sees the other player's layer.
const DISTANT = 130; // Hide the name tag beyond this distance.
const ELEVATION = 4.3;

const drawings = COLORS.map((partColor, j) => {
  const screen = document.createElement('canvas');
  screen.width = 320; screen.height = 80;
  const x = screen.getContext('2d');
  x.fillStyle = partColor;
  x.beginPath(); x.roundRect(4, 4, 312, 58, 29); x.fill();
  x.beginPath(); x.moveTo(146, 60); x.lineTo(160, 78); x.lineTo(174, 60); x.fill();
  x.fillStyle = '#ffffff';
  x.font = '800 42px ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(`Jogador ${j + 1}`, 160, 35);
  const t = new THREE.CanvasTexture(screen);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
});

export function createNameTag(k) {
  const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: drawings[k.slot], transparent: true, depthWrite: false, fog: false }));
  e.center.set(0.5, 0);
  e.layers.set(LAYER + k.slot);
  k.camera.layers.enable(LAYER + 1 - k.slot);
  k.nameTag = e;
  scene.add(e);
}
export function removeNameTag(k) {
  if (!k.nameTag) return;
  scene.remove(k.nameTag);
  k.nameTag.material.dispose();
}

// Before rendering for this viewer, scale the tag with distance so it stays readable.
export function scaleNameTag(other, viewer) {
  const e = other.nameTag, g = other.m.group.position;
  e.position.set(g.x, g.y + ELEVATION * giantScale(other), g.z);
  const distant = e.position.distanceTo(viewer.camera.position);
  const high = Math.max(0.6, distant * 0.055);
  e.scale.set(high * 4, high, 1);
  e.material.opacity = 0.88 * Math.min(1, Math.max(0, (DISTANT - distant) / 30));
}
