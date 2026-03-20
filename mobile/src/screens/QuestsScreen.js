import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  TextInput,
  StatusBar,
  Platform,
  ScrollView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import * as Location from 'expo-location';
import api from '../lib/api';
import useAuthStore from '../store/authStore';
import { colors } from '../theme';

const { width } = Dimensions.get('window');

const TABS = [
  { id: 'all', label: 'All Quests', icon: 'compass' },
  { id: 'active', label: 'Active', icon: 'flash' },
  { id: 'completed', label: 'Completed', icon: 'trophy' },
];

const CATEGORIES = [
  { id: 'All', icon: 'apps', color: colors.primary.neon },
  { id: 'Temple', icon: 'home', color: '#f97316' },
  { id: 'Beach', icon: 'water', color: '#0ea5e9' },
  { id: 'Nature', icon: 'leaf', color: '#10b981' },
  { id: 'Heritage', icon: 'business', color: '#8b5cf6' },
];

// Simple Quest Card - No animations for performance
const QuestCard = React.memo(({ item, navigation, getQuestStatus, formatDistance }) => {
  const isCompleted = getQuestStatus(item.id) === 'completed';
  const isGestureQuest = item.gestureChallenge;
  const status = getQuestStatus(item.id);

  const getDifficultyColor = (difficulty) => {
    const configs = {
      easy: '#10b981',
      medium: '#f59e0b',
      hard: '#ef4444',
    };
    return configs[difficulty] || configs.medium;
  };

  const getStatusConfig = () => {
    const configs = {
      not_started: { color: colors.primary.neon, icon: 'play-circle', label: 'Start Quest' },
      active: { color: '#22d3ee', icon: 'hourglass', label: 'Continue' },
      pending: { color: '#f59e0b', icon: 'time', label: 'Pending' },
      completed: { color: '#10b981', icon: 'checkmark-circle', label: 'Completed' },
    };
    return configs[status] || configs.not_started;
  };

  const statusConfig = getStatusConfig();
  const difficultyColor = getDifficultyColor(item.difficulty);

  return (
    <TouchableOpacity
      style={styles.questCard}
      onPress={() => navigation.navigate('QuestDetail', { quest: item })}
      activeOpacity={0.7}
    >
      {/* Card Header */}
      <LinearGradient
        colors={isCompleted 
          ? ['#059669', '#10b981'] 
          : isGestureQuest 
            ? ['#7c3aed', '#a855f7']
            : ['#3b82f6', '#60a5fa']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.cardHeader}
      >
        {/* Top badges row */}
        <View style={styles.badgesRow}>
          {isCompleted && (
            <View style={styles.completedBadge}>
              <Ionicons name="checkmark-circle" size={12} color="#fff" />
              <Text style={styles.badgeText}>DONE</Text>
            </View>
          )}
          <View style={{ flex: 1 }} />
          <View style={[styles.difficultyBadge, { backgroundColor: difficultyColor }]}>
            <Text style={styles.badgeText}>{(item.difficulty || 'medium').toUpperCase()}</Text>
          </View>
        </View>

        {/* Quest info */}
        <View style={styles.questInfo}>
          <View style={styles.iconContainer}>
            <MaterialCommunityIcons 
              name={isCompleted ? 'check-decagram' : isGestureQuest ? 'hand-wave' : 'map-marker-radius'} 
              size={22} 
              color="#fff" 
            />
          </View>
          <View style={styles.questDetails}>
            <Text style={styles.questTitle} numberOfLines={1}>{item.title}</Text>
            <View style={styles.locationRow}>
              <Ionicons name="location" size={11} color="rgba(255,255,255,0.8)" />
              <Text style={styles.locationText} numberOfLines={1}>
                {item.poi?.name || 'Gesture Challenge'}
              </Text>
            </View>
          </View>
          {item.distance !== undefined && item.distance !== Infinity && (
            <View style={styles.distanceBadge}>
              <Text style={styles.distanceText}>{formatDistance(item.distance)}</Text>
            </View>
          )}
        </View>
      </LinearGradient>

      {/* Card Body */}
      <View style={styles.cardBody}>
        <Text style={styles.description} numberOfLines={2}>{item.description}</Text>
        
        {/* Stats row */}
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <FontAwesome5 name="star" size={12} color="#fbbf24" />
            <Text style={styles.statValue}>{item.basePoints || 100}</Text>
            <Text style={styles.statLabel}>XP</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Ionicons name="time" size={14} color="#818cf8" />
            <Text style={styles.statValue}>~30</Text>
            <Text style={styles.statLabel}>min</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <MaterialCommunityIcons 
              name={isGestureQuest ? 'hand-wave' : 'camera'} 
              size={14} 
              color="#ec4899" 
            />
            <Text style={styles.statValue}>{isGestureQuest ? 'Gesture' : 'Photo'}</Text>
          </View>
        </View>

        {/* Action button */}
        <TouchableOpacity
          style={[styles.actionButton, { backgroundColor: `${statusConfig.color}20` }]}
          onPress={() => navigation.navigate('QuestDetail', { quest: item })}
        >
          <Ionicons name={statusConfig.icon} size={18} color={statusConfig.color} />
          <Text style={[styles.actionText, { color: statusConfig.color }]}>{statusConfig.label}</Text>
          <Ionicons name="chevron-forward" size={16} color={statusConfig.color} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

export default function QuestsScreen({ navigation }) {
  const { user, token } = useAuthStore();
  const [quests, setQuests] = useState([]);
  const [userSubmissions, setUserSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [showSearch, setShowSearch] = useState(false);
  const [userLocation, setUserLocation] = useState(null);

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return Infinity;
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  const formatDistance = useCallback((distanceKm) => {
    if (distanceKm === Infinity || distanceKm === null) return '';
    if (distanceKm < 1) return `${Math.round(distanceKm * 1000)}m`;
    return `${distanceKm.toFixed(1)}km`;
  }, []);

  useEffect(() => {
    getUserLocation();
    fetchQuests();
    if (token) fetchUserSubmissions();
  }, [token]);

  const getUserLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const location = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced
        });
        setUserLocation({
          latitude: location.coords.latitude,
          longitude: location.coords.longitude
        });
      }
    } catch (error) {
      console.log('Location error:', error);
    }
  };

  const fetchQuests = async () => {
    try {
      const response = await api.get('/quests');
      setQuests(response.data || []);
    } catch (error) {
      console.error('Failed to fetch quests:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchUserSubmissions = async () => {
    if (!token) return;
    try {
      const response = await api.get('/submissions/my');
      setUserSubmissions(response.data || []);
    } catch (error) {
      if (error.response?.status !== 401) {
        console.error('Failed to fetch submissions:', error);
      }
    }
  };

  const getQuestStatus = useCallback((questId) => {
    const submission = userSubmissions.find(s => s.questId === questId);
    if (!submission) return 'not_started';
    const status = submission.verificationStatus || submission.status;
    if (status === 'approved') return 'completed';
    if (status === 'pending') return 'pending';
    return 'active';
  }, [userSubmissions]);

  const filteredQuests = useMemo(() => {
    let filtered = quests;

    if (activeTab === 'active') {
      filtered = quests.filter(q => {
        const status = getQuestStatus(q.id);
        return status === 'active' || status === 'pending';
      });
    } else if (activeTab === 'completed') {
      filtered = quests.filter(q => getQuestStatus(q.id) === 'completed');
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(q => 
        q.title?.toLowerCase().includes(query) ||
        q.description?.toLowerCase().includes(query)
      );
    }

    if (selectedCategory !== 'All') {
      filtered = filtered.filter(q => 
        q.poi?.category?.toLowerCase() === selectedCategory.toLowerCase()
      );
    }

    if (userLocation) {
      filtered = filtered.map(q => ({
        ...q,
        distance: calculateDistance(
          userLocation.latitude, userLocation.longitude,
          q.latitude || q.poi?.latitude, q.longitude || q.poi?.longitude
        )
      })).sort((a, b) => a.distance - b.distance);
    }

    return filtered;
  }, [quests, activeTab, searchQuery, selectedCategory, userLocation, getQuestStatus]);

  const stats = useMemo(() => ({
    total: quests.length,
    completed: quests.filter(q => getQuestStatus(q.id) === 'completed').length,
    active: quests.filter(q => ['active', 'pending'].includes(getQuestStatus(q.id))).length,
  }), [quests, getQuestStatus]);

  const renderHeader = () => (
    <View style={styles.header}>
      <StatusBar barStyle="light-content" />
      
      {/* Gradient Header */}
      <LinearGradient
        colors={['#1e3a8a', '#3b82f6', '#0ea5e9']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <View style={styles.topBar}>
          <View>
            <Text style={styles.title}>Quests</Text>
            <Text style={styles.subtitle}>{stats.total} adventures await</Text>
          </View>
          <TouchableOpacity 
            style={styles.searchBtn}
            onPress={() => setShowSearch(!showSearch)}
          >
            <Ionicons name={showSearch ? 'close' : 'search'} size={20} color="#fff" />
          </TouchableOpacity>
        </View>

        {showSearch && (
          <View style={styles.searchContainer}>
            <Ionicons name="search" size={18} color="#64748b" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search quests..."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
            />
          </View>
        )}

        {/* Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{stats.total}</Text>
            <Text style={styles.statName}>Total</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{stats.active}</Text>
            <Text style={styles.statName}>Active</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{stats.completed}</Text>
            <Text style={styles.statName}>Done</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Tabs */}
      <View style={styles.tabsContainer}>
        {TABS.map((tab) => (
          <TouchableOpacity
            key={tab.id}
            style={[styles.tab, activeTab === tab.id && styles.activeTab]}
            onPress={() => setActiveTab(tab.id)}
          >
            <Ionicons 
              name={tab.icon} 
              size={16} 
              color={activeTab === tab.id ? '#fff' : colors.text.muted} 
            />
            <Text style={[styles.tabText, activeTab === tab.id && styles.activeTabText]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Categories */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        style={styles.categories}
        contentContainerStyle={styles.categoriesList}
      >
        {CATEGORIES.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={[
              styles.category,
              selectedCategory === cat.id && { backgroundColor: cat.color }
            ]}
            onPress={() => setSelectedCategory(cat.id)}
          >
            <Ionicons 
              name={cat.icon} 
              size={14} 
              color={selectedCategory === cat.id ? '#fff' : colors.text.secondary} 
            />
            <Text style={[
              styles.categoryText,
              selectedCategory === cat.id && styles.activeCategoryText
            ]}>
              {cat.id}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderEmpty = () => (
    <View style={styles.empty}>
      <Ionicons name="compass-outline" size={48} color={colors.text.muted} />
      <Text style={styles.emptyTitle}>No Quests Found</Text>
      <Text style={styles.emptySubtitle}>
        {activeTab === 'completed' ? 'Complete some quests to see them here' : 'Try a different filter'}
      </Text>
    </View>
  );

  const renderItem = useCallback(({ item }) => (
    <QuestCard 
      item={item} 
      navigation={navigation}
      getQuestStatus={getQuestStatus}
      formatDistance={formatDistance}
    />
  ), [navigation, getQuestStatus, formatDistance]);

  const keyExtractor = useCallback((item) => item.id, []);

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={colors.primary.neon} />
        <Text style={styles.loadingText}>Loading quests...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredQuests}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={() => {
              setRefreshing(true);
              fetchQuests();
              if (token) fetchUserSubmissions();
            }}
            tintColor={colors.primary.neon}
          />
        }
        removeClippedSubviews={true}
        maxToRenderPerBatch={8}
        windowSize={10}
        initialNumToRender={6}
        getItemLayout={(data, index) => ({
          length: 220,
          offset: 220 * index,
          index,
        })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.primary,
  },
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background.primary,
  },
  loadingText: {
    color: colors.text.secondary,
    marginTop: 12,
    fontSize: 14,
  },
  list: {
    paddingBottom: Platform.OS === 'ios' ? 100 : 90,
  },
  
  // Header
  header: {
    backgroundColor: 'transparent',
  },
  headerGradient: {
    paddingTop: Platform.OS === 'ios' ? 50 : 30,
    paddingBottom: 20,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
  },
  subtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
  },
  searchBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 16,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#1e293b',
  },
  
  // Stats
  statsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  statName: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
  },
  
  // Tabs
  tabsContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    backgroundColor: colors.background.tertiary,
    borderRadius: 12,
    padding: 3,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    gap: 5,
  },
  activeTab: {
    backgroundColor: colors.primary.neon,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.text.muted,
  },
  activeTabText: {
    color: '#fff',
    fontWeight: '600',
  },
  
  // Categories
  categories: {
    marginTop: 12,
  },
  categoriesList: {
    paddingHorizontal: 16,
    gap: 8,
  },
  category: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.background.tertiary,
    marginRight: 8,
    gap: 5,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.text.secondary,
  },
  activeCategoryText: {
    color: '#fff',
  },
  
  // Quest Card
  questCard: {
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: colors.background.tertiary,
    overflow: 'hidden',
  },
  cardHeader: {
    padding: 14,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    gap: 4,
  },
  difficultyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#fff',
  },
  questInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  questDetails: {
    flex: 1,
  },
  questTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 3,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.75)',
  },
  distanceBadge: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  distanceText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#fff',
  },
  
  // Card Body
  cardBody: {
    padding: 14,
  },
  description: {
    fontSize: 13,
    color: colors.text.secondary,
    lineHeight: 18,
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.elevated,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  stat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  statValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
  },
  statLabel: {
    fontSize: 10,
    color: colors.text.muted,
  },
  statDivider: {
    width: 1,
    height: 20,
    backgroundColor: colors.border.subtle,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    gap: 6,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  
  // Empty
  empty: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text.primary,
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 13,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: 6,
  },
});
