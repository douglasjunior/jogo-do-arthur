// The tires on the ground: the curb rattles them, tooth by tooth, the grass brushes against them, and they squeal when they slip.
import { CURB_WIDTH, ROAD_HALF_WIDTH } from '../world/tracks.js';
import { giantScale } from '../powers/transformations.js';
import { createHiss } from './hiss.js';
import { createVoice } from './voice.js';
import { loudness } from './distance.js';

const TIRE_SIDE = 1.25, TIRE_HALF_WIDTH = 0.3; // Meters from the center of the kart, and of the tire.
const TOOTH = 1.1; // Meters between the teeth of the curb.
const RANGE = 40, RIVAL_VOLUME = 0.6; // Meters, and how much quieter rivals are than the player.
const FULL_SPEED = 22, TOP_SPEED = 44; // Speeds at which the sound is at its loudest and at its highest.
const FADE = 0.02; // Seconds. Crossing the curb takes only a moment.

// From 0 to 1, how much of the kart is on each surface. In the air it touches nothing.
export function groundUnder(k) {
  const ground = { curb: 0, grass: 0 };
  if (k.h > 0.3 || k.rocket > 0 || k.tumble > 0) return ground;
  for (const side of [-1, 1]) {
    const beyond = Math.abs(k.d + side * TIRE_SIDE * giantScale(k)) - ROAD_HALF_WIDTH;
    if (beyond > CURB_WIDTH + TIRE_HALF_WIDTH) ground.grass += 0.5;
    else if (beyond > -TIRE_HALF_WIDTH) ground.curb = 1;
  }
  return ground;
}

export function createGroundSounds(ctx, exit) {
  const noise = createHiss(ctx);
  const gain = (value, destination) => { const g = ctx.createGain(); g.gain.value = value; g.connect(destination); return g; };
  const filter = (kind, f, q, destination) => {
    const b = ctx.createBiquadFilter();
    b.type = kind; b.frequency.value = f; b.Q.value = q;
    b.connect(destination);
    return b;
  };
  const wind = (destination) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(destination); return s; };
  const wave = (kind, destination) => { const o = ctx.createOscillator(); o.type = kind; o.connect(destination); return o; };

  // Brrrr: rubber slapping each tooth, faster with speed.
  function curb(volume) {
    const slap = gain(0.5, volume), teeth = wave('square', gain(0.5, slap.gain));
    const rubber = filter('bandpass', 900, 0.8, gain(1.1, slap)), thump = wave('sawtooth', filter('lowpass', 1100, 1, gain(0.3, volume)));
    return {
      sources: [teeth, thump, wind(rubber)],
      tune(speed, t) {
        const rate = Math.max(7, speed / TOOTH);
        teeth.frequency.setTargetAtTime(rate, t, FADE);
        thump.frequency.setTargetAtTime(rate * 3, t, FADE);
      },
    };
  }
  // Shhhh: blades and pebbles against the kart, uneven like the ground.
  function grass(volume) {
    const uneven = gain(0.7, volume), bumps = wave('sine', gain(0.3, uneven.gain)), blades = filter('bandpass', 2400, 0.6, uneven);
    return {
      sources: [bumps, wind(blades), wind(filter('lowpass', 420, 1, gain(0.9, uneven)))],
      tune(speed, t) {
        bumps.frequency.setTargetAtTime(4 + speed * 0.35, t, FADE);
        blades.frequency.setTargetAtTime(1500 + 1500 * Math.min(1, speed / TOP_SPEED), t, 0.1);
      },
    };
  }

  // Iiiiih: rubber dragged sideways, two notes that never quite agree, over the hiss of the asphalt.
  function skid(volume) {
    const squeal = filter('bandpass', 1250, 1.1, gain(0.85, volume)), notes = [wave('sawtooth', squeal), wave('sawtooth', squeal)];
    const tremble = wave('sine', gain(22, notes[0].frequency)), sway = wave('sine', gain(34, notes[1].frequency));
    tremble.frequency.value = 23;
    sway.frequency.value = 7;
    return {
      sources: [...notes, tremble, sway, wind(filter('bandpass', 1900, 1.1, gain(0.75, volume)))],
      tune(speed, t) {
        const f = 640 + 240 * Math.min(1, speed / TOP_SPEED);
        notes[0].frequency.setTargetAtTime(f, t, 0.08);
        notes[1].frequency.setTargetAtTime(f * 1.19, t, 0.08);
      },
    };
  }

  const voices = { curb: [createVoice(ctx, exit, curb, FADE), 0.24], grass: [createVoice(ctx, exit, grass, FADE), 0.16], skid: [createVoice(ctx, exit, skid, 0.04), 0.075] };
  // One sound of each kind, following the kart that is heard the most.
  return function update(karts) {
    for (const kind in voices) {
      const [voice, volume] = voices[kind];
      let level = 0, speed = 0;
      for (const k of karts) {
        const v = Math.abs(k.speed), heard = k.ground[kind] * Math.min(1, v / FULL_SPEED) * (k.local ? 1 : RIVAL_VOLUME * loudness(k.distance, RANGE));
        if (heard > level) { level = heard; speed = v; }
      }
      voice(level > 0.02 ? level * volume : 0, speed);
    }
  };
}
