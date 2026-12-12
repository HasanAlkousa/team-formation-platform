// All SQL lives here. Routes call these functions instead of writing SQL themselves.
import { DEFAULT_WEIGHTS } from './constants.js';

export function listSkills(db) {
  return db.prepare('SELECT id, name, category FROM skills ORDER BY category, name').all();
}

function skillsForProfile(db, profileId) {
  return db
    .prepare(
      `SELECT s.id AS skill_id, s.name, s.category, ps.level
       FROM profile_skills ps JOIN skills s ON s.id = ps.skill_id
       WHERE ps.profile_id = ? ORDER BY ps.level DESC, s.name`
    )
    .all(profileId);
}

function sectorsForProfile(db, profileId) {
  return db.prepare('SELECT sector FROM profile_sectors WHERE profile_id = ? ORDER BY sector').all(profileId).map((r) => r.sector);
}

function withDetails(db, profile) {
  return { ...profile, skills: skillsForProfile(db, profile.id), sectors: sectorsForProfile(db, profile.id) };
}

export function listProfiles(db) {
  const rows = db.prepare('SELECT * FROM profiles ORDER BY name').all();
  return rows.map((p) => withDetails(db, p));
}

export function getProfile(db, id) {
  const p = db.prepare('SELECT * FROM profiles WHERE id = ?').get(id);
  return p ? withDetails(db, p) : null;
}

function rolesForVenture(db, ventureId) {
  const roles = db
    .prepare(
      `SELECT r.*, p.name AS filled_by_name
       FROM roles r LEFT JOIN profiles p ON p.id = r.filled_by_profile_id
       WHERE r.venture_id = ? ORDER BY r.id`
    )
    .all(ventureId);
  return roles.map((r) => ({
    ...r,
    skills: db
      .prepare(
        `SELECT s.id AS skill_id, s.name, rs.min_level
         FROM role_skills rs JOIN skills s ON s.id = rs.skill_id
         WHERE rs.role_id = ? ORDER BY s.name`
      )
      .all(r.id),
  }));
}

export function listVentures(db) {
  const rows = db.prepare('SELECT * FROM ventures ORDER BY created_at DESC, id DESC').all();
  return rows.map((v) => ({ ...v, roles: rolesForVenture(db, v.id) }));
}

export function getVenture(db, id) {
  const v = db.prepare('SELECT * FROM ventures WHERE id = ?').get(id);
  return v ? { ...v, roles: rolesForVenture(db, v.id) } : null;
}

export function getRole(db, id) {
  const role = db.prepare('SELECT * FROM roles WHERE id = ?').get(id);
  if (!role) return null;
  const venture = getVenture(db, role.venture_id);
  return { role: venture.roles.find((r) => r.id === role.id), venture };
}

