import React, { useEffect, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, View, StyleSheet, Text, LogBox, Animated, Platform, StatusBar } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import useAuthStore from './src/store/authStore';
import ErrorBoundary from './src/components/ErrorBoundary';
import { colors, gradients, shadows, borderRadius, typography, spacing } from './src/theme';

// Disable yellow box warnings for cleaner debugging
LogBox.ignoreLogs(['Warning:']);

// Log immediately to see if app even starts
console.log('🚀 App.js loaded - imports complete');

// Screens
import LoginScreen from './src/screens/LoginScreen';
import MapScreen from './src/screens/MapScreen';
import QuestsScreen from './src/screens/QuestsScreen';
import QuestDetailScreen from './src/screens/QuestDetailScreen';
import LeaderboardScreen from './src/screens/LeaderboardScreen';
import RewardsScreen from './src/screens/RewardsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import POIDetailScreen from './src/screens/POIDetailScreen';

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

// Custom Animated Tab Bar Icon
const TabIcon = ({ name, focused, color }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  
  useEffect(() => {
    if (focused) {
      Animated.spring(scaleAnim, {
        toValue: 1.1,
        friction: 5,
        tension: 200,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 5,
        tension: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [focused]);

  return (
    <Animated.View
      style={{
        transform: [{ scale: scaleAnim }],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={name} size={24} color={color} />
    </Animated.View>
  );
};

// Custom Tab Bar Label
const TabLabel = ({ label, focused }) => (
  <Text
    style={{
      fontSize: 11,
      fontWeight: focused ? '600' : '400',
      color: focused ? colors.primary.neon : colors.text.muted,
      marginTop: 4,
    }}
  >
    {label}
  </Text>
);

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: colors.primary.neon,
        tabBarInactiveTintColor: colors.text.muted,
        tabBarStyle: {
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: Platform.OS === 'ios' ? 85 : 65,
          borderRadius: 0,
          backgroundColor: 'rgba(10, 10, 15, 0.98)',
          borderTopWidth: 1,
          borderTopColor: 'rgba(255, 255, 255, 0.08)',
          paddingBottom: Platform.OS === 'ios' ? 25 : 10,
          paddingTop: 8,
          elevation: 20,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -5 },
          shadowOpacity: 0.3,
          shadowRadius: 10,
        },
        tabBarItemStyle: {
          paddingTop: 4,
          paddingBottom: 4,
        },
        headerShown: false,
      }}
    >
      <Tab.Screen
        name="MapTab"
        component={MapScreen}
        options={{
          tabBarLabel: ({ focused }) => <TabLabel label="Explore" focused={focused} />,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="compass" focused={focused} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="QuestsTab"
        component={QuestsScreen}
        options={{
          tabBarLabel: ({ focused }) => <TabLabel label="Quests" focused={focused} />,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="flash" focused={focused} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="LeaderboardTab"
        component={LeaderboardScreen}
        options={{
          tabBarLabel: ({ focused }) => <TabLabel label="Ranks" focused={focused} />,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="podium" focused={focused} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="RewardsTab"
        component={RewardsScreen}
        options={{
          tabBarLabel: ({ focused }) => <TabLabel label="Rewards" focused={focused} />,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="diamond" focused={focused} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          tabBarLabel: ({ focused }) => <TabLabel label="Profile" focused={focused} />,
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="person-circle" focused={focused} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  const { user, isLoading, initAuth } = useAuthStore();

  useEffect(() => {
    console.log('App initializing...');
    console.log('API URL:', process.env.EXPO_PUBLIC_API_URL);
    initAuth().catch(err => {
      console.error('Init auth error:', err);
    });
  }, []);

  console.log('App render - isLoading:', isLoading, 'user:', !!user);

  if (isLoading) {
    return (
      <LinearGradient
        colors={[colors.background.primary, colors.background.secondary, colors.background.primary]}
        style={styles.loadingContainer}
      >
        <StatusBar barStyle="light-content" backgroundColor={colors.background.primary} />
        {/* Animated loading spinner */}
        <View style={styles.loadingSpinner}>
          <View style={styles.loadingRing}>
            <ActivityIndicator size="large" color={colors.primary.neon} />
          </View>
          {/* Glow effect */}
          <View style={styles.loadingGlow} />
        </View>
        <Text style={styles.loadingTitle}>TravelQuest</Text>
        <Text style={styles.loadingSubtitle}>Initializing your adventure...</Text>
      </LinearGradient>
    );
  }

  return (
    <ErrorBoundary>
      <StatusBar barStyle="light-content" backgroundColor={colors.background.primary} />
      <NavigationContainer
        theme={{
          dark: true,
          colors: {
            primary: colors.primary.neon,
            background: colors.background.primary,
            card: colors.background.secondary,
            text: colors.text.primary,
            border: colors.border.subtle,
            notification: colors.accent.pink,
          },
          fonts: {
            regular: {
              fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
              fontWeight: '400',
            },
            medium: {
              fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
              fontWeight: '500',
            },
            bold: {
              fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
              fontWeight: '700',
            },
            heavy: {
              fontFamily: Platform.OS === 'ios' ? 'System' : 'Roboto',
              fontWeight: '900',
            },
          },
        }}
      >
      <Stack.Navigator
        screenOptions={{
          headerStyle: {
            backgroundColor: colors.background.primary,
            shadowColor: 'transparent',
            elevation: 0,
          },
          headerTintColor: colors.text.primary,
          headerTitleStyle: {
            fontWeight: '600',
            fontSize: 18,
          },
          headerBackTitleVisible: false,
          cardStyle: {
            backgroundColor: colors.background.primary,
          },
          cardOverlayEnabled: true,
          cardStyleInterpolator: ({ current: { progress } }) => ({
            cardStyle: {
              opacity: progress,
            },
          }),
        }}
      >
        {!user ? (
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ headerShown: false }}
          />
        ) : (
          <>
            <Stack.Screen
              name="Main"
              component={MainTabs}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="QuestDetail"
              component={QuestDetailScreen}
              options={{
                headerShown: false,
              }}
            />
            <Stack.Screen
              name="POIDetail"
              component={POIDetailScreen}
              options={{
                title: 'Location Details',
                headerTransparent: true,
                headerBackground: () => (
                  <BlurView intensity={80} style={{ flex: 1 }} tint="dark" />
                ),
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingSpinner: {
    width: 100,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  loadingRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: 'rgba(129, 140, 248, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(99, 102, 241, 0.1)',
  },
  loadingGlow: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.primary.neon,
    opacity: 0.15,
  },
  loadingTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.text.primary,
    letterSpacing: 2,
    textShadowColor: colors.primary.neon,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  loadingSubtitle: {
    marginTop: 8,
    fontSize: 14,
    color: colors.text.secondary,
    letterSpacing: 1,
  },
});
