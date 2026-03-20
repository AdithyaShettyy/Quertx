import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Change this to your backend IP address when testing on physical device
// For iOS Simulator: http://192.168.1.39:3000
// For Android Emulator: http://10.0.2.2:3000
// For Physical Device: http://YOUR_COMPUTER_IP:3000
// For Tunnel Mode: Uses EXPO_PUBLIC_API_URL environment variable
// For Web: Uses localhost since browser runs on the same machine

const getBaseUrl = () => {
  if (Platform.OS === 'web') {
    // On web, always use localhost since browser and server are on same machine
    return 'http://localhost:3000/api';
  }
  return `${process.env.EXPO_PUBLIC_API_URL}/api`;
};

const API_BASE_URL = getBaseUrl();
console.log('🌐 API Base URL:', API_BASE_URL, '(Platform:', Platform.OS, ')');

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      await AsyncStorage.removeItem('token');
      await AsyncStorage.removeItem('user');
    }
    return Promise.reject(error);
  }
);

export default api;
