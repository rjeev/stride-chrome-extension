import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Compass, Pin, Plus, Trash2 } from 'lucide-react';
import type { QuickLinkItem } from '../../shared/types';

interface QuickLinksWidgetProps {
  links: QuickLinkItem[];
  showPinnedBar: boolean;
  onUpdateLinks: (
    updater: (prev: QuickLinkItem[]) => QuickLinkItem[]
  ) => Promise<void>;
}

function getHostname(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return rawUrl;
  }
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export const QuickLinksWidget: React.FC<QuickLinksWidgetProps> = ({
  links,
  showPinnedBar,
  onUpdateLinks,
}) => {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);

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

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalUrl = normalizeUrl(url);
    if (!finalUrl) return;
    const label = title.trim() || getHostname(finalUrl).replace(/^www\./, '');
    const item: QuickLinkItem = {
      id: `ql-${Date.now()}`,
      title: label,
      url: finalUrl,
      pinned: true,
    };
    setTitle('');
    setUrl('');
    await onUpdateLinks((prev) => [...prev, item]);
  };

  const pinned = links.filter((l) => l.pinned).slice(0, 5);

  return (
    <div ref={containerRef} className="relative flex items-center gap-1.5">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill text-xs font-medium text-white hover:bg-white/15 transition"
      >
        <Compass className="w-3.5 h-3.5 text-teal-300" />
        <span>Links</span>
      </button>

      {showPinnedBar &&
        pinned.map((link) => {
          const host = getHostname(link.url);
          return (
            <a
              key={link.id}
              href={link.url}
              title={link.title}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full glass-pill text-xs text-white/85 hover:text-white hover:bg-white/15 transition"
            >
              <img
                src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(
                  host
                )}&sz=32`}
                alt=""
                className="w-3.5 h-3.5 rounded-sm"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
              <span className="max-w-[80px] truncate">{link.title}</span>
            </a>
          );
        })}

      {open && (
        <div className="absolute left-0 top-10 w-72 glass-panel rounded-2xl p-4 text-white z-40 space-y-3 animate-fade-in">
          <div className="text-xs font-semibold text-white/80">Quick Links</div>

          <div className="max-h-52 overflow-y-auto space-y-1">
            {links.map((link) => {
              const host = getHostname(link.url);
              return (
                <div
                  key={link.id}
                  className="group flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl hover:bg-white/10 transition"
                >
                  <a
                    href={link.url}
                    className="flex items-center gap-2 text-xs text-white/90 hover:text-white truncate flex-1"
                  >
                    <img
                      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(
                        host
                      )}&sz=32`}
                      alt=""
                      className="w-4 h-4 rounded-sm shrink-0"
                    />
                    <span className="truncate">{link.title}</span>
                    <ExternalLink className="w-3 h-3 text-white/35 opacity-0 group-hover:opacity-100" />
                  </a>

                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                    <button
                      onClick={() =>
                        onUpdateLinks((prev) =>
                          prev.map((item) =>
                            item.id === link.id
                              ? { ...item, pinned: !item.pinned }
                              : item
                          )
                        )
                      }
                      title={link.pinned ? 'Unpin from top bar' : 'Pin to top bar'}
                      className={`p-1 rounded ${
                        link.pinned ? 'text-teal-300' : 'text-white/40 hover:text-white'
                      }`}
                    >
                      <Pin className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() =>
                        onUpdateLinks((prev) =>
                          prev.filter((item) => item.id !== link.id)
                        )
                      }
                      className="p-1 rounded text-white/40 hover:text-rose-300"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleAdd}
            className="pt-2 border-t border-white/10 space-y-1.5"
          >
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (optional)"
              className="w-full bg-white/10 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white placeholder-white/40 focus:outline-none focus:border-teal-400"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="github.com"
                className="flex-1 bg-white/10 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white placeholder-white/40 focus:outline-none focus:border-teal-400"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg bg-teal-400 text-slate-950 font-semibold text-xs flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
