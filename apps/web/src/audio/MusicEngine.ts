import { MusicPackId, TRACK_MAX_SECONDS } from "@studiofeed/shared";

export interface PlaybackCallbacks {
  onStep?: (step: number, pulse: number) => void;
  onProgress?: (elapsedSec: number, durationSec: number) => void;
  onEnd?: () => void;
}

class MusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private timer: number | null = null;
  private step = 0;
  private startedAt = 0;
  private durationSec = TRACK_MAX_SECONDS;
  private active = false;
  private callbacks: PlaybackCallbacks = {};
  private currentPack: MusicPackId = "electronic";
  private currentPattern: boolean[][] = [];
  private currentBpm = 120;

  public unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.02);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isPlaying(): boolean {
    return this.active;
  }

  public play(
    packId: MusicPackId,
    bpm: number,
    pattern: boolean[][],
    durationSec: number,
    callbacks: PlaybackCallbacks = {}
  ) {
    this.stop();
    this.unlock();

    this.currentPack = packId;
    this.currentBpm = Math.max(70, Math.min(160, bpm));
    this.currentPattern = pattern;
    this.durationSec = Math.max(5, Math.min(TRACK_MAX_SECONDS, durationSec));
    this.callbacks = callbacks;
    this.step = 0;
    this.startedAt = performance.now();
    this.active = true;

    const stepMs = (60 / this.currentBpm / 4) * 1000;

    const tick = () => {
      if (!this.active) return;
      const elapsedSec = (performance.now() - this.startedAt) / 1000;
      if (elapsedSec >= this.durationSec) {
        this.callbacks.onProgress?.(this.durationSec, this.durationSec);
        this.stop();
        this.callbacks.onEnd?.();
        return;
      }

      const pulse = this.triggerStep(this.step);
      this.callbacks.onStep?.(this.step, pulse);
      this.callbacks.onProgress?.(elapsedSec, this.durationSec);
      this.step = (this.step + 1) % 16;
    };

    tick();
    this.timer = window.setInterval(tick, stepMs);
  }

  public stop() {
    this.active = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private triggerStep(stepIdx: number): number {
    if (!this.ctx || !this.masterGain || this.muted) {
      // Still return visual pulse even when muted
      let hits = 0;
      for (let lane = 0; lane < this.currentPattern.length; lane++) {
        if (this.currentPattern[lane]?.[stepIdx]) hits++;
      }
      return Math.min(1, hits * 0.35);
    }

    const now = this.ctx.currentTime;
    let pulse = 0;

    for (let lane = 0; lane < 4; lane++) {
      if (!this.currentPattern[lane]?.[stepIdx]) continue;
      pulse += lane === 3 ? 0.65 : 0.25;
      this.synthVoice(this.currentPack, lane, stepIdx, now);
    }

    return Math.min(1, pulse);
  }

  private synthVoice(pack: MusicPackId, lane: number, step: number, now: number) {
    if (!this.ctx || !this.masterGain) return;

    if (pack === "rap-hiphop") {
      if (lane === 3) {
        // 808 Sub Kick
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(135, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
        gain.gain.setValueAtTime(0.85, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(gain).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.44);
      } else if (lane === 2) {
        this.playNoiseDrum(now, 0.14, 1800, 0.45, 190);
      } else if (lane === 1) {
        this.playHiHat(now, 0.05, 8500, 0.18);
      } else {
        // Moody Rhodes chord
        const chordRoots = [220, 261.63, 196, 174.61];
        const root = chordRoots[Math.floor(step / 4) % chordRoots.length];
        [1, 1.189, 1.498].forEach((ratio) => {
          this.playTone(now, root * ratio, "triangle", 0.38, 0.14, 1400);
        });
      }
      return;
    }

    if (pack === "electronic") {
      if (lane === 3) {
        // Punchy 4/4 Club Kick
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
        gain.gain.setValueAtTime(0.9, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.connect(gain).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.26);
      } else if (lane === 2) {
        this.playNoiseDrum(now, 0.12, 1300, 0.38, 280);
      } else if (lane === 1) {
        this.playHiHat(now, 0.08, 9500, 0.2);
      } else {
        // Bright Synth Arp
        const arp = [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, 493.88];
        const freq = arp[step % arp.length];
        this.playTone(now, freq, "sawtooth", 0.18, 0.16, 2800);
      }
      return;
    }

    if (pack === "rock") {
      if (lane === 3) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(130, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.1);
        gain.gain.setValueAtTime(0.85, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain).connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.24);
      } else if (lane === 2) {
        this.playNoiseDrum(now, 0.16, 1500, 0.5, 220);
      } else if (lane === 1) {
        const bassNotes = [82.41, 82.41, 98.0, 110.0];
        const freq = bassNotes[Math.floor(step / 4) % bassNotes.length];
        this.playTone(now, freq, "sawtooth", 0.22, 0.28, 700);
      } else {
        // Power Guitar fifths
        const roots = [164.81, 196.0, 220.0, 146.83];
        const root = roots[Math.floor(step / 4) % roots.length];
        this.playTone(now, root, "sawtooth", 0.24, 0.18, 2200);
        this.playTone(now, root * 1.498, "square", 0.22, 0.12, 1800);
      }
      return;
    }

    // Country & Bluegrass
    if (lane === 3) {
      const bass = [98.0, 146.83, 130.81, 146.83];
      const freq = bass[Math.floor(step / 4) % bass.length];
      this.playTone(now, freq, "triangle", 0.3, 0.35, 650);
    } else if (lane === 2) {
      this.playHiHat(now, 0.09, 4200, 0.22);
    } else if (lane === 1) {
      // Warm acoustic strum
      [196.0, 246.94, 293.66].forEach((f, idx) => {
        this.playTone(now + idx * 0.012, f, "triangle", 0.24, 0.12, 1900);
      });
    } else {
      // Snappy banjo roll
      const roll = [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 392.0];
      this.playTone(now, roll[step % roll.length], "triangle", 0.11, 0.2, 3400);
    }
  }

  private playTone(
    now: number,
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    cutoff: number
  ) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(filter).connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseDrum(now: number, duration: number, cutoff: number, volume: number, bodyFreq: number) {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(cutoff, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter).connect(gain).connect(this.masterGain);
    noise.start(now);

    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = "triangle";
    body.frequency.setValueAtTime(bodyFreq, now);
    body.frequency.exponentialRampToValueAtTime(80, now + 0.08);
    bodyGain.gain.setValueAtTime(volume * 0.55, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    body.connect(bodyGain).connect(this.masterGain);
    body.start(now);
    body.stop(now + 0.12);
  }

  private playHiHat(now: number, duration: number, cutoff: number, volume: number) {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(cutoff, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter).connect(gain).connect(this.masterGain);
    noise.start(now);
  }
}

export const musicEngine = new MusicEngine();
