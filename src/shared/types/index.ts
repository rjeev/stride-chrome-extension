export type WallpaperCategory =
  | 'mountains'
  | 'ocean'
  | 'forest'
  | 'night'
  | 'minimal'
  | 'architecture';

export interface WorldClockItem {
  id: string;
  label: string;
  timeZone: string;
}

export interface UserSettings {
  userName: string;
  onboarded: boolean;
  clockFormat: '12h' | '24h';
  showSeconds: boolean;
  localTimeZone: string;
  worldClocks: WorldClockItem[];
  temperatureUnit: 'celsius' | 'fahrenheit';
  windSpeedUnit: 'kmh' | 'mph';
  wallpaperRotation: 'daily' | 'hourly' | 'newtab' | 'locked';
  wallpaperCategory: WallpaperCategory | 'all' | 'favorites' | 'custom';
  wallpaperDim: number;
  wallpaperBlur: number;
  zenModeInFocus: boolean;
  autoPlayMusicInFocus: boolean;
  pauseMusicOnBreak: boolean;
  dailyFocusGoalMinutes: number;
  pomodoroFocusMinutes: number;
  pomodoroShortBreakMinutes: number;
  pomodoroLongBreakMinutes: number;
  pomodoroLongBreakInterval: number;
  unsplashApiKey: string;
  pexelsApiKey: string;
  showQuickLinksBar: boolean;
  showQuotes: boolean;
  showWeather: boolean;
  showCalendar: boolean;
  showFocusStreak: boolean;
}

export interface DailyMainFocus {
  dateKey: string;
  text: string;
  completed: boolean;
  completedAt?: number;
  linkedTodoId?: string;
}

export type FocusPhase = 'focus' | 'short_break' | 'long_break';
export type TimerStatus = 'idle' | 'running' | 'paused';
export type TimerPresetMode = 'pomodoro' | 'deepwork' | 'custom';

export interface FocusState {
  viewMode: 'dashboard' | 'focus';
  timerMode: TimerPresetMode;
  phase: FocusPhase;
  status: TimerStatus;
  durationSeconds: number;
  remainingSeconds: number;
  targetEndTime: number | null;
  completedRoundsToday: number;
  lastRoundDateKey: string;
  activeTaskLabel: string;
  activeTodoId?: string;
  blockerEnabled: boolean;
  blockedDomains: string[];
  temporaryAllowUntil: Record<string, number>;
}

export type AmbientChannelId =
  | 'rain'
  | 'forest'
  | 'cafe'
  | 'fireplace'
  | 'ocean'
  | 'brown_noise'
  | 'pink_noise'
  | 'white_noise'
  | 'binaural_alpha';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  playlistId: string;
  url: string;
  license: string;
  sourceUrl: string;
  isCustom?: boolean;
  isProceduralMusic?: boolean;
  proceduralPreset?: 'lofi_chords' | 'ambient_pad' | 'calm_arp' | 'deep_drone';
}

export interface MusicPlaylist {
  id: string;
  name: string;
  description: string;
  mood: string;
}

export interface SoundPreset {
  id: string;
  name: string;
  playlistId: string;
  musicEnabled: boolean;
  musicVolume: number;
  ambientChannels: Record<AmbientChannelId, number>;
}

export interface AudioState {
  isPlaying: boolean;
  musicEnabled: boolean;
  currentPlaylistId: string;
  currentTrackId: string;
  musicVolume: number;
  masterMuted: boolean;
  ambientChannels: Record<AmbientChannelId, number>;
  customTracks: MusicTrack[];
  savedPresets: SoundPreset[];
}

export interface WallpaperItem {
  id: string;
  title: string;
  location: string;
  photographer: string;
  sourceUrl: string;
  imageUrl: string;
  thumbnailUrl: string;
  category: WallpaperCategory | 'custom';
  accentColor: string;
  isCustomUpload?: boolean;
}

export interface WallpaperState {
  currentWallpaperId: string;
  lastRotatedAt: number;
  lastRotatedDateKey: string;
  favoriteIds: string[];
  customWallpapers: WallpaperItem[];
}

export interface WeatherLocation {
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  timeZone?: string;
  isAutoDetected?: boolean;
  isUserSelected?: boolean;
}

export interface HourlyForecastItem {
  time: string;
  temperatureC: number;
  weatherCode: number;
}

export interface DailyForecastItem {
  date: string;
  minTempC: number;
  maxTempC: number;
  weatherCode: number;
  precipitationProb: number;
}

export interface WeatherData {
  location: WeatherLocation;
  fetchedAt: number;
  currentTempC: number;
  feelsLikeC: number;
  highTempC: number;
  lowTempC: number;
  humidity: number;
  windSpeedKmh: number;
  uvIndex: number;
  weatherCode: number;
  isDay: boolean;
  hourly: HourlyForecastItem[];
  daily: DailyForecastItem[];
}

export interface WeatherState {
  location: WeatherLocation;
  data: WeatherData | null;
}

export interface TodoList {
  id: string;
  name: string;
  isSystem?: boolean;
}

export interface TodoItem {
  id: string;
  listId: string;
  text: string;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  dueDate?: string;
  createdAt: number;
  completedAt?: number;
}

export interface TodoState {
  lists: TodoList[];
  items: TodoItem[];
  activeListId: string;
}

export type QuoteCategory =
  | 'focus'
  | 'stoicism'
  | 'creativity'
  | 'mindfulness'
  | 'custom';

export interface QuoteItem {
  id: string;
  text: string;
  author: string;
  category: QuoteCategory;
  isCustom?: boolean;
}

export interface QuoteState {
  currentQuoteId: string;
  lastRotatedDateKey: string;
  favoriteIds: string[];
  customMantras: QuoteItem[];
  showMantrasOnly: boolean;
}

export interface QuickLinkItem {
  id: string;
  title: string;
  url: string;
  pinned: boolean;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface NotesState {
  notes: NoteItem[];
  activeNoteId: string;
}

export interface DailyStatRecord {
  dateKey: string;
  focusMinutes: number;
  sessionsCompleted: number;
  todosCompleted: number;
  mainFocusCompleted: boolean;
}

export interface FocusStatsState {
  currentStreak: number;
  longestStreak: number;
  lastActiveDateKey: string;
  totalFocusMinutes: number;
  totalSessions: number;
  history: Record<string, DailyStatRecord>;
}

export interface CalendarEventItem {
  id: string;
  title: string;
  startMs: number;
  endMs: number;
  isAllDay: boolean;
  location?: string;
  meetingUrl?: string;
}

export interface CalendarState {
  icsUrl: string;
  events: CalendarEventItem[];
  lastSyncedAt: number;
}

export interface StrideStorageSchema {
  settings: UserSettings;
  mainFocus: DailyMainFocus;
  focus: FocusState;
  audio: AudioState;
  wallpaper: WallpaperState;
  weather: WeatherState;
  calendar: CalendarState;
  todos: TodoState;
  quotes: QuoteState;
  quickLinks: QuickLinkItem[];
  notes: NotesState;
  stats: FocusStatsState;
}

export type StorageKey = keyof StrideStorageSchema;
