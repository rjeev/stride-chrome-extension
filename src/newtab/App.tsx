import React, { useEffect, useRef, useState } from 'react';
import { Compass, Target } from 'lucide-react';
import { useChromeStorage } from '../shared/hooks/useChromeStorage';
import { sendExtensionMessage } from '../shared/messaging/messages';
import { getTodayDateKey } from '../shared/storage/defaults';
import type { TodoItem } from '../shared/types';
import { CalendarWidget } from './components/CalendarWidget';
import { CenterStage } from './components/CenterStage';
import { FocusTimerView } from './components/FocusTimerView';
import { MusicMixerWidget } from './components/MusicMixerWidget';
import { NotesWidget } from './components/NotesWidget';
import { OnboardingModal } from './components/OnboardingModal';
import { QuickLinksWidget } from './components/QuickLinksWidget';
import { QuoteMantraBar } from './components/QuoteMantraBar';
import { SettingsModal } from './components/SettingsModal';
import { StatsStreakWidget } from './components/StatsStreakWidget';
import { TodoWidget } from './components/TodoWidget';
import {
  WallpaperAttributionBar,
  WallpaperBackdrop,
  WallpaperGalleryModal,
} from './components/WallpaperLayer';
import { WeatherWidget } from './components/WeatherWidget';
import {
  pickNextWallpaper,
  shouldRotateWallpaper,
} from './services/wallpaper-service';

