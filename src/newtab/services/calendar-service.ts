import type { CalendarEventItem } from '../../shared/types';

export const CALENDAR_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

export function normalizeIcsUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^webcal:\/\//i.test(trimmed)) {
    return trimmed.replace(/^webcal:\/\//i, 'https://');
  }
  return trimmed;
}

function unescapeIcsText(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function unfoldIcsLines(raw: string): string[] {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const unfolded = normalized.replace(/\n[ \t]/g, '');
  return unfolded.split('\n');
}

function parseTimeZoneOffsetMs(timeZone: string, utcGuessMs: number): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(utcGuessMs));

    const get = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? 0);

    const asUtc = Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour'),
      get('minute'),
      get('second')
    );
    return asUtc - utcGuessMs;
  } catch {
    return 0;
  }
}

export function parseIcsDateValue(
  rawValue: string,
  params: string
): { ms: number; isAllDay: boolean } | null {
  const value = rawValue.trim();
  const isDateOnly =
    /VALUE=DATE\b/i.test(params) || /^\d{8}$/.test(value);

  if (isDateOnly) {
    const m = /^(\d{4})(\d{2})(\d{2})/.exec(value);
    if (!m) return null;
    const year = Number(m[1]);
    const month = Number(m[2]) - 1;
    const day = Number(m[3]);
    return { ms: new Date(year, month, day, 0, 0, 0, 0).getTime(), isAllDay: true };
  }

  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(value);
  if (!m) return null;

  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const second = Number(m[6] ?? 0);
  const isUtc = m[7] === 'Z';

  if (isUtc) {
    return {
      ms: Date.UTC(year, month, day, hour, minute, second),
      isAllDay: false,
    };
  }

  const tzMatch = /TZID=([^;:]+)/i.exec(params);
  if (tzMatch?.[1]) {
    const tz = tzMatch[1].replace(/^"|"$/g, '');
    const utcGuess = Date.UTC(year, month, day, hour, minute, second);
    const offset = parseTimeZoneOffsetMs(tz, utcGuess);
    return { ms: utcGuess - offset, isAllDay: false };
  }

  return {
    ms: new Date(year, month, day, hour, minute, second).getTime(),
    isAllDay: false,
  };
}

const MEETING_URL_REGEX =
  /https?:\/\/(?:meet\.google\.com\/[a-z0-9-]+|[\w.-]*zoom\.us\/j\/[^\s<>")]+|teams\.microsoft\.com\/l\/meetup-join\/[^\s<>")]+|[\w.-]*webex\.com\/[^\s<>")]+)/i;

export function extractMeetingUrl(...candidates: Array<string | undefined>): string | undefined {
  for (const text of candidates) {
    if (!text) continue;
    const match = MEETING_URL_REGEX.exec(text);
    if (match?.[0]) return match[0];
  }
  return undefined;
}

export function parseIcsCalendar(
  rawIcs: string,
  nowMs: number = Date.now(),
  daysAhead: number = 7
): CalendarEventItem[] {
  const lines = unfoldIcsLines(rawIcs);
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const windowEndMs = startOfToday.getTime() + (daysAhead + 1) * 24 * 60 * 60 * 1000;

  const events: CalendarEventItem[] = [];
  let inEvent = false;
  let uid = '';
  let summary = '';
  let location = '';
  let description = '';
  let url = '';
  let status = '';
  let dtStart: { ms: number; isAllDay: boolean } | null = null;
  let dtEnd: { ms: number; isAllDay: boolean } | null = null;

  const reset = () => {
    uid = '';
    summary = '';
    location = '';
    description = '';
    url = '';
    status = '';
    dtStart = null;
    dtEnd = null;
  };

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      reset();
      continue;
    }

    if (line === 'END:VEVENT') {
      if (inEvent && dtStart && status.toUpperCase() !== 'CANCELLED') {
        const endMs =
          dtEnd?.ms ??
          (dtStart.isAllDay
            ? dtStart.ms + 24 * 60 * 60 * 1000
            : dtStart.ms + 60 * 60 * 1000);

        if (endMs >= nowMs - 15 * 60 * 1000 && dtStart.ms <= windowEndMs) {
          const meetingUrl = extractMeetingUrl(url, location, description);
          events.push({
            id: uid || `${dtStart.ms}-${summary}`,
            title: summary || '(Untitled event)',
            startMs: dtStart.ms,
            endMs,
            isAllDay: dtStart.isAllDay,
            location: location || undefined,
            meetingUrl,
          });
        }
      }
      inEvent = false;
      continue;
    }

    if (!inEvent) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const left = line.slice(0, colonIdx);
    const value = line.slice(colonIdx + 1);
    const semiIdx = left.indexOf(';');
    const propName = (semiIdx === -1 ? left : left.slice(0, semiIdx)).toUpperCase();
    const params = semiIdx === -1 ? '' : left.slice(semiIdx + 1);

    switch (propName) {
      case 'UID':
        uid = value.trim();
        break;
      case 'SUMMARY':
        summary = unescapeIcsText(value);
        break;
      case 'LOCATION':
        location = unescapeIcsText(value);
        break;
      case 'DESCRIPTION':
        description = unescapeIcsText(value);
        break;
      case 'URL':
        url = unescapeIcsText(value);
        break;
      case 'STATUS':
        status = value.trim();
        break;
      case 'DTSTART':
        dtStart = parseIcsDateValue(value, params);
        break;
      case 'DTEND':
        dtEnd = parseIcsDateValue(value, params);
        break;
      default:
        break;
    }
  }

  return events.sort((a, b) => a.startMs - b.startMs).slice(0, 25);
}

export async function fetchCalendarEvents(
  rawUrl: string
): Promise<CalendarEventItem[]> {
  const url = normalizeIcsUrl(rawUrl);
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error('Please enter a valid https:// or webcal:// .ics feed URL.');
  }

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Calendar feed returned status ${res.status}.`);
  }

  const text = await res.text();
  if (!text.includes('BEGIN:VCALENDAR')) {
    throw new Error('That link does not appear to be a valid iCal (.ics) feed.');
  }

  return parseIcsCalendar(text);
}
