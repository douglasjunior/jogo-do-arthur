import { arpeggio, bass, beat, comp, compose, harmony, hit, section, tune } from '../band/score.js';
import { kickoff } from './kickoff.js';

// Turbo in the Clouds: a sunny jazz-funk ride with slap bass, electric piano, a saxophone and a flute. G major.
const VERSE = 'Gmaj7 | Em9 | Cmaj7 | D7sus4 D7 | Gmaj7 | B7 Em7 | Am7 D7 | G6';
const BREEZE = `D5:3 B4:3 D5:2 G5:4 -:2 F#5:2 | E5:3 D5:3 B4:2 D5:6 -:2 | E5:3 C5:3 E5:2 G5:4 -:2 A5:2 | G5:3 E5:3 C5:2 D5:4 F#5:4
  | D5:3 B4:3 D5:2 B5:4 -:2 A5:2 | F#5:3 D#5:3 B4:2 G5:4 -:2 B5:2 | C6:3 B5:3 A5:2 F#5:4 D5:2 E5:2 | G5:8 -:4 D5:2 G5:2`;
const CLIMB = 'Em7 | A7 | Am7 | D7sus4 D7';
const RISING = 'E5:2 G5:2 B5:4 A5:2 G5:2 E5:4 | C#5:2 E5:2 G5:4 A5:8 | C5:2 E5:2 A5:4 G5:2 E5:2 C5:4 | D5:4 G5:4 F#5:4 A5:4';
const CHORUS = 'Cmaj7 | D | Bm7 | Em7 | Am7 | D7 | G | G7';
const SKY = `B5:6 C6:2 B5:4 G5:4 | A5:6 B5:2 A5:4 F#5:4 | D5:2 F#5:2 A5:4 B5:4 A5:4 | G5:12 -:4
  | C5:2 E5:2 G5:4 A5:4 G5:4 | F#5:3 G5:3 A5:2 C6:4 A5:4 | B5:6 G5:2 D6:8 | -:4 D6:2 B5:2 F5:2 G5:2 B5:4`;
const CASTLE = 'Ebmaj7 | F6 | Gmaj7 | Gmaj7 | Ebmaj7 | F6 | Am7 | D7sus4 D7'; // Borrowed chords, as if floating above the clouds.
const DRIFT = `G5:4 Bb5:4 D6:6 C6:2 | A5:4 C6:4 F5:8 | B5:3 A5:3 F#5:2 D5:8 | -:4 D5:2 F#5:2 A5:4 B5:4
  | Bb5:4 G5:4 D5:6 Eb5:2 | F5:4 A5:4 C6:8 | C6:3 B5:3 A5:2 E5:4 G5:4 | A5:4 G5:4 F#5:4 D5:4`;
const LOOPS = `D5:1 E5:1 G5:2 B5:2 A5:1 G5:1 E5:2 G5:2 D5:4 | B4:1 D5:1 E5:2 G5:2 F#5:1 E5:1 D5:2 B4:2 E5:4 | G5:2 E5:1 C5:1 E5:2 G5:2 B5:2 A5:2 G5:4 | A5:2 G5:1 E5:1 G5:2 A5:2 C6:2 A5:2 F#5:4
  | D6:3 B5:3 G5:2 A5:2 B5:2 D5:4 | D#5:2 F#5:2 A5:2 B5:2 G5:2 B5:2 E6:4 | E6:2 C6:1 A5:1 C6:2 B5:2 A5:2 F#5:2 D5:2 E5:2 | G5:2 A5:2 B5:2 D6:2 G6:4 -:4`;

