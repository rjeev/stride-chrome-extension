import { useEffect, useState } from 'react';
import type { FocusState } from '../types';

export function computeLiveRemainingSeconds(
  focus: FocusState,
  nowMs: number = Date.now()
): number {
  if (focus.status === 'running' && focus.targetEndTime) {
    return Math.max(0, Math.ceil((focus.targetEndTime - nowMs) / 1000));
  }
  return Math.max(0, focus.remainingSeconds);
}

export function formatSecondsMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function useFocusTimer(focus: FocusState): {
  remainingSeconds: number;
  formatted: string;
  progress: number;
} {
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    computeLiveRemainingSeconds(focus)
  );

  useEffect(() => {
    setRemainingSeconds(computeLiveRemainingSeconds(focus));

    if (focus.status !== 'running' || !focus.targetEndTime) {
      return;
    }

    const interval = window.setInterval(() => {
      setRemainingSeconds(computeLiveRemainingSeconds(focus));
    }, 250);

    return () => window.clearInterval(interval);
  }, [focus]);

  const total = Math.max(1, focus.durationSeconds);
  const progress = Math.min(1, Math.max(0, 1 - remainingSeconds / total));

  return {
    remainingSeconds,
    formatted: formatSecondsMMSS(remainingSeconds),
    progress,
  };
}
