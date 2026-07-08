export function ErrorAlert({ message }: { message: string }) {
  if (!message) return null;
  return <div role="alert" aria-live="assertive" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><p className="font-semibold">Error</p><p className="mt-1">{message}</p></div>;
}
