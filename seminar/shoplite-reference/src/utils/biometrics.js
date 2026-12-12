import { Platform } from 'react-native';

export const unlockWithBiometrics = async () => {
  if (Platform.OS === 'web') return true;

  const LocalAuthentication = require('expo-local-authentication');
  const hasHardware = await LocalAuthentication.hasHardwareAsync();
  const isEnrolled = await LocalAuthentication.isEnrolledAsync();
  if (!hasHardware || !isEnrolled) return true;

  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: 'Unlock ShopLite',
    fallbackLabel: 'Use passcode',
  });
  return result.success;
};
