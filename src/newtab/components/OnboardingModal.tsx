import React, { useMemo, useState } from 'react';
import { ArrowRight, Compass, Globe } from 'lucide-react';
import {
  cityFromTimeZone,
  formatTimeInZone,
  getSystemTimeZone,
  getZoneShortOffset,
} from '../../shared/data/timezones';
import type { UserSettings } from '../../shared/types';

interface OnboardingModalProps {
  settings: UserSettings;
  onComplete: (nextSettings: Partial<UserSettings>) => Promise<void>;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  settings,
  onComplete,
}) => {
  const [name, setName] = useState(settings.userName);
  const [tempUnit, setTempUnit] = useState<UserSettings['temperatureUnit']>(
    settings.temperatureUnit
  );
  const [clockFormat, setClockFormat] = useState<UserSettings['clockFormat']>(
    settings.clockFormat
  );
  const [dailyGoal, setDailyGoal] = useState<number>(
    settings.dailyFocusGoalMinutes
  );

  const systemTz = useMemo(() => getSystemTimeZone(), []);
  const now = useMemo(() => new Date(), []);
  const regionCity = cityFromTimeZone(systemTz);
  const regionOffset = getZoneShortOffset(now, systemTz);
  const previewTime = formatTimeInZone(now, systemTz, clockFormat, false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onComplete({
      userName: name.trim() || 'Friend',
      temperatureUnit: tempUnit,
      windSpeedUnit: tempUnit === 'fahrenheit' ? 'mph' : 'kmh',
      clockFormat,
      dailyFocusGoalMinutes: dailyGoal,
      onboarded: true,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 backdrop-blur-lg p-4 animate-fade-in">
      <form
        onSubmit={handleSubmit}
        className="relative glass-panel max-w-[460px] w-full rounded-[28px] p-7 sm:p-8 text-white space-y-6 overflow-hidden border border-white/[0.14]"
      >
        {/* Soft ambient top-edge glow inside card */}
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full blur-3xl opacity-30"
          style={{
            background:
              'radial-gradient(circle, rgba(45, 212, 191, 0.7) 0%, rgba(99, 102, 241, 0.35) 55%, transparent 80%)',
          }}
        />

        {/* Header */}
        <div className="relative flex flex-col items-center text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-teal-400/25 to-indigo-500/25 border border-teal-300/35 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25),0_10px_30px_-8px_rgba(45,212,191,0.45)] flex items-center justify-center">
            <Compass className="w-6 h-6 text-teal-300" />
          </div>

          <div className="space-y-1">
            <h1 className="text-[26px] font-semibold tracking-tight text-white">
              Welcome to Stride
            </h1>
            <p className="text-[13px] text-white/60 leading-snug max-w-[300px] mx-auto">
              Your calm workspace for daily focus, ambient sound &amp; clarity.
            </p>
          </div>

          {/* Detected Region Pill */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.09] text-[11px] text-white/70">
            <Globe className="w-3 h-3 text-teal-300" />
            <span>{regionCity}</span>
            <span className="text-white/30">·</span>
            <span className="timer-numerals text-white/85">{previewTime}</span>
            {regionOffset && (
              <span className="text-white/40">{regionOffset}</span>
            )}
          </div>
        </div>

        {/* Name Field */}
        <div className="relative space-y-2">
          <label
            htmlFor="stride-onboarding-name"
            className="block text-[11px] font-medium uppercase tracking-[0.14em] text-white/55"
          >
            What should we call you?
          </label>
          <input
            id="stride-onboarding-name"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your first name..."
            className="w-full h-11 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.08] focus:bg-white/[0.09] border border-white/[0.12] focus:border-teal-400/70 focus:ring-2 focus:ring-teal-400/20 text-white placeholder-white/35 text-[14.5px] focus:outline-none transition"
          />
        </div>

        {/* Aligned Segmented Controls */}
        <div className="relative grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-white/50">
              Temperature
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 h-10 rounded-xl bg-black/30 border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setTempUnit('celsius')}
                title="Celsius (°C)"
                className={`h-full px-2 rounded-lg text-xs font-medium whitespace-nowrap transition flex items-center justify-center ${
                  tempUnit === 'celsius'
                    ? 'bg-teal-400 text-slate-950 font-semibold shadow-sm'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                °C
              </button>
              <button
                type="button"
                onClick={() => setTempUnit('fahrenheit')}
                title="Fahrenheit (°F)"
                className={`h-full px-2 rounded-lg text-xs font-medium whitespace-nowrap transition flex items-center justify-center ${
                  tempUnit === 'fahrenheit'
                    ? 'bg-teal-400 text-slate-950 font-semibold shadow-sm'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                °F
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-white/50">
              Clock Format
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 h-10 rounded-xl bg-black/30 border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setClockFormat('12h')}
                className={`h-full px-2 rounded-lg text-xs font-medium whitespace-nowrap transition flex items-center justify-center ${
                  clockFormat === '12h'
                    ? 'bg-teal-400 text-slate-950 font-semibold shadow-sm'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                12-hour
              </button>
              <button
                type="button"
                onClick={() => setClockFormat('24h')}
                className={`h-full px-2 rounded-lg text-xs font-medium whitespace-nowrap transition flex items-center justify-center ${
                  clockFormat === '24h'
                    ? 'bg-teal-400 text-slate-950 font-semibold shadow-sm'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                24-hour
              </button>
            </div>
          </div>
        </div>

        {/* Daily Deep-Focus Target */}
        <div className="relative space-y-2">
          <label className="block text-[11px] font-medium uppercase tracking-[0.12em] text-white/50">
            Daily Deep-Focus Target
          </label>
          <div className="grid grid-cols-4 gap-2">
            {[30, 60, 90, 120].map((mins) => {
              const selected = dailyGoal === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDailyGoal(mins)}
                  className={`h-10 rounded-xl text-xs font-medium timer-numerals border transition flex items-center justify-center ${
                    selected
                      ? 'bg-teal-400/[0.16] border-teal-400/60 text-teal-200 shadow-[inset_0_1px_0_0_rgba(94,234,212,0.25),0_0_16px_-6px_rgba(45,212,191,0.5)]'
                      : 'bg-white/[0.035] border-white/[0.08] text-white/65 hover:bg-white/[0.07] hover:text-white/90'
                  }`}
                >
                  {mins} min
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary CTA */}
        <button
          type="submit"
          className="relative group w-full h-12 rounded-2xl bg-gradient-to-r from-teal-400 via-emerald-300 to-indigo-400 hover:brightness-105 text-slate-950 font-semibold text-[14px] flex items-center justify-center gap-2 shadow-[0_12px_32px_-10px_rgba(45,212,191,0.65)] transition active:scale-[0.985]"
        >
          <span>Enter Stride</span>
          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
        </button>
      </form>
    </div>
  );
};
