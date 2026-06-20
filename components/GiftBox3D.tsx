import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';

interface GiftBox3DProps {
  size?: number;
  onPress?: () => void;
  animated?: boolean;
  ribbonColor?: string;
  boxColor?: [string, string];
  lidColor?: [string, string];
}

function GiftBox3D({
  size = 44,
  onPress,
  animated = true,
  ribbonColor = '#FFD700',
  boxColor = ['#FF2D55', '#D4194A'],
  lidColor = ['#FF4D6F', '#FF2D55'],
}: GiftBox3DProps) {
  const bounceAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0.4)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated) return;

    const bounceLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, { toValue: -4, duration: 1200, useNativeDriver: true }),
        Animated.timing(bounceAnim, { toValue: 0, duration: 1200, useNativeDriver: true }),
      ])
    );

    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 0.9, duration: 1400, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0.4, duration: 1400, useNativeDriver: true }),
      ])
    );

    const rotateLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(rotateAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(rotateAnim, { toValue: -1, duration: 2000, useNativeDriver: true }),
        Animated.timing(rotateAnim, { toValue: 0, duration: 2000, useNativeDriver: true }),
      ])
    );

    const shimmerLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, { toValue: 1, duration: 2500, useNativeDriver: true }),
        Animated.timing(shimmerAnim, { toValue: 0, duration: 2500, useNativeDriver: true }),
      ])
    );

    bounceLoop.start();
    glowLoop.start();
    rotateLoop.start();
    shimmerLoop.start();

    return () => {
      bounceLoop.stop();
      glowLoop.stop();
      rotateLoop.stop();
      shimmerLoop.stop();
    };
  }, [animated, bounceAnim, glowAnim, rotateAnim, shimmerAnim]);

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.88,
      tension: 200,
      friction: 10,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      tension: 200,
      friction: 6,
      useNativeDriver: true,
    }).start();
  };

  const rotateInterpolate = rotateAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-3deg', '0deg', '3deg'],
  });

  const boxHeight = size * 0.55;
  const lidHeight = size * 0.3;
  const ribbonWidth = size * 0.14;
  const bowSize = size * 0.28;
  const bowLoopW = size * 0.22;
  const bowLoopH = size * 0.15;
  const depthOffset = size * 0.06;

  const content = (
    <Animated.View
      style={[
        styles.wrapper,
        {
          width: size,
          height: size,
          transform: [
            { translateY: bounceAnim },
            { scale: scaleAnim },
            { rotate: rotateInterpolate },
          ],
        },
      ]}
    >
      <Animated.View
        style={[
          styles.glowRing,
          {
            width: size * 1.35,
            height: size * 1.35,
            borderRadius: size * 0.675,
            opacity: glowAnim,
          },
        ]}
      />

      <View style={[styles.shadowBase, { width: size * 0.7, height: size * 0.1, borderRadius: size * 0.05, bottom: -size * 0.04 }]} />

      <View style={[styles.boxBody, { width: size * 0.78, height: boxHeight, bottom: 0 }]}>
        <View style={[styles.boxDepthRight, { width: depthOffset, height: boxHeight, right: -depthOffset, backgroundColor: boxColor[1] }]} />
        <View style={[styles.boxDepthBottom, { width: size * 0.78, height: depthOffset, bottom: -depthOffset, backgroundColor: boxColor[1] }]} />

        <LinearGradient
          colors={boxColor}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.boxFace, { width: size * 0.78, height: boxHeight, borderRadius: size * 0.06 }]}
        >
          <View style={[styles.ribbonVertical, { width: ribbonWidth, height: boxHeight, backgroundColor: ribbonColor }]} />
          <Animated.View
            style={[
              styles.shimmerOverlay,
              {
                width: size * 0.78,
                height: boxHeight,
                borderRadius: size * 0.06,
                opacity: shimmerAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.25, 0] }),
              },
            ]}
          />
        </LinearGradient>
      </View>

      <View style={[styles.lidWrap, { bottom: boxHeight - size * 0.04, width: size * 0.88, height: lidHeight }]}>
        <View style={[styles.lidDepthRight, { width: depthOffset, height: lidHeight, right: -depthOffset + 2, backgroundColor: lidColor[1] }]} />

        <LinearGradient
          colors={lidColor}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={[styles.lidFace, { width: size * 0.88, height: lidHeight, borderRadius: size * 0.07 }]}
        >
          <View style={[styles.ribbonHorizontal, { height: ribbonWidth, backgroundColor: ribbonColor }]} />
          <View style={[styles.lidEdge, { height: size * 0.03, bottom: 0, backgroundColor: 'rgba(0,0,0,0.15)' }]} />
        </LinearGradient>
      </View>

      <View style={[styles.bowCenter, { bottom: boxHeight + lidHeight - size * 0.14, width: bowSize, height: bowSize }]}>
        <View style={[styles.bowLoopLeft, {
          width: bowLoopW,
          height: bowLoopH,
          borderRadius: bowLoopH / 2,
          borderColor: ribbonColor,
          left: -bowLoopW * 0.35,
          top: bowLoopH * 0.15,
          transform: [{ rotate: '-25deg' }],
        }]} />
        <View style={[styles.bowLoopRight, {
          width: bowLoopW,
          height: bowLoopH,
          borderRadius: bowLoopH / 2,
          borderColor: ribbonColor,
          right: -bowLoopW * 0.35,
          top: bowLoopH * 0.15,
          transform: [{ rotate: '25deg' }],
        }]} />
        <View style={[styles.bowKnot, {
          width: size * 0.1,
          height: size * 0.1,
          borderRadius: size * 0.05,
          backgroundColor: ribbonColor,
        }]} />
        <View style={[styles.bowTailLeft, {
          width: size * 0.06,
          height: size * 0.12,
          backgroundColor: ribbonColor,
          left: -size * 0.02,
          bottom: -size * 0.06,
          transform: [{ rotate: '-15deg' }],
        }]} />
        <View style={[styles.bowTailRight, {
          width: size * 0.06,
          height: size * 0.12,
          backgroundColor: ribbonColor,
          right: -size * 0.02,
          bottom: -size * 0.06,
          transform: [{ rotate: '15deg' }],
        }]} />
      </View>

      <Animated.View
        style={[
          styles.sparkle,
          {
            top: size * 0.05,
            right: size * 0.05,
            opacity: shimmerAnim.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: [0, 1, 0, 0.8] }),
            transform: [{ scale: shimmerAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 1.2, 0.5] }) }],
          },
        ]}
      >
        <View style={[styles.sparkleCore, { width: size * 0.06, height: size * 0.06, borderRadius: size * 0.03 }]} />
      </Animated.View>

      <Animated.View
        style={[
          styles.sparkle,
          {
            top: size * 0.22,
            left: size * 0.02,
            opacity: shimmerAnim.interpolate({ inputRange: [0, 0.4, 0.7, 1], outputRange: [0.8, 0, 1, 0] }),
            transform: [{ scale: shimmerAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.8, 0.4, 1] }) }],
          },
        ]}
      >
        <View style={[styles.sparkleCore, { width: size * 0.04, height: size * 0.04, borderRadius: size * 0.02 }]} />
      </Animated.View>

      <Animated.View
        style={[
          styles.sparkle,
          {
            bottom: size * 0.08,
            left: size * 0.08,
            opacity: shimmerAnim.interpolate({ inputRange: [0, 0.5, 0.8, 1], outputRange: [0, 0.6, 1, 0] }),
            transform: [{ scale: shimmerAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.3, 1, 0.6] }) }],
          },
        ]}
      >
        <View style={[styles.sparkleCore, { width: size * 0.05, height: size * 0.05, borderRadius: size * 0.025 }]} />
      </Animated.View>
    </Animated.View>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={1}
        style={styles.touchable}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={styles.touchable}>{content}</View>;
}

