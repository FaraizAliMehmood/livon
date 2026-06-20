import React, { useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Animated,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import { ArrowLeft, Lock } from 'lucide-react-native';
import Colors from '../constants/colors';
import { currentUser } from '../mocks/data';
import LevelBadge from '../components/LevelBadge';
import { getLevelIconUrl } from '../constants/levelIcons';
import type { RootStackParamList } from '../types/navigation';

type LevelListNavigation = NativeStackNavigationProp<RootStackParamList, 'LevelList'>;

interface LevelData {
  level: number;
  tier: string;
  icon: string;
  iconUrl: string;
  coinsRequired: number;
  sendsRequired: number;
  gradient: readonly [string, string];
  glow: string;
  perks: string[];
}

const ALL_LEVELS: LevelData[] = [
  { level: 1, tier: 'New', icon: '🛡️', iconUrl: getLevelIconUrl(1), coinsRequired: 0, sendsRequired: 0, gradient: ['#78909C', '#546E7A'], glow: '#78909C', perks: ['Basic chat access'] },
  { level: 2, tier: 'New', icon: '🛡️', iconUrl: getLevelIconUrl(2), coinsRequired: 100, sendsRequired: 5, gradient: ['#78909C', '#546E7A'], glow: '#78909C', perks: ['Send stickers'] },
  { level: 3, tier: 'New', icon: '🛡️', iconUrl: getLevelIconUrl(3), coinsRequired: 300, sendsRequired: 15, gradient: ['#78909C', '#546E7A'], glow: '#78909C', perks: ['Profile frame (Basic)'] },
  { level: 5, tier: 'New', icon: '🛡️', iconUrl: getLevelIconUrl(4), coinsRequired: 800, sendsRequired: 40, gradient: ['#78909C', '#546E7A'], glow: '#78909C', perks: ['Audio room access'] },
  { level: 7, tier: 'New', icon: '🛡️', iconUrl: getLevelIconUrl(5), coinsRequired: 1500, sendsRequired: 80, gradient: ['#78909C', '#546E7A'], glow: '#78909C', perks: ['Create party rooms'] },
  { level: 10, tier: 'Rising', icon: '🌟', iconUrl: getLevelIconUrl(6), coinsRequired: 3000, sendsRequired: 150, gradient: ['#448AFF', '#2962FF'], glow: '#448AFF', perks: ['Rising badge', 'Entry effects'] },
  { level: 12, tier: 'Rising', icon: '🌟', iconUrl: getLevelIconUrl(7), coinsRequired: 5000, sendsRequired: 250, gradient: ['#448AFF', '#2962FF'], glow: '#448AFF', perks: ['Custom bio colors'] },
  { level: 15, tier: 'Rising', icon: '🌟', iconUrl: getLevelIconUrl(8), coinsRequired: 8000, sendsRequired: 400, gradient: ['#448AFF', '#2962FF'], glow: '#448AFF', perks: ['Gift combos unlock'] },
  { level: 18, tier: 'Rising', icon: '🌟', iconUrl: getLevelIconUrl(9), coinsRequired: 12000, sendsRequired: 600, gradient: ['#448AFF', '#2962FF'], glow: '#448AFF', perks: ['Priority in rankings'] },
  { level: 20, tier: 'Pro', icon: '⚡', iconUrl: getLevelIconUrl(10), coinsRequired: 18000, sendsRequired: 900, gradient: ['#E040FB', '#AA00FF'], glow: '#E040FB', perks: ['Pro badge', 'Animated frames'] },
  { level: 22, tier: 'Pro', icon: '⚡', iconUrl: getLevelIconUrl(11), coinsRequired: 25000, sendsRequired: 1200, gradient: ['#E040FB', '#AA00FF'], glow: '#E040FB', perks: ['Exclusive gifts unlock'] },
  { level: 25, tier: 'Pro', icon: '⚡', iconUrl: getLevelIconUrl(12), coinsRequired: 35000, sendsRequired: 1800, gradient: ['#E040FB', '#AA00FF'], glow: '#E040FB', perks: ['Special entry animation'] },
  { level: 28, tier: 'Pro', icon: '⚡', iconUrl: getLevelIconUrl(13), coinsRequired: 50000, sendsRequired: 2500, gradient: ['#E040FB', '#AA00FF'], glow: '#E040FB', perks: ['1.2x coin bonus'] },
  { level: 30, tier: 'Elite', icon: '🔥', iconUrl: getLevelIconUrl(14), coinsRequired: 70000, sendsRequired: 3500, gradient: ['#FFD600', '#FF6D00'], glow: '#FFD600', perks: ['Elite badge', 'Luxury gifts'] },
  { level: 33, tier: 'Elite', icon: '🔥', iconUrl: getLevelIconUrl(15), coinsRequired: 100000, sendsRequired: 5000, gradient: ['#FFD600', '#FF6D00'], glow: '#FFD600', perks: ['Global announcement'] },
  { level: 35, tier: 'Elite', icon: '🔥', iconUrl: getLevelIconUrl(16), coinsRequired: 140000, sendsRequired: 7000, gradient: ['#FFD600', '#FF6D00'], glow: '#FFD600', perks: ['1.5x coin bonus'] },
  { level: 38, tier: 'Elite', icon: '🔥', iconUrl: getLevelIconUrl(17), coinsRequired: 200000, sendsRequired: 10000, gradient: ['#FFD600', '#FF6D00'], glow: '#FFD600', perks: ['VIP room access'] },
  { level: 40, tier: 'Master', icon: '💎', iconUrl: getLevelIconUrl(18), coinsRequired: 300000, sendsRequired: 15000, gradient: ['#00E5FF', '#0091EA'], glow: '#00E5FF', perks: ['Master badge', 'Diamond frame'] },
  { level: 43, tier: 'Master', icon: '💎', iconUrl: getLevelIconUrl(19), coinsRequired: 450000, sendsRequired: 22000, gradient: ['#00E5FF', '#0091EA'], glow: '#00E5FF', perks: ['Exclusive master gifts'] },
  { level: 45, tier: 'Master', icon: '💎', iconUrl: getLevelIconUrl(20), coinsRequired: 650000, sendsRequired: 32000, gradient: ['#00E5FF', '#0091EA'], glow: '#00E5FF', perks: ['2x coin bonus'] },
  { level: 48, tier: 'Master', icon: '💎', iconUrl: getLevelIconUrl(21), coinsRequired: 900000, sendsRequired: 45000, gradient: ['#00E5FF', '#0091EA'], glow: '#00E5FF', perks: ['Custom chat bubbles'] },
  { level: 50, tier: 'Legend', icon: '👑', iconUrl: getLevelIconUrl(22), coinsRequired: 1200000, sendsRequired: 60000, gradient: ['#FF1744', '#D50000'], glow: '#FF1744', perks: ['Legend badge', 'All perks unlocked'] },
  { level: 55, tier: 'Legend', icon: '👑', iconUrl: getLevelIconUrl(23), coinsRequired: 1800000, sendsRequired: 90000, gradient: ['#FF1744', '#D50000'], glow: '#FF1744', perks: ['Legend crown frame'] },
  { level: 60, tier: 'Legend', icon: '👑', iconUrl: getLevelIconUrl(24), coinsRequired: 2500000, sendsRequired: 125000, gradient: ['#FF1744', '#D50000'], glow: '#FF1744', perks: ['3x coin bonus', 'Mythic entry'] },
];

const TIER_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  'New': { bg: '#546E7A15', text: '#90A4AE', border: '#546E7A30' },
  'Rising': { bg: '#448AFF12', text: '#82B1FF', border: '#448AFF25' },
  'Pro': { bg: '#E040FB12', text: '#EA80FC', border: '#E040FB25' },
  'Elite': { bg: '#FFD60012', text: '#FFF176', border: '#FFD60025' },
  'Master': { bg: '#00E5FF12', text: '#84FFFF', border: '#00E5FF25' },
  'Legend': { bg: '#FF174412', text: '#FF8A80', border: '#FF174425' },
};

