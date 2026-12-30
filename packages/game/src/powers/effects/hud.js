import { onLanguageChange, t } from '../../i18n/i18n.js';
import { sounds } from '../../sound/sound.js';
import { DEFAULT_AIM, hasOrbit, nextPower } from '../types.js';
import { GOLDEN_TURBO_DURATION, powersForPlace } from '../powers.js';
import { comingFromBehind } from '../boomerang.js';
import { showIcon } from './icons.js';
import { labelThreat, updateThreatWarning } from './danger.js';

export function createHud(ctx, button, reverseLaunchButton, karts, powers) {
  const pulses = new Map(), falling = new Set();
  let touchKart, touchActive, touchTime;

  const goldenCharge = (k, time) => k?.goldenTurboUntil ? Math.max(0, (k.goldenTurboUntil - time) / GOLDEN_TURBO_DURATION) : 1;

  // The HUD and button cycle through powers during the draw.
  function displayedPower(k, time) {
    if (!k || k.finished) return '';
    if (!k.drawUntil) return k.power;
    const frames = powersForPlace(k.place, karts().length);
    return frames[Math.floor(Math.max(0, 0.8 + time - k.drawUntil) / 0.1) % frames.length];
  }
  const drawIcon = (el, k, time, kind, isButton) => showIcon(el, kind, k?.drawUntil ? 3 : k?.uses, goldenCharge(k, time), isButton);
  function updateHud(k, karts, state, dt) {
    if (!k.local) return;
    const { time, missiles, boomerangs } = state;
    drawIcon(k.powerIcon, k, time, displayedPower(k, time));
    pulses.set(k, updateThreatWarning(k, karts, missiles, comingFromBehind(k, boomerangs), dt, pulses.get(k) ?? 1));
  }
  // A lost power flies away from the kart and falls off the HUD.
  function showLostPower(k) {
    ctx.trackToWorld(k.s, k.d, 2.4, ctx.point);
    ctx.release(ctx.point, 0xb07cff, 8, 13);
    ctx.release(ctx.point, 0xffd23f, 5, 10);
    if (!k.local) return;
    sounds.losePower();
    const icon = k.powerIcon.cloneNode(true);
    falling.add(icon);
    icon.classList.add('lost');
    icon.setAttribute('aria-hidden', 'true');
    icon.style.left = `${k.powerIcon.offsetLeft}px`;
    icon.style.top = `${k.powerIcon.offsetTop}px`;
    icon.onanimationend = () => { icon.remove(); falling.delete(icon); };
    k.hud.append(icon);
  }
  function showTouch(k, active, time) {
    touchKart = k; touchActive = active; touchTime = time;
    const driver = active && k?.driver === 'local' ? k : null;
    // The items around the kart need the button to leave, so it shows one of them while there is no other power.
    const kind = displayedPower(driver, time) || (driver && hasOrbit(driver) ? driver.orbit : '');
    button.hidden = !kind;
    drawIcon(button, driver, time, kind, true);
    // A smaller adjacent button launches in the opposite direction from the default.
    const normal = kind && DEFAULT_AIM[nextPower(k)];
    reverseLaunchButton.hidden = !normal;
    button.classList.toggle('split', !!normal);
    if (!normal) return;
    reverseLaunchButton.dataset.action = normal > 0 ? 'backward' : 'forward';
    reverseLaunchButton.setAttribute('aria-label', normal > 0 ? t('controls.launchBack') : t('controls.launchForward'));
  }
  function reset(raceOver) {
    if (!raceOver) return;
    pulses.clear();
    for (const icon of falling) icon.remove();
    falling.clear();
    showTouch();
  }

  onLanguageChange(() => {
    const { time } = powers();
    for (const k of karts()) {
      if (!k.local) continue;
      drawIcon(k.powerIcon, k, time, displayedPower(k, time));
      labelThreat(k.danger);
    }
    showTouch(touchKart, touchActive, touchTime);
  });

  return { updateHud, showLostPower, showTouch, removeEffect: (k) => pulses.delete(k), reset };
}
