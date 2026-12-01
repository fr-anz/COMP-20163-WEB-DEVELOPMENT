-- Administrator sign-in throttle (SDD §10, PRD R19): failed attempts per
-- hashed email+IP key; five failures lock the key for 60 seconds.
-- (Fixture: the v1 file as released; kept to build pre-v2 test databases.)

CREATE TABLE IF NOT EXISTS login_attempts (
    throttle_key TEXT PRIMARY KEY,
    failures INTEGER NOT NULL DEFAULT 0 CHECK (failures >= 0),
    locked_until INTEGER NOT NULL DEFAULT 0
);
