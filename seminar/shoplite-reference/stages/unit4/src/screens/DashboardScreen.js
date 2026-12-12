import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, ActivityIndicator, StyleSheet } from 'react-native';
import MetricCard from '../components/MetricCard';
import ProductCard from '../components/ProductCard';
import PrimaryButton from '../components/PrimaryButton';
import { useAuth } from '../context/AuthContext';
import { fetchMetrics, fetchProducts } from '../api/shopApi';
import { formatCurrency } from '../utils/format';
import { colors } from '../theme';

const DashboardScreen = ({ navigation }) => {
  const { user, signOut } = useAuth();
  const [metrics, setMetrics] = useState(null);
  const [products, setProducts] = useState([]);
  const [error, setError] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const [metricsData, productsData] = await Promise.all([fetchMetrics(), fetchProducts()]);
      setMetrics(metricsData);
      setProducts(productsData);
    } catch (loadError) {
      setError(loadError.message);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadDashboard();
    setIsRefreshing(false);
  };

  const handleOpenProduct = useCallback(
    (product) => navigation.navigate('ProductDetails', { product }),
    [navigation]
  );

  if (error && !metrics) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <PrimaryButton title="Retry" onPress={loadDashboard} />
      </View>
    );
  }

  if (!metrics) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const cards = [
    { label: 'Orders', value: metrics.orders },
    { label: 'Revenue', value: formatCurrency(metrics.revenue) },
    { label: 'Customers', value: metrics.customers },
    { label: 'Returns', value: metrics.returns },
  ];

  return (
    <FlatList
      style={styles.list}
      data={products}
      keyExtractor={(item) => String(item.id)}
      refreshing={isRefreshing}
      onRefresh={handleRefresh}
      renderItem={({ item }) => <ProductCard product={item} onPress={handleOpenProduct} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.greeting}>Hi {user.name} 👋</Text>
          <View style={styles.grid}>
            {cards.map((card, index) => (
              <MetricCard key={card.label} label={card.label} value={card.value} index={index} />
            ))}
          </View>
          <Text style={styles.section}>Products</Text>
        </View>
      }
      ListFooterComponent={
        <View style={styles.footer}>
          <PrimaryButton title="Sign out" variant="secondary" onPress={signOut} />
        </View>
      }
    />
  );
};

const styles = StyleSheet.create({
  list: { backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  error: { color: colors.danger, textAlign: 'center' },
  header: { padding: 16 },
  greeting: { fontSize: 22, fontWeight: '700', color: colors.text, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  section: { fontSize: 18, fontWeight: '700', marginTop: 20, color: colors.text },
  footer: { padding: 16 },
});

export default DashboardScreen;
