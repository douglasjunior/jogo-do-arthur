import { onLanguageChange, t } from '../../i18n/i18n.js';
import { sounds } from '../../sound/sound.js';
import { DEFAULT_AIM } from '../types.js';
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
    if (k.finished) return '';
    if (!k.drawUntil) return k.power;
    const frames = powersForPlace(k.place, karts().length);
    return frames[Math.floor(Math.max(0, 0.8 + time - k.drawUntil) / 0.1) % frames.length];
  }
  function updateHud(k, karts, state, dt) {
    if (!k.local) return;
    const { time, missiles, boomerangs } = state;
    const kind = displayedPower(k, time);
    showIcon(k.powerIcon, kind, k.drawUntil ? 3 : k.uses, goldenCharge(k, time));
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
    const kind = active && k?.driver === 'local' ? displayedPower(k, time) : '';
    button.hidden = !kind;
    showIcon(button, kind, k?.drawUntil ? 3 : k?.uses, goldenCharge(k, time), true);
    // A smaller adjacent button launches in the opposite direction from the default.
    const normal = kind && !k.drawUntil && DEFAULT_AIM[kind];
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
      showIcon(k.powerIcon, displayedPower(k, time), k.drawUntil ? 3 : k.uses, goldenCharge(k, time));
      labelThreat(k.danger);
    }
    showTouch(touchKart, touchActive, touchTime);
  });

  return { updateHud, showLostPower, showTouch, removeEffect: (k) => pulses.delete(k), reset };
}
