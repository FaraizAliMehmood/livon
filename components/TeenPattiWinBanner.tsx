import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions } from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { Spade } from 'lucide-react-native';

const { width } = Dimensions.get('window');

export interface TeenPattiWinEvent {
  id: string;
  userName: string;
  userAvatar: string;
  coinsWon: number;
  timestamp: number;
}

interface TeenPattiWinBannerProps {
  wins: TeenPattiWinEvent[];
}

function TeenPattiWinBanner({ wins }: TeenPattiWinBannerProps) {
  const [currentWin, setCurrentWin] = useState<TeenPattiWinEvent | null>(null);
  const slideAnim = useRef(new Animated.Value(-200)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const isShowingRef = useRef(false);
  const queueRef = useRef<TeenPattiWinEvent[]>([]);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNext = useCallback(() => {
    if (isShowingRef.current || queueRef.current.length === 0) return;
    isShowingRef.current = true;
    const win = queueRef.current.shift()!;
    setCurrentWin(win);

    slideAnim.setValue(-200);
    opacityAnim.setValue(0);
    shimmerAnim.setValue(0);

    Animated.parallel([
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 70,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();

    Animated.timing(shimmerAnim, {
      toValue: 1,
      duration: 2000,
      useNativeDriver: true,
    }).start();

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
        setCurrentWin(null);
        setTimeout(() => showNext(), 300);
      });
    }, 3500);
  }, [slideAnim, opacityAnim, shimmerAnim]);

  useEffect(() => {
    if (wins.length === 0) return;
    const latest = wins[wins.length - 1];
    if (latest && latest.coinsWon > 0 && latest.coinsWon <= 50000) {
      queueRef.current.push(latest);
      if (!isShowingRef.current) {
        showNext();
      }
    }
  }, [wins, showNext]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!currentWin) return null;

  const shimmerX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-80, width],
  });

  const isHighWin = currentWin.coinsWon >= 10000;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: opacityAnim,
          transform: [{ translateX: slideAnim }],
        },
      ]}
    >
      <View style={[styles.bannerWrap, isHighWin && styles.bannerWrapHigh]}>
        <LinearGradient
          colors={isHighWin
            ? ['#B8860B', '#DAA520', '#FFD700'] as const
            : ['#1B5E20', '#2E7D32', '#388E3C'] as const
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.gradient}
        >
          <Animated.View
            style={[
              styles.shimmer,
              { transform: [{ translateX: shimmerX }] },
            ]}
          >
            <LinearGradient
              colors={['transparent', 'rgba(255,255,255,0.2)', 'transparent']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>

          <View style={styles.iconWrap}>
            <Spade size={10} color={isHighWin ? '#FFF8DC' : '#A5D6A7'} fill={isHighWin ? '#FFF8DC' : '#A5D6A7'} />
          </View>

          <View style={styles.textWrap}>
            <Text style={styles.userName} numberOfLines={1}>
              {currentWin.userName}
            </Text>
            <Text style={styles.wonText}> won </Text>
            <Text style={[styles.coinsText, isHighWin && styles.coinsTextHigh]}>
              🪙{currentWin.coinsWon.toLocaleString()}
            </Text>
            <Text style={styles.gameLabel}> in Teen Patti</Text>
          </View>

          {isHighWin && (
            <Text style={styles.fireEmoji}>🔥</Text>
          )}
        </LinearGradient>
      </View>
    </Animated.View>
  );
}

export default React.memo(TeenPattiWinBanner);

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 8,
    right: 8,
    zIndex: 180,
  },
  bannerWrap: {
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.15)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 4,
  },
  bannerWrapHigh: {
    borderColor: '#FFD700',
    shadowColor: '#FFD700',
    shadowOpacity: 0.3,
  },
  gradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 8,
    position: 'relative',
    overflow: 'hidden',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 30,
  },
  iconWrap: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  textWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
  },
  userName: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800' as const,
    maxWidth: 80,
  },
  wonText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 9,
    fontWeight: '500' as const,
  },
  coinsText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800' as const,
  },
  coinsTextHigh: {
    color: '#FFF8DC',
  },
  gameLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 9,
    fontWeight: '500' as const,
  },
  fireEmoji: {
    fontSize: 10,
    marginLeft: 4,
  },
});
