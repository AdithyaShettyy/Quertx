import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Dimensions,
  FlatList,
  ScrollView,
  Animated,
  Platform,
  Linking,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { colors, gradients, shadows } from '../theme';
import { 
  requestLocationPermission, 
  getCurrentLocation, 
  watchLocation 
} from '../utils/platformUtils';

// Import map components from wrapper that handles platform differences
import MapView, { Marker, Circle, Polyline, Callout } from '../lib/MapComponents';

const { width, height } = Dimensions.get('window');

// Route cache to avoid repeated API calls
const routeCache = new Map();

// Strip HTML tags from text
const stripHtml = (html) => {
  try {
    if (html == null) return 'Continue';
    const str = String(html);
    const cleaned = str.replace(/<[^>]*>/g, '').trim();
    return cleaned || 'Continue';
  } catch (error) {
    console.log('Error in stripHtml:', error, 'input:', html);
    return 'Continue';
  }
};

// Multiple routing services with fallback
// 1. OSRM - Free, unlimited, no API key needed
// 2. Mappls - For India (requires API key, 200 requests/day free)

const MAPPLS_API_KEY = process.env.EXPO_PUBLIC_MAPPLS_API_KEY || '';

// Calculate distance between two coordinates (Haversine formula)
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return (R * c).toFixed(2); // Distance in km
};

// Get distance category with colors and labels
const getDistanceCategory = (distanceKm) => {
  const dist = parseFloat(distanceKm);
  if (dist <= 0.5) {
    return {
      label: 'Very Near',
      shortLabel: '< 500m',
      color: '#10b981', // emerald
      bgColor: '#d1fae5',
      icon: 'walk',
      gradient: ['#10b981', '#059669'],
    };
  } else if (dist <= 1) {
    return {
      label: 'Nearby',
      shortLabel: '< 1km',
      color: '#22c55e', // green
      bgColor: '#dcfce7',
      icon: 'walk',
      gradient: ['#22c55e', '#16a34a'],
    };
  } else if (dist <= 2) {
    return {
      label: 'Close',
      shortLabel: '1-2km',
      color: '#3b82f6', // blue
      bgColor: '#dbeafe',
      icon: 'bicycle',
      gradient: ['#3b82f6', '#2563eb'],
    };
  } else if (dist <= 5) {
    return {
      label: 'Moderate',
      shortLabel: '2-5km',
      color: '#8b5cf6', // purple
      bgColor: '#ede9fe',
      icon: 'car',
      gradient: ['#8b5cf6', '#7c3aed'],
    };
  } else {
    return {
      label: 'Far Away',
      shortLabel: '> 5km',
      color: '#f59e0b', // amber
      bgColor: '#fef3c7',
      icon: 'car',
      gradient: ['#f59e0b', '#d97706'],
    };
  }
};

// Get category icon for POI - Premium icon set
const getCategoryIcon = (category) => {
  const icons = {
    'temple': { name: 'home', color: '#f97316', bg: '#fff7ed', emoji: '🛕' },
    'monument': { name: 'business', color: '#8b5cf6', bg: '#f5f3ff', emoji: '🏛️' },
    'museum': { name: 'library', color: '#6366f1', bg: '#eef2ff', emoji: '🏛️' },
    'park': { name: 'leaf', color: '#22c55e', bg: '#f0fdf4', emoji: '🌳' },
    'beach': { name: 'water', color: '#0ea5e9', bg: '#f0f9ff', emoji: '🏖️' },
    'historical': { name: 'time', color: '#a855f7', bg: '#faf5ff', emoji: '🏰' },
    'nature': { name: 'flower', color: '#10b981', bg: '#ecfdf5', emoji: '🌿' },
    'adventure': { name: 'flash', color: '#ef4444', bg: '#fef2f2', emoji: '🎢' },
    'religious': { name: 'star', color: '#f59e0b', bg: '#fffbeb', emoji: '⛪' },
    'landmark': { name: 'flag', color: '#3b82f6', bg: '#eff6ff', emoji: '🗼' },
    'food': { name: 'restaurant', color: '#ec4899', bg: '#fdf2f8', emoji: '🍽️' },
    'shopping': { name: 'cart', color: '#14b8a6', bg: '#f0fdfa', emoji: '🛍️' },
    'entertainment': { name: 'game-controller', color: '#8b5cf6', bg: '#f5f3ff', emoji: '🎮' },
    'default': { name: 'location', color: '#3b82f6', bg: '#eff6ff', emoji: '📍' },
  };
  const cat = (category || '').toLowerCase();
  return icons[cat] || icons['default'];
};

// Simple route generation (straight line with waypoints) - fallback
const generateRoutePoints = (start, end, numPoints = 50) => {
  const points = [];
  for (let i = 0; i <= numPoints; i++) {
    const fraction = i / numPoints;
    points.push({
      latitude: start.latitude + (end.latitude - start.latitude) * fraction,
      longitude: start.longitude + (end.longitude - start.longitude) * fraction,
    });
  }
  return points;
};

// Decode polyline (used by Mappls and Google Maps)
const decodePolyline = (encoded) => {
  if (!encoded) return [];
  
  const points = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let b;
    let shift = 0;
    let result = 0;
    
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    
    const dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
    lat += dlat;

    shift = 0;
    result = 0;
    
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    
    const dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
    lng += dlng;

    points.push({
      latitude: lat / 1e5,
      longitude: lng / 1e5,
    });
  }

  return points;
};

// Fetch detailed route with turn-by-turn directions from Mappls
const fetchDetailedRoute = async (start, end) => {
  try {
    // Create cache key
    const cacheKey = `detailed-${start.latitude.toFixed(4)},${start.longitude.toFixed(4)}-${end.latitude.toFixed(4)},${end.longitude.toFixed(4)}`;
    
    // Check cache first
    if (routeCache.has(cacheKey)) {
      console.log('✓ Using cached detailed route');
      return routeCache.get(cacheKey);
    }

    // Use Mappls for detailed turn-by-turn directions
    if (MAPPLS_API_KEY) {
      try {
        // Mappls Directions API with steps=true for turn-by-turn
        const mapplsUrl = `https://apis.mappls.com/advancedmaps/v1/${MAPPLS_API_KEY}/route_adv/driving/${start.longitude},${start.latitude};${end.longitude},${end.latitude}?overview=full&steps=true&geometries=polyline`;

        const response = await fetch(mapplsUrl, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
          },
        });
        
        if (response.ok) {
          const data = await response.json();

          if (data.routes && data.routes.length > 0) {
            const route = data.routes[0];
            const polyline = route.geometry;
            
            // Decode polyline to coordinates
            const routePoints = decodePolyline(polyline);
            
            // Extract turn-by-turn steps
            const steps = [];
            if (route.legs && route.legs.length > 0) {
              route.legs[0].steps.forEach((step, index) => {
                const rawInstruction = step.maneuver?.instruction || step.name || 'Continue';
                const processedInstruction = stripHtml(String(rawInstruction || ''));
                console.log(`Step ${index} raw:`, rawInstruction, 'processed:', processedInstruction);
                steps.push({
                  instruction: processedInstruction,
                  distance: (step.distance / 1000).toFixed(2), // km
                  duration: Math.round(step.duration / 60), // minutes
                  type: step.maneuver?.type || 'straight',
                  modifier: step.maneuver?.modifier || '',
                });
              });
            }
            
            const routeData = {
              coordinates: routePoints,
              distance: (route.distance / 1000).toFixed(2),
              duration: Math.round(route.duration / 60),
              steps: steps,
            };
            
            // Cache the result
            routeCache.set(cacheKey, routeData);
            
            console.log(`✅ Got Mappls detailed route: ${routePoints.length} points, ${steps.length} steps, ${routeData.distance} km`);
            return routeData;
          }
        } else if (response.status === 401) {
          console.log('⚠️ Mappls quota exceeded (200/day limit reached)');
        }
      } catch (mapplsError) {
        console.log('⚠️ Mappls detailed route error:', mapplsError.message);
      }
    }

    // Fallback: simple route without turn-by-turn
    return {
      coordinates: generateRoutePoints(start, end),
      distance: calculateDistance(start.latitude, start.longitude, end.latitude, end.longitude),
      duration: 'N/A',
      steps: [{
        instruction: stripHtml('Head straight to destination'),
        distance: calculateDistance(start.latitude, start.longitude, end.latitude, end.longitude),
        duration: 'N/A',
        type: 'straight',
        modifier: '',
      }],
    };
    
  } catch (error) {
    console.warn('❌ Detailed route error:', error.message);
    return {
      coordinates: generateRoutePoints(start, end),
      distance: calculateDistance(start.latitude, start.longitude, end.latitude, end.longitude),
      duration: 'N/A',
      steps: [],
    };
  }
};

