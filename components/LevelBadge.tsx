import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { getLevelIconUrl } from '../constants/levelIcons';

interface LevelBadgeProps {
  level: number;
  size?: 'tiny' | 'small' | 'medium';
}

const LEVEL_TIERS: {
  min: number;
  gradient: readonly [string, string, string];
  label: string;
  glow: string;
  borderColors: readonly [string, string];
}[] = [
  {
    min: 50,
    gradient: ['#FF1744', '#D50000', '#B71C1C'] as const,
    label: 'Legend',
    glow: '#FF1744',
    borderColors: ['#FFD740', '#FF6D00'] as const,
  },
  {
    min: 40,
    gradient: ['#00E5FF', '#00B0FF', '#0091EA'] as const,
    label: 'Master',
    glow: '#00E5FF',
    borderColors: ['#84FFFF', '#00B8D4'] as const,
  },
  {
    min: 30,
    gradient: ['#FFD600', '#FFAB00', '#FF6D00'] as const,
    label: 'Elite',
    glow: '#FFD600',
    borderColors: ['#FFF176', '#FFB300'] as const,
  },
  {
    min: 20,
    gradient: ['#E040FB', '#AA00FF', '#7B1FA2'] as const,
    label: 'Pro',
    glow: '#E040FB',
    borderColors: ['#EA80FC', '#9C27B0'] as const,
  },
  {
    min: 10,
    gradient: ['#448AFF', '#2962FF', '#1A237E'] as const,
    label: 'Rising',
    glow: '#448AFF',
    borderColors: ['#82B1FF', '#304FFE'] as const,
  },
  {
    min: 0,
    gradient: ['#78909C', '#546E7A', '#37474F'] as const,
    label: 'New',
    glow: '#78909C',
    borderColors: ['#B0BEC5', '#455A64'] as const,
  },
];

function getTier(level: number) {
  return LEVEL_TIERS.find(t => level >= t.min) ?? LEVEL_TIERS[LEVEL_TIERS.length - 1];
}

function LevelBadge({ level, size = 'small' }: LevelBadgeProps) {
  const tier = getTier(level);
  const iconUrl = getLevelIconUrl(level);
  const isTiny = size === 'tiny';
  const isMedium = size === 'medium';

  return (
    <View style={[styles.outerWrap, isTiny && styles.outerTiny, isMedium && styles.outerMedium]}>
      <LinearGradient
        colors={[...tier.borderColors]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.borderGrad, isTiny && styles.borderTiny, isMedium && styles.borderMedium]}
      >
        <LinearGradient
          colors={[...tier.gradient]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.badge, isTiny && styles.badgeTiny, isMedium && styles.badgeMedium]}
        >
          <View style={[styles.innerHighlight, isTiny && styles.highlightTiny]} />
          <Image
            source={{ uri: iconUrl }}
            style={[styles.iconImage, isTiny && styles.iconImageTiny, isMedium && styles.iconImageMedium]}
            resizeMode="contain"
          />
          <Text style={[styles.text, isTiny && styles.textTiny, isMedium && styles.textMedium]}>
            {isTiny ? level : `Lv.${level}`}
          </Text>
        </LinearGradient>
      </LinearGradient>
    </View>
  );
}

export default React.memo(LevelBadge);

const styles = StyleSheet.create({
  outerWrap: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
    elevation: 4,
  },
  outerTiny: {
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 2,
  },
  outerMedium: {
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 6,
  },
  borderGrad: {
    borderRadius: 9,
    padding: 1,
  },
  borderTiny: {
    borderRadius: 6,
    padding: 0.5,
  },
  borderMedium: {
    borderRadius: 11,
    padding: 1.5,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    gap: 2,
    overflow: 'hidden',
  },
  badgeTiny: {
    borderRadius: 5,
    paddingHorizontal: 3,
    paddingVertical: 1,
    gap: 1,
  },
  badgeMedium: {
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 3,
    gap: 3,
  },
  innerHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%' as unknown as number,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  highlightTiny: {
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  iconImage: {
    width: 13,
    height: 13,
  },
  iconImageTiny: {
    width: 10,
    height: 10,
  },
  iconImageMedium: {
    width: 16,
    height: 16,
  },
  text: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800' as const,
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  textTiny: {
    fontSize: 7,
    fontWeight: '800' as const,
  },
  textMedium: {
    fontSize: 11,
    fontWeight: '800' as const,
  },
});
