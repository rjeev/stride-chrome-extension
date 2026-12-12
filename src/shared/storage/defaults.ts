import {
  cityFromTimeZone,
  getSystemTimeZone,
  inferDefaultTemperatureUnit,
} from '../data/timezones';
import type {
  AmbientChannelId,
  AudioState,
  CalendarState,
  DailyMainFocus,
  FocusState,
  FocusStatsState,
  NotesState,
  QuickLinkItem,
  QuoteState,
  StrideStorageSchema,
  TodoState,
  UserSettings,
  WallpaperState,
  WeatherState,
} from '../types';

export function getTodayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export const DEFAULT_AMBIENT_CHANNELS: Record<AmbientChannelId, number> = {
  rain: 0,
  forest: 0,
  cafe: 0,
  fireplace: 0,
  ocean: 0,
  brown_noise: 0,
  pink_noise: 0,
  white_noise: 0,
  binaural_alpha: 0,
};

const DEFAULT_TEMP_UNIT = inferDefaultTemperatureUnit();

export const DEFAULT_SETTINGS: UserSettings = {
  userName: '',
  onboarded: false,
  clockFormat: '12h',
  showSeconds: false,
  localTimeZone: '',
  worldClocks: [],
  temperatureUnit: DEFAULT_TEMP_UNIT,
  windSpeedUnit: DEFAULT_TEMP_UNIT === 'fahrenheit' ? 'mph' : 'kmh',
  wallpaperRotation: 'daily',
  wallpaperCategory: 'all',
  wallpaperDim: 28,
  wallpaperBlur: 0,
  zenModeInFocus: true,
  autoPlayMusicInFocus: true,
  pauseMusicOnBreak: false,
  dailyFocusGoalMinutes: 60,
  pomodoroFocusMinutes: 25,
  pomodoroShortBreakMinutes: 5,
  pomodoroLongBreakMinutes: 15,
  pomodoroLongBreakInterval: 4,
  unsplashApiKey: '',
  pexelsApiKey: '',
  showQuickLinksBar: true,
  showQuotes: true,
  showWeather: true,
  showCalendar: true,
  showFocusStreak: true,
};

export const DEFAULT_MAIN_FOCUS: DailyMainFocus = {
  dateKey: getTodayDateKey(),
  text: '',
  completed: false,
};

export const DEFAULT_BLOCKED_DOMAINS: string[] = [
  'youtube.com',
  'reddit.com',
  'x.com',
  'twitter.com',
  'instagram.com',
  'facebook.com',
  'tiktok.com',
  'netflix.com',
  'twitch.tv',
];

export const DEFAULT_FOCUS_STATE: FocusState = {
  viewMode: 'dashboard',
  timerMode: 'pomodoro',
  phase: 'focus',
  status: 'idle',
  durationSeconds: 25 * 60,
  remainingSeconds: 25 * 60,
  targetEndTime: null,
  completedRoundsToday: 0,
  lastRoundDateKey: getTodayDateKey(),
  activeTaskLabel: '',
  blockerEnabled: true,
  blockedDomains: DEFAULT_BLOCKED_DOMAINS,
  temporaryAllowUntil: {},
};

export const DEFAULT_AUDIO_STATE: AudioState = {
  isPlaying: false,
  musicEnabled: true,
  currentPlaylistId: 'lofi-focus',
  currentTrackId: 'track-lofi-1',
  musicVolume: 0.65,
  masterMuted: false,
  ambientChannels: { ...DEFAULT_AMBIENT_CHANNELS },
  customTracks: [],
  savedPresets: [
    {
      id: 'preset-rainy-lofi',
      name: 'Rainy Lo-Fi Study',
      playlistId: 'lofi-focus',
      musicEnabled: true,
      musicVolume: 0.6,
      ambientChannels: {
        ...DEFAULT_AMBIENT_CHANNELS,
        rain: 0.38,
        fireplace: 0.15,
      },
    },
    {
      id: 'preset-deep-brown',
      name: 'Deep Work Brown Noise',
      playlistId: 'ambient-space',
      musicEnabled: false,
      musicVolume: 0.5,
      ambientChannels: {
        ...DEFAULT_AMBIENT_CHANNELS,
        brown_noise: 0.52,
        binaural_alpha: 0.18,
      },
    },
    {
      id: 'preset-forest-morning',
      name: 'Forest Sanctuary',
      playlistId: 'calm-piano',
      musicEnabled: true,
      musicVolume: 0.5,
      ambientChannels: {
        ...DEFAULT_AMBIENT_CHANNELS,
        forest: 0.42,
      },
    },
  ],
};

