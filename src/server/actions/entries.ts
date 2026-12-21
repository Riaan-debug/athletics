"use server";

import { and, eq } from "drizzle-orm";
import { athletes, entries, events } from "@/db/schema";
import { parseMark } from "@/lib/marks";
import { requireEvent, requireMeet } from "@/server/context";
import { applySeeds, replaceDraw } from "@/server/drawing";
import { field, flash, idField } from "@/server/form";

function eventPath(meetId: number, eventId: number) {
  return `/meetings/${meetId}/events/${eventId}`;
}

export async function addEntry(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const eventId = idField(formData, "eventId");
  const athleteId = idField(formData, "athleteId");
  if (!meetId || !eventId || !athleteId) return;
  const { db, meet } = await requireMeet(meetId);
  const event = await requireEvent(meet.id, eventId);
  const path = eventPath(meet.id, event.id);
  if (event.kind === "relay") flash(path, "error", "Add a relay team on this event.");
  const [athlete] = await db
    .select()
    .from(athletes)
    .where(and(eq(athletes.id, athleteId), eq(athletes.meetId, meet.id)))
    .limit(1);
  if (!athlete) flash(path, "error", "Choose an athlete from this meeting.");
  if (athlete.ageGroup !== event.ageGroup || athlete.gender !== event.gender) {
    flash(path, "error", "That athlete is in a different age group or gender.");
  }
  const duplicate = await db
    .select({ id: entries.id })
    .from(entries)
    .where(and(eq(entries.eventId, event.id), eq(entries.athleteId, athlete.id)))
    .limit(1);
  if (duplicate.length > 0) flash(path, "error", `${athlete.name} is already in this event.`);
  const rawSeed = field(formData, "seed", 20);
  let seedMark: number | null = null;
  if (rawSeed) {
    seedMark = parseMark(rawSeed);
    if (seedMark == null) flash(path, "error", "Could not read the seed mark.");
  }
  await db.insert(entries).values({
    eventId: event.id,
    athleteId: athlete.id,
    team: athlete.team,
    relayName: "",
    seedMark,
  });
  flash(path, "notice", `${athlete.name} added.`);
}

export async function addRelay(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const eventId = idField(formData, "eventId");
  if (!meetId || !eventId) return;
  const { db, meet } = await requireMeet(meetId);
  const event = await requireEvent(meet.id, eventId);
  const path = eventPath(meet.id, event.id);
  if (event.kind !== "relay") flash(path, "error", "This event is not a relay.");
  const team = field(formData, "team", 40);
  const runners = field(formData, "runners", 120);
  if (!team) flash(path, "error", "Enter the relay's team.");
  const existing = await db.select().from(entries).where(eq(entries.eventId, event.id));
  if (existing.some((entry) => entry.team.toLowerCase() === team.toLowerCase())) {
    flash(path, "error", `${team} already has a team in this relay.`);
  }
  const rawSeed = field(formData, "seed", 20);
  let seedMark: number | null = null;
  if (rawSeed) {
    seedMark = parseMark(rawSeed);
    if (seedMark == null) flash(path, "error", "Could not read the seed time.");
  }
  await db.insert(entries).values({
    eventId: event.id,
    athleteId: null,
    team,
    relayName: runners,
    seedMark,
  });
  flash(path, "notice", `${team} added.`);
}

export async function removeEntry(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const eventId = idField(formData, "eventId");
  const entryId = idField(formData, "entryId");
  if (!meetId || !eventId || !entryId) return;
  const { db, meet } = await requireMeet(meetId);
  const event = await requireEvent(meet.id, eventId);
  await db.delete(entries).where(and(eq(entries.id, entryId), eq(entries.eventId, event.id)));
  flash(eventPath(meet.id, event.id), "notice", "Entry removed.");
}

export async function saveSeeds(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const eventId = idField(formData, "eventId");
  if (!meetId || !eventId) return;
  await applySeeds(formData);
  flash(eventPath(meetId, eventId), "notice", "Seeds saved.");
}

export async function drawEvent(formData: FormData) {
  const meetId = idField(formData, "meetId");
  const eventId = idField(formData, "eventId");
  if (!meetId || !eventId) return;
  await applySeeds(formData);
  const count = await replaceDraw(eventId);
  flash(eventPath(meetId, eventId), "notice", count ? "Draw saved." : "Add athletes before drawing.");
}

export async function drawMeet(formData: FormData) {
  const meetId = idField(formData, "meetId");
  if (!meetId) return;
  const { db, meet } = await requireMeet(meetId);
  const eventList = await db.select().from(events).where(eq(events.meetId, meet.id));
  let drawn = 0;
  for (const event of eventList) {
    const entryList = await db.select({ id: entries.id }).from(entries).where(eq(entries.eventId, event.id));
    if (entryList.length === 0) continue;
    await replaceDraw(event.id);
    drawn += 1;
  }
  flash(
    `/meetings/${meet.id}/draw`,
    "notice",
    drawn ? `Drew ${drawn} event${drawn === 1 ? "" : "s"}.` : "Add athletes before drawing.",
  );
}
