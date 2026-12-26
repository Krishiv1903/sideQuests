import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, getToken, setToken } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));
  const [error, setError] = useState('');

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const restore = useCallback(() => {
    if (!getToken()) return;
    setLoading(true);
    setError('');
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch((e) => e.status !== 401 && setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    window.addEventListener('sidequests:logout', logout);
    restore();
    return () => window.removeEventListener('sidequests:logout', logout);
  }, [logout, restore]);

  const signIn = async (mode, fields) => {
    const data = await api(`/auth/${mode}`, { method: 'POST', body: fields });
    setToken(data.token);
    queryClient.clear();
    setUser(data.user);
  };

  return (
    <AuthContext.Provider value={{ user, loading, error, retry: restore, signIn, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
