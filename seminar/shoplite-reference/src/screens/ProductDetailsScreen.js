import React, { useState } from 'react';
import { View, Text, Platform, Alert, StyleSheet } from 'react-native';
import PrimaryButton from '../components/PrimaryButton';
import { useCartStore } from '../store/useCartStore';
import { replaceProduct, deleteProduct } from '../api/shopApi';
import { formatCurrency } from '../utils/format';
import { colors, cardShadow } from '../theme';

const ProductDetailsScreen = ({ route, navigation }) => {
  const [product, setProduct] = useState(route.params.product);
  const [isSaving, setIsSaving] = useState(false);
  const addItem = useCartStore((state) => state.addItem);

  const handleAddToCart = () => {
    addItem(product);
    Alert.alert('Added to cart', product.title);
  };

  const handleRestock = async () => {
    setIsSaving(true);
    try {
      const updated = await replaceProduct({ ...product, stock: product.stock + 10 });
      setProduct(updated);
    } catch (saveError) {
      Alert.alert('Could not restock', saveError.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Delete product?', product.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteProduct(product.id);
            navigation.goBack();
          } catch (deleteError) {
            Alert.alert('Could not delete', deleteError.message);
          }
        },
      },
    ]);
  };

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
      <PrimaryButton title="Add to cart" onPress={handleAddToCart} />
      <PrimaryButton title="Restock +10 (PUT)" variant="secondary" onPress={handleRestock} isLoading={isSaving} />
      <PrimaryButton title="Delete product (DELETE)" variant="danger" onPress={handleDelete} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: colors.background },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 20, marginBottom: 8, ...cardShadow },
  category: { color: colors.primary, fontWeight: '600', textTransform: 'uppercase' },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginVertical: 6 },
  price: { fontSize: 22, color: colors.primary, fontWeight: '700', marginBottom: 12 },
  meta: { fontSize: 16, color: colors.text, marginBottom: 4 },
  platform: { marginTop: 16, color: colors.muted, fontStyle: 'italic' },
});

export default ProductDetailsScreen;
