// Matching engine. Pure functions with no database access, so they are easy
// to unit test and easy to explain.
//
// Rules agreed with the customer:
//  - Availability below the role's minimum is a HARD FILTER: the candidate is excluded.
//  - Missing or weaker skills only LOWER the score; they never exclude anyone.
//  - Every result carries a written explanation of what matched and what did not.

import { AVAILABILITY_BANDS, SKILL_LEVELS, COMMITMENT_LEVELS, DEFAULT_WEIGHTS, WEIGHT_KEYS, MAX_WEIGHT } from './constants.js';

// "A", "A and B", "A, B and C"
export function listText(items) {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

// Returns { excluded: true, reason } when the hard filter removes the candidate.
export function passesHardFilter(profile, role) {
  if (profile.availability_band < role.min_availability_band) {
    return {
      excluded: true,
      reason: `Availability ${AVAILABILITY_BANDS[profile.availability_band]} is below the role's minimum of ${AVAILABILITY_BANDS[role.min_availability_band]}.`,
    };
  }
  return { excluded: false };
}

// Scores one candidate who already passed the hard filter.
export function scoreCandidate(profile, role, venture, weights = DEFAULT_WEIGHTS) {
  const owned = new Map(profile.skills.map((s) => [s.skill_id, s]));

  // 1. Skills: full credit when the level is met, partial when lower, zero when missing.
  const met = [];
  const below = [];
  const missing = [];
  let skillPoints = 0;
  for (const req of role.skills) {
    const have = owned.get(req.skill_id);
    if (!have) {
      missing.push(req.name);
    } else if (have.level >= req.min_level) {
      met.push(`${req.name} (${SKILL_LEVELS[have.level]})`);
      skillPoints += 1;
    } else {
      below.push(`${req.name} is ${SKILL_LEVELS[have.level]}, the role asks for ${SKILL_LEVELS[req.min_level]}`);
      skillPoints += have.level / req.min_level;
    }
  }
  const skills = role.skills.length ? skillPoints / role.skills.length : 1;

  // 2. Availability: meeting the minimum gives half credit, the top band gives full credit.
  const span = 5 - role.min_availability_band;
  const availability = span === 0 ? 1 : 0.5 + 0.5 * ((profile.availability_band - role.min_availability_band) / span);

  // 3. Sector interest.
  const sectorMatch = profile.sectors.includes(venture.sector);
  const sector = sectorMatch ? 1 : 0;

  // 4. Commitment: one step below is half credit, two steps below is none.
  const gap = venture.commitment - profile.commitment;
  const commitment = gap <= 0 ? 1 : gap === 1 ? 0.5 : 0;

  const parts = { skills, availability, sector, commitment };
  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);
  const score = Object.entries(weights).reduce((sum, [k, w]) => sum + w * parts[k], 0) / totalWeight;

  // Written explanation, in the order the customer asked for it.
  // Each line has a kind so the interface can mark it: met, partial or missing.
  const explanation = [];
  const say = (kind, text) => explanation.push({ kind, text });
  if (met.length) say('met', `${listText(met)} ${met.length === 1 ? 'meets' : 'meet'} the role's skill requirements.`);
  for (const b of below) say('partial', `${b}.`);
  if (missing.length) say('missing', `Missing ${listText(missing)}, so ranked lower but not excluded.`);
  say('met', `Availability ${AVAILABILITY_BANDS[profile.availability_band]} meets the minimum of ${AVAILABILITY_BANDS[role.min_availability_band]}.`);
  say(
    sectorMatch ? 'met' : 'missing',
    sectorMatch ? `Sector interest ${venture.sector} matches.` : `No stated interest in the ${venture.sector} sector.`
  );
  say(
    gap <= 0 ? 'met' : 'partial',
    gap <= 0
      ? `Commitment level ${COMMITMENT_LEVELS[profile.commitment]} meets the venture's ${COMMITMENT_LEVELS[venture.commitment]}.`
      : `Commitment level ${COMMITMENT_LEVELS[profile.commitment]} is below the venture's ${COMMITMENT_LEVELS[venture.commitment]}.`
  );

  return {
    profileId: profile.id,
    name: profile.name,
    headline: profile.headline,
    score: Math.round(score * 100),
    parts: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Math.round(v * 100)])),
    explanation,
  };
}

// Ranks all candidates for one role.
export function rankCandidates(profiles, role, venture, weights = DEFAULT_WEIGHTS) {
  const ranked = [];
  const excluded = [];
  for (const p of profiles) {
    const filter = passesHardFilter(p, role);
    if (filter.excluded) excluded.push({ profileId: p.id, name: p.name, reason: filter.reason });
    else ranked.push(scoreCandidate(p, role, venture, weights));
  }
  ranked.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return { ranked, excluded };
}

// Reads weights chosen by the idea owner (for example from the URL query).
// Missing values fall back to the defaults. Returns { weights } or { error }.
export function parseWeights(input = {}, defaults = DEFAULT_WEIGHTS) {
  const weights = {};
  for (const key of WEIGHT_KEYS) {
    if (input[key] === undefined || input[key] === '') {
      weights[key] = defaults[key];
      continue;
    }
    const value = Number(input[key]);
    if (!Number.isFinite(value) || value < 0 || value > MAX_WEIGHT) {
      return { error: `The weight for ${key} must be a number from 0 to ${MAX_WEIGHT}.` };
    }
    weights[key] = value;
  }
  if (WEIGHT_KEYS.every((k) => weights[k] === 0)) {
    return { error: 'At least one weight must be above zero.' };
  }
  return { weights };
}

// The other direction: ranks every open role for one person.
// `roles` is a list of { role, venture }. Same hard filter and same explanation.
export function rankRoles(profile, roles, weights = DEFAULT_WEIGHTS) {
  const ranked = [];
  const excluded = [];
  for (const { role, venture } of roles) {
    const where = { roleId: role.id, roleTitle: role.title, ventureId: venture.id, ventureTitle: venture.title };
    const filter = passesHardFilter(profile, role);
    if (filter.excluded) {
      excluded.push({ ...where, reason: filter.reason });
      continue;
    }
    const { score, parts, explanation } = scoreCandidate(profile, role, venture, weights);
    ranked.push({ ...where, score, parts, explanation });
  }
  ranked.sort((a, b) => b.score - a.score || a.ventureTitle.localeCompare(b.ventureTitle));
  return { ranked, excluded };
}
