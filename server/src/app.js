// Express app: defines the REST API. Kept separate from index.js so the
// tests can start the app with an in-memory database.
import express from 'express';
import cors from 'cors';
import * as repo from './repository.js';
import { rankCandidates, rankRoles, parseWeights } from './matching.js';
import {
  hashPassword, verifyPassword, createSession, deleteSession,
  sessionCookie, clearCookie, loadUser, requireLogin, rateLimit, failedLoginLimiter,
} from './auth.js';
import {
  AVAILABILITY_BANDS, SKILL_LEVELS, COMMITMENT_LEVELS, SECTORS, STAGES,
  COMPENSATION_MODELS, WEIGHT_KEYS, MAX_WEIGHT, ACCOUNT_TYPES,
} from './constants.js';

// Only accounts of the given type may continue (an idea owner and a collaborator
// see and do different things, acceptance test 2).
const requireAccount = (type) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ errors: ['You need to log in first.'] });
  if (req.user.account_type !== type) {
    return res.status(403).json({ errors: [`Only ${ACCOUNT_TYPES[type].toLowerCase()} accounts can do this.`] });
  }
  next();
};

const text = (v) => typeof v === 'string' && v.trim().length > 0;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createApp(db) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '100kb' }));
  app.use(loadUser(db));

  // Vocabularies the frontend needs for labels and form dropdowns.
  app.get('/api/meta', (req, res) => {
    res.json({
      availabilityBands: AVAILABILITY_BANDS, skillLevels: SKILL_LEVELS, commitmentLevels: COMMITMENT_LEVELS,
      sectors: SECTORS, stages: STAGES, compensationModels: COMPENSATION_MODELS,
      weightKeys: WEIGHT_KEYS, maxWeight: MAX_WEIGHT, defaultWeights: repo.getWeights(db), accountTypes: ACCOUNT_TYPES,
    });
  });

  // ---------- Accounts ----------
  const registerLimit = rateLimit({ max: 30, windowMs: 15 * 60 * 1000 });
  const loginFailures = failedLoginLimiter({ max: 10, windowMs: 15 * 60 * 1000 });

  app.post('/api/auth/register', registerLimit, (req, res) => {
    const { name, email, password, account_type: accountType } = req.body ?? {};
    const errors = [];
    if (!ACCOUNT_TYPES[accountType]) errors.push('Choose whether you have an idea or want to join one.');
    if (!text(name)) errors.push('Name is required.');
    if (!text(email) || !EMAIL.test(email.trim())) errors.push('Enter a valid email address.');
    if (typeof password !== 'string' || password.length < 8) errors.push('The password must be at least 8 characters.');
    if (errors.length) return res.status(400).json({ errors });
    if (repo.findUserByEmail(db, email)) return res.status(409).json({ errors: ['An account with this email already exists.'] });

    const userId = repo.createUser(db, { name, email, passwordHash: hashPassword(password), accountType });
    res.setHeader('Set-Cookie', sessionCookie(createSession(db, userId)));
    res.status(201).json({ user: { id: userId, name: name.trim(), email: email.trim().toLowerCase(), account_type: accountType, profile_id: null } });
  });

  app.post('/api/auth/login', (req, res) => {
    if (loginFailures.isBlocked(req.ip)) {
      return res.status(429).json({ errors: ['Too many failed attempts. Wait 15 minutes and try again.'] });
    }
    const { email, password } = req.body ?? {};
    const user = text(email) && typeof password === 'string' ? repo.findUserByEmail(db, email) : null;
    // Same message for unknown email and wrong password, so nobody can probe which emails exist.
    if (!user || !verifyPassword(password, user.password_hash)) {
      loginFailures.recordFailure(req.ip);
      return res.status(401).json({ errors: ['Wrong email or password.'] });
    }
    loginFailures.reset(req.ip);
    res.setHeader('Set-Cookie', sessionCookie(createSession(db, user.id)));
    const profile = db.prepare('SELECT id FROM profiles WHERE user_id = ?').get(user.id);
    res.json({ user: { id: user.id, name: user.name, email: user.email, account_type: user.account_type, profile_id: profile?.id ?? null } });
  });

  app.post('/api/auth/logout', (req, res) => {
    if (req.sessionToken) deleteSession(db, req.sessionToken);
    res.setHeader('Set-Cookie', clearCookie);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => res.json({ user: req.user }));

  // ---------- Skills and profiles ----------
  app.get('/api/skills', (req, res) => res.json(repo.listSkills(db)));

  app.get('/api/profiles', (req, res) => res.json(repo.listProfiles(db)));
  app.get('/api/profiles/:id', (req, res) => {
    const p = repo.getProfile(db, Number(req.params.id));
    return p ? res.json(p) : res.status(404).json({ error: 'Profile not found' });
  });

  // Create your own profile (one per account).
  app.post('/api/profiles', requireAccount('collaborator'), (req, res) => {
    if (req.user.profile_id) return res.status(409).json({ errors: ['You already have a profile. Edit it instead.'] });
    const errors = validateProfile(req.body, db);
    if (errors.length) return res.status(400).json({ errors });
    res.status(201).json(repo.createProfile(db, req.user.id, req.body));
  });

  // Edit a profile: only the owner may do it.
  app.put('/api/profiles/:id', requireLogin, (req, res) => {
    const id = Number(req.params.id);
    const existing = repo.getProfile(db, id);
    if (!existing) return res.status(404).json({ error: 'Profile not found' });
    if (existing.user_id !== req.user.id) return res.status(403).json({ errors: ['You can only edit your own profile.'] });
    const errors = validateProfile(req.body, db);
    if (errors.length) return res.status(400).json({ errors });
    res.json(repo.updateProfile(db, id, req.body));
  });

  // ---------- Ventures and matching ----------
  app.get('/api/ventures', (req, res) => res.json(repo.listVentures(db)));
  app.get('/api/ventures/:id', (req, res) => {
    const v = repo.getVenture(db, Number(req.params.id));
    return v ? res.json(v) : res.status(404).json({ error: 'Venture not found' });
  });

  app.post('/api/ventures', requireAccount('owner'), (req, res) => {
    const errors = validateVenture(req.body, db);
    if (errors.length) return res.status(400).json({ errors });
    res.status(201).json(repo.createVenture(db, req.body, req.user));
  });

  // Team composition: which roles are filled and which required skills are still missing.
  app.get('/api/ventures/:id/team', (req, res) => {
    const gaps = repo.teamGaps(db, Number(req.params.id));
    return gaps ? res.json(gaps) : res.status(404).json({ error: 'Venture not found' });
  });

  // Finds a role and checks that the logged-in user owns its venture.
  function ownedRole(req, res) {
    const found = repo.getRole(db, Number(req.params.id));
    if (!found) {
      res.status(404).json({ error: 'Role not found' });
      return null;
    }
    if (found.venture.owner_user_id !== req.user.id) {
      res.status(403).json({ errors: ['Only the owner of this venture can do this.'] });
      return null;
    }
    return found;
  }

  // Ranked candidates for one role, for its idea owner. scope=applicants ranks
  // only the people who expressed interest; scope=all ranks every collaborator.
  // The owner can pass their own weights, e.g. ?skills=2&availability=8&sector=2&commitment=1
  app.get('/api/roles/:id/matches', requireAccount('owner'), (req, res) => {
    const found = ownedRole(req, res);
    if (!found) return;
    const parsed = parseWeights(req.query, repo.getWeights(db));
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const interests = repo.interestsByRole(db, found.role.id);
    const applicantsOnly = req.query.scope === 'applicants';
    const profiles = repo.listProfiles(db).filter((p) => !applicantsOnly || interests.get(p.id)?.collaborator_interested);
    const result = rankCandidates(profiles, found.role, found.venture, parsed.weights);
    const attach = (entry) => {
      const i = interests.get(entry.profileId);
      return { ...entry, interest: i ? { id: i.id, status: i.status, in_team: i.in_team } : null };
    };
    res.json({
      role: found.role,
      venture: { id: found.venture.id, title: found.venture.title, sector: found.venture.sector },
      weights: parsed.weights,
      scope: applicantsOnly ? 'applicants' : 'all',
      ranked: result.ranked.map(attach),
      excluded: result.excluded.map(attach),
    });
  });

  // ---------- My pages ----------
  // A collaborator's own recommendations: every role ranked for their profile.
  app.get('/api/me/recommendations', requireAccount('collaborator'), (req, res) => {
    if (!req.user.profile_id) return res.status(409).json({ errors: ['Create your profile first.'] });
    const profile = repo.getProfile(db, req.user.profile_id);
    const parsed = parseWeights(req.query, repo.getWeights(db));
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    const openRoles = repo.listRolesWithVentures(db).filter(({ role }) => !role.filled_by_profile_id);
    const result = rankRoles(profile, openRoles, parsed.weights);
    const interests = repo.interestsByProfile(db, profile.id);
    const attach = (entry) => {
      const i = interests.get(entry.roleId);
      return { ...entry, interest: i ? { id: i.id, status: i.status } : null };
    };
    res.json({ profile: { id: profile.id, name: profile.name }, weights: parsed.weights, ranked: result.ranked.map(attach), excluded: result.excluded.map(attach) });
  });

  // An idea owner's ventures, with how many people are waiting for an answer per role.
  app.get('/api/me/ventures', requireAccount('owner'), (req, res) => {
    const ventures = repo.listVenturesByOwner(db, req.user.id);
    const waiting = repo.interestsForOwner(db, req.user.id).filter((i) => i.status === 'waiting_for_owner');
    res.json(ventures.map((v) => ({
      ...v,
      roles: v.roles.map((r) => ({ ...r, waiting: waiting.filter((i) => i.role_id === r.id).length })),
    })));
  });

  // Every interest the logged-in user is part of, from their own side.
  app.get('/api/me/interests', requireLogin, (req, res) => {
    if (req.user.account_type === 'owner') return res.json(repo.interestsForOwner(db, req.user.id));
    if (!req.user.profile_id) return res.json([]);
    res.json(repo.interestsForProfile(db, req.user.profile_id));
  });

  // ---------- Mutual interest ----------
  // A collaborator says they are interested in a role.
  app.post('/api/roles/:id/interest', requireAccount('collaborator'), (req, res) => {
    if (!req.user.profile_id) return res.status(409).json({ errors: ['Create your profile before you express interest.'] });
    const found = repo.getRole(db, Number(req.params.id));
    if (!found) return res.status(404).json({ error: 'Role not found' });
    if (found.role.filled_by_profile_id) return res.status(409).json({ errors: ['This role is already filled.'] });
    res.status(201).json(repo.expressInterest(db, found.role.id, req.user.profile_id, 'collaborator'));
  });

  // The idea owner says they are interested in a candidate (or accepts an applicant).
  app.post('/api/roles/:id/candidates/:profileId/interest', requireAccount('owner'), (req, res) => {
    const found = ownedRole(req, res);
    if (!found) return;
    const profile = repo.getProfile(db, Number(req.params.profileId));
    if (!profile) return res.status(404).json({ error: 'Profile not found' });
    if (found.role.filled_by_profile_id) return res.status(409).json({ errors: ['This role is already filled.'] });
    res.status(201).json(repo.expressInterest(db, found.role.id, profile.id, 'owner'));
  });

  // Which side of an interest the logged-in user is on, or null if neither.
  function sideOf(user, interest) {
    if (!user || !interest) return null;
    if (interest.owner_user_id === user.id) return 'owner';
    if (interest.profile_user_id === user.id) return 'collaborator';
    return null;
  }

  app.post('/api/interests/:id/decline', requireLogin, (req, res) => {
    const interest = repo.getInterest(db, Number(req.params.id));
    if (!interest) return res.status(404).json({ error: 'Interest not found' });
    const side = sideOf(req.user, interest);
    if (!side) return res.status(403).json({ errors: ['This is not your conversation.'] });
    res.json(repo.declineInterest(db, interest.id, side));
  });

  // The conversation. Messages are only shown and sent when both sides are interested.
  app.get('/api/interests/:id', requireLogin, (req, res) => {
    const interest = repo.getInterest(db, Number(req.params.id));
    if (!interest) return res.status(404).json({ error: 'Interest not found' });
    const side = sideOf(req.user, interest);
    if (!side) return res.status(403).json({ errors: ['This is not your conversation.'] });
    const mutual = interest.status === 'mutual';
    res.json({ interest, side, canMessage: mutual, messages: mutual ? repo.listMessages(db, interest.id) : [] });
  });

  const messageLimit = rateLimit({ max: 30, windowMs: 60 * 1000 });
  app.post('/api/interests/:id/messages', requireLogin, messageLimit, (req, res) => {
    const interest = repo.getInterest(db, Number(req.params.id));
    if (!interest) return res.status(404).json({ error: 'Interest not found' });
    if (!sideOf(req.user, interest)) return res.status(403).json({ errors: ['This is not your conversation.'] });
    if (interest.status !== 'mutual') {
      return res.status(403).json({ errors: ['You can only send messages when both sides are interested.'] });
    }
    const body = req.body?.body;
    if (!text(body)) return res.status(400).json({ errors: ['Write a message first.'] });
    if (body.length > 2000) return res.status(400).json({ errors: ['A message can be at most 2000 characters.'] });
    res.status(201).json(repo.addMessage(db, interest.id, req.user.id, body));
  });

  // ---------- Filling roles ----------
  app.post('/api/roles/:id/fill', requireAccount('owner'), (req, res) => {
    const found = ownedRole(req, res);
    if (!found) return;
    const interest = repo.findInterest(db, found.role.id, Number(req.body?.profile_id));
    if (!interest || interest.status !== 'mutual') {
      return res.status(409).json({ errors: ['You can only add someone to the team when the interest is mutual.'] });
    }
    repo.setRoleFilled(db, found.role.id, interest.profile_id);
    res.json(repo.teamGaps(db, found.venture.id));
  });

  app.delete('/api/roles/:id/fill', requireAccount('owner'), (req, res) => {
    const found = ownedRole(req, res);
    if (!found) return;
    repo.setRoleFilled(db, found.role.id, null);
    res.json(repo.teamGaps(db, found.venture.id));
  });

  // Anything else under /api is an unknown route.
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // Last resort: never send a stack trace to the browser.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ errors: ['The request was not valid JSON.'] });
    console.error(err);
    res.status(500).json({ errors: ['Something went wrong on the server.'] });
  });

  return app;
}

