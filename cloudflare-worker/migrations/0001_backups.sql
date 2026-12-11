CREATE TABLE IF NOT EXISTS player_backups (
  uid TEXT PRIMARY KEY NOT NULL CHECK (length(uid) BETWEEN 1 AND 128),
  profile TEXT CHECK (profile IS NULL OR json_valid(profile)),
  version INTEGER NOT NULL CHECK (version > 0),
  updated_at TEXT NOT NULL
);
