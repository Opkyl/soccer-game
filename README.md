# Golden Boot Derby

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Opkyl/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Opkyl/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A 3-minute 5-a-side soccer match in the browser: **Azure Strikers** (you, blue)
against **Crimson Rovers** (the AI, red), under floodlights, with a crowd that
roars when the ball crosses the line. An entry for make.fun's
[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600)
bounty ($100, 50 places).

## How to play

- **Move:** WASD or arrow keys
- **Sprint:** Shift (drains stamina, shown under your player)
- **Pass:** X, or click toward a teammate
- **Shoot:** hold Z (or the mouse button) to charge, release to shoot — a
  charged shot rises over the keeper
- **Pause:** P — **Restart:** R — **Mute:** M
- **Difficulty:** 1 Easy, 2 Normal, 3 Hard on the menu

First to the final whistle wins. Goals, scorers and the minute are listed on
the full-time screen.

## What's in the game

- A full match that can end: kickoff countdown, 3:00 clock, goal
  celebrations, throw-ins, goal kicks, and a full-time result with scorers
- An AI that positions, presses, passes, shoots, and dives in goal — with
  three difficulties
- Passing, pressing, shooting and stamina that reward shaping a move rather
  than chasing the ball
- Feel: ball physics with friction and post bounces, shots that rise, goal
  flash with confetti and crowd roar, screen shake on goals, synthesized
  whistle and kick sounds (WebAudio, no audio files), instant kickoff after
  a goal
- Look: striped mowed pitch with marked areas, goal nets with mesh, a crowd
  in the stands, floodlights, readable numbered kits, a ball that reads at
  speed, and a big broadcast scoreboard with the clock

## Run it

Node 22 or later, no build step, no network:

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

```
game/
  index.html          the page (loads src/main.js as a module)
  src/
    config.js         pitch geometry, teams, rules, difficulty
    pitch.js          stadium, striped pitch, markings, goals, nets
    players.js        players: movement, sprint, stamina, drawing
    ball.js           ball physics (friction, rising shots, post bounces)
    ai.js             red AI, blue support players, goalkeepers
    scoreboard.js     broadcast score bar, clock, banners
    input.js          keyboard and mouse
    audio.js          synthesized WebAudio sounds
    particles.js      confetti, goal flash, dust, screen shake
    game.js           the match: states, possession, goals, restarts
    main.js           browser entry, game loop, debug hooks
screenshots/          4 renders from browser play-testing (first is the cover)
main.ts               the make.fun entry program (writes out/dossier.json)
```

Made by Zou Yong. Referral code: `mtym59tx`.
