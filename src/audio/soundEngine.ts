class SoundEngine {
  private audioCtx: AudioContext | null = null;
  private isMuted: boolean = false;
  private noiseBuffer: AudioBuffer | null = null;

  private initContext() {
    if (!this.audioCtx && typeof window !== 'undefined') {
      const AudioContextClass =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
        this.generateNoiseBuffer();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  private generateNoiseBuffer() {
    if (!this.audioCtx) return;
    const bufferSize = this.audioCtx.sampleRate * 2; // 2 seconds of noise
    const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }

  /**
   * Procedural pencil drawing sound (filtered subtle white noise burst)
   */
  public playPencilSound(intensity: number = 0.5) {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.audioCtx || !this.noiseBuffer) return;

      const now = this.audioCtx.currentTime;
      const src = this.audioCtx.createBufferSource();
      src.buffer = this.noiseBuffer;

      // Bandpass filter to mimic pencil on paper texture (around 2400Hz - 3200Hz)
      const filter = this.audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2600 + Math.random() * 600, now);
      filter.Q.setValueAtTime(3.5, now);

      const gain = this.audioCtx.createGain();
      const gainVal = Math.min(0.04, Math.max(0.005, intensity * 0.03));
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.audioCtx.destination);

      src.start(now);
      src.stop(now + 0.09);
    } catch {
      // AudioContext might be blocked until user gesture, safely ignore
    }
  }

  /**
   * Pleasant ascending harmonic chime on successful formula calculation
   */
  public playSuccessChime() {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.audioCtx) return;

      const now = this.audioCtx.currentTime;
      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 major triad

      notes.forEach((freq, idx) => {
        const osc = this.audioCtx!.createOscillator();
        const gain = this.audioCtx!.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.07);

        gain.gain.setValueAtTime(0, now + idx * 0.07);
        gain.gain.linearRampToValueAtTime(0.07, now + idx * 0.07 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.35);

        osc.connect(gain);
        gain.connect(this.audioCtx!.destination);

        osc.start(now + idx * 0.07);
        osc.stop(now + idx * 0.07 + 0.4);
      });
    } catch {
      // Safely ignore
    }
  }

  /**
   * Sound effect when scratch-to-erase gesture triggers
   */
  public playScratchEraseSound() {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.audioCtx || !this.noiseBuffer) return;

      const now = this.audioCtx.currentTime;
      const src = this.audioCtx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.linearRampToValueAtTime(800, now + 0.18);

      const gain = this.audioCtx.createGain();
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.audioCtx.destination);

      src.start(now);
      src.stop(now + 0.22);
    } catch {
      // Safely ignore
    }
  }

  /**
   * Swoosh sound on canvas clear or undo
   */
  public playWhoosh() {
    if (this.isMuted) return;
    try {
      this.initContext();
      if (!this.audioCtx) return;

      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.15);

      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start(now);
      osc.stop(now + 0.18);
    } catch {
      // Safely ignore
    }
  }
}

export const sound = new SoundEngine();
