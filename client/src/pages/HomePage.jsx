import { Link, Navigate, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useLoad } from '../useLoad.js';
import { useAuth } from '../AuthContext.jsx';
import { Status } from '../components/Status.jsx';
import { InterestBadge } from '../components/InterestBadge.jsx';

// The logged-in user's own page. An idea owner and a collaborator see different things.
export default function HomePage() {
  const { user, ready } = useAuth();
  const welcome = useLocation().state?.welcome;
  if (!ready) return <p className="muted">Loading…</p>;
  if (!user) return <Navigate to="/login" state={{ from: '/home' }} replace />;
  return (
    <>
      {welcome && <p className="notice" role="status">Your account is ready.</p>}
      {user.account_type === 'owner' ? <OwnerHome /> : <CollaboratorHome />}
    </>
  );
}

function InterestList({ interests, side, empty }) {
  if (interests.length === 0) return <p className="muted">{empty}</p>;
  return (
    <ul className="rows">
      {interests.map((i) => (
        <li key={i.id} className="row interest-row">
          <div>
            <Link to={`/interests/${i.id}`} className="row-title">
              {side === 'owner' ? `${i.profile_name} for ${i.role_title}` : `${i.role_title} at ${i.venture_title}`}
            </Link>
            <p className="muted small">{side === 'owner' ? i.venture_title : `Idea owner: ${i.owner_name}`}</p>
          </div>
          <InterestBadge status={i.status} side={side} inTeam={i.in_team} />
        </li>
      ))}
    </ul>
  );
}

function OwnerHome() {
  const { user } = useAuth();
  const ventures = useLoad(api.myVentures);
  const interests = useLoad(api.myInterests);
  return (
    <>
      <div className="page-head">
        <h1>Your ideas</h1>
        <Link to="/ventures/new" className="button">Post an idea</Link>
      </div>
      <p className="lead">Hi {user.name.split(' ')[0]}. You are logged in as an idea owner.</p>
      {!ventures.data ? <Status state={ventures} /> : ventures.data.length === 0 ? (
        <p>You have not posted an idea yet.</p>
      ) : (
        <ul className="rows">
          {ventures.data.map((v) => (
            <li key={v.id} className="row">
              <Link to={`/ventures/${v.id}`} className="row-title">{v.title}</Link>
              <ul className="role-status">
                {v.roles.map((r) => (
                  <li key={r.id}>
                    {r.title}: {r.filled_by_profile_id ? <span className="badge badge-team">filled by {r.filled_by_name}</span> : <span>open</span>}
                    {r.waiting > 0 && <span className="badge badge-waiting_for_owner">{r.waiting} waiting for your answer</span>}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
      <h2>People and conversations</h2>
      {!interests.data ? <Status state={interests} /> : (
        <InterestList interests={interests.data} side="owner" empty="Nobody has expressed interest in your roles yet." />
      )}
    </>
  );
}

function CollaboratorHome() {
  const { user } = useAuth();
  const interests = useLoad(api.myInterests);
  return (
    <>
      <h1>Hi {user.name.split(' ')[0]}</h1>
      <p className="lead">You are logged in as a collaborator.</p>
      {user.profile_id ? (
        <div className="actions">
          <Link to="/recommendations" className="button">See recommended roles</Link>
          <Link to={`/profiles/${user.profile_id}`} className="button secondary">My profile</Link>
          <Link to="/ventures" className="button secondary">Browse all ideas</Link>
        </div>
      ) : (
        <p className="notice">Start by <Link to="/profiles/new">creating your profile</Link>, so ideas can be matched to your skills and time.</p>
      )}
      <h2>Your interests</h2>
      {!interests.data ? <Status state={interests} /> : (
        <InterestList interests={interests.data} side="collaborator" empty="You have not expressed interest in any role yet." />
      )}
    </>
  );
}
