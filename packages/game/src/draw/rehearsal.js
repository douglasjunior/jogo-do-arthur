// The graphics chip prepares each kind of material the first time it is drawn, which can take seconds on a device that never
// opened the game. So everything that a race can show is drawn once behind the curtain, one thing per picture.
import * as pc from 'playcanvas';
import { drawWind, hideWind } from './wind.js';
import * as THREE from 'three';
import * as P from '../world/track.js';
import { createKart } from '../kart/kart.js';
import { flagColor } from '../kart/flag.js';
import { HAS_MIRROR } from '../race/mirror.js';
import { lookAtWorld } from '../world/scenery.js';
import { moveParts, release } from '../world/particles.js';
import { moveSmoke, puff } from '../world/smoke.js';
import { createBox } from '../powers/effects/boxes.js';
import { createStrand, createWeb } from '../powers/effects/web.js';
import { createMissile } from '../powers/effects/missile.js';
import { createBoomerang } from '../powers/effects/boomerang.js';
import { createRocket } from '../powers/effects/rocket.js';
import { createBubble } from '../powers/effects/shield.js';
import { chosenHero } from '../ui/chosen.js';
import { buildPortrait } from '../ui/portrait.js';
import { createNameTag, removeNameTag, scaleNameTag } from '../ui/name-tag.js';
import { closePodium, openPodium, podiumCamera } from '../ui/podium.js';
import { aim, app, device, drawNow, resizeScreen, showViews, viewLayer } from './screen.js';

// Waits until the chip has really drawn, so that the next thing does not queue behind it.
async function settle() {
  if (device.isWebGPU) await device.wgpu.queue.onSubmittedWorkDone();
  else device.gl.finish();
  await new Promise((done) => { requestAnimationFrame(done); });
}

export async function rehearse(progress) {
  const hero = chosenHero(0), q = P.frame(20, P.newFrame()), eye = P.frame(6, P.newFrame()).p.clone(), color = flagColor(hero);
  const place = q.p.clone(), root = new pc.Entity('rehearsal'), camera = { from: eye.setY(eye.y + 5), to: place, fov: 60 };
  app.root.addChild(root);
  resizeScreen(innerWidth, innerHeight, 0.5);
  const at = (e) => { e.setPosition(place.x, place.y + 1.5, place.z); return () => e.destroy(); };
  const kart = (change, options) => () => { const k = createKart(hero, options); at(k.group); change?.(k); k.flag(1 / 60, 30, 0.2); return () => k.remove(); };
  const viewer = { slot: 0, camera: { from: eye, aspect: 1 } };
  const scenes = [
    () => { lookAtWorld([camera, camera], true); return () => lookAtWorld([camera, camera]); },
    () => {
      const view = { ...camera, aspect: 2 * innerWidth / innerHeight };
      drawWind(0, view, 1, true, false);
      return hideWind;
    },
    kart(), kart(null, { layers: [viewLayer(0)] }), kart((k) => k.glow(0.3)), kart((k) => k.celebrate(1, 0.2)),
    () => at(createBox(false)), () => at(createBox(true)), () => at(createWeb()), () => at(createStrand()),
    () => at(createMissile(color, root).mesh), () => at(createBoomerang(color, root).mesh), () => at(createRocket(hero).mesh), () => at(createBubble(color).e),
    () => { release(place, color, 20, 3); moveParts(1 / 60); return () => { for (let i = 0; i < 60; i++) moveParts(1 / 20); }; },
    () => { for (let i = 0; i < 20; i++) puff(place, new THREE.Vector3(), 1); moveSmoke(1 / 20); return () => { for (let i = 0; i < 20; i++) moveSmoke(1 / 20); }; },
    () => {
      const k = { slot: 1, hero, m: { position: place } };
      createNameTag(k);
      scaleNameTag(k, viewer);
      return () => removeNameTag(k);
    },
  ];
  const steps = scenes.length + 2;
  let step = 0;
  const next = async () => { await settle(); progress(++step / steps); };
  aim(0, { ...camera, box: [0, 0.5, 1, 0.5] }); aim(1, { ...camera, box: [0, 0, 1, 0.5], mirrored: HAS_MIRROR });
  for (const scene of scenes) {
    const clear = scene();
    // Two views, as in a duo. With the mirror of the race, the second is mirrored, because flipped faces are another pipeline for the graphics chip.
    showViews(2);
    drawNow();
    await next();
    clear?.();
  }
  showViews(1);
  openPodium([{ hero }, { hero }, { hero }], [1], true);
  const seen = podiumCamera(0, innerWidth / innerHeight);
  aim(0, seen);
  lookAtWorld([seen]);
  drawNow();
  await next();
  closePodium();
  buildPortrait(hero);
  await next();
  root.destroy();
}
