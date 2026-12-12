import { describe, expect, it } from 'vitest';
import {
  buildDeclarativeNetRequestRules,
  compileActiveBlockedDomains,
  normalizeDomain,
} from '../background/blocker-manager';
import {
  computeNextPhaseState,
  recordCompletedFocusSession,
} from '../background/focus-manager';
import { shouldRotateWallpaper } from '../newtab/services/wallpaper-service';
import {
  describeWeatherCode,
  formatTemperature,
  formatWindSpeed,
  parseOpenMeteoResponse,
  shouldAutoDetectWeatherLocation,
} from '../newtab/services/weather-service';
import {
  cityFromTimeZone,
  formatTimeInZone,
  getDayOffsetLabel,
} from '../shared/data/timezones';
import {
  extractMeetingUrl,
  normalizeIcsUrl,
  parseIcsCalendar,
} from '../newtab/services/calendar-service';
import {
  computeLiveRemainingSeconds,
  formatSecondsMMSS,
} from '../shared/hooks/useFocusTimer';
import {
  DEFAULT_FOCUS_STATE,
  DEFAULT_SETTINGS,
  DEFAULT_STATS_STATE,
  DEFAULT_WALLPAPER_STATE,
} from '../shared/storage/defaults';

describe('Focus Shield & declarativeNetRequest compiler', () => {
  it('normalizes URLs and domains cleanly', () => {
    expect(normalizeDomain('https://www.YouTube.com/watch?v=123')).toBe(
      'youtube.com'
    );
    expect(normalizeDomain('http://x.com/home')).toBe('x.com');
    expect(normalizeDomain('news.ycombinator.com')).toBe(
      'news.ycombinator.com'
    );
    expect(normalizeDomain('not a domain')).toBe('');
  });

  it('only enforces blocking when focus phase is actively running and respects temporary passes', () => {
    const now = 1_700_000_000_000;
    const idleState = { ...DEFAULT_FOCUS_STATE, status: 'idle' as const };
    expect(compileActiveBlockedDomains(idleState, now)).toEqual([]);

    const runningWithPass = {
      ...DEFAULT_FOCUS_STATE,
      status: 'running' as const,
      phase: 'focus' as const,
      blockerEnabled: true,
      blockedDomains: ['https://www.youtube.com', 'x.com', 'reddit.com'],
      temporaryAllowUntil: {
        'youtube.com': now + 60_000, // active 1-min pass
        'reddit.com': now - 1_000, // expired pass
      },
    };

    const active = compileActiveBlockedDomains(runningWithPass, now);
    expect(active).toEqual(['x.com', 'reddit.com']);

    const rules = buildDeclarativeNetRequestRules(active);
    expect(rules).toHaveLength(2);
    expect(rules[0].condition.urlFilter).toBe('||x.com^');
    expect(rules[0].action.redirect?.extensionPath).toBe(
      '/blocked.html?domain=x.com'
    );
  });
});

describe('Pomodoro cycle transitions & streak tracking', () => {
  it('transitions from focus to short break and triggers long break on 4th round', () => {
    const first = computeNextPhaseState(
      {
        ...DEFAULT_FOCUS_STATE,
        phase: 'focus',
        completedRoundsToday: 0,
        lastRoundDateKey: '2026-12-12',
      },
      DEFAULT_SETTINGS,
      '2026-12-12'
    );
    expect(first.nextPhase).toBe('short_break');
    expect(first.nextDurationSeconds).toBe(5 * 60);
    expect(first.completedRoundsToday).toBe(1);

    const fourth = computeNextPhaseState(
      {
        ...DEFAULT_FOCUS_STATE,
        phase: 'focus',
        completedRoundsToday: 3,
        lastRoundDateKey: '2026-12-12',
      },
      DEFAULT_SETTINGS,
      '2026-12-12'
    );
    expect(fourth.nextPhase).toBe('long_break');
    expect(fourth.nextDurationSeconds).toBe(15 * 60);
    expect(fourth.completedRoundsToday).toBe(4);
  });

  it('tracks consecutive daily streaks accurately across days', () => {
    let stats = recordCompletedFocusSession(
      DEFAULT_STATS_STATE,
      25,
      '2026-12-10'
    );
    expect(stats.currentStreak).toBe(1);
    expect(stats.totalFocusMinutes).toBe(25);

    // Second session on same day keeps streak at 1
    stats = recordCompletedFocusSession(stats, 25, '2026-12-10');
    expect(stats.currentStreak).toBe(1);
    expect(stats.history['2026-12-10'].focusMinutes).toBe(50);

    // Consecutive next day advances streak to 2
    stats = recordCompletedFocusSession(stats, 30, '2026-12-11');
    expect(stats.currentStreak).toBe(2);
    expect(stats.longestStreak).toBe(2);

    // Skipping a day resets currentStreak to 1 while preserving longestStreak
    stats = recordCompletedFocusSession(stats, 25, '2026-12-14');
    expect(stats.currentStreak).toBe(1);
    expect(stats.longestStreak).toBe(2);
  });
});

