import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Animated,
  Dimensions,
  Platform
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { readAsStringAsync } from 'expo-file-system/legacy';
// import * as ImageManipulator from 'expo-image-manipulator'; // Temporarily disabled
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');

export default function GestureChallengeCamera({ quest, onSuccess, onCancel }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [locationPermission, setLocationPermission] = useState(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [locationCheck, setLocationCheck] = useState({ checking: true, withinRadius: false });
  const cameraRef = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    checkLocationPermission();
    checkUserLocation();

    // Pulse animation for gesture indicator
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 800,
          useNativeDriver: true
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true
        })
      ])
    ).start();
  }, []);

  const checkLocationPermission = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    setLocationPermission(status === 'granted');
  };

  const checkUserLocation = async () => {
    try {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High
      });

      const userLat = location.coords.latitude;
      const userLon = location.coords.longitude;
      const questLat = quest.latitude;
      const questLon = quest.longitude;

      // Calculate distance using Haversine formula
      const R = 6371e3; // Earth radius in meters
      const φ1 = (userLat * Math.PI) / 180;
      const φ2 = (questLat * Math.PI) / 180;
      const Δφ = ((questLat - userLat) * Math.PI) / 180;
      const Δλ = ((questLon - userLon) * Math.PI) / 180;

      const a =
        Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const distance = R * c;

      setLocationCheck({
        checking: false,
        withinRadius: distance <= quest.challengeRadius,
        distance: Math.round(distance),
        userLocation: { latitude: userLat, longitude: userLon }
      });

      if (distance > quest.challengeRadius) {
        Alert.alert(
          'Too Far Away',
          `You need to be within ${quest.challengeRadius}m of the quest location. You are ${Math.round(distance)}m away.`,
          [{ text: 'OK', onPress: onCancel }]
        );
      }
    } catch (error) {
      console.error('Location error:', error);
      setLocationCheck({ checking: false, withinRadius: false, error: error.message });
      Alert.alert('Location Error', 'Could not get your location. Please enable GPS.', [
        { text: 'Cancel', onPress: onCancel }
      ]);
    }
  };

  const startCountdown = () => {
    setCountdown(3);
    let count = 3;

    const interval = setInterval(() => {
      count--;
      if (count > 0) {
        setCountdown(count);
      } else {
        clearInterval(interval);
        setCountdown(null);
        capturePhoto();
      }
    }, 1000);
  };

  const capturePhoto = async () => {
    if (!cameraRef.current) return;

    try {
      setIsCapturing(true);

      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: false,
        exif: false
      });

      // Upload to backend
      await uploadGesturePhoto(photo.uri);
    } catch (error) {
      console.error('Capture error:', error);
      Alert.alert('Error', 'Failed to capture photo');
      setIsCapturing(false);
    }
  };

  const uploadGesturePhoto = async (photoUri) => {
    try {
      const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';
      const token = await getAuthToken();

      console.log('📤 Uploading gesture photo...');
      console.log('API URL:', API_URL);
      console.log('Quest ID:', quest.id);
      console.log('Token present:', !!token);

      if (!token) {
        throw new Error('No authentication token available');
      }

      // Compress image before converting to base64
      console.log('Compressing image...');
      // Temporarily skip compression to test
      // const { uri: compressedUri } = await ImageManipulator.manipulateAsync(
      //   photoUri,
      //   [{ resize: { width: 800 } }], // Resize to max width 800px
      //   { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG } // 60% quality
      // );
      const compressedUri = photoUri; // Use original for now
      console.log('Image compressed (skipped)');

      // Read the compressed file as base64
      const base64 = await readAsStringAsync(compressedUri, {
        encoding: 'base64',
      });

      console.log('Photo converted to base64, size:', base64.length);

      // Send as JSON instead of FormData
      const response = await fetch(`${API_URL}/api/quests/${quest.id}/verify-gesture`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          photo: `data:image/jpeg;base64,${base64}`,
          latitude: locationCheck.userLocation.latitude.toString(),
          longitude: locationCheck.userLocation.longitude.toString()
        })
      });

      console.log('Response status:', response.status);

      const result = await response.json();
      console.log('Response result:', result);

      if (response.ok && result.success) {
        Alert.alert(
          '🎉 Success!',
          `Correct gesture! You earned ${result.pointsAwarded} points!`,
          [{ text: 'OK', onPress: () => onSuccess(result) }]
        );
      } else {
        Alert.alert(
          '❌ Challenge Failed',
          result.message || `Expected "${quest.requiredGesture}" gesture`,
          [
            { text: 'Try Again', onPress: () => setIsCapturing(false) },
            { text: 'Cancel', onPress: onCancel, style: 'cancel' }
          ]
        );
        setIsCapturing(false);
      }
    } catch (error) {
      console.error('Upload error:', error);
      console.error('Error details:', {
        message: error.message,
        name: error.name,
        stack: error.stack
      });
      
      let errorMessage = 'Failed to verify gesture. Please try again.';
      if (error.message.includes('Network request failed')) {
        errorMessage = 'Network error. Please check your connection and ensure backend is running.';
      } else if (error.message.includes('No authentication')) {
        errorMessage = 'Authentication error. Please restart the app.';
      }
      
      Alert.alert('Upload Error', errorMessage);
      setIsCapturing(false);
    }
  };

  // Get auth token from AsyncStorage
  const getAuthToken = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      return token;
    } catch (error) {
      console.error('Error getting auth token:', error);
      return null;
    }
  };

  if (!permission || !locationPermission) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>Requesting permissions...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.message}>Camera permission required</Text>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Grant Permission</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (locationCheck.checking) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#4F46E5" />
        <Text style={styles.message}>Checking your location...</Text>
      </View>
    );
  }

  if (!locationCheck.withinRadius) {
    return (
      <View style={styles.container}>
        <Ionicons name="location-outline" size={64} color="#EF4444" />
        <Text style={styles.message}>You're too far from the quest location</Text>
        <Text style={styles.subMessage}>
          Distance: {locationCheck.distance}m (max: {quest.challengeRadius}m)
        </Text>
        <TouchableOpacity style={styles.button} onPress={onCancel}>
          <Text style={styles.buttonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.fullScreen}>
      <CameraView style={styles.camera} facing="front" ref={cameraRef}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeButton} onPress={onCancel}>
            <Ionicons name="close" size={28} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* Gesture Instruction */}
        <View style={styles.instructionContainer}>
          <Animated.View
            style={[
              styles.gestureIndicator,
              { transform: [{ scale: pulseAnim }] }
            ]}
          >
            <Text style={styles.gestureEmoji}>
              {getGestureEmoji(quest.requiredGesture)}
            </Text>
          </Animated.View>
          <Text style={styles.instructionText}>
            Show this gesture:
          </Text>
          <Text style={styles.gestureName}>
            {formatGestureName(quest.requiredGesture)}
          </Text>
        </View>

        {/* Countdown Overlay */}
        {countdown && (
          <View style={styles.countdownOverlay}>
            <Text style={styles.countdownText}>{countdown}</Text>
          </View>
        )}

        {/* Capture Button */}
        <View style={styles.controls}>
          {isCapturing ? (
            <ActivityIndicator size="large" color="#FFF" />
          ) : (
            <TouchableOpacity
              style={styles.captureButton}
              onPress={startCountdown}
              disabled={isCapturing}
            >
              <View style={styles.captureButtonInner} />
            </TouchableOpacity>
          )}
          <Text style={styles.captureHint}>
            {isCapturing ? 'Processing...' : 'Tap to capture'}
          </Text>
        </View>
      </CameraView>
    </View>
  );
}

