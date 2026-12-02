// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, countdown, play, paused and game over.
//
// ?seed=N fixes the race. ?shot=start|play|battle|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, CANVAS, CAR, RACE, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_COUNTDOWN_GO, EVENT_FINISH, EVENT_LAP, createWorld, playerCar, resetRace, startCountdown, stepWorld } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let best = readBest();
  world.best = best;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each lap.
  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    resetRace(world);
    startCountdown(world);
    screen = SCREEN_COUNTDOWN;
    announce('Countdown. Three laps.');
  }

  function endRace() {
    screen = SCREEN_OVER;
    const player = playerCar(world);
    if (player.finishTime && (best === 0 || player.finishTime < best)) {
      best = player.finishTime;
      world.best = best;
      saveBest(best);
    }
    announce(`Race complete. You finished in ${renderer.formatTime(player.finishTime)}.`);
  }

  window.addEventListener('keydown', () => audio.unlock(), { once: false });
  canvas.addEventListener('pointerdown', () => audio.unlock());

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    const drive = input.read();
    if (input.takeConfirm() && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startRace();
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      renderer.draw(world, screen);
      requestAnimationFrame(frame);
      return;
    }
    if (input.paused && screen !== SCREEN_PAUSED) {
      screen = SCREEN_PAUSED;
      audio.stop();
    } else if (!input.paused && screen === SCREEN_PAUSED) {
      screen = world.phase === 'countdown' ? SCREEN_COUNTDOWN : SCREEN_PLAY;
      last = performance.now();
    }
    if (screen === SCREEN_PAUSED) {
      renderer.draw(world, screen);
      requestAnimationFrame(frame);
      return;
    }
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= STEP && guard < 8) {
      const events = stepWorld(world, drive, STEP);
      accumulator -= STEP;
      guard += 1;
      if (events & EVENT_COUNTDOWN_GO) audio.beep(true);
      if (events & EVENT_LAP) audio.lapChime();
      if (events & EVENT_FINISH) {
        endRace();
        break;
      }
    }
    const player = playerCar(world);
    const racing = world.phase === 'race';
    audio.drive(player.speed, CAR.topSpeed, player.drifting, racing);
    const current = world.phase === 'countdown' ? SCREEN_COUNTDOWN : SCREEN_PLAY;
    if (screen !== SCREEN_OVER) screen = current;
    renderer.draw(world, screen);
    requestAnimationFrame(frame);
  }

  announce('Neon Drift GP. Press Enter to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
