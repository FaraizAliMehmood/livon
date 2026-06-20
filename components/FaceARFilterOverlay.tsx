import React, { useEffect, useRef, useCallback } from 'react';
import { View, StyleSheet, Animated, Dimensions, Text } from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';

const { width, height } = Dimensions.get('window');

export interface ARFilter {
  id: string;
  name: string;
  category: 'masks' | 'frames' | 'effects' | 'makeup_ar' | 'fantasy';
  preview: string;
  isFree: boolean;
  elements: ARFilterElement[];
}

export interface ARFilterElement {
  type: 'emoji' | 'shape' | 'gradient' | 'particle' | 'text';
  position: 'forehead' | 'eyes' | 'nose' | 'cheeks' | 'chin' | 'fullface' | 'face' | 'top' | 'frame' | 'left_eye' | 'right_eye' | 'mouth' | 'left_cheek' | 'right_cheek';
  content: string;
  scale: number;
  animated: boolean;
  animationType?: 'bounce' | 'pulse' | 'float' | 'rotate' | 'glow' | 'sparkle' | 'wave' | 'breathe';
  color?: string;
  opacity?: number;
  offsetX?: number;
  offsetY?: number;
}

interface FaceARFilterOverlayProps {
  filter: ARFilter | null;
  visible: boolean;
}

const FACE_CENTER_X = width / 2;
const FACE_TOP_Y = height * 0.15;
const FACE_WIDTH = width * 0.55;
const FACE_HEIGHT = height * 0.35;

function getElementPosition(position: ARFilterElement['position'], scale: number, offsetX = 0, offsetY = 0) {
  const baseSize = 50 * scale;
  const cx = FACE_CENTER_X;
  const faceY = FACE_TOP_Y;

  switch (position) {
    case 'top':
      return { top: faceY - baseSize * 0.3, left: cx - baseSize * 1.2 + offsetX, width: baseSize * 2.4, height: baseSize * 1.4 };
    case 'forehead':
      return { top: faceY + FACE_HEIGHT * 0.08 + offsetY, left: cx - baseSize * 0.6 + offsetX, width: baseSize * 1.2, height: baseSize };
    case 'eyes':
      return { top: faceY + FACE_HEIGHT * 0.28 + offsetY, left: cx - baseSize * 1.1 + offsetX, width: baseSize * 2.2, height: baseSize * 0.8 };
    case 'left_eye':
      return { top: faceY + FACE_HEIGHT * 0.28 + offsetY, left: cx - FACE_WIDTH * 0.32 + offsetX, width: baseSize * 0.9, height: baseSize * 0.7 };
    case 'right_eye':
      return { top: faceY + FACE_HEIGHT * 0.28 + offsetY, left: cx + FACE_WIDTH * 0.12 + offsetX, width: baseSize * 0.9, height: baseSize * 0.7 };
    case 'nose':
      return { top: faceY + FACE_HEIGHT * 0.42 + offsetY, left: cx - baseSize * 0.4 + offsetX, width: baseSize * 0.8, height: baseSize * 0.7 };
    case 'cheeks':
      return { top: faceY + FACE_HEIGHT * 0.38 + offsetY, left: cx - FACE_WIDTH * 0.45 + offsetX, width: FACE_WIDTH * 0.9, height: baseSize * 0.6 };
    case 'left_cheek':
      return { top: faceY + FACE_HEIGHT * 0.38 + offsetY, left: cx - FACE_WIDTH * 0.42 + offsetX, width: baseSize * 0.7, height: baseSize * 0.6 };
    case 'right_cheek':
      return { top: faceY + FACE_HEIGHT * 0.38 + offsetY, left: cx + FACE_WIDTH * 0.15 + offsetX, width: baseSize * 0.7, height: baseSize * 0.6 };
    case 'mouth':
      return { top: faceY + FACE_HEIGHT * 0.58 + offsetY, left: cx - baseSize * 0.5 + offsetX, width: baseSize, height: baseSize * 0.6 };
    case 'chin':
      return { top: faceY + FACE_HEIGHT * 0.7 + offsetY, left: cx - baseSize * 0.4 + offsetX, width: baseSize * 0.8, height: baseSize * 0.5 };
    case 'fullface':
    case 'face':
      return { top: faceY + offsetY, left: cx - FACE_WIDTH * 0.55 + offsetX, width: FACE_WIDTH * 1.1, height: FACE_HEIGHT };
    case 'frame':
      return { top: 0, left: 0, width: width, height: height };
    default:
      return { top: faceY + FACE_HEIGHT * 0.25, left: cx - baseSize * 0.5, width: baseSize, height: baseSize };
  }
}

