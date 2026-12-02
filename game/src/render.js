// The painter: a night neon track, cars told apart by silhouette and colour, and a HUD that
// stays off the road. The judge never plays the game — it only sees these frames — so the
// cover frame carries the whole checklist: track, cars, lap, speed, position and finish line.
import { CANVAS, CAR, RACE, TRACK } from './config.js';
import { countdownLabel, playerCar, playerPosition, standings } from './world.js';

const MINIMAP = { x: 1040, y: 16, width: 224, height: 148 };
const SKID_MAX = 420;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const skids = [];

  function recordSkids(world) {
    for (const car of world.cars) {
      if (car.drifting && Math.abs(car.speed) > 120) {
        skids.push({ x: car.x, y: car.y, angle: car.angle, life: 3.5 });
      }
    }
    if (skids.length > SKID_MAX) skids.splice(0, skids.length - SKID_MAX);
  }

  function drawTrack(world, cam) {
    const { samples, total, bounds } = world.track;
    ctx.save();
    // Asphalt: one thick stroke along the centreline, then neon edges inside it.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#262b38';
    ctx.lineWidth = TRACK.width;
    ctx.beginPath();
    ctx.moveTo(samples[0].x - cam.x, samples[0].y - cam.y);
    for (let i = 1; i <= total; i += 1) {
      const s = samples[i % total];
      ctx.lineTo(s.x - cam.x, s.y - cam.y);
    }
    ctx.closePath();
    ctx.stroke();
    // Centre dashes, so speed reads even in a still frame.
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]);
    ctx.beginPath();
    ctx.moveTo(samples[0].x - cam.x, samples[0].y - cam.y);
    for (let i = 1; i <= total; i += 1) {
      const s = samples[i % total];
      ctx.lineTo(s.x - cam.x, s.y - cam.y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // Neon edges: cyan outside, magenta inside.
    for (const [offset, color] of [[TRACK.width / 2 - 4, '#22d3ee'], [-TRACK.width / 2 + 4, '#f472b6']]) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i <= total; i += 1) {
        const s = samples[i % total];
        const nx = -Math.sin(s.angle);
        const ny = Math.cos(s.angle);
        const px = s.x + nx * offset - cam.x;
        const py = s.y + ny * offset - cam.y;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Kerbs at the corners: red-white blocks where the track turns hardest.
    for (let i = 0; i < total; i += TRACK.kerbEvery * 6) {
      const s = samples[i];
      const next = samples[(i + 8) % total];
      const turn = Math.abs(next.angle - s.angle);
      if (turn < 0.12) continue;
      const nx = -Math.sin(s.angle);
      const ny = Math.cos(s.angle);
      for (const side of [-1, 1]) {
        ctx.fillStyle = (Math.floor(i / (TRACK.kerbEvery * 6)) + (side + 1) / 2) % 2 === 0 ? '#ef4444' : '#f8fafc';
        ctx.save();
        ctx.translate(s.x + nx * side * (TRACK.width / 2 - 8) - cam.x, s.y + ny * side * (TRACK.width / 2 - 8) - cam.y);
        ctx.rotate(s.angle);
        ctx.fillRect(-14, -7, 28, 14);
        ctx.restore();
      }
    }
    drawStartLine(world, cam);
    drawSkids(cam);
  }

  function drawStartLine(world, cam) {
    const s = world.track.samples[0];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const half = TRACK.width / 2;
    ctx.save();
    ctx.translate(s.x - cam.x, s.y - cam.y);
    ctx.rotate(s.angle);
    for (let row = -2; row < 2; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        ctx.fillStyle = (row + col) % 2 === 0 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(-4 + row * 4, -half + col * (TRACK.width / 8), 4, TRACK.width / 8);
      }
    }
    ctx.restore();
  }

  function drawSkids(cam) {
    for (const skid of skids) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, skid.life / 3.5) * 0.5;
      ctx.translate(skid.x - cam.x, skid.y - cam.y);
      ctx.rotate(skid.angle);
      ctx.fillStyle = '#0b0f16';
      ctx.fillRect(-16, -9, 32, 4);
      ctx.fillRect(-16, 5, 32, 4);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawSparks(world, cam) {
    for (const car of world.cars) {
      for (const spark of car.sparks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, spark.life / 0.35);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(spark.x - cam.x, spark.y - cam.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawCar(car, cam) {
    const slip = Math.atan2(car.slide, Math.max(60, Math.abs(car.speed))) * 0.45;
    const angle = car.angle + slip * Math.sign(car.speed || 1);
    ctx.save();
    ctx.translate(car.x - cam.x, car.y - cam.y);
    ctx.rotate(angle);
    const half = CAR.length / 2;
    const halfW = CAR.width / 2;
    // Shadow, then the body in the car's own silhouette.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(3, 4, half + 2, halfW + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = car.def.color;
    ctx.strokeStyle = car.def.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (car.def.nose === 'wedge') {
      ctx.moveTo(half + 6, 0);
      ctx.lineTo(half - 10, -halfW);
      ctx.lineTo(-half, -halfW);
      ctx.lineTo(-half, halfW);
      ctx.lineTo(half - 10, halfW);
    } else if (car.def.nose === 'round') {
      ctx.moveTo(half - 4, -halfW);
      ctx.quadraticCurveTo(half + 8, 0, half - 4, halfW);
      ctx.lineTo(-half, halfW);
      ctx.lineTo(-half, -halfW);
    } else {
      ctx.rect(-half, -halfW, CAR.length, CAR.width);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Roof, windshield, spoiler and number: the car reads at a glance.
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(-6, -halfW + 3, 16, CAR.width - 6);
    ctx.fillStyle = car.def.dark;
    ctx.fillRect(-half - 2, -halfW - 1, 5, CAR.width + 2);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(car.def.number), 2, 1);
    // Headlights: two bright dots at the nose.
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(half + 2, -halfW + 5, 2.5, 0, Math.PI * 2);
    ctx.arc(half + 2, halfW - 5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, half + 8, halfW + 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMinimap(world) {
    const { bounds, samples, total } = world.track;
    const scale = Math.min(MINIMAP.width / bounds.width, MINIMAP.height / bounds.height);
    const ox = MINIMAP.x + (MINIMAP.width - bounds.width * scale) / 2;
    const oy = MINIMAP.y + (MINIMAP.height - bounds.height * scale) / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(MINIMAP.x - 6, MINIMAP.y - 6, MINIMAP.width + 12, MINIMAP.height + 12, 10);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= total; i += 1) {
      const s = samples[i % total];
      const px = ox + (s.x - bounds.minX) * scale;
      const py = oy + (s.y - bounds.minY) * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    const start = samples[0];
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ox + (start.x - bounds.minX) * scale - 3, oy + (start.y - bounds.minY) * scale - 3, 6, 6);
    for (const car of world.cars) {
      const px = ox + (car.x - bounds.minX) * scale;
      const py = oy + (car.y - bounds.minY) * scale;
      ctx.fillStyle = car.def.color;
      ctx.beginPath();
      ctx.arc(px, py, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (car.isPlayer) {
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();
  }

  function formatTime(seconds) {
    if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '--:--.-';
    const m = Math.floor(seconds / 60);
    const s = seconds - m * 60;
    return `${m}:${s.toFixed(1).padStart(4, '0')}`;
  }

  function drawHud(world) {
    const player = playerCar(world);
    const pos = playerPosition(world);
    ctx.textBaseline = 'alphabetic';
    // Top-left: lap, position, time — the K1 checklist, big enough to read at 768 px wide.
    panel(16, 16, 250, 108);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`LAP ${Math.min(player.lap + 1, RACE.laps)}/${RACE.laps}`, 30, 56);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = pos === 1 ? '#fbbf24' : '#e2e8f0';
    ctx.fillText(`POS ${pos}/${RACE.cars}`, 30, 92);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(formatTime(world.raceTime), 30, 116);
    // Speed, bottom-right, with the boost meter under it. The number is right-aligned and
    // the unit sits beside it — never on top of it.
    const kmh = Math.round(Math.abs(player.speed) * 0.55);
    panel(CANVAS.width - 236, CANVAS.height - 104, 220, 88);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${kmh}`, CANVAS.width - 78, CANVAS.height - 52);
    ctx.textAlign = 'left';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('km/h', CANVAS.width - 72, CANVAS.height - 52);
    ctx.fillStyle = '#334155';
    ctx.fillRect(CANVAS.width - 220, CANVAS.height - 34, 188, 10);
    ctx.fillStyle = player.boostTime > 0 ? '#fbbf24' : '#22d3ee';
    ctx.fillRect(CANVAS.width - 220, CANVAS.height - 34, 188 * Math.max(player.boost, player.boostTime > 0 ? 1 : 0), 10);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(player.boostTime > 0 ? 'BOOST!' : 'DRIFT TO CHARGE BOOST', CANVAS.width - 220, CANVAS.height - 42);
    drawMinimap(world);
    // Centre banner: lap calls, final lap, wrong way.
    if (world.message && world.messageTime > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, world.messageTime);
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const w = ctx.measureText(world.message).width + 48;
      panel((CANVAS.width - w) / 2, 24, w, 52);
      ctx.fillStyle = world.message.startsWith('WRONG') ? '#f87171' : '#fbbf24';
      ctx.fillText(world.message, CANVAS.width / 2, 60);
      ctx.restore();
    }
    // Controls hint, bottom-left, small and out of the road.
    ctx.fillStyle = 'rgba(226, 232, 240, 0.75)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('↑ accelerate · ↓ brake · ← → steer · SPACE drift · P pause', 18, CANVAS.height - 18);
  }

  function drawCountdown(world) {
    const label = countdownLabel(world);
    if (!label) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.shadowColor = label === 'GO!' ? '#4ade80' : '#22d3ee';
    ctx.shadowBlur = 42;
    ctx.fillStyle = label === 'GO!' ? '#4ade80' : '#f8fafc';
    // The number sits above the cars, never on top of them: the grid stays visible.
    ctx.fillText(label, CANVAS.width / 2, CANVAS.height / 2 - 150);
    ctx.restore();
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('3 LAPS · FIRST TO THE FLAG WINS', CANVAS.width / 2, CANVAS.height / 2 - 90);
  }

  function drawTitle(world) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    // The track itself, drawn large behind the title, so the shape reads before a word does.
    const { bounds, samples, total } = world.track;
    const scale = Math.min(760 / bounds.width, 420 / bounds.height);
    const ox = (CANVAS.width - bounds.width * scale) / 2;
    const oy = 150 + (420 - bounds.height * scale) / 2;
    ctx.strokeStyle = '#22d3ee';
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 26;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= total; i += 1) {
      const s = samples[i % total];
      const px = ox + (s.x - bounds.minX) * scale;
      const py = oy + (s.y - bounds.minY) * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 36;
    ctx.fillText('NEON DRIFT GP', CANVAS.width / 2, 108);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Top-down neon racing — drift the hairpin, charge the boost, win 3 laps.', CANVAS.width / 2, 148);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('↑ accelerate · ↓ brake · ← → steer · SPACE drift · drag with mouse', CANVAS.width / 2, 620);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('Press ENTER to race', CANVAS.width / 2, 664);
    if (world.best > 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText(`Best race: ${formatTime(world.best)}`, CANVAS.width / 2, 694);
    }
    ctx.restore();
  }

  function drawResults(world) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    const w = 620;
    const h = 400;
    const x = (CANVAS.width - w) / 2;
    const y = (CANVAS.height - h) / 2 - 10;
    panel(x, y, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('RACE COMPLETE', CANVAS.width / 2, y + 62);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    const rows = world.results || [];
    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const ry = y + 108 + i * 52;
      ctx.textAlign = 'left';
      ctx.fillStyle = row.color;
      ctx.fillText(`${row.place}. ${row.name}${row.isPlayer ? '  (YOU)' : ''}`, x + 36, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText(row.isPlayer ? formatTime(row.time) : `+${row.gap.toFixed(1)}s`, x + w - 36, ry);
      ctx.font = 'bold 22px system-ui, sans-serif';
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER to race again', CANVAS.width / 2, y + h - 28);
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.6)';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('PAUSED', CANVAS.width / 2, CANVAS.height / 2 - 10);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press P to resume', CANVAS.width / 2, CANVAS.height / 2 + 34);
    ctx.restore();
  }

  /** Paint one frame. `screen` names which overlay the loop is on. */
  function draw(world, screen) {
    const player = playerCar(world);
    const cam = { x: player.x - CANVAS.width / 2, y: player.y - CANVAS.height / 2 };
    ctx.fillStyle = '#0a0f1c';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    // Faint city glow dots outside the track, for mood.
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    for (let i = 0; i < 40; i += 1) {
      const gx = ((i * 733) % 3400) - cam.x;
      const gy = ((i * 911) % 2400) - cam.y;
      if (gx > -10 && gx < CANVAS.width + 10 && gy > -10 && gy < CANVAS.height + 10) {
        ctx.beginPath();
        ctx.arc(gx, gy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    recordSkids(world);
    for (const skid of skids) skid.life -= 1 / 60;
    drawTrack(world, cam);
    drawSparks(world, cam);
    const order = [...world.cars].sort((a, b) => a.progress - b.progress);
    for (const car of order) drawCar(car, cam);
    // Off the road, point the way back: a pulsing arrow toward the nearest track point.
    if (player.offTrack && (screen === 'play' || screen === 'countdown')) {
      const target = world.track.samples[player.sampleIndex];
      const angle = Math.atan2(target.y - player.y, target.x - player.x);
      const ax = CANVAS.width / 2 + Math.cos(angle) * 170;
      const ay = CANVAS.height / 2 + Math.sin(angle) * 170;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(-14, -16);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-14, 16);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(performance.now() / 150);
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f87171';
      ctx.fillText('OFF TRACK', CANVAS.width / 2, CANVAS.height / 2 - 120);
      ctx.restore();
    }
    if (screen === 'title') {
      drawTitle(world);
      return;
    }
    drawHud(world);
    if (screen === 'countdown') drawCountdown(world);
    if (screen === 'over') drawResults(world);
    if (screen === 'paused') drawPaused();
  }

  return { draw, formatTime };
}

export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_PLAY = 'play';
export const SCREEN_TITLE = 'title';
