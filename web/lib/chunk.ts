import type { SubtitleBlock } from "./srt";
import { readPositiveIntegerEnv } from "./validators";

export type IndexedSubtitleBlock = SubtitleBlock & { originalIndex: number };
export type SubtitleChunk = {
  chunkIndex: number;
  startIndex: number;
  blocks: IndexedSubtitleBlock[];
  characterCount: number;
};

export function chunkSubtitleBlocks(
  blocks: SubtitleBlock[],
  options?: { maxBlocks?: number; maxCharacters?: number }
): SubtitleChunk[] {
  const maxBlocks = options?.maxBlocks ?? readPositiveIntegerEnv("MAX_BLOCKS_PER_CHUNK", 10);
  const maxCharacters = options?.maxCharacters ?? readPositiveIntegerEnv("MAX_CHARS_PER_CHUNK", 1500);
  const chunks: SubtitleChunk[] = [];
  let current: IndexedSubtitleBlock[] = [];
  let chars = 0;

  const push = () => {
    if (!current.length) return;
    chunks.push({
      chunkIndex: chunks.length,
      startIndex: current[0].originalIndex,
      blocks: current,
      characterCount: chars
    });
    current = [];
    chars = 0;
  };

  for (let originalIndex = 0; originalIndex < blocks.length; originalIndex += 1) {
    const block = blocks[originalIndex];
    const len = block.text.length;
    if (current.length >= maxBlocks || (current.length > 0 && chars + len > maxCharacters)) {
      push();
    }
    current.push({ ...block, originalIndex });
    chars += len;
  }

  push();
  return chunks;
}
