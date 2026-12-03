export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastShootTime = 0;
    this.lastZapTime = 0;
    this.lastPickupTime = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone(freq, endFreq, duration, type = 'sine', volume = 0.12) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playShoot(pitchOffset = 0) {
    if (this.muted || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastShootTime < 45) return;
    this.lastShootTime = now;
    this.playTone(680 + pitchOffset, 190, 0.075, 'triangle', 0.08);
  }

  playRail() {
    this.playTone(1150, 140, 0.18, 'sawtooth', 0.11);
  }

  playDash() {
    this.playTone(220, 740, 0.18, 'sine', 0.16);
    setTimeout(() => this.playTone(540, 180, 0.14, 'triangle', 0.1), 40);
  }

  playZap() {
    if (this.muted || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastZapTime < 75) return;
    this.lastZapTime = now;
    this.playTone(420 + Math.random() * 240, 120, 0.06, 'sawtooth', 0.07);
  }

  playOverload() {
    this.playTone(150, 45, 0.45, 'sawtooth', 0.22);
    this.playTone(520, 980, 0.35, 'sine', 0.16);
  }

  playPickup() {
    if (this.muted || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastPickupTime < 55) return;
    this.lastPickupTime = now;
    this.playTone(880 + Math.random() * 220, 1320, 0.065, 'sine', 0.07);
  }

  playHitPlayer() {
    this.playTone(140, 55, 0.22, 'sawtooth', 0.2);
  }

  playWaveClear() {
    [440, 554.37, 659.25, 880].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.02, 0.22, 'triangle', 0.12), idx * 75);
    });
  }

  playUiClick(high = false) {
    this.playTone(high ? 720 : 520, high ? 960 : 620, 0.06, 'sine', 0.09);
  }
}

export const sfx = new SoundEngine();
