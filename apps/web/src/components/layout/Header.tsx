"use client";

import { Play, Plus, History } from "lucide-react";

interface HeaderProps {
  hasActiveSession: boolean;
  historyCount: number;
  onReset: () => void;
  onToggleHistory?: () => void;
}

export function Header({
  hasActiveSession,
  historyCount,
  onReset,
  onToggleHistory,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-85 cursor-pointer"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm shadow-rose-600/20">
            <Play className="h-4 w-4 fill-current ml-0.5" />
          </div>
          <div>
            <span className="text-base font-semibold tracking-tight text-stone-900">
              Vid<span className="text-rose-600">Insights</span>
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2">
          {historyCount > 0 && onToggleHistory && (
            <button
              type="button"
              onClick={onToggleHistory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 hover:text-stone-900 cursor-pointer"
            >
              <History className="h-4 w-4 text-stone-500" />
              <span className="hidden sm:inline">History</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-stone-100 px-1.5 text-xs font-semibold text-stone-700">
                {historyCount}
              </span>
            </button>
          )}

          {hasActiveSession && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-stone-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New Summary</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
