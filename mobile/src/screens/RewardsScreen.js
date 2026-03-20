import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  Alert,
  Modal,
  Platform,
  StatusBar,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import useAuthStore from '../store/authStore';
import api from '../lib/api';
import { colors } from '../theme';

const { width } = Dimensions.get('window');

// Fallback sample rewards
const FALLBACK_REWARDS = [
  {
    id: '1',
    title: '30% Off Restaurant Coupon',
    description: 'Get 30% off at partner restaurants in Mangalore',
    category: 'food',
    icon: 'restaurant',
    pointsCost: 500,
    originalValue: '₹500',
    discount: '30%',
    validUntil: '2025-03-31',
    terms: 'Valid at select partner restaurants.',
    featured: true,
    gradient: ['#f97316', '#fb923c'],
  },
  {
    id: '2',
    title: 'Free Coffee at Cafe Corner',
    description: 'Redeem for a free cappuccino or latte',
    category: 'food',
    icon: 'cafe',
    pointsCost: 150,
    originalValue: '₹180',
    discount: 'FREE',
    validUntil: '2025-02-28',
    terms: 'One per customer per day.',
    featured: false,
    gradient: ['#8b5cf6', '#a78bfa'],
  },
  {
    id: '3',
    title: '50% Off Hotel Booking',
    description: 'Half price on your next hotel stay in Karnataka',
    category: 'travel',
    icon: 'bed',
    pointsCost: 2000,
    originalValue: '₹3000',
    discount: '50%',
    validUntil: '2025-06-30',
    terms: 'Valid for stays up to 3 nights.',
    featured: true,
    gradient: ['#0ea5e9', '#38bdf8'],
  },
  {
    id: '4',
    title: 'Museum Entry Pass',
    description: 'Free entry to any museum in Mangalore',
    category: 'experience',
    icon: 'business',
    pointsCost: 300,
    originalValue: '₹200',
    discount: 'FREE',
    validUntil: '2025-04-30',
    terms: 'Valid for single entry.',
    featured: false,
    gradient: ['#10b981', '#34d399'],
  },
  {
    id: '5',
    title: 'Adventure Park Day Pass',
    description: 'Full day access to Water & Adventure Park',
    category: 'experience',
    icon: 'water',
    pointsCost: 800,
    originalValue: '₹1200',
    discount: '35%',
    validUntil: '2025-04-15',
    terms: 'Valid Mon-Thu only.',
    featured: true,
    gradient: ['#06b6d4', '#22d3ee'],
  },
  {
    id: '6',
    title: 'Shopping Mall Gift Card',
    description: '₹500 gift card for City Centre Mall',
    category: 'shopping',
    icon: 'cart',
    pointsCost: 1000,
    originalValue: '₹500',
    discount: '₹500',
    validUntil: '2025-06-30',
    terms: 'Valid at all stores.',
    featured: true,
    gradient: ['#6366f1', '#818cf8'],
  },
];

const CATEGORIES = [
  { id: 'all', label: 'All', icon: 'apps' },
  { id: 'featured', label: '⭐ Hot', icon: 'flame' },
  { id: 'food', label: 'Food', icon: 'restaurant' },
  { id: 'travel', label: 'Travel', icon: 'airplane' },
  { id: 'experience', label: 'Fun', icon: 'compass' },
  { id: 'shopping', label: 'Shop', icon: 'cart' },
];

const getCategoryGradient = (category) => {
  const gradients = {
    food: ['#f97316', '#fb923c'],
    travel: ['#0ea5e9', '#38bdf8'],
    experience: ['#10b981', '#34d399'],
    shopping: ['#6366f1', '#818cf8'],
    wellness: ['#ec4899', '#f472b6'],
    entertainment: ['#dc2626', '#ef4444'],
  };
  return gradients[category] || ['#7c3aed', '#a855f7'];
};

const getCategoryIcon = (category) => {
  const icons = {
    food: 'restaurant',
    travel: 'airplane',
    experience: 'compass',
    shopping: 'cart',
    wellness: 'leaf',
    entertainment: 'film',
  };
  return icons[category] || 'gift';
};

