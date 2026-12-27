// A sound that lasts, with a volume that follows the scene.
const FADE = 0.05, SILENCE = 0.4; // Seconds.

// Build connects the sound to the given volume and returns its sources, and how to tune them while they play.
export function createVoice(ctx, exit, build, fade = FADE) {
  let parts = null;
  // The sources exist only while the sound is heard, so silence costs nothing.
  return function update(level, state) {
    const t = ctx.currentTime;
    if (level && !parts) {
      const volume = ctx.createGain();
      volume.gain.value = 0;
      volume.connect(exit);
      parts = { volume, ...build(volume) };
      for (const source of parts.sources) source.start(t);
    }
    if (!parts) return;
    parts.volume.gain.setTargetAtTime(level, t, fade);
    if (level) { parts.tune?.(state, t); return; }
    for (const source of parts.sources) source.stop(t + SILENCE);
    parts = null;
  };
}
