import { onLanguageChange, t } from './i18n/i18n.js';
import * as C from './controls.js';
import * as S from './sound/sound.js';
import { $, LAPS, changeLaps, moveFocus, PLAYERS, setPlayers } from './util.js';
import { createFramePacer, frameRate } from './draw/frame-rate.js';
import { app, screen } from './draw/screen.js';
import { lookAtWorld } from './world/scenery.js';
import { current } from './world/track.js';
import { TRACKS } from './world/tracks.js';
import { distanceToPlayers } from './sound/distance.js';
import { countFrame } from './ui/fps.js';
import { groundUnder } from './sound/ground.js';
import { release } from './world/particles.js';
import { createPowers } from './powers/powers.js';
import { hasOrbit } from './powers/types.js';
import { createEffects } from './powers/effects/effects.js';
import { race } from './race/state.js';
import { giveTurbo } from './race/steering.js';
import { driftOf } from './race/drift.js';
import { SPIN, burnoutOf } from './race/burnout.js';
import { updateRumble } from './rumble.js';
import { prepareRace, startWhenReady, pause, isPaused, step, advanceResults } from './race/race.js';
import { resizeViewports, draw } from './race/camera.js';
import { goToMenu, changeHero, showPlayersButton, showShowcase, allReady, markReady, updateReadyPlayers, updateShowcases } from './ui/menu.js';
import { initHelp, openHelp, closeHelp, helpOpen, isUsingController, updateHelp, useController } from './ui/help.js';
import { resultsOpen, canCloseResults, tableOpen, askToLeaveCup, askingToLeave, dismissCupExit } from './ui/results.js';
import { onUserGesture, keepScreenAwake } from './ui/keep-awake.js';
import { initFullscreen, showHint } from './ui/fullscreen.js';
import { initTouchToggle, showTouch } from './ui/touch.js';
import { initTopBar } from './ui/top-bar.js';
import { cycleLanguage, initLanguagePicker } from './ui/language.js';
import { closeOptions, initOptions, optionsMain, optionsOpen, showOptions } from './ui/options.js';
import { clearSelection, selectButton, walkButtons } from './ui/navigation.js';
import { initDuo, openDuo, closeDuo, duoOpen, moveDevice, updateDuo, rememberDuo, pollDuo } from './ui/duo.js';
import { canLeaveLoading, drawArrivals, raceLoading } from './ui/arrivals.js';
import { initTrackPicker, openTracks, closeTracks, tracksOpen, selectedTrack, changeTrack, changeMode, undoStop, selectedCup, confirmTrack, updateTrackSelection } from './ui/tracks.js';
import { advanceRoomCup, cancelOnlineRace, checkRoomReady, closeOnline, confirmOnline, initOnline, leaveRoom, moveCodeSlot, onlineMain, onlineOpen, returnFromPodium, roomGuest, shareRoomScreen, startOnlineRace, updateOnline, updateOnlineInput } from './ui/online.js';
import { dismissEntry, entryMain, entryOpen, initEntry, openFirstEntry } from './ui/entry.js';
import { initOpening, openingCovers, openingPhase, pressOpening, updateOpening } from './ui/opening.js';
import { podiumTheme, canLeavePodium } from './ui/podium.js';
import { initAnalytics } from './analytics.js';

const powerButton = document.querySelector('[data-action="power"]');
race.effects = createEffects(() => race.karts, () => race.powers,
  (p, color, n, force, life) => release(p, color, n, force, life, true), powerButton, $('b-reverse-launch'));
race.powers = createPowers(() => race.karts, () => race.state === 'racing' || race.state === 'finished',
  giveTurbo, race.effects.show);