// Premium Reward Card
const RewardCard = React.memo(({ item, userPoints, isRedeemed, onRedeem }) => {
  const canAfford = userPoints >= item.pointsCost;
  
  return (
    <TouchableOpacity
      style={styles.rewardCard}
      onPress={() => !isRedeemed && onRedeem(item)}
      activeOpacity={isRedeemed ? 1 : 0.8}
    >
      {/* Card Glow Effect */}
      {item.featured && !isRedeemed && (
        <View style={[styles.cardGlow, { backgroundColor: item.gradient[0] }]} />
      )}
      
      {/* Left: Icon with Gradient */}
      <LinearGradient
        colors={isRedeemed ? ['#4b5563', '#374151'] : item.gradient}
        style={styles.iconContainer}
      >
        <Ionicons name={item.icon} size={24} color="#fff" />
        {item.featured && !isRedeemed && (
          <View style={styles.hotBadge}>
            <Text style={styles.hotBadgeText}>🔥</Text>
          </View>
        )}
      </LinearGradient>

      {/* Middle: Content */}
      <View style={styles.cardContent}>
        <Text style={[styles.cardTitle, isRedeemed && styles.textMuted]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.cardDescription} numberOfLines={1}>
          {item.description}
        </Text>
        
        {/* Value Tags */}
        <View style={styles.tagsRow}>
          <View style={[styles.discountTag, isRedeemed && styles.tagMuted]}>
            <Text style={styles.discountTagText}>{item.discount}</Text>
          </View>
          <Text style={styles.worthText}>Worth {item.originalValue}</Text>
        </View>
      </View>

      {/* Right: Action */}
      <View style={styles.cardAction}>
        {isRedeemed ? (
          <View style={styles.redeemedContainer}>
            <Ionicons name="checkmark-circle" size={24} color="#10b981" />
            <Text style={styles.redeemedText}>Done</Text>
          </View>
        ) : (
          <>
            <View style={styles.costContainer}>
              <FontAwesome5 name="coins" size={12} color={canAfford ? '#fbbf24' : '#6b7280'} />
              <Text style={[styles.costText, !canAfford && styles.costTextDisabled]}>
                {item.pointsCost}
              </Text>
            </View>
            <LinearGradient
              colors={canAfford ? item.gradient : ['#374151', '#4b5563']}
              style={styles.redeemBtn}
            >
              <Text style={styles.redeemBtnText}>
                {canAfford ? 'Get' : '🔒'}
              </Text>
            </LinearGradient>
          </>
        )}
      </View>
    </TouchableOpacity>
  );
});

// Featured Card (Large)
const FeaturedCard = React.memo(({ item, userPoints, isRedeemed, onRedeem }) => {
  const canAfford = userPoints >= item.pointsCost;
  
  return (
    <TouchableOpacity
      style={styles.featuredCard}
      onPress={() => !isRedeemed && onRedeem(item)}
      activeOpacity={0.9}
    >
      <LinearGradient
        colors={isRedeemed ? ['#374151', '#1f2937'] : item.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.featuredGradient}
      >
        {/* Hot Badge */}
        {!isRedeemed && (
          <View style={styles.featuredBadge}>
            <Text style={styles.featuredBadgeText}>🔥 HOT DEAL</Text>
          </View>
        )}
        
        {/* Icon */}
        <View style={styles.featuredIcon}>
          <Ionicons name={item.icon} size={32} color="#fff" />
        </View>
        
        {/* Content */}
        <Text style={styles.featuredTitle}>{item.title}</Text>
        <Text style={styles.featuredDescription} numberOfLines={2}>{item.description}</Text>
        
        {/* Bottom Row */}
        <View style={styles.featuredBottom}>
          <View style={styles.featuredDiscount}>
            <Text style={styles.featuredDiscountText}>{item.discount}</Text>
          </View>
          
          <View style={styles.featuredCost}>
            <FontAwesome5 name="coins" size={14} color="#fbbf24" />
            <Text style={styles.featuredCostText}>{item.pointsCost}</Text>
          </View>
        </View>
        
        {isRedeemed && (
          <View style={styles.featuredRedeemed}>
            <Ionicons name="checkmark-circle" size={20} color="#fff" />
            <Text style={styles.featuredRedeemedText}>Redeemed</Text>
          </View>
        )}
      </LinearGradient>
    </TouchableOpacity>
  );
});

