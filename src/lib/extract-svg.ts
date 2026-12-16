/**
 * Finds the SVG in a model's answer, which may wrap it in prose or a code
 * block. Adds the namespace when it's missing, as images need it to display.
 */
export function extractSvg(answer: string) {
  const svg = answer.match(/<svg[\s>][\s\S]*<\/svg>/i)?.[0] ?? null;
  return svg?.replace(/^<svg(?![^>]*\sxmlns=)/i, '<svg xmlns="http://www.w3.org/2000/svg"') ?? null;
}