// Chooses the music and playback speed for the current state.
function currentMusic() {
  if (race.state === 'menu') return [tracksOpen() ? `preview-${selectedTrack()}` : 'menu'];
  if (race.state === 'podium') return [podiumTheme()];
  if (race.state !== 'racing' && race.state !== 'finished') return [''];
  // The race music stays while someone on this device is still racing.
  const racing = race.state === 'racing' ? race.locals.filter((k) => !k.finished) : [];
  if (!racing.length) return ['arrival'];
  if (racing.some((k) => k.comet > 0)) return ['comet', 1.35];
  return [TRACKS[current].id, racing.some((k) => k.lap === LAPS) ? 1.18 : 1];
}
// Pause the race if a player's controller disconnects.
let controllerDisconnected = false; // The solo player's controller.
C.events.disconnected = () => { pause(true); controllerDisconnected = isPaused(); };
function checkControllers() {
  const j = C.playerWithoutController(), k = race.locals[j];
  if (!isPaused() || C.solo.controller !== null) controllerDisconnected = false;
  $('pause-warning').hidden = j < 0 && !controllerDisconnected;
  if (controllerDisconnected) $('pause-warning').textContent = t('pause.controllerLost');
  if (j < 0) return;
  $('pause-warning').textContent = t('pause.playerControllerLost', { player: j + 1 });
  if (k && !k.finished) pause(true);
}
// When a controller is missing, the main menu lets players reconnect or switch to solo.
function runRace(selection = race.cup) {
  if (race.inRoom) return startOnlineRace();
  if (C.playerWithoutController() < 0) return prepareRace(selection);
  goToMenu();
}
// In duo, each player confirms on their own device.
// In a room, the track selection opens by itself on the host's device once everyone has confirmed.
function confirmHero(device) {
  const j = C.duo.owners ? C.duo.owners.indexOf(device) : 0;
  if (j >= 0) markReady(j);
}
// The track selection waits for the heroes to celebrate, and for any window opened meanwhile.
function openTracksWhenReady() {
  if (race.state === 'menu' && !race.inRoom && allReady() && !(tracksOpen() || helpOpen() || entryOpen() || duoOpen() || onlineOpen() || optionsOpen())) openTracks();
}
// In solo, the device that confirms the track is the one used for the race.
function raceOnTrack(device) {
  if (roomGuest()) return; // Only the host decides.
  if (race.inRoom && !checkRoomReady()) return;
  if (!confirmTrack()) return;
  if (!C.duo.owners) C.solo.controller = Number.isInteger(device) ? device : null;
  runRace(selectedCup());
}
// A guest that leaves an online race also leaves the room, and a bot takes over. The host ends the race for everyone.
function leaveRace() {
  if (race.online?.frozen) leaveRoom();
  else if (race.online?.isHost) cancelOnlineRace();
  else if (race.inRoom) leaveRoom();
  else goToMenu();
}
function returnFromTracks() {
  if (undoStop()) return;
  closeTracks();
  showShowcase();
}
// Nothing in the race is heard or felt while it is frozen or behind the loading screen.
const isSilent = () => !!race.online && (race.online.frozen || race.online.waiting);
// Powers in use keep sounding, and rivals are heard when they come close: their engines, idling at the start, their tires, and their powers.
function updateNearbySounds() {
  const karts = !isSilent() && ['countdown', 'racing', 'finished'].includes(race.state) ? race.karts : [], rivals = karts.filter((k) => !k.local);
  const distance = (x) => distanceToPlayers(race.locals, x), closest = (items) => (karts.length ? Math.min(...items.map(distance)) : Infinity);
  // Players hear their own giant and rocket in their engine, and their own comet in the music.
  S.updateNearbySounds({
    boomerang: closest(race.powers.boomerangs), missile: closest(race.powers.missiles),
    boomerang3: closest(karts.filter((k) => k.orbit === 'boomerang' && hasOrbit(k))),
    missile3: closest(karts.filter((k) => k.orbit === 'missile' && hasOrbit(k))),
    shield: closest(karts.filter((k) => k.shield > 0)), comet: closest(rivals.filter((k) => k.comet > 0)),
  }, karts.map((k) => ({
    // The accelerator of a kart from another device is not known, so a moving one counts as accelerating.
    id: k.id, local: k.local, ground: { ...groundUnder(k), skid: Math.max(driftOf(k), burnoutOf(k)) }, speed: k.v, tireSpeed: Math.max(Math.abs(k.v), SPIN * burnoutOf(k)), throttle: k.driver === 'remote' ? k.v > 1 || k.burnout : k.accelerating, giant: k.giant > 0, rocket: k.rocket > 0, distance: distance(k),
  })));
}
let waited = 0, renderElapsed = 0, lastDrawAt = 0;
const pace30 = createFramePacer();
const MIN_FRAME = 0.01; // Seconds.
const PAUSED_RENDER_INTERVAL = 250; // Milliseconds.
const MAX_FRAME = 0.05, MAX_ONLINE_FRAME = 0.25; // Seconds. Online, a slow device keeps up with the others.

