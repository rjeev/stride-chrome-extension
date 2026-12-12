import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Compass, Shield, Unlock } from 'lucide-react';
import { WallpaperBackdrop } from '../newtab/components/WallpaperLayer';
import { CURATED_QUOTES } from '../shared/data/quotes';
import { useChromeStorage } from '../shared/hooks/useChromeStorage';
import { useFocusTimer } from '../shared/hooks/useFocusTimer';
import { sendExtensionMessage } from '../shared/messaging/messages';

export const BlockedApp: React.FC = () => {
  const [settings] = useChromeStorage('settings');
  const [wallpaperState] = useChromeStorage('wallpaper');
  const [focusState] = useChromeStorage('focus');
  const [mainFocus] = useChromeStorage('mainFocus');
  const { formatted } = useFocusTimer(focusState);

  const params = new URLSearchParams(window.location.search);
  const blockedDomain = params.get('domain') || 'this distracting site';

  const [holdProgress, setHoldProgress] = useState(0);
  const holdIntervalRef = useRef<number | null>(null);
  const quote = useRef(
    CURATED_QUOTES[Math.floor(Math.random() * CURATED_QUOTES.length)]
  ).current;

  const startHold = () => {
    const startedAt = Date.now();
    const holdDurationMs = 3000;
    holdIntervalRef.current = window.setInterval(async () => {
      const elapsed = Date.now() - startedAt;
      const pct = Math.min(100, (elapsed / holdDurationMs) * 100);
      setHoldProgress(pct);
      if (pct >= 100) {
        if (holdIntervalRef.current) {
          window.clearInterval(holdIntervalRef.current);
          holdIntervalRef.current = null;
        }
        await sendExtensionMessage({
          type: 'BLOCKER_TEMP_ALLOW',
          payload: { domain: blockedDomain, minutes: 5 },
        });
        if (blockedDomain.includes('.')) {
          window.location.href = `https://${blockedDomain}`;
        }
      }
    }, 40);
  };

  const cancelHold = () => {
    if (holdIntervalRef.current) {
      window.clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    setHoldProgress(0);
  };

  useEffect(() => {
    return () => {
      if (holdIntervalRef.current) {
        window.clearInterval(holdIntervalRef.current);
      }
    };
  }, []);

  const currentPriority =
    focusState.activeTaskLabel ||
    mainFocus.text ||
    'Your Deep Focus Session';

  return (
    <div className="relative w-screen h-screen flex items-center justify-center overflow-hidden text-white">
      <WallpaperBackdrop
        wallpaperState={wallpaperState}
        settings={{ ...settings, wallpaperDim: Math.max(48, settings.wallpaperDim) }}
      />

      <div className="relative z-10 max-w-lg w-full mx-4 glass-panel rounded-3xl p-8 text-center space-y-6 animate-fade-in">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-400/15 border border-teal-400/30 text-teal-200 text-xs font-semibold">
          <Shield className="w-3.5 h-3.5" />
          Stride Focus Shield Active
        </div>

        <div className="space-y-1.5">
          <h1 className="text-3xl font-bold tracking-tight">
            Take a breath before opening{' '}
            <span className="text-teal-300">{blockedDomain}</span>
          </h1>
          <p className="text-sm text-white/70">
            You committed to staying in flow. Your timer still has:
          </p>
        </div>

        <div className="py-3">
          <div className="text-6xl font-semibold tracking-tight text-white text-shadow-hero timer-numerals">
            {formatted}
          </div>
          <div className="mt-3 inline-block px-4 py-2 rounded-xl bg-white/10 border border-white/15 text-sm">
            <span className="text-white/60">Current priority: </span>
            <span className="font-semibold text-teal-200">{currentPriority}</span>
          </div>
        </div>

        <blockquote className="text-xs italic text-white/70 px-4">
          “{quote.text}” — {quote.author}
        </blockquote>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <a
            href="newtab.html"
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-300 hover:to-emerald-300 text-slate-950 font-bold text-sm shadow-lg transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Stride
          </a>

          {blockedDomain.includes('.') && (
            <button
              onMouseDown={startHold}
              onMouseUp={cancelHold}
              onMouseLeave={cancelHold}
              onTouchStart={startHold}
              onTouchEnd={cancelHold}
              className="relative overflow-hidden w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white/80 select-none transition"
            >
              <div
                className="absolute inset-y-0 left-0 bg-amber-400/30 transition-all duration-75"
                style={{ width: `${holdProgress}%` }}
              />
              <Unlock className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">
                Hold 3s for 5-min emergency pass
              </span>
            </button>
          )}
        </div>

        <div className="pt-1 flex items-center justify-center gap-1.5 text-[11px] text-white/45">
          <Compass className="w-3 h-3" />
          <span>Stride Focus Sanctuary</span>
        </div>
      </div>
    </div>
  );
};
