// Golden Boot Derby — particles: goal confetti, the goal flash ring, dust
// puffs from hard kicks, and screen shake. One job: the celebration.
// Pure math and drawing; no game logic.
import { CANVAS_W, CANVAS_H } from './config.js';

const CONFETTI_COLORS = ['#facc15', '#f87171', '#60a5fa', '#34d399', '#f472b6', '#ffffff'];

export class Particles {
  constructor() {
    this.confetti = [];
    this.rings = [];
    this.dust = [];
    this.shakeT = 0;
    this.shakeMag = 0;
  }

  burst(x, y, n = 120) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 320;
      this.confetti.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 160,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 12,
        w: 5 + Math.random() * 6,
        h: 3 + Math.random() * 5,
        c: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
        life: 1.6 + Math.random() * 0.8,
      });
    }
  }

  ring(x, y) {
    this.rings.push({ x, y, r: 12, max: 260, life: 0.6 });
  }

  puff(x, y, n = 8) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      this.dust.push({
        x,
        y,
        vx: Math.cos(a) * 40,
        vy: Math.sin(a) * 30 - 10,
        r: 3 + Math.random() * 5,
        life: 0.5,
      });
    }
  }

  shake(mag, seconds) {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeT = Math.max(this.shakeT, seconds);
  }

  // Offset to apply to the whole scene while shaking.
  shakeOffset() {
    if (this.shakeT <= 0) return { x: 0, y: 0 };
    const m = this.shakeMag * (this.shakeT / 0.5);
    return { x: (Math.random() - 0.5) * m, y: (Math.random() - 0.5) * m };
  }

  step(dt) {
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      if (this.shakeT <= 0) this.shakeMag = 0;
    }
    for (const c of this.confetti) {
      c.vy += 420 * dt; // confetti falls
      c.vx *= 1 - 0.6 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < CANVAS_H + 20);
    for (const r of this.rings) {
      r.r += 520 * dt;
      r.life -= dt;
    }
    this.rings = this.rings.filter((r) => r.life > 0 && r.r < r.max);
    for (const d of this.dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.r += 14 * dt;
      d.life -= dt;
    }
    this.dust = this.dust.filter((d) => d.life > 0);
  }

  draw(ctx) {
    for (const d of this.dust) {
      ctx.fillStyle = `rgba(214, 196, 160, ${Math.max(0, d.life * 1.4)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const r of this.rings) {
      ctx.strokeStyle = `rgba(250, 204, 21, ${Math.max(0, r.life)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const c of this.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
      ctx.fillStyle = c.c;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  get active() {
    return this.confetti.length + this.rings.length + this.dust.length;
  }
}

export { CANVAS_W };