function renderFrame(dt, now) {
  const hidden = openingPhase() === 'arriving' || race.state === 'loading';
  if (race.online?.frozen || hidden || (race.state === 'paused' && now - lastDrawAt <= PAUSED_RENDER_INTERVAL)) return;
  draw(dt);
  lastDrawAt = now;
  countFrame(now);
}

// The engine calls this on every display refresh, even when the game skips a picture.
function update(elapsed) {
  app.maxDeltaTime = race.online ? MAX_ONLINE_FRAME : MAX_FRAME;
  const now = performance.now();
  waited += elapsed;
  let drawElapsed = waited;
  if (frameRate === 30) {
    renderElapsed += elapsed;
    drawElapsed = pace30(elapsed) ? renderElapsed : 0;
    if (drawElapsed) renderElapsed = 0;
  } else renderElapsed = 0;
  if (waited < MIN_FRAME) {
    if (frameRate === 30 && drawElapsed) renderFrame(drawElapsed, now);
    return;
  }
  const dt = waited;
  waited = 0;
  updateGame(dt, now, drawElapsed);
}

function updateGame(dt, frameTime, drawElapsed) {
  if (!openingCovers()) {
    updateControllerFocus();
    C.pollControllers(race.state === 'menu');
  }
  else pressOpening([...C.heldButtons()].some((button) => button !== 'axis'));
  updateHelp();
  updateDuo();
  checkControllers();
  pollDuo(race.state === 'menu' && !race.inRoom);
  updateReadyPlayers();
  if (race.state === 'menu') updateShowcases(dt);
  openTracksWhenReady();
  if (tracksOpen()) updateTrackSelection();
  updateOnline(frameTime);
  if (race.state === 'menu') drawArrivals();
  startWhenReady();
  if (pausePanelOpen()) labelPause();
  updateControllerFocus();
  const roomHost = race.inRoom && !roomGuest();
  const frozen = race.online?.frozen;
  // The engine only has fixed steps for its own physics, so the karts take theirs here. They keep the speed the same at any frame rate.
  if (!frozen && race.state !== 'paused') for (let r = dt; r > 0; r -= 1 / 60) {
    if (race.online) race.online.lag = Math.max(0, r - 1 / 60);
    step(Math.min(r, 1 / 60), roomHost);
    C.endFrame();
  }
  race.online?.share(dt);
  if (race.inRoom) shareRoomScreen(frameTime);
  if (drawElapsed) renderFrame(drawElapsed, frameTime);
  updateOpening(dt, true, !$('tilt').hidden || !$('no-sensor').hidden);
  // During the countdown the player can hear and rev the engine while stationary.
  const available = race.state === 'countdown' && !isSilent();
  S.updateEngineSounds(race.locals.map((k) => ({
    speed: k.v, throttle: available && k.driver === 'local' ? C.input(k.slot).throttle : k.accelerating, available, rocket: k.rocket > 0, giant: k.giant > 0,
    active: !frozen && (available || race.state === 'racing'), high: PLAYERS === 1 ? 1 : 0.7,
  })));
  updateNearbySounds();
  if (!isSilent() && ['countdown', 'racing', 'finished'].includes(race.state)) updateRumble(race.locals.filter((k) => !k.finished));
  S.updateAudio();
  keepScreenAwake(!['menu', 'paused', 'podium'].includes(race.state), C.lastInput.at);
  if (openingPhase() === 'leaving') S.playMusic('menu', 1, true);
  else if (openingPhase() === 'over') S.playMusic(...currentMusic());
}

