import React, { useEffect, useRef, useCallback, useMemo, useState } from 'react';
import {
  View, Text, StyleSheet, Animated, Modal,
} from 'react-native';
import { SvgaPlayer as RNSvgaPlayer } from '@jayming/svga-player-rn';
import { EmojiSticker } from '../types';

const EMOJI_PLAY_SIZE = 80;
const RING_SIZE = 110;
const PARTICLE_COUNT = 8;
const SVGA_PLAY_SIZE = 120;

function getEmojiAnimationUrl(emoji: EmojiSticker): string | undefined {
  return emoji.svgaUrl?.trim() || emoji.animationFile?.url?.trim() || undefined;
}

interface AvatarPosition {
  x: number;
  y: number;
}

interface EmojiPlayEvent {
  id: string;
  emoji: EmojiSticker;
  avatarCenterX: number;
  avatarCenterY: number;
  avatarPositions?: AvatarPosition[];
}

interface EmojiPlayOverlayProps {
  event: EmojiPlayEvent | null;
  onFinish: () => void;
}

interface Particle {
  x: Animated.Value;
  y: Animated.Value;
  opacity: Animated.Value;
  scale: Animated.Value;
  angle: number;
}

export type { EmojiPlayEvent, AvatarPosition };

function EmojiSvgaAtPosition({
  svgaUrl,
  cx,
  cy,
  onFinish,
  onError,
}: {
  svgaUrl: string;
  cx: number;
  cy: number;
  onFinish: () => void;
  onError: (error: string) => void;
}) {
  return (
    <View
      style={[
        styles.svgaWrap,
        {
          left: cx - SVGA_PLAY_SIZE / 2,
          top: cy - SVGA_PLAY_SIZE,
        },
      ]}
    >
      <RNSvgaPlayer
        source={svgaUrl}
        style={{ width: SVGA_PLAY_SIZE, height: SVGA_PLAY_SIZE }}
        autoPlay
        loops={1}
        clearsAfterStop={false}
        onFinished={onFinish}
        onError={(event) => onError(event.error)}
      />
    </View>
  );
}

