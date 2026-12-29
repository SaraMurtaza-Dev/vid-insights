"use client";

import { useState } from "react";
import {
  ArrowRight,
  ClipboardPaste,
  Link2,
  Loader2,
  X,
  CheckCircle2,
  AlertCircle,
  Square,
} from "lucide-react";
import { extractYouTubeId, getThumbnailUrl } from "@/lib/youtube";
import { cn } from "@/lib/utils";

interface VideoInputProps {
  onSubmit: (url: string) => void;
  onStop?: () => void;
  isLoading: boolean;
  compact?: boolean;
  initialUrl?: string;
}

const SAMPLE_VIDEOS = [
  {
    label: "Me at the zoo (19s)",
    url: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
  },
  {
    label: "What is an API? (3m)",
    url: "https://www.youtube.com/watch?v=s7wmiS2mSXY",
  },
];

export function VideoInput({
  onSubmit,
  onStop,
  isLoading,
  compact = false,
  initialUrl = "",
}: VideoInputProps) {
  const [url, setUrl] = useState(initialUrl);
  const [isFocused, setIsFocused] = useState(false);

  const trimmed = url.trim();
  const detectedId = trimmed ? extractYouTubeId(trimmed) : null;
  const isInvalid = Boolean(trimmed) && !detectedId;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (detectedId && !isLoading) {
      onSubmit(trimmed);
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setUrl(text.trim());
    } catch {
      // Clipboard permission denied — user can paste normally with Cmd/Ctrl+V
    }
  };

  const handleSampleClick = (sampleUrl: string) => {
    setUrl(sampleUrl);
    if (!isLoading) {
      onSubmit(sampleUrl);
    }
  };

  return (
    <div className={cn("w-full mx-auto", compact ? "max-w-none" : "max-w-2xl px-4")}>
      <form onSubmit={handleSubmit}>
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-2xl border bg-white p-1.5 shadow-sm transition-all",
            isFocused
              ? "border-rose-400 ring-4 ring-rose-500/10"
              : isInvalid
              ? "border-amber-400 ring-4 ring-amber-500/10"
              : "border-stone-200 hover:border-stone-300"
          )}
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-stone-400">
            <Link2 className="h-4 w-4" />
          </div>

          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setUrl("");
            }}
            placeholder="Paste a YouTube link (e.g. youtube.com/watch?v=...)"
            aria-label="YouTube video URL"
            className={cn(
              "min-w-0 flex-1 bg-transparent text-stone-900 placeholder:text-stone-400 focus:outline-none",
              compact ? "text-sm" : "text-base"
            )}
          />

          {url ? (
            <button
              type="button"
              onClick={() => setUrl("")}
              title="Clear"
              aria-label="Clear URL"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePasteFromClipboard}
              title="Paste from clipboard"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-500 transition-colors hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>Paste</span>
            </button>
          )}

          {isLoading && onStop ? (
            <button
              type="button"
              onClick={onStop}
              className={cn(
                "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-stone-900 font-medium text-white transition-colors hover:bg-stone-800 cursor-pointer",
                compact ? "h-9 px-3.5 text-xs" : "h-11 px-5 text-sm"
              )}
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!detectedId || isLoading}
              className={cn(
                "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-rose-600 font-medium text-white shadow-sm shadow-rose-600/20 transition-all hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer",
                compact ? "h-9 px-3.5 text-xs" : "h-11 px-5 text-sm"
              )}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Working...</span>
                </>
              ) : (
                <>
                  <span>Summarize</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </form>

      {/* Instant live validation feedback */}
      {isInvalid && (
        <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            That doesn&apos;t look like a YouTube URL. Try a link like{" "}
            <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[11px]">
              https://www.youtube.com/watch?v=...
            </code>
          </span>
        </div>
      )}

      {!compact && detectedId && !isLoading && (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-2.5 pr-4">
          <img
            src={getThumbnailUrl(detectedId)}
            alt="Video thumbnail preview"
            className="h-12 w-20 rounded-lg object-cover border border-emerald-200/60 bg-stone-200 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Ready to summarize</span>
            </div>
            <p className="truncate text-xs text-emerald-700/80 mt-0.5">
              Video ID: <span className="font-mono">{detectedId}</span> — press Enter or click Summarize
            </p>
          </div>
        </div>
      )}

      {/* Quick-try sample videos in empty state */}
      {!compact && !trimmed && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-stone-500">
          <span>Try an example:</span>
          {SAMPLE_VIDEOS.map((sample) => (
            <button
              key={sample.url}
              type="button"
              onClick={() => handleSampleClick(sample.url)}
              className="rounded-full border border-stone-200 bg-white px-3 py-1 font-medium text-stone-700 transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
