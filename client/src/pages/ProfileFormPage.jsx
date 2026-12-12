import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { useMeta } from '../MetaContext.jsx';
import { useLoad } from '../useLoad.js';
import { ErrorList, Status } from '../components/Status.jsx';

const emptySkill = () => ({ skill_id: '', level: 2 });
const blank = (name) => ({
  name, headline: '', location: '', availability_band: 3, commitment: 2, remote: true, sectors: [], skills: [emptySkill()], about: '',
});

// One page for both creating your profile (/profiles/new) and editing it (/profiles/:id/edit).
export default function ProfileFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const { user, ready, refresh } = useAuth();
  const meta = useMeta();
  const navigate = useNavigate();
  const welcome = useLocation().state?.welcome;
  const skills = useLoad(api.skills);
  const existing = useLoad(() => (editing ? api.profile(id) : Promise.resolve(null)), [id]);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (editing && existing.data) {
      const p = existing.data;
      setForm({
        name: p.name, headline: p.headline, location: p.location, availability_band: p.availability_band,
        commitment: p.commitment, remote: Boolean(p.remote), sectors: p.sectors, about: p.about,
        skills: p.skills.map((s) => ({ skill_id: String(s.skill_id), level: s.level })),
      });
    } else if (!editing) {
      setForm(blank(user.name));
    }
  }, [user, editing, existing.data]);

  if (!ready) return <p className="muted">Loading…</p>;
  if (!user) {
    return (
      <div className="narrow">
        <h1>{editing ? 'Edit profile' : 'Create your profile'}</h1>
        <p>You need to <Link to="/login" state={{ from: editing ? `/profiles/${id}/edit` : '/profiles/new' }}>log in</Link> first.</p>
      </div>
    );
  }
  if (user.account_type !== 'collaborator') {
    return <p className="narrow">Profiles are for collaborators. As an idea owner you post ideas instead. <Link to="/home">Go to your page</Link>.</p>;
  }
  if (!editing && user.profile_id) return <p>You already have a profile. <Link to={`/profiles/${user.profile_id}/edit`}>Edit it here</Link>.</p>;
  if (editing && existing.data && existing.data.user_id !== user.id) {
    return (
      <div className="narrow">
        <h1>Edit profile</h1>
        <p className="error" role="alert">You can only edit your own profile.</p>
        <Link to={`/profiles/${id}`}>Back to the profile</Link>
      </div>
    );
  }
  if (!skills.data || (editing && !existing.data) || !form) return <Status state={!skills.data ? skills : existing} />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleSector = (s) =>
    setForm({ ...form, sectors: form.sectors.includes(s) ? form.sectors.filter((x) => x !== s) : [...form.sectors, s] });
  const updateSkill = (i, patch) => setForm({ ...form, skills: form.skills.map((s, j) => (j === i ? { ...s, ...patch } : s)) });

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setErrors([]);
    const body = {
      ...form,
      availability_band: Number(form.availability_band),
      commitment: Number(form.commitment),
      skills: form.skills.filter((s) => s.skill_id !== '').map((s) => ({ skill_id: Number(s.skill_id), level: Number(s.level) })),
    };
    try {
      const saved = editing ? await api.updateProfile(id, body) : await api.createProfile(body);
      await refresh();
      navigate(`/profiles/${saved.id}`, { state: { saved: true } });
    } catch (err) {
      setErrors(err.details.length ? err.details : [err.message]);
      setSaving(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  return (
    <>
      <h1>{editing ? 'Edit your profile' : 'Create your profile'}</h1>
      {welcome && <p className="notice" role="status">Your account is ready. Fill in your profile so you can be matched to ventures.</p>}
      <ErrorList errors={errors} intro="The profile was not saved. Fix the following:" />
      <form onSubmit={submit} className="form">
        <label>Name<input value={form.name} onChange={set('name')} /></label>
        <label>Headline <span className="muted small">e.g. "Backend developer, databases and APIs"</span>
          <input value={form.headline} onChange={set('headline')} />
        </label>
        <div className="form-row">
          <label>Availability
            <select value={form.availability_band} onChange={set('availability_band')}>
              {Object.entries(meta.availabilityBands).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label>Commitment
            <select value={form.commitment} onChange={set('commitment')}>
              {Object.entries(meta.commitmentLevels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
        <div className="form-row">
          <label>Location<input value={form.location} onChange={set('location')} /></label>
          <label className="check"><input type="checkbox" checked={form.remote} onChange={(e) => setForm({ ...form, remote: e.target.checked })} /> Open to remote work</label>
        </div>

        <fieldset className="role-fieldset">
          <legend>Sectors you are interested in <span className="muted small">(at least one)</span></legend>
          <div className="checks">
            {meta.sectors.map((s) => (
              <label key={s} className="check"><input type="checkbox" checked={form.sectors.includes(s)} onChange={() => toggleSector(s)} /> {s}</label>
            ))}
          </div>
        </fieldset>

        <fieldset className="role-fieldset">
          <legend>Skills</legend>
          <p className="muted small flush">Choose from the list and pick a level: learning, familiar, competent or expert.</p>
          {form.skills.map((s, i) => (
            <div key={i} className="form-row skill-row">
              <label>Skill
                <select value={s.skill_id} onChange={(e) => updateSkill(i, { skill_id: e.target.value })}>
                  <option value="">Choose a skill</option>
                  {skills.data.map((sk) => <option key={sk.id} value={sk.id}>{sk.name}</option>)}
                </select>
              </label>
              <label>Level
                <select value={s.level} onChange={(e) => updateSkill(i, { level: e.target.value })}>
                  {Object.entries(meta.skillLevels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              {form.skills.length > 1 && (
                <button type="button" className="link-button" onClick={() => setForm({ ...form, skills: form.skills.filter((_, j) => j !== i) })}>Remove</button>
              )}
            </div>
          ))}
          <div className="fieldset-actions">
            <button type="button" className="link-button" onClick={() => setForm({ ...form, skills: [...form.skills, emptySkill()] })}>Add a skill</button>
          </div>
        </fieldset>

        <label>About you <span className="muted small">free text, shown on your profile but not used for matching</span>
          <textarea rows={3} value={form.about} onChange={set('about')} maxLength={1000} />
        </label>
        <div className="form-submit">
          <button type="submit" className="button" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</button>
        </div>
      </form>
    </>
  );
}