function formatCoins(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(0)}K`;
  return n.toString();
}

export default function LevelListScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<LevelListNavigation>();
  const userLevel = currentUser.level;
  const progressAnim = useRef(new Animated.Value(0)).current;

  const currentLevelData = ALL_LEVELS.reduce<LevelData | null>((acc, l) => {
    if (l.level <= userLevel) return l;
    return acc;
  }, null) ?? ALL_LEVELS[0];

  const nextLevelData = ALL_LEVELS.find(l => l.level > userLevel) ?? ALL_LEVELS[ALL_LEVELS.length - 1];

  const progressPercent = nextLevelData.level > currentLevelData.level
    ? ((userLevel - currentLevelData.level) / (nextLevelData.level - currentLevelData.level))
    : 1;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progressPercent,
      duration: 1200,
      useNativeDriver: false,
    }).start();
  }, [progressPercent, progressAnim]);

  const renderLevelCard = useCallback((item: LevelData, index: number) => {
    const isUnlocked = userLevel >= item.level;
    const isCurrent = userLevel >= item.level && (index === ALL_LEVELS.length - 1 || userLevel < ALL_LEVELS[index + 1].level);
    const tierStyle = TIER_COLORS[item.tier] ?? TIER_COLORS['New'];

    return (
      <View
        key={`level-${item.level}`}
        style={[
          styles.levelCard,
          { borderColor: isCurrent ? item.glow + '60' : tierStyle.border },
          isCurrent && { borderWidth: 1.5, backgroundColor: tierStyle.bg },
        ]}
      >
        {isCurrent && (
          <View style={[styles.currentTag, { backgroundColor: item.glow }]}>
            <Text style={styles.currentTagText}>CURRENT</Text>
          </View>
        )}

        <View style={styles.levelCardRow}>
          <View style={styles.levelIconArea}>
            <LinearGradient
              colors={[...item.gradient]}
              style={styles.levelIconCircle}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Image source={{ uri: item.iconUrl }} style={styles.levelIconImage} resizeMode="contain" />
            </LinearGradient>
            {!isUnlocked && (
              <View style={styles.lockOverlay}>
                <Lock size={12} color="#FFF" />
              </View>
            )}
          </View>

          <View style={styles.levelCardInfo}>
            <View style={styles.levelCardHeader}>
              <Text style={[styles.levelCardTitle, !isUnlocked && styles.lockedText]}>
                Level {item.level}
              </Text>
              <View style={[styles.tierChip, { backgroundColor: tierStyle.bg, borderColor: tierStyle.border }]}>
                <Text style={[styles.tierChipText, { color: tierStyle.text }]}>{item.tier}</Text>
              </View>
            </View>

            <View style={styles.requirementsRow}>
              <View style={styles.reqItem}>
                <Text style={styles.reqIcon}>🪙</Text>
                <Text style={[styles.reqValue, !isUnlocked && styles.lockedText]}>
                  {formatCoins(item.coinsRequired)}
                </Text>
                <Text style={styles.reqLabel}>coins</Text>
              </View>
              <View style={styles.reqDot} />
              <View style={styles.reqItem}>
                <Text style={styles.reqIcon}>📤</Text>
                <Text style={[styles.reqValue, !isUnlocked && styles.lockedText]}>
                  {formatCoins(item.sendsRequired)}
                </Text>
                <Text style={styles.reqLabel}>sends</Text>
              </View>
            </View>

            <View style={styles.perksRow}>
              {item.perks.map((perk, pIdx) => (
                <View key={pIdx} style={[styles.perkChip, { backgroundColor: isUnlocked ? item.glow + '18' : '#FFFFFF08' }]}>
                  <Text style={[styles.perkText, { color: isUnlocked ? item.glow : Colors.textMuted }]}>
                    {perk}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {isUnlocked && (
            <View style={styles.checkMark}>
              <Text style={styles.checkEmoji}>✓</Text>
            </View>
          )}
        </View>
      </View>
    );
  }, [userLevel]);

  const tierGroups = ALL_LEVELS.reduce<Record<string, LevelData[]>>((acc, lvl) => {
    if (!acc[lvl.tier]) acc[lvl.tier] = [];
    acc[lvl.tier].push(lvl);
    return acc;
  }, {});

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <ArrowLeft size={22} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>All Levels</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <LinearGradient
          colors={[currentLevelData.gradient[0] + '30', '#0B0B1A']}
          style={styles.progressCard}
        >
          <View style={styles.progressTop}>
            <View style={styles.progressUserRow}>
              <LevelBadge level={userLevel} size="medium" />
              <View style={styles.progressUserInfo}>
                <Text style={styles.progressName}>{currentUser.name}</Text>
                <Text style={styles.progressTier}>
                  {currentLevelData.icon} {currentLevelData.tier} Tier
                </Text>
              </View>
            </View>
            <View style={styles.nextLevelWrap}>
              <Text style={styles.nextLevelLabel}>Next</Text>
              <Text style={styles.nextLevelValue}>Lv.{nextLevelData.level}</Text>
            </View>
          </View>

          <View style={styles.progressBarBg}>
            <Animated.View
              style={[
                styles.progressBarFill,
                {
                  backgroundColor: currentLevelData.glow,
                  width: progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  }),
                },
              ]}
            />
          </View>

          <View style={styles.progressStats}>
            <View style={styles.progressStatItem}>
              <Text style={styles.progressStatIcon}>🪙</Text>
              <Text style={styles.progressStatVal}>{formatCoins(currentUser.coins)}</Text>
              <Text style={styles.progressStatLabel}>/ {formatCoins(nextLevelData.coinsRequired)}</Text>
            </View>
            <View style={styles.progressStatItem}>
              <Text style={styles.progressStatIcon}>📤</Text>
              <Text style={styles.progressStatVal}>{Math.floor(progressPercent * nextLevelData.sendsRequired)}</Text>
              <Text style={styles.progressStatLabel}>/ {formatCoins(nextLevelData.sendsRequired)}</Text>
            </View>
          </View>
        </LinearGradient>

        {Object.entries(tierGroups).map(([tier, levels]) => {
          const tierStyle = TIER_COLORS[tier] ?? TIER_COLORS['New'];
          return (
            <View key={tier} style={styles.tierSection}>
              <View style={styles.tierHeader}>
                <View style={[styles.tierDot, { backgroundColor: tierStyle.text }]} />
                <Text style={[styles.tierTitle, { color: tierStyle.text }]}>{tier}</Text>
                <View style={[styles.tierLine, { backgroundColor: tierStyle.border }]} />
              </View>
              {levels.map((lvl) => {
                const idx = ALL_LEVELS.indexOf(lvl);
                return renderLevelCard(lvl, idx);
              })}
            </View>
          );
        })}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  placeholder: {
    width: 38,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
  progressCard: {
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  progressTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  progressUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  progressUserInfo: {
    gap: 2,
  },
  progressName: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
  },
  progressTier: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '500' as const,
  },
  nextLevelWrap: {
    alignItems: 'center',
    backgroundColor: Colors.darkCard,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  nextLevelLabel: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '600' as const,
  },
  nextLevelValue: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '800' as const,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: Colors.darkCard,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 14,
  },
  progressBarFill: {
    height: '100%' as unknown as number,
    borderRadius: 4,
  },
  progressStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  progressStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  progressStatIcon: {
    fontSize: 14,
  },
  progressStatVal: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  progressStatLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '500' as const,
  },
  tierSection: {
    marginBottom: 16,
  },
  tierHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  tierDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tierTitle: {
    fontSize: 16,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  tierLine: {
    flex: 1,
    height: 1,
  },
  levelCard: {
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    overflow: 'hidden',
  },
  currentTag: {
    position: 'absolute',
    top: 0,
    right: 0,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderBottomLeftRadius: 10,
  },
  currentTagText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800' as const,
    letterSpacing: 1,
  },
  levelCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  levelIconArea: {
    position: 'relative',
  },
  levelIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelIconImage: {
    width: 42,
    height: 42,
  },
  lockOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelCardInfo: {
    flex: 1,
    gap: 6,
  },
  levelCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  levelCardTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700' as const,
  },
  lockedText: {
    color: Colors.textMuted,
  },
  tierChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
  },
  tierChipText: {
    fontSize: 10,
    fontWeight: '700' as const,
  },
  requirementsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reqItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  reqIcon: {
    fontSize: 12,
  },
  reqValue: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '700' as const,
  },
  reqLabel: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  reqDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: Colors.textMuted,
  },
  perksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  perkChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  perkText: {
    fontSize: 10,
    fontWeight: '600' as const,
  },
  checkMark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#34C75920',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkEmoji: {
    color: '#34C759',
    fontSize: 14,
    fontWeight: '800' as const,
  },
});