describe('Weather parsing, formatting & wallpaper rotation', () => {
  it('parses Open-Meteo forecast responses and formats °C / °F', () => {
    const nowMs = new Date('2026-12-12T10:00:00Z').getTime();
    const parsed = parseOpenMeteoResponse(
      { name: 'Kathmandu', latitude: 27.7172, longitude: 85.324 },
      {
        current: {
          temperature_2m: 20,
          relative_humidity_2m: 58,
          apparent_temperature: 19,
          is_day: 1,
          weather_code: 0,
          wind_speed_10m: 10,
        },
        hourly: {
          time: ['2026-12-12T10:00', '2026-12-12T11:00'],
          temperature_2m: [20, 22],
          weather_code: [0, 1],
        },
        daily: {
          time: ['2026-12-12', '2026-12-13'],
          weather_code: [0, 61],
          temperature_2m_max: [24, 18],
          temperature_2m_min: [11, 9],
          uv_index_max: [6, 4],
          precipitation_probability_max: [5, 75],
        },
      },
      nowMs
    );

    expect(parsed.currentTempC).toBe(20);
    expect(formatTemperature(parsed.currentTempC, 'celsius')).toBe('20°C');
    expect(formatTemperature(parsed.currentTempC, 'fahrenheit')).toBe('68°F');
    expect(formatWindSpeed(10, 'kmh')).toBe('10 km/h');
    expect(formatWindSpeed(10, 'mph')).toBe('6 mph');
    expect(describeWeatherCode(0, true).label).toBe('Clear Sky');
    expect(describeWeatherCode(95, true).label).toBe('Thunderstorm');
  });

  it('evaluates wallpaper rotation schedules and countdown formatting', () => {
    const locked = { ...DEFAULT_SETTINGS, wallpaperRotation: 'locked' as const };
    expect(shouldRotateWallpaper(locked, DEFAULT_WALLPAPER_STATE)).toBe(false);

    const perTab = { ...DEFAULT_SETTINGS, wallpaperRotation: 'newtab' as const };
    expect(shouldRotateWallpaper(perTab, DEFAULT_WALLPAPER_STATE)).toBe(true);

    expect(formatSecondsMMSS(1500)).toBe('25:00');
    expect(formatSecondsMMSS(65)).toBe('01:05');
    expect(
      computeLiveRemainingSeconds(
        {
          ...DEFAULT_FOCUS_STATE,
          status: 'running',
          targetEndTime: 10_000,
        },
        4_200
      )
    ).toBe(6);
  });

  it('auto-detects legacy San Francisco placeholder and formats multiple timezones', () => {
    expect(
      shouldAutoDetectWeatherLocation({
        name: 'San Francisco',
        latitude: 37.7749,
        longitude: -122.4194,
        isAutoDetected: false,
      })
    ).toBe(true);

    expect(
      shouldAutoDetectWeatherLocation({
        name: 'San Francisco',
        latitude: 37.7749,
        longitude: -122.4194,
        isUserSelected: true,
      })
    ).toBe(false);

    expect(cityFromTimeZone('Asia/Kathmandu')).toBe('Kathmandu');
    expect(cityFromTimeZone('America/New_York')).toBe('New York');

    const sampleDate = new Date('2026-12-12T00:00:00Z');
    expect(formatTimeInZone(sampleDate, 'Asia/Kathmandu', '24h', false)).toBe('05:45');
    expect(formatTimeInZone(sampleDate, 'America/New_York', '24h', false)).toBe('19:00');
    expect(getDayOffsetLabel(sampleDate, 'America/New_York', 'Asia/Kathmandu')).toBe('Yesterday');
  });

  it('parses iCal (.ics) feeds, skips cancelled events, and extracts meeting links', () => {
    expect(normalizeIcsUrl('webcal://example.com/cal.ics')).toBe(
      'https://example.com/cal.ics'
    );
    expect(
      extractMeetingUrl('Join at https://meet.google.com/abc-defg-hij tomorrow')
    ).toBe('https://meet.google.com/abc-defg-hij');

    const sampleIcs = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:ev-1',
      'SUMMARY:Product Design',
      '  Sync',
      'DTSTART:20261212T060000Z',
      'DTEND:20261212T070000Z',
      'DESCRIPTION:Meeting link https://meet.google.com/xyz-abcd-efg',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:ev-2',
      'SUMMARY:Cancelled Call',
      'STATUS:CANCELLED',
      'DTSTART:20261212T080000Z',
      'DTEND:20261212T090000Z',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:ev-3',
      'SUMMARY:Launch Day',
      'DTSTART;VALUE=DATE:20261213',
      'DTEND;VALUE=DATE:20261214',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const nowMs = new Date('2026-12-12T05:00:00Z').getTime();
    const events = parseIcsCalendar(sampleIcs, nowMs, 7);
    expect(events).toHaveLength(2);
    expect(events[0].title).toBe('Product Design Sync');
    expect(events[0].meetingUrl).toBe('https://meet.google.com/xyz-abcd-efg');
    expect(events[1].title).toBe('Launch Day');
    expect(events[1].isAllDay).toBe(true);
  });
});
