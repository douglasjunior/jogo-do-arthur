import { arpeggio, bass, beat, comp, compose, harmony, hit, section, tune } from '../band/score.js';
import { kickoff } from './kickoff.js';

// Star Race: a space battle for orchestra and rock band. Brass gives the orders, guitars give the thrust. E minor.
const VERSE = 'Em | Em | C | D | Em | G | Am | B7';
const SQUAD = `E5:3 G5:3 B5:4 A5:2 G5:4 | F#5:3 G5:3 E5:10 | G5:3 C6:3 E6:4 D6:2 C6:4 | D6:3 C6:3 A5:6 F#5:4
  | E5:3 G5:3 B5:4 C6:2 B5:4 | D6:6 B5:2 G5:8 | A5:3 C6:3 E6:4 D6:2 C6:4 | B5:8 D#6:4 F#6:4`;
const CHORUS = 'C | D | Bm7 | Em | C | D | G | B7';
const ORBIT = `E6:6 D6:2 E6:4 G6:4 | F#6:6 E6:2 D6:8 | D6:4 F#6:4 B5:4 A5:4 | B5:12 -:4
  | E6:6 D6:2 E6:4 G6:4 | A6:6 G6:2 F#6:4 D6:4 | G6:12 F#6:4 | D#6:8 B5:8`;
const SILENCE = 'Am | F | C | G | Am | F | D | B7sus4 B7'; // A dive past a planet.
const DRIFTING = 'A5:12 C6:4 | A5:8 F5:8 | G5:12 E5:4 | D5:16 | C6:12 E6:4 | F6:8 C6:8 | D6:8 F#6:4 A6:4 | E6:8 D#6:8';
const DOGFIGHT = `E5:2 G5:2 A5:2 B5:4 A5:1 G5:1 E5:4 | B5:2 D6:2 E6:6 D6:2 B5:4 | C6:2 E6:2 G6:4 E6:2 D6:2 C6:4 | D6:3 E6:3 F#6:4 A6:2 F#6:4
  | G6:2 F#6:2 E6:2 B5:2 G5:2 B5:2 E6:4 | D6:1 E6:1 D6:2 B5:4 G5:2 B5:2 D6:4 | E6:4 C6:2 A5:2 C6:2 E6:2 A6:4 | F#6:4 D#6:4 B5:4 D#6:4`;

const ENGINES = beat({ kick: 'X...X.x.X.x.X...', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' });
// The amplifier already plays root, fifth and octave, so the guitar needs one key per chord.
const riff = (rhythm, vol = 1) => bass('powerChord', rhythm, { up: 12, vol });
const THRUST = [
  bass('bass', 'R.RRR.RRR.RRR.nn'), riff('R_..R.R_..R.R_R_', 0.75),
  comp('shortStrings', 'x.xxx.xxx.xxx.xx', { at: 57, vol: 0.6 }),
  ENGINES,
];
const COMBAT = [
  bass('bass', 'R.R.R.R.R.R.R.n.'), riff('R___..R_R___..R_', 0.9), comp('strings', 'x_______________', { at: 59, vol: 0.7, length: 1 }), comp('brass', 'X..x..x.........', { at: 55, vol: 0.6, length: 0.7 }),
  beat({ kick: 'X...X...X...X.x.', snare: '....X.......X...', openHat: 'x...x...x...x...', hat: '..x...x...x...x.' }), hit('crash', 0), hit('crash', 4),
  hit('timpani', 0, 0, { key: 'C3' }), hit('timpani', 1, 0, { key: 'D3' }), hit('timpani', 3, 0, { key: 'E3' }), hit('timpani', 4, 0, { key: 'C3' }), hit('timpani', 6, 0, { key: 'G2' }),
];
const fill = (bar) => [beat({ snare: '....x.x.xxxxXXXX' }, { from: bar }), hit('tom', bar, 0, { key: 'D3' }), hit('tom', bar, 2, { key: 'A2' }), hit('tom', bar, 6, { key: 'E2' })];
const verse = (...more) => section(VERSE, THRUST, more);
const chorus = (...more) => section(CHORUS, COMBAT, tune('trumpet', ORBIT), tune('strings', ORBIT, { vol: 0.9, length: 1 }), fill(7), more);

export default compose({
  step: 0.103, key: 'E4', volume: 0.215, loopFrom: 1,
  finalLap: [beat({ tambourine: 'x.x.x.x.x.x.x.x.', kick: '..x...x...x...x.' }, { vol: 0.7 })],
  form: [
    section('Em | C | Am | B7', comp('shortStrings', 'x.xxx.xxx.xxx.xx', { at: 52, vol: 0.8 }), beat({ timpani: 'X.....x.x.......' }, { key: 40 }), tune('brass', 'E5:12 B5:4 | C6:12 G5:4 | A5:8 C6:8 | B5:16', { up: -12, from: 0 }), hit('riser', 3, 1), fill(3)),
    kickoff('Em | B7', 'B5:2 E6:2 F#6:2 G6:6 B5:4 | A5:3 F#5:3 D#5:2 B5:8', 'rockGuitar', ENGINES),
    verse(tune('brass', SQUAD, { vol: 1.1 }), hit('crash', 0)),
    verse(tune('trumpet', SQUAD), harmony('brass', SQUAD, { vol: 0.8 }), comp('choir', 'x_______________', { vol: 0.5, from: 4 }), fill(7)),
    { ...chorus(), chorus: true },
    verse(tune('rockGuitar', DOGFIGHT), hit('crash', 0), fill(7)),
    chorus(harmony('trumpet', ORBIT, { vol: 0.6 })),
    section(SILENCE, comp('choir', 'x_______________', { at: 57, length: 1 }), comp('pad', 'x_______________', { vol: 0.7, length: 1 }), arpeggio('vibraphone', '0...2...4...3...', { at: 69, vol: 0.6 }), tune('flute', DRIFTING, { to: 4 }), tune('strings', DRIFTING, { from: 4, length: 1 }), bass('bass', 'R.RRR.RRR.RRR.nn'), comp('shortStrings', 'x.xxx.xxx.xxx.xx', { at: 57, vol: 0.55 }),
      ENGINES, beat({ timpani: 'x...........x.x.' }, { key: 45 }), fill(7), hit('riser', 7, 1)),
    verse(tune('brass', SQUAD, { vol: 1.1 }), tune('rockGuitar', SQUAD, { up: 12, vol: 0.5 }), hit('crash', 0), fill(7)),
    chorus(harmony('trumpet', ORBIT, { vol: 0.6 }), comp('choir', 'x_______________', { at: 60, vol: 0.7 }), tune('rockGuitar', ORBIT, { vol: 0.5 })),
  ],
});
