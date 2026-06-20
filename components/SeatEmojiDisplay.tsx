import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SvgaPlayer as RNSvgaPlayer } from '@jayming/svga-player-rn';
import type { EmojiSticker } from '../types';
import { emojiHasSvga, getEmojiSvgaUrl } from './EmojiSvgaPreview';

interface SeatEmojiDisplayProps {
  emoji: EmojiSticker;
  size?: number;
  onFinish?: () => void;
}

function SeatEmojiDisplay({ emoji, size = 72, onFinish }: SeatEmojiDisplayProps) {
  const svgaUrl = getEmojiSvgaUrl(emoji);

  if (emojiHasSvga(emoji) && svgaUrl) {
    return (
      <View style={[styles.wrap, { width: size, height: size }]}>
        <RNSvgaPlayer
          source={svgaUrl}
          style={{ width: size, height: size }}
          autoPlay
          loops={1}
          clearsAfterStop={false}
          onFinished={onFinish}
        />
      </View>
    );
  }

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Text style={[styles.preview, { fontSize: size * 0.55 }]}>{emoji.preview}</Text>
    </View>
  );
}

export default React.memo(SeatEmojiDisplay);

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: {
    textAlign: 'center',
  },
});
