/**
 * Procedural Web Audio synthesizer: unlocked cleanly on first Play click.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.driftOsc = null;
    this.driftGain = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    // Main engine voice
    this.engineOsc = this.ctx.createOscillator();
    this.engineGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    this.engineOsc.type = "sawtooth";
    this.engineOsc.frequency.value = 55;
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();

    // Drift charge rising whoosh voice
    this.driftOsc = this.ctx.createOscillator();
    this.driftGain = this.ctx.createGain();
    this.driftOsc.type = "triangle";
    this.driftOsc.frequency.value = 180;
    this.driftGain.gain.value = 0;
    this.driftOsc.connect(this.driftGain);
    this.driftGain.connect(this.ctx.destination);
    this.driftOsc.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, now, 0.04);
      if (this.driftGain) this.driftGain.gain.setTargetAtTime(0, now, 0.04);
    }
  }

  updateEngine(speedRatio, boosting, active, vehicleKind = "car", driftCharge = 0) {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (this.muted || !active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      if (this.driftGain) this.driftGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const basePitch = vehicleKind === "bike" ? 84 : 52;
    const span = vehicleKind === "bike" ? 260 : 195;
    const targetFreq = basePitch + speedRatio * span + (boosting ? 65 : 0);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.025 + speedRatio * 0.045, now, 0.07);

    if (this.driftOsc && this.driftGain) {
      if (driftCharge > 0.05) {
        this.driftOsc.frequency.setTargetAtTime(220 + driftCharge * 420, now, 0.05);
        this.driftGain.gain.setTargetAtTime(0.015 + driftCharge * 0.03, now, 0.05);
      } else {
        this.driftGain.gain.setTargetAtTime(0, now, 0.05);
      }
    }
  }

  playTone(freqStart, freqEnd, duration, type = "sine", volume = 0.12) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playBoostThump() {
    this.playTone(150, 42, 0.24, "sine", 0.22);
    this.playTone(320, 640, 0.2, "triangle", 0.09);
  }

  playCoin() {
    this.playTone(780, 1340, 0.12, "triangle", 0.11);
  }

  playPowerup() {
    this.playTone(460, 920, 0.18, "sine", 0.13);
    setTimeout(() => this.playTone(690, 1280, 0.18, "sine", 0.11), 65);
  }

  playNearMiss() {
    this.playTone(420, 960, 0.16, "sine", 0.1);
  }

  playJump() {
    this.playTone(210, 520, 0.2, "triangle", 0.11);
  }

  playShieldBlock() {
    this.playTone(540, 180, 0.25, "sawtooth", 0.14);
  }

  playCrash() {
    this.playTone(135, 32, 0.34, "sawtooth", 0.22);
  }

  playHorn(silly = false) {
    if (this.muted || !this.ctx) return;
    if (silly) {
      // Playful two-note duck/clown honk
      this.playTone(620, 480, 0.11, "sawtooth", 0.14);
      setTimeout(() => this.playTone(740, 520, 0.16, "sawtooth", 0.15), 115);
    } else {
      this.playTone(380, 365, 0.18, "sawtooth", 0.12);
      this.playTone(478, 462, 0.18, "sawtooth", 0.1);
    }
  }
}
