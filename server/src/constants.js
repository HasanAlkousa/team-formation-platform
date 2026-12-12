// Shared vocabularies. Keeping them in one place means the seed script,
// the API validation and the matching engine all agree on the same values.

// Availability bands in hours per week, as proposed to the customer.
// The band number is what we store; a higher number means more time.
export const AVAILABILITY_BANDS = {
  1: 'under 5 h/week',
  2: '5–10 h/week',
  3: '10–20 h/week',
  4: '20–30 h/week',
  5: 'over 30 h/week',
};

// Four skill levels, as named in the customer's acceptance test 3.
export const SKILL_LEVELS = {
  1: 'learning',
  2: 'familiar',
  3: 'competent',
  4: 'expert',
};
export const MAX_SKILL_LEVEL = 4;

// A fixed set of commitment levels (acceptance test 5).
export const COMMITMENT_LEVELS = {
  1: 'hobby',
  2: 'side project',
  3: 'full-time',
};

// Two kinds of accounts that see different views (acceptance test 2).
export const ACCOUNT_TYPES = {
  owner: 'Idea owner',
  collaborator: 'Collaborator',
};

export const SECTORS = ['fintech', 'health', 'education', 'climate', 'gaming', 'e-commerce', 'mobility'];

export const STAGES = ['idea', 'prototype', 'early users', 'revenue'];

export const COMPENSATION_MODELS = ['equity', 'paid', 'equity + paid', 'unpaid / volunteer'];

// Matching weights on a 0-10 scale. The idea owner can change them on the
// ranked list (decided at customer meeting 3); these are the starting values.
// Availability is ALSO a hard filter (below the role's minimum = excluded),
// so its weight only rewards people who have more time than the minimum.
export const WEIGHT_KEYS = ['skills', 'availability', 'sector', 'commitment'];
export const MAX_WEIGHT = 10;
export const DEFAULT_WEIGHTS = {
  skills: 5,
  availability: 2,
  sector: 2,
  commitment: 1,
};
