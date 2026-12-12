import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useLoad } from '../useLoad.js';
import { useMeta } from '../MetaContext.jsx';
import { Status } from '../components/Status.jsx';
import { useAuth } from '../AuthContext.jsx';

const emptySkill = () => ({ skill_id: '', min_level: 2 });
const emptyRole = () => ({ title: '', min_availability_band: 2, skills: [emptySkill()] });

export default function NewVenturePage() {
  const meta = useMeta();
  const { user, ready } = useAuth();
  const skills = useLoad(api.skills);
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '', pitch: '', sector: meta.sectors[0], stage: meta.stages[0],
    compensation: meta.compensationModels[0], commitment: 2, roles: [emptyRole()],
  });
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);

  if (!ready) return <p className="muted">Loading…</p>;
  if (user && user.account_type !== 'owner') {
    return <p className="narrow">Only idea owner accounts can post ideas. <Link to="/ventures">Browse the ideas</Link> instead.</p>;
  }
  if (!user) {
    return (
      <div className="narrow">
        <h1>Post a venture</h1>
        <p>You need to <Link to="/login" state={{ from: '/ventures/new' }}>log in</Link> to post a venture, so that it is linked to your account.</p>
        <p>No account yet? <Link to="/register">Create one</Link>.</p>
      </div>
    );
  }
  if (!skills.data) return <Status state={skills} />;

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const updateRole = (i, patch) => setForm({ ...form, roles: form.roles.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const updateSkill = (ri, si, patch) =>
    updateRole(ri, { skills: form.roles[ri].skills.map((s, j) => (j === si ? { ...s, ...patch } : s)) });

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setErrors([]);
    // Convert form strings to numbers before sending to the API.
    const body = {
      ...form,
      commitment: Number(form.commitment),
      roles: form.roles.map((r) => ({
        title: r.title,
        min_availability_band: Number(r.min_availability_band),
        skills: r.skills.filter((s) => s.skill_id !== '').map((s) => ({ skill_id: Number(s.skill_id), min_level: Number(s.min_level) })),
      })),
    };
    try {
      const created = await api.createVenture(body);
      navigate(`/ventures/${created.id}`);
    } catch (err) {
      setErrors(err.details.length ? err.details : [err.message]);
      setSaving(false);
      window.scrollTo({ top: 0, behavior: 'smooth' }); // make sure the error list is visible
    }
  }

  return (
    <>
      <Link to="/ventures" className="back">All ventures</Link>
      <h1>Post a venture</h1>
      {errors.length > 0 && (
        <div className="error" role="alert">
          <p>The venture was not published. Fix the following:</p>
          <ul>{errors.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}
      <form onSubmit={submit} className="form">
        <label>Title<input value={form.title} onChange={set('title')} /></label>
        <label>Description<textarea rows={3} value={form.pitch} onChange={set('pitch')} /></label>
        <p className="muted small">Posted as {user.name}.</p>
        <div className="form-row">
          <label>Sector<select value={form.sector} onChange={set('sector')}>{meta.sectors.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label>Stage<select value={form.stage} onChange={set('stage')}>{meta.stages.map((s) => <option key={s}>{s}</option>)}</select></label>
        </div>
        <div className="form-row">
          <label>Compensation<select value={form.compensation} onChange={set('compensation')}>{meta.compensationModels.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label>Commitment expected
            <select value={form.commitment} onChange={set('commitment')}>
              {Object.entries(meta.commitmentLevels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>

        <h2>Roles you are looking for</h2>
        {form.roles.map((role, ri) => (
          <fieldset key={ri} className="role-fieldset">
            <legend>Role {ri + 1}</legend>
            <div className="form-row">
              <label>Role title<input value={role.title} onChange={(e) => updateRole(ri, { title: e.target.value })} /></label>
              <label>Minimum availability
                <select value={role.min_availability_band} onChange={(e) => updateRole(ri, { min_availability_band: e.target.value })}>
                  {Object.entries(meta.availabilityBands).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
            </div>
            {role.skills.map((s, si) => (
              <div key={si} className="form-row skill-row">
                <label>Required skill
                  <select value={s.skill_id} onChange={(e) => updateSkill(ri, si, { skill_id: e.target.value })}>
                    <option value="">Choose a skill</option>
                    {skills.data.map((sk) => <option key={sk.id} value={sk.id}>{sk.name}</option>)}
                  </select>
                </label>
                <label>At least
                  <select value={s.min_level} onChange={(e) => updateSkill(ri, si, { min_level: e.target.value })}>
                    {Object.entries(meta.skillLevels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                {role.skills.length > 1 && (
                  <button type="button" className="link-button" onClick={() => updateRole(ri, { skills: role.skills.filter((_, j) => j !== si) })}>
                    Remove skill
                  </button>
                )}
              </div>
            ))}
            <div className="fieldset-actions">
              <button type="button" className="link-button" onClick={() => updateRole(ri, { skills: [...role.skills, emptySkill()] })}>Add a skill</button>
              {form.roles.length > 1 && (
                <button type="button" className="link-button" onClick={() => setForm({ ...form, roles: form.roles.filter((_, j) => j !== ri) })}>Remove role</button>
              )}
            </div>
          </fieldset>
        ))}
        <button type="button" className="button secondary" onClick={() => setForm({ ...form, roles: [...form.roles, emptyRole()] })}>Add another role</button>

        <div className="form-submit">
          <button type="submit" className="button" disabled={saving}>{saving ? 'Publishing…' : 'Publish venture'}</button>
        </div>
      </form>
    </>
  );
}
