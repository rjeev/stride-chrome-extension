import type {
  AmbientChannelId,
  AudioState,
  FocusPhase,
  TimerPresetMode,
} from '../types';

export type RuntimeMessage =
  // Focus Timer commands handled by background service worker
  | {
      type: 'FOCUS_START';
      payload?: {
        durationSeconds?: number;
        phase?: FocusPhase;
        timerMode?: TimerPresetMode;
        activeTaskLabel?: string;
        activeTodoId?: string;
      };
    }
  | { type: 'FOCUS_PAUSE' }
  | { type: 'FOCUS_RESUME' }
  | { type: 'FOCUS_RESET' }
  | { type: 'FOCUS_SKIP_PHASE' }
  | {
      type: 'FOCUS_SET_MODE';
      payload: {
        timerMode: TimerPresetMode;
        durationSeconds: number;
      };
    }
  | {
      type: 'BLOCKER_TEMP_ALLOW';
      payload: {
        domain: string;
        minutes: number;
      };
    }
  | { type: 'BLOCKER_SYNC_RULES' }
  // Audio commands routed through service worker to offscreen document
  | { type: 'AUDIO_TOGGLE_PLAY' }
  | { type: 'AUDIO_SET_PLAYING'; payload: { isPlaying: boolean } }
  | {
      type: 'AUDIO_SELECT_TRACK';
      payload: { trackId: string; playlistId?: string; autoPlay?: boolean };
    }
  | { type: 'AUDIO_NEXT_TRACK' }
  | { type: 'AUDIO_PREV_TRACK' }
  | { type: 'AUDIO_SET_MUSIC_VOLUME'; payload: { volume: number } }
  | { type: 'AUDIO_SET_MUSIC_ENABLED'; payload: { enabled: boolean } }
  | { type: 'AUDIO_SET_MASTER_MUTED'; payload: { muted: boolean } }
  | {
      type: 'AUDIO_SET_AMBIENT_CHANNEL';
      payload: { channel: AmbientChannelId; volume: number };
    }
  | { type: 'AUDIO_STOP_ALL_AMBIENT' }
  | { type: 'AUDIO_APPLY_STATE'; payload: { state: AudioState } }
  // Direct internal command targeted purely at offscreen document
  | {
      type: 'OFFSCREEN_SYNC_AUDIO';
      target: 'offscreen';
      payload: { state: AudioState };
    }
  | {
      type: 'OFFSCREEN_PLAY_CHIME';
      target: 'offscreen';
    };

export async function sendExtensionMessage<T = { ok: boolean }>(
  message: RuntimeMessage
): Promise<T | null> {
  if (
    typeof chrome !== 'undefined' &&
    chrome.runtime &&
    typeof chrome.runtime.sendMessage === 'function'
  ) {
    try {
      return (await chrome.runtime.sendMessage(message)) as T;
    } catch {
      return null;
    }
  }
  return null;
}
