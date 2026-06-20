import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar,
  Dimensions, Animated, ScrollView, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ArrowLeft, Swords, Trophy, Clock, Flame,
  ChevronRight, Zap, Calendar,
  Eye, Ticket,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { mockPKChallengeBanners } from '../mocks/data';
import { useAdminSettings } from '../providers/AdminSettingsProvider';
import { PKChallengeBanner } from '../types';
import type { RootStackParamList } from '../types/navigation';

const { width } = Dimensions.get('window');
const BANNER_WIDTH = width - 32;
const BANNER_HEIGHT = 200;

type FilterTab = 'all' | 'upcoming' | 'live' | 'completed';
type PKChallengeNavigation = NativeStackNavigationProp<RootStackParamList, 'PKChallenge'>;

export default function PKChallengeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<PKChallengeNavigation>();
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const scrollX = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const { pkBanners, pkBannersInitialized } = useAdminSettings();

  const allBanners = useMemo((): PKChallengeBanner[] => {
    if (pkBannersInitialized && pkBanners.length > 0) {
      return [...pkBanners, ...mockPKChallengeBanners];
    }
    return mockPKChallengeBanners;
  }, [pkBanners, pkBannersInitialized]);

  const liveBanners = useMemo(() => allBanners.filter(b => b.status === 'live' && b.isActive), [allBanners]);
  const upcomingBanners = useMemo(() => allBanners.filter(b => b.status === 'upcoming' && b.isActive), [allBanners]);

  const filteredBanners = useMemo(() => {
    if (activeFilter === 'all') return allBanners.filter(b => b.isActive);
    return allBanners.filter(b => b.status === activeFilter && b.isActive);
  }, [allBanners, activeFilter]);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  const formatDate = useCallback((timestamp: number): string => {
    const d = new Date(timestamp);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }, []);

  const getStatusColor = useCallback((status: PKChallengeBanner['status']): string => {
    switch (status) {
      case 'live': return '#FF2D55';
      case 'upcoming': return '#0A84FF';
      case 'completed': return '#34C759';
      case 'cancelled': return '#8E8E93';
      default: return Colors.textMuted;
    }
  }, []);

  const getMatchTypeIcon = useCallback((type: PKChallengeBanner['matchType']): string => {
    switch (type) {
      case 'solo': return '⚔️';
      case 'team': return '👥';
      case 'tournament': return '🏆';
      default: return '⚔️';
    }
  }, []);

  const renderFeaturedBanner = useCallback(({ item, index }: { item: PKChallengeBanner; index: number }) => {
    const inputRange = [
      (index - 1) * (BANNER_WIDTH + 16),
      index * (BANNER_WIDTH + 16),
      (index + 1) * (BANNER_WIDTH + 16),
    ];
    const scale = scrollX.interpolate({
      inputRange,
      outputRange: [0.92, 1, 0.92],
      extrapolate: 'clamp',
    });
    const opacity = scrollX.interpolate({
      inputRange,
      outputRange: [0.6, 1, 0.6],
      extrapolate: 'clamp',
    });

    return (
      <Animated.View style={[styles.featuredCard, { transform: [{ scale }], opacity }]}>
        <TouchableOpacity activeOpacity={0.9} testID={`pk-banner-${item.id}`}>
          <Image source={{ uri: item.bannerImage }} style={styles.featuredImage} resizeMode="cover" />
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.85)']}
            style={styles.featuredOverlay}
          >
            {item.status === 'live' && (
              <Animated.View style={[styles.liveBadge, { transform: [{ scale: pulseAnim }] }]}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>LIVE NOW</Text>
              </Animated.View>
            )}
            {item.status === 'upcoming' && (
              <View style={styles.upcomingBadge}>
                <Clock size={10} color="#0A84FF" />
                <Text style={styles.upcomingText}>{formatDate(item.scheduledDate)}</Text>
              </View>
            )}

            <View style={styles.featuredPlayersRow}>
              <View style={styles.featuredPlayerWrap}>
                <View style={styles.featuredAvatarGlow}>
                  <Image source={{ uri: item.playerA.avatar }} style={styles.featuredAvatar} />
                </View>
                <Text style={styles.featuredPlayerName} numberOfLines={1}>{item.playerA.name}</Text>
                <Text style={styles.featuredPlayerLevel}>Lv.{item.playerA.level}</Text>
              </View>

              <View style={styles.featuredVsWrap}>
                <Zap size={22} color="#FFD700" fill="#FFD700" />
                <Text style={styles.featuredVsText}>VS</Text>
              </View>

              <View style={styles.featuredPlayerWrap}>
                <View style={[styles.featuredAvatarGlow, { borderColor: '#5AC8FA' }]}>
                  <Image source={{ uri: item.playerB.avatar }} style={styles.featuredAvatar} />
                </View>
                <Text style={styles.featuredPlayerName} numberOfLines={1}>{item.playerB.name}</Text>
                <Text style={styles.featuredPlayerLevel}>Lv.{item.playerB.level}</Text>
              </View>
            </View>

            <View style={styles.featuredBottom}>
              <Text style={styles.featuredTitle} numberOfLines={1}>{item.title}</Text>
              <View style={styles.featuredMetaRow}>
                <View style={styles.featuredMetaItem}>
                  <Trophy size={11} color="#FFD700" />
                  <Text style={styles.featuredMetaText}>{item.prizePool.toLocaleString()}</Text>
                </View>
                <View style={styles.featuredMetaItem}>
                  <Clock size={11} color={Colors.textSecondary} />
                  <Text style={styles.featuredMetaText}>{item.startTime} - {item.endTime}</Text>
                </View>
                <View style={styles.featuredMetaItem}>
                  <Text style={styles.featuredMetaText}>{getMatchTypeIcon(item.matchType)}</Text>
                  <Text style={styles.featuredMetaText}>{item.matchType}</Text>
                </View>
              </View>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    );
  }, [scrollX, pulseAnim, formatDate, getMatchTypeIcon]);

  const renderBannerCard = useCallback(({ item }: { item: PKChallengeBanner }) => {
    const statusColor = getStatusColor(item.status);
    return (
      <TouchableOpacity
        style={styles.bannerCard}
        activeOpacity={0.85}
        testID={`pk-challenge-card-${item.id}`}
      >
        <View style={styles.bannerCardLeft}>
          <Image source={{ uri: item.bannerImage }} style={styles.bannerCardImage} resizeMode="cover" />
          <View style={[styles.bannerStatusDot, { backgroundColor: statusColor }]} />
        </View>

        <View style={styles.bannerCardContent}>
          <View style={styles.bannerCardHeader}>
            <Text style={styles.bannerCardTitle} numberOfLines={1}>{item.title}</Text>
            <View style={[styles.bannerStatusPill, { backgroundColor: statusColor + '20' }]}>
              <Text style={[styles.bannerStatusText, { color: statusColor }]}>
                {item.status.toUpperCase()}
              </Text>
            </View>
          </View>

          <View style={styles.bannerCardPlayers}>
            <Image source={{ uri: item.playerA.avatar }} style={styles.bannerMiniAvatar} />
            <Swords size={10} color={Colors.textMuted} />
            <Image source={{ uri: item.playerB.avatar }} style={styles.bannerMiniAvatar} />
            <Text style={styles.bannerCardVsText}>
              {item.playerA.name} vs {item.playerB.name}
            </Text>
          </View>

          <View style={styles.bannerCardMeta}>
            <View style={styles.bannerCardMetaItem}>
              <Calendar size={10} color={Colors.textMuted} />
              <Text style={styles.bannerCardMetaText}>{formatDate(item.scheduledDate)}</Text>
            </View>
            <View style={styles.bannerCardMetaItem}>
              <Clock size={10} color={Colors.textMuted} />
              <Text style={styles.bannerCardMetaText}>{item.startTime}</Text>
            </View>
            <View style={styles.bannerCardMetaItem}>
              <Trophy size={10} color="#FFD700" />
              <Text style={styles.bannerCardMetaText}>{item.prizePool.toLocaleString()}</Text>
            </View>
          </View>

          <View style={styles.bannerCardTags}>
            {item.entryFee > 0 ? (
              <View style={styles.bannerTag}>
                <Ticket size={9} color="#FF9500" />
                <Text style={styles.bannerTagText}>{item.entryFee.toLocaleString()} entry</Text>
              </View>
            ) : (
              <View style={[styles.bannerTag, { backgroundColor: '#34C75918' }]}>
                <Text style={[styles.bannerTagText, { color: '#34C759' }]}>FREE</Text>
              </View>
            )}
            <View style={styles.bannerTag}>
              <Eye size={9} color={Colors.textMuted} />
              <Text style={styles.bannerTagText}>{(item.maxViewers / 1000).toFixed(0)}K max</Text>
            </View>
          </View>
        </View>

        <ChevronRight size={16} color={Colors.textMuted} />
      </TouchableOpacity>
    );
  }, [formatDate, getStatusColor]);

  const filters: { id: FilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: allBanners.filter(b => b.isActive).length },
    { id: 'live', label: 'Live', count: liveBanners.length },
    { id: 'upcoming', label: 'Upcoming', count: upcomingBanners.length },
    { id: 'completed', label: 'Past', count: allBanners.filter(b => b.status === 'completed').length },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#0A0A14', '#0F0A1E', '#0A0A14']} style={StyleSheet.absoluteFill} />

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} testID="pk-challenge-back">
          <ArrowLeft size={22} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Swords size={20} color="#FFD700" />
          <Text style={styles.headerTitle}>PK Challenge</Text>
        </View>
        <TouchableOpacity
          style={styles.headerRight}
          onPress={() => navigation.navigate('PKBattle')}
          testID="pk-challenge-battle-btn"
        >
          <Flame size={18} color="#FF2D55" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      >
        {liveBanners.length > 0 && (
          <View style={styles.liveSection}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <View style={styles.liveIndicator}>
                  <View style={styles.liveIndicatorDot} />
                </View>
                <Text style={styles.sectionTitle}>Live Battles</Text>
              </View>
              <Text style={styles.sectionCount}>{liveBanners.length} active</Text>
            </View>
          </View>
        )}

        {(liveBanners.length > 0 || upcomingBanners.length > 0) && (
          <View style={styles.featuredSection}>
            <Animated.FlatList
              data={[...liveBanners, ...upcomingBanners]}
              keyExtractor={(item) => item.id}
              horizontal
              pagingEnabled={false}
              snapToInterval={BANNER_WIDTH + 16}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16 }}
              onScroll={Animated.event(
                [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                { useNativeDriver: true }
              )}
              renderItem={renderFeaturedBanner}
              ItemSeparatorComponent={() => <View style={{ width: 16 }} />}
            />

            <View style={styles.dotIndicator}>
              {[...liveBanners, ...upcomingBanners].map((_, i) => {
                const inputRange = [
                  (i - 1) * (BANNER_WIDTH + 16),
                  i * (BANNER_WIDTH + 16),
                  (i + 1) * (BANNER_WIDTH + 16),
                ];
                const dotWidth = scrollX.interpolate({
                  inputRange,
                  outputRange: [6, 20, 6],
                  extrapolate: 'clamp',
                });
                const dotOpacity = scrollX.interpolate({
                  inputRange,
                  outputRange: [0.3, 1, 0.3],
                  extrapolate: 'clamp',
                });
                return (
                  <Animated.View
                    key={i}
                    style={[styles.dot, { width: dotWidth, opacity: dotOpacity }]}
                  />
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <LinearGradient colors={['rgba(255,45,85,0.12)', 'rgba(255,45,85,0.04)']} style={styles.statBoxGrad}>
              <Swords size={18} color="#FF2D55" />
              <Text style={styles.statValue}>{allBanners.filter(b => b.status === 'live').length}</Text>
              <Text style={styles.statLabel}>Live Now</Text>
            </LinearGradient>
          </View>
          <View style={styles.statBox}>
            <LinearGradient colors={['rgba(10,132,255,0.12)', 'rgba(10,132,255,0.04)']} style={styles.statBoxGrad}>
              <Calendar size={18} color="#0A84FF" />
              <Text style={styles.statValue}>{upcomingBanners.length}</Text>
              <Text style={styles.statLabel}>Upcoming</Text>
            </LinearGradient>
          </View>
          <View style={styles.statBox}>
            <LinearGradient colors={['rgba(255,215,0,0.12)', 'rgba(255,215,0,0.04)']} style={styles.statBoxGrad}>
              <Trophy size={18} color="#FFD700" />
              <Text style={styles.statValue}>
                {(allBanners.reduce((sum, b) => sum + b.prizePool, 0) / 1000000).toFixed(1)}M
              </Text>
              <Text style={styles.statLabel}>Total Prize</Text>
            </LinearGradient>
          </View>
        </View>

        <View style={styles.filterSection}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {filters.map(f => {
              const isActive = activeFilter === f.id;
              return (
                <TouchableOpacity
                  key={f.id}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => setActiveFilter(f.id)}
                  testID={`pk-filter-${f.id}`}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {f.label}
                  </Text>
                  <View style={[styles.filterCount, isActive && styles.filterCountActive]}>
                    <Text style={[styles.filterCountText, isActive && styles.filterCountTextActive]}>
                      {f.count}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.listSection}>
          <Text style={styles.listTitle}>All Challenges</Text>
          {filteredBanners.length === 0 ? (
            <View style={styles.emptyState}>
              <Swords size={40} color={Colors.textMuted} />
              <Text style={styles.emptyText}>No challenges found</Text>
              <Text style={styles.emptySubtext}>Check back later for new PK challenges</Text>
            </View>
          ) : (
            filteredBanners.map(banner => (
              <View key={banner.id}>
                {renderBannerCard({ item: banner })}
              </View>
            ))
          )}
        </View>

        <TouchableOpacity
          style={styles.joinBattleBtn}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('PKBattle')}
          testID="pk-join-battle"
        >
          <LinearGradient
            colors={['#FF2D55', '#FF6B8A']}
            style={styles.joinBattleGrad}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Swords size={20} color="#FFF" />
            <Text style={styles.joinBattleText}>Start PK Battle</Text>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A14',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: '#FFF',
    letterSpacing: 0.5,
  },
  headerRight: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,45,85,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  liveSection: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveIndicator: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255,45,85,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveIndicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF2D55',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#FFF',
  },
  sectionCount: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  featuredSection: {
    marginBottom: 20,
  },
  featuredCard: {
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
    borderRadius: 18,
    overflow: 'hidden',
  },
  featuredImage: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
  },
  featuredOverlay: {
    ...StyleSheet.absoluteFill,
    borderRadius: 18,
    justifyContent: 'flex-end',
    padding: 14,
  },
  liveBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,45,85,0.9)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFF',
  },
  liveText: {
    fontSize: 10,
    fontWeight: '800' as const,
    color: '#FFF',
    letterSpacing: 0.8,
  },
  upcomingBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(10,132,255,0.85)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  upcomingText: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: '#FFF',
  },
  featuredPlayersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 10,
  },
  featuredPlayerWrap: {
    alignItems: 'center',
    gap: 3,
  },
  featuredAvatarGlow: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    borderColor: '#FF2D55',
    padding: 2,
  },
  featuredAvatar: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
  },
  featuredPlayerName: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: '#FFF',
    maxWidth: 70,
    textAlign: 'center' as const,
  },
  featuredPlayerLevel: {
    fontSize: 9,
    color: Colors.textSecondary,
  },
  featuredVsWrap: {
    alignItems: 'center',
    gap: 2,
  },
  featuredVsText: {
    fontSize: 12,
    fontWeight: '900' as const,
    color: '#FFD700',
    letterSpacing: 2,
  },
  featuredBottom: {
    gap: 4,
  },
  featuredTitle: {
    fontSize: 15,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  featuredMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  featuredMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  featuredMetaText: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontWeight: '600' as const,
  },
  dotIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 12,
  },
  dot: {
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FF2D55',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 20,
  },
  statBox: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  statBoxGrad: {
    alignItems: 'center',
    paddingVertical: 14,
    gap: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  statLabel: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontWeight: '600' as const,
  },
  filterSection: {
    marginBottom: 16,
  },
  filterRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.darkCard,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  filterChipActive: {
    backgroundColor: 'rgba(255,45,85,0.12)',
    borderColor: '#FF2D55',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600' as const,
    color: Colors.textSecondary,
  },
  filterChipTextActive: {
    color: '#FF2D55',
  },
  filterCount: {
    backgroundColor: Colors.darkBorder,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
    minWidth: 20,
    alignItems: 'center',
  },
  filterCountActive: {
    backgroundColor: 'rgba(255,45,85,0.25)',
  },
  filterCountText: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: Colors.textMuted,
  },
  filterCountTextActive: {
    color: '#FF2D55',
  },
  listSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  listTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#FFF',
    marginBottom: 12,
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    gap: 10,
  },
  bannerCardLeft: {
    position: 'relative',
  },
  bannerCardImage: {
    width: 72,
    height: 72,
    borderRadius: 12,
  },
  bannerStatusDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Colors.darkCard,
  },
  bannerCardContent: {
    flex: 1,
    gap: 4,
  },
  bannerCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  bannerCardTitle: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: '#FFF',
    flex: 1,
  },
  bannerStatusPill: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  bannerStatusText: {
    fontSize: 8,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  bannerCardPlayers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  bannerMiniAvatar: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  bannerCardVsText: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontWeight: '500' as const,
  },
  bannerCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bannerCardMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  bannerCardMetaText: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '500' as const,
  },
  bannerCardTags: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bannerTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,149,0,0.1)',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  bannerTagText: {
    fontSize: 9,
    fontWeight: '600' as const,
    color: '#FF9500',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '600' as const,
    color: Colors.textSecondary,
  },
  emptySubtext: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  joinBattleBtn: {
    marginHorizontal: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  joinBattleGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    borderRadius: 16,
  },
  joinBattleText: {
    fontSize: 16,
    fontWeight: '800' as const,
    color: '#FFF',
    letterSpacing: 0.5,
  },
});
