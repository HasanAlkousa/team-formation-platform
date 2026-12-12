import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useLoad } from '../useLoad.js';
import { useAuth } from '../AuthContext.jsx';
import { canSayYes, declineLabel, statusText } from '../interests.js';
import { Status } from '../components/Status.jsx';
import { InterestBadge } from '../components/InterestBadge.jsx';

// One interest between a collaborator and a role: its status, and the messages
// once both sides are interested.
export default function InterestPage() {
  const { id } = useParams();
  const { user, ready } = useAuth();
  const [version, setVersion] = useState(0);
  const state = useLoad(() => (user ? api.interest(id) : Promise.resolve(null)), [id, user?.id, version], { keepPrevious: true });
  const [draft, setDraft] = useState('');
  const [error, setError] = useState(null);

  if (!ready) return <p className="muted">Loading…</p>;
  if (!user) return <Navigate to="/login" state={{ from: `/interests/${id}` }} replace />;
  if (!state.data) return <Status state={state} />;
  const { interest: i, side, canMessage, messages } = state.data;
  const other = side === 'owner' ? i.profile_name : i.owner_name;

  async function act(fn) {
    setError(null);
    try {
      await fn();
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  async function send(e) {
    e.preventDefault();
    await act(async () => {
      await api.sendMessage(i.id, draft);
      setDraft('');
    });
  }

  const sayYes = () => (side === 'owner' ? api.interestInCandidate(i.role_id, i.profile_id) : api.interestInRole(i.role_id));
  const roleOpen = !i.filled_by_profile_id;

  return (
    <div className="narrow-wide">
      <Link to="/home" className="back">My page</Link>
      <h1>{i.role_title} <span className="muted">at</span> <Link to={`/ventures/${i.venture_id}`}>{i.venture_title}</Link></h1>
      <p>
        {side === 'owner' ? <>Candidate: <Link to={`/profiles/${i.profile_id}`}>{i.profile_name}</Link></> : <>Idea owner: {i.owner_name}</>}
        {' '}<InterestBadge status={i.status} side={side} inTeam={i.in_team} />
      </p>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="actions">
        {roleOpen && canSayYes(i, side) && (
          <button type="button" className="button" onClick={() => act(sayYes)}>
            {i.status === 'declined' ? 'I am interested again' : 'I am interested too'}
          </button>
        )}
        {side === 'owner' && roleOpen && i.status === 'mutual' && (
          <button type="button" className="button" onClick={() => act(() => api.fillRole(i.role_id, i.profile_id))}>Add {i.profile_name} to the team</button>
        )}
        {i.status !== 'declined' && !i.in_team && (
          <button type="button" className="link-button" onClick={() => act(() => api.decline(i.id))}>{declineLabel(i, side)}</button>
        )}
      </div>

      <h2>Messages</h2>
      {!canMessage ? (
        <p className="locked" role="status">
          {i.status === 'declined'
            ? 'This interest was declined, so no messages can be sent.'
            : `Messages open when both sides are interested. Right now: ${statusText(i.status, side).toLowerCase()}.`}
        </p>
      ) : (
        <>
          {messages.length === 0 ? (
            <p className="muted">No messages yet. Say hello to {other}.</p>
          ) : (
            <ul className="messages">
              {messages.map((m) => (
                <li key={m.id} className={m.sender_user_id === user.id ? 'message mine' : 'message'}>
                  <span className="message-meta">{m.sender_name} · {m.created_at.slice(0, 16)}</span>
                  <p>{m.body}</p>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={send} className="form message-form">
            <label>Message to {other}<textarea rows={3} maxLength={2000} value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
            <div><button type="submit" className="button" disabled={!draft.trim()}>Send</button></div>
          </form>
        </>
      )}
    </div>
  );
}
