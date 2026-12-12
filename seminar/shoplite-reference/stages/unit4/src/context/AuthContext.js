import React, { createContext, useContext, useMemo, useState } from 'react';
import { loginRequest } from '../api/shopApi';
import { setAuthToken } from '../api/client';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);

  const value = useMemo(() => {
    const signIn = async (email, password) => {
      const { user: loggedInUser, token } = await loginRequest(email, password);
      setAuthToken(token);
      setUser(loggedInUser);
    };
    const signOut = () => {
      setAuthToken(null);
      setUser(null);
    };
    return { user, signIn, signOut };
  }, [user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
};
