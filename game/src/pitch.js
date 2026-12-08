// Golden Boot Derby — the stadium: night sky, stands, crowd, floodlights,
// the striped pitch with its markings, and both goals with net mesh.
// One job: draw the world the match is played in. No game logic.

// A tiny seeded random so the crowd looks the same every render.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

import { CANVAS_W, CANVAS_H, PITCH, GOAL_DEPTH, goalMouthTop, goalMouthBottom } from './config.js';

const CROWD_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#facc15', '#a78bfa'];

// Precompute the crowd once: rows of dots in the top and bottom stands.
function buildCrowd() {
  const rnd = mulberry32(20261208);
  const dots = [];
  for (let y = 10; y < 88; y += 11) {
    for (let x = 14; x < CANVAS_W - 10; x += 13) {
      if (rnd() < 0.12) continue; // a few empty seats
      dots.push({ x: x + rnd() * 6 - 3, y: y + rnd() * 4 - 2, c: CROWD_COLORS[(rnd() * CROWD_COLORS.length) | 0] });
    }
  }
  for (let y = 662; y < 714; y += 11) {
    for (let x = 14; x < CANVAS_W - 10; x += 13) {
      if (rnd() < 0.12) continue;
      dots.push({ x: x + rnd() * 6 - 3, y: y + rnd() * 4 - 2, c: CROWD_COLORS[(rnd() * CROWD_COLORS.length) | 0] });
    }
  }
  return dots;
}
const CROWD = buildCrowd();

export function drawStadium(ctx, time) {
  // Night sky.
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#0b1530');
  sky.addColorStop(0.45, '#12233f');
  sky.addColorStop(1, '#0a1128');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Floodlight glows in the four corners.
  for (const [fx, fy] of [[70, 26], [CANVAS_W - 70, 26], [70, CANVAS_H - 26], [CANVAS_W - 70, CANVAS_H - 26]]) {
    const glow = ctx.createRadialGradient(fx, fy, 4, fx, fy, 130);
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.55)');
    glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 130, fy - 130, 260, 260);
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(fx, fy, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Stands: dark bands top and bottom, then the crowd dots.
  ctx.fillStyle = '#1b2a4a';
  ctx.fillRect(0, 0, CANVAS_W, PITCH.y);
  ctx.fillRect(0, PITCH.y + PITCH.h, CANVAS_W, CANVAS_H - (PITCH.y + PITCH.h));
  ctx.fillStyle = '#24365e';
  ctx.fillRect(0, PITCH.y - 6, CANVAS_W, 6);
  ctx.fillRect(0, PITCH.y + PITCH.h, CANVAS_W, 6);
  for (const d of CROWD) {
    // A few fans wave: a gentle bob on a slow sine.
    const bob = Math.sin(time * 1.4 + d.x * 0.05 + d.y) > 0.92 ? -2 : 0;
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x, d.y + bob, 5, 6);
  }
}

export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Mowed stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e57' : '#2a8f4e';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  // Subtle vignette so the middle reads as the focal point.
  const vg = ctx.createRadialGradient(640, 372, 200, 640, 372, 720);
  vg.addColorStop(0, 'rgba(255,255,255,0.06)');
  vg.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = vg;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 80, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, goal boxes, penalty spots, corner arcs.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 150), y + (h - 300) / 2, 150, 300);
    ctx.strokeRect(Math.min(bx, bx + dir * 62), y + (h - 180) / 2, 62, 180);
    ctx.beginPath();
    ctx.arc(bx + dir * 108, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(bx + dir * 108, y + h / 2, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    const cy = side === 0 ? y : y + h;
    ctx.beginPath();
    ctx.arc(bx, cy, 12, side === 0 ? 0 : -Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    const cy2 = side === 0 ? y + h : y;
    ctx.beginPath();
    ctx.arc(bx, cy2, 12, side === 0 ? -Math.PI / 2 : Math.PI / 2, side === 0 ? 0 : Math.PI);
    ctx.stroke();
  }
}

export function drawGoals(ctx) {
  const { x, y, w, h } = PITCH;
  const top = goalMouthTop();
  const bottom = goalMouthBottom();
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const outward = side === 0 ? -1 : 1;
    const netX = side === 0 ? gx - GOAL_DEPTH : gx;
    // Net: white mesh on a dark backing, so the goal reads at a glance.
    ctx.fillStyle = 'rgba(10, 20, 40, 0.55)';
    ctx.fillRect(netX, top, GOAL_DEPTH, bottom - top);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let ny = top; ny <= bottom; ny += 10) {
      ctx.beginPath();
      ctx.moveTo(netX, ny);
      ctx.lineTo(netX + GOAL_DEPTH, ny);
      ctx.stroke();
    }
    for (let nx = netX; nx <= netX + GOAL_DEPTH; nx += 9) {
      ctx.beginPath();
      ctx.moveTo(nx, top);
      ctx.lineTo(nx, bottom);
      ctx.stroke();
    }
    // Frame and posts.
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx + outward * GOAL_DEPTH, top);
    ctx.lineTo(gx, top);
    ctx.lineTo(gx, bottom);
    ctx.lineTo(gx + outward * GOAL_DEPTH, bottom);
    ctx.stroke();
    for (const py of [top, bottom]) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(gx, py, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawScene(ctx, time) {
  drawStadium(ctx, time);
  drawPitch(ctx);
  drawGoals(ctx);
}
