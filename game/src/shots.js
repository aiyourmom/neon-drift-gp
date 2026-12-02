// The screenshot scenes behind ?shot=start|play|battle|end. Each one plays the real race
// forward from a fresh grid for a fixed time, steered by the same autopilot the rivals use,
// so the frame is what a short race really looks like and the same seed always gives the same
// frame. The cover (start) is the poster: countdown, four cars on the grid, full HUD, minimap.
import { RACE, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, STEP } from './config.js';
import { rivalDrive } from './cars.js';
import { playerCar, resetRace, startCountdown, stepWorld } from './world.js';

const PLAY_SECONDS = 24;
const BATTLE_SECONDS = 40;
const END_LIMIT_SECONDS = 400;
const AUTOPILOT_SKILL = { speed: 1.0, offset: 0, aggression: 1 };

/** The autopilot's drive for the player car this step: the racing line, braking early. */
function autopilotDrive(world) {
  const player = playerCar(world);
  return rivalDrive(player, world.track, AUTOPILOT_SKILL, player.progress, STEP);
}

/** Run the race forward `seconds` of game time with the autopilot at the wheel. */
function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, autopilotDrive(world), STEP);
    if (world.phase === 'over') break;
  }
}

/**
 * Set `world` to the named scene (start, play, battle or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetRace(world);
  if (name === 'play') {
    startCountdown(world);
    world.phase = 'race';
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'battle') {
    startCountdown(world);
    world.phase = 'race';
    simulate(world, BATTLE_SECONDS);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    startCountdown(world);
    world.phase = 'race';
    simulate(world, END_LIMIT_SECONDS);
    return { screen: world.phase === 'over' ? SCREEN_OVER : SCREEN_PLAY };
  }
  startCountdown(world);
  world.countdown = 3.0;
  return { screen: SCREEN_COUNTDOWN };
}

export { SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE };
