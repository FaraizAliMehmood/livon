import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, Animated, Dimensions, TouchableOpacity, Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { Sparkles, ChevronRight } from 'lucide-react-native';
import LevelBadge from './LevelBadge';
import { GlobalGiftHeadline } from '../types';
import { mockGlobalGiftHeadlines } from '../mocks/data';

const { width } = Dimensions.get('window');

interface GlobalGiftBannerProps {
  onNewHeadline?: (headline: GlobalGiftHeadline) => void;
}

function GlobalGiftBanner({ onNewHeadline }: GlobalGiftBannerProps) {
  const [currentHeadline, setCurrentHeadline] = useState<GlobalGiftHeadline | null>(null);
  const slideXAnim = useRef(new Animated.Value(-width)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const marqueeAnim = useRef(new Animated.Value(0)).current;
  const queueRef = useRef<GlobalGiftHeadline[]>([...mockGlobalGiftHeadlines]);
  const isShowingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const glowLoopRef = useRef<Animated.CompositeAnimation | null>(null);
  const pulseLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  const showBanner = useCallback((headline: GlobalGiftHeadline) => {
    if (isShowingRef.current) return;
    isShowingRef.current = true;
    setCurrentHeadline(headline);
    onNewHeadline?.(headline);

    slideXAnim.setValue(-width);
    opacityAnim.setValue(0);
    scaleAnim.setValue(0.85);
    glowAnim.setValue(0);
    pulseAnim.setValue(1);
    marqueeAnim.setValue(0);

    Animated.sequence([
      Animated.parallel([
        Animated.spring(slideXAnim, {
          toValue: 0,
          tension: 65,
          friction: 9,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 350,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 80,
          friction: 7,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    Animated.timing(marqueeAnim, {
      toValue: 1,
      duration: 3000,
      useNativeDriver: true,
    }).start();

    glowLoopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0.2, duration: 800, useNativeDriver: true }),
      ])
    );
    glowLoopRef.current.start();

    pulseLoopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.03, duration: 600, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      ])
    );
    pulseLoopRef.current.start();

    timerRef.current = setTimeout(() => {
      Animated.parallel([
        Animated.timing(slideXAnim, {
          toValue: width + 50,
          duration: 450,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 350,
          useNativeDriver: true,
        }),
      ]).start(() => {
        isShowingRef.current = false;
        setCurrentHeadline(null);
        glowLoopRef.current?.stop();
        pulseLoopRef.current?.stop();
      });
    }, 5000);
  }, [slideXAnim, opacityAnim, scaleAnim, glowAnim, pulseAnim, marqueeAnim, onNewHeadline]);

  useEffect(() => {
    const initialDelay = setTimeout(() => {
      if (queueRef.current.length > 0) {
        const headline = queueRef.current.shift()!;
        showBanner(headline);
      }
    }, 3000);

    const interval = setInterval(() => {
      if (!isShowingRef.current && queueRef.current.length > 0) {
        const headline = queueRef.current.shift()!;
        showBanner(headline);
      } else if (queueRef.current.length === 0) {
        queueRef.current = [...mockGlobalGiftHeadlines].map(h => ({
          ...h,
          id: `${h.id}_${Date.now()}`,
          timestamp: Date.now(),
        }));
      }
    }, 8000 + Math.random() * 4000);

    return () => {
      clearTimeout(initialDelay);
      clearInterval(interval);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [showBanner]);

  if (!currentHeadline) return null;

  const isUltraLuxury = currentHeadline.giftPrice >= 10000;
  const isLuxury = currentHeadline.giftPrice >= 1000;

  const gradientColors = isUltraLuxury
    ? ['#FFD700', '#FF8C00', '#FF2D55'] as const
    : isLuxury
    ? ['#7B61FF', '#FF2D55', '#FF6B8A'] as const
    : ['#1E1045', '#2A1260', '#3A1880'] as const;

  const borderColor = isUltraLuxury ? '#FFD700' : isLuxury ? '#FF2D55' : '#7B61FF';

  const shimmerTranslate = marqueeAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-120, width],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: opacityAnim,
          transform: [
            { translateX: slideXAnim },
            { scale: Animated.multiply(scaleAnim, pulseAnim) },
          ],
        },
      ]}
    >
      <View style={[styles.bannerWrap, { borderColor }]}>
        <LinearGradient
          colors={[...gradientColors]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.bannerGrad}
        >
          <Animated.View
            style={[
              styles.glowOverlay,
              {
                opacity: glowAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 0.12],
                }),
              },
            ]}
          />

          <Animated.View
            style={[
              styles.shimmerStripe,
              {
                transform: [{ translateX: shimmerTranslate }],
              },
            ]}
          >
            <LinearGradient
              colors={['transparent', 'rgba(255,255,255,0.18)', 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.shimmerGrad}
            />
          </Animated.View>

          <View style={styles.topRow}>
            <View style={styles.headlineLabel}>
              <Sparkles size={6} color="#FFD700" />
              <Text style={styles.headlineLabelText}>
                {isUltraLuxury ? 'MEGA GIFT' : 'LUXURY GIFT'}
              </Text>
              <Sparkles size={6} color="#FFD700" />
            </View>
            <Text style={styles.roomLabel} numberOfLines={1}>
              in {currentHeadline.roomName}
            </Text>
          </View>

          <View style={styles.mainRow}>
            <View style={styles.userSection}>
              <View style={styles.avatarRing}>
                <Image
                  source={{ uri: currentHeadline.senderAvatar }}
                  style={styles.avatar}
                />
              </View>
              <View style={styles.lvBadgeWrap}>
                <LevelBadge level={currentHeadline.senderLevel} size="tiny" />
              </View>
            </View>

            <View style={styles.giftSection}>
              <Text style={styles.senderName} numberOfLines={1}>
                {currentHeadline.senderName}
              </Text>
              <View style={styles.giftRow}>
                <Text style={styles.sentLabel}>sent</Text>
                <Text style={styles.giftIcon}>{currentHeadline.giftIcon}</Text>
                <Text style={styles.giftName}>
                  {currentHeadline.giftName}
                  {currentHeadline.giftCount > 1 ? ` x${currentHeadline.giftCount}` : ''}
                </Text>
              </View>
              <Text style={styles.toLabel} numberOfLines={1}>
                to <Text style={styles.receiverName}>{currentHeadline.receiverName}</Text>
              </Text>
            </View>

            <View style={styles.receiverSection}>
              <View style={[styles.avatarRing, styles.receiverRing]}>
                <Image
                  source={{ uri: currentHeadline.receiverAvatar }}
                  style={styles.avatar}
                />
              </View>
            </View>

            <View style={styles.goBtn}>
              <ChevronRight size={9} color="#FFF" />
            </View>
          </View>

          {isUltraLuxury && (
            <View style={styles.priceTag}>
              <Text style={styles.priceIcon}>💰</Text>
              <Text style={styles.priceText}>
                {(currentHeadline.giftPrice * currentHeadline.giftCount).toLocaleString()}
              </Text>
            </View>
          )}
        </LinearGradient>
      </View>
    </Animated.View>
  );
}

