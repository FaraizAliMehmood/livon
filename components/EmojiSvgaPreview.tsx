import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SvgaPlayer as RNSvgaPlayer } from '@jayming/svga-player-rn';
import type { EmojiSticker } from '../types';

interface EmojiSvgaPreviewProps {
  emoji: Pick<EmojiSticker, 'svgaUrl' | 'animationFile' | 'preview'>;
  size?: number;
  loop?: boolean;
}

export function getEmojiSvgaUrl(
  emoji: Pick<EmojiSticker, 'svgaUrl' | 'animationFile'>,
): string | undefined {
  const fromAnim = emoji.animationFile?.url?.trim();
  if (fromAnim) {
    return fromAnim;
  }

  const fromSvga = emoji.svgaUrl?.trim();
  if (fromSvga) {
    return fromSvga;
  }

  return undefined;
}

export function emojiHasSvga(
  emoji: Pick<EmojiSticker, 'svgaUrl' | 'animationFile'>,
): boolean {
  return Boolean(getEmojiSvgaUrl(emoji));
}

function EmojiSvgaPreview({ emoji, size = 42, loop = true }: EmojiSvgaPreviewProps) {
  const svgaUrl = getEmojiSvgaUrl(emoji);

  if (!emojiHasSvga(emoji) || !svgaUrl) {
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

export default React.memo(EmojiSvgaPreview);

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
