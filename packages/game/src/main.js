// Opens the screen and loads the world and the last hero behind the curtain of the opening, and only then the game, which builds its
// things on them. The other heroes arrive when they are needed (ui/arrivals.js).
import { fillPage } from './i18n/i18n.js';
import '../style.css';
import { openScreen } from './draw/screen.js';
import { loadItems } from './draw/models.js';
import { loadWorld } from './world/scenery.js';
import { loadHero } from './kart/kart.js';
import { chosenHero } from './ui/chosen.js';
import { $, showLoaded } from './util.js';

const LOADED = 0.5; // How much of the bar is the download. The rest is the rehearsal.
const progress = (part) => showLoaded($('loading'), part);

async function start() {
  fillPage();
  await openScreen();
  const jobs = [loadItems(), loadHero(chosenHero(0)), loadWorld()];
  let done = 0;
  await Promise.all(jobs.map((job) => job.then(() => progress((++done / jobs.length) * LOADED))));
  const { rehearse } = await import('./draw/rehearsal.js');
  await rehearse((part) => progress(LOADED + part * (1 - LOADED)));
  await import('./game.js');
  // The logo of the opening arrives in the same place. A page that returns to its room has no opening, and its curtain is already gone.
  const curtain = $('loading');
  curtain?.animate({ opacity: 0 }, 250).finished.then(() => curtain.remove());
}
start();
