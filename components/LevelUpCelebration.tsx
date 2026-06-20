import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, Animated, Dimensions, Image } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { Star, Sparkles, Crown } from 'lucide-react-native';
import Colors from '../constants/colors';

interface LevelUpCelebrationProps {
  visible: boolean;
  userName: string;
  userAvatar: string;
  oldLevel: number;
  newLevel: number;
  onDismiss: () => void;
}

const { width, height } = Dimensions.get('window');

function LevelUpCelebration({ visible, userName, userAvatar, oldLevel, newLevel, onDismiss }: LevelUpCelebrationProps) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const shineAnim = useRef(new Animated.Value(0)).current;
  const particle1 = useRef(new Animated.Value(0)).current;
  const particle2 = useRef(new Animated.Value(0)).current;
  const particle3 = useRef(new Animated.Value(0)).current;
  const textSlide = useRef(new Animated.Value(50)).current;

  useEffect(() => {
    if (visible) {
      scaleAnim.setValue(0);
      rotateAnim.setValue(0);
      fadeAnim.setValue(0);
      shineAnim.setValue(0);
      particle1.setValue(0);
      particle2.setValue(0);
      particle3.setValue(0);
      textSlide.setValue(50);

      Animated.sequence([
        Animated.parallel([
          Animated.spring(scaleAnim, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }),
          Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(textSlide, { toValue: 0, duration: 500, useNativeDriver: true }),
          Animated.loop(
            Animated.timing(shineAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
          ),
          Animated.loop(
            Animated.sequence([
              Animated.timing(particle1, { toValue: 1, duration: 1500, useNativeDriver: true }),
              Animated.timing(particle1, { toValue: 0, duration: 1500, useNativeDriver: true }),
            ]),
          ),
          Animated.loop(
            Animated.sequence([
              Animated.timing(particle2, { toValue: 1, duration: 1800, useNativeDriver: true }),
              Animated.timing(particle2, { toValue: 0, duration: 1800, useNativeDriver: true }),
            ]),
          ),
          Animated.loop(
            Animated.sequence([
              Animated.timing(particle3, { toValue: 1, duration: 1200, useNativeDriver: true }),
              Animated.timing(particle3, { toValue: 0, duration: 1200, useNativeDriver: true }),
            ]),
          ),
        ]),
      ]).start();

      const timer = setTimeout(() => {
        Animated.timing(fadeAnim, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => {
          onDismiss();
        });
      }, 4500);

      return () => clearTimeout(timer);
    }
  }, [visible]);

  if (!visible) return null;

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const p1Y = particle1.interpolate({ inputRange: [0, 1], outputRange: [0, -80] });
  const p1X = particle1.interpolate({ inputRange: [0, 1], outputRange: [0, -40] });
  const p2Y = particle2.interpolate({ inputRange: [0, 1], outputRange: [0, -60] });
  const p2X = particle2.interpolate({ inputRange: [0, 1], outputRange: [0, 50] });
  const p3Y = particle3.interpolate({ inputRange: [0, 1], outputRange: [0, -90] });

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onDismiss}>
      <Animated.View style={[styles.overlay, { opacity: fadeAnim }]}>
        <LinearGradient
          colors={['rgba(26,10,48,0.95)', 'rgba(13,13,43,0.97)']}
          style={StyleSheet.absoluteFill}
        />

        <Animated.View style={[styles.particleWrap, { transform: [{ translateY: p1Y }, { translateX: p1X }] }]}>
          <Text style={styles.particleEmoji}>✨</Text>
        </Animated.View>
        <Animated.View style={[styles.particleWrap, styles.particle2, { transform: [{ translateY: p2Y }, { translateX: p2X }] }]}>
          <Text style={styles.particleEmoji}>🎉</Text>
        </Animated.View>
        <Animated.View style={[styles.particleWrap, styles.particle3, { transform: [{ translateY: p3Y }] }]}>
          <Text style={styles.particleEmoji}>⭐</Text>
        </Animated.View>

        <Animated.View style={[styles.content, { transform: [{ scale: scaleAnim }] }]}>
          <View style={styles.crownWrap}>
            <Crown size={42} color="#FFD700" fill="#FFD700" />
          </View>

          <Text style={styles.congratsText}>CONGRATULATIONS!</Text>

          <View style={styles.avatarSection}>
            <View style={styles.avatarGlow}>
              <View style={styles.avatarRing}>
                <Image source={{ uri: userAvatar }} style={styles.avatar} />
              </View>
            </View>
            <Text style={styles.userName}>{userName}</Text>
          </View>

          <Animated.View style={[styles.levelSection, { transform: [{ translateY: textSlide }] }]}>
            <Text style={styles.levelUpLabel}>LEVEL UP!</Text>
            <View style={styles.levelTransition}>
              <View style={styles.oldLevelWrap}>
                <Text style={styles.oldLevel}>{oldLevel}</Text>
              </View>
              <View style={styles.arrowWrap}>
                <Text style={styles.arrowEmoji}>➡️</Text>
              </View>
              <View style={styles.newLevelWrap}>
                <LinearGradient
                  colors={['#FFD700', '#FF9500']}
                  style={styles.newLevelGrad}
                >
                  <Text style={styles.newLevel}>{newLevel}</Text>
                </LinearGradient>
              </View>
            </View>
          </Animated.View>

          <View style={styles.rewardsRow}>
            <View style={styles.rewardChip}>
              <Text style={styles.rewardIcon}>💰</Text>
              <Text style={styles.rewardText}>+500 Coins</Text>
            </View>
            <View style={styles.rewardChip}>
              <Text style={styles.rewardIcon}>🎁</Text>
              <Text style={styles.rewardText}>New Frame</Text>
            </View>
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

export default React.memo(LevelUpCelebration);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  particleWrap: {
    position: 'absolute',
    top: height * 0.3,
    left: width * 0.2,
  },
  particle2: {
    top: height * 0.25,
    left: width * 0.7,
  },
  particle3: {
    top: height * 0.35,
    left: width * 0.5,
  },
  particleEmoji: {
    fontSize: 32,
  },
  content: {
    alignItems: 'center',
    gap: 14,
    width: '85%',
  },
  crownWrap: {
    marginBottom: 4,
  },
  congratsText: {
    fontSize: 26,
    fontWeight: '900' as const,
    color: '#FFD700',
    letterSpacing: 3,
    textShadowColor: 'rgba(255,215,0,0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  avatarSection: {
    alignItems: 'center',
    gap: 8,
  },
  avatarGlow: {
    padding: 4,
    borderRadius: 60,
    backgroundColor: 'rgba(255,215,0,0.15)',
  },
  avatarRing: {
    padding: 3,
    borderRadius: 56,
    borderWidth: 3,
    borderColor: '#FFD700',
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  userName: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  levelSection: {
    alignItems: 'center',
    gap: 10,
  },
  levelUpLabel: {
    fontSize: 16,
    fontWeight: '800' as const,
    color: '#FF2D55',
    letterSpacing: 4,
  },
  levelTransition: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  oldLevelWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.darkBorder,
  },
  oldLevel: {
    fontSize: 28,
    fontWeight: '900' as const,
    color: Colors.textMuted,
  },
  arrowWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowEmoji: {
    fontSize: 24,
  },
  newLevelWrap: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  newLevelGrad: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newLevel: {
    fontSize: 28,
    fontWeight: '900' as const,
    color: '#FFF',
  },
  rewardsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  rewardChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.2)',
  },
  rewardIcon: {
    fontSize: 18,
  },
  rewardText: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600' as const,
  },
});
