// How loud something on the track sounds to the players on this device.
import { signedTrackDistance } from '../world/track.js';

// Meters from the closest player. Infinity when there is nobody to hear it.
export const distanceToPlayers = (players, { s, d }) => Math.min(...players.map((k) => Math.hypot(signedTrackDistance(s, k.s), d - k.d)));
// From 1 beside the player down to 0 at the edge of the range.
export const loudness = (distance, range) => (distance < range ? (1 - distance / range) ** 1.7 : 0);
