import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { clearances, entries, events, results, standingRecords } from "@/db/schema";
import { betterDirection } from "@/lib/catalogue";
import { summarizeJumps } from "@/lib/highjump";
import { marksEqual, parseHeightList } from "@/lib/marks";
import { scoreEvent, type ResultStatus } from "@/lib/scoring";
import { getClub } from "@/server/context";

function asStatus(value: string): ResultStatus {
  if (value === "dns" || value === "dnf" || value === "dq") return value;
  return "ok";
}

export async function lockRecordSnapshot(eventId: number) {
  const db = await getDb();
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event || event.beatLocked) return;
  const club = await getClub();
  const [standing] = await db
    .select()
    .from(standingRecords)
    .where(
      and(
        eq(standingRecords.organizationId, club.id),
        eq(standingRecords.discipline, event.discipline),
        eq(standingRecords.ageGroup, event.ageGroup),
        eq(standingRecords.gender, event.gender),
      ),
    )
    .limit(1);
  await db
    .update(events)
    .set({
      beatLocked: true,
      beatMark: standing?.mark ?? null,
      beatName: standing?.athleteName ?? "",
      beatYear: standing?.year ?? "",
    })
    .where(eq(events.id, eventId));
}

export async function rescoreEvent(eventId: number) {
  const db = await getDb();
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event) return;
  const entryList = await db.select().from(entries).where(eq(entries.eventId, eventId));
  const entryIds = entryList.map((entry) => entry.id);
  if (entryIds.length === 0) {
    await unlockSnapshot(eventId);
    return;
  }
  const saved = await db.select().from(results).where(inArray(results.entryId, entryIds));
  if (saved.length === 0) {
    await unlockSnapshot(eventId);
    return;
  }

  const heights = parseHeightList(event.barHeights);
  const clearanceRows =
    event.kind === "highjump"
      ? await db.select().from(clearances).where(inArray(clearances.entryId, entryIds))
      : [];

  const inputs = saved.map((row) => {
    if (event.kind === "highjump" && asStatus(row.status) === "ok") {
      const notations = heights.map((height) => {
        const cell = clearanceRows.find(
          (item) => item.entryId === row.entryId && marksEqual(item.height, height),
        );
        return cell?.notation ?? "";
      });
      const summary = summarizeJumps(heights, notations);
      return {
        id: row.entryId,
        status: asStatus(row.status),
        mark: summary.attempted ? summary.mark : null,
        failAt: summary.failAt,
        failTotal: summary.failTotal,
      };
    }
    return { id: row.entryId, status: asStatus(row.status), mark: row.mark };
  });

  const scored = scoreEvent(inputs, {
    better: betterDirection(event.kind),
    record: event.beatLocked ? event.beatMark : null,
  });

  for (const input of inputs) {
    const outcome = scored.get(input.id);
    if (!outcome) continue;
    await db
      .update(results)
      .set({
        mark: input.mark,
        place: outcome.place,
        points: outcome.points,
        recordFlag: outcome.record,
      })
      .where(eq(results.entryId, input.id));
  }
}

async function unlockSnapshot(eventId: number) {
  const db = await getDb();
  await db
    .update(events)
    .set({ beatLocked: false, beatMark: null, beatName: "", beatYear: "" })
    .where(eq(events.id, eventId));
}
