import Anthropic from "@anthropic-ai/sdk";
import { safeJsonParse } from "../utils";
import { FriendlyError } from "../validators";
import type { TranslationInput, TranslationOutput, TranslationProvider } from "./index";

type ClaudeJsonOutput = Array<{ id: string; translation: string }>;

function buildPrompt(inputs: TranslationInput[]): string {
  return `You are a professional subtitle translator. Translate the subtitle texts from English into natural Burmese. Return valid JSON only. Preserve each id exactly. Translate only the text field. Keep names, brands, titles, URLs, hashtags, and technical terms in English when natural. Keep Burmese natural, clear, concise, and subtitle-friendly. Do not add explanations.

Input JSON:
${JSON.stringify(inputs, null, 2)}

Return JSON in this exact shape:
[{"id":"same id","translation":"Burmese translation"}]`;
}

export function createClaudeProvider(): TranslationProvider {
  return {
    name: "claude",
    async translate(inputs: TranslationInput[]): Promise<TranslationOutput[]> {
      const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
      const model = process.env.CLAUDE_MODEL?.trim() || "claude-sonnet-4-5";
      if (!apiKey) {
        throw new FriendlyError("Anthropic API key is missing. Please set ANTHROPIC_API_KEY or switch to mock/local mode.", 500);
      }
      
      const anthropic = new Anthropic({ apiKey });
      const message = await anthropic.messages.create({
        model,
        max_tokens: 4096,
        temperature: 0.2,
        messages: [{ role: "user", content: buildPrompt(inputs) }]
      });
      
      const text = message.content
        .filter(block => block.type === "text")
        .map(block => block.text)
        .join("\n")
        .trim();
        
      const parsed = safeJsonParse<ClaudeJsonOutput>(text);
      const map = new Map<string, string>();
      
      for (const item of parsed) {
        if (!item || typeof item.id !== "string" || typeof item.translation !== "string") {
          throw new FriendlyError("Claude returned an invalid translation response.", 502);
        }
        map.set(item.id, item.translation);
      }
      
      return inputs.map(input => {
        const translation = map.get(input.id);
        if (typeof translation !== "string") {
          throw new FriendlyError("Claude returned the wrong number of translations.", 502);
        }
        return { id: input.id, translation };
      });
    }
  };
}
