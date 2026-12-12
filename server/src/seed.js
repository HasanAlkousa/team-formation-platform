// Seed script: recreates the database and fills it with realistic test data.
// Run with:  npm run seed   (from the project root)
// Running it again resets everything to this known state, which is useful before a demo.
import { openDb, createSchema, DB_PATH } from './db.js';
import { DEFAULT_WEIGHTS } from './constants.js';
import { hashPassword } from './auth.js';

// Every test account logs in as <first name>@example.com with this password.
export const DEMO_PASSWORD = 'demo1234';
const emailFor = (name) => `${name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}@example.com`;

// The fixed skill list maintained by an admin.
const SKILLS = {
  Engineering: ['JavaScript', 'TypeScript', 'React', 'Node.js', 'Python', 'SQL', 'Java', 'Swift', 'Kotlin', 'Docker', 'Machine learning'],
  Design: ['UI design', 'UX research', 'Figma', 'Graphic design'],
  Business: ['Business development', 'Marketing', 'Sales', 'Finance', 'Product management'],
  Domain: ['Healthcare', 'Teaching', 'Sustainability'],
};

// [name, headline, availabilityBand 1-5, commitment 1-3, location, remote, sectors, { skill: level }, about]
// Skill levels below are written on a 1-3 scale and shifted up one step when
// inserted (1 familiar, 2 competent, 3 expert); LEARNING lists the level-1 skills.
const PROFILES = [
  ['Amira Haddad', 'Full-stack developer who likes shipping early', 4, 2, 'Karlskrona', 1, ['fintech', 'e-commerce'], { JavaScript: 3, React: 3, 'Node.js': 3, SQL: 2, TypeScript: 2 }, 'Built two web shops as a freelancer.'],
  ['Erik Lindqvist', 'Backend developer, databases and APIs', 3, 2, 'Malmö', 1, ['fintech', 'health'], { Python: 3, SQL: 3, Docker: 2, 'Node.js': 1 }, 'Five years of backend work at a bank.'],
  ['Sofia Berg', 'Product designer with a research background', 3, 2, 'Stockholm', 1, ['health', 'education'], { 'UI design': 3, 'UX research': 3, Figma: 3 }, 'Loves user interviews.'],
  ['Jonas Ek', 'Student developer, eager to learn', 2, 1, 'Karlskrona', 1, ['gaming', 'education'], { JavaScript: 2, React: 1, Python: 1 }, 'Second-year software engineering student.'],
  ['Leila Nasser', 'Growth marketer for early-stage startups', 4, 3, 'Göteborg', 1, ['e-commerce', 'fintech'], { Marketing: 3, Sales: 2, 'Business development': 2 }, 'Grew a D2C brand from zero to 10k customers.'],
  ['Oskar Nilsson', 'Mobile developer, iOS and Android', 5, 3, 'Lund', 0, ['mobility', 'health'], { Swift: 3, Kotlin: 3, 'UI design': 1 }, 'Wants to go full-time on a startup.'],
  ['Hanna Svensson', 'Nurse moving into health tech', 2, 1, 'Växjö', 1, ['health'], { Healthcare: 3, 'UX research': 1 }, 'Works shifts, can help evenings.'],
  ['Ahmed Karimi', 'Data scientist and ML engineer', 4, 2, 'Stockholm', 1, ['fintech', 'climate'], { Python: 3, 'Machine learning': 3, SQL: 2 }, 'Built fraud detection models.'],
  ['Maja Holm', 'Teacher and edtech enthusiast', 3, 2, 'Karlskrona', 1, ['education'], { Teaching: 3, 'Product management': 1, Figma: 1 }, 'Ten years in upper secondary school.'],
  ['Viktor Åberg', 'DevOps engineer', 1, 1, 'Umeå', 1, ['climate', 'mobility'], { Docker: 3, 'Node.js': 2, Python: 2 }, 'Very limited time right now, maybe later.'],
  ['Nora Lind', 'Frontend developer focused on accessibility', 3, 2, 'Malmö', 1, ['education', 'health'], { React: 3, TypeScript: 3, JavaScript: 3, 'UI design': 2 }, 'Cares about inclusive design.'],
  ['Samir Aziz', 'Finance student with startup experience', 3, 2, 'Lund', 1, ['fintech'], { Finance: 3, 'Business development': 2, Sales: 1 }, 'Ran the finances of a student union.'],
  ['Elin Forsberg', 'Sustainability consultant', 2, 1, 'Göteborg', 1, ['climate'], { Sustainability: 3, 'Business development': 2 }, 'Helps companies measure emissions.'],
  ['Lucas Moreau', 'Game developer and 3D hobbyist', 4, 2, 'Karlskrona', 1, ['gaming'], { JavaScript: 2, TypeScript: 2, 'Graphic design': 2 }, 'Makes small browser games.'],
  ['Ida Johansson', 'Product manager, B2B SaaS', 3, 2, 'Stockholm', 1, ['fintech', 'e-commerce'], { 'Product management': 3, 'UX research': 2, SQL: 1 }, 'Has led two product launches.'],
  ['Kevin Park', 'Java backend developer', 4, 3, 'Växjö', 0, ['mobility', 'e-commerce'], { Java: 3, SQL: 3, Docker: 2 }, 'Prefers on-site work.'],
  ['Fatima Yusuf', 'Junior UX designer', 4, 2, 'Karlskrona', 1, ['health', 'education'], { Figma: 2, 'UI design': 2, 'UX research': 1 }, 'Just finished a UX bootcamp.'],
  ['Anton Wikström', 'Sales lead with a technical background', 3, 2, 'Malmö', 1, ['e-commerce', 'mobility'], { Sales: 3, 'Business development': 3, SQL: 1 }, 'Former developer turned sales.'],
  ['Clara Nyström', 'Graphic designer and illustrator', 2, 1, 'Lund', 1, ['gaming', 'e-commerce'], { 'Graphic design': 3, Figma: 2, Marketing: 1 }, 'Freelances on the side of her studies.'],
  ['Rami Saleh', 'Python developer interested in climate tech', 5, 3, 'Göteborg', 1, ['climate', 'mobility'], { Python: 2, SQL: 2, 'Machine learning': 1, Sustainability: 2 }, 'Looking for a full-time co-founder role.'],
];

