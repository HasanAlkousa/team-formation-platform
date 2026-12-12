import { Link, useLocation, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useLoad } from '../useLoad.js';
import { useMeta } from '../MetaContext.jsx';
import { useAuth } from '../AuthContext.jsx';
import { Status } from '../components/Status.jsx';
import { SkillList } from '../components/SkillList.jsx';

export default function ProfileDetailPage() {
  const { id } = useParams();
  const { availabilityBands, commitmentLevels } = useMeta();
  const { user } = useAuth();
  const saved = useLocation().state?.saved;
  const state = useLoad(() => api.profile(id), [id]);
  if (!state.data) return <Status state={state} />;
  const p = state.data;
  const isMine = user && user.id === p.user_id;

  return (
    <>
      {saved && <p className="notice" role="status">Your profile is saved.</p>}
      {user?.account_type === 'owner' && <Link to="/profiles" className="back">All collaborators</Link>}
      <div className="page-head">
        <h1>{p.name}</h1>
        {isMine && (
          <div className="actions">
            <Link to="/recommendations" className="button">See recommended roles</Link>
            <Link to={`/profiles/${p.id}/edit`} className="button secondary">Edit profile</Link>
          </div>
        )}
      </div>
      <p className="lead">{p.headline}</p>
      <dl className="facts-grid">
        <div><dt>Availability</dt><dd>{availabilityBands[p.availability_band]}</dd></div>
        <div><dt>Commitment</dt><dd>{commitmentLevels[p.commitment]}</dd></div>
        <div><dt>Location</dt><dd>{p.location}{p.remote ? ', remote ok' : ', on-site only'}</dd></div>
        <div><dt>Sector interests</dt><dd>{p.sectors.length ? p.sectors.join(', ') : 'none chosen'}</dd></div>
      </dl>
      <h2>Skills</h2>
      <SkillList skills={p.skills} />
      {p.about && (
        <>
          <h2>About</h2>
          <p>{p.about}</p>
          <p className="muted small">Free text is shown on the profile but is not used for matching.</p>
        </>
      )}

    </>
  );
}
