import { arpeggio, bass, beat, comp, compose, harmony, hit, section, tune } from '../band/score.js';
import { kickoff } from './kickoff.js';

// Candy Heart: a toy shop jig with a clarinet, a whistle, marimba and a carousel organ. C major, 12 steps per bar, in groups of three.
const VERSE = 'C | A7 | Dm7 | G7 | C | E7 Am | Dm7 G7 | C';
const SKIP = `G5:2 E5:2 G5:2 C6:4 B5:2 | A5:2 C#6:2 E6:2 G5:4 E5:2 | F5:2 A5:2 D6:2 C6:4 A5:2 | B5:2 D6:2 F5:2 G5:4 -:2
  | G5:2 E5:2 G5:2 C6:4 D6:2 | E6:2 D6:2 B5:2 C6:4 A5:2 | D6:2 C6:2 A5:2 G5:2 B5:2 D6:2 | C6:6 -:2 G5:2 A5:2`;
const REPLY = `E6:4 D6:2 C6:2 G5:2 E5:2 | C#6:4 A5:2 E5:2 G5:2 A5:2 | D6:4 C6:2 A5:2 F5:2 D5:2 | G5:2 A5:2 B5:2 D6:4 -:2
  | E6:4 D6:2 C6:2 G5:2 E5:2 | G#5:2 B5:2 E6:2 C6:4 A5:2 | F5:2 A5:2 C6:2 B5:2 G5:2 B5:2 | C6:2 -:2 G5:2 C5:2 -:4`;
const CHORUS = 'F | G | Em7 | Am | F | G | C | C7';
const SUGAR = `A5:4 C6:2 F6:4 E6:2 | D6:4 B5:2 G5:6 | B5:4 E6:2 D6:4 B5:2 | C6:4 A5:2 E5:6
  | A5:4 C6:2 F6:4 G6:2 | F6:4 D6:2 B5:4 D6:2 | E6:6 C6:4 G5:2 | C6:2 Bb5:2 G5:2 E5:6`;
const CAROUSEL = 'Am | E7 | Am | D7 | F | Fm | C Am | G7';
const TURNING = `E5:4 A5:2 C6:6 | B5:4 G#5:2 E5:6 | A5:4 C6:2 E6:6 | D6:4 C6:2 F#5:6
  | A5:4 C6:2 A5:6 | G#5:4 C6:2 F6:6 | E6:4 D6:2 C6:4 A5:2 | B5:4 D6:2 G5:6`;
const POPS = `C5:1 E5:1 G5:1 C6:1 G5:1 E5:1 G5:2 C6:2 E6:2 | C#5:1 E5:1 G5:1 A5:1 G5:1 E5:1 A5:2 C#6:2 E6:2 | D5:1 F5:1 A5:1 D6:1 A5:1 F5:1 C6:2 A5:2 F5:2 | B4:1 D5:1 F5:1 G5:1 F5:1 D5:1 B5:2 G5:2 D5:2
  | C5:1 E5:1 G5:1 C6:1 G5:1 E5:1 E6:2 D6:2 C6:2 | B5:2 G#5:2 E5:2 A5:2 C6:2 E6:2 | F6:2 D6:2 A5:2 B5:2 D6:2 G5:2 | C6:4 G5:2 C6:4 -:2`;

