"use client";

import { useState } from "react";
import { Check, Copy, Download, Sparkles, Clock, BookOpen } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { estimateReadingTime } from "@/lib/youtube";
import { cn } from "@/lib/utils";

interface SummaryDisplayProps {
  markdown: string | null;
  isLoading: boolean;
  statusMessage?: string;
  videoId?: string | null;
}

export function SummaryDisplay({
  markdown,
  isLoading,
  statusMessage,
  videoId,
}: SummaryDisplayProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!markdown) return;
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!markdown) return;
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vid-insights-${videoId || "summary"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = markdown ? estimateReadingTime(markdown) : null;

  return (
    <article className="rounded-2xl border border-stone-200/90 bg-white shadow-sm">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-5 py-4 sm:px-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              Video Summary
            </h2>
            <div className="flex items-center gap-3 text-xs text-stone-500">
              {isLoading ? (
                <span className="inline-flex items-center gap-1.5 text-rose-600 font-medium">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
                  {statusMessage || "Generating insights..."}
                </span>
              ) : stats ? (
                <>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {stats.minutes} min read
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="h-3 w-3" />
                    {stats.words} words
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {markdown && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                copied
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
              )}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Download .md</span>
            </button>
          </div>
        )}
      </div>

      {/* Content Area */}
      <div className="px-5 py-6 sm:px-7 sm:py-7">
        {!markdown && isLoading ? (
          <div className="space-y-4 animate-pulse" aria-busy="true">
            <div className="h-5 w-2/5 rounded-md bg-stone-200/80" />
            <div className="space-y-2.5">
              <div className="h-3.5 w-full rounded bg-stone-100" />
              <div className="h-3.5 w-11/12 rounded bg-stone-100" />
              <div className="h-3.5 w-4/5 rounded bg-stone-100" />
            </div>
            <div className="pt-3 h-5 w-1/3 rounded-md bg-stone-200/80" />
            <div className="space-y-2.5">
              <div className="h-3.5 w-full rounded bg-stone-100" />
              <div className="h-3.5 w-5/6 rounded bg-stone-100" />
              <div className="h-3.5 w-3/4 rounded bg-stone-100" />
            </div>
          </div>
        ) : markdown ? (
          <div className={cn("max-w-none text-stone-700", isLoading && "streaming-cursor")}>
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({ ...props }) => (
                  <h1
                    className="mb-4 mt-2 text-2xl font-bold tracking-tight text-stone-900"
                    {...props}
                  />
                ),
                h2: ({ ...props }) => (
                  <h2
                    className="mb-3 mt-7 border-b border-stone-100 pb-2 text-xl font-semibold tracking-tight text-stone-900 first:mt-0"
                    {...props}
                  />
                ),
                h3: ({ ...props }) => (
                  <h3
                    className="mb-2.5 mt-6 text-base font-semibold text-stone-900 flex items-center gap-2 first:mt-0"
                    {...props}
                  />
                ),
                h4: ({ ...props }) => (
                  <h4
                    className="mb-2 mt-4 text-sm font-semibold uppercase tracking-wide text-stone-500"
                    {...props}
                  />
                ),
                p: ({ ...props }) => (
                  <p className="mb-4 text-[15px] leading-7 text-stone-700" {...props} />
                ),
                ul: ({ ...props }) => (
                  <ul
                    className="mb-4 space-y-2 pl-5 list-disc marker:text-rose-400"
                    {...props}
                  />
                ),
                ol: ({ ...props }) => (
                  <ol
                    className="mb-4 space-y-2 pl-5 list-decimal marker:text-rose-500 marker:font-medium"
                    {...props}
                  />
                ),
                li: ({ ...props }) => (
                  <li className="text-[15px] leading-7 text-stone-700 pl-1" {...props} />
                ),
                strong: ({ ...props }) => (
                  <strong className="font-semibold text-stone-900" {...props} />
                ),
                blockquote: ({ ...props }) => (
                  <blockquote
                    className="my-4 border-l-3 border-rose-400 bg-rose-50/50 py-2 pl-4 pr-3 text-sm italic text-stone-700 rounded-r-lg"
                    {...props}
                  />
                ),
                code: ({ ...props }) => (
                  <code
                    className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[13px] text-rose-700"
                    {...props}
                  />
                ),
                hr: () => <hr className="my-6 border-stone-200/80" />,
              }}
            >
              {markdown}
            </ReactMarkdown>
          </div>
        ) : null}
      </div>
    </article>
  );
}
