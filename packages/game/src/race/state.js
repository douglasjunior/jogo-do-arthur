// Shared race state.
export const race = {
  state: 'menu', // Then 'loading', 'countdown', 'racing', 'paused', 'finished' and 'podium'.
  before: 'racing',
  karts: [],
  locals: [],
  humans: [],
  clock: 0,
  countdown: 0,
  chosen: [0, 1], // The characters chosen by players one and two.
  taken: new Set(), // The characters of the other devices in the room.
  showcases: [], // Karts rotating on the main menu, one per player.
  showcaseTurns: [0, 0], // How far each one has rotated, in radians. At 0 it faces the player, a little to the side.
  trackFlyover: null, // Clock time when the track preview flyover started.
  finishCount: 0,
  greenLightAt: 0, // Clock time when the start lights turned green.
  resultsDelay: 0, // Seconds until the next screen after the finish.
  minimap: null, // Function that updates the dots on the minimap.
  cup: null, // Grid and scores going into the current race.
  standings: null, // Karts in finishing order for the results and podium.
  pending: null, // An online start committed while the track and heroes load.
  online: null, // The online race in progress, from net/online-race.js.
  inRoom: false,
  hasUpdate: false,
  powers: null,
  effects: null,
};
