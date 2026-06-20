import React, { useMemo, useState, useCallback, useEffect } from 'react';
import { View, StyleSheet, Image } from 'react-native';
import { useIsFocused, useFocusEffect } from '@react-navigation/native';
import { SvgaPlayer as RNSvgaPlayer } from '@jayming/svga-player-rn';
import { LinearGradient } from 'react-native-linear-gradient';
import { useFrame } from '../providers/FrameProvider';

interface AvatarWithFrameProps {
  uri: string;
  size: number;
  isCurrentUser?: boolean;
  frameColors?: readonly [string, string];
  frameSvgaUrl?: string;
  showFrame?: boolean;
}

function getSvgaOverlaySize(avatarSize: number): number {
  if (avatarSize >= 64) return Math.round(avatarSize * 2.15);
  if (avatarSize >= 40) return Math.round(avatarSize * 1.95);
  return Math.round(avatarSize * 1.75);
}

function AvatarWithFrame({
  uri,
  size,
  isCurrentUser = false,
  frameColors,
  frameSvgaUrl,
  showFrame = true,
}: AvatarWithFrameProps) {
  const { equippedFrame } = useFrame();

  const svgaUrl = useMemo(() => {
    const fromEquipped = isCurrentUser ? equippedFrame?.animationFile?.url?.trim() : '';
    const fromProp = frameSvgaUrl?.trim() || '';
    return fromEquipped || fromProp;
  }, [isCurrentUser, equippedFrame, frameSvgaUrl]);

  const hasSvgaFrame = Boolean(svgaUrl);
  const isFocused = useIsFocused();
  const [playToken, setPlayToken] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!svgaUrl) return;
      setPlayToken((token) => token + 1);
    }, [svgaUrl]),
  );

  useEffect(() => {
    if (!svgaUrl) return;
    setPlayToken((token) => token + 1);
  }, [svgaUrl]);

  const shouldShowGradientFrame =
    showFrame && !hasSvgaFrame && (isCurrentUser ? !!equippedFrame : !!frameColors);

  const colors = useMemo(() => {
    if (isCurrentUser && equippedFrame) {
      return equippedFrame.colors;
    }
    return frameColors ?? (['#FF2D55', '#FF2D55'] as const);
  }, [isCurrentUser, equippedFrame, frameColors]);

  const frameThickness = Math.max(3, Math.round(size * 0.06));
  const outerPadding = Math.max(2, Math.round(size * 0.04));
  const totalFrameSize = size + (frameThickness + outerPadding) * 2;

  if (hasSvgaFrame) {
    const overlaySize = getSvgaOverlaySize(size);
    const inset = Math.round((overlaySize - size) / 2);

    return (
      <View style={[styles.svgaFrameRoot, { width: overlaySize, height: overlaySize }]}>
        <Image
          source={{ uri }}
          style={{
            position: 'absolute',
            top: inset,
            left: inset,
            width: size,
            height: size,
            borderRadius: size / 2,
            zIndex: 1,
          }}
        />
        <View
          pointerEvents="none"
          style={[styles.svgaFrameLayer, { width: overlaySize, height: overlaySize }]}
        >
          {isFocused ? (
            <RNSvgaPlayer
              key={`${svgaUrl}-${playToken}`}
              source={svgaUrl}
              style={{ width: overlaySize, height: overlaySize }}
              autoPlay
              loops={0}
              clearsAfterStop={false}
            />
          ) : null}
        </View>
      </View>
    );
  }

  if (!shouldShowGradientFrame) {
    return (
      <View style={{ width: size, height: size }}>
        <Image
          source={{ uri }}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
          }}
        />
      </View>
    );
  }

  return (
    <View style={{ width: totalFrameSize, height: totalFrameSize, alignItems: 'center', justifyContent: 'center' }}>
      <LinearGradient
        colors={[...colors]}
        style={{
          width: totalFrameSize,
          height: totalFrameSize,
          borderRadius: totalFrameSize / 2,
          alignItems: 'center',
          justifyContent: 'center',
        }}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View
          style={{
            width: totalFrameSize - frameThickness * 2,
            height: totalFrameSize - frameThickness * 2,
            borderRadius: (totalFrameSize - frameThickness * 2) / 2,
            backgroundColor: '#0B0B1A',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Image
            source={{ uri }}
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
            }}
          />
        </View>
      </LinearGradient>
      <View style={styles.glowDotTopRight}>
        <View style={[styles.glowDot, { backgroundColor: colors[0] }]} />
      </View>
      <View style={styles.glowDotBottomLeft}>
        <View style={[styles.glowDot, { backgroundColor: colors[1] }]} />
      </View>
    </View>
  );
}

export default React.memo(AvatarWithFrame);

const styles = StyleSheet.create({
  svgaFrameRoot: {
    position: 'relative',
    overflow: 'visible',
  },
  svgaFrameLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowDotTopRight: {
    position: 'absolute',
    top: '10%',
    right: '5%',
  },
  glowDotBottomLeft: {
    position: 'absolute',
    bottom: '10%',
    left: '5%',
  },
  glowDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    opacity: 0.7,
  },
});
