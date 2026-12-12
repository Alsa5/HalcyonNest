import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import PrimaryButton from '../components/PrimaryButton';
import { getRecentScans, clearScans } from '../db/scanHistory';
import { colors } from '../theme';

const ScanHistoryScreen = () => {
  const [scans, setScans] = useState([]);

  useFocusEffect(
    useCallback(() => {
      getRecentScans().then(setScans);
    }, [])
  );

  const handleClear = async () => {
    await clearScans();
    setScans([]);
  };

  return (
    <FlatList
      style={styles.list}
      data={scans}
      keyExtractor={(item) => String(item.id)}
      ListEmptyComponent={<Text style={styles.empty}>No scans yet. Scan a QR code first.</Text>}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Text style={styles.code}>{item.code}</Text>
          <Text style={styles.time}>{new Date(item.scanned_at).toLocaleString()}</Text>
        </View>
      )}
      ListFooterComponent={scans.length ? <View style={styles.footer}><PrimaryButton title="Clear history" variant="danger" onPress={handleClear} /></View> : null}
    />
  );
};

const styles = StyleSheet.create({
  list: { backgroundColor: colors.background },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40 },
  row: { backgroundColor: colors.card, marginHorizontal: 16, marginTop: 10, padding: 14, borderRadius: 10 },
  code: { fontSize: 16, color: colors.text },
  time: { color: colors.muted, marginTop: 4, fontSize: 12 },
  footer: { padding: 16 },
});

export default ScanHistoryScreen;
