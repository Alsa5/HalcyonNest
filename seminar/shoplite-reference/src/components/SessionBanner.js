import React, { useEffect, useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import { session$ } from '../services/session';
import { colors } from '../theme';

const SessionBanner = () => {
  const [sessionUser, setSessionUser] = useState(session$.getValue());

  useEffect(() => {
    const subscription = session$.subscribe(setSessionUser);
    return () => subscription.unsubscribe();
  }, []);

  if (!sessionUser) return null;
  return <Text style={styles.banner}>Signed in as {sessionUser.email}</Text>;
};

const styles = StyleSheet.create({
  banner: { color: colors.muted, marginBottom: 12 },
});

export default SessionBanner;
