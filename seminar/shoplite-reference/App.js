import 'react-native-gesture-handler';
import React from 'react';
import { View, Text, ActivityIndicator, Platform } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import ErrorBoundary from './src/components/ErrorBoundary';
import LoginScreen from './src/screens/LoginScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import ProductDetailsScreen from './src/screens/ProductDetailsScreen';
import CartScreen from './src/screens/CartScreen';
import { colors } from './src/theme';

const ScannerScreen = Platform.OS === 'web' ? null : require('./src/screens/ScannerScreen').default;
const ScanHistoryScreen = Platform.OS === 'web' ? null : require('./src/screens/ScanHistoryScreen').default;

const WebDeviceScreen = ({ route }) => (
  <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: colors.background }}>
    <Text style={{ fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 8 }}>{route.name}</Text>
    <Text style={{ color: colors.muted, fontSize: 16, lineHeight: 24 }}>
      Camera and on-device scan history run in Expo Go. This browser session is for the seller dashboard and the json-server API.
    </Text>
  </View>
);

const Stack = createStackNavigator();

const RootNavigator = () => {
  const { user, isRestoring } = useAuth();

  if (isRestoring) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{ headerStyle: { backgroundColor: colors.primary }, headerTintColor: '#fff' }}
    >
      {user ? (
        <>
          <Stack.Screen name="Dashboard" component={DashboardScreen} />
          <Stack.Screen name="ProductDetails" component={ProductDetailsScreen} options={{ title: 'Product' }} />
          <Stack.Screen name="Scanner" component={ScannerScreen || WebDeviceScreen} options={{ title: 'Scan QR' }} />
          <Stack.Screen name="ScanHistory" component={ScanHistoryScreen || WebDeviceScreen} options={{ title: 'Scan history' }} />
          <Stack.Screen name="Cart" component={CartScreen} />
        </>
      ) : (
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      )}
    </Stack.Navigator>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <NavigationContainer>
          <RootNavigator />
        </NavigationContainer>
        <StatusBar style="light" />
      </AuthProvider>
    </ErrorBoundary>
  );
}
