export function applyPronunciationDictionary(text: string, dictionary: unknown): string {
  if (!Array.isArray(dictionary)) return text;

  for (const entry of dictionary) {
    if (typeof entry?.originalWord !== 'string' || !entry.originalWord ||
        typeof entry?.phoneticSub !== 'string' || !entry.phoneticSub) continue;

    const escaped = entry.originalWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const word = '[\\p{L}\\p{M}\\p{N}\\p{Pc}\\u200C\\u200D]';
    const regex = new RegExp(`(?<!${word})${escaped}(?!${word})`, 'giu');
    text = text.replace(regex, () => entry.phoneticSub);
  }
  return text;
}
