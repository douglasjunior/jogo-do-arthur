// The warning behind the kart at the bottom of the screen shows what is coming and from which side.
// With a rear-view mirror the player sees it there, so only the sound remains.
import { t } from '../../i18n/i18n.js';
import * as P from '../../world/track.js';
import { sounds } from '../../sound/sound.js';
import { ICONS } from './icons.js';
import { immune } from '../transformations.js';

const RANGE = 55; // How far away a dangerous rival can trigger a warning.
const RAMMING_POWERS = ['rocket', 'giant', 'comet'];

function findThreat(k, karts, missiles, boomerang) {
  let worst = null;
  const consider = (kind, distance, d) => { if (!worst || distance < worst.distance) worst = { kind, distance, d }; };
  if (k.finished || k.comet > 0 || k.rocket > 0 || k.tumble > 0) return null;
  if (!immune(k)) {
    for (const m of missiles) if (m.target === k.id && m.heading > 0) consider('missile', Math.abs(P.signedTrackDistance(k.s, m.s)), m.d);
    if (boomerang && P.signedTrackDistance(k.s, boomerang.s) < RANGE) consider('boomerang', P.signedTrackDistance(k.s, boomerang.s), boomerang.d);
  }
  for (const r of karts) {
    const kind = r !== k && !r.finished && RAMMING_POWERS.find((t) => r[t] > 0 && (!(k.giant > 0) || t === 'comet')), behind = P.signedTrackDistance(k.s, r.s);
    if (kind && behind > -1 && behind < RANGE && r.v > k.v - 3) consider(kind, behind, r.d);
  }
  return worst;
}

export function labelThreat(el) {
  if (!el.dataset.kind) return;
  el.setAttribute('aria-label', t('race.threat', { power: t(`powers.${el.dataset.kind}`) }));
}

export function updateThreatWarning(k, karts, missiles, boomerang, dt, pulse) {
  const el = k.danger, threat = findThreat(k, karts, missiles, boomerang);
  el.hidden = !threat || !!k.mirror;
  if (!threat) return 1;
  const near = 1 - Math.min(threat.distance / RANGE, 1);
  if (el.dataset.kind !== threat.kind) {
    el.dataset.kind = threat.kind;
    el.innerHTML = `<i></i>${ICONS[threat.kind]}`;
    labelThreat(el);
  }
  // As the threat approaches, the warning gets bigger and pulses faster.
  pulse += dt / (0.16 + (1 - near) * 0.6);
  if (dt > 0 && pulse >= 1) { pulse %= 1; sounds.missileWarning(); }
  const side = Math.max(-1, Math.min(1, (threat.d - k.d) * Math.cos(k.a) / 12));
  el.style.setProperty('--side', side.toFixed(3));
  el.style.setProperty('--size', (0.7 + 0.45 * near + 0.18 * (1 - pulse)).toFixed(3));
  return pulse;
}
