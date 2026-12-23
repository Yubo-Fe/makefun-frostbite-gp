// Synthesised sound: a little two-stroke engine whose pitch follows
// your speed, countdown beeps, pickup chimes, boost whoosh, snowball
// thud and a finish jingle. No audio files, no network. Everything
// is created lazily on the first user gesture, as browsers require.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, dur, { type = "sine", gain = 0.18, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, { gain = 0.2, freq = 900, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t);
  }

  startEngine() {
    if (!this.ctx || this.engine) return;
    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = 70;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    const g = this.ctx.createGain();
    g.gain.value = 0.0;
    osc.connect(filter).connect(g).connect(this.master);
    osc.start();
    this.engine = { osc, g, filter };
  }

  engineAt(speedFrac, racing) {
    if (!this.engine) return;
    const t = this.ctx.currentTime;
    const freq = 65 + speedFrac * 165;
    this.engine.osc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engine.filter.frequency.setTargetAtTime(420 + speedFrac * 900, t, 0.08);
    this.engine.g.gain.setTargetAtTime(
      this.muted || !racing ? 0 : 0.045 + speedFrac * 0.05, t, 0.1);
  }

  play(event) {
    if (!this.ctx || this.muted) return;
    switch (event.type) {
      case "countdown":
        [0, 1, 2].forEach((i) =>
          this.tone(440, 0.16, { type: "square", gain: 0.1, delay: 0.4 + i * 1.0 }));
        break;
      case "go":
        this.tone(880, 0.5, { type: "square", gain: 0.14 });
        this.noise(0.5, { gain: 0.1, freq: 1400 });
        break;
      case "pickup":
        this.tone(784, 0.12, { gain: 0.16 });
        this.tone(1175, 0.2, { gain: 0.16, delay: 0.09 });
        break;
      case "use":
        if (event.item === "snowball") this.noise(0.3, { gain: 0.16, freq: 1800 });
        else this.noise(0.55, { gain: 0.2, freq: 700 });
        break;
      case "pad":
        this.tone(520, 0.35, { type: "sawtooth", gain: 0.08, slideTo: 1240 });
        break;
      case "hit":
        this.noise(0.25, { gain: 0.24, freq: 380 });
        this.tone(196, 0.3, { type: "triangle", gain: 0.2, slideTo: 98 });
        break;
      case "spun":
        this.tone(660, 0.7, { type: "triangle", gain: 0.18, slideTo: 160 });
        break;
      case "shieldBlock":
        this.tone(1046, 0.25, { gain: 0.16 });
        this.tone(1568, 0.3, { gain: 0.12, delay: 0.07 });
        break;
      case "lap":
        this.tone(659, 0.14, { gain: 0.14 });
        this.tone(988, 0.22, { gain: 0.14, delay: 0.11 });
        break;
      case "finish":
        [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
          this.tone(f, 0.34, { type: "triangle", gain: 0.18, delay: i * 0.16 }));
        break;
    }
  }
}
