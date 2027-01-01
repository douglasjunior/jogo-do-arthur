import { arpeggio, bass, beat, compose, harmony, hit, section, tune } from '../band/score.js';
import { kickoff } from './kickoff.js';

// Mushroom Town (Cidade dos Cogumelos): joyful 1970s blues-based hard rock in A major.
// Two tube-amped rhythm guitars drive open chords and palm-muted eighths over picked rock bass, round drums and a mid-neck blues lead.
const RIFF_BARS = 'A A A D E E D D | A';
const RIFF_CHORDS = 'R_....R_R_..R_.. | R_..............';
const RIFF_MUTES = '....R........... | ..R.R.R.R.R.R.R.';
const RIFF_MUTES_L = '....R........... | ................';
const RIFF_LICK = '-:16 | -:4 C#4^1:2 E4:2 F#4:2 E4:2 D4:2 B3:2';
const RIFF_LICK_HI = '-:16 | -:4 C#5^1:2 E5:2 F#5:2 E5:2 D5:2 B4:2';

const VERSE_CHORDS = `${RIFF_BARS} | ${RIFF_BARS} | ${RIFF_BARS} | D | E`;
const VERSE_RHYTHM = `${RIFF_CHORDS} | ${RIFF_CHORDS} | ${RIFF_CHORDS} | R___..R_R___.... | R_..R_..R_..R_..`;
const VERSE_MUTES_R = `${RIFF_MUTES} | ${RIFF_MUTES} | ${RIFF_MUTES} | R.R.R.R.R.R.R.R. | R.R.R.R.R.R.R.R.`;
const VERSE_MUTES_L = `${RIFF_MUTES_L} | ${RIFF_MUTES_L} | ${RIFF_MUTES_L} | ..R.R...R...R.R. | ..R...R...R...R.`;
const VERSE_LICK = `${RIFF_LICK} | ${RIFF_LICK} | ${RIFF_LICK} | -:16 | -:16`;

// Call-and-response verse in the fat middle of the neck: lead sings in bar 1 while the guitars rip the bar-2 riff hook.
const VERSE_TUNE = `A4:2 C#5^1:2 E5:4 D5:2 B4:2 A4:4 | -:16
  | A4:2 C#5^1:2 E5^2:4 D5:2 B4:2 C#5:4 | -:16
  | E5^2:4 D5:2 C#5:2 A4:4 C#5^1:4 | -:16
  | F#4:4 A4:2 B4:2 D5^2:4 A4:4 | G#4:4 B4:2 C#5:2 B4:4 -:4`;

const VERSE_TUNE_B = `E4:2 A4:2 C#5^1:4 B4:2 A4:2 E4:4 | -:16
  | A4:2 C#5^1:2 E5^2:4 D5:2 B4:2 A4:4 | -:16
  | E5^2:4 D5:2 C#5:2 A4:4 C#5^1:4 | -:16
  | F#4:4 A4:2 B4:2 D5^2:6 A4:2 | B4:4 E5^2:6 B4:2 -:4`;

const CHORUS_CHORDS = 'D | A | E | A | D | A | B | E';
const CHORUS_OPEN = 'R_______R_______ | R_______R_______ | R_______R_______ | R___R___R_______ | R_______R_______ | R_______R_______ | R___R___R___R___ | R_______R___R___';
const CHORUS_ACCENT = 'R_......R_...... | R_......R_...... | R_......R_...... | R_..R_..R_...... | R_......R_...... | R_......R_...... | R_..R_..R_..R_.. | R___....R_..R_..';
// Bold, shout-along chorus hook kept in the warm mid-neck register (F#4 to E5) so it always reads as electric guitar.
const SHOUT = `F#4:4 A4:4 D5^2:6 A4:2 | C#5^1:4 B4:4 A4:4 -:4
  | G#4:4 B4:4 E5^2:6 B4:2 | C#5^1:4 B4:4 A4:4 -:4
  | F#4:4 A4:4 D5^2:6 A4:2 | C#5^1:4 B4:4 E5:4 C#5:4
  | D#5^1:6 B4:2 F#4:4 B4:4 | E5^2:8 B4:4 -:4`;
const CHORUS_FILLS = `-:16 | -:12 A4:2 C#5^1:2 | -:16 | -:12 C#5^1:2 E5:2
  | -:16 | -:16 | -:16 | -:12 B4:2 E5^2:2`;

const BRIDGE_CHORDS = 'C | G | D | A | C | G | B | E';
const BRIDGE_LEFT = `C4:2 E4:2 G4:4 E4:2 G4:2 A4:4 | -:16
  | D4:2 F#4:2 A4:4 F#4:2 A4:2 B4:4 | -:16
  | C4:2 E4:2 G4:4 -:8 | G4:2 B4:2 D5:4 -:8
  | F#4:2 B4:2 D#5^1:4 B4:2 D#5:2 F#5:4 | E5^2:6 B4:2 E5:4 -:4`;
