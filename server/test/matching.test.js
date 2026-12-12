// Unit tests for the matching rules agreed with the customer. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankCandidates, scoreCandidate, listText } from '../src/matching.js';

const venture = { sector: 'fintech', commitment: 2 };
const role = {
  min_availability_band: 3,
  skills: [
    { skill_id: 1, name: 'React', min_level: 2 },
    { skill_id: 2, name: 'SQL', min_level: 2 },
  ],
};
const person = (id, name, band, skills, sectors = ['fintech'], commitment = 2) => ({ id, name, headline: '', availability_band: band, commitment, sectors, skills });

test('availability below the minimum excludes the candidate', () => {
  const { ranked, excluded } = rankCandidates([person(1, 'Low', 2, [])], role, venture);
  assert.equal(ranked.length, 0);
  assert.equal(excluded.length, 1);
  assert.match(excluded[0].reason, /below the role's minimum/);
});

test('missing skills lower the score but do not exclude', () => {
  const full = person(1, 'Full', 3, [{ skill_id: 1, level: 2 }, { skill_id: 2, level: 2 }]);
  const half = person(2, 'Half', 3, [{ skill_id: 1, level: 2 }]);
  const { ranked, excluded } = rankCandidates([half, full], role, venture);
  assert.equal(excluded.length, 0);
  assert.deepEqual(ranked.map((r) => r.name), ['Full', 'Half']);
  assert.match(ranked[1].explanation.map((l) => l.text).join(' '), /Missing SQL/);
});

test('explanation names the matching skills in words', () => {
  const r = scoreCandidate(person(1, 'A', 4, [{ skill_id: 1, level: 3 }, { skill_id: 2, level: 2 }]), role, venture);
  assert.equal(r.explanation[0].kind, 'met');
  assert.match(r.explanation[0].text, /React \(competent\) and SQL \(familiar\) meet the role's skill requirements/);
  assert.ok(r.explanation.some((line) => line.text.includes('Sector interest fintech matches')));
});

test('listText joins items in readable English', () => {
  assert.equal(listText(['A']), 'A');
  assert.equal(listText(['A', 'B']), 'A and B');
  assert.equal(listText(['A', 'B', 'C']), 'A, B and C');
});

// ---------- Sprint 2 ----------
import { parseWeights, rankRoles } from '../src/matching.js';

test('the idea owner can make availability more important than skills', () => {
  const role2 = { min_availability_band: 2, skills: role.skills };
  const skilled = person(1, 'Skilled', 2, [{ skill_id: 1, level: 3 }, { skill_id: 2, level: 3 }]);
  const available = person(2, 'Available', 5, [{ skill_id: 1, level: 2 }]);
  const bySkills = rankCandidates([skilled, available], role2, venture, { skills: 10, availability: 0, sector: 0, commitment: 0 });
  const byTime = rankCandidates([skilled, available], role2, venture, { skills: 0, availability: 10, sector: 0, commitment: 0 });
  assert.equal(bySkills.ranked[0].name, 'Skilled');
  assert.equal(byTime.ranked[0].name, 'Available');
});

test('weights never bring back someone below the minimum availability', () => {
  const low = person(1, 'Low', 1, [{ skill_id: 1, level: 3 }, { skill_id: 2, level: 3 }]);
  const { ranked, excluded } = rankCandidates([low], role, venture, { skills: 10, availability: 0, sector: 0, commitment: 0 });
  assert.equal(ranked.length, 0);
  assert.equal(excluded.length, 1);
});

test('weights are validated', () => {
  assert.deepEqual(parseWeights({}).weights, { skills: 5, availability: 2, sector: 2, commitment: 1 });
  assert.equal(parseWeights({ skills: '7' }).weights.skills, 7);
  assert.match(parseWeights({ skills: '11' }).error, /from 0 to 10/);
  assert.match(parseWeights({ skills: 'abc' }).error, /from 0 to 10/);
  assert.match(parseWeights({ skills: 0, availability: 0, sector: 0, commitment: 0 }).error, /at least one/i);
});

test('roles are ranked for one person, with the same hard filter and explanation', () => {
  const me = person(1, 'Me', 3, [{ skill_id: 1, level: 3 }, { skill_id: 2, level: 2 }]);
  const roles = [
    { role: { id: 10, title: 'Good fit', min_availability_band: 2, skills: role.skills }, venture: { id: 1, title: 'A', sector: 'fintech', commitment: 2 } },
    { role: { id: 11, title: 'Weak fit', min_availability_band: 2, skills: [{ skill_id: 9, name: 'Swift', min_level: 2 }] }, venture: { id: 2, title: 'B', sector: 'health', commitment: 2 } },
    { role: { id: 12, title: 'Too much time', min_availability_band: 5, skills: role.skills }, venture: { id: 3, title: 'C', sector: 'fintech', commitment: 2 } },
  ];
  const { ranked, excluded } = rankRoles(me, roles);
  assert.deepEqual(ranked.map((r) => r.roleTitle), ['Good fit', 'Weak fit']);
  assert.deepEqual(excluded.map((r) => r.roleTitle), ['Too much time']);
  assert.match(ranked[1].explanation.map((l) => l.text).join(' '), /Missing Swift/);
});
