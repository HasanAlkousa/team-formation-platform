// Small wrapper around fetch so every page handles errors the same way.
// The session cookie is sent automatically because the API is on the same origin.
async function request(path, options) {
  const res = await fetch(`/api${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error ?? data.errors?.[0] ?? 'Request failed');
    err.status = res.status;
    err.details = data.errors ?? (data.error ? [data.error] : []);
    throw err;
  }
  return data;
}

const send = (method, path, body) =>
  request(path, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });

const query = (params) => (params ? `?${new URLSearchParams(params)}` : '');

export const api = {
  meta: () => request('/meta'),
  skills: () => request('/skills'),
  profiles: () => request('/profiles'),
  profile: (id) => request(`/profiles/${id}`),
  createProfile: (body) => send('POST', '/profiles', body),
  updateProfile: (id, body) => send('PUT', `/profiles/${id}`, body),
  ventures: () => request('/ventures'),
  venture: (id) => request(`/ventures/${id}`),
  // Ranked candidates for a role. scope is 'applicants' (people who are interested) or 'all'.
  matches: (roleId, weights, scope) => request(`/roles/${roleId}/matches${query({ ...weights, scope })}`),
  team: (ventureId) => request(`/ventures/${ventureId}/team`),
  recommendations: (weights) => request(`/me/recommendations${query(weights)}`),
  myVentures: () => request('/me/ventures'),
  myInterests: () => request('/me/interests'),
  interest: (id) => request(`/interests/${id}`),
  // "I'm interested": a collaborator in a role, or an idea owner in a candidate for a role.
  interestInRole: (roleId) => send('POST', `/roles/${roleId}/interest`, {}),
  interestInCandidate: (roleId, profileId) => send('POST', `/roles/${roleId}/candidates/${profileId}/interest`, {}),
  decline: (interestId) => send('POST', `/interests/${interestId}/decline`, {}),
  sendMessage: (interestId, body) => send('POST', `/interests/${interestId}/messages`, { body }),
  fillRole: (roleId, profileId) => send('POST', `/roles/${roleId}/fill`, { profile_id: profileId }),
  unfillRole: (roleId) => send('DELETE', `/roles/${roleId}/fill`),
  createVenture: (body) => send('POST', '/ventures', body),
  me: () => request('/auth/me'),
  register: (body) => send('POST', '/auth/register', body),
  login: (body) => send('POST', '/auth/login', body),
  logout: () => send('POST', '/auth/logout'),
};