// Inserts a venture and its roles in one transaction: either everything is saved or nothing is.
export function createVenture(db, input, owner) {
  db.exec('BEGIN');
  try {
    const { lastInsertRowid: ventureId } = db
      .prepare(
        `INSERT INTO ventures (title, pitch, sector, stage, compensation, commitment, owner_name, owner_user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(input.title.trim(), input.pitch.trim(), input.sector, input.stage, input.compensation, input.commitment, owner.name, owner.id);
    const insertRole = db.prepare('INSERT INTO roles (venture_id, title, min_availability_band) VALUES (?, ?, ?)');
    const insertRoleSkill = db.prepare('INSERT INTO role_skills (role_id, skill_id, min_level) VALUES (?, ?, ?)');
    for (const role of input.roles) {
      const { lastInsertRowid: roleId } = insertRole.run(ventureId, role.title.trim(), role.min_availability_band);
      for (const s of role.skills) insertRoleSkill.run(roleId, s.skill_id, s.min_level);
    }
    db.exec('COMMIT');
    return getVenture(db, Number(ventureId));
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getWeights(db) {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'weights'").get();
  return row ? JSON.parse(row.value) : DEFAULT_WEIGHTS;
}

// ---------- Sprint 2: accounts, own profile, roles for matching ----------

export function findUserByEmail(db, email) {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim());
}

export function createUser(db, { name, email, passwordHash, accountType }) {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO users (name, email, password_hash, account_type) VALUES (?, ?, ?, ?)')
    .run(name.trim(), email.trim().toLowerCase(), passwordHash, accountType);
  return Number(lastInsertRowid);
}

// Writes the profile's skills and sectors. Used both when creating and editing.
function replaceProfileDetails(db, profileId, input) {
  db.prepare('DELETE FROM profile_skills WHERE profile_id = ?').run(profileId);
  db.prepare('DELETE FROM profile_sectors WHERE profile_id = ?').run(profileId);
  const insertSkill = db.prepare('INSERT INTO profile_skills (profile_id, skill_id, level) VALUES (?, ?, ?)');
  for (const s of input.skills) insertSkill.run(profileId, s.skill_id, s.level);
  const insertSector = db.prepare('INSERT INTO profile_sectors (profile_id, sector) VALUES (?, ?)');
  for (const sector of input.sectors) insertSector.run(profileId, sector);
}

export function createProfile(db, userId, input) {
  db.exec('BEGIN');
  try {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO profiles (user_id, name, headline, availability_band, commitment, location, remote, about)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(userId, input.name.trim(), input.headline.trim(), input.availability_band, input.commitment, input.location.trim(), input.remote ? 1 : 0, (input.about ?? '').trim());
    const id = Number(lastInsertRowid);
    replaceProfileDetails(db, id, input);
    db.exec('COMMIT');
    return getProfile(db, id);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function updateProfile(db, id, input) {
  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE profiles SET name = ?, headline = ?, availability_band = ?, commitment = ?, location = ?, remote = ?, about = ?
       WHERE id = ?`
    ).run(input.name.trim(), input.headline.trim(), input.availability_band, input.commitment, input.location.trim(), input.remote ? 1 : 0, (input.about ?? '').trim(), id);
    replaceProfileDetails(db, id, input);
    db.exec('COMMIT');
    return getProfile(db, id);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// Every role together with its venture, for ranking roles for one person.
export function listRolesWithVentures(db) {
  return listVentures(db).flatMap((venture) => venture.roles.map((role) => ({ role, venture })));
}

// ---------- Sprint 3: owners' ventures, mutual interest, messages, team gaps ----------

export function listVenturesByOwner(db, userId) {
  const rows = db.prepare('SELECT * FROM ventures WHERE owner_user_id = ? ORDER BY created_at DESC, id DESC').all(userId);
  return rows.map((v) => ({ ...v, roles: rolesForVenture(db, v.id) }));
}

// The state of an interest, derived from what each side has done.
export function interestStatus(row) {
  if (!row) return 'none';
  if (row.declined_by) return 'declined';
  if (row.collaborator_interested && row.owner_interested) return 'mutual';
  if (row.collaborator_interested) return 'waiting_for_owner';
  if (row.owner_interested) return 'waiting_for_collaborator';
  return 'none';
}

const INTEREST_SELECT = `
  SELECT i.*, r.title AS role_title, r.venture_id, r.filled_by_profile_id,
         v.title AS venture_title, v.owner_user_id, v.owner_name,
         p.name AS profile_name, p.user_id AS profile_user_id
  FROM interests i
  JOIN roles r ON r.id = i.role_id
  JOIN ventures v ON v.id = r.venture_id
  JOIN profiles p ON p.id = i.profile_id`;

const withStatus = (row) => (row ? { ...row, status: interestStatus(row), in_team: row.filled_by_profile_id === row.profile_id } : null);

export function getInterest(db, id) {
  return withStatus(db.prepare(`${INTEREST_SELECT} WHERE i.id = ?`).get(id));
}

export function findInterest(db, roleId, profileId) {
  return withStatus(db.prepare(`${INTEREST_SELECT} WHERE i.role_id = ? AND i.profile_id = ?`).get(roleId, profileId));
}

// One side says it is interested. Creates the row the first time.
export function expressInterest(db, roleId, profileId, side) {
  const column = side === 'owner' ? 'owner_interested' : 'collaborator_interested';
  db.prepare(
    `INSERT INTO interests (role_id, profile_id, ${column}) VALUES (?, ?, 1)
     ON CONFLICT (role_id, profile_id) DO UPDATE SET ${column} = 1, declined_by = NULL`
  ).run(roleId, profileId);
  return findInterest(db, roleId, profileId);
}

export function declineInterest(db, id, side) {
  db.prepare('UPDATE interests SET declined_by = ? WHERE id = ?').run(side, id);
  return getInterest(db, id);
}

export function interestsForProfile(db, profileId) {
  return db.prepare(`${INTEREST_SELECT} WHERE i.profile_id = ? ORDER BY i.id DESC`).all(profileId).map(withStatus);
}

export function interestsForOwner(db, userId) {
  return db.prepare(`${INTEREST_SELECT} WHERE v.owner_user_id = ? ORDER BY i.id DESC`).all(userId).map(withStatus);
}

// Interest rows for one role, keyed by profile id.
export function interestsByRole(db, roleId) {
  const rows = db.prepare(`${INTEREST_SELECT} WHERE i.role_id = ?`).all(roleId).map(withStatus);
  return new Map(rows.map((r) => [r.profile_id, r]));
}

// Interest rows for one person, keyed by role id.
export function interestsByProfile(db, profileId) {
  return new Map(interestsForProfile(db, profileId).map((r) => [r.role_id, r]));
}

export function listMessages(db, interestId) {
  return db
    .prepare(
      `SELECT m.id, m.body, m.created_at, m.sender_user_id, u.name AS sender_name
       FROM messages m JOIN users u ON u.id = m.sender_user_id
       WHERE m.interest_id = ? ORDER BY m.created_at, m.id`
    )
    .all(interestId);
}

export function addMessage(db, interestId, userId, body) {
  db.prepare('INSERT INTO messages (interest_id, sender_user_id, body, created_at) VALUES (?, ?, ?, ?)').run(
    interestId, userId, body.trim(), new Date().toISOString().replace('T', ' ').slice(0, 19)
  );
  return listMessages(db, interestId);
}

export function setRoleFilled(db, roleId, profileId) {
  db.prepare('UPDATE roles SET filled_by_profile_id = ? WHERE id = ?').run(profileId, roleId);
}

// Which roles are filled, and which required skills the team still lacks (acceptance test 13).
// A required skill is covered when someone already in the team has it at the level asked for.
export function teamGaps(db, ventureId) {
  const venture = getVenture(db, ventureId);
  if (!venture) return null;
  const members = venture.roles
    .filter((r) => r.filled_by_profile_id)
    .map((r) => ({ role: r.title, profile: getProfile(db, r.filled_by_profile_id) }))
    .filter((m) => m.profile);

  const required = new Map(); // skill name -> highest level any role asks for, and the roles asking
  for (const role of venture.roles) {
    for (const s of role.skills) {
      const entry = required.get(s.skill_id) ?? { skill_id: s.skill_id, name: s.name, level: 0, roles: [] };
      entry.level = Math.max(entry.level, s.min_level);
      entry.roles.push(role.title);
      required.set(s.skill_id, entry);
    }
  }
  const skills = [...required.values()].map((req) => {
    // The team member with the highest level in this skill, if anyone has it at all.
    let best = null;
    for (const m of members) {
      const has = m.profile.skills.find((s) => s.skill_id === req.skill_id);
      if (has && (!best || has.level > best.level)) best = { level: has.level, name: m.profile.name };
    }
    const covered = Boolean(best && best.level >= req.level);
    return { ...req, team_level: best?.level ?? 0, covered, covered_by: covered ? best.name : null };
  });
  skills.sort((a, b) => Number(a.covered) - Number(b.covered) || a.name.localeCompare(b.name));

  return {
    venture: { id: venture.id, title: venture.title },
    roles: venture.roles.map((r) => ({
      id: r.id, title: r.title, filled: Boolean(r.filled_by_profile_id),
      member: r.filled_by_profile_id ? { id: r.filled_by_profile_id, name: r.filled_by_name } : null,
    })),
    skills,
    missing: skills.filter((s) => !s.covered).map((s) => s.name),
  };
}
