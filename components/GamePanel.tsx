import React, { useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal, Animated, Dimensions,
} from 'react-native';
import { X, Clover, Ticket, Sparkles, TrendingUp, Gamepad2, Dice5 } from 'lucide-react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import Colors from '@/constants/colors';

const _SCREEN_WIDTH = Dimensions.get('window').width;

interface GamePanelProps {
  visible: boolean;
  onClose: () => void;
  onTeenPatti: () => void;
  onLottery: () => void;
  onLucky7: () => void;
  userCoins: number;
  bottomInset?: number;
}

interface GameItemConfig {
  id: string;
  name: string;
  desc: string;
  icon: React.ReactNode;
  gradientColors: [string, string];
  badge: string;
  badgeColor: string;
  badgeBg: string;
  onPress: () => void;
}

export default function GamePanel({ visible, onClose, onTeenPatti, onLottery, onLucky7, userCoins, bottomInset = 0 }: GamePanelProps) {
  const scaleTeenPatti = useRef(new Animated.Value(1)).current;
  const scaleLottery = useRef(new Animated.Value(1)).current;
  const scaleLucky7 = useRef(new Animated.Value(1)).current;

  const animatePress = useCallback((anim: Animated.Value, callback: () => void) => {
    Animated.sequence([
      Animated.timing(anim, { toValue: 0.92, duration: 80, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start(() => {
      callback();
      onClose();
    });
  }, [onClose]);

  const games: GameItemConfig[] = [
    {
      id: 'teen-patti',
      name: 'Teen Patti',
      desc: '3-Card Showdown',
      icon: <Clover size={26} color="#FFF" />,
      gradientColors: ['#E94560', '#FF6B8A'],
      badge: 'LIVE',
      badgeColor: '#E94560',
      badgeBg: 'rgba(233, 69, 96, 0.2)',
      onPress: () => animatePress(scaleTeenPatti, onTeenPatti),
    },
    {
      id: 'lottery',
      name: 'Lottery',
      desc: 'Mega Jackpot',
      icon: <Ticket size={26} color="#FFF" />,
      gradientColors: ['#FFD700', '#FF9500'],
      badge: 'HOT',
      badgeColor: '#FF9500',
      badgeBg: 'rgba(255, 149, 0, 0.2)',
      onPress: () => animatePress(scaleLottery, onLottery),
    },
    {
      id: 'lucky-7',
      name: 'Lucky 7',
      desc: 'English Dice Duel',
      icon: <Dice5 size={26} color="#FFF" />,
      gradientColors: ['#00D4FF', '#30D5C8'],
      badge: 'NEW',
      badgeColor: '#30D5C8',
      badgeBg: 'rgba(48, 213, 200, 0.18)',
      onPress: () => animatePress(scaleLucky7, onLucky7),
    },
  ];

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={[styles.container, { paddingBottom: Math.max(bottomInset, 20) }]}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Gamepad2 size={20} color="#FFD700" />
              <Text style={styles.title}>Game Zone</Text>
            </View>
            <View style={styles.headerRight}>
              <View style={styles.coinBadge}>
                <View style={styles.coinDot} />
                <Text style={styles.coinText}>{userCoins.toLocaleString()}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn} testID="game-panel-close">
                <X size={18} color={Colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.jackpotBar}>
            <TrendingUp size={14} color="#FFD700" />
            <Text style={styles.jackpotLabel}>Jackpot Pool</Text>
            <Text style={styles.jackpotValue}>125,000</Text>
          </View>

          <View style={styles.gamesGrid}>
            {games.map((game, index) => {
              const scaleAnim = game.id === 'teen-patti' ? scaleTeenPatti : game.id === 'lottery' ? scaleLottery : scaleLucky7;
              return (
                <Animated.View key={game.id} style={[styles.gameCardWrap, { transform: [{ scale: scaleAnim }] }]}>
                  <TouchableOpacity
                    style={styles.gameCard}
                    activeOpacity={0.85}
                    onPress={game.onPress}
                    testID={`game-${game.id}`}
                  >
                    <LinearGradient
                      colors={['#0F3460', '#1A1A2E']}
                      style={styles.gameCardInner}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    >
                      <LinearGradient colors={game.gradientColors} style={styles.gameIconWrap}>
                        {game.icon}
                      </LinearGradient>
                      <Text style={styles.gameName}>{game.name}</Text>
                      <Text style={styles.gameDesc}>{game.desc}</Text>
                      <View style={[styles.gameBadge, { backgroundColor: game.badgeBg }]}>
                        {game.badge === 'LIVE' && <View style={[styles.liveIndicator, { backgroundColor: game.badgeColor }]} />}
                        <Text style={[styles.badgeText, { color: game.badgeColor }]}>{game.badge}</Text>
                      </View>
                    </LinearGradient>
                  </TouchableOpacity>
                </Animated.View>
              );
            })}
          </View>

          <View style={styles.footer}>
            <Sparkles size={12} color={Colors.textMuted} />
            <Text style={styles.footerText}>English Lucky 7 added</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  container: {
    backgroundColor: '#1A1A2E',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 8,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: '#FFD700',
    letterSpacing: 0.3,
  },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    gap: 5,
  },
  coinDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFD700',
  },
  coinText: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  jackpotBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: 'rgba(255, 215, 0, 0.06)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 215, 0, 0.12)',
  },
  jackpotLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 13,
    fontWeight: '600' as const,
    flex: 1,
  },
  jackpotValue: {
    color: '#FFD700',
    fontSize: 18,
    fontWeight: '900' as const,
  },
  gamesGrid: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  gameCardWrap: {
    flexBasis: '31%',
    flexGrow: 1,
  },
  gameCard: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  gameCardInner: {
    padding: 14,
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  gameIconWrap: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  gameName: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '800' as const,
    marginBottom: 3,
  },
  gameDesc: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 11,
    fontWeight: '500' as const,
    marginBottom: 10,
  },
  gameBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  liveIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800' as const,
    letterSpacing: 1,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingTop: 8,
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(255,255,255,0.06)',
    marginHorizontal: 20,
    paddingBottom: 4,
  },
  footerText: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '500' as const,
  },
});
