// Neon Drift GP — the numbers that tune the race: track shape, cars, physics, race length.
// Every value here is the game's own; the track is an original closed loop with a hairpin,
// an S-curve and a long start straight, built to be recognised from one screenshot.
export const CANVAS = { width: 1280, height: 720 };

// The track's centreline, as control points in world pixels. The loop runs clockwise:
// start straight, hairpin at the far right, S-curves down the left, sweeper back home.
export const TRACK_POINTS = [
  [320, 1880], [900, 2030], [1680, 1990], [2380, 2140], [3050, 1980], [3380, 1580],
  [3280, 1080], [2880, 780], [2980, 380], [2480, 240], [1880, 340], [1480, 700],
  [1080, 480], [580, 380], [240, 800], [400, 1300], [190, 1600],
];
export const TRACK = {
  width: 116,
  samplesPerSegment: 26,
  kerbEvery: 3,
};

export const RACE = {
  laps: 3,
  cars: 4,
  countdownSeconds: 3.2,
  startGap: 90,
};

// One car each: the player plus three rivals, told apart by colour, silhouette and number.
export const CAR_DEFS = [
  { name: 'YOU', color: '#22d3ee', dark: '#0e7490', nose: 'wedge', number: 7 },
  { name: 'VOLT', color: '#f472b6', dark: '#9d174d', nose: 'round', number: 12 },
  { name: 'EMBER', color: '#fbbf24', dark: '#92400e', nose: 'square', number: 23 },
  { name: 'JADE', color: '#4ade80', dark: '#166534', nose: 'wedge', number: 41 },
];

export const CAR = {
  length: 52,
  width: 26,
  accel: 540,
  brake: 980,
  drag: 130,
  topSpeed: 470,
  offTrackTopSpeed: 240,
  offTrackAccel: 0.55,
  turnRate: 2.7,
  driftTurnBoost: 1.55,
  driftScrub: 46,
  boostGain: 0.34,
  boostTopSpeed: 150,
  boostAccel: 320,
  scrapeSlow: 0.55,
};

// How the rivals drive: target speed, how far off the racing line they sit, how hard they fight.
export const RIVAL_SKILL = [
  { speed: 0.965, offset: -26, aggression: 0.9 },
  { speed: 0.935, offset: 22, aggression: 0.75 },
  { speed: 0.905, offset: -8, aggression: 0.6 },
];
// Rubber-banding keeps the field close for a whole race: a rival ahead of the player eases off,
// one behind pushes a little harder. The gap is in track metres (samples), not a catch-up cheat.
export const RUBBER_BAND = { aheadGap: 420, behindGap: 420, aheadSlow: 0.94, behindPush: 1.06 };

export const STEP = 1 / 60;
export const BEST_KEY = 'neon-drift-gp-best';
export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
