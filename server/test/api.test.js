// API tests: start the real Express app on a free port with an in-memory database.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openDb, createSchema } from '../src/db.js';
import { createApp } from '../src/app.js';
import { hashPassword, verifyPassword } from '../src/auth.js';

let server;
let base;

before(async () => {
  const db = openDb(':memory:');
  createSchema(db);
  db.prepare("INSERT INTO skills (name, category) VALUES ('React', 'Engineering'), ('SQL', 'Engineering')").run();
  server = createApp(db).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => server.close());

// A tiny client that keeps the session cookie between requests, like a browser.
function client() {
  let cookie = '';
  return async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, body: await res.json() };
  };
}

// Registers a new account of the given type ('owner' or 'collaborator') and returns its client.
async function signUp(name, accountType = 'collaborator') {
  const api = client();
  const res = await api('POST', '/auth/register', {
    name, email: `${name.toLowerCase().replace(/\s/g, '')}@test.se`, password: 'password1', account_type: accountType,
  });
  assert.equal(res.status, 201);
  return api;
}

const ventureInput = {
  title: 'T', pitch: 'P', sector: 'fintech', stage: 'idea', compensation: 'equity', commitment: 2,
  roles: [{ title: 'Dev', min_availability_band: 2, skills: [{ skill_id: 1, min_level: 3 }, { skill_id: 2, min_level: 2 }] }],
};

const profileInput = {
  name: 'Test Person', headline: 'Developer', location: 'Karlskrona', availability_band: 3, commitment: 2,
  remote: true, sectors: ['fintech'], skills: [{ skill_id: 1, level: 2 }], about: '',
};

test('passwords are stored hashed and can be verified', () => {
  const stored = hashPassword('secret123');
  assert.ok(!stored.includes('secret123'));
  assert.ok(verifyPassword('secret123', stored));
  assert.ok(!verifyPassword('wrong-password', stored));
});

test('register, log out and log in again', async () => {
  const api = client();
  const reg = await api('POST', '/auth/register', { name: 'Alice', email: 'alice@test.se', password: 'password1', account_type: 'collaborator' });
  assert.equal(reg.status, 201);
  assert.equal((await api('GET', '/auth/me')).body.user.email, 'alice@test.se');
  await api('POST', '/auth/logout');
  assert.equal((await api('GET', '/auth/me')).body.user, null);
  const login = await api('POST', '/auth/login', { email: 'alice@test.se', password: 'password1' });
  assert.equal(login.status, 200);
});

test('a wrong password gives an error and no session', async () => {
  const api = client();
  await api('POST', '/auth/register', { name: 'Bob', email: 'bob@test.se', password: 'password1', account_type: 'owner' });
  await api('POST', '/auth/logout');
  const bad = await api('POST', '/auth/login', { email: 'bob@test.se', password: 'nope-nope' });
  assert.equal(bad.status, 401);
  assert.equal((await api('GET', '/auth/me')).body.user, null);
});

test('registration is validated and emails are unique', async () => {
  const api = client();
  const bad = await api('POST', '/auth/register', { name: '', email: 'not-an-email', password: 'short' });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.errors.length, 4); // account type, name, email, password
  await api('POST', '/auth/register', { name: 'Carl', email: 'carl@test.se', password: 'password1', account_type: 'owner' });
  const again = await client()('POST', '/auth/register', { name: 'Carl 2', email: 'CARL@test.se', password: 'password1', account_type: 'owner' });
  assert.equal(again.status, 409);
});

test('you can create and edit your own profile, but not someone else\'s', async () => {
  const owner = await signUp('Dana');
  const created = await owner('POST', '/profiles', profileInput);
  assert.equal(created.status, 201);
  const edited = await owner('PUT', `/profiles/${created.body.id}`, { ...profileInput, availability_band: 5 });
  assert.equal(edited.body.availability_band, 5);

  const other = await signUp('Eve');
  const blocked = await other('PUT', `/profiles/${created.body.id}`, profileInput);
  assert.equal(blocked.status, 403);
});

test('logged out users cannot post ventures or create profiles', async () => {
  const api = client();
  assert.equal((await api('POST', '/ventures', {})).status, 401);
  assert.equal((await api('POST', '/profiles', profileInput)).status, 401);
});

test('invalid weights are rejected by the matching endpoint', async () => {
  const api = await signUp('Finn', 'owner');
  const venture = await api('POST', '/ventures', ventureInput);
  assert.equal(venture.status, 201);
  const roleId = venture.body.roles[0].id;
  assert.equal((await api('GET', `/roles/${roleId}/matches?skills=0&availability=0&sector=0&commitment=0`)).status, 400);
  assert.equal((await api('GET', `/roles/${roleId}/matches?availability=9`)).status, 200);
});

test('ten failed logins block further attempts, successful ones never do', async () => {
  const api = await signUp('Gus');
  for (let i = 0; i < 12; i += 1) {
    const ok = await api('POST', '/auth/login', { email: 'gus@test.se', password: 'password1' });
    assert.equal(ok.status, 200);
  }
  for (let i = 0; i < 10; i += 1) await api('POST', '/auth/login', { email: 'gus@test.se', password: 'wrong-one' });
  const blocked = await api('POST', '/auth/login', { email: 'gus@test.se', password: 'password1' });
  assert.equal(blocked.status, 429);
});

