import React from 'react';
import { View, Text, Platform, StyleSheet } from 'react-native';
import { formatCurrency } from '../utils/format';
import { colors, cardShadow } from '../theme';

const ProductDetailsScreen = ({ route }) => {
  const { product } = route.params;

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.category}>{product.category}</Text>
        <Text style={styles.title}>{product.title}</Text>
        <Text style={styles.price}>{formatCurrency(product.price)}</Text>
        <Text style={styles.meta}>⭐ {product.rating} rating</Text>
        <Text style={styles.meta}>📦 {product.stock} in stock</Text>
        <Text style={styles.platform}>
          {Platform.select({ ios: 'Swipe from the left edge to go back', android: 'Press the back button to go back' })}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: colors.background },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 20, ...cardShadow },
  category: { color: colors.primary, fontWeight: '600', textTransform: 'uppercase' },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginVertical: 6 },
  price: { fontSize: 22, color: colors.primary, fontWeight: '700', marginBottom: 12 },
  meta: { fontSize: 16, color: colors.text, marginBottom: 4 },
  platform: { marginTop: 16, color: colors.muted, fontStyle: 'italic' },
});

export default ProductDetailsScreen;
