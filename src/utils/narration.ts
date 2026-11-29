export function countNarrationWords(text?: string | null): number {
  return text?.match(/\S+/g)?.length ?? 0;
}

export function estimateNarrationSeconds(words: number, minimum: number, empty = 5): number {
  return words > 0 ? Math.max(minimum, Math.ceil(words / 2.3) + 1) : empty;
}
