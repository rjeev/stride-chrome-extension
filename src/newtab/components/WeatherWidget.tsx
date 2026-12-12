import React, { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  LocateFixed,
  MapPin,
  Moon,
  RefreshCw,
  Search,
  Sun,
  Wind,
  X,
} from 'lucide-react';
import type {
  UserSettings,
  WeatherLocation,
  WeatherState,
} from '../../shared/types';
import {
  describeWeatherCode,
  detectBrowserLocation,
  detectRegionLocation,
  fetchWeatherForLocation,
  formatTemperature,
  formatWindSpeed,
  searchCitiesByName,
  shouldAutoDetectWeatherLocation,
  WEATHER_CACHE_TTL_MS,
  type WeatherIconKind,
} from '../services/weather-service';

function renderWeatherIcon(kind: WeatherIconKind, className: string) {
  switch (kind) {
    case 'sun':
      return <Sun className={`${className} text-amber-300`} />;
    case 'moon':
      return <Moon className={`${className} text-indigo-200`} />;
    case 'cloud-sun':
      return <CloudSun className={`${className} text-amber-200`} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-300`} />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-sky-300`} />;
    case 'rain':
      return <CloudRain className={`${className} text-sky-400`} />;
    case 'snow':
      return <CloudSnow className={`${className} text-cyan-100`} />;
    case 'storm':
      return <CloudLightning className={`${className} text-amber-400`} />;
    default:
      return <Cloud className={`${className} text-slate-200`} />;
  }
}

function formatDayShort(dateStr: string, index: number): string {
  if (index === 0) return 'Today';
  const d = new Date(`${dateStr}T12:00:00`);
  return d.toLocaleDateString(undefined, { weekday: 'short' });
}

function formatHourShort(isoTime: string, clockFormat: '12h' | '24h'): string {
  const d = new Date(isoTime);
  return d.toLocaleTimeString(undefined, {
    hour: clockFormat === '24h' ? '2-digit' : 'numeric',
    minute: clockFormat === '24h' ? '2-digit' : undefined,
    hour12: clockFormat === '12h',
  });
}

interface WeatherWidgetProps {
  weatherState: WeatherState;
  settings: UserSettings;
  onUpdateWeather: (
    updater: (prev: WeatherState) => WeatherState
  ) => Promise<void>;
  onUpdateSettings: (
    updater: (prev: UserSettings) => UserSettings
  ) => Promise<void>;
}