function validSkillIds(db) {
  return new Set(repo.listSkills(db).map((s) => s.id));
}

// Skills must come from the fixed list, each once, with a valid level.
function validateSkills(skills, levelKey, db, prefix = '') {
  const errors = [];
  if (!Array.isArray(skills) || skills.length === 0) return [`${prefix}Add at least one skill.`];
  const valid = validSkillIds(db);
  const seen = new Set();
  for (const s of skills) {
    if (!valid.has(s?.skill_id)) errors.push(`${prefix}Skills must come from the skill list.`);
    if (!SKILL_LEVELS[s?.[levelKey]]) errors.push(`${prefix}Choose a level for every skill.`);
    if (seen.has(s?.skill_id)) errors.push(`${prefix}The same skill is listed twice.`);
    seen.add(s?.skill_id);
  }
  return [...new Set(errors)];
}

export function validateProfile(body, db) {
  if (!body || typeof body !== 'object') return ['Request body is missing.'];
  const errors = [];
  if (!text(body.name)) errors.push('Name is required.');
  if (!text(body.headline)) errors.push('Headline is required.');
  if (!text(body.location)) errors.push('Location is required.');
  if (!AVAILABILITY_BANDS[body.availability_band]) errors.push('Choose your availability.');
  if (!COMMITMENT_LEVELS[body.commitment]) errors.push('Choose a commitment level.');
  if (!Array.isArray(body.sectors) || body.sectors.some((s) => !SECTORS.includes(s))) errors.push('Sectors must come from the list.');
  else if (body.sectors.length === 0) errors.push('Choose at least one sector you are interested in.');
  if (typeof body.about === 'string' && body.about.length > 1000) errors.push('About can be at most 1000 characters.');
  return [...errors, ...validateSkills(body.skills, 'level', db)];
}

export function validateVenture(body, db) {
  if (!body || typeof body !== 'object') return ['Request body is missing.'];
  const errors = [];
  if (!text(body.title)) errors.push('Title is required.');
  if (!text(body.pitch)) errors.push('Description is required.');
  if (!SECTORS.includes(body.sector)) errors.push('Choose a sector from the list.');
  if (!STAGES.includes(body.stage)) errors.push('Choose a stage from the list.');
  if (!COMPENSATION_MODELS.includes(body.compensation)) errors.push('Choose a compensation model from the list.');
  if (!COMMITMENT_LEVELS[body.commitment]) errors.push('Choose a commitment level.');
  if (!Array.isArray(body.roles) || body.roles.length === 0) {
    errors.push('Add at least one role.');
    return errors;
  }
  body.roles.forEach((r, i) => {
    const n = `Role ${i + 1}: `;
    if (!text(r?.title)) errors.push(`${n}title is required.`);
    if (!AVAILABILITY_BANDS[r?.min_availability_band]) errors.push(`${n}choose a minimum availability.`);
    errors.push(...validateSkills(r?.skills, 'min_level', db, n));
  });
  return errors;
}