// ---------- Buttons ----------
const soundButtons = [$('b-sound'), ...document.querySelectorAll('[data-sound]')];
function labelSound() {
  for (const button of soundButtons) {
    button.setAttribute('aria-pressed', S.on);
    if (button.hasAttribute('data-sound')) button.textContent = t(S.on ? 'options.soundOn' : 'options.soundOff');
  }
}
let soundChange = 0;
for (const button of soundButtons) button.onclick = async () => {
  const change = ++soundChange;
  S.toggleSound();
  labelSound();
  if (S.on && !await S.tryStartSound() && change === soundChange) showHint('options.soundHint');
};
labelSound();
onLanguageChange(labelSound);
initLanguagePicker();
const showLaps = () => { $('b-laps').textContent = t('top.laps', { count: LAPS }); };
$('b-laps').onclick = () => { if (!roomGuest()) { changeLaps(); showLaps(); } };
showLaps();
onLanguageChange(checkControllers);
$('b-pause').onclick = () => pause();
$('b-resume').onclick = () => pause();
$('b-play').onclick = () => confirmHero();
$('b-retry-race').onclick = () => runRace();
$('b-track-confirm').onclick = raceOnTrack;
$('b-track-back').onclick = returnFromTracks;
initTrackPicker(raceOnTrack);
$('b-cup-back').onclick = askToLeaveCup;
$('b-cup-continue').onclick = $('b-cup-stay').onclick = dismissCupExit;
$('b-cup-end').onclick = leaveRace;
$('b-podium').onclick = () => {
  if (roomGuest() || !canCloseResults() || askingToLeave()) return;
  if (race.online && race.cup) advanceRoomCup();
  else advanceResults();
};
$('b-menu').onclick = () => race.cup ? askToLeaveCup() : leaveRace();
$('b-loading-back').onclick = () => {
  if (!canLeaveLoading() || askingToLeave()) return;
  if (race.cup?.index > 0) return askToLeaveCup();
  goToMenu();
  if (race.state === 'menu') openTracks();
};
$('b-leave-room').onclick = () => leaveRoom();
$('b-menu2').onclick = returnFromPodium;
$('b-podium-leave').onclick = () => { if (roomGuest()) leaveRoom(); };
['', '2'].forEach((finished, j) => {
  $(`prev${finished}`).onclick = () => changeHero(-1, j);
  $(`next${finished}`).onclick = () => changeHero(1, j);
  $(`ready${finished}`).onclick = () => {
    if (C.needsController(j)) openDuo(); // The duo setup lets players connect a controller or switch to solo.
    else markReady(j);
  };
});
const pausePanelOpen = () => !$('pause').hidden;
function labelPause() {
  $('pause').classList.toggle('online-pause', !!race.online);
  const key = race.online?.isHost === false ? 'common.leaveRoom' : race.cup ? (race.online ? 'cups.endAll' : 'cups.end') : 'pause.endRace';
  const label = t(key);
  if ($('b-menu').textContent !== label) $('b-menu').textContent = label;
}
onLanguageChange(() => { if (pausePanelOpen()) labelPause(); });

const isOnPodium = () => race.state === 'podium' && canLeavePodium();
const canAdvancePodium = () => isOnPodium() && !roomGuest();

function toggleHelp(fromController = false, fromOptions = false) {
  if (race.online?.frozen) return;
  if (helpOpen()) return closeHelp();
  if (!fromController && !fromOptions && (entryOpen() || duoOpen() || onlineOpen())) return;
  pause(true);
  if (fromController) useController();
  openHelp();
}
$('b-help').onclick = () => toggleHelp();
$('b-help-ok').onclick = closeHelp;
$('b-pause-help').onclick = () => toggleHelp();
C.events.help = () => toggleHelp(true);

function optionsRoomAction() {
  if (race.state !== 'menu' || tracksOpen() || entryOpen() || duoOpen() || onlineOpen() || helpOpen()) return null;
  return race.inRoom ? 'online.room' : 'menu.playWithFriends';
}

function toggleOptions() {
  if (raceLoading() || openingCovers() || helpOpen() || pausePanelOpen()) return;
  if (optionsOpen()) closeOptions();
  else if (race.state === 'menu' || race.state === 'podium' || resultsOpen()) showOptions(optionsRoomAction());
}

const duoActions = '#b-duo-ok, #b-solo';
const duoMain = () => !$('b-duo-ok').hidden ? $('b-duo-ok') : $('b-solo');

function controllerWindow() {
  if (askingToLeave()) return ['leave-cup', $('b-cup-continue'), '.buttons button'];
  if (helpOpen()) return ['help', $('b-help-ok')];
  if (optionsOpen()) return ['options', optionsMain()];
  if (pausePanelOpen()) return ['pause', $(race.online?.frozen ? 'b-leave-room' : 'b-resume')];
  if (resultsOpen()) return ['results', $('b-podium'), '#b-podium'];
  if (entryOpen()) return ['entry', entryMain()];
  if (duoOpen()) return ['duo', duoMain(), duoActions];
  if (onlineOpen()) return ['online', onlineMain()];
}

