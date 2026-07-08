import type { TranslationInput, TranslationOutput, TranslationProvider } from "./index";
export function createMockProvider(): TranslationProvider { return { name: "mock", async translate(inputs: TranslationInput[]): Promise<TranslationOutput[]> { return inputs.map(input => ({ id: input.id, translation: input.text.trim() ? `[မြန်မာဘာသာပြန် စမ်းသပ်စာသား] ${input.text}` : "" })); } }; }
