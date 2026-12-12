import React, { useEffect, useState } from 'react';
import { Check, Edit3, Play, Sparkles, X } from 'lucide-react';
import {
  cityFromTimeZone,
  formatHeroTimeInZone,
  getHourInZone,
  getSystemTimeZone,
  getZoneShortOffset,
} from '../../shared/data/timezones';
import { getTodayDateKey } from '../../shared/storage/defaults';
import type { DailyMainFocus, UserSettings } from '../../shared/types';
import { WorldClocksBar } from './WorldClocksBar';

interface CenterStageProps {
  settings: UserSettings;
  mainFocus: DailyMainFocus;
  onUpdateSettings: (
    updater: (prev: UserSettings) => UserSettings
  ) => Promise<void>;
  onUpdateMainFocus: (
    updater: (prev: DailyMainFocus) => DailyMainFocus
  ) => Promise<void>;
  onStartFocusOnMainGoal: (goalText: string) => void;
}

function getGreetingPrefix(hour: number): string {
  if (hour < 5) return 'Rest & recharge';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 22) return 'Good evening';
  return 'Wind down gently';
}

export const CenterStage: React.FC<CenterStageProps> = ({
  settings,
  mainFocus,
  onUpdateSettings,
  onUpdateMainFocus,
  onStartFocusOnMainGoal,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [draftFocus, setDraftFocus] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Automatic midnight rollover for Daily Main Focus
  const todayKey = getTodayDateKey(now);
  useEffect(() => {
    if (mainFocus.dateKey !== todayKey) {
      onUpdateMainFocus(() => ({
        dateKey: todayKey,
        text: '',
        completed: false,
      }));
    }
  }, [todayKey, mainFocus.dateKey]);

  const handleSaveFocus = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftFocus.trim();
    if (!cleaned) return;
    await onUpdateMainFocus(() => ({
      dateKey: todayKey,
      text: cleaned,
      completed: false,
    }));
    setIsEditing(false);
  };

  const handleToggleCompleted = async () => {
    await onUpdateMainFocus((prev) => ({
      ...prev,
      completed: !prev.completed,
      completedAt: !prev.completed ? Date.now() : undefined,
    }));
  };

  const handleClearFocus = async () => {
    setDraftFocus('');
    setIsEditing(false);
    await onUpdateMainFocus(() => ({
      dateKey: todayKey,
      text: '',
      completed: false,
    }));
  };

  const activeTimeZone = settings.localTimeZone || getSystemTimeZone();
  const greeting = getGreetingPrefix(getHourInZone(now, activeTimeZone));
  const displayName = settings.userName.trim() || 'Friend';

  return (
    <div className="flex flex-col items-center justify-center text-center select-none px-4 max-w-3xl w-full animate-fade-in">
      {/* Live Clock */}
      <button
        onClick={() =>
          onUpdateSettings((prev) => ({
            ...prev,
            clockFormat: prev.clockFormat === '12h' ? '24h' : '12h',
          }))
        }
        title={`Showing local time in ${activeTimeZone} — click to switch 12h / 24h`}
        className="text-[5.5rem] sm:text-[7.25rem] md:text-[8.25rem] font-semibold leading-none tracking-tight text-white text-shadow-hero hover:opacity-95 transition cursor-pointer timer-numerals"
      >
        {formatHeroTimeInZone(
          now,
          activeTimeZone,
          settings.clockFormat,
          settings.showSeconds
        )}
      </button>

      {/* Active Region Timezone Subtitle */}
      <div className="mt-1 text-[11px] font-medium tracking-wide text-white/65 text-shadow-soft">
        {cityFromTimeZone(activeTimeZone)} · {getZoneShortOffset(now, activeTimeZone)}
      </div>

      {/* Personalized Greeting */}
      <h1 className="mt-2 text-2xl sm:text-4xl font-medium text-white/95 text-shadow-soft tracking-tight">
        {greeting}, {displayName}.
      </h1>

      {/* Multiple World Clocks */}
      <div className="mt-4">
        <WorldClocksBar
          now={now}
          settings={settings}
          onUpdateSettings={onUpdateSettings}
        />
      </div>

      {/* Daily Main Focus Section */}
      <div className="mt-9 w-full max-w-xl">
        {!mainFocus.text || isEditing ? (
          <form onSubmit={handleSaveFocus} className="space-y-3">
            <label className="block text-lg sm:text-xl font-normal text-white/90 text-shadow-soft">
              What is your main focus for today?
            </label>
            <div className="relative flex items-center justify-center">
              <input
                type="text"
                value={draftFocus}
                onChange={(e) => setDraftFocus(e.target.value)}
                placeholder="Type your #1 priority and press Enter..."
                autoFocus={isEditing}
                className="w-full bg-transparent border-b-2 border-white/60 focus:border-white text-center text-xl sm:text-2xl text-white placeholder-white/45 py-2 px-4 focus:outline-none text-shadow-soft transition"
              />
              {isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="absolute right-1 p-1.5 text-white/60 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="space-y-2 animate-scale-in">
            <div className="text-xs font-bold uppercase tracking-[0.22em] text-teal-200/90 text-shadow-soft flex items-center justify-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Today’s Main Focus
            </div>

            <div className="group inline-flex items-center gap-3 px-6 py-3.5 rounded-2xl glass-pill border border-white/20 max-w-full">
              <button
                onClick={handleToggleCompleted}
                className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition ${
                  mainFocus.completed
                    ? 'bg-emerald-400 border-emerald-400 text-slate-950'
                    : 'border-white/70 hover:border-teal-300'
                }`}
                title={
                  mainFocus.completed ? 'Mark incomplete' : 'Complete main focus!'
                }
              >
                {mainFocus.completed && <Check className="w-4 h-4 stroke-[3]" />}
              </button>

              <span
                className={`text-xl sm:text-2xl font-medium truncate transition ${
                  mainFocus.completed
                    ? 'line-through text-emerald-200/80'
                    : 'text-white'
                }`}
              >
                {mainFocus.text}
              </span>

              <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition pl-1">
                {!mainFocus.completed && (
                  <button
                    onClick={() => onStartFocusOnMainGoal(mainFocus.text)}
                    title="Launch Pomodoro Focus Mode on this goal"
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-400/20 hover:bg-teal-400/35 border border-teal-300/30 text-teal-200 text-xs font-medium transition"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Focus
                  </button>
                )}

                <button
                  onClick={() => {
                    setDraftFocus(mainFocus.text);
                    setIsEditing(true);
                  }}
                  title="Edit main focus"
                  className="p-1.5 rounded-lg text-white/65 hover:text-white hover:bg-white/10 transition"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={handleClearFocus}
                  title="Clear main focus"
                  className="p-1.5 rounded-lg text-white/65 hover:text-rose-300 hover:bg-white/10 transition"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {mainFocus.completed && (
              <p className="text-xs text-emerald-300 font-medium text-shadow-soft animate-fade-in">
                Awesome work finishing today’s #1 focus!
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
