// Turns written music into the notes that the band plays. A song is a list of sections, and each section has its chords and parts.
//
// Bars are split by "|", and spaces only make the text easier to read. Chords in one bar share it equally: "Am7 | D7 G7".
// A melody gives notes and how many steps each lasts: "G5:3 -:1 A5:4", where "-" is a rest.
// A rhythm has one character per step and repeats until the section ends. "X", "x" and "o" are strong, normal and faint hits,
// "_" holds the last one and "." is silence. Arpeggios use digits, which climb the chord from its lowest tone.
// A bass line uses R for the root, 3, 5 and 7 for those chord tones, 8 for the octave and n for the note that leads into the next chord.
const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITIES = {
  '': [0, 4, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], add9: [0, 4, 7, 14],
  9: [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], sus4: [0, 5, 7], sus2: [0, 2, 7], '7sus4': [0, 5, 7, 10], dim: [0, 3, 6], m7b5: [0, 3, 6, 10], aug: [0, 4, 8], '5': [0, 7],
};
const STRENGTH = { X: 1, x: 0.76, o: 0.42 };
const pitchClass = (name) => LETTERS[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0);

function keyOf(name) {
  const [, tone, octave] = /^([A-G][#b]?)(\d)$/.exec(name);
  return pitchClass(tone) + 12 * (Number(octave) + 1);
}
function chordOf(name) {
  const match = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name), intervals = match && QUALITIES[match[2]];
  if (!intervals) throw new Error(`Unknown chord: ${name}`);
  const root = pitchClass(match[1]);
  return { name, root, low: match[3] ? pitchClass(match[3]) : root, tones: intervals.map((i) => (root + i + 24) % 12), intervals };
}
const barsOf = (text) => text.trim().split('|').map((bar) => bar.trim());
const rhythmOf = (text) => barsOf(text).map((bar) => [...bar.replaceAll(' ', '')]);
const inOctave = (pitch, lowest) => lowest + ((pitch - lowest) % 12 + 12) % 12;
const LOWEST_BASS = 28; // The E below which small speakers play nothing.

// Every part gets the section, with its chords laid out in time, and adds notes through `play(instrument, key, step, length, volume)`.
function eachHit(section, rhythm, visit) {
  const bars = rhythmOf(rhythm);
  for (let bar = 0; bar < section.bars; bar++) {
    const steps = bars[bar % bars.length];
    if (steps.length !== section.bar) throw new Error(`The rhythm "${steps.join('')}" has ${steps.length} steps`);
    steps.forEach((hit, p) => {
      if (hit === '.' || hit === '_') return;
      let length = 1;
      while (steps[p + length] === '_') length++;
      visit(hit, bar * section.bar + p, length);
    });
  }
}
// Extra options of every part: `vol`, `up` (semitones), `from` and `to` (bars of the section), and `late` (steps).
export const tune = (instrument, text, { length = 0.92, ...options } = {}) => ({ options, write(section, play) {
  section.melody(text, (key, step, duration, bend) => play(instrument, key, step, duration * length, 1, bend));
} });
// A second voice that follows a melody on the closest chord tone at least a third below it.
export const harmony = (instrument, text, { length = 0.92, ...options } = {}) => ({ options, write(section, play) {
  section.melody(text, (key, step, duration, bend) => {
    const { tones } = section.chordAt(step), below = Math.max(...tones.map((tone) => key - 3 - ((key - 3 - tone) % 12 + 12) % 12));
    play(instrument, below, step, duration * length, 1, bend);
  });
} });
export const comp = (instrument, rhythm, { at = 55, length = 0.9, ...options } = {}) => ({ options, write(section, play) {
  eachHit(section, rhythm, (hit, step, steps) => {
    const { tones } = section.chordAt(step), notes = tones.length > 4 ? tones.slice(1) : tones; // The bass already has the root.
    for (const tone of notes) play(instrument, inOctave(tone, at), step, steps * length, STRENGTH[hit]);
  });
} });
export const arpeggio = (instrument, rhythm, { at = 60, length = 0.9, ...options } = {}) => ({ options, write(section, play) {
  eachHit(section, rhythm, (hit, step, steps) => {
    const notes = section.chordAt(step).tones.map((tone) => inOctave(tone, at)).sort((a, b) => a - b), n = Number(hit);
    play(instrument, notes[n % notes.length] + 12 * Math.floor(n / notes.length), step, steps * length, step % 4 ? 0.72 : 0.9);
  });
} });
export const bass = (instrument, rhythm, { length = 0.88, ...options } = {}) => ({ options, write(section, play) {
  eachHit(section, rhythm, (hit, step, steps) => {
    const chord = section.chordAt(step), root = inOctave(chord.low, LOWEST_BASS), above = (i, otherwise) => inOctave(chord.root + (chord.intervals[i] ?? otherwise), root);
    const next = inOctave(section.chordAfter(step).low, LOWEST_BASS);
    const key = { R: root, 8: root + 12, 3: above(1), 5: above(2), 7: above(3, 12), n: next > root ? next - 1 : next + 1 }[hit];
    if (key === undefined) throw new Error(`Unknown bass note: ${hit}`);
    play(instrument, key, step, steps * length, step % 4 ? 0.8 : 1);
  });
} });
export const beat = (rhythms, options = {}) => ({ options, write(section, play) {
  for (const [instrument, rhythm] of Object.entries(rhythms)) eachHit(section, rhythm, (hit, step, steps) => play(instrument, options.key ?? 60, step, steps, STRENGTH[hit]));
} });
// One hit at a given bar and step, such as a crash. `key` is a note name.
export const hit = (instrument, bar, step = 0, { key, ...options } = {}) => ({ options, write(section, play) {
  play(instrument, key ? keyOf(key) : 60, bar * section.bar + step, options.steps ?? 4, 1);
} });

export function section(chords, ...parts) { return { chords, parts: parts.flat(Infinity) }; }

function readSection({ chords, parts }, bar) {
  const layout = barsOf(chords).flatMap((text) => {
    const names = text.split(/\s+/), each = bar / names.length;
    return names.map((name) => ({ chord: chordOf(name), steps: each }));
  });
  const timeline = layout.flatMap(({ chord, steps }) => Array(steps).fill(chord)), steps = timeline.length;
  return {
    bar, steps, bars: steps / bar, parts,
    chordAt: (step) => timeline[Math.min(steps - 1, step)],
    chordAfter(step) { let at = step; while (at < steps && timeline[at] === timeline[step]) at++; return timeline[at % steps]; },
    melody(text, visit) {
      const bars = barsOf(text);
      if (bars.length !== steps / bar) throw new Error(`The melody has ${bars.length} bars, not ${steps / bar}: ${text}`);
      bars.forEach((notes, n) => {
        let p = 0;
        for (const token of notes.split(/\s+/)) {
          const [name, length] = token.split(':');
          if (name !== '-') {
            const [pitch, bend] = name.split('^');
            visit(keyOf(pitch), n * bar + p, Number(length), bend ? -Number(bend) : 0);
          }
          p += Number(length);
        }
        if (p !== bar) throw new Error(`Bar ${n + 1} has ${p} steps, not ${bar}: ${notes}`);
      });
    },
  };
}

// `step` is in seconds, `bar` in steps, and `swing` delays every second step. The song goes back to `loopFrom`, a section of its form.
// What comes before `loopFrom` is a calm opening for the menus, which a race skips. A section marked `chorus` opens the last lap.
// `finalLap` holds extra parts that join in on the last lap.
export function compose({ step, bar = 16, swing = 0, key = 'C4', volume = 1, loopFrom = 0, finalLap = [], form }) {
  const events = [], instruments = new Set();
  let start = 0, loopStart = 0, chorusStart = 0;
  form.forEach((written, n) => {
    const read = readSection(written, bar);
    if (n === loopFrom) loopStart = start;
    if (written.chorus) chorusStart = start;
    const write = (part, last) => {
      const { vol = 1, up = 0, from = 0, to = read.bars, late = 0 } = part.options;
      part.write(read, (instrument, note, at, length, strength, bend = 0) => {
        if (at < from * bar || at >= to * bar || at >= read.steps) return;
        instruments.add(instrument);
        const event = { instrument, key: note + up, length, volume: vol * strength, late: late + (at % 2 ? swing : 0), last };
        if (bend) event.bend = bend;
        (events[start + at] ??= []).push(event);
      });
    };
    for (const part of read.parts) write(part, false);
    for (const part of finalLap) write(part, true);
    start += read.steps;
  });
  return { step, bar, volume, key: keyOf(key), length: start, loopStart, chorusStart, events, instruments: [...instruments] };
}
