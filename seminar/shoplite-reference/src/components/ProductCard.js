import React, { memo } from 'react';
import { Pressable, View, Text, StyleSheet } from 'react-native';
import { colors, cardShadow } from '../theme';
import { formatCurrency } from '../utils/format';

const ProductCard = ({ product, onPress }) => (
  <Pressable
    onPress={() => onPress(product)}
    accessibilityRole="button"
    accessibilityLabel={`Open ${product.title}`}
    style={({ pressed }) => [styles.card, pressed && styles.pressed]}
  >
    <View style={styles.info}>
      <Text style={styles.title}>{product.title}</Text>
      <Text style={styles.meta}>⭐ {product.rating} · {product.stock} in stock</Text>
    </View>
    <Text style={styles.price}>{formatCurrency(product.price)}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 12,
    ...cardShadow,
  },
  pressed: { backgroundColor: colors.background },
  info: { flex: 1 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  meta: { color: colors.muted, marginTop: 2 },
  price: { fontSize: 16, fontWeight: '700', color: colors.primary },
});

export default memo(ProductCard);
