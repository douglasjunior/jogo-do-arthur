import { arpeggio, bass, beat, comp, compose, harmony, hit, section, tune } from '../band/score.js';
import { kickoff } from './kickoff.js';

// Jai Falls (Cachoeiras de Jai): a fast Ab Lydian orchestral space-adventure chase above mist and falling water.
// Choir and strings carry the syncopated victory hook with low brass answering, vibraphone leads the pedal-bass verse,
// low strings gallop, taiko-like drums/timpani/toms push every beat, and short plucked/glockenspiel cascades tumble downward.
const ANTHEM = 'Ab | Bb/Ab | Eb/G | Fm7 Eb | Db | Bb/D | Eb | Ab Eb';
const JAI = `Ab5:3 Eb6:3 C6:4 Bb5:2 C6:2 Eb6:2 | D6:6 C6:2 Bb5:4 C6:2 D6:2 | Eb6:6 Bb5:2 Eb6:4 F6:4 | Eb6:4 C6:4 Bb5:4 -:4
  | Ab5:3 F6:3 Eb6:4 C6:2 Ab5:2 C6:2 | D6:6 Bb5:2 F6:4 D6:4 | Eb6:3 Bb5:3 Eb6:4 F6:2 Eb6:4 | Ab5:6 C6:2 Eb6:4 -:4`;
const LOW_ANSWER = `-:16 | -:10 F4:2 Bb4:2 D5:2 | -:16 | -:8 C4:2 Eb4:2 G4:2 Bb4:2
  | -:16 | -:10 Bb4:2 D5:2 F5:2 | -:16 | -:10 Eb4:2 G4:2 Bb4:2`;

const PEDAL_A = 'Ab | Bb/Ab | Cm/Ab | Bb/Ab | Ab | Eb/Ab | Fm/Ab | Bb/Ab';
const VIBE_A = `Eb5:2 Ab5:2 C6:3 Bb5:3 Ab5:2 Eb5:2 Ab5:2 | D6:3 C6:3 Bb5:2 F5:2 Bb5:2 C6:2 D6:2 | Eb6:3 C6:3 G5:2 C6:2 Eb6:2 G6:4 | F6:3 D6:3 Bb5:2 F5:4 -:4
  | Eb5:2 Ab5:2 C6:3 Eb6:3 C6:2 Ab5:2 C6:2 | Bb5:3 Eb6:3 G6:4 F6:2 Eb6:2 Bb5:2 | C6:3 Ab5:3 F5:2 Ab5:2 C6:2 Eb6:4 | D6:3 C6:3 Bb5:2 D6:4 F6:4`;
const VERSE_BRASS = '-:16 | -:16 | -:16 | -:10 F4:2 Bb4:2 D5:2 | -:16 | -:16 | -:16 | -:10 Bb4:2 C5:2 D5:2';

const ADVENTURE = 'Fm7 | Eb/G | Ab | Bb | Cm7 | Gb | Db | Eb';
const SKY_RUN = `C6:3 Ab5:3 F5:2 Ab5:2 C6:2 Eb6:4 | Bb5:3 G5:3 Eb5:2 G5:2 Bb5:2 Eb6:4 | Eb6:3 C6:3 Ab5:2 C6:2 Eb6:2 F6:4 | D6:6 C6:2 Bb5:4 D6:4
  | G6:3 Eb6:3 C6:2 Eb6:2 G6:2 F6:4 | Db6:3 Bb5:3 Gb5:2 Bb5:2 Db6:2 F6:4 | F6:3 Db6:3 Ab5:2 Db6:2 F6:2 Ab6:4 | G6:4 Eb6:4 Bb5:4 Eb6:4`;

