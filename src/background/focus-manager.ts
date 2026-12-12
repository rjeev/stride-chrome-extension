import {
  getStorageValue,
  setStorageValue,
  updateStorageValue,
} from '../shared/storage/chrome-storage';
import { getTodayDateKey } from '../shared/storage/defaults';
import type {
  FocusPhase,
  FocusState,
  FocusStatsState,
  TimerPresetMode,
  UserSettings,
} from '../shared/types';
import { syncBlockerDynamicRules } from './blocker-manager';

export const ALARM_FOCUS_END = 'stride-focus-timer-end';

export function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() - 1);
  return getTodayDateKey(dt);
}

export function recordCompletedFocusSession(
  stats: FocusStatsState,
  focusMinutesCompleted: number,
  todayKey: string = getTodayDateKey()
): FocusStatsState {
  const mins = Math.max(1, Math.round(focusMinutesCompleted));
  const prevDayRecord = stats.history[todayKey] ?? {
    dateKey: todayKey,
    focusMinutes: 0,
    sessionsCompleted: 0,
    todosCompleted: 0,
    mainFocusCompleted: false,
  };

  const updatedDayRecord = {
    ...prevDayRecord,
    focusMinutes: prevDayRecord.focusMinutes + mins,
    sessionsCompleted: prevDayRecord.sessionsCompleted + 1,
  };

  let nextStreak = stats.currentStreak;
  if (stats.lastActiveDateKey !== todayKey) {
    const yesterdayKey = getPreviousDateKey(todayKey);
    if (stats.lastActiveDateKey === yesterdayKey) {
      nextStreak = stats.currentStreak + 1;
    } else {
      nextStreak = 1;
    }
  } else if (nextStreak === 0) {
    nextStreak = 1;
  }

  const longestStreak = Math.max(stats.longestStreak, nextStreak);

  return {
    currentStreak: nextStreak,
    longestStreak,
    lastActiveDateKey: todayKey,
    totalFocusMinutes: stats.totalFocusMinutes + mins,
    totalSessions: stats.totalSessions + 1,
    history: {
      ...stats.history,
      [todayKey]: updatedDayRecord,
    },
  };
}

export function computeNextPhaseState(
  current: FocusState,
  settings: UserSettings,
  todayKey: string = getTodayDateKey()
): {
  nextPhase: FocusPhase;
  nextDurationSeconds: number;
  completedRoundsToday: number;
} {
  const baseRounds =
    current.lastRoundDateKey === todayKey ? current.completedRoundsToday : 0;

  if (current.phase === 'focus') {
    const completedRoundsToday = baseRounds + 1;
    if (current.timerMode === 'deepwork') {
      return {
        nextPhase: 'short_break',
        nextDurationSeconds: 10 * 60,
        completedRoundsToday,
      };
    }

    const interval = Math.max(2, settings.pomodoroLongBreakInterval || 4);
    const isLongBreak = completedRoundsToday % interval === 0;
    const breakMins = isLongBreak
      ? settings.pomodoroLongBreakMinutes || 15
      : settings.pomodoroShortBreakMinutes || 5;

    return {
      nextPhase: isLongBreak ? 'long_break' : 'short_break',
      nextDurationSeconds: breakMins * 60,
      completedRoundsToday,
    };
  }

  // Coming back from break -> Focus
  const focusMins =
    current.timerMode === 'deepwork'
      ? 50
      : settings.pomodoroFocusMinutes || 25;

  return {
    nextPhase: 'focus',
    nextDurationSeconds: focusMins * 60,
    completedRoundsToday: baseRounds,
  };
}

async function scheduleFocusAlarm(targetEndTime: number | null): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.alarms) return;
  await chrome.alarms.clear(ALARM_FOCUS_END);
  if (targetEndTime && targetEndTime > Date.now()) {
    await chrome.alarms.create(ALARM_FOCUS_END, { when: targetEndTime });
  }
}

