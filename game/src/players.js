// Golden Boot Derby — the players: movement, sprint and stamina, and how a
// player is drawn (kit, number, shadow, controlled ring). One job: a footballer.
import { PLAYER_R, WALK_SPEED, SPRINT_SPEED, DRIBBLE_FACTOR, STAMINA_MAX, STAMINA_DRAIN, STAMINA_REGEN, PITCH } from './config.js';

export class Player {
  constructor(team, def, x, y) {
    this.team = team; // 'blue' | 'red'
    this.name = def.name;
    this.num = def.num;
    this.role = def.role; // 'gk' | 'def' | 'mid' | 'fwd'
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.faceX = team === 'blue' ? 1 : -1; // which way the player is looking
    this.faceY = 0;
    this.stamina = STAMINA_MAX;
    this.sprinting = false;
    this.tackleAt = -99; // last tackle time, for the cooldown
    this.homeX = x; // formation spot, the AI drifts back to it
    this.homeY = y;
    this.hasBall = false;
    this.diveT = 0; // goalkeeper dive timer, > 0 while lunging
    this.diveX = 0;
    this.diveY = 0;
    this.diveAt = 0; // when a planned dive starts (reaction delay)
    this.divePending = null; // { x, y } the keeper will lunge at, or null
  }

  // Move toward (mx, my) at up to `speed` px/s. Returns nothing; sets velocity.
  steer(mx, my, speed, dt) {
    const dx = mx - this.x;
    const dy = my - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) {
      this.vx = 0;
      this.vy = 0;
      return;
    }
    const s = Math.min(speed, d / Math.max(dt, 0.001));
    this.vx = (dx / d) * s;
    this.vy = (dy / d) * s;
    if (Math.abs(dx) > 4) this.faceX = dx > 0 ? 1 : -1;
    this.faceY = Math.max(-1, Math.min(1, dy / d));
  }

  // Apply one frame of movement from a raw input direction (-1..1 each axis).
  // Handles sprint, stamina and dribbling slowdown.
  move(ix, iy, wantSprint, dt, time) {
    const mag = Math.hypot(ix, iy);
    let speed = WALK_SPEED;
    this.sprinting = false;
    if (wantSprint && mag > 0.1 && this.stamina > 12) {
      speed = SPRINT_SPEED;
      this.sprinting = true;
      this.stamina = Math.max(0, this.stamina - STAMINA_DRAIN * dt);
    } else {
      this.stamina = Math.min(STAMINA_MAX, this.stamina + STAMINA_REGEN * dt);
    }
    if (this.hasBall) speed *= DRIBBLE_FACTOR;
    if (mag > 0.01) {
      const nx = ix / Math.max(1, mag);
      const ny = iy / Math.max(1, mag);
      this.vx = nx * speed;
      this.vy = ny * speed;
      if (Math.abs(nx) > 0.2) this.faceX = nx > 0 ? 1 : -1;
      this.faceY = ny;
    } else {
      this.vx = 0;
      this.vy = 0;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Stay on the pitch (goalkeepers may step a little into their net mouth).
    const margin = this.role === 'gk' ? 30 : PLAYER_R;
    this.x = Math.max(PITCH.x - margin + PLAYER_R, Math.min(PITCH.x + PITCH.w + margin - PLAYER_R, this.x));
    this.y = Math.max(PITCH.y + PLAYER_R, Math.min(PITCH.y + PITCH.h - PLAYER_R, this.y));
    void time;
  }

  // Goalkeeper lunge: a short burst toward (tx, ty).
  dive(tx, ty) {
    this.diveT = 0.45;
    this.diveX = tx;
    this.diveY = ty;
  }

  updateDive(dt) {
    if (this.diveT <= 0) return;
    this.diveT -= dt;
    const dx = this.diveX - this.x;
    const dy = this.diveY - this.y;
    const d = Math.hypot(dx, dy);
    if (d > 2) {
      this.x += (dx / d) * 420 * dt;
      this.y += (dy / d) * 420 * dt;
    }
  }

  draw(ctx, team, controlled, time) {
    // Shadow on the grass.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(this.x + 3, this.y + PLAYER_R - 2, PLAYER_R - 2, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled player: a gold ring and a little arrow so the eye finds them.
    if (controlled) {
      const pulse = 1 + Math.sin(time * 5) * 0.08;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, (PLAYER_R + 5) * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y - PLAYER_R - 12);
      ctx.lineTo(this.x - 6, this.y - PLAYER_R - 21);
      ctx.lineTo(this.x + 6, this.y - PLAYER_R - 21);
      ctx.closePath();
      ctx.fill();
    }
    // Shirt: a circle with a darker band, then the number.
    ctx.fillStyle = team.kit;
    ctx.beginPath();
    ctx.arc(this.x, this.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.kitDark;
    ctx.beginPath();
    ctx.arc(this.x, this.y + 4, PLAYER_R - 1, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.x, this.y, PLAYER_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = team.trim;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.num), this.x, this.y - 1);
    // Stamina bar under the controlled player.
    if (controlled) {
      const w = 30;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(this.x - w / 2, this.y + PLAYER_R + 5, w, 5);
      ctx.fillStyle = this.stamina > 30 ? '#4ade80' : '#f87171';
      ctx.fillRect(this.x - w / 2, this.y + PLAYER_R + 5, (w * this.stamina) / STAMINA_MAX, 5);
    }
  }
}

// Formation spots for a 5-a-side team at kickoff. `attack` is +1 when the team
// attacks the right-hand goal. Spots are fractions of the pitch from the team's
// own goal line, mirrored for the away side.
export function formationSpots(attack, index) {
  const { x, y, w, h } = PITCH;
  const spots = [
    [0.06, 0.5], // gk
    [0.28, 0.24], // def
    [0.46, 0.62], // mid
    [0.62, 0.3], // fwd
    [0.62, 0.7], // fwd
  ];
  const [fx, fy] = spots[index];
  const px = attack === 1 ? x + fx * w : x + (1 - fx) * w;
  return { x: px, y: y + fy * h };
}
