import { FriendlyError, validateProviderConfig } from "../validators";
import { createClaudeProvider } from "./claudeProvider";
import { createLocalProvider } from "./localProvider";
import { createMockProvider } from "./mockProvider";

export type ProviderName = "mock" | "local" | "claude";
export type TranslationInput = { id: string; text: string };
export type TranslationOutput = { id: string; translation: string };
export type TranslationProvider = { name: ProviderName; translate(inputs: TranslationInput[]): Promise<TranslationOutput[]> };

export function getProviderName(): ProviderName {
  const p = (process.env.TRANSLATION_PROVIDER ?? "local").trim().toLowerCase();
  if (p === "mock" || p === "local" || p === "claude") return p;
  throw new FriendlyError("Translation provider is not configured correctly.", 500);
}

export function getTranslationProvider(): TranslationProvider {
  const p = getProviderName();
  validateProviderConfig(p);
  if (p === "local") return createLocalProvider();
  if (p === "claude") return createClaudeProvider();
  return createMockProvider();
}
