import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Headphones,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sliders,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AMBIENT_CHANNELS_META,
  MUSIC_PLAYLISTS,
  ROYALTY_FREE_TRACKS,
} from '../../shared/data/tracks';
import { sendExtensionMessage } from '../../shared/messaging/messages';
import { DEFAULT_AMBIENT_CHANNELS } from '../../shared/storage/defaults';
import type {
  AmbientChannelId,
  AudioState,
  MusicTrack,
  SoundPreset,
} from '../../shared/types';

interface MusicMixerWidgetProps {
  audioState: AudioState;
  onUpdateAudio: (updater: (prev: AudioState) => AudioState) => Promise<void>;
}

export const MusicMixerWidget: React.FC<MusicMixerWidgetProps> = ({
  audioState,
  onUpdateAudio,
}) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'music' | 'ambient' | 'presets'>('music');
  const [showAddStream, setShowAddStream] = useState(false);
  const [streamTitle, setStreamTitle] = useState('');
  const [streamUrl, setStreamUrl] = useState('');
  const [presetName, setPresetName] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        open &&
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const allTracks = [...audioState.customTracks, ...ROYALTY_FREE_TRACKS];
  const currentTrack =
    allTracks.find((t) => t.id === audioState.currentTrackId) ??
    ROYALTY_FREE_TRACKS[0];

  const activeAmbientCount = Object.values(audioState.ambientChannels).filter(
    (v) => v > 0.01
  ).length;

  const handleTogglePlay = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const res = await sendExtensionMessage({ type: 'AUDIO_TOGGLE_PLAY' });
    if (!res) {
      await onUpdateAudio((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
    }
  };

  const handleSelectPlaylist = async (playlistId: string) => {
    const firstInPlaylist =
      allTracks.find((t) => t.playlistId === playlistId) ?? currentTrack;
    const res = await sendExtensionMessage({
      type: 'AUDIO_SELECT_TRACK',
      payload: {
        trackId: firstInPlaylist.id,
        playlistId,
        autoPlay: true,
      },
    });
    if (!res) {
      await onUpdateAudio((prev) => ({
        ...prev,
        currentPlaylistId: playlistId,
        currentTrackId: firstInPlaylist.id,
        musicEnabled: true,
        isPlaying: true,
      }));
    }
  };

  const handleSelectTrack = async (track: MusicTrack) => {
    const res = await sendExtensionMessage({
      type: 'AUDIO_SELECT_TRACK',
      payload: {
        trackId: track.id,
        playlistId: track.playlistId,
        autoPlay: true,
      },
    });
    if (!res) {
      await onUpdateAudio((prev) => ({
        ...prev,
        currentTrackId: track.id,
        currentPlaylistId: track.playlistId,
        musicEnabled: true,
        isPlaying: true,
      }));
    }
  };

  const handleAmbientSlider = async (
    channel: AmbientChannelId,
    volume: number
  ) => {
    const res = await sendExtensionMessage({
      type: 'AUDIO_SET_AMBIENT_CHANNEL',
      payload: { channel, volume },
    });
    if (!res) {
      await onUpdateAudio((prev) => ({
        ...prev,
        isPlaying: volume > 0 ? true : prev.isPlaying,
        ambientChannels: {
          ...prev.ambientChannels,
          [channel]: volume,
        },
      }));
    }
  };

  const handleAddCustomStream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!streamTitle.trim() || !streamUrl.trim()) return;
    const custom: MusicTrack = {
      id: `track-custom-${Date.now()}`,
      title: streamTitle.trim(),
      artist: 'Custom Stream / Audio',
      playlistId: audioState.currentPlaylistId,
      url: streamUrl.trim(),
      license: 'User Provided Stream',
      sourceUrl: streamUrl.trim(),
      isCustom: true,
    };
    const nextState: AudioState = {
      ...audioState,
      customTracks: [custom, ...audioState.customTracks],
      currentTrackId: custom.id,
      musicEnabled: true,
      isPlaying: true,
    };
    setStreamTitle('');
    setStreamUrl('');
    setShowAddStream(false);
    const res = await sendExtensionMessage({
      type: 'AUDIO_APPLY_STATE',
      payload: { state: nextState },
    });
    if (!res) {
      await onUpdateAudio(() => nextState);
    }
  };

  const handleApplyPreset = async (preset: SoundPreset) => {
    const firstTrack =
      allTracks.find((t) => t.playlistId === preset.playlistId) ?? currentTrack;
    const nextState: AudioState = {
      ...audioState,
      isPlaying: true,
      currentPlaylistId: preset.playlistId,
      currentTrackId: firstTrack.id,
      musicEnabled: preset.musicEnabled,
      musicVolume: preset.musicVolume,
      ambientChannels: {
        ...DEFAULT_AMBIENT_CHANNELS,
        ...preset.ambientChannels,
      },
    };
    const res = await sendExtensionMessage({
      type: 'AUDIO_APPLY_STATE',
      payload: { state: nextState },
    });
    if (!res) {
      await onUpdateAudio(() => nextState);
    }
  };

  const handleSaveCurrentPreset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    const preset: SoundPreset = {
      id: `preset-${Date.now()}`,
      name: presetName.trim(),
      playlistId: audioState.currentPlaylistId,
      musicEnabled: audioState.musicEnabled,
      musicVolume: audioState.musicVolume,
      ambientChannels: { ...audioState.ambientChannels },
    };
    setPresetName('');
    await onUpdateAudio((prev) => ({
      ...prev,
      savedPresets: [preset, ...prev.savedPresets],
    }));
  };

  const playlistTracks = allTracks.filter(
    (t) => t.playlistId === audioState.currentPlaylistId
  );

  return (
    <div ref={containerRef} className="relative">
      {/* Top-Left Compact Sound Pill */}
      <div className="flex items-center rounded-full glass-pill overflow-hidden text-white">
        <button
          onClick={handleTogglePlay}
          title={audioState.isPlaying ? 'Pause focus audio' : 'Play focus audio'}
          className={`p-2 transition ${
            audioState.isPlaying
              ? 'text-teal-300 hover:bg-white/15'
              : 'text-white/80 hover:bg-white/15'
          }`}
        >
          {audioState.isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current" />
          )}
        </button>

        <button
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 pr-3.5 pl-1 py-1.5 text-xs hover:bg-white/10 transition"
        >
          {audioState.isPlaying && !audioState.masterMuted ? (
            <span className="flex items-end gap-[2px] h-3.5 px-0.5">
              <span className="w-[2px] bg-teal-300 rounded-full eq-bar-1" />
              <span className="w-[2px] bg-teal-300 rounded-full eq-bar-2" />
              <span className="w-[2px] bg-teal-300 rounded-full eq-bar-3" />
            </span>
          ) : (
            <Headphones className="w-3.5 h-3.5 text-teal-300" />
          )}
          <span className="font-medium max-w-[155px] truncate">
            {audioState.isPlaying
              ? audioState.musicEnabled
                ? currentTrack.title
                : 'Ambient Soundscape'
              : 'Focus Sound'}
          </span>
          {activeAmbientCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-teal-400/20 text-teal-200 text-[10px] font-semibold">
              +{activeAmbientCount}
            </span>
          )}
        </button>
      </div>

      {/* Expanded Audio & Ambient Soundscape Studio */}
      {open && (
        <div className="absolute left-0 mt-2.5 w-80 sm:w-96 glass-panel rounded-2xl p-4 text-white z-40 space-y-3.5 animate-fade-in">
          {/* Top Master Bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-teal-400/20 border border-teal-400/30 flex items-center justify-center">
                <Headphones className="w-4 h-4 text-teal-300" />
              </div>
              <div>
                <h3 className="text-sm font-semibold leading-tight">
                  Focus Sound Studio
                </h3>
                <p className="text-[11px] text-white/55">
                  Plays across tabs · Royalty-Free & Web Audio
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={async () => {
                  const nextMuted = !audioState.masterMuted;
                  const res = await sendExtensionMessage({
                    type: 'AUDIO_SET_MASTER_MUTED',
                    payload: { muted: nextMuted },
                  });
                  if (!res) {
                    await onUpdateAudio((prev) => ({
                      ...prev,
                      masterMuted: nextMuted,
                    }));
                  }
                }}
                title={audioState.masterMuted ? 'Unmute' : 'Mute all'}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80"
              >
                {audioState.masterMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-300" />
                ) : (
                  <Volume2 className="w-4 h-4 text-teal-300" />
                )}
              </button>

              <button
                onClick={() => handleTogglePlay()}
                className="px-3 py-1.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold text-xs flex items-center gap-1 transition"
              >
                {audioState.isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" /> Play
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Sub-Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/5 border border-white/10 text-xs">
            <button
              onClick={() => setTab('music')}
              className={`py-1.5 rounded-lg font-medium flex items-center justify-center gap-1.5 transition ${
                tab === 'music'
                  ? 'bg-white/15 text-white'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <Music className="w-3.5 h-3.5" /> Music
            </button>
            <button
              onClick={() => setTab('ambient')}
              className={`py-1.5 rounded-lg font-medium flex items-center justify-center gap-1.5 transition ${
                tab === 'ambient'
                  ? 'bg-white/15 text-white'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" /> Mixer
              {activeAmbientCount > 0 && (
                <span className="text-[10px] text-teal-300">
                  ({activeAmbientCount})
                </span>
              )}
            </button>
            <button
              onClick={() => setTab('presets')}
              className={`py-1.5 rounded-lg font-medium flex items-center justify-center gap-1.5 transition ${
                tab === 'presets'
                  ? 'bg-white/15 text-white'
                  : 'text-white/60 hover:text-white'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" /> Presets
            </button>
          </div>

          {/* TAB 1: Royalty-Free Music Channels */}
          {tab === 'music' && (
            <div className="space-y-3">
              {/* Music Layer Enable + Volume */}
              <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/5">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={audioState.musicEnabled}
                    onChange={async (e) => {
                      const enabled = e.target.checked;
                      const res = await sendExtensionMessage({
                        type: 'AUDIO_SET_MUSIC_ENABLED',
                        payload: { enabled },
                      });
                      if (!res) {
                        await onUpdateAudio((prev) => ({
                          ...prev,
                          musicEnabled: enabled,
                        }));
                      }
                    }}
                    className="accent-teal-400"
                  />
                  <span>Music Channel</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      sendExtensionMessage({ type: 'AUDIO_PREV_TRACK' })
                    }
                    className="p-1 text-white/65 hover:text-white"
                    title="Previous track"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() =>
                      sendExtensionMessage({ type: 'AUDIO_NEXT_TRACK' })
                    }
                    className="p-1 text-white/65 hover:text-white"
                    title="Next track"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={audioState.musicVolume}
                    onChange={async (e) => {
                      const volume = Number(e.target.value);
                      const res = await sendExtensionMessage({
                        type: 'AUDIO_SET_MUSIC_VOLUME',
                        payload: { volume },
                      });
                      if (!res) {
                        await onUpdateAudio((prev) => ({
                          ...prev,
                          musicVolume: volume,
                        }));
                      }
                    }}
                    className="w-20 accent-teal-400"
                  />
                </div>
              </div>

              {/* Playlist Pills */}
              <div className="grid grid-cols-3 gap-1.5">
                {MUSIC_PLAYLISTS.map((pl) => {
                  const active = audioState.currentPlaylistId === pl.id;
                  return (
                    <button
                      key={pl.id}
                      onClick={() => handleSelectPlaylist(pl.id)}
                      className={`p-2 rounded-xl border text-left transition ${
                        active
                          ? 'bg-teal-400/15 border-teal-400/50 text-white'
                          : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      <div className="text-[11px] font-semibold truncate">
                        {pl.name}
                      </div>
                      <div className="text-[10px] text-white/50 truncate">
                        {pl.mood}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Tracks in Active Playlist */}
              <div className="max-h-48 overflow-y-auto space-y-1">
                {playlistTracks.map((track) => {
                  const isCurrent = currentTrack.id === track.id;
                  return (
                    <div
                      key={track.id}
                      onClick={() => handleSelectTrack(track)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl cursor-pointer transition ${
                        isCurrent
                          ? 'bg-teal-400/20 border border-teal-400/35'
                          : 'bg-white/[0.04] hover:bg-white/10 border border-transparent'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium truncate flex items-center gap-1.5">
                          {isCurrent && audioState.isPlaying && (
                            <span className="w-2 h-2 rounded-full bg-teal-300 animate-pulse shrink-0" />
                          )}
                          <span className="truncate">{track.title}</span>
                        </div>
                        <div className="text-[10px] text-white/55 truncate">
                          {track.artist} · {track.license}
                        </div>
                      </div>

                      {track.isCustom && (
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            await onUpdateAudio((prev) => ({
                              ...prev,
                              customTracks: prev.customTracks.filter(
                                (c) => c.id !== track.id
                              ),
                            }));
                          }}
                          className="text-white/40 hover:text-rose-300 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add Custom Stream URL */}
              {!showAddStream ? (
                <button
                  onClick={() => setShowAddStream(true)}
                  className="w-full py-1.5 rounded-xl border border-dashed border-white/20 text-xs text-white/65 hover:text-white hover:border-white/40 flex items-center justify-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Custom Stream / MP3 URL
                </button>
              ) : (
                <form
                  onSubmit={handleAddCustomStream}
                  className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-2"
                >
                  <input
                    type="text"
                    value={streamTitle}
                    onChange={(e) => setStreamTitle(e.target.value)}
                    placeholder="Track or radio station title..."
                    className="w-full bg-slate-900/80 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-teal-400"
                  />
                  <input
                    type="url"
                    value={streamUrl}
                    onChange={(e) => setStreamUrl(e.target.value)}
                    placeholder="https://example.com/stream.mp3"
                    className="w-full bg-slate-900/80 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-teal-400"
                  />
                  <div className="flex justify-end gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setShowAddStream(false)}
                      className="px-2.5 py-1 rounded-lg text-white/60 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 rounded-lg bg-teal-400 text-slate-950 font-semibold"
                    >
                      Save & Play
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* TAB 2: 9-Channel Ambient Soundscape Mixer */}
          {tab === 'ambient' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[11px] text-white/60">
                <span>Layer multiple soundscapes simultaneously</span>
                <button
                  onClick={() =>
                    sendExtensionMessage({ type: 'AUDIO_STOP_ALL_AMBIENT' })
                  }
                  className="flex items-center gap-1 text-teal-300 hover:underline"
                >
                  <RotateCcw className="w-3 h-3" /> Reset sliders
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                {AMBIENT_CHANNELS_META.map((ch) => {
                  const val = audioState.ambientChannels[ch.id] ?? 0;
                  return (
                    <div
                      key={ch.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/[0.04]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-white flex items-center gap-1.5">
                          <span>{ch.label}</span>
                          {val > 0.01 && (
                            <span className="text-[10px] text-teal-300 font-mono">
                              {Math.round(val * 100)}%
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-white/50 truncate">
                          {ch.subtitle}
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={val}
                        onChange={(e) =>
                          handleAmbientSlider(ch.id, Number(e.target.value))
                        }
                        className="w-28 accent-teal-400"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: Saved One-Click Mix Presets */}
          {tab === 'presets' && (
            <div className="space-y-3">
              <form onSubmit={handleSaveCurrentPreset} className="flex gap-1.5">
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Save current mix as preset..."
                  className="flex-1 bg-white/10 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-teal-400"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold"
                >
                  Save
                </button>
              </form>

              <div className="max-h-52 overflow-y-auto space-y-1.5">
                {audioState.savedPresets.map((preset) => {
                  const activeLayers = Object.entries(preset.ambientChannels)
                    .filter(([, v]) => v > 0.01)
                    .map(([k]) => k.replace('_', ' '));
                  return (
                    <div
                      key={preset.id}
                      onClick={() => handleApplyPreset(preset)}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 cursor-pointer transition"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">
                          {preset.name}
                        </div>
                        <div className="text-[10px] text-white/55 truncate">
                          {preset.musicEnabled ? 'Music + ' : 'Pure Ambient: '}
                          {activeLayers.join(', ') || 'Music only'}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateAudio((prev) => ({
                            ...prev,
                            savedPresets: prev.savedPresets.filter(
                              (p) => p.id !== preset.id
                            ),
                          }));
                        }}
                        className="text-white/40 hover:text-rose-300"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
