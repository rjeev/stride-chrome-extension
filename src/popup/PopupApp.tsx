import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Check,
  CloudRain,
  Coffee,
  Compass,
  ExternalLink,
  Flame,
  Headphones,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
  SkipBack,
  SkipForward,
  Sparkles,
  Target,
  Trees,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { resolveWallpaperById } from '../newtab/services/wallpaper-service';
import { ROYALTY_FREE_TRACKS } from '../shared/data/tracks';
import { useChromeStorage } from '../shared/hooks/useChromeStorage';
import { useFocusTimer } from '../shared/hooks/useFocusTimer';
import { sendExtensionMessage } from '../shared/messaging/messages';
import { DEFAULT_AMBIENT_CHANNELS, getTodayDateKey } from '../shared/storage/defaults';
import type {
  AmbientChannelId,
  AudioState,
  SoundPreset,
  TodoItem,
} from '../shared/types';

interface SoundTileConfig {
  id: AmbientChannelId;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const SOUND_TILES: SoundTileConfig[] = [
  { id: 'rain', label: 'Soft Rain', icon: CloudRain },
  { id: 'ocean', label: 'Ocean Surf', icon: Waves },
  { id: 'forest', label: 'Forest Wind', icon: Trees },
  { id: 'fireplace', label: 'Warm Hearth', icon: Flame },
  { id: 'cafe', label: 'Cozy Cafe', icon: Coffee },
  { id: 'brown_noise', label: 'Brown Noise', icon: AudioLines },
];

interface SoundscapeTileProps {
  tile: SoundTileConfig;
  volume: number;
  onChange: (channel: AmbientChannelId, volume: number) => void;
}

const SoundscapeTile: React.FC<SoundscapeTileProps> = ({
  tile,
  volume,
  onChange,
}) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const Icon = tile.icon;
  const active = volume > 0.01;
  const pct = Math.round(volume * 100);

  const updateFromClientX = (clientX: number) => {
    if (!barRef.current) return;
    const rect = barRef.current.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onChange(tile.id, Number(ratio.toFixed(2)));
  };

