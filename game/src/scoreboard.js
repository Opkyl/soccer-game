// Golden Boot Derby — the scoreboard: the big broadcast bar (team names, score,
// clock), and the event banners (GOAL!, kickoff countdown, full time).
// One job: tell the viewer the state of the match, loud and legible.
import { CANVAS_W, MATCH_SECONDS } from './config.js';

export function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, game) {
  const w = 620;
  const h = 56;
  const x = (CANVAS_W - w) / 2;
  const y = 10;
  // Bar: dark glass with a gold edge, so it reads over the crowd.
  ctx.fillStyle = 'rgba(8, 14, 32, 0.88)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Blue side.
  ctx.fillStyle = '#3b82f6';
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 8, 150, h - 16, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('AZURE', x + 83, y + h / 2 + 1);
  // Red side.
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.roundRect(x + w - 158, y + 8, 150, h - 16, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CRIMSON', x + w - 83, y + h / 2 + 1);
  // Score, big.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${game.score.blue} — ${game.score.red}`, x + w / 2 - 52, y + h / 2 + 1);
  // Clock, big, in gold.
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(formatClock(game.clock), x + w / 2 + 92, y + h / 2 + 1);
  // Match label underneath, on a dark pill so it reads over the crowd.
  const label = 'GOLDEN BOOT DERBY  •  3:00  •  FIRST TO THE FINAL WHISTLE';
  ctx.font = 'bold 11px system-ui, sans-serif';
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = 'rgba(8, 14, 32, 0.8)';
  ctx.beginPath();
  ctx.roundRect(CANVAS_W / 2 - tw / 2 - 10, y + h + 4, tw + 20, 20, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(label, CANVAS_W / 2, y + h + 14);
}

export function drawGoalBanner(ctx, time) {
  const scale = 1 + Math.sin(time * 6) * 0.04;
  ctx.save();
  ctx.translate(CANVAS_W / 2, 300);
  ctx.scale(scale, scale);
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = '#facc15';
  ctx.fillText('GOAL!', 0, 0);
  ctx.restore();
}

export function drawCountdown(ctx, n) {
  ctx.font = 'bold 110px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(String(n), CANVAS_W / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(n), CANVAS_W / 2, 330);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.6)';
  ctx.fillRect(0, 0, CANVAS_W, 720);
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', CANVAS_W / 2, 320);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('Press P to resume  •  R to restart', CANVAS_W / 2, 380);
}

export { MATCH_SECONDS };
