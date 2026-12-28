// The opening of the game: the wheel of the logo arrives from the left, each letter jumps out as it passes, and then the sky opens
// like a circle while the logo flies to its place on the screen behind.
import { onLanguageChange, t } from '../i18n/i18n.js';
import { $, limit } from '../util.js';
import * as S from '../sound/sound.js';

const LETTER_GAP = 0.108, FIRST_LETTER = 8 * LETTER_GAP, LAND = 16 * LETTER_GAP, BRAKE = LAND - 0.17; // Seconds since the wheel started.
const REVEAL = 2 * LAND, CIRCLE = 0.62, FLIGHT = [0.42, 1.2]; // The circle and the flight count from the reveal.
const PATIENCE = 2.5; // Seconds waiting for the hero of the menu, which is hidden and would make the animation stutter.
// Places in the drawing of the logo.
const LOGO = { x: 348.2, y: 93.35, width: 1216.4 }, WHEEL = { x: 812, y: 98, ground: 200, radius: 107 };
const LETTERS = [[49, 43], [162, 50], [267.5, 50], [366, 50], [463, 50], [562, 50], [662.5, 50]], SPARKS = [[70.4, 205], [366.1, 218], [-30, 52]];
const FIRST_X = 150, SPEED = 100 / LETTER_GAP; // The wheel passes one letter per gap.
const INK = '#2b2456', CONFETTI = ['#ffd23f', '#ff6a2b', '#e8384f', '#c6ff1a', '#8b3df0', '#22d3c5', '#ff4fa3', '#fffaf0'];
const SVG = 'http://www.w3.org/2000/svg';