// ---------- Sprint 3 ----------

test('idea owners and collaborators can only do their own part', async () => {
  const owner = await signUp('Hanna', 'owner');
  const collaborator = await signUp('Ivan');
  assert.equal((await owner('POST', '/profiles', profileInput)).status, 403);
  assert.equal((await collaborator('POST', '/ventures', ventureInput)).status, 403);
  assert.equal((await collaborator('POST', '/profiles', profileInput)).status, 201);
  assert.equal((await owner('POST', '/ventures', ventureInput)).status, 201);
  assert.equal((await owner('GET', '/me/recommendations')).status, 403);
});

test('skill levels go from 1 (learning) to 4 (expert), and at least one sector is required', async () => {
  const meta = await client()('GET', '/meta');
  assert.deepEqual(Object.values(meta.body.skillLevels), ['learning', 'familiar', 'competent', 'expert']);
  const api = await signUp('Jana');
  const expert = await api('POST', '/profiles', { ...profileInput, skills: [{ skill_id: 1, level: 4 }] });
  assert.equal(expert.status, 201);
  const tooHigh = await api('PUT', `/profiles/${expert.body.id}`, { ...profileInput, skills: [{ skill_id: 1, level: 5 }] });
  assert.equal(tooHigh.status, 400);
  const noSector = await api('PUT', `/profiles/${expert.body.id}`, { ...profileInput, sectors: [] });
  assert.equal(noSector.status, 400);
  assert.ok(noSector.body.errors.some((e) => e.includes('at least one sector')));
});

test('messages are only possible after mutual interest', async () => {
  const owner = await signUp('Kim', 'owner');
  const venture = await owner('POST', '/ventures', ventureInput);
  const roleId = venture.body.roles[0].id;
  const collaborator = await signUp('Lova');
  const profile = await collaborator('POST', '/profiles', profileInput);

  // The collaborator is interested; the owner sees them as an applicant.
  const interest = await collaborator('POST', `/roles/${roleId}/interest`, {});
  assert.equal(interest.status, 201);
  assert.equal(interest.body.status, 'waiting_for_owner');
  const applicants = await owner('GET', `/roles/${roleId}/matches?scope=applicants`);
  assert.deepEqual(applicants.body.ranked.map((c) => c.profileId), [profile.body.id]);
  assert.equal(applicants.body.ranked[0].interest.status, 'waiting_for_owner');

  // One-sided interest: no messages yet, for either side.
  const id = interest.body.id;
  assert.equal((await collaborator('POST', `/interests/${id}/messages`, { body: 'Hi!' })).status, 403);
  assert.equal((await owner('GET', `/interests/${id}`)).body.canMessage, false);

  // A third person can never see the conversation.
  const outsider = await signUp('Mats');
  assert.equal((await outsider('GET', `/interests/${id}`)).status, 403);

  // The owner answers: now it is mutual and both can write.
  const mutual = await owner('POST', `/roles/${roleId}/candidates/${profile.body.id}/interest`, {});
  assert.equal(mutual.body.status, 'mutual');
  assert.equal((await collaborator('POST', `/interests/${id}/messages`, { body: 'Hi!' })).status, 201);
  assert.equal((await owner('POST', `/interests/${id}/messages`, { body: 'Welcome!' })).status, 201);
  const convo = await collaborator('GET', `/interests/${id}`);
  assert.deepEqual(convo.body.messages.map((m) => m.body), ['Hi!', 'Welcome!']);

  // Declining closes the conversation again.
  await collaborator('POST', `/interests/${id}/decline`, {});
  assert.equal((await owner('POST', `/interests/${id}/messages`, { body: 'Still there?' })).status, 403);
});

test('the team view shows which skills are still missing', async () => {
  const owner = await signUp('Nils', 'owner');
  const venture = await owner('POST', '/ventures', ventureInput);
  const roleId = venture.body.roles[0].id;
  const before = await owner('GET', `/ventures/${venture.body.id}/team`);
  assert.deepEqual(before.body.missing, ['React', 'SQL']);

  // Only someone with mutual interest can be added to the team.
  const collaborator = await signUp('Olle');
  const profile = await collaborator('POST', '/profiles', { ...profileInput, skills: [{ skill_id: 1, level: 3 }] });
  assert.equal((await owner('POST', `/roles/${roleId}/fill`, { profile_id: profile.body.id })).status, 409);
  await collaborator('POST', `/roles/${roleId}/interest`, {});
  await owner('POST', `/roles/${roleId}/candidates/${profile.body.id}/interest`, {});
  const after = await owner('POST', `/roles/${roleId}/fill`, { profile_id: profile.body.id });
  assert.equal(after.status, 200);
  assert.equal(after.body.roles[0].filled, true);
  assert.deepEqual(after.body.missing, ['SQL']); // React is covered at level 3, SQL is not covered at all

  // A filled role no longer takes new interest.
  const late = await signUp('Pia');
  await late('POST', '/profiles', profileInput);
  assert.equal((await late('POST', `/roles/${roleId}/interest`, {})).status, 409);
});
