import { Link, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import { useLoad } from '../useLoad.js';
import { Status } from '../components/Status.jsx';
import { useAuth } from '../AuthContext.jsx';

export default function VenturesPage() {
  const state = useLoad(api.ventures);
  const published = useLocation().state?.published;
  const { user } = useAuth();
  return (
    <>
      {published && <p className="notice" role="status">Published “{published}”. It is now first in the list.</p>}
      <div className="page-head">
        <h1>Ventures</h1>
        {user?.account_type === 'owner' && <Link to="/ventures/new" className="button">Post an idea</Link>}
      </div>
      {!state.data ? (
        <Status state={state} />
      ) : (
        <ul className="rows">
          {state.data.map((v) => (
            <li key={v.id} className="row">
              <Link to={`/ventures/${v.id}`} className="row-title">{v.title}</Link>
              <p>{v.pitch}</p>
              <p className="facts">
                <span>{v.sector}</span>
                <span>{v.stage}</span>
                <span>{v.compensation}</span>
                <span>Looking for: {v.roles.filter((r) => !r.filled_by_profile_id).map((r) => r.title).join(', ') || 'team complete'}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
