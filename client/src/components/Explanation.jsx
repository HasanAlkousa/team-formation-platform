const MARK = { met: '✓', partial: '~', missing: '✕' };
const MARK_LABEL = { met: 'Met', partial: 'Partly met', missing: 'Not met' };

// The written explanation of one match, one line per reason.
export function Explanation({ lines }) {
  return (
    <ul className="explanation">
      {lines.map((line, j) => (
        <li key={j} className={`why why-${line.kind}`}>
          <span className="why-mark" aria-label={MARK_LABEL[line.kind]}>{MARK[line.kind]}</span>
          {line.text}
        </li>
      ))}
    </ul>
  );
}
