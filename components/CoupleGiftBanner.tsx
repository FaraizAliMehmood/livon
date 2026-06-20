import React, { useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, Animated, Dimensions, Modal, TouchableOpacity, Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

const { width } = Dimensions.get('window');

export interface CoupleGiftData {
  id: string;
  senderName: string;
  senderAvatar: string;
  receiverName: string;
  receiverAvatar: string;
  giftName: string;
  giftIcon: string;
  giftCount: number;
  giftPrice: number;
  totalValue: number;
}

interface CoupleGiftBannerProps {
  visible: boolean;
  data: CoupleGiftData | null;
  onDismiss: () => void;
}

function CoupleGiftBanner({ visible, data, onDismiss }: CoupleGiftBannerProps) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const heartBeatAnim = useRef(new Animated.Value(0.5)).current;
  const heartGlowAnim = useRef(new Animated.Value(0)).current;
  const leftAvatarAnim = useRef(new Animated.Value(0)).current;
  const rightAvatarAnim = useRef(new Animated.Value(0)).current;
  const ribbonAnim = useRef(new Animated.Value(0)).current;
  const sparkleAnim = useRef(new Animated.Value(0)).current;
  const bannerSlideAnim = useRef(new Animated.Value(60)).current;
  const bannerOpacity = useRef(new Animated.Value(0)).current;
  const particle1 = useRef(new Animated.Value(0)).current;
  const particle2 = useRef(new Animated.Value(0)).current;
  const particle3 = useRef(new Animated.Value(0)).current;
  const particle4 = useRef(new Animated.Value(0)).current;
  const nameOpacity = useRef(new Animated.Value(0)).current;
  const ringPulse = useRef(new Animated.Value(1)).current;

  const heartLoopRef = useRef<Animated.CompositeAnimation | null>(null);
  const glowLoopRef = useRef<Animated.CompositeAnimation | null>(null);
  const sparkleLoopRef = useRef<Animated.CompositeAnimation | null>(null);
  const ringLoopRef = useRef<Animated.CompositeAnimation | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const startAnimation = useCallback(() => {
    scaleAnim.setValue(0);
    opacityAnim.setValue(0);
    heartBeatAnim.setValue(0.5);
    heartGlowAnim.setValue(0);
    leftAvatarAnim.setValue(0);
    rightAvatarAnim.setValue(0);
    ribbonAnim.setValue(0);
    sparkleAnim.setValue(0);
    bannerSlideAnim.setValue(60);
    bannerOpacity.setValue(0);
    particle1.setValue(0);
    particle2.setValue(0);
    particle3.setValue(0);
    particle4.setValue(0);
    nameOpacity.setValue(0);
    ringPulse.setValue(1);

    Animated.sequence([
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, tension: 50, friction: 7, useNativeDriver: true }),
        Animated.timing(opacityAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.spring(heartBeatAnim, { toValue: 1, tension: 60, friction: 5, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(leftAvatarAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(rightAvatarAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(nameOpacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(ribbonAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(bannerSlideAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
        Animated.timing(bannerOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      ]),
    ]).start();

    Animated.stagger(300, [
      Animated.loop(Animated.sequence([
        Animated.timing(particle1, { toValue: 1, duration: 2200, useNativeDriver: true }),
        Animated.timing(particle1, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(particle2, { toValue: 1, duration: 2600, useNativeDriver: true }),
        Animated.timing(particle2, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(particle3, { toValue: 1, duration: 1900, useNativeDriver: true }),
        Animated.timing(particle3, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(particle4, { toValue: 1, duration: 2400, useNativeDriver: true }),
        Animated.timing(particle4, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])),
    ]).start();

    heartLoopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(heartBeatAnim, { toValue: 1.08, duration: 600, useNativeDriver: true }),
        Animated.timing(heartBeatAnim, { toValue: 0.96, duration: 600, useNativeDriver: true }),
      ])
    );
    setTimeout(() => heartLoopRef.current?.start(), 2000);

    glowLoopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(heartGlowAnim, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(heartGlowAnim, { toValue: 0.2, duration: 900, useNativeDriver: true }),
      ])
    );
    glowLoopRef.current.start();

    sparkleLoopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(sparkleAnim, { toValue: 0.3, duration: 700, useNativeDriver: true }),
      ])
    );
    sparkleLoopRef.current.start();

    ringLoopRef.current = Animated.loop(
      Animated.sequence([
        Animated.timing(ringPulse, { toValue: 1.12, duration: 1000, useNativeDriver: true }),
        Animated.timing(ringPulse, { toValue: 1, duration: 1000, useNativeDriver: true }),
      ])
    );
    ringLoopRef.current.start();

    timerRef.current = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacityAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 0.8, duration: 600, useNativeDriver: true }),
      ]).start(() => {
        heartLoopRef.current?.stop();
        glowLoopRef.current?.stop();
        sparkleLoopRef.current?.stop();
        ringLoopRef.current?.stop();
        onDismiss();
      });
    }, 7000);
  }, [scaleAnim, opacityAnim, heartBeatAnim, heartGlowAnim, leftAvatarAnim, rightAvatarAnim, ribbonAnim, sparkleAnim, bannerSlideAnim, bannerOpacity, particle1, particle2, particle3, particle4, nameOpacity, ringPulse, onDismiss]);

  useEffect(() => {
    if (visible && data) {
      startAnimation();
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      heartLoopRef.current?.stop();
      glowLoopRef.current?.stop();
      sparkleLoopRef.current?.stop();
      ringLoopRef.current?.stop();
    };
  }, [visible, data]);

  if (!visible || !data) return null;

  const HEART_SIZE = 180;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onDismiss}>
      <TouchableOpacity style={styles.overlay} onPress={onDismiss} activeOpacity={1}>
        <Animated.View style={[styles.container, {
          opacity: opacityAnim,
          transform: [{ scale: scaleAnim }],
        }]}>
          <LinearGradient
            colors={['#1a0a2e', '#2d1147', '#1a0a2e']}
            style={styles.background}
          >
            {[
              { anim: particle1, style: styles.sparkle1, emoji: '✨' },
              { anim: particle2, style: styles.sparkle2, emoji: '💖' },
              { anim: particle3, style: styles.sparkle3, emoji: '🌟' },
              { anim: particle4, style: styles.sparkle4, emoji: '💫' },
            ].map((p, i) => (
              <Animated.View key={i} style={[styles.sparkleFloat, p.style, {
                opacity: p.anim.interpolate({ inputRange: [0, 0.4, 0.7, 1], outputRange: [0, 1, 0.6, 0] }),
                transform: [
                  { translateY: p.anim.interpolate({ inputRange: [0, 1], outputRange: [0, -90] }) },
                  { translateX: p.anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, i % 2 === 0 ? 15 : -15, 0] }) },
                ],
              }]}>
                <Text style={styles.sparkleEmoji}>{p.emoji}</Text>
              </Animated.View>
            ))}

            <Animated.View style={{ opacity: sparkleAnim, marginBottom: 14 }}>
              <Text style={styles.topLabelText}>COUPLE GIFT</Text>
            </Animated.View>

            <Animated.View style={[styles.heartShellOuter, {
              transform: [{ scale: heartBeatAnim }],
            }]}>
              <Animated.View style={[styles.heartGlowRing, {
                opacity: heartGlowAnim.interpolate({ inputRange: [0, 1], outputRange: [0.15, 0.5] }),
                transform: [{ scale: ringPulse }],
              }]} />

              <View style={[styles.heartShape, { width: HEART_SIZE, height: HEART_SIZE }]}>
                <View style={[styles.heartLeftBulge, {
                  width: HEART_SIZE / 2 + 8,
                  height: HEART_SIZE / 2 + 8,
                  borderRadius: (HEART_SIZE / 2 + 8) / 2,
                  left: -4,
                  top: -HEART_SIZE * 0.1,
                }]} />
                <View style={[styles.heartRightBulge, {
                  width: HEART_SIZE / 2 + 8,
                  height: HEART_SIZE / 2 + 8,
                  borderRadius: (HEART_SIZE / 2 + 8) / 2,
                  right: -4,
                  top: -HEART_SIZE * 0.1,
                }]} />
                <View style={[styles.heartBottom, {
                  width: HEART_SIZE * 0.88,
                  height: HEART_SIZE * 0.88,
                  left: HEART_SIZE * 0.06,
                  top: HEART_SIZE * 0.15,
                }]} />

                <View style={styles.heartInnerContent}>
                  <Animated.View style={[styles.avatarInHeart, styles.avatarLeft, {
                    opacity: leftAvatarAnim,
                    transform: [{
                      scale: leftAvatarAnim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
                    }],
                  }]}>
                    <LinearGradient
                      colors={['#FF6BA0', '#FF2D85', '#E91E76']}
                      style={styles.avatarBorderGradient}
                    >
                      <View style={styles.avatarInnerWrap}>
                        <Image source={{ uri: data.senderAvatar }} style={styles.heartAvatar} />
                      </View>
                    </LinearGradient>
                  </Animated.View>

                  <Animated.View style={[styles.avatarInHeart, styles.avatarRight, {
                    opacity: rightAvatarAnim,
                    transform: [{
                      scale: rightAvatarAnim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
                    }],
                  }]}>
                    <LinearGradient
                      colors={['#64D2FF', '#5AC8FA', '#32ADE6']}
                      style={styles.avatarBorderGradient}
                    >
                      <View style={styles.avatarInnerWrap}>
                        <Image source={{ uri: data.receiverAvatar }} style={styles.heartAvatar} />
                      </View>
                    </LinearGradient>
                  </Animated.View>

                  <Animated.View style={[styles.miniHeartBadge, {
                    opacity: leftAvatarAnim,
                    transform: [{
                      scale: leftAvatarAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1.2] }),
                    }],
                  }]}>
                    <Text style={styles.miniHeartText}>{'<3'}</Text>
                  </Animated.View>
                </View>
              </View>

              <View style={styles.heartHighlight} />
            </Animated.View>

            <Animated.View style={[styles.namesRow, { opacity: nameOpacity }]}>
              <View style={styles.nameTag}>
                <View style={[styles.nameDot, { backgroundColor: '#FF69B4' }]} />
                <Text style={styles.nameText} numberOfLines={1}>{data.senderName}</Text>
              </View>
              <Text style={styles.nameLoveIcon}>{'<3'}</Text>
              <View style={styles.nameTag}>
                <View style={[styles.nameDot, { backgroundColor: '#5AC8FA' }]} />
                <Text style={styles.nameText} numberOfLines={1}>{data.receiverName}</Text>
              </View>
            </Animated.View>

            <Animated.View style={[styles.ribbonWrap, {
              opacity: ribbonAnim,
              transform: [{ scaleX: ribbonAnim }],
            }]}>
              <LinearGradient
                colors={['#FF2D85', '#FF6BA0', '#FF2D85']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.ribbon}
              >
                <Text style={styles.ribbonText}>True Love</Text>
              </LinearGradient>
            </Animated.View>

            <Animated.View style={[styles.giftInfoCard, {
              opacity: bannerOpacity,
              transform: [{ translateY: bannerSlideAnim }],
            }]}>
              <View style={styles.giftRow}>
                <Text style={styles.giftEmoji}>{data.giftIcon}</Text>
                <View style={styles.giftDetails}>
                  <Text style={styles.giftNameText}>{data.giftName}</Text>
                  <Text style={styles.giftCountText}>x{data.giftCount}</Text>
                </View>
                <View style={styles.giftValueTag}>
                  <Text style={styles.giftValueIcon}>{'coins'}</Text>
                  <Text style={styles.giftValueAmount}>{data.totalValue.toLocaleString()}</Text>
                </View>
              </View>
            </Animated.View>

            <Animated.View style={[styles.swanRow, { opacity: bannerOpacity }]}>
              <Text style={styles.swanEmoji}>{'~'}</Text>
              <Text style={styles.swanEmoji}>{'~'}</Text>
            </Animated.View>
          </LinearGradient>
        </Animated.View>
      </TouchableOpacity>
    </Modal>
  );
}

