import { CURATED_WALLPAPERS } from '../../shared/data/wallpapers';
import { getTodayDateKey } from '../../shared/storage/defaults';
import {
  deleteMediaBlob,
  getMediaBlob,
  putMediaBlob,
} from '../../shared/storage/idb-store';
import type {
  UserSettings,
  WallpaperItem,
  WallpaperState,
} from '../../shared/types';

export function getAllWallpapers(wallpaperState: WallpaperState): WallpaperItem[] {
  return [...wallpaperState.customWallpapers, ...CURATED_WALLPAPERS];
}

export function resolveWallpaperById(
  id: string,
  wallpaperState: WallpaperState
): WallpaperItem {
  const all = getAllWallpapers(wallpaperState);
  return all.find((w) => w.id === id) ?? CURATED_WALLPAPERS[0];
}

export function getCandidatePool(
  settings: UserSettings,
  wallpaperState: WallpaperState
): WallpaperItem[] {
  const all = getAllWallpapers(wallpaperState);
  const cat = settings.wallpaperCategory;

  if (cat === 'favorites') {
    const favs = all.filter((w) => wallpaperState.favoriteIds.includes(w.id));
    return favs.length > 0 ? favs : CURATED_WALLPAPERS;
  }

  if (cat === 'custom') {
    return wallpaperState.customWallpapers.length > 0
      ? wallpaperState.customWallpapers
      : CURATED_WALLPAPERS;
  }

  if (cat === 'all') {
    return all;
  }

  const filtered = all.filter((w) => w.category === cat);
  return filtered.length > 0 ? filtered : CURATED_WALLPAPERS;
}

export function shouldRotateWallpaper(
  settings: UserSettings,
  wallpaperState: WallpaperState,
  now: Date = new Date()
): boolean {
  if (settings.wallpaperRotation === 'locked') return false;
  if (settings.wallpaperRotation === 'newtab') return true;
  if (settings.wallpaperRotation === 'hourly') {
    return now.getTime() - wallpaperState.lastRotatedAt >= 60 * 60 * 1000;
  }
  // 'daily'
  return wallpaperState.lastRotatedDateKey !== getTodayDateKey(now);
}

export function pickNextWallpaper(
  settings: UserSettings,
  wallpaperState: WallpaperState
): WallpaperItem {
  const pool = getCandidatePool(settings, wallpaperState);
  if (pool.length <= 1) return pool[0] ?? CURATED_WALLPAPERS[0];

  const others = pool.filter((w) => w.id !== wallpaperState.currentWallpaperId);
  const candidates = others.length > 0 ? others : pool;
  const idx = Math.floor(Math.random() * candidates.length);
  return candidates[idx];
}

export async function loadOrCacheWallpaperUrl(
  item: WallpaperItem
): Promise<string> {
  const blobKey = `wallpaper-blob:${item.id}`;
  const cachedBlob = await getMediaBlob(blobKey);
  if (cachedBlob) {
    return URL.createObjectURL(cachedBlob);
  }

  if (item.isCustomUpload) {
    return item.imageUrl;
  }

  try {
    const response = await fetch(item.imageUrl, { mode: 'cors' });
    if (!response.ok) return item.imageUrl;
    const blob = await response.blob();
    await putMediaBlob(blobKey, blob);
    return URL.createObjectURL(blob);
  } catch {
    return item.imageUrl;
  }
}

export async function preloadWallpaperInBackground(
  item: WallpaperItem
): Promise<void> {
  const blobKey = `wallpaper-blob:${item.id}`;
  const existing = await getMediaBlob(blobKey);
  if (existing || item.isCustomUpload) return;

  try {
    const response = await fetch(item.imageUrl, { mode: 'cors' });
    if (response.ok) {
      const blob = await response.blob();
      await putMediaBlob(blobKey, blob);
    }
  } catch {
    // Ignore background preload errors when offline
  }
}

export async function saveUploadedWallpaper(file: File): Promise<WallpaperItem> {
  const id = `wp-custom-${Date.now()}`;
  const blobKey = `wallpaper-blob:${id}`;
  await putMediaBlob(blobKey, file);

  const cleanTitle =
    file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ') ||
    'Custom Wallpaper';

  return {
    id,
    title: cleanTitle,
    location: 'Personal Collection',
    photographer: 'Uploaded by You',
    sourceUrl: '#',
    imageUrl: '',
    thumbnailUrl: '',
    category: 'custom',
    accentColor: '#0f172a',
    isCustomUpload: true,
  };
}

export async function removeCustomWallpaperBlob(id: string): Promise<void> {
  await deleteMediaBlob(`wallpaper-blob:${id}`);
}

export async function searchExternalRoyaltyFreeWallpapers(
  query: string,
  settings: UserSettings
): Promise<WallpaperItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  // Prefer Unsplash API if user configured an Access Key
  if (settings.unsplashApiKey.trim()) {
    const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
      trimmed
    )}&orientation=landscape&per_page=12`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Client-ID ${settings.unsplashApiKey.trim()}`,
      },
    });
    if (!res.ok) {
      throw new Error(`Unsplash API returned ${res.status}`);
    }
    const json = (await res.json()) as {
      results: Array<{
        id: string;
        alt_description?: string;
        description?: string;
        color?: string;
        links: { html: string };
        urls: { full: string; regular: string; small: string };
        user: { name: string };
      }>;
    };
    return (json.results ?? []).map((photo) => ({
      id: `wp-unsplash-${photo.id}`,
      title:
        photo.description ||
        photo.alt_description ||
        `${trimmed} Landscape`,
      location: 'Unsplash Royalty-Free',
      photographer: photo.user?.name || 'Unsplash Photographer',
      sourceUrl: photo.links?.html || 'https://unsplash.com',
      imageUrl: photo.urls.regular,
      thumbnailUrl: photo.urls.small,
      category: 'custom',
      accentColor: photo.color || '#0f172a',
    }));
  }

  // Fallback to Pexels API if configured
  if (settings.pexelsApiKey.trim()) {
    const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(
      trimmed
    )}&orientation=landscape&per_page=12`;
    const res = await fetch(url, {
      headers: {
        Authorization: settings.pexelsApiKey.trim(),
      },
    });
    if (!res.ok) {
      throw new Error(`Pexels API returned ${res.status}`);
    }
    const json = (await res.json()) as {
      photos: Array<{
        id: number;
        alt?: string;
        avg_color?: string;
        url: string;
        photographer: string;
        src: { large2x: string; medium: string };
      }>;
    };
    return (json.photos ?? []).map((photo) => ({
      id: `wp-pexels-${photo.id}`,
      title: photo.alt || `${trimmed} Photography`,
      location: 'Pexels Royalty-Free',
      photographer: photo.photographer || 'Pexels Photographer',
      sourceUrl: photo.url || 'https://pexels.com',
      imageUrl: photo.src.large2x,
      thumbnailUrl: photo.src.medium,
      category: 'custom',
      accentColor: photo.avg_color || '#0f172a',
    }));
  }

  return [];
}
