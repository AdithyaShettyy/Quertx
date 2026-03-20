import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';
import { io } from 'socket.io-client';
import useAuthStore from '../store/authStore';
import { colors, gradients, shadows } from '../theme';

const { width } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.1.39:3000';

export default function LeaderboardScreen() {
  const { user } = useAuthStore();
  const [leaderboard, setLeaderboard] = useState([]);
  const [userRank, setUserRank] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [socket, setSocket] = useState(null);

  // Initialize Socket.IO
  useEffect(() => {
    const socketInstance = io(API_URL, {
      transports: ['websocket', 'polling'],
    });

    socketInstance.on('connect', () => {
      console.log('✅ Connected to leaderboard socket');
      socketInstance.emit('subscribe_leaderboard', { type: 'global' });
    });

    socketInstance.on('leaderboard_updated', () => {
      fetchLeaderboard();
    });

    socketInstance.on('points_earned', (data) => {
      if (user && data.userId === user.id) {
        fetchUserRank();
      }
    });

    setSocket(socketInstance);

    return () => {
      if (socketInstance) {
        socketInstance.emit('unsubscribe_leaderboard', { type: 'global' });
        socketInstance.disconnect();
      }
    };
  }, []);

  // Fetch leaderboard data
  const fetchLeaderboard = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/leaderboard/global?limit=100`);
      const data = await response.json();
      if (data.success) {
        setLeaderboard(data.leaderboard);
      }
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Fetch user's rank
  const fetchUserRank = useCallback(async () => {
    if (!user) return;
    try {
      const response = await fetch(`${API_URL}/api/leaderboard/rank/${user.id}`);
      const data = await response.json();
      if (data.success) {
        setUserRank(data);
      }
    } catch (error) {
      console.error('Error fetching user rank:', error);
    }
  }, [user]);

  // Initial load
  useEffect(() => {
    fetchLeaderboard();
    fetchUserRank();
  }, [fetchLeaderboard, fetchUserRank]);

  // Handle refresh
  const onRefresh = () => {
    setRefreshing(true);
    fetchLeaderboard();
    fetchUserRank();
  };

  // Get podium data (top 3)
  const getPodiumData = () => {
    const top3 = leaderboard.slice(0, 3);
    // Reorder for podium display: 2nd, 1st, 3rd
    if (top3.length >= 3) {
      return [top3[1], top3[0], top3[2]];
    }
    return top3;
  };

  // Render header with gradient and stats
  const renderHeader = () => {
    const podiumData = getPodiumData();
    const totalPlayers = leaderboard.length;
    const topScore = leaderboard[0]?.totalPoints || 0;

    return (
      <View style={styles.headerContainer}>
        <StatusBar barStyle="light-content" />
        <LinearGradient
          colors={['#7c3aed', '#a855f7', '#c084fc']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.headerGradient}
        >
          {/* Title */}
          <View style={styles.topBar}>
            <View>
              <Text style={styles.greeting}>Leaderboard</Text>
              <Text style={styles.subtitle}>Compete with explorers worldwide</Text>
            </View>
            <View style={styles.globeContainer}>
              <Ionicons name="globe" size={28} color="#fff" />
            </View>
          </View>

          {/* Stats Row */}
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <LinearGradient
                colors={['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.1)']}
                style={styles.statGradient}
              >
                <Ionicons name="people" size={24} color="#fff" />
                <Text style={styles.statValue}>{totalPlayers}</Text>
                <Text style={styles.statLabel}>Players</Text>
              </LinearGradient>
            </View>
            <View style={styles.statCard}>
              <LinearGradient
                colors={['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.1)']}
                style={styles.statGradient}
              >
                <FontAwesome5 name="crown" size={22} color="#fbbf24" />
                <Text style={styles.statValue}>{topScore.toLocaleString()}</Text>
                <Text style={styles.statLabel}>Top Score</Text>
              </LinearGradient>
            </View>
            {userRank && (
              <View style={styles.statCard}>
                <LinearGradient
                  colors={['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.1)']}
                  style={styles.statGradient}
                >
                  <MaterialCommunityIcons name="podium" size={24} color="#fbbf24" />
                  <Text style={styles.statValue}>#{userRank.rank}</Text>
                  <Text style={styles.statLabel}>Your Rank</Text>
                </LinearGradient>
              </View>
            )}
            <View style={styles.statCard}>
              <LinearGradient
                colors={['rgba(255,255,255,0.2)', 'rgba(255,255,255,0.1)']}
                style={styles.statGradient}
              >
                <Ionicons name="star" size={24} color="#fbbf24" />
                <Text style={styles.statValue}>{user?.totalPoints?.toLocaleString() || 0}</Text>
                <Text style={styles.statLabel}>Your XP</Text>
              </LinearGradient>
            </View>
          </View>

          {/* Podium Section */}
          {podiumData.length >= 3 && (
            <View style={styles.podiumContainer}>
              {podiumData.map((player, index) => {
                const positions = [2, 1, 3]; // Order: 2nd, 1st, 3rd
                const position = positions[index];
                const heights = { 1: 100, 2: 75, 3: 60 };
                const colors = { 
                  1: ['#fbbf24', '#f59e0b'], 
                  2: ['#94a3b8', '#64748b'], 
                  3: ['#d97706', '#b45309'] 
                };
                const isCurrentUser = user && player.id === user.id;

                return (
                  <View key={player.id} style={styles.podiumItem}>
                    <View style={[
                      styles.podiumAvatar,
                      position === 1 && styles.firstPlaceAvatar,
                      isCurrentUser && styles.currentUserAvatar,
                    ]}>
                      {position === 1 && (
                        <View style={styles.crownContainer}>
                          <FontAwesome5 name="crown" size={16} color="#fbbf24" />
                        </View>
                      )}
                      <Text style={styles.podiumAvatarText}>
                        {(player.displayName || player.username)?.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.podiumName} numberOfLines={1}>
                      {player.displayName || player.username}
                    </Text>
                    <Text style={styles.podiumPoints}>
                      {player.totalPoints?.toLocaleString()} XP
                    </Text>
                    <LinearGradient
                      colors={colors[position]}
                      style={[styles.podiumBar, { height: heights[position] }]}
                    >
                      <Text style={styles.podiumPosition}>{position}</Text>
                    </LinearGradient>
                  </View>
                );
              })}
            </View>
          )}
        </LinearGradient>

        {/* Rankings Title */}
        <View style={styles.rankingsTitleContainer}>
          <View style={styles.rankingsTitleWrapper}>
            <MaterialCommunityIcons name="format-list-numbered" size={22} color="#7c3aed" />
            <Text style={styles.rankingsTitle}>All Rankings</Text>
          </View>
          <View style={styles.globalBadge}>
            <Ionicons name="globe-outline" size={14} color="#7c3aed" />
            <Text style={styles.globalBadgeText}>Global</Text>
          </View>
        </View>
      </View>
    );
  };

  // Render leaderboard item
  const renderLeaderboardItem = ({ item, index }) => {
    const isCurrentUser = user && item.id === user.id;
    const isTopThree = item.rank <= 3;

    const getRankConfig = (rank) => {
      switch (rank) {
        case 1:
          return { icon: 'trophy', color: '#fbbf24', bgColor: 'rgba(251, 191, 36, 0.15)' };
        case 2:
          return { icon: 'trophy', color: '#94a3b8', bgColor: 'rgba(148, 163, 184, 0.15)' };
        case 3:
          return { icon: 'trophy', color: '#d97706', bgColor: 'rgba(217, 119, 6, 0.15)' };
        default:
          return null;
      }
    };

    const rankConfig = getRankConfig(item.rank);

    return (
      <TouchableOpacity
        style={[
          styles.leaderboardItem,
          isCurrentUser && styles.currentUserItem,
          isTopThree && styles.topThreeItem,
        ]}
        activeOpacity={0.7}
      >
        {/* Rank */}
        <View style={[
          styles.rankContainer,
          rankConfig && { backgroundColor: rankConfig.bgColor }
        ]}>
          {rankConfig ? (
            <Ionicons name={rankConfig.icon} size={20} color={rankConfig.color} />
          ) : (
            <Text style={styles.rankText}>{item.rank}</Text>
          )}
        </View>

        {/* Avatar */}
        <View style={styles.avatarContainer}>
          <LinearGradient
            colors={isCurrentUser ? [colors.primary.start, colors.primary.end] : [colors.background.tertiary, colors.background.elevated]}
            style={styles.avatarGradient}
          >
            <Text style={[styles.avatarText, isCurrentUser && styles.currentUserAvatarText]}>
              {(item.displayName || item.username)?.charAt(0).toUpperCase()}
            </Text>
          </LinearGradient>
          {item.currentStreak > 0 && (
            <View style={styles.streakBadge}>
              <Ionicons name="flame" size={10} color="#fff" />
            </View>
          )}
        </View>

        {/* User Info */}
        <View style={styles.userInfo}>
          <Text style={[styles.username, isCurrentUser && styles.currentUserName]} numberOfLines={1}>
            {item.displayName || item.username}
            {isCurrentUser && <Text style={styles.youBadge}> (You)</Text>}
          </Text>
          <View style={styles.userStats}>
            <View style={styles.statBadge}>
              <Ionicons name="flash" size={12} color="#7c3aed" />
              <Text style={styles.statsText}>Lv.{item.level}</Text>
            </View>
            {item.currentStreak > 0 && (
              <View style={[styles.statBadge, styles.streakStatBadge]}>
                <Ionicons name="flame" size={12} color="#f97316" />
                <Text style={[styles.statsText, { color: '#f97316' }]}>{item.currentStreak}d</Text>
              </View>
            )}
          </View>
        </View>

        {/* Points */}
        <View style={styles.pointsContainer}>
          <LinearGradient
            colors={isCurrentUser ? [colors.primary.start, colors.primary.end] : [colors.background.elevated, colors.background.tertiary]}
            style={styles.pointsGradient}
          >
            <Text style={[styles.pointsText, isCurrentUser && styles.currentUserPoints]}>
              {item.totalPoints?.toLocaleString()}
            </Text>
            <Text style={[styles.pointsLabel, isCurrentUser && styles.currentUserPointsLabel]}>
              XP
            </Text>
          </LinearGradient>
        </View>
      </TouchableOpacity>
    );
  };

  // Empty state
  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <LinearGradient
        colors={[colors.background.tertiary, colors.background.secondary]}
        style={styles.emptyGradient}
      >
        <MaterialCommunityIcons name="trophy-outline" size={80} color="#a855f7" />
        <Text style={styles.emptyTitle}>No Rankings Yet</Text>
        <Text style={styles.emptySubtitle}>
          Be the first to complete quests and climb the leaderboard!
        </Text>
      </LinearGradient>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LinearGradient
          colors={[colors.background.primary, colors.background.tertiary]}
          style={StyleSheet.absoluteFillObject}
        />
        <ActivityIndicator size="large" color={colors.primary.neon} />
        <Text style={styles.loadingText}>Loading Rankings...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={leaderboard.slice(3)} // Skip top 3 as they're in podium
        renderItem={renderLeaderboardItem}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={leaderboard.length <= 3 ? null : renderEmptyState}
        contentContainerStyle={styles.listContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary.neon]}
            tintColor={colors.primary.neon}
          />
        }
      />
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
    backgroundColor: colors.background.primary,
  },
  loadingText: {
    color: colors.text.primary,
    marginTop: 16,
    fontSize: 16,
    fontWeight: '500',
  },
  listContainer: {
    paddingBottom: 100,
  },

  // Header Styles
  headerContainer: {
    backgroundColor: colors.background.primary,
  },
  headerGradient: {
    paddingTop: 50,
    paddingBottom: 30,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  greeting: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  globeContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Stats Styles
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    marginHorizontal: 4,
  },
  statGradient: {
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 6,
  },
  statLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },

  // Podium Styles
  podiumContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    marginTop: 10,
  },
  podiumItem: {
    alignItems: 'center',
    marginHorizontal: 12,
    flex: 1,
  },
  podiumAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  firstPlaceAvatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderColor: '#fbbf24',
    borderWidth: 4,
  },
  currentUserAvatar: {
    borderColor: '#fff',
    borderWidth: 4,
  },
  crownContainer: {
    position: 'absolute',
    top: -20,
  },
  podiumAvatarText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
  },
  podiumName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 2,
    maxWidth: 80,
    textAlign: 'center',
  },
  podiumPoints: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 8,
  },
  podiumBar: {
    width: '100%',
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: 10,
  },
  podiumPosition: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },

  // Rankings Title
  rankingsTitleContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginTop: -15,
    backgroundColor: colors.background.tertiary,
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  rankingsTitleWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rankingsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.text.primary,
  },
  globalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary.neon + '20',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  globalBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary.neon,
  },

  // Leaderboard Item Styles
  leaderboardItem: {
    backgroundColor: colors.background.tertiary,
    borderRadius: 16,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  currentUserItem: {
    backgroundColor: colors.primary.neon + '15',
    borderWidth: 2,
    borderColor: colors.primary.neon,
  },
  topThreeItem: {
    borderColor: colors.accent.gold + '40',
  },
  rankContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.background.elevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text.secondary,
  },
  avatarContainer: {
    marginRight: 12,
    position: 'relative',
  },
  avatarGradient: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text.secondary,
  },
  currentUserAvatarText: {
    color: '#fff',
  },
  streakBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#f97316',
    borderRadius: 8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.background.tertiary,
  },
  userInfo: {
    flex: 1,
  },
  username: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.primary,
    marginBottom: 4,
  },
  currentUserName: {
    color: colors.primary.neon,
  },
  youBadge: {
    color: colors.primary.light,
    fontWeight: '700',
  },
  userStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary.neon + '20',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 3,
  },
  streakStatBadge: {
    backgroundColor: '#f97316' + '20',
  },
  statsText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary.neon,
  },
  pointsContainer: {
    marginLeft: 8,
  },
  pointsGradient: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  pointsText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.text.primary,
  },
  currentUserPoints: {
    color: '#fff',
  },
  pointsLabel: {
    fontSize: 10,
    color: colors.text.muted,
    marginTop: 1,
  },
  currentUserPointsLabel: {
    color: 'rgba(255,255,255,0.8)',
  },

  // Empty State
  emptyContainer: {
    marginTop: 40,
    marginHorizontal: 16,
    borderRadius: 20,
    overflow: 'hidden',
  },
  emptyGradient: {
    padding: 40,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text.primary,
    marginTop: 20,
  },
  emptySubtitle: {
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: 8,
  },
});
