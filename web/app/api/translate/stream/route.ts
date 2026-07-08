import { chunkSubtitleBlocks } from "@/lib/chunk";
import { getTranslationProvider } from "@/lib/providers";
import { buildSrtFromTranslations, parseSrt } from "@/lib/srt";
import {
  FriendlyError,
  readPositiveIntegerEnv,
  toFriendlyError,
  validateSrtInput,
  validateTranslationCount
} from "@/lib/validators";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StreamEvent = {
  type: "start" | "progress" | "complete" | "error";
  percent: number;
  message: string;
  translatedSrt?: string;
  blockCount?: number;
  provider?: string;
  chunkCount?: number;
};

function friendlyStreamMessage(error: unknown) {
  const friendly = toFriendlyError(error);
  const message = friendly.message.toLowerCase();

  if (friendly.statusCode === 502 || message.includes("fetch") || message.includes("local translation api")) {
    return "Translation failed. Please check that the local translation server is running, then try again.";
  }
  if (friendly.statusCode === 503 || message.includes("not loaded") || message.includes("loading")) {
    return "Local translation server is starting. Please wait for the model to finish loading.";
  }

  return friendly.message;
}

export async function POST(request: Request) {
  const encoder = new TextEncoder();
  let lastPercent = 0;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent) => {
        const percent = Math.max(lastPercent, Math.min(100, event.percent));
        lastPercent = percent;
        controller.enqueue(encoder.encode(JSON.stringify({ ...event, percent }) + "\n"));
      };

      try {
        send({ type: "start", percent: 0, message: "Reading subtitle blocks..." });

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          throw new FriendlyError("Request body must be valid JSON.", 400);
        }

        const srt = (body as { srt?: unknown })?.srt;
        validateSrtInput(srt, readPositiveIntegerEnv("MAX_SRT_CHARACTERS", 1000000));

        const blocks = parseSrt(srt);
        send({ type: "progress", percent: 1, message: `Parsed ${blocks.length.toLocaleString()} subtitle blocks.` });

        const chunks = chunkSubtitleBlocks(blocks, {
          maxBlocks: readPositiveIntegerEnv("MAX_BLOCKS_PER_CHUNK", 10),
          maxCharacters: readPositiveIntegerEnv("MAX_CHARS_PER_CHUNK", 1500)
        });

        if (chunks.length === 0) {
          throw new FriendlyError("No subtitle blocks were found.", 400);
        }

        const provider = getTranslationProvider();
        const translatedTexts = new Array<string>(blocks.length);
        send({
          type: "progress",
          percent: 2,
          message: `Created ${chunks.length.toLocaleString()} safe translation chunks.`,
          blockCount: blocks.length,
          chunkCount: chunks.length,
          provider: provider.name
        });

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

          const completedChunks = chunk.chunkIndex + 1;
          const percent = Math.min(95, Math.max(2, Math.floor((completedChunks / chunks.length) * 95)));
          send({
            type: "progress",
            percent,
            message: `Translating chunk ${completedChunks.toLocaleString()} of ${chunks.length.toLocaleString()}...`,
            blockCount: blocks.length,
            chunkCount: chunks.length,
            provider: provider.name
          });
        }

        if (translatedTexts.some(t => typeof t !== "string")) {
          throw new FriendlyError("A subtitle block is missing its translation.", 502);
        }

        send({ type: "progress", percent: 96, message: "Building Burmese SRT..." });
        const translatedSrt = buildSrtFromTranslations(blocks, translatedTexts);
        send({ type: "complete", percent: 100, message: "Translation complete", translatedSrt, blockCount: blocks.length, provider: provider.name, chunkCount: chunks.length });
      } catch (error) {
        console.error("Streaming translation route error:", error);
        send({ type: "error", percent: lastPercent, message: friendlyStreamMessage(error) });
      } finally {
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive"
    }
  });
}
