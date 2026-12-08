// Golden Boot Derby — browser click-through + screenshots (real Chromium).
// Serves game/ on :8080, drives the game with keyboard and mouse, checks the
// states and controls, and takes the 4 entry screenshots (1280x720, <256 KiB).
// Run: node tests/shots.mjs   (needs the survival-game playwright install)
//
// NOTE: headless Chromium on this VM runs the game loop slower than wall
// time, so every wait polls on game STATE, never on fixed sleeps.
import { spawn } from 'node:child_process';
import { statSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..');
const require = createRequire(join('/home/hatch/workspace/makefun/survival-game/node_modules/playwright', 'index.js'));
const { chromium } = require('playwright');

let passed = 0;
let failed = 0;
function check(name, cond, detail = '') {
  if (cond) {
    passed += 1;
    console.log(`ok   ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// --- server ---
const server = spawn('node', ['serve.ts', '--port', '8080'], { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] });
let serverOut = '';
server.stdout.on('data', (d) => { serverOut += d; });
server.stderr.on('data', (d) => { serverOut += d; });
async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch('http://localhost:8080/index.html');
      if (res.ok) return true;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  return false;
}

let browser = null;
try {
  check('server starts', await waitForServer(), serverOut.slice(0, 200));
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

  await page.goto('http://localhost:8080/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 10000 });
  check('page boots and game is ready', true);
  const state = () => page.evaluate(() => window.__soccer.state());
  const score = () => page.evaluate(() => window.__soccer.score());
  const evalGame = (fn) => page.evaluate(fn);

  // Poll until the game is in a state (game time runs slower than wall
  // time in headless Chromium, so never trust a fixed sleep).
  async function waitState(want, timeoutMs = 30000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      if ((await state()) === want) return true;
      await sleep(150);
    }
    return false;
  }
  // Get back to live play from any state; restart if stuck.
  async function waitPlaying() {
    if (await waitState('playing', 20000)) return true;
    await page.keyboard.press('KeyR');
    return waitState('playing', 20000);
  }
  // Hold a key until a condition holds (or a timeout), then release it.
  async function holdUntil(key, cond, timeoutMs = 15000) {
    await page.keyboard.down(key);
    const t0 = Date.now();
    let ok = false;
    while (Date.now() - t0 < timeoutMs) {
      if (await cond()) { ok = true; break; }
      await sleep(150);
    }
    await page.keyboard.up(key);
    return ok;
  }

  check('menu shows first', (await state()) === 'menu', await state());
  // Click the canvas to kick off from the menu.
  await page.mouse.click(640, 360);
  check('click on the menu starts the countdown', await waitState('countdown'), await state());
  check('countdown ends in playing', await waitState('playing'), await state());

  // Movement: hold D until the controlled player has moved right.
  const x0 = await evalGame(() => window.__soccer.game.controlled.x);
  const moved = await holdUntil('KeyD', async () => (await evalGame(() => window.__soccer.game.controlled.x)) > x0 + 60);
  check('holding D moves the player right', moved, `from ${Math.round(x0)}`);

  // Sprint: hold Shift + D until the player has covered ground fast.
  const sx0 = await evalGame(() => window.__soccer.game.controlled.x);
  await page.keyboard.down('Shift');
  const sprinted = await holdUntil('KeyD', async () => (await evalGame(() => window.__soccer.game.controlled.x)) > sx0 + 100);
  await page.keyboard.up('Shift');
  check('sprint covers more ground', sprinted, `from ${Math.round(sx0)}`);

  // Pass: X kicks the ball loose toward a teammate.
  const ownerBefore = await evalGame(() => window.__soccer.game.ball.owner?.name ?? null);
  await page.keyboard.press('KeyX');
  const passedBall = await (async () => {
    const t0 = Date.now();
    while (Date.now() - t0 < 5000) {
      const fast = await evalGame(() => window.__soccer.game.ball.speed() > 100 || window.__soccer.game.ball.owner?.name !== window.__soccer.game.controlled?.name);
      if (fast) return true;
      await sleep(150);
    }
    return false;
  })();
  check('X passes the ball', passedBall, `owner was ${ownerBefore}`);

  // Shot: hold Z to charge, release to shoot.
  await evalGame(() => {
    const g = window.__soccer.game;
    const s = g.blue.find((p) => p.role === 'fwd');
    s.x = 1000; s.y = 372;
    g.ball.reset(1020, 372);
    g.ball.owner = s; s.hasBall = true; g.controlled = s;
  });
  await page.keyboard.down('KeyZ');
  await sleep(600);
  await page.keyboard.up('KeyZ');
  const shotFast = await (async () => {
    const t0 = Date.now();
    while (Date.now() - t0 < 5000) {
      const fast = await evalGame(() => window.__soccer.game.ball.speed() > 300);
      const scored = (await score()).blue > 0;
      if (fast || scored) return true;
      await sleep(150);
    }
    return false;
  })();
  check('charged shot leaves the foot fast', shotFast, `speed ${Math.round(await evalGame(() => window.__soccer.game.ball.speed()))}`);

  // Pause and resume, then restart — all polled on state.
  await waitPlaying();
  await page.keyboard.press('KeyP');
  check('P pauses', await waitState('paused', 8000), await state());
  await page.keyboard.press('KeyP');
  check('P resumes', await waitState('playing', 8000), await state());
  await page.keyboard.press('KeyR');
  check('R restarts to countdown', await waitState('countdown', 8000), await state());
  check('restart reaches playing', await waitState('playing', 30000), await state());

  // --- screenshot 1: the cover — a real match in progress ---
  // Stage a midfield moment (both teams in shape, ball with the blue
  // midfielder at 2:30), then let it run so the frame is live play.
  await waitPlaying();
  await evalGame(() => window.__soccer.midfield());
  await page.keyboard.down('KeyD');
  await sleep(1200);
  await page.keyboard.up('KeyD');
  check('cover moment is live play', (await state()) === 'playing', await state());
  await page.screenshot({ path: join(repo, 'screenshots/1-match.jpg'), type: 'jpeg', quality: 82 });

  // --- screenshot 2: attack — striker about to shoot, keeper set ---
  // Set the attack up only once play is live, or the kickoff reset wipes it.
  await waitPlaying();
  await evalGame(() => window.__soccer.attack());
  await sleep(500);
  check('attack set-up is live play', (await state()) === 'playing', await state());
  await page.screenshot({ path: join(repo, 'screenshots/2-attack.jpg'), type: 'jpeg', quality: 82 });

  // --- screenshot 3: goal — celebration with confetti and GOAL! ---
  await evalGame(() => window.__soccer.forceGoal('blue'));
  await waitState('goal', 5000);
  await sleep(700);
  check('goal celebration shows 1-0', (await score()).blue === 1, JSON.stringify(await score()));
  await page.screenshot({ path: join(repo, 'screenshots/3-goal.jpg'), type: 'jpeg', quality: 82 });

  // --- screenshot 4: full time — result and scorers ---
  await evalGame(() => window.__soccer.endMatch(2, 1));
  check('full-time screen shows', await waitState('fulltime', 5000), await state());
  await page.screenshot({ path: join(repo, 'screenshots/4-fulltime.jpg'), type: 'jpeg', quality: 82 });

  // --- screenshot checks ---
  for (const name of ['1-match.jpg', '2-attack.jpg', '3-goal.jpg', '4-fulltime.jpg']) {
    const p = join(repo, 'screenshots', name);
    const size = existsSync(p) ? statSync(p).size : 0;
    check(`${name} exists and is under 256 KiB`, size > 10000 && size < 262144, `${size} bytes`);
  }
  check('no page or console errors', errors.length === 0, errors.join(' | ').slice(0, 300));
} finally {
  if (browser) await browser.close();
  server.kill();
}

console.log(`\nbrowser: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
