import React, { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import { View, Text, StyleSheet, Animated, useWindowDimensions, Platform, Image } from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { SvgaPlayer as RNSvgaPlayer } from '@jayming/svga-player-rn';
import Sound from 'react-native-nitro-sound';
import { resolveSvgaPlaybackUrl } from '../lib/gift-assets';

const PARTICLE_COUNT = 24;
const SPARKLE_COUNT = 16;
const RING_COUNT = 3;

interface FullScreenGiftAnimationProps {
  visible: boolean;
  giftIcon: string;
  giftName: string;
  senderName: string;
  count: number;
  pngUrl?: string;
  svgaUrl?: string;
  animationFileName?: string;
  soundUrl?: string;
  onFinish: () => void;
}

interface Particle {
  x: Animated.Value;
  y: Animated.Value;
  opacity: Animated.Value;
  scale: Animated.Value;
  rotation: Animated.Value;
  color: string;
  size: number;
  startAngle: number;
  radius: number;
  emoji: string;
}

interface Sparkle {
  baseX: number;
  baseY: number;
  opacity: Animated.Value;
  scale: Animated.Value;
  delay: number;
}

type AnimType = 'svga' | 'image' | 'none';

function isPlayableUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://') || url.startsWith('file://') || url.startsWith('content://') || url.startsWith('blob:') || url.startsWith('data:');
}

function getAnimationType(url?: string, fileName?: string): AnimType {
  if (!url || url.length === 0) return 'none';
  if (!isPlayableUrl(url)) return 'none';
  if (url.includes('example.com')) return 'none';
  const lower = `${url.toLowerCase().split('?')[0]} ${fileName?.toLowerCase() ?? ''}`;
  if (lower.includes('.gif') || lower.includes('.webp') || lower.includes('.apng') || lower.includes('.png')) {
    return 'image';
  }
  return 'svga';
}

