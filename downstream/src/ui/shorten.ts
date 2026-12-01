/**
 * The first idea of a passage, for screens that show one thought before "Learn more". Takes the
 * first sentence; if that is long, stops at its first colon, semicolon or dash.
 */
export function firstIdea(text: string, maxWords = 24): string {
  const sentence = /^.*?[.!?](?=\s|$)/s.exec(text)?.[0] ?? text;
  if (sentence.split(/\s+/).length <= maxWords) return sentence;
  const cut = /^(.{24,}?)(?::|;| — )/s.exec(sentence)?.[1];
  return cut ? `${cut.trim()}.` : sentence;
}
