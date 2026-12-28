import { arpeggio, bass, beat, comp, compose, harmony, hit, section, tune } from '../band/score.js';
import { kickoff } from './kickoff.js';

// Arthur's Track: a mine cart rushing through the block world. Marimba and kalimba tap like pickaxes over strummed guitar and a galloping beat. F major.
const VERSE = 'F | C | Dm | Bb | F | C | Bb | C7';
const DIGGING = `C5:2 F5:2 A5:2 F5:2 G5:2 A5:2 C6:4 | E5:2 G5:2 C6:2 G5:2 A5:2 G5:2 E5:4 | D5:2 F5:2 A5:2 F5:2 G5:2 A5:2 D6:4 | Bb5:3 A5:3 F5:2 D5:4 F5:4
  | C5:2 F5:2 A5:2 F5:2 G5:2 A5:2 C6:4 | E6:3 D6:3 C6:2 G5:4 C6:4 | D6:2 C6:2 Bb5:2 A5:2 F5:4 Bb5:4 | G5:3 A5:3 Bb5:2 C6:4 E5:4`;
const CLIMBING = `A5:3 C6:3 F6:2 E6:2 C6:2 A5:4 | G5:3 C6:3 E6:2 D6:2 C6:2 G5:4 | F5:3 A5:3 D6:2 C6:2 A5:2 F5:4 | D6:4 C6:2 Bb5:2 F5:4 D5:4
  | A5:3 C6:3 F6:2 G6:2 F6:2 C6:4 | E6:3 G6:3 E6:2 D6:2 C6:2 G5:4 | D6:2 F6:2 D6:2 Bb5:2 C6:2 D6:2 F6:4 | E6:4 C6:4 G5:4 Bb5:4`;
const HORIZON = 'Bb | C | Am | Dm | Bb | C | F | F7';
const SUNSET = `D6:6 C6:2 D6:4 F6:4 | E6:6 D6:2 C6:4 G5:4 | C6:4 E6:4 A5:4 C6:4 | D6:10 -:2 A5:2 D6:2
  | D6:6 C6:2 D6:4 F6:4 | G6:6 F6:2 E6:4 C6:4 | A6:8 F6:4 C6:4 | Eb6:4 C6:4 A5:4 C6:4`;
const MINE = 'Dm | Bb | F | C | Dm | Bb | Gm7 | C7';
const RAILS = `D5:1 F5:1 A5:1 D6:1 A5:1 F5:1 A5:2 D6:2 F6:2 E6:2 D6:2 | D5:1 F5:1 Bb5:1 D6:1 Bb5:1 F5:1 Bb5:2 D6:2 F6:2 D6:4 | C5:1 F5:1 A5:1 C6:1 A5:1 F5:1 A5:2 C6:2 F6:2 A6:4 | E5:1 G5:1 C6:1 E6:1 C6:1 G5:1 C6:2 E6:2 G6:2 E6:4
  | D5:1 F5:1 A5:1 D6:1 A5:1 F5:1 A5:2 D6:2 F6:2 A6:4 | D5:1 F5:1 Bb5:1 D6:1 Bb5:1 F5:1 Bb5:2 F6:2 D6:2 Bb5:4 | G5:1 Bb5:1 D6:1 G6:1 D6:1 Bb5:1 D6:2 F6:2 D6:2 Bb5:4 | C6:2 D6:2 E6:2 G6:2 Bb6:4 G6:4`;

const GALLOP = beat({ kick: 'X...X...X...X.x.', snare: '....X..o....X..o', hat: 'x.xxx.xxx.xxx.xx', tambourine: '..x...x...x...x.' });
const STRUM = comp('steelGuitar', 'X..xX.x.X..xX.xx', { vol: 1, length: 0.7 });
const RIDE = [GALLOP, STRUM, bass('bass', 'R.RRR.R.R.RR5.n.'), arpeggio('kalimba', '0.2.4.2.3.1.4.2.', { at: 65, vol: 0.3 })];
const OPEN = [
  beat({ kick: 'X...X...X...X.x.', snare: '....X.......X..o', openHat: '..x...x...x...x.', hat: 'x.x.x.x.x.x.x.x.', tambourine: 'x.x.x.x.x.x.x.x.' }),
  STRUM, bass('bass', 'R.R.8.R.R.R.8.n.'), comp('strings', 'x_______________', { at: 60, vol: 0.8, length: 1 }), hit('crash', 0), hit('crash', 4),
];
const fill = (bar) => [beat({ snare: '....x.x.xxxxXXXX' }, { from: bar }), hit('tom', bar, 0, { key: 'A2' }), hit('tom', bar, 3, { key: 'E3' })];
const ride = (...more) => section(VERSE, RIDE, more);
const horizon = (...more) => section(HORIZON, OPEN, tune('trumpet', SUNSET), tune('flute', SUNSET, { vol: 0.9 }), fill(7), more);

export default compose({
  step: 0.104, key: 'F4', volume: 0.195, loopFrom: 1,
  finalLap: [beat({ shaker: 'xoxoxoxoxoxoxoxo', clap: '....x.......x...' }, { vol: 0.8 })],
  form: [
    // Before the race, dawn over the blocks.
    section('Fmaj9 | Dm9 | Bbmaj9 | C7sus4', comp('pad', 'x_______________', { length: 1 }), arpeggio('kalimba', '0...2...4...3...', { vol: 0.8 }), tune('piano', 'A5:6 C6:2 G5:8 | F5:6 A5:2 E5:8 | D5:6 F5:2 C6:8 | Bb5:8 G5:8'), fill(3)),
    kickoff('F | C7', 'C5:2 F5:2 G5:2 A5:6 C6:4 | Bb5:3 G5:3 E5:2 C6:8', 'marimba', GALLOP),
    ride(tune('marimba', DIGGING, { vol: 1.2 }), hit('crash', 0)),
    ride(tune('marimba', DIGGING), tune('flute', DIGGING, { vol: 0.7 }), harmony('kalimba', DIGGING, { vol: 0.6 }), fill(7)),
    { ...horizon(), chorus: true },
    ride(tune('steelGuitar', CLIMBING, { vol: 1.5 }), harmony('marimba', CLIMBING, { vol: 0.7 }), hit('crash', 0), fill(7)),
    horizon(harmony('brass', SUNSET, { vol: 0.7 })),
    section(MINE, GALLOP, bass('bass', 'R.RRR.R.R.RR5.n.'), tune('kalimba', RAILS, { vol: 1.2 }), tune('marimba', RAILS, { vol: 0.8 }), comp('choir', 'x_______________', { at: 57, vol: 0.6, length: 1 }), comp('shortStrings', 'x..x..x.x..x..x.', { at: 57, vol: 0.7 }), beat({ rim: 'x..x..x...x.x...', tom: 'x.....x.........' }, { key: 45, vol: 0.7 }), hit('crash', 0), hit('riser', 7, 0), fill(7)),
    ride(tune('flute', CLIMBING, { vol: 1.1 }), tune('marimba', CLIMBING, { vol: 0.7 }), comp('brass', 'X.....x.X.......', { at: 55, vol: 0.55, length: 0.7 }), hit('crash', 0), fill(7)),
    horizon(harmony('brass', SUNSET, { vol: 0.7 }), comp('choir', 'x_______________', { at: 60, vol: 0.6 }), arpeggio('kalimba', '0.2.4.2.3.1.4.2.', { at: 77, vol: 0.5 })),
  ],
});
