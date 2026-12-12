import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../api.js';
import { useLoad } from '../useLoad.js';
import { useAuth } from '../AuthContext.jsx';
import { useWeights } from '../useWeights.js';
import { canSayYes } from '../interests.js';
import { Status } from '../components/Status.jsx';
import { Explanation } from '../components/Explanation.jsx';
import { WeightControls } from '../components/WeightControls.jsx';
import { InterestBadge } from '../components/InterestBadge.jsx';

// A collaborator's recommendations: every open role, ranked for their profile.
export default function RecommendationsPage() {
  const { user, ready } = useAuth();
  const { weights, setWeights, settled, valid } = useWeights();
  const [version, setVersion] = useState(0);
  const [error, setError] = useState(null);
  const ok = user?.account_type === 'collaborator' && user.profile_id;
  const key = JSON.stringify(settled);
  const state = useLoad(() => (ok && valid ? api.recommendations(settled) : Promise.resolve(null)), [ok, key, version], { keepPrevious: true });

  if (!ready) return <p className="muted">Loading…</p>;
  if (!user) return <Navigate to="/login" state={{ from: '/recommendations' }} replace />;
  if (user.account_type !== 'collaborator') return <p>Recommendations are for collaborators. <Link to="/home">Go to your page</Link>.</p>;
  if (!user.profile_id) return <p>Create your profile first, then you get recommendations. <Link to="/profiles/new">Create profile</Link>.</p>;

  async function interested(roleId) {
    setError(null);
    try {
      await api.interestInRole(roleId);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Recommended roles</h1>
      <p className="lead">Open roles ranked for your profile, best fit first. Each one says why it ranked where it did.</p>
      <WeightControls weights={weights} onChange={setWeights} />
      {error && <p className="error" role="alert">{error}</p>}
      {!valid ? null : !state.data ? (
        <Status state={state} />
      ) : (
        <>
          <p className="muted small">
            {state.data.ranked.length} roles ranked.
            {state.data.excluded.length > 0 && ` ${state.data.excluded.length} not shown because they need more time per week than you have.`}
          </p>
          <ol className="match-list">
            {state.data.ranked.map((m, i) => (
              <li key={m.roleId} className="match">
                <div className="match-rank" aria-label={`Rank ${i + 1}`}>{i + 1}</div>
                <div className="match-body">
                  <div className="match-head">
                    <span className="match-name">{m.roleTitle}</span>
                    <span className="muted"> at </span>
                    <Link to={`/ventures/${m.ventureId}`}>{m.ventureTitle}</Link>
                    <InterestBadge status={m.interest?.status} side="collaborator" />
                  </div>
                  <Explanation lines={m.explanation} />
                  <div className="actions">
                    {canSayYes(m.interest, 'collaborator') && (
                      <button type="button" className="button small-button" onClick={() => interested(m.roleId)}>
                        {m.interest?.status === 'waiting_for_collaborator' ? 'I am interested too' : 'I am interested'}
                      </button>
                    )}
                    {m.interest && <Link to={`/interests/${m.interest.id}`}>{m.interest.status === 'mutual' ? 'Messages' : 'Open'}</Link>}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}
