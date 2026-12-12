import { ROYALTY_FREE_TRACKS } from '../shared/data/tracks';
import type { AudioState, MusicTrack } from '../shared/types';
import { AmbientAndGenerativeEngine } from './ambient-synth';

export class OffscreenAudioController {
  private audioEl: HTMLAudioElement;
  private synth: AmbientAndGenerativeEngine;
  private currentExternalUrl = '';

  constructor() {
    this.audioEl = new Audio();
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.loop = true;
    this.synth = new AmbientAndGenerativeEngine();

    // Graceful offline fallback: if an external CC0 stream fails to load, switch to warm generative synth
    this.audioEl.addEventListener('error', () => {
      if (!this.audioEl.paused || this.currentExternalUrl) {
        this.synth.startGenerativeMusic('lofi_chords', this.audioEl.volume);
      }
    });
  }

  private resolveTrack(state: AudioState): MusicTrack {
    const allTracks = [...state.customTracks, ...ROYALTY_FREE_TRACKS];
    return (
      allTracks.find((t) => t.id === state.currentTrackId) ??
      allTracks.find((t) => t.playlistId === state.currentPlaylistId) ??
      ROYALTY_FREE_TRACKS[0]
    );
  }

  public syncState(state: AudioState): void {
    this.synth.setMasterMuted(state.masterMuted);
    this.synth.syncAmbientChannels(state.isPlaying, state.ambientChannels);

    const shouldPlayMusic =
      state.isPlaying && state.musicEnabled && !state.masterMuted;

    if (!shouldPlayMusic) {
      this.audioEl.pause();
      this.synth.stopGenerativeMusic();
      return;
    }

    const track = this.resolveTrack(state);
    const vol = Math.max(0, Math.min(1, state.musicVolume));
    this.audioEl.volume = vol;
    this.synth.setGenerativeMusicVolume(vol);

    if (track.isProceduralMusic || !track.url) {
      this.audioEl.pause();
      this.currentExternalUrl = '';
      this.synth.startGenerativeMusic(
        track.proceduralPreset ?? 'lofi_chords',
        vol
      );
      return;
    }

    // External CC0 / Royalty-Free stream or MP3/OGG URL
    this.synth.stopGenerativeMusic();
    if (this.currentExternalUrl !== track.url) {
      this.currentExternalUrl = track.url;
      this.audioEl.src = track.url;
    }
    if (this.audioEl.paused) {
      this.audioEl.play().catch(() => {
        // Fallback to built-in generative ambient pad if stream blocked/offline
        this.synth.startGenerativeMusic('ambient_pad', vol);
      });
    }
  }

  public playChime(): void {
    this.synth.playCompletionChime();
  }
}
