import { arpeggio, bass, beat, comp, compose, harmony, hit, section, tune } from './band/score.js';

// The music outside the races. The menu, the podium and the fanfares share one short call: G C D E, which climbs like a kart going up a ramp.

// Choosing a hero: a relaxed groove with electric piano, vibraphone and a trumpet. C major.
const LOUNGE = 'Cmaj9 | Am7 | Dm9 | G7 | Cmaj9 | Em7 A7 | Dm7 G7 | C6';
const CALL = `G5:3 C6:3 D6:2 E6:6 -:2 | D6:3 C6:3 A5:2 G5:6 -:2 | F5:3 A5:3 C6:2 E6:4 D6:4 | B5:6 A5:2 G5:4 -:4
  | G5:3 C6:3 D6:2 G6:6 -:2 | E6:3 D6:3 B5:2 C#6:4 E6:4 | F6:3 E6:3 D6:2 B5:4 D6:4 | C6:10 -:6`;
const WINDOW = 'Fmaj7 | G7 | Em7 | Am7 | Dm7 | G7 | C | C7';
const VIEW = `A5:6 C6:2 E6:4 C6:4 | D6:6 B5:2 G5:8 | G5:6 B5:2 D6:4 B5:4 | C6:10 -:2 A5:4
  | F5:4 A5:4 C6:4 E6:4 | D6:4 B5:4 G5:4 F5:4 | E5:12 G5:4 | Bb5:6 G5:2 E5:8`;
const CHAT = `E6:2 D6:1 C6:1 G5:4 B5:2 D6:2 -:4 | C6:2 E6:2 G6:4 E6:2 C6:2 A5:4 | F6:2 E6:1 D6:1 A5:4 C6:2 E6:2 -:4 | D6:2 F6:2 B5:4 D6:2 B5:2 G5:4
  | E6:2 D6:1 C6:1 G5:4 B5:2 D6:2 -:4 | G6:2 E6:2 D6:4 E6:2 C#6:2 A5:4 | D6:2 F6:2 A6:4 G6:2 F6:2 D6:4 | E6:4 C6:4 G5:4 -:4`;
const GROOVE = [
  bass('bass', 'R__.R.5_8_.5.7n. | R__.R.5_8_..5.n.'), comp('electricPiano', 'x__...x_...x_... | ..x__.x_...x_...', { vol: 0.75 }),
  beat({ kick: 'X.....x.x.......', rim: '....x.......x..o', hat: 'x.xox.xox.xox.xo', shaker: 'o.x.o.x.o.x.o.x.' }, { vol: 0.8 }),
];
const softFill = beat({ snare: '..........o.x.xx' }, { from: 7, vol: 0.6 });
export const menu = compose({
  step: 0.138, swing: 0.2, key: 'C4', volume: 0.215, loopFrom: 1,
  form: [
    section('Cmaj9 | Am7 | Dm9 | G7', comp('electricPiano', 'x_____x_________'), beat({ hat: 'x.xox.xox.xox.xo', shaker: 'o.x.o.x.o.x.o.x.' }, { from: 2, vol: 0.7 }), bass('bass', 'R_______........', { from: 2 })),
    section(LOUNGE, GROOVE, tune('vibraphone', CALL)),
    section(LOUNGE, GROOVE, tune('trumpet', CALL, { vol: 0.7 }), arpeggio('nylonGuitar', '0..2..4.3..2..1.', { vol: 0.6 }), softFill),
    section(WINDOW, GROOVE, tune('flute', VIEW, { vol: 0.9 }), comp('strings', 'x_______________', { at: 60, vol: 0.5 }), softFill),
    section(LOUNGE, GROOVE, tune('electricPiano', CHAT), comp('pad', 'x_______________', { vol: 0.5 })),
    section(WINDOW, GROOVE, tune('saxophone', VIEW, { up: -12, vol: 0.9 }), harmony('vibraphone', VIEW, { vol: 0.6 }), comp('strings', 'x_______________', { at: 60, vol: 0.5 }), softFill),
    section(LOUNGE, GROOVE, tune('trumpet', CALL, { vol: 0.65 }), harmony('saxophone', CALL, { vol: 0.6 }), arpeggio('nylonGuitar', '0..2..4.3..2..1.', { vol: 0.6 }), softFill),
  ],
});

