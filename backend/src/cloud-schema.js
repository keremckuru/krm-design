// Additive schema only. Remote provisioning/import is an explicit owner operation.
export const cloudSchema = [
  'CREATE TABLE IF NOT EXISTS transfers(token TEXT PRIMARY KEY,session TEXT NOT NULL,purpose TEXT NOT NULL,object TEXT,size INTEGER NOT NULL,expires INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS transfer_expiry ON transfers(expires)',
  'CREATE TABLE IF NOT EXISTS storage_objects(key TEXT PRIMARY KEY,size INTEGER NOT NULL CHECK(size>=0),sha256 TEXT NOT NULL,variant TEXT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS storage_reservations(id TEXT PRIMARY KEY,size INTEGER NOT NULL CHECK(size>=0),created INTEGER NOT NULL)',
  "INSERT OR IGNORE INTO meta(key,value) VALUES('cloudSchema','1')",
];
