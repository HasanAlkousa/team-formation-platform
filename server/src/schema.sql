-- Team Formation Platform schema (Sprint 3).
-- Relational design: many-to-many relations (profile <-> skill, role <-> skill)
-- are stored in join tables that also carry the level.

DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS interests;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS role_skills;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS ventures;
DROP TABLE IF EXISTS profile_sectors;
DROP TABLE IF EXISTS profile_skills;
DROP TABLE IF EXISTS profiles;
DROP TABLE IF EXISTS skills;
DROP TABLE IF EXISTS settings;
DROP TABLE IF EXISTS users;

-- Accounts. Passwords are stored as a salted scrypt hash, never in plain text.
CREATE TABLE users (
  id             INTEGER PRIMARY KEY,
  name           TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash  TEXT NOT NULL,
  account_type   TEXT NOT NULL CHECK (account_type IN ('owner', 'collaborator')),
  created_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Login sessions. The browser only holds the random token, in an HttpOnly cookie.
CREATE TABLE sessions (
  token       TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  TEXT NOT NULL
);

-- The fixed skill list maintained by an admin. Matching only uses these.
CREATE TABLE skills (
  id        INTEGER PRIMARY KEY,
  name      TEXT NOT NULL UNIQUE,
  category  TEXT NOT NULL
);

CREATE TABLE profiles (
  id                 INTEGER PRIMARY KEY,
  user_id            INTEGER UNIQUE REFERENCES users(id) ON DELETE SET NULL,  -- the owner; one profile per user
  name               TEXT NOT NULL,
  headline           TEXT NOT NULL,
  availability_band  INTEGER NOT NULL CHECK (availability_band BETWEEN 1 AND 5),
  commitment         INTEGER NOT NULL CHECK (commitment BETWEEN 1 AND 3),
  location           TEXT NOT NULL,
  remote             INTEGER NOT NULL DEFAULT 1,
  about              TEXT NOT NULL DEFAULT ''   -- free text, NOT used by matching
);

CREATE TABLE profile_skills (
  profile_id  INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  skill_id    INTEGER NOT NULL REFERENCES skills(id),
  level       INTEGER NOT NULL CHECK (level BETWEEN 1 AND 4),
  PRIMARY KEY (profile_id, skill_id)
);

CREATE TABLE profile_sectors (
  profile_id  INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  sector      TEXT NOT NULL,
  PRIMARY KEY (profile_id, sector)
);

CREATE TABLE ventures (
  id            INTEGER PRIMARY KEY,
  title         TEXT NOT NULL,
  pitch         TEXT NOT NULL,
  sector        TEXT NOT NULL,
  stage         TEXT NOT NULL,
  compensation  TEXT NOT NULL,
  commitment    INTEGER NOT NULL CHECK (commitment BETWEEN 1 AND 3),
  owner_name    TEXT NOT NULL,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE roles (
  id                      INTEGER PRIMARY KEY,
  venture_id              INTEGER NOT NULL REFERENCES ventures(id) ON DELETE CASCADE,
  title                   TEXT NOT NULL,
  min_availability_band   INTEGER NOT NULL CHECK (min_availability_band BETWEEN 1 AND 5),
  filled_by_profile_id    INTEGER REFERENCES profiles(id) ON DELETE SET NULL  -- set when the role is filled
);

CREATE TABLE role_skills (
  role_id    INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  skill_id   INTEGER NOT NULL REFERENCES skills(id),
  min_level  INTEGER NOT NULL CHECK (min_level BETWEEN 1 AND 4),
  PRIMARY KEY (role_id, skill_id)
);

-- Interest between one collaborator (profile) and one role. Contact is only
-- possible when both sides are interested (acceptance test 11).
CREATE TABLE interests (
  id                       INTEGER PRIMARY KEY,
  role_id                  INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  profile_id               INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  collaborator_interested  INTEGER NOT NULL DEFAULT 0,
  owner_interested         INTEGER NOT NULL DEFAULT 0,
  declined_by              TEXT CHECK (declined_by IN ('owner', 'collaborator')),
  created_at               TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (role_id, profile_id)
);

-- Messages are only allowed on an interest where both sides are interested.
CREATE TABLE messages (
  id              INTEGER PRIMARY KEY,
  interest_id     INTEGER NOT NULL REFERENCES interests(id) ON DELETE CASCADE,
  sender_user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body            TEXT NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Global settings such as matching weights, stored as JSON.
CREATE TABLE settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