export const App: React.FC = () => {
  const [settings, updateSettings, settingsLoaded] =
    useChromeStorage('settings');
  const [mainFocus, updateMainFocus] = useChromeStorage('mainFocus');
  const [focusState, updateFocus] = useChromeStorage('focus');
  const [audioState, updateAudio] = useChromeStorage('audio');
  const [wallpaperState, updateWallpaper, wallpaperLoaded] =
    useChromeStorage('wallpaper');
  const [weatherState, updateWeather] = useChromeStorage('weather');
  const [calendarState, updateCalendar] = useChromeStorage('calendar');
  const [todoState, updateTodos] = useChromeStorage('todos');
  const [quoteState, updateQuotes] = useChromeStorage('quotes');
  const [quickLinks, updateQuickLinks] = useChromeStorage('quickLinks');
  const [notesState, updateNotes] = useChromeStorage('notes');
  const [statsState, updateStats] = useChromeStorage('stats');

  const [showWallpaperGallery, setShowWallpaperGallery] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const checkedRotationRef = useRef(false);

  // Automatic daily / hourly / per-tab wallpaper rotation check once storage loads
  useEffect(() => {
    if (!settingsLoaded || !wallpaperLoaded || checkedRotationRef.current) {
      return;
    }
    checkedRotationRef.current = true;
    if (shouldRotateWallpaper(settings, wallpaperState)) {
      const next = pickNextWallpaper(settings, wallpaperState);
      updateWallpaper((prev) => ({
        ...prev,
        currentWallpaperId: next.id,
        lastRotatedAt: Date.now(),
        lastRotatedDateKey: getTodayDateKey(),
      }));
    }
  }, [settingsLoaded, wallpaperLoaded]);

  const handleStartFocusWithLabel = async (
    taskLabel: string,
    todoId?: string
  ) => {
    const res = await sendExtensionMessage({
      type: 'FOCUS_START',
      payload: {
        activeTaskLabel: taskLabel,
        activeTodoId: todoId,
        phase: 'focus',
      },
    });
    if (!res) {
      const targetEndTime = Date.now() + focusState.remainingSeconds * 1000;
      await updateFocus((prev) => ({
        ...prev,
        viewMode: 'focus',
        phase: 'focus',
        status: 'running',
        targetEndTime,
        activeTaskLabel: taskLabel,
        activeTodoId: todoId,
      }));
    }
  };

  const handleStartFocusOnTodo = (item: TodoItem) => {
    handleStartFocusWithLabel(item.text, item.id);
  };

  const isZenActive =
    focusState.viewMode === 'focus' &&
    focusState.status === 'running' &&
    settings.zenModeInFocus;

  const peripheralClass = `transition-opacity duration-500 ${
    isZenActive ? 'opacity-15 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
  }`;

  return (
    <div className="relative w-screen h-screen overflow-hidden flex flex-col justify-between text-white">
      {/* Background Layer */}
      <WallpaperBackdrop
        wallpaperState={wallpaperState}
        settings={settings}
      />

      {/* Top Navigation & Corner Widgets */}
      <header className="relative z-20 flex items-center justify-between px-5 sm:px-7 pt-5 gap-3">
        {/* Top-Left: Quick Links + Scratchpad Notes + Focus Sound Studio */}
        <div className={`flex items-center gap-2 flex-wrap ${peripheralClass}`}>
          <QuickLinksWidget
            links={quickLinks}
            showPinnedBar={settings.showQuickLinksBar}
            onUpdateLinks={updateQuickLinks}
          />
          <NotesWidget notesState={notesState} onUpdateNotes={updateNotes} />
          <MusicMixerWidget
            audioState={audioState}
            onUpdateAudio={updateAudio}
          />
        </div>

        {/* Top-Center: Dashboard vs Focus Mode Switcher */}
        <div className="flex items-center p-1 rounded-full glass-pill shrink-0">
          <button
            onClick={() =>
              updateFocus((prev) => ({ ...prev, viewMode: 'dashboard' }))
            }
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
              focusState.viewMode === 'dashboard'
                ? 'bg-white text-slate-950 font-semibold shadow'
                : 'text-white/80 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Stride</span>
          </button>

          <button
            onClick={() =>
              updateFocus((prev) => ({ ...prev, viewMode: 'focus' }))
            }
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
              focusState.viewMode === 'focus'
                ? 'bg-teal-400 text-slate-950 font-semibold shadow'
                : 'text-white/80 hover:text-white'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Focus Mode</span>
            {focusState.status === 'running' && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-slate-950 animate-pulse" />
            )}
          </button>
        </div>

        {/* Top-Right: Calendar + Focus Streak + Live Weather & Temperature */}
        <div className={`flex items-center gap-2.5 ${peripheralClass}`}>
          {settings.showCalendar && (
            <CalendarWidget
              calendarState={calendarState}
              settings={settings}
              onUpdateCalendar={updateCalendar}
            />
          )}
          {settings.showFocusStreak && (
            <StatsStreakWidget stats={statsState} settings={settings} />
          )}
          {settings.showWeather && (
            <WeatherWidget
              weatherState={weatherState}
              settings={settings}
              onUpdateWeather={updateWeather}
              onUpdateSettings={updateSettings}
            />
          )}
        </div>
      </header>

      {/* Center Stage: Live Clock & Daily Main Focus OR Pomodoro Focus Mode */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4">
        {focusState.viewMode === 'focus' ? (
          <FocusTimerView
            focusState={focusState}
            settings={settings}
            onUpdateFocus={updateFocus}
            onUpdateSettings={updateSettings}
          />
        ) : (
          <CenterStage
            settings={settings}
            mainFocus={mainFocus}
            onUpdateSettings={updateSettings}
            onUpdateMainFocus={updateMainFocus}
            onStartFocusOnMainGoal={(goalText) =>
              handleStartFocusWithLabel(goalText)
            }
          />
        )}
      </main>

      {/* Bottom Bar: Wallpaper Credit/Settings + Daily Quote/Mantra + Multi-List Todo */}
      <footer
        className={`relative z-20 grid grid-cols-1 sm:grid-cols-3 items-end gap-3 px-5 sm:px-7 pb-5 ${peripheralClass}`}
      >
        <div className="flex justify-start">
          <WallpaperAttributionBar
            wallpaperState={wallpaperState}
            settings={settings}
            onUpdateWallpaper={updateWallpaper}
            onUpdateSettings={updateSettings}
            onOpenGallery={() => setShowWallpaperGallery(true)}
            onOpenSettings={() => setShowSettingsModal(true)}
          />
        </div>

        <div className="hidden sm:flex justify-center">
          {settings.showQuotes && (
            <QuoteMantraBar
              quoteState={quoteState}
              onUpdateQuotes={updateQuotes}
            />
          )}
        </div>

        <div className="flex justify-end">
          <TodoWidget
            todoState={todoState}
            onUpdateTodos={updateTodos}
            onUpdateMainFocus={updateMainFocus}
            onUpdateStats={updateStats}
            onStartFocusOnTodo={handleStartFocusOnTodo}
          />
        </div>
      </footer>

      {/* Modals */}
      {settingsLoaded && !settings.onboarded && (
        <OnboardingModal
          settings={settings}
          onComplete={async (patch) => {
            await updateSettings((prev) => ({ ...prev, ...patch }));
          }}
        />
      )}

      {showWallpaperGallery && (
        <WallpaperGalleryModal
          wallpaperState={wallpaperState}
          settings={settings}
          onUpdateWallpaper={updateWallpaper}
          onUpdateSettings={updateSettings}
          onClose={() => setShowWallpaperGallery(false)}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          settings={settings}
          focusState={focusState}
          onUpdateSettings={updateSettings}
          onUpdateFocus={updateFocus}
          onClose={() => setShowSettingsModal(false)}
        />
      )}
    </div>
  );
};
