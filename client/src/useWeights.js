import { useEffect, useState } from 'react';
import { useMeta } from './MetaContext.jsx';

// Holds the slider values, and a "settled" copy that only updates when the user
// stops moving a slider for a moment, so we do not call the server on every pixel.
export function useWeights() {
  const { defaultWeights, weightKeys } = useMeta();
  const [weights, setWeights] = useState({ ...defaultWeights });
  const [settled, setSettled] = useState({ ...defaultWeights });
  useEffect(() => {
    const t = setTimeout(() => setSettled(weights), 250);
    return () => clearTimeout(t);
  }, [weights]);
  const valid = weightKeys.some((k) => Number(settled[k]) > 0);
  return { weights, setWeights, settled, valid };
}
