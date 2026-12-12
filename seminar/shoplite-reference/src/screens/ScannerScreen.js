import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import PrimaryButton from '../components/PrimaryButton';
import { saveScan } from '../db/scanHistory';
import { colors } from '../theme';

const ScannerScreen = ({ navigation }) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [isScanned, setIsScanned] = useState(false);

  if (!permission) return <View style={styles.center} />;

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>Camera access is needed to scan QR codes.</Text>
        <PrimaryButton title="Grant permission" onPress={requestPermission} />
      </View>
    );
  }

  const handleBarcodeScanned = async ({ data }) => {
    setIsScanned(true);
    await saveScan(data);
    Alert.alert('QR scanned', data, [
      { text: 'Scan again', onPress: () => setIsScanned(false) },
      { text: 'History', onPress: () => navigation.navigate('ScanHistory') },
    ]);
  };

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={isScanned ? undefined : handleBarcodeScanned}
      />
      <View style={styles.frame} />
      <Text style={styles.hint}>Point the camera at a QR code</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  frame: { width: 240, height: 240, borderWidth: 3, borderColor: '#61dafb', borderRadius: 16 },
  hint: { color: '#fff', marginTop: 24, fontSize: 16 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  message: { textAlign: 'center', marginBottom: 8, fontSize: 16, color: colors.text },
});

export default ScannerScreen;
