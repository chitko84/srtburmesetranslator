"use client";

import Image from "next/image";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Clock3,
  Download,
  FileCheck2,
  Gauge,
  Layers3,
  type LucideIcon
} from "lucide-react";
import { ErrorAlert } from "@/components/ErrorAlert";

const SAMPLE_SRT = `1
00:00:01,000 --> 00:00:03,000
Hello everyone, welcome back.

2
00:00:04,000 --> 00:00:06,000
Today we are talking about old games.

3
00:00:07,000 --> 00:00:09,000
Okay, let's start.

4
00:00:10,000 --> 00:00:12,000
[Music]
`;

type StreamEvent = {
  type: "start" | "progress" | "complete" | "error";
  percent?: number;
  message?: string;
  translatedSrt?: string;
  blockCount?: number;
  provider?: string;
  chunkCount?: number;
};

function countBlocks(srt: string) {
  return srt.trim()
    ? srt.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split(/\n[ \t]*\n+/).filter(b => b.trim()).length
    : 0;
}

function downloadName(fileName: string) {
  if (!fileName) return "translated-burmese.srt";
  const base = fileName.toLowerCase().endsWith(".srt") ? fileName.slice(0, -4) : fileName;
  return `${base}.burmese.srt`;
}

function cx(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function formatElapsedTime(totalSeconds: number) {
  const safeTotal = Math.max(0, totalSeconds);
  const hours = Math.floor(safeTotal / 3600);
  const minutes = Math.floor((safeTotal % 3600) / 60);
  const seconds = safeTotal % 60;

  const hourLabel = hours === 1 ? "hr" : "hrs";
  const minuteLabel = minutes === 1 ? "min" : "mins";
  const secondLabel = seconds === 1 ? "sec" : "secs";

  if (hours > 0) return `${hours} ${hourLabel} ${minutes} ${minuteLabel} ${seconds} ${secondLabel}`;
  if (minutes > 0) return `${minutes} ${minuteLabel} ${seconds} ${secondLabel}`;
  return `${seconds} ${secondLabel}`;
}

function getElapsedTimeLabel({
  elapsedSeconds,
  error,
  isTranslating,
  progress
}: {
  elapsedSeconds: number;
  error: string;
  isTranslating: boolean;
  progress: number;
}) {
  const formatted = formatElapsedTime(elapsedSeconds);
  if (isTranslating) return `Elapsed time: ${formatted}`;
  if (elapsedSeconds > 0 && error) return `Elapsed time before failure: ${formatted}`;
  if (progress === 100) return `Completed in: ${formatted}`;
  return `Elapsed time: ${formatted}`;
}

type FeatureCardItem = {
  title: string;
  copy: string;
  Icon: LucideIcon;
};

const featureCards: FeatureCardItem[] = [
  { title: "Preserve SRT Timing", copy: "Keeps indexes and timestamps unchanged.", Icon: FileCheck2 },
  { title: "Translate In Chunks", copy: "Handles long subtitle files without sending one massive request.", Icon: Layers3 },
  { title: "Live Progress", copy: "Shows percentage progress while long files translate.", Icon: Gauge },
  { title: "Copy Output", copy: "Copy the completed Burmese SRT instantly.", Icon: ClipboardCopy },
  { title: "Download File", copy: "Save translated subtitles as a .srt file.", Icon: Download },
  { title: "Local API Ready", copy: "Works with the free local FastAPI translation server.", Icon: CheckCircle2 }
];

export default function Home() {
  const [inputSrt, setInputSrt] = useState("");
  const [outputSrt, setOutputSrt] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [copied, setCopied] = useState(false);
  const [blockCount, setBlockCount] = useState<number | null>(null);
  const [chunkCount, setChunkCount] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("Ready to translate");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [translationStartedAt, setTranslationStartedAt] = useState<number | null>(null);
  const translatorRef = useRef<HTMLElement | null>(null);
  const approxBlocks = useMemo(() => countBlocks(inputSrt), [inputSrt]);

  function scrollToTranslator() {
    translatorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function setProgressMonotonic(next: number) {
    setProgress(previous => Math.max(previous, Math.min(100, Math.max(0, next))));
  }

  function stopTranslationTimer(startedAt: number | null = translationStartedAt) {
    if (startedAt !== null) {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }
    setTranslationStartedAt(null);
    setIsTranslating(false);
  }

  useEffect(() => {
    if (!isTranslating || translationStartedAt === null) return;

    const updateElapsedTime = () => {
      setElapsedSeconds(Math.floor((Date.now() - translationStartedAt) / 1000));
    };

    updateElapsedTime();
    const timerId = window.setInterval(updateElapsedTime, 1000);

    return () => {
      window.clearInterval(timerId);
    };
  }, [isTranslating, translationStartedAt]);

  async function handleTranslate() {
    if (!inputSrt.trim()) {
      setError("Please paste or upload an SRT file first.");
      return;
    }

    const startedAt = Date.now();
    setElapsedSeconds(0);
    setTranslationStartedAt(startedAt);
    setIsTranslating(true);
    setError("");
    setOutputSrt("");
    setCopied(false);
    setBlockCount(null);
    setChunkCount(null);
    setProgress(0);
    setStatus("Reading subtitle blocks...");

    try {
      const response = await fetch("/api/translate/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ srt: inputSrt })
      });

      if (!response.body) {
        throw new Error("The translation stream could not be opened.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let completed = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as StreamEvent;
          const nextPercent = typeof event.percent === "number" ? event.percent : progress;
          setProgressMonotonic(nextPercent);
          if (event.message) setStatus(event.message);
          if (typeof event.blockCount === "number") setBlockCount(event.blockCount);
          if (typeof event.chunkCount === "number") setChunkCount(event.chunkCount);

          if (event.type === "error") {
            throw new Error(event.message || "Translation failed. Please check that the local translation server is running, then try again.");
          }

          if (event.type === "complete") {
            if (!event.translatedSrt) throw new Error("The server did not return translated SRT output.");
            setOutputSrt(event.translatedSrt);
            setProgress(100);
            setStatus("Translation complete - 100%");
            completed = true;
          }
        }
      }

      if (buffer.trim()) {
        const event = JSON.parse(buffer) as StreamEvent;
        if (typeof event.percent === "number") setProgressMonotonic(event.percent);
        if (event.message) setStatus(event.message);
        if (typeof event.blockCount === "number") setBlockCount(event.blockCount);
        if (typeof event.chunkCount === "number") setChunkCount(event.chunkCount);
        if (event.type === "error") throw new Error(event.message || "Translation failed. Please check that the local translation server is running, then try again.");
        if (event.type === "complete" && event.translatedSrt) {
          setOutputSrt(event.translatedSrt);
          setProgress(100);
          setStatus("Translation complete - 100%");
          completed = true;
        }
      }

      if (!completed) {
        throw new Error("Translation ended before the Burmese SRT was ready.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Translation failed. Please check that the local translation server is running, then try again.");
      setStatus("Translation failed. Please check that the local translation server is running, then try again.");
    } finally {
      stopTranslationTimer(startedAt);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".srt")) {
      setError("Please choose a .srt file.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setError("Could not read the selected file.");
      event.target.value = "";
    };
    reader.onload = () => {
      setInputSrt(typeof reader.result === "string" ? reader.result : "");
      setFileName(file.name);
      setOutputSrt("");
      setError("");
      setCopied(false);
      setBlockCount(null);
      setChunkCount(null);
      setProgress(0);
      setStatus("Ready to translate");
      setElapsedSeconds(0);
      setTranslationStartedAt(null);
      event.target.value = "";
    };
    reader.readAsText(file, "utf-8");
  }

  function handleTrySample() {
    setInputSrt(SAMPLE_SRT);
    setFileName("sample-test.srt");
    setOutputSrt("");
    setError("");
    setCopied(false);
    setBlockCount(null);
    setChunkCount(null);
    setProgress(0);
    setStatus("Ready to translate");
    setElapsedSeconds(0);
    setTranslationStartedAt(null);
    scrollToTranslator();
  }

  function handleClear() {
    setInputSrt("");
    setOutputSrt("");
    setFileName("");
    setError("");
    setCopied(false);
    setBlockCount(null);
    setChunkCount(null);
    setProgress(0);
    setStatus("Ready to translate");
    setIsTranslating(false);
    setTranslationStartedAt(null);
    setElapsedSeconds(0);
  }

  async function handleCopy() {
    if (!outputSrt) return;
    try {
      await navigator.clipboard.writeText(outputSrt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy output. Please select the text and copy manually.");
    }
  }

  function handleDownload() {
    if (!outputSrt) return;
    const blob = new Blob([outputSrt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = downloadName(fileName);
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  const progressVisible = isTranslating || progress > 0 || Boolean(outputSrt) || Boolean(error);
  const timerVisible = isTranslating || elapsedSeconds > 0 || progress === 100;
  const elapsedTimeLabel = getElapsedTimeLabel({ elapsedSeconds, error, isTranslating, progress });

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#f8faf9] p-0 text-[#172022]">
      <div className="w-full">
        <nav className="w-full bg-[#f8faf9]">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-10">
          <a href="#home" className="inline-flex shrink-0 items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#073f42] focus-visible:ring-offset-4" aria-label="SRTBurma home">
            <Image src="/branding/srtburma-logo.png" alt="SRTBurma Subtitle Translator" width={260} height={90} priority className="block h-9 w-auto max-w-[170px] object-contain sm:h-11 sm:max-w-[230px]" />
          </a>
          <div className="hidden items-center gap-8 text-sm font-medium text-[#5f6b6d] lg:flex">
            <a className="hover:text-[#073f42]" href="#home">Home</a>
            <a className="hover:text-[#073f42]" href="#translator">Translator</a>
            <a className="hover:text-[#073f42]" href="#features">Features</a>
            <a className="hover:text-[#073f42]" href="#workflow">Workflow</a>
          </div>
          <button onClick={scrollToTranslator} className="rounded-full bg-[#073f42] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0e4a4d] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#073f42] focus-visible:ring-offset-4 sm:px-5">
            Start Translating
          </button>
          </div>
        </nav>

        <section id="home" className="w-full bg-[#f8faf9]">
          <div className="mx-auto w-full max-w-7xl px-5 pb-14 pt-10 text-center sm:px-8 lg:px-10 lg:pb-20 lg:pt-16">
          <h1 className="mx-auto max-w-5xl text-4xl font-semibold leading-[1.08] tracking-normal text-[#172022] sm:text-6xl lg:text-7xl">
            Translate SRT Subtitles to <span className="text-[#073f42]">Natural Burmese</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-[#6c7678] sm:text-lg">
            Convert English subtitle files into Burmese while keeping every timestamp, index, and subtitle block in place.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button onClick={scrollToTranslator} className="rounded-full bg-[#073f42] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0e4a4d] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#073f42] focus-visible:ring-offset-4">
              Start Translating
            </button>
            <button onClick={handleTrySample} className="rounded-full border border-[rgba(8,61,63,0.16)] bg-white px-6 py-3 text-sm font-semibold text-[#073f42] transition hover:bg-[#eef5f2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#073f42] focus-visible:ring-offset-4">
              Try Sample SRT
            </button>
          </div>
          <div className="mt-7 flex flex-wrap justify-center gap-3 text-sm font-medium text-[#516063]">
            <span className="rounded-full bg-white px-4 py-2 shadow-sm">Local-first workflow</span>
            <span className="rounded-full bg-white px-4 py-2 shadow-sm">Free workflow</span>
            <span className="rounded-full bg-white px-4 py-2 shadow-sm">SRT structure preserved</span>
          </div>

          <div className="mt-12 grid gap-4 text-left sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-[2fr_repeat(4,minmax(0,1fr))]">
            <div className="relative min-h-60 overflow-hidden rounded-[24px] bg-white shadow-sm sm:col-span-2 xl:col-span-1">
              <Image src="/images/subtitle-workspace.jpg" alt="Laptop workspace for subtitle translation" fill sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 40vw" className="object-cover" />
            </div>
            <StatCard tone="dark" value="100%" label="Timestamps preserved" />
            <StatCard tone="light" value="Full movie" label="SRT support" />
            <StatCard tone="green" value="Live" label="Progress tracking" />
            <div className="min-h-60 rounded-[24px] bg-[#0e4a4d] p-6 text-white shadow-sm">
              <p className="text-sm text-[#d9ffb3]">Clean Output</p>
              <p className="mt-4 text-2xl font-semibold leading-tight">Copy or download Burmese SRT</p>
            </div>
          </div>
          </div>
        </section>

        <section id="features" className="bg-[#073f42] px-5 py-16 text-white sm:px-8 lg:px-10 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#d9ffb3]">Features</p>
              <h2 className="mt-4 text-3xl font-semibold sm:text-5xl">Fast and Structured Subtitle Translation</h2>
              <p className="mt-5 text-base leading-8 text-white/70">
                Everything is built around keeping your subtitle timing clean while translating dialogue into readable Burmese.
              </p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featureCards.map(({ title, copy, Icon }) => (
                <article key={title} className="rounded-[20px] bg-[#124f52] p-6 shadow-sm">
                  <div className="flex items-start justify-between gap-4">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#d9ffb3] text-[#073f42]">
                      <Icon size={20} strokeWidth={2} aria-hidden={true} />
                    </div>
                    <ArrowUpRight className="shrink-0 text-[#d9ffb3] opacity-90" size={20} strokeWidth={2} aria-hidden={true} />
                  </div>
                  <h3 className="mt-6 text-xl font-semibold">{title}</h3>
                  <p className="mt-3 text-sm leading-7 text-white/70">{copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="translator" ref={translatorRef} className="scroll-mt-6 px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#0e4a4d]">Translator</p>
                <h2 className="mt-3 text-3xl font-semibold text-[#172022] sm:text-5xl">Paste, translate, export</h2>
              </div>
              <p className="max-w-xl text-sm leading-7 text-[#6c7678]">
                Numbers and timestamps stay untouched. Only subtitle dialogue is translated.
              </p>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-[24px] border border-[rgba(8,61,63,0.12)] bg-white p-5 shadow-sm">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <label htmlFor="file-upload" className="inline-flex cursor-pointer items-center justify-center rounded-full border border-[rgba(8,61,63,0.16)] bg-[#f8faf9] px-5 py-3 text-sm font-semibold text-[#073f42] transition hover:bg-[#eef5f2] focus-within:outline-none focus-within:ring-2 focus-within:ring-[#073f42] focus-within:ring-offset-4">
                    Upload .srt File
                    <input id="file-upload" type="file" accept=".srt" className="sr-only" onChange={handleFileChange} disabled={isTranslating} />
                  </label>
                  <div className="text-sm text-[#6c7678]">
                    {fileName ? <span className="font-medium text-[#172022]">Selected: {fileName}</span> : "Paste text or choose a subtitle file"}
                  </div>
                </div>

                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <Metric label="Characters" value={inputSrt.length.toLocaleString()} />
                  <Metric label="Detected subtitle blocks" value={approxBlocks.toLocaleString()} />
                </div>

                <label htmlFor="input-srt" className="mt-5 block text-sm font-semibold text-[#172022]">Paste or upload SRT</label>
                <textarea
                  id="input-srt"
                  value={inputSrt}
                  onChange={(event) => {
                    setInputSrt(event.target.value);
                    setError("");
                    setProgress(0);
                    setStatus("Ready to translate");
                  }}
                  placeholder={"1\n00:00:01,000 --> 00:00:03,000\nHello everyone, welcome back."}
                  rows={18}
                  className="mt-3 w-full resize-y rounded-[18px] border border-[rgba(8,61,63,0.16)] bg-[#fbfdfc] p-4 font-mono text-sm leading-6 text-[#172022] shadow-inner outline-none transition placeholder:text-[#9aa4a6] focus:border-[#073f42] focus:ring-2 focus:ring-[#073f42]"
                  disabled={isTranslating}
                />

                <div className="mt-4 flex flex-wrap gap-3">
                  <button onClick={handleTrySample} disabled={isTranslating} className="rounded-full border border-[rgba(8,61,63,0.16)] bg-white px-5 py-2.5 text-sm font-semibold text-[#073f42] transition hover:bg-[#eef5f2] disabled:cursor-not-allowed disabled:opacity-60">Try Sample</button>
                  <button onClick={handleClear} disabled={isTranslating} className="rounded-full border border-[rgba(8,61,63,0.16)] bg-white px-5 py-2.5 text-sm font-semibold text-[#073f42] transition hover:bg-[#eef5f2] disabled:cursor-not-allowed disabled:opacity-60">Clear</button>
                  <button onClick={handleTranslate} disabled={isTranslating || !inputSrt.trim()} className="rounded-full bg-[#073f42] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0e4a4d] disabled:cursor-not-allowed disabled:opacity-60">
                    {isTranslating ? "Translating..." : "Translate to Burmese"}
                  </button>
                </div>

                {progressVisible ? (
                  <div className="mt-5 rounded-[18px] bg-[#eef5f2] p-4">
                    <div className="mb-2 flex items-center justify-between gap-4 text-sm font-semibold text-[#172022]">
                      <span>Translation progress</span>
                      <span>{progress}%</span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Translation progress">
                      <div className="h-full rounded-full bg-[#073f42] transition-all duration-300" style={{ width: `${progress}%` }} />
                    </div>
                    <p className="mt-3 text-sm leading-6 text-[#516063]" aria-live="polite">{status}</p>
                    {timerVisible ? <div className="mt-2 flex items-center gap-2 text-sm font-medium leading-6 text-[#6c7678] [font-variant-numeric:tabular-nums]"><Clock3 size={16} strokeWidth={2} aria-hidden={true} /><span>{elapsedTimeLabel}</span></div> : null}
                    {chunkCount ? <p className="mt-1 text-xs text-[#6c7678]">Chunks: {chunkCount.toLocaleString()}</p> : null}
                  </div>
                ) : null}
                <div className="mt-4"><ErrorAlert message={error} /></div>
              </section>

              <section className="rounded-[24px] border border-[rgba(8,61,63,0.12)] bg-white p-5 shadow-sm">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <h3 className="text-xl font-semibold text-[#172022]">Burmese SRT Output</h3>
                    <p className="mt-1 text-sm text-[#6c7678]">{blockCount !== null ? `Translated ${blockCount.toLocaleString()} subtitle blocks.` : "Your translated Burmese SRT will appear here."}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={handleCopy} disabled={!outputSrt || isTranslating} className="rounded-full border border-[rgba(8,61,63,0.16)] bg-white px-4 py-2 text-sm font-semibold text-[#073f42] transition hover:bg-[#eef5f2] disabled:cursor-not-allowed disabled:opacity-60">{copied ? "Copied!" : "Copy Output"}</button>
                    <button onClick={handleDownload} disabled={!outputSrt || isTranslating} className="rounded-full bg-[#d9ffb3] px-4 py-2 text-sm font-semibold text-[#073f42] transition hover:bg-[#ccf7a2] disabled:cursor-not-allowed disabled:opacity-60">Download .srt</button>
                  </div>
                </div>
                <label htmlFor="output-srt" className="sr-only">Burmese SRT Output</label>
                <textarea id="output-srt" value={outputSrt} readOnly placeholder="Your translated Burmese SRT will appear here." rows={24} className="mt-5 w-full resize-y overflow-wrap-anywhere rounded-[18px] border border-[rgba(8,61,63,0.16)] bg-[#fbfdfc] p-4 font-mono text-sm leading-6 text-[#172022] shadow-inner outline-none placeholder:text-[#9aa4a6]" />
              </section>
            </div>
          </div>
        </section>

        <section className="bg-white px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-2 lg:items-center">
            <div className="rounded-[28px] bg-[#eef5f2] p-6 shadow-sm">
              <div className="rounded-[22px] bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-sm text-[#6c7678]"><span>Subtitle dashboard</span><span>{progress}%</span></div>
                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <Metric label="Total blocks" value={(blockCount ?? approxBlocks).toLocaleString()} />
                  <Metric label="Translated" value={outputSrt ? (blockCount ?? approxBlocks).toLocaleString() : "0"} />
                  <Metric label="Progress" value={`${progress}%`} />
                </div>
                <div className="mt-6 space-y-3">
                  {[72, 54, 88, progress || 32].map((value, index) => <div key={index} className="h-3 overflow-hidden rounded-full bg-[#eef5f2]"><div className="h-full rounded-full bg-[#073f42]" style={{ width: `${value}%` }} /></div>)}
                </div>
              </div>
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#0e4a4d]">Benefits</p>
              <h2 className="mt-3 text-3xl font-semibold sm:text-5xl">Better Subtitle Workflow for Burmese Videos</h2>
              <div className="mt-8 space-y-5">
                <Benefit title="Keep timing accurate" copy="Your video editor can reuse the output without fixing timestamps." />
                <Benefit title="Translate long files with confidence" copy="Progress updates show the app is still working." />
                <Benefit title="Export ready-to-use SRT" copy="Copy or download the final Burmese subtitle file." />
              </div>
            </div>
          </div>
        </section>

        <section id="workflow" className="bg-[#070d0f] px-5 py-16 text-white sm:px-8 lg:px-10 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#d9ffb3]">Workflow</p>
              <h2 className="mt-3 text-3xl font-semibold sm:text-5xl">A Simple Local Translation Workflow</h2>
              <p className="mt-5 text-base leading-8 text-white/65">Designed for creators who want Burmese subtitles with a local-first workflow.</p>
            </div>
            <div className="mt-10 grid gap-4 lg:grid-cols-3">
              <WorkflowCard step="1" title="Paste or Upload" copy="Add your English SRT file." />
              <WorkflowCard step="2" title="Translate Locally" copy="The local API processes subtitle text in chunks." />
              <WorkflowCard step="3" title="Export Burmese SRT" copy="Copy or download the completed subtitle file." wide />
            </div>
          </div>
        </section>

        <section className="bg-white px-5 py-16 sm:px-8 lg:px-10 lg:py-20">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#0e4a4d]">Compatibility</p>
              <h2 className="mt-3 text-3xl font-semibold sm:text-5xl">Works With Your Video Editing Flow</h2>
              <p className="mt-5 max-w-xl text-base leading-8 text-[#6c7678]">Export the translated SRT and import it into tools like Premiere Pro, CapCut, DaVinci Resolve, YouTube Studio, or any editor that supports subtitles.</p>
              <button onClick={scrollToTranslator} className="mt-8 rounded-full bg-[#073f42] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0e4a4d] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#073f42] focus-visible:ring-offset-4">Start Translating</button>
            </div>
            <div className="rounded-[28px] bg-[#d9ffb3] p-6">
              <div className="grid gap-3 sm:grid-cols-2">
                {["YouTube", "CapCut", "Premiere", "DaVinci", "SRT", "Burmese"].map(chip => <span key={chip} className="rounded-full bg-white px-5 py-4 text-center text-sm font-semibold text-[#073f42] shadow-sm">{chip}</span>)}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-[#073f42] px-5 py-14 text-white sm:px-8 lg:px-10">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-3xl font-semibold sm:text-4xl">Ready to Create Burmese Subtitles?</h2>
              <p className="mt-3 text-white/70">Paste your SRT, watch the progress, and export a clean Burmese subtitle file.</p>
            </div>
            <button onClick={scrollToTranslator} className="w-fit rounded-full bg-[#d9ffb3] px-6 py-3 text-sm font-semibold text-[#073f42] transition hover:bg-[#ccf7a2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d9ffb3] focus-visible:ring-offset-4 focus-visible:ring-offset-[#073f42]">Translate Now</button>
          </div>
        </section>

        <footer className="bg-[#070d0f] px-5 py-12 text-white sm:px-8 lg:px-10">
          <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-4">
            <div>
              <a href="#home" className="inline-flex rounded-[14px] bg-white px-4 py-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d9ffb3] focus-visible:ring-offset-4 focus-visible:ring-offset-[#070d0f]" aria-label="SRTBurma home">
                <Image src="/branding/srtburma-logo.png" alt="SRTBurma Subtitle Translator" width={280} height={100} className="block h-14 w-auto max-w-[250px] object-contain" />
              </a>
              <p className="mt-4 text-sm leading-7 text-white/60">Local-first English to Burmese subtitle translation for creators, editors, and students.</p>
            </div>
            <FooterColumn title="Product" links={["Translator", "Features", "Workflow"]} />
            <FooterColumn title="Resources" links={["Sample SRT", "Local API", "README"]} />
            <div>
              <h3 className="text-sm font-semibold text-white">Contact</h3>
              <p className="mt-4 text-sm leading-7 text-white/60">Use the local project README for setup notes and troubleshooting.</p>
            </div>
          </div>
          <div className="mx-auto mt-10 max-w-7xl border-t border-white/10 pt-6 text-sm text-white/50">2026 SRTBurma. Built for local subtitle translation.</div>
        </footer>
      </div>
    </main>
  );
}

function StatCard({ tone, value, label }: { tone: "dark" | "light" | "green"; value: string; label: string }) {
  return (
    <div className={cx("min-h-60 rounded-[24px] p-6 shadow-sm", tone === "dark" && "bg-[#073f42] text-white", tone === "light" && "bg-white text-[#172022]", tone === "green" && "bg-[#d9ffb3] text-[#073f42]")}>
      <p className="text-3xl font-semibold leading-tight">{value}</p>
      <p className={cx("mt-4 text-sm leading-6", tone === "dark" ? "text-white/70" : "text-[#516063]")}>{label}</p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-[16px] bg-[#eef5f2] p-4"><p className="text-xs font-medium uppercase tracking-[0.12em] text-[#6c7678]">{label}</p><p className="mt-2 text-xl font-semibold text-[#172022] break-words">{value}</p></div>;
}

function Benefit({ title, copy }: { title: string; copy: string }) {
  return <div className="flex gap-4"><span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#073f42] text-[#d9ffb3]"><Check size={16} strokeWidth={3} aria-hidden={true} /></span><div><h3 className="font-semibold text-[#172022]">{title}</h3><p className="mt-1 text-sm leading-7 text-[#6c7678]">{copy}</p></div></div>;
}

function WorkflowCard({ step, title, copy, wide = false }: { step: string; title: string; copy: string; wide?: boolean }) {
  return <article className={cx("rounded-[24px] border border-white/10 bg-white/5 p-6", wide && "lg:col-span-1")}><span className="grid h-10 w-10 place-items-center rounded-full bg-[#d9ffb3] text-sm font-bold text-[#073f42]">{step}</span><h3 className="mt-6 text-xl font-semibold">{title}</h3><p className="mt-3 text-sm leading-7 text-white/60">{copy}</p></article>;
}

function FooterColumn({ title, links }: { title: string; links: string[] }) {
  return <div><h3 className="text-sm font-semibold text-white">{title}</h3><div className="mt-4 space-y-3">{links.map(link => <a key={link} href={link === "Translator" ? "#translator" : link === "Features" ? "#features" : link === "Workflow" ? "#workflow" : "#home"} className="block text-sm text-white/60 hover:text-white">{link}</a>)}</div></div>;
}













