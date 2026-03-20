import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../lib/api';

const useAuthStore = create((set) => ({
  user: null,
  token: null,
  isLoading: true,
  error: null,

  // Initialize auth from storage
  initAuth: async () => {
    try {
      console.log('🔄 Initializing auth...');
      console.log('API URL:', process.env.EXPO_PUBLIC_API_URL);
      
      // Auto-login with real user for testing
      const response = await api.post('/auth/login', { 
        email: 'traveler@test.com', 
        password: 'password123' 
      });
      const { user, token } = response.data;

      // Store in AsyncStorage
      await AsyncStorage.setItem('token', token);
      await AsyncStorage.setItem('user', JSON.stringify(user));

      console.log('✅ Auth initialized successfully');
      set({ user, token, isLoading: false });
    } catch (error) {
      console.error('❌ Failed to initialize auth:', error.message);
      // Don't block app loading - just set loading to false
      set({ user: null, token: null, isLoading: false, error: error.message });
    }
  },

  // Login
  login: async (email, password) => {
    try {
      set({ error: null, isLoading: true });
      const response = await api.post('/auth/login', { email, password });
      const { user, token } = response.data;

      await AsyncStorage.setItem('token', token);
      await AsyncStorage.setItem('user', JSON.stringify(user));

      set({ user, token, isLoading: false });
      return { success: true };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Login failed';
      set({ error: errorMessage, isLoading: false });
      return { success: false, error: errorMessage };
    }
  },

  // Register
  register: async (userData) => {
    try {
      set({ error: null, isLoading: true });
      const response = await api.post('/auth/register', userData);
      const { user, token } = response.data;

      await AsyncStorage.setItem('token', token);
      await AsyncStorage.setItem('user', JSON.stringify(user));

      set({ user, token, isLoading: false });
      return { success: true };
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Registration failed';
      set({ error: errorMessage, isLoading: false });
      return { success: false, error: errorMessage };
    }
  },

  // Logout
  logout: async () => {
    try {
      await AsyncStorage.removeItem('token');
      await AsyncStorage.removeItem('user');
      set({ user: null, token: null });
    } catch (error) {
      console.error('Logout error:', error);
    }
  },

  // Update user
  updateUser: async (updates) => {
    const userStr = await AsyncStorage.getItem('user');
    if (userStr) {
      const user = JSON.parse(userStr);
      const updatedUser = { ...user, ...updates };
      await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
      set({ user: updatedUser });
    }
  },

  clearError: () => set({ error: null }),
}));

export default useAuthStore;
