import { createContext, useContext } from 'react';

const AdditionalContext = createContext(null);

export function useAdditional() {
  const context = useContext(AdditionalContext);
  if (!context) {
    throw new Error('useAdditional must be used within a Dashboard provider');
  }
  return context;
}

export default AdditionalContext;
