// One racing car: arcade physics with a real drift. Steering at speed slides the tail out,
// the slide builds boost, and letting go fires it. Off the asphalt the car bogs down; kissing
// the wall throws sparks and scrubs speed. Nothing here needs a library.
import { CAR, TRACK } from './config.js';
import { nearestSample, pointAhead, turnAhead } from './track.js';

export function createCar(def, x, y, angle) {
  return {
    def,
    x,
    y,
    angle,
    speed: 0,
    slide: 0,
    boost: 0,
    boostTime: 0,
    offTrack: false,
    scraping: false,
    drifting: false,
    sparks: [],
    sampleIndex: 0,
    progress: 0,
    lap: 0,
    lapStart: 0,
    bestLap: null,
    finished: false,
    finishTime: null,
    wrongWay: 0,
  };
}

/** Wrap an angle difference into [-PI, PI]. */
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Advance one car one step. `drive` is { throttle, brake, steer } in [-1, 1].
 * Returns an event string when the car crosses the start line: 'lap' or 'finish'.
 */
export function stepCar(car, drive, track, dt, raceTime) {
  const halfWidth = TRACK.width / 2;
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  const lateral = near.lateral;
  car.offTrack = Math.abs(lateral) > halfWidth + 24;
  car.scraping = Math.abs(lateral) > halfWidth - CAR.width / 2 - 4 && !car.offTrack;

  // Lap counting from progress, not from a line crossing: a wrapped index delta is robust
  // when a car is spun around or takes a shortcut across the infield.
  let delta = near.index - car.prevIndex;
  if (car.prevIndex === undefined) delta = 0;
  if (delta > track.total / 2) delta -= track.total;
  if (delta < -track.total / 2) delta += track.total;
  car.prevIndex = near.index;
  const before = car.progress;
  car.progress += delta;
  if (car.progress < before - 2) car.wrongWay += dt;
  else car.wrongWay = 0;

  const topSpeed = car.offTrack ? CAR.offTrackTopSpeed : CAR.topSpeed + (car.boostTime > 0 ? CAR.boostTopSpeed : 0);
  const accel = (car.offTrack ? CAR.accel * CAR.offTrackAccel : CAR.accel) + (car.boostTime > 0 ? CAR.boostAccel : 0);
  if (drive.throttle > 0) car.speed += accel * drive.throttle * dt;
  if (drive.brake > 0) car.speed -= CAR.brake * drive.brake * dt;
  car.speed -= CAR.drag * Math.sign(car.speed) * dt * (car.speed === 0 ? 0 : 1);
  // Off the asphalt the car is capped low and accelerates weakly — that is the whole
  // punishment. No extra drag: a car that crawls to a stop off-track cannot drive back.
  if (car.speed > topSpeed) car.speed = Math.max(topSpeed, car.speed - 900 * dt);
  if (car.speed < -80) car.speed = -80;
  if (Math.abs(car.speed) < 4 && drive.throttle <= 0) car.speed = 0;

  // Corners reward braking early: the turn rate follows speed, and a hard steer at speed
  // breaks the tail loose instead of just turning harder.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 230);
  const wantDrift = Math.abs(drive.steer) > 0.72 && Math.abs(car.speed) > 285 && drive.throttle > 0;
  car.drifting = wantDrift;
  const turn = drive.steer * CAR.turnRate * speedFactor * (car.drifting ? CAR.driftTurnBoost : 1);
  car.angle += turn * dt * (car.speed >= 0 ? 1 : -1);
  if (car.drifting) {
    car.slide += drive.steer * 620 * dt;
    car.speed -= CAR.driftScrub * dt;
    car.boost = Math.min(1, car.boost + CAR.boostGain * dt);
  } else {
    car.slide *= Math.exp(-3.2 * dt);
    if (car.boost > 0.3 && Math.abs(drive.steer) < 0.4) {
      car.boostTime = Math.max(car.boostTime, car.boost * 1.6);
      car.boost = 0;
    }
  }
  if (car.boostTime > 0) car.boostTime -= dt;
  if (Math.abs(car.slide) > 260) car.slide = 260 * Math.sign(car.slide);

  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const perpX = -forwardY;
  const perpY = forwardX;
  car.x += (forwardX * car.speed + perpX * car.slide) * dt;
  car.y += (forwardY * car.speed + perpY * car.slide) * dt;

  // The wall pushes back: a scrape throws sparks, scrubs speed and shoves the car in.
  if (car.scraping) {
    const over = Math.abs(lateral) - (halfWidth - CAR.width / 2 - 4);
    const push = Math.min(over + 6, 26);
    const side = Math.sign(lateral);
    car.x -= Math.cos(nearAngle(track, near.index) + Math.PI / 2) * side * push * dt * 8;
    car.y -= Math.sin(nearAngle(track, near.index) + Math.PI / 2) * side * push * dt * 8;
    car.speed *= 1 - CAR.scrapeSlow * dt;
    if (Math.random() < 0.6) {
      car.sparks.push({ x: car.x - forwardX * 20, y: car.y - forwardY * 20, life: 0.35, vx: -forwardX * 120, vy: -forwardY * 120 });
    }
  }
  if (car.drifting && Math.abs(car.slide) > 60 && Math.random() < 0.5) {
    car.sparks.push({ x: car.x - forwardX * 18, y: car.y - forwardY * 18, life: 0.3, vx: -forwardX * 90 + perpX * car.slide * 0.4, vy: -forwardY * 90 + perpY * car.slide * 0.4 });
  }
  for (let i = car.sparks.length - 1; i >= 0; i -= 1) {
    const s = car.sparks[i];
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (s.life <= 0) car.sparks.splice(i, 1);
  }

  // Lap events, from total progress over the loop's length.
  const lapLength = track.total;
  const lapsDone = Math.floor(car.progress / lapLength);
  if (lapsDone > car.lap) {
    car.lap = lapsDone;
    const lapTime = raceTime - car.lapStart;
    car.lapStart = raceTime;
    if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    return 'lap';
  }
  return null;
}

function nearAngle(track, index) {
  return track.samples[index].angle;
}

/**
 * What a rival (or the shot autopilot) does this step: aim at a point up the road, brake
 * before a sharp turn, and hold a lateral offset so no two rivals drive the same line.
 */
export function rivalDrive(car, track, skill, playerProgress, dt) {
  const look = 130 + Math.abs(car.speed) * 0.42;
  const target = pointAhead(track, car.sampleIndex, look);
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  const sideX = Math.cos(target.angle + Math.PI / 2) * skill.offset;
  const sideY = Math.sin(target.angle + Math.PI / 2) * skill.offset;
  const want = Math.atan2(target.y + sideY - car.y, target.x + sideX - car.x);
  const diff = angleDiff(want, car.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const sharp = turnAhead(track, car.sampleIndex, 300);
  let throttle = 1;
  let brake = 0;
  if ((Math.abs(diff) > 0.7 || sharp > 0.62) && Math.abs(car.speed) > 265) {
    throttle = 0.25;
    brake = 0.8;
  }
  // Rubber-banding: ease off when well ahead of the player, push when well behind.
  let speedScale = skill.speed;
  const gap = car.progress - playerProgress;
  if (gap > 420) speedScale *= 0.94;
  else if (gap < -420) speedScale *= 1.06;
  return { throttle: throttle * speedScale, brake, steer };
}
