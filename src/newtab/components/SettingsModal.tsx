import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Globe,
  Image as ImageIcon,
  Plus,
  Shield,
  Sliders,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  cityFromTimeZone,
  getAllTimeZones,
  getSystemTimeZone,
} from '../../shared/data/timezones';
import { sendExtensionMessage } from '../../shared/messaging/messages';
import {
  exportAllStorage,
  importAllStorage,
} from '../../shared/storage/chrome-storage';
import type {
  FocusState,
  StrideStorageSchema,
  UserSettings,
} from '../../shared/types';

interface SettingsModalProps {
  settings: UserSettings;
  focusState: FocusState;
  onUpdateSettings: (
    updater: (prev: UserSettings) => UserSettings
  ) => Promise<void>;
  onUpdateFocus: (updater: (prev: FocusState) => FocusState) => Promise<void>;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  focusState,
  onUpdateSettings,
  onUpdateFocus,
  onClose,
}) => {
  const [tab, setTab] = useState<'general' | 'focus' | 'wallpapers' | 'backup'>(
    'general'
  );
  const [backupMessage, setBackupMessage] = useState('');
  const [newClockTz, setNewClockTz] = useState('Europe/London');
  const [newClockLabel, setNewClockLabel] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);
  const allZones = useMemo(() => getAllTimeZones(), []);
  const systemTz = useMemo(() => getSystemTimeZone(), []);

  const handleExport = async () => {
    const dump = await exportAllStorage();
    const blob = new Blob([JSON.stringify(dump, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stride-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage('Backup exported cleanly.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<StrideStorageSchema>;
      await importAllStorage(parsed);
      await sendExtensionMessage({ type: 'BLOCKER_SYNC_RULES' });
      setBackupMessage('Backup restored! Your workspace is updated.');
    } catch {
      setBackupMessage('Invalid JSON backup file.');
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="glass-panel w-full max-w-2xl rounded-2xl overflow-hidden text-white flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Sliders className="w-5 h-5 text-teal-400" />
            Stride Preferences
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 py-2.5 bg-white/[0.03] border-b border-white/10 flex items-center gap-2 text-xs overflow-x-auto">
          {(
            [
              { id: 'general', label: 'General & Layout', icon: Sliders },
              { id: 'focus', label: 'Focus, Pomodoro & Shield', icon: Shield },
              { id: 'wallpapers', label: 'Wallpapers & API Keys', icon: ImageIcon },
              { id: 'backup', label: 'Audio & Data Backup', icon: Volume2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium whitespace-nowrap transition ${
                  active
                    ? 'bg-teal-400 text-slate-950 font-semibold'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs">
          {tab === 'general' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-white/70 font-medium">Display Name</label>
                  <input
                    type="text"
                    value={settings.userName}
                    onChange={(e) =>
                      onUpdateSettings((p) => ({ ...p, userName: e.target.value }))
                    }
                    className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-white/70 font-medium">
                    Temperature Scale
                  </label>
                  <select
                    value={settings.temperatureUnit}
                    onChange={(e) => {
                      const u = e.target.value as UserSettings['temperatureUnit'];
                      onUpdateSettings((p) => ({
                        ...p,
                        temperatureUnit: u,
                        windSpeedUnit: u === 'fahrenheit' ? 'mph' : 'kmh',
                      }));
                    }}
                    className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-400"
                  >
                    <option value="celsius">Celsius (°C · km/h)</option>
                    <option value="fahrenheit">Fahrenheit (°F · mph)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                {(
                  [
                    {
                      key: 'showSeconds',
                      label: 'Show seconds on clock',
                    },
                    {
                      key: 'showQuickLinksBar',
                      label: 'Show pinned Quick Links bar',
                    },
                    {
                      key: 'showQuotes',
                      label: 'Show daily quote & mantras',
                    },
                    {
                      key: 'showWeather',
                      label: 'Show Weather & Forecast widget',
                    },
                    {
                      key: 'showCalendar',
                      label: 'Show Calendar Events widget',
                    },
                    {
                      key: 'showFocusStreak',
                      label: 'Show Daily Streak badge',
                    },
                  ] as const
                ).map((toggle) => (
                  <label
                    key={toggle.key}
                    className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer"
                  >
                    <span>{toggle.label}</span>
                    <input
                      type="checkbox"
                      checked={settings[toggle.key]}
                      onChange={(e) =>
                        onUpdateSettings((p) => ({
                          ...p,
                          [toggle.key]: e.target.checked,
                        }))
                      }
                      className="accent-teal-400"
                    />
                  </label>
                ))}
              </div>

              {/* Primary Timezone & Multiple World Clocks */}
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-sm flex items-center gap-1.5">
                    <Globe className="w-4 h-4 text-teal-400" />
                    Region Timezone & World Clocks
                  </h4>
                  <span className="text-[10px] text-white/50">
                    System: {systemTz}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-white/70 font-medium">
                    Main Clock Timezone
                  </label>
                  <select
                    value={settings.localTimeZone}
                    onChange={(e) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        localTimeZone: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-teal-400"
                  >
                    <option value="">
                      Auto (My Region — {systemTz})
                    </option>
                    {allZones.map((tz) => (
                      <option key={tz} value={tz}>
                        {cityFromTimeZone(tz)} ({tz})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="text-white/70 font-medium block">
                    Additional World Clocks ({(settings.worldClocks ?? []).length})
                  </label>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newClockLabel}
                      onChange={(e) => setNewClockLabel(e.target.value)}
                      placeholder="Label (optional)"
                      className="sm:w-36 bg-white/10 border border-white/15 rounded-xl px-3 py-1.5 text-white placeholder-white/40 focus:outline-none focus:border-teal-400"
                    />
                    <select
                      value={newClockTz}
                      onChange={(e) => setNewClockTz(e.target.value)}
                      className="flex-1 bg-slate-900/80 border border-white/15 rounded-xl px-3 py-1.5 text-white focus:outline-none focus:border-teal-400"
                    >
                      {allZones.map((tz) => (
                        <option key={tz} value={tz}>
                          {cityFromTimeZone(tz)} ({tz})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={async () => {
                        const label =
                          newClockLabel.trim() || cityFromTimeZone(newClockTz);
                        await onUpdateSettings((p) => ({
                          ...p,
                          worldClocks: [
                            ...(p.worldClocks ?? []),
                            {
                              id: `wc-${Date.now()}`,
                              label,
                              timeZone: newClockTz,
                            },
                          ],
                        }));
                        setNewClockLabel('');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>

                  {(settings.worldClocks ?? []).length > 0 && (
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {(settings.worldClocks ?? []).map((clock) => (
                        <div
                          key={clock.id}
                          className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10"
                        >
                          <div className="truncate">
                            <span className="font-medium text-white">
                              {clock.label}
                            </span>
                            <span className="text-white/45 ml-2">
                              {clock.timeZone}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateSettings((p) => ({
                                ...p,
                                worldClocks: (p.worldClocks ?? []).filter(
                                  (c) => c.id !== clock.id
                                ),
                              }))
                            }
                            className="p-1 text-white/45 hover:text-rose-300"
                            title="Remove clock"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'focus' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="text-white/70">Pomodoro (min)</label>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={settings.pomodoroFocusMinutes}
                    onChange={(e) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        pomodoroFocusMinutes: Math.max(5, Number(e.target.value)),
                      }))
                    }
                    className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-white/70">Short Break (min)</label>
                  <input
                    type="number"
                    min={1}
                    max={45}
                    value={settings.pomodoroShortBreakMinutes}
                    onChange={(e) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        pomodoroShortBreakMinutes: Math.max(
                          1,
                          Number(e.target.value)
                        ),
                      }))
                    }
                    className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-white/70">Long Break (min)</label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={settings.pomodoroLongBreakMinutes}
                    onChange={(e) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        pomodoroLongBreakMinutes: Math.max(
                          5,
                          Number(e.target.value)
                        ),
                      }))
                    }
                    className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-white/70">Daily Goal (min)</label>
                  <input
                    type="number"
                    min={15}
                    max={480}
                    value={settings.dailyFocusGoalMinutes}
                    onChange={(e) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        dailyFocusGoalMinutes: Math.max(
                          15,
                          Number(e.target.value)
                        ),
                      }))
                    }
                    className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer">
                  <span>
                    Zen UI Mode (auto-fade corner widgets during active focus timer)
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.zenModeInFocus}
                    onChange={(e) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        zenModeInFocus: e.target.checked,
                      }))
                    }
                    className="accent-teal-400"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer">
                  <span>
                    Website Focus Shield (block distracting domains during focus blocks)
                  </span>
                  <input
                    type="checkbox"
                    checked={focusState.blockerEnabled}
                    onChange={async (e) => {
                      const enabled = e.target.checked;
                      await onUpdateFocus((p) => ({
                        ...p,
                        blockerEnabled: enabled,
                      }));
                      await sendExtensionMessage({ type: 'BLOCKER_SYNC_RULES' });
                    }}
                    className="accent-teal-400"
                  />
                </label>
              </div>
            </div>
          )}

          {tab === 'wallpapers' && (
            <div className="space-y-4">
              <p className="text-white/70 leading-relaxed">
                Stride includes 24+ curated HD royalty-free wallpapers and custom
                local uploads with zero API keys needed. Optionally add your free
                Unsplash or Pexels API key below to search millions of live photos
                in the Wallpaper Studio.
              </p>

              <div className="space-y-1.5">
                <label className="text-white/75 font-medium">
                  Unsplash Access Key (Optional)
                </label>
                <input
                  type="password"
                  value={settings.unsplashApiKey}
                  onChange={(e) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      unsplashApiKey: e.target.value,
                    }))
                  }
                  placeholder="Paste Unsplash Client-ID Access Key..."
                  className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-white placeholder-white/35 focus:outline-none focus:border-teal-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-white/75 font-medium">
                  Pexels API Key (Optional)
                </label>
                <input
                  type="password"
                  value={settings.pexelsApiKey}
                  onChange={(e) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      pexelsApiKey: e.target.value,
                    }))
                  }
                  placeholder="Paste Pexels API Key..."
                  className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-white placeholder-white/35 focus:outline-none focus:border-teal-400"
                />
              </div>
            </div>
          )}

          {tab === 'backup' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer">
                  <span>
                    Auto-play Focus Music & Ambient Mix when Focus Timer starts
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.autoPlayMusicInFocus}
                    onChange={(e) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        autoPlayMusicInFocus: e.target.checked,
                      }))
                    }
                    className="accent-teal-400"
                  />
                </label>

                <label className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer">
                  <span>Pause music automatically during break intervals</span>
                  <input
                    type="checkbox"
                    checked={settings.pauseMusicOnBreak}
                    onChange={(e) =>
                      onUpdateSettings((p) => ({
                        ...p,
                        pauseMusicOnBreak: e.target.checked,
                      }))
                    }
                    className="accent-teal-400"
                  />
                </label>
              </div>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <h4 className="font-semibold text-sm">
                  Local Privacy & Data Portability
                </h4>
                <p className="text-white/65">
                  All your Todos, Notes, Streaks, Mantras, and Settings live 100%
                  locally on your device. Export or restore a JSON snapshot anytime.
                </p>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={handleExport}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-400 text-slate-950 font-semibold hover:bg-teal-300 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Stride JSON
                  </button>

                  <input
                    ref={importRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={handleImport}
                  />
                  <button
                    onClick={() => importRef.current?.click()}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-medium transition"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import Backup
                  </button>
                </div>

                {backupMessage && (
                  <p className="text-teal-300 font-medium">{backupMessage}</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
