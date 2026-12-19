// Synthesized sound: engine hum tied to throttle, wind, chimes and warnings.
// No audio files; everything is WebAudio oscillators and filtered noise.

export class Sound {
  constructor() { this.ctx = null; this.muted = false; }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.ctx = ctx;
      this.master = ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(ctx.destination);
      // Engine: two detuned saws through a lowpass, pitch follows throttle.
      this.engineFilter = ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 420;
      this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0.0;
      this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
      this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
      this.oscA.connect(this.engineFilter); this.oscB.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
      this.oscA.start(); this.oscB.start();
      // Wind: looping noise buffer through a bandpass.
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.windSrc = ctx.createBufferSource(); this.windSrc.buffer = buf; this.windSrc.loop = true;
      this.windFilter = ctx.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 700;
      this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
      this.windSrc.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.master);
      this.windSrc.start();
    } catch { this.ctx = null; }
  }

  update(plane, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, on = flying && !this.muted;
    const rpm = 55 + plane.throttle * 95 + plane.speedKt * 0.25;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + plane.throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(on ? 0.05 + plane.throttle * 0.075 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(on ? Math.min(0.14, plane.speedKt / 1400) : 0, t, 0.2);
    this.windFilter.frequency.setTargetAtTime(400 + plane.speedKt * 6, t, 0.2);
  }

  blip(freq, dur = 0.18, type = 'sine', vol = 0.16, slide = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(this.master); o.start(); o.stop(ctx.currentTime + dur);
  }

  ring() { this.blip(880, 0.22); setTimeout(() => this.blip(1318, 0.3), 90); }
  drop() { this.blip(660, 0.16, 'triangle'); setTimeout(() => this.blip(990, 0.24, 'triangle'), 110); }
  warn() { this.blip(196, 0.14, 'square', 0.07); }
  thud() { this.blip(70, 0.35, 'sine', 0.3, -35); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.34, 'triangle', 0.15), i * 130)); }
}
