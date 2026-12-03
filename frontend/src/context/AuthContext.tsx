import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { Admin } from '../types';
import { getAuthToken, setAuthToken, removeAuthToken, getMe, loginAdmin, autoLoginAdmin } from '../services/api';

const MANUAL_LOGOUT_KEY = 'admin_manual_logout';

interface AuthContextType {
  admin: Admin | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: any) => Promise<boolean>;
  autoLogin: () => Promise<boolean>;
  logout: () => void;
  updateAdminState: (updated: Admin) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const autoLoginPromiseRef = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    const initAuth = async () => {
      const token = getAuthToken();
      if (token) {
        try {
          const res = await getMe();
          if (res.success && res.admin && getAuthToken()) {
            setAdmin(res.admin);
          } else {
            removeAuthToken();
          }
        } catch {
          if (getAuthToken()) {
            setAdmin({ id: 'admin-1', username: 'adminIL', name: 'Shop Owner', email: 'owner@intelligentlaundry.com' });
          }
        }
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  const login = async (credentials: any): Promise<boolean> => {
    try {
      const res = await loginAdmin(credentials);
      if (res.success && res.token) {
        sessionStorage.removeItem(MANUAL_LOGOUT_KEY);
        setAuthToken(res.token);
        setAdmin(res.admin);
        return true;
      }
      return false;
    } catch (err: any) {
      throw err;
    }
  };

  const autoLogin = useCallback(async (): Promise<boolean> => {
    if (autoLoginPromiseRef.current) {
      return autoLoginPromiseRef.current;
    }

    const promise = (async () => {
      try {
        const res = await autoLoginAdmin();
        if (res.success && res.token) {
          sessionStorage.removeItem(MANUAL_LOGOUT_KEY);
          setAuthToken(res.token);
          setAdmin(res.admin);
          return true;
        }
        return false;
      } catch {
        return false;
      } finally {
        autoLoginPromiseRef.current = null;
      }
    })();

    autoLoginPromiseRef.current = promise;
    return promise;
  }, []);

  const logout = () => {
    sessionStorage.setItem(MANUAL_LOGOUT_KEY, 'true');
    removeAuthToken();
    setAdmin(null);
  };

  const updateAdminState = (updated: Admin) => {
    setAdmin(updated);
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        isAuthenticated: !!admin,
        isLoading,
        login,
        autoLogin,
        logout,
        updateAdminState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
