import { ROYALTY_FREE_TRACKS } from '../shared/data/tracks';
import {
  getStorageValue,
  setStorageValue,
  updateStorageValue,
} from '../shared/storage/chrome-storage';
import { DEFAULT_AMBIENT_CHANNELS } from '../shared/storage/defaults';
import type { AmbientChannelId, AudioState } from '../shared/types';

let creatingOffscreen: Promise<void> | null = null;

export async function ensureOffscreenDocument(): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.offscreen) {
    return;
  }

  const offscreenUrl = chrome.runtime.getURL('offscreen.html');

  if ('getContexts' in chrome.runtime) {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
      documentUrls: [offscreenUrl],
    });
    if (contexts.length > 0) {
      return;
    }
  }

  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }

  creatingOffscreen = chrome.offscreen
    .createDocument({
      url: 'offscreen.html',
      reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
      justification:
        'Play persistent royalty-free focus music and ambient soundscapes across tabs during Focus Mode',
    })
    .catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('Only a single offscreen')) {
        throw err;
      }
    })
    .finally(() => {
      creatingOffscreen = null;
    });

  await creatingOffscreen;
}

export async function pushAudioStateToOffscreen(
  state?: AudioState
): Promise<void> {
  const audioState = state ?? (await getStorageValue('audio'));
  await ensureOffscreenDocument();
  try {
    await chrome.runtime.sendMessage({
      type: 'OFFSCREEN_SYNC_AUDIO',
      target: 'offscreen',
      payload: { state: audioState },
    });
  } catch {
    // Ignore transient startup race
  }
}

export async function triggerOffscreenChime(): Promise<void> {
  await ensureOffscreenDocument();
  try {
    await chrome.runtime.sendMessage({
      type: 'OFFSCREEN_PLAY_CHIME',
      target: 'offscreen',
    });
  } catch {
    // Ignore chime failure
  }
}

export async function setAudioPlaying(isPlaying: boolean): Promise<AudioState> {
  const next = await updateStorageValue('audio', (prev) => ({
    ...prev,
    isPlaying,
  }));
  await pushAudioStateToOffscreen(next);
  return next;
}

export async function toggleAudioPlaying(): Promise<AudioState> {
  const current = await getStorageValue('audio');
  return setAudioPlaying(!current.isPlaying);
}

export async function selectAudioTrack(
  trackId: string,
  playlistId?: string,
  autoPlay: boolean = true
): Promise<AudioState> {
  const next = await updateStorageValue('audio', (prev) => ({
    ...prev,
    currentTrackId: trackId,
    currentPlaylistId: playlistId ?? prev.currentPlaylistId,
    musicEnabled: true,
    isPlaying: autoPlay ? true : prev.isPlaying,
  }));
  await pushAudioStateToOffscreen(next);
  return next;
}

export async function stepAudioTrack(direction: 1 | -1): Promise<AudioState> {
  const current = await getStorageValue('audio');
  const allTracks = [...current.customTracks, ...ROYALTY_FREE_TRACKS];
  const playlistTracks = allTracks.filter(
    (t) => t.playlistId === current.currentPlaylistId
  );
  const pool = playlistTracks.length > 0 ? playlistTracks : allTracks;

  const idx = pool.findIndex((t) => t.id === current.currentTrackId);
  const nextIdx =
    idx === -1 ? 0 : (idx + direction + pool.length) % pool.length;
  const chosen = pool[nextIdx] ?? ROYALTY_FREE_TRACKS[0];

  const next: AudioState = {
    ...current,
    currentTrackId: chosen.id,
    isPlaying: true,
    musicEnabled: true,
  };
  await setStorageValue('audio', next);
  await pushAudioStateToOffscreen(next);
  return next;
}

export async function setAmbientChannelVolume(
  channel: AmbientChannelId,
  volume: number
): Promise<AudioState> {
  const clamped = Math.max(0, Math.min(1, volume));
  const next = await updateStorageValue('audio', (prev) => ({
    ...prev,
    isPlaying: clamped > 0 ? true : prev.isPlaying,
    ambientChannels: {
      ...prev.ambientChannels,
      [channel]: clamped,
    },
  }));
  await pushAudioStateToOffscreen(next);
  return next;
}

export async function resetAllAmbientChannels(): Promise<AudioState> {
  const next = await updateStorageValue('audio', (prev) => ({
    ...prev,
    ambientChannels: { ...DEFAULT_AMBIENT_CHANNELS },
  }));
  await pushAudioStateToOffscreen(next);
  return next;
}
