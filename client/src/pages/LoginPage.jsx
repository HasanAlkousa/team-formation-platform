import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import { ErrorList } from '../components/Status.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from ?? '/home';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState([]);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors([]);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setErrors(err.details.length ? err.details : [err.message]);
      setBusy(false);
    }
  }

  return (
    <div className="narrow">
      <h1>Log in</h1>
      <ErrorList errors={errors} />
      <form onSubmit={submit} className="form">
        <label>Email<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <div className="form-submit"><button type="submit" className="button" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button></div>
      </form>
      <p>No account yet? <Link to="/register">Create one</Link>.</p>
      <p className="muted small">Test data: every test account logs in as first name @example.com with the password demo1234, for example sara@example.com (idea owner) or amira@example.com (collaborator).</p>
    </div>
  );
}
