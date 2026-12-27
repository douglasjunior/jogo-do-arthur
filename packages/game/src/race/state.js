// Shared race state.
export const race = {
  state: 'menu',
  before: 'racing',
  karts: [],
  locals: [],
  humans: [],
  clock: 0,
  countdown: 0,
  chosen: [0, 1], // The characters chosen by players one and two.
  hostChoosesTrack: false, // Whether this device is a guest whose host is choosing the track.
  taken: new Set(), // The characters of the other devices in the room.
  showcases: [], // Karts rotating on the main menu, one per player.
  trackFlyover: null, // Clock time when the track preview flyover started.
  finishCount: 0,
  greenLightAt: 0, // Clock time when the start lights turned green.
  resultsDelay: 0, // Seconds until the next screen after the finish.
  minimap: null, // Function that updates the dots on the minimap.
  standings: null, // Karts in finishing order for the results and podium.
  online: null, // The online race in progress, from net/online-race.js.
  inRoom: false,
  hasUpdate: false,
  powers: null,
  effects: null,
};
