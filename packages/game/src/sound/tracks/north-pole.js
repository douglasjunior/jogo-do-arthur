import { arpeggio, bass, beat, comp, compose, harmony, hit, section, tune } from '../band/score.js';
import { kickoff } from './kickoff.js';

// North Pole Night: a sleigh ride that starts as a music box and grows into an orchestra under the aurora. D major.
const VERSE = 'D | Bm7 | G | A | D | F#7 Bm | Em7 A7 | D';
const SNOW = `F#5:3 A5:3 D6:2 C#6:4 A5:4 | B5:3 A5:3 F#5:2 D5:8 | G5:3 B5:3 D6:2 B5:4 G5:4 | A5:4 C#6:4 E6:8
  | F#6:3 E6:3 D6:2 A5:4 F#5:4 | A#5:4 C#6:4 D6:4 B5:4 | G5:2 B5:2 E6:4 C#6:4 A5:4 | D6:8 -:8`;
const FLAKES = `D6:2 A5:2 F#5:2 A5:2 D6:2 E6:2 F#6:4 | D6:2 B5:2 F#5:2 B5:2 A5:2 F#5:2 D5:4 | B5:2 G5:2 D5:2 G5:2 B5:2 D6:2 G6:4 | E6:2 C#6:2 A5:2 C#6:2 E6:4 -:4
  | F#6:2 D6:2 A5:2 D6:2 F#6:2 E6:2 D6:4 | C#6:2 A#5:2 F#5:2 A#5:2 B5:2 D6:2 F#6:4 | E6:2 B5:2 G5:2 B5:2 C#6:2 E6:2 A5:4 | D6:4 A5:4 D6:4 -:4`;
const CHORUS = 'G | A | F#m7 | Bm | G | A | D | D7';
const SLEIGH = `B5:6 D6:2 G6:6 F#6:2 | E6:6 C#6:2 A5:8 | A5:4 C#6:4 F#6:4 E6:4 | D6:12 C#6:4
  | B5:6 D6:2 G6:6 A6:2 | A6:4 E6:4 C#6:4 E6:4 | D6:12 A5:4 | C6:8 A5:4 F#5:4`;
const AURORA = 'Bb | C | D | D | Bb | C | Em7 | A7sus4 A7';
const LIGHTS = 'D6:12 F6:4 | E6:12 G6:4 | F#6:16 | -:8 A5:4 D6:4 | F6:12 D6:4 | G6:8 E6:8 | G6:4 F#6:4 E6:8 | D6:8 C#6:8';

const BELLS = beat({ sleighBells: 'X.x.x.x.X.x.x.x.' });
const GLIDE = beat({ kick: 'X...X...X...X.x.', snare: '....X.......X..o', hat: 'x.x.x.x.x.x.x.x.' });
const TROT = [BELLS, bass('bass', 'R_.R5_..R_.R5_n_'), comp('plucked', '..x...x...x...x.', { vol: 0.8 }), GLIDE];
const RIDE = [
  BELLS, bass('bass', 'R_R_8_R_R_R_5_n_'), comp('shortStrings', 'x.xxx.xxx.xxx.xx', { at: 57, vol: 0.55 }), comp('brass', 'x_____x_x_______', { at: 53, vol: 0.55 }),
  beat({ kick: 'X...x...X...x.x.', snare: '....X.......X..o', hat: 'x.x.x.x.x.x.x.x.', tambourine: '..x...x...x...x.' }), hit('crash', 0), hit('timpani', 0, 0, { key: 'G2' }), hit('timpani', 1, 0, { key: 'A2' }), hit('timpani', 6, 0, { key: 'D3' }),
];
const fill = (bar) => [beat({ snare: '........xoxxXXXX' }, { from: bar }), hit('timpani', bar, 8, { key: 'A2' }), hit('timpani', bar, 12, { key: 'A2' })];
const chorus = (...more) => section(CHORUS, RIDE, tune('strings', SLEIGH, { vol: 1.2, length: 1 }), tune('trumpet', SLEIGH, { vol: 0.75 }), harmony('strings', SLEIGH, { vol: 0.7 }), fill(7), more);
const tower = [hit('bell', 0, 0, { key: 'D4' }), hit('bell', 4, 0, { key: 'D4' })];

export default compose({
  step: 0.111, key: 'D4', volume: 0.248, loopFrom: 1,
  finalLap: [beat({ sleighBells: '.x.x.x.x.x.x.x.x', clap: '....x.......x...' }, { vol: 0.75 })],
  form: [
    section('D | G | D | A7sus4 A7', arpeggio('musicBox', '0.1.2.3.4.3.2.1.', { at: 74 }), BELLS, tower, comp('strings', 'x_______________', { from: 2, vol: 0.6 }), fill(3)),
    kickoff('D | A7', 'A5:2 D6:2 E6:2 F#6:6 A6:4 | G6:3 E6:3 C#6:2 A5:8', 'glockenspiel', [BELLS, GLIDE]),
    section(VERSE, TROT, tune('musicBox', SNOW), tune('flute', SNOW, { vol: 0.45 }), tower),
    section(VERSE, TROT, tune('clarinet', SNOW), tune('glockenspiel', FLAKES, { up: 12, vol: 0.4 }), comp('strings', 'x_______________', { vol: 0.5 }), fill(7)),
    { ...chorus(), chorus: true },
    section(VERSE, TROT, tune('piano', FLAKES), harmony('piano', FLAKES, { vol: 0.5, up: -12 }), tower, hit('crash', 0)),
    // The aurora: the sleigh leaves the ground at full speed and the choir opens up.
    section(AURORA, comp('choir', 'x_______________', { at: 57, length: 1 }), comp('pad', 'x_______________', { vol: 0.6, length: 1 }), tune('strings', LIGHTS, { length: 1 }), arpeggio('musicBox', '0.2.4.3.5.4.2.1.', { at: 74, vol: 0.55 }), bass('bass', 'R_R_8_R_R_R_5_n_'), comp('shortStrings', 'x.xxx.xxx.xxx.xx', { at: 57, vol: 0.5 }), BELLS, GLIDE, tower, hit('riser', 7, 2), fill(7)),
    section(CHORUS, RIDE, tune('trumpet', SLEIGH), comp('choir', 'x_______________', { at: 60, vol: 0.7 }), tune('glockenspiel', SLEIGH, { up: 12, vol: 0.4 }), fill(7)),
    section(VERSE, TROT, tune('nylonGuitar', SNOW, { vol: 1.2 }), arpeggio('musicBox', '0.2.1.3.2.4.3.1.', { at: 74, vol: 0.45 }), comp('strings', 'x_______________', { vol: 0.5 }), hit('crash', 0), fill(7)),
    chorus(comp('choir', 'x_______________', { at: 60, vol: 0.7 }), tune('glockenspiel', SLEIGH, { up: 12, vol: 0.4 })),
  ],
});
