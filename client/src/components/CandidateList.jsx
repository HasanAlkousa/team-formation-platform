import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useLoad } from '../useLoad.js';
import { useWeights } from '../useWeights.js';
import { canSayYes, declineLabel } from '../interests.js';
import { Status } from './Status.jsx';
import { Explanation } from './Explanation.jsx';
import { WeightControls } from './WeightControls.jsx';
import { InterestBadge } from './InterestBadge.jsx';

// The idea owner's ranked list of candidates for one of their roles.
// By default only people who said they are interested ("applicants") are shown;
// the owner can switch to every collaborator and say they are interested first.
export function CandidateList({ role, onTeamChange }) {
  const [scope, setScope] = useState('applicants');
  const [version, setVersion] = useState(0); // bumped after an action, to reload the list
  const [actionError, setActionError] = useState(null);
  const { weights, setWeights, settled, valid } = useWeights();
  const key = JSON.stringify(settled);
  const state = useLoad(
    () => (valid ? api.matches(role.id, settled, scope) : Promise.resolve(null)),
    [role.id, key, scope, version],
    { keepPrevious: true },
  );

  async function act(fn) {
    setActionError(null);
    try {
      await fn();
      setVersion((v) => v + 1);
      onTeamChange?.();
    } catch (err) {
      setActionError(err.message);
    }
  }

  const filled = Boolean(role.filled_by_profile_id);

  return (
    <div className="matches">
      <div className="scope" role="group" aria-label="Which candidates to show">
        <button type="button" className={scope === 'applicants' ? 'tab active' : 'tab'} aria-pressed={scope === 'applicants'} onClick={() => setScope('applicants')}>
          Interested in this role
        </button>
        <button type="button" className={scope === 'all' ? 'tab active' : 'tab'} aria-pressed={scope === 'all'} onClick={() => setScope('all')}>
          All collaborators
        </button>
      </div>
      <WeightControls weights={weights} onChange={setWeights} />
      {actionError && <p className="error" role="alert">{actionError}</p>}
      {!valid ? null : !state.data ? (
        <Status state={state} />
      ) : (
        <>
          <p className="muted small">
            {state.data.ranked.length === 0
              ? scope === 'applicants' ? 'Nobody has said they are interested in this role yet. Switch to "All collaborators" to find people.' : 'No candidates.'
              : `${state.data.ranked.length} ranked, best fit first.`}
            {state.data.excluded.length > 0 && ` ${state.data.excluded.length} left out because their availability is below the role's minimum.`}
          </p>
          <ol className="match-list">
            {state.data.ranked.map((m, i) => (
              <li key={m.profileId} className="match">
                <div className="match-rank" aria-label={`Rank ${i + 1}`}>{i + 1}</div>
                <div className="match-body">
                  <div className="match-head">
                    <Link to={`/profiles/${m.profileId}`} className="match-name">{m.name}</Link>
                    <span className="muted"> — {m.headline}</span>
                    <InterestBadge status={m.interest?.status} side="owner" inTeam={m.interest?.in_team} />
                  </div>
                  <Explanation lines={m.explanation} />
                  <div className="actions">
                    {!filled && canSayYes(m.interest, 'owner') && (
                      <button type="button" className="button small-button" onClick={() => act(() => api.interestInCandidate(role.id, m.profileId))}>
                        {m.interest?.status === 'waiting_for_owner' ? 'I am interested too' : 'I am interested'}
                      </button>
                    )}
                    {!filled && m.interest?.status === 'mutual' && (
                      <button type="button" className="button small-button" onClick={() => act(() => api.fillRole(role.id, m.profileId))}>Add to team</button>
                    )}
                    {m.interest && m.interest.status !== 'declined' && !m.interest.in_team && (
                      <button type="button" className="link-button" onClick={() => act(() => api.decline(m.interest.id))}>{declineLabel(m.interest, 'owner')}</button>
                    )}
                    {m.interest && (
                      <Link to={`/interests/${m.interest.id}`}>{m.interest.status === 'mutual' ? 'Messages' : 'Open'}</Link>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}
