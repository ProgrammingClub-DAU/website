/**
 * Elementary cellular automata, Wolfram's numbering: each cell looks at itself and
 * its two neighbours, and the rule's bits say what it becomes.
 */

/** Rules that grow something with a shape from a few live cells. */
const RULES = [18, 22, 30, 45, 54, 60, 73, 90, 110, 126, 150, 182];

export function nextLine(line: Uint8Array, rule: number): Uint8Array<ArrayBuffer> {
  const n = line.length;
  return Uint8Array.from(line, (_, x) => (rule >> ((line[(x + n - 1) % n] << 2) | (line[x] << 1) | line[(x + 1) % n])) & 1);
}

/** FNV-1a: the same text always gives the same number. */
export function hashOf(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
}

/** The rule that belongs to a piece of text. */
export function ruleOf(text: string): number {
  return RULES[hashOf(text) % RULES.length];
}