// Fetch real route using multiple services with automatic fallback
const fetchRealRoute = async (start, end) => {
  try {
    // Create cache key
    const cacheKey = `${start.latitude.toFixed(4)},${start.longitude.toFixed(4)}-${end.latitude.toFixed(4)},${end.longitude.toFixed(4)}`;
    
    // Check cache first
    if (routeCache.has(cacheKey)) {
      console.log('✓ Using cached route');
      return routeCache.get(cacheKey);
    }

    // Try OSRM first (free, unlimited, no API key)
    try {
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${start.longitude},${start.latitude};${end.longitude},${end.latitude}?overview=full&geometries=geojson`;
      
      const osrmResponse = await fetch(osrmUrl);
      
      if (osrmResponse.ok) {
        const osrmData = await osrmResponse.json();
        
        if (osrmData.routes && osrmData.routes.length > 0) {
          const route = osrmData.routes[0];
          const coordinates = route.geometry.coordinates;
          
          // Convert from [lon, lat] to {latitude, longitude}
          const routePoints = coordinates.map(coord => ({
            latitude: coord[1],
            longitude: coord[0],
          }));
          
          // Cache the result
          routeCache.set(cacheKey, routePoints);
          
          const distance = (route.distance / 1000).toFixed(2);
          const duration = Math.round(route.duration / 60);
          console.log(`✅ Got OSRM route: ${routePoints.length} points, ${distance} km, ~${duration} min`);
          return routePoints;
        }
      }
    } catch (osrmError) {
      console.log('⚠️ OSRM unavailable, trying Mappls...');
    }

    // Fallback to Mappls if available
    if (MAPPLS_API_KEY) {
      try {
        const mapplsUrl = `https://apis.mappls.com/advancedmaps/v1/${MAPPLS_API_KEY}/route_adv/driving/${start.longitude},${start.latitude};${end.longitude},${end.latitude}?overview=full&geometries=polyline`;

        const mapplsResponse = await fetch(mapplsUrl, {
          method: 'GET',
          headers: {
            'Accept': 'application/json',
          },
        });
        
        if (mapplsResponse.ok) {
          const mapplsData = await mapplsResponse.json();

          if (mapplsData.routes && mapplsData.routes.length > 0) {
            const route = mapplsData.routes[0];
            const polyline = route.geometry;
            
            // Decode polyline to coordinates
            const routePoints = decodePolyline(polyline);
            
            // Cache the result
            routeCache.set(cacheKey, routePoints);
            
            const distance = (route.distance / 1000).toFixed(2);
            const duration = Math.round(route.duration / 60);
            console.log(`✅ Got Mappls route: ${routePoints.length} points, ${distance} km, ~${duration} min`);
            return routePoints;
          }
        } else if (mapplsResponse.status === 401) {
          console.log('⚠️ Mappls quota exceeded (200/day limit reached)');
        }
      } catch (mapplsError) {
        console.log('⚠️ Mappls error:', mapplsError.message);
      }
    }

    // Final fallback: straight line
    console.log('📍 Using straight-line route (all APIs unavailable)');
    return generateRoutePoints(start, end);
    
  } catch (error) {
    console.warn('❌ Route error:', error.message);
    return generateRoutePoints(start, end);
  }
};