// The comet: a breathless rock sprint while the power lasts. A minor climbing to C major.
export const comet = compose({
  step: 0.125, key: 'A3', volume: 0.288,
  form: [section('F | G | Am | C | F | G | A | A', bass('synthBass', 'R.RRR.RRR.RRR.RR'), bass('powerChord', 'R_R.R_R.R_R.R_R.', { up: 12, vol: 0.8 }), arpeggio('superSaw', '0123212301232123', { at: 69, vol: 0.45, length: 0.6 }),
    tune('lead', 'A5:2 C6:2 F6:4 E6:2 C6:2 A5:4 | B5:2 D6:2 G6:4 F6:2 D6:2 B5:4 | C6:2 E6:2 A6:4 G6:2 E6:2 C6:4 | E6:4 G6:4 C6:4 E6:4 | F6:4 E6:2 C6:2 F6:4 A6:4 | G6:4 F6:2 D6:2 G6:4 B6:4 | A6:8 E6:4 C#6:4 | A6:4 E6:2 C#6:2 A5:4 -:4'),
    beat({ kick: 'X...X...X...X...', snare: '....X.......X.x.', openHat: '..x...x...x...x.', tambourine: 'x.x.x.x.x.x.x.x.' }), hit('crash', 0), hit('crash', 4), beat({ snare: '........xxxxXXXX' }, { from: 7 }))],
});

// The podium of the first three: a street parade.
const PARADE = 'C | F | G7 | C | Am | F | Dm7 G7 | C';
const CHEER = `G5:2 G5:1 G5:1 C6:4 D6:2 E6:2 C6:4 | F6:3 E6:3 D6:2 C6:4 A5:4 | B5:2 B5:1 B5:1 D6:4 F6:2 E6:2 D6:4 | E6:3 D6:3 C6:2 G5:8
  | C6:3 A5:3 C6:2 E6:4 C6:4 | F6:3 E6:3 F6:2 A6:8 | F6:2 E6:2 D6:4 B5:2 D6:2 G6:4 | C6:4 G5:2 C6:2 E6:4 -:4`;
const MARCH = [
  bass('bass', 'R_..5_..R_..5_n.'), comp('plucked', '..x...x...x...x.', { vol: 0.8 }), comp('brass', '..x.x...x.....x.', { at: 57, vol: 0.55, length: 0.6 }),
  beat({ kick: 'X...X...X...X...', snare: '..x...xx..x.x.xx', hat: '..x...x...x...x.', tambourine: 'x.x.x.x.x.x.x.x.' }),
];
export const happy = compose({
  step: 0.112, key: 'C4', volume: 0.236,
  form: [
    section(PARADE, MARCH, tune('trumpet', CHEER), harmony('brass', CHEER, { vol: 0.8 }), hit('crash', 0)),
    section(PARADE, MARCH, tune('flute', CHEER, { up: 12, vol: 0.7 }), tune('clarinet', CHEER), comp('strings', 'x_______________', { vol: 0.6 })),
    section('F | G | Em7 | Am | F | G | C | G7', MARCH, tune('strings', 'A5:8 C6:4 F6:4 | D6:8 B5:4 G5:4 | B5:4 D6:4 G6:4 D6:4 | E6:12 C6:4 | A5:4 C6:4 F6:4 A6:4 | G6:8 F6:4 D6:4 | E6:4 G5:4 C6:4 E6:4 | D6:8 G6:8', { vol: 1.1 }),
      tune('trumpet', '-:12 C6:2 F6:2 | -:12 D6:2 G6:2 | -:12 B5:2 D6:2 | -:8 E6:2 C6:2 A5:4 | -:12 C6:2 F6:2 | -:12 D6:2 G6:2 | -:12 G5:2 C6:2 | -:8 B5:2 D6:2 G6:4', { vol: 0.8 }), hit('crash', 0)),
  ],
});
// After the podium places: an arm around the shoulder, ending on a hopeful chord.
export const sad = compose({
  step: 0.17, key: 'C4', volume: 0.291,
  form: [section('Am7 | Fmaj7 | C | G | Am7 | Fmaj7 | Dm7 | G7sus4 G', arpeggio('nylonGuitar', '0.1.2.3.4.3.2.1.', { vol: 0.9 }), comp('strings', 'x_______________', { vol: 0.6, from: 2 }), bass('bass', 'R_______5_______', { from: 2 }),
    tune('clarinet', 'E5:6 G5:2 A5:8 | C6:6 A5:2 G5:8 | E5:4 G5:4 C6:4 D6:4 | B5:12 -:4 | C6:6 D6:2 E6:8 | C6:4 A5:4 F5:8 | A5:4 C6:4 F5:4 A5:4 | G5:8 B5:8'), beat({ shaker: 'o...x...o...x...', rim: '........x.......' }, { from: 4, vol: 0.7 }))],
});

