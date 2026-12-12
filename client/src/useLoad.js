import { useEffect, useState } from 'react';

// Loads data when a page opens (and again when deps change), and tracks
// loading and error states. With keepPrevious, the old data stays visible
// while new data loads, so lists do not flicker when a slider moves.
export function useLoad(loader, deps = [], { keepPrevious = false } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let active = true;
    setState((s) => ({ data: keepPrevious ? s.data : null, error: null, loading: true }));
    loader()
      .then((data) => active && setState({ data, error: null, loading: false }))
      .catch((error) => active && setState({ data: null, error, loading: false }));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}
