import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SvgaPlayer as RNSvgaPlayer } from '@jayming/svga-player-rn';
import { getGiftSvgaUrl, giftHasSvga } from '../lib/gift-assets';
import type { Gift } from '../types';

interface GiftSvgaPreviewProps {
  gift: Pick<Gift, 'svgaUrl' | 'animationFile' | 'icon'>;
  size?: number;
  loop?: boolean;
}

function GiftSvgaPreview({ gift, size = 42, loop = true }: GiftSvgaPreviewProps) {
  const svgaUrl = getGiftSvgaUrl(gift);

  if (!giftHasSvga(gift) || !svgaUrl) {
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

export default React.memo(GiftSvgaPreview);

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
