import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronDown,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getTodayDateKey } from '../../shared/storage/defaults';
import type {
  DailyMainFocus,
  FocusStatsState,
  TodoItem,
  TodoState,
} from '../../shared/types';

interface TodoWidgetProps {
  todoState: TodoState;
  onUpdateTodos: (updater: (prev: TodoState) => TodoState) => Promise<void>;
  onUpdateMainFocus: (
    updater: (prev: DailyMainFocus) => DailyMainFocus
  ) => Promise<void>;
  onUpdateStats: (
    updater: (prev: FocusStatsState) => FocusStatsState
  ) => Promise<void>;
  onStartFocusOnTodo: (item: TodoItem) => void;
}

export const TodoWidget: React.FC<TodoWidgetProps> = ({
  todoState,
  onUpdateTodos,
  onUpdateMainFocus,
  onUpdateStats,
  onStartFocusOnTodo,
}) => {
  const [open, setOpen] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [priority, setPriority] = useState<TodoItem['priority']>('medium');
  const [creatingList, setCreatingList] = useState(false);
  const [newListName, setNewListName] = useState('');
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

  const isDoneView = todoState.activeListId === '__done__';
  const visibleItems = isDoneView
    ? todoState.items.filter((i) => i.completed)
    : todoState.items.filter((i) => i.listId === todoState.activeListId);

  const remainingInActive = todoState.items.filter(
    (i) => i.listId === 'today' && !i.completed
  ).length;

  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftText.trim();
    if (!cleaned) return;
    const targetList = isDoneView ? 'today' : todoState.activeListId;
    const item: TodoItem = {
      id: `todo-${Date.now()}`,
      listId: targetList,
      text: cleaned,
      completed: false,
      priority,
      createdAt: Date.now(),
    };
    setDraftText('');
    await onUpdateTodos((prev) => ({
      ...prev,
      activeListId: targetList,
      items: [item, ...prev.items],
    }));
  };

  const handleToggleItem = async (item: TodoItem) => {
    const nextCompleted = !item.completed;
    await onUpdateTodos((prev) => ({
      ...prev,
      items: prev.items.map((t) =>
        t.id === item.id
          ? {
              ...t,
              completed: nextCompleted,
              completedAt: nextCompleted ? Date.now() : undefined,
            }
          : t
      ),
    }));

    if (nextCompleted) {
      const todayKey = getTodayDateKey();
      await onUpdateStats((prev) => {
        const rec = prev.history[todayKey] ?? {
          dateKey: todayKey,
          focusMinutes: 0,
          sessionsCompleted: 0,
          todosCompleted: 0,
          mainFocusCompleted: false,
        };
        return {
          ...prev,
          history: {
            ...prev.history,
            [todayKey]: {
              ...rec,
              todosCompleted: rec.todosCompleted + 1,
            },
          },
        };
      });
    }
  };

  const handlePromoteToMainFocus = async (item: TodoItem) => {
    await onUpdateMainFocus(() => ({
      dateKey: getTodayDateKey(),
      text: item.text,
      completed: item.completed,
      linkedTodoId: item.id,
    }));
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newListName.trim();
    if (!cleaned) return;
    const id = `list-${Date.now()}`;
    setNewListName('');
    setCreatingList(false);
    await onUpdateTodos((prev) => ({
      ...prev,
      lists: [...prev.lists, { id, name: cleaned }],
      activeListId: id,
    }));
  };

  const priorityDotColor = (p: TodoItem['priority']) =>
    p === 'high'
      ? 'bg-rose-400'
      : p === 'medium'
      ? 'bg-amber-300'
      : 'bg-slate-400';

  return (
    <div ref={containerRef} className="relative">
      {/* Bottom-Right Momentum-Style Trigger Pill */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-4 py-2 rounded-full glass-pill text-white hover:bg-white/15 transition text-sm font-medium"
      >
        <CheckSquare className="w-4 h-4 text-teal-300" />
        <span>Todo</span>
        {remainingInActive > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-teal-400/20 text-teal-200 text-xs font-semibold">
            {remainingInActive}
          </span>
        )}
      </button>

      {/* Slide-Up Todo Drawer */}
      {open && (
        <div className="absolute right-0 bottom-12 w-80 sm:w-96 glass-panel rounded-2xl p-4 text-white z-40 flex flex-col max-h-[70vh] animate-fade-in">
          {/* Header: List Selector + New List */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="relative flex items-center gap-1.5">
              <select
                value={todoState.activeListId}
                onChange={(e) =>
                  onUpdateTodos((prev) => ({
                    ...prev,
                    activeListId: e.target.value,
                  }))
                }
                className="appearance-none bg-white/10 hover:bg-white/15 border border-white/15 rounded-xl pl-3 pr-7 py-1.5 text-xs font-semibold text-white focus:outline-none focus:border-teal-400 cursor-pointer"
              >
                {todoState.lists.map((list) => (
                  <option
                    key={list.id}
                    value={list.id}
                    className="bg-slate-900 text-white"
                  >
                    {list.name} (
                    {
                      todoState.items.filter(
                        (i) => i.listId === list.id && !i.completed
                      ).length
                    }
                    )
                  </option>
                ))}
                <option value="__done__" className="bg-slate-900 text-white">
                  Completed (
                  {todoState.items.filter((i) => i.completed).length})
                </option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-white/60 pointer-events-none -ml-6 mr-2" />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={() => setCreatingList((v) => !v)}
                className="text-teal-300 hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> List
              </button>

              {todoState.items.some((i) => i.completed) && (
                <button
                  onClick={() =>
                    onUpdateTodos((prev) => ({
                      ...prev,
                      items: prev.items.filter((i) => !i.completed),
                    }))
                  }
                  className="text-white/50 hover:text-rose-300"
                  title="Clear completed tasks"
                >
                  Clear done
                </button>
              )}
            </div>
          </div>

          {creatingList && (
            <form
              onSubmit={handleCreateList}
              className="flex gap-1.5 py-2 border-b border-white/10"
            >
              <input
                type="text"
                autoFocus
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="New list name (e.g. Side Project)..."
                className="flex-1 bg-slate-900/80 border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-teal-400"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-lg bg-teal-400 text-slate-950 text-xs font-semibold"
              >
                Create
              </button>
            </form>
          )}

          {/* Task Items */}
          <div className="flex-1 overflow-y-auto py-2.5 space-y-1.5 min-h-[140px]">
            {visibleItems.map((item) => (
              <div
                key={item.id}
                className="group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/10 transition"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <button
                    onClick={() => handleToggleItem(item)}
                    className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition ${
                      item.completed
                        ? 'bg-teal-400 border-teal-400 text-slate-950'
                        : 'border-white/50 hover:border-teal-300'
                    }`}
                  >
                    {item.completed && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>

                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${priorityDotColor(
                      item.priority
                    )}`}
                    title={`Priority: ${item.priority}`}
                  />

                  <span
                    className={`text-xs truncate ${
                      item.completed
                        ? 'line-through text-white/45'
                        : 'text-white/95'
                    }`}
                  >
                    {item.text}
                  </span>
                </div>

                {/* Hover Focus & Delete Actions */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition shrink-0">
                  {!item.completed && (
                    <>
                      <button
                        onClick={() => handlePromoteToMainFocus(item)}
                        title="Promote to Today's Main Focus"
                        className="p-1 rounded hover:bg-white/10 text-amber-300"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          onStartFocusOnTodo(item);
                          setOpen(false);
                        }}
                        title="Start Focus Timer on this task"
                        className="p-1 rounded hover:bg-white/10 text-teal-300"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() =>
                      onUpdateTodos((prev) => ({
                        ...prev,
                        items: prev.items.filter((t) => t.id !== item.id),
                      }))
                    }
                    title="Delete task"
                    className="p-1 rounded hover:bg-white/10 text-white/45 hover:text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {visibleItems.length === 0 && (
              <div className="py-8 text-center text-xs text-white/45">
                {isDoneView
                  ? 'No completed tasks yet.'
                  : 'All clear! Add your next actionable step below.'}
              </div>
            )}
          </div>

          {/* Quick Add Footer */}
          <form
            onSubmit={handleAddTodo}
            className="pt-2.5 border-t border-white/10 flex items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() =>
                setPriority((p) =>
                  p === 'low' ? 'medium' : p === 'medium' ? 'high' : 'low'
                )
              }
              title={`Priority: ${priority} (click to cycle)`}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center"
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${priorityDotColor(
                  priority
                )}`}
              />
            </button>

            <input
              type="text"
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder="New todo... (Enter to save)"
              className="flex-1 bg-white/10 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white placeholder-white/45 focus:outline-none focus:border-teal-400"
            />

            <button
              type="submit"
              className="p-1.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-semibold transition"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