export default function MapScreen({ navigation }) {
  const [location, setLocation] = useState(null);
  const [pois, setPois] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activePOI, setActivePOI] = useState(null);
  const [routes, setRoutes] = useState([]);
  const [showRoutes, setShowRoutes] = useState(false);
  const [showBottomSheet, setShowBottomSheet] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [showNavigationPreview, setShowNavigationPreview] = useState(false);
  const [detailedRoute, setDetailedRoute] = useState(null);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isNavigating, setIsNavigating] = useState(false);
  const [heading, setHeading] = useState(0); // Device compass heading
  const [remainingDistance, setRemainingDistance] = useState(null);
  const [estimatedTimeArrival, setEstimatedTimeArrival] = useState(null);
  const [lastAnnouncedStep, setLastAnnouncedStep] = useState(-1);
  const mapRef = useRef(null);
  const locationSubscription = useRef(null);
  const headingSubscription = useRef(null);
  
  // Animation values for smooth premium UI
  const bottomSheetAnim = useRef(new Animated.Value(0)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;
  const markerPulse = useRef(new Animated.Value(1)).current;
  const routeOpacity = useRef(new Animated.Value(0)).current;
  const navCardSlide = useRef(new Animated.Value(-300)).current;

  useEffect(() => {
    try {
      requestLocationPermissionHandler().catch(err => {
        console.error('❌ Location permission handler failed:', err);
        setLoading(false);
      });
      // Start marker pulse animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(markerPulse, {
            toValue: 1.3,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(markerPulse, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
      
      return () => {
        // Cleanup location tracking on unmount
        if (locationSubscription.current) {
          locationSubscription.current.remove();
        }
      };
    } catch (error) {
      console.error('❌ MapScreen initialization error:', error);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (location) {
      fetchNearbyPOIs();
    }
  }, [location]);

  useEffect(() => {
    // Calculate routes when POIs or location changes
    if (location && pois.length > 0) {
      calculateRoutes();
    }
  }, [pois, location]);

  useEffect(() => {
    // Update routes when user moves during tracking
    if (tracking && location && activePOI) {
      calculateRoutes();
    }
  }, [location, tracking]);

  const requestLocationPermissionHandler = async () => {
    try {
      // Check location services (web handles this differently)
      if (Platform.OS !== 'web') {
        const Location = require('expo-location');
        const locationServicesEnabled = await Location.hasServicesEnabledAsync();
        if (!locationServicesEnabled) {
          Alert.alert(
            'Location Services Disabled',
            'Please enable location services in your device settings to use the map features.',
            [
              {
                text: 'Open Settings',
                onPress: () => {
                  if (Platform.OS === 'ios') {
                    Linking.openURL('app-settings:');
                  } else {
                    Linking.openSettings();
                  }
                }
              },
              {
                text: 'Cancel',
                style: 'cancel'
              }
            ]
          );
          setLoading(false);
          return;
        }
      }

      const permResult = await requestLocationPermission();
      if (permResult.status !== 'granted') {
        const alertMessage = Platform.OS === 'web'
          ? 'Location permission is required for map features. Please allow location access when prompted.'
          : 'Location permission is required to show nearby attractions and provide navigation. Please grant location access in your device settings.';
        
        Alert.alert(
          'Location Permission Required',
          alertMessage,
          [
            ...(Platform.OS !== 'web' ? [{
              text: 'Open Settings',
              onPress: () => {
                if (Platform.OS === 'ios') {
                  Linking.openURL('app-settings:');
                } else {
                  Linking.openSettings();
                }
              }
            }] : []),
            {
              text: 'Cancel',
              style: 'cancel'
            }
          ]
        );
        setLoading(false);
        return;
      }

      const currentLocation = await getCurrentLocation();

      setLocation({
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      });
      setLoading(false);
    } catch (error) {
      console.error('❌ Location error:', error);

      // Fallback to Mangalore city center if location fails
      setLocation({
        latitude: 12.8719,
        longitude: 74.8426,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      });

      let errorMessage = 'Failed to get your location. ';
      if (error.message?.includes('timeout')) {
        errorMessage += 'Location request timed out. Using default location.';
      } else if (error.message?.includes('unavailable')) {
        errorMessage += 'Location services unavailable. Using default location.';
      } else if (error.message?.includes('IOException')) {
        errorMessage += 'File system error. Try restarting the app.';
      } else {
        errorMessage += 'Using default location. Error: ' + error.message;
      }

      Alert.alert(
        'Location Error',
        errorMessage,
        [
          {
            text: 'Try Again',
            onPress: () => requestLocationPermissionHandler()
          },
          {
            text: 'Use Default Location',
            onPress: () => {
              setLoading(false);
            }
          }
        ]
      );
      setLoading(false);
    }
  };

  const fetchNearbyPOIs = async () => {
    if (!location) {
      console.log('No location available for fetching POIs');
      return;
    }
    
    try {
      setRefreshing(true);
      console.log('Fetching POIs for location:', location.latitude, location.longitude);
      
      const response = await api.get('/pois/nearby', {
        params: {
          lat: location.latitude,
          lng: location.longitude,
          radius: 5000, // 5km radius
        },
      });
      
      console.log('Fetched POIs:', response.data?.length || 0);
      setPois(response.data || []);
      
      if (!response.data || response.data.length === 0) {
        Alert.alert(
          'No Places Found',
          'There are no nearby places within 5km. Try moving to a different location.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      console.error('Failed to fetch POIs:', error);
      console.error('Error details:', error.response?.data || error.message);
      
      Alert.alert(
        'Connection Error',
        'Unable to load nearby places. Please check your internet connection and try again.',
        [
          { text: 'Retry', onPress: fetchNearbyPOIs },
          { text: 'Cancel', style: 'cancel' }
        ]
      );
    } finally {
      setRefreshing(false);
    }
  };

  const calculateRoutes = async () => {
    if (!location || !pois.length) return;

    // Clear existing routes and start fresh
    setRoutes([]);
    
    // First, quickly calculate direct distances and show places immediately
    const quickRoutes = pois.map((poi) => {
      const poiCoords = {
        latitude: poi.location.coordinates[1],
        longitude: poi.location.coordinates[0],
      };
      const distance = calculateDistance(
        location.latitude,
        location.longitude,
        poiCoords.latitude,
        poiCoords.longitude
      );

      return {
        poi,
        distance,
        coordinates: [], // Will be filled later
        isActive: activePOI?.id === poi.id,
      };
    });

    // Sort by distance and show immediately
    quickRoutes.sort((a, b) => parseFloat(a.distance) - parseFloat(b.distance));
    setRoutes([...quickRoutes]);

    // Now fetch actual road routes in background (one by one for faster display)
    for (let i = 0; i < quickRoutes.length; i++) {
      const route = quickRoutes[i];
      const poiCoords = {
        latitude: route.poi.location.coordinates[1],
        longitude: route.poi.location.coordinates[0],
      };
      
      // Fetch real route in background
      fetchRealRoute(location, poiCoords).then((routePoints) => {
        setRoutes(prev => {
          const updated = [...prev];
          const idx = updated.findIndex(r => r.poi.id === route.poi.id);
          if (idx !== -1) {
            updated[idx] = { ...updated[idx], coordinates: routePoints };
          }
          return updated;
        });
      }).catch(err => {
        console.log('Route fetch failed for:', route.poi.name);
      });
    }
  };

  const startNavigation = async (poi) => {
    if (!poi || !poi.name) {
      console.error('Invalid POI passed to startNavigation:', poi);
      return;
    }
    console.log(`🚀 Preparing navigation to ${poi.name}`);
    setActivePOI(poi);
    setShowRoutes(true);
    setShowBottomSheet(false);
    
    const poiCoords = {
      latitude: poi.location.coordinates[1],
      longitude: poi.location.coordinates[0],
    };
    
    // Fetch detailed route with turn-by-turn directions
    const routeData = await fetchDetailedRoute(location, poiCoords);
    setDetailedRoute(routeData);
    setShowNavigationPreview(true);
    
    // Fit map to show both user and destination
    if (mapRef.current) {
      mapRef.current.fitToCoordinates(
        [location, poiCoords],
        {
          edgePadding: { top: 100, right: 50, bottom: 400, left: 50 },
          animated: true,
        }
      );
    }
  };

  const beginNavigation = () => {
    console.log(`📍 Starting turn-by-turn navigation`);
    setShowNavigationPreview(false);
    setIsNavigating(true);
    setTracking(true);
    setCurrentStepIndex(0);
    
    // Animate navigation card sliding in
    Animated.spring(navCardSlide, {
      toValue: 1,
      friction: 8,
      tension: 40,
      useNativeDriver: true,
    }).start();
    
    // Start real-time location tracking with compass
    startLocationTracking();
    startCompassTracking();
    
    // Zoom into navigation mode (Google Maps style)
    if (mapRef.current && location) {
      mapRef.current.animateCamera({
        center: {
          latitude: location.latitude,
          longitude: location.longitude,
        },
        pitch: 60, // Tilted view like Google Maps
        heading: heading || 0, // Rotate based on direction
        zoom: 18, // Close zoom for navigation
        altitude: 500,
      }, { duration: 1000 });
    }
  };

  const stopNavigation = () => {
    setActivePOI(null);
    setShowRoutes(false);
    setShowBottomSheet(false);
    setTracking(false);
    setIsNavigating(false);
    setShowNavigationPreview(false);
    setDetailedRoute(null);
    setCurrentStepIndex(0);
    setRemainingDistance(null);
    setEstimatedTimeArrival(null);
    
    // Stop tracking
    if (locationSubscription.current) {
      locationSubscription.current.remove();
      locationSubscription.current = null;
    }
    if (headingSubscription.current) {
      headingSubscription.current.remove();
      headingSubscription.current = null;
    }
    
    // Reset camera to normal view
    if (mapRef.current && location) {
      mapRef.current.animateCamera({
        center: {
          latitude: location.latitude,
          longitude: location.longitude,
        },
        pitch: 0,
        heading: 0,
        zoom: 14,
        altitude: 2000,
      }, { duration: 1000 });
    }
  };

  const openInMaps = (poi) => {
    const destination = `${poi.location.coordinates[1]},${poi.location.coordinates[0]}`;
    const origin = `${location.latitude},${location.longitude}`;
    const label = encodeURIComponent(poi.name);

    Alert.alert(
      'Open in Maps',
      'Choose your preferred navigation app',
      [
        {
          text: 'Google Maps',
          onPress: () => {
            const url = Platform.select({
              ios: `comgooglemaps://?saddr=${origin}&daddr=${destination}&directionsmode=driving`,
              android: `google.navigation:q=${destination}&mode=d`
            });
            const fallbackUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&travelmode=driving`;
            
            Linking.canOpenURL(url).then((supported) => {
              if (supported) {
                Linking.openURL(url);
              } else {
                Linking.openURL(fallbackUrl);
              }
            }).catch(() => Linking.openURL(fallbackUrl));
          },
        },
        {
          text: 'Apple Maps',
          onPress: () => {
            const url = `http://maps.apple.com/?saddr=${origin}&daddr=${destination}&dirflg=d`;
            Linking.openURL(url).catch(() => {
              Alert.alert('Error', 'Unable to open Apple Maps');
            });
          },
        },
        {
          text: 'Waze',
          onPress: () => {
            const url = `waze://?ll=${destination}&navigate=yes`;
            const fallbackUrl = `https://waze.com/ul?ll=${destination}&navigate=yes`;
            
            Linking.canOpenURL(url).then((supported) => {
              if (supported) {
                Linking.openURL(url);
              } else {
                Linking.openURL(fallbackUrl);
              }
            }).catch(() => Linking.openURL(fallbackUrl));
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
  };

  const getTurnIcon = (type, modifier) => {
    try {
      const key = `${type}-${modifier}`.toLowerCase();
      console.log('🔄 getTurnIcon called with:', { type, modifier, key });
      
      // Return icon names compatible with Ionicons/MaterialCommunityIcons
      const iconMap = {
        'turn-left': { name: 'arrow-back', type: 'ion' },
        'turn-right': { name: 'arrow-forward', type: 'ion' },
        'turn-sharp left': { name: 'arrow-back', type: 'ion' },
        'turn-sharp right': { name: 'arrow-forward', type: 'ion' },
        'turn-slight left': { name: 'arrow-undo', type: 'mat' },
        'turn-slight right': { name: 'arrow-redo', type: 'mat' },
        'straight-': { name: 'arrow-up', type: 'ion' },
        'merge-': { name: 'arrow-up', type: 'ion' },
        'depart-': { name: 'navigate', type: 'ion' },
        'arrive-': { name: 'checkmark-circle', type: 'ion' },
        'roundabout-': { name: 'sync', type: 'ion' },
        'continue-': { name: 'arrow-up', type: 'ion' },
      };
      
      for (const [pattern, icon] of Object.entries(iconMap)) {
        if (key.includes(pattern.replace('-', ''))) {
          return icon;
        }
      }
      
      return { name: 'arrow-forward', type: 'ion' };
    } catch (error) {
      console.log('Error in getTurnIcon:', error, 'type:', type, 'modifier:', modifier);
      return { name: 'arrow-forward', type: 'ion' };
    }
  };

  const switchRoute = (poi) => {
    if (!poi || !poi.location || !poi.location.coordinates) {
      console.error('Invalid POI passed to switchRoute:', poi);
      return;
    }
    setActivePOI(poi);
    if (mapRef.current) {
      const poiCoords = {
        latitude: poi.location.coordinates[1],
        longitude: poi.location.coordinates[0],
      };
      mapRef.current.fitToCoordinates(
        [location, poiCoords],
        {
          edgePadding: { top: 100, right: 50, bottom: 300, left: 50 },
          animated: true,
        }
      );
    }
  };

  const startLocationTracking = async () => {
    try {
      const permResult = await requestLocationPermission();
      if (permResult.status !== 'granted') return;

      locationSubscription.current = watchLocation(
        (newLocation) => {
          const newCoords = {
            latitude: newLocation.coords.latitude,
            longitude: newLocation.coords.longitude,
            latitudeDelta: 0.005,
            longitudeDelta: 0.005,
          };
          
          setLocation(newCoords);
          
          // Calculate heading from speed and direction
          if (newLocation.coords.heading !== -1 && newLocation.coords.heading !== undefined) {
            setHeading(newLocation.coords.heading);
          }
          
          // Auto-follow user in navigation mode (Google Maps style)
          if (isNavigating && mapRef.current && Platform.OS !== 'web') {
            mapRef.current.animateCamera({
              center: newCoords,
              pitch: 60,
              heading: newLocation.coords.heading || heading || 0,
              zoom: 18,
              altitude: 500,
            }, { duration: 1000 });
          }
          
          // Auto-advance to next step and calculate remaining distance
          if (isNavigating && detailedRoute && detailedRoute.steps.length > 0 && activePOI) {
            const poiCoords = {
              latitude: activePOI.location.coordinates[1],
              longitude: activePOI.location.coordinates[0],
            };
            
            // Calculate distance to destination
            const distanceToDestination = calculateDistance(
              newCoords.latitude,
              newCoords.longitude,
              poiCoords.latitude,
              poiCoords.longitude
            );
            setRemainingDistance(distanceToDestination);
            
            // Check if we should advance to next step
            // Find the closest upcoming step
            if (currentStepIndex < detailedRoute.steps.length - 1) {
              // Simple logic: advance when within 30 meters (0.03 km) of next maneuver
              const currentStep = detailedRoute.steps[currentStepIndex];
              const distanceToNextManeuver = parseFloat(currentStep.distance || 0);
              
              // Announce upcoming turn (Google Maps style)
              if (distanceToNextManeuver < 0.5 && distanceToNextManeuver > 0.02 && lastAnnouncedStep !== currentStepIndex) {
                // Show alert for upcoming turn
                const nextStep = detailedRoute.steps[currentStepIndex];
                console.log(`🔔 Upcoming: ${nextStep.instruction} in ${distanceToNextManeuver} km`);
                setLastAnnouncedStep(currentStepIndex);
              }
              
              if (distanceToNextManeuver < 0.03) {
                console.log(`✓ Advancing to step ${currentStepIndex + 2}`);
                setCurrentStepIndex(currentStepIndex + 1);
                setLastAnnouncedStep(-1); // Reset for next step
              }
            }
            
            // Check if arrived (within 20 meters)
            if (distanceToDestination < 0.02) {
              console.log('🎉 Arrived at destination!');
              Alert.alert(
                '🎉 Arrived!',
                `You have reached ${activePOI?.name || 'your destination'}`,
                [{ text: 'OK', onPress: stopNavigation }]
              );
            }
          }
        }
      );
    } catch (error) {
      console.error('Location tracking error:', error);
    }
  };

  const startCompassTracking = async () => {
    // Compass is only available on native platforms
    if (Platform.OS === 'web') return;
    
    try {
      const Location = require('expo-location');
      // Try to get device heading/compass
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;

      // Watch heading changes for smooth rotation
      headingSubscription.current = await Location.watchHeadingAsync((headingData) => {
        if (headingData.trueHeading !== -1) {
          setHeading(headingData.trueHeading);
          
          // Update camera rotation smoothly
          if (isNavigating && mapRef.current && location) {
            mapRef.current.animateCamera({
              heading: headingData.trueHeading,
            }, { duration: 500 });
          }
        }
      });
    } catch (error) {
      console.log('Compass not available:', error.message);
      // Not all devices have compass, use GPS heading instead
    }
  };

  const handleMarkerPress = (poi) => {
    navigation.navigate('POIDetail', { poi });
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563eb" />
        <Text style={styles.loadingText}>Getting your location...</Text>
      </View>
    );
  }

  if (!location) {
    return (
      <View style={styles.errorContainer}>
        <LinearGradient
          colors={[colors.background.primary, colors.background.secondary]}
          style={styles.errorGradient}
        >
          <View style={styles.errorContent}>
            {/* Animated Icon Container */}
            <View style={styles.errorIconContainer}>
              <LinearGradient
                colors={[colors.primary.neon, colors.primary.start]}
                style={styles.errorIconGradient}
              >
                <Ionicons name="location" size={48} color="#fff" />
              </LinearGradient>
            </View>
            
            <Text style={styles.errorTitle}>Location Access Needed</Text>
            <Text style={styles.errorDescription}>
              We need your location to show nearby attractions and provide navigation.
              Please enable location services and grant permission.
            </Text>

            <View style={styles.errorActions}>
              <TouchableOpacity
                style={styles.primaryButton}
                onPress={requestLocationPermissionHandler}
                activeOpacity={0.9}
              >
                <LinearGradient
                  colors={[colors.primary.neon, colors.primary.start]}
                  style={styles.primaryButtonGradient}
                >
                  <Ionicons name="navigate" size={20} color="#fff" style={{ marginRight: 8 }} />
                  <Text style={styles.primaryButtonText}>Enable Location</Text>
                </LinearGradient>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                activeOpacity={0.8}
                onPress={() => {
                  if (Platform.OS === 'ios') {
                    Linking.openURL('app-settings:');
                  } else if (Platform.OS === 'web') {
                    alert('Please enable location in your browser settings');
                  } else {
                    Linking.openSettings();
                  }
                }}
              >
                <Ionicons name="settings-outline" size={18} color={colors.text.secondary} style={{ marginRight: 8 }} />
                <Text style={styles.secondaryButtonText}>Open Settings</Text>
              </TouchableOpacity>
            </View>
          </View>
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={location}
        showsUserLocation
        showsMyLocationButton={false}
        loadingEnabled
        followsUserLocation={isNavigating}
        showsCompass={false}
        showsTraffic={isNavigating}
        rotateEnabled={true}
        pitchEnabled={true}
        scrollEnabled={true}
        zoomEnabled={true}
        toolbarEnabled={false}
        mapType="standard"
      >
        {/* User location radius */}
        <Circle
          center={{
            latitude: location.latitude,
            longitude: location.longitude,
          }}
          radius={100}
          fillColor="rgba(37, 99, 235, 0.1)"
          strokeColor="rgba(37, 99, 235, 0.5)"
          strokeWidth={1}
        />

        {/* Route Polylines with Premium Styling */}
        {showRoutes && routes.map((route, index) => (
          <React.Fragment key={`route-fragment-${route.poi.id}`}>
            {/* Shadow/Outline layer for depth */}
            <Polyline
              key={`route-shadow-${route.poi.id}`}
              coordinates={route.coordinates}
              strokeColor={route.isActive ? 'rgba(37, 99, 235, 0.3)' : 'rgba(148, 163, 184, 0.2)'}
              strokeWidth={route.isActive ? (isNavigating ? 12 : 9) : 4}
              zIndex={route.isActive ? 99 : 49}
              lineJoin="round"
              lineCap="round"
            />
            {/* Main route line */}
            <Polyline
              key={`route-main-${route.poi.id}`}
              coordinates={route.coordinates}
              strokeColor={route.isActive ? '#3b82f6' : '#cbd5e1'}
              strokeWidth={route.isActive ? (isNavigating ? 8 : 6) : 3}
              lineDashPattern={route.isActive ? null : [15, 10]}
              zIndex={route.isActive ? 100 : 50}
              lineJoin="round"
              lineCap="round"
            />
          </React.Fragment>
        ))}

        {/* User heading indicator during navigation */}
        {isNavigating && location && (
          <Marker
            coordinate={location}
            anchor={{ x: 0.5, y: 0.5 }}
            flat={true}
            rotation={heading}
          >
            <View style={styles.userMarker}>
              <View style={styles.userMarkerInner} />
              <View style={styles.userMarkerArrow} />
            </View>
          </Marker>
        )}

        {/* POI Markers - Minimal Design */}
        {pois.map((poi) => {
          const distance = calculateDistance(
            location.latitude,
            location.longitude,
            poi.location.coordinates[1],
            poi.location.coordinates[0]
          );
          const isActive = activePOI?.id === poi.id;
          const categoryIcon = getCategoryIcon(poi.category);
          const distanceInfo = getDistanceCategory(distance);

          return (
            <Marker
              key={poi.id}
              coordinate={{
                latitude: poi.location.coordinates[1],
                longitude: poi.location.coordinates[0],
              }}
              onPress={() => handleMarkerPress(poi)}
              anchor={{ x: 0.5, y: 0.5 }}
            >
              {/* Minimal Dot Marker */}
              <View style={styles.minimalMarkerContainer}>
                {isActive && <View style={styles.minimalMarkerGlow} />}
                <View style={[
                  styles.minimalMarkerDot,
                  isActive && styles.minimalMarkerDotActive,
                  { backgroundColor: isActive ? '#10b981' : categoryIcon.color }
                ]}>
                  <Ionicons 
                    name={categoryIcon.name} 
                    size={isActive ? 14 : 12} 
                    color="#fff" 
                  />
                </View>
              </View>

              <Callout onPress={() => startNavigation(poi)} style={styles.modernCallout}>
                <View style={styles.calloutContainerModern}>
                  <View style={styles.calloutHeader}>
                    <View style={[styles.calloutIconBg, { backgroundColor: distanceInfo.bgColor }]}>
                      <Ionicons name={categoryIcon.name} size={20} color={categoryIcon.color} />
                    </View>
                    <View style={styles.calloutTitleSection}>
                      <Text style={styles.calloutTitleModern} numberOfLines={1}>{poi.name}</Text>
                      <View style={styles.calloutCategoryRow}>
                        <Text style={styles.calloutCategoryModern}>{poi.category}</Text>
                        {poi.isHidden && (
                          <View style={styles.hiddenBadge}>
                            <Text style={styles.hiddenBadgeText}>Hidden Gem</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                  
                  <View style={styles.calloutStatsRow}>
                    <View style={[styles.calloutStat, { backgroundColor: distanceInfo.bgColor }]}>
                      <MaterialCommunityIcons name={distanceInfo.icon} size={14} color={distanceInfo.color} />
                      <Text style={[styles.calloutStatText, { color: distanceInfo.color }]}>
                        {distance} km
                      </Text>
                    </View>
                    <View style={[styles.calloutStat, { backgroundColor: '#f0fdf4' }]}>
                      <Text style={styles.calloutStatLabel}>{distanceInfo.label}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.calloutActionRow}>
                    <LinearGradient
                      colors={isActive ? ['#10b981', '#059669'] : ['#3b82f6', '#2563eb']}
                      style={styles.calloutActionButton}
                    >
                      <Ionicons name={isActive ? 'checkmark-circle' : 'navigate'} size={16} color="#fff" />
                      <Text style={styles.calloutActionText}>
                        {isActive ? 'Navigating' : 'Start Navigation'}
                      </Text>
                    </LinearGradient>
                  </View>
                </View>
              </Callout>
            </Marker>
          );
        })}
      </MapView>

      {/* Premium Floating Header - Glassmorphic Design */}
      {!isNavigating && (
        <View style={styles.premiumHeader}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => {
              const newShowRoutes = !showRoutes;
              setShowRoutes(newShowRoutes);
              setShowBottomSheet(newShowRoutes);
              
              Animated.spring(bottomSheetAnim, {
                toValue: newShowRoutes ? 1 : 0,
                friction: 8,
                tension: 40,
                useNativeDriver: true,
              }).start();
            }}
            style={styles.headerCard}
          >
            <LinearGradient
              colors={[colors.background.secondary, colors.background.tertiary]}
              style={styles.headerCardGradient}
            >
              {/* Icon Section */}
              <View style={styles.headerIconWrapper}>
                <LinearGradient
                  colors={showRoutes ? [colors.status.success, '#059669'] : [colors.primary.neon, colors.primary.start]}
                  style={styles.headerIconGradient}
                >
                  <Ionicons name={showRoutes ? 'eye' : 'compass'} size={24} color="#fff" />
                </LinearGradient>
              </View>
              
              {/* Text Section */}
              <View style={styles.headerTextSection}>
                <Text style={styles.headerTitle}>
                  {showRoutes ? 'Exploring Nearby' : 'Discover Places'}
                </Text>
                <View style={styles.headerStatsRow}>
                  <View style={styles.headerStatPill}>
                    <View style={[styles.headerStatDot, { backgroundColor: colors.status.success }]} />
                    <Text style={styles.headerStatText}>
                      {pois.length} {pois.length === 1 ? 'place' : 'places'} nearby
                    </Text>
                  </View>
                </View>
              </View>
              
              {/* Action Badge */}
              <View style={styles.headerActionBadge}>
                <LinearGradient
                  colors={showRoutes ? [colors.status.success, '#059669'] : [colors.primary.neon, colors.primary.start]}
                  style={styles.headerActionGradient}
                >
                  <Ionicons 
                    name={showRoutes ? 'chevron-up' : 'chevron-down'} 
                    size={20} 
                    color="#fff" 
                  />
                </LinearGradient>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}

      {/* Floating Control Buttons - Premium Design */}
      <View style={styles.floatingControlsRight}>
        {/* Recenter FAB */}
        {isNavigating && (
          <TouchableOpacity
            activeOpacity={0.9}
            style={styles.floatingButtonPremium}
            onPress={() => {
              if (mapRef.current && location) {
                mapRef.current.animateCamera({
                  center: location,
                  pitch: 60,
                  heading: heading || 0,
                  zoom: 18,
                  altitude: 500,
                }, { duration: 500 });
              }
            }}
          >
            <LinearGradient
              colors={[colors.primary.neon, colors.primary.start]}
              style={styles.floatingButtonGradientPremium}
            >
              <Ionicons name="navigate" size={20} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* Refresh POIs Button */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={fetchNearbyPOIs}
          disabled={refreshing}
          style={styles.floatingButtonPremium}
        >
          <View style={[styles.floatingButtonInnerPremium, refreshing && styles.floatingButtonDisabledPremium]}>
            <Ionicons 
              name={refreshing ? "hourglass" : "sync"} 
              size={20} 
              color={refreshing ? colors.text.muted : colors.primary.neon} 
            />
          </View>
        </TouchableOpacity>

        {/* My Location Button */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            if (mapRef.current && location) {
              mapRef.current.animateCamera({
                center: location,
                zoom: 15,
                pitch: 0,
                heading: 0,
              }, { duration: 1000 });
            }
          }}
          style={styles.floatingButtonPremium}
        >
          <LinearGradient
            colors={[colors.status.success, '#059669']}
            style={styles.floatingButtonGradientPremium}
          >
            <Ionicons name="locate" size={20} color="#fff" />
          </LinearGradient>
        </TouchableOpacity>
      </View>

      {/* Premium Navigation Card - Clean & Spacious */}
      {isNavigating && activePOI && activePOI.name && detailedRoute && detailedRoute.steps && detailedRoute.steps.length > 0 && (
        <Animated.View 
          style={[
            styles.premiumNavCard,
            {
              transform: [{
                translateY: navCardSlide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-300, 0],
                }),
              }],
            },
          ]}
        >
          <LinearGradient
            colors={['#1e293b', '#0f172a']}
            style={styles.navCardGradient}
          >
            {/* Header Row - Turn Icon & Close */}
            <View style={styles.navHeader}>
              <View style={styles.turnIconContainerClean}>
                <LinearGradient
                  colors={['#3b82f6', '#1d4ed8']}
                  style={styles.turnIconGradientClean}
                >
                  {(() => {
                    const icon = getTurnIcon(
                      detailedRoute.steps[currentStepIndex]?.type,
                      detailedRoute.steps[currentStepIndex]?.modifier
                    );
                    return icon.type === 'mat' ? (
                      <MaterialCommunityIcons name={icon.name} size={24} color="#fff" />
                    ) : (
                      <Ionicons name={icon.name} size={24} color="#fff" />
                    );
                  })()}
                </LinearGradient>
              </View>

              {/* Close Button */}
              <TouchableOpacity
                style={styles.navCloseButtonClean}
                onPress={stopNavigation}
                activeOpacity={0.7}
              >
                <LinearGradient
                  colors={['#ef4444', '#dc2626']}
                  style={styles.navCloseGradientClean}
                >
                  <Ionicons name="close" size={18} color="#fff" />
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {/* Instruction Text - Standalone */}
            <View style={styles.navInstructionBox}>
              <Text style={styles.navInstructionTextClean} numberOfLines={2}>
                {stripHtml(detailedRoute.steps[currentStepIndex]?.instruction) || 'Continue straight'}
              </Text>
            </View>

            {/* Distance Badge */}
            <View style={styles.navDistanceBadgeRow}>
              <View style={styles.navDistancePill}>
                <Ionicons name="arrow-down" size={14} color="#fff" />
                <Text style={styles.navDistancePillText}>
                  {String(detailedRoute.steps[currentStepIndex]?.distance || '0')} km
                </Text>
              </View>
            </View>

            {/* Stats Row - Spacious */}
            <View style={styles.navStatsBarClean}>
              <View style={styles.navStatItemClean}>
                <Ionicons name="navigate" size={16} color="#3b82f6" />
                <View>
                  <Text style={styles.navStatValueClean}>{String(remainingDistance || detailedRoute.distance)}</Text>
                  <Text style={styles.navStatLabelClean}>km left</Text>
                </View>
              </View>
              
              <View style={styles.navStatSeparatorClean} />
              
              <View style={styles.navStatItemClean}>
                <Ionicons name="time" size={16} color="#10b981" />
                <View>
                  <Text style={styles.navStatValueClean}>{String(detailedRoute.duration)}</Text>
                  <Text style={styles.navStatLabelClean}>min</Text>
                </View>
              </View>

              {currentStepIndex < detailedRoute.steps.length - 1 && (
                <>
                  <View style={styles.navStatSeparatorClean} />
                  <View style={styles.navNextTurnClean}>
                    <View style={styles.navNextIconSmallClean}>
                      {(() => {
                        const icon = getTurnIcon(
                          detailedRoute.steps[currentStepIndex + 1]?.type,
                          detailedRoute.steps[currentStepIndex + 1]?.modifier
                        );
                        return icon.type === 'mat' ? (
                          <MaterialCommunityIcons name={icon.name} size={14} color="#a78bfa" />
                        ) : (
                          <Ionicons name={icon.name} size={14} color="#a78bfa" />
                        );
                      })()}
                    </View>
                    <View>
                      <Text style={styles.navStatLabelClean}>Then</Text>
                      <Text style={styles.navNextDistanceClean}>
                        {String(detailedRoute.steps[currentStepIndex + 1]?.distance || '0')} km
                      </Text>
                    </View>
                  </View>
                </>
              )}
            </View>
          </LinearGradient>
        </Animated.View>
      )}

      {/* Premium Navigation Preview Card */}
      {showNavigationPreview && activePOI && activePOI.name && detailedRoute && (
        <Animated.View style={[styles.navPreviewCard, {
          opacity: bottomSheetAnim,
        }]}>
          <LinearGradient
            colors={[colors.background.secondary, colors.background.primary]}
            style={styles.navPreviewGradient}
          >
            {/* Handle */}
            <View style={styles.navPreviewHandle}>
              <View style={styles.navPreviewHandleBar} />
            </View>
            
            {/* Header */}
            <View style={styles.navPreviewHeader}>
              <View style={styles.navPreviewHeaderLeft}>
                <View style={styles.navPreviewIconWrapper}>
                  <LinearGradient
                    colors={[colors.primary.neon, colors.primary.start]}
                    style={styles.navPreviewIconGradient}
                  >
                    <Ionicons name="location" size={20} color="#fff" />
                  </LinearGradient>
                </View>
                <View style={styles.navPreviewHeaderText}>
                  <Text style={styles.navPreviewTitle} numberOfLines={1}>
                    {String(activePOI?.name || 'Destination')}
                  </Text>
                  <Text style={styles.navPreviewSubtitle}>
                    {String(activePOI?.category || 'Place')}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                  setShowNavigationPreview(false);
                  setActivePOI(null);
                  setShowRoutes(false);
                  setDetailedRoute(null);
                }}
                style={styles.navPreviewCloseBtn}
              >
                <View style={styles.navPreviewCloseBtnInner}>
                  <Ionicons name="close" size={20} color={colors.text.muted} />
                </View>
              </TouchableOpacity>
            </View>

            {/* Stats Row */}
            <View style={styles.navPreviewStats}>
              <View style={styles.navPreviewStatCard}>
                <View style={[styles.navPreviewStatIcon, { backgroundColor: 'rgba(129, 140, 248, 0.12)' }]}>
                  <Ionicons name="navigate" size={20} color={colors.primary.neon} />
                </View>
                <Text style={styles.navPreviewStatValue}>{String(detailedRoute.distance)} km</Text>
                <Text style={styles.navPreviewStatLabel}>Distance</Text>
              </View>

              <View style={styles.navPreviewStatDivider} />

              <View style={styles.navPreviewStatCard}>
                <View style={[styles.navPreviewStatIcon, { backgroundColor: 'rgba(139, 92, 246, 0.12)' }]}>
                  <Ionicons name="time" size={20} color="#8b5cf6" />
                </View>
                <Text style={styles.navPreviewStatValue}>{String(detailedRoute.duration)} min</Text>
                <Text style={styles.navPreviewStatLabel}>Duration</Text>
              </View>
            </View>

            {/* Start Button */}
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={beginNavigation}
              style={styles.navPreviewStartBtn}
            >
              <LinearGradient
                colors={[colors.primary.neon, colors.primary.start]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.navPreviewStartGradient}
              >
                <Ionicons name="navigate" size={22} color="#fff" />
                <Text style={styles.navPreviewStartText}>Start Navigation</Text>
              </LinearGradient>
            </TouchableOpacity>
          </LinearGradient>
        </Animated.View>
      )}

      {/* Premium Bottom Sheet - Places List */}
      {showBottomSheet && (
        <Animated.View 
          style={[
            styles.premiumBottomSheet,
            {
              transform: [{
                translateY: bottomSheetAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [height * 0.55, 0],
                }),
              }],
            },
          ]}
        >
          <LinearGradient
            colors={[colors.background.secondary, colors.background.primary]}
            style={styles.bottomSheetGradient}
          >
            {/* Handle Bar */}
            <View style={styles.sheetHandle}>
              <View style={styles.sheetHandleBar} />
            </View>
            
            {/* Header Section */}
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderLeft}>
                <View style={styles.sheetIconContainer}>
                  <LinearGradient
                    colors={[colors.primary.neon, colors.primary.start]}
                    style={styles.sheetIconGradient}
                  >
                    <Ionicons name="compass" size={22} color="#fff" />
                  </LinearGradient>
                </View>
                <View style={styles.sheetHeaderText}>
                  <Text style={styles.sheetTitle}>Nearby Places</Text>
                  <Text style={styles.sheetSubtitle}>Tap to navigate</Text>
                </View>
              </View>
              <View style={styles.sheetCountBadge}>
                <Text style={styles.sheetCountText}>{routes.length}</Text>
              </View>
            </View>
            
            {/* Content Area */}
            {refreshing ? (
              <View style={styles.sheetEmptyContainer}>
                <ActivityIndicator size="large" color={colors.primary.neon} />
                <Text style={styles.sheetEmptyText}>Finding nearby places...</Text>
              </View>
            ) : routes.length === 0 ? (
              <View style={styles.sheetEmptyContainer}>
                <View style={styles.emptyIconWrapper}>
                  <Ionicons name="location-outline" size={48} color={colors.text.muted} />
                </View>
                <Text style={styles.sheetEmptyTitle}>No Places Found</Text>
                <Text style={styles.sheetEmptyText}>
                  No attractions within 5km radius
                </Text>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={fetchNearbyPOIs}
                  style={styles.refreshButton}
                >
                  <LinearGradient
                    colors={[colors.primary.neon, colors.primary.start]}
                    style={styles.refreshButtonGradient}
                  >
                    <Ionicons name="refresh" size={18} color="#fff" />
                    <Text style={styles.refreshButtonText}>Refresh</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <ScrollView
                style={styles.placesScrollView}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.placesScrollContent}
              >
                {routes.map((route, index) => {
                  const distanceInfo = getDistanceCategory(route.distance);
                  const categoryIcon = getCategoryIcon(route.poi.category);
                  
                  return (
                    <TouchableOpacity
                      key={route.poi.id}
                      activeOpacity={0.85}
                      onPress={() => switchRoute(route.poi)}
                      style={styles.placeCard}
                    >
                      <LinearGradient
                        colors={route.isActive 
                          ? ['rgba(16, 185, 129, 0.15)', 'rgba(16, 185, 129, 0.08)']
                          : [colors.background.tertiary, colors.background.elevated]
                        }
                        style={[
                          styles.placeCardGradient,
                          route.isActive && styles.placeCardActive
                        ]}
                      >
                        {/* Left Section - Icon */}
                        <View style={[styles.placeIconWrapper, { backgroundColor: categoryIcon.bg }]}>
                          <Ionicons name={categoryIcon.name} size={24} color={categoryIcon.color} />
                        </View>
                        
                        {/* Middle Section - Info */}
                        <View style={styles.placeInfoSection}>
                          <Text style={styles.placeName} numberOfLines={1}>
                            {route.poi.name}
                          </Text>
                          <View style={styles.placeMetaRow}>
                            <View style={[styles.distancePill, { backgroundColor: distanceInfo.bgColor }]}>
                              <MaterialCommunityIcons 
                                name={distanceInfo.icon} 
                                size={12} 
                                color={distanceInfo.color} 
                              />
                              <Text style={[styles.distancePillText, { color: distanceInfo.color }]}>
                                {route.distance} km
                              </Text>
                            </View>
                            <Text style={[styles.distanceLabel, { color: distanceInfo.color }]}>
                              {distanceInfo.label}
                            </Text>
                          </View>
                        </View>
                        
                        {/* Right Section - Action */}
                        <View style={styles.placeActionSection}>
                          {route.isActive ? (
                            <View style={styles.activeBadge}>
                              <Ionicons name="checkmark-circle" size={18} color={colors.status.success} />
                            </View>
                          ) : (
                            <TouchableOpacity
                              activeOpacity={0.8}
                              onPress={() => startNavigation(route.poi)}
                              style={styles.goButtonWrapper}
                            >
                              <LinearGradient
                                colors={distanceInfo.gradient}
                                style={styles.goButtonGradientNew}
                              >
                                <Ionicons name="arrow-forward" size={16} color="#fff" />
                                <Text style={styles.goButtonTextPremium}>Go</Text>
                              </LinearGradient>
                            </TouchableOpacity>
                          )}
                        </View>
                      </LinearGradient>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </LinearGradient>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  map: {
    width,
    height,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background.primary,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: colors.text.secondary,
  },
  
  // Premium Header Styles
  premiumHeader: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 20,
    left: 16,
    right: 16,
    zIndex: 100,
  },
  headerCard: {
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 12,
  },
  headerCardGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  headerIconWrapper: {
    marginRight: 14,
  },
  headerIconGradient: {
    width: 50,
    height: 50,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primary.neon,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  headerTextSection: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 4,
  },
  headerStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.elevated,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  headerStatDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  headerStatText: {
    fontSize: 12,
    color: colors.text.muted,
    fontWeight: '500',
  },
  headerActionBadge: {
    marginLeft: 12,
  },
  headerActionGradient: {
    width: 40,
    height: 40,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Floating Controls - Right Side
  floatingControlsRight: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 140 : 120,
    right: 16,
    gap: 10,
    zIndex: 50,
  },
  floatingButtonPremium: {
    width: 48,
    height: 48,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
    overflow: 'hidden',
  },
  floatingButtonGradientPremium: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
  },
  floatingButtonInnerPremium: {
    flex: 1,
    backgroundColor: colors.background.tertiary,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  floatingButtonDisabledPremium: {
    backgroundColor: colors.background.elevated,
  },

  // Premium Bottom Sheet
  premiumBottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: height * 0.55,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
    zIndex: 200,
  },
  bottomSheetGradient: {
    flex: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: Platform.OS === 'ios' ? 90 : 78,
  },
  sheetHandle: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  sheetHandleBar: {
    width: 40,
    height: 4,
    backgroundColor: colors.border.subtle,
    borderRadius: 2,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  sheetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sheetIconContainer: {
    marginRight: 14,
  },
  sheetIconGradient: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetHeaderText: {
    flex: 1,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 2,
  },
  sheetSubtitle: {
    fontSize: 13,
    color: colors.text.muted,
  },
  sheetCountBadge: {
    backgroundColor: colors.primary.neon,
    width: 36,
    height: 36,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetCountText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  sheetEmptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIconWrapper: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.background.tertiary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  sheetEmptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: 8,
  },
  sheetEmptyText: {
    fontSize: 14,
    color: colors.text.muted,
    textAlign: 'center',
    marginBottom: 20,
  },
  refreshButton: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  refreshButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    gap: 8,
  },
  refreshButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  placesScrollView: {
    flex: 1,
  },
  placesScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
  },
  placeCard: {
    marginBottom: 12,
    borderRadius: 18,
    overflow: 'hidden',
  },
  placeCardGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  placeCardActive: {
    borderColor: colors.status.success,
    borderWidth: 2,
  },
  placeIconWrapper: {
    width: 50,
    height: 50,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  placeEmoji: {
    fontSize: 24,
  },
  placeInfoSection: {
    flex: 1,
  },
  placeName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: 6,
  },
  placeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  distancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  distancePillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  distanceLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  placeActionSection: {
    marginLeft: 10,
  },
  activeBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  goButtonWrapper: {
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: colors.primary.neon,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  goButtonGradientNew: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    gap: 6,
  },
  goButtonTextPremium: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },

  // Navigation Preview Card
  navPreviewCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
    zIndex: 200,
  },
  navPreviewGradient: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: Platform.OS === 'ios' ? 90 : 78,
  },
  navPreviewHandle: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 8,
  },
  navPreviewHandleBar: {
    width: 40,
    height: 4,
    backgroundColor: colors.border.subtle,
    borderRadius: 2,
  },
  navPreviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  navPreviewHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  navPreviewIconWrapper: {
    marginRight: 14,
  },
  navPreviewIconGradient: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navPreviewHeaderText: {
    flex: 1,
  },
  navPreviewTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 2,
  },
  navPreviewSubtitle: {
    fontSize: 13,
    color: colors.text.muted,
    textTransform: 'capitalize',
  },
  navPreviewCloseBtn: {
    padding: 4,
  },
  navPreviewCloseBtnInner: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.background.tertiary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navPreviewStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 20,
  },
  navPreviewStatCard: {
    alignItems: 'center',
    flex: 1,
  },
  navPreviewStatIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  navPreviewStatValue: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 2,
  },
  navPreviewStatLabel: {
    fontSize: 12,
    color: colors.text.muted,
  },
  navPreviewStatDivider: {
    width: 1,
    height: 60,
    backgroundColor: colors.border.subtle,
  },
  navPreviewStartBtn: {
    marginHorizontal: 20,
    marginTop: 8,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: colors.primary.neon,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  navPreviewStartGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  navPreviewStartText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },

  // Error Styles - Dark Theme
  errorContainer: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  errorGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorContent: {
    alignItems: 'center',
    maxWidth: 340,
  },
  errorIconContainer: {
    marginBottom: 24,
    shadowColor: colors.primary.neon,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 12,
  },
  errorIconGradient: {
    width: 100,
    height: 100,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text.primary,
    marginBottom: 12,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  errorDescription: {
    fontSize: 16,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: 36,
    paddingHorizontal: 10,
  },
  errorActions: {
    width: '100%',
    gap: 14,
  },
  primaryButton: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: colors.primary.neon,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  primaryButtonGradient: {
    flexDirection: 'row',
    paddingVertical: 18,
    paddingHorizontal: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  secondaryButton: {
    flexDirection: 'row',
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border.subtle,
    borderRadius: 16,
    backgroundColor: colors.background.tertiary,
  },
  secondaryButtonText: {
    color: colors.text.secondary,
    fontSize: 16,
    fontWeight: '600',
  },
  // Modern Search Bar / Places Header
  searchBarContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 20,
    left: 16,
    right: 75,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
    zIndex: 10,
  },
  searchBarGradient: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  searchBarBlur: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(26, 26, 36, 0.94)',
  },
  searchBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12,
  },
  searchIconGradient: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primary.neon,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  searchIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.background.elevated,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  searchIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.primary.neon,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchIconText: {
    fontSize: 18,
  },
  searchTextContainer: {
    flex: 1,
  },
  searchPlaceholder: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 4,
  },
  searchStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  searchStatDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.status.success,
  },
  searchSubtext: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.muted,
  },
  placesCountBadgeNew: {
    width: 44,
    height: 44,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: colors.primary.neon,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  placesCountGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placesCountBadge: {
    minWidth: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary.neon,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    shadowColor: colors.primary.neon,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  placesCountText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#fff',
  },
  searchActionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.background.elevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchActionText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary.neon,
  },
  // Floating Control Buttons (Bottom Right - Compact Stack)
  floatingControlsStackBottom: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 90 : 70,
    right: 14,
    flexDirection: 'column',
    gap: 8,
    zIndex: 10,
  },
  floatingButtonCompact: {
    width: 40,
    height: 40,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
    overflow: 'hidden',
  },
  floatingButtonInnerCompact: {
    flex: 1,
    backgroundColor: colors.background.tertiary,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  floatingButtonDisabledCompact: {
    backgroundColor: colors.background.elevated,
  },
  floatingButtonGradientCompact: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  // Premium Navigation Card - Clean & Spacious
  premiumNavCard: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 10,
    left: 12,
    right: 12,
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 15,
    zIndex: 100,
  },
  navCardGradient: {
    borderRadius: 18,
    padding: 14,
  },
  navHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  turnIconContainerClean: {
    alignItems: 'center',
  },
  turnIconGradientClean: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primary.neon,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 5,
  },
  navCloseButtonClean: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
  },
  navCloseGradientClean: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 18,
  },
  navInstructionBox: {
    marginBottom: 10,
  },
  navInstructionTextClean: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    lineHeight: 22,
  },
  navDistanceBadgeRow: {
    marginBottom: 12,
  },
  navDistancePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    gap: 6,
    alignSelf: 'flex-start',
  },
  navDistancePillText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#fff',
  },
  navStatsBarClean: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  navStatItemClean: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navStatValueClean: {
    fontSize: 15,
    fontWeight: '800',
    color: '#fff',
  },
  navStatLabelClean: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94a3b8',
  },
  navStatSeparatorClean: {
    width: 1,
    height: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    marginHorizontal: 10,
  },
  navNextTurnClean: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navNextIconSmallClean: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(167, 139, 250, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navNextDistanceClean: {
    fontSize: 11,
    fontWeight: '700',
    color: '#a78bfa',
  },
  // Legacy styles kept for compatibility
  floatingControlsBottom: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 120 : 100,
    right: 16,
    flexDirection: 'column',
    gap: 10,
    zIndex: 10,
  },
  floatingButtonSmall: {
    width: 42,
    height: 42,
    borderRadius: 21,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
    overflow: 'hidden',
  },
  floatingButtonInner: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 21,
    justifyContent: 'center',
    alignItems: 'center',
  },
  floatingButtonDisabled: {
    backgroundColor: '#f1f5f9',
  },
  floatingButtonGradient: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 21,
  },
  navMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  turnIconContainer: {
    alignItems: 'center',
  },
  turnIconGradient: {
    width: 56,
    height: 56,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  turnDistanceBadge: {
    backgroundColor: '#fff',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  turnDistanceText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1e293b',
  },
  navInstructionContainer: {
    flex: 1,
  },
  navInstructionText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    lineHeight: 24,
  },
  navCloseButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
  },
  navCloseGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  navStatsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  navStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  navStatValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#fff',
  },
  navStatLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
  },
  navStatSeparator: {
    width: 1,
    height: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    marginHorizontal: 14,
  },
  navNextTurn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  navNextLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#a78bfa',
    letterSpacing: 0.5,
  },
  navNextIconSmall: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(167, 139, 250, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  navNextDistance: {
    fontSize: 12,
    fontWeight: '700',
    color: '#a78bfa',
  },
  // Recenter FAB
  recenterFab: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 180 : 160,
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
    overflow: 'hidden',
  },
  recenterFabGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 24,
  },
  // Legacy styles (kept for compatibility)
  controlButtonsContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 20,
    right: 16,
    gap: 12,
    zIndex: 10,
  },
  premiumControlButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
    overflow: 'hidden',
  },
  premiumControlButtonInner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 14,
  },
  modernControlButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  modernControlButtonInner: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  controlButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 6,
  },
  controlButtonBlur: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
  },
  controlButtonInner: {
    width: 48,
    height: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButtonIcon: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1e293b',
  },
  controlButtonIconActive: {
    color: '#8b5cf6',
  },
  // Stats Container with Blur
  statsContainer: {
    position: 'absolute',
    bottom: 30,
    alignSelf: 'center',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  statsBlur: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  statsGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
  },
  statsIcon: {
    fontSize: 18,
  },
  statsText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1e293b',
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 30,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text.primary,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 15,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  emptyStateButton: {
    marginTop: 8,
  },
  emptyStateButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 14,
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  emptyStateButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  // Bottom Sheet Premium Styles
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: height * 0.5,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 15,
  },
  bottomSheetBlur: {
    height: '100%',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingBottom: 20,
    backgroundColor: 'rgba(18, 18, 26, 0.97)',
  },
  bottomSheetHandle: {
    width: 45,
    height: 5,
    backgroundColor: colors.border.subtle,
    borderRadius: 3,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  bottomSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  bottomSheetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  bottomSheetIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.background.tertiary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomSheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 2,
  },
  bottomSheetSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.text.secondary,
  },
  routesCount: {
    backgroundColor: colors.primary.neon,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.primary.neon,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
  },
  routesCountText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  routeList: {
    maxHeight: height * 0.35,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
  },
  routeListContent: {
    paddingBottom: 30,
    paddingTop: 10,
  },
  routeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 18,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    overflow: 'hidden',
  },
  routeItemActive: {
    shadowColor: '#3b82f6',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  routeItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 14,
  },
  routeIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  routeNumberContainer: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  routeNumber: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 16,
  },
  routeItemInfo: {
    flex: 1,
  },
  routeItemName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  routeCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  distanceTagSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  distanceTagSmallText: {
    fontSize: 12,
    fontWeight: '700',
  },
  distanceLabelSmall: {
    fontSize: 11,
    fontWeight: '600',
  },
  categoryBadge: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  routeItemCategory: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'capitalize',
  },
  routeDistance: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
  },
  routeItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activeIndicatorNew: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10b981',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 5,
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  activeIndicatorTextNew: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '700',
  },
  activeIndicator: {
    backgroundColor: '#10b981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  activeIndicatorText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '700',
  },
  goButtonContainerNew: {
    borderRadius: 10,
    overflow: 'hidden',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  goButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 9,
    gap: 5,
  },
  goButtonTextNew: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  goButtonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3b82f6',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  goButtonText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  goButtonArrow: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  // Minimal Marker Styles
  minimalMarkerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  minimalMarkerGlow: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(16, 185, 129, 0.25)',
  },
  minimalMarkerDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  minimalMarkerDotActive: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 3,
  },
  // Custom Marker Styles with Distance Tags
  customMarkerContainer: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  distanceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 4,
    gap: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  distanceTagText: {
    fontSize: 9,
    fontWeight: '700',
  },
  customMarkerPin: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 3,
    borderColor: '#3b82f6',
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
    overflow: 'hidden',
  },
  customMarkerPinActive: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 4,
  },
  customMarkerGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  customMarkerPointer: {
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderTopWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#3b82f6',
    marginTop: -2,
  },
  markerPulseRing: {
    position: 'absolute',
    top: 12,
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 3,
    borderColor: 'rgba(16, 185, 129, 0.4)',
    backgroundColor: 'transparent',
  },
  // Modern Callout Styles
  modernCallout: {
    width: 260,
  },
  calloutContainerModern: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    width: 260,
  },
  calloutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  calloutIconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  calloutTitleSection: {
    flex: 1,
  },
  calloutTitleModern: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 3,
  },
  calloutCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  calloutCategoryModern: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'capitalize',
  },
  hiddenBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  hiddenBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#d97706',
  },
  calloutStatsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  calloutStat: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 5,
  },
  calloutStatText: {
    fontSize: 13,
    fontWeight: '700',
  },
  calloutStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#16a34a',
  },
  calloutActionRow: {
    marginTop: 4,
  },
  calloutActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 6,
  },
  calloutActionText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  // Legacy Callout Styles (kept for compatibility)
  calloutContainer: {
    width: 200,
    padding: 10,
  },
  calloutTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  calloutDistance: {
    fontSize: 14,
    color: '#2563eb',
    fontWeight: '600',
    marginBottom: 2,
  },
  calloutCategory: {
    fontSize: 12,
    color: '#666',
    marginBottom: 8,
  },
  calloutAction: {
    fontSize: 12,
    color: '#16a34a',
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
  navigationBanner: {
    position: 'absolute',
    top: 120,
    left: 20,
    right: 20,
    backgroundColor: '#16a34a',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 6,
  },
  navigationInfo: {
    flex: 1,
  },
  navigationTitle: {
    color: '#fff',
    fontSize: 12,
    opacity: 0.9,
  },
  navigationPOI: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 2,
  },
  navigationDistance: {
    color: '#fff',
    fontSize: 14,
    marginTop: 4,
    fontWeight: '600',
  },
  stopButton: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  stopButtonText: {
    color: '#16a34a',
    fontWeight: 'bold',
    fontSize: 14,
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
    paddingHorizontal: 20,
    paddingBottom: 20,
    maxHeight: height * 0.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 10,
  },
  bottomSheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#cbd5e1',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 16,
  },
  bottomSheetTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
    color: '#1e293b',
  },
  routeList: {
    flex: 1,
  },
  routeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#e2e8f0',
  },
  routeItemActive: {
    backgroundColor: '#dbeafe',
    borderColor: '#2563eb',
  },
  routeItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  routeNumber: {
    width: 28,
    height: 28,
    backgroundColor: '#94a3b8',
    borderRadius: 14,
    textAlign: 'center',
    lineHeight: 28,
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
    marginRight: 12,
  },
  routeItemInfo: {
    flex: 1,
  },
  routeItemName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 2,
  },
  routeItemNameActive: {
    color: '#2563eb',
    fontWeight: 'bold',
  },
  routeItemCategory: {
    fontSize: 12,
    color: '#64748b',
  },
  routeItemRight: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  routeDistance: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#475569',
    marginBottom: 4,
  },
  routeDistanceActive: {
    color: '#2563eb',
  },
  activeIndicator: {
    fontSize: 11,
    color: '#16a34a',
    fontWeight: 'bold',
  },
  goButton: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 6,
  },
  goButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 12,
  },
  // Compact Navigation Preview Styles
  navigationPreview: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: height * 0.32,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 20,
  },
  previewBlur: {
    flex: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
  },
  previewCompactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  previewHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  destinationIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  previewHeaderInfo: {
    flex: 1,
  },
  previewDestinationName: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 2,
  },
  previewCategory: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748b',
    textTransform: 'capitalize',
  },
  compactCloseButton: {
    padding: 4,
  },
  statsCardsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  statCardInfo: {
    flex: 1,
  },
  statCardValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 2,
  },
  statCardLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  previewActionsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 12,
  },
  secondaryActionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eff6ff',
    borderRadius: 12,
    paddingVertical: 14,
    gap: 8,
    borderWidth: 1.5,
    borderColor: '#bfdbfe',
  },
  secondaryActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3b82f6',
  },
  primaryActionButton: {
    flex: 1.3,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  primaryActionButtonFull: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  primaryActionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  primaryActionText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 0.3,
  },
  previewHeader: {
    paddingTop: 24,
    paddingHorizontal: 24,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  previewHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  previewTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  previewTitleIcon: {
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  previewTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: 0.3,
    flex: 1,
  },
  previewStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  previewStats: {
    fontSize: 16,
    color: '#475569',
    fontWeight: '700',
  },
  previewStatDivider: {
    width: 1,
    height: 16,
    backgroundColor: '#cbd5e1',
  },
  closePreviewButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  previewContent: {
    flex: 1,
    paddingTop: 0,
    backgroundColor: 'transparent',
  },
  previewStepsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    marginBottom: 16,
    marginTop: 16,
    backgroundColor: 'transparent',
  },
  previewStepsTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1e293b',
    letterSpacing: 0.3,
  },
  stepsCountBadge: {
    backgroundColor: '#3b82f6',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
  },
  stepsCountText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
  },
  previewStepsList: {
    flex: 1,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
  },
  previewStep: {
    flexDirection: 'row',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 16,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden',
  },
  previewStepFirst: {
    shadowColor: '#3b82f6',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  previewStepLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewStepNumberContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewStepNumber: {
    color: '#64748b',
    fontWeight: '800',
    fontSize: 14,
  },
  previewStepNumberFirst: {
    color: '#fff',
  },
  previewStepIconContainer: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewStepIcon: {
    fontSize: 26,
  },
  previewStepRight: {
    flex: 1,
    justifyContent: 'center',
  },
  previewStepInstruction: {
    fontSize: 15,
    color: '#1e293b',
    fontWeight: '600',
    marginBottom: 6,
    lineHeight: 20,
  },
  previewStepMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewStepDistance: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  previewStepDot: {
    fontSize: 13,
    color: '#cbd5e1',
  },
  previewStepDuration: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  previewButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    margin: 20,
  },
  openMapsButton: {
    flex: 1,
  },
  openMapsGradient: {
    paddingVertical: 16,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  openMapsText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  startNavButton: {
    flex: 1,
  },
  startNavGradient: {
    paddingVertical: 16,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  startNavigationButton: {
    margin: 20,
    paddingVertical: 18,
    borderRadius: 18,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#10b981',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  startNavigationText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  // Modern Turn-by-Turn Navigation Styles
  turnByTurnContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 50 : 10,
    left: 0,
    right: 0,
  },
  navCardBlur: {
    backgroundColor: 'rgba(255, 255, 255, 0.98)',
    marginHorizontal: 12,
    marginRight: 80,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 10,
    overflow: 'hidden',
  },
  currentTurnCard: {
    backgroundColor: '#1e293b',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  currentTurnIconWrapper: {
    alignItems: 'center',
  },
  currentTurnIconBg: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  distanceBadge: {
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  distanceBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#1e293b',
  },
  currentTurnContent: {
    flex: 1,
  },
  currentTurnLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    letterSpacing: 1,
    marginBottom: 4,
  },
  currentTurnInstruction: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    lineHeight: 24,
  },
  closeNavButton: {
    padding: 4,
  },
  closeNavCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#ef4444',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  tripStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#f8fafc',
  },
  tripStatBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tripStatContent: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
  },
  tripStatValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  tripStatUnit: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
  },
  tripStatDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#cbd5e1',
    marginHorizontal: 4,
  },
  nextTurnCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  nextTurnThen: {
    fontSize: 10,
    fontWeight: '800',
    color: '#8b5cf6',
    letterSpacing: 1,
  },
  nextTurnIconSmall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#ede9fe',
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextTurnInstructionText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  nextTurnDistanceText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8b5cf6',
  },
  recenterButton: {
    position: 'absolute',
    bottom: 100,
    right: 20,
    width: 56,
    height: 56,
    backgroundColor: '#fff',
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 6,
  },
  recenterButtonContainer: {
    position: 'absolute',
    bottom: 120,
    right: 20,
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  recenterButtonBg: {
    width: 56,
    height: 56,
    backgroundColor: '#3b82f6',
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userMarker: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userMarkerInner: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#2563eb',
    borderWidth: 3,
    borderColor: '#fff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
  },
  userMarkerArrow: {
    position: 'absolute',
    top: -8,
    width: 0,
    height: 0,
    borderLeftWidth: 8,
    borderRightWidth: 8,
    borderBottomWidth: 16,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#2563eb',
  },
  // Old styles removed
  turnByTurnHeader: {
    display: 'none',
  },
  turnByTurnMain: {
    display: 'none',
  },
  turnInfo: {
    display: 'none',
  },
  turnInstruction: {
    display: 'none',
  },
  turnDistance: {
    display: 'none',
  },
  tripSummary: {
    display: 'none',
  },
  tripText: {
    display: 'none',
  },
  upcomingSteps: {
    display: 'none',
  },
  upcomingStep: {
    display: 'none',
  },
  upcomingStepIcon: {
    display: 'none',
  },
  upcomingStepText: {
    display: 'none',
  },
  upcomingStepDistance: {
    display: 'none',
  },
  stepNavigation: {
    display: 'none',
  },
  stepButton: {
    display: 'none',
  },
  stepButtonDisabled: {
    display: 'none',
  },
  stepButtonText: {
    display: 'none',
  },
});
