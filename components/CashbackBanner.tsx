import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, Animated, Dimensions, TouchableOpacity,
} from 'react-native';

import { LinearGradient } from 'react-native-linear-gradient';
import { Coins, ChevronRight, Clock } from 'lucide-react-native';
import Colors from '../constants/colors';
import { CashbackBag } from '../types';
import { mockActiveCashback, mockUsers } from '../mocks/data';

const { width } = Dimensions.get('window');

interface CashbackBannerProps {
  onTap?: (cashback: CashbackBag) => void;
}

function CashbackBanner({ onTap }: CashbackBannerProps) {
  const [activeCashback, setActiveCashback] = useState<CashbackBag | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(30);
  const slideAnim = useRef(new Animated.Value(-width)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const isShowingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showBanner = useCallback((cashback: CashbackBag) => {
    if (isShowingRef.current) return;
    isShowingRef.current = true;
    setActiveCashback(cashback);
    setTimeLeft(cashback.timeRemaining);

    slideAnim.setValue(-width);
    opacityAnim.setValue(0);

    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 65,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.02, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    pulseLoop.start();

    Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: 2500,
        useNativeDriver: true,
      })
    ).start();

    timerRef.current = setTimeout(() => {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: width + 50,
          duration: 400,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => {
        isShowingRef.current = false;
        setActiveCashback(null);
        pulseLoop.stop();
      });
    }, 30000);
  }, []);

  useEffect(() => {
    const delay = setTimeout(() => {
      const randomSender = mockUsers[Math.floor(Math.random() * mockUsers.length)];
      const cashback: CashbackBag = {
        ...mockActiveCashback,
        id: `cb_${Date.now()}`,
        senderName: randomSender.name,
        senderAvatar: randomSender.avatar,
        senderLevel: randomSender.level,
        senderId: randomSender.id,
        createdAt: Date.now(),
      };
      showBanner(cashback);
    }, 12000);

    return () => {
      clearTimeout(delay);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [showBanner]);

  useEffect(() => {
    if (!activeCashback) return;
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 0) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [activeCashback]);

  if (!activeCashback) return null;

  const shimmerX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-100, width],
  });

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: opacityAnim,
          transform: [
            { translateX: slideAnim },
            { scale: pulseAnim },
          ],
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onTap?.(activeCashback)}
      >
        <View style={styles.bannerWrap}>
          <LinearGradient
            colors={['#B8860B', '#DAA520', '#FFD700']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.bannerGrad}
          >
            <Animated.View
              style={[
                styles.shimmer,
                { transform: [{ translateX: shimmerX }] },
              ]}
            >
              <LinearGradient
                colors={['transparent', 'rgba(255,255,255,0.25)', 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.shimmerInner}
              />
            </Animated.View>

            <View style={styles.mainRow}>
              <View style={styles.bagIconWrap}>
                <Text style={styles.bagEmoji}>💰</Text>
              </View>

              <View style={styles.infoSection}>
                <View style={styles.topLine}>
                  <Text style={styles.cashbackLabel}>CASHBACK</Text>
                  {activeCashback.type === 'global' && (
                    <View style={styles.globalTag}>
                      <Text style={styles.globalTagText}>🌍 ALL</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.senderText} numberOfLines={1}>
                  <Text style={styles.senderBold}>{activeCashback.senderName}</Text>
                  {' in '}
                  <Text style={styles.roomBold}>{activeCashback.roomName}</Text>
                </Text>
                <View style={styles.coinLine}>
                  <Coins size={10} color="#3D2400" />
                  <Text style={styles.coinAmount}>{activeCashback.totalCoins.toLocaleString()}</Text>
                </View>
              </View>

              <View style={styles.rightSection}>
                <View style={styles.timerBadge}>
                  <Clock size={9} color={timeLeft <= 5 ? '#FF3B30' : '#3D2400'} />
                  <Text style={[styles.timerText, timeLeft <= 5 && styles.timerUrgent]}>{timeLeft}s</Text>
                </View>
                <View style={styles.goArrow}>
                  <ChevronRight size={12} color="#3D2400" />
                </View>
              </View>
            </View>
          </LinearGradient>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default React.memo(CashbackBanner);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 10,
    zIndex: 150,
  },
  bannerWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.5)',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  bannerGrad: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    position: 'relative',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 50,
  },
  shimmerInner: {
    flex: 1,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bagIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(61,36,0,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bagEmoji: {
    fontSize: 20,
  },
  infoSection: {
    flex: 1,
    gap: 1,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  cashbackLabel: {
    color: '#3D2400',
    fontSize: 9,
    fontWeight: '900' as const,
    letterSpacing: 1,
  },
  globalTag: {
    backgroundColor: 'rgba(61,36,0,0.15)',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  globalTagText: {
    color: '#3D2400',
    fontSize: 8,
    fontWeight: '700' as const,
  },
  senderText: {
    color: '#5D3A00',
    fontSize: 11,
  },
  senderBold: {
    fontWeight: '700' as const,
    color: '#3D2400',
  },
  roomBold: {
    fontWeight: '700' as const,
    color: '#3D2400',
  },
  coinLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  coinAmount: {
    color: '#3D2400',
    fontSize: 12,
    fontWeight: '800' as const,
  },
  rightSection: {
    alignItems: 'center',
    gap: 4,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(61,36,0,0.12)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  timerText: {
    color: '#3D2400',
    fontSize: 11,
    fontWeight: '800' as const,
  },
  timerUrgent: {
    color: '#FF3B30',
  },
  goArrow: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(61,36,0,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
