import fs from "fs";
import path from "path";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS organizations (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS officials (
    id INTEGER PRIMARY KEY,
    organization_id INTEGER NOT NULL REFERENCES organizations(id),
    name TEXT NOT NULL,
    contact TEXT NOT NULL DEFAULT '',
    grade TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS meets (
    id INTEGER PRIMARY KEY,
    organization_id INTEGER NOT NULL REFERENCES organizations(id),
    name TEXT NOT NULL,
    meet_date TEXT NOT NULL,
    venue TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS athletes (
    id INTEGER PRIMARY KEY,
    organization_id INTEGER NOT NULL REFERENCES organizations(id),
    meet_id INTEGER NOT NULL REFERENCES meets(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    team TEXT NOT NULL,
    gender TEXT NOT NULL,
    age_group TEXT NOT NULL,
    bib TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY,
    meet_id INTEGER NOT NULL REFERENCES meets(id) ON DELETE CASCADE,
    discipline TEXT NOT NULL,
    name TEXT NOT NULL,
    age_group TEXT NOT NULL,
    gender TEXT NOT NULL,
    kind TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL,
    bar_heights TEXT NOT NULL DEFAULT '',
    beat_mark REAL,
    beat_name TEXT NOT NULL DEFAULT '',
    beat_year TEXT NOT NULL DEFAULT '',
    beat_locked INTEGER NOT NULL DEFAULT 0,
    UNIQUE (meet_id, discipline, age_group, gender)
  )`,
  `CREATE TABLE IF NOT EXISTS standing_records (
    id INTEGER PRIMARY KEY,
    organization_id INTEGER NOT NULL REFERENCES organizations(id),
    discipline TEXT NOT NULL,
    age_group TEXT NOT NULL,
    gender TEXT NOT NULL,
    mark REAL NOT NULL,
    athlete_name TEXT NOT NULL,
    year TEXT NOT NULL DEFAULT '',
    UNIQUE (organization_id, discipline, age_group, gender)
  )`,
  `CREATE TABLE IF NOT EXISTS entries (
    id INTEGER PRIMARY KEY,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    athlete_id INTEGER REFERENCES athletes(id) ON DELETE CASCADE,
    team TEXT NOT NULL DEFAULT '',
    relay_name TEXT NOT NULL DEFAULT '',
    seed_mark REAL
  )`,
  `CREATE TABLE IF NOT EXISTS duties (
    id INTEGER PRIMARY KEY,
    meet_id INTEGER NOT NULL REFERENCES meets(id) ON DELETE CASCADE,
    official_id INTEGER NOT NULL REFERENCES officials(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    event_id INTEGER REFERENCES events(id) ON DELETE SET NULL
  )`,
  `CREATE TABLE IF NOT EXISTS draws (
    id INTEGER PRIMARY KEY,
    event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    entry_id INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
    heat_number INTEGER NOT NULL,
    lane INTEGER NOT NULL,
    UNIQUE (entry_id)
  )`,
  `CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY,
    entry_id INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
    attempt_number INTEGER NOT NULL,
    mark REAL,
    foul INTEGER NOT NULL DEFAULT 0,
    UNIQUE (entry_id, attempt_number)
  )`,
  `CREATE TABLE IF NOT EXISTS clearances (
    id INTEGER PRIMARY KEY,
    entry_id INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
    height REAL NOT NULL,
    notation TEXT NOT NULL,
    UNIQUE (entry_id, height)
  )`,
  `CREATE TABLE IF NOT EXISTS results (
    id INTEGER PRIMARY KEY,
    entry_id INTEGER NOT NULL UNIQUE REFERENCES entries(id) ON DELETE CASCADE,
    mark REAL,
    status TEXT NOT NULL DEFAULT 'ok',
    place INTEGER,
    points INTEGER NOT NULL DEFAULT 0,
    record_flag INTEGER NOT NULL DEFAULT 0
  )`,
  "CREATE INDEX IF NOT EXISTS idx_events_meet ON events(meet_id)",
  "CREATE INDEX IF NOT EXISTS idx_athletes_meet ON athletes(meet_id)",
  "CREATE INDEX IF NOT EXISTS idx_entries_event ON entries(event_id)",
  "CREATE INDEX IF NOT EXISTS idx_entries_athlete ON entries(athlete_id)",
  "CREATE INDEX IF NOT EXISTS idx_draws_event ON draws(event_id)",
];

type Database = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { athleticsDb?: Promise<Database> };

export async function getDb(): Promise<Database> {
  if (!globalForDb.athleticsDb) {
    globalForDb.athleticsDb = openDatabase().catch((error: unknown) => {
      globalForDb.athleticsDb = undefined;
      throw error;
    });
  }
  return globalForDb.athleticsDb;
}

async function openDatabase(): Promise<Database> {
  const dir = path.join(process.cwd(), "data");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "athletics.db").replace(/\\/g, "/");
  const client = createClient({ url: `file:${file}` });
  await client.execute("PRAGMA foreign_keys = ON");
  await client.execute("PRAGMA busy_timeout = 5000");
  for (const statement of SCHEMA) {
    await client.execute(statement);
  }
  await client.execute(
    "INSERT INTO organizations (name) SELECT 'Home club' WHERE NOT EXISTS (SELECT 1 FROM organizations)",
  );
  return drizzle(client, { schema });
}
