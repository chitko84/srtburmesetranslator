import { FriendlyError, validateTranslationCount } from "./validators";

export type SubtitleBlock = { index: string; timestamp: string; text: string; textLines: string[]; rawBlock: string };
const TIMESTAMP = /^\d{2}:\d{2}:\d{2}[,.]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[,.]\d{3}(?:\s+.*)?$/;

function normalize(input: string) {
  return input.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function parseSrt(srt: string): SubtitleBlock[] {
  const normalized = normalize(srt).replace(/^﻿/, "");
  if (!normalized.trim()) throw new FriendlyError("Please paste or upload an SRT file first.", 400);
  
  const rawBlocks = normalized
    .split(/\n[ \t]*\n+/)
    .map(b => b.replace(/^\n+|\n+$/g, ""))
    .filter(b => b.trim().length > 0);
    
  if (rawBlocks.length === 0) throw new FriendlyError("No subtitle blocks were found.", 400);
  
  return rawBlocks.map(rawBlock => {
    const lines = rawBlock.split("\n");
    const index = (lines[0] ?? "").replace(/^﻿/, "").trim();
    const timestamp = lines[1] ?? "";
    
    if (!/^\d+$/.test(index)) throw new FriendlyError("This does not look like a valid SRT file. Please check the subtitle numbering.", 400);
    if (!TIMESTAMP.test(timestamp.trim())) throw new FriendlyError("This does not look like a valid SRT file. Please check the timestamp format.", 400);
    
    const textLines = lines.slice(2);
    if (textLines.length === 0 || textLines.every(line => !line.trim())) {
      throw new FriendlyError("One or more subtitle blocks are missing subtitle text.", 400);
    }
    
    return {
      index,
      timestamp,
      text: textLines.join("\n").trim(),
      textLines,
      rawBlock
    };
  });
}

export function buildSrtFromTranslations(blocks: SubtitleBlock[], translatedTexts: string[]): string {
  validateTranslationCount(blocks.length, translatedTexts.length);
  return blocks
    .map((block, i) => `${block.index}\n${block.timestamp}\n${normalize(translatedTexts[i] ?? "").trim()}`)
    .join("\n\n") + "\n";
}
