// Golden Boot Derby — headless play-through: boots the game in node, plays a
// scripted match, and checks the rules hold. Run: node tests/playthrough.mjs
// Exit code 0 means every check passed.
import { Game } from '../game/src/game.js';
import { Ball } from '../game/src/ball.js';
import { Player } from '../game/src/players.js';
import { PITCH, MATCH_SECONDS, pitchCenterX, pitchCenterY, goalMouthTop } from '../game/src/config.js';

let passed = 0;
let failed = 0;
const failures = [];
function check(name, cond, detail = '') {
  if (cond) {
    passed += 1;
  } else {
    failed += 1;
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
    console.error(`FAIL: ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const DT = 1 / 60;
function step(game, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) game.update(DT);
}

// Steer the controlled player toward a point by faking the keys.
function steerToward(game, x, y) {
  const me = game.controlled;
  const input = game.input;
  for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) input.testUp(k);
  if (me.x < x - 8) input.testDown('KeyD');
  if (me.x > x + 8) input.testDown('KeyA');
  if (me.y < y - 8) input.testDown('KeyS');
  if (me.y > y + 8) input.testDown('KeyW');
}

// --- boot ---
const game = new Game(null);
check('boots in menu state', game.state === 'menu', game.state);
check('5 blue players', game.blue.length === 5, String(game.blue.length));
check('5 red players', game.red.length === 5, String(game.red.length));
check('ball starts at centre', game.ball.x === pitchCenterX() && game.ball.y === pitchCenterY());
check('blue kicks off', game.ball.owner !== null && game.ball.owner.team === 'blue');

// --- start and countdown ---
game.start('normal');
check('start moves to countdown', game.state === 'countdown', game.state);
check('difficulty normal loaded', game.difficulty.aiSpeed === 158, String(game.difficulty.aiSpeed));
step(game, 3.5);
check('countdown ends in playing', game.state === 'playing', game.state);
check('clock ticks down', game.clock < MATCH_SECONDS - 0.2, String(game.clock));

// --- scripted play: a full 45-second stretch, chasing, passing, shooting ---
let sawPass = false;
let sawShot = false;
let maxBallSpeed = 0;
let shootFrames = 0;
for (let f = 0; f < 60 * 45; f++) {
  if (game.state === 'goal') {
    // Let the celebration run, then the kickoff countdown.
    game.update(DT);
    maxBallSpeed = Math.max(maxBallSpeed, game.ball.speed());
    continue;
  }
  if (game.state !== 'playing') break;
  const me = game.controlled;
  steerToward(game, game.ball.x, game.ball.y);
  if (game.ball.owner === me) {
    // Near the red goal: charge a shot. Pressed by a defender: pass now.
    // Otherwise pass every couple of seconds to keep the move going.
    const nearGoal = game.ball.x > PITCH.x + PITCH.w - 320;
    const presser = game.red.reduce((best, p) => {
      const d = Math.hypot(p.x - me.x, p.y - me.y);
      return d < best ? d : best;
    }, Infinity);
    if (nearGoal && !sawShot && shootFrames === 0) {
      game.input.testDown('KeyZ');
      shootFrames = 30; // hold the shot for half a second, then release
    } else if ((presser < 55 || f % 120 === 0) && shootFrames === 0) {
      game.input.testDown('KeyX');
      sawPass = true;
    }
  }
  if (shootFrames > 0) {
    shootFrames -= 1;
    if (shootFrames === 0) {
      game.input.testUp('KeyZ');
      sawShot = true;
    }
  }
  game.update(DT);
  game.input.testUp('KeyX');
  maxBallSpeed = Math.max(maxBallSpeed, game.ball.speed());
}
check('scripted play: ball was passed', sawPass);
check('scripted play: a shot was taken', sawShot);
check('scripted play: ball moved fast', maxBallSpeed > 300, String(Math.round(maxBallSpeed)));
check('players stay in bounds', [...game.blue, ...game.red].every((p) => p.x > PITCH.x - 40 && p.x < PITCH.x + PITCH.w + 40 && p.y > PITCH.y - 5 && p.y < PITCH.y + PITCH.h + 5));
check('no NaN positions', [...game.blue, ...game.red].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));

// --- a goal, scored the direct way ---
const g2 = new Game(null);
g2.start('easy');
step(g2, 3.5);
const striker = g2.blue.find((p) => p.role === 'fwd');
striker.x = PITCH.x + PITCH.w - 200;
striker.y = pitchCenterY();
g2.ball.reset(striker.x + 20, striker.y);
g2.ball.owner = striker;
g2.ball.lastTouch = 'blue';
striker.hasBall = true;
g2.controlled = striker;
g2.shootAtGoal(striker, 0.9);
let goalSeen = false;
for (let i = 0; i < 60 * 3; i++) {
  g2.update(DT);
  if (g2.state === 'goal') { goalSeen = true; break; }
}
check('a close shot scores', goalSeen, `state=${g2.state} score=${g2.score.blue}-${g2.score.red}`);
check('score is 1-0', g2.score.blue === 1 && g2.score.red === 0, `${g2.score.blue}-${g2.score.red}`);
check('scorer recorded with a minute', g2.scorers.length === 1 && g2.scorers[0].minute >= 1, JSON.stringify(g2.scorers));
step(g2, 3.2);
check('after the celebration, kickoff countdown', g2.state === 'countdown', g2.state);
check('conceded team (red) kicks off', g2.ball.owner !== null && g2.ball.owner.team === 'red', g2.ball.owner?.team ?? 'none');
step(g2, 2);
check('back to playing after kickoff', g2.state === 'playing', g2.state);

// --- throw-in and goal kick ---
const g3 = new Game(null);
g3.start('normal');
step(g3, 3.5);
g3.ball.owner = null;
g3.ball.lastTouch = 'blue';
g3.ball.reset(pitchCenterX(), PITCH.y - 20);
g3.update(DT);
check('ball out over the touchline: throw-in to red', g3.ball.owner !== null && g3.ball.owner.team === 'red', g3.ball.owner?.team ?? 'none');
const g4 = new Game(null);
g4.start('normal');
step(g4, 3.5);
g4.ball.owner = null;
g4.ball.lastTouch = 'blue';
g4.ball.reset(PITCH.x + PITCH.w + 20, pitchCenterY() - 200);
g4.update(DT);
check('ball out over the goal line: goal kick to red keeper', g4.ball.owner !== null && g4.ball.owner.team === 'red' && g4.ball.owner.role === 'gk', `${g4.ball.owner?.team} ${g4.ball.owner?.role}`);

// --- full time ---
const g5 = new Game(null);
g5.start('normal');
step(g5, 3.5);
g5.clock = 1.5;
step(g5, 3);
check('clock reaching zero ends the match', g5.state === 'fulltime', g5.state);
g5.input.testDown('KeyR');
g5.update(DT);
g5.input.testUp('KeyR');
check('R restarts from full time', g5.state === 'countdown', g5.state);

// --- ball physics ---
const b = new Ball(400, 300);
b.kick(400, 0, 0, 'blue');
const v0 = b.speed();
for (let i = 0; i < 120; i++) b.step(DT);
check('friction slows the ball', b.speed() < v0 * 0.5, `${Math.round(v0)} -> ${Math.round(b.speed())}`);
check('ball rolled forward', b.x > 500, String(Math.round(b.x)));
const b2 = new Ball(PITCH.x + 50, goalMouthTop());
b2.kick(-500, 0, 0, 'red');
for (let i = 0; i < 30; i++) b2.step(DT);
check('ball bounces off the post', b2.vx > 0, `vx -500 -> ${Math.round(b2.vx)}`);

// --- stamina (direct unit check on a player) ---
const st = new Player('blue', { name: 'A. Finn', num: 7, role: 'fwd' }, 400, 300);
for (let i = 0; i < 60 * 4; i++) st.move(1, 0, true, DT, i * DT);
check('sprinting drains stamina', st.stamina < 95, String(Math.round(st.stamina)));
const s0 = st.stamina;
for (let i = 0; i < 60 * 3; i++) st.move(1, 0, false, DT, i * DT);
check('stamina recovers when not sprinting', st.stamina > s0, `${Math.round(s0)} -> ${Math.round(st.stamina)}`);

// --- difficulty ---
const g7 = new Game(null);
g7.start('hard');
check('hard difficulty loads', g7.difficulty.aiSpeed === 176, String(g7.difficulty.aiSpeed));

// --- pause ---
const g8 = new Game(null);
g8.start('normal');
step(g8, 3.5);
g8.input.testDown('KeyP');
g8.update(DT);
g8.input.testUp('KeyP');
check('P pauses', g8.state === 'paused', g8.state);
const clockBefore = g8.clock;
step(g8, 1);
check('clock frozen while paused', g8.clock === clockBefore, String(g8.clock));
g8.input.testDown('KeyP');
g8.update(DT);
g8.input.testUp('KeyP');
check('P resumes', g8.state === 'playing', g8.state);

console.log(`\nplay-through: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.log('failures:');
  for (const f of failures) console.log(`  - ${f}`);
  process.exit(1);
}
