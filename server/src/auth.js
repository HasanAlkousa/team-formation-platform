// Authentication: password hashing, sessions in an HttpOnly cookie, and a
// simple rate limit on login attempts. Uses only Node's built-in crypto module.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SESSION_DAYS = 7;
export const COOKIE_NAME = 'sid';

// Stores "salt:hash". The salt makes identical passwords produce different hashes.
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const expected = Buffer.from(hash, 'hex');
  const actual = scryptSync(password, salt, 64);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function createSession(db, userId) {
  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expires);
  return token;
}

export function deleteSession(db, token) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export function sessionCookie(token) {
  return `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 86400}`;
}

export const clearCookie = `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;

function readCookie(header, name) {
  for (const part of (header ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

// Express middleware: sets req.user (or null) from the session cookie.
export function loadUser(db) {
  return (req, res, next) => {
    req.sessionToken = readCookie(req.headers.cookie, COOKIE_NAME);
    req.user = null;
    if (req.sessionToken) {
      const row = db
        .prepare(
          `SELECT u.id, u.name, u.email, u.account_type, p.id AS profile_id
           FROM sessions s JOIN users u ON u.id = s.user_id
           LEFT JOIN profiles p ON p.user_id = u.id
           WHERE s.token = ? AND s.expires_at > ?`
        )
        .get(req.sessionToken, new Date().toISOString());
      if (row) req.user = { ...row };
    }
    next();
  };
}

export function requireLogin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'You need to log in first.' });
  next();
}

// At most `max` attempts per IP address within the time window.
export function rateLimit({ max, windowMs }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const entry = hits.get(req.ip);
    if (!entry || entry.resetAt < now) {
      hits.set(req.ip, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      return res.status(429).json({ error: 'Too many attempts. Wait a few minutes and try again.' });
    }
    next();
  };
}

// Counts only FAILED login attempts per IP, so normal use never gets blocked
// but someone guessing passwords is stopped after `max` failures.
export function failedLoginLimiter({ max, windowMs }) {
  const failures = new Map();
  const current = (ip) => {
    const entry = failures.get(ip);
    if (entry && entry.resetAt < Date.now()) failures.delete(ip);
    return failures.get(ip);
  };
  return {
    isBlocked: (ip) => (current(ip)?.count ?? 0) >= max,
    recordFailure(ip) {
      const entry = current(ip);
      if (entry) entry.count += 1;
      else failures.set(ip, { count: 1, resetAt: Date.now() + windowMs });
    },
    reset: (ip) => failures.delete(ip),
  };
}