export const WeatherWidget: React.FC<WeatherWidgetProps> = ({
  weatherState,
  settings,
  onUpdateWeather,
  onUpdateSettings,
}) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchingCity, setSearchingCity] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<WeatherLocation[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const refreshWeather = async (targetLocation?: WeatherLocation) => {
    const loc = targetLocation ?? weatherState.location;
    setLoading(true);
    setError('');
    try {
      const fresh = await fetchWeatherForLocation(loc);
      await onUpdateWeather(() => ({
        location: loc,
        data: fresh,
      }));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to fetch live weather'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const syncLocationAndWeather = async () => {
      if (shouldAutoDetectWeatherLocation(weatherState.location)) {
        setLoading(true);
        setError('');
        try {
          const detected = await detectRegionLocation();
          if (cancelled) return;
          const fresh = await fetchWeatherForLocation(detected);
          if (cancelled) return;
          await onUpdateWeather(() => ({
            location: detected,
            data: fresh,
          }));
        } catch (err) {
          if (!cancelled) {
            setError(
              err instanceof Error
                ? err.message
                : 'Unable to auto-detect your region'
            );
          }
        } finally {
          if (!cancelled) setLoading(false);
        }
        return;
      }

      const cached = weatherState.data;
      const isStale =
        !cached ||
        Date.now() - cached.fetchedAt > WEATHER_CACHE_TTL_MS ||
        cached.location.latitude !== weatherState.location.latitude ||
        cached.location.longitude !== weatherState.location.longitude;

      if (isStale && (weatherState.location.latitude !== 0 || weatherState.location.longitude !== 0)) {
        await refreshWeather(weatherState.location);
      }
    };

    syncLocationAndWeather();
    return () => {
      cancelled = true;
    };
  }, [
    weatherState.location.latitude,
    weatherState.location.longitude,
    weatherState.location.name,
    weatherState.location.isAutoDetected,
    weatherState.location.isUserSelected,
  ]);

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

  useEffect(() => {
    if (!searchingCity || cityQuery.trim().length < 2) {
      setCityResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const matches = await searchCitiesByName(cityQuery);
        setCityResults(matches);
      } catch {
        setCityResults([]);
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [cityQuery, searchingCity]);

  const handleAutoLocate = async () => {
    setLoading(true);
    setError('');
    try {
      const loc = await detectBrowserLocation();
      setSearchingCity(false);
      await refreshWeather(loc);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Location detection denied'
      );
      setLoading(false);
    }
  };

  const data = weatherState.data;
  const condition = describeWeatherCode(
    data?.weatherCode ?? 0,
    data?.isDay ?? true
  );

  return (
    <div ref={containerRef} className="relative">
      {/* Top-Right Compact Pill */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl glass-pill hover:bg-white/15 transition text-left text-white"
        title="View 5-day weather forecast & temperature details"
      >
        {renderWeatherIcon(condition.icon, 'w-6 h-6 shrink-0')}
        <div className="leading-tight">
          <div className="text-base font-semibold tracking-tight">
            {data
              ? formatTemperature(data.currentTempC, settings.temperatureUnit)
              : '--°'}
          </div>
          <div className="text-[11px] text-white/75 max-w-[120px] truncate">
            {weatherState.location.name}
          </div>
        </div>
      </button>

      {/* Expanded Forecast Card */}
      {open && (
        <div className="absolute right-0 mt-2.5 w-80 sm:w-96 glass-panel rounded-2xl p-5 text-white z-40 space-y-4 animate-fade-in">
          {/* Location & Unit Header */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <button
                onClick={() => setSearchingCity((v) => !v)}
                className="flex items-center gap-1.5 text-sm font-semibold hover:text-teal-300 transition"
              >
                <MapPin className="w-4 h-4 text-teal-400" />
                <span>{weatherState.location.name}</span>
                {weatherState.location.country && (
                  <span className="text-xs font-normal text-white/55">
                    , {weatherState.location.country}
                  </span>
                )}
              </button>
              <p className="text-xs text-white/65 mt-0.5">{condition.label}</p>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    temperatureUnit:
                      prev.temperatureUnit === 'celsius'
                        ? 'fahrenheit'
                        : 'celsius',
                    windSpeedUnit:
                      prev.temperatureUnit === 'celsius' ? 'mph' : 'kmh',
                  }))
                }
                title="Switch °C / °F"
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
              >
                {settings.temperatureUnit === 'celsius' ? '°C' : '°F'}
              </button>

              <button
                onClick={handleAutoLocate}
                title="Detect current GPS location"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-teal-300 transition"
              >
                <LocateFixed className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => refreshWeather()}
                title="Refresh live weather"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>

          {/* City Search Input */}
          {searchingCity && (
            <div className="space-y-1.5 bg-white/5 p-2.5 rounded-xl border border-white/10">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-white/45 absolute left-2.5" />
                <input
                  type="text"
                  autoFocus
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  placeholder="Search any city worldwide..."
                  className="w-full bg-slate-900/80 border border-white/15 rounded-lg pl-8 pr-7 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-teal-400"
                />
                <button
                  onClick={() => {
                    setSearchingCity(false);
                    setCityQuery('');
                  }}
                  className="absolute right-2 text-white/50 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {cityResults.length > 0 && (
                <div className="max-h-36 overflow-y-auto divide-y divide-white/5">
                  {cityResults.map((loc, i) => (
                    <button
                      key={`${loc.latitude}-${loc.longitude}-${i}`}
                      onClick={async () => {
                        setSearchingCity(false);
                        setCityQuery('');
                        setCityResults([]);
                        await refreshWeather({
                          ...loc,
                          isUserSelected: true,
                          isAutoDetected: false,
                        });
                      }}
                      className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-white/10 rounded-lg transition flex items-center justify-between"
                    >
                      <span className="font-medium">{loc.name}</span>
                      <span className="text-[11px] text-white/55 truncate ml-2">
                        {[loc.admin1, loc.country].filter(Boolean).join(', ')}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/20 border border-rose-400/30 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Hero Current Temp & Metrics */}
          {data ? (
            <>
              <div className="flex items-center justify-between py-1">
                <div className="flex items-center gap-3">
                  {renderWeatherIcon(condition.icon, 'w-11 h-11')}
                  <div>
                    <div className="text-4xl font-bold tracking-tight">
                      {formatTemperature(
                        data.currentTempC,
                        settings.temperatureUnit
                      )}
                    </div>
                    <div className="text-xs text-white/65">
                      Feels like{' '}
                      {formatTemperature(
                        data.feelsLikeC,
                        settings.temperatureUnit
                      )}{' '}
                      · H:{' '}
                      {formatTemperature(
                        data.highTempC,
                        settings.temperatureUnit,
                        false
                      )}{' '}
                      L:{' '}
                      {formatTemperature(
                        data.lowTempC,
                        settings.temperatureUnit,
                        false
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right space-y-1 text-xs text-white/75">
                  <div className="flex items-center justify-end gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-sky-300" />
                    <span>{data.humidity}%</span>
                  </div>
                  <div className="flex items-center justify-end gap-1.5">
                    <Wind className="w-3.5 h-3.5 text-teal-300" />
                    <span>
                      {formatWindSpeed(
                        data.windSpeedKmh,
                        settings.windSpeedUnit
                      )}
                    </span>
                  </div>
                  <div className="text-[11px] text-white/55">
                    UV Index {Math.round(data.uvIndex)}
                  </div>
                </div>
              </div>

              {/* Next 12 Hours Strip */}
              {data.hourly.length > 0 && (
                <div className="pt-2 border-t border-white/10">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/50 mb-2">
                    Next 12 Hours
                  </div>
                  <div className="flex items-center gap-3 overflow-x-auto pb-1.5">
                    {data.hourly.map((h) => {
                      const hCond = describeWeatherCode(
                        h.weatherCode,
                        data.isDay
                      );
                      return (
                        <div
                          key={h.time}
                          className="flex flex-col items-center gap-1 shrink-0 min-w-[42px]"
                        >
                          <span className="text-[10px] text-white/60">
                            {formatHourShort(h.time, settings.clockFormat)}
                          </span>
                          {renderWeatherIcon(hCond.icon, 'w-4 h-4')}
                          <span className="text-xs font-medium">
                            {formatTemperature(
                              h.temperatureC,
                              settings.temperatureUnit,
                              false
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 5-Day Forecast */}
              {data.daily.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/50 mb-1">
                    5-Day Forecast
                  </div>
                  {data.daily.map((day, idx) => {
                    const dCond = describeWeatherCode(day.weatherCode, true);
                    return (
                      <div
                        key={day.date}
                        className="flex items-center justify-between text-xs py-1"
                      >
                        <span className="w-14 font-medium text-white/85">
                          {formatDayShort(day.date, idx)}
                        </span>
                        <div className="flex items-center gap-2 flex-1">
                          {renderWeatherIcon(dCond.icon, 'w-4 h-4')}
                          <span className="text-white/65 truncate text-[11px]">
                            {dCond.label}
                          </span>
                          {day.precipitationProb >= 20 && (
                            <span className="text-[10px] text-sky-300 font-medium">
                              {day.precipitationProb}%
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 font-medium">
                          <span className="text-white/50">
                            {formatTemperature(
                              day.minTempC,
                              settings.temperatureUnit,
                              false
                            )}
                          </span>
                          <span className="text-white">
                            {formatTemperature(
                              day.maxTempC,
                              settings.temperatureUnit,
                              false
                            )}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="py-6 text-center text-xs text-white/60">
              {loading ? 'Loading live weather...' : 'Click refresh to load weather.'}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