const BRIDGE_RIGHT = `-:16 | B4^2:4 G4:2 D4:2 G4:2 B4^1:2 D5:4
  | -:16 | C#5^1:4 A4:2 E4:2 A4:2 C#5^1:2 E5:4
  | -:8 A4^2:2 G4:2 E4:4 | -:8 E5^2:2 D5:2 B4:4
  | -:16 | -:16`;

const SOLO_CHORDS = 'A | A | D | D | A | A | E | D | A | D | B | E';
const SOLO_OPEN = 'R___....R___.... | R_..R_..R___.... | R___....R___.... | R_..R_..R___.... | R___....R___.... | R_..R_..R___.... | R___....R___.... | R___....R___.... | R_..R_..R_..R_.. | R_..R_..R_..R_.. | R_..R_..R_..R_.. | R___....R_..R_..';
// Twelve-bar blues-rock solo built in the fat middle of the neck (A3 to bent F#5/E5): bends, slides, repeated licks and climax climb.
const SOLO_MELODY = `A4^2:6 E4:2 C#4^1:4 A3:4 | A3:2 C#4^1:2 E4:2 G4:2 A4^2:4 -:4
  | F#4^2:2 D4:2 B3:2 A3:2 F#4^2:2 D4:2 B3:2 A3:2 | F#4^2:2 D4:2 B3:2 A3:2 D4^2:6 A3:2
  | A3:1 C#4:1 E4:1 F#4:1 E4:2 C#4^1:2 A3:2 E4:2 A4^2:4 | G4^-2:2 E4:2 D4^-2:2 C#4:2 A3:4 E4:4
  | B4^2:3 G#4:1 E4:2 B3:2 E4:2 G#4:2 B4^2:4 | A4^2:3 F#4:1 D4:2 A3:2 D4:2 F#4:2 A4^2:4
  | A4:2 B4:2 C#5^1:2 E5:2 C#5:2 B4:2 A4:2 C#5:2 | D5^2:2 B4:2 A4:2 D5:2 C#5:2 D5:2 E5^2:4
  | D#5^2:2 B4:2 D#5^2:2 B4:2 D#5^2:4 B4:2 F#5^2:2 | E5^2:10 B4:2 E5:4`;

const ROCK_BEAT = [
  beat({ kick: 'X.......X....... | X.......X.....x.', hat: 'X.x.X.x.X.x.X.x.' }, { vol: 1.05 }),
  beat({ rockSnare: '....X.......X...' }, { vol: 1.0 }),
];
const CHORUS_BEAT = [
  beat({ kick: 'X.......X.....x. | X.......X.......', openHat: 'X...X...X...X...', hat: '..x...x...x...x.' }, { vol: 1.05 }),
  beat({ rockSnare: '....X.......X...' }, { vol: 1.04 }),
];
const STRAIGHT_BASS = bass('rockBass', 'R.R.R.R.R.R.R.R. | R.R.R.R.R.R.R.n.', { vol: 1.1 });
const DRIVE_BASS = bass('rockBass', 'R.R.8.R.R.R.8.R. | R.R.8.R.R.R.8.n.', { vol: 1.12 });

const stereoRhythm = (rhythm, vol = 0.92, extra = {}) => [
  bass('crunchLeft', rhythm, { up: 12, vol, ...extra }),
  bass('crunchRight', rhythm, { up: 12, vol, late: 0.05, ...extra }),
];
const fill = (bar) => [
  beat({ rockSnare: '..........x.X.XX' }, { from: bar, vol: 1.02 }),
  hit('tom', bar, 8, { key: 'D3', vol: 0.92 }),
  hit('tom', bar, 11, { key: 'A2', vol: 0.95 }),
  hit('tom', bar, 14, { key: 'E2', vol: 0.98 }),
];
const bigFill = (bar) => [
  beat({ rockSnare: '........x.x.x.XX' }, { from: bar, vol: 1.06 }),
  hit('tom', bar, 9, { key: 'E3', vol: 0.92 }),
  hit('tom', bar, 11, { key: 'B2', vol: 0.95 }),
  hit('tom', bar, 13, { key: 'G2', vol: 0.98 }),
  hit('tom', bar, 15, { key: 'E2', vol: 1.0 }),
];

