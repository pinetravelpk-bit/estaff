import { splitSentences } from './text';

const TARGET = 700;
const MAX = 1000;

/**
 * Splits text into passages of roughly 700 characters on paragraph and sentence boundaries, so each
 * passage is a self-contained unit that can be retrieved and cited on its own.
 */
export function chunkText(text: string): string[] {
  const paragraphs = text
    .replace(/\r\n?/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const units: string[] = [];
  for (const paragraph of paragraphs) {
    if (paragraph.length <= MAX) {
      units.push(paragraph);
      continue;
    }
    for (const sentence of splitSentences(paragraph)) {
      // A single run-on sentence longer than MAX is cut hard so no chunk is unbounded.
      for (let i = 0; i < sentence.length; i += MAX) units.push(sentence.slice(i, i + MAX));
    }
  }

  const chunks: string[] = [];
  let current = '';
  for (const unit of units) {
    if (current && current.length + unit.length + 1 > TARGET) {
      chunks.push(current);
      current = unit;
    } else {
      current = current ? `${current}\n${unit}` : unit;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}
