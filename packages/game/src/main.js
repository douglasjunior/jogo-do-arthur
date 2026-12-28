// Opens the screen and loads the models behind the curtain of the opening, and only then the game, which builds its things on them.
import { fillPage } from './i18n/i18n.js';
import '../style.css';
import { openScreen } from './draw/screen.js';
import { loadItems } from './draw/models.js';
import { loadWorld } from './world/scenery.js';
import { loadKarts } from './kart/kart.js';
import { $ } from './util.js';

const LOADED = 0.5; // How much of the bar is the download. The rest is the rehearsal.
const progress = (part) => $('loading').style.setProperty('--loaded', part);

async function start() {
  fillPage();
  await openScreen();
  const jobs = [loadItems(), loadKarts(), loadWorld()];
  let done = 0;
  await Promise.all(jobs.map((job) => job.then(() => progress((++done / jobs.length) * LOADED))));
  const { rehearse } = await import('./draw/rehearsal.js');
  await rehearse((part) => progress(LOADED + part * (1 - LOADED)));
  await import('./game.js');
  $('loading').remove();
}
start();
