import { api } from '../api.js';
import { useLoad } from '../useLoad.js';
import { Status } from '../components/Status.jsx';

// The fixed skill list maintained by an admin. Profiles and roles can only use these.
export default function SkillsPage() {
  const state = useLoad(api.skills);
  if (!state.data) return <Status state={state} />;
  const byCategory = state.data.reduce((acc, s) => ({ ...acc, [s.category]: [...(acc[s.category] ?? []), s] }), {});

  return (
    <>
      <h1>Skill list</h1>
      <p className="lead">Profiles and roles can only use skills from this list, so every match is scored on the same terms.</p>
      <div className="skill-groups">
        {Object.entries(byCategory).map(([cat, skills]) => (
          <section key={cat}>
            <h2>{cat}</h2>
            <ul className="plain">
              {skills.map((s) => <li key={s.id}>{s.name}</li>)}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