// After the finish line, while the camera circles the kart: an anthem about making it to the end, whatever the place. D major.
const ARRIVING = `A5:3 D6:3 E6:2 F#6:8 | E6:3 F#6:3 E6:2 C#6:4 A5:4 | B5:3 D6:3 E6:2 F#6:4 A6:4 | G6:3 F#6:3 E6:2 D6:6 -:2
  | A5:3 D6:3 E6:2 F#6:6 A6:2 | B6:6 A6:2 G6:4 F#6:4 | E6:3 F#6:3 G6:2 A6:3 G6:3 E6:2 | D6:10 -:2 D6:2 E6:2`;
const TRIUMPH = 'F#6:4 G6:4 B6:8 | A6:4 G6:2 F#6:2 E6:8 | F#6:3 A6:3 C#6:2 C#6:4 A5:4 | B5:3 D6:3 F#6:2 D6:8 | G6:3 B5:3 D6:2 D6:6 B5:2 | C#6:3 B5:3 A5:2 E6:8 | D6:12 -:4 | -:8 A5:2 B5:2 C#6:2 E6:2';
const THANKS = 'B5:8 D6:8 | A5:8 F#5:8 | G5:4 B5:4 E6:4 D6:4 | C#6:12 A5:4 | B5:8 D6:4 G6:4 | F#6:8 D6:8 | E6:4 G6:4 F#6:4 E6:4 | C#6:8 E6:8';
const HALL = [bass('bass', 'R_R_5_R_R_R_5_n_'), arpeggio('piano', '0.1.2.3.2.1.2.3.', { vol: 0.7 }), comp('strings', 'x_______________', { vol: 0.7, length: 1 })];
export const arrival = compose({
  step: 0.122, key: 'D4', volume: 0.271,
  form: [
    section('D | A/C# | Bm7 | G | D/F# | G | Em7 A7 | D', HALL, tune('trumpet', ARRIVING, { up: -12, vol: 1.1 }), harmony('brass', ARRIVING, { up: -12, vol: 0.7 }), beat({ kick: 'X...x...X...x...', snare: '....x.......x.oo' }), hit('crash', 0), hit('timpani', 0, 0, { key: 'D3' }), beat({ snare: '........xoxxXXXX' }, { from: 7 })),
    section('G | A | F#m7 | Bm | G | A | D | A7', HALL, tune('strings', TRIUMPH, { vol: 1.2, length: 1 }), tune('trumpet', TRIUMPH, { vol: 0.8 }), comp('choir', 'x_______________', { at: 60, vol: 0.7, length: 1 }), beat({ kick: 'X...X...X...X...', snare: '....X.......X..o', openHat: '..x...x...x...x.', tambourine: 'x.x.x.x.x.x.x.x.' }), hit('crash', 0), hit('crash', 4), beat({ snare: '........xxxxXXXX' }, { from: 7 })),
    section('G | D/F# | Em7 | A7sus4 A7 | G | D/F# | Em7 | A7', arpeggio('nylonGuitar', '0.1.2.3.4.3.2.1.', { vol: 0.8 }), comp('pad', 'x_______________', { vol: 0.7, length: 1 }), tune('flute', THANKS), tune('strings', THANKS, { from: 4, vol: 0.7, length: 1 }), bass('bass', 'R_______5_____n_'), beat({ shaker: 'o.x.o.x.o.x.o.x.', kick: 'x.......x.......' }, { from: 4 }), hit('riser', 7, 3), beat({ snare: 'o.o.o.o.x.x.xxXX' }, { from: 7 })),
  ],
});

