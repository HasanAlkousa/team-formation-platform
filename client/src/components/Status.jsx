// Shared loading and error display.
export function Status({ state }) {
  if (state.loading) return <p className="muted">Loading…</p>;
  if (state.error) {
    // An HTTP error has a status; a network error means the server is not running.
    if (state.error.status) {
      return <p className="error" role="alert">{state.error.message}</p>;
    }
    return (
      <p className="error" role="alert">
        Could not reach the server. Check that it is running with <code>npm run dev</code>.
      </p>
    );
  }
  return null;
}

export function ErrorList({ errors, intro }) {
  if (!errors.length) return null;
  return (
    <div className="error" role="alert">
      {intro && <p>{intro}</p>}
      <ul>{errors.map((m) => <li key={m}>{m}</li>)}</ul>
    </div>
  );
}
