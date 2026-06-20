import React, { useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Dimensions, Animated, Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import { Clock, Trophy, Zap, ChevronRight } from 'lucide-react-native';
import Colors from '../constants/colors';
import { mockPKChallengeBanners } from '../mocks/data';
import { useAdminSettings } from '../providers/AdminSettingsProvider';
import { PKChallengeBanner } from '../types';
import type { RootStackParamList } from '../types/navigation';

const { width } = Dimensions.get('window');
const BANNER_WIDTH = width - 32;
const BANNER_HEIGHT = 170;
const MAX_DOT_WIDTH = 18;
const MIN_DOT_WIDTH = 6;

type EventsBannerNavigation = NativeStackNavigationProp<RootStackParamList>;

function EventsBanner() {
  const navigation = useNavigation<EventsBannerNavigation>();
  const scrollX = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const { pkBanners, pkBannersInitialized } = useAdminSettings();

  const eventBanners = useMemo((): PKChallengeBanner[] => {
    const allBanners = pkBannersInitialized && pkBanners.length > 0
      ? [...pkBanners, ...mockPKChallengeBanners]
      : mockPKChallengeBanners;

    return allBanners.filter(
      b => b.isActive && (b.status === 'live' || b.status === 'upcoming'),
    );
  }, [pkBanners, pkBannersInitialized]);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 1000, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  const formatDate = useCallback((timestamp: number): string => {
    const d = new Date(timestamp);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }, []);

  const renderBanner = useCallback(({ item, index }: { item: PKChallengeBanner; index: number }) => {
    const inputRange = [
      (index - 1) * (BANNER_WIDTH + 12),
      index * (BANNER_WIDTH + 12),
      (index + 1) * (BANNER_WIDTH + 12),
    ];
    const scale = scrollX.interpolate({
      inputRange,
      outputRange: [0.94, 1, 0.94],
      extrapolate: 'clamp',
    });
    const opacity = scrollX.interpolate({
      inputRange,
      outputRange: [0.7, 1, 0.7],
      extrapolate: 'clamp',
    });

    return (
      <Animated.View style={[styles.bannerCard, { transform: [{ scale }], opacity }]}>
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => navigation.navigate('PKChallenge')}
          testID={`events-banner-${item.id}`}
        >
          <Image source={{ uri: item.bannerImage }} style={styles.bannerImage} resizeMode="cover" />
          <LinearGradient
            colors={['transparent', 'rgba(0,0,0,0.88)']}
            style={styles.bannerOverlay}
          >
            {item.status === 'live' ? (
              <Animated.View style={[styles.liveBadge, { transform: [{ scale: pulseAnim }] }]}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>LIVE</Text>
              </Animated.View>
            ) : (
              <View style={styles.upcomingBadge}>
                <Clock size={10} color="#0A84FF" />
                <Text style={styles.upcomingText}>{formatDate(item.scheduledDate)}</Text>
              </View>
            )}

            <Text style={styles.bannerTitle} numberOfLines={1}>{item.title}</Text>
            <View style={styles.bannerMeta}>
              <View style={styles.metaItem}>
                <Trophy size={11} color="#FFD700" />
                <Text style={styles.metaText}>{item.prizePool.toLocaleString()}</Text>
              </View>
              <View style={styles.metaItem}>
                <Zap size={11} color="#FFD700" fill="#FFD700" />
                <Text style={styles.metaText}>
                  {item.playerA.name.split(' ')[0]} vs {item.playerB.name.split(' ')[0]}
                </Text>
              </View>
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    );
  }, [scrollX, pulseAnim, formatDate, navigation]);

  if (eventBanners.length === 0) return null;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Events</Text>
        <TouchableOpacity
          style={styles.seeAllBtn}
          onPress={() => navigation.navigate('PKChallenge')}
          testID="events-banner-see-all"
        >
          <Text style={styles.seeAllText}>See All</Text>
          <ChevronRight size={14} color="#FF2D55" />
        </TouchableOpacity>
      </View>

      <Animated.FlatList
        data={eventBanners}
        keyExtractor={item => item.id}
        horizontal
        snapToInterval={BANNER_WIDTH + 12}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: true },
        )}
        renderItem={renderBanner}
        ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
      />

      {eventBanners.length > 1 && (
        <View style={styles.dots}>
          {eventBanners.map((_, i) => {
            const inputRange = [
              (i - 1) * (BANNER_WIDTH + 12),
              i * (BANNER_WIDTH + 12),
              (i + 1) * (BANNER_WIDTH + 12),
            ];
            const dotScale = scrollX.interpolate({
              inputRange,
              outputRange: [MIN_DOT_WIDTH / MAX_DOT_WIDTH, 1, MIN_DOT_WIDTH / MAX_DOT_WIDTH],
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
                style={[
                  styles.dot,
                  {
                    width: MAX_DOT_WIDTH,
                    opacity: dotOpacity,
                    transform: [{ scaleX: dotScale }],
                  },
                ]}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}

export default React.memo(EventsBanner);

const styles = StyleSheet.create({
  container: {
    marginTop: 16,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    color: '#FF2D55',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  bannerCard: {
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
    borderRadius: 16,
    overflow: 'hidden',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  bannerOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    padding: 14,
  },
  liveBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,45,85,0.9)',
    borderRadius: 8,
    paddingHorizontal: 8,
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
    letterSpacing: 0.6,
  },
  upcomingBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(10,132,255,0.2)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 0.5,
    borderColor: 'rgba(10,132,255,0.4)',
  },
  upcomingText: {
    fontSize: 10,
    fontWeight: '700' as const,
    color: '#5AC8FA',
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '800' as const,
    color: '#FFF',
    marginBottom: 6,
  },
  bannerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '600' as const,
    color: 'rgba(255,255,255,0.85)',
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 10,
  },
  dot: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF2D55',
  },
});