const ease = (x, a = 0, b = 1) => { const t = limit((x - a) / (b - a), 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };
const pop = (t, stiffness, wobble) => (t <= 0 ? 0 : Math.max(0, 1 - Math.exp(-stiffness * t) * Math.cos(wobble * t)));
const chance = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
// The wheel brakes past its place and springs back.
function wheelAt(t) {
  if (t < BRAKE) return FIRST_X + SPEED * (t - FIRST_LETTER);
  const s = t - BRAKE, grip = 8.2, swing = 16, past = FIRST_X + SPEED * (BRAKE - FIRST_LETTER) - WHEEL.x;
  return WHEEL.x + Math.exp(-grip * s) * (past * Math.cos(swing * s) + (SPEED + grip * past) / swing * Math.sin(swing * s));
}

const curtain = $('opening'), canvas = curtain.querySelector('canvas'), pen = canvas.getContext('2d'), hint = curtain.querySelector('p');
let logo = null, phase = 'waiting', clock = 0, waited = 0, lead = 0, screen = null, silence = null, landed = false, warned = false, pressing = false;

// Whether the curtain still hides the game and holds the controls.
export const openingCovers = () => phase === 'waiting' || phase === 'arriving' || (phase === 'leaving' && clock < REVEAL + CIRCLE);
// 'waiting' for the screen behind, 'arriving' over it, 'leaving' while the circle opens and the logo flies, and 'over'.
export const openingPhase = () => phase;

function endOpening() {
  phase = 'over';
  curtain.remove();
  document.body.classList.remove('opening');
}

function readLogo(text) {
  const drawing = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement, all = document.createElementNS(SVG, 'g');
  all.append(...drawing.children);
  const movable = (e) => { const own = e.getAttribute('transform') ?? ''; return (t) => e.setAttribute('transform', `${t} ${own}`); };
  const [smoke, flames, ...rest] = [...all.children].filter((e) => e.tagName === 'g' || e.tagName === 'path');
  const wheel = rest.pop(), words = rest.pop(), turning = wheel.children[1];
  // Every layer of the lettering draws the seven letters in order.
  const letters = LETTERS.map(() => []);
  for (const g of words.querySelectorAll('g')) {
    const layer = [...g.children];
    if (layer.length === LETTERS.length && layer.every((e) => e.tagName === 'use')) layer.forEach((e, i) => letters[i].push(movable(e)));
  }
  words.querySelectorAll('clipPath').forEach((e, i) => letters[i].push(movable(e.parentElement)));
  return {
    all, letters, flames: movable(flames), sparks: rest.map(movable), wheel: movable(wheel), turning: [turning.children[0], turning.children[5]].map(movable),
    smoke: [...smoke.children].map((e, i) => ({ move: movable(e), puff: i % 5, x: +e.getAttribute('cx'), y: +e.getAttribute('cy') })),
  };
}

// The drawings below use a screen of 1920 x 1080 with the origin in the middle. A longer or taller screen shows more around it.
function measure() {
  const width = innerWidth, height = innerHeight, scale = Math.min(width / 1920, height / 1080), sharpness = Math.min(devicePixelRatio, 1.5);
  if (screen?.width === width && screen.height === height) return;
  screen = { width, height, scale, sharpness, right: width / 2 / scale, bottom: height / 2 / scale };
  canvas.width = width * sharpness;
  canvas.height = height * sharpness;
  curtain.querySelector('svg').setAttribute('viewBox', `0 0 ${width} ${height}`);
}
// The logo of the screen behind, where the flight ends. Its image is the same drawing.
function destination() {
  const image = [...document.querySelectorAll('.logo img')].find((e) => e.offsetParent && getComputedStyle(e.closest('.panel')).visibility !== 'hidden' && e.closest('.panel').offsetWidth);
  const box = image?.getBoundingClientRect();
  return box?.width ? { x: box.x + box.width / 2, y: box.y + box.height / 2, width: box.width } : null;
}
const middle = () => ({ x: screen.width / 2, y: screen.height / 2 - 20 * screen.scale, width: 1240 * screen.scale });
function logoPlace(t) {
  const from = middle(), to = destination() ?? { ...from, width: 1 }, go = ease(t - REVEAL, ...FLIGHT), mix = (a, b) => a + (b - a) * go;
  const life = 1 + (1 - go) * (0.03 * ease(t, LAND, REVEAL) + (t > LAND ? 0.05 * (pop(t - LAND, 9, 20) - 1) : -0.05));
  return { x: mix(from.x, to.x), y: mix(from.y, to.y) - Math.sin(Math.PI * go) * 60 * screen.scale, width: mix(from.width, to.width) * life };
}

function drawLogo(t, place) {
  const k = place.width / LOGO.width, dx = wheelAt(t) - WHEEL.x, calm = 1 - ease(t - REVEAL, ...FLIGHT), around = (x, y, z, up = 0) => `translate(${x} ${y + up}) scale(${Math.max(0.0001, z)}) translate(${-x} ${-y})`;
  logo.all.setAttribute('transform', `translate(${place.x} ${place.y}) scale(${k}) translate(${-LOGO.x} ${-LOGO.y})`);
  logo.letters.forEach((layers, i) => {
    const age = t - FIRST_LETTER - i * LETTER_GAP, hop = age > 0 ? -70 * Math.exp(-6 * age) * Math.abs(Math.sin(age * 11)) : 0;
    // The letters bob in a wave while they wait.
    const wave = -13 * Math.max(0, Math.sin((t - LAND - 0.5) * 9 - i * 0.75)) * ease(t, LAND + 0.4, LAND + 0.6) * (1 - ease(t, REVEAL - 0.35, REVEAL));
    for (const move of layers) move(around(...LETTERS[i], pop(age, 9, 19), hop + wave));
  });
  const stretch = 1.15 - 0.15 * ease(t, BRAKE, LAND);
  logo.flames(`translate(${dx} 0) translate(812 114) scale(${stretch * (1 + 0.025 * calm * Math.sin(t * 23))} ${1 + 0.045 * calm * Math.sin(t * 31 + 1)}) translate(-812 -114)`);
  logo.sparks.forEach((move, i) => move(around(...SPARKS[i], pop(t - LAND - 0.02 - i * 0.05, 10, 17))));
  for (const { move, puff, x, y } of logo.smoke) move(around(x, y, pop(t - FIRST_LETTER + 0.3 - [2, 1, 1, 3, 0][puff] * 0.06, 7, 12) * (1 + 0.04 * calm * Math.sin(t * 5 + puff * 2))));
  const lean = t > BRAKE ? 13 * Math.exp(-7 * (t - BRAKE)) * Math.sin((t - BRAKE) * 16) : 0, bounce = t < BRAKE ? -7 * Math.abs(Math.sin(t * 14)) : 0;
  logo.wheel(`translate(${dx} ${bounce}) rotate(${lean} ${WHEEL.x} ${WHEEL.ground})`);
  // It gives one more turn on the way, and stops as it is in the logo.
  const turned = (dx / WHEEL.radius) * 180 / Math.PI + 360 * ease(t - REVEAL, 0, FLIGHT[1]);
  for (const move of logo.turning) move(`rotate(${turned})`);
}

function drawSky(t) {
  const { right, bottom } = screen, far = Math.hypot(right, bottom) + 40, sky = pen.createRadialGradient(0, -20, 80, 0, -20, far);
  sky.addColorStop(0, '#d8f1ff'); sky.addColorStop(0.45, '#7fd0ff'); sky.addColorStop(1, '#2f8fe6');
  pen.fillStyle = sky;
  pen.fillRect(-right, -bottom, 2 * right, 2 * bottom);
  pen.fillStyle = '#ffffff33';
  pen.beginPath();
  for (let i = 0; i < 14; i++) { const a = t * 0.16 + i * Math.PI / 7; pen.moveTo(0, -20); pen.arc(0, -20, far, a, a + Math.PI / 14); pen.closePath(); }
  pen.fill();
  // Checkered ribbons run with the wheel and slow down when it brakes.
  const s = t - LAND, run = s < 0 ? t * 1500 : LAND * 1500 + 330 * (1 - Math.exp(-s / 0.22)) + s * 90, square = 46, hidden = (1 - ease(t, -lead, 0.35 - lead)) * 2.4 * square;
  const shift = ((run % (2 * square)) + 2 * square) % (2 * square), columns = Math.ceil(2 * right / square) + 3;
  for (const [y, line] of [[-bottom - hidden, 2 * square], [bottom - 2 * square + hidden, -12]]) {
    pen.fillStyle = '#fffaf0'; pen.fillRect(-right, y, 2 * right, 2 * square);
    pen.fillStyle = INK;
    for (let i = 0; i < columns; i++) pen.fillRect(-right + i * square - shift, y + (i % 2) * square, square, square);
    pen.fillStyle = '#ffd23f'; pen.fillRect(-right, y + line, 2 * right, 12);
  }
  const wind = ease(t, -lead, 0.2 - lead) * (1 - ease(t, BRAKE - 0.05, LAND + 0.15)), road = 2 * right + 880;
  pen.lineCap = 'round';
  if (wind > 0) for (let i = 0; i < 16; i++) {
    const length = 160 + chance(i) * 260, x = right + 380 - (((t + lead) * (2300 + chance(i + 9) * 1500) + chance(i + 3) * road) % road), y = (((i + chance(i + 5) * 0.7) / 16) - 0.5) * (2 * bottom - 300);
    pen.strokeStyle = `rgba(255,255,255,${0.75 * wind})`; pen.lineWidth = 6 + chance(i + 7) * 7;
    pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + length, y); pen.stroke();
  }
}
function drawLanding(s, x, y) {
  if (s < 0.6) {
    pen.strokeStyle = `rgba(255,255,255,${0.9 * (1 - ease(s, 0.05, 0.6))})`; pen.lineWidth = 34 * (1 - ease(s, 0, 0.6)) + 2;
    pen.beginPath(); pen.arc(x, y, 840 - 720 * Math.exp(-5 * s), 0, 7); pen.stroke();
  }
  const travel = (1 - Math.exp(-2.6 * s)) / 2.6;
  for (let i = 0; i < 46; i++) {
    const a = -Math.PI * (0.02 + 1.1 * chance(i + 20)), v = (900 + 1300 * chance(i + 40)) * travel, size = 15 + 17 * chance(i + 60), tall = size * (0.55 + 0.45 * Math.abs(Math.cos(s * 9 + i)));
    pen.save();
    pen.translate(x + Math.cos(a) * v, y + Math.sin(a) * v + 620 * s * s);
    pen.rotate(s * (chance(i + 80) - 0.5) * 16 + i);
    pen.fillStyle = CONFETTI[i % CONFETTI.length];
    pen.fillRect(-size / 2, -tall / 2, size, tall);
    pen.restore();
  }
}
function drawCurtain(t, place) {
  const { width, height, scale, sharpness } = screen, zoom = scale * sharpness, open = t - REVEAL;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  if (open > 0) pen.clearRect(0, 0, canvas.width, canvas.height);
  if (open > CIRCLE) return;
  pen.setTransform(zoom, 0, 0, zoom, width / 2 * sharpness, height / 2 * sharpness);
  const k = place.width / LOGO.width / scale, x = (place.x - width / 2) / scale + (wheelAt(t) - LOGO.x) * k, y = (place.y - height / 2) / scale + (WHEEL.y - LOGO.y) * k;
  // The circle grows from the wheel until the farthest corner.
  const q = open / CIRCLE, radius = 100 + (Math.hypot(screen.right + Math.abs(x), screen.bottom + Math.abs(y)) + 60) * q * q * (1.6 - 0.6 * q);
  pen.save();
  if (open > 0) { pen.beginPath(); pen.rect(-screen.right, -screen.bottom, 2 * screen.right, 2 * screen.bottom); pen.arc(x, y, radius, 0, 2 * Math.PI, true); pen.clip('evenodd'); }
  drawSky(t);
  if (t > LAND) drawLanding(t - LAND, x, y);
  pen.restore();
  if (open > 0) for (const [thickness, color, away] of [[52, INK, 26], [34, '#ffd23f', 26], [12, '#ff6a2b', 14]]) {
    pen.strokeStyle = color; pen.lineWidth = thickness;
    pen.beginPath(); pen.arc(x, y, radius + away, 0, 7); pen.stroke();
  }
}

