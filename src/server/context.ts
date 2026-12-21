import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { events, meets, organizations } from "@/db/schema";

export async function getClub() {
  const db = await getDb();
  const [club] = await db.select().from(organizations).limit(1);
  if (!club) throw new Error("The club record is missing.");
  return club;
}

export async function requireMeet(meetId: number) {
  if (!meetId) notFound();
  const db = await getDb();
  const club = await getClub();
  const [meet] = await db
    .select()
    .from(meets)
    .where(and(eq(meets.id, meetId), eq(meets.organizationId, club.id)))
    .limit(1);
  if (!meet) notFound();
  return { db, club, meet };
}

export async function requireEvent(meetId: number, eventId: number) {
  const db = await getDb();
  const [event] = await db
    .select()
    .from(events)
    .where(and(eq(events.id, eventId), eq(events.meetId, meetId)))
    .limit(1);
  if (!event) notFound();
  return event;
}
