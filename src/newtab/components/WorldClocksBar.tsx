import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, Plus, Search, X } from 'lucide-react';
import {
  cityFromTimeZone,
  formatTimeInZone,
  getAllTimeZones,
  getDayOffsetLabel,
  getSystemTimeZone,
  getZoneShortOffset,
} from '../../shared/data/timezones';
import type { UserSettings, WorldClockItem } from '../../shared/types';

interface WorldClocksBarProps {
  now: Date;
  settings: UserSettings;
  onUpdateSettings: (
    updater: (prev: UserSettings) => UserSettings
  ) => Promise<void>;
}

const POPULAR_ZONES = [
  'Asia/Kathmandu',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Asia/Dubai',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Los_Angeles',
  'Australia/Sydney',
  'UTC',
];

export const WorldClocksBar: React.FC<WorldClocksBarProps> = ({
  now,
  settings,
  onUpdateSettings,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const primaryTz = settings.localTimeZone || getSystemTimeZone();
  const allZones = useMemo(() => getAllTimeZones(), []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        open &&
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const filteredZones = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const popular = POPULAR_ZONES.filter((z) => allZones.includes(z));
      const rest = allZones.filter((z) => !popular.includes(z));
      return [...popular, ...rest].slice(0, 40);
    }
    return allZones
      .filter(
        (z) =>
          z.toLowerCase().includes(q) ||
          cityFromTimeZone(z).toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [allZones, query]);

  const handleAddClock = async (timeZone: string) => {
    const label = customLabel.trim() || cityFromTimeZone(timeZone);
    const nextClock: WorldClockItem = {
      id: `wc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      timeZone,
    };
    setCustomLabel('');
    setQuery('');
    setOpen(false);
    await onUpdateSettings((prev) => ({
      ...prev,
      worldClocks: [...(prev.worldClocks ?? []), nextClock],
    }));
  };

  const handleRemoveClock = async (id: string) => {
    await onUpdateSettings((prev) => ({
      ...prev,
      worldClocks: (prev.worldClocks ?? []).filter((c) => c.id !== id),
    }));
  };

  const worldClocks = settings.worldClocks ?? [];

  return (
    <div ref={popoverRef} className="relative flex flex-col items-center">
      <div className="flex flex-wrap items-center justify-center gap-2">
        {worldClocks.map((clock) => {
          const dayLabel = getDayOffsetLabel(now, clock.timeZone, primaryTz);
          const offset = getZoneShortOffset(now, clock.timeZone);
          return (
            <div
              key={clock.id}
              className="group relative flex items-center gap-2 px-3 py-1.5 rounded-full glass-pill text-xs text-white/90 hover:bg-white/15 transition"
              title={`${clock.label} (${clock.timeZone})`}
            >
              <Globe className="w-3 h-3 text-teal-300 shrink-0" />
              <span className="font-medium text-white/80">{clock.label}</span>
              <span className="font-semibold text-white timer-numerals">
                {formatTimeInZone(
                  now,
                  clock.timeZone,
                  settings.clockFormat,
                  settings.showSeconds
                )}
              </span>
              {dayLabel && dayLabel !== 'Today' && (
                <span className="text-[10px] text-amber-300 font-medium">
                  {dayLabel === 'Tomorrow' ? '+1d' : '-1d'}
                </span>
              )}
              {offset && (
                <span className="hidden sm:inline text-[10px] text-white/45">
                  {offset}
                </span>
              )}
              <button
                type="button"
                onClick={() => handleRemoveClock(clock.id)}
                title={`Remove ${clock.label}`}
                className="opacity-0 group-hover:opacity-100 -mr-1 p-0.5 rounded-full text-white/50 hover:text-rose-300 hover:bg-white/10 transition"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-full glass-pill text-[11px] font-medium text-white/70 hover:text-white hover:bg-white/15 transition"
          title="Add a clock for another timezone"
        >
          <Plus className="w-3 h-3 text-teal-300" />
          <span>{worldClocks.length === 0 ? 'Add clock' : 'Clock'}</span>
        </button>
      </div>

      {open && (
        <div className="absolute top-10 z-40 w-80 glass-panel rounded-2xl p-3.5 text-left text-white space-y-2.5 animate-fade-in">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-teal-300" />
              Add World Clock
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-white/50 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder="Custom label (optional, e.g. Team Tokyo)"
            className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-teal-400"
          />

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-white/45 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search city or timezone (e.g. London)..."
              className="w-full bg-slate-900/80 border border-white/15 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-teal-400"
            />
          </div>

          <div className="max-h-52 overflow-y-auto space-y-1 pr-0.5">
            {filteredZones.map((tz) => (
              <button
                key={tz}
                type="button"
                onClick={() => handleAddClock(tz)}
                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-white/10 transition text-left"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-white truncate">
                    {cityFromTimeZone(tz)}
                  </div>
                  <div className="text-[10px] text-white/50 truncate">
                    {tz} · {getZoneShortOffset(now, tz)}
                  </div>
                </div>
                <span className="text-xs font-semibold text-teal-300 timer-numerals shrink-0">
                  {formatTimeInZone(now, tz, settings.clockFormat, false)}
                </span>
              </button>
            ))}

            {filteredZones.length === 0 && (
              <div className="py-4 text-center text-xs text-white/50">
                No matching timezones found.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
