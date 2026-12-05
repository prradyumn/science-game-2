// Small synthesised sound set: singing-bowl chimes (lit crystals), soft ticks (turning), a win swell.
export class Sound {
  constructor() { this.ctx = null; this.on = true; }
  unlock() { if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination); }
  tone(f, dur, type = 'sine', vol = 0.15, when = 0, attack = 0.005) {
    if (!this.ctx || !this.on) return; const c = this.ctx, t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  // Singing bowl: a fundamental with inharmonic partials and a slow decay.
  chime(i = 0) { const f = [392, 440, 494, 523, 587, 659, 698][((i % 7) + 7) % 7]; [[1, 0.16], [2.76, 0.07], [5.4, 0.03]].forEach(([k, v]) => this.tone(f * k, 2.6 / Math.sqrt(k), 'sine', v, 0, 0.01)); }
  tick() { this.tone(2400, 0.03, 'triangle', 0.025); }
  tap() { this.tone(880, 0.06, 'triangle', 0.08); }
  win() { [523, 659, 784, 1046].forEach((f, i) => { this.tone(f, 2.2, 'sine', 0.08, i * 0.14, 0.02); this.tone(f * 2.76, 1.2, 'sine', 0.02, i * 0.14); }); }
}