// Helper functions
const getGestureEmoji = (gesture) => {
  const emojiMap = {
    // ASL Letters
    A: '✊', B: '✋', C: '🤚', D: '☝️', E: '✊', F: '👌', G: '👈', H: '☝️',
    I: '🤙', J: '🤙', K: '✌️', L: '👆', M: '✊', N: '✊', O: '👌',
    P: '☝️', Q: '👇', R: '✌️', S: '✊', T: '👊', U: '✌️', V: '✌️',
    W: '🖖', X: '☝️', Y: '🤙', Z: '👆',
    // Special
    del: '🗑️',
    nothing: '🙌',
    space: '✋',
    // Legacy (if still in use)
    thumbs_up: '👍',
    peace_sign: '✌️',
    ok_sign: '👌',
    rock_on: '🤘',
    shaka: '🤙',
    fingers_crossed: '🤞',
    fist_bump: '👊',
    open_palm: '✋',
    clapping: '👏',
    namaste: '🙏',
    flexing: '💪'
  };
  return emojiMap[gesture] || '✋';
};

const formatGestureName = (gesture) => {
  // If single letter, just return it
  if (gesture && gesture.length === 1) {
    return `Letter ${gesture.toUpperCase()}`;
  }
  
  // Format multi-word gestures
  return gesture
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
    backgroundColor: '#000'
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    padding: 20
  },
  camera: {
    flex: 1
  },
  message: {
    fontSize: 18,
    color: '#FFF',
    textAlign: 'center',
    marginVertical: 10
  },
  subMessage: {
    fontSize: 14,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 5
  },
  button: {
    backgroundColor: '#4F46E5',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 20
  },
  buttonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600'
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: 20,
    paddingTop: 50
  },
  closeButton: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: 10,
    borderRadius: 25
  },
  instructionContainer: {
    alignItems: 'center',
    marginTop: 40
  },
  gestureIndicator: {
    backgroundColor: 'rgba(79, 70, 229, 0.9)',
    padding: 20,
    borderRadius: 80,
    marginBottom: 20
  },
  gestureEmoji: {
    fontSize: 64
  },
  instructionText: {
    fontSize: 18,
    color: '#FFF',
    fontWeight: '500',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10
  },
  gestureName: {
    fontSize: 32,
    color: '#FFF',
    fontWeight: 'bold',
    marginTop: 8,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10
  },
  countdownOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center'
  },
  countdownText: {
    fontSize: 120,
    color: '#FFF',
    fontWeight: 'bold'
  },
  controls: {
    position: 'absolute',
    bottom: 60,
    left: 0,
    right: 0,
    alignItems: 'center'
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: '#FFF'
  },
  captureButtonInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFF'
  },
  captureHint: {
    color: '#FFF',
    fontSize: 14,
    marginTop: 12,
    fontWeight: '500',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5
  }
});
