// Tilting the device steers the kart like a wheel. The reading tells us where up is and how far the screen has turned.
// Tilt is relative to the ground, so the device can be upright or nearly flat.
import { isApple } from './util.js';

const DEAD_ZONE = 3, FULL_TURN = 24; // In degrees. The kart goes straight within DEAD_ZONE and turns fully at FULL_TURN.
const SENSOR_ATTEMPTS = 30; // Counts 50 ms waits because building the track can delay sensor readings.
const RAD = Math.PI / 180;
let enabled = false, on = false, hasReading = false, hasOrientationReading = false, side = 0;
const average = [0, 0, 0];

// Degrees the screen has turned from the position the sensor axes follow. Apple's axes always follow portrait, but some
// iPads count screen.orientation.angle from landscape, so only window.orientation matches the axes there.
function screenAngle() {
  const angle = screen.orientation?.angle, legacy = window.orientation;
  return (isApple ? legacy ?? angle : angle ?? legacy) ?? 0;
}

// The vector (x, y, z) points up in device coordinates. On an upright device x points right and y points toward the top.
function sampleTilt(x, y, z) {
  const a = screenAngle() * RAD, size = Math.hypot(x, y, z);
  if (!size) return;
  const degrees = -Math.asin(Math.max(-1, Math.min(1, (x * Math.cos(a) - y * Math.sin(a)) / size))) / RAD;
  side = Math.sign(degrees) * Math.min(1, Math.max(0, Math.abs(degrees) - DEAD_ZONE) / (FULL_TURN - DEAD_ZONE));
  hasReading = true;
}
function onOrientation({ beta, gamma }) {
  if (beta == null || gamma == null) return;
  hasOrientationReading = true;
  const b = beta * RAD, g = gamma * RAD;
  sampleTilt(-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g));
}
// An accelerometer is the fallback on devices without a gyroscope. Averaging smooths its noisier readings.
function onMotion({ accelerationIncludingGravity: f }) {
  if (hasOrientationReading || f?.x == null) return;
  const signal = isApple ? -1 : 1; // Apple reports the opposite sign.
  [f.x, f.y, f.z].forEach((v, i) => { average[i] += (v * signal - average[i]) * 0.25; });
  sampleTilt(...average);
}

// Call from a touch so iPad and iPhone can ask for permission. Returns '' or the failure reason.
export async function enableSensor() {
  if (on) return '';
  if (!isSecureContext) return 'address'; // The browser only exposes the sensor in a secure context.
  let response = 'granted';
  try { response = await window.DeviceOrientationEvent?.requestPermission?.() ?? response; } catch { response = 'denied'; }
  // An arriving reading determines success. The permission response explains failures.
  addEventListener('deviceorientation', onOrientation);
  addEventListener('devicemotion', onMotion);
  for (let i = 0; !hasReading && i < SENSOR_ATTEMPTS; i++) await new Promise((r) => setTimeout(r, 50));
  on = hasReading;
  if (on) return '';
  removeEventListener('deviceorientation', onOrientation);
  removeEventListener('devicemotion', onMotion);
  return response === 'granted' ? 'unavailable' : 'denied';
}
export const useTilt = (yes) => { enabled = yes; };
export const tiltSteering = () => (enabled && on ? side : 0);
