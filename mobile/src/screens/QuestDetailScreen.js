import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  ScrollView,
  Platform,
  Modal,
  Animated,
  Dimensions,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import * as Location from 'expo-location';
import api from '../lib/api';
import GestureChallengeCamera from '../components/GestureChallengeCamera';
import { colors, gradients, shadows, borderRadius, typography, spacing } from '../theme';
import {
  requestCameraPermission,
  requestMediaLibraryPermission,
  requestLocationPermission,
  getCurrentLocation,
  takePhoto as takePhotoUtil,
  pickImageFromLibrary,
} from '../utils/platformUtils';

const { width, height } = Dimensions.get('window');

// Helper function
const formatGestureName = (gesture) => {
  if (!gesture) return 'Unknown';
  return gesture
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

// Get difficulty color
const getDifficultyConfig = (difficulty) => {
  switch (difficulty?.toLowerCase()) {
    case 'easy':
      return { color: '#10B981', gradient: ['#10B981', '#22D3EE'], label: 'Easy' };
    case 'medium':
      return { color: '#FBBF24', gradient: ['#FBBF24', '#F97316'], label: 'Medium' };
    case 'hard':
      return { color: '#EF4444', gradient: ['#EF4444', '#EC4899'], label: 'Hard' };
    default:
      return { color: '#8B5CF6', gradient: ['#8B5CF6', '#6366F1'], label: 'Normal' };
  }
};

export default function QuestDetailScreen({ route, navigation }) {
  const { quest } = route.params;
  const [submitting, setSubmitting] = useState(false);
  const [image, setImage] = useState(null);
  const [showGestureCamera, setShowGestureCamera] = useState(false);
  const [userDistance, setUserDistance] = useState(null);
  const [checkingLocation, setCheckingLocation] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [completedSubmission, setCompletedSubmission] = useState(null);
  const [checkingCompletion, setCheckingCompletion] = useState(true);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  const difficultyConfig = getDifficultyConfig(quest.difficulty);

  useEffect(() => {
    // Entry animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        tension: 100,
        useNativeDriver: true,
      }),
    ]).start();

    checkIfCompleted();
    if (quest.gestureChallenge) {
      checkDistanceToQuest();
    }
  }, [quest]);

  const checkIfCompleted = async () => {
    try {
      setCheckingCompletion(true);
      const response = await api.get('/submissions/my');
      const submissions = response.data || [];
      const existingSubmission = submissions.find(
        s => s.questId === quest.id && s.verificationStatus === 'approved'
      );
      if (existingSubmission) {
        setIsCompleted(true);
        setCompletedSubmission(existingSubmission);
      }
    } catch (error) {
      console.log('Could not check completion status:', error.message);
    } finally {
      setCheckingCompletion(false);
    }
  };

  const checkDistanceToQuest = async () => {
    if (!quest.latitude || !quest.longitude) return;

    try {
      setCheckingLocation(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Location access is needed for gesture challenges');
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High
      });

      const userLat = location.coords.latitude;
      const userLon = location.coords.longitude;

      const R = 6371e3;
      const φ1 = (userLat * Math.PI) / 180;
      const φ2 = (quest.latitude * Math.PI) / 180;
      const Δφ = ((quest.latitude - userLat) * Math.PI) / 180;
      const Δλ = ((quest.longitude - userLon) * Math.PI) / 180;

      const a =
        Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      const distance = R * c;

      setUserDistance(Math.round(distance));
    } catch (error) {
      console.error('Location check error:', error);
    } finally {
      setCheckingLocation(false);
    }
  };

  const startGestureChallenge = () => {
    // TESTING MODE: Radius check disabled for testing
    // if (userDistance !== null && userDistance > quest.challengeRadius) {
    //   Alert.alert(
    //     'Too Far Away',
    //     `You need to be within ${quest.challengeRadius}m of the quest location. You are ${userDistance}m away.`
    //   );
    //   return;
    // }
    setShowGestureCamera(true);
  };

  const handleGestureChallengeSuccess = (result) => {
    setShowGestureCamera(false);
    const isRedo = result.isRedo || result.pointsAwarded === 0;
    Alert.alert(
      isRedo ? '🎉 Quest Completed Again!' : '🎉 Quest Completed!',
      isRedo 
        ? 'Great job! No points for redo, but you nailed it!' 
        : `You earned ${result.pointsAwarded} points!`,
      [{ text: 'OK', onPress: () => navigation.goBack() }]
    );
  };

  const requestPermissions = async () => {
    const cameraResult = await requestCameraPermission();
    const locationResult = await requestLocationPermission();

    if (cameraResult.status !== 'granted' || locationResult.status !== 'granted') {
      Alert.alert(
        'Permissions Required',
        'Camera and location permissions are needed to complete quests'
      );
      return false;
    }
    return true;
  };

  const takePhoto = async () => {
    const hasPermissions = await requestPermissions();
    if (!hasPermissions) return;

    try {
      const result = await takePhotoUtil({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.length > 0) {
        setImage(result.assets[0]);
      }
    } catch (error) {
      console.error('Camera error:', error);
      Alert.alert('Error', 'Failed to take photo');
    }
  };

  const pickImage = async () => {
    try {
      const result = await pickImageFromLibrary({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets?.length > 0) {
        setImage(result.assets[0]);
      }
    } catch (error) {
      console.error('Image picker error:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const submitQuest = async () => {
    if (!image) {
      Alert.alert('No Photo', 'Please take a photo first');
      return;
    }

    try {
      setSubmitting(true);
      const location = await getCurrentLocation();

      const formData = new FormData();
      formData.append('questId', quest.id);
      formData.append('latitude', location.coords.latitude.toString());
      formData.append('longitude', location.coords.longitude.toString());
      
      const imageUri = image.uri;
      
      if (Platform.OS === 'web') {
        if (image.base64) {
          const response = await fetch(imageUri);
          const blob = await response.blob();
          formData.append('photo', blob, 'photo.jpg');
        } else {
          formData.append('photo', imageUri);
        }
      } else {
        const filename = imageUri.split('/').pop();
        const match = /\.(\w+)$/.exec(filename);
        const type = match ? `image/${match[1]}` : 'image/jpeg';

        formData.append('photo', {
          uri: imageUri,
          name: filename,
          type,
        });
      }

      const response = await api.post('/submissions', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const isRedo = response.data.isRedo || response.data.submission.pointsAwarded === 0;
      Alert.alert(
        isRedo ? 'Completed Again! 🎉' : 'Success! 🎉',
        isRedo 
          ? 'Great job! No points for redo, but quest completed!' 
          : `Quest completed! You earned ${response.data.submission.pointsAwarded} points!`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (error) {
      console.error('Submission error:', error);
      const message = error.response?.data?.message || 'Failed to submit quest';
      Alert.alert('Submission Failed', message);
    } finally {
      setSubmitting(false);
    }
  };

  // TESTING MODE: Always allow - radius check disabled
  const isInRange = true; // userDistance !== null && userDistance <= quest.challengeRadius;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Background */}
      <LinearGradient
        colors={[colors.background.primary, colors.background.secondary, colors.background.primary]}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Background orbs */}
      <View style={[styles.bgOrb, { top: -100, right: -50 }]} />
      <View style={[styles.bgOrb2, { bottom: 200, left: -80 }]} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Hero Section */}
        <Animated.View 
          style={[
            styles.heroSection,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
          ]}
        >
          {/* Back Button */}
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <BlurView intensity={30} tint="dark" style={styles.backButtonBlur}>
              <Ionicons name="chevron-back" size={24} color={colors.text.primary} />
            </BlurView>
          </TouchableOpacity>

          {/* Quest Type Icon */}
          <View style={styles.questTypeIcon}>
            <LinearGradient
              colors={quest.gestureChallenge ? ['#EC4899', '#8B5CF6'] : ['#22D3EE', '#6366F1']}
              style={styles.questTypeGradient}
            >
              <Ionicons 
                name={quest.gestureChallenge ? 'hand-left' : 'camera'} 
                size={32} 
                color="#fff" 
              />
            </LinearGradient>
          </View>

          {/* Title & Points */}
          <Text style={styles.questTitle}>{quest.title}</Text>
          
          <View style={styles.pointsRow}>
            <LinearGradient
              colors={['rgba(251, 191, 36, 0.2)', 'rgba(251, 191, 36, 0.05)']}
              style={styles.pointsBadge}
            >
              <FontAwesome5 name="coins" size={14} color="#FBBF24" />
              <Text style={styles.pointsText}>
                {quest.basePoints}{quest.gestureChallenge && quest.challengePoints > 0 && ` +${quest.challengePoints}`} pts
              </Text>
            </LinearGradient>

            <LinearGradient
              colors={[`${difficultyConfig.color}30`, `${difficultyConfig.color}10`]}
              style={styles.difficultyBadge}
            >
              <View style={[styles.difficultyDot, { backgroundColor: difficultyConfig.color }]} />
              <Text style={[styles.difficultyText, { color: difficultyConfig.color }]}>
                {difficultyConfig.label}
              </Text>
            </LinearGradient>
          </View>
        </Animated.View>

        {/* Content Section */}
        <Animated.View 
          style={[
            styles.contentSection,
            { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }
          ]}
        >
          {/* Description Card */}
          <BlurView intensity={20} tint="dark" style={styles.card}>
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.02)']}
              style={styles.cardInner}
            >
              <View style={styles.cardHeader}>
                <Ionicons name="document-text" size={18} color={colors.accent.cyan} />
                <Text style={styles.cardTitle}>Description</Text>
              </View>
              <Text style={styles.description}>{quest.description}</Text>
            </LinearGradient>
          </BlurView>

          {/* Gesture Challenge Card */}
          {quest.gestureChallenge && (
            <BlurView intensity={20} tint="dark" style={styles.challengeCard}>
              <LinearGradient
                colors={['rgba(139, 92, 246, 0.15)', 'rgba(139, 92, 246, 0.05)']}
                style={styles.cardInner}
              >
                <View style={styles.cardHeader}>
                  <Ionicons name="hand-left" size={18} color={colors.primary.neon} />
                  <Text style={styles.cardTitle}>Gesture Challenge</Text>
                </View>
                
                <View style={styles.gestureInfo}>
                  <Text style={styles.gestureLabel}>Required Gesture</Text>
                  <View style={styles.gestureNameContainer}>
                    <LinearGradient
                      colors={gradients.primary}
                      style={styles.gestureNameBadge}
                    >
                      <Text style={styles.gestureName}>
                        {formatGestureName(quest.requiredGesture)}
                      </Text>
                    </LinearGradient>
                  </View>
                </View>

                {/* Distance Status */}
                <View style={styles.distanceSection}>
                  <View style={styles.distanceHeader}>
                    <Ionicons name="location" size={16} color={colors.text.secondary} />
                    <Text style={styles.distanceLabel}>Distance to Location</Text>
                  </View>
                  
                  {checkingLocation ? (
                    <ActivityIndicator size="small" color={colors.primary.neon} style={{ marginTop: 12 }} />
                  ) : userDistance !== null ? (
                    <View style={styles.distanceDisplay}>
                      <View style={styles.distanceBar}>
                        <LinearGradient
                          colors={isInRange ? ['#10B981', '#22D3EE'] : ['#EF4444', '#F97316']}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                          style={[
                            styles.distanceFill,
                            { width: `${Math.min((quest.challengeRadius / userDistance) * 100, 100)}%` }
                          ]}
                        />
                      </View>
                      <View style={styles.distanceNumbers}>
                        <Text style={[styles.distanceValue, { color: isInRange ? '#10B981' : '#EF4444' }]}>
                          {userDistance}m
                        </Text>
                        <Text style={styles.distanceMax}>/ {quest.challengeRadius}m</Text>
                      </View>
                      <View style={[styles.statusBadge, { backgroundColor: isInRange ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)' }]}>
                        <Ionicons 
                          name={isInRange ? 'checkmark-circle' : 'close-circle'} 
                          size={14} 
                          color={isInRange ? '#10B981' : '#EF4444'} 
                        />
                        <Text style={[styles.statusText, { color: isInRange ? '#10B981' : '#EF4444' }]}>
                          {isInRange ? 'In Range' : 'Too Far'}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <TouchableOpacity style={styles.checkLocationBtn} onPress={checkDistanceToQuest}>
                      <Text style={styles.checkLocationText}>Check Location</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </LinearGradient>
            </BlurView>
          )}

          {/* Quest Info Card */}
          <BlurView intensity={20} tint="dark" style={styles.card}>
            <LinearGradient
              colors={['rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.02)']}
              style={styles.cardInner}
            >
              <View style={styles.cardHeader}>
                <Ionicons name="information-circle" size={18} color={colors.accent.cyan} />
                <Text style={styles.cardTitle}>Quest Details</Text>
              </View>
              
              <View style={styles.infoGrid}>
                <View style={styles.infoItem}>
                  <View style={[styles.infoIcon, { backgroundColor: 'rgba(34, 211, 238, 0.15)' }]}>
                    <Ionicons name="location" size={16} color={colors.accent.cyan} />
                  </View>
                  <View>
                    <Text style={styles.infoLabel}>Location</Text>
                    <Text style={styles.infoValue} numberOfLines={1}>
                      {quest.gestureChallenge ? quest.title : (quest.poi?.name || 'Unknown')}
                    </Text>
                  </View>
                </View>

                <View style={styles.infoItem}>
                  <View style={[styles.infoIcon, { backgroundColor: 'rgba(251, 191, 36, 0.15)' }]}>
                    <Ionicons name="flash" size={16} color={colors.accent.amber} />
                  </View>
                  <View>
                    <Text style={styles.infoLabel}>Streak Bonus</Text>
                    <Text style={styles.infoValue}>{quest.streakMultiplier}x Multiplier</Text>
                  </View>
                </View>
              </View>
            </LinearGradient>
          </BlurView>

          {/* Completed Banner */}
          {isCompleted && (
            <BlurView intensity={20} tint="dark" style={styles.completedCard}>
              <LinearGradient
                colors={['rgba(16, 185, 129, 0.2)', 'rgba(16, 185, 129, 0.05)']}
                style={styles.completedInner}
              >
                <View style={styles.completedIcon}>
                  <Ionicons name="trophy" size={28} color="#FBBF24" />
                </View>
                <View style={styles.completedContent}>
                  <Text style={styles.completedTitle}>Quest Completed!</Text>
                  <Text style={styles.completedPoints}>
                    Earned {completedSubmission?.pointsAwarded || quest.basePoints} points
                  </Text>
                  <Text style={styles.completedNote}>
                    You can redo this quest but won't earn points again
                  </Text>
                </View>
              </LinearGradient>
            </BlurView>
          )}

          {/* Image Preview for regular quests */}
          {!quest.gestureChallenge && image && (
            <View style={styles.imagePreview}>
              <Image source={{ uri: image.uri }} style={styles.previewImage} />
              <TouchableOpacity
                style={styles.removeImageBtn}
                onPress={() => setImage(null)}
              >
                <BlurView intensity={40} tint="dark" style={styles.removeImageBlur}>
                  <Ionicons name="close" size={18} color="#fff" />
                </BlurView>
              </TouchableOpacity>
            </View>
          )}

          {/* Actions */}
          <View style={styles.actionsContainer}>
            {checkingCompletion ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={colors.primary.neon} />
                <Text style={styles.loadingText}>Checking status...</Text>
              </View>
            ) : quest.gestureChallenge ? (
              <>
                <TouchableOpacity
                  style={[styles.primaryButton, !isInRange && userDistance !== null && styles.disabledButton]}
                  onPress={startGestureChallenge}
                  disabled={!isInRange && userDistance !== null}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={!isInRange && userDistance !== null ? ['#4B5563', '#374151'] : (isCompleted ? ['#6B7280', '#4B5563'] : gradients.primary)}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.primaryButtonGradient}
                  >
                    <Ionicons 
                      name={!isInRange && userDistance !== null ? 'location' : (isCompleted ? 'refresh' : 'hand-left')} 
                      size={22} 
                      color="#fff" 
                    />
                    <Text style={styles.primaryButtonText}>
                      {!isInRange && userDistance !== null
                        ? 'Move Closer to Start'
                        : isCompleted
                          ? 'Redo Challenge'
                          : 'Start Gesture Challenge'
                      }
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </>
            ) : isCompleted ? (
              <View style={styles.completedActions}>
                <View style={styles.completedBadge}>
                  <Ionicons name="checkmark-circle" size={20} color="#10B981" />
                  <Text style={styles.completedBadgeText}>Already Completed</Text>
                </View>
              </View>
            ) : (
              <>
                {!image ? (
                  <>
                    <TouchableOpacity
                      style={styles.primaryButton}
                      onPress={takePhoto}
                      activeOpacity={0.8}
                    >
                      <LinearGradient
                        colors={gradients.primary}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.primaryButtonGradient}
                      >
                        <Ionicons name="camera" size={22} color="#fff" />
                        <Text style={styles.primaryButtonText}>Take Photo</Text>
                      </LinearGradient>
                    </TouchableOpacity>
                    
                    <TouchableOpacity
                      style={styles.secondaryButton}
                      onPress={pickImage}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="images" size={20} color={colors.primary.neon} />
                      <Text style={styles.secondaryButtonText}>Choose from Gallery</Text>
                    </TouchableOpacity>
                  </>
                ) : (
                  <TouchableOpacity
                    style={[styles.primaryButton, submitting && styles.disabledButton]}
                    onPress={submitQuest}
                    disabled={submitting}
                    activeOpacity={0.8}
                  >
                    <LinearGradient
                      colors={submitting ? ['#4B5563', '#374151'] : ['#10B981', '#22D3EE']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.primaryButtonGradient}
                    >
                      {submitting ? (
                        <ActivityIndicator color="#fff" size="small" />
                      ) : (
                        <>
                          <Ionicons name="checkmark-circle" size={22} color="#fff" />
                          <Text style={styles.primaryButtonText}>Submit Quest</Text>
                        </>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>

          {/* Bottom padding for tab bar */}
          <View style={{ height: 120 }} />
        </Animated.View>
      </ScrollView>

      {/* Gesture Challenge Camera Modal */}
      {quest.gestureChallenge && (
        <Modal
          visible={showGestureCamera}
          animationType="slide"
          presentationStyle="fullScreen"
        >
          <GestureChallengeCamera
            quest={quest}
            onSuccess={handleGestureChallengeSuccess}
            onCancel={() => setShowGestureCamera(false)}
          />
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  bgOrb: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
  },
  bgOrb2: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(34, 211, 238, 0.1)',
  },
  scrollContent: {
    paddingTop: 60,
  },
  heroSection: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  backButton: {
    position: 'absolute',
    top: 0,
    left: 16,
    zIndex: 10,
  },
  backButtonBlur: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  questTypeIcon: {
    marginBottom: 16,
  },
  questTypeGradient: {
    width: 72,
    height: 72,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.lg,
  },
  questTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.text.primary,
    textAlign: 'center',
    marginBottom: 16,
  },
  pointsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  pointsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(251, 191, 36, 0.3)',
  },
  pointsText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FBBF24',
  },
  difficultyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  difficultyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  difficultyText: {
    fontSize: 13,
    fontWeight: '600',
  },
  contentSection: {
    paddingHorizontal: 16,
  },
  card: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  challengeCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.3)',
  },
  cardInner: {
    padding: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.primary,
  },
  description: {
    fontSize: 15,
    color: colors.text.secondary,
    lineHeight: 24,
  },
  gestureInfo: {
    marginBottom: 16,
  },
  gestureLabel: {
    fontSize: 12,
    color: colors.text.muted,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  gestureNameContainer: {
    alignItems: 'flex-start',
  },
  gestureNameBadge: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  gestureName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  distanceSection: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  distanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  distanceLabel: {
    fontSize: 13,
    color: colors.text.secondary,
  },
  distanceDisplay: {},
  distanceBar: {
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 10,
  },
  distanceFill: {
    height: '100%',
    borderRadius: 4,
  },
  distanceNumbers: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  distanceValue: {
    fontSize: 24,
    fontWeight: '700',
  },
  distanceMax: {
    fontSize: 14,
    color: colors.text.muted,
    marginLeft: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  checkLocationBtn: {
    paddingVertical: 10,
  },
  checkLocationText: {
    fontSize: 14,
    color: colors.primary.neon,
    fontWeight: '600',
  },
  infoGrid: {
    gap: 14,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoLabel: {
    fontSize: 12,
    color: colors.text.muted,
  },
  infoValue: {
    fontSize: 14,
    color: colors.text.primary,
    fontWeight: '500',
  },
  completedCard: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  completedInner: {
    flexDirection: 'row',
    padding: 18,
    alignItems: 'center',
    gap: 16,
  },
  completedIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(251, 191, 36, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedContent: {
    flex: 1,
  },
  completedTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#10B981',
    marginBottom: 2,
  },
  completedPoints: {
    fontSize: 14,
    color: colors.text.secondary,
  },
  completedNote: {
    fontSize: 12,
    color: colors.text.muted,
    marginTop: 4,
    fontStyle: 'italic',
  },
  imagePreview: {
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 16,
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: 250,
    backgroundColor: colors.background.elevated,
  },
  removeImageBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  removeImageBlur: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(239, 68, 68, 0.8)',
  },
  actionsContainer: {
    marginTop: 8,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: colors.text.secondary,
  },
  primaryButton: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 12,
    ...shadows.md,
    shadowColor: colors.primary.start,
    shadowOpacity: 0.3,
  },
  primaryButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  primaryButtonText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
  },
  disabledButton: {
    opacity: 0.7,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.4)',
    backgroundColor: 'rgba(129, 140, 248, 0.1)',
    gap: 10,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary.neon,
  },
  completedActions: {
    alignItems: 'center',
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  completedBadgeText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#10B981',
  },
});
