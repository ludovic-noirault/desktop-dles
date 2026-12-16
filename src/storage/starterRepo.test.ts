import { expect, test } from "vitest";
import { listGames } from "./gamesRepo";
import { getStarter, setStarterDone } from "./starterRepo";
import { createTestDb } from "./testDb";

const seededDayAnswer =
  "INSERT INTO day_status (game_id, day, status) VALUES (1, '2026-12-01', 'finished')";

test("a fresh database has no games and a due starter", async () => {
  const db = createTestDb();
  expect(await listGames(db)).toEqual([]);
  expect(await getStarter(db)).toBe("due");
});

test("a database with a day answer keeps its games", async () => {
  const db = createTestDb({ beforeStarter: [seededDayAnswer] });
  expect(await listGames(db)).toHaveLength(4);
  expect(await getStarter(db)).toBeNull();
});

test("a fifth game keeps the list", async () => {
  const db = createTestDb({
    beforeStarter: [
      "INSERT INTO games (name, url, position) VALUES ('Globle', 'https://globle-game.com', 4)",
    ],
  });
  expect(await listGames(db)).toHaveLength(5);
  expect(await getStarter(db)).toBeNull();
});

test("a renamed seeded game keeps the list", async () => {
  const db = createTestDb({
    beforeStarter: ["UPDATE games SET name = 'My Wordle' WHERE id = 1"],
  });
  expect(await listGames(db)).toHaveLength(4);
  expect(await getStarter(db)).toBeNull();
});

test("a removed seeded game keeps the list", async () => {
  const db = createTestDb({
    beforeStarter: ["UPDATE games SET removed_day = '2026-12-01' WHERE id = 1"],
  });
  expect(await getStarter(db)).toBeNull();
  const rows = await db.select<{ id: number }>("SELECT id FROM games");
  expect(rows).toHaveLength(4);
});

test("pick rows are not history", async () => {
  const db = createTestDb({
    beforeStarter: [
      "INSERT INTO daily_pick (day, slug, name, url, status) VALUES ('2026-12-01', 'birdle', 'Birdle', 'https://birdle.example', 'shown')",
      "INSERT INTO daily_pick_skip (day, slug) VALUES ('2026-12-01', 'globle')",
    ],
  });
  expect(await listGames(db)).toEqual([]);
  expect(await getStarter(db)).toBe("due");
});

test("setStarterDone marks it done", async () => {
  const due = createTestDb();
  await setStarterDone(due);
  expect(await getStarter(due)).toBe("done");

  const noRow = createTestDb({ beforeStarter: [seededDayAnswer] });
  expect(await getStarter(noRow)).toBeNull();
  await setStarterDone(noRow);
  expect(await getStarter(noRow)).toBe("done");
});

test("an unknown starter value throws", async () => {
  const db = createTestDb();
  await db.execute("UPDATE settings SET value = 'later' WHERE key = 'starter'");
  await expect(getStarter(db)).rejects.toThrow("later");
});
