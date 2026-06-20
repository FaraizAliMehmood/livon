import React, { useEffect, useRef, useCallback } from 'react';
import { View, StyleSheet, Animated, Dimensions, Text } from 'react-native';

const { width, height } = Dimensions.get('window');

export interface ActiveSticker {
  id: string;
  emoji: string;
  name: string;
  position: 'forehead' | 'eyes' | 'nose' | 'cheeks' | 'chin' | 'fullface' | 'top' | 'frame';
  scale: number;
  animated: boolean;
  animationType?: 'bounce' | 'pulse' | 'sparkle' | 'float' | 'rotate' | 'glow';
}

interface BeautyStickerOverlayProps {
  stickers: ActiveSticker[];
  visible: boolean;
}

interface StickerRenderProps {
  sticker: ActiveSticker;
}

function AnimatedSticker({ sticker }: StickerRenderProps) {
  const animValue = useRef(new Animated.Value(0)).current;
  const pulseValue = useRef(new Animated.Value(1)).current;
  const rotateValue = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    if (!sticker.animated) return;

    let animation: Animated.CompositeAnimation | null = null;

    switch (sticker.animationType) {
      case 'bounce':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(animValue, { toValue: -8, duration: 600, useNativeDriver: true }),
            Animated.timing(animValue, { toValue: 0, duration: 600, useNativeDriver: true }),
          ])
        );
        break;
      case 'pulse':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(pulseValue, { toValue: 1.15, duration: 800, useNativeDriver: true }),
            Animated.timing(pulseValue, { toValue: 1, duration: 800, useNativeDriver: true }),
          ])
        );
        break;
      case 'sparkle':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(glowOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
            Animated.timing(glowOpacity, { toValue: 0.3, duration: 400, useNativeDriver: true }),
            Animated.delay(200),
          ])
        );
        break;
      case 'float':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(animValue, { toValue: -12, duration: 1200, useNativeDriver: true }),
            Animated.timing(animValue, { toValue: 0, duration: 1200, useNativeDriver: true }),
          ])
        );
        break;
      case 'rotate':
        animation = Animated.loop(
          Animated.timing(rotateValue, { toValue: 1, duration: 3000, useNativeDriver: true })
        );
        break;
      case 'glow':
        animation = Animated.loop(
          Animated.sequence([
            Animated.timing(glowOpacity, { toValue: 0.9, duration: 1000, useNativeDriver: true }),
            Animated.timing(glowOpacity, { toValue: 0.2, duration: 1000, useNativeDriver: true }),
          ])
        );
        break;
    }

    if (animation) {
      animation.start();
      return () => animation?.stop();
    }
  }, [sticker.animated, sticker.animationType, animValue, pulseValue, rotateValue, glowOpacity]);

  const getPositionStyle = useCallback(() => {
    const baseSize = 60 * sticker.scale;
    switch (sticker.position) {
      case 'forehead':
        return { top: height * 0.18, left: width / 2 - baseSize / 2, width: baseSize, height: baseSize };
      case 'eyes':
        return { top: height * 0.25, left: width / 2 - baseSize / 2, width: baseSize, height: baseSize };
      case 'nose':
        return { top: height * 0.32, left: width / 2 - baseSize / 2, width: baseSize, height: baseSize };
      case 'cheeks':
        return { top: height * 0.30, left: width / 2 - baseSize * 0.9, width: baseSize * 1.8, height: baseSize };
      case 'chin':
        return { top: height * 0.40, left: width / 2 - baseSize / 2, width: baseSize, height: baseSize };
      case 'fullface':
        return { top: height * 0.15, left: width / 2 - baseSize * 1.2, width: baseSize * 2.4, height: baseSize * 2.4 };
      case 'top':
        return { top: height * 0.10, left: width / 2 - baseSize * 1.1, width: baseSize * 2.2, height: baseSize * 1.2 };
      case 'frame':
        return { top: 0, left: 0, width: width, height: height };
      default:
        return { top: height * 0.25, left: width / 2 - baseSize / 2, width: baseSize, height: baseSize };
    }
  }, [sticker.position, sticker.scale]);

  const positionStyle = getPositionStyle();
  const fontSize = sticker.position === 'frame' ? 80 : Math.min(positionStyle.width, positionStyle.height) * 0.7;

  const spin = rotateValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.View
      style={[
        styles.stickerItem,
        positionStyle,
        {
          transform: [
            { translateY: animValue },
            { scale: pulseValue },
            { rotate: sticker.animationType === 'rotate' ? spin : '0deg' },
          ],
          opacity: sticker.animationType === 'sparkle' || sticker.animationType === 'glow' ? glowOpacity : 1,
        },
      ]}
      pointerEvents="none"
    >
      <Text style={[styles.stickerEmoji, { fontSize }]}>{sticker.emoji}</Text>
    </Animated.View>
  );
}

export default function BeautyStickerOverlay({ stickers, visible }: BeautyStickerOverlayProps) {
  if (!visible || stickers.length === 0) return null;

  return (
    <View style={styles.container} pointerEvents="none">
      {stickers.map(sticker => (
        <AnimatedSticker key={sticker.id} sticker={sticker} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
  },
  stickerItem: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickerEmoji: {
    textAlign: 'center' as const,
  },
});
