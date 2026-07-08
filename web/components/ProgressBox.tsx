export function ProgressBox({ show }: { show: boolean }) {
  if (!show) return null;
  return <div aria-live="polite" className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900"><p className="font-semibold">Translating subtitles into Burmese...</p><p className="mt-1">Please wait. Long SRT files and local CPU translation can take time.</p></div>;
}
