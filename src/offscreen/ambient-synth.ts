import type { AmbientChannelId, MusicTrack } from '../shared/types';

interface ActiveChannelNode {
  gainNode: GainNode;
  cleanup: () => void;
}

export class AmbientAndGenerativeEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private channels: Partial<Record<AmbientChannelId, ActiveChannelNode>> = {};
  private noiseBuffers: {
    white?: AudioBuffer;
    pink?: AudioBuffer;
    brown?: AudioBuffer;
  } = {};

  // Generative music scheduler state
  private musicTimer: number | null = null;
  private musicMasterGain: GainNode | null = null;
  private activePreset: MusicTrack['proceduralPreset'] | null = null;
  private stepIndex = 0;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(this.ctx.destination);

      this.musicMasterGain = this.ctx.createGain();
      this.musicMasterGain.gain.value = 0.6;
      this.musicMasterGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMasterMuted(muted: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 1, now, 0.05);
  }

  private getNoiseBuffer(kind: 'white' | 'pink' | 'brown'): AudioBuffer {
    const existing = this.noiseBuffers[kind];
    if (existing) return existing;

    const ctx = this.ensureContext();
    const durationSeconds = 5;
    const length = ctx.sampleRate * durationSeconds;
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      if (kind === 'white') {
        for (let i = 0; i < length; i++) {
          data[i] = (Math.random() * 2 - 1) * 0.35;
        }
      } else if (kind === 'pink') {
        let b0 = 0,
          b1 = 0,
          b2 = 0,
          b3 = 0,
          b4 = 0,
          b5 = 0,
          b6 = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
          b6 = white * 0.115926;
        }
      } else {
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 1.6;
        }
      }

      // Smooth 2048-sample crossfade at buffer loop boundary to eliminate seam clicks
      const fadeLen = 2048;
      for (let i = 0; i < fadeLen; i++) {
        const t = i / fadeLen;
        data[i] = data[i] * t + data[length - fadeLen + i] * (1 - t);
      }
    }

    this.noiseBuffers[kind] = buffer;
    return buffer;
  }

  private createAmbientChannel(id: AmbientChannelId): ActiveChannelNode {
    const ctx = this.ensureContext();
    const outGain = ctx.createGain();
    outGain.gain.value = 0;
    outGain.connect(this.masterGain!);

    if (id === 'binaural_alpha') {
      const merger = ctx.createChannelMerger(2);
      const leftOsc = ctx.createOscillator();
      const rightOsc = ctx.createOscillator();
      const softGain = ctx.createGain();
      softGain.gain.value = 0.18;

      leftOsc.type = 'sine';
      rightOsc.type = 'sine';
      leftOsc.frequency.value = 200;
      rightOsc.frequency.value = 210; // 10Hz Alpha focus wave

      leftOsc.connect(merger, 0, 0);
      rightOsc.connect(merger, 0, 1);
      merger.connect(softGain);
      softGain.connect(outGain);

      leftOsc.start();
      rightOsc.start();

      return {
        gainNode: outGain,
        cleanup: () => {
          leftOsc.stop();
          rightOsc.stop();
          outGain.disconnect();
        },
      };
    }

    const baseKind =
      id === 'white_noise'
        ? 'white'
        : id === 'brown_noise' || id === 'fireplace'
        ? 'brown'
        : 'pink';

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(baseKind);
    src.loop = true;

    const cleanups: Array<() => void> = [];

    if (id === 'white_noise' || id === 'pink_noise' || id === 'brown_noise') {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value =
        id === 'brown_noise' ? 420 : id === 'pink_noise' ? 4200 : 9000;
      src.connect(filter);
      filter.connect(outGain);
    } else if (id === 'rain') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1950;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 220;
      src.connect(hp);
      hp.connect(lp);
      lp.connect(outGain);
    } else if (id === 'forest') {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 620;
      bp.Q.value = 0.9;

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.08;
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain);
      lfoGain.connect(bp.frequency);
      lfo.start();
      cleanups.push(() => lfo.stop());

      src.connect(bp);
      bp.connect(outGain);
    } else if (id === 'ocean') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520;

      const waveGain = ctx.createGain();
      waveGain.gain.value = 0.55;

      const lfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      const lfoFilterDepth = ctx.createGain();
      lfo.frequency.value = 0.11; // ~9-second rolling wave
      lfoDepth.gain.value = 0.38;
      lfoFilterDepth.gain.value = 380;

      lfo.connect(lfoDepth);
      lfoDepth.connect(waveGain.gain);
      lfo.connect(lfoFilterDepth);
      lfoFilterDepth.connect(lp.frequency);
      lfo.start();
      cleanups.push(() => lfo.stop());

      src.connect(lp);
      lp.connect(waveGain);
      waveGain.connect(outGain);
    } else if (id === 'fireplace') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 310;
      src.connect(lp);
      lp.connect(outGain);
    } else if (id === 'cafe') {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 480;
      bp.Q.value = 0.65;
      src.connect(bp);
      bp.connect(outGain);
    }

    src.start();

    return {
      gainNode: outGain,
      cleanup: () => {
        src.stop();
        for (const fn of cleanups) fn();
        outGain.disconnect();
      },
    };
  }

  public syncAmbientChannels(
    isPlaying: boolean,
    volumes: Record<AmbientChannelId, number>
  ): void {
    const channelIds = Object.keys(volumes) as AmbientChannelId[];

    for (const id of channelIds) {
      const targetVol = isPlaying ? Math.max(0, Math.min(1, volumes[id] ?? 0)) : 0;
      let node = this.channels[id];

      if (targetVol > 0.005 && !node) {
        node = this.createAmbientChannel(id);
        this.channels[id] = node;
      }

      if (node && this.ctx) {
        node.gainNode.gain.setTargetAtTime(
          targetVol,
          this.ctx.currentTime,
          0.08
        );

        if (targetVol <= 0.005) {
          const toClean = node;
          delete this.channels[id];
          setTimeout(() => {
            try {
              toClean.cleanup();
            } catch {
              // Ignore cleanup errors
            }
          }, 300);
        }
      }
    }
  }

  public setGenerativeMusicVolume(volume: number): void {
    if (!this.ctx || !this.musicMasterGain) return;
    this.musicMasterGain.gain.setTargetAtTime(
      Math.max(0, Math.min(1, volume)),
      this.ctx.currentTime,
      0.08
    );
  }

  public startGenerativeMusic(
    preset: NonNullable<MusicTrack['proceduralPreset']>,
    volume: number
  ): void {
    const ctx = this.ensureContext();
    this.setGenerativeMusicVolume(volume);

    if (this.activePreset === preset && this.musicTimer !== null) {
      return;
    }

    this.stopGenerativeMusic();
    this.activePreset = preset;
    this.stepIndex = 0;

    const triggerStep = () => {
      if (!this.ctx || !this.musicMasterGain || !this.activePreset) return;
      const now = this.ctx.currentTime;

      if (this.activePreset === 'lofi_chords') {
        const chords = [
          [293.66, 349.23, 440.0, 523.25, 659.25], // Dm9
          [196.0, 349.23, 440.0, 493.88, 659.25], // G13
          [261.63, 329.63, 392.0, 493.88, 587.33], // Cmaj9
          [220.0, 261.63, 329.63, 392.0, 493.88], // Am9
        ];
        const chord = chords[this.stepIndex % chords.length];
        chord.forEach((freq, idx) => {
          this.playSoftNote(freq, now + idx * 0.045, 3.6, 'triangle', 0.085);
        });
      } else if (this.activePreset === 'ambient_pad') {
        const pads = [
          [174.61, 261.63, 329.63, 440.0], // Fmaj7
          [130.81, 196.0, 293.66, 329.63], // Cadd9
          [146.83, 220.0, 261.63, 349.23], // Dm7
          [116.54, 174.61, 220.0, 293.66], // Bbmaj7
        ];
        const chord = pads[this.stepIndex % pads.length];
        chord.forEach((freq) => {
          this.playPadVoice(freq, now, 5.8, 0.08);
        });
      } else if (this.activePreset === 'calm_arp') {
        const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
        const pattern = [0, 2, 4, 5, 4, 2, 1, 3];
        const note = scale[pattern[this.stepIndex % pattern.length]];
        this.playSoftNote(note, now, 1.8, 'sine', 0.14);
        if (this.stepIndex % 4 === 0) {
          this.playSoftNote(note / 2, now, 3.4, 'sine', 0.09);
        }
      } else if (this.activePreset === 'deep_drone') {
        const drones = [108, 162, 216, 324];
        drones.forEach((freq) => {
          this.playPadVoice(freq, now, 6.4, 0.065);
        });
      }

      this.stepIndex++;
    };

    triggerStep();
    const intervalMs =
      preset === 'calm_arp'
        ? 850
        : preset === 'lofi_chords'
        ? 3600
        : 5200;
    this.musicTimer = self.setInterval(triggerStep, intervalMs) as unknown as number;
    void ctx;
  }

  public stopGenerativeMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.activePreset = null;
  }

  private playSoftNote(
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    peakGain: number
  ): void {
    if (!this.ctx || !this.musicMasterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.musicMasterGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playPadVoice(
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ): void {
    if (!this.ctx || !this.musicMasterGain) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const env = this.ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 1.003, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + duration * 0.38);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(env);
    env.connect(this.musicMasterGain);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.1);
    osc2.stop(startTime + duration + 0.1);
  }

  public playCompletionChime(): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      env.gain.setValueAtTime(0.0001, now + idx * 0.14);
      env.gain.linearRampToValueAtTime(0.18, now + idx * 0.14 + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 1.4);
      osc.connect(env);
      env.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 1.45);
    });
  }
}
