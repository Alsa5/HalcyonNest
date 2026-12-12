import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import LoginScreen from '../src/screens/LoginScreen';
import { AuthProvider } from '../src/context/AuthContext';
import { loginRequest } from '../src/api/shopApi';

jest.mock('../src/api/shopApi', () => ({ loginRequest: jest.fn() }));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  setItemAsync: jest.fn(() => Promise.resolve()),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(() => Promise.resolve(false)),
  isEnrolledAsync: jest.fn(() => Promise.resolve(false)),
  authenticateAsync: jest.fn(() => Promise.resolve({ success: true })),
}));

const renderLogin = async () => {
  render(
    <AuthProvider>
      <LoginScreen />
    </AuthProvider>
  );
  await act(async () => {});
};

describe('LoginScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows a validation error when fields are empty', async () => {
    await renderLogin();
    fireEvent.press(screen.getByText('Sign in'));
    expect(screen.getByText('Email and password are required')).toBeTruthy();
    expect(loginRequest).not.toHaveBeenCalled();
  });

  it('shows the server error for wrong credentials', async () => {
    loginRequest.mockRejectedValueOnce(new Error('Invalid email or password'));
    await renderLogin();
    fireEvent.changeText(screen.getByPlaceholderText('Email'), 'asha@college.edu');
    fireEvent.changeText(screen.getByPlaceholderText('Password'), 'wrong');
    fireEvent.press(screen.getByText('Sign in'));
    expect(await screen.findByText('Invalid email or password')).toBeTruthy();
    expect(loginRequest).toHaveBeenCalledWith('asha@college.edu', 'wrong');
  });
});