// Ventures: [title, pitch, sector, stage, compensation, commitment, owner, roles]
// role: [title, minAvailabilityBand, { skill: minLevel }]
const VENTURES = [
  ['Splitwise for student housing', 'An app where students sharing a flat split rent, bills and groceries automatically.', 'fintech', 'prototype', 'equity', 2, 'Samir Aziz',
    [['Full-stack developer', 3, { React: 2, 'Node.js': 2, SQL: 2 }], ['Growth marketer', 2, { Marketing: 2 }]]],
  ['Shift-swap for nurses', 'Nurses swap shifts with each other in minutes instead of through a spreadsheet.', 'health', 'idea', 'equity', 2, 'Hanna Svensson',
    [['Mobile developer', 3, { Swift: 2, Kotlin: 2 }], ['UX designer', 2, { 'UX research': 2, Figma: 2 }]]],
  ['Carbon receipts', 'Shows the carbon footprint of every purchase on your digital receipt.', 'climate', 'idea', 'equity + paid', 2, 'Elin Forsberg',
    [['Data engineer', 3, { Python: 2, SQL: 2, 'Machine learning': 1 }], ['Business developer', 2, { 'Business development': 2 }]]],
  ['Homework buddy', 'Pairs upper-secondary students with university tutors for short video sessions.', 'education', 'early users', 'paid', 1, 'Maja Holm',
    [['Frontend developer', 2, { React: 2, JavaScript: 2 }], ['Product designer', 2, { 'UI design': 2, Figma: 1 }]]],
  ['Pixel football manager', 'A retro browser football manager game with community leagues.', 'gaming', 'prototype', 'unpaid / volunteer', 1, 'Lucas Moreau',
    [['Game developer', 2, { JavaScript: 2, TypeScript: 1 }], ['Pixel artist', 1, { 'Graphic design': 2 }]]],
  ['Local bike courier network', 'Connects small shops with independent bike couriers for same-day delivery.', 'mobility', 'revenue', 'paid', 3, 'Anton Wikström',
    [['Backend developer', 4, { Java: 2, SQL: 2, Docker: 1 }], ['Sales lead', 3, { Sales: 2, 'Business development': 2 }]]],
  ['Second-hand fashion marketplace', 'A curated marketplace for pre-owned designer clothes, with authenticity checks.', 'e-commerce', 'early users', 'equity', 2, 'Leila Nasser',
    [['Full-stack developer', 3, { JavaScript: 2, React: 2, SQL: 1 }], ['Product manager', 3, { 'Product management': 2 }], ['Brand designer', 2, { 'Graphic design': 2, 'UI design': 1 }]]],
];