const CANYON = 'Ab | Bb/Ab | Ab | Eb/G | Fm7 | Bb | Db | Eb';
const VIBE_B = `Eb6:2 C6:2 Ab5:2 C6:2 Eb6:4 C6:2 Ab5:2 | F6:2 D6:2 Bb5:2 D6:2 F6:4 D6:2 Bb5:2 | Eb6:2 C6:2 Ab5:2 Eb5:2 Ab5:2 C6:2 Eb6:4 | G6:3 F6:3 Eb6:2 Bb5:4 G5:4
  | Ab5:2 C6:2 F6:4 Eb6:2 C6:2 Ab5:4 | Bb5:2 D6:2 F6:4 D6:2 Bb5:2 F5:4 | Ab5:2 Db6:2 F6:4 Eb6:2 Db6:2 Ab5:4 | Bb5:2 Eb6:2 G6:4 F6:2 Eb6:2 Bb5:4`;

const BREATH = 'Gbmaj7 | Dbmaj7 | Fm7 | Eb';
const MIST_SHORT = 'F6:6 Db6:2 Bb5:4 Db6:4 | F6:6 Eb6:2 C6:4 Ab5:4 | C6:4 Eb6:4 F6:4 Eb6:4 | G6:6 Eb6:2 Bb5:4 -:4';

const RAPIDS = 'Ab | Bb/Ab | Cm7 | Eb/G | Fm7 | Db | Bb/D | Eb';
const RAPIDS_RUN = `Eb6:1 C6:1 Ab5:2 Eb6:1 C6:1 Ab5:2 Eb6:2 C6:2 Ab5:2 C6:2 | F6:1 D6:1 Bb5:2 F6:1 D6:1 Bb5:2 F6:2 D6:2 Bb5:2 D6:2
  | G6:1 Eb6:1 C6:2 G6:1 Eb6:1 C6:2 G6:2 Eb6:2 C6:2 Eb6:2 | G6:2 F6:2 Eb6:2 Bb5:2 G6:2 Eb6:2 Bb5:2 Eb6:2
  | Ab6:2 F6:2 C6:2 Ab5:2 F6:2 C6:2 Ab5:2 C6:2 | F6:2 Db6:2 Ab5:2 F5:2 F6:2 Db6:2 Ab5:2 Db6:2
  | F6:2 D6:2 Bb5:2 F5:2 Bb5:2 D6:2 F6:4 | G6:2 F6:2 Eb6:2 Bb5:2 Eb6:2 F6:2 G6:4`;
const RAPIDS_BRASS = 'Ab4:6 Eb5:6 C5:4 | Bb4:6 D5:6 F5:4 | G5:6 Eb5:6 C5:4 | Eb5:6 G5:6 Bb5:4 | Ab5:6 F5:6 C5:4 | F5:6 Db5:6 Ab4:4 | Bb4:6 D5:6 F5:4 | G5:6 Bb5:6 Eb6:4';

const CHARGE = 'Db | Eb/Db | Cm7 | Fm7 | Bb | Bb/D | Eb | Eb';
const VICTORY_CHARGE = `F6:3 Eb6:3 Db6:2 Ab5:4 Db6:4 | G6:3 F6:3 Eb6:2 Bb5:4 Eb6:4 | G6:3 F6:3 Eb6:2 C6:4 Eb6:4 | Ab6:6 F6:2 C6:4 F6:4
  | F6:3 D6:3 Bb5:2 D6:4 F6:4 | F6:3 D6:3 Bb5:2 F6:4 D6:4 | G6:6 F6:2 Eb6:4 F6:4 | G6:4 Eb6:4 Bb5:4 Eb6:4`;

const CODA = 'Ab | Bb/Ab | Db Eb | Ab';
const JAI_CODA = 'Ab5:3 Eb6:3 C6:4 Eb6:2 F6:4 | D6:6 C6:2 Bb5:4 D6:4 | F6:4 Eb6:4 G6:4 F6:4 | Eb6:6 C6:2 Ab5:4 -:4';