function updateControllerFocus() {
  const scope = isUsingController() && (!raceLoading() || askingToLeave()) && !openingCovers() && controllerWindow();
  if (!scope) {
    if (isUsingController()) clearSelection();
    return;
  }
  const [id, main, selector] = scope;
  return selectButton($(id), main, selector);
}

C.events.directionContext = () => {
  if (!isUsingController() || (raceLoading() && !askingToLeave()) || openingCovers()) return null;
  return controllerWindow()?.[1] ?? (race.state === 'menu' ? $(tracksOpen() ? 'tracks' : 'menu') : null);
};
C.events.fastRepeat = (direction) => (direction === 'up' || direction === 'down') && onlineOpen() &&
  !optionsOpen() && !helpOpen() && document.activeElement === $('b-code-slots');

C.events.pause = (origin) => {
  if (askingToLeave()) dismissCupExit();
  else if (helpOpen()) closeHelp();
  else if (optionsOpen()) closeOptions();
  else if (origin === 'controller') {
    if (pausePanelOpen() || (!resultsOpen() && (race.state === 'racing' || race.state === 'countdown'))) {
      pause();
      if (pausePanelOpen()) useController();
    } else toggleOptions();
  } else if (entryOpen()) dismissEntry();
  else if (duoOpen()) closeDuo();
  else if (onlineOpen()) closeOnline();
  else if (tableOpen()) C.events.back();
  else if (resultsOpen()) { if (canCloseResults()) $('b-podium').click(); }
  else if (tracksOpen()) returnFromTracks();
  else {
    document.activeElement.blur();
    pause();
  }
};

C.events.choose = (direction, device) => {
  const side = direction === 'left' ? -1 : direction === 'right' ? 1 : 0;
  if (helpOpen() && !askingToLeave()) return;
  const scope = controllerWindow();
  if (device !== 'keyboard' && scope) {
    const [id, , selector] = scope, chosen = updateControllerFocus();
    if (id === 'duo' && side) return moveDevice(device, side);
    if (id === 'options' && side && chosen === $('b-options-language')) return cycleLanguage(side);
    if (id === 'online' && chosen === $('b-code-slots') && moveCodeSlot(direction)) return;
    return walkButtons(direction, selector);
  }
  if (askingToLeave()) return moveFocus($('leave-cup').querySelector('.buttons'), $('b-cup-continue'), direction === 'left' || direction === 'up' ? -1 : 1);
  if (!scope && tracksOpen() && !side) return changeMode();
  if (!side || optionsOpen()) return;
  if (pausePanelOpen()) return moveFocus($('pause'), $('b-resume'), side);
  if (race.state !== 'menu') return;
  if (entryOpen()) return moveFocus($('entry'), entryMain(), side);
  if (onlineOpen()) return moveFocus($('online'), onlineMain(), side);
  if (duoOpen()) return moveDevice(device, side);
  if (tracksOpen()) return changeTrack(side);
  const j = C.duo.owners ? C.duo.owners.indexOf(device) : 0;
  if (j >= 0) changeHero(side, j);
};

