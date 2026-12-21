export type ResultStatus = "ok" | "dns" | "dnf" | "dq";

export type ScoreInput = {
  id: number;
  status: ResultStatus;
  mark: number | null;
  failAt?: number;
  failTotal?: number;
};

export type ScoreOutput = {
  place: number | null;
  points: number;
  record: boolean;
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function sameMark(left: number, right: number): boolean {
  return round2(left) === round2(right);
}

function tied(left: ScoreInput, right: ScoreInput): boolean {
  if (left.mark == null || right.mark == null) return false;
  return (
    sameMark(left.mark, right.mark) &&
    (left.failAt ?? 0) === (right.failAt ?? 0) &&
    (left.failTotal ?? 0) === (right.failTotal ?? 0)
  );
}

// One score per athlete. A new record is 7 and replaces place points.
// 1st is 6, 2nd is 5, 3rd is 4, and anyone else who took part gets 1.
// DNS and DQ score 0. Only a mark strictly better than the loaded record
// can score 7, and only when it equals the best mark of the event.
export function scoreEvent(
  rows: ScoreInput[],
  options: { better: "lower" | "higher"; record: number | null },
): Map<number, ScoreOutput> {
  const scored = new Map<number, ScoreOutput>();
  const ranked: ScoreInput[] = [];

  for (const row of rows) {
    if (row.status === "dns" || row.status === "dq") {
      scored.set(row.id, { place: null, points: 0, record: false });
      continue;
    }
    if (row.status === "dnf" || row.mark == null) {
      scored.set(row.id, { place: null, points: 1, record: false });
      continue;
    }
    ranked.push(row);
  }

  ranked.sort((left, right) => {
    const leftMark = left.mark ?? 0;
    const rightMark = right.mark ?? 0;
    if (!sameMark(leftMark, rightMark)) {
      return options.better === "lower" ? leftMark - rightMark : rightMark - leftMark;
    }
    const failuresAtHeight = (left.failAt ?? 0) - (right.failAt ?? 0);
    if (failuresAtHeight !== 0) return failuresAtHeight;
    const totalFailures = (left.failTotal ?? 0) - (right.failTotal ?? 0);
    if (totalFailures !== 0) return totalFailures;
    return left.id - right.id;
  });

  let bestMark: number | null = null;
  for (const row of ranked) {
    if (row.mark == null) continue;
    const mark = round2(row.mark);
    if (bestMark == null || (options.better === "lower" ? mark < bestMark : mark > bestMark)) {
      bestMark = mark;
    }
  }
  const recordBroken =
    bestMark != null && options.record != null && (options.better === "lower" ? round2(bestMark) < round2(options.record) : round2(bestMark) > round2(options.record));

  let index = 0;
  while (index < ranked.length) {
    let end = index + 1;
    while (end < ranked.length && tied(ranked[index], ranked[end])) end += 1;
    const place = index + 1;
    for (let cursor = index; cursor < end; cursor += 1) {
      const row = ranked[cursor];
      const setsRecord = recordBroken && row.mark != null && bestMark != null && sameMark(row.mark, bestMark);
      let points = 1;
      if (setsRecord) points = 7;
      else if (place === 1) points = 6;
      else if (place === 2) points = 5;
      else if (place === 3) points = 4;
      scored.set(row.id, { place, points, record: setsRecord });
    }
    index = end;
  }

  return scored;
}