// Orchestral chase percussion: pushes every beat with a strong low hit and crisp taiko/tom/rim answer (no pop/funk kit).
const CHASE_DRUMS = [
  beat({ deepKick: 'X...x...X...x.x.' }),
  beat({ rim: '....X.......X.x.' }, { vol: 0.76 }),
  beat({ shaker: 'xoxoxoxoxoxoxoxo' }, { vol: 0.68 }),
  beat({ timpani: 'X.....x.X...x...' }, { key: 44, vol: 0.8 }),
  beat({ tom: '....X..x....X..x' }, { key: 51, vol: 0.78 }),
  beat({ tom: '..x...x...x...x.' }, { key: 44, vol: 0.7 }),
  beat({ conga: '.x.x.x.x.x.x.x.x' }, { key: 58, vol: 0.54 }),
];
const ANTHEM_DRUMS = [
  CHASE_DRUMS,
  beat({ tightSnare: '....X..o....X.xx' }, { vol: 0.52 }),
  beat({ ride: 'x...x...x...x...' }, { vol: 0.45 }),
  hit('crash', 0), hit('crash', 4),
];
// Low strings galloping in eighth + two sixteenths on every beat.
const GALLOP_STRINGS = comp('shortStrings', 'X.xxX.xxX.xxX.xx', { at: 44, vol: 0.74, length: 0.7 });
// Falling water cascades: short plucked and struck notes tumbling from high to low.
const WATER_FALL = [
  arpeggio('plucked', '7654321076543210', { at: 56, vol: 0.46, length: 0.65 }),
  arpeggio('glockenspiel', '7.6.5.4.3.2.1.0.', { at: 68, vol: 0.28, length: 0.7 }),
];
const VERSE_WATER = [
  arpeggio('plucked', '7.6.5.4.3.2.1.0.', { at: 56, vol: 0.4, length: 0.68 }),
  arpeggio('glockenspiel', '6...5...4...2...', { at: 68, vol: 0.24, length: 0.7 }),
];
const DRUM_FILL = (bar) => [
  beat({ tightSnare: '........x.x.xxxx' }, { from: bar, vol: 0.6 }),
  hit('timpani', bar, 8, { key: 'Eb2', vol: 0.9 }),
  hit('timpani', bar, 12, { key: 'Eb2', vol: 0.95 }),
  hit('timpani', bar, 14, { key: 'Ab2', vol: 1 }),
  hit('tom', bar, 10, { key: 'C3', vol: 0.8 }),
  hit('tom', bar, 11, { key: 'Ab2', vol: 0.85 }),
  hit('tom', bar, 13, { key: 'Eb2', vol: 0.9 }),
  hit('tom', bar, 15, { key: 'Ab2', vol: 0.95 }),
];

const chorus = (...more) => section(ANTHEM,
  ANTHEM_DRUMS,
  bass('bass', 'R.RR.R8.R.RR.R5.'),
  GALLOP_STRINGS,
  WATER_FALL,
  tune('choir', JAI, { vol: 1.32, length: 0.96 }),
  tune('strings', JAI, { vol: 0.88, length: 0.96 }),
  tune('brass', LOW_ANSWER, { vol: 1.35, length: 0.9 }),
  tune('brass', LOW_ANSWER, { up: -12, vol: 0.65, length: 0.9 }),
  comp('strings', 'x_______________', { at: 56, vol: 0.42, length: 1 }),
  DRUM_FILL(7),
  more,
);