export default React.memo(GlobalGiftBanner);

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: '15%' as unknown as number,
    right: '15%' as unknown as number,
    zIndex: 100,
  },
  bannerWrap: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#FF2D55',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  bannerGrad: {
    paddingVertical: 5,
    paddingHorizontal: 7,
    position: 'relative',
  },
  glowOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
  },
  shimmerStripe: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 40,
  },
  shimmerGrad: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  headlineLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  headlineLabelText: {
    color: '#FFD700',
    fontSize: 6,
    fontWeight: '900' as const,
    letterSpacing: 0.8,
  },
  roomLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 7,
    fontWeight: '500' as const,
    maxWidth: 80,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  userSection: {
    alignItems: 'center',
    position: 'relative',
  },
  avatarRing: {
    padding: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  receiverRing: {
    borderColor: '#FF2D55',
  },
  avatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  lvBadgeWrap: {
    position: 'absolute',
    bottom: -2,
  },
  giftSection: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  senderName: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '800' as const,
  },
  giftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  sentLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 7,
  },
  giftIcon: {
    fontSize: 12,
  },
  giftName: {
    color: '#FFD700',
    fontSize: 8,
    fontWeight: '800' as const,
  },
  toLabel: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 7,
  },
  receiverName: {
    color: '#FFF',
    fontWeight: '700' as const,
  },
  receiverSection: {
    alignItems: 'center',
  },
  goBtn: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 2,
    marginTop: 2,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  priceIcon: {
    fontSize: 7,
  },
  priceText: {
    color: '#FFD700',
    fontSize: 7,
    fontWeight: '800' as const,
  },
});
