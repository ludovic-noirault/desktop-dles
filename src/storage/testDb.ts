import { readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { Db } from "./db";

const readMigration = (file: string) =>
  readFileSync(
    new URL(`../../src-tauri/migrations/${file}`, import.meta.url),
    "utf8",
  );
const migrations = [
  "001_init.sql",
  "002_day_status.sql",
  "003_daily_pick.sql",
].map(readMigration);
const starterMigration = readMigration("004_starter.sql");

// `beforeStarter` runs between 003 and 004: it builds the history of an install
// that existed before the starter migration.
export function createTestDb(options: { beforeStarter?: string[] } = {}): Db {
  const sqlite = new DatabaseSync(":memory:");
  for (const migration of migrations) sqlite.exec(migration);
  for (const statement of options.beforeStarter ?? []) sqlite.exec(statement);
  sqlite.exec(starterMigration);
  const db: Db = {
    async select<T>(sql: string, params: unknown[] = []) {
      return sqlite.prepare(sql).all(...(params as SQLInputValue[])) as T[];
    },
    async execute(sql, params = []) {
      const { lastInsertRowid } = sqlite
        .prepare(sql)
        .run(...(params as SQLInputValue[]));
      return { lastInsertId: Number(lastInsertRowid) };
    },
  };
  return db;
}

// A fresh database starts empty: tests that need games seed the four of 001_init.sql.
export async function seedSampleGames(db: Db): Promise<void> {
  await db.execute(
    `INSERT INTO games (name, url, position) VALUES
      ('Wordle', 'https://www.nytimes.com/games/wordle', 0),
      ('Scrandle', 'https://scrandle.net', 1),
      ('Videogamedle', 'https://videogamedle.web.app', 2),
      ('Farflung', 'https://farflung.game', 3)`,
  );
}
