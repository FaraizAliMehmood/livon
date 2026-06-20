import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Dimensions, Image } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Colors from '../constants/colors';
import { LevelUpEvent } from '../types';

interface LevelUpBannerProps {
  event: LevelUpEvent | null;
  onFinish: () => void;
}

const { width } = Dimensions.get('window');

function LevelUpBanner({ event, onFinish }: LevelUpBannerProps) {
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (event) {
      slideAnim.setValue(-100);
      opacityAnim.setValue(0);

      Animated.sequence([
        Animated.parallel([
          Animated.spring(slideAnim, { toValue: 0, friction: 6, tension: 50, useNativeDriver: true }),
          Animated.timing(opacityAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
        ]),
        Animated.loop(
          Animated.timing(shimmerAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
        ),
      ]).start();

      const timer = setTimeout(() => {
        Animated.parallel([
          Animated.timing(slideAnim, { toValue: -100, duration: 400, useNativeDriver: true }),
          Animated.timing(opacityAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
        ]).start(() => onFinish());
      }, 3500);

      return () => clearTimeout(timer);
    }
  }, [event]);

  if (!event) return null;

  const shimmerTranslate = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-width, width],
  });

  return (
    <Animated.View style={[styles.container, { transform: [{ translateY: slideAnim }], opacity: opacityAnim }]}>
      <LinearGradient
        colors={['rgba(255,215,0,0.15)', 'rgba(255,45,85,0.1)', 'rgba(255,215,0,0.15)']}
        style={styles.banner}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
      >
        <Animated.View style={[styles.shimmer, { transform: [{ translateX: shimmerTranslate }] }]}>
          <LinearGradient
            colors={['transparent', 'rgba(255,215,0,0.15)', 'transparent']}
            style={styles.shimmerGrad}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          />
        </Animated.View>

        <View style={styles.bannerContent}>
          <Text style={styles.sparkle}>🎉</Text>
          <Image source={{ uri: event.userAvatar }} style={styles.bannerAvatar} />
          <View style={styles.bannerTextWrap}>
            <Text style={styles.bannerName} numberOfLines={1}>{event.userName}</Text>
            <Text style={styles.bannerMsg}>
              Leveled up to <Text style={styles.bannerLevel}>Lv.{event.newLevel}</Text>!
            </Text>
          </View>
          <Text style={styles.sparkle}>✨</Text>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

export default React.memo(LevelUpBanner);

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    paddingHorizontal: 12,
  },
  banner: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.25)',
    overflow: 'hidden',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 80,
  },
  shimmerGrad: {
    flex: 1,
  },
  bannerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 8,
  },
  sparkle: {
    fontSize: 18,
  },
  bannerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  bannerTextWrap: {
    flex: 1,
    gap: 1,
  },
  bannerName: {
    color: '#FFD700',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  bannerMsg: {
    color: Colors.text,
    fontSize: 12,
  },
  bannerLevel: {
    color: '#FF2D55',
    fontWeight: '800' as const,
  },
});
