import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Heart,
  Image as ImageIcon,
  Lock,
  RefreshCw,
  Search,
  Sliders,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CURATED_WALLPAPERS,
  WALLPAPER_CATEGORIES,
} from '../../shared/data/wallpapers';
import { getTodayDateKey } from '../../shared/storage/defaults';
import { getMediaBlob } from '../../shared/storage/idb-store';
import type {
  UserSettings,
  WallpaperItem,
  WallpaperState,
} from '../../shared/types';
import {
  loadOrCacheWallpaperUrl,
  pickNextWallpaper,
  preloadWallpaperInBackground,
  removeCustomWallpaperBlob,
  resolveWallpaperById,
  saveUploadedWallpaper,
  searchExternalRoyaltyFreeWallpapers,
} from '../services/wallpaper-service';

interface WallpaperBackdropProps {
  wallpaperState: WallpaperState;
  settings: UserSettings;
}

export const WallpaperBackdrop: React.FC<WallpaperBackdropProps> = ({
  wallpaperState,
  settings,
}) => {
  const currentItem = resolveWallpaperById(
    wallpaperState.currentWallpaperId,
    wallpaperState
  );
  const [displayUrl, setDisplayUrl] = useState<string>('');
  const [imageReady, setImageReady] = useState<boolean>(false);
  const prevObjectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    setImageReady(false);

    loadOrCacheWallpaperUrl(currentItem).then((resolvedUrl) => {
      if (!active) {
        if (resolvedUrl.startsWith('blob:')) {
          URL.revokeObjectURL(resolvedUrl);
        }
        return;
      }

      const img = new Image();
      img.onload = () => {
        if (!active) return;
        if (
          prevObjectUrlRef.current &&
          prevObjectUrlRef.current.startsWith('blob:') &&
          prevObjectUrlRef.current !== resolvedUrl
        ) {
          URL.revokeObjectURL(prevObjectUrlRef.current);
        }
        prevObjectUrlRef.current = resolvedUrl;
        setDisplayUrl(resolvedUrl);
        setImageReady(true);
      };
      img.onerror = () => {
        if (!active) return;
        setDisplayUrl('');
        setImageReady(false);
      };
      img.src = resolvedUrl;
    });

    // Preload a next candidate silently for instant subsequent switches
    const nextCandidate = pickNextWallpaper(settings, wallpaperState);
    preloadWallpaperInBackground(nextCandidate);

    return () => {
      active = false;
    };
  }, [currentItem.id]);

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden transition-colors duration-700"
      style={{
        background: `radial-gradient(circle at 50% 35%, ${currentItem.accentColor}, #070b14 85%)`,
      }}
    >
      {displayUrl && (
        <div
          className={`absolute inset-0 bg-cover bg-center bg-no-repeat transition-opacity duration-700 ${
            imageReady ? 'opacity-100' : 'opacity-0'
          }`}
          style={{
            backgroundImage: `url("${displayUrl}")`,
            filter:
              settings.wallpaperBlur > 0
                ? `blur(${settings.wallpaperBlur}px)`
                : undefined,
            transform: settings.wallpaperBlur > 0 ? 'scale(1.04)' : 'scale(1)',
          }}
        />
      )}

      {/* Adaptive dim overlay + subtle top/bottom vignette for guaranteed white-text legibility */}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-300"
        style={{
          backgroundColor: `rgba(6, 10, 19, ${settings.wallpaperDim / 100})`,
        }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at center, rgba(0,0,0,0.04) 0%, rgba(0,0,0,0.42) 100%)',
        }}
      />
    </div>
  );
};

interface WallpaperAttributionProps {
  wallpaperState: WallpaperState;
  settings: UserSettings;
  onUpdateWallpaper: (
    updater: (prev: WallpaperState) => WallpaperState
  ) => Promise<void>;
  onUpdateSettings: (
    updater: (prev: UserSettings) => UserSettings
  ) => Promise<void>;
  onOpenGallery: () => void;
   onOpenSettings: () => void;
}