function FullScreenGiftAnimation({ visible, giftIcon, giftName, senderName, count, pngUrl, svgaUrl, animationFileName, soundUrl, onFinish }: FullScreenGiftAnimationProps) {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const [svgaFailed, setSvgaFailed] = useState<boolean>(false);
  const [isShowing, setIsShowing] = useState<boolean>(false);
  const animRunning = useRef<boolean>(false);
  const prevVisibleRef = useRef<boolean>(false);
  const svgaFailedRef = useRef<boolean>(false);
  const svgaFinishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const giftSoundActiveRef = useRef<boolean>(false);

  const stopGiftSound = useCallback(async () => {
    if (!giftSoundActiveRef.current) {
      return;
    }
    giftSoundActiveRef.current = false;
    try {
      Sound.removePlaybackEndListener();
      await Sound.stopPlayer();
    } catch {
      // ignore cleanup errors
    }
  }, []);

  const playGiftSound = useCallback(async (url: string) => {
    if (!url || !isPlayableUrl(url)) {
      return;
    }
    try {
      await stopGiftSound();
      giftSoundActiveRef.current = true;
      await Sound.startPlayer(url);
      await Sound.setVolume(1);
    } catch (err) {
      giftSoundActiveRef.current = false;
      console.log('[GiftAnimation] Failed to play gift sound:', err);
    }
  }, [stopGiftSound]);

  const playbackUrl = useMemo(
    () => resolveSvgaPlaybackUrl(svgaUrl, animationFileName),
    [svgaUrl, animationFileName],
  );

  const animType = useMemo(() => getAnimationType(playbackUrl, animationFileName), [playbackUrl, animationFileName]);
  const hasAnimation = animType !== 'none' && !svgaFailed;

  const mainScale = useRef(new Animated.Value(0)).current;
  const mainOpacity = useRef(new Animated.Value(0)).current;
  const bgOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(30)).current;
  const shockwaveScale = useRef(new Animated.Value(0)).current;
  const shockwaveOpacity = useRef(new Animated.Value(0.8)).current;
  const glowPulse = useRef(new Animated.Value(0.3)).current;
  const countScale = useRef(new Animated.Value(0)).current;
  const exitOpacity = useRef(new Animated.Value(1)).current;

  const ringAnims = useRef(
    Array.from({ length: RING_COUNT }, () => ({
      scale: new Animated.Value(0),
      opacity: new Animated.Value(0.6),
    }))
  ).current;

  const particles = useRef<Particle[]>(
    Array.from({ length: PARTICLE_COUNT }, (_, i) => {
      const angle = (i / PARTICLE_COUNT) * Math.PI * 2;
      const colors = ['#FFD700', '#FF2D55', '#FF9500', '#00D4FF', '#A594FF', '#34C759', '#FF6B8A', '#FCEABB'];
      const emojis = ['✨', '⭐', '💫', '🌟', '🔥', '💎', '❤️', '🎉', '🎊', '💥'];
      return {
        x: new Animated.Value(0),
        y: new Animated.Value(0),
        opacity: new Animated.Value(0),
        scale: new Animated.Value(0),
        rotation: new Animated.Value(0),
        color: colors[i % colors.length],
        size: 6 + Math.random() * 10,
        startAngle: angle,
        radius: 80 + Math.random() * 160,
        emoji: emojis[i % emojis.length],
      };
    })
  ).current;

  const sparkles = useRef<Sparkle[]>(
    Array.from({ length: SPARKLE_COUNT }, () => ({
      baseX: Math.random(),
      baseY: Math.random(),
      opacity: new Animated.Value(0),
      scale: new Animated.Value(0),
      delay: Math.random() * 1500,
    }))
  ).current;

  const svgaSize = useMemo(() => {
    const size = Math.min(screenW, screenH) * 0.85;
    return Math.max(200, size);
  }, [screenW, screenH]);

  const iconGlowSize = useMemo(() => {
    const base = Math.min(screenW, screenH);
    return Math.max(100, base * 0.35);
  }, [screenW, screenH]);

  const finishAnimation = useCallback(() => {
    animRunning.current = false;
    setIsShowing(false);
    void stopGiftSound();
    onFinish();
  }, [onFinish, stopGiftSound]);

  const runAnimation = useCallback(() => {
    if (animRunning.current) return;
    animRunning.current = true;
    console.log('[GiftAnimation] Starting particle animation');

    mainScale.setValue(0);
    mainOpacity.setValue(0);
    bgOpacity.setValue(0);
    textOpacity.setValue(0);
    textTranslateY.setValue(30);
    shockwaveScale.setValue(0);
    shockwaveOpacity.setValue(0.8);
    glowPulse.setValue(0.3);
    countScale.setValue(0);
    exitOpacity.setValue(1);

    ringAnims.forEach(r => {
      r.scale.setValue(0);
      r.opacity.setValue(0.6);
    });
    particles.forEach(p => {
      p.x.setValue(0);
      p.y.setValue(0);
      p.opacity.setValue(0);
      p.scale.setValue(0);
      p.rotation.setValue(0);
    });
    sparkles.forEach(s => {
      s.opacity.setValue(0);
      s.scale.setValue(0);
    });

    const bgIn = Animated.timing(bgOpacity, { toValue: 1, duration: 300, useNativeDriver: true });

    const iconEntrance = Animated.parallel([
      Animated.spring(mainScale, { toValue: 1.2, tension: 80, friction: 6, useNativeDriver: true }),
      Animated.timing(mainOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
    ]);

    const iconSettle = Animated.spring(mainScale, { toValue: 1, tension: 120, friction: 8, useNativeDriver: true });

    const shockwave = Animated.parallel([
      Animated.timing(shockwaveScale, { toValue: 3, duration: 600, useNativeDriver: true }),
      Animated.timing(shockwaveOpacity, { toValue: 0, duration: 600, useNativeDriver: true }),
    ]);

    const ringAnimations = ringAnims.map((r, i) =>
      Animated.sequence([
        Animated.delay(i * 150),
        Animated.parallel([
          Animated.timing(r.scale, { toValue: 2.5 + i * 0.5, duration: 700, useNativeDriver: true }),
          Animated.timing(r.opacity, { toValue: 0, duration: 700, useNativeDriver: true }),
        ]),
      ])
    );

    const particleBurst = particles.map((p, i) => {
      const targetX = Math.cos(p.startAngle) * p.radius;
      const targetY = Math.sin(p.startAngle) * p.radius;
      return Animated.sequence([
        Animated.delay(200 + i * 30),
        Animated.parallel([
          Animated.timing(p.x, { toValue: targetX, duration: 800, useNativeDriver: true }),
          Animated.timing(p.y, { toValue: targetY - 40, duration: 800, useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(p.opacity, { toValue: 1, duration: 150, useNativeDriver: true }),
            Animated.delay(400),
            Animated.timing(p.opacity, { toValue: 0, duration: 250, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.spring(p.scale, { toValue: 1.2, tension: 100, friction: 5, useNativeDriver: true }),
            Animated.timing(p.scale, { toValue: 0, duration: 300, useNativeDriver: true }),
          ]),
          Animated.timing(p.rotation, { toValue: Math.random() * 4 - 2, duration: 800, useNativeDriver: true }),
        ]),
      ]);
    });

    const sparkleAnims = sparkles.map(s =>
      Animated.sequence([
        Animated.delay(s.delay + 400),
        Animated.parallel([
          Animated.sequence([
            Animated.timing(s.opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
            Animated.timing(s.opacity, { toValue: 0, duration: 400, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.spring(s.scale, { toValue: 1, tension: 120, friction: 6, useNativeDriver: true }),
            Animated.timing(s.scale, { toValue: 0, duration: 300, useNativeDriver: true }),
          ]),
        ]),
      ])
    );

    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, { toValue: 0.8, duration: 600, useNativeDriver: true }),
        Animated.timing(glowPulse, { toValue: 0.3, duration: 600, useNativeDriver: true }),
      ]),
      { iterations: 3 },
    );

    const textIn = Animated.parallel([
      Animated.timing(textOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.spring(textTranslateY, { toValue: 0, tension: 80, friction: 10, useNativeDriver: true }),
    ]);

    const countBounce = Animated.spring(countScale, { toValue: 1, tension: 100, friction: 5, useNativeDriver: true });

    const exitAnim = Animated.parallel([
      Animated.timing(exitOpacity, { toValue: 0, duration: 500, useNativeDriver: true }),
      Animated.timing(mainScale, { toValue: 0.5, duration: 500, useNativeDriver: true }),
    ]);

    Animated.sequence([
      bgIn,
      Animated.parallel([
        iconEntrance,
        shockwave,
        ...ringAnimations,
        glowLoop,
      ]),
      iconSettle,
      Animated.parallel([
        ...particleBurst,
        ...sparkleAnims,
      ]),
      Animated.parallel([
        textIn,
        countBounce,
      ]),
      Animated.delay(1200),
      exitAnim,
    ]).start(() => {
      console.log('[GiftAnimation] Particle animation complete');
      finishAnimation();
    });
  }, [
    mainScale, mainOpacity, bgOpacity, textOpacity,
    textTranslateY, shockwaveScale, shockwaveOpacity, glowPulse,
    countScale, exitOpacity, ringAnims, particles, sparkles, finishAnimation,
  ]);

  const handleSvgaError = useCallback((error: string) => {
    console.log('[GiftAnimation] SVGA error, falling back to particle animation:', error);
    svgaFailedRef.current = true;
    setSvgaFailed(true);
  }, []);

  useEffect(() => {
    const wasVisible = prevVisibleRef.current;
    prevVisibleRef.current = visible;

    if (visible && !wasVisible) {
      console.log('[GiftAnimation] Became visible. giftName:', giftName, 'svgaUrl:', playbackUrl, 'animType:', animType, 'pngUrl:', pngUrl, 'soundUrl:', soundUrl);
      svgaFailedRef.current = false;
      setSvgaFailed(false);
      animRunning.current = false;
      setIsShowing(true);

      if (soundUrl) {
        void playGiftSound(soundUrl);
      }

      const currentAnimType = getAnimationType(playbackUrl, animationFileName);

      const showTimer = setTimeout(() => {
        if (currentAnimType === 'none') {
          console.log('[GiftAnimation] No animation URL, running particle animation for:', giftName);
          runAnimation();
        } else if (currentAnimType === 'image') {
          console.log('[GiftAnimation] Image animation (GIF/WebP), setting up display for:', giftName);
          bgOpacity.setValue(0);
          textOpacity.setValue(0);
          textTranslateY.setValue(30);
          countScale.setValue(0);
          exitOpacity.setValue(1);
          mainOpacity.setValue(1);
          mainScale.setValue(1);
          Animated.timing(bgOpacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();
          setTimeout(() => {
            Animated.parallel([
              Animated.timing(textOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
              Animated.spring(textTranslateY, { toValue: 0, tension: 80, friction: 10, useNativeDriver: true }),
              Animated.spring(countScale, { toValue: 1, tension: 100, friction: 5, useNativeDriver: true }),
            ]).start();
          }, 500);
        } else {
          console.log('[GiftAnimation] SVGA animation, setting up display for:', giftName);
          bgOpacity.setValue(0);
          textOpacity.setValue(0);
          textTranslateY.setValue(30);
          countScale.setValue(0);
          exitOpacity.setValue(1);
          mainOpacity.setValue(1);
          mainScale.setValue(1);
          Animated.timing(bgOpacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();
          setTimeout(() => {
            Animated.parallel([
              Animated.timing(textOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
              Animated.spring(textTranslateY, { toValue: 0, tension: 80, friction: 10, useNativeDriver: true }),
              Animated.spring(countScale, { toValue: 1, tension: 100, friction: 5, useNativeDriver: true }),
            ]).start();
          }, 500);
        }
      }, 100);

      return () => clearTimeout(showTimer);
    }

    if (!visible && wasVisible) {
      console.log('[GiftAnimation] Became hidden, cleaning up');
      setIsShowing(false);
      animRunning.current = false;
      void stopGiftSound();
    }
  }, [visible, animType, playbackUrl, animationFileName, giftName, pngUrl, soundUrl, runAnimation, playGiftSound, stopGiftSound, bgOpacity, textOpacity, textTranslateY, countScale, exitOpacity, mainOpacity, mainScale]);

  useEffect(() => {
    return () => {
      void stopGiftSound();
    };
  }, [stopGiftSound]);

  useEffect(() => {
    if (isShowing && svgaFailed && !animRunning.current) {
      console.log('[GiftAnimation] SVGA failed, running fallback particle animation');
      runAnimation();
    }
  }, [isShowing, svgaFailed, runAnimation]);

  const handleSvgaFinish = useCallback(() => {
    if (svgaFinishTimerRef.current) {
      clearTimeout(svgaFinishTimerRef.current);
      svgaFinishTimerRef.current = null;
    }
    console.log('[GiftAnimation] SVGA animation finished');
    Animated.parallel([
      Animated.timing(exitOpacity, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start(() => {
      finishAnimation();
    });
  }, [exitOpacity, finishAnimation]);

  useEffect(() => {
    if (!isShowing || animType !== 'svga' || svgaFailed || !playbackUrl) {
      if (svgaFinishTimerRef.current) {
        clearTimeout(svgaFinishTimerRef.current);
        svgaFinishTimerRef.current = null;
      }
      return;
    }

    svgaFinishTimerRef.current = setTimeout(() => {
      console.log('[GiftAnimation] SVGA safety timeout, finishing');
      handleSvgaFinish();
    }, 20000);

    return () => {
      if (svgaFinishTimerRef.current) {
        clearTimeout(svgaFinishTimerRef.current);
        svgaFinishTimerRef.current = null;
      }
    };
  }, [isShowing, animType, svgaFailed, playbackUrl, handleSvgaFinish]);

  const handleImageAnimFinish = useCallback(() => {
    console.log('[GiftAnimation] Image animation auto-finish');
    Animated.parallel([
      Animated.timing(exitOpacity, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start(() => {
      finishAnimation();
    });
  }, [exitOpacity, finishAnimation]);

  useEffect(() => {
    if (isShowing && animType === 'image' && !svgaFailed) {
      const imageTimer = setTimeout(() => {
        if (isShowing) {
          console.log('[GiftAnimation] Image animation timer elapsed');
          handleImageAnimFinish();
        }
      }, 5000);
      return () => clearTimeout(imageTimer);
    }
  }, [isShowing, animType, svgaFailed, handleImageAnimFinish]);

  useEffect(() => {
    if (isShowing) {
      const safetyTimeout = setTimeout(() => {
        if (isShowing) {
          console.log('[GiftAnimation] Safety timeout triggered, forcing finish');
          finishAnimation();
        }
      }, 15000);
      return () => clearTimeout(safetyTimeout);
    }
  }, [isShowing, finishAnimation]);

  if (!visible && !isShowing) {
    return null;
  }

  const emojiSize = Math.max(50, iconGlowSize * 0.57);
  const pngSize = Math.max(60, iconGlowSize * 0.71);
  const imageAnimSize = Math.min(screenW, screenH) * 0.6;

  return (
    <View style={styles.overlay} pointerEvents="none">
      <Animated.View style={[styles.container, { opacity: exitOpacity }]}>
        <Animated.View style={[styles.bgOverlay, { opacity: bgOpacity }]}>
          <LinearGradient
            colors={['rgba(0,0,0,0.92)', 'rgba(20,10,40,0.88)', 'rgba(0,0,0,0.92)']}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>

        {sparkles.map((s, i) => (
          <Animated.View
            key={`sparkle-${i}`}
            style={[
              styles.sparkle,
              {
                left: s.baseX * screenW,
                top: s.baseY * screenH,
                opacity: s.opacity,
                transform: [{ scale: s.scale }],
              },
            ]}
          >
            <Text style={styles.sparkleText}>✦</Text>
          </Animated.View>
        ))}

        <View style={[styles.centerArea, { width: screenW, height: screenH }]}>
          <Animated.View
            style={[
              styles.shockwave,
              {
                opacity: shockwaveOpacity,
                transform: [{ scale: shockwaveScale }],
              },
            ]}
          />

          {ringAnims.map((r, i) => (
            <Animated.View
              key={`ring-${i}`}
              style={[
                styles.ring,
                {
                  opacity: r.opacity,
                  transform: [{ scale: r.scale }],
                  borderColor: i === 0 ? '#FFD700' : i === 1 ? '#FF2D55' : '#00D4FF',
                },
              ]}
            />
          ))}

          <Animated.View
            style={[
              styles.glowCircle,
              {
                width: iconGlowSize * 1.4,
                height: iconGlowSize * 1.4,
                borderRadius: iconGlowSize * 0.7,
                opacity: glowPulse,
              },
            ]}
          />

          {particles.map((p, i) => (
            <Animated.View
              key={`particle-${i}`}
              style={[
                styles.particle,
                {
                  opacity: p.opacity,
                  transform: [
                    { translateX: p.x },
                    { translateY: p.y },
                    { scale: p.scale },
                    { rotate: p.rotation.interpolate({
                      inputRange: [-2, 2],
                      outputRange: ['-360deg', '360deg'],
                    })},
                  ],
                },
              ]}
            >
              <Text style={{ fontSize: p.size }}>{p.emoji}</Text>
            </Animated.View>
          ))}

          {hasAnimation && animType === 'svga' && playbackUrl ? (
            <View style={[styles.svgaContainer, { width: svgaSize, height: svgaSize }]}>
              <RNSvgaPlayer
                source={playbackUrl}
                style={{ width: svgaSize, height: svgaSize }}
                autoPlay
                loops={1}
                clearsAfterStop={false}
                onFinished={handleSvgaFinish}
                onError={(event) => handleSvgaError(event.error)}
              />
            </View>
          ) : hasAnimation && animType === 'image' ? (
            <Animated.View
              style={[
                styles.imageAnimContainer,
                {
                  width: imageAnimSize,
                  height: imageAnimSize,
                  opacity: mainOpacity,
                  transform: [{ scale: mainScale }],
                },
              ]}
            >
              <Image
                source={{ uri: svgaUrl! }}
                style={{ width: imageAnimSize, height: imageAnimSize }}
                resizeMode="contain"
              />
            </Animated.View>
          ) : (
            <Animated.View
              style={[
                styles.giftIconWrap,
                {
                  opacity: mainOpacity,
                  transform: [{ scale: mainScale }],
                },
              ]}
            >
              <View style={[
                styles.iconGlow,
                {
                  width: iconGlowSize,
                  height: iconGlowSize,
                  borderRadius: iconGlowSize / 2,
                },
              ]}>
                {pngUrl ? (
                  <Image source={{ uri: pngUrl }} style={{ width: pngSize, height: pngSize, borderRadius: 12 }} resizeMode="contain" />
                ) : (
                  <Text style={{ fontSize: emojiSize }}>{giftIcon}</Text>
                )}
              </View>
            </Animated.View>
          )}

          <Animated.View
            style={[
              styles.textArea,
              {
                opacity: textOpacity,
                transform: [{ translateY: textTranslateY }],
              },
            ]}
          >
            <Text style={styles.senderText}>{senderName}</Text>
            <Text style={styles.sentText}>sent</Text>
            <View style={styles.giftNameRow}>
              <Text style={styles.giftNameText}>{giftName}</Text>
              <Animated.View style={[styles.countBadge, { transform: [{ scale: countScale }] }]}>
                <LinearGradient
                  colors={['#FF2D55', '#FF6B8A']}
                  style={styles.countGrad}
                >
                  <Text style={styles.countText}>x{count}</Text>
                </LinearGradient>
              </Animated.View>
            </View>
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}

export default React.memo(FullScreenGiftAnimation);

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99999,
    elevation: 99999,
    ...(Platform.OS === 'web' ? { position: 'fixed' as any } : {}),
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bgOverlay: {
    ...StyleSheet.absoluteFill,
  },
  centerArea: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  shockwave: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderWidth: 2,
    borderColor: 'rgba(255,215,0,0.4)',
  },
  ring: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 1.5,
    backgroundColor: 'transparent',
  },
  glowCircle: {
    position: 'absolute',
    backgroundColor: 'rgba(255,165,0,0.12)',
  },
  particle: {
    position: 'absolute',
  },
  sparkle: {
    position: 'absolute',
    zIndex: 10,
  },
  sparkleText: {
    fontSize: 18,
    color: '#FFD700',
  },
  giftIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGlow: {
    backgroundColor: 'rgba(255,215,0,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textArea: {
    alignItems: 'center',
    marginTop: 24,
  },
  senderText: {
    color: '#FFD700',
    fontSize: 20,
    fontWeight: '800' as const,
    textShadowColor: 'rgba(255,215,0,0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 12,
  },
  sentText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 14,
    fontWeight: '500' as const,
    marginTop: 2,
  },
  giftNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  giftNameText: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900' as const,
    textShadowColor: 'rgba(255,45,85,0.4)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  countBadge: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  countGrad: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 14,
  },
  countText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '900' as const,
  },
  svgaContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageAnimContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
