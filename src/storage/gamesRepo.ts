import type { Game } from "../routine/types";
import type { SharedGame } from "../sharing/gamesFile";
import type { Db } from "./db";

export function listGames(db: Db): Promise<Game[]> {
  return db.select<Game>(
    "SELECT id, name, url, position FROM games WHERE removed_day IS NULL ORDER BY position",
  );
}

export async function addGame(
  db: Db,
  name: string,
  url: string,
  today: string,
): Promise<Game> {
  const [{ next }] = await db.select<{ next: number }>(
    "SELECT COALESCE(MAX(position), -1) + 1 AS next FROM games WHERE removed_day IS NULL",
  );
  const game = { name: name.trim(), url: url.trim(), position: next };
  const { lastInsertId } = await db.execute(
    "INSERT INTO games (name, url, position, added_day) VALUES (?, ?, ?, ?)",
    [game.name, game.url, game.position, today],
  );
  return { id: lastInsertId as number, ...game };
}

// Sequential on purpose: addGame derives each position from the previous insert.
export async function addGames(
  db: Db,
  games: SharedGame[],
  today: string,
): Promise<void> {
  for (const game of games) {
    await addGame(db, game.name, game.url, today);
  }
}

export async function updateGame(
  db: Db,
  id: number,
  name: string,
  url: string,
): Promise<void> {
  await db.execute("UPDATE games SET name = ?, url = ? WHERE id = ?", [
    name.trim(),
    url.trim(),
    id,
  ]);
}

// Soft removal: the row stays so past days keep their history and streaks.
export async function removeGame(
  db: Db,
  id: number,
  today: string,
): Promise<void> {
  await db.execute("UPDATE games SET removed_day = ? WHERE id = ?", [
    today,
    id,
  ]);
  await saveOrder(db, await listGames(db));
}

// removeGame leaves the removed row's position alone, so it still says where
// the game sat. Clamp it: the list may have shrunk since.
export async function restoreGame(db: Db, id: number): Promise<void> {
  const [{ position }] = await db.select<{ position: number }>(
    "SELECT position FROM games WHERE id = ?",
    [id],
  );
  await db.execute("UPDATE games SET removed_day = NULL WHERE id = ?", [id]);
  const games = await listGames(db);
  const restored = games.find((game) => game.id === id) as Game;
  const others = games.filter((game) => game.id !== id);
  others.splice(Math.min(position, others.length), 0, restored);
  await saveOrder(db, others);
}

// One UPDATE per row: the plugin exposes no transaction across calls.
export async function saveOrder(db: Db, games: Game[]): Promise<void> {
  for (const [position, game] of games.entries()) {
    await db.execute("UPDATE games SET position = ? WHERE id = ?", [
      position,
      game.id,
    ]);
  }
}

export async function getShuffle(db: Db): Promise<boolean> {
  const rows = await db.select<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'shuffle'",
  );
  return rows[0]?.value === "1";
}

export async function setShuffle(db: Db, value: boolean): Promise<void> {
  await db.execute("UPDATE settings SET value = ? WHERE key = 'shuffle'", [
    value ? "1" : "0",
  ]);
}

export async function getSidebarWidth(db: Db): Promise<number | null> {
  const rows = await db.select<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'sidebar_width'",
  );
  return rows[0] ? Number(rows[0].value) : null;
}

// Upsert: unlike 'shuffle', this key is not seeded by the first migration.
export async function setSidebarWidth(db: Db, width: number): Promise<void> {
  await db.execute(
    "INSERT INTO settings (key, value) VALUES ('sidebar_width', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [String(width)],
  );
}

export type ThemeChoice = "system" | "light" | "dark";

export async function getThemeChoice(db: Db): Promise<ThemeChoice> {
  const rows = await db.select<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'theme'",
  );
  const value = rows[0]?.value;
  return value === "light" || value === "dark" ? value : "system";
}

export async function setThemeChoice(
  db: Db,
  choice: ThemeChoice,
): Promise<void> {
  await db.execute(
    "INSERT INTO settings (key, value) VALUES ('theme', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [choice],
  );
}
