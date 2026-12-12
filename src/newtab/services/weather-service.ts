import {
  cityFromTimeZone,
  getSystemTimeZone,
} from '../../shared/data/timezones';
import type {
  DailyForecastItem,
  HourlyForecastItem,
  WeatherData,
  WeatherLocation,
} from '../../shared/types';

export const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

export type WeatherIconKind =
  | 'sun'
  | 'moon'
  | 'cloud-sun'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'storm';

export function describeWeatherCode(
  code: number,
  isDay: boolean = true
): { label: string; icon: WeatherIconKind } {
  if (code === 0) {
    return { label: 'Clear Sky', icon: isDay ? 'sun' : 'moon' };
  }
  if (code === 1 || code === 2) {
    return {
      label: code === 1 ? 'Mostly Clear' : 'Partly Cloudy',
      icon: isDay ? 'cloud-sun' : 'cloud',
    };
  }
  if (code === 3) {
    return { label: 'Overcast', icon: 'cloud' };
  }
  if (code === 45 || code === 48) {
    return { label: 'Misty Fog', icon: 'fog' };
  }
  if (code >= 51 && code <= 57) {
    return { label: 'Light Drizzle', icon: 'drizzle' };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: code >= 65 || code === 82 ? 'Heavy Rain' : 'Rain', icon: 'rain' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: 'Snowfall', icon: 'snow' };
  }
  if (code >= 95) {
    return { label: 'Thunderstorm', icon: 'storm' };
  }
  return { label: 'Fair', icon: isDay ? 'cloud-sun' : 'cloud' };
}

export function celsiusToFahrenheit(c: number): number {
  return (c * 9) / 5 + 32;
}

export function formatTemperature(
  tempC: number,
  unit: 'celsius' | 'fahrenheit',
  includeUnitSymbol: boolean = true
): string {
  const val = unit === 'fahrenheit' ? celsiusToFahrenheit(tempC) : tempC;
  const rounded = Math.round(val);
  if (!includeUnitSymbol) return `${rounded}°`;
  return unit === 'fahrenheit' ? `${rounded}°F` : `${rounded}°C`;
}

export function formatWindSpeed(
  kmh: number,
  unit: 'kmh' | 'mph'
): string {
  if (unit === 'mph') {
    return `${Math.round(kmh * 0.621371)} mph`;
  }
  return `${Math.round(kmh)} km/h`;
}

export interface OpenMeteoForecastResponse {
  current: {
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    is_day: number;
    weather_code: number;
    wind_speed_10m: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    uv_index_max?: number[];
    precipitation_probability_max?: number[];
  };
}

export function parseOpenMeteoResponse(
  location: WeatherLocation,
  raw: OpenMeteoForecastResponse,
  nowMs: number = Date.now()
): WeatherData {
  const hourly: HourlyForecastItem[] = [];
  const times = raw.hourly?.time ?? [];
  for (let i = 0; i < times.length && hourly.length < 12; i++) {
    const tMs = new Date(times[i]).getTime();
    if (tMs >= nowMs - 45 * 60 * 1000) {
      hourly.push({
        time: times[i],
        temperatureC: raw.hourly.temperature_2m[i] ?? raw.current.temperature_2m,
        weatherCode: raw.hourly.weather_code[i] ?? raw.current.weather_code,
      });
    }
  }

  const daily: DailyForecastItem[] = (raw.daily?.time ?? [])
    .slice(0, 5)
    .map((dateStr, idx) => ({
      date: dateStr,
      minTempC: raw.daily.temperature_2m_min[idx] ?? 0,
      maxTempC: raw.daily.temperature_2m_max[idx] ?? 0,
      weatherCode: raw.daily.weather_code[idx] ?? 0,
      precipitationProb: raw.daily.precipitation_probability_max?.[idx] ?? 0,
    }));

  return {
    location,
    fetchedAt: nowMs,
    currentTempC: raw.current.temperature_2m,
    feelsLikeC: raw.current.apparent_temperature,
    highTempC: daily[0]?.maxTempC ?? raw.current.temperature_2m,
    lowTempC: daily[0]?.minTempC ?? raw.current.temperature_2m,
    humidity: raw.current.relative_humidity_2m,
    windSpeedKmh: raw.current.wind_speed_10m,
    uvIndex: raw.daily?.uv_index_max?.[0] ?? 0,
    weatherCode: raw.current.weather_code,
    isDay: raw.current.is_day === 1,
    hourly,
    daily,
  };
}