export const WallpaperAttributionBar: React.FC<WallpaperAttributionProps> = ({
  wallpaperState,
  settings,
  onUpdateWallpaper,
  onUpdateSettings,
  onOpenGallery,
  onOpenSettings,
}) => {
  const current = resolveWallpaperById(
    wallpaperState.currentWallpaperId,
    wallpaperState
  );
  const isFavorite = wallpaperState.favoriteIds.includes(current.id);
  const isLocked = settings.wallpaperRotation === 'locked';
  const [spinning, setSpinning] = useState(false);

  const handleShuffle = async () => {
    setSpinning(true);
    const next = pickNextWallpaper(settings, wallpaperState);
    await onUpdateWallpaper((prev) => ({
      ...prev,
      currentWallpaperId: next.id,
      lastRotatedAt: Date.now(),
      lastRotatedDateKey: getTodayDateKey(),
    }));
    window.setTimeout(() => setSpinning(false), 450);
  };

  const handleToggleFavorite = async () => {
    await onUpdateWallpaper((prev) => {
      const exists = prev.favoriteIds.includes(current.id);
      return {
        ...prev,
        favoriteIds: exists
          ? prev.favoriteIds.filter((id) => id !== current.id)
          : [...prev.favoriteIds, current.id],
      };
    });
  };

  const handleToggleLock = async () => {
    await onUpdateSettings((prev) => ({
      ...prev,
      wallpaperRotation:
        prev.wallpaperRotation === 'locked' ? 'daily' : 'locked',
    }));
  };

  return (
    <div className="flex items-center gap-2 group">
      <button
        onClick={onOpenSettings}
        title="Stride Settings"
        className="p-2 rounded-full glass-pill text-white/80 hover:text-white hover:bg-white/15 transition"
      >
        <Sliders className="w-4 h-4" />
      </button>

      <button
        onClick={onOpenGallery}
        title="Browse Royalty-Free Wallpapers"
        className="p-2 rounded-full glass-pill text-white/80 hover:text-white hover:bg-white/15 transition"
      >
        <ImageIcon className="w-4 h-4" />
      </button>

      <div className="flex items-center gap-2 px-3 py-1.5 rounded-full glass-pill text-xs text-white/85">
        <Camera className="w-3.5 h-3.5 text-teal-300 shrink-0" />
        <div className="leading-tight max-w-[200px] truncate">
          <span className="font-medium text-white">{current.location || current.title}</span>
          {current.sourceUrl && current.sourceUrl !== '#' ? (
            <a
              href={current.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="block text-[10px] text-white/65 hover:text-white hover:underline truncate"
            >
              Photo by {current.photographer}
            </a>
          ) : (
            <span className="block text-[10px] text-white/65 truncate">
              {current.photographer}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 pl-1 border-l border-white/15">
          <button
            onClick={handleToggleFavorite}
            title={isFavorite ? 'Remove from favorites' : 'Favorite wallpaper'}
            className={`p-1 rounded-full transition ${
              isFavorite
                ? 'text-rose-400 hover:text-rose-300'
                : 'text-white/65 hover:text-white'
            }`}
          >
            <Heart
              className="w-3.5 h-3.5"
              fill={isFavorite ? 'currentColor' : 'none'}
            />
          </button>

          <button
            onClick={handleToggleLock}
            title={
              isLocked
                ? 'Wallpaper pinned (click to resume daily rotation)'
                : 'Pin this wallpaper'
            }
            className={`p-1 rounded-full transition ${
              isLocked
                ? 'text-amber-300 hover:text-amber-200'
                : 'text-white/65 hover:text-white'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={handleShuffle}
            title="Next royalty-free wallpaper"
            className="p-1 rounded-full text-white/65 hover:text-white transition"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${spinning ? 'animate-spin' : ''}`}
            />
          </button>
        </div>
      </div>
    </div>
  );
};

interface WallpaperGalleryModalProps {
  wallpaperState: WallpaperState;
  settings: UserSettings;
  onUpdateWallpaper: (
    updater: (prev: WallpaperState) => WallpaperState
  ) => Promise<void>;
  onUpdateSettings: (
    updater: (prev: UserSettings) => UserSettings
  ) => Promise<void>;
  onClose: () => void;
}

const CustomThumbPreview: React.FC<{ item: WallpaperItem }> = ({ item }) => {
  const [url, setUrl] = useState<string>(item.thumbnailUrl || item.imageUrl);

  useEffect(() => {
    if (!item.isCustomUpload) return;
    let active = true;
    let objUrl = '';
    getMediaBlob(`wallpaper-blob:${item.id}`).then((blob) => {
      if (blob && active) {
        objUrl = URL.createObjectURL(blob);
        setUrl(objUrl);
      }
    });
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [item.id, item.isCustomUpload]);

  if (!url) {
    return (
      <div
        className="w-full h-full flex items-center justify-center text-xs text-white/60"
        style={{ backgroundColor: item.accentColor }}
      >
        {item.title}
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={item.title}
      loading="lazy"
      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
    />
  );
};

export const WallpaperGalleryModal: React.FC<WallpaperGalleryModalProps> = ({
  wallpaperState,
  settings,
  onUpdateWallpaper,
  onUpdateSettings,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<
    UserSettings['wallpaperCategory']
  >(settings.wallpaperCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [liveResults, setLiveResults] = useState<WallpaperItem[]>([]);
  const [searchingLive, setSearchingLive] = useState(false);
  const [liveError, setLiveError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const allItems = [...wallpaperState.customWallpapers, ...CURATED_WALLPAPERS];
  const visibleItems = allItems.filter((item) => {
    const matchesTab =
      activeTab === 'all'
        ? true
        : activeTab === 'favorites'
        ? wallpaperState.favoriteIds.includes(item.id)
        : activeTab === 'custom'
        ? Boolean(item.isCustomUpload || item.category === 'custom')
        : item.category === activeTab;

    if (!matchesTab) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.title.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q) ||
      item.photographer.toLowerCase().includes(q)
    );
  });

  const hasExternalApi = Boolean(
    settings.unsplashApiKey.trim() || settings.pexelsApiKey.trim()
  );

  const handleSelectWallpaper = async (item: WallpaperItem) => {
    await onUpdateWallpaper((prev) => {
      const isAlreadyKnown =
        CURATED_WALLPAPERS.some((c) => c.id === item.id) ||
        prev.customWallpapers.some((c) => c.id === item.id);
      return {
        ...prev,
        currentWallpaperId: item.id,
        lastRotatedAt: Date.now(),
        lastRotatedDateKey: getTodayDateKey(),
        customWallpapers: isAlreadyKnown
          ? prev.customWallpapers
          : [item, ...prev.customWallpapers],
      };
    });
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const uploaded = await saveUploadedWallpaper(file);
    await onUpdateWallpaper((prev) => ({
      ...prev,
      currentWallpaperId: uploaded.id,
      lastRotatedAt: Date.now(),
      lastRotatedDateKey: getTodayDateKey(),
      customWallpapers: [uploaded, ...prev.customWallpapers],
    }));
    setActiveTab('custom');
    e.target.value = '';
  };

  const handleDeleteCustom = async (
    e: React.MouseEvent,
    item: WallpaperItem
  ) => {
    e.stopPropagation();
    await removeCustomWallpaperBlob(item.id);
    await onUpdateWallpaper((prev) => ({
      ...prev,
      currentWallpaperId:
        prev.currentWallpaperId === item.id
          ? CURATED_WALLPAPERS[0].id
          : prev.currentWallpaperId,
      customWallpapers: prev.customWallpapers.filter((w) => w.id !== item.id),
      favoriteIds: prev.favoriteIds.filter((id) => id !== item.id),
    }));
  };

  const handleLiveApiSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasExternalApi || !searchQuery.trim()) return;
    setSearchingLive(true);
    setLiveError('');
    try {
      const items = await searchExternalRoyaltyFreeWallpapers(
        searchQuery,
        settings
      );
      setLiveResults(items);
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : 'Live wallpaper search failed'
      );
    } finally {
      setSearchingLive(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="glass-panel w-full max-w-4xl max-h-[85vh] rounded-2xl flex flex-col overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-teal-400" />
              Royalty-Free Wallpaper Studio
            </h2>
            <p className="text-xs text-white/60">
              Curated HD nature & architectural photography, custom uploads, and backdrop tuning
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUploadFile}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 border border-teal-400/30 text-teal-200 text-xs font-medium transition"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Image
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Controls Bar: Rotation + Dim + Blur + Search */}
        <div className="px-6 py-3 bg-white/[0.03] border-b border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <label className="text-white/70">Auto-Rotate:</label>
            <select
              value={settings.wallpaperRotation}
              onChange={(e) =>
                onUpdateSettings((prev) => ({
                  ...prev,
                  wallpaperRotation:
                    e.target.value as UserSettings['wallpaperRotation'],
                }))
              }
              className="bg-slate-900/80 border border-white/15 rounded-lg px-2.5 py-1 text-white focus:outline-none focus:border-teal-400"
            >
              <option value="daily">Daily</option>
              <option value="hourly">Every Hour</option>
              <option value="newtab">Every New Tab</option>
              <option value="locked">Pinned (Locked)</option>
            </select>

            <div className="flex items-center gap-2 pl-2">
              <span className="text-white/70">Dim:</span>
              <input
                type="range"
                min={0}
                max={75}
                value={settings.wallpaperDim}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    wallpaperDim: Number(e.target.value),
                  }))
                }
                className="w-20 accent-teal-400"
              />
            </div>

            <div className="flex items-center gap-2 pl-1">
              <span className="text-white/70">Blur:</span>
              <input
                type="range"
                min={0}
                max={16}
                value={settings.wallpaperBlur}
                onChange={(e) =>
                  onUpdateSettings((prev) => ({
                    ...prev,
                    wallpaperBlur: Number(e.target.value),
                  }))
                }
                className="w-20 accent-teal-400"
              />
            </div>
          </div>

          <form onSubmit={handleLiveApiSearch} className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-white/45 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  hasExternalApi
                    ? 'Filter or search Unsplash/Pexels...'
                    : 'Filter curated wallpapers...'
                }
                className="bg-slate-900/70 border border-white/15 rounded-lg pl-8 pr-3 py-1 text-xs text-white placeholder-white/40 focus:outline-none focus:border-teal-400 w-52"
              />
            </div>
            {hasExternalApi && (
              <button
                type="submit"
                disabled={searchingLive}
                className="px-2.5 py-1 rounded-lg bg-indigo-500/30 hover:bg-indigo-500/45 border border-indigo-400/30 text-indigo-200 font-medium transition"
              >
                {searchingLive ? 'Searching...' : 'Live Search'}
              </button>
            )}
          </form>
        </div>

        {/* Category Pills */}
        <div className="px-6 py-2.5 flex items-center gap-1.5 overflow-x-auto border-b border-white/10 shrink-0">
          {WALLPAPER_CATEGORIES.map((cat) => {
            const active = activeTab === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  setActiveTab(cat.id);
                  onUpdateSettings((prev) => ({
                    ...prev,
                    wallpaperCategory: cat.id,
                  }));
                }}
                className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition ${
                  active
                    ? 'bg-teal-500 text-slate-950'
                    : 'bg-white/5 text-white/75 hover:bg-white/15'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Grid */}
        <div className="p-6 overflow-y-auto space-y-6">
          {liveError && (
            <div className="p-3 rounded-lg bg-rose-500/20 border border-rose-400/30 text-xs text-rose-200">
              {liveError}
            </div>
          )}

          {liveResults.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                  Live Royalty-Free Search Results
                </h3>
                <button
                  onClick={() => setLiveResults([])}
                  className="text-xs text-white/50 hover:text-white"
                >
                  Clear results
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {liveResults.map((item) => {
                  const isCurrent =
                    wallpaperState.currentWallpaperId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => handleSelectWallpaper(item)}
                      className={`group relative aspect-video rounded-xl overflow-hidden cursor-pointer border-2 transition ${
                        isCurrent
                          ? 'border-teal-400 ring-2 ring-teal-400/30'
                          : 'border-white/10 hover:border-white/40'
                      }`}
                    >
                      <CustomThumbPreview item={item} />
                      <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
                        <p className="text-[11px] font-medium truncate">
                          {item.title}
                        </p>
                        <p className="text-[10px] text-white/65 truncate">
                          {item.photographer}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {visibleItems.map((item) => {
              const isCurrent = wallpaperState.currentWallpaperId === item.id;
              const isFav = wallpaperState.favoriteIds.includes(item.id);

              return (
                <div
                  key={item.id}
                  onClick={() => handleSelectWallpaper(item)}
                  className={`group relative aspect-video rounded-xl overflow-hidden cursor-pointer border-2 transition ${
                    isCurrent
                      ? 'border-teal-400 ring-2 ring-teal-400/30'
                      : 'border-white/10 hover:border-white/35'
                  }`}
                >
                  <CustomThumbPreview item={item} />

                  {isCurrent && (
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-teal-500 text-slate-950 text-[10px] font-semibold flex items-center gap-1">
                      <Check className="w-3 h-3" /> Active
                    </div>
                  )}

                  <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateWallpaper((prev) => ({
                          ...prev,
                          favoriteIds: prev.favoriteIds.includes(item.id)
                            ? prev.favoriteIds.filter((id) => id !== item.id)
                            : [...prev.favoriteIds, item.id],
                        }));
                      }}
                      className={`p-1.5 rounded-full bg-black/60 backdrop-blur-sm ${
                        isFav ? 'text-rose-400' : 'text-white/80 hover:text-white'
                      }`}
                    >
                      <Heart
                        className="w-3.5 h-3.5"
                        fill={isFav ? 'currentColor' : 'none'}
                      />
                    </button>

                    {item.isCustomUpload && (
                      <button
                        onClick={(e) => handleDeleteCustom(e, item)}
                        className="p-1.5 rounded-full bg-black/60 text-rose-300 hover:text-rose-200"
                        title="Delete custom upload"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent">
                    <p className="text-xs font-medium text-white truncate">
                      {item.location || item.title}
                    </p>
                    <p className="text-[10px] text-white/65 truncate">
                      {item.photographer}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {visibleItems.length === 0 && (
            <div className="text-center py-12 text-white/55 text-sm">
              No wallpapers match this filter yet. Upload a custom image or choose another category!
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
