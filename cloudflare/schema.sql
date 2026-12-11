CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, hash TEXT NOT NULL, name TEXT NOT NULL, clan_id TEXT, joined_clan INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS clans (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS progress (clan_id TEXT, event_id TEXT, total INTEGER DEFAULT 0, updated_at INTEGER, PRIMARY KEY (clan_id, event_id));
CREATE TABLE IF NOT EXISTS members (clan_id TEXT, event_id TEXT, player_id TEXT, points INTEGER DEFAULT 0, tokens INTEGER DEFAULT 0, base INTEGER DEFAULT 0, PRIMARY KEY (clan_id, event_id, player_id));
CREATE TABLE IF NOT EXISTS claims (player_id TEXT, event_id TEXT, kind TEXT, ref INTEGER, at INTEGER, PRIMARY KEY (player_id, event_id, kind, ref));
CREATE TABLE IF NOT EXISTS results (player_id TEXT, result_id TEXT, bucket INTEGER, PRIMARY KEY (player_id, result_id), UNIQUE (player_id, bucket));
CREATE TABLE IF NOT EXISTS cheers (player_id TEXT, day TEXT, n INTEGER, PRIMARY KEY (player_id, day, n));
CREATE TABLE IF NOT EXISTS feed (id INTEGER PRIMARY KEY AUTOINCREMENT, clan_id TEXT, at INTEGER, kind TEXT, a TEXT, b TEXT, n INTEGER);
INSERT OR IGNORE INTO clans (id, name) VALUES ('C-1','ICE GUARDIANS'), ('C-2','SNOW LIONS'), ('C-3','FROST FALCONS');