function AnimatedARElement({ element }: { element: ARFilterElement }) {
  const animValue = useRef(new Animated.Value(0)).current;
  const pulseValue = useRef(new Animated.Value(1)).current;
  const rotateValue = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0.6)).current;
  const waveValue = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!element.animated) return;

    let animation: Animated.CompositeAnimation | null = null;

    switch (element.animationType) {
      case 'bounce':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(animValue, { toValue: -6, duration: 500, useNativeDriver: true }),
            Animated.timing(animValue, { toValue: 0, duration: 500, useNativeDriver: true }),
          ])
        );
        break;
      case 'pulse':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(pulseValue, { toValue: 1.1, duration: 700, useNativeDriver: true }),
            Animated.timing(pulseValue, { toValue: 1, duration: 700, useNativeDriver: true }),
          ])
        );
        break;
      case 'float':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(animValue, { toValue: -10, duration: 1500, useNativeDriver: true }),
            Animated.timing(animValue, { toValue: 0, duration: 1500, useNativeDriver: true }),
          ])
        );
        break;
      case 'rotate':
        animation = Animated.loop(
          Animated.timing(rotateValue, { toValue: 1, duration: 4000, useNativeDriver: true })
        );
        break;
      case 'glow':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(glowOpacity, { toValue: 1, duration: 1200, useNativeDriver: true }),
            Animated.timing(glowOpacity, { toValue: 0.3, duration: 1200, useNativeDriver: true }),
          ])
        );
        break;
      case 'sparkle':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(glowOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
            Animated.timing(glowOpacity, { toValue: 0.2, duration: 300, useNativeDriver: true }),
            Animated.delay(400),
          ])
        );
        break;
      case 'wave':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(waveValue, { toValue: 8, duration: 800, useNativeDriver: true }),
            Animated.timing(waveValue, { toValue: -8, duration: 800, useNativeDriver: true }),
            Animated.timing(waveValue, { toValue: 0, duration: 400, useNativeDriver: true }),
          ])
        );
        break;
      case 'breathe':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(pulseValue, { toValue: 1.05, duration: 2000, useNativeDriver: true }),
            Animated.timing(pulseValue, { toValue: 0.95, duration: 2000, useNativeDriver: true }),
          ])
        );
        break;
    }

    if (animation) {
      animation.start();
      return () => animation?.stop();
    }
  }, [element.animated, element.animationType, animValue, pulseValue, rotateValue, glowOpacity, waveValue]);

  const posStyle = getElementPosition(element.position, element.scale, element.offsetX, element.offsetY);
  const fontSize = element.type === 'emoji' || element.type === 'text'
    ? Math.min(posStyle.width, posStyle.height) * (element.position === 'frame' ? 0.15 : 0.65)
    : 20;

  const spin = rotateValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const isGlowType = element.animationType === 'glow' || element.animationType === 'sparkle';

  if (element.type === 'gradient' && element.color) {
    const colors = element.color.split(',');
    return (
      <Animated.View
        style={[
          styles.elementItem,
          posStyle,
          {
            transform: [
              { translateY: animValue },
              { translateX: waveValue },
              { scale: pulseValue },
            ],
            opacity: isGlowType ? glowOpacity : (element.opacity ?? 0.4),
          },
        ]}
        pointerEvents="none"
      >
        <LinearGradient
          colors={colors.length >= 2 ? (colors as [string, string]) : [colors[0], 'transparent']}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </Animated.View>
    );
  }

  if (element.type === 'shape' && element.color) {
    return (
      <Animated.View
        style={[
          styles.elementItem,
          posStyle,
          {
            backgroundColor: element.color,
            borderRadius: Math.min(posStyle.width, posStyle.height) / 2,
            transform: [
              { translateY: animValue },
              { translateX: waveValue },
              { scale: pulseValue },
              { rotate: element.animationType === 'rotate' ? spin : '0deg' },
            ],
            opacity: isGlowType ? glowOpacity : (element.opacity ?? 0.3),
          },
        ]}
        pointerEvents="none"
      />
    );
  }

  return (
    <Animated.View
      style={[
        styles.elementItem,
        posStyle,
        {
          transform: [
            { translateY: animValue },
            { translateX: waveValue },
            { scale: pulseValue },
            { rotate: element.animationType === 'rotate' ? spin : '0deg' },
          ],
          opacity: isGlowType ? glowOpacity : (element.opacity ?? 1),
        },
      ]}
      pointerEvents="none"
    >
      <Text style={[styles.elementText, { fontSize, color: element.color ?? '#FFF' }]}>
        {element.content}
      </Text>
    </Animated.View>
  );
}

