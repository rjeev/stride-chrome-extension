import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ExternalLink,
  Link2,
  MapPin,
  RefreshCw,
  Trash2,
  Video,
} from 'lucide-react';
import {
  formatTimeInZone,
  getSystemTimeZone,
} from '../../shared/data/timezones';
import type {
  CalendarEventItem,
  CalendarState,
  UserSettings,
} from '../../shared/types';
import {
  CALENDAR_CACHE_TTL_MS,
  fetchCalendarEvents,
  normalizeIcsUrl,
} from '../services/calendar-service';

interface CalendarWidgetProps {
  calendarState: CalendarState;
  settings: UserSettings;
  onUpdateCalendar: (
    updater: (prev: CalendarState) => CalendarState
  ) => Promise<void>;
}

function getRelativeCountdown(event: CalendarEventItem, nowMs: number): string {
  if (event.isAllDay) return 'All day';
  if (nowMs >= event.startMs && nowMs <= event.endMs) return 'Live now';
  const diffMin = Math.round((event.startMs - nowMs) / 60_000);
  if (diffMin <= 0) return 'Starting';
  if (diffMin < 60) return `In ${diffMin}m`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours < 24) return mins > 0 ? `In ${hours}h ${mins}m` : `In ${hours}h`;
  return new Date(event.startMs).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function isSameLocalDay(aMs: number, bMs: number): boolean {
  const a = new Date(aMs);
  const b = new Date(bMs);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export const CalendarWidget: React.FC<CalendarWidgetProps> = ({
  calendarState,
  settings,
  onUpdateCalendar,
}) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [editingUrl, setEditingUrl] = useState(!calendarState.icsUrl);
  const [urlInput, setUrlInput] = useState(calendarState.icsUrl);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeTz = settings.localTimeZone || getSystemTimeZone();

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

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

  const syncEvents = async (targetUrl?: string) => {
    const url = normalizeIcsUrl(targetUrl ?? calendarState.icsUrl);
    if (!url) return;
    setLoading(true);
    setError('');
    try {
      const events = await fetchCalendarEvents(url);
      await onUpdateCalendar(() => ({
        icsUrl: url,
        events,
        lastSyncedAt: Date.now(),
      }));
      setEditingUrl(false);
      setUrlInput(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load calendar feed'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!calendarState.icsUrl) return;
    const isStale =
      Date.now() - calendarState.lastSyncedAt > CALENDAR_CACHE_TTL_MS;
    if (isStale) {
      syncEvents(calendarState.icsUrl);
    }
  }, [calendarState.icsUrl]);

  const activeEvents = calendarState.events.filter(
    (ev) => ev.endMs >= nowMs - 5 * 60 * 1000
  );
  const todayEvents = activeEvents.filter(
    (ev) =>
      isSameLocalDay(ev.startMs, nowMs) ||
      (ev.startMs < nowMs && ev.endMs > nowMs)
  );
  const upcomingEvents = activeEvents.filter(
    (ev) => !todayEvents.some((t) => t.id === ev.id)
  );
  const nextEvent = activeEvents[0];

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    await syncEvents(urlInput);
  };

  const handleDisconnect = async () => {
    setUrlInput('');
    setError('');
    setEditingUrl(true);
    await onUpdateCalendar(() => ({
      icsUrl: '',
      events: [],
      lastSyncedAt: 0,
    }));
  };

  const formatEventTime = (ev: CalendarEventItem) => {
    if (ev.isAllDay) return 'All day';
    const start = formatTimeInZone(
      new Date(ev.startMs),
      activeTz,
      settings.clockFormat,
      false
    );
    const end = formatTimeInZone(
      new Date(ev.endMs),
      activeTz,
      settings.clockFormat,
      false
    );
    return `${start} – ${end}`;
  };

  const isConnected = Boolean(calendarState.icsUrl);

  return (
    <div ref={containerRef} className="relative">
      {/* Compact Header Pill */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-3 py-2 rounded-2xl glass-pill hover:bg-white/15 transition text-left text-white"
        title="View today's calendar events"
      >
        <Calendar className="w-4 h-4 text-teal-300 shrink-0" />
        <div className="leading-tight">
          <div className="text-xs font-semibold tracking-tight max-w-[130px] truncate">
            {isConnected && nextEvent
              ? nextEvent.title
              : isConnected
              ? 'No events'
              : 'Calendar'}
          </div>
          <div className="text-[10px] text-white/65">
            {isConnected && nextEvent
              ? `${getRelativeCountdown(nextEvent, nowMs)}${
                  todayEvents.length > 1 ? ` · ${todayEvents.length} today` : ''
                }`
              : isConnected
              ? 'Clear schedule'
              : 'Connect .ics'}
          </div>
        </div>
      </button>

      {/* Expanded Calendar Popover */}
      {open && (
        <div className="absolute right-0 mt-2.5 w-80 sm:w-96 glass-panel rounded-2xl p-4 text-white z-40 space-y-3.5 animate-fade-in">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-teal-300" />
                Upcoming Events
              </h3>
              <p className="text-[11px] text-white/50">
                {new Date(nowMs).toLocaleDateString(undefined, {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                })}
              </p>
            </div>

            <div className="flex items-center gap-1">
              {isConnected && (
                <>
                  <button
                    type="button"
                    onClick={() => syncEvents()}
                    title="Refresh calendar"
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-white/75 hover:text-white transition"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUrlInput(calendarState.icsUrl);
                      setEditingUrl((v) => !v);
                    }}
                    title="Change calendar feed URL"
                    className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-white/75 hover:text-white transition"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              <a
                href="https://calendar.google.com"
                target="_blank"
                rel="noreferrer"
                title="Open Google Calendar"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-white/75 hover:text-teal-300 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Setup / Edit Feed URL */}
          {(!isConnected || editingUrl) && (
            <form
              onSubmit={handleConnect}
              className="p-3 rounded-xl bg-white/[0.04] border border-white/[0.09] space-y-2.5"
            >
              <div className="text-[11px] text-white/70 leading-relaxed space-y-1">
                <p className="font-semibold text-white/90">
                  Connect via private iCal (.ics) link — no OAuth needed:
                </p>
                <p className="text-white/55">
                  In Google Calendar: <span className="text-white/80">Settings</span> → your calendar → <span className="text-white/80">Integrate calendar</span> → copy <span className="text-teal-300">Secret address in iCal format</span>.
                </p>
              </div>

              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                className="w-full bg-black/35 border border-white/[0.12] rounded-xl px-3 py-2 text-xs text-white placeholder-white/35 focus:outline-none focus:border-teal-400/70"
              />

              <div className="flex items-center justify-between gap-2">
                {isConnected ? (
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] text-rose-300 hover:bg-rose-500/15 transition"
                  >
                    <Trash2 className="w-3 h-3" /> Disconnect
                  </button>
                ) : (
                  <span className="text-[10px] text-white/40">
                    Works with Google, iCloud &amp; Outlook
                  </span>
                )}

                <button
                  type="submit"
                  disabled={loading || !urlInput.trim()}
                  className="px-3.5 py-1.5 rounded-xl bg-teal-400 hover:bg-teal-300 disabled:bg-white/10 text-slate-950 disabled:text-white/35 text-xs font-semibold transition"
                >
                  {loading ? 'Syncing...' : isConnected ? 'Update' : 'Connect'}
                </button>
              </div>
            </form>
          )}

          {/* Event List */}
          {isConnected && !editingUrl && (
            <div className="space-y-3 max-h-80 overflow-y-auto pr-0.5">
              {/* Next Event Highlight */}
              {nextEvent && (
                <div className="p-3 rounded-xl bg-gradient-to-br from-teal-400/[0.14] to-indigo-500/[0.08] border border-teal-400/30 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-300">
                      {getRelativeCountdown(nextEvent, nowMs)}
                    </span>
                    <span className="text-[11px] text-white/65 timer-numerals">
                      {formatEventTime(nextEvent)}
                    </span>
                  </div>

                  <div className="text-sm font-semibold text-white leading-snug">
                    {nextEvent.title}
                  </div>

                  {(nextEvent.meetingUrl || nextEvent.location) && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      {nextEvent.location && (
                        <div className="flex items-center gap-1 text-[11px] text-white/60 truncate">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span className="truncate">{nextEvent.location}</span>
                        </div>
                      )}
                      {nextEvent.meetingUrl && (
                        <a
                          href={nextEvent.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 text-[11px] font-semibold transition"
                        >
                          <Video className="w-3 h-3" />
                          Join
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Today Remaining */}
              {todayEvents.slice(1).length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                    Later Today
                  </div>
                  {todayEvents.slice(1).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] transition"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-white truncate">
                          {ev.title}
                        </div>
                        <div className="text-[10.5px] text-white/50 timer-numerals">
                          {formatEventTime(ev)}
                        </div>
                      </div>
                      {ev.meetingUrl && (
                        <a
                          href={ev.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 p-1.5 rounded-lg bg-teal-400/15 hover:bg-teal-400/30 text-teal-300 transition"
                          title="Join meeting"
                        >
                          <Video className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Upcoming (Next 7 Days) */}
              {upcomingEvents.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                    Upcoming
                  </div>
                  {upcomingEvents.slice(0, 6).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] transition"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-white/90 truncate">
                          {ev.title}
                        </div>
                        <div className="text-[10.5px] text-white/50 timer-numerals">
                          {new Date(ev.startMs).toLocaleDateString(undefined, {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                          })}{' '}
                          · {formatEventTime(ev)}
                        </div>
                      </div>
                      {ev.meetingUrl && (
                        <a
                          href={ev.meetingUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 p-1.5 rounded-lg bg-white/[0.06] hover:bg-teal-400/25 text-white/65 hover:text-teal-300 transition"
                          title="Join meeting"
                        >
                          <Video className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {activeEvents.length === 0 && (
                <div className="py-6 text-center text-xs text-white/50">
                  No upcoming events in the next 7 days.
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
