// The lamps that shine by themselves and move together: steady, rainbow, blinking or in pulses.
// Every pose comes straight from the clock of the race, which may stop, jump or start again.
import * as pc from 'playcanvas';
import * as THREE from 'three';
import { device } from '../draw/screen.js';
import { flat } from '../draw/materials.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils, fraction = (v) => v - Math.floor(v);

// All of them read one small picture, a row for each way of shining, and only the picture moves. art/scenery.py says which row each
// lamp takes. From the bottom: steady, rainbow, blinking and pulses. Between the first two the white turns slowly into the rainbow.
const WIDE = 512, HIGH = 64, SPEED = 0.22, BLINKS = 5, PULSES = 2; // Speed in pictures per second.
const rainbow = (u) => [0, 2 / 3, 1 / 3].map((shift) => { const c = clamp(Math.abs(fraction(u + shift) * 6 - 3) - 1, 0, 1); return c * c * (3 - 2 * c); });
const blink = (u, rest) => { const beat = Math.abs(fraction(u * BLINKS) * 2 - 1); return lerp(rest, 1, smoothstep(beat, 0.4, 0.6)); };
const pulse = (u) => { const beat = fraction(u * PULSES); return smoothstep(beat, 0.72, 1) * (1 - smoothstep(beat, 0.985, 1)); };
function colorAt(u, row, rest) {
  if (row > 0.75) return [0.8, 0.66, 0.34].map((c) => c * pulse(u));
  if (row > 0.5) return Array(3).fill(blink(u, rest));
  return rainbow(u).map((c) => lerp(1, c, clamp((row - 0.125) * 4, 0, 1)));
}
function createPicture(rest) {
  const texture = new pc.Texture(device, { width: WIDE, height: HIGH, format: pc.PIXELFORMAT_SRGBA8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_CLAMP_TO_EDGE }), pixels = texture.lock();
  for (let j = 0; j < HIGH; j++) for (let i = 0; i < WIDE; i++) pixels.set([...colorAt((i + 0.5) / WIDE, 1 - (j + 0.5) / HIGH, rest).map((c) => Math.round(c * 255)), 255], (j * WIDE + i) * 4);
  texture.unlock();
  return texture;
}

// `lamp` draws the lamps of things and `bright` the ones of the sky, that shine over what is behind them. `rest` is the light that the
// blinking ones keep between two blinks.
export function createLamps({ rest = 0.22 } = {}) {
  const picture = createPicture(rest), shining = { emissiveMap: picture, emissiveVertexColor: true, cull: pc.CULLFACE_NONE };
  const lamp = flat(shining), bright = flat({ ...shining, useFog: false, blendType: pc.BLEND_ADDITIVE, depthWrite: false }), looks = [lamp, bright];
  const lamps = {
    lamp, bright,
    // The offset is never 0, because the engine would prepare another material for a picture that stands still.
    move(time) { for (const look of looks) { look.emissiveMapOffset.x = 2 - fraction(time * SPEED); look.update(); } },
    free() { for (const look of looks) look.destroy(); picture.destroy(); },
  };
  lamps.move(0);
  return lamps;
}
