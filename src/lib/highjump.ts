export type ParsedNotation =
  | { kind: "empty" }
  | { kind: "pass" }
  | { kind: "jump"; cleared: boolean; failures: number }
  | { kind: "invalid" };

const CLEARED = new Set(["o", "xo", "xxo"]);
const FAILED = new Set(["x", "xx", "xxx"]);

export function parseNotation(raw: string): ParsedNotation {
  const text = raw.trim().toLowerCase();
  if (!text) return { kind: "empty" };
  if (text === "-" || text === "p" || text === "pass") return { kind: "pass" };
  if (CLEARED.has(text)) {
    return { kind: "jump", cleared: true, failures: text.split("").filter((char) => char === "x").length };
  }
  if (FAILED.has(text)) {
    return { kind: "jump", cleared: false, failures: text.length };
  }
  return { kind: "invalid" };
}

export type JumpSummary = {
  mark: number | null;
  failAt: number;
  failTotal: number;
  attempted: boolean;
};

export function summarizeJumps(heights: number[], notations: string[]): JumpSummary {
  let best: number | null = null;
  let failAt = 0;
  let failTotal = 0;
  let consecutive = 0;
  let attempted = false;

  for (let index = 0; index < heights.length; index += 1) {
    const parsed = parseNotation(notations[index] ?? "");
    if (parsed.kind === "invalid" || parsed.kind === "empty") continue;
    attempted = true;
    if (parsed.kind === "pass") continue;
    failTotal += parsed.failures;
    if (parsed.cleared) {
      best = heights[index];
      failAt = parsed.failures;
      consecutive = 0;
    } else {
      consecutive += parsed.failures;
      if (consecutive >= 3) break;
    }
  }

  return { mark: best, failAt, failTotal, attempted };
}