function ParticleField({ count, color, area }: { count: number; color: string; area: 'full' | 'face' }) {
  const particles = useRef(
    Array.from({ length: count }, (_, i) => ({
      id: i,
      x: area === 'full' ? Math.random() * width : FACE_CENTER_X - FACE_WIDTH / 2 + Math.random() * FACE_WIDTH,
      y: area === 'full' ? Math.random() * height : FACE_TOP_Y + Math.random() * FACE_HEIGHT,
      size: 2 + Math.random() * 4,
      anim: new Animated.Value(0),
      opacityAnim: new Animated.Value(Math.random()),
    }))
  ).current;

  useEffect(() => {
    particles.forEach((p) => {
      const duration = 2000 + Math.random() * 3000;
      Animated.loop(
        Animated.sequence([
          Animated.timing(p.anim, { toValue: -20 - Math.random() * 30, duration, useNativeDriver: true }),
          Animated.timing(p.anim, { toValue: 0, duration, useNativeDriver: true }),
        ])
      ).start();

      Animated.loop(
        Animated.sequence([
          Animated.timing(p.opacityAnim, { toValue: 0.8, duration: 1000 + Math.random() * 1500, useNativeDriver: true }),
          Animated.timing(p.opacityAnim, { toValue: 0.1, duration: 1000 + Math.random() * 1500, useNativeDriver: true }),
        ])
      ).start();
    });
  }, [particles]);

  return (
    <>
      {particles.map((p) => (
        <Animated.View
          key={p.id}
          style={[
            styles.particle,
            {
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.size,
              borderRadius: p.size / 2,
              backgroundColor: color,
              transform: [{ translateY: p.anim }],
              opacity: p.opacityAnim,
            },
          ]}
          pointerEvents="none"
        />
      ))}
    </>
  );
}

export default function FaceARFilterOverlay({ filter, visible }: FaceARFilterOverlayProps) {
  if (!visible || !filter) return null;

  const hasParticles = filter.elements.some(e => e.type === 'particle');

  return (
    <View style={styles.container} pointerEvents="none">
      {filter.elements.map((el, idx) => {
        if (el.type === 'particle') {
          return (
            <ParticleField
              key={`particle_${idx}`}
              count={parseInt(el.content, 10) || 15}
              color={el.color ?? '#FFD700'}
              area={el.position === 'frame' ? 'full' : 'face'}
            />
          );
        }
        return <AnimatedARElement key={`${filter.id}_el_${idx}`} element={el} />;
      })}
      {!hasParticles && null}
    </View>
  );
}

