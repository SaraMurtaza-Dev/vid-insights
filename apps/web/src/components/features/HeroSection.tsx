"use client";

import { Sparkles, Zap, ListChecks, FileText } from "lucide-react";

export function HeroSection() {
  return (
    <section className="mx-auto max-w-3xl px-4 pt-12 pb-8 text-center sm:pt-16 sm:pb-10">
      <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-rose-200/80 bg-rose-50 px-3.5 py-1 text-xs font-medium text-rose-700">
        <Sparkles className="h-3.5 w-3.5" />
        <span>Live Streaming AI Summaries</span>
      </div>

      <h1 className="mb-4 text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl">
        Understand any YouTube video{" "}
        <span className="text-rose-600">in seconds</span>
      </h1>

      <p className="mx-auto max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg">
        Paste a YouTube link below to get a clean, structured breakdown of key
        topics, takeaways, and definitions—streamed live as it generates.
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-stone-500">
        <span className="inline-flex items-center gap-1.5">
          <Zap className="h-3.5 w-3.5 text-rose-500" />
          Streams in real time
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ListChecks className="h-3.5 w-3.5 text-rose-500" />
          Key topics &amp; takeaways
        </span>
        <span className="inline-flex items-center gap-1.5">
          <FileText className="h-3.5 w-3.5 text-rose-500" />
          Copy or export Markdown
        </span>
      </div>
    </section>
  );
}