export const DEFAULT_WALLPAPER_STATE: WallpaperState = {
  currentWallpaperId: 'wp-mountain-1',
  lastRotatedAt: Date.now(),
  lastRotatedDateKey: getTodayDateKey(),
  favoriteIds: ['wp-mountain-1', 'wp-night-1'],
  customWallpapers: [],
};

export const DEFAULT_WEATHER_STATE: WeatherState = {
  location: {
    name: cityFromTimeZone(getSystemTimeZone()),
    latitude: 0,
    longitude: 0,
    timeZone: getSystemTimeZone(),
    isAutoDetected: false,
    isUserSelected: false,
  },
  data: null,
};

export const DEFAULT_CALENDAR_STATE: CalendarState = {
  icsUrl: '',
  events: [],
  lastSyncedAt: 0,
};

export const DEFAULT_TODOS_STATE: TodoState = {
  lists: [
    { id: 'today', name: 'Today', isSystem: true },
    { id: 'inbox', name: 'Inbox', isSystem: true },
    { id: 'work', name: 'Work' },
  ],
  items: [
    {
      id: 'welcome-todo-1',
      listId: 'today',
      text: 'Set today’s Main Focus in Stride',
      completed: false,
      priority: 'high',
      createdAt: Date.now(),
    },
    {
      id: 'welcome-todo-2',
      listId: 'today',
      text: 'Try Focus Mode with ambient rain & lo-fi beats',
      completed: false,
      priority: 'medium',
      createdAt: Date.now() + 1,
    },
  ],
  activeListId: 'today',
};

export const DEFAULT_QUOTES_STATE: QuoteState = {
  currentQuoteId: 'q-focus-1',
  lastRotatedDateKey: getTodayDateKey(),
  favoriteIds: [],
  customMantras: [],
  showMantrasOnly: false,
};

export const DEFAULT_QUICK_LINKS: QuickLinkItem[] = [
  { id: 'ql-1', title: 'Gmail', url: 'https://mail.google.com', pinned: true },
  { id: 'ql-2', title: 'Calendar', url: 'https://calendar.google.com', pinned: true },
  { id: 'ql-3', title: 'GitHub', url: 'https://github.com', pinned: true },
  { id: 'ql-4', title: 'Notion', url: 'https://notion.so', pinned: false },
];

export const DEFAULT_NOTES_STATE: NotesState = {
  notes: [
    {
      id: 'note-1',
      title: 'Quick Scratchpad',
      content: 'Capture fleeting thoughts here while you stay in flow...\n\n- Ideas\n- Follow-ups\n- Snippets',
      updatedAt: Date.now(),
    },
  ],
  activeNoteId: 'note-1',
};

export const DEFAULT_STATS_STATE: FocusStatsState = {
  currentStreak: 0,
  longestStreak: 0,
  lastActiveDateKey: '',
  totalFocusMinutes: 0,
  totalSessions: 0,
  history: {},
};

export const DEFAULT_STORAGE: StrideStorageSchema = {
  settings: DEFAULT_SETTINGS,
  mainFocus: DEFAULT_MAIN_FOCUS,
  focus: DEFAULT_FOCUS_STATE,
  audio: DEFAULT_AUDIO_STATE,
  wallpaper: DEFAULT_WALLPAPER_STATE,
  weather: DEFAULT_WEATHER_STATE,
  calendar: DEFAULT_CALENDAR_STATE,
  todos: DEFAULT_TODOS_STATE,
  quotes: DEFAULT_QUOTES_STATE,
  quickLinks: DEFAULT_QUICK_LINKS,
  notes: DEFAULT_NOTES_STATE,
  stats: DEFAULT_STATS_STATE,
};
