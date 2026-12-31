// Runs inside the film entry page: builds the teaser from the game's own models and tracks, one frame at a time.
export function createTeaser({
  pc,
  THREE,
  resetRandom,
  withSimRandom,
  screenMod,
  turnsMod,
  trackMod: T,
  tracksMod: { TRACKS },
  sceneryMod: { showTrack, worldReady, lookAtWorld },
  particlesMod: P,
  smokeMod: { puff, moveSmoke },
  smokeGroups = [],
  kartMod: { loadHero, createKart },
  flagMod: { flagColor },
  heroesMod: { HEROES },
  animationMod: { placeKart, celebrate },
  stateMod: { race },
  transformationsMod: { BIG_JUMP },
  missileMod: { createMissile, moveMissile },
  utilMod: { WHEEL_HEIGHT },
}) {
  const { screen, app, device, aim, drawNow, resizeScreen, showViews } = screenMod;
  const { face, moveTo, resize } = turnsMod;

  return async (PLACES) => {
    race.state = 'racing';
    resizeScreen(3840, 2160, 1);
    showViews(1);
    const view0 = app.root.findByName('view 0');

    const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
    const ease = (x, a = 0, b = 1) => { const t = clamp((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); };
    const mix = (a, b, t) => a + (b - a) * t;

    // ---------- Timeline. Every track lasts whole bars of its own music ----------
    const V = 34, FPS = 60;
    const BAR = { clouds: 1.808, stars: 1.648, northPole: 1.776, motherboard: 1.728, candy: 1.2, blocks: 1.664 };
    const order = [['clouds', 3], ['stars', 3], ['northPole', 3], ['motherboard', 3], ['candy', 4], ['blocks', 2]];
    let at = 0;
    const parts = order.map(([id, bars]) => {
      const p = { id, bars, from: at, index: TRACKS.findIndex((x) => x.id === id), s0: PLACES[id] };
      at += bars * BAR[id];
      p.to = at;
      return p;
    });
    const lastPart = parts.at(-1);
    const TF = at, LAST_BAR = BAR.blocks;
    const LAUNCH = TF + 1.5 * LAST_BAR, HIT = TF + 2.5 * LAST_BAR, END = TF + 5 * LAST_BAR, CARD = 6.6;
    lastPart.to = END;
    const INTRO = 2 * BAR.clouds; // The film opens with the logo, two bars before the race.
    const partAt = (t) => parts.findLast((p) => t >= p.from - 1e-6);
    // The world slows down around the hit.
    const rate = (t) => 1 - 0.62 * ease(t, HIT - 0.5, HIT - 0.12) * (1 - ease(t, HIT + 0.55, HIT + 1.05));
    const worldTimes = [0];
    for (let i = 0; i < (END + 1) * 240; i++) worldTimes.push(worldTimes[i] + rate((i + 0.5) / 240) / 240);
    const world = (t) => { const f = Math.max(0, t) * 240, i = Math.floor(f); return t < 0 ? t : mix(worldTimes[i], worldTimes[i + 1] ?? worldTimes[i], f - i); };
    const wL = world(LAUNCH), wH = world(HIT);

    // ---------- Driving: positions relative to the pack, the same whatever the track ----------
    const heroIds = ['arthur', 'chester', 'adventurer', 'santaClaus', 'astrocar'], LANE = 4.4;
    const heroes = heroIds.map((id) => HEROES.find((h) => h.id === id));
    if (heroes.some((h) => !h)) throw new Error('missing hero');
    await Promise.all(heroes.map((h) => loadHero(h)));

    // The dance is drawn from a number. The best draw has the most overtaking and nobody touching.
    let wavesOf, lanes, swaps;
    const freeS = (i, w) => { const [a, b, c, d, e, f] = wavesOf[i]; return a * Math.sin(b * w + c) + d * Math.sin(e * w + f); };
    const freeD = (i, w) => {
      let l = lanes[i];
      for (const q of swaps) { const e = ease(w, q.w, q.w + q.D); if (q.a === i) l += e; if (q.b === i) l -= e; }
      return (l - 2) * LANE + 0.25 * Math.sin(0.9 * w + i * 1.9);
    };
    // Neighbours trade lanes when one is clearly ahead of the other.
    function drawDance(seed) {
      const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
      rnd(); rnd();
      wavesOf = heroIds.map(() => [4 + rnd() * 1.4, 0.55 + rnd() * 0.25, rnd() * 6.28, 1.6 + rnd() * 1, 1.15 + rnd() * 0.3, rnd() * 6.28]);
      lanes = [0, 1, 2, 3, 4];
      for (let i = 4; i; i--) { const j = Math.floor(rnd() * (i + 1)); [lanes[i], lanes[j]] = [lanes[j], lanes[i]]; }
      swaps = [];
      const lane = [...lanes], free = lane.map(() => 0), D = 1.5;
      for (let w = 0.8; w < lastPart.from - 1.6; w += 0.1) for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) {
        if (lane[b] !== lane[a] + 1 || free[a] > w || free[b] > w) continue;
        let ok = true;
        for (let u = w; u <= w + D; u += 0.1) if (Math.abs(freeS(a, u) - freeS(b, u)) < 5.7) ok = false;
        if (!ok) continue;
        swaps.push({ w, D, a, b });
        [lane[a], lane[b]] = [lane[b], lane[a]];
        free[a] = free[b] = w + D + 1;
      }
    }
    // Where each one ends up for the finale: Santa leads, Arthur chases him and the others follow.
    const finalS = [0, -6, -5, 6, -14], finalD = [0, -7.6, 9.4, 4.6, -12.4];
    const boost = [TF - 0.7, LAUNCH - 0.1];
    const missileTravel = (wH - wL) * (70 - V), GAP = missileTravel + 3.2 + 2.3;
    const leaderGap = (w) => {
      const a = boost[0], b = boost[1], x = clamp((w - a) / (b - a));
      return (GAP - finalS[3]) * (x < 0.15 ? (x * x) / 0.3 : x > 0.85 ? 1 - 0.15 - ((1 - x) ** 2) / 0.3 : x - 0.075) / 0.85;
    };
    const TUMBLE = BIG_JUMP.duration;
    function place(i, w) {
      const f = ease(w, lastPart.from - 0.4, TF - 0.3);
      let s = mix(freeS(i, w), finalS[i], f), d = mix(freeD(i, w), finalD[i], f);
      if (i === 3) {
        s += leaderGap(Math.min(w, boost[1]));
        if (w > wH) { const u = Math.max(0, w - wH - TUMBLE); s -= V * (w - wH); s += u < 1.5 ? 7 * u * u : 7 * 2.25 + 21 * (u - 1.5); }
      }
      return { s, d };
    }
    function measure(dt) {
      let worst = [1e9], passes = 0;
      const before = {};
      for (let w = 0; w < world(END); w += dt) {
        const all = heroIds.map((_, i) => place(i, w));
        for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) {
          const p = all[a], q = all[b], gap = Math.max(Math.abs(p.d - q.d) - 3.4, Math.abs(p.s - q.s) - 4.9), side = p.s > q.s;
          if (gap < worst[0]) worst = [+gap.toFixed(2), +w.toFixed(2), heroIds[a], heroIds[b]];
          if (w < TF && before[`${a}${b}`] !== undefined && before[`${a}${b}`] !== side) passes++;
          before[`${a}${b}`] = side;
        }
      }
      return { worst, passes };
    }
    let best = null;
    for (let seed = 1; seed < 1500; seed++) {
      drawDance(seed);
      const m = measure(0.12);
      if (m.worst[0] < 0.3) continue;
      const score = m.passes + 2 * swaps.length + (lanes[0] === 2 ? 2 : 0);
      if (!best || score > best.score) best = { seed, score };
    }
    if (!best) throw new Error('no dance');
    drawDance(best.seed);
    const dance = { ...best, ...measure(0.02) };

    // ---------- Karts, missile and track loading ----------
    let karts = [], missile = null, trail = 0, simPart = null, loadedTrack = -1, lastW = 0;
    let history = [];
    const meltCache = new Map(); // Keyed by Math.round(film * 1e6) -> 1920x1080 canvas of old track.

    const f = T.newFrame(), g = T.newFrame();
    const basis = new THREE.Matrix4(), rel = new THREE.Matrix4(), tmpMat = new THREE.Matrix4();
    const tmpP = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3();
    const pcQ = new pc.Quat(), pcAim = new pc.Vec3(), pcUp = new pc.Vec3();
    const color = flagColor(heroes[0]), v3 = () => new THREE.Vector3();
    const toWorld = (s, d, h, out = v3()) => { T.frame(s, f); out.copy(f.p).addScaledVector(f.r, d); out.y += h; return out; };
    const missileCtx = {
      place(entity, item, h, yaw = 0) {
        toWorld(item.s, item.d, h, tmpP);
        moveTo(entity, tmpP);
        T.frame(item.s, f);
        face(entity, f.t, yaw);
      },
    };

    const nextRaf = () => new Promise((r) => requestAnimationFrame(r));
    async function ensureTrack(index) {
      if (loadedTrack === index && worldReady(index)) {
        T.useTrack(index);
        return;
      }
      showTrack(index);
      const deadline = performance.now() + 60000;
      while (!worldReady(index)) {
        if (performance.now() > deadline) throw new Error(`track ${index} timed out`);
        await nextRaf();
      }
      loadedTrack = index;
      T.useTrack(index);
    }

    const zeroV = new THREE.Vector3();
    // Align smoke.js's private ring buffer index back to 0 so every run is bit-for-bit identical.
    function alignSmokeCycle() {
      moveSmoke(9);
      if (smokeGroups.length !== 3) return;
      puff(zeroV, zeroV, 1);
      moveSmoke(0.01);
      let hitGroup = -1, hitSlot = -1, total = 0;
      smokeGroups.forEach((e, gIdx) => {
        const vb = e.render?.meshInstances[0]?.instancingData?.vertexBuffer;
        if (!vb?.storage) return;
        const arr = new Float32Array(vb.storage);
        total = (arr.length / 16) * 3;
        for (let s = 0; s < arr.length / 16; s++) {
          if (arr[s * 16] > 0) { hitGroup = gIdx; hitSlot = s; break; }
        }
      });
      if (hitGroup >= 0 && total > 0) {
        const curNext = (hitSlot * 3 + hitGroup + 1) % total;
        const need = (total - curNext) % total;
        for (let i = 0; i < need; i++) puff(zeroV, zeroV, 1);
      }
      moveSmoke(9);
    }

    function resetSim() {
      for (const k of karts) k.m.remove();
      if (missile) missile.mesh.destroy();
      missile = null;
      trail = 0;
      simPart = null;
      lastW = -1.5;
      history = [];
      resetRandom(12345);
      P.clearPowerParticles();
      P.moveParts(9);
      alignSmokeCycle();
      race.state = 'racing';
      karts = withSimRandom(() => heroes.map((hero, i) => {
        const m = createKart(hero), real = m.flag;
        m.flag = () => {};
        return {
          hero, m, real, id: i, human: true, finished: 0,
          s: 0, d: 0, a: 0, h: 0, v: V, steering: 0, turbo: 0, dizzy: 0, tumble: 0,
          giant: 0, squashed: 0, recoveryTimer: 0, knockback: 0, celebration: 0,
          jump: BIG_JUMP, tumbleStartHeight: 0,
        };
      }));
      for (let i = -90; i < 0; i++) stepSim(i / FPS, false);
    }

    function reset() {
      meltCache.clear();
      resetSim();
    }

    // The flag swings in a straight imaginary road, so changing tracks never shakes it.
    function waveFlag(k, dt, along) {
      const o = k.m.group;
      tmpMat.fromArray(o.getWorldTransform().data);
      rel.copy(basis).invert().multiply(tmpMat);
      const kp = o.getLocalPosition().clone(), kq = o.getLocalRotation().clone(), ks = o.getLocalScale().clone();
      rel.decompose(tmpP, tmpQ, tmpS);
      tmpP.z += along;
      o.setLocalPosition(tmpP.x, tmpP.y, tmpP.z);
      o.setLocalRotation(pcQ.set(tmpQ.x, tmpQ.y, tmpQ.z, tmpQ.w));
      o.setLocalScale(tmpS.x, tmpS.y, tmpS.z);
      k.real(dt, k.tumble > 0 ? 6 : k.v, k.steering);
      o.setLocalPosition(kp);
      o.setLocalRotation(kq);
      o.setLocalScale(ks);
      o.getWorldTransform();
    }

    const boosts = [[2, 1.6, 2.7], [4, 6.6, 7.7], [1, 11.8, 12.9], [0, 17.2, 18.3], [3, ...boost]];

    // Around the changes, the pack and the camera sit on one flat base that slides along the road. Its shape never depends
    // on the track, so a change moves nobody. For the finale everything settles on the real road, curves included.
    const base = { o: v3(), t: v3(), n: v3(), l: v3() }, spotOn = v3(), turnTo = new THREE.Quaternion();
    const UP = new THREE.Vector3(0, 1, 0), tilt = new THREE.Matrix4(), yawQuat = new THREE.Quaternion();
    const onRoad = (t) => ease(t, lastPart.from + 0.4, TF - 0.5);
    function setBase(S) {
      T.frame(S, g);
      base.o.copy(g.p);
      base.t.copy(g.t);
      base.n.crossVectors(g.r, g.t).normalize();
      base.l.copy(g.r).negate();
      basis.makeBasis(base.l, base.n, base.t).setPosition(base.o);
    }
    const onBase = (ds, d, h, out) => out.copy(base.o).addScaledVector(base.t, ds).addScaledVector(base.l, -d).addScaledVector(base.n, h);
    function settle(k, ds, road) {
      if (road >= 1) return;
      const o = k.m.group;
      onBase(ds, k.d, WHEEL_HEIGHT + k.h, spotOn);
      turnTo.setFromRotationMatrix(tilt.makeBasis(base.l, base.n, base.t)).multiply(yawQuat.setFromAxisAngle(UP, -k.a));
      const p = o.getPosition(), q = o.getRotation();
      tmpP.set(p.x, p.y, p.z);
      tmpQ.set(q.x, q.y, q.z, q.w);
      spotOn.lerp(tmpP, road);
      turnTo.slerp(tmpQ, road);
      o.setPosition(spotOn.x, spotOn.y, spotOn.z);
      o.setRotation(pcQ.set(turnTo.x, turnTo.y, turnTo.z, turnTo.w));
      k.m.position.copy(spotOn);
    }

    // Pure simulation advance: uses CPU track layout only, so skipping ahead needs no GPU track loads.
    function stepSim(t, record = true) {
      return withSimRandom(() => {
        if (record) history.push(t);
        const w = world(t), dt = Math.max(1e-4, Math.min(0.05, w - lastW));
        lastW = w;
        const part = partAt(Math.max(0, t));
        if (simPart !== part) {
          P.moveParts(9);
          moveSmoke(9);
          simPart = part;
        }
        T.useTrack(part.index);
        const S = part.s0 + V * (w - world(part.from)), e = 0.02, road = onRoad(t);
        setBase(S);
        race.state = 'racing';
        for (const k of karts) {
          const p = place(k.id, w), a = place(k.id, w - e), b = place(k.id, w + e);
          const vd = (b.d - a.d) / (2 * e), vs = (b.s - a.s) / (2 * e), ad = (b.d - 2 * p.d + a.d) / (e * e);
          k.s = S + p.s;
          k.d = p.d;
          T.frame(k.s, f);
          const down = k.id === 3 && w > wH;
          k.v = down && w < wH + TUMBLE ? 0 : V + vs;
          k.a = down ? 0 : Math.atan2(vd, V + vs);
          k.curve = (k.curve ?? 0) + (f.k * 22 - (k.curve ?? 0)) * (1 - Math.exp(-1.4 * dt));
          const want = down ? 0 : clamp(ad * 0.075 + k.curve, -1, 1);
          k.steering += (want - k.steering) * (1 - Math.exp(-7 * dt));
          k.turbo = boosts.some(([i, x, y]) => i === k.id && t > x && t < y) ? 1 : 0;
          k.tumble = down ? Math.max(0, 1 - (w - wH) / TUMBLE) : 0;
          k.h = k.tumble > 0 ? BIG_JUMP.height * Math.sin(Math.PI * k.tumble) ** 2 : 0;
          k.celebration = 0;
          placeKart(k, dt);
          settle(k, p.s, road);
          if (k.id === 0 && w > wH + 0.75) celebrate(k.m, w - wH - 0.75, 99);
          waveFlag(k, dt, V * w);
        }
        if (w > wL && w < wH && !missile) {
          missile = createMissile(color, app.root);
          resize(missile.mesh, 1.3);
        }
        if (missile && w >= wH) {
          missile.mesh.destroy();
          missile = null;
          const p = toWorld(karts[3].s - 1.6, karts[3].d, 1);
          P.release(p, color, 26, 24, 0.9);
          P.release(p, 0xffba62, 24, 20, 0.9);
          P.release(p, 0xfffcf4, 12, 26, 0.8);
        }
        if (missile) {
          const m = missileAt(w);
          moveMissile(missileCtx, missile, { s: m.s, d: m.d, heading: 1 }, w);
          if (w > trail) {
            trail = w + 0.02;
            T.frame(m.s, f);
            P.release(toWorld(m.s, m.d, 1, tmpP).addScaledVector(f.t, -1.1), color, 2, 3, 0.4);
          }
        }
        P.moveParts(dt);
        moveSmoke(dt);
        return { part, w, S };
      });
    }

    // Re-poses the current instant on `part` without advancing simulation or RNG (used for the two sides of a melt).
    function poseOnTrack(t, part) {
      const w = world(t), S = part.s0 + V * (w - world(part.from)), road = onRoad(t);
      T.useTrack(part.index);
      setBase(S);
      race.state = 'paused';
      for (const k of karts) {
        const p = place(k.id, w);
        k.s = S + p.s;
        k.d = p.d;
        placeKart(k, 0);
        settle(k, p.s, road);
        if (k.id === 0 && w > wH + 0.75) celebrate(k.m, w - wH - 0.75, 99);
        waveFlag(k, 0, V * w);
      }
      race.state = 'racing';
      return { part, w, S };
    }

    function missileAt(w) {
      const S = lastPart.s0 + V * (w - world(lastPart.from)), u = w - wL;
      return { s: S + 3.2 + (70 - V) * u, d: mix(finalD[0], finalD[3], ease(u, 0.25, wH - wL - 0.15)) };
    }

    // ---------- Camera, in road coordinates: meters along, across and up ----------
    const R = 20.5, TURN = (2 * Math.PI) / 13.2;
    const angle = (t) => Math.PI * 2 - TURN * (TF + 0.55 - t); // Behind the pack when the finale begins.
    const orbit = (t, S) => { const a = angle(t); return { s: S - Math.cos(a) * R, d: Math.sin(a) * 18.4, h: 6.1 + 1.0 * Math.sin(t * 0.5 + 0.6), ls: S, ld: 0, lh: 1.5, fov: 46 }; };
    const blend = (a, b, x) => Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k], x)]));
    function view(t, w, S) {
      let c = orbit(Math.min(t, TF + 0.55), S);
      if (t < TF - 0.6) return c;
      const A = karts[0], D = karts[3], spot = lastPart.s0 + V * (wH - world(lastPart.from)) + GAP;
      const chase = { s: A.s - 9.5, d: 0.6, h: 3.9, ls: A.s + 12, ld: 1.2, lh: 1.6, fov: 46 };
      c = blend(c, chase, ease(t, TF - 0.6, TF + 1.3));
      c.d = mix(c.d, -4.3, ease(t, LAUNCH - 0.6, LAUNCH + 0.12)); // Room to pass beside Arthur.
      if (t > LAUNCH) {
        const m = missileAt(Math.min(w, wH)), x = ease(t, LAUNCH + 0.02, LAUNCH + 0.75), side = c.d;
        const ride = { s: m.s - 5.6, d: m.d - 3.2, h: 2.7, ls: m.s + 7, ld: m.d + 0.6, lh: 1.2, fov: 52 };
        c = blend(c, ride, x);
        c.d = mix(side, ride.d, ease(t, LAUNCH + 0.5, LAUNCH + 1.2));
      }
      if (t > HIT - 0.15) {
        // Swing around the tumbling kart until Arthur comes into view, then lead him away.
        const a = mix(Math.PI + 0.36, 0.42, ease(t, HIT - 0.15, HIT + 1.55)), r = mix(7.6, 11.5, ease(t, HIT, HIT + 0.9));
        const swing = { s: spot + Math.cos(a) * r, d: finalD[3] - Math.abs(Math.sin(a)) * r * 0.95 - 1.2, h: mix(2.5, 3.1, ease(t, HIT, HIT + 1.2)), ls: spot, ld: finalD[3], lh: 2.1 + D.h * 0.55, fov: 52 };
        const near = ease(t, HIT + 1.0, HIT + 2.1);
        swing.ls = mix(swing.ls, A.s, near); swing.ld = mix(swing.ld, A.d + 1.2, near); swing.lh = mix(swing.lh, 1.9, near);
        c = blend(c, swing, ease(t, HIT - 0.15, HIT + 0.35));
        const lead = { s: A.s + 9.2, d: -3.4, h: 2.7, ls: A.s, ld: 0.7, lh: 2.0, fov: 45 };
        const y = ease(t, HIT + 1.35, HIT + 2.6);
        c = blend(c, lead, y);
      }
      return c;
    }

    const eye = v3(), aimPt = v3(), camUp = v3();
    const out = document.createElement('canvas'); out.width = 1920; out.height = 1080;
    const x2 = out.getContext('2d'); x2.imageSmoothingQuality = 'high';

    const MELT = [0.13, 0.17]; // Seconds before and after the beat during which one track melts into the next.
    function shoot(t, S) {
      const w = world(t), c = view(t, w, S), road = onRoad(t);
      toWorld(c.s, c.d, c.h, eye);
      toWorld(c.ls, c.ld, c.lh, aimPt);
      setBase(S);
      eye.lerpVectors(onBase(c.s - S, c.d, c.h, tmpP), v3().copy(eye), road);
      aimPt.lerpVectors(onBase(c.ls - S, c.ld, c.lh, tmpP), v3().copy(aimPt), road);
      if (t > HIT) { const q = 0.35 * Math.exp(-(t - HIT) * 5); eye.y += Math.sin(t * 70) * q; eye.x += Math.sin(t * 57) * q; }
      camUp.lerpVectors(base.n, UP, road).normalize();
      aim(0, { from: eye, to: aimPt, fov: c.fov });
      if (road < 1) view0.lookAt(pcAim.set(aimPt.x, aimPt.y, aimPt.z), pcUp.set(camUp.x, camUp.y, camUp.z));
      race.clock = 3 + w;
      lookAtWorld([{ from: eye, to: aimPt }]);
    }

    function renderTo(ctx, alpha = 1) {
      drawNow();
      // Read the WebGPU canvas synchronously in the same turn, before the compositor presents and clears it.
      ctx.globalAlpha = alpha;
      ctx.drawImage(screen, 0, 0, 1920, 1080);
      ctx.globalAlpha = 1;
    }

    const meltKey = (film) => Math.round(film * 1e6);

    // Pre-renders the old track for the remaining frames of melt `i` while the old track is loaded,
    // then rewinds the pure-CPU simulation so the new track renders with the exact same state.
    async function bakeMeltOldTrack(film, i) {
      const savedHistory = history.slice();
      await ensureTrack(parts[i - 1].index);
      const tEnd = parts[i].from + MELT[1];
      const onGrid = Math.abs(film * FPS - Math.round(film * FPS)) < 1e-4;
      const films = onGrid
        ? Array.from({ length: Math.floor((INTRO + tEnd) * FPS) - Math.round(film * FPS) + 1 }, (_, k) => (Math.round(film * FPS) + k) / FPS).filter((fl) => fl - INTRO < tEnd)
        : [film];
      for (const fl of films) {
        const tf = fl - INTRO;
        stepSim(tf);
        const oldPose = poseOnTrack(tf, parts[i - 1]);
        shoot(tf, oldPose.S);
        const buf = document.createElement('canvas');
        buf.width = 1920; buf.height = 1080;
        const bx = buf.getContext('2d');
        bx.imageSmoothingQuality = 'high';
        renderTo(bx, 1);
        meltCache.set(meltKey(fl), buf);
      }
      resetSim();
      for (const ht of savedHistory) stepSim(ht);
    }

    async function drawWorld(t, visible = true) {
      const film = t + INTRO;
      const i = parts.findIndex((p, n) => n && t > p.from - MELT[0] && t < p.from + MELT[1]);
      if (!visible) {
        const now = stepSim(t);
        await ensureTrack(now.part.index);
        shoot(t, now.S);
        return;
      }
      if (i < 0) {
        if (meltCache.size) meltCache.clear();
        const now = stepSim(t);
        await ensureTrack(now.part.index);
        shoot(t, now.S);
        renderTo(x2, 1);
        return;
      }
      const key = meltKey(film);
      if (!meltCache.has(key)) await bakeMeltOldTrack(film, i);
      const oldBuf = meltCache.get(key);
      meltCache.delete(key);
      stepSim(t);
      await ensureTrack(parts[i].index);
      const newPose = poseOnTrack(t, parts[i]);
      shoot(t, newPose.S);
      x2.globalAlpha = 1;
      x2.drawImage(oldBuf, 0, 0, 1920, 1080);
      renderTo(x2, ease(t, parts[i].from - MELT[0], parts[i].from + MELT[1]));
    }

    // ---------- Logo: one object through the whole film, moved piece by piece ----------
    const NS = 'http://www.w3.org/2000/svg', INK = '#2b2456', stage = document.createElementNS(NS, 'svg'), piece = {};
    async function loadLogo() {
      const src = new DOMParser().parseFromString(await (await fetch('/brand/logo.svg')).text(), 'image/svg+xml').documentElement;
      stage.setAttribute('viewBox', '0 0 1920 1080'); stage.setAttribute('width', 1920); stage.setAttribute('height', 1080);
      const all = document.createElementNS(NS, 'g'); stage.append(all); all.append(...src.children);
      const top = [...all.children].filter((e) => e.tagName === 'g' || e.tagName === 'path');
      const [smoke, flames, s1, s2, s3, words, wheel] = top;
      const movable = (e) => ({ e, own: e.getAttribute('transform') ?? '', set(t) { e.setAttribute('transform', `${t} ${this.own}`); } });
      Object.assign(piece, { all, flames: movable(flames), sparks: [s1, s2, s3].map(movable), wheel: movable(wheel) });
      piece.smoke = [...smoke.children].map((e, i) => ({ ...movable(e), puff: i % 5, x: +e.getAttribute('cx'), y: +e.getAttribute('cy') }));
      const turning = wheel.children[1]; piece.turning = [turning.children[0], turning.children[5]].map(movable);
      // Every layer of the lettering draws the seven letters in order, so the outlines stay behind the faces.
      piece.letters = Array.from({ length: 7 }, () => []);
      for (const g of words.querySelectorAll('g')) {
        const uses = [...g.children];
        if (uses.length === 7 && uses.every((e) => e.tagName === 'use')) uses.forEach((e, i) => piece.letters[i].push(movable(e)));
      }
      words.querySelectorAll('clipPath').forEach((e, i) => piece.letters[i].push(movable(e.parentElement)));
      if (piece.letters.some((l) => l.length !== piece.letters[0].length || l.length < 10)) throw new Error('logo pieces changed');
    }
    const LETTER = [[49, 43], [162, 50], [267.5, 50], [366, 50], [463, 50], [562, 50], [662.5, 50]];
    const HOME = 812, TREAD = 107, STEP16 = BAR.clouds / 16, FIRST = 8 * STEP16, SPEED = 100 / STEP16;
    const BRAKE = BAR.clouds - 0.17, LAND = BAR.clouds;
    const wheelAt = (u) => {
      const x = 150 + SPEED * (u - FIRST); if (u < BRAKE) return x;
      const s = u - BRAKE, z = 8.2, q = 16, A = 150 + SPEED * (BRAKE - FIRST) - HOME;
      return HOME + Math.exp(-z * s) * (A * Math.cos(q * s) + ((SPEED + z * A) / q) * Math.sin(q * s));
    };
    const pop = (u, k = 10, q = 17) => (u <= 0 ? 0 : 1 - Math.exp(-k * u) * Math.cos(q * u));
    const changes = [...parts.slice(1).map((p) => p.from), HIT];
    const CENTER = { x: 960, y: 520, w: 1240 }, CORNER = { x: 232, y: 98, w: 352 }, COVER = { x: 960, y: 48 + (900 * 344.5) / 1216.4 / 2, w: 900 };
    function logoPlace(t) {
      const go = ease(t, 0.42, 1.2), home = ease(t, END - 0.12, END + 0.62), c = blend(blend(CENTER, CORNER, go), COVER, home);
      c.y -= Math.sin(Math.PI * go) * 60; c.x += Math.sin(Math.PI * home) * 60;
      if (t < 0) c.w *= 1 + 0.03 * ease(t, LAND - INTRO, 0) + 0.05 * Math.max(0, pop(t + INTRO - LAND, 9, 20) - 1);
      for (const b of changes) if (t > b) c.w *= 1 + 0.13 * Math.exp(-7 * (t - b)) * Math.sin(Math.min(1, (t - b) / 0.07) * Math.PI / 2);
      c.w *= 1 + 0.07 * Math.exp(-6 * Math.max(0, t - END - 0.6)) * Math.sin(Math.max(0, t - END - 0.6) * 15);
      return c;
    }
    const spin = (t) => {
      const roll = 7.2, live = clamp(t, 0, END + 1.6);
      return roll * (live < 1.2 ? (live * live) / 2.4 : live - 0.6 - (live > END ? ((live - END) ** 2) / 3.2 : 0));
    };
    async function drawLogo(t) {
      const u = t + INTRO, c = logoPlace(t), k = c.w / 1216.4, x = wheelAt(u), dx = x - HOME;
      piece.all.setAttribute('transform', `translate(${c.x} ${c.y}) scale(${k}) translate(-348.2 -93.35)`);
      piece.letters.forEach((layers, i) => {
        const [cx, cy] = LETTER[i], a = u - FIRST - i * STEP16, z = Math.max(0.0001, pop(a, 9, 19));
        const hop = a > 0 ? -70 * Math.exp(-6 * a) * Math.abs(Math.sin(a * 11)) : 0;
        const cheer = a > 0.6 && u < INTRO + 0.4 ? -13 * Math.max(0, Math.sin((u - LAND - 0.5) * 9 - i * 0.75)) * ease(u, LAND + 0.4, LAND + 0.6) * (1 - ease(u, INTRO - 0.35, INTRO)) : 0;
        layers.forEach((l) => l.set(`translate(${cx} ${cy + hop + cheer}) scale(${z}) translate(${-cx} ${-cy})`));
      });
      const run = u < LAND ? 1.15 - 0.15 * ease(u, BRAKE, LAND) : 1, lick = t > END + 1.6 ? 0 : 1;
      piece.flames.set(`translate(${dx} 0) translate(812 114) scale(${run * (1 + 0.025 * lick * Math.sin(u * 23))} ${1 + 0.045 * lick * Math.sin(u * 31 + 1)}) translate(-812 -114)`);
      piece.sparks.forEach((l, i) => { const [cx, cy] = [[70.4, 205], [366.1, 218], [-30, 52]][i], z = Math.max(0.0001, pop(u - LAND - 0.02 - i * 0.05)); l.set(`translate(${cx} ${cy}) scale(${z}) translate(${-cx} ${-cy})`); });
      piece.smoke.forEach((l) => { const a = u - (FIRST - 0.3) - [2, 1, 1, 3, 0][l.puff] * 0.06, z = Math.max(0.0001, pop(a, 7, 12) * (1 + 0.04 * lick * Math.sin(u * 5 + l.puff * 2))); l.set(`translate(${l.x} ${l.y}) scale(${z}) translate(${-l.x} ${-l.y})`); });
      const lean = u > BRAKE ? 13 * Math.exp(-7 * (u - BRAKE)) * Math.sin((u - BRAKE) * 16) : 0, bounce = u < BRAKE ? -7 * Math.abs(Math.sin(u * 14)) : 0;
      piece.wheel.set(`translate(${dx} ${bounce}) rotate(${lean} 812 200)`);
      const turned = ((dx / TREAD + spin(t)) * 180) / Math.PI;
      piece.turning.forEach((l) => l.set(`rotate(${turned})`));
      const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(stage)], { type: 'image/svg+xml' })), img = new Image();
      img.src = url; await img.decode();
      x2.drawImage(img, 0, 0, 1920, 1080);
      URL.revokeObjectURL(url);
    }

    // ---------- Opening: a bright sky with rays, which the wheel opens onto the first track ----------
    const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
    function drawBackdrop(u) {
      const sky = x2.createRadialGradient(960, 520, 80, 960, 520, 1150);
      sky.addColorStop(0, '#d8f1ff'); sky.addColorStop(0.45, '#7fd0ff'); sky.addColorStop(1, '#2f8fe6');
      x2.fillStyle = sky; x2.fillRect(0, 0, 1920, 1080);
      x2.save(); x2.translate(960, 520); x2.rotate(u * 0.16); x2.fillStyle = 'rgba(255,255,255,0.2)';
      for (let i = 0; i < 14; i++) { const a = (i * Math.PI) / 7; x2.beginPath(); x2.moveTo(0, 0); x2.arc(0, 0, 1300, a, a + Math.PI / 14); x2.fill(); }
      x2.restore();
      const run = u < LAND ? u * 1500 : LAND * 1500 + 1500 * 0.22 * (1 - Math.exp(-(u - LAND) / 0.22)) + (u - LAND) * 90, q = 46, off = run % (2 * q), show = ease(u, 0, 0.35);
      for (const [y, up] of [[0, 1], [1080 - 2 * q, -1]]) {
        const y0 = y - up * (1 - show) * 2.4 * q;
        x2.fillStyle = '#fffaf0'; x2.fillRect(0, y0, 1920, 2 * q); x2.fillStyle = INK;
        for (let i = -2; i < 45; i++) x2.fillRect(i * q - off, y0 + (((i % 2) + 2) % 2) * q, q, q);
        x2.fillStyle = '#ffd23f'; x2.fillRect(0, up > 0 ? y0 + 2 * q : y0 - 12, 1920, 12);
      }
      const wind = ease(u, 0, 0.2) * (1 - ease(u, BRAKE - 0.05, LAND + 0.15));
      x2.lineCap = 'round';
      if (wind > 0) for (let i = 0; i < 16; i++) {
        const len = 160 + hash(i) * 260, x = 2300 - ((u * (2300 + hash(i + 9) * 1500) + hash(i + 3) * 2800) % 2800), y = 150 + 780 * ((i + hash(i + 5) * 0.7) / 16);
        x2.strokeStyle = `rgba(255,255,255,${0.75 * wind})`; x2.lineWidth = 6 + hash(i + 7) * 7; x2.beginPath(); x2.moveTo(x, y); x2.lineTo(x + len, y); x2.stroke();
      }
      const s = u - LAND;
      if (s > 0) {
        const [wx, wy] = wheelOnStage(-INTRO + u), r = 1 - Math.exp(-5 * s);
        if (s < 0.6) { x2.strokeStyle = `rgba(255,255,255,${0.9 * (1 - ease(s, 0.05, 0.6))})`; x2.lineWidth = 34 * (1 - ease(s, 0, 0.6)) + 2; x2.beginPath(); x2.arc(wx, wy, 120 + 720 * r, 0, 7); x2.stroke(); }
        const colors = ['#ffd23f', '#ff6a2b', '#e8384f', '#c6ff1a', '#8b3df0', '#22d3c5', '#ff4fa3', '#fffaf0'];
        for (let i = 0; i < 46; i++) {
          const a = -Math.PI * (0.02 + 1.1 * hash(i + 20)), v = 900 + 1300 * hash(i + 40), d = (1 - Math.exp(-2.6 * s)) / 2.6;
          const px = wx + Math.cos(a) * v * d, py = wy + Math.sin(a) * v * d + 620 * s * s, z = 15 + 17 * hash(i + 60);
          x2.save(); x2.translate(px, py); x2.rotate(s * (hash(i + 80) - 0.5) * 16 + i); x2.fillStyle = colors[i % 8];
          x2.beginPath(); x2.roundRect(-z / 2, -z / 2, z, z * (0.55 + 0.45 * Math.abs(Math.cos(s * 9 + i))), 5); x2.fill(); x2.restore();
        }
      }
    }
    const wheelOnStage = (t) => { const c = logoPlace(t), k = c.w / 1216.4; return [c.x + (wheelAt(t + INTRO) - 348.2) * k, c.y + (98 - 93.35) * k]; };
    const OPEN = 0.62;
    function openCircle(t) {
      const [x, y] = wheelOnStage(0), q = clamp(t / OPEN), r = 100 + 1850 * q * q * (1.6 - 0.6 * q);
      x2.save(); x2.beginPath(); x2.rect(0, 0, 1920, 1080); x2.moveTo(x + r, y); x2.arc(x, y, r, 0, 2 * Math.PI); x2.closePath(); x2.clip('evenodd'); drawBackdrop(t + INTRO); x2.restore();
      for (const [w, c, o] of [[52, INK, 26], [34, '#ffd23f', 26], [12, '#ff6a2b', 14]]) { x2.strokeStyle = c; x2.lineWidth = w; x2.beginPath(); x2.arc(x, y, r + o, 0, 7); x2.stroke(); }
    }

    // ---------- Closing card ----------
    let art;
    async function loadArt(url = '/card.png') { art = new Image(); art.src = url; await art.decode(); await loadLogo(); await document.fonts.ready; }
    const spring = (u) => (u <= 0 ? 0 : 1 - Math.exp(-6.5 * u) * Math.cos(11 * u));
    const ROUNDED = '"Arial Rounded MT Bold", ui-rounded, Nunito, sans-serif', NAVY = '#1d2142', BAND = 846;
    const box = (x, y, w, h, r, c) => { x2.fillStyle = c; x2.beginPath(); x2.roundRect(x - w / 2, y - h / 2, w, h, r); x2.fill(); };
    const person = (x, y, k, c, rim) => {
      for (const pass of rim ? ['stroke', 'fill'] : ['fill']) {
        x2.fillStyle = c; x2.strokeStyle = NAVY; x2.lineWidth = 10;
        x2.beginPath(); x2.arc(x, y - 15 * k, 14 * k, 0, 7); x2[pass]();
        x2.beginPath(); x2.moveTo(x - 25 * k, y + 30 * k); x2.arc(x, y + 26 * k, 25 * k, Math.PI, 0); x2.lineTo(x + 25 * k, y + 30 * k); x2.closePath(); x2[pass]();
      }
    };
    const globe = () => { x2.strokeStyle = '#5fe07d'; x2.lineWidth = 5.5; x2.beginPath(); x2.arc(0, 0, 29, 0, 7); x2.moveTo(13, 0); x2.ellipse(0, 0, 13, 29, 0, 0, 7); x2.moveTo(-29, 0); x2.lineTo(29, 0); x2.moveTo(-25, -14); x2.lineTo(25, -14); x2.moveTo(-25, 14); x2.lineTo(25, 14); x2.stroke(); };
    const computer = () => { box(0, -7, 78, 50, 7, '#fff'); box(0, -7, 66, 38, 3, NAVY); box(0, 22, 14, 12, 0, '#fff'); box(0, 29, 42, 7, 3.5, '#fff'); };
    const tablet = () => { box(0, 0, 76, 56, 9, '#fff'); box(0, 0, 60, 42, 3, NAVY); };
    const phone = () => { box(0, 0, 76, 38, 9, '#fff'); box(0, 0, 56, 28, 3, NAVY); };
    const GROUPS = [
      { x: 480, title: 'JOGUE DO SEU JEITO', items: [['Sozinho', () => person(0, 0, 1, '#ff9a3d')], ['Na mesma tela', () => { person(18, -2, 0.92, '#4dc3ff'); person(-16, 1, 1, '#ff9a3d', true); }], ['Online', globe]] },
      { x: 1440, title: 'DISPONÍVEL NO NAVEGADOR', items: [['Computador', computer], ['Tablet', tablet], ['Celular', phone]] },
    ];
    function drawBand(u) {
      const up = (1 - ease(u, 0.45, 0.85)) * 260; if (up >= 259) return;
      x2.save(); x2.translate(0, up); x2.fillStyle = NAVY; x2.fillRect(0, BAND, 1920, 300); x2.fillStyle = '#ffd23f'; x2.fillRect(0, BAND - 7, 1920, 7);
      x2.fillStyle = 'rgba(255,255,255,0.22)'; x2.fillRect(958.5, BAND + 70, 3, 138);
      x2.textAlign = 'center'; x2.textBaseline = 'middle';
      GROUPS.forEach((g, n) => {
        x2.fillStyle = '#ffd23f'; x2.font = `30px ${ROUNDED}`; x2.letterSpacing = '3px'; x2.fillText(g.title, g.x, BAND + 44); x2.letterSpacing = '0px';
        g.items.forEach(([name, icon], i) => {
          const p = spring(u - 0.95 - (n * 3 + i) * 0.11); if (p <= 0) return;
          x2.save(); x2.translate(g.x + (i - 1) * 272, BAND + 118); x2.scale(p, p); icon();
          x2.font = `34px ${ROUNDED}`; x2.fillStyle = '#fff'; x2.fillText(name, 0, 68); x2.restore();
        });
      });
      x2.restore();
    }
    function drawCard(u) {
      const z = 1.02 + 0.045 * (u / CARD), W = 1920 * z, H = 1080 * z;
      x2.drawImage(art, (1920 - W) / 2, (1080 - H) * 0.6 - 122 * ease(u, 0.45, 0.85), W, H);
      drawBand(u);
      const p = spring(u - 0.75), text = 'karthurgame.com';
      if (p > 0) {
        x2.save(); x2.translate(960, 806 + (1 - p) * 340); x2.scale(0.9, 0.9);
        x2.font = '60px "Arial Rounded MT Bold", ui-rounded, Nunito, sans-serif'; x2.textAlign = 'center'; x2.textBaseline = 'middle';
        const bw = x2.measureText(text).width + 110;
        const pill = (dy, c) => { x2.fillStyle = c; x2.beginPath(); x2.roundRect(-bw / 2, -52 + dy, bw, 104, 52); x2.fill(); };
        pill(9, '#1d2142'); x2.strokeStyle = '#1d2142'; x2.lineWidth = 12; x2.stroke(); pill(0, '#ffd23f'); x2.stroke(); pill(0, '#ffd23f');
        x2.fillStyle = '#1d2142'; x2.fillText(text, 0, 4); x2.restore();
      }
      const flash = 1 - ease(u, 0, 0.45); if (flash > 0) { x2.fillStyle = `rgba(255,255,255,${flash})`; x2.fillRect(0, 0, 1920, 1080); }
    }
    const flashBefore = (t) => { const a = ease(t, END - 0.16, END); if (a > 0) { x2.fillStyle = `rgba(255,255,255,${a})`; x2.fillRect(0, 0, 1920, 1080); } };
    const racing = (t) => t > -1e-6 && t < END;
    async function frame(film) {
      const t = film - INTRO;
      if (t <= -1e-6) drawBackdrop(film);
      else if (t < END) { await drawWorld(t); if (t < OPEN) openCircle(t); flashBefore(t); }
      else drawCard(t - END);
      await drawLogo(t);
    }

    const seen = () => {
      const camMat = new THREE.Matrix4().fromArray(view0.getWorldTransform().data).invert();
      return karts.map((k) => {
        const km = new THREE.Matrix4().fromArray(k.m.group.getWorldTransform().data);
        const m = camMat.clone().multiply(km), p = v3(), q = new THREE.Quaternion(), z = v3();
        m.decompose(p, q, z);
        return { p: p.toArray(), q: q.toArray(), roll: k.m.body.getLocalEulerAngles().z, steer: k.steering };
      });
    };

    Object.assign(window, { pc, THREE, T, TRACKS, app, showTrack });
    window.teaserApi = {
      info: () => ({ TF, LAUNCH, HIT, END, total: INTRO + END + CARD, INTRO, GAP, wH, dance, swaps: swaps.length, parts: parts.map(({ id, from, to }) => [id, from, to]) }),
      timeline: { parts, TF, LAST_BAR, LAUNCH, HIT, END, CARD, INTRO, STEP16, FIRST, BRAKE, LAND, boosts, V },
      world,
      place,
      where: () => karts.map((k) => { const p = k.m.group.getPosition(); return { s: k.s, x: p.x, y: p.y, z: p.z }; }),
      seen,
      look: (t) => drawWorld(t, false),
      reset,
      load: loadArt,
      advance(film) { if (racing(film - INTRO)) stepSim(film - INTRO); },
      frame,
      angle,
      R,
      jpeg: (q = 0.95, w = 1920) => {
        if (w === 1920) return out.toDataURL('image/jpeg', q);
        const c = document.createElement('canvas'); c.width = w; c.height = (w * 9) / 16;
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
        x.drawImage(out, 0, 0, w, (w * 9) / 16);
        return c.toDataURL('image/jpeg', q);
      },
    };
    return 1;
  };
}
