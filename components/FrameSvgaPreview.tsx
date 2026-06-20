import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SvgaPlayer as RNSvgaPlayer } from '@jayming/svga-player-rn';
import type { AvatarFrame } from '../types';

interface FrameSvgaPreviewProps {
  frame: Pick<AvatarFrame, 'animationFile'>;
  size?: number;
  loop?: boolean;
}

export function getFrameSvgaUrl(
  frame: Pick<AvatarFrame, 'animationFile'>,
): string | undefined {
  return frame.animationFile?.url?.trim() || undefined;
}

export function frameHasSvga(frame: Pick<AvatarFrame, 'animationFile'>): boolean {
  return Boolean(getFrameSvgaUrl(frame));
}

function FrameSvgaPreview({ frame, size = 48, loop = true }: FrameSvgaPreviewProps) {
  const svgaUrl = getFrameSvgaUrl(frame);

  if (!frameHasSvga(frame) || !svgaUrl) {
    return null;
  }

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <RNSvgaPlayer
        source={svgaUrl}
        style={{ width: size, height: size }}
        autoPlay
        loops={loop ? 0 : 1}
        clearsAfterStop={false}
      />
    </View>
  );
}

export default React.memo(FrameSvgaPreview);

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
