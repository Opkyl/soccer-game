// Golden Boot Derby — sound: everything is synthesized with WebAudio, no
// audio files. Whistle, kick thump, crowd roar, goal cheer, UI click.
// One job: the noise the match makes. Silent in node (no window).
const HAS_WINDOW = typeof window !== 'undefined';

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._roarNodes = null;
  }

  ensure() {
    if (!HAS_WINDOW || this.muted) return null;
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  _tone(freq, dur, type, gain, when = 0, slideTo = null) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _noise(dur, gain, filterFreq, when = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + when;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur);
  }

  // A boot on the ball: a low thump.
  kick(power = 0.5) {
    this._tone(150, 0.09, 'sine', 0.5 + power * 0.3, 0, 55);
    this._noise(0.05, 0.25, 900);
  }

  // The referee's whistle: two sharp blasts.
  whistle(long = false) {
    this._tone(2350, long ? 0.55 : 0.22, 'square', 0.12);
    this._tone(2480, long ? 0.55 : 0.22, 'square', 0.08);
    if (long) {
      this._tone(2350, 0.5, 'square', 0.12, 0.65);
      this._tone(2480, 0.5, 'square', 0.08, 0.65);
    }
  }

  // The crowd, swelling: used for a goal and for a near miss.
  roar(big = true) {
    this._noise(big ? 1.8 : 0.7, big ? 0.5 : 0.25, 700);
    this._noise(big ? 1.4 : 0.5, 0.3, 1400, 0.1);
  }

  // Goal cheer: roar plus a little rising fanfare.
  cheer() {
    this.roar(true);
    this._tone(523, 0.16, 'triangle', 0.18, 0.05);
    this._tone(659, 0.16, 'triangle', 0.18, 0.2);
    this._tone(784, 0.3, 'triangle', 0.22, 0.35);
  }

  click() {
    this._tone(880, 0.05, 'triangle', 0.15);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
