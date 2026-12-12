import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useLoad } from '../useLoad.js';
import { useMeta } from '../MetaContext.jsx';
import { useAuth } from '../AuthContext.jsx';
import { canSayYes } from '../interests.js';
import { Status } from '../components/Status.jsx';
import { SkillList } from '../components/SkillList.jsx';
import { CandidateList } from '../components/CandidateList.jsx';
import { TeamGaps } from '../components/TeamGaps.jsx';
import { InterestBadge } from '../components/InterestBadge.jsx';

export default function VentureDetailPage() {
  const { id } = useParams();
  const { availabilityBands, commitmentLevels } = useMeta();
  const { user } = useAuth();
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);
  const state = useLoad(() => api.venture(id), [id, version], { keepPrevious: true });
  const team = useLoad(() => api.team(id), [id, version], { keepPrevious: true });
  const isCollaborator = user?.account_type === 'collaborator';
  const mine = useLoad(() => (isCollaborator ? api.myInterests() : Promise.resolve([])), [user?.id, version]);
  const [openRole, setOpenRole] = useState(null);
  const [error, setError] = useState(null);

  if (!state.data) return <Status state={state} />;
  const v = state.data;
  const isOwner = user && user.id === v.owner_user_id;
  const myInterest = (roleId) => (mine.data ?? []).find((i) => i.role_id === roleId);

  async function act(fn) {
    setError(null);
    try {
      await fn();
      reload();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <Link to="/ventures" className="back">All ventures</Link>
      {isOwner && <p className="notice">This is your venture. Open a role to see who is interested and rank the candidates.</p>}
      <h1>{v.title}</h1>
      <p className="lead">{v.pitch}</p>
      <dl className="facts-grid">
        <div><dt>Sector</dt><dd>{v.sector}</dd></div>
        <div><dt>Stage</dt><dd>{v.stage}</dd></div>
        <div><dt>Compensation</dt><dd>{v.compensation}</dd></div>
        <div><dt>Commitment expected</dt><dd>{commitmentLevels[v.commitment]}</dd></div>
        <div><dt>Posted by</dt><dd>{v.owner_name}</dd></div>
      </dl>

      <h2>Team so far</h2>
      {team.data ? <TeamGaps gaps={team.data} /> : <Status state={team} />}

      <h2>Roles</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {v.roles.map((r) => {
        const filled = Boolean(r.filled_by_profile_id);
        const interest = myInterest(r.id);
        return (
          <section key={r.id} className="role">
            <div className="role-head">
              <div>
                <h3>{r.title} {filled && <span className="badge badge-team">Filled by {r.filled_by_name}</span>}</h3>
                <p className="muted small">Minimum availability: {availabilityBands[r.min_availability_band]}</p>
              </div>
              {isOwner && (
                <div className="actions">
                  {filled && (
                    <button type="button" className="link-button" onClick={() => act(() => api.unfillRole(r.id))}>Remove from team</button>
                  )}
                  <button type="button" className="button" aria-expanded={openRole === r.id} onClick={() => setOpenRole(openRole === r.id ? null : r.id)}>
                    {openRole === r.id ? 'Hide candidates' : 'Show candidates'}
                  </button>
                </div>
              )}
              {isCollaborator && !filled && (
                <div className="actions">
                  <InterestBadge status={interest?.status} side="collaborator" />
                  {!user.profile_id ? (
                    <Link to="/profiles/new">Create a profile to apply</Link>
                  ) : canSayYes(interest, 'collaborator') && (
                    <button type="button" className="button" onClick={() => act(() => api.interestInRole(r.id))}>
                      {interest?.status === 'waiting_for_collaborator' ? 'I am interested too' : 'I am interested'}
                    </button>
                  )}
                  {interest && <Link to={`/interests/${interest.id}`}>{interest.status === 'mutual' ? 'Messages' : 'Open'}</Link>}
                </div>
              )}
            </div>
            <SkillList skills={r.skills} levelKey="min_level" prefix="at least " />
            {isOwner && openRole === r.id && <CandidateList role={r} onTeamChange={reload} />}
          </section>
        );
      })}
      {!user && <p className="muted">Log in as a collaborator to say you are interested in a role.</p>}
    </>
  );
}
