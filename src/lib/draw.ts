export type DrawEntry = { id: number; seed: number | null };

export type DrawSlot = { entryId: number; heat: number; lane: number };

const LANE_PREFERENCE = [4, 5, 3, 6, 2, 7, 1, 8];

export function drawEntries(entries: DrawEntry[], kind: string): DrawSlot[] {
  if (entries.length === 0) return [];
  if (kind === "track" || kind === "relay") return drawTrack(entries, 8);
  return drawField(entries);
}

function drawTrack(entries: DrawEntry[], lanes: number): DrawSlot[] {
  const sorted = [...entries].sort((left, right) => {
    if (left.seed == null && right.seed == null) return left.id - right.id;
    if (left.seed == null) return 1;
    if (right.seed == null) return -1;
    return left.seed - right.seed;
  });
  const heatCount = Math.max(1, Math.ceil(sorted.length / lanes));
  const buckets: DrawEntry[][] = Array.from({ length: heatCount }, () => []);
  sorted.forEach((entry, index) => {
    const pass = Math.floor(index / heatCount);
    const position = index % heatCount;
    const heatIndex = pass % 2 === 0 ? position : heatCount - 1 - position;
    buckets[heatIndex].push(entry);
  });
  return buckets.flatMap((bucket, heatIndex) =>
    bucket.map((entry, rank) => ({
      entryId: entry.id,
      heat: heatIndex + 1,
      lane: LANE_PREFERENCE[rank] ?? rank + 1,
    })),
  );
}

function drawField(entries: DrawEntry[]): DrawSlot[] {
  const sorted = [...entries].sort((left, right) => {
    if (left.seed == null && right.seed == null) return left.id - right.id;
    if (left.seed == null) return -1;
    if (right.seed == null) return 1;
    return left.seed - right.seed;
  });
  return sorted.map((entry, index) => ({
    entryId: entry.id,
    heat: 1,
    lane: index + 1,
  }));
}