export const AR_FILTERS: ARFilter[] = [
  {
    id: 'ar_cat_face',
    name: 'Cat Face',
    category: 'masks',
    preview: '🐱',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '🐱', scale: 1.6, animated: true, animationType: 'bounce', offsetY: -10 },
      { type: 'emoji', position: 'nose', content: '🐾', scale: 0.6, animated: true, animationType: 'pulse' },
      { type: 'shape', position: 'left_cheek', content: '', scale: 0.5, animated: true, animationType: 'glow', color: 'rgba(255,182,193,0.25)' },
      { type: 'shape', position: 'right_cheek', content: '', scale: 0.5, animated: true, animationType: 'glow', color: 'rgba(255,182,193,0.25)' },
    ],
  },
  {
    id: 'ar_dog_face',
    name: 'Puppy Face',
    category: 'masks',
    preview: '🐶',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '🐶', scale: 1.5, animated: true, animationType: 'bounce' },
      { type: 'emoji', position: 'nose', content: '🐕', scale: 0.5, animated: true, animationType: 'pulse' },
      { type: 'emoji', position: 'mouth', content: '👅', scale: 0.6, animated: true, animationType: 'wave' },
    ],
  },
  {
    id: 'ar_bunny',
    name: 'Bunny Ears',
    category: 'masks',
    preview: '🐰',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '🐰', scale: 1.8, animated: true, animationType: 'bounce', offsetY: -15 },
      { type: 'emoji', position: 'nose', content: '🩷', scale: 0.4, animated: true, animationType: 'pulse' },
      { type: 'shape', position: 'left_cheek', content: '', scale: 0.6, animated: true, animationType: 'glow', color: 'rgba(255,105,180,0.2)' },
      { type: 'shape', position: 'right_cheek', content: '', scale: 0.6, animated: true, animationType: 'glow', color: 'rgba(255,105,180,0.2)' },
    ],
  },
  {
    id: 'ar_fox',
    name: 'Fox Mask',
    category: 'masks',
    preview: '🦊',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '🦊', scale: 1.6, animated: true, animationType: 'bounce', offsetY: -8 },
      { type: 'emoji', position: 'nose', content: '🔸', scale: 0.4, animated: true, animationType: 'pulse' },
      { type: 'gradient', position: 'fullface', content: '', scale: 1.0, animated: true, animationType: 'breathe', color: 'rgba(255,140,0,0.06),transparent', opacity: 0.15 },
    ],
  },
  {
    id: 'ar_bear',
    name: 'Bear Face',
    category: 'masks',
    preview: '🐻',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '🐻', scale: 1.5, animated: true, animationType: 'pulse' },
      { type: 'emoji', position: 'nose', content: '🤎', scale: 0.4, animated: true, animationType: 'bounce' },
      { type: 'shape', position: 'cheeks', content: '', scale: 0.8, animated: true, animationType: 'glow', color: 'rgba(210,105,30,0.1)' },
    ],
  },
  {
    id: 'ar_panda',
    name: 'Panda',
    category: 'masks',
    preview: '🐼',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '🐼', scale: 1.7, animated: true, animationType: 'bounce', offsetY: -12 },
      { type: 'shape', position: 'left_eye', content: '', scale: 0.8, animated: true, animationType: 'breathe', color: 'rgba(0,0,0,0.12)' },
      { type: 'shape', position: 'right_eye', content: '', scale: 0.8, animated: true, animationType: 'breathe', color: 'rgba(0,0,0,0.12)' },
    ],
  },
  {
    id: 'ar_crown_royal',
    name: 'Royal Crown',
    category: 'frames',
    preview: '👑',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '👑', scale: 1.8, animated: true, animationType: 'float', offsetY: -20 },
      { type: 'particle', position: 'face', content: '12', scale: 1, animated: true, color: '#FFD700' },
      { type: 'gradient', position: 'fullface', content: '', scale: 1, animated: true, animationType: 'glow', color: 'rgba(255,215,0,0.08),transparent', opacity: 0.2 },
    ],
  },
  {
    id: 'ar_flower_crown',
    name: 'Flower Crown',
    category: 'frames',
    preview: '🌸',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '🌺', scale: 1.0, animated: true, animationType: 'pulse', offsetX: -40, offsetY: -5 },
      { type: 'emoji', position: 'top', content: '🌸', scale: 0.9, animated: true, animationType: 'pulse', offsetX: -15, offsetY: -12 },
      { type: 'emoji', position: 'top', content: '🌷', scale: 0.8, animated: true, animationType: 'float', offsetX: 10, offsetY: -10 },
      { type: 'emoji', position: 'top', content: '🌼', scale: 0.9, animated: true, animationType: 'pulse', offsetX: 35, offsetY: -5 },
      { type: 'emoji', position: 'top', content: '🌻', scale: 0.8, animated: true, animationType: 'float', offsetX: 55, offsetY: 2 },
      { type: 'particle', position: 'face', content: '8', scale: 1, animated: true, color: '#FFB6C1' },
    ],
  },
  {
    id: 'ar_angel_halo',
    name: 'Angel',
    category: 'frames',
    preview: '😇',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '😇', scale: 1.4, animated: true, animationType: 'float', offsetY: -25 },
      { type: 'emoji', position: 'fullface', content: '🪽', scale: 1.8, animated: true, animationType: 'breathe', offsetX: -60, offsetY: 40 },
      { type: 'emoji', position: 'fullface', content: '🪽', scale: 1.8, animated: true, animationType: 'breathe', offsetX: 60, offsetY: 40 },
      { type: 'gradient', position: 'frame', content: '', scale: 1, animated: true, animationType: 'glow', color: 'rgba(255,255,224,0.04),transparent', opacity: 0.15 },
    ],
  },
  {
    id: 'ar_devil',
    name: 'Devil',
    category: 'frames',
    preview: '😈',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '😈', scale: 1.5, animated: true, animationType: 'bounce', offsetY: -15 },
      { type: 'emoji', position: 'fullface', content: '🔥', scale: 0.8, animated: true, animationType: 'pulse', offsetX: -50, offsetY: 80 },
      { type: 'emoji', position: 'fullface', content: '🔥', scale: 0.8, animated: true, animationType: 'pulse', offsetX: 50, offsetY: 80 },
      { type: 'gradient', position: 'frame', content: '', scale: 1, animated: true, animationType: 'glow', color: 'rgba(255,0,0,0.04),transparent', opacity: 0.12 },
    ],
  },
  {
    id: 'ar_sparkle_eyes',
    name: 'Sparkle Eyes',
    category: 'effects',
    preview: '✨',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'left_eye', content: '✨', scale: 0.8, animated: true, animationType: 'sparkle' },
      { type: 'emoji', position: 'right_eye', content: '✨', scale: 0.8, animated: true, animationType: 'sparkle' },
      { type: 'particle', position: 'face', content: '10', scale: 1, animated: true, color: '#FFD700' },
    ],
  },
  {
    id: 'ar_heart_eyes',
    name: 'Heart Eyes',
    category: 'effects',
    preview: '😍',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'left_eye', content: '❤️', scale: 0.7, animated: true, animationType: 'pulse' },
      { type: 'emoji', position: 'right_eye', content: '❤️', scale: 0.7, animated: true, animationType: 'pulse' },
      { type: 'particle', position: 'face', content: '8', scale: 1, animated: true, color: '#FF2D55' },
    ],
  },
  {
    id: 'ar_star_burst',
    name: 'Star Burst',
    category: 'effects',
    preview: '⭐',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'forehead', content: '⭐', scale: 0.7, animated: true, animationType: 'rotate' },
      { type: 'emoji', position: 'left_cheek', content: '🌟', scale: 0.5, animated: true, animationType: 'sparkle' },
      { type: 'emoji', position: 'right_cheek', content: '🌟', scale: 0.5, animated: true, animationType: 'sparkle' },
      { type: 'particle', position: 'frame', content: '20', scale: 1, animated: true, color: '#FFD700' },
    ],
  },
  {
    id: 'ar_rainbow_aura',
    name: 'Rainbow Aura',
    category: 'effects',
    preview: '🌈',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '🌈', scale: 1.8, animated: true, animationType: 'float', offsetY: -25 },
      { type: 'gradient', position: 'fullface', content: '', scale: 1.2, animated: true, animationType: 'breathe', color: 'rgba(255,0,0,0.04),rgba(255,165,0,0.04),rgba(255,255,0,0.04),rgba(0,128,0,0.04),rgba(0,0,255,0.04)', opacity: 0.15 },
      { type: 'particle', position: 'frame', content: '15', scale: 1, animated: true, color: '#FF69B4' },
    ],
  },
  {
    id: 'ar_neon_frame',
    name: 'Neon Glow',
    category: 'effects',
    preview: '💫',
    isFree: true,
    elements: [
      { type: 'gradient', position: 'fullface', content: '', scale: 1.3, animated: true, animationType: 'glow', color: 'rgba(0,212,255,0.08),rgba(123,47,255,0.06)', opacity: 0.25 },
      { type: 'emoji', position: 'forehead', content: '💫', scale: 0.6, animated: true, animationType: 'sparkle' },
      { type: 'particle', position: 'face', content: '12', scale: 1, animated: true, color: '#00D4FF' },
    ],
  },
  {
    id: 'ar_snow_queen',
    name: 'Snow Queen',
    category: 'effects',
    preview: '❄️',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '❄️', scale: 1.0, animated: true, animationType: 'rotate', offsetX: -30, offsetY: -10 },
      { type: 'emoji', position: 'top', content: '❄️', scale: 0.8, animated: true, animationType: 'float', offsetX: 20, offsetY: -15 },
      { type: 'emoji', position: 'forehead', content: '💎', scale: 0.5, animated: true, animationType: 'sparkle' },
      { type: 'gradient', position: 'frame', content: '', scale: 1, animated: true, animationType: 'breathe', color: 'rgba(200,230,255,0.06),transparent', opacity: 0.1 },
      { type: 'particle', position: 'frame', content: '18', scale: 1, animated: true, color: '#B0E0E6' },
    ],
  },
  {
    id: 'ar_blush_cheeks',
    name: 'Blush Cheeks',
    category: 'makeup_ar',
    preview: '🥰',
    isFree: true,
    elements: [
      { type: 'shape', position: 'left_cheek', content: '', scale: 0.9, animated: true, animationType: 'breathe', color: 'rgba(255,105,180,0.2)', opacity: 0.3 },
      { type: 'shape', position: 'right_cheek', content: '', scale: 0.9, animated: true, animationType: 'breathe', color: 'rgba(255,105,180,0.2)', opacity: 0.3 },
      { type: 'emoji', position: 'left_cheek', content: '✨', scale: 0.3, animated: true, animationType: 'sparkle', offsetX: 5, offsetY: -5 },
      { type: 'emoji', position: 'right_cheek', content: '✨', scale: 0.3, animated: true, animationType: 'sparkle', offsetX: -5, offsetY: -5 },
    ],
  },
  {
    id: 'ar_freckles',
    name: 'Cute Freckles',
    category: 'makeup_ar',
    preview: '🌸',
    isFree: true,
    elements: [
      { type: 'shape', position: 'left_cheek', content: '', scale: 0.15, animated: false, color: 'rgba(180,120,80,0.35)', opacity: 0.4, offsetX: -5, offsetY: -3 },
      { type: 'shape', position: 'left_cheek', content: '', scale: 0.12, animated: false, color: 'rgba(180,120,80,0.3)', opacity: 0.35, offsetX: 8, offsetY: 2 },
      { type: 'shape', position: 'left_cheek', content: '', scale: 0.1, animated: false, color: 'rgba(180,120,80,0.3)', opacity: 0.35, offsetX: -2, offsetY: 6 },
      { type: 'shape', position: 'right_cheek', content: '', scale: 0.15, animated: false, color: 'rgba(180,120,80,0.35)', opacity: 0.4, offsetX: 5, offsetY: -3 },
      { type: 'shape', position: 'right_cheek', content: '', scale: 0.12, animated: false, color: 'rgba(180,120,80,0.3)', opacity: 0.35, offsetX: -8, offsetY: 2 },
      { type: 'shape', position: 'right_cheek', content: '', scale: 0.1, animated: false, color: 'rgba(180,120,80,0.3)', opacity: 0.35, offsetX: 2, offsetY: 6 },
      { type: 'shape', position: 'nose', content: '', scale: 0.1, animated: false, color: 'rgba(180,120,80,0.25)', opacity: 0.3, offsetX: 3 },
      { type: 'shape', position: 'nose', content: '', scale: 0.08, animated: false, color: 'rgba(180,120,80,0.25)', opacity: 0.3, offsetX: -4, offsetY: 3 },
    ],
  },
  {
    id: 'ar_glam_lashes',
    name: 'Glam Lashes',
    category: 'makeup_ar',
    preview: '💅',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'left_eye', content: '💫', scale: 0.4, animated: true, animationType: 'sparkle', offsetY: -8 },
      { type: 'emoji', position: 'right_eye', content: '💫', scale: 0.4, animated: true, animationType: 'sparkle', offsetY: -8 },
      { type: 'gradient', position: 'eyes', content: '', scale: 1.0, animated: true, animationType: 'glow', color: 'rgba(155,89,182,0.06),transparent', opacity: 0.15 },
    ],
  },
  {
    id: 'ar_lip_gloss',
    name: 'Lip Gloss',
    category: 'makeup_ar',
    preview: '💋',
    isFree: true,
    elements: [
      { type: 'shape', position: 'mouth', content: '', scale: 0.8, animated: true, animationType: 'glow', color: 'rgba(255,45,85,0.15)', opacity: 0.25 },
      { type: 'emoji', position: 'mouth', content: '✨', scale: 0.25, animated: true, animationType: 'sparkle', offsetX: 8, offsetY: -4 },
    ],
  },
  {
    id: 'ar_fairy_wings',
    name: 'Fairy Wings',
    category: 'fantasy',
    preview: '🧚',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '🧚', scale: 1.2, animated: true, animationType: 'float', offsetY: -20 },
      { type: 'emoji', position: 'fullface', content: '🦋', scale: 0.8, animated: true, animationType: 'float', offsetX: -55, offsetY: 30 },
      { type: 'emoji', position: 'fullface', content: '🦋', scale: 0.8, animated: true, animationType: 'float', offsetX: 55, offsetY: 30 },
      { type: 'particle', position: 'frame', content: '20', scale: 1, animated: true, color: '#E8A0BF' },
      { type: 'gradient', position: 'frame', content: '', scale: 1, animated: true, animationType: 'glow', color: 'rgba(232,160,191,0.05),transparent', opacity: 0.1 },
    ],
  },
  {
    id: 'ar_dragon',
    name: 'Dragon Fire',
    category: 'fantasy',
    preview: '🐉',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '🐉', scale: 1.6, animated: true, animationType: 'bounce', offsetY: -15 },
      { type: 'emoji', position: 'mouth', content: '🔥', scale: 0.7, animated: true, animationType: 'pulse', offsetY: 5 },
      { type: 'gradient', position: 'fullface', content: '', scale: 1.2, animated: true, animationType: 'glow', color: 'rgba(255,69,0,0.06),transparent', opacity: 0.15 },
      { type: 'particle', position: 'face', content: '10', scale: 1, animated: true, color: '#FF4500' },
    ],
  },
  {
    id: 'ar_mermaid',
    name: 'Mermaid',
    category: 'fantasy',
    preview: '🧜‍♀️',
    isFree: true,
    elements: [
      { type: 'emoji', position: 'top', content: '🧜‍♀️', scale: 1.3, animated: true, animationType: 'float', offsetY: -20 },
      { type: 'emoji', position: 'forehead', content: '🐚', scale: 0.5, animated: true, animationType: 'pulse' },
      { type: 'gradient', position: 'fullface', content: '', scale: 1.2, animated: true, animationType: 'breathe', color: 'rgba(0,191,255,0.06),rgba(127,255,212,0.04)', opacity: 0.15 },
      { type: 'particle', position: 'frame', content: '15', scale: 1, animated: true, color: '#00CED1' },
    ],
  },
  {
    id: 'ar_galaxy',
    name: 'Galaxy',
    category: 'fantasy',
    preview: '🌌',
    isFree: true,
    elements: [
      { type: 'gradient', position: 'frame', content: '', scale: 1, animated: true, animationType: 'breathe', color: 'rgba(75,0,130,0.06),rgba(0,0,80,0.04)', opacity: 0.12 },
      { type: 'emoji', position: 'forehead', content: '🌙', scale: 0.6, animated: true, animationType: 'glow', offsetX: -15 },
      { type: 'emoji', position: 'forehead', content: '⭐', scale: 0.4, animated: true, animationType: 'sparkle', offsetX: 15, offsetY: -5 },
      { type: 'particle', position: 'frame', content: '25', scale: 1, animated: true, color: '#9370DB' },
    ],
  },
];

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 12,
  },
  elementItem: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  elementText: {
    textAlign: 'center' as const,
  },
  particle: {
    position: 'absolute',
  },
});
