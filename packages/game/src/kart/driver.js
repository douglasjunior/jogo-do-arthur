// Choose the builder for each driver's body and head.
import { blockDriver } from './driver-blocks.js';
import { roundDriver } from './driver-round.js';
import { dinoDriver } from './driver-dino.js';
import { raptorDriver } from './driver-raptor.js';
import { pteroDriver } from './driver-ptero.js';
import { santaDriver } from './driver-santa.js';
import { spinoDriver } from './driver-spino.js';
import { shihTzuDriver } from './driver-shih-tzu.js';
import { judoDriver } from './driver-judo-fighter.js';
import { rockerDriver } from './driver-rocker.js';
import { astronautDriver } from './driver-astronaut.js';

export function buildDriver(p, head, h) {
  const build = h.astronaut ? astronautDriver : h.rocker ? rockerDriver : h.judoFighter ? judoDriver : h.shihtzu ? shihTzuDriver : h.santa ? santaDriver : h.spino ? spinoDriver : h.ptero ? pteroDriver : h.raptor ? raptorDriver : h.dino ? dinoDriver : h.round ? roundDriver : blockDriver;
  build(p, head, h);
}
