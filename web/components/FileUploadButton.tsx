import type { ChangeEvent } from "react";

type Props = { onFileLoaded: (content: string, fileName: string) => void; onError: (message: string) => void };

export function FileUploadButton({ onFileLoaded, onError }: Props) {
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".srt")) { onError("Please choose a .srt file."); event.target.value = ""; return; }
    const reader = new FileReader();
    reader.onerror = () => { onError("Could not read the selected file."); event.target.value = ""; };
    reader.onload = () => { onFileLoaded(typeof reader.result === "string" ? reader.result : "", file.name); event.target.value = ""; };
    reader.readAsText(file, "utf-8");
  }
  return <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50 focus-within:outline-none focus-within:ring-2 focus-within:ring-indigo-500 focus-within:ring-offset-2">Upload .srt File<input type="file" accept=".srt" className="sr-only" onChange={handleChange} /></label>;
}
