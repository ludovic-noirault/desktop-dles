INSERT INTO settings (key, value)
SELECT 'starter', 'due'
WHERE NOT EXISTS (SELECT 1 FROM day_status)
  AND (SELECT COUNT(*) FROM games) = 4
  AND (SELECT COUNT(*) FROM games
       WHERE removed_day IS NULL
         AND (name, url) IN (VALUES
           ('Wordle', 'https://www.nytimes.com/games/wordle'),
           ('Scrandle', 'https://scrandle.net'),
           ('Videogamedle', 'https://videogamedle.web.app'),
           ('Farflung', 'https://farflung.game'))) = 4;

DELETE FROM games WHERE EXISTS (SELECT 1 FROM settings WHERE key = 'starter');
