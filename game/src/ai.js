// Golden Boot Derby — the brains: the red AI (positioning, pressing, passing,
// shooting), the blue support players, and both goalkeepers.
// One job: decide what every non-controlled player does. No drawing.
import { PITCH, pitchCenterX, pitchCenterY, goalMouthTop, goalMouthBottom, BALL_CONTROL_DIST } from './config.js';

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function nearest(players, x, y) {
  let best = null;
  let bd = Infinity;
  for (const p of players) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

// Where a player should stand when their team does not have the ball:
// their formation spot, pulled toward the ball so the team stays compact.
function defensiveSpot(p, ball) {
  const pull = 0.35;
  return {
    x: p.homeX + (ball.x - p.homeX) * pull,
    y: p.homeY + (ball.y - p.homeY) * pull,
  };
}

// Pick the best pass target: open, and making progress toward the attack.
function bestPassTarget(game, passer) {
  const mates = (passer.team === 'blue' ? game.blue : game.red).filter((p) => p !== passer);
  const attackX = passer.team === 'blue' ? PITCH.x + PITCH.w : PITCH.x;
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const progress = (m.x - passer.x) * (attackX > passer.x ? 1 : -1);
    const nearestFoe = nearest(passer.team === 'blue' ? game.red : game.blue, m.x, m.y);
    const openness = nearestFoe ? dist(nearestFoe, m) : 200;
    const score = progress * 0.9 + Math.min(openness, 160) * 1.2 - dist(passer, m) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

// A shot at the goal the player's team attacks, aimed at a corner with error.
function shootAtGoal(game, shooter, power) {
  const attackRight = shooter.team === 'blue';
  const gx = attackRight ? PITCH.x + PITCH.w : PITCH.x;
  const top = goalMouthTop();
  const bottom = goalMouthBottom();
  // Aim for the far corner from the shooter's lane, with difficulty error.
  const corner = shooter.y < pitchCenterY() ? bottom - 18 : top + 18;
  const err = game.difficulty.aimError;
  const gy = corner + (Math.random() - 0.5) * err * 2;
  const dx = gx - shooter.x;
  const dy = gy - shooter.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 480 + 330 * power;
  game.shootBall(shooter, (dx / d) * speed, (dy / d) * speed, 130 * power);
}

// One AI decision tick for a red outfield player.
function redOutfield(game, p, dt) {
  const ball = game.ball;
  const speed = game.difficulty.aiSpeed;
  p.thinkT = (p.thinkT ?? 0) - dt;
  if (ball.owner === p) {
    // With the ball: dribble at the goal, shoot in range, pass when pressed.
    const goalX = PITCH.x; // red attacks the left-hand goal
    const dGoal = Math.hypot(ball.x - goalX, ball.y - pitchCenterY());
    const presser = nearest(game.blue, p.x, p.y);
    const pressed = presser && dist(presser, p) < 42;
    if (dGoal < game.difficulty.shootRange && Math.abs(p.y - pitchCenterY()) < 130) {
      shootAtGoal(game, p, 0.55 + Math.random() * 0.45);
      return;
    }
    if (pressed && Math.random() < game.difficulty.passBias && p.thinkT <= 0) {
      const target = bestPassTarget(game, p);
      if (target) {
        game.passBall(p, target);
        p.thinkT = game.difficulty.reaction;
        return;
      }
    }
    // Dribble toward goal, steering around the nearest defender.
    let tx = goalX + 40;
    let ty = pitchCenterY() + (p.y < pitchCenterY() ? 40 : -40);
    if (presser && dist(presser, p) < 55) {
      ty = p.y + (p.y < presser.y ? -70 : 70);
      tx = p.x + 60;
    }
    p.steer(tx, ty, speed, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    return;
  }
  if (!ball.owner) {
    // Loose ball: the nearest red chases, the rest hold a compact shape.
    const chaser = nearest(game.red.filter((q) => q.role !== 'gk'), ball.x, ball.y);
    if (chaser === p) {
      p.steer(ball.x, ball.y, speed, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    } else {
      const s = defensiveSpot(p, ball);
      p.steer(s.x, s.y, speed * 0.7, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    return;
  }
  // Blue has the ball: nearest red presses the carrier, the rest stay goal-side.
  const carrier = ball.owner;
  const presser = nearest(game.red.filter((q) => q.role !== 'gk'), carrier.x, carrier.y);
  if (presser === p) {
    p.steer(carrier.x, carrier.y, speed * 0.95, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  } else {
    const s = defensiveSpot(p, ball);
    p.steer(s.x, s.y, speed * 0.7, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

// Goalkeeper: hold the line, track the ball, dive at fast shots on goal.
function goalkeeper(game, gk, dt) {
  const ball = game.ball;
  const ownGoalX = gk.team === 'blue' ? PITCH.x : PITCH.x + PITCH.w;
  const lineX = ownGoalX + (gk.team === 'blue' ? 14 : -14);
  gk.updateDive(dt);
  if (gk.diveT > 0) return;
  // A planned dive starts only after a short reaction delay: a keeper
  // cannot smother a hard shot from the moment it leaves the boot.
  const towardGoal =
    (gk.team === 'blue' && ball.vx < -260) || (gk.team === 'red' && ball.vx > 260);
  const close = Math.abs(ball.x - ownGoalX) < 170;
  const onTarget = ball.y > goalMouthTop() - 20 && ball.y < goalMouthBottom() + 20;
  if (towardGoal && close && onTarget && !ball.owner) {
    const t = Math.abs((ownGoalX - ball.x) / Math.max(1, Math.abs(ball.vx)));
    const iy = ball.y + ball.vy * Math.min(t, 0.5);
    const target = { x: lineX, y: Math.max(goalMouthTop() + 10, Math.min(goalMouthBottom() - 10, iy)) };
    if (!gk.divePending) {
      gk.divePending = target;
      gk.diveAt = game.time + 0.18;
    } else if (game.time >= gk.diveAt) {
      gk.dive(gk.divePending.x, gk.divePending.y);
      gk.divePending = null;
    }
    return;
  }
  gk.divePending = null;
  // Otherwise shuffle along the line with the ball.
  const ty = Math.max(goalMouthTop() + 12, Math.min(goalMouthBottom() - 12, ball.y));
  const speed = gk.team === 'red' ? game.difficulty.aiSpeed * 0.85 : 150;
  gk.steer(lineX, ty, speed, dt);
  gk.x += gk.vx * dt;
  gk.y += gk.vy * dt;
}

// Blue support players (everyone except the controlled one): spread out,
// stay available for a pass, never crowd the ball carrier.
function blueSupport(game, p, dt) {
  const ball = game.ball;
  if (ball.owner === p) return; // the human is driving
  // Find an open spot: forward of the ball, away from the nearest red.
  const forward = ball.x + (p.team === 'blue' ? 90 : -90);
  let tx = p.homeX + (forward - p.homeX) * 0.25;
  let ty = p.homeY + (ball.y - p.homeY) * 0.3;
  const foe = nearest(game.red, tx, ty);
  if (foe && dist(foe, { x: tx, y: ty }) < 50) {
    ty += ty < pitchCenterY() ? -70 : 70;
  }
  tx = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, tx));
  ty = Math.max(PITCH.y + 20, Math.min(PITCH.y + PITCH.h - 20, ty));
  const speed = 140;
  p.steer(tx, ty, speed, dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

export function updateAI(game, dt) {
  for (const p of game.red) {
    if (p.role === 'gk') goalkeeper(game, p, dt);
    else redOutfield(game, p, dt);
  }
  for (const p of game.blue) {
    if (p.role === 'gk') {
      goalkeeper(game, p, dt);
    } else if (p !== game.controlled) {
      blueSupport(game, p, dt);
    }
  }
}

// The nearest blue player to the ball takes control when the ball is loose
// or possession changes.
export function pickControlled(game) {
  const outfield = game.blue.filter((p) => p.role !== 'gk');
  return nearest(outfield, game.ball.x, game.ball.y);
}

export { bestPassTarget, shootAtGoal, BALL_CONTROL_DIST };
