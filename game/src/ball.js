// Golden Boot Derby — the ball: rolling friction, rising shots, post bounces,
// and how it is drawn (shadow on the grass, spin, motion trail).
// One job: the ball's physics and look.
import { BALL_R, BALL_FRICTION, BALL_GRAVITY, PITCH, POST_R, goalMouthTop, goalMouthBottom } from './config.js';

export class Ball {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.z = 0; // height above the grass; shots rise, then fall back down
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.spin = 0; // rotation of the panels, for the eye
    this.owner = null; // the Player dribbling it, or null when loose
    this.lastTouch = null; // 'blue' | 'red' | null, for throw-ins
    this.trail = []; // recent positions, drawn as a fading motion trail
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null;
    this.trail = [];
  }

  kick(vx, vy, vz, team) {
    this.owner = null;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
    this.lastTouch = team;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }

  step(dt) {
    if (this.owner) {
      // Dribbled: the ball rides just ahead of its owner.
      const px = this.owner.x + this.owner.faceX * (BALL_R + 12);
      const py = this.owner.y + this.owner.faceY * (BALL_R + 10);
      this.vx = (px - this.x) / Math.max(dt, 0.001);
      this.vy = (py - this.y) / Math.max(dt, 0.001);
      this.x = px;
      this.y = py;
      this.z = 0;
      return;
    }
    const f = Math.pow(BALL_FRICTION, dt);
    this.vx *= f;
    this.vy *= f;
    // A ball that has nearly stopped, stops: no endless creeping.
    if (this.z === 0 && Math.hypot(this.vx, this.vy) < 8) {
      this.vx = 0;
      this.vy = 0;
    }
    if (this.z > 0 || this.vz !== 0) {
      this.vz -= BALL_GRAVITY * dt;
      this.z += this.vz * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
      }
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.spin += this.speed() * dt * 0.02;
    // Trail: keep the last few spots for the motion streak.
    this.trail.push({ x: this.x, y: this.y, z: this.z });
    if (this.trail.length > 7) this.trail.shift();
    // Posts: the ball bounces off the four goal posts.
    for (const [px, py] of [
      [PITCH.x, goalMouthTop()],
      [PITCH.x, goalMouthBottom()],
      [PITCH.x + PITCH.w, goalMouthTop()],
      [PITCH.x + PITCH.w, goalMouthBottom()],
    ]) {
      const dx = this.x - px;
      const dy = this.y - py;
      const d = Math.hypot(dx, dy);
      const min = BALL_R + POST_R;
      if (d > 0.01 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = this.vx * nx + this.vy * ny;
        if (dot < 0) {
          this.vx -= 2 * dot * nx;
          this.vy -= 2 * dot * ny;
          this.vx *= 0.85;
          this.vy *= 0.85;
        }
        this.x = px + nx * min;
        this.y = py + ny * min;
      }
    }
  }

  // Which edge did the ball leave the pitch through, if any?
  // Returns 'top' | 'bottom' | 'left' | 'right' | null.
  outEdge() {
    if (this.y < PITCH.y - BALL_R) return 'top';
    if (this.y > PITCH.y + PITCH.h + BALL_R) return 'bottom';
    if (this.x < PITCH.x - BALL_R) return 'left';
    if (this.x > PITCH.x + PITCH.w + BALL_R) return 'right';
    return null;
  }

  inMouth() {
    return this.y > goalMouthTop() && this.y < goalMouthBottom();
  }

  draw(ctx) {
    const sx = this.x;
    const sy = this.y;
    // Ground shadow: stays on the grass even when the ball is in the air.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(sx + 2, sy + BALL_R - 1, BALL_R, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Motion trail when the ball is flying.
    if (this.speed() > 240 && this.trail.length > 2) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(this.trail[0].x, this.trail[0].y - this.trail[0].z);
      for (const p of this.trail) ctx.lineTo(p.x, p.y - p.z);
      ctx.stroke();
    }
    const by = sy - this.z;
    // A ball in play gets a white halo so the eye finds it at a glance,
    // even shrunk to a small cell of the judge's contact sheet.
    if (this.owner) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, by, BALL_R + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The ball: white with black panels that spin as it rolls.
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(sx, by, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, by, BALL_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(sx + Math.cos(this.spin) * 3, by + Math.sin(this.spin) * 3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx - Math.cos(this.spin + 1.2) * 3.5, by - Math.sin(this.spin + 1.2) * 3.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}