// Short pieces for a moment of the race. The music stops for the ones that `interrupt`, and comes back right on their last beat.
const jingle = ({ steps, interrupt = true, ...song }) => ({ ...compose({ ...song, form: [song.form] }), length: steps, interrupt });
export const JINGLES = {
  // The logo landed when the game opened: the call, on the chord that pulls into the music of the menu.
  opening: jingle({ step: 0.108, steps: 16, key: 'C4', volume: 0.33, form: section('G7',
    tune('trumpet', 'G5:3 B5:1 D6:2 F6:4 -:2 D6:1 E6:1 F6:2', { length: 0.85 }), comp('electricPiano', 'X..X..X___..x.x.'), bass('bass', 'R..R..R___..R.R.'),
    beat({ kick: 'X.....X.....x.x.', rim: '....x.......x..o', hat: 'x.xox.xox.xox.xo', snare: '..........o.xxxX' }), hit('crash', 0)) }),
  // The call that opens the last lap ends on the chord that pulls into the first beat of the faster, higher music.
  lastLap: jingle({ step: 0.088, steps: 24, key: 'C4', volume: 0.353, form: section('C F | G7sus4 G7',
    tune('trumpet', 'G5:2 C6:2 D6:2 E6:4 C6:2 F6:4 | G6:8 G6:1 A6:1 B6:2 -:4', { length: 0.85 }), harmony('trumpet', 'G5:2 C6:2 D6:2 E6:4 C6:2 F6:4 | G6:8 G6:1 A6:1 B6:2 -:4', { vol: 0.7, length: 0.85 }),
    comp('brass', 'X.x.x.X_..X.X_.. | X_______........', { at: 53, vol: 0.9 }), comp('shortStrings', 'x.x.x.x.x.x.x.x. | xxxxxxxxxxxx....', { at: 57, vol: 0.8 }), bass('bass', 'R_..R_..R_..R_.. | R_R_R_R_RRRR....'),
    beat({ kick: 'X...X...X...X... | X...x...x.x.....', snare: 'x.x.x.xxx.x.x.xx | xxxxxxxxXXXX....', timpani: 'X.......X....... | X.x.x.x.xxxx....' }, { key: 43 }), hit('crash', 0), hit('riser', 1, 0, { vol: 0.8 })) }),
  lap: jingle({ step: 0.09, steps: 10, interrupt: false, key: 'C4', volume: 0.55, form: section('C', tune('trumpet', 'G5:1 C6:1 D6:1 E6:5 -:8', { vol: 0.8 }), tune('glockenspiel', 'G5:1 C6:1 D6:1 E6:5 -:8', { up: 12 }), hit('openHat', 0, 3)) }),
  // Both arrivals end on A7, which leads into the anthem.
  finished: jingle({ step: 0.1, steps: 16, key: 'D4', volume: 0.396, form: section('G A7',
    tune('trumpet', 'B5:2 D6:2 E6:2 G6:4 F#6:2 E6:4'), harmony('trumpet', 'B5:2 D6:2 E6:2 G6:4 F#6:2 E6:4', { vol: 0.7 }), comp('brass', 'X.X.X.X___X_X___', { at: 55, vol: 0.8 }), comp('strings', 'x_______x_______', { at: 59 }), bass('bass', 'R_R_R_R_R_R_R_R_'),
    beat({ snare: 'ooooxxxxxxxxXXXX', timpani: 'X.....x.X.x.xxxx' }, { key: 45 }), hit('crash', 0), hit('riser', 0, 1, { vol: 0.7 })) }),
  sadFinish: jingle({ step: 0.115, steps: 16, key: 'D4', volume: 0.392, form: section('Em7 A7sus4', tune('clarinet', 'G5:3 F#5:3 E5:2 D5:4 E5:4'), harmony('clarinet', 'G5:3 F#5:3 E5:2 D5:4 E5:4', { vol: 0.7 }), comp('strings', 'x_______x_______'), arpeggio('nylonGuitar', '0.1.2.3.0.1.2.3.'), bass('bass', 'R_______R_______'), beat({ snare: '........ooooxxxx' }, { vol: 0.6 })) }),
  trophy: jingle({ step: 0.085, steps: 32, interrupt: false, key: 'C4', volume: 0.353, form: section('C Ab Bb Bb | C', tune('trumpet', 'G5:2 C6:2 Eb6:4 D6:2 F6:6 | G6:14 -:2'), harmony('trumpet', 'G5:2 C6:2 Eb6:4 D6:2 F6:6 | G6:14 -:2', { vol: 0.8 }), comp('brass', 'X.X.X_.. X_X_X_.. | X_____________..', { at: 53 }), comp('strings', 'x___x___x_______ | x_______________', { at: 60 }), bass('bass', 'R_..R_..R_..R_.. | R_______________'),
    arpeggio('glockenspiel', '................ | 0.1.2.3.4.5.6...', { at: 72 }), beat({ timpani: 'X.......X.x.xxxx | X...............', snare: '........xxxxXXXX | X...............' }, { key: 48 }), hit('crash', 1)) }),
};
