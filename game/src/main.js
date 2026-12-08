// Golden Boot Derby — browser entry: canvas, game loop, and the debug hooks
// the play-tests use (window.__soccer). One job: run the game in the browser.
import { Game } from './game.js';
import { CANVAS_W, CANVAS_H, PITCH, pitchCenterX, pitchCenterY } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const game = new Game(canvas);

let last = performance.now();
let frames = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  game.render(ctx);
  frames += 1;
  if (frames === 1) window.__ready = true;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Debug hooks for play-testing and screenshots: set up a real game state,
// then read it back. Everything here drives the same code the player uses.
window.__soccer = {
  game,
  state: () => game.state,
  score: () => ({ ...game.score }),
  clock: () => game.clock,
  // Start a match on a difficulty: 'easy' | 'normal' | 'hard'.
  start(difficulty = 'normal') {
    game.start(difficulty);
    return game.state;
  },
  // Put the ball somewhere, loose, for a staged shot.
  placeBall(x, y, z = 0) {
    game.ball.owner = null;
    game.ball.reset(x, y);
    game.ball.z = z;
    return { x: game.ball.x, y: game.ball.y };
  },
  // Give the ball to a blue player and put them near the red goal.
  attack() {
    const striker = game.blue.find((p) => p.role === 'fwd');
    striker.x = PITCH.x + PITCH.w - 260;
    striker.y = pitchCenterY() - 40;
    game.ball.owner = striker;
    striker.hasBall = true;
    game.controlled = striker;
    game.ball.reset(striker.x + 20, striker.y);
    game.ball.owner = striker;
    return { x: striker.x, y: striker.y };
  },
  // A midfield moment for the cover shot: both teams in shape, the ball
  // with the blue midfielder at 2:30, live play.
  midfield() {
    game.resetPositions('blue');
    game.clock = 150;
    game.score = { blue: 0, red: 0 };
    game.scorers = [];
    game.freezeT = 0;
    game.stateT = 0;
    game.state = 'playing';
    const mid = game.blue.find((p) => p.role === 'mid');
    game.ball.reset(mid.x + 20, mid.y);
    game.ball.owner = mid;
    mid.hasBall = true;
    game.controlled = mid;
    game.input.clearEdges();
    return game.state;
  },
  // Score a goal for a team right now (plays the celebration).
  forceGoal(team = 'blue') {
    const name = team === 'blue' ? 'A. Finn' : 'R. Voss';
    game.onGoal(team, name);
    return { ...game.score };
  },
  // Jump the clock and end the match on the full-time screen.
  endMatch(blue = 2, red = 1) {
    game.score = { blue, red };
    game.scorers = [
      { team: 'blue', name: 'A. Finn', minute: 23 },
      { team: 'blue', name: 'B. Cole', minute: 61 },
      { team: 'red', name: 'R. Voss', minute: 47 },
    ];
    game.clock = 0;
    game.fullTime();
    return game.state;
  },
  setClock(seconds) {
    game.clock = seconds;
    return game.clock;
  },
  setScore(blue, red) {
    game.score = { blue, red };
    return { ...game.score };
  },
  canvas: () => ({ w: CANVAS_W, h: CANVAS_H }),
};
