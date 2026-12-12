import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useLoad } from '../useLoad.js';
import { useMeta } from '../MetaContext.jsx';
import { Status } from '../components/Status.jsx';

export default function ProfilesPage() {
  const { availabilityBands } = useMeta();
  const state = useLoad(api.profiles);
  return (
    <>
      <h1>Profiles</h1>
      {!state.data ? (
        <Status state={state} />
      ) : (
        <ul className="rows">
          {state.data.map((p) => (
            <li key={p.id} className="row">
              <Link to={`/profiles/${p.id}`} className="row-title">{p.name}</Link>
              <p>{p.headline}</p>
              <p className="facts">
                <span>{availabilityBands[p.availability_band]}</span>
                <span>{p.location}{p.remote ? ', remote ok' : ''}</span>
                <span>{p.skills.map((s) => s.name).join(', ')}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
