import type { RuntimeMessage } from '../shared/messaging/messages';
import {
  setStorageValue,
  updateStorageValue,
} from '../shared/storage/chrome-storage';
import {
  ALARM_BLOCKER_RESYNC,
  grantTemporaryDomainPass,
  syncBlockerDynamicRules,
} from './blocker-manager';
import {
  ALARM_FOCUS_END,
  completeOrSkipFocusPhase,
  pauseFocusSession,
  resetFocusSession,
  setFocusPresetMode,
  startFocusSession,
} from './focus-manager';
import {
  pushAudioStateToOffscreen,
  resetAllAmbientChannels,
  selectAudioTrack,
  setAmbientChannelVolume,
  setAudioPlaying,
  stepAudioTrack,
  toggleAudioPlaying,
  triggerOffscreenChime,
} from './offscreen-controller';

chrome.runtime.onInstalled.addListener(() => {
  syncBlockerDynamicRules().catch(() => {});
});

chrome.runtime.onStartup.addListener(() => {
  syncBlockerDynamicRules().catch(() => {});
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_FOCUS_END) {
    completeOrSkipFocusPhase(
      true,
      () => triggerOffscreenChime(),
      async (shouldPlay) => {
        await setAudioPlaying(shouldPlay);
      }
    ).catch(() => {});
  } else if (alarm.name === ALARM_BLOCKER_RESYNC) {
    syncBlockerDynamicRules().catch(() => {});
  }
});

chrome.runtime.onMessage.addListener(
  (message: RuntimeMessage, _sender, sendResponse) => {
    // Ignore messages addressed directly to the offscreen document
    if ('target' in message && message.target === 'offscreen') {
      return false;
    }

    const handleAsync = async () => {
      switch (message.type) {
        case 'FOCUS_START':
        case 'FOCUS_RESUME': {
          const focus = await startFocusSession(
            message.type === 'FOCUS_START' ? message.payload : undefined,
            async (shouldPlay) => {
              await setAudioPlaying(shouldPlay);
            }
          );
          return { ok: true, focus };
        }
        case 'FOCUS_PAUSE': {
          const focus = await pauseFocusSession();
          return { ok: true, focus };
        }
        case 'FOCUS_RESET': {
          const focus = await resetFocusSession();
          return { ok: true, focus };
        }
        case 'FOCUS_SKIP_PHASE': {
          const focus = await completeOrSkipFocusPhase(false);
          return { ok: true, focus };
        }
        case 'FOCUS_SET_MODE': {
          const focus = await setFocusPresetMode(
            message.payload.timerMode,
            message.payload.durationSeconds
          );
          return { ok: true, focus };
        }
        case 'BLOCKER_TEMP_ALLOW': {
          await grantTemporaryDomainPass(
            message.payload.domain,
            message.payload.minutes
          );
          return { ok: true };
        }
        case 'BLOCKER_SYNC_RULES': {
          await syncBlockerDynamicRules();
          return { ok: true };
        }
        case 'AUDIO_TOGGLE_PLAY': {
          const audio = await toggleAudioPlaying();
          return { ok: true, audio };
        }
        case 'AUDIO_SET_PLAYING': {
          const audio = await setAudioPlaying(message.payload.isPlaying);
          return { ok: true, audio };
        }
        case 'AUDIO_SELECT_TRACK': {
          const audio = await selectAudioTrack(
            message.payload.trackId,
            message.payload.playlistId,
            message.payload.autoPlay ?? true
          );
          return { ok: true, audio };
        }
        case 'AUDIO_NEXT_TRACK': {
          const audio = await stepAudioTrack(1);
          return { ok: true, audio };
        }
        case 'AUDIO_PREV_TRACK': {
          const audio = await stepAudioTrack(-1);
          return { ok: true, audio };
        }
        case 'AUDIO_SET_MUSIC_VOLUME': {
          const audio = await updateStorageValue('audio', (prev) => ({
            ...prev,
            musicVolume: message.payload.volume,
          }));
          await pushAudioStateToOffscreen(audio);
          return { ok: true, audio };
        }
        case 'AUDIO_SET_MUSIC_ENABLED': {
          const audio = await updateStorageValue('audio', (prev) => ({
            ...prev,
            musicEnabled: message.payload.enabled,
          }));
          await pushAudioStateToOffscreen(audio);
          return { ok: true, audio };
        }
        case 'AUDIO_SET_MASTER_MUTED': {
          const audio = await updateStorageValue('audio', (prev) => ({
            ...prev,
            masterMuted: message.payload.muted,
          }));
          await pushAudioStateToOffscreen(audio);
          return { ok: true, audio };
        }
        case 'AUDIO_SET_AMBIENT_CHANNEL': {
          const audio = await setAmbientChannelVolume(
            message.payload.channel,
            message.payload.volume
          );
          return { ok: true, audio };
        }
        case 'AUDIO_STOP_ALL_AMBIENT': {
          const audio = await resetAllAmbientChannels();
          return { ok: true, audio };
        }
        case 'AUDIO_APPLY_STATE': {
          await setStorageValue('audio', message.payload.state);
          await pushAudioStateToOffscreen(message.payload.state);
          return { ok: true, audio: message.payload.state };
        }
        default:
          return { ok: false };
      }
    };

    handleAsync()
      .then((res) => sendResponse(res))
      .catch((err) =>
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        })
      );

    return true; // keep sendResponse channel open for async handler
  }
);
