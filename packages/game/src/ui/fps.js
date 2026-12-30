// A frame counter for testing on real devices, shown with ?fps in the address. It counts the frames that the game draws.
import { race } from '../race/state.js';
import { frameTestMs, profileFrames } from '../draw/frame-rate.js';
import { screen } from '../draw/screen.js';

const REFRESH = 500, BREAK = 1000; // Milliseconds. A longer gap is a pause or a hidden page, not a slow frame.

const panel = profileFrames && document.body.appendChild(Object.assign(document.createElement('output'), { id: 'fps' }));
let last = 0, recent = [], total = { frames: 0, time: 0, slowest: 0 }, wasRacing = false;

export function countFrame(now) {
  if (!profileFrames) return;
  const gap = now - last, racing = race.state === 'racing';
  last = now;
  if (gap > BREAK) return;
  recent.push(gap);
  // The average and the slowest moment belong to one race.
  if (racing && !wasRacing) total = { frames: 0, time: 0, slowest: Infinity };
  wasRacing = racing;
  if (racing) { total.frames++; total.time += gap; }
  const time = recent.reduce((a, b) => a + b);
  if (time < REFRESH) return;
  const fps = (1000 * recent.length) / time;
  recent = [];
  if (racing) total.slowest = Math.min(total.slowest, fps);
  const measured = frameTestMs();
  panel.textContent = `${Math.round(fps)} FPS${total.time ? ` · avg ${Math.round((1000 * total.frames) / total.time)} · min ${Math.round(total.slowest)}` : ''} · ${screen.width}×${screen.height} · ${measured?.toFixed(1) ?? '—'} ms/frame`;
}
