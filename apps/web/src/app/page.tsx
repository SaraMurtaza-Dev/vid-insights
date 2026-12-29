"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ExternalLink,
  RotateCcw,
  Trash2,
  Clock,
  Link2,
  Cpu,
  BookOpenCheck,
} from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { HeroSection } from "@/components/features/HeroSection";
import { VideoInput } from "@/components/features/VideoInput";
import { SummaryDisplay } from "@/components/features/SummaryDisplay";
import {
  extractYouTubeId,
  getEmbedUrl,
  getThumbnailUrl,
  getWatchUrl,
} from "@/lib/youtube";

interface HistoryItem {
  videoId: string;
  url: string;
  analysis: string;
  createdAt: number;
}

const HISTORY_STORAGE_KEY = "vid_insights_history_v1";
const MAX_HISTORY_ITEMS = 8;

function extractPreviewLine(markdown: string): string {
  const lines = markdown
    .split("\n")
    .map((l) => l.replace(/^[#>*\-\s🔹]+/, "").replace(/\*\*/g, "").trim())
    .filter((l) => l.length > 20 && !/^1\.\s*main topic/i.test(l));
  return lines[0] || "Video summary";
}

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [activeUrl, setActiveUrl] = useState<string>("");
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showHistoryOnly, setShowHistoryOnly] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setHistory(parsed);
        }
      }
    } catch {
      // Ignore malformed localStorage
    }
  }, []);

  const persistHistory = (items: HistoryItem[]) => {
    setHistory(items);
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota issues
    }
  };

  const saveToHistory = (videoId: string, url: string, text: string) => {
    if (!text.trim() || text.includes("**Error during analysis:**")) return;
    setHistory((prev) => {
      const next: HistoryItem[] = [
        { videoId, url, analysis: text, createdAt: Date.now() },
        ...prev.filter((item) => item.videoId !== videoId),
      ].slice(0, MAX_HISTORY_ITEMS);
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  };

  const handleStop = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setStatusMessage("");
  };

  const handleReset = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    setStatusMessage("");
    setError(null);
    setAnalysis(null);
    setActiveUrl("");
    setActiveVideoId(null);
    setShowHistoryOnly(false);
  };

  const handleSelectHistory = (item: HistoryItem) => {
    abortControllerRef.current?.abort();
    setIsLoading(false);
    setError(null);
    setActiveUrl(item.url);
    setActiveVideoId(item.videoId);
    setAnalysis(item.analysis);
    setShowHistoryOnly(false);
  };

  const handleDeleteHistoryItem = (videoId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    persistHistory(history.filter((h) => h.videoId !== videoId));
  };

  const handleSummarize = async (url: string) => {
    const videoId = extractYouTubeId(url);
    if (!videoId) {
      setError("Please enter a valid YouTube video URL.");
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setActiveUrl(url);
    setActiveVideoId(videoId);
    setShowHistoryOnly(false);
    setIsLoading(true);
    setStatusMessage("Fetching video transcript...");
    setError(null);
    setAnalysis(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || "Failed to analyze video");
      }

      if (!response.body) {
        throw new Error("No response stream received from server");
      }

      setStatusMessage("Streaming AI summary...");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setAnalysis(accumulated);
      }

      accumulated += decoder.decode();
      if (accumulated) {
        setAnalysis(accumulated);
        saveToHistory(videoId, url, accumulated);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : "Failed to generate summary. Please check the URL and try again.";
      setError(message);
    } finally {
      setIsLoading(false);
      setStatusMessage("");
    }
  };

  const hasActiveSession = Boolean(activeVideoId);

  return (
    <div className="flex min-h-screen flex-col bg-workspace-pattern">
      <Header
        hasActiveSession={hasActiveSession}
        historyCount={history.length}
        onReset={handleReset}
        onToggleHistory={() => setShowHistoryOnly((prev) => !prev)}
      />

      <main className="flex-1">
        {!hasActiveSession || showHistoryOnly ? (
          <div className="mx-auto max-w-5xl pb-16">
            {!showHistoryOnly && (
              <>
                <HeroSection />
                <VideoInput onSubmit={handleSummarize} isLoading={isLoading} />

                {error && (
                  <div className="mx-auto mt-5 flex max-w-2xl items-start gap-2.5 px-4">
                    <div className="flex w-full items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      <span>{error}</span>
                    </div>
                  </div>
                )}

                {/* How it works */}
                <section className="mx-auto mt-14 max-w-4xl px-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-stone-200/80 bg-white/90 p-5 shadow-xs">
                      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                        <Link2 className="h-4 w-4" />
                      </div>
                      <h3 className="text-sm font-semibold text-stone-900">
                        1. Paste any link
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-stone-500">
                        Drop in a standard YouTube URL, short link, or Shorts URL and preview it instantly.
                      </p>
                    </div>

                    <div className="rounded-2xl border border-stone-200/80 bg-white/90 p-5 shadow-xs">
                      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                        <Cpu className="h-4 w-4" />
                      </div>
                      <h3 className="text-sm font-semibold text-stone-900">
                        2. Live AI breakdown
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-stone-500">
                        We extract the transcript and stream the main idea, topics, and takeaways live.
                      </p>
                    </div>

                    <div className="rounded-2xl border border-stone-200/80 bg-white/90 p-5 shadow-xs">
                      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                        <BookOpenCheck className="h-4 w-4" />
                      </div>
                      <h3 className="text-sm font-semibold text-stone-900">
                        3. Save &amp; revisit
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-stone-500">
                        Copy formatted Markdown, download notes, or revisit your recent summaries anytime.
                      </p>
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* Recent summaries section */}
            {history.length > 0 && (
              <section className="mx-auto mt-12 max-w-4xl px-4">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-stone-400" />
                    <h2 className="text-sm font-semibold text-stone-800">
                      Recent Summaries
                    </h2>
                  </div>
                  <div className="flex items-center gap-3">
                    {showHistoryOnly && hasActiveSession && (
                      <button
                        type="button"
                        onClick={() => setShowHistoryOnly(false)}
                        className="text-xs font-medium text-rose-600 hover:text-rose-700 cursor-pointer"
                      >
                        Back to current video
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => persistHistory([])}
                      className="text-xs font-medium text-stone-400 transition-colors hover:text-rose-600 cursor-pointer"
                    >
                      Clear all
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {history.map((item) => (
                    <div
                      key={item.videoId}
                      onClick={() => handleSelectHistory(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          handleSelectHistory(item);
                        }
                      }}
                      className="group flex items-start gap-3.5 rounded-2xl border border-stone-200/80 bg-white p-3 shadow-xs transition-all hover:border-rose-200 hover:shadow-md cursor-pointer"
                    >
                      <img
                        src={getThumbnailUrl(item.videoId)}
                        alt="Video thumbnail"
                        className="h-16 w-28 shrink-0 rounded-xl object-cover bg-stone-100"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-xs font-medium leading-relaxed text-stone-800 group-hover:text-rose-700">
                          {extractPreviewLine(item.analysis)}
                        </p>
                        <p className="mt-1.5 text-[11px] text-stone-400">
                          {new Date(item.createdAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteHistoryItem(item.videoId, e)}
                        title="Remove from history"
                        aria-label="Remove from history"
                        className="rounded-lg p-1.5 text-stone-300 opacity-0 transition-all hover:bg-stone-100 hover:text-rose-600 group-hover:opacity-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          /* Active Split-Screen Workspace */
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
            {/* Compact top input bar for analyzing another video */}
            <div className="mb-6">
              <VideoInput
                key={activeUrl}
                onSubmit={handleSummarize}
                onStop={handleStop}
                isLoading={isLoading}
                compact
                initialUrl={activeUrl}
              />
            </div>

            {error && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleSummarize(activeUrl)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Try again</span>
                </button>
              </div>
            )}

            <div className="grid items-start gap-6 lg:grid-cols-[360px_1fr]">
              {/* Left Sticky Video & History Sidebar */}
              <aside className="space-y-4 lg:sticky lg:top-24">
                <div className="overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-sm">
                  <div className="aspect-video w-full bg-stone-900">
                    {activeVideoId && (
                      <iframe
                        src={getEmbedUrl(activeVideoId)}
                        title="YouTube video player"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="h-full w-full"
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between px-4 py-3 text-xs">
                    <span className="font-mono text-stone-500">
                      ID: {activeVideoId}
                    </span>
                    {activeVideoId && (
                      <a
                        href={getWatchUrl(activeVideoId)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-rose-600 hover:text-rose-700"
                      >
                        <span>Watch on YouTube</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>

                {history.length > 1 && (
                  <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-sm">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                        Recent
                      </span>
                      <span className="text-xs text-stone-400">
                        {history.length} saved
                      </span>
                    </div>
                    <div className="space-y-2">
                      {history.slice(0, 4).map((item) => {
                        const isCurrent = item.videoId === activeVideoId;
                        return (
                          <button
                            key={item.videoId}
                            type="button"
                            onClick={() => handleSelectHistory(item)}
                            className={`flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors cursor-pointer ${
                              isCurrent
                                ? "bg-rose-50 text-rose-900"
                                : "hover:bg-stone-50 text-stone-700"
                            }`}
                          >
                            <img
                              src={getThumbnailUrl(item.videoId)}
                              alt=""
                              className="h-10 w-16 shrink-0 rounded-lg object-cover bg-stone-100"
                            />
                            <span className="line-clamp-2 text-xs font-medium leading-snug">
                              {extractPreviewLine(item.analysis)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </aside>

              {/* Right Main Summary Reader */}
              <div className="min-w-0">
                <SummaryDisplay
                  markdown={analysis}
                  isLoading={isLoading}
                  statusMessage={statusMessage}
                  videoId={activeVideoId}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