const riffBlock = (drums, ...more) => section(`${RIFF_BARS} | ${RIFF_BARS}`,
  drums, STRAIGHT_BASS,
  stereoRhythm(RIFF_CHORDS, 0.98),
  bass('palmLeft', RIFF_MUTES_L, { up: 12, vol: 0.92 }),
  // Right guitar keeps quiet palm-muted eighths rolling beneath the bar-2 lick so the kart never stalls.
  bass('palmRight', RIFF_MUTES, { up: 12, vol: 0.68, late: 0.04 }),
  tune('riffGuitar', `${RIFF_LICK} | ${RIFF_LICK}`, { vol: 1.05 }),
  tune('bluesLead', `${RIFF_LICK} | ${RIFF_LICK}`, { vol: 0.78, late: 0.04 }),
  more,
);

const verse = (...more) => section(VERSE_CHORDS,
  ROCK_BEAT, STRAIGHT_BASS,
  stereoRhythm(VERSE_RHYTHM, 0.9),
  bass('palmLeft', VERSE_MUTES_L, { up: 12, vol: 0.88 }),
  bass('palmRight', VERSE_MUTES_R, { up: 12, vol: 0.66, late: 0.04 }),
  tune('riffGuitar', VERSE_LICK, { vol: 1.0 }),
  tune('bluesLead', VERSE_LICK, { vol: 0.7, late: 0.04 }),
  more,
);

// Chorus never drops between chord hits: left guitar chugs steady eighths while right guitar rings wide open chords.
const chorus = (bassPart, ...more) => section(CHORUS_CHORDS,
  CHORUS_BEAT, bassPart,
  bass('palmLeft', 'R.R.R.R.R.R.R.R.', { up: 12, vol: 0.82 }),
  bass('crunchLeft', CHORUS_ACCENT, { up: 12, vol: 0.88 }),
  bass('crunchRight', CHORUS_OPEN, { up: 12, vol: 0.94, late: 0.05 }),
  tune('bluesLead', SHOUT, { vol: 1.12 }),
  harmony('riffGuitar', SHOUT, { vol: 0.72 }),
  hit('crash', 0), hit('crash', 4),
  bigFill(7),
  more,
);

