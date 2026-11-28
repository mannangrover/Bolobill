import { createContext, useContext, useMemo } from 'react';
import { useQuery } from '../lib/useQuery';

const AccountContext = createContext(null);

// The signed-in user has exactly one account ("My Account").
export function AccountProvider({ children }) {
  const { data, isLoading, refresh } = useQuery('/accounts');
  const account = data?.[0] ?? null;

  const value = useMemo(() => ({ account, loading: isLoading, refresh }), [account, isLoading, refresh]);

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  return useContext(AccountContext);
}