// The first press may only be what the browser needs to let the sound out, so it takes a second one to go straight to the game.
let hintDevice = 'touch';
const HINT_DEVICES = ['touch', 'mouse', 'keyboard', 'controller'];
const renderHint = () => { hint.textContent = t(`opening.${hintDevice}`); };
onLanguageChange(renderHint);
function press(device) {
  if (phase !== 'arriving' && phase !== 'waiting') return;
  hintDevice = HINT_DEVICES.includes(device) ? device : 'touch';
  renderHint();
  hint.hidden = false;
  if (warned) skip();
  warned = true;
}
// Controllers are read once per frame.
export function pressOpening(held) {
  if (held && !pressing) press('controller');
  pressing = held;
}
function skip() {
  if (!logo) return endOpening();
  curtain.querySelector('svg').append(logo.all);
  silence?.();
  measure();
  phase = 'leaving';
  clock = Math.max(clock, REVEAL);
  landed = true;
}

export function initOpening(wanted) {
  if (!wanted || matchMedia('(prefers-reduced-motion: reduce)').matches) return endOpening();
  fetch(document.querySelector('.logo img').src).then((r) => r.text()).then((text) => { if (phase !== 'over') logo = readLogo(text); }).catch(endOpening);
  curtain.addEventListener('pointerup', (e) => press(e.pointerType));
  // The key is for the opening, and must not also choose something on the screen behind.
  addEventListener('keydown', (e) => {
    if (!openingCovers()) return;
    e.stopImmediatePropagation();
    S.startSound();
    if (!e.repeat) press('keyboard');
  }, { capture: true });
}

