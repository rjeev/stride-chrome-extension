import React, { useEffect, useRef, useState } from 'react';
import { Award, Clock, Flame, TrendingUp } from 'lucide-react';
import { getTodayDateKey } from '../../shared/storage/defaults';
import type { FocusStatsState, UserSettings } from '../../shared/types';

interface StatsStreakWidgetProps {
  stats: FocusStatsState;
  settings: UserSettings;
}

function getLast7DaysKeys(): { key: string; label: string }[] {
  const days: { key: string; label: string }[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    days.push({
      key: getTodayDateKey(d),
      label:
        offset === 0
          ? 'Today'
          : d.toLocaleDateString(undefined, { weekday: 'narrow' }),
    });
  }
  return days;
}

export const StatsStreakWidget: React.FC<StatsStreakWidgetProps> = ({
  stats,
  settings,
}) => {
  const [open, setOpen] = useState(false);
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

  const todayKey = getTodayDateKey();
  const todayStats = stats.history[todayKey] ?? {
    dateKey: todayKey,
    focusMinutes: 0,
    sessionsCompleted: 0,
    todosCompleted: 0,
    mainFocusCompleted: false,
  };

  const goal = Math.max(15, settings.dailyFocusGoalMinutes || 60);
  const goalPct = Math.min(100, Math.round((todayStats.focusMinutes / goal) * 100));
  const last7 = getLast7DaysKeys();
  const maxBarMins = Math.max(
    goal,
    ...last7.map((d) => stats.history[d.key]?.focusMinutes ?? 0)
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-3.5 py-2 rounded-2xl glass-pill hover:bg-white/15 transition text-white"
        title="Daily Focus Streak & Activity"
      >
        <Flame
          className={`w-5 h-5 ${
            stats.currentStreak > 0 ? 'text-amber-400' : 'text-white/50'
          }`}
        />
        <div className="text-left leading-tight">
          <div className="text-sm font-bold">{stats.currentStreak}d</div>
          <div className="text-[10px] text-white/70">
            {todayStats.focusMinutes}m today
          </div>
        </div>
      </button>

      {open && (
        <div className="absolute right-0 mt-2.5 w-80 glass-panel rounded-2xl p-5 text-white z-40 space-y-4 animate-fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-teal-400" />
                Focus Progress
              </h3>
              <p className="text-[11px] text-white/55">
                Daily streak & 7-day deep work activity
              </p>
            </div>
            <div className="px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-300/30 text-amber-200 text-xs font-semibold flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              {stats.currentStreak} day streak
            </div>
          </div>

          {/* Today's Goal Progress */}
          <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/75">Today’s Focus Target</span>
              <span className="font-semibold text-teal-300">
                {todayStats.focusMinutes} / {goal} min ({goalPct}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-400 to-emerald-400 transition-all duration-500"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>

          {/* Summary Grid */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-white/[0.04]">
              <Clock className="w-4 h-4 text-teal-300 mx-auto mb-1" />
              <div className="text-sm font-bold">
                {(stats.totalFocusMinutes / 60).toFixed(1)}h
              </div>
              <div className="text-[10px] text-white/50">Total Focus</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/[0.04]">
              <Award className="w-4 h-4 text-indigo-300 mx-auto mb-1" />
              <div className="text-sm font-bold">{stats.longestStreak}d</div>
              <div className="text-[10px] text-white/50">Best Streak</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/[0.04]">
              <Flame className="w-4 h-4 text-amber-300 mx-auto mb-1" />
              <div className="text-sm font-bold">{stats.totalSessions}</div>
              <div className="text-[10px] text-white/50">Blocks Done</div>
            </div>
          </div>

          {/* 7-Day Activity Chart */}
          <div className="pt-1">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-white/50 mb-2">
              Last 7 Days (Minutes Focused)
            </div>
            <div className="grid grid-cols-7 gap-1.5 items-end h-24 pt-2">
              {last7.map((day) => {
                const mins = stats.history[day.key]?.focusMinutes ?? 0;
                const heightPct = Math.max(8, Math.round((mins / maxBarMins) * 100));
                const isToday = day.key === todayKey;
                return (
                  <div
                    key={day.key}
                    className="flex flex-col items-center justify-end h-full gap-1"
                  >
                    <span className="text-[9px] text-white/55 font-mono">
                      {mins > 0 ? mins : ''}
                    </span>
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        className={`w-5 rounded-t-md transition-all ${
                          isToday
                            ? 'bg-teal-400'
                            : mins > 0
                            ? 'bg-indigo-400/70'
                            : 'bg-white/10'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span
                      className={`text-[10px] ${
                        isToday ? 'text-teal-300 font-semibold' : 'text-white/55'
                      }`}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