const DRIVE = beat({ kick: 'X..x..x.X..x..x.', snare: '....X..o.o..X..o', hat: 'x.oxx.oxx.oxx.ox', tambourine: '..x...x...x...x.' });
const FUNK = [
  bass('slapBass', 'R__R.8.R__5.7.8. | R__R.8.R__5.8.n.'),
  comp('electricPiano', 'x..x....x_..x... | ..x..x..x_....x.', { vol: 0.75 }),
  DRIVE,
];
const FLYING = [
  bass('slapBass', 'R.8.R.8.R.8.5.n.'),
  comp('electricPiano', 'x..x..x...x..x..', { vol: 0.7 }),
  comp('strings', 'x_______________', { at: 62, vol: 0.55, length: 0.98 }),
  comp('brass', '..............x. | X..x............', { at: 60, vol: 0.7, length: 0.7 }),
  beat({ kick: 'X...X...X...X.x.', snare: '....X.......X..o', hat: 'x.x.x.x.x.x.x.x.', openHat: '..x...x...x...x.', tambourine: 'o.x.o.x.o.x.o.x.' }),
  hit('crash', 0),
];
const fill = (bar) => [beat({ snare: '..........oxxxXX' }, { from: bar }), hit('tom', bar, 8, { key: 'D3' }), hit('tom', bar, 9, { key: 'D3' })];
const verse = (...more) => section(VERSE, FUNK, more);
const chorus = (...more) => section(CHORUS, FLYING, tune('saxophone', SKY), fill(7), more);
const climb = section(CLIMB, bass('slapBass', 'R_..R_..R_..R.n.'), comp('strings', 'x_______________', { at: 62, vol: 0.6 }), comp('electricPiano', 'x...x...x...x...', { vol: 0.7 }),
  tune('flute', RISING), tune('trumpet', RISING, { vol: 0.6, from: 2 }), beat({ kick: 'X...X...X...X...', snare: '............x.x. | ............x.x. | ....x...x.x.x.x. | x.x.x.x.xxxxXXXX', hat: 'x.x.x.x.x.x.x.x.' }), hit('riser', 3, 3));

export default compose({
  step: 0.113, swing: 0.16, key: 'G4', volume: 0.19, loopFrom: 1,
  finalLap: [beat({ shaker: 'xoxoxoxoxoxoxoxo', clap: '....x.......x...' }, { vol: 0.8 })],
  form: [
    section('Cmaj7 | Bm7 | Am7 | D7sus4 D7', comp('electricPiano', 'x_____x_x_______'), arpeggio('nylonGuitar', '0.1.2.3.4.3.2.1.', { vol: 0.8 }), bass('slapBass', 'R_____..8_..5_n_'), beat({ hat: 'x.x.x.x.x.x.x.x.', rim: '....x.......x...' }), fill(3)),
    kickoff('Gmaj7 | D7', 'D5:2 G5:2 A5:2 B5:6 D6:4 | C6:3 A5:3 F#5:2 D6:8', 'saxophone', DRIVE),
    verse(tune('saxophone', BREEZE), hit('crash', 0)),
    verse(tune('flute', BREEZE, { up: 12, vol: 0.85 }), harmony('trumpet', BREEZE, { vol: 0.55 }), arpeggio('nylonGuitar', '0.2.1.3.2.4.3.1.', { vol: 0.55 }), fill(7)),
    climb, { ...chorus(), chorus: true },
    verse(tune('electricPiano', BREEZE, { up: 12 }), harmony('vibraphone', BREEZE, { up: 12, vol: 0.6 }), hit('crash', 0)),
    climb, chorus(harmony('brass', SKY, { vol: 0.6 })),
    section(CASTLE, tune('flute', DRIFT), tune('strings', DRIFT, { vol: 0.7, up: -12 }), comp('pad', 'x_______________', { vol: 0.8 }), arpeggio('vibraphone', '0.2.4.3.1.3.5.4.', { vol: 0.5 }), bass('slapBass', 'R__R.8.R__5.8.n.'), DRIVE, beat({ ride: 'x...x...x...x...' }), fill(7)),
    verse(tune('steelGuitar', LOOPS, { vol: 1.5 }), comp('organ', 'x_______x_______', { vol: 0.5 }), hit('crash', 0), fill(7)),
    chorus(harmony('brass', SKY, { vol: 0.6 }), tune('flute', SKY, { up: 12, vol: 0.5 })),
  ],
});