// Runs once per frame. `ready` says whether the screen behind is loaded, and `paused` whether something else takes the whole screen.
export function updateOpening(dt, ready, paused) {
  if (phase === 'over' || paused) return;
  measure();
  if (phase === 'waiting') {
    waited += dt;
    const heard = S.prepareOpening();
    if (!logo || (!(ready && heard) && waited < PATIENCE)) return;
    phase = 'arriving';
    curtain.querySelector('svg').append(logo.all);
    // On a long screen the wheel comes from farther away.
    lead = Math.max(0, (screen.right + WHEEL.radius * 1.3) / (1240 / LOGO.width) - (LOGO.x - wheelAt(0))) / SPEED;
    clock = -lead;
  } else clock += dt;
  if (clock >= REVEAL) phase = 'leaving';
  // A sound that the browser only lets out in the middle joins the image where it is.
  if (phase === 'arriving') silence ??= S.playOpening({ firstLetter: lead + FIRST_LETTER, letterGap: LETTER_GAP, brake: lead + BRAKE, land: lead + LAND }, clock + lead);
  if (phase === 'arriving' && !landed && clock >= LAND) landed = S.playLanding(clock - LAND);
  if (phase === 'leaving') hint.hidden = true;
  curtain.classList.toggle('revealing', phase === 'leaving');
  curtain.classList.toggle('open', !openingCovers());
  if (clock >= REVEAL + FLIGHT[1]) return endOpening();
  const place = logoPlace(clock);
  drawCurtain(clock, place);
  drawLogo(clock, place);
}
