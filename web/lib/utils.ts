import { FriendlyError } from "./validators";
export function safeJsonParse<T>(input: string): T {
  let text = input.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  try { return JSON.parse(text) as T; } catch { const a = text.indexOf("["); const b = text.lastIndexOf("]"); if (a !== -1 && b > a) { try { return JSON.parse(text.slice(a, b + 1)) as T; } catch {} } throw new FriendlyError("Could not parse JSON from the translation provider.", 502); }
}
