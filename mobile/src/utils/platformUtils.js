import { Platform } from 'react-native';

// Cross-platform location utilities
export const requestLocationPermission = async () => {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      if ('geolocation' in navigator) {
        navigator.permissions?.query({ name: 'geolocation' }).then((result) => {
          if (result.state === 'granted') {
            resolve({ status: 'granted' });
          } else if (result.state === 'prompt') {
            resolve({ status: 'undetermined' });
          } else {
            resolve({ status: 'denied' });
          }
        }).catch(() => {
          // Fallback for browsers that don't support permissions API
          resolve({ status: 'undetermined' });
        });
      } else {
        resolve({ status: 'denied' });
      }
    });
  } else {
    const Location = require('expo-location');
    return Location.requestForegroundPermissionsAsync();
  }
};

export const getCurrentLocation = async () => {
  if (Platform.OS === 'web') {
    return new Promise((resolve, reject) => {
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            resolve({
              coords: {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                accuracy: position.coords.accuracy,
                altitude: position.coords.altitude,
                altitudeAccuracy: position.coords.altitudeAccuracy,
                heading: position.coords.heading,
                speed: position.coords.speed,
              },
              timestamp: position.timestamp,
            });
          },
          (error) => {
            reject(error);
          },
          {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 10000,
          }
        );
      } else {
        reject(new Error('Geolocation not supported'));
      }
    });
  } else {
    const Location = require('expo-location');
    return Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
  }
};

export const watchLocation = (callback, options = {}) => {
  if (Platform.OS === 'web') {
    if ('geolocation' in navigator) {
      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          callback({
            coords: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              altitude: position.coords.altitude,
              heading: position.coords.heading,
              speed: position.coords.speed,
            },
            timestamp: position.timestamp,
          });
        },
        (error) => console.error('Watch location error:', error),
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 5000,
          ...options,
        }
      );
      return { remove: () => navigator.geolocation.clearWatch(watchId) };
    }
    return { remove: () => {} };
  } else {
    const Location = require('expo-location');
    let subscription = null;
    
    Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.High,
        distanceInterval: options.distanceInterval || 10,
        timeInterval: options.timeInterval || 5000,
      },
      callback
    ).then((sub) => {
      subscription = sub;
    });
    
    return { 
      remove: () => {
        if (subscription) {
          subscription.remove();
        }
      }
    };
  }
};

// Cross-platform image picker
export const pickImageFromLibrary = async (options = {}) => {
  if (Platform.OS === 'web') {
    const { pickImage } = require('../components/WebCamera');
    return pickImage({ useCamera: false, ...options });
  } else {
    const ImagePicker = require('expo-image-picker');
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (status !== 'granted') {
      throw new Error('Permission to access media library was denied');
    }
    
    return ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: options.allowsEditing ?? true,
      aspect: options.aspect ?? [4, 3],
      quality: options.quality ?? 0.8,
      base64: options.base64 ?? true,
    });
  }
};

export const takePhoto = async (options = {}) => {
  if (Platform.OS === 'web') {
    // On web, we'll use the file input with camera capture
    const { pickImage } = require('../components/WebCamera');
    return pickImage({ useCamera: true, ...options });
  } else {
    const ImagePicker = require('expo-image-picker');
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    
    if (status !== 'granted') {
      throw new Error('Permission to access camera was denied');
    }
    
    return ImagePicker.launchCameraAsync({
      allowsEditing: options.allowsEditing ?? true,
      aspect: options.aspect ?? [4, 3],
      quality: options.quality ?? 0.8,
      base64: options.base64 ?? true,
    });
  }
};

// Request camera permission
export const requestCameraPermission = async () => {
  if (Platform.OS === 'web') {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(track => track.stop());
      return { status: 'granted' };
    } catch (error) {
      return { status: 'denied' };
    }
  } else {
    const ImagePicker = require('expo-image-picker');
    return ImagePicker.requestCameraPermissionsAsync();
  }
};

// Request media library permission
export const requestMediaLibraryPermission = async () => {
  if (Platform.OS === 'web') {
    return { status: 'granted' }; // Web doesn't need explicit permission
  } else {
    const ImagePicker = require('expo-image-picker');
    return ImagePicker.requestMediaLibraryPermissionsAsync();
  }
};
