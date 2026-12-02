// The race itself: four cars, a countdown, three laps, positions from total progress and a
// results board when the player finishes. The world owns the clock; the cars own their physics.
import { CAR_DEFS, RACE, RIVAL_SKILL, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PLAY, STEP } from './config.js';
import { createCar, rivalDrive, stepCar } from './cars.js';
import { buildTrack, gridSlot } from './track.js';

export const EVENT_LAP = 1;
export const EVENT_FINISH = 2;
export const EVENT_COUNTDOWN_GO = 4;

export function createWorld(random) {
  const track = buildTrack();
  const world = {
    track,
    random,
    cars: [],
    phase: 'title',
    countdown: RACE.countdownSeconds,
    raceTime: 0,
    results: null,
    message: null,
    messageTime: 0,
    best: 0,
  };
  resetRace(world);
  return world;
}

/** Put all four cars back on the grid, facing the start line, clocks at zero. */
export function resetRace(world) {
  world.cars = [];
  // The player starts at the back of the grid (slot 3): the race is won by overtaking.
  const order = [1, 2, 3, 0];
  for (let slot = 0; slot < RACE.cars; slot += 1) {
    const defIndex = order[slot];
    const spot = gridSlot(world.track, slot);
    const car = createCar(CAR_DEFS[defIndex], spot.x, spot.y, spot.angle);
    car.isPlayer = defIndex === 0;
    car.skill = RIVAL_SKILL[defIndex - 1] || null;
    car.slot = slot;
    world.cars.push(car);
  }
  world.phase = 'title';
  world.countdown = RACE.countdownSeconds;
  world.raceTime = 0;
  world.results = null;
  world.message = null;
  world.messageTime = 0;
}

/** The player car, for the renderer and the input. */
export function playerCar(world) {
  return world.cars.find((car) => car.isPlayer);
}

/** Race positions, best first, from total progress along the loop. */
export function standings(world) {
  return [...world.cars].sort((a, b) => b.progress - a.progress);
}

/** The player's place, 1-based. */
export function playerPosition(world) {
  return standings(world).indexOf(playerCar(world)) + 1;
}

export function startCountdown(world) {
  world.phase = 'countdown';
  world.countdown = RACE.countdownSeconds;
  world.raceTime = 0;
  world.message = null;
}

function finishRace(world) {
  const player = playerCar(world);
  player.finished = true;
  player.finishTime = world.raceTime;
  const order = standings(world);
  const spacing = world.track.length / world.track.total;
  world.results = order.map((car, i) => {
    const gap = car.isPlayer ? 0 : Math.max(0, (player.progress - car.progress) * spacing / 300);
    return {
      place: i + 1,
      name: car.def.name,
      color: car.def.color,
      isPlayer: car.isPlayer,
      time: car.isPlayer ? player.finishTime : null,
      gap: car.isPlayer ? 0 : gap,
      bestLap: car.bestLap,
    };
  });
  world.phase = 'over';
  return EVENT_FINISH;
}

/**
 * Advance the race one fixed step. `drive` is the player's input; rivals drive themselves.
 * Returns a bitmask of EVENT_LAP / EVENT_FINISH / EVENT_COUNTDOWN_GO.
 */
export function stepWorld(world, drive, dt) {
  let events = 0;
  if (world.phase === 'countdown') {
    const before = world.countdown;
    world.countdown -= dt;
    if (before > 0.8 && world.countdown <= 0.8) {
      world.phase = 'race';
      events |= EVENT_COUNTDOWN_GO;
    }
    return events;
  }
  if (world.phase !== 'race') return events;

  world.raceTime += dt;
  const player = playerCar(world);
  for (const car of world.cars) {
    const input = car.isPlayer ? drive : rivalDrive(car, world.track, car.skill, player.progress, dt);
    const event = stepCar(car, input, world.track, dt, world.raceTime);
    if (event === 'lap' && car.isPlayer) {
      if (car.lap === RACE.laps) {
        events |= finishRace(world);
        events |= EVENT_LAP;
        break;
      }
      events |= EVENT_LAP;
      if (car.lap === RACE.laps - 1) {
        world.message = 'FINAL LAP';
        world.messageTime = 2.5;
      } else {
        world.message = `LAP ${car.lap + 1} / ${RACE.laps}`;
        world.messageTime = 2;
      }
    }
  }
  if (world.messageTime > 0) world.messageTime -= dt;
  if (player.wrongWay > 2 && world.messageTime <= 0) {
    world.message = 'WRONG WAY — TURN AROUND';
    world.messageTime = 1.5;
  }
  return events;
}

/** The big number the countdown shows: 3, 2, 1, then GO. */
export function countdownLabel(world) {
  if (world.phase !== 'countdown') return null;
  if (world.countdown > 2.4) return '3';
  if (world.countdown > 1.6) return '2';
  if (world.countdown > 0.8) return '1';
  return 'GO!';
}

export { SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PLAY, STEP };
