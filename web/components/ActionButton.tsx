import type { ButtonHTMLAttributes, ReactNode } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { children: ReactNode; variant?: "primary" | "secondary" };

export function ActionButton({ children, variant = "primary", className = "", type, disabled, ...props }: Props) {
  const base = "inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
  const style = variant === "primary" ? "bg-indigo-600 text-white hover:bg-indigo-700 focus:ring-indigo-500" : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 focus:ring-indigo-500";
  return <button type={type ?? "button"} disabled={disabled} className={`${base} ${style} ${className}`} {...props}>{children}</button>;
}
