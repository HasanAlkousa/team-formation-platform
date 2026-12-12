import { useMeta } from '../MetaContext.jsx';

const LABELS = { skills: 'Skills', availability: 'Availability', sector: 'Sector interest', commitment: 'Commitment' };

// Sliders that let the idea owner decide how much each factor counts.
export function WeightControls({ weights, onChange }) {
  const { weightKeys, maxWeight, defaultWeights } = useMeta();
  const allZero = weightKeys.every((k) => Number(weights[k]) === 0);

  return (
    <fieldset className="weights">
      <legend>How much should each factor count?</legend>
      <div className="weight-grid">
        {weightKeys.map((k) => (
          <label key={k} className="weight">
            <span className="weight-label">
              {LABELS[k]} <strong>{weights[k]}</strong>
            </span>
            <input
              type="range" min="0" max={maxWeight} step="1"
              value={weights[k]}
              onChange={(e) => onChange({ ...weights, [k]: Number(e.target.value) })}
            />
          </label>
        ))}
      </div>
      <div className="weight-actions">
        <button type="button" className="link-button" onClick={() => onChange({ ...defaultWeights })}>Reset to default</button>
        <span className="muted small">People below a role's minimum availability are always excluded, whatever the weights.</span>
      </div>
      {allZero && <p className="error small" role="alert">At least one weight must be above zero.</p>}
    </fieldset>
  );
}
