import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { loginRequest } from '../api/shopApi';
import { setAuthToken, setUnauthorizedHandler } from '../api/client';
import { session$ } from '../services/session';
import { unlockWithBiometrics } from '../utils/biometrics';

const SESSION_KEY = 'shoplite_session';
const AuthContext = createContext(null);
const SecureStore = Platform.OS === 'web' ? null : require('expo-secure-store');

const readSession = () => (Platform.OS === 'web' ? AsyncStorage.getItem(SESSION_KEY) : SecureStore.getItemAsync(SESSION_KEY));

const writeSession = (value) =>
  Platform.OS === 'web' ? AsyncStorage.setItem(SESSION_KEY, value) : SecureStore.setItemAsync(SESSION_KEY, value);

const clearSession = () => (Platform.OS === 'web' ? AsyncStorage.removeItem(SESSION_KEY) : SecureStore.deleteItemAsync(SESSION_KEY));

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isRestoring, setIsRestoring] = useState(true);

  const startSession = (sessionUser, token) => {
    setAuthToken(token);
    setUser(sessionUser);
    session$.next(sessionUser);
  };

  const endSession = async () => {
    setAuthToken(null);
    setUser(null);
    session$.next(null);
    await clearSession();
  };

  useEffect(() => {
    const restoreSession = async () => {
      try {
        const stored = await readSession();
        if (!stored) return;
        const isUnlocked = await unlockWithBiometrics();
        if (!isUnlocked) return;
        const { user: savedUser, token } = JSON.parse(stored);
        startSession(savedUser, token);
      } finally {
        setIsRestoring(false);
      }
    };
    setUnauthorizedHandler(endSession);
    restoreSession();
  }, []);

  const value = useMemo(() => {
    const signIn = async (email, password) => {
      const { user: loggedInUser, token } = await loginRequest(email, password);
      await writeSession(JSON.stringify({ user: loggedInUser, token }));
      startSession(loggedInUser, token);
    };
    return { user, isRestoring, signIn, signOut: endSession };
  }, [user, isRestoring]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
};