const SKIPPING = beat({ kick: 'X..x..X..x..', snare: '...X.....X.o', hat: 'x.xx.xx.xx.x', shaker: 'x.oxoox.oxoo' });
const OOMPAH = [
  bass('bass', 'R_....5_....'), comp('plucked', '..x.x...x.x.', { vol: 0.75 }),
  SKIPPING,
];
const PARTY = [
  bass('bass', 'R_..R.5_..n.'), comp('nylonGuitar', 'x.x.x.x.x.x.', { vol: 0.65 }), comp('strings', 'x___________', { at: 62, vol: 0.5 }), arpeggio('marimba', '0.1.2.3.2.1.', { at: 67, vol: 0.55 }),
  beat({ kick: 'X...x.X...x.', snare: '...X.....X.o', hat: 'x.xx.xx.xx.x', tambourine: 'x..x..x..x..' }), hit('crash', 0),
];
const fill = (bar) => [beat({ snare: '......xoxxXX' }, { from: bar }), hit('tom', bar, 6, { key: 'G3' }), hit('tom', bar, 8, { key: 'D3' })];
const sparkle = [hit('glockenspiel', 3, 6, { key: 'G6' }), hit('glockenspiel', 3, 8, { key: 'B6' }), hit('glockenspiel', 3, 10, { key: 'D7' }), hit('glockenspiel', 7, 6, { key: 'E6' }), hit('glockenspiel', 7, 8, { key: 'G6' }), hit('glockenspiel', 7, 10, { key: 'C7' })];
const chorus = (...more) => section(CHORUS, PARTY, tune('whistle', SUGAR), harmony('clarinet', SUGAR, { vol: 0.7 }), fill(7), more);

export default compose({
  step: 0.1, bar: 12, key: 'C4', volume: 0.236, loopFrom: 1,
  finalLap: [beat({ sleighBells: 'x..x..x..x..', clap: '...x.....x..' }, { vol: 0.75 })],
  form: [
    section('C | F G7 | C | G7', arpeggio('musicBox', '0.1.2.3.2.1.', { at: 72 }), comp('plucked', 'x.....x.....', { from: 2 }), bass('bass', 'R_....5_....', { from: 2 }), fill(3)),
    kickoff('C | G7', 'G5:1 C6:1 D6:1 E6:5 G6:4 | F6:2 D6:2 B5:2 G5:6', 'whistle', SKIPPING, { bar: 12 }),
    section(VERSE, OOMPAH, tune('clarinet', SKIP), sparkle),
    section(VERSE, OOMPAH, tune('musicBox', REPLY), tune('plucked', REPLY, { up: -12, vol: 0.6 }), comp('strings', 'x_____x_____', { vol: 0.4 }), fill(7)),
    { ...chorus(), chorus: true },
    section(VERSE, OOMPAH, tune('clarinet', SKIP), harmony('trumpet', SKIP, { vol: 0.5 }), sparkle, hit('crash', 0)),
    section(CAROUSEL, tune('organ', TURNING, { vol: 1.2 }), harmony('organ', TURNING, { vol: 0.8 }), tune('flute', TURNING, { up: 12, vol: 0.5, from: 4 }), bass('bass', 'R_____5_____'), comp('organ', '..x.x...x.x.', { vol: 0.5 }), SKIPPING, beat({ tambourine: '..x.x...x.x.' }), fill(7)),
    chorus(tune('glockenspiel', SUGAR, { up: 12, vol: 0.5 })),
    section(VERSE, OOMPAH, tune('marimba', POPS, { vol: 1.2 }), comp('brass', '........x.x.|............', { vol: 0.5, length: 0.6 }), hit('crash', 0), fill(7)),
    chorus(harmony('trumpet', SUGAR, { vol: 0.5 })),
    section(CAROUSEL, tune('musicBox', TURNING), arpeggio('plucked', '0.1.2.3.2.1.', { at: 64, vol: 0.7 }), comp('choir', 'x___________', { vol: 0.6, length: 1 }), bass('bass', 'R_..R.5_..n.'), SKIPPING, hit('riser', 6, 6), fill(7)),
    section(VERSE, OOMPAH, tune('whistle', REPLY, { vol: 0.9 }), tune('clarinet', SKIP, { vol: 0.55, up: -12 }), arpeggio('musicBox', '0..2..1..3..', { at: 72, vol: 0.5 }), fill(7)),
    chorus(tune('brass', SUGAR, { up: -12, vol: 0.7 }), tune('glockenspiel', SUGAR, { up: 12, vol: 0.45 })),
  ],
});
