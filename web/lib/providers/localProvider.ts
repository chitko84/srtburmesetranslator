import { FriendlyError } from "../validators";
import type { TranslationInput, TranslationOutput, TranslationProvider } from "./index";

type LocalApiResponse = { translations?: unknown; detail?: unknown };
const TIMEOUT_MS = 300000;

export function createLocalProvider(): TranslationProvider {
  return {
    name: "local",
    async translate(inputs: TranslationInput[]): Promise<TranslationOutput[]> {
      const apiUrl = process.env.LOCAL_TRANSLATION_API_URL?.trim();
      if (!apiUrl) throw new FriendlyError("Local translation server URL is not configured for this build.", 500);

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

      try {
        const response = await fetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ texts: inputs.map(i => i.text) }),
          signal: controller.signal
        });

        const data = await response.json().catch(() => ({})) as LocalApiResponse;

        if (!response.ok) {
          const detail = typeof data.detail === "string" ? data.detail.toLowerCase() : "";
          if (response.status === 503 || detail.includes("not loaded") || detail.includes("loading")) {
            throw new FriendlyError("Local translation server is starting. Please wait for the model to finish loading.", 503);
          }
          throw new FriendlyError("Translation failed. Please check that the local translation server is running, then try again.", 502);
        }

        const translations = data.translations;
        if (!Array.isArray(translations) || !translations.every(t => typeof t === "string")) {
          throw new FriendlyError("The local translation API returned an invalid response.", 502);
        }
        if (translations.length !== inputs.length) {
          throw new FriendlyError("The local translation API returned the wrong number of translations.", 502);
        }

        return inputs.map((input, i) => ({
          id: input.id,
          translation: translations[i] as string
        }));
      } catch (error) {
        if (error instanceof FriendlyError) throw error;
        if (error instanceof DOMException && error.name === "AbortError") {
          throw new FriendlyError("Translation failed. The local translation server took too long to respond.", 504);
        }
        throw new FriendlyError("Translation failed. Please check that the local translation server is running, then try again.", 502);
      } finally {
        clearTimeout(timeout);
      }
    }
  };
}