  return (
    <div
      className={`group relative rounded-xl p-2.5 border transition-all duration-200 select-none ${
        active
          ? 'bg-gradient-to-b from-teal-400/[0.16] to-teal-500/[0.07] border-teal-400/40 shadow-[inset_0_1px_0_0_rgba(94,234,212,0.2)]'
          : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/[0.07]'
      }`}
    >
      {/* Click top row to toggle 0% <-> 45% */}
      <button
        type="button"
        onClick={() => onChange(tile.id, active ? 0 : 0.45)}
        className="w-full flex items-center justify-between gap-1.5 text-left mb-2"
      >
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition ${
              active
                ? 'bg-teal-400/25 text-teal-200'
                : 'bg-white/[0.06] text-white/55 group-hover:text-white/80'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
          </div>
          <span
            className={`text-[11.5px] font-medium truncate transition ${
              active ? 'text-white' : 'text-white/70 group-hover:text-white/90'
            }`}
          >
            {tile.label}
          </span>
        </div>

        <span
          className={`text-[10px] timer-numerals font-semibold shrink-0 ${
            active ? 'text-teal-300' : 'text-white/30'
          }`}
        >
          {active ? `${pct}%` : 'Off'}
        </span>
      </button>

      {/* Custom Tactile Scrub Bar (no native browser slider!) */}
      <div
        ref={barRef}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) {
            updateFromClientX(e.clientX);
          }
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        className="relative h-3 flex items-center cursor-ew-resize touch-none"
        title={`Drag to adjust ${tile.label} volume`}
      >
        <div className="w-full h-1.5 rounded-full bg-black/40 border border-white/[0.06] overflow-hidden">
          <div
            className={`h-full rounded-full transition-[width] duration-75 ${
              active
                ? 'bg-gradient-to-r from-teal-400 to-cyan-300'
                : 'bg-white/20'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        {active && (
          <div
            className="absolute w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_rgba(45,212,191,0.9)] pointer-events-none -translate-x-1/2 transition-[left] duration-75"
            style={{ left: `${Math.max(4, Math.min(96, pct))}%` }}
          />
        )}
      </div>
    </div>
  );
};

export const PopupApp: React.FC = () => {
  const [focusState, updateFocus] = useChromeStorage('focus');
  const [audioState, updateAudio] = useChromeStorage('audio');
  const [todoState, updateTodos] = useChromeStorage('todos');
  const [mainFocus] = useChromeStorage('mainFocus');
  const [statsState] = useChromeStorage('stats');
  const [wallpaperState] = useChromeStorage('wallpaper');
  const { formatted, progress } = useFocusTimer(focusState);

  const [activeTabDomain, setActiveTabDomain] = useState<string>('');
  const [quickTodoText, setQuickTodoText] = useState('');

  useEffect(() => {
    if (typeof chrome !== 'undefined' && chrome.tabs?.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const urlStr = tabs[0]?.url;
        if (!urlStr) return;
        try {
          const u = new URL(urlStr);
          if (u.protocol === 'http:' || u.protocol === 'https:') {
            setActiveTabDomain(u.hostname.replace(/^www\./, '').toLowerCase());
          }
        } catch {
          // Ignore internal chrome:// URLs
        }
      });
    }
  }, []);

  const currentWallpaper = resolveWallpaperById(
    wallpaperState.currentWallpaperId,
    wallpaperState
  );

  const isCurrentSiteBlocked =
    Boolean(activeTabDomain) &&
    focusState.blockedDomains.includes(activeTabDomain);

  const handleToggleCurrentSiteBlock = async () => {
    if (!activeTabDomain) return;
    await updateFocus((prev) => ({
      ...prev,
      blockedDomains: prev.blockedDomains.includes(activeTabDomain)
        ? prev.blockedDomains.filter((d) => d !== activeTabDomain)
        : [activeTabDomain, ...prev.blockedDomains],
    }));
    await sendExtensionMessage({ type: 'BLOCKER_SYNC_RULES' });
  };

  const handleSelectQuickDuration = async (mins: number) => {
    const mode = mins === 50 ? 'deepwork' : mins === 25 ? 'pomodoro' : 'custom';
    const durationSeconds = mins * 60;
    const res = await sendExtensionMessage({
      type: 'FOCUS_SET_MODE',
      payload: { timerMode: mode, durationSeconds },
    });
    if (!res) {
      await updateFocus((prev) => ({
        ...prev,
        timerMode: mode,
        phase: 'focus',
        status: 'idle',
        durationSeconds,
        remainingSeconds: durationSeconds,
        targetEndTime: null,
      }));
    }
  };

  const handleAmbientChange = async (
    channel: AmbientChannelId,
    volume: number
  ) => {
    const res = await sendExtensionMessage({
      type: 'AUDIO_SET_AMBIENT_CHANNEL',
      payload: { channel, volume },
    });
    if (!res) {
      await updateAudio((prev) => ({
        ...prev,
        isPlaying: volume > 0 ? true : prev.isPlaying,
        ambientChannels: {
          ...prev.ambientChannels,
          [channel]: volume,
        },
      }));
    }
  };

  const handleApplyPreset = async (preset: SoundPreset) => {
    const allTracks = [...audioState.customTracks, ...ROYALTY_FREE_TRACKS];
    const firstTrack =
      allTracks.find((t) => t.playlistId === preset.playlistId) ??
      ROYALTY_FREE_TRACKS[0];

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
      await updateAudio(() => nextState);
    }
  };

  const handleQuickAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickTodoText.trim();
    if (!cleaned) return;
    const item: TodoItem = {
      id: `todo-${Date.now()}`,
      listId: 'today',
      text: cleaned,
      completed: false,
      priority: 'medium',
      createdAt: Date.now(),
    };
    setQuickTodoText('');
    await updateTodos((prev) => ({
      ...prev,
      items: [item, ...prev.items],
    }));
  };

  const handleStartFocusOnTodo = async (item: TodoItem) => {
    await sendExtensionMessage({
      type: 'FOCUS_START',
      payload: {
        activeTaskLabel: item.text,
        activeTodoId: item.id,
        phase: 'focus',
      },
    });
  };

  const allTracks = [...audioState.customTracks, ...ROYALTY_FREE_TRACKS];
  const currentTrack =
    allTracks.find((t) => t.id === audioState.currentTrackId) ??
    ROYALTY_FREE_TRACKS[0];

  const todayAll = todoState.items.filter((i) => i.listId === 'today');
  const todayCompletedCount = todayAll.filter((i) => i.completed).length;
  const todayIncomplete = todayAll.filter((i) => !i.completed).slice(0, 3);

  const todayStats = statsState.history[getTodayDateKey()];
  const todayFocusMins = todayStats?.focusMinutes ?? 0;

  const isRunning = focusState.status === 'running';
  const activePriority = focusState.activeTaskLabel || mainFocus.text;
  const selectedMins = Math.round(focusState.durationSeconds / 60);

  return (
    <div className="relative w-[380px] bg-[#070b14] text-white overflow-hidden">
      {/* Subtle Ambient Wallpaper & Aurora Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {currentWallpaper.thumbnailUrl && (
          <img
            src={currentWallpaper.thumbnailUrl}
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-[0.18] blur-2xl scale-125"
          />
        )}
        <div
          className="absolute -top-20 -left-16 w-56 h-56 rounded-full blur-3xl opacity-30"
          style={{
            background:
              'radial-gradient(circle, rgba(45, 212, 191, 0.55) 0%, transparent 70%)',
          }}
        />
        <div
          className="absolute -top-16 -right-16 w-56 h-56 rounded-full blur-3xl opacity-25"
          style={{
            background:
              'radial-gradient(circle, rgba(99, 102, 241, 0.6) 0%, transparent 70%)',
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#070b14]/55 via-[#070b14]/85 to-[#070b14]/95" />
      </div>

      {/* Main Content Stack */}
      <div className="relative z-10 p-4 space-y-3">
        {/* Top Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-teal-400/25 to-indigo-500/25 border border-teal-300/30 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)] flex items-center justify-center">
              <Compass className="w-4 h-4 text-teal-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-semibold tracking-tight text-white">
                  Stride
                </span>
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[10px] text-white/70">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isRunning
                        ? 'bg-emerald-400 animate-pulse'
                        : audioState.isPlaying
                        ? 'bg-teal-300 animate-pulse'
                        : 'bg-white/35'
                    }`}
                  />
                  {isRunning
                    ? 'In Flow'
                    : audioState.isPlaying
                    ? 'Audio Live'
                    : 'Ready'}
                </span>
              </div>
              <p className="text-[10.5px] text-white/45 leading-tight mt-0.5">
                {todayFocusMins > 0
                  ? `${todayFocusMins}m focused today`
                  : 'Focus & Soundscape Sanctuary'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/[0.05] border border-white/[0.08] text-[11px] font-medium text-amber-200/90"
              title="Consecutive daily focus streak"
            >
              <Flame className="w-3 h-3 text-amber-400" />
              <span className="timer-numerals">{statsState.currentStreak}d</span>
            </div>

            <button
              onClick={() => {
                if (typeof chrome !== 'undefined' && chrome.tabs) {
                  chrome.tabs.create({ url: 'chrome://newtab' });
                } else {
                  window.open('newtab.html', '_blank');
                }
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.1] text-[11px] font-medium text-white/90 transition"
            >
              <span>New Tab</span>
              <ExternalLink className="w-3 h-3 text-teal-300" />
            </button>
          </div>
        </header>

        {/* CARD 1: Hero Focus Timer */}
        <section className="popup-card rounded-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider ${
                  focusState.phase === 'focus'
                    ? 'bg-teal-400/15 text-teal-300 border border-teal-400/25'
                    : 'bg-indigo-400/15 text-indigo-200 border border-indigo-400/25'
                }`}
              >
                {focusState.phase === 'focus'
                  ? 'Focus Block'
                  : focusState.phase === 'short_break'
                  ? 'Short Break'
                  : 'Long Break'}
              </span>

              {focusState.status === 'idle' && (
                <div className="flex items-center gap-0.5 bg-black/30 p-0.5 rounded-lg border border-white/[0.06]">
                  {[15, 25, 50].map((mins) => (
                    <button
                      key={mins}
                      onClick={() => handleSelectQuickDuration(mins)}
                      className={`px-1.5 py-0.5 rounded text-[10px] timer-numerals font-medium transition ${
                        selectedMins === mins
                          ? 'bg-white/15 text-white'
                          : 'text-white/45 hover:text-white/80'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              )}
            </div>

            <span className="text-[10.5px] text-white/45 timer-numerals">
              {focusState.completedRoundsToday} blocks done
            </span>
          </div>

          {/* Countdown + Primary Transport */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[2.5rem] font-semibold leading-none text-white timer-numerals">
                {formatted}
              </div>
              {activePriority && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-white/65 max-w-[195px]">
                  <Target className="w-3 h-3 text-teal-300 shrink-0" />
                  <span className="truncate">{activePriority}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => sendExtensionMessage({ type: 'FOCUS_RESET' })}
                className="w-8 h-8 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-white/65 hover:text-white transition"
                title="Reset timer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => sendExtensionMessage({ type: 'FOCUS_SKIP_PHASE' })}
                className="w-8 h-8 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.08] flex items-center justify-center text-white/65 hover:text-white transition"
                title="Skip to next phase"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() =>
                  sendExtensionMessage({
                    type: isRunning ? 'FOCUS_PAUSE' : 'FOCUS_START',
                  })
                }
                className={`h-9 px-4 rounded-xl font-semibold text-xs flex items-center gap-1.5 transition transform active:scale-95 ${
                  isRunning
                    ? 'bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200'
                    : 'bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-300 hover:to-emerald-300 text-slate-950 shadow-[0_6px_20px_-4px_rgba(45,212,191,0.55)]'
                }`}
              >
                {isRunning ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>
                      {focusState.status === 'paused' ? 'Resume' : 'Start'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Ultra-sleek Luminous Progress Bar */}
          <div className="w-full h-1 rounded-full bg-white/[0.07] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-teal-400 via-emerald-300 to-cyan-300 transition-all duration-300"
              style={{ width: `${Math.max(isRunning ? 2 : 0, Math.round(progress * 100))}%` }}
            />
          </div>

          {/* Smart Active Domain Shield Toggle */}
          {activeTabDomain && (
            <button
              onClick={handleToggleCurrentSiteBlock}
              className={`w-full py-1.5 px-2.5 rounded-xl border text-[11px] font-medium flex items-center justify-between transition ${
                isCurrentSiteBlocked
                  ? 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                  : 'bg-black/25 border-white/[0.07] text-white/65 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <span className="flex items-center gap-1.5 truncate">
                <Shield className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <span className="truncate">
                  {isCurrentSiteBlocked
                    ? `${activeTabDomain} shielded in Focus`
                    : `Block ${activeTabDomain} during Focus`}
                </span>
              </span>
              <span className="text-[10px] opacity-75 shrink-0 ml-2">
                {isCurrentSiteBlocked ? 'Unblock' : '+ Shield'}
              </span>
            </button>
          )}
        </section>

        {/* CARD 2: Focus Music & Tactile Soundscape Deck */}
        <section className="popup-card rounded-2xl p-3.5 space-y-3">
          {/* Now Playing Deck */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => sendExtensionMessage({ type: 'AUDIO_TOGGLE_PLAY' })}
                className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 transition ${
                  audioState.isPlaying
                    ? 'bg-teal-400/20 border-teal-400/40 text-teal-300'
                    : 'bg-white/[0.05] border-white/[0.08] text-white/60 hover:text-white'
                }`}
                title={audioState.isPlaying ? 'Pause audio' : 'Play audio'}
              >
                {audioState.isPlaying && !audioState.masterMuted ? (
                  <div className="flex items-end gap-[2.5px] h-3.5">
                    <span className="w-[2.5px] bg-teal-300 rounded-full eq-bar-1" />
                    <span className="w-[2.5px] bg-teal-300 rounded-full eq-bar-2" />
                    <span className="w-[2.5px] bg-teal-300 rounded-full eq-bar-3" />
                  </div>
                ) : (
                  <Headphones className="w-4 h-4" />
                )}
              </button>

              <div className="min-w-0">
                <div className="text-[12.5px] font-semibold text-white truncate">
                  {audioState.musicEnabled
                    ? currentTrack.title
                    : 'Pure Ambient Soundscape'}
                </div>
                <div className="flex items-center gap-1.5 text-[10.5px] text-white/45 truncate">
                  <span className="truncate">
                    {audioState.musicEnabled
                      ? currentTrack.artist
                      : 'Music muted · Ambient mixer active'}
                  </span>
                </div>
              </div>
            </div>

            {/* Unified Audio Transport */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => sendExtensionMessage({ type: 'AUDIO_PREV_TRACK' })}
                className="w-7 h-7 rounded-lg hover:bg-white/[0.08] flex items-center justify-center text-white/55 hover:text-white transition"
                title="Previous track"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => sendExtensionMessage({ type: 'AUDIO_TOGGLE_PLAY' })}
                className={`w-8 h-8 rounded-xl flex items-center justify-center transition ${
                  audioState.isPlaying
                    ? 'bg-teal-400 text-slate-950 shadow-[0_0_16px_-2px_rgba(45,212,191,0.6)]'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
                title={audioState.isPlaying ? 'Pause' : 'Play'}
              >
                {audioState.isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>

              <button
                onClick={() => sendExtensionMessage({ type: 'AUDIO_NEXT_TRACK' })}
                className="w-7 h-7 rounded-lg hover:bg-white/[0.08] flex items-center justify-center text-white/55 hover:text-white transition"
                title="Next track"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() =>
                  sendExtensionMessage({
                    type: 'AUDIO_SET_MASTER_MUTED',
                    payload: { muted: !audioState.masterMuted },
                  })
                }
                className="w-7 h-7 rounded-lg hover:bg-white/[0.08] flex items-center justify-center text-white/55 hover:text-white transition"
                title={audioState.masterMuted ? 'Unmute' : 'Mute'}
              >
                {audioState.masterMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* One-Click Vibe Presets Strip */}
          {audioState.savedPresets.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {audioState.savedPresets.slice(0, 3).map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => handleApplyPreset(preset)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-teal-400/15 border border-white/[0.07] hover:border-teal-400/30 text-[10.5px] font-medium text-white/75 hover:text-teal-200 whitespace-nowrap transition"
                >
                  <Sparkles className="w-2.5 h-2.5 text-teal-300" />
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          )}

          {/* 6-Tile Tactile Soundscape Grid */}
          <div className="grid grid-cols-2 gap-1.5">
            {SOUND_TILES.map((tile) => (
              <SoundscapeTile
                key={tile.id}
                tile={tile}
                volume={audioState.ambientChannels[tile.id] ?? 0}
                onChange={handleAmbientChange}
              />
            ))}
          </div>
        </section>

        {/* CARD 3: Today's Tasks */}
        <section className="popup-card rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white/90">
              Today’s Tasks
            </span>
            <span className="text-[10.5px] text-white/45 timer-numerals">
              {todayCompletedCount}/{todayAll.length} completed
            </span>
          </div>

          <div className="space-y-1">
            {todayIncomplete.map((item) => (
              <div
                key={item.id}
                className="group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-transparent hover:border-white/[0.06] transition"
              >
                <button
                  type="button"
                  onClick={() =>
                    updateTodos((prev) => ({
                      ...prev,
                      items: prev.items.map((t) =>
                        t.id === item.id
                          ? { ...t, completed: true, completedAt: Date.now() }
                          : t
                      ),
                    }))
                  }
                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                >
                  <span className="w-4 h-4 rounded-full border border-white/35 group-hover:border-teal-300 flex items-center justify-center shrink-0 transition">
                    <Check className="w-2.5 h-2.5 text-teal-300 opacity-0 group-hover:opacity-60 transition" />
                  </span>
                  <span className="text-xs text-white/90 truncate">
                    {item.text}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleStartFocusOnTodo(item)}
                  title="Start Focus Timer on this task"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded-md bg-teal-400/15 hover:bg-teal-400/30 text-teal-300 transition shrink-0"
                >
                  <Play className="w-2.5 h-2.5 fill-current" />
                </button>
              </div>
            ))}

            {todayIncomplete.length === 0 && (
              <div className="py-2 text-center text-[11px] text-white/40">
                All Today tasks finished — enjoy the calm!
              </div>
            )}
          </div>

          {/* Seamless Inset Quick-Add Input */}
          <form
            onSubmit={handleQuickAddTodo}
            className="flex items-center gap-1.5 bg-black/35 border border-white/[0.08] focus-within:border-teal-400/45 rounded-xl pl-2.5 pr-1.5 py-1 transition"
          >
            <Plus className="w-3.5 h-3.5 text-white/35 shrink-0" />
            <input
              type="text"
              value={quickTodoText}
              onChange={(e) => setQuickTodoText(e.target.value)}
              placeholder="Add a task to Today..."
              className="flex-1 bg-transparent text-xs text-white placeholder-white/35 py-0.5 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!quickTodoText.trim()}
              className="px-2.5 py-1 rounded-lg bg-teal-400 disabled:bg-white/[0.06] text-slate-950 disabled:text-white/30 text-[11px] font-semibold transition"
            >
              Add
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