// Skills these collaborators are still learning (level 1).
const LEARNING = { 'Jonas Ek': ['React', 'Python'], 'Fatima Yusuf': ['UX research'], 'Clara Nyström': ['Marketing'] };
const level = (name, skill, old) => (LEARNING[name]?.includes(skill) ? 1 : old + 1);

// Idea owners have their own accounts, one per venture, in the same order as VENTURES.
const OWNERS = ['Sara Lindberg', 'Johan Berg', 'Emma Strand', 'Petra Holm', 'Daniel Roos', 'Lina Dahl', 'Mikael Sund'];

const db = openDb();
createSchema(db);

db.exec('BEGIN');
const skillId = {};
const insertSkill = db.prepare('INSERT INTO skills (name, category) VALUES (?, ?)');
for (const [category, names] of Object.entries(SKILLS)) {
  for (const name of names) skillId[name] = Number(insertSkill.run(name, category).lastInsertRowid);
}

const insertUser = db.prepare('INSERT INTO users (name, email, password_hash, account_type) VALUES (?, ?, ?, ?)');
const passwordHash = hashPassword(DEMO_PASSWORD);
const userIdByName = {};
const profileIdByName = {};
const insertProfile = db.prepare(
  'INSERT INTO profiles (user_id, name, headline, availability_band, commitment, location, remote, about) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
);
const insertProfileSkill = db.prepare('INSERT INTO profile_skills (profile_id, skill_id, level) VALUES (?, ?, ?)');
const insertSector = db.prepare('INSERT INTO profile_sectors (profile_id, sector) VALUES (?, ?)');
for (const [name, headline, band, commitment, location, remote, sectors, skills, about] of PROFILES) {
  const uid = Number(insertUser.run(name, emailFor(name), passwordHash, 'collaborator').lastInsertRowid);
  userIdByName[name] = uid;
  const pid = Number(insertProfile.run(uid, name, headline, band, commitment, location, remote, about).lastInsertRowid);
  profileIdByName[name] = pid;
  for (const [skill, lvl] of Object.entries(skills)) insertProfileSkill.run(pid, skillId[skill], level(name, skill, lvl));
  for (const s of sectors) insertSector.run(pid, s);
}

