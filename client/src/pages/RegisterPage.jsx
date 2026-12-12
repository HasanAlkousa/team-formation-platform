import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { useMeta } from '../MetaContext.jsx';
import { ErrorList } from '../components/Status.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const { accountTypes } = useMeta();
  const [form, setForm] = useState({ account_type: '', name: '', email: '', password: '' });
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors([]);
    try {
      const user = await register(form);
      // A collaborator starts with their profile; an idea owner lands on their own page.
      navigate(user.account_type === 'collaborator' ? '/profiles/new' : '/home', { state: { welcome: true } });
    } catch (err) {
      setErrors(err.details.length ? err.details : [err.message]);
      setBusy(false);
    }
  }

  return (
    <div className="narrow">
      <h1>Create an account</h1>
      <ErrorList errors={errors} intro="The account was not created:" />
      <form onSubmit={submit} className="form">
        <fieldset className="role-fieldset">
          <legend>I want to</legend>
          <label className="check">
            <input type="radio" name="account_type" value="owner" checked={form.account_type === 'owner'} onChange={set('account_type')} />
            post an idea and find people ({accountTypes.owner.toLowerCase()})
          </label>
          <label className="check">
            <input type="radio" name="account_type" value="collaborator" checked={form.account_type === 'collaborator'} onChange={set('account_type')} />
            join an idea with my skills ({accountTypes.collaborator.toLowerCase()})
          </label>
        </fieldset>
        <label>Name<input autoComplete="name" value={form.name} onChange={set('name')} /></label>
        <label>Email<input type="email" autoComplete="email" value={form.email} onChange={set('email')} /></label>
        <label>Password <span className="muted small">at least 8 characters</span>
          <input type="password" autoComplete="new-password" value={form.password} onChange={set('password')} />
        </label>
        <div className="form-submit"><button type="submit" className="button" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button></div>
      </form>
      <p>Already have an account? <Link to="/login">Log in</Link>.</p>
    </div>
  );
}
