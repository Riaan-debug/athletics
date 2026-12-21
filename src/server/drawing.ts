import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { draws, entries, events } from "@/db/schema";
import { drawEntries } from "@/lib/draw";
import { parseMark } from "@/lib/marks";
import { requireEvent, requireMeet } from "@/server/context";
import { field, flash, idField } from "@/server/form";

export async function applySeeds(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const eventId = idField(formData, "eventId");
  if (!meetId || !eventId) return;
  const { meet } = await requireMeet(meetId);
  const event = await requireEvent(meet.id, eventId);
  const db = await getDb();
  const entryList = await db.select().from(entries).where(eq(entries.eventId, event.id));
  const path = `/meetings/${meet.id}/events/${event.id}`;
  const updates: Array<{ id: number; seedMark: number | null; team?: string; relayName?: string }> = [];

  for (const entry of entryList) {
    const raw = String(formData.get(`seed-${entry.id}`) ?? "").trim();
    let seedMark: number | null = null;
    if (raw) {
      seedMark = parseMark(raw);
      if (seedMark == null) {
        flash(path, "error", "Could not read a seed mark. Use 12.34, 1:05.20, or 4.50.");
      }
    }
    const update: { id: number; seedMark: number | null; team?: string; relayName?: string } = {
      id: entry.id,
      seedMark,
    };
    if (event.kind === "relay") {
      const team = field(formData, `team-${entry.id}`, 40);
      if (!team) flash(path, "error", "Each relay needs a team.");
      update.team = team;
      update.relayName = field(formData, `runners-${entry.id}`, 120);
    }
    updates.push(update);
  }

  for (const update of updates) {
    await db
      .update(entries)
      .set({
        seedMark: update.seedMark,
        ...(update.team != null ? { team: update.team, relayName: update.relayName ?? "" } : {}),
      })
      .where(eq(entries.id, update.id));
  }
}

export async function replaceDraw(eventId: number) {
  const db = await getDb();
  const [event] = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  if (!event) return 0;
  const entryList = await db.select().from(entries).where(eq(entries.eventId, event.id));
  const slots = drawEntries(
    entryList.map((entry) => ({ id: entry.id, seed: entry.seedMark })),
    event.kind,
  );
  await db.delete(draws).where(eq(draws.eventId, event.id));
  if (slots.length > 0) {
    await db.insert(draws).values(
      slots.map((slot) => ({
        eventId: event.id,
        entryId: slot.entryId,
        heatNumber: slot.heat,
        lane: slot.lane,
      })),
    );
  }
  return slots.length;
}
