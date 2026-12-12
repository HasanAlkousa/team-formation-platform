import { statusText } from '../interests.js';

// A small coloured label such as "Mutual interest, you can message".
export function InterestBadge({ status, side, inTeam }) {
  if (!status || status === 'none') return null;
  const tone = inTeam ? 'team' : status;
  return <span className={`badge badge-${tone}`}>{statusText(status, side, inTeam)}</span>;
}
