export class FriendlyError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "FriendlyError";
    this.statusCode = statusCode;
  }
}

export function readPositiveIntegerEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function validateSrtInput(value: unknown, maxCharacters: number): asserts value is string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new FriendlyError("Please paste or upload an SRT file first.", 400);
  }
  if (value.length > maxCharacters) {
    throw new FriendlyError(`This SRT file is too large. The current limit is ${maxCharacters.toLocaleString()} characters.`, 413);
  }
}

export function validateProviderConfig(providerName: string): void {
  if (!["mock", "local", "claude"].includes(providerName)) {
    throw new FriendlyError("Translation provider is not configured correctly.", 500);
  }
  if (providerName === "local" && !process.env.LOCAL_TRANSLATION_API_URL?.trim()) {
    throw new FriendlyError("Local translation server URL is not configured for this build.", 500);
  }
  if (providerName === "claude" && !process.env.ANTHROPIC_API_KEY?.trim()) {
    throw new FriendlyError("This translation provider is not configured for this build.", 500);
  }
}

export function validateTranslationCount(
  expected: number,
  actual: number,
  message = "The translation provider returned the wrong number of translations."
): void {
  if (expected !== actual) throw new FriendlyError(message, 502);
}

export function toFriendlyError(error: unknown): { message: string; statusCode: number } {
  if (error instanceof FriendlyError) return { message: error.message, statusCode: error.statusCode };
  if (error instanceof Error && error.message) return { message: error.message, statusCode: 500 };
  return { message: "Something went wrong while translating the SRT file.", statusCode: 500 };
}