export default React.memo(CoupleGiftBanner);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: width * 0.88,
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: '#FF2D85',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.6,
    shadowRadius: 25,
    elevation: 24,
  },
  background: {
    paddingVertical: 30,
    paddingHorizontal: 20,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  sparkleFloat: {
    position: 'absolute',
    zIndex: 10,
  },
  sparkle1: { left: 25, top: 55 },
  sparkle2: { right: 30, top: 70 },
  sparkle3: { left: 50, bottom: 50 },
  sparkle4: { right: 50, bottom: 70 },
  sparkleEmoji: {
    fontSize: 18,
  },
  topLabelText: {
    color: '#FFD700',
    fontSize: 15,
    fontWeight: '900' as const,
    letterSpacing: 4,
    textShadowColor: 'rgba(255,215,0,0.6)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
    textAlign: 'center' as const,
  },
  heartShellOuter: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  heartGlowRing: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: '#FF2D85',
  },
  heartShape: {
    position: 'relative',
    overflow: 'hidden',
  },
  heartLeftBulge: {
    position: 'absolute',
    backgroundColor: '#E91E63',
    shadowColor: '#FF2D85',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 10,
  },
  heartRightBulge: {
    position: 'absolute',
    backgroundColor: '#E91E63',
    shadowColor: '#FF2D85',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 10,
  },
  heartBottom: {
    position: 'absolute',
    backgroundColor: '#E91E63',
    transform: [{ rotate: '45deg' }],
    borderRadius: 6,
  },
  heartInnerContent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
    gap: 4,
  },
  avatarInHeart: {
    zIndex: 6,
  },
  avatarLeft: {
    marginRight: -2,
  },
  avatarRight: {
    marginLeft: -2,
  },
  avatarBorderGradient: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  avatarInnerWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  heartAvatar: {
    width: '100%',
    height: '100%',
    borderRadius: 27,
  },
  miniHeartBadge: {
    position: 'absolute',
    bottom: 38,
    left: '50%',
    marginLeft: -12,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FF2D85',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
    zIndex: 10,
    shadowColor: '#FF2D85',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.6,
    shadowRadius: 4,
    elevation: 6,
  },
  miniHeartText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '900' as const,
  },
  heartHighlight: {
    position: 'absolute',
    top: 28,
    left: 52,
    width: 20,
    height: 14,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.25)',
    transform: [{ rotate: '-30deg' }],
  },
  namesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  nameTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    gap: 6,
    maxWidth: 120,
  },
  nameDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  nameText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  nameLoveIcon: {
    color: '#FF69B4',
    fontSize: 14,
    fontWeight: '900' as const,
  },
  ribbonWrap: {
    marginBottom: 14,
    width: '100%',
    alignItems: 'center',
  },
  ribbon: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 7,
    paddingHorizontal: 32,
    borderRadius: 20,
    shadowColor: '#FF2D85',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 8,
  },
  ribbonText: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '900' as const,
    letterSpacing: 1.5,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  giftInfoCard: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 16,
    padding: 14,
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(255,105,180,0.2)',
    marginBottom: 10,
  },
  giftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  giftEmoji: {
    fontSize: 34,
  },
  giftDetails: {
    flex: 1,
  },
  giftNameText: {
    color: '#FFD700',
    fontSize: 15,
    fontWeight: '800' as const,
  },
  giftCountText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    fontWeight: '600' as const,
    marginTop: 2,
  },
  giftValueTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  giftValueIcon: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  giftValueAmount: {
    color: '#FFD700',
    fontSize: 15,
    fontWeight: '900' as const,
  },
  swanRow: {
    flexDirection: 'row',
    gap: 6,
    opacity: 0.4,
  },
  swanEmoji: {
    fontSize: 22,
    color: '#FF69B4',
  },
});
