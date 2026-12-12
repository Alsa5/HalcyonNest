import React, { useEffect, useRef } from 'react';
import { Animated, Text, StyleSheet } from 'react-native';
import { colors, cardShadow } from '../theme';

const MetricCard = ({ label, value, index = 0 }) => {
  const appear = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(appear, { toValue: 1, duration: 500, delay: index * 120, useNativeDriver: true }).start();
  }, [appear, index]);

  const translateY = appear.interpolate({ inputRange: [0, 1], outputRange: [20, 0] });

  return (
    <Animated.View style={[styles.card, { opacity: appear, transform: [{ translateY }] }]}>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  card: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    ...cardShadow,
  },
  value: { fontSize: 20, fontWeight: '800', color: colors.primaryDark },
  label: { color: colors.muted, marginTop: 2 },
});

export default MetricCard;
