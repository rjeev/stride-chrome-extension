import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
  ShieldOff,
  SkipForward,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { useFocusTimer } from '../../shared/hooks/useFocusTimer';
import { sendExtensionMessage } from '../../shared/messaging/messages';
import type {
  FocusState,
  TimerPresetMode,
  UserSettings,
} from '../../shared/types';

interface FocusTimerViewProps {
  focusState: FocusState;
  settings: UserSettings;
  onUpdateFocus: (updater: (prev: FocusState) => FocusState) => Promise<void>;
  onUpdateSettings: (
    updater: (prev: UserSettings) => UserSettings
  ) => Promise<void>;
}

export const FocusTimerView: React.FC<FocusTimerViewProps> = ({
  focusState,
  settings,
  onUpdateFocus,
  onUpdateSettings,
}) => {
  const { formatted, progress } = useFocusTimer(focusState);
  const [showBlockerPopover, setShowBlockerPopover] = useState(false);
  const [newDomain, setNewDomain] = useState('');
  const [customMinutes, setCustomMinutes] = useState(35);

  const radius = 126;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const handleSelectMode = async (mode: TimerPresetMode, mins?: number) => {
    const durationMins =
      mode === 'pomodoro'
        ? settings.pomodoroFocusMinutes
        : mode === 'deepwork'
        ? 50
        : mins ?? customMinutes;
    const durationSeconds = Math.max(1, durationMins) * 60;

    const res = await sendExtensionMessage({
      type: 'FOCUS_SET_MODE',
      payload: { timerMode: mode, durationSeconds },
    });
    if (!res) {
      await onUpdateFocus((prev) => ({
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

  const handleToggleRun = async () => {
    if (focusState.status === 'running') {
      const res = await sendExtensionMessage({ type: 'FOCUS_PAUSE' });
      if (!res) {
        const rem = focusState.targetEndTime
          ? Math.max(0, Math.ceil((focusState.targetEndTime - Date.now()) / 1000))
          : focusState.remainingSeconds;
        await onUpdateFocus((prev) => ({
          ...prev,
          status: 'paused',
          remainingSeconds: rem,
          targetEndTime: null,
        }));
      }
    } else {
      const res = await sendExtensionMessage({ type: 'FOCUS_START' });
      if (!res) {
        const targetEndTime = Date.now() + focusState.remainingSeconds * 1000;
        await onUpdateFocus((prev) => ({
          ...prev,
          status: 'running',
          targetEndTime,
        }));
      }
    }
  };

  const handleReset = async () => {
    const res = await sendExtensionMessage({ type: 'FOCUS_RESET' });
    if (!res) {
      await onUpdateFocus((prev) => ({
        ...prev,
        status: 'idle',
        remainingSeconds: prev.durationSeconds,
        targetEndTime: null,
      }));
    }
  };

  const handleSkip = async () => {
    await sendExtensionMessage({ type: 'FOCUS_SKIP_PHASE' });
  };

  const handleToggleBlocker = async () => {
    await onUpdateFocus((prev) => ({
      ...prev,
      blockerEnabled: !prev.blockerEnabled,
    }));
    await sendExtensionMessage({ type: 'BLOCKER_SYNC_RULES' });
  };

  const handleAddBlockedDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newDomain
      .trim()
      .toLowerCase()
      .replace(/^[a-z]+:\/\//, '')
      .split('/')[0]
      .replace(/^www\./, '');
    if (!cleaned || !cleaned.includes('.')) return;
    setNewDomain('');
    await onUpdateFocus((prev) => ({
      ...prev,
      blockedDomains: prev.blockedDomains.includes(cleaned)
        ? prev.blockedDomains
        : [cleaned, ...prev.blockedDomains],
    }));
    await sendExtensionMessage({ type: 'BLOCKER_SYNC_RULES' });
  };

  const handleRemoveDomain = async (domain: string) => {
    await onUpdateFocus((prev) => ({
      ...prev,
      blockedDomains: prev.blockedDomains.filter((d) => d !== domain),
    }));
    await sendExtensionMessage({ type: 'BLOCKER_SYNC_RULES' });
  };

  const phaseLabel =
    focusState.phase === 'focus'
      ? 'Deep Focus Block'
      : focusState.phase === 'short_break'
      ? 'Short Breather'
      : 'Long Restorative Break';

  return (
    <div className="relative flex flex-col items-center justify-center text-center px-4 animate-fade-in">
      {/* Mode Preset Pills */}
      <div className="flex items-center gap-1.5 p-1 rounded-full glass-pill mb-5">
        {(
          [
            { id: 'pomodoro', label: `Pomodoro (${settings.pomodoroFocusMinutes}m)` },
            { id: 'deepwork', label: 'Deep Work (50m)' },
            { id: 'custom', label: 'Custom' },
          ] as const
        ).map((item) => {
          const active = focusState.timerMode === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleSelectMode(item.id)}
              className={`px-3.5 py-1 rounded-full text-xs font-medium transition ${
                active
                  ? 'bg-teal-400 text-slate-950 font-semibold shadow'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {focusState.timerMode === 'custom' && focusState.status === 'idle' && (
        <div className="flex items-center gap-2 mb-3 text-xs text-white/80 glass-pill px-3.5 py-1.5 rounded-full">
          <span>Minutes:</span>
          <input
            type="range"
            min={5}
            max={120}
            step={5}
            value={Math.round(focusState.durationSeconds / 60)}
            onChange={(e) => {
              const m = Number(e.target.value);
              setCustomMinutes(m);
              handleSelectMode('custom', m);
            }}
            className="w-28 accent-teal-400"
          />
          <span className="font-semibold text-teal-300 w-9">
            {Math.round(focusState.durationSeconds / 60)}m
          </span>
        </div>
      )}

      {/* Circular SVG Progress Ring + Countdown */}
      <div className="relative w-72 h-72 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90 drop-shadow-2xl" viewBox="0 0 280 280">
          <circle
            cx="140"
            cy="140"
            r={radius}
            stroke="rgba(255, 255, 255, 0.14)"
            strokeWidth="8"
            fill="rgba(10, 15, 28, 0.34)"
          />
          <circle
            cx="140"
            cy="140"
            r={radius}
            stroke={focusState.phase === 'focus' ? '#2dd4bf' : '#818cf8'}
            strokeWidth="8"
            strokeLinecap="round"
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-300"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-teal-300">
            {phaseLabel}
          </span>
          <span className="text-6xl font-semibold tracking-tight text-white text-shadow-hero my-1.5 timer-numerals">
            {formatted}
          </span>

          {/* Round Indicator Dots */}
          <div className="flex items-center gap-1.5 mt-1">
            {Array.from({
              length: Math.max(2, settings.pomodoroLongBreakInterval || 4),
            }).map((_, idx) => {
              const completedInCycle =
                focusState.completedRoundsToday %
                Math.max(2, settings.pomodoroLongBreakInterval || 4);
              const filled = idx < completedInCycle;
              return (
                <span
                  key={idx}
                  className={`w-2 h-2 rounded-full transition ${
                    filled ? 'bg-teal-400 shadow-sm shadow-teal-300' : 'bg-white/25'
                  }`}
                />
              );
            })}
            <span className="text-[11px] text-white/60 ml-1">
              {focusState.completedRoundsToday} done today
            </span>
          </div>
        </div>
      </div>

      {/* Linked Task Input */}
      <div className="mt-4 w-full max-w-md">
        <div className="flex items-center gap-2 px-4 py-2 rounded-2xl glass-pill">
          <Target className="w-4 h-4 text-teal-300 shrink-0" />
          <input
            type="text"
            value={focusState.activeTaskLabel}
            onChange={(e) =>
              onUpdateFocus((prev) => ({
                ...prev,
                activeTaskLabel: e.target.value,
              }))
            }
            placeholder="What single task are you focusing on right now?"
            className="w-full bg-transparent text-sm text-white placeholder-white/45 focus:outline-none"
          />
          {focusState.activeTaskLabel && (
            <button
              onClick={() =>
                onUpdateFocus((prev) => ({
                  ...prev,
                  activeTaskLabel: '',
                  activeTodoId: undefined,
                }))
              }
              className="text-white/45 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Primary Timer Controls */}
      <div className="mt-5 flex items-center gap-3">
        <button
          onClick={handleReset}
          title="Reset timer"
          className="p-3 rounded-full glass-pill text-white/75 hover:text-white hover:bg-white/15 transition"
        >
          <RotateCcw className="w-4 h-4" />
        </button>

        <button
          onClick={handleToggleRun}
          className="flex items-center gap-2.5 px-8 py-3.5 rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-300 hover:to-emerald-300 text-slate-950 font-bold text-sm shadow-xl transition transform active:scale-95"
        >
          {focusState.status === 'running' ? (
            <>
              <Pause className="w-4 h-4 fill-current" />
              Pause Focus
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              {focusState.status === 'paused' ? 'Resume Focus' : 'Start Focus'}
            </>
          )}
        </button>

        <button
          onClick={handleSkip}
          title="Skip to next phase (Focus / Break)"
          className="p-3 rounded-full glass-pill text-white/75 hover:text-white hover:bg-white/15 transition"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Secondary Focus Mode Pills: Distraction Shield & Zen Mode */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
        <div className="flex items-center rounded-full glass-pill overflow-hidden">
          <button
            onClick={handleToggleBlocker}
            className={`flex items-center gap-1.5 px-3 py-1.5 transition ${
              focusState.blockerEnabled
                ? 'text-teal-300 hover:bg-white/10'
                : 'text-white/55 hover:bg-white/10'
            }`}
            title="Toggle distracting-website blocker during Focus blocks"
          >
            {focusState.blockerEnabled ? (
              <Shield className="w-3.5 h-3.5" />
            ) : (
              <ShieldOff className="w-3.5 h-3.5" />
            )}
            <span>
              Shield {focusState.blockerEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
          <button
            onClick={() => setShowBlockerPopover((v) => !v)}
            className="px-2.5 py-1.5 border-l border-white/15 text-white/70 hover:text-white hover:bg-white/10 transition"
          >
            {focusState.blockedDomains.length} sites
          </button>
        </div>

        <button
          onClick={() =>
            onUpdateSettings((prev) => ({
              ...prev,
              zenModeInFocus: !prev.zenModeInFocus,
            }))
          }
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill transition ${
            settings.zenModeInFocus
              ? 'text-indigo-200 hover:bg-white/10'
              : 'text-white/55 hover:bg-white/10'
          }`}
          title="Auto-hide corner widgets while timer runs"
        >
          {settings.zenModeInFocus ? (
            <EyeOff className="w-3.5 h-3.5" />
          ) : (
            <Eye className="w-3.5 h-3.5" />
          )}
          <span>Zen UI {settings.zenModeInFocus ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      {/* Inline Blocked Websites Editor Popover */}
      {showBlockerPopover && (
        <div className="absolute bottom-14 z-40 w-80 glass-panel rounded-2xl p-4 text-left text-white space-y-3 animate-fade-in">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-teal-400" />
              Blocked During Focus
            </span>
            <button
              onClick={() => setShowBlockerPopover(false)}
              className="text-white/50 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleAddBlockedDomain} className="flex gap-1.5">
            <input
              type="text"
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="e.g. youtube.com or news.ycombinator.com"
              className="flex-1 bg-white/10 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-teal-400"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-teal-400 text-slate-950 font-semibold hover:bg-teal-300"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="max-h-40 overflow-y-auto space-y-1">
            {focusState.blockedDomains.map((domain) => (
              <div
                key={domain}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/5 text-xs"
              >
                <span className="font-mono text-white/85">{domain}</span>
                <button
                  onClick={() => handleRemoveDomain(domain)}
                  className="text-white/45 hover:text-rose-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
