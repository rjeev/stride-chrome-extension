import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Plus,
  Trash2,
} from 'lucide-react';
import type { NoteItem, NotesState } from '../../shared/types';

interface NotesWidgetProps {
  notesState: NotesState;
  onUpdateNotes: (updater: (prev: NotesState) => NotesState) => Promise<void>;
}

export const NotesWidget: React.FC<NotesWidgetProps> = ({
  notesState,
  onUpdateNotes,
}) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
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

  const activeNote =
    notesState.notes.find((n) => n.id === notesState.activeNoteId) ??
    notesState.notes[0];

  const handleCreateNote = async () => {
    const note: NoteItem = {
      id: `note-${Date.now()}`,
      title: 'Untitled Note',
      content: '',
      updatedAt: Date.now(),
    };
    await onUpdateNotes((prev) => ({
      notes: [note, ...prev.notes],
      activeNoteId: note.id,
    }));
  };

  const handleUpdateActive = async (patch: Partial<NoteItem>) => {
    if (!activeNote) return;
    await onUpdateNotes((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === activeNote.id ? { ...n, ...patch, updatedAt: Date.now() } : n
      ),
    }));
  };

  const handleDeleteNote = async (id: string) => {
    if (notesState.notes.length <= 1) {
      await handleUpdateActive({ title: 'Quick Scratchpad', content: '' });
      return;
    }
    await onUpdateNotes((prev) => {
      const remaining = prev.notes.filter((n) => n.id !== id);
      return {
        notes: remaining,
        activeNoteId:
          prev.activeNoteId === id ? remaining[0].id : prev.activeNoteId,
      };
    });
  };

  const handleExportMd = () => {
    if (!activeNote) return;
    const blob = new Blob(
      [`# ${activeNote.title}\n\n${activeNote.content}`],
      { type: 'text/markdown;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeNote.title.toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const wordCount = activeNote?.content.trim()
    ? activeNote.content.trim().split(/\s+/).length
    : 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill text-xs font-medium text-white hover:bg-white/15 transition"
      >
        <FileText className="w-3.5 h-3.5 text-teal-300" />
        <span>Notes</span>
      </button>

      {open && activeNote && (
        <div className="absolute left-0 mt-2.5 w-80 sm:w-[420px] glass-panel rounded-2xl p-4 text-white z-40 space-y-3 animate-fade-in">
          {/* Note Tabs */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div className="flex items-center gap-1 overflow-x-auto">
              {notesState.notes.map((n) => {
                const isSelected = n.id === activeNote.id;
                return (
                  <button
                    key={n.id}
                    onClick={() =>
                      onUpdateNotes((prev) => ({ ...prev, activeNoteId: n.id }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs whitespace-nowrap max-w-[120px] truncate transition ${
                      isSelected
                        ? 'bg-teal-400/20 text-teal-200 font-semibold border border-teal-400/30'
                        : 'text-white/60 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {n.title || 'Untitled'}
                  </button>
                );
              })}
            </div>

            <button
              onClick={handleCreateNote}
              title="New scratchpad note"
              className="p-1.5 rounded-lg bg-teal-400/20 hover:bg-teal-400/30 text-teal-200 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Note Title & Editor */}
          <input
            type="text"
            value={activeNote.title}
            onChange={(e) => handleUpdateActive({ title: e.target.value })}
            placeholder="Note title..."
            className="w-full bg-transparent text-sm font-semibold text-white placeholder-white/40 focus:outline-none"
          />

          <textarea
            value={activeNote.content}
            onChange={(e) => handleUpdateActive({ content: e.target.value })}
            placeholder="Jot down quick notes, meeting bullets, or ideas..."
            rows={8}
            className="w-full bg-white/[0.04] border border-white/10 rounded-xl p-3 text-xs text-white/90 placeholder-white/35 leading-relaxed resize-y focus:outline-none focus:border-teal-400/60"
          />

          {/* Footer Meta & Actions */}
          <div className="flex items-center justify-between text-[11px] text-white/50">
            <span>{wordCount} words · Auto-saved locally</span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(activeNote.content);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1400);
                  } catch {
                    // Ignore
                  }
                }}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white"
                title="Copy note"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                onClick={handleExportMd}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-white"
                title="Download Markdown (.md)"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleDeleteNote(activeNote.id)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/70 hover:text-rose-300"
                title="Delete note"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
