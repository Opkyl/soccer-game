// Golden Boot Derby — the match: state machine (menu, countdown, playing,
// goal, full time), possession and tackles, passing and shooting, goals,
// throw-ins and goal kicks, kickoffs, scorers, and rendering.
// One job: run the match. Drawing the world lives in pitch.js, the
// scoreboard in scoreboard.js, the brains in ai.js.
import {
  CANVAS_W, CANVAS_H, PITCH, MATCH_SECONDS, COUNTDOWN_SECONDS,
  GOAL_CELEBRATION_SECONDS, RESTART_PAUSE_SECONDS, BALL_CONTROL_DIST,
  BALL_CONTROL_HEIGHT, TACKLE_DIST, TACKLE_COOLDOWN, DIFFICULTY, TEAMS,
  SHOT_BASE_SPEED, SHOT_EXTRA_SPEED, SHOT_RISE, PASS_SPEED,
  pitchCenterX, pitchCenterY, goalMouthTop, goalMouthBottom,
} from './config.js';
import { Player, formationSpots } from './players.js';
import { Ball } from './ball.js';
import { updateAI, pickControlled, bestPassTarget } from './ai.js';
import { drawScene } from './pitch.js';
import { drawScoreboard, drawGoalBanner, drawCountdown, drawPaused, formatClock } from './scoreboard.js';
import { Input } from './input.js';
import { SoundFX } from './audio.js';
import { Particles } from './particles.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas ?? null;
    this.input = new Input();
    this.sfx = new SoundFX();
    this.particles = new Particles();
    this.difficultyKey = 'normal';
    this.difficulty = DIFFICULTY.normal;
    this.state = 'menu';
    this.stateT = 0;
    this.time = 0;
    this.clock = MATCH_SECONDS;
    this.score = { blue: 0, red: 0 };
    this.scorers = []; // { team, name, minute }
    this.blue = [];
    this.red = [];
    this.ball = new Ball(pitchCenterX(), pitchCenterY());
    this.controlled = null;
    this.freezeT = 0;
    this.countdownT = 0;
    this.goalText = '';
    this.goalScorer = '';
    this._zHeld = false;
    this._chargeT = 0;
    this._mouseHeld = false;
    this._mouseChargeT = 0;
    this._ownerSince = 0;
    this._lastSwitchCheck = 0;
    this.resetPositions('blue');
    if (canvas) this.input.attach(canvas);
  }

  resetPositions(kickoffTeam) {
    this.blue = TEAMS.blue.players.map((def, i) => {
      const s = formationSpots(1, i);
      return new Player('blue', def, s.x, s.y);
    });
    this.red = TEAMS.red.players.map((def, i) => {
      const s = formationSpots(-1, i);
      return new Player('red', def, s.x, s.y);
    });
    const kickers = kickoffTeam === 'blue' ? this.blue : this.red;
    const kicker = kickers.find((p) => p.role === 'fwd') ?? kickers[0];
    this.ball.reset(pitchCenterX(), pitchCenterY());
    this.ball.owner = kicker;
    this.ball.lastTouch = kickoffTeam;
    kicker.hasBall = true;
    this._ownerSince = this.time;
    this.controlled = kickoffTeam === 'blue' ? kicker : pickControlled(this);
  }

  start(difficultyKey) {
    this.difficultyKey = difficultyKey;
    this.difficulty = DIFFICULTY[difficultyKey];
    this.score = { blue: 0, red: 0 };
    this.scorers = [];
    this.clock = MATCH_SECONDS;
    this.resetPositions('blue');
    this.state = 'countdown';
    this.countdownT = COUNTDOWN_SECONDS;
    this.stateT = 0;
    this.input.clearEdges();
    this.sfx.whistle(false);
  }

  restart() {
    this.start(this.difficultyKey);
  }

  minute() {
    return Math.floor((1 - this.clock / MATCH_SECONDS) * 90) + 1;
  }

  // --- passing and shooting (called by the human and by ai.js) ---

  passBall(passer, target) {
    if (!target || target === passer) return;
    const dx = target.x - passer.x;
    const dy = target.y - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    // Lead the receiver a little so the ball meets them running.
    const lead = 0.22;
    const tx = target.x + target.vx * lead;
    const ty = target.y + target.vy * lead;
    const ax = tx - passer.x;
    const ay = ty - passer.y;
    const ad = Math.hypot(ax, ay) || 1;
    this.ball.kick((ax / ad) * PASS_SPEED, (ay / ad) * PASS_SPEED, 0, passer.team);
    this.ball.lastTouch = passer.team;
    this._lastShooterName = passer.name;
    passer.hasBall = false;
    this.sfx.kick(0.35);
    this.particles.puff(this.ball.x, this.ball.y, 5);
  }

  passTowardPoint(passer, x, y) {
    const mates = (passer.team === 'blue' ? this.blue : this.red).filter((p) => p !== passer && p.role !== 'gk');
    if (mates.length === 0) return;
    const dx = x - passer.x;
    const dy = y - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const mx = m.x - passer.x;
      const my = m.y - passer.y;
      const md = Math.hypot(mx, my) || 1;
      const cos = (dx * mx + dy * my) / (d * md);
      const score = cos * 2 - md / 400;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    this.passBall(passer, best ?? mates[0]);
  }

  shootBall(shooter, vx, vy, vz) {
    this.ball.kick(vx, vy, vz, shooter.team);
    this.ball.lastTouch = shooter.team;
    this._lastShooterName = shooter.name;
    shooter.hasBall = false;
    this.sfx.kick(0.9);
    this.particles.puff(this.ball.x, this.ball.y, 10);
  }

  shootAtGoal(shooter, power) {
    const attackRight = shooter.team === 'blue';
    const gx = attackRight ? PITCH.x + PITCH.w : PITCH.x;
    // Aim at the far corner from the shooter's lane, with a little error.
    const corner = shooter.y < pitchCenterY() ? goalMouthBottom() - 18 : goalMouthTop() + 18;
    const gy = corner + (Math.random() - 0.5) * 24;
    const dx = gx - shooter.x;
    const dy = gy - shooter.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = SHOT_BASE_SPEED + SHOT_EXTRA_SPEED * power;
    this.shootBall(shooter, (dx / d) * speed, (dy / d) * speed, SHOT_RISE * power);
  }

  // --- goals, restarts, kickoffs ---

  onGoal(scoringTeam, scorerName) {
    this.score[scoringTeam] += 1;
    this.scorers.push({ team: scoringTeam, name: scorerName, minute: this.minute() });
    this.goalScorer = scorerName;
    this.goalText = scoringTeam === 'blue' ? 'AZURE SCORES!' : 'CRIMSON SCORES!';
    this.lastConceded = scoringTeam === 'blue' ? 'red' : 'blue';
    this.state = 'goal';
    this.stateT = 0;
    const gx = scoringTeam === 'blue' ? PITCH.x + PITCH.w : PITCH.x;
    this.particles.burst(gx, pitchCenterY(), 140);
    this.particles.ring(gx, pitchCenterY());
    this.particles.shake(9, 0.5);
    this.sfx.cheer();
  }

  kickoff(team) {
    this.resetPositions(team);
    this.state = 'countdown';
    this.countdownT = 1.6;
    this.stateT = 0;
  }

  goalKick(defendingTeam) {
    // Defending team's goalkeeper takes it from the penalty spot.
    const gk = (defendingTeam === 'blue' ? this.blue : this.red).find((p) => p.role === 'gk');
    const gx = defendingTeam === 'blue' ? PITCH.x + 108 : PITCH.x + PITCH.w - 108;
    this.ball.reset(gx, pitchCenterY());
    this.ball.owner = gk;
    this.ball.lastTouch = defendingTeam;
    gk.x = gx;
    gk.y = pitchCenterY();
    gk.hasBall = true;
    this._ownerSince = this.time;
    if (defendingTeam === 'blue') this.controlled = gk;
    this.freezeT = RESTART_PAUSE_SECONDS;
  }

  throwIn(team, x, y) {
    const taker = (team === 'blue' ? this.blue : this.red)
      .filter((p) => p.role !== 'gk')
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    this.ball.reset(clamp(x, PITCH.x + 10, PITCH.x + PITCH.w - 10), clamp(y, PITCH.y + 10, PITCH.y + PITCH.h - 10));
    this.ball.owner = taker;
    this.ball.lastTouch = team;
    taker.x = this.ball.x;
    taker.y = this.ball.y;
    taker.hasBall = true;
    this._ownerSince = this.time;
    if (team === 'blue') this.controlled = taker;
    this.freezeT = RESTART_PAUSE_SECONDS;
  }

  fullTime() {
    this.state = 'fulltime';
    this.stateT = 0;
    this.sfx.whistle(true);
    this.sfx.roar(true);
  }

  // --- per-frame update ---

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    this.particles.step(dt);
    this.input.wasPressed('KeyM') && this.sfx.toggleMute();

    switch (this.state) {
      case 'menu': {
        if (this.input.wasPressed('Digit1')) { this.difficultyKey = 'easy'; this.sfx.click(); }
        if (this.input.wasPressed('Digit2')) { this.difficultyKey = 'normal'; this.sfx.click(); }
        if (this.input.wasPressed('Digit3')) { this.difficultyKey = 'hard'; this.sfx.click(); }
        if (this.input.wasPressed('Enter') || this.input.wasPressed('Space') || this.input.wasClicked()) {
          this.start(this.difficultyKey);
        }
        break;
      }
      case 'countdown': {
        this.countdownT -= dt;
        if (this.input.wasPressed('KeyR')) {
          this.restart();
          break;
        }
        if (this.countdownT <= 0) {
          this.state = 'playing';
          this.stateT = 0;
          this.sfx.whistle(false);
        }
        break;
      }
      case 'playing': {
        this.updatePlaying(dt);
        break;
      }
      case 'goal': {
        this.stateT += dt;
        if (this.input.wasPressed('KeyR')) {
          this.restart();
          break;
        }
        if (this.stateT > GOAL_CELEBRATION_SECONDS) {
          // The team that conceded kicks off.
          this.kickoff(this.lastConceded ?? 'red');
        }
        break;
      }
      case 'fulltime': {
        if (this.input.wasPressed('KeyR') || this.input.wasPressed('Enter')) this.restart();
        break;
      }
      case 'paused': {
        if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape')) {
          this.state = 'playing';
          this.input.clearEdges();
        } else if (this.input.wasPressed('KeyR')) {
          this.restart();
        }
        break;
      }
      default:
        break;
    }
  }

  updatePlaying(dt) {
    this.stateT += dt;
    if (this.input.wasPressed('KeyP') || this.input.wasPressed('Escape')) {
      this.state = 'paused';
      this.input.clearEdges();
      return;
    }
    if (this.input.wasPressed('KeyR')) {
      this.restart();
      return;
    }
    if (this.freezeT > 0) {
      this.freezeT -= dt;
      return;
    }
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      this.fullTime();
      return;
    }

    // --- human control ---
    const me = this.controlled;
    if (me) {
      const mv = this.input.moveVector();
      me.move(mv.x, mv.y, this.input.sprint, dt, this.time);
      // Pass: X key, or a quick mouse click toward a teammate.
      if (this.input.wasPressed('KeyX')) {
        if (this.ball.owner === me) this.passBall(me, bestPassTarget(this, me));
      }
      if (this.input.wasClicked() && !this._mouseHeld) {
        if (this.ball.owner === me) this.passTowardPoint(me, this.input.mouseX, this.input.mouseY);
      }
      // Shot: hold Z (or the mouse button) to charge, release to shoot.
      const zHeld = this.input.keys.has('KeyZ');
      if (zHeld && this.ball.owner === me) this._chargeT = Math.min(0.9, this._chargeT + dt);
      if (this._zHeld && !zHeld && this.ball.owner === me && this._chargeT > 0.05) {
        this.shootAtGoal(me, 0.35 + 0.65 * (this._chargeT / 0.9));
      }
      if (!zHeld) this._chargeT = 0;
      this._zHeld = zHeld;
      const mouseHeld = this.input.mouseDown;
      if (mouseHeld && this.ball.owner === me) this._mouseChargeT = Math.min(0.9, this._mouseChargeT + dt);
      if (this._mouseHeld && !mouseHeld && this.ball.owner === me && this._mouseChargeT > 0.25) {
        this.shootAtGoal(me, 0.35 + 0.65 * (this._mouseChargeT / 0.9));
      }
      if (!mouseHeld) this._mouseChargeT = 0;
      this._mouseHeld = mouseHeld;
    }

    // --- AI ---
    updateAI(this, dt);

    // --- ball ---
    this.ball.step(dt);

    // --- tackles: an opponent close to the carrier knocks the ball loose ---
    if (this.ball.owner) {
      const owner = this.ball.owner;
      const foes = owner.team === 'blue' ? this.red : this.blue;
      for (const foe of foes) {
        if (foe.role === 'gk' && foe.diveT > 0) continue;
        if (Math.hypot(foe.x - this.ball.x, foe.y - this.ball.y) < TACKLE_DIST && this.time - foe.tackleAt > TACKLE_COOLDOWN) {
          foe.tackleAt = this.time;
          owner.tackleAt = this.time;
          const dx = this.ball.x - foe.x;
          const dy = this.ball.y - foe.y;
          const d = Math.hypot(dx, dy) || 1;
          this.ball.owner = null;
          owner.hasBall = false;
          this.ball.kick((dx / d) * 130, (dy / d) * 130, 0, foe.team);
          this._lastShooterName = foe.name;
          this.sfx.kick(0.25);
          break;
        }
      }
    }

    // --- pickups: the nearest player traps a loose ball ---
    if (!this.ball.owner && this.ball.z < BALL_CONTROL_HEIGHT) {
      let best = null;
      let bd = Infinity;
      for (const p of [...this.blue, ...this.red]) {
        if (this.time - p.tackleAt < TACKLE_COOLDOWN) continue;
        const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
        if (d < BALL_CONTROL_DIST && d < bd) {
          bd = d;
          best = p;
        }
      }
      if (best) {
        this.ball.owner = best;
        best.hasBall = true;
        this._ownerSince = this.time;
        if (best.team === 'blue') this.controlled = best;
      }
    }

    // --- goalkeeper distribution: a keeper holding the ball passes it out ---
    if (this.ball.owner && this.ball.owner.role === 'gk' && this.time - this._ownerSince > 0.8) {
      const gk = this.ball.owner;
      const target = bestPassTarget(this, gk);
      if (target) this.passBall(gk, target);
    }

    // --- control follows the ball when it is loose ---
    if (!this.ball.owner && this.time - this._lastSwitchCheck > 0.3) {
      this._lastSwitchCheck = this.time;
      this.controlled = pickControlled(this);
    }

    // --- goals and restarts ---
    const edge = this.ball.outEdge();
    if (edge) {
      if ((edge === 'left' || edge === 'right') && this.ball.inMouth() && this.ball.z < 55) {
        const scoringTeam = edge === 'left' ? 'red' : 'blue';
        // The scorer is the last player who touched the ball: the shooter
        // on a clean shot, the defender on a deflection.
        const scorerName = this._lastShooterName ?? (scoringTeam === 'blue' ? 'A. Finn' : 'R. Voss');
        this.onGoal(scoringTeam, scorerName);
        return;
      }
      if (edge === 'top' || edge === 'bottom') {
        const team = this.ball.lastTouch === 'blue' ? 'red' : 'blue';
        this.throwIn(team, this.ball.x, this.ball.y);
        return;
      }
      // Out over the goal line but outside the mouth (or over the bar):
      // a goal kick for the defending team.
      const defending = edge === 'left' ? 'blue' : 'red';
      this.goalKick(defending);
      return;
    }
  }

  // --- rendering ---

  render(ctx) {
    const shake = this.particles.shakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);
    drawScene(ctx, this.time);
    // Players and ball, lowest on the screen drawn last so depth reads.
    const actors = [...this.blue, ...this.red];
    actors.sort((a, b) => a.y - b.y);
    for (const p of actors) {
      p.draw(ctx, TEAMS[p.team], p === this.controlled && this.state !== 'menu', this.time);
    }
    this.ball.draw(ctx);
    this.particles.draw(ctx);
    ctx.restore();

    drawScoreboard(ctx, this);

    if (this.state === 'menu') this.drawMenu(ctx);
    else if (this.state === 'countdown') drawCountdown(ctx, Math.max(1, Math.ceil(this.countdownT)));
    else if (this.state === 'goal') drawGoalBanner(ctx, this.time);
    else if (this.state === 'fulltime') this.drawFullTime(ctx);
    else if (this.state === 'paused') drawPaused(ctx);
  }

  drawMenu(ctx) {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.55)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillText('GOLDEN BOOT DERBY', CANVAS_W / 2, 200);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Azure Strikers  vs  Crimson Rovers  •  3-minute match', CANVAS_W / 2, 268);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Move: WASD or arrows  •  Sprint: Shift  •  Pass: X or click  •  Shoot: hold Z, release', CANVAS_W / 2, 330);
    ctx.fillText('P pause  •  R restart  •  M mute', CANVAS_W / 2, 362);
    ctx.font = 'bold 22px system-ui, sans-serif';
    const opts = [
      ['1', 'Easy', 'easy'],
      ['2', 'Normal', 'normal'],
      ['3', 'Hard', 'hard'],
    ];
    opts.forEach(([key, label, k], i) => {
      const x = CANVAS_W / 2 + (i - 1) * 190;
      const y = 440;
      ctx.fillStyle = this.difficultyKey === k ? '#facc15' : 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.roundRect(x - 80, y - 30, 160, 60, 10);
      ctx.fill();
      ctx.fillStyle = this.difficultyKey === k ? '#111827' : '#ffffff';
      ctx.fillText(`${key}  ${label}`, x, y);
    });
    const blink = Math.sin(this.time * 4) > 0 ? 1 : 0.35;
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press Enter or click to kick off', CANVAS_W / 2, 530);
    ctx.globalAlpha = 1;
  }

  drawFullTime(ctx) {
    ctx.fillStyle = 'rgba(4, 8, 20, 0.72)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('FULL TIME', CANVAS_W / 2, 190);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText(`AZURE  ${this.score.blue} — ${this.score.red}  CRIMSON`, CANVAS_W / 2, 270);
    const result =
      this.score.blue > this.score.red
        ? 'Azure Strikers lift the Golden Boot!'
        : this.score.blue < this.score.red
          ? 'Crimson Rovers take it — demand a rematch.'
          : 'Dead level after three minutes — a draw.';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(result, CANVAS_W / 2, 330);
    ctx.font = '20px system-ui, sans-serif';
    if (this.scorers.length > 0) {
      ctx.fillText('Scorers', CANVAS_W / 2, 380);
      this.scorers.forEach((s, i) => {
        ctx.fillStyle = s.team === 'blue' ? '#93c5fd' : '#fca5a5';
        ctx.fillText(`${s.name}  ${s.minute}'`, CANVAS_W / 2, 412 + i * 28);
      });
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillText('No goals — defences on top.', CANVAS_W / 2, 400);
    }
    const blink = Math.sin(this.time * 4) > 0 ? 1 : 0.35;
    ctx.globalAlpha = blink;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press R to play again', CANVAS_W / 2, 560);
    ctx.globalAlpha = 1;
  }
}

export { formatClock };