C.events.shoulder = (side) => {
  if (tracksOpen() && !controllerWindow()) $(side === 'left' ? 'b-karts' : 'b-laps').click();
};
C.events.replay = (origin) => {
  if (helpOpen() || optionsOpen()) return;
  if (tracksOpen()) {
    if (!$('b-change-tracks').hidden) $('b-change-tracks').click();
    return;
  }
  if (!isOnPodium()) return;
  if (!roomGuest()) runRace();
  else if (origin === 'controller') leaveRoom();
};
C.events.back = () => {
  if (askingToLeave()) return dismissCupExit();
  if (helpOpen()) return;
  if (optionsOpen()) closeOptions();
  else if (pausePanelOpen()) { if (isPaused()) pause(); }
  else if (entryOpen()) dismissEntry();
  else if (duoOpen()) closeDuo();
  else if (onlineOpen()) closeOnline();
  else if (tracksOpen()) returnFromTracks();
  else if (tableOpen()) $('b-cup-back').click();
  else if (canAdvancePodium()) returnFromPodium();
};
C.events.confirm = (origin, device) => {
  if (askingToLeave()) {
    const choice = origin === 'controller' ? updateControllerFocus() : $('b-cup-continue');
    return choice?.click();
  }
  // When help is open, pressing A on the controller only lights up the diagram.
  if (helpOpen()) { if (origin !== 'controller') closeHelp(); return; }
  if (!optionsOpen() && resultsOpen() && !canCloseResults()) return;
  if (origin === 'controller' && controllerWindow()) return updateControllerFocus()?.click();
  if (optionsOpen()) optionsMain().click();
  else if (entryOpen()) entryMain().click();
  else if (duoOpen()) $('b-duo-ok').click();
  else if (onlineOpen()) confirmOnline();
  else if (resultsOpen()) $('b-podium').click();
  else if (tracksOpen()) raceOnTrack(device);
  else if (race.state === 'menu') confirmHero(device);
  else if (canAdvancePodium()) returnFromPodium();
  else if (pausePanelOpen()) {
    if ($('pause').contains(document.activeElement)) document.activeElement.click();
    else if (isPaused()) pause();
  }
};
// While a question or curtain covers the screen, only its own actions are available.
for (const name of ['pause', 'help', 'choose', 'replay', 'back', 'confirm', 'shoulder']) {
  const act = C.events[name];
  C.events[name] = (...args) => {
    if (askingToLeave()) {
      if (['pause', 'choose', 'back', 'confirm'].includes(name)) act(...args);
    } else if (!raceLoading()) act(...args);
    else if (canLeaveLoading() && (name === 'back' || (name === 'pause' && args[0] !== 'controller')))
      $('b-loading-back').click();
  };
}
// The browser needs a tap or keypress to enable audio. A controller press may not count.
S.openSound();
for (const t of ['pointerup', 'keydown']) { addEventListener(t, S.startSound); addEventListener(t, onUserGesture); }
// Space fires the power, so only a controller's chosen window button keeps focus after a click.
document.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button?.classList.contains('pad-focus')) button?.blur();
});
function backgroundRace() {
  (race.pending?.online ?? race.online)?.hide();
  if (race.online?.frozen) race.online.pause(true);
  else pause(true);
}
addEventListener('pagehide', () => { if (race.online || race.pending?.online) backgroundRace(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) backgroundRace(); S.setAudioHidden(document.hidden); });
addEventListener('pageshow', () => S.setAudioHidden(false));
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => { if (e.target.id !== 'online-link') e.preventDefault(); });

C.enableMouse(screen);
C.enableTouch();
initFullscreen();
initTopBar();
initOptions(toggleOptions, () => toggleHelp(false, true), optionsRoomAction);
initTouchToggle(() => pause(true));
initHelp(() => {
  if (!isUsingController()) clearSelection();
  C.releaseTouches();
  showTouch();
  updateOnlineInput();
});
initDuo((owners) => {
  C.duo.owners = owners;
  setPlayers(owners ? 2 : 1);
  document.body.classList.toggle('duo', !!owners);
  showPlayersButton();
  showTouch();
  closeTracks();
  showShowcase();
});
showTouch();
showPlayersButton();
rememberDuo();
initEntry();
const room = initOnline(openFirstEntry);
if (!room) openFirstEntry();
goToMenu();
resizeViewports();
initOpening(room !== 'returning');
app.on('update', update);
initAnalytics();
// Reload when the game changes, but wait until the race is over.
// Only the development server sends updates. New styles apply on their own, and new code stops at 'abort'.
import.meta.webpackHot?.addStatusHandler((status) => {
  if (status !== 'abort') return;
  race.hasUpdate = true;
  if (race.state === 'menu' && !race.inRoom) location.reload();
});
// Development only: lets the browser console look at a race and change it.
if (import.meta.env.DEV) {
  const { grant, use, missiles, boomerangs, webs, traps, boxes } = race.powers;
  globalThis.game = { get state() { return race.state; }, get clock() { return race.clock; }, get karts() { return race.karts; }, get showcase() { return race.showcases[0]; }, step, draw, app, lookAtWorld,
    powers: { grant, use, missiles, boomerangs, webs, traps, boxes } };
}
