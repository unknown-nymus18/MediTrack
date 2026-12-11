import { openDatabaseSync } from "expo-sqlite";

/** The app's local database. Migrations run once, when it is first imported. */
export const db = openDatabaseSync("meditrack.db");

const DATABASE_VERSION = 3;

function migrate() {
  const row = db.getFirstSync<{ user_version: number }>("PRAGMA user_version");
  let version = row?.user_version ?? 0;
  if (version >= DATABASE_VERSION) return;

  if (version < 1) {
    db.execSync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS medications (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        form TEXT NOT NULL,
        dosage TEXT NOT NULL,
        frequency TEXT NOT NULL,
        times TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT,
        instructions TEXT NOT NULL DEFAULT '',
        clinician TEXT NOT NULL DEFAULT '',
        quantity INTEGER,
        refill_threshold INTEGER,
        created_at TEXT NOT NULL
      );
    `);
    version = 1;
  }

  if (version < 2) {
    // One row per scheduled dose the user has recorded as taken or skipped.
    // A scheduled dose without a row is upcoming, due or missed.
    db.execSync(`
      CREATE TABLE IF NOT EXISTS dose_logs (
        medication_id TEXT NOT NULL,
        date TEXT NOT NULL,
        time TEXT NOT NULL,
        status TEXT NOT NULL,
        recorded_at TEXT NOT NULL,
        PRIMARY KEY (medication_id, date, time)
      );
    `);
    version = 2;
  }

  if (version < 3) {
    db.execSync("ALTER TABLE medications ADD COLUMN discontinued_at TEXT");
    version = 3;
  }

  db.execSync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}

migrate();
