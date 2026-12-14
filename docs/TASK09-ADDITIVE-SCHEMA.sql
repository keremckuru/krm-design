-- Owner-run cloud preparation only, after a verified backup and write pause.
-- Never clear project_identifiers: reserved mappings are permanent tombstones.
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS project_identifiers(id INTEGER PRIMARY KEY,slug TEXT NOT NULL UNIQUE);
INSERT INTO project_identifiers(slug)
SELECT slug FROM projects WHERE slug NOT IN (SELECT slug FROM project_identifiers) ORDER BY slug;
CREATE TABLE IF NOT EXISTS analytics_days(day TEXT PRIMARY KEY,data TEXT NOT NULL);
COMMIT;
