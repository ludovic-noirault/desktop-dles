import type { Db } from "./db";

// "due": a fresh install that has not seen the starter pad yet. "done": it has.
// null: an install that predates the pad, which never shows it.
export type StarterState = "due" | "done" | null;

export async function getStarter(db: Db): Promise<StarterState> {
  const rows = await db.select<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'starter'",
  );
  if (!rows[0]) return null;
  const { value } = rows[0];
  if (value !== "due" && value !== "done") {
    throw new Error(`Unknown starter state: ${value}`);
  }
  return value;
}

// Upsert: an existing install has no 'starter' row to update.
export async function setStarterDone(db: Db): Promise<void> {
  await db.execute(
    "INSERT INTO settings (key, value) VALUES ('starter', 'done') ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  );
}