export async function startFocusSession(
  options?: {
    durationSeconds?: number;
    phase?: FocusPhase;
    timerMode?: TimerPresetMode;
    activeTaskLabel?: string;
    activeTodoId?: string;
  },
  onAutoAudioChange?: (shouldPlay: boolean) => Promise<void>
): Promise<FocusState> {
  const settings = await getStorageValue('settings');
  const current = await getStorageValue('focus');
  const todayKey = getTodayDateKey();

  const phase = options?.phase ?? current.phase ?? 'focus';
  const timerMode = options?.timerMode ?? current.timerMode ?? 'pomodoro';
  const durationSeconds =
    options?.durationSeconds ??
    (current.status === 'paused'
      ? current.durationSeconds
      : current.durationSeconds || settings.pomodoroFocusMinutes * 60);
  const remainingSeconds =
    options?.durationSeconds ??
    (current.status === 'paused' && current.remainingSeconds > 0
      ? current.remainingSeconds
      : durationSeconds);

  const targetEndTime = Date.now() + remainingSeconds * 1000;

  const nextState: FocusState = {
    ...current,
    viewMode: 'focus',
    timerMode,
    phase,
    status: 'running',
    durationSeconds,
    remainingSeconds,
    targetEndTime,
    completedRoundsToday:
      current.lastRoundDateKey === todayKey ? current.completedRoundsToday : 0,
    lastRoundDateKey: todayKey,
    activeTaskLabel:
      options?.activeTaskLabel !== undefined
        ? options.activeTaskLabel
        : current.activeTaskLabel,
    activeTodoId:
      options?.activeTodoId !== undefined
        ? options.activeTodoId
        : current.activeTodoId,
  };

  await setStorageValue('focus', nextState);
  await scheduleFocusAlarm(targetEndTime);
  await syncBlockerDynamicRules();

  if (phase === 'focus' && settings.autoPlayMusicInFocus && onAutoAudioChange) {
    await onAutoAudioChange(true);
  }

  return nextState;
}

export async function pauseFocusSession(): Promise<FocusState> {
  const current = await getStorageValue('focus');
  if (current.status !== 'running') return current;

  const remaining = current.targetEndTime
    ? Math.max(0, Math.ceil((current.targetEndTime - Date.now()) / 1000))
    : current.remainingSeconds;

  const nextState: FocusState = {
    ...current,
    status: 'paused',
    remainingSeconds: remaining,
    targetEndTime: null,
  };

  await setStorageValue('focus', nextState);
  await scheduleFocusAlarm(null);
  await syncBlockerDynamicRules();
  return nextState;
}

export async function resetFocusSession(): Promise<FocusState> {
  const current = await getStorageValue('focus');
  const nextState: FocusState = {
    ...current,
    status: 'idle',
    remainingSeconds: current.durationSeconds,
    targetEndTime: null,
  };
  await setStorageValue('focus', nextState);
  await scheduleFocusAlarm(null);
  await syncBlockerDynamicRules();
  return nextState;
}

export async function setFocusPresetMode(
  timerMode: TimerPresetMode,
  durationSeconds: number
): Promise<FocusState> {
  const current = await getStorageValue('focus');
  const nextState: FocusState = {
    ...current,
    timerMode,
    phase: 'focus',
    status: 'idle',
    durationSeconds,
    remainingSeconds: durationSeconds,
    targetEndTime: null,
  };
  await setStorageValue('focus', nextState);
  await scheduleFocusAlarm(null);
  await syncBlockerDynamicRules();
  return nextState;
}

export async function completeOrSkipFocusPhase(
  wasCompletedNaturally: boolean,
  onPlayChime?: () => Promise<void>,
  onAutoAudioChange?: (shouldPlay: boolean) => Promise<void>
): Promise<FocusState> {
  const current = await getStorageValue('focus');
  const settings = await getStorageValue('settings');
  const todayKey = getTodayDateKey();

  if (wasCompletedNaturally && current.phase === 'focus') {
    const minutesFocused = Math.max(1, Math.round(current.durationSeconds / 60));
    await updateStorageValue('stats', (prevStats) =>
      recordCompletedFocusSession(prevStats, minutesFocused, todayKey)
    );
  }

  const { nextPhase, nextDurationSeconds, completedRoundsToday } =
    computeNextPhaseState(current, settings, todayKey);

  const nextState: FocusState = {
    ...current,
    phase: nextPhase,
    status: 'idle',
    durationSeconds: nextDurationSeconds,
    remainingSeconds: nextDurationSeconds,
    targetEndTime: null,
    completedRoundsToday,
    lastRoundDateKey: todayKey,
  };

  await setStorageValue('focus', nextState);
  await scheduleFocusAlarm(null);
  await syncBlockerDynamicRules();

  if (wasCompletedNaturally) {
    if (onPlayChime) {
      await onPlayChime();
    }

    if (nextPhase !== 'focus' && settings.pauseMusicOnBreak && onAutoAudioChange) {
      await onAutoAudioChange(false);
    }

    if (typeof chrome !== 'undefined' && chrome.notifications) {
      const title =
        current.phase === 'focus'
          ? 'Focus Session Complete!'
          : 'Break Complete — Ready to Stride?';
      const message =
        current.phase === 'focus'
          ? `Great focus block! Take a ${Math.round(
              nextDurationSeconds / 60
            )}-minute breather.`
          : 'Your break is up. Start your next focus block whenever you are ready.';
      try {
        chrome.notifications.create(`stride-notify-${Date.now()}`, {
          type: 'basic',
          iconUrl: 'icons/icon-128.png',
          title,
          message,
        });
      } catch {
        // Ignore notification errors
      }
    }
  }

  return nextState;
}
