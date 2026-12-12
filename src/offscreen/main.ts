import type { RuntimeMessage } from '../shared/messaging/messages';
import { OffscreenAudioController } from './music-player';

const controller = new OffscreenAudioController();

if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener(
    (message: RuntimeMessage, _sender, sendResponse) => {
      if (message.type === 'OFFSCREEN_SYNC_AUDIO') {
        controller.syncState(message.payload.state);
        sendResponse({ ok: true });
        return false;
      }
      if (message.type === 'OFFSCREEN_PLAY_CHIME') {
        controller.playChime();
        sendResponse({ ok: true });
        return false;
      }
      return false;
    }
  );
}
