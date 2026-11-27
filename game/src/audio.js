// Synthesised sound: no audio files, everything is WebAudio oscillators + noise.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.musicStep = 0;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.2, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    src.connect(f).connect(g).connect(ctx.destination);
    src.start(t0);
  }

  jump() { this.tone(320, 0.16, 'square', 0.07, 640); }
  slide() { this.noise(0.18, 0.08); }
  dash() { this.noise(0.22, 0.14); this.tone(180, 0.2, 'sawtooth', 0.06, 520); }
  corn() { this.tone(880, 0.09, 'sine', 0.14); this.tone(1320, 0.12, 'sine', 0.1, null, 0.07); }
  feather() { [660, 880, 1100, 1320].forEach((f, i) => this.tone(f, 0.1, 'triangle', 0.12, null, i * 0.06)); }
  pie() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.12, null, i * 0.08)); }
  stumble() { this.noise(0.25, 0.22); this.tone(140, 0.3, 'sawtooth', 0.12, 60); }
  gobble() {
    // a turkey's gobble: three fast descending blips
    [520, 430, 350].forEach((f, i) => {
      this.tone(f, 0.09, 'square', 0.09, f * 0.7, i * 0.09);
      this.tone(f * 0.5, 0.09, 'sawtooth', 0.05, f * 0.35, i * 0.09);
    });
  }
  caught() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.28, 'sawtooth', 0.1, null, i * 0.16)); }
  fanfare() { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.13, null, i * 0.11)); }
  stageClear() { [784, 988, 1175].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.12, null, i * 0.09)); }

  // A tense little chase bassline, called from the game loop while playing.
  music(dt, danger) {
    if (this.muted) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    const bass = [110, 0, 98, 0, 110, 0, 131, 0, 98, 0, 110, 0, 147, 131, 110, 98];
    const step = bass[this.musicStep % bass.length];
    this.musicStep++;
    this.musicTimer = danger ? 0.16 : 0.21;
    if (step) this.tone(step, 0.18, 'triangle', 0.05);
    if (danger && this.musicStep % 4 === 0) this.tone(220, 0.1, 'square', 0.03, 180);
  }
}