export default React.memo(GiftBox3D);

const styles = StyleSheet.create({
  touchable: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapper: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  glowRing: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 45, 85, 0.15)',
  },
  shadowBase: {
    position: 'absolute',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  boxBody: {
    position: 'absolute',
    alignItems: 'center',
  },
  boxFace: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxDepthRight: {
    position: 'absolute',
    top: 2,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
  },
  boxDepthBottom: {
    position: 'absolute',
    left: 2,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  ribbonVertical: {
    position: 'absolute',
  },
  shimmerOverlay: {
    position: 'absolute',
    backgroundColor: '#FFF',
  },
  lidWrap: {
    position: 'absolute',
    alignItems: 'center',
  },
  lidFace: {
    overflow: 'hidden',
    justifyContent: 'center',
  },
  lidDepthRight: {
    position: 'absolute',
    top: 2,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  ribbonHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  lidEdge: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  bowCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bowLoopLeft: {
    position: 'absolute',
    borderWidth: 2.5,
    backgroundColor: 'transparent',
  },
  bowLoopRight: {
    position: 'absolute',
    borderWidth: 2.5,
    backgroundColor: 'transparent',
  },
  bowKnot: {
    zIndex: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 3,
  },
  bowTailLeft: {
    position: 'absolute',
    borderRadius: 2,
  },
  bowTailRight: {
    position: 'absolute',
    borderRadius: 2,
  },
  sparkle: {
    position: 'absolute',
  },
  sparkleCore: {
    backgroundColor: '#FFF',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 4,
  },
});
