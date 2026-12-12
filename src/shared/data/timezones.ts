const FALLBACK_TIMEZONES = [
  'UTC',
  'Asia/Kathmandu',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Asia/Shanghai',
  'Asia/Singapore',
  'Asia/Dubai',
  'Asia/Bangkok',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Amsterdam',
  'Europe/Zurich',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Sao_Paulo',
  'Australia/Sydney',
  'Pacific/Auckland',
];

export function getSystemTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function getAllTimeZones(): string[] {
  try {
    const intlWithSupported = Intl as typeof Intl & {
      supportedValuesOf?: (key: 'timeZone') => string[];
    };
    if (typeof intlWithSupported.supportedValuesOf === 'function') {
      const zones = intlWithSupported.supportedValuesOf('timeZone');
      if (zones.length > 0) return zones;
    }
  } catch {
    // Fallback below
  }
  return FALLBACK_TIMEZONES;
}

export function cityFromTimeZone(timeZone: string): string {
  const parts = timeZone.split('/');
  const leaf = parts[parts.length - 1] || timeZone;
  return leaf.replace(/_/g, ' ');
}

export function inferDefaultTemperatureUnit(): 'celsius' | 'fahrenheit' {
  try {
    const tz = getSystemTimeZone();
    const locale =
      typeof navigator !== 'undefined' ? navigator.language || '' : '';
    const usesFahrenheit =
      /^en-US$/i.test(locale) ||
      /^en-BS$/i.test(locale) ||
      /^en-KY$/i.test(locale) ||
      tz === 'America/New_York' ||
      tz === 'America/Chicago' ||
      tz === 'America/Denver' ||
      tz === 'America/Los_Angeles' ||
      tz === 'America/Phoenix' ||
      tz === 'America/Anchorage' ||
      tz === 'Pacific/Honolulu';
    return usesFahrenheit ? 'fahrenheit' : 'celsius';
  } catch {
    return 'celsius';
  }
}

export function formatTimeInZone(
  date: Date,
  timeZone: string,
  format: '12h' | '24h',
  showSeconds: boolean = false
): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: format === '24h' ? '2-digit' : 'numeric',
      minute: '2-digit',
      second: showSeconds ? '2-digit' : undefined,
      hour12: format === '12h',
    }).formatToParts(date);

    const hour = parts.find((p) => p.type === 'hour')?.value ?? '12';
    const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const second = parts.find((p) => p.type === 'second')?.value;
    const dayPeriod = parts.find((p) => p.type === 'dayPeriod')?.value;

    const core = showSeconds && second ? `${hour}:${minute}:${second}` : `${hour}:${minute}`;
    return format === '12h' && dayPeriod ? `${core} ${dayPeriod}` : core;
  } catch {
    const h = date.getHours();
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
}

export function formatHeroTimeInZone(
  date: Date,
  timeZone: string,
  format: '12h' | '24h',
  showSeconds: boolean = false
): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: format === '24h' ? '2-digit' : 'numeric',
      minute: '2-digit',
      second: showSeconds ? '2-digit' : undefined,
      hour12: format === '12h',
    }).formatToParts(date);

    const hour = parts.find((p) => p.type === 'hour')?.value ?? '12';
    const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const second = parts.find((p) => p.type === 'second')?.value;
    return showSeconds && second ? `${hour}:${minute}:${second}` : `${hour}:${minute}`;
  } catch {
    const h = format === '24h' ? String(date.getHours()).padStart(2, '0') : String(date.getHours() % 12 || 12);
    const m = String(date.getMinutes()).padStart(2, '0');
    return `${h}:${m}`;
  }
}

export function getHourInZone(date: Date, timeZone: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    return Number(parts.find((p) => p.type === 'hour')?.value ?? date.getHours());
  } catch {
    return date.getHours();
  }
}

function getDateKeyInZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2000';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function getDayOffsetLabel(
  date: Date,
  targetTimeZone: string,
  referenceTimeZone: string = getSystemTimeZone()
): string {
  try {
    const targetKey = getDateKeyInZone(date, targetTimeZone);
    const refKey = getDateKeyInZone(date, referenceTimeZone);
    if (targetKey === refKey) return 'Today';
    return targetKey > refKey ? 'Tomorrow' : 'Yesterday';
  } catch {
    return '';
  }
}

export function getZoneShortOffset(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(date);
    return parts.find((p) => p.type === 'timeZoneName')?.value || '';
  } catch {
    return '';
  }
}
