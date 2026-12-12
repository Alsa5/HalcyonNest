import React from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';

const HeaderButton = ({ label, onPress }) => (
  <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={label} style={styles.button}>
    <Text style={styles.text}>{label}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  button: { paddingHorizontal: 10, paddingVertical: 6 },
  text: { color: '#fff', fontSize: 15, fontWeight: '600' },
});

export default HeaderButton;
