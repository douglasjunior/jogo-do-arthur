// Devices share a room only when they run the same version of the game.
// Publishing gives each build a new number (rsbuild.config.js). On a computer it is always 1.
export const GAME_VERSION = import.meta.env.GAME_VERSION;