export default compose({
  step: 0.106, key: 'A4', volume: 0.18, loopFrom: 1,
  finalLap: [
    beat({ tambourine: 'x.x.x.x.x.x.x.x.', clap: '....X.......X...' }, { vol: 0.65 }),
    arpeggio('bluesLead', '2..3..2.....3.4. | 2..3..2...4.3...', { at: 64, vol: 0.32, length: 0.52 }),
  ],
  form: [
    // 0. Calmer track-selection opening: one guitar alone on the riff, drums and second guitar entering on bar 2.
    section(`${RIFF_BARS} | ${RIFF_BARS}`,
      bass('crunchLeft', RIFF_CHORDS, { up: 12, vol: 0.94 }),
      bass('palmLeft', RIFF_MUTES_L, { up: 12, vol: 0.88 }),
      tune('riffGuitar', `${RIFF_LICK} | ${RIFF_LICK}`, { vol: 0.98 }),
      bass('crunchRight', RIFF_CHORDS, { up: 12, vol: 0.88, from: 2, late: 0.05 }),
      bass('palmRight', RIFF_MUTES, { up: 12, vol: 0.64, from: 2, late: 0.05 }),
      bass('rockBass', 'R.R.R.R.R.R.R.R.', { from: 2, vol: 1.05 }),
      beat({ kick: 'X.......X.......', hat: 'X.x.X.x.X.x.X.x.' }, { from: 2, vol: 1.0 }),
      beat({ rockSnare: '....X.......X...' }, { from: 2, vol: 0.96 }),
      fill(3),
    ),
    // 1. Shared game kickoff in A major, straight into the riff.
    kickoff('A | E7', 'E4:2 A4:2 B4:2 C#5:6 E5:4 | D5:3 B4:3 G#4:2 E5:8', 'bluesLead', ROCK_BEAT),
    // 2. Main riff announcement: both tube-amped guitars slam together.
    riffBlock(ROCK_BEAT,
      hit('crash', 0),
      tune('bluesLead', '-:16 | -:16 | -:16 | -:4 C#5^1:2 E5:2 F#5:2 E5:2 D5:2 B4:2', { vol: 0.72 }),
      fill(3),
    ),
    // 3. Verse 1: clean call-and-response between mid-neck blues lead and the twin-guitar riff hook.
    verse(
      tune('bluesLead', VERSE_TUNE, { vol: 1.02 }),
      hit('crash', 0),
      fill(7),
    ),
    // 4. Verse 2: tighter palm-muted pulse on both sides and twin-guitar climb into the chorus.
    verse(
      tune('bluesLead', VERSE_TUNE, { vol: 1.04 }),
      harmony('riffGuitar', VERSE_TUNE, { vol: 0.72, from: 6 }),
      bass('palmLeft', '..R...R...R...R.', { up: 12, vol: 0.56 }),
      hit('crash', 0),
      bigFill(7),
    ),
    // 5. Chorus 1 (Last Lap entry): chugging drive, wide ringing open chords, mid-neck shout hook and harmony.
    { ...chorus(STRAIGHT_BASS), chorus: true },
    // 6. Post-chorus riff drive: full open-hat energy and octave-doubled blues hook into the bridge.
    riffBlock(CHORUS_BEAT,
      hit('crash', 0),
      tune('bluesLead', `${RIFF_LICK_HI} | ${RIFF_LICK_HI}`, { vol: 0.66 }),
      fill(3),
    ),
    // 7. Bridge: guitars trade phrases left and right over drums, picked bass and driving palm-muted eighths.
    section(BRIDGE_CHORDS,
      ROCK_BEAT, STRAIGHT_BASS,
      beat({ openHat: 'X...X...X...X...' }, { from: 6, vol: 0.85 }),
      bass('palmLeft', 'R.R.R.R.R.R.R.R.', { up: 12, vol: 0.66, to: 6 }),
      bass('palmRight', 'R.R.R.R.R.R.R.R.', { up: 12, vol: 0.7, to: 6, late: 0.05 }),
      stereoRhythm('R_..R_..R_..R_..', 0.94, { from: 6 }),
      tune('riffGuitar', BRIDGE_LEFT, { vol: 1.1 }),
      tune('bluesLead', BRIDGE_RIGHT, { vol: 1.12 }),
      harmony('bluesLead', BRIDGE_LEFT, { vol: 0.8, from: 6 }),
      hit('crash', 0), hit('crash', 6),
      bigFill(7),
    ),
    // 8. Twelve-bar blues-rock guitar solo: bends, slides, repeated licks and climb to the top.
    section(SOLO_CHORDS,
      beat({ kick: 'X.......X.....x. | X.......X.......', hat: 'X.x.X.x.X.x.X.x.' }, { vol: 1.05 }),
      beat({ rockSnare: '....X.......X...' }, { vol: 1.04 }),
      beat({ openHat: 'X...X...X...X...' }, { from: 4, vol: 0.88 }),
      STRAIGHT_BASS,
      bass('palmLeft', 'R.R.R.R.R.R.R.R.', { up: 12, vol: 0.74, to: 8 }),
      bass('crunchRight', SOLO_OPEN, { up: 12, vol: 0.88, late: 0.05 }),
      bass('crunchLeft', SOLO_OPEN, { up: 12, vol: 0.86, from: 8 }),
      tune('bluesLead', SOLO_MELODY, { vol: 1.2 }),
      harmony('riffGuitar', SOLO_MELODY, { vol: 0.74, from: 10 }),
      hit('crash', 0), hit('crash', 4), hit('crash', 8), hit('crash', 10),
      bigFill(11),
    ),
    // 9. Verse 3: roaring palm-muted eighth-note sprint for 4 bars, then full open chords slam in for the final chorus.
    section(VERSE_CHORDS,
      ROCK_BEAT, STRAIGHT_BASS,
      bass('palmLeft', 'R.R.R.R.R.R.R.R.', { up: 12, vol: 0.84, to: 4 }),
      bass('palmRight', 'R.R.R.R.R.R.R.R.', { up: 12, vol: 0.84, to: 4, late: 0.05 }),
      stereoRhythm(VERSE_RHYTHM, 0.72, { to: 4 }),
      stereoRhythm(VERSE_RHYTHM, 0.94, { from: 4 }),
      bass('palmRight', VERSE_MUTES_R, { up: 12, vol: 0.7, from: 4, late: 0.04 }),
      tune('riffGuitar', VERSE_LICK, { vol: 1.0 }),
      tune('bluesLead', VERSE_TUNE_B, { vol: 1.05 }),
      beat({ clap: '....X.......X...' }, { from: 4, vol: 0.52 }),
      hit('crash', 0), hit('crash', 4),
      bigFill(7),
    ),
    // 10. Final Chorus: bigger with octave-jumping bass, arena claps, extra crashes and mid-neck fills.
    chorus(DRIVE_BASS,
      beat({ clap: '....X.......X...' }, { vol: 0.64 }),
      tune('bluesLead', CHORUS_FILLS, { vol: 0.9 }),
      hit('crash', 2), hit('crash', 6),
    ),
    // 11. Blistering outro riff tag locking cleanly back into the kickoff.
    riffBlock(CHORUS_BEAT,
      beat({ clap: '....X.......X...' }, { vol: 0.58 }),
      tune('bluesLead', `${RIFF_LICK_HI} | -:16 | -:4 C#5^1:2 E5:2 F#5:2 E5:2 A4^2:4`, { vol: 0.84 }),
      hit('crash', 0), hit('crash', 2),
      bigFill(3),
    ),
  ],
});