export default function RewardsScreen() {
  const { user, updateUser } = useAuthStore();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedReward, setSelectedReward] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [rewards, setRewards] = useState([]);
  const [userRedemptions, setUserRedemptions] = useState([]);

  const userPoints = user?.totalPoints || 0;

  const fetchRewards = useCallback(async () => {
    try {
      const response = await api.get('/rewards');
      if (response.data && response.data.length > 0) {
        const mappedRewards = response.data.map(reward => ({
          ...reward,
          gradient: getCategoryGradient(reward.type || reward.category),
          icon: getCategoryIcon(reward.type || reward.category),
          category: reward.type || reward.category || 'experience',
          discount: reward.discountValue || reward.discount || 'DEAL',
          originalValue: reward.originalValue || `₹${reward.pointsCost}`,
          validUntil: reward.validUntil ? new Date(reward.validUntil).toISOString().split('T')[0] : '2025-12-31',
          terms: reward.terms || reward.description,
        }));
        setRewards(mappedRewards);
      } else {
        setRewards(FALLBACK_REWARDS);
      }
    } catch (error) {
      setRewards(FALLBACK_REWARDS);
    }
  }, []);

  const fetchUserRedemptions = useCallback(async () => {
    try {
      const response = await api.get('/rewards/my-redemptions');
      setUserRedemptions(response.data || []);
    } catch (error) {
      console.log('Failed to fetch redemptions');
    }
  }, []);

  const refreshUserProfile = useCallback(async () => {
    try {
      const response = await api.get('/auth/me');
      if (response.data) await updateUser(response.data);
    } catch (error) {}
  }, [updateUser]);

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await Promise.all([fetchRewards(), fetchUserRedemptions(), refreshUserProfile()]);
      setLoading(false);
    };
    loadData();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchRewards(), fetchUserRedemptions(), refreshUserProfile()]);
    setRefreshing(false);
  };

  const isRewardRedeemed = (rewardId) => {
    return userRedemptions.some(r => r.rewardId === rewardId && r.status === 'active');
  };

  const filteredRewards = rewards.filter(reward => {
    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'featured') return reward.featured;
    return reward.category === selectedCategory;
  });

  const featuredRewards = rewards.filter(r => r.featured && !isRewardRedeemed(r.id)).slice(0, 3);

  const handleRedeemReward = (reward) => {
    if (userPoints < reward.pointsCost) {
      Alert.alert(
        '🔒 Need More Points',
        `You need ${reward.pointsCost - userPoints} more points to unlock this reward.\n\nComplete more quests to earn points!`,
        [{ text: 'Got it!' }]
      );
      return;
    }
    setSelectedReward(reward);
    setShowModal(true);
  };

  const confirmRedeem = async () => {
    if (!selectedReward) return;
    setRedeeming(true);
    try {
      const response = await api.post(`/rewards/${selectedReward.id}/redeem`);
      if (response.data?.redemption) {
        setUserRedemptions(prev => [...prev, response.data.redemption]);
        await refreshUserProfile();
        Alert.alert(
          '🎉 Congratulations!',
          `You've unlocked "${selectedReward.title}"!\n\nCode: ${response.data.redemption.redemptionCode}`,
          [{ text: 'Awesome!' }]
        );
      }
    } catch (error) {
      Alert.alert('Oops!', error.response?.data?.error || 'Something went wrong', [{ text: 'OK' }]);
    } finally {
      setRedeeming(false);
      setShowModal(false);
      setSelectedReward(null);
    }
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <StatusBar barStyle="light-content" />
      
      {/* Premium Header */}
      <LinearGradient
        colors={['#7c3aed', '#a855f7', '#c084fc']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        {/* Top Row */}
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.headerTitle}>Rewards</Text>
            <Text style={styles.headerSubtitle}>Unlock amazing perks</Text>
          </View>
          
          {/* Points Badge */}
          <View style={styles.pointsBadge}>
            <LinearGradient
              colors={['rgba(251,191,36,0.3)', 'rgba(251,191,36,0.1)']}
              style={styles.pointsBadgeGradient}
            >
              <FontAwesome5 name="coins" size={18} color="#fbbf24" />
              <Text style={styles.pointsValue}>{userPoints}</Text>
              <Text style={styles.pointsLabel}>pts</Text>
            </LinearGradient>
          </View>
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <View style={styles.statIcon}>
              <Ionicons name="gift" size={18} color="#fff" />
            </View>
            <Text style={styles.statValue}>{rewards.length}</Text>
            <Text style={styles.statLabel}>Available</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <View style={styles.statIcon}>
              <Ionicons name="checkmark-done" size={18} color="#4ade80" />
            </View>
            <Text style={styles.statValue}>{userRedemptions.length}</Text>
            <Text style={styles.statLabel}>Unlocked</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <View style={styles.statIcon}>
              <Ionicons name="flame" size={18} color="#fb923c" />
            </View>
            <Text style={styles.statValue}>{featuredRewards.length}</Text>
            <Text style={styles.statLabel}>Hot Deals</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Featured Carousel */}
      {featuredRewards.length > 0 && (
        <View style={styles.featuredSection}>
          <Text style={styles.sectionTitle}>🔥 Hot Deals</Text>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.featuredList}
          >
            {featuredRewards.map(item => (
              <FeaturedCard
                key={item.id}
                item={item}
                userPoints={userPoints}
                isRedeemed={isRewardRedeemed(item.id)}
                onRedeem={handleRedeemReward}
              />
            ))}
          </ScrollView>
        </View>
      )}

      {/* Categories */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        style={styles.categoriesContainer}
        contentContainerStyle={styles.categoriesList}
      >
        {CATEGORIES.map(cat => (
          <TouchableOpacity
            key={cat.id}
            style={[
              styles.categoryPill,
              selectedCategory === cat.id && styles.categoryPillActive
            ]}
            onPress={() => setSelectedCategory(cat.id)}
          >
            <Ionicons 
              name={cat.icon} 
              size={14} 
              color={selectedCategory === cat.id ? '#fff' : colors.text.muted} 
            />
            <Text style={[
              styles.categoryText,
              selectedCategory === cat.id && styles.categoryTextActive
            ]}>
              {cat.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Text style={styles.sectionTitle}>All Rewards</Text>
    </View>
  );

  const renderEmpty = () => (
    <View style={styles.empty}>
      <MaterialCommunityIcons name="gift-off-outline" size={60} color={colors.text.muted} />
      <Text style={styles.emptyTitle}>No rewards here</Text>
      <Text style={styles.emptySubtitle}>Check other categories!</Text>
    </View>
  );

  const renderItem = useCallback(({ item }) => (
    <RewardCard
      item={item}
      userPoints={userPoints}
      isRedeemed={isRewardRedeemed(item.id)}
      onRedeem={handleRedeemReward}
    />
  ), [userPoints, userRedemptions]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LinearGradient
          colors={[colors.background.primary, colors.background.secondary]}
          style={StyleSheet.absoluteFillObject}
        />
        <ActivityIndicator size="large" color={colors.primary.neon} />
        <Text style={styles.loadingText}>Loading rewards...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[colors.background.primary, colors.background.secondary, colors.background.primary]}
        style={StyleSheet.absoluteFillObject}
      />
      
      <FlatList
        data={filteredRewards}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary.neon}
          />
        }
      />

      {/* Premium Modal */}
      <Modal
        visible={showModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedReward && (
              <>
                {/* Modal Header */}
                <LinearGradient
                  colors={selectedReward.gradient}
                  style={styles.modalHeader}
                >
                  <View style={styles.modalIcon}>
                    <Ionicons name={selectedReward.icon} size={40} color="#fff" />
                  </View>
                  <Text style={styles.modalTitle}>{selectedReward.title}</Text>
                  <View style={styles.modalDiscountBadge}>
                    <Text style={styles.modalDiscountText}>{selectedReward.discount}</Text>
                  </View>
                </LinearGradient>

                {/* Modal Body */}
                <View style={styles.modalBody}>
                  <Text style={styles.modalDescription}>{selectedReward.description}</Text>
                  
                  {/* Details */}
                  <View style={styles.modalDetails}>
                    <View style={styles.modalRow}>
                      <Text style={styles.modalLabel}>Cost</Text>
                      <View style={styles.modalCostBadge}>
                        <FontAwesome5 name="coins" size={14} color="#fbbf24" />
                        <Text style={styles.modalCostText}>{selectedReward.pointsCost}</Text>
                      </View>
                    </View>
                    <View style={styles.modalRow}>
                      <Text style={styles.modalLabel}>Your Balance</Text>
                      <Text style={styles.modalValue}>{userPoints} pts</Text>
                    </View>
                    <View style={styles.modalRow}>
                      <Text style={styles.modalLabel}>After Unlock</Text>
                      <Text style={[styles.modalValue, { color: '#10b981' }]}>
                        {userPoints - selectedReward.pointsCost} pts
                      </Text>
                    </View>
                    <View style={styles.modalRow}>
                      <Text style={styles.modalLabel}>Valid Until</Text>
                      <Text style={styles.modalValue}>{selectedReward.validUntil}</Text>
                    </View>
                  </View>

                  <Text style={styles.modalTerms}>
                    📋 {selectedReward.terms}
                  </Text>
                </View>

                {/* Modal Actions */}
                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setShowModal(false)}
                    disabled={redeeming}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={styles.confirmBtn}
                    onPress={confirmRedeem}
                    disabled={redeeming}
                  >
                    <LinearGradient
                      colors={redeeming ? ['#4b5563', '#374151'] : selectedReward.gradient}
                      style={styles.confirmBtnGradient}
                    >
                      {redeeming ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <>
                          <Ionicons name="gift" size={18} color="#fff" />
                          <Text style={styles.confirmBtnText}>Unlock Now</Text>
                        </>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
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
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: colors.text.secondary,
    marginTop: 12,
    fontSize: 14,
  },
  listContainer: {
    paddingBottom: Platform.OS === 'ios' ? 100 : 90,
  },

  // Header
  header: {
    marginBottom: 8,
  },
  headerGradient: {
    paddingTop: Platform.OS === 'ios' ? 50 : 30,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  pointsBadge: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  pointsBadgeGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
  },
  pointsValue: {
    fontSize: 22,
    fontWeight: '700',
    color: '#fff',
  },
  pointsLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    padding: 12,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statIcon: {
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
  },
  statLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.7)',
  },
  statDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginVertical: 4,
  },

  // Featured Section
  featuredSection: {
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.primary,
    marginLeft: 20,
    marginBottom: 12,
    marginTop: 8,
  },
  featuredList: {
    paddingHorizontal: 16,
    gap: 12,
  },
  featuredCard: {
    width: width * 0.7,
    marginRight: 12,
    borderRadius: 16,
    overflow: 'hidden',
  },
  featuredGradient: {
    padding: 16,
    minHeight: 160,
  },
  featuredBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 12,
  },
  featuredBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#fff',
  },
  featuredIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  featuredTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  featuredDescription: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 12,
  },
  featuredBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  featuredDiscount: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  featuredDiscountText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
  },
  featuredCost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  featuredCostText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  featuredRedeemed: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  featuredRedeemedText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },

  // Categories
  categoriesContainer: {
    marginTop: 16,
  },
  categoriesList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.background.tertiary,
    marginRight: 8,
    gap: 5,
  },
  categoryPillActive: {
    backgroundColor: colors.primary.neon,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.text.muted,
  },
  categoryTextActive: {
    color: '#fff',
  },

  // Reward Card
  rewardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 14,
    backgroundColor: colors.background.tertiary,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  cardGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hotBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
  },
  hotBadgeText: {
    fontSize: 12,
  },
  cardContent: {
    flex: 1,
    marginHorizontal: 12,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: 2,
  },
  textMuted: {
    color: colors.text.muted,
  },
  cardDescription: {
    fontSize: 11,
    color: colors.text.secondary,
    marginBottom: 6,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  discountTag: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagMuted: {
    backgroundColor: colors.background.elevated,
  },
  discountTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#10b981',
  },
  worthText: {
    fontSize: 10,
    color: colors.text.muted,
  },
  cardAction: {
    alignItems: 'center',
  },
  costContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  costText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text.primary,
  },
  costTextDisabled: {
    color: colors.text.muted,
  },
  redeemBtn: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 8,
  },
  redeemBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  redeemedContainer: {
    alignItems: 'center',
  },
  redeemedText: {
    fontSize: 10,
    color: '#10b981',
    marginTop: 2,
  },

  // Empty
  empty: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.primary,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.text.muted,
    marginTop: 4,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.background.secondary,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  modalHeader: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  modalIcon: {
    width: 70,
    height: 70,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 8,
  },
  modalDiscountBadge: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
  },
  modalDiscountText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  modalBody: {
    padding: 20,
  },
  modalDescription: {
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: 16,
  },
  modalDetails: {
    backgroundColor: colors.background.tertiary,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  modalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  modalLabel: {
    fontSize: 13,
    color: colors.text.secondary,
  },
  modalValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
  },
  modalCostBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalCostText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text.primary,
  },
  modalTerms: {
    fontSize: 11,
    color: colors.text.muted,
    fontStyle: 'italic',
  },
  modalActions: {
    flexDirection: 'row',
    padding: 20,
    paddingTop: 0,
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: colors.background.tertiary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  confirmBtn: {
    flex: 1.5,
    borderRadius: 12,
    overflow: 'hidden',
  },
  confirmBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
});
