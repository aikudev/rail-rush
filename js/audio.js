// Polyphonic Web Audio engine: seamless D-Dorian jungle groove BGM + simultaneous SFX!

const D_DORIAN = [
  146.83, 164.81, 174.61, 196.0, 220.0, 246.94, 261.63, 293.66,
  329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25,
];

const MELODY = [
  7, 9, 11, 9, 8, 9, 7, -1,
  7, 10, 11, 12, 11, 9, 8, 7,
  4, 7, 9, 10, 9, 7, 5, -1,
  6, 7, 9, 11, 9, 8, 7, -1,
];

const BASS = [
  0, -1, 0, -1, 2, -1, 0, -1,
  3, -1, 3, -1, 4, -1, 2, -1,
  1, -1, 1, -1, 3, -1, 1, -1,
  0, -1, 4, -1, 2, -1, 0, -1,
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicOn = true;
    this.sfxOn = true;
    this.playing = false;
    this.step = 0;
    this.timer = null;
    this.coinStreak = 0;
    this.lastCoinAt = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.72;
      this.master.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicOn ? 0.34 : 0;
      this.musicGain.connect(this.master);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxOn ? 0.65 : 0;
      this.sfxGain.connect(this.master);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMusic(on) {
    this.musicOn = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.34 : 0, this.ctx.currentTime, 0.05);
    }
    if (!on) this.stopMusic();
  }

  setSfx(on) {
    this.sfxOn = on;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(on ? 0.65 : 0, this.ctx.currentTime, 0.04);
    }
  }

  startMusic() {
    if (!this.musicOn) return;
    this.unlock();
    if (!this.ctx || this.playing) return;
    this.playing = true;
    const stepMs = 158; // ~95 BPM groovy eighth-note jungle rhythm
    this.timer = setInterval(() => {
      if (!this.playing || !this.musicOn || !this.ctx || this.ctx.state !== "running") return;
      this._tickBgm(this.step % 32);
      this.step++;
    }, stepMs);
  }

  stopMusic() {
    this.playing = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  _tone(freq, dur, type, vol, dest, slide = 0, attack = 0.008) {
    if (!this.ctx || !dest) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, vol, filterFreq, dest) {
    if (!this.ctx || !dest) return;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "bandpass";
    filt.frequency.value = filterFreq;
    filt.Q.value = 1.6;
    const g = this.ctx.createGain();
    const t = this.ctx.currentTime;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(dest);
    src.start(t);
  }

  _tickBgm(s) {
    // Marimba / wooden temple melody
    const m = MELODY[s];
    if (m >= 0) {
      const f = D_DORIAN[m];
      this._tone(f, 0.22, "triangle", 0.26, this.musicGain, 0, 0.006);
      this._tone(f * 2, 0.09, "sine", 0.07, this.musicGain, 0, 0.004);
    }
    // Warm sub bass
    const b = BASS[s];
    if (b >= 0) {
      this._tone(D_DORIAN[b] * 0.5, 0.26, "sine", 0.34, this.musicGain, -6, 0.012);
    }
    // Conga / jungle kick & shaker pulse
    if (s % 4 === 0) this._tone(118, 0.14, "sine", 0.34, this.musicGain, -68, 0.004);
    if (s % 4 === 2) this._tone(195, 0.09, "triangle", 0.16, this.musicGain, -55, 0.004);
    if (s % 2 === 1) this._noise(0.05, s % 4 === 3 ? 0.14 : 0.07, 4600, this.musicGain);
  }

  click() {
    if (!this.sfxOn) return;
    this.unlock();
    this._tone(540, 0.06, "triangle", 0.22, this.sfxGain, 120);
  }

  coin() {
    if (!this.sfxOn) return;
    this.unlock();
    const now = performance.now();
    this.coinStreak = now - this.lastCoinAt < 450 ? Math.min(12, this.coinStreak + 1) : 0;
    this.lastCoinAt = now;
    const base = 780 + this.coinStreak * 48;
    this._tone(base, 0.11, "sine", 0.24, this.sfxGain, 220, 0.004);
    this._tone(base * 1.5, 0.14, "triangle", 0.14, this.sfxGain, 120, 0.006);
  }

  lane() {
    if (!this.sfxOn) return;
    this.unlock();
    this._noise(0.08, 0.14, 1500, this.sfxGain);
    this._tone(320, 0.06, "sine", 0.10, this.sfxGain, 140);
  }

  jump(superJump = false) {
    if (!this.sfxOn) return;
    this.unlock();
    this._tone(superJump ? 260 : 210, superJump ? 0.24 : 0.16, "triangle", 0.26, this.sfxGain, superJump ? 460 : 280);
    if (superJump) this._tone(520, 0.22, "sine", 0.16, this.sfxGain, 320);
  }

  land() {
    if (!this.sfxOn) return;
    this.unlock();
    this._tone(95, 0.11, "sine", 0.24, this.sfxGain, -45, 0.004);
  }

  roll() {
    if (!this.sfxOn) return;
    this.unlock();
    this._noise(0.14, 0.18, 900, this.sfxGain);
  }

  nearMiss() {
    if (!this.sfxOn) return;
    this.unlock();
    this._noise(0.12, 0.16, 2200, this.sfxGain);
    this._tone(660, 0.12, "triangle", 0.20, this.sfxGain, 260);
  }

  powerUp() {
    if (!this.sfxOn) return;
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.18, "triangle", 0.20, this.sfxGain, 40), i * 52);
    });
  }

  boardOn(style = 0) {
    if (!this.sfxOn) return;
    this.unlock();
    const root = [293.66, 329.63, 392.0, 440.0][style % 4];
    this._tone(root, 0.22, "sawtooth", 0.16, this.sfxGain, root);
    this._tone(root * 1.5, 0.26, "triangle", 0.18, this.sfxGain, 120);
  }

  boardSave() {
    if (!this.sfxOn) return;
    this.unlock();
    this._noise(0.26, 0.34, 700, this.sfxGain);
    this._tone(420, 0.28, "sawtooth", 0.22, this.sfxGain, -240);
  }

  mission() {
    if (!this.sfxOn) return;
    this.unlock();
    [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.24, "sine", 0.22, this.sfxGain), i * 65);
    });
  }

  crash() {
    if (!this.sfxOn) return;
    this.unlock();
    this._noise(0.32, 0.42, 420, this.sfxGain);
    this._tone(160, 0.30, "sawtooth", 0.28, this.sfxGain, -110);
  }

  revive() {
    if (!this.sfxOn) return;
    this.unlock();
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.26, "triangle", 0.22, this.sfxGain), i * 48);
    });
  }

  highScore() {
    if (!this.sfxOn) return;
    this.unlock();
    [523.25, 659.25, 783.99, 1046.5, 987.77, 1318.5].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.34, "triangle", 0.24, this.sfxGain), i * 85);
    });
  }
}
