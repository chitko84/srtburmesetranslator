import { NextResponse } from "next/server";
import { chunkSubtitleBlocks } from "@/lib/chunk";
import { getProviderName, getTranslationProvider } from "@/lib/providers";
import { buildSrtFromTranslations, parseSrt } from "@/lib/srt";
import {
  FriendlyError,
  readPositiveIntegerEnv,
  toFriendlyError,
  validateSrtInput,
  validateTranslationCount
} from "@/lib/validators";

export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json({ provider: getProviderName() });
  } catch (error) {
    const f = toFriendlyError(error);
    return NextResponse.json({ error: f.message }, { status: f.statusCode });
  }
}

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      throw new FriendlyError("Request body must be valid JSON.", 400);
    }

    const srt = (body as { srt?: unknown })?.srt;
    validateSrtInput(srt, readPositiveIntegerEnv("MAX_SRT_CHARACTERS", 1000000));

    const blocks = parseSrt(srt);
    const chunks = chunkSubtitleBlocks(blocks, {
      maxBlocks: readPositiveIntegerEnv("MAX_BLOCKS_PER_CHUNK", 10),
      maxCharacters: readPositiveIntegerEnv("MAX_CHARS_PER_CHUNK", 1500)
    });
    const provider = getTranslationProvider();
    const translatedTexts = new Array<string>(blocks.length);

    for (const chunk of chunks) {
      const inputs = chunk.blocks.map(block => ({ id: String(block.originalIndex), text: block.text }));
      const outputs = await provider.translate(inputs);
      validateTranslationCount(inputs.length, outputs.length);
      const map = new Map(outputs.map(output => [output.id, output.translation]));

      for (const input of inputs) {
        const translation = map.get(input.id);
        if (typeof translation !== "string") {
          throw new FriendlyError("The translation provider returned an invalid response.", 502);
        }
        translatedTexts[Number(input.id)] = translation;
      }
    }

    if (translatedTexts.some(t => typeof t !== "string")) {
      throw new FriendlyError("A subtitle block is missing its translation.", 502);
    }

    return NextResponse.json({
      translatedSrt: buildSrtFromTranslations(blocks, translatedTexts),
      blockCount: blocks.length,
      provider: provider.name
    });
  } catch (error) {
    console.error("Translation route error:", error);
    const f = toFriendlyError(error);
    return NextResponse.json({ error: f.message }, { status: f.statusCode });
  }
}
