// Keep the screen awake during controller play, when the device would otherwise see no touches.
// Wake Lock requires a secure context. On the home network the fallback plays a blank video.
// iPad requires an unmuted video with audio and no loop flag, so the video contains silence and restarts manually.
import { BLANK_VIDEO } from './blank-video.js';

const IDLE_TIMEOUT = 15 * 60000; // The screen can sleep after this much time in the menu, pause screen, or podium.
const TRY_AGAIN = 2000, LOOP_AT = 18; // Milliseconds, then seconds of video.
let lock = null, video = null, attemptedAt = -TRY_AGAIN, lastUsedAt = 0;

function createVideo() {
  video = document.createElement('video');
  video.setAttribute('playsinline', '');
  video.title = 'Jogo do Arthur';
  video.src = BLANK_VIDEO;
  video.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none';
  video.addEventListener('timeupdate', () => { if (video.currentTime > LOOP_AT) video.currentTime = 0; });
  document.body.append(video);
}
async function keepAwake() {
  attemptedAt = performance.now();
  try {
    if (navigator.wakeLock) {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else {
      if (!video) createVideo();
      await video.play();
    }
  } catch { /* The browser requires a touch. Try again on the next one. */ }
}
const isAwake = () => !!lock || (!!video && !video.paused);
function allowSleep() {
  lock?.release();
  video?.pause();
}

// Runs on touches and keypresses, when the browser allows video playback.
export function onUserGesture() {
  lastUsedAt = performance.now();
  if (!isAwake()) keepAwake();
}
// Runs each frame. Racing covers the start through the finish, and controllerAt is the last controller input.
export function keepScreenAwake(racing, lastControllerInputAt) {
  const wallTime = performance.now();
  if (racing) lastUsedAt = wallTime; // The idle timer starts after the finish.
  const needsWakeLock = racing || wallTime - Math.max(lastUsedAt, lastControllerInputAt) < IDLE_TIMEOUT;
  if (!needsWakeLock) { if (isAwake()) allowSleep(); }
  else if (!isAwake() && !document.hidden && wallTime - attemptedAt > TRY_AGAIN) keepAwake();
}
