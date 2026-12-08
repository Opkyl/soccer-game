// Golden Boot Derby — shared constants: pitch geometry, teams, match rules.
// One job: numbers and names only. No drawing, no logic.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch, in canvas pixels. Goals sit on the left and right edges.
export const PITCH = { x: 60, y: 96, w: 1160, h: 552 };
export const GOAL_MOUTH = 150; // height of the goal mouth, centred on the pitch
export const GOAL_DEPTH = 26; // how far the net box sticks out past the goal line
export const POST_R = 5;

export const MATCH_SECONDS = 180; // a tight 3-minute match
export const COUNTDOWN_SECONDS = 3;
export const GOAL_CELEBRATION_SECONDS = 2.6;
export const RESTART_PAUSE_SECONDS = 0.8; // throw-in / goal-kick pause

export const PLAYER_R = 13;
export const BALL_R = 8;
export const WALK_SPEED = 165; // px per second
export const SPRINT_SPEED = 238;
export const DRIBBLE_FACTOR = 0.88; // with the ball you run a little slower
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 28; // per second while sprinting
export const STAMINA_REGEN = 16; // per second while not sprinting

export const PASS_SPEED = 350;
export const SHOT_BASE_SPEED = 480;
export const SHOT_EXTRA_SPEED = 330; // added at full charge
export const SHOT_RISE = 150; // upward velocity at full charge
export const BALL_GRAVITY = 520; // px/s^2, pulls a rising ball back down
export const BALL_FRICTION = 0.4; // rolling friction: velocity factor per second
export const BALL_CONTROL_DIST = 20; // how close a player must be to own the ball
export const BALL_CONTROL_HEIGHT = 14; // a ball higher than this cannot be trapped
export const TACKLE_DIST = 15;
export const TACKLE_COOLDOWN = 0.6;

// Difficulty: how fast and how sharp the red AI plays.
export const DIFFICULTY = {
  easy: { label: 'Easy', aiSpeed: 138, reaction: 0.5, shootRange: 200, passBias: 0.75, aimError: 46 },
  normal: { label: 'Normal', aiSpeed: 158, reaction: 0.3, shootRange: 260, passBias: 0.55, aimError: 30 },
  hard: { label: 'Hard', aiSpeed: 176, reaction: 0.15, shootRange: 320, passBias: 0.4, aimError: 18 },
};

// Teams: names, kits, who attacks which way. Blue (you) attack right.
export const TEAMS = {
  blue: {
    name: 'Azure Strikers',
    short: 'AZURE',
    kit: '#2563eb',
    kitDark: '#1e40af',
    trim: '#ffffff',
    attackX: 1, // attacks the right-hand goal
    players: [
      { name: 'E. Marsh', num: 1, role: 'gk' },
      { name: 'D. Hart', num: 4, role: 'def' },
      { name: 'C. Diaz', num: 10, role: 'mid' },
      { name: 'B. Cole', num: 9, role: 'fwd' },
      { name: 'A. Finn', num: 7, role: 'fwd' },
    ],
  },
  red: {
    name: 'Crimson Rovers',
    short: 'CRIMSON',
    kit: '#dc2626',
    kitDark: '#991b1b',
    trim: '#ffffff',
    attackX: -1, // attacks the left-hand goal
    players: [
      { name: 'T. Alden', num: 1, role: 'gk' },
      { name: 'M. Ivers', num: 4, role: 'def' },
      { name: 'L. Soren', num: 7, role: 'mid' },
      { name: 'K. Brandt', num: 10, role: 'fwd' },
      { name: 'R. Voss', num: 9, role: 'fwd' },
    ],
  },
};

export function goalMouthTop() {
  return PITCH.y + (PITCH.h - GOAL_MOUTH) / 2;
}
export function goalMouthBottom() {
  return goalMouthTop() + GOAL_MOUTH;
}
export function pitchCenterX() {
  return PITCH.x + PITCH.w / 2;
}
export function pitchCenterY() {
  return PITCH.y + PITCH.h / 2;
}
