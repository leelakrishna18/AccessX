import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('accessx_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [organization, setOrganization] = useState(() => {
    try {
      const raw = localStorage.getItem('accessx_org');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('accessx_token')));

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('accessx_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setOrganization(data.organization);
      localStorage.setItem('accessx_user', JSON.stringify(data.user));
      localStorage.setItem('accessx_org', JSON.stringify(data.organization));
    } catch {
      localStorage.removeItem('accessx_token');
      localStorage.removeItem('accessx_user');
      localStorage.removeItem('accessx_org');
      setUser(null);
      setOrganization(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('accessx_token', data.token);
    localStorage.setItem('accessx_user', JSON.stringify(data.user));
    localStorage.setItem('accessx_org', JSON.stringify(data.organization));
    setUser(data.user);
    setOrganization(data.organization);
    return data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore logout network errors
    } finally {
      localStorage.removeItem('accessx_token');
      localStorage.removeItem('accessx_user');
      localStorage.removeItem('accessx_org');
      setUser(null);
      setOrganization(null);
    }
  };

  const getDefaultRoute = (role = user?.role) => {
    if (role === 'SECURITY') return '/security';
    if (role === 'HOST') return '/host';
    return '/admin';
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        organization,
        setOrganization,
        loading,
        isAuthenticated: Boolean(user),
        login,
        logout,
        refreshProfile,
        getDefaultRoute,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
