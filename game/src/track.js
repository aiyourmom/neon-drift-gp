// The track itself: a closed Catmull-Rom loop through TRACK_POINTS, sampled into a dense
// centreline. Everything the race needs — progress, off-track, the racing line, the minimap —
// is answered from this one sampled line.
import { TRACK, TRACK_POINTS } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const points = TRACK_POINTS;
  const count = points.length;
  const samples = [];
  for (let i = 0; i < count; i += 1) {
    const p0 = points[(i - 1 + count) % count];
    const p1 = points[i];
    const p2 = points[(i + 1) % count];
    const p3 = points[(i + 2) % count];
    for (let s = 0; s < TRACK.samplesPerSegment; s += 1) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / TRACK.samplesPerSegment);
      samples.push({ x, y, angle: 0, dist: 0 });
    }
  }
  const total = samples.length;
  let length = 0;
  for (let i = 0; i < total; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % total];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    a.dist = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x);
    minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x);
    maxY = Math.max(maxY, s.y);
  }
  return {
    samples,
    total,
    length,
    bounds: { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY },
  };
}

/** The centreline sample nearest (x, y), searched in a window around `hint` so a car moving at speed never jumps across the loop. Returns { index, distance, lateral } where lateral is signed: positive is left of travel. */
export function nearestSample(track, x, y, hint) {
  const total = track.total;
  const window = 48;
  let best = hint;
  let bestDist = Infinity;
  let bestLateral = 0;
  for (let d = -window; d <= window; d += 1) {
    const i = (((hint + d) % total) + total) % total;
    const s = track.samples[i];
    const dx = x - s.x;
    const dy = y - s.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestDist) {
      bestDist = distSq;
      best = i;
      // Cross product of the tangent with the offset: sign tells which side of the line.
      bestLateral = -Math.sin(s.angle) * dx + Math.cos(s.angle) * dy;
    }
  }
  return { index: best, distance: Math.sqrt(bestDist), lateral: bestLateral };
}

/** The centreline point `ahead` pixels past sample `index`, with its tangent angle. */
export function pointAhead(track, index, ahead) {
  const spacing = track.length / track.total;
  const steps = Math.round(ahead / spacing);
  const i = (((index + steps) % track.total) + track.total) % track.total;
  return track.samples[i];
}

/** How sharply the track turns `ahead` pixels past `index`: the angle between the tangent here and there. A hairpin reads near PI; a straight reads near 0. */
export function turnAhead(track, index, ahead) {
  const here = track.samples[index];
  const there = pointAhead(track, index, ahead);
  let diff = there.angle - here.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return Math.abs(diff);
}

/** Where a car sits on the start grid: two rows of two, behind the start line, facing along it. */
export function gridSlot(track, slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const back = 34 + row * 62;
  const side = col === 0 ? -26 : 26;
  const start = track.samples[0];
  const behind = pointAhead(track, 0, -back);
  const x = behind.x + Math.cos(behind.angle + Math.PI / 2) * side;
  const y = behind.y + Math.sin(behind.angle + Math.PI / 2) * side;
  return { x, y, angle: start.angle };
}