const insertVenture = db.prepare(
  'INSERT INTO ventures (title, pitch, sector, stage, compensation, commitment, owner_name, owner_user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
);
const insertRole = db.prepare('INSERT INTO roles (venture_id, title, min_availability_band) VALUES (?, ?, ?)');
const insertRoleSkill = db.prepare('INSERT INTO role_skills (role_id, skill_id, min_level) VALUES (?, ?, ?)');
const roleId = {};
VENTURES.forEach(([title, pitch, sector, stage, compensation, commitment, , roles], i) => {
  const owner = OWNERS[i];
  const ownerId = Number(insertUser.run(owner, emailFor(owner), passwordHash, 'owner').lastInsertRowid);
  userIdByName[owner] = ownerId;
  // Spread creation dates over the last weeks so the list looks realistic.
  const created = new Date(Date.UTC(2026, 8, 1 + i * 2)).toISOString().replace('T', ' ').slice(0, 19);
  const vid = insertVenture.run(title, pitch, sector, stage, compensation, commitment, owner, ownerId, created).lastInsertRowid;
  for (const [roleTitle, minBand, skills] of roles) {
    const rid = Number(insertRole.run(vid, roleTitle, minBand).lastInsertRowid);
    roleId[`${title}|${roleTitle}`] = rid;
    for (const [skill, minLevel] of Object.entries(skills)) insertRoleSkill.run(rid, skillId[skill], minLevel + 1);
  }
});

// Example interest, so every state can be shown at a demo:
// [venture, role, collaborator, collaborator interested, owner interested]
const INTERESTS = [
  ['Splitwise for student housing', 'Full-stack developer', 'Amira Haddad', 1, 0],   // waiting for the idea owner
  ['Splitwise for student housing', 'Full-stack developer', 'Erik Lindqvist', 0, 1], // waiting for the collaborator
  // More applicants for the same role, so the owner's ranked list shows the hard filter and the weights:
  ['Splitwise for student housing', 'Full-stack developer', 'Ahmed Karimi', 1, 0],   // lacks React and Node.js: ranked lower
  ['Splitwise for student housing', 'Full-stack developer', 'Rami Saleh', 1, 0],     // most time: first if availability weighs most
  ['Splitwise for student housing', 'Full-stack developer', 'Kevin Park', 1, 0],
  ['Splitwise for student housing', 'Full-stack developer', 'Viktor Åberg', 1, 0],   // under 5 h/week: left out by the hard filter
  ['Splitwise for student housing', 'Growth marketer', 'Leila Nasser', 1, 1],        // mutual, and in the team
  ['Homework buddy', 'Frontend developer', 'Nora Lind', 1, 1],                       // mutual
  ['Second-hand fashion marketplace', 'Full-stack developer', 'Amira Haddad', 1, 0],
];
const insertInterest = db.prepare(
  'INSERT INTO interests (role_id, profile_id, collaborator_interested, owner_interested) VALUES (?, ?, ?, ?)'
);
const interestId = {};
for (const [venture, role, person, c, o] of INTERESTS) {
  interestId[`${venture}|${role}|${person}`] = Number(
    insertInterest.run(roleId[`${venture}|${role}`], profileIdByName[person], c, o).lastInsertRowid
  );
}
db.prepare('UPDATE roles SET filled_by_profile_id = ? WHERE id = ?').run(
  profileIdByName['Leila Nasser'], roleId['Splitwise for student housing|Growth marketer']
);
const insertMessage = db.prepare('INSERT INTO messages (interest_id, sender_user_id, body, created_at) VALUES (?, ?, ?, ?)');
const leila = interestId['Splitwise for student housing|Growth marketer|Leila Nasser'];
insertMessage.run(leila, userIdByName['Sara Lindberg'], 'Hi Leila! Great to match. Do you have time for a call this week?', '2026-10-12 10:00:00');
insertMessage.run(leila, userIdByName['Leila Nasser'], 'Hi Sara! Yes, Thursday afternoon works for me.', '2026-10-12 11:30:00');

db.prepare("INSERT INTO settings (key, value) VALUES ('weights', ?)").run(JSON.stringify(DEFAULT_WEIGHTS));
db.exec('COMMIT');

console.log(`Seeded ${PROFILES.length} collaborators, ${OWNERS.length} idea owners, ${VENTURES.length} ventures and ${Object.values(SKILLS).flat().length} skills into ${DB_PATH}`);
console.log(`Log in with <first name>@example.com and the password "${DEMO_PASSWORD}": e.g. sara@example.com (idea owner) or amira@example.com (collaborator)`);
