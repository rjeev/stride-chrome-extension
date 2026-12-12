import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Heart,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { CURATED_QUOTES } from '../../shared/data/quotes';
import { getTodayDateKey } from '../../shared/storage/defaults';
import type { QuoteItem, QuoteState } from '../../shared/types';

interface QuoteMantraBarProps {
  quoteState: QuoteState;
  onUpdateQuotes: (updater: (prev: QuoteState) => QuoteState) => Promise<void>;
}

export const QuoteMantraBar: React.FC<QuoteMantraBarProps> = ({
  quoteState,
  onUpdateQuotes,
}) => {
  const [copied, setCopied] = useState(false);
  const [showMantraPopover, setShowMantraPopover] = useState(false);
  const [newMantraText, setNewMantraText] = useState('');

  const pool: QuoteItem[] =
    quoteState.showMantrasOnly && quoteState.customMantras.length > 0
      ? quoteState.customMantras
      : [...quoteState.customMantras, ...CURATED_QUOTES];

  const currentQuote =
    pool.find((q) => q.id === quoteState.currentQuoteId) ??
    pool[0] ??
    CURATED_QUOTES[0];

  // Daily automatic quote rotation
  useEffect(() => {
    const today = getTodayDateKey();
    if (quoteState.lastRotatedDateKey !== today && pool.length > 1) {
      const others = pool.filter((q) => q.id !== quoteState.currentQuoteId);
      const next = others[Math.floor(Math.random() * others.length)] ?? pool[0];
      onUpdateQuotes((prev) => ({
        ...prev,
        currentQuoteId: next.id,
        lastRotatedDateKey: today,
      }));
    }
  }, [quoteState.lastRotatedDateKey]);

  const handleNextQuote = async () => {
    if (pool.length <= 1) return;
    const others = pool.filter((q) => q.id !== currentQuote.id);
    const next = others[Math.floor(Math.random() * others.length)] ?? pool[0];
    await onUpdateQuotes((prev) => ({
      ...prev,
      currentQuoteId: next.id,
      lastRotatedDateKey: getTodayDateKey(),
    }));
  };

  const handleToggleFav = async () => {
    await onUpdateQuotes((prev) => ({
      ...prev,
      favoriteIds: prev.favoriteIds.includes(currentQuote.id)
        ? prev.favoriteIds.filter((id) => id !== currentQuote.id)
        : [...prev.favoriteIds, currentQuote.id],
    }));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        `"${currentQuote.text}" — ${currentQuote.author}`
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleAddMantra = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newMantraText.trim();
    if (!text) return;
    const item: QuoteItem = {
      id: `mantra-${Date.now()}`,
      text,
      author: 'Personal Mantra',
      category: 'custom',
      isCustom: true,
    };
    setNewMantraText('');
    await onUpdateQuotes((prev) => ({
      ...prev,
      currentQuoteId: item.id,
      customMantras: [item, ...prev.customMantras],
    }));
  };

  const isFav = quoteState.favoriteIds.includes(currentQuote.id);

  return (
    <div className="relative flex flex-col items-center max-w-xl mx-auto px-4 group">
      <p className="text-sm text-white/90 text-center text-shadow-soft leading-relaxed">
        “{currentQuote.text}”
      </p>

      <div className="mt-1 flex items-center gap-2 text-xs text-white/70 text-shadow-soft">
        <span>— {currentQuote.author}</span>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition">
          <button
            onClick={handleToggleFav}
            title="Favorite quote"
            className={`p-1 rounded hover:bg-white/10 ${
              isFav ? 'text-rose-400' : 'text-white/70 hover:text-white'
            }`}
          >
            <Heart
              className="w-3 h-3"
              fill={isFav ? 'currentColor' : 'none'}
            />
          </button>

          <button
            onClick={handleNextQuote}
            title="Next quote or mantra"
            className="p-1 rounded text-white/70 hover:text-white hover:bg-white/10"
          >
            <RefreshCw className="w-3 h-3" />
          </button>

          <button
            onClick={handleCopy}
            title="Copy quote"
            className="p-1 rounded text-white/70 hover:text-white hover:bg-white/10"
          >
            {copied ? (
              <Check className="w-3 h-3 text-emerald-300" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
          </button>

          <button
            onClick={() => setShowMantraPopover((v) => !v)}
            title="Custom personal mantras"
            className="p-1 rounded text-teal-300 hover:bg-white/10"
          >
            <Sparkles className="w-3 h-3" />
          </button>
        </div>
      </div>

      {showMantraPopover && (
        <div className="absolute bottom-14 z-40 w-80 glass-panel rounded-2xl p-4 text-left text-white space-y-3 animate-fade-in">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-teal-400" />
              Personal Mantras
            </span>
            <button
              onClick={() => setShowMantraPopover(false)}
              className="text-white/50 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleAddMantra} className="flex gap-1.5">
            <input
              type="text"
              value={newMantraText}
              onChange={(e) => setNewMantraText(e.target.value)}
              placeholder="Add a personal mantra..."
              className="flex-1 bg-white/10 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-teal-400"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold hover:bg-teal-300"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>

          {quoteState.customMantras.length > 0 && (
            <label className="flex items-center gap-2 text-xs text-white/75 cursor-pointer">
              <input
                type="checkbox"
                checked={quoteState.showMantrasOnly}
                onChange={(e) =>
                  onUpdateQuotes((prev) => ({
                    ...prev,
                    showMantrasOnly: e.target.checked,
                  }))
                }
                className="accent-teal-400"
              />
              Show my personal mantras only
            </label>
          )}

          <div className="max-h-36 overflow-y-auto space-y-1.5">
            {quoteState.customMantras.map((m) => (
              <div
                key={m.id}
                onClick={() =>
                  onUpdateQuotes((prev) => ({ ...prev, currentQuoteId: m.id }))
                }
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 cursor-pointer text-xs"
              >
                <span className="truncate">{m.text}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateQuotes((prev) => ({
                      ...prev,
                      customMantras: prev.customMantras.filter(
                        (item) => item.id !== m.id
                      ),
                    }));
                  }}
                  className="text-white/45 hover:text-rose-300 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {quoteState.customMantras.length === 0 && (
              <p className="text-[11px] text-white/45">
                Write short daily reminders like “Progress over perfection” or “One deep block at a time.”
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