export default compose({
  step: 0.102, key: 'Ab4', volume: 0.205, loopFrom: 1,
  finalLap: [
    beat({ shaker: 'xoxoxoxoxoxoxoxo', tambourine: '..x...x...x...x.' }, { vol: 0.75 }),
    arpeggio('glockenspiel', '7654321076543210', { at: 68, vol: 0.24, length: 0.6 }),
    comp('brass', '....x.......x...', { at: 56, vol: 0.36, length: 0.5 }),
  ],
  form: [
    // 0. Quiet shimmering opening for track selection only: mist and falling water droplets.
    section('Ab | Bb/Ab | Ab | Bb/Ab',
      comp('pad', 'x_______________', { at: 56, vol: 0.55, length: 1 }),
      comp('strings', 'x_______________', { at: 68, vol: 0.35, length: 1 }),
      arpeggio('plucked', '7.6.5.4.3.2.1.0.', { at: 56, vol: 0.45, length: 0.72 }),
      arpeggio('glockenspiel', '7...5...3...1...', { at: 68, vol: 0.3, length: 0.75 }),
      hit('bell', 0, 0, { key: 'Ab4', vol: 0.35 }),
      hit('bell', 2, 0, { key: 'Eb5', vol: 0.35 }),
      beat({ shaker: 'x.x.x.x.x.x.x.x.' }, { vol: 0.38 }),
      hit('riser', 3, 2, { vol: 0.55 }),
    ),
    // 1. Shared kickoff: full orchestral chase starts from the first note.
    kickoff('Ab | Eb', 'Eb5:2 Ab5:2 Bb5:2 C6:6 Eb6:4 | D6:3 Bb5:3 G5:2 Eb6:8', 'vibraphone', CHASE_DRUMS),
    // 2. Opening Heroic Anthem: choir & strings hook with low brass answers.
    chorus(hit('bell', 0, 0, { key: 'Ab4', vol: 0.45 })),
    // 3. Vibraphone Verse A over galloping Ab Lydian pedal drone.
    section(PEDAL_A,
      CHASE_DRUMS,
      bass('bass', 'R.RRR.R.R.RRR.8.'),
      comp('shortStrings', 'X.xxX.xxX.xxX.xx', { at: 44, vol: 0.56, length: 0.7 }),
      VERSE_WATER,
      tune('vibraphone', VIBE_A, { vol: 1.62 }),
      harmony('vibraphone', VIBE_A, { vol: 0.6, from: 4 }),
      tune('brass', VERSE_BRASS, { vol: 1.25, length: 0.9 }),
      hit('crash', 0),
      DRUM_FILL(7),
    ),
    // 4. Space-Adventure Chase: brass and strings share the lead through bright modal lifts.
    section(ADVENTURE,
      ANTHEM_DRUMS,
      bass('bass', 'R.RR.R8.R.RR.R5.'),
      GALLOP_STRINGS,
      WATER_FALL,
      tune('brass', SKY_RUN, { vol: 1.05, length: 0.92, to: 4 }),
      tune('strings', SKY_RUN, { vol: 1.05, length: 0.96, from: 2 }),
      tune('brass', SKY_RUN, { up: -12, vol: 0.9, length: 0.92, from: 4 }),
      comp('choir', 'x_______________', { at: 56, vol: 0.5, from: 4, length: 1 }),
      DRUM_FILL(7),
    ),
    // 5. Grand Return Chorus (also Last Lap entry).
    {
      ...chorus(
        harmony('choir', JAI, { vol: 0.72, length: 0.96 }),
        comp('brass', 'X...x...X...x...', { at: 56, vol: 0.48, length: 0.7 }),
        hit('bell', 0, 0, { key: 'Ab4', vol: 0.5 }),
        hit('bell', 4, 0, { key: 'Eb5', vol: 0.5 }),
      ),
      chorus: true,
    },
    // 6. Canyon Run: playful cascading vibraphone & glockenspiel over driving Ab Lydian chase.
    section(CANYON,
      CHASE_DRUMS,
      bass('bass', 'R.RRR.R.R.RRR.5.'),
      comp('shortStrings', 'X.xxX.xxX.xxX.xx', { at: 44, vol: 0.62, length: 0.7 }),
      VERSE_WATER,
      tune('vibraphone', VIBE_B, { vol: 1.5 }),
      tune('glockenspiel', VIBE_B, { vol: 0.45, from: 4 }),
      comp('strings', 'x_______________', { at: 56, vol: 0.48, from: 4, length: 1 }),
      hit('crash', 0),
      DRUM_FILL(7),
    ),
    // 7. Inside the Waterfall: 4-bar radiant breath where the driving pulse never stops.
    section(BREATH,
      comp('pad', 'x_______________', { at: 56, vol: 0.55, length: 1 }),
      comp('choir', 'x_______________', { at: 56, vol: 0.65, length: 1 }),
      tune('strings', MIST_SHORT, { vol: 1.15, length: 0.98 }),
      tune('choir', MIST_SHORT, { vol: 0.85, length: 0.98, from: 2 }),
      arpeggio('plucked', '7654321076543210', { at: 56, vol: 0.5, length: 0.65 }),
      arpeggio('glockenspiel', '7.6.5.4.3.2.1.0.', { at: 68, vol: 0.38, length: 0.7 }),
      bass('bass', 'R...R...R...R...'),
      beat({ deepKick: 'X...X...X...X...', shaker: 'xoxoxoxoxoxoxoxo' }, { vol: 0.75 }),
      beat({ timpani: 'X...x...X...x...' }, { key: 44, vol: 0.65 }),
      beat({ conga: '.x.x.x.x.x.x.x.x' }, { key: 58, vol: 0.55 }),
      hit('bell', 0, 0, { key: 'Gb4', vol: 0.5 }),
      hit('bell', 2, 0, { key: 'F4', vol: 0.5 }),
      DRUM_FILL(3),
    ),
    // 8. Orchestral Rapids Solo: fast downward vibraphone cascades trading with brass & strings.
    section(RAPIDS,
      ANTHEM_DRUMS,
      bass('bass', 'R.RR.R8.R.RR.R5.'),
      GALLOP_STRINGS,
      arpeggio('plucked', '7654321076543210', { at: 56, vol: 0.5, length: 0.62 }),
      tune('vibraphone', RAPIDS_RUN, { vol: 1.4 }),
      tune('brass', RAPIDS_BRASS, { vol: 1.05, length: 0.9 }),
      tune('strings', RAPIDS_BRASS, { up: 12, vol: 0.7, length: 0.94 }),
      comp('choir', 'x_______________', { at: 56, vol: 0.55, length: 1 }),
      DRUM_FILL(7),
    ),
    // 9. Victory Charge: soaring strings, brass & choir climbing into the finale.
    section(CHARGE,
      ANTHEM_DRUMS,
      bass('bass', 'R.RR.R8.R.RR.R5.'),
      GALLOP_STRINGS,
      WATER_FALL,
      tune('strings', VICTORY_CHARGE, { vol: 1.1, length: 0.96 }),
      tune('brass', VICTORY_CHARGE, { up: -12, vol: 1.05, length: 0.92 }),
      tune('choir', VICTORY_CHARGE, { vol: 0.85, length: 0.96, from: 4 }),
      hit('riser', 7, 2, { vol: 0.55 }),
      DRUM_FILL(7),
    ),
    // 10. Climax Finale Chorus: full orchestra, choir harmony, trumpet, low brass, bells, and waterfalls.
    chorus(
      harmony('choir', JAI, { vol: 0.85, length: 0.96 }),
      tune('trumpet', JAI, { vol: 0.82, length: 0.92 }),
      tune('strings', JAI, { up: 12, vol: 0.42, from: 4, length: 0.96 }),
      comp('brass', 'X...x...X...x...', { at: 56, vol: 0.58, length: 0.75 }),
      arpeggio('glockenspiel', '7654321076543210', { at: 68, vol: 0.34, length: 0.65 }),
      hit('bell', 0, 0, { key: 'Ab4', vol: 0.55 }),
      hit('bell', 4, 0, { key: 'Eb5', vol: 0.55 }),
    ),
    // 11. Triumphant 4-bar Victory Coda leading straight back into kickoff.
    section(CODA,
      ANTHEM_DRUMS,
      bass('bass', 'R.RR.R8.R.RR.R5.'),
      GALLOP_STRINGS,
      WATER_FALL,
      tune('choir', JAI_CODA, { vol: 1.35, length: 0.96 }),
      harmony('choir', JAI_CODA, { vol: 0.85, length: 0.96 }),
      tune('trumpet', JAI_CODA, { vol: 0.85, length: 0.92 }),
      tune('strings', JAI_CODA, { vol: 0.9, length: 0.96 }),
      comp('brass', 'X...X...X...X...', { at: 56, vol: 0.65, length: 0.8 }),
      hit('bell', 0, 0, { key: 'Ab4', vol: 0.6 }),
      hit('bell', 3, 0, { key: 'Ab4', vol: 0.65 }),
      DRUM_FILL(3),
    ),
  ],
});
