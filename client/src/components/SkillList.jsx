import { useMeta } from '../MetaContext.jsx';

// Shows skills with their level, e.g. "React · advanced".
// levelKey is "level" for profiles and "min_level" for role requirements.
export function SkillList({ skills, levelKey = 'level', prefix = '' }) {
  const { skillLevels } = useMeta();
  return (
    <ul className="skills">
      {skills.map((s) => (
        <li key={s.skill_id} className={`skill lvl-${s[levelKey]}`}>
          <span className="skill-name">{s.name}</span>
          <span className="skill-level">{prefix}{skillLevels[s[levelKey]]}</span>
        </li>
      ))}
    </ul>
  );
}
