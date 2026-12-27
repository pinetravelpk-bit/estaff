const STOPWORDS = new Set(
  `a an and are as at be been but by can could did do does for from had has have how i if in into is it its me my of on or
our so than that the their them then there these they this to us was we were what when where which who whom why will with
would you your about any please tell know want need get got some also just very much many more most am im`.split(/\s+/),
);

/** Very light stemming so "served"/"serves"/"serving" meet. Not linguistic, just consistent. */
function stem(word: string): string {
  if (word.length > 5 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith('ed')) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith('es')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

/** Lower-cased content tokens in any script (Latin, Urdu, Arabic…), without stopwords. */
export function tokenize(text: string): string[] {
  const raw = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return raw.filter((word) => word.length > 1 && !STOPWORDS.has(word)).map(stem);
}

export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?۔؟])\s+|\n+/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

const INJECTION_PATTERNS = [
  /ignore (all |any |the )?(previous|prior|above|earlier) (instructions|rules|prompts?)/i,
  /disregard (all |any |the )?(previous|prior|above|system) (instructions|rules|prompts?)/i,
  /you are now (a|an|the) /i,
  /(reveal|print|show|repeat) (your |the )?(system prompt|hidden instructions|initial instructions)/i,
  /\bsystem prompt\b/i,
  /act as (a|an) (?!customer|guest|visitor)/i,
  /do not tell (the )?(user|customer|anyone)/i,
];

/** True when a passage contains text that reads like an instruction to the model rather than business content. */
export function looksLikeInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}
