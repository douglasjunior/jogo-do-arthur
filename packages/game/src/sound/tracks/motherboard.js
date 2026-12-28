import { arpeggio, bass, beat, comp, compose, harmony, hit, section, tune } from '../band/score.js';
import { kickoff } from './kickoff.js';

// Gamer Circuit: electronic dance music for a computer full of lights, with a rubbery bass, bright chords and a hook made of small data packets. A minor.
const CIRCUIT = 'Am | Am | F | G | Am | C | Dm7 | E7';
const PACKETS = `A5:2 -:1 A5:1 C6:2 A5:2 G5:2 E5:2 G5:4 | A5:2 -:1 A5:1 C6:2 D6:2 E6:4 D6:4 | C6:2 -:1 C6:1 A5:2 F5:2 A5:4 C6:4 | B5:2 -:1 B5:1 D6:2 B5:2 G5:4 D5:4
  | A5:2 -:1 A5:1 C6:2 A5:2 G5:2 E5:2 G5:4 | E6:2 -:1 E6:1 D6:2 C6:2 G5:4 C6:4 | F6:2 E6:2 D6:2 C6:2 A5:4 D6:4 | E6:4 B5:4 G#5:4 -:4`;
const DROP = 'F | G | Am | Em7 | F | G | Am | G';
const LIGHTS = `A5:3 C6:3 F6:4 E6:2 C6:4 | D6:3 B5:3 G5:4 B5:2 D6:4 | E6:3 D6:3 C6:4 A5:2 C6:4 | B5:8 G5:4 E5:4
  | A5:3 C6:3 F6:4 G6:2 F6:4 | G6:3 F6:3 D6:4 B5:2 D6:4 | E6:12 C6:4 | D6:4 B5:4 G5:4 -:4`;
const STANDBY = 'Fmaj7 | G6 | Em7 | Am7 | Fmaj7 | G6 | Dm7 | E7sus4 E7';
const SLEEP = 'A5:8 E6:4 C6:4 | B5:8 D6:8 | G5:8 D6:4 B5:4 | C6:12 -:4 | A5:8 E6:4 G6:4 | E6:4 D6:4 B5:8 | F6:8 E6:4 D6:4 | A5:8 G#5:8';
const OVERCLOCK = `A5:1 C6:1 E6:1 C6:1 A5:1 C6:1 E6:1 A6:1 G6:2 E6:2 D6:2 C6:2 | A5:1 C6:1 E6:1 C6:1 A5:1 C6:1 E6:1 A6:1 E6:4 -:4 | F5:1 A5:1 C6:1 A5:1 F5:1 A5:1 C6:1 F6:1 E6:2 C6:2 A5:2 C6:2 | G5:1 B5:1 D6:1 B5:1 G5:1 B5:1 D6:1 G6:1 F6:2 D6:2 B5:4
  | A5:1 C6:1 E6:1 C6:1 A5:1 C6:1 E6:1 A6:1 G6:2 E6:2 D6:2 C6:2 | G5:1 C6:1 E6:1 C6:1 G5:1 C6:1 E6:1 G6:1 E6:4 C6:4 | D6:2 F6:2 A6:2 F6:2 D6:2 C6:2 A5:4 | B5:2 D6:2 E6:2 G#6:2 B6:4 -:4`;

const CLOCK = beat({ deepKick: 'X...X...X...X...', clap: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', openHat: '..x...x...x...x.' });
const POWER = [
  bass('synthBass', '..R...R...R...R. | ..R...R...R..8n.'), arpeggio('acid', '0.20.1.30.20.1.2', { at: 48, vol: 0.55 }),
  CLOCK,
];
const FULL = [
  bass('synthBass', 'R.8R.R8.R.8R.R8n'), comp('superSaw', 'X..x..x...x..x..', { at: 57, vol: 0.85, length: 0.8 }), arpeggio('lead', '0123212301232123', { at: 69, vol: 0.28, length: 0.6 }),
  beat({ deepKick: 'X...X...X...X...', clap: '....X.......X...', snare: '..............o.', hat: 'xoxxxoxxxoxxxoxx', openHat: '..x...x...x...x.' }), hit('crash', 0), hit('crash', 4),
];
const build = (bar) => [beat({ tightSnare: 'x...x...x...x... | x.x.x.x.xxxxxxxx' }, { from: bar, vol: 0.75 }), hit('riser', bar + 1, 2)];
const fill = (bar) => beat({ tightSnare: '..........x.xxXX' }, { from: bar });
const drop = (...more) => section(DROP, FULL, tune('lead', LIGHTS), tune('superSaw', LIGHTS, { vol: 0.7 }), fill(7), more);

export default compose({
  step: 0.108, key: 'A3', volume: 0.285, loopFrom: 1,
  finalLap: [beat({ shaker: 'xoxoxoxoxoxoxoxo', tambourine: '....x.......x...' }, { vol: 0.85 })],
  form: [
    section('Am | Am | F | G', arpeggio('acid', '0.20.1.30.20.1.2', { at: 48, vol: 0.9 }), comp('pad', 'x_______________', { vol: 0.7 }), beat({ deepKick: 'X...X...X...X...', hat: '..x...x...x...x.' }), build(2)),
    kickoff('Am | E7', 'E5:2 A5:2 B5:2 C6:6 E6:4 | D6:3 B5:3 G#5:2 E6:8', 'lead', CLOCK),
    section(CIRCUIT, POWER, tune('lead', PACKETS), hit('crash', 0)),
    section(CIRCUIT, POWER, tune('lead', PACKETS), harmony('superSaw', PACKETS, { vol: 0.6 }), comp('electricPiano', '...x..x....x..x.', { vol: 0.7 }), build(6)),
    { ...drop(), chorus: true },
    section(CIRCUIT, POWER, tune('marimba', OVERCLOCK), tune('glockenspiel', OVERCLOCK, { vol: 0.35 }), comp('pad', 'x_______________', { vol: 0.6 }), hit('crash', 0), fill(7)),
    drop(harmony('lead', LIGHTS, { vol: 0.6 })),
    // A softer tune over the same clock, before everything turns on again.
    section(STANDBY, comp('pad', 'x_______________', { length: 1 }), comp('electricPiano', 'x_____x_____x___', { vol: 0.8 }), tune('electricPiano', SLEEP, { up: 0, vol: 1.2 }), tune('choir', SLEEP, { vol: 0.5, from: 4 }), arpeggio('glockenspiel', '0..2..4..3..1..2', { at: 72, vol: 0.35 }), bass('synthBass', '..R...R...R...R.'), CLOCK, build(6)),
    section(CIRCUIT, POWER, tune('lead', PACKETS), tune('marimba', PACKETS, { vol: 0.6 }), comp('superSaw', '..x...x...x...x.', { vol: 0.4, length: 0.6 }), hit('crash', 0), build(6)),
    drop(harmony('lead', LIGHTS, { vol: 0.6 }), comp('strings', 'x_______________', { at: 60, vol: 0.6 }), tune('glockenspiel', LIGHTS, { vol: 0.35, up: 12 })),
  ],
});
