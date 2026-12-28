import { bass, beat, comp, hit, section, tune } from '../band/score.js';

// Every race opens at full speed with the same call, 5 1 2 3 of its key, played by the trumpet together with an instrument of that world.
// It gives six different songs one signature. It also closes the circle each time the song starts again.
export function kickoff(chords, call, lead, drums, { bar = 16 } = {}) {
  const [stabs, run, roll] = bar === 12
    ? ['X..X....X... | X..X....X.x.', 'R.RR.RR.RR.R', 'x..x..xxxXXX']
    : ['X..X..X.....X... | X..X..X.....X.x.', 'R.R.R.R.R.R.R.n.', 'x...x...xxxxXXXX'];
  return section(chords, drums, tune(lead, call), tune('trumpet', call, { vol: 0.75 }), comp('brass', stabs, { at: 55, vol: 0.75, length: 0.7 }), comp('strings', `x${'_'.repeat(bar - 1)}`, { at: 60, vol: 0.6 }),
    bass('bass', run), beat({ snare: roll }, { from: 1 }), hit('crash', 0));
}
