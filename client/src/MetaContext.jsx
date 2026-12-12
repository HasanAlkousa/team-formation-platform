import { createContext, useContext } from 'react';

// Labels such as "10–20 h/week" or "advanced", loaded once from the API.
export const MetaContext = createContext(null);
export const useMeta = () => useContext(MetaContext);
