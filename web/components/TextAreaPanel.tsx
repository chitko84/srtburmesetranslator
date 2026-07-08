import type { ReactNode } from "react";

type Props = { id: string; label: string; value: string; onChange?: (value: string) => void; placeholder?: string; readOnly?: boolean; rows?: number; footer?: ReactNode };

export function TextAreaPanel({ id, label, value, onChange, placeholder, readOnly = false, rows = 18, footer }: Props) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><label htmlFor={id} className="block text-sm font-semibold text-slate-900">{label}</label><textarea id={id} value={value} onChange={(event) => onChange?.(event.target.value)} placeholder={placeholder} readOnly={readOnly} rows={rows} className="mt-3 w-full resize-y rounded-xl border border-slate-300 bg-white p-3 font-mono text-sm leading-6 text-slate-900 shadow-inner outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500" />{footer ? <div className="mt-3 text-xs text-slate-600">{footer}</div> : null}</section>;
}
