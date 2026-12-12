import React from 'react';
import { View, Text, FlatList, Pressable, StyleSheet } from 'react-native';
import PrimaryButton from '../components/PrimaryButton';
import { useCartStore, selectCartTotal } from '../store/useCartStore';
import { formatCurrency } from '../utils/format';
import { colors } from '../theme';

const CartScreen = () => {
  const items = useCartStore((state) => state.items);
  const total = useCartStore(selectCartTotal);
  const removeItem = useCartStore((state) => state.removeItem);
  const clearCart = useCartStore((state) => state.clearCart);

  return (
    <FlatList
      style={styles.list}
      data={items}
      keyExtractor={(item) => String(item.id)}
      ListEmptyComponent={<Text style={styles.empty}>Your cart is empty</Text>}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <View style={styles.info}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.meta}>{item.quantity} × {formatCurrency(item.price)}</Text>
          </View>
          <Pressable onPress={() => removeItem(item.id)} hitSlop={8} accessibilityLabel={`Remove ${item.title}`}>
            <Text style={styles.remove}>Remove</Text>
          </Pressable>
        </View>
      )}
      ListFooterComponent={
        items.length ? (
          <View style={styles.footer}>
            <Text style={styles.total}>Total {formatCurrency(total)}</Text>
            <PrimaryButton title="Clear cart" variant="danger" onPress={clearCart} />
          </View>
        ) : null
      }
    />
  );
};

const styles = StyleSheet.create({
  list: { backgroundColor: colors.background },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, marginHorizontal: 16, marginTop: 10, padding: 14, borderRadius: 10 },
  info: { flex: 1 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  meta: { color: colors.muted, marginTop: 2 },
  remove: { color: colors.danger, fontWeight: '600' },
  footer: { padding: 16 },
  total: { fontSize: 20, fontWeight: '800', textAlign: 'right', color: colors.text },
});

export default CartScreen;