export async function fetchWeatherForLocation(
  location: WeatherLocation
): Promise<WeatherData> {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m',
    hourly: 'temperature_2m,weather_code',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '6',
  });

  const res = await fetch(
    `https://api.open-meteo.com/v1/forecast?${params.toString()}`
  );
  if (!res.ok) {
    throw new Error(`Weather API responded with status ${res.status}`);
  }
  const json = (await res.json()) as OpenMeteoForecastResponse;
  return parseOpenMeteoResponse(location, json);
}

export async function searchCitiesByName(
  query: string
): Promise<WeatherLocation[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const params = new URLSearchParams({
    name: trimmed,
    count: '6',
    language: 'en',
    format: 'json',
  });

  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`
  );
  if (!res.ok) {
    throw new Error('Failed to search cities');
  }

  const json = (await res.json()) as {
    results?: Array<{
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
  };

  return (json.results ?? []).map((item) => ({
    name: item.name,
    admin1: item.admin1,
    country: item.country,
    latitude: item.latitude,
    longitude: item.longitude,
  }));
}

export async function detectRegionLocation(): Promise<WeatherLocation> {
  const systemTz = getSystemTimeZone();

  // 1. Fast keyless IP geolocation (no browser permission prompt required)
  try {
    const res = await fetch('https://get.geojs.io/v1/ip/geo.json');
    if (res.ok) {
      const geo = (await res.json()) as {
        city?: string;
        region?: string;
        country?: string;
        latitude?: string;
        longitude?: string;
        timezone?: string;
      };
      const lat = Number(geo.latitude);
      const lon = Number(geo.longitude);
      if (Number.isFinite(lat) && Number.isFinite(lon) && (lat !== 0 || lon !== 0)) {
        return {
          name: geo.city || cityFromTimeZone(geo.timezone || systemTz),
          admin1: geo.region || undefined,
          country: geo.country || undefined,
          latitude: lat,
          longitude: lon,
          timeZone: geo.timezone || systemTz,
          isAutoDetected: true,
          isUserSelected: false,
        };
      }
    }
  } catch {
    // Fall through to timezone-based city geocoding
  }

  // 2. Fallback: infer city from the OS/browser IANA timezone via Open-Meteo Geocoding
  const tzCity = cityFromTimeZone(systemTz);
  if (tzCity && tzCity.toUpperCase() !== 'UTC') {
    const matches = await searchCitiesByName(tzCity);
    if (matches.length > 0) {
      return {
        ...matches[0],
        timeZone: systemTz,
        isAutoDetected: true,
        isUserSelected: false,
      };
    }
  }

  throw new Error('Could not automatically detect your region. Please search for your city.');
}

export function shouldAutoDetectWeatherLocation(location: WeatherLocation): boolean {
  if (location.isUserSelected) return false;
  if (location.isAutoDetected && (location.latitude !== 0 || location.longitude !== 0)) {
    return false;
  }
  // Migrate users who still have the old hardcoded San Francisco default
  const isLegacyDefault =
    location.name === 'San Francisco' &&
    !location.isAutoDetected &&
    !location.isUserSelected;
  const isUnresolved = location.latitude === 0 && location.longitude === 0;
  return isUnresolved || isLegacyDefault;
}

export async function detectBrowserLocation(): Promise<WeatherLocation> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Geolocation is not supported in this browser');
  }

  const coords = await new Promise<GeolocationCoordinates>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos.coords),
      (err) => reject(new Error(err.message || 'Location permission denied')),
      { enableHighAccuracy: false, timeout: 8000 }
    );
  });

  let cityName = 'Current Location';
  let admin1: string | undefined;
  let country: string | undefined;

  try {
    const rev = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${coords.latitude}&longitude=${coords.longitude}&localityLanguage=en`
    );
    if (rev.ok) {
      const info = (await rev.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        countryName?: string;
      };
      cityName = info.city || info.locality || 'Current Location';
      admin1 = info.principalSubdivision;
      country = info.countryName;
    }
  } catch {
    // Keep fallback 'Current Location'
  }

  return {
    name: cityName,
    admin1,
    country,
    latitude: coords.latitude,
    longitude: coords.longitude,
    timeZone: getSystemTimeZone(),
    isAutoDetected: true,
    isUserSelected: true,
  };
}
