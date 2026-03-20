import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
  StatusBar,
  Share,
  Modal,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import useAuthStore from '../store/authStore';
import { colors, gradients, shadows, borderRadius, typography, spacing } from '../theme';

const { width } = Dimensions.get('window');

// Animated stat card component
const StatCard = ({ icon, value, label, gradient, delay }) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 6,
          tension: 100,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, []);

  return (
    <Animated.View style={[styles.statCard, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
      <LinearGradient
        colors={gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.statGradient}
      >
        <View style={styles.statIconContainer}>
          {icon}
        </View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
      </LinearGradient>
    </Animated.View>
  );
};

// Menu item component
const MenuItem = ({ icon, label, value, onPress, showChevron = true }) => (
  <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.7}>
    <View style={styles.menuItemLeft}>
      <View style={styles.menuIconContainer}>
        {icon}
      </View>
      <Text style={styles.menuLabel}>{label}</Text>
    </View>
    <View style={styles.menuItemRight}>
      {value && <Text style={styles.menuValue}>{value}</Text>}
      {showChevron && (
        <Ionicons name="chevron-forward" size={18} color={colors.text.muted} />
      )}
    </View>
  </TouchableOpacity>
);

export default function ProfileScreen({ navigation }) {
  const { user, logout } = useAuthStore();
  const scrollY = useRef(new Animated.Value(0)).current;
  const headerScale = useRef(new Animated.Value(1)).current;
  const [showQRModal, setShowQRModal] = useState(false);

  const handleLogout = async () => {
    await logout();
  };

  const handleShareProfile = async () => {
    try {
      const shareMessage = `🌍 Check out my TravelQuest profile!\n\n👤 ${user.displayName} (@${user.username})\n🏆 Level ${user.level || 1}\n💰 ${user.totalPoints?.toLocaleString() || 0} Points\n🔥 ${user.currentStreak || 0} Day Streak\n\nJoin me on TravelQuest - Discover • Explore • Conquer!`;
      
      const result = await Share.share({
        message: shareMessage,
        title: `${user.displayName}'s TravelQuest Profile`,
      });
      
      if (result.action === Share.sharedAction) {
        console.log('Profile shared successfully');
      }
    } catch (error) {
      console.error('Error sharing profile:', error);
    }
  };

  const handleShowQRCode = () => {
    setShowQRModal(true);
  };

  if (!user) return null;

  // Calculate level progress (example: 100 points per level)
  const pointsPerLevel = 500;
  const levelProgress = (user.totalPoints % pointsPerLevel) / pointsPerLevel;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Background gradient */}
      <LinearGradient
        colors={[colors.background.primary, colors.background.secondary]}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Background orbs */}
      <View style={[styles.bgOrb, { top: -50, right: -80, backgroundColor: 'rgba(99, 102, 241, 0.15)' }]} />
      <View style={[styles.bgOrb, { bottom: 200, left: -100, backgroundColor: 'rgba(34, 211, 238, 0.1)', width: 200, height: 200 }]} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        scrollEventThrottle={16}
      >
        {/* Profile Header */}
        <View style={styles.header}>
          {/* Avatar with glow */}
          <View style={styles.avatarSection}>
            <View style={styles.avatarGlow} />
            <LinearGradient
              colors={gradients.primary}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatarBorder}
            >
              <View style={styles.avatarInner}>
                <Text style={styles.avatarText}>
                  {user.displayName?.charAt(0).toUpperCase() || '👤'}
                </Text>
              </View>
            </LinearGradient>
            {/* Level badge */}
            <View style={styles.levelBadge}>
              <LinearGradient
                colors={['#FBBF24', '#F97316']}
                style={styles.levelBadgeGradient}
              >
                <Text style={styles.levelBadgeText}>Lv.{user.level || 1}</Text>
              </LinearGradient>
            </View>
          </View>

          <Text style={styles.displayName}>{user.displayName}</Text>
          <Text style={styles.username}>@{user.username}</Text>

          {/* Level progress bar */}
          <View style={styles.levelProgressContainer}>
            <View style={styles.levelProgressHeader}>
              <Text style={styles.levelProgressLabel}>Level Progress</Text>
              <Text style={styles.levelProgressValue}>{Math.round(levelProgress * 100)}%</Text>
            </View>
            <View style={styles.levelProgressBar}>
              <LinearGradient
                colors={gradients.primary}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.levelProgressFill, { width: `${levelProgress * 100}%` }]}
              />
            </View>
          </View>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <StatCard
            icon={<FontAwesome5 name="coins" size={18} color="#FBBF24" />}
            value={user.totalPoints?.toLocaleString() || 0}
            label="Total Points"
            gradient={['rgba(251, 191, 36, 0.2)', 'rgba(251, 191, 36, 0.05)']}
            delay={0}
          />
          <StatCard
            icon={<Ionicons name="flame" size={20} color="#EF4444" />}
            value={user.currentStreak || 0}
            label="Day Streak"
            gradient={['rgba(239, 68, 68, 0.2)', 'rgba(239, 68, 68, 0.05)']}
            delay={100}
          />
          <StatCard
            icon={<Ionicons name="trophy" size={18} color="#22D3EE" />}
            value={user.longestStreak || 0}
            label="Best Streak"
            gradient={['rgba(34, 211, 238, 0.2)', 'rgba(34, 211, 238, 0.05)']}
            delay={200}
          />
        </View>

        {/* Quick Actions */}
        <View style={styles.quickActions}>
          <TouchableOpacity style={styles.quickActionButton} activeOpacity={0.8} onPress={handleShareProfile}>
            <LinearGradient
              colors={gradients.primary}
              style={styles.quickActionGradient}
            >
              <Ionicons name="share-social" size={20} color="#fff" />
              <Text style={styles.quickActionText}>Share Profile</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickActionButton} activeOpacity={0.8} onPress={handleShowQRCode}>
            <View style={styles.quickActionOutline}>
              <Ionicons name="qr-code" size={20} color={colors.primary.neon} />
              <Text style={styles.quickActionTextOutline}>My QR Code</Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Account Section */}
        <BlurView intensity={20} tint="dark" style={styles.menuSection}>
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.02)']}
            style={styles.menuSectionInner}
          >
            <Text style={styles.sectionTitle}>Account</Text>
            <MenuItem
              icon={<Ionicons name="mail" size={18} color={colors.accent.cyan} />}
              label="Email"
              value={user.email}
              showChevron={false}
            />
            <MenuItem
              icon={<Ionicons name="shield-checkmark" size={18} color={colors.accent.emerald} />}
              label="Role"
              value={user.role?.toUpperCase()}
              showChevron={false}
            />
            <MenuItem
              icon={<MaterialCommunityIcons name="crown" size={18} color={colors.accent.amber} />}
              label="Member Since"
              value="2024"
              showChevron={false}
            />
          </LinearGradient>
        </BlurView>

        {/* Settings Section */}
        <BlurView intensity={20} tint="dark" style={styles.menuSection}>
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.02)']}
            style={styles.menuSectionInner}
          >
            <Text style={styles.sectionTitle}>Settings</Text>
            <MenuItem
              icon={<Ionicons name="notifications" size={18} color={colors.accent.pink} />}
              label="Notifications"
              value={user.preferences?.notifications ? 'On' : 'Off'}
            />
            <MenuItem
              icon={<Ionicons name="eye" size={18} color={colors.primary.neon} />}
              label="Privacy"
              value={user.preferences?.privacy || 'Public'}
            />
            <MenuItem
              icon={<Ionicons name="moon" size={18} color={colors.accent.cyan} />}
              label="Theme"
              value="Dark"
            />
            <MenuItem
              icon={<Ionicons name="language" size={18} color={colors.accent.orange} />}
              label="Language"
              value="English"
            />
          </LinearGradient>
        </BlurView>

        {/* Support Section */}
        <BlurView intensity={20} tint="dark" style={styles.menuSection}>
          <LinearGradient
            colors={['rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.02)']}
            style={styles.menuSectionInner}
          >
            <Text style={styles.sectionTitle}>Support</Text>
            <MenuItem
              icon={<Ionicons name="help-circle" size={18} color={colors.accent.cyan} />}
              label="Help Center"
            />
            <MenuItem
              icon={<Ionicons name="document-text" size={18} color={colors.text.secondary} />}
              label="Terms of Service"
            />
            <MenuItem
              icon={<Ionicons name="shield" size={18} color={colors.accent.emerald} />}
              label="Privacy Policy"
            />
          </LinearGradient>
        </BlurView>

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.8}>
          <View style={styles.logoutInner}>
            <Ionicons name="log-out-outline" size={20} color="#EF4444" />
            <Text style={styles.logoutButtonText}>Sign Out</Text>
          </View>
        </TouchableOpacity>

        {/* Version Info */}
        <Text style={styles.versionText}>TravelQuest v1.0.0</Text>

        {/* Bottom padding for tab bar */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* QR Code Modal */}
      <Modal
        visible={showQRModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowQRModal(false)}
      >
        <View style={styles.modalOverlay}>
          <BlurView intensity={40} tint="dark" style={styles.modalBlur}>
            <View style={styles.qrModalContent}>
              <LinearGradient
                colors={['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.02)']}
                style={styles.qrModalGradient}
              >
                {/* Close Button */}
                <TouchableOpacity 
                  style={styles.qrCloseButton} 
                  onPress={() => setShowQRModal(false)}
                >
                  <Ionicons name="close" size={24} color={colors.text.secondary} />
                </TouchableOpacity>

                {/* Header */}
                <View style={styles.qrHeader}>
                  <View style={styles.qrAvatarSmall}>
                    <LinearGradient
                      colors={gradients.primary}
                      style={styles.qrAvatarGradient}
                    >
                      <Text style={styles.qrAvatarText}>
                        {user.displayName?.charAt(0).toUpperCase() || '👤'}
                      </Text>
                    </LinearGradient>
                  </View>
                  <Text style={styles.qrDisplayName}>{user.displayName}</Text>
                  <Text style={styles.qrUsername}>@{user.username}</Text>
                </View>

                {/* QR Code */}
                <View style={styles.qrCodeContainer}>
                  <View style={styles.qrCodeBg}>
                    <QRCode
                      value={JSON.stringify({
                        type: 'travelquest_profile',
                        userId: user.id,
                        username: user.username,
                        displayName: user.displayName,
                      })}
                      size={180}
                      color="#1a1a2e"
                      backgroundColor="#ffffff"
                      logo={null}
                    />
                  </View>
                </View>

                {/* Scan instruction */}
                <Text style={styles.qrInstruction}>
                  Scan to add as friend
                </Text>

                {/* Stats row */}
                <View style={styles.qrStatsRow}>
                  <View style={styles.qrStatItem}>
                    <Text style={styles.qrStatValue}>Lv.{user.level || 1}</Text>
                    <Text style={styles.qrStatLabel}>Level</Text>
                  </View>
                  <View style={styles.qrStatDivider} />
                  <View style={styles.qrStatItem}>
                    <Text style={styles.qrStatValue}>{user.totalPoints?.toLocaleString() || 0}</Text>
                    <Text style={styles.qrStatLabel}>Points</Text>
                  </View>
                  <View style={styles.qrStatDivider} />
                  <View style={styles.qrStatItem}>
                    <Text style={styles.qrStatValue}>{user.currentStreak || 0}</Text>
                    <Text style={styles.qrStatLabel}>Streak</Text>
                  </View>
                </View>
              </LinearGradient>
            </View>
          </BlurView>
        </View>
      </Modal>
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
    width: 150,
    height: 150,
    borderRadius: 75,
  },
  scrollContent: {
    paddingTop: 60,
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  avatarSection: {
    position: 'relative',
    marginBottom: 16,
  },
  avatarGlow: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.primary.neon,
    opacity: 0.3,
    top: -5,
    left: -5,
  },
  avatarBorder: {
    width: 110,
    height: 110,
    borderRadius: 55,
    padding: 3,
    ...shadows.lg,
  },
  avatarInner: {
    flex: 1,
    borderRadius: 52,
    backgroundColor: colors.background.secondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 44,
    fontWeight: '700',
    color: colors.text.primary,
  },
  levelBadge: {
    position: 'absolute',
    bottom: -5,
    right: -5,
    borderRadius: 20,
    overflow: 'hidden',
    ...shadows.md,
  },
  levelBadgeGradient: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  levelBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  displayName: {
    fontSize: 26,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 4,
  },
  username: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 20,
  },
  levelProgressContainer: {
    width: '100%',
    paddingHorizontal: 20,
  },
  levelProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  levelProgressLabel: {
    fontSize: 12,
    color: colors.text.secondary,
  },
  levelProgressValue: {
    fontSize: 12,
    color: colors.primary.neon,
    fontWeight: '600',
  },
  levelProgressBar: {
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  levelProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginTop: 24,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  statGradient: {
    padding: 14,
    alignItems: 'center',
  },
  statIconContainer: {
    marginBottom: 8,
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 10,
    color: colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  quickActions: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 12,
    marginTop: 20,
  },
  quickActionButton: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  quickActionGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  quickActionOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(129, 140, 248, 0.4)',
    borderRadius: 14,
    backgroundColor: 'rgba(129, 140, 248, 0.1)',
  },
  quickActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  quickActionTextOutline: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary.neon,
  },
  menuSection: {
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  menuSectionInner: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuLabel: {
    fontSize: 15,
    color: colors.text.primary,
  },
  menuItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  menuValue: {
    fontSize: 14,
    color: colors.text.secondary,
  },
  logoutButton: {
    marginHorizontal: 16,
    marginTop: 24,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  logoutInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 10,
  },
  logoutButtonText: {
    color: '#EF4444',
    fontSize: 16,
    fontWeight: '600',
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.text.muted,
    marginTop: 20,
  },
  // QR Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBlur: {
    borderRadius: 28,
    overflow: 'hidden',
    width: width - 48,
  },
  qrModalContent: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 28,
    overflow: 'hidden',
  },
  qrModalGradient: {
    padding: 24,
    alignItems: 'center',
  },
  qrCloseButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  qrHeader: {
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  qrAvatarSmall: {
    width: 56,
    height: 56,
    marginBottom: 12,
  },
  qrAvatarGradient: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrAvatarText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
  },
  qrDisplayName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text.primary,
    marginBottom: 2,
  },
  qrUsername: {
    fontSize: 14,
    color: colors.text.secondary,
  },
  qrCodeContainer: {
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 20,
    marginBottom: 16,
  },
  qrCodeBg: {
    padding: 16,
    backgroundColor: '#ffffff',
    borderRadius: 12,
  },
  qrInstruction: {
    fontSize: 14,
    color: colors.text.secondary,
    marginBottom: 20,
  },
  qrStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 24,
  },
  qrStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  qrStatValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text.primary,
  },
  qrStatLabel: {
    fontSize: 11,
    color: colors.text.secondary,
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  qrStatDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
});
