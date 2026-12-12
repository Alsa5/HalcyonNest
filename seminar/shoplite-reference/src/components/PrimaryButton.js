import React from 'react';
import { Pressable, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { colors } from '../theme';

const PrimaryButton = ({ title, onPress, isLoading = false, variant = 'primary', style }) => (
  <Pressable
    onPress={onPress}
    disabled={isLoading}
    accessibilityRole="button"
    accessibilityLabel={title}
    style={({ pressed }) => [styles.button, styles[variant], pressed && styles.pressed, style]}
  >
    {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.text}>{title}</Text>}
  </Pressable>
);

const styles = StyleSheet.create({
  button: { paddingVertical: 14, paddingHorizontal: 20, borderRadius: 10, alignItems: 'center', marginTop: 10 },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.primaryLight },
  danger: { backgroundColor: colors.danger },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  text: { color: '#fff', fontSize: 16, fontWeight: '600' },
});

export default PrimaryButton;