function PreviewEmojiAtPosition({
  cx,
  cy,
  preview,
  name,
  mainScale,
  mainOpacity,
  bounceY,
  ringScale,
  ringOpacity,
  ring2Scale,
  ring2Opacity,
  glowOpacity,
  particles,
}: {
  cx: number;
  cy: number;
  preview: string;
  name: string;
  mainScale: Animated.Value;
  mainOpacity: Animated.Value;
  bounceY: Animated.Value;
  ringScale: Animated.Value;
  ringOpacity: Animated.Value;
  ring2Scale: Animated.Value;
  ring2Opacity: Animated.Value;
  glowOpacity: Animated.Value;
  particles: Particle[];
}) {
  const anchorY = cy - EMOJI_PLAY_SIZE / 2 - 8;

  return (
    <>
      <Animated.View
        style={[
          styles.glowCircle,
          {
            left: cx - 60,
            top: anchorY - 20,
            opacity: glowOpacity,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.ring,
          {
            left: cx - RING_SIZE / 2,
            top: anchorY - RING_SIZE / 2 + EMOJI_PLAY_SIZE / 2,
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.ring2,
          {
            left: cx - RING_SIZE / 2,
            top: anchorY - RING_SIZE / 2 + EMOJI_PLAY_SIZE / 2,
            opacity: ring2Opacity,
            transform: [{ scale: ring2Scale }],
          },
        ]}
      />
      {particles.map((p, i) => (
        <Animated.View
          key={i}
          style={[
            styles.particle,
            {
              left: cx - 10,
              top: anchorY + EMOJI_PLAY_SIZE / 2 - 10,
              opacity: p.opacity,
              transform: [
                { translateX: p.x },
                { translateY: p.y },
                { scale: p.scale },
              ],
            },
          ]}
        >
          <Text style={styles.particleEmoji}>{preview}</Text>
        </Animated.View>
      ))}
      <Animated.View
        style={[
          styles.mainEmoji,
          {
            left: cx - EMOJI_PLAY_SIZE / 2,
            top: anchorY,
            opacity: mainOpacity,
            transform: [
              { scale: mainScale },
              { translateY: bounceY },
            ],
          },
        ]}
      >
        <View style={styles.emojiCircleBg}>
          <Text style={styles.emojiText}>{preview}</Text>
        </View>
        <Text style={styles.emojiLabel} numberOfLines={1}>{name}</Text>
      </Animated.View>
    </>
  );
}

export default function EmojiPlayOverlay({ event, onFinish }: EmojiPlayOverlayProps) {
  const svgaUrl = useMemo(() => (event ? getEmojiAnimationUrl(event.emoji) : undefined), [event]);
  const [svgaFailed, setSvgaFailed] = useState(false);
  const svgaFinishedRef = useRef(false);
  const svgaFinishedCountRef = useRef(0);
  const mainScale = useRef(new Animated.Value(0)).current;
  const mainOpacity = useRef(new Animated.Value(0)).current;
  const ringScale = useRef(new Animated.Value(0.3)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;
  const ring2Scale = useRef(new Animated.Value(0.3)).current;
  const ring2Opacity = useRef(new Animated.Value(0)).current;
  const bounceY = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;

  const particles = useRef<Particle[]>(
    Array.from({ length: PARTICLE_COUNT }, (_, i) => ({
      x: new Animated.Value(0),
      y: new Animated.Value(0),
      opacity: new Animated.Value(0),
      scale: new Animated.Value(0),
      angle: (i / PARTICLE_COUNT) * Math.PI * 2,
    }))
  ).current;

  const positions = useMemo<AvatarPosition[]>(() => {
    if (!event) return [];
    if (event.avatarPositions?.length) {
      return event.avatarPositions;
    }
    return [{ x: event.avatarCenterX, y: event.avatarCenterY }];
  }, [event]);

  const runAnimation = useCallback(() => {
    mainScale.setValue(0);
    mainOpacity.setValue(0);
    ringScale.setValue(0.3);
    ringOpacity.setValue(0);
    ring2Scale.setValue(0.3);
    ring2Opacity.setValue(0);
    bounceY.setValue(0);
    glowOpacity.setValue(0);
    particles.forEach(p => {
      p.x.setValue(0);
      p.y.setValue(0);
      p.opacity.setValue(0);
      p.scale.setValue(0);
    });

    const particleAnims = particles.map((p) => {
      const dist = 60 + Math.random() * 40;
      const targetX = Math.cos(p.angle) * dist;
      const targetY = Math.sin(p.angle) * dist;
      return Animated.parallel([
        Animated.timing(p.x, { toValue: targetX, duration: 800, useNativeDriver: true }),
        Animated.timing(p.y, { toValue: targetY, duration: 800, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(p.opacity, { toValue: 1, duration: 200, useNativeDriver: true }),
          Animated.delay(300),
          Animated.timing(p.opacity, { toValue: 0, duration: 300, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.spring(p.scale, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }),
          Animated.timing(p.scale, { toValue: 0.3, duration: 400, useNativeDriver: true }),
        ]),
      ]);
    });

    Animated.parallel([
      Animated.sequence([
        Animated.parallel([
          Animated.spring(mainScale, { toValue: 1.3, friction: 4, tension: 100, useNativeDriver: true }),
          Animated.timing(mainOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
        ]),
        Animated.spring(mainScale, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(bounceY, { toValue: -12, duration: 200, useNativeDriver: true }),
          Animated.timing(bounceY, { toValue: 0, duration: 200, useNativeDriver: true }),
          Animated.timing(bounceY, { toValue: -6, duration: 150, useNativeDriver: true }),
          Animated.timing(bounceY, { toValue: 0, duration: 150, useNativeDriver: true }),
        ]),
        Animated.delay(600),
        Animated.parallel([
          Animated.timing(mainOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
          Animated.timing(mainScale, { toValue: 0.5, duration: 400, useNativeDriver: true }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(100),
        Animated.parallel([
          Animated.timing(ringOpacity, { toValue: 0.6, duration: 200, useNativeDriver: true }),
          Animated.timing(ringScale, { toValue: 1.5, duration: 600, useNativeDriver: true }),
        ]),
        Animated.timing(ringOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.delay(250),
        Animated.parallel([
          Animated.timing(ring2Opacity, { toValue: 0.4, duration: 200, useNativeDriver: true }),
          Animated.timing(ring2Scale, { toValue: 1.8, duration: 700, useNativeDriver: true }),
        ]),
        Animated.timing(ring2Opacity, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]),
      Animated.sequence([
        Animated.timing(glowOpacity, { toValue: 0.5, duration: 300, useNativeDriver: true }),
        Animated.delay(800),
        Animated.timing(glowOpacity, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]),
      ...particleAnims,
    ]).start(() => {
      console.log('[EmojiPlayOverlay] Animation finished');
      onFinish();
    });
  }, [mainScale, mainOpacity, ringScale, ringOpacity, ring2Scale, ring2Opacity, bounceY, glowOpacity, particles, onFinish]);

  useEffect(() => {
    if (event) {
      svgaFinishedRef.current = false;
      svgaFinishedCountRef.current = 0;
      setSvgaFailed(false);
      console.log('[EmojiPlayOverlay] Playing emoji:', event.emoji.name, 'at', positions.length, 'avatar(s)');
      if (!getEmojiAnimationUrl(event.emoji)) {
        runAnimation();
      }
    }
  }, [event, positions.length, runAnimation]);

  useEffect(() => {
    if (event && svgaFailed) {
      runAnimation();
    }
  }, [event, svgaFailed, runAnimation]);

  const handleSvgaFinish = useCallback(() => {
    if (svgaFinishedRef.current) return;
    svgaFinishedCountRef.current += 1;
    if (svgaFinishedCountRef.current >= positions.length) {
      svgaFinishedRef.current = true;
      onFinish();
    }
  }, [onFinish, positions.length]);

  const handleSvgaError = useCallback((error: string) => {
    console.log('[EmojiPlayOverlay] SVGA failed, using preview animation:', error);
    if (!svgaFinishedRef.current) {
      setSvgaFailed(true);
    }
  }, []);

  if (!event) return null;

  const useSvga = Boolean(svgaUrl) && !svgaFailed;

  if (useSvga && svgaUrl) {
    return (
      <Modal visible transparent animationType="none" statusBarTranslucent>
        <View style={styles.overlay} pointerEvents="none">
          {positions.map((pos, index) => (
            <EmojiSvgaAtPosition
              key={`${event.id}_${index}`}
              svgaUrl={svgaUrl}
              cx={pos.x}
              cy={pos.y}
              onFinish={handleSvgaFinish}
              onError={handleSvgaError}
            />
          ))}
        </View>
      </Modal>
    );
  }

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent>
      <View style={styles.overlay} pointerEvents="none">
        {positions.map((pos, index) => (
          <PreviewEmojiAtPosition
            key={`${event.id}_${index}`}
            cx={pos.x}
            cy={pos.y}
            preview={event.emoji.preview}
            name={event.emoji.name}
            mainScale={mainScale}
            mainOpacity={mainOpacity}
            bounceY={bounceY}
            ringScale={ringScale}
            ringOpacity={ringOpacity}
            ring2Scale={ring2Scale}
            ring2Opacity={ring2Opacity}
            glowOpacity={glowOpacity}
            particles={particles}
          />
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  glowCircle: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#FF6EC7',
  },
  ring: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 2.5,
    borderColor: '#FF6EC7',
  },
  ring2: {
    position: 'absolute',
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    borderWidth: 1.5,
    borderColor: '#FFD700',
  },
  mainEmoji: {
    position: 'absolute',
    width: EMOJI_PLAY_SIZE,
    alignItems: 'center',
  },
  emojiCircleBg: {
    width: EMOJI_PLAY_SIZE,
    height: EMOJI_PLAY_SIZE,
    borderRadius: EMOJI_PLAY_SIZE / 2,
    backgroundColor: 'rgba(255,110,199,0.18)',
    borderWidth: 2,
    borderColor: '#FF6EC7',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF6EC7',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 10,
  },
  emojiText: {
    fontSize: 42,
  },
  emojiLabel: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: '700' as const,
    color: '#FFF',
    textAlign: 'center' as const,
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  particle: {
    position: 'absolute',
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  particleEmoji: {
    fontSize: 16,
  },
  svgaWrap: {
    position: 'absolute',
    width: SVGA_PLAY_SIZE,
    height: SVGA_PLAY_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
