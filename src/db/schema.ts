import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const organizations = sqliteTable("organizations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
});

export const officials = sqliteTable("officials", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  organizationId: integer("organization_id").notNull(),
  name: text("name").notNull(),
  contact: text("contact").notNull().default(""),
  grade: text("grade").notNull().default(""),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
});

export const meets = sqliteTable("meets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  organizationId: integer("organization_id").notNull(),
  name: text("name").notNull(),
  meetDate: text("meet_date").notNull(),
  venue: text("venue").notNull().default(""),
});

export const athletes = sqliteTable("athletes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  organizationId: integer("organization_id").notNull(),
  meetId: integer("meet_id").notNull(),
  name: text("name").notNull(),
  team: text("team").notNull(),
  gender: text("gender").notNull(),
  ageGroup: text("age_group").notNull(),
  bib: text("bib").notNull().default(""),
});

export const events = sqliteTable("events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  meetId: integer("meet_id").notNull(),
  discipline: text("discipline").notNull(),
  name: text("name").notNull(),
  ageGroup: text("age_group").notNull(),
  gender: text("gender").notNull(),
  kind: text("kind").notNull(),
  attempts: integer("attempts").notNull().default(1),
  sortOrder: integer("sort_order").notNull(),
  barHeights: text("bar_heights").notNull().default(""),
  beatMark: real("beat_mark"),
  beatName: text("beat_name").notNull().default(""),
  beatYear: text("beat_year").notNull().default(""),
  beatLocked: integer("beat_locked", { mode: "boolean" }).notNull().default(false),
});

export const standingRecords = sqliteTable("standing_records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  organizationId: integer("organization_id").notNull(),
  discipline: text("discipline").notNull(),
  ageGroup: text("age_group").notNull(),
  gender: text("gender").notNull(),
  mark: real("mark").notNull(),
  athleteName: text("athlete_name").notNull(),
  year: text("year").notNull().default(""),
});

export const entries = sqliteTable("entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  eventId: integer("event_id").notNull(),
  athleteId: integer("athlete_id"),
  team: text("team").notNull().default(""),
  relayName: text("relay_name").notNull().default(""),
  seedMark: real("seed_mark"),
});

export const duties = sqliteTable("duties", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  meetId: integer("meet_id").notNull(),
  officialId: integer("official_id").notNull(),
  role: text("role").notNull(),
  eventId: integer("event_id"),
});

export const draws = sqliteTable("draws", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  eventId: integer("event_id").notNull(),
  entryId: integer("entry_id").notNull(),
  heatNumber: integer("heat_number").notNull(),
  lane: integer("lane").notNull(),
});

export const attempts = sqliteTable("attempts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entryId: integer("entry_id").notNull(),
  attemptNumber: integer("attempt_number").notNull(),
  mark: real("mark"),
  foul: integer("foul", { mode: "boolean" }).notNull().default(false),
});

export const clearances = sqliteTable("clearances", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entryId: integer("entry_id").notNull(),
  height: real("height").notNull(),
  notation: text("notation").notNull(),
});

export const results = sqliteTable("results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  entryId: integer("entry_id").notNull(),
  mark: real("mark"),
  status: text("status").notNull().default("ok"),
  place: integer("place"),
  points: integer("points").notNull().default(0),
  recordFlag: integer("record_flag", { mode: "boolean" }).notNull().default(false),
});
