import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar,
  ScrollView, Animated, Dimensions, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  X, Zap, Trophy, Ticket, Shuffle, Play,
  ChevronDown, ChevronUp, Coins, Star, Crown, History,
  Flame, Target, Gem,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { LotteryRound, LotteryTicket, LotteryWinner } from '../types';
import FeatureGate from '../components/FeatureGate';
import type { RootStackParamList } from '../types/navigation';

const { width } = Dimensions.get('window');

type LotteryNavigation = NativeStackNavigationProp<RootStackParamList, 'Lottery'>;

interface GameMode {
  id: string;
  name: string;
  pickCount: number;
  totalNumbers: number;
  drawInterval: number;
  prizeTable: Record<number, number>;
  betOptions: number[];
  icon: 'target' | 'flame' | 'gem' | 'crown';
  colors: [string, string];
  description: string;
}

const GAME_MODES: GameMode[] = [
  {
    id: 'pick3',
    name: 'Pick 3',
    pickCount: 3,
    totalNumbers: 20,
    drawInterval: 60,
    prizeTable: { 3: 50, 2: 5, 1: 1 },
    betOptions: [5, 20, 50, 200],
    icon: 'target',
    colors: ['#00D4FF', '#0A84FF'],
    description: 'Fast draws, quick wins',
  },
  {
    id: 'pick6',
    name: 'Pick 6',
    pickCount: 6,
    totalNumbers: 36,
    drawInterval: 120,
    prizeTable: { 6: 500, 5: 100, 4: 25, 3: 5, 2: 2 },
    betOptions: [10, 50, 100, 500],
    icon: 'flame',
    colors: ['#FF9500', '#FF5E3A'],
    description: 'Classic lottery experience',
  },
  {
    id: 'mega',
    name: 'Mega Draw',
    pickCount: 5,
    totalNumbers: 50,
    drawInterval: 300,
    prizeTable: { 5: 2000, 4: 200, 3: 30, 2: 3 },
    betOptions: [50, 200, 500, 1000],
    icon: 'gem',
    colors: ['#FF2D55', '#FF6B8A'],
    description: 'Huge jackpots await',
  },
  {
    id: 'royal',
    name: 'Royal',
    pickCount: 4,
    totalNumbers: 28,
    drawInterval: 180,
    prizeTable: { 4: 300, 3: 20, 2: 3 },
    betOptions: [25, 100, 250, 750],
    icon: 'crown',
    colors: ['#FFD700', '#FFA500'],
    description: 'Premium odds & rewards',
  },
];

interface WinnerHeadline {
  id: string;
  userName: string;
  userAvatar: string;
  winAmount: number;
  gameMode: string;
  matchedCount: number;
  timestamp: number;
}

const MOCK_WINNER_HEADLINES: WinnerHeadline[] = [
  { id: 'wh1', userName: 'LuckyAce', userAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80', winAmount: 25000, gameMode: 'Mega Draw', matchedCount: 5, timestamp: Date.now() - 30000 },
  { id: 'wh2', userName: 'StarPlayer', userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80', winAmount: 5000, gameMode: 'Pick 6', matchedCount: 5, timestamp: Date.now() - 120000 },
  { id: 'wh3', userName: 'GoldRush88', userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80', winAmount: 1500, gameMode: 'Royal', matchedCount: 4, timestamp: Date.now() - 250000 },
  { id: 'wh4', userName: 'DiamondKing', userAvatar: 'https://images.unsplash.com/photo-1599566150163-29194dcabd9c?w=80', winAmount: 50000, gameMode: 'Mega Draw', matchedCount: 5, timestamp: Date.now() - 400000 },
  { id: 'wh5', userName: 'BigWinnerX', userAvatar: 'https://images.unsplash.com/photo-1527980965255-d3b416303d12?w=80', winAmount: 3000, gameMode: 'Pick 3', matchedCount: 3, timestamp: Date.now() - 550000 },
  { id: 'wh6', userName: 'FortuneQueen', userAvatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80', winAmount: 12000, gameMode: 'Pick 6', matchedCount: 6, timestamp: Date.now() - 700000 },
];

const mockWinners: LotteryWinner[] = [
  { userId: '1', userName: 'LuckyAce', userAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=80', matchedCount: 5, winAmount: 5000, numbers: [3, 7, 12, 18, 24, 31] },
  { userId: '2', userName: 'StarPlayer', userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80', matchedCount: 4, winAmount: 1250, numbers: [5, 11, 19, 22, 28, 33] },
  { userId: '3', userName: 'GoldRush88', userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80', matchedCount: 6, winAmount: 25000, numbers: [1, 8, 14, 21, 27, 35] },
];

const GameModeIcon = ({ icon, size, color }: { icon: string; size: number; color: string }) => {
  switch (icon) {
    case 'target': return <Target size={size} color={color} />;
    case 'flame': return <Flame size={size} color={color} />;
    case 'gem': return <Gem size={size} color={color} />;
    case 'crown': return <Crown size={size} color={color} />;
    default: return <Star size={size} color={color} />;
  }
};

function WinnerTicker({ headlines }: { headlines: WinnerHeadline[] }) {
  const scrollX = useRef(new Animated.Value(0)).current;
  const tickerWidth = headlines.length * 280;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(scrollX, {
        toValue: -tickerWidth,
        duration: headlines.length * 6000,
        useNativeDriver: true,
      })
    );
    animation.start();
    return () => animation.stop();
  }, [scrollX, tickerWidth, headlines.length]);

  const doubledHeadlines = [...headlines, ...headlines];

  return (
    <View style={tickerStyles.container}>
      <LinearGradient
        colors={['rgba(255,215,0,0.08)', 'rgba(255,149,0,0.06)', 'rgba(255,215,0,0.08)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={tickerStyles.gradientBg}
      >
        <View style={tickerStyles.labelContainer}>
          <Trophy size={12} color="#FFD700" />
          <Text style={tickerStyles.labelText}>WINNERS</Text>
        </View>
        <View style={tickerStyles.tickerTrack}>
          <Animated.View
            style={[
              tickerStyles.tickerContent,
              { transform: [{ translateX: scrollX }] },
            ]}
          >
            {doubledHeadlines.map((item, index) => (
              <View key={`${item.id}_${index}`} style={tickerStyles.tickerItem}>
                <Image source={{ uri: item.userAvatar }} style={tickerStyles.tickerAvatar} />
                <Text style={tickerStyles.tickerName} numberOfLines={1}>{item.userName}</Text>
                <Text style={tickerStyles.tickerWon}>won</Text>
                <View style={tickerStyles.tickerAmountBadge}>
                  <Coins size={10} color="#FFD700" />
                  <Text style={tickerStyles.tickerAmount}>{item.winAmount.toLocaleString()}</Text>
                </View>
                <Text style={tickerStyles.tickerMode}>in {item.gameMode}</Text>
                <View style={tickerStyles.tickerSeparator} />
              </View>
            ))}
          </Animated.View>
        </View>
      </LinearGradient>
    </View>
  );
}

const pastRounds: LotteryRound[] = [
  { id: 'r1', roundNumber: 1042, drawnNumbers: [3, 11, 17, 22, 28, 34], status: 'finished', totalPool: 45200, winners: mockWinners.slice(0, 2), drawTime: Date.now() - 240000, nextDrawIn: 0 },
  { id: 'r2', roundNumber: 1041, drawnNumbers: [1, 8, 14, 21, 27, 35], status: 'finished', totalPool: 62800, winners: mockWinners, drawTime: Date.now() - 480000, nextDrawIn: 0 },
  { id: 'r3', roundNumber: 1040, drawnNumbers: [5, 9, 16, 23, 30, 36], status: 'finished', totalPool: 38400, winners: mockWinners.slice(1), drawTime: Date.now() - 720000, nextDrawIn: 0 },
];

export default function LotteryScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<LotteryNavigation>();

  const [activeMode, setActiveMode] = useState<string>('pick6');
  const currentMode = useMemo(() => GAME_MODES.find(m => m.id === activeMode) ?? GAME_MODES[1], [activeMode]);

  const [selectedNumbers, setSelectedNumbers] = useState<number[]>([]);
  const [betAmount, setBetAmount] = useState<number>(50);
  const [myCoins, setMyCoins] = useState<number>(12500);
  const [timeLeft, setTimeLeft] = useState<number>(120);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [drawnNumbers, setDrawnNumbers] = useState<number[]>([]);
  const [currentDrawIndex, setCurrentDrawIndex] = useState<number>(0);
  const [roundNumber, setRoundNumber] = useState<number>(1043);
  const [myTickets, setMyTickets] = useState<LotteryTicket[]>([]);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [lastResult, setLastResult] = useState<{ matched: number; won: number } | null>(null);
  const [totalPool, setTotalPool] = useState<number>(28750);
  const [showResultBanner, setShowResultBanner] = useState<boolean>(false);
  const [winnerHeadlines, setWinnerHeadlines] = useState<WinnerHeadline[]>(MOCK_WINNER_HEADLINES);

  const PICK_COUNT = currentMode.pickCount;
  const TOTAL_NUMBERS = currentMode.totalNumbers;
  const PRIZE_TABLE = currentMode.prizeTable;
  const BET_OPTIONS = currentMode.betOptions;
  const DRAW_INTERVAL_SECONDS = currentMode.drawInterval;

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const drawBallAnims = useRef<Animated.Value[]>(
    Array.from({ length: 6 }, () => new Animated.Value(0))
  ).current;
  const resultBannerAnim = useRef(new Animated.Value(0)).current;
  const timerGlowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  useEffect(() => {
    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(timerGlowAnim, { toValue: 1, duration: 1000, useNativeDriver: false }),
        Animated.timing(timerGlowAnim, { toValue: 0, duration: 1000, useNativeDriver: false }),
      ])
    );
    glow.start();
    return () => glow.stop();
  }, [timerGlowAnim]);

  useEffect(() => {
    if (isDrawing) return;
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          startDraw();
          return DRAW_INTERVAL_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isDrawing]);

  const handleModeChange = useCallback((modeId: string) => {
    if (isDrawing) return;
    setActiveMode(modeId);
    setSelectedNumbers([]);
    setDrawnNumbers([]);
    const mode = GAME_MODES.find(m => m.id === modeId) ?? GAME_MODES[1];
    setBetAmount(mode.betOptions[1] ?? mode.betOptions[0]);
    setTimeLeft(mode.drawInterval);
    console.log('Switched to game mode:', modeId);
  }, [isDrawing]);

  const generateRandomNumbers = useCallback((): number[] => {
    const nums = new Set<number>();
    while (nums.size < PICK_COUNT) {
      nums.add(Math.floor(Math.random() * TOTAL_NUMBERS) + 1);
    }
    return Array.from(nums).sort((a, b) => a - b);
  }, [PICK_COUNT, TOTAL_NUMBERS]);

  const startDraw = useCallback(() => {
    setIsDrawing(true);
    setCurrentDrawIndex(0);
    const winningNumbers = generateRandomNumbers();
    setDrawnNumbers(winningNumbers);

    drawBallAnims.forEach(a => a.setValue(0));

    winningNumbers.forEach((_, idx) => {
      if (idx < PICK_COUNT) {
        setTimeout(() => {
          setCurrentDrawIndex(idx + 1);
          Animated.spring(drawBallAnims[idx], {
            toValue: 1,
            friction: 4,
            tension: 80,
            useNativeDriver: true,
          }).start();
        }, idx * 600);
      }
    });

    setTimeout(() => {
      resolveTickets(winningNumbers);
      setIsDrawing(false);
      setRoundNumber(prev => prev + 1);
      setTotalPool(Math.floor(Math.random() * 50000) + 15000);
    }, PICK_COUNT * 600 + 1500);
  }, [drawBallAnims, myTickets, PICK_COUNT, generateRandomNumbers]);

  const resolveTickets = useCallback((winningNums: number[]) => {
    let totalWon = 0;
    const updatedTickets = myTickets.map(ticket => {
      if (ticket.status !== 'active') return ticket;
      const matched = ticket.numbers.filter(n => winningNums.includes(n)).length;
      const multiplier = PRIZE_TABLE[matched] || 0;
      const win = multiplier * ticket.betAmount;
      totalWon += win;
      return {
        ...ticket,
        matchedCount: matched,
        winAmount: win,
        status: (win > 0 ? 'won' : 'lost') as 'won' | 'lost',
      };
    });

    setMyTickets(updatedTickets);
    if (totalWon > 0) {
      setMyCoins(prev => prev + totalWon);
    }
    if (myTickets.some(t => t.status === 'active')) {
      const bestMatch = Math.max(...updatedTickets.filter(t => t.status !== 'active' || t.matchedCount > 0).map(t => t.matchedCount), 0);
      setLastResult({ matched: bestMatch, won: totalWon });
      setShowResultBanner(true);
      Animated.sequence([
        Animated.timing(resultBannerAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.delay(4000),
        Animated.timing(resultBannerAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start(() => setShowResultBanner(false));

      if (totalWon > 0) {
        const newHeadline: WinnerHeadline = {
          id: `wh_${Date.now()}`,
          userName: 'You',
          userAvatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=80',
          winAmount: totalWon,
          gameMode: currentMode.name,
          matchedCount: bestMatch,
          timestamp: Date.now(),
        };
        setWinnerHeadlines(prev => [newHeadline, ...prev]);
      }
    }
  }, [myTickets, resultBannerAnim, currentMode.name]);

  const toggleNumber = useCallback((num: number) => {
    if (isDrawing) return;
    setSelectedNumbers(prev => {
      if (prev.includes(num)) return prev.filter(n => n !== num);
      if (prev.length >= PICK_COUNT) return prev;
      return [...prev, num].sort((a, b) => a - b);
    });
  }, [isDrawing]);

  const handleAutoSelect = useCallback(() => {
    if (isDrawing) return;
    setSelectedNumbers(generateRandomNumbers());
  }, [isDrawing, generateRandomNumbers]);

  const handleClearSelection = useCallback(() => {
    setSelectedNumbers([]);
  }, []);

  const handlePlaceBet = useCallback(() => {
    if (selectedNumbers.length !== PICK_COUNT) return;
    if (myCoins < betAmount) return;
    if (isDrawing) return;

    setMyCoins(prev => prev - betAmount);
    setTotalPool(prev => prev + betAmount);
    const ticket: LotteryTicket = {
      id: `t_${Date.now()}_${Math.random()}`,
      roundId: `r_${roundNumber}`,
      numbers: [...selectedNumbers],
      betAmount,
      isAutoSelect: false,
      matchedCount: 0,
      winAmount: 0,
      status: 'active',
      placedAt: Date.now(),
    };
    setMyTickets(prev => [ticket, ...prev]);
    setSelectedNumbers([]);
  }, [selectedNumbers, betAmount, myCoins, isDrawing, roundNumber]);

  const handleQuickPlay = useCallback(() => {
    if (myCoins < betAmount || isDrawing) return;
    const nums = generateRandomNumbers();
    setMyCoins(prev => prev - betAmount);
    setTotalPool(prev => prev + betAmount);
    const ticket: LotteryTicket = {
      id: `t_${Date.now()}_${Math.random()}`,
      roundId: `r_${roundNumber}`,
      numbers: nums,
      betAmount,
      isAutoSelect: true,
      matchedCount: 0,
      winAmount: 0,
      status: 'active',
      placedAt: Date.now(),
    };
    setMyTickets(prev => [ticket, ...prev]);
  }, [betAmount, myCoins, isDrawing, roundNumber]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const activeTicketCount = useMemo(() => myTickets.filter(t => t.status === 'active').length, [myTickets]);

  const timerBorderColor = timerGlowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(255,149,0,0.3)', 'rgba(255,149,0,0.8)'],
  });

  return (
    <FeatureGate featureId="lottery" featureName="Lottery">
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeBtn} testID="lottery-back">
          <X size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Ticket size={18} color={Colors.accent} />
          <Text style={styles.headerTitle}>Lottery</Text>
        </View>
        <TouchableOpacity style={styles.coinDisplay}>
          <Coins size={14} color="#FFD700" />
          <Text style={styles.coinText}>{myCoins.toLocaleString()}</Text>
        </TouchableOpacity>
      </View>

      <WinnerTicker headlines={winnerHeadlines} />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.gameModeSection}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gameModeScroll}>
            {GAME_MODES.map(mode => {
              const isActive = mode.id === activeMode;
              return (
                <TouchableOpacity
                  key={mode.id}
                  style={[styles.gameModeCard, isActive && styles.gameModeCardActive]}
                  onPress={() => handleModeChange(mode.id)}
                  activeOpacity={0.7}
                >
                  {isActive ? (
                    <LinearGradient
                      colors={mode.colors}
                      style={styles.gameModeGradient}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                    >
                      <GameModeIcon icon={mode.icon} size={20} color="#FFF" />
                      <Text style={styles.gameModeNameActive}>{mode.name}</Text>
                      <Text style={styles.gameModeDescActive}>{mode.description}</Text>
                    </LinearGradient>
                  ) : (
                    <View style={styles.gameModeInner}>
                      <GameModeIcon icon={mode.icon} size={18} color={Colors.textSecondary} />
                      <Text style={styles.gameModeName}>{mode.name}</Text>
                      <Text style={styles.gameModeDesc}>{mode.description}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
        <LinearGradient
          colors={['#1A1A3A', '#0F2027', '#1A1A3A']}
          style={styles.timerSection}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.roundInfo}>
            <Text style={styles.roundLabel}>Round #{roundNumber}</Text>
            <View style={styles.poolRow}>
              <Crown size={14} color="#FFD700" />
              <Text style={styles.poolAmount}>{totalPool.toLocaleString()} coins</Text>
            </View>
          </View>

          <Animated.View style={[styles.timerCircle, { borderColor: timerBorderColor }]}>
            <Text style={styles.timerLabel}>{isDrawing ? 'DRAWING' : 'NEXT DRAW'}</Text>
            <Text style={styles.timerText}>
              {isDrawing ? '🎰' : formatTime(timeLeft)}
            </Text>
          </Animated.View>

          {isDrawing && (
            <View style={styles.drawnRow}>
              {Array.from({ length: PICK_COUNT }).map((_, idx) => {
                const scale = drawBallAnims[idx].interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 1],
                });
                const opacity = drawBallAnims[idx];
                return (
                  <Animated.View
                    key={idx}
                    style={[
                      styles.drawnBall,
                      { transform: [{ scale }], opacity },
                      idx < currentDrawIndex && styles.drawnBallRevealed,
                    ]}
                  >
                    <LinearGradient
                      colors={['#FF9500', '#FF5E3A']}
                      style={styles.drawnBallGradient}
                    >
                      <Text style={styles.drawnBallText}>
                        {idx < currentDrawIndex ? drawnNumbers[idx] : '?'}
                      </Text>
                    </LinearGradient>
                  </Animated.View>
                );
              })}
            </View>
          )}

          {!isDrawing && drawnNumbers.length > 0 && (
            <View style={styles.lastDrawRow}>
              <Text style={styles.lastDrawLabel}>Last Draw</Text>
              <View style={styles.lastDrawNums}>
                {drawnNumbers.map((n, idx) => (
                  <View key={idx} style={styles.lastDrawBall}>
                    <Text style={styles.lastDrawBallText}>{n}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </LinearGradient>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Pick {PICK_COUNT} Numbers</Text>
            <View style={styles.selectionActions}>
              <TouchableOpacity style={styles.autoBtn} onPress={handleAutoSelect}>
                <Shuffle size={14} color={Colors.cyan} />
                <Text style={styles.autoBtnText}>Auto</Text>
              </TouchableOpacity>
              {selectedNumbers.length > 0 && (
                <TouchableOpacity style={styles.clearBtn} onPress={handleClearSelection}>
                  <Text style={styles.clearBtnText}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>

          <Text style={styles.selectionHint}>
            {selectedNumbers.length}/{PICK_COUNT} selected
          </Text>

          <View style={styles.numberGrid}>
            {Array.from({ length: TOTAL_NUMBERS }, (_, i) => i + 1).map(num => {
              const isSelected = selectedNumbers.includes(num);
              const isDrawn = !isDrawing && drawnNumbers.includes(num);
              return (
                <TouchableOpacity
                  key={num}
                  style={[
                    styles.numberCell,
                    isSelected && styles.numberCellSelected,
                    isDrawn && styles.numberCellDrawn,
                  ]}
                  onPress={() => toggleNumber(num)}
                  activeOpacity={0.7}
                  disabled={isDrawing}
                >
                  {isSelected ? (
                    <LinearGradient
                      colors={['#00D4FF', '#0A84FF']}
                      style={styles.numberCellGradient}
                    >
                      <Text style={styles.numberTextSelected}>{num}</Text>
                    </LinearGradient>
                  ) : (
                    <Text style={[styles.numberText, isDrawn && styles.numberTextDrawn]}>{num}</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bet Amount</Text>
          <View style={styles.betRow}>
            {BET_OPTIONS.map(amt => (
              <TouchableOpacity
                key={amt}
                style={[styles.betChip, betAmount === amt && styles.betChipActive]}
                onPress={() => setBetAmount(amt)}
              >
                {betAmount === amt ? (
                  <LinearGradient colors={currentMode.colors} style={styles.betChipGradient}>
                    <Coins size={12} color="#FFF" />
                    <Text style={styles.betChipTextActive}>{amt}</Text>
                  </LinearGradient>
                ) : (
                  <>
                    <Coins size={12} color={Colors.textSecondary} />
                    <Text style={styles.betChipText}>{amt}</Text>
                  </>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.quickPlayBtn, (isDrawing || myCoins < betAmount) && styles.btnDisabled]}
            onPress={handleQuickPlay}
            disabled={isDrawing || myCoins < betAmount}
          >
            <LinearGradient
              colors={['#7B61FF', '#A594FF']}
              style={styles.quickPlayGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Zap size={18} color="#FFF" />
              <Text style={styles.quickPlayText}>Quick Play</Text>
            </LinearGradient>
          </TouchableOpacity>

          <Animated.View style={{ transform: [{ scale: selectedNumbers.length === PICK_COUNT ? pulseAnim : 1 }], flex: 1 }}>
            <TouchableOpacity
              style={[
                styles.placeBetBtn,
                (selectedNumbers.length !== PICK_COUNT || isDrawing || myCoins < betAmount) && styles.btnDisabled,
              ]}
              onPress={handlePlaceBet}
              disabled={selectedNumbers.length !== PICK_COUNT || isDrawing || myCoins < betAmount}
            >
              <LinearGradient
                colors={currentMode.colors}
                style={styles.placeBetGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Play size={18} color="#FFF" />
                <Text style={styles.placeBetText}>Place Bet ({betAmount})</Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        </View>

        {activeTicketCount > 0 && (
          <View style={styles.activeTicketsInfo}>
            <Ticket size={14} color={Colors.accent} />
            <Text style={styles.activeTicketsText}>
              {activeTicketCount} active ticket{activeTicketCount > 1 ? 's' : ''} this round
            </Text>
          </View>
        )}

        <View style={styles.prizeSection}>
          <LinearGradient
            colors={['#1B1B32', '#2A1A3E']}
            style={styles.prizeCard}
          >
            <View style={styles.prizeHeader}>
              <Trophy size={18} color="#FFD700" />
              <Text style={styles.prizeTitle}>Prize Table</Text>
            </View>
            {Object.entries(PRIZE_TABLE).sort(([a], [b]) => Number(b) - Number(a)).map(([match, mult]) => (
              <View key={match} style={styles.prizeRow}>
                <View style={styles.prizeMatchBadge}>
                  <Text style={styles.prizeMatchText}>{match} Match</Text>
                </View>
                <Text style={styles.prizeMultText}>{mult}x</Text>
                <Text style={styles.prizeExample}>
                  bet {betAmount} → win {mult * betAmount}
                </Text>
              </View>
            ))}
          </LinearGradient>
        </View>

        <TouchableOpacity
          style={styles.historyToggle}
          onPress={() => setShowHistory(!showHistory)}
        >
          <History size={16} color={Colors.textSecondary} />
          <Text style={styles.historyToggleText}>
            {showHistory ? 'Hide' : 'Show'} History
          </Text>
          {showHistory ? <ChevronUp size={16} color={Colors.textSecondary} /> : <ChevronDown size={16} color={Colors.textSecondary} />}
        </TouchableOpacity>

        {showHistory && (
          <View style={styles.historySection}>
            {myTickets.length > 0 && (
              <View style={styles.myTicketsSection}>
                <Text style={styles.historySubTitle}>My Tickets</Text>
                {myTickets.slice(0, 10).map(ticket => (
                  <View
                    key={ticket.id}
                    style={[
                      styles.ticketCard,
                      ticket.status === 'won' && styles.ticketCardWon,
                      ticket.status === 'lost' && styles.ticketCardLost,
                    ]}
                  >
                    <View style={styles.ticketHeader}>
                      <View style={styles.ticketStatusBadge}>
                        <View style={[
                          styles.statusDot,
                          { backgroundColor: ticket.status === 'active' ? Colors.info : ticket.status === 'won' ? Colors.success : Colors.danger },
                        ]} />
                        <Text style={styles.ticketStatusText}>
                          {ticket.status === 'active' ? 'Active' : ticket.status === 'won' ? `Won ${ticket.winAmount}` : 'Lost'}
                        </Text>
                      </View>
                      <Text style={styles.ticketBetText}>Bet: {ticket.betAmount}</Text>
                    </View>
                    <View style={styles.ticketNumbers}>
                      {ticket.numbers.map((n, idx) => {
                        const isMatched = ticket.status !== 'active' && drawnNumbers.includes(n);
                        return (
                          <View key={idx} style={[styles.ticketNumBall, isMatched && styles.ticketNumBallMatched]}>
                            <Text style={[styles.ticketNumText, isMatched && styles.ticketNumTextMatched]}>{n}</Text>
                          </View>
                        );
                      })}
                    </View>
                    {ticket.isAutoSelect && (
                      <View style={styles.autoSelectBadge}>
                        <Shuffle size={10} color={Colors.cyan} />
                        <Text style={styles.autoSelectText}>Auto</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}

            <Text style={styles.historySubTitle}>Past Rounds</Text>
            {pastRounds.map(round => (
              <View key={round.id} style={styles.pastRoundCard}>
                <View style={styles.pastRoundHeader}>
                  <Text style={styles.pastRoundNum}>Round #{round.roundNumber}</Text>
                  <Text style={styles.pastRoundPool}>Pool: {round.totalPool.toLocaleString()}</Text>
                </View>
                <View style={styles.pastRoundNums}>
                  {round.drawnNumbers.map((n, idx) => (
                    <View key={idx} style={styles.pastRoundBall}>
                      <Text style={styles.pastRoundBallText}>{n}</Text>
                    </View>
                  ))}
                </View>
                <View style={styles.pastWinners}>
                  {round.winners.slice(0, 3).map((w, idx) => (
                    <View key={idx} style={styles.pastWinnerRow}>
                      <Star size={10} color="#FFD700" />
                      <Text style={styles.pastWinnerName}>{w.userName}</Text>
                      <Text style={styles.pastWinnerAmount}>+{w.winAmount.toLocaleString()}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {showResultBanner && (
        <Animated.View style={[styles.resultBanner, { opacity: resultBannerAnim, transform: [{ translateY: resultBannerAnim.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] }) }] }]}>
          <LinearGradient
            colors={lastResult && lastResult.won > 0 ? ['#34C759', '#30D5C8'] : ['#FF3B30', '#FF6B6B']}
            style={styles.resultBannerGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            {lastResult && lastResult.won > 0 ? (
              <>
                <Trophy size={20} color="#FFF" />
                <Text style={styles.resultBannerText}>
                  {lastResult.matched} matched! You won {lastResult.won.toLocaleString()} coins!
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.resultBannerText}>No wins this round. Try again!</Text>
              </>
            )}
          </LinearGradient>
        </Animated.View>
      )}
    </View>
    </FeatureGate>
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
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.darkBorder,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  coinDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.darkCard,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.2)',
  },
  coinText: {
    color: '#FFD700',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  timerSection: {
    margin: 16,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,149,0,0.15)',
  },
  roundInfo: {
    alignItems: 'center',
    marginBottom: 16,
  },
  roundLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '600' as const,
  },
  poolRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  poolAmount: {
    fontSize: 20,
    fontWeight: '900' as const,
    color: '#FFD700',
  },
  timerCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,149,0,0.08)',
    marginBottom: 16,
  },
  timerLabel: {
    fontSize: 10,
    color: Colors.textSecondary,
    fontWeight: '700' as const,
    letterSpacing: 1,
  },
  timerText: {
    fontSize: 32,
    fontWeight: '900' as const,
    color: Colors.accent,
    marginTop: 2,
  },
  drawnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  drawnBall: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  drawnBallRevealed: {},
  drawnBallGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  drawnBallText: {
    fontSize: 18,
    fontWeight: '900' as const,
    color: '#FFF',
  },
  lastDrawRow: {
    alignItems: 'center',
    marginTop: 8,
  },
  lastDrawLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600' as const,
    marginBottom: 6,
  },
  lastDrawNums: {
    flexDirection: 'row',
    gap: 6,
  },
  lastDrawBall: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,149,0,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,149,0,0.3)',
  },
  lastDrawBallText: {
    fontSize: 13,
    fontWeight: '800' as const,
    color: Colors.accent,
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800' as const,
    color: Colors.text,
    marginBottom: 8,
  },
  selectionActions: {
    flexDirection: 'row',
    gap: 8,
  },
  autoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,212,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(0,212,255,0.25)',
  },
  autoBtnText: {
    color: Colors.cyan,
    fontSize: 12,
    fontWeight: '700' as const,
  },
  clearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(255,59,48,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.25)',
  },
  clearBtnText: {
    color: Colors.danger,
    fontSize: 12,
    fontWeight: '700' as const,
  },
  selectionHint: {
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 10,
  },
  numberGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  numberCell: {
    width: (width - 32 - 40) / 6,
    height: (width - 32 - 40) / 6,
    borderRadius: (width - 32 - 40) / 12,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  numberCellSelected: {
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  numberCellDrawn: {
    borderColor: 'rgba(255,149,0,0.4)',
    backgroundColor: 'rgba(255,149,0,0.08)',
  },
  numberCellGradient: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: (width - 32 - 40) / 12,
  },
  numberText: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: Colors.textSecondary,
  },
  numberTextSelected: {
    fontSize: 15,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  numberTextDrawn: {
    color: Colors.accent,
  },
  betRow: {
    flexDirection: 'row',
    gap: 10,
  },
  betChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: Colors.darkCard,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  betChipActive: {
    borderColor: 'transparent',
    overflow: 'hidden',
    padding: 0,
  },
  betChipGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    borderRadius: 14,
  },
  betChipText: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.textSecondary,
  },
  betChipTextActive: {
    fontSize: 14,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  actionRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 12,
  },
  quickPlayBtn: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  quickPlayGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 16,
  },
  quickPlayText: {
    fontSize: 15,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  placeBetBtn: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  placeBetGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 16,
  },
  placeBetText: {
    fontSize: 15,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  btnDisabled: {
    opacity: 0.4,
  },
  activeTicketsInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    marginHorizontal: 16,
    backgroundColor: 'rgba(255,149,0,0.08)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,149,0,0.2)',
    marginBottom: 16,
  },
  activeTicketsText: {
    color: Colors.accent,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  prizeSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  prizeCard: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  prizeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  prizeTitle: {
    fontSize: 16,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  prizeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  prizeMatchBadge: {
    backgroundColor: 'rgba(255,215,0,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    minWidth: 80,
    alignItems: 'center',
  },
  prizeMatchText: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  prizeMultText: {
    color: Colors.accent,
    fontSize: 16,
    fontWeight: '900' as const,
    marginLeft: 12,
    minWidth: 40,
  },
  prizeExample: {
    color: Colors.textMuted,
    fontSize: 11,
    marginLeft: 'auto' as const,
  },
  historyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    marginHorizontal: 16,
    borderTopWidth: 0.5,
    borderTopColor: Colors.darkBorder,
  },
  historyToggleText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  historySection: {
    paddingHorizontal: 16,
  },
  historySubTitle: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.textSecondary,
    marginBottom: 10,
    marginTop: 8,
  },
  myTicketsSection: {
    marginBottom: 12,
  },
  ticketCard: {
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  ticketCardWon: {
    borderColor: 'rgba(52,199,89,0.4)',
    backgroundColor: 'rgba(52,199,89,0.06)',
  },
  ticketCardLost: {
    borderColor: 'rgba(255,59,48,0.2)',
    opacity: 0.7,
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  ticketStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  ticketStatusText: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.textSecondary,
  },
  ticketBetText: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '600' as const,
  },
  ticketNumbers: {
    flexDirection: 'row',
    gap: 6,
  },
  ticketNumBall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  ticketNumBallMatched: {
    backgroundColor: 'rgba(52,199,89,0.2)',
    borderColor: 'rgba(52,199,89,0.5)',
  },
  ticketNumText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.textSecondary,
  },
  ticketNumTextMatched: {
    color: Colors.success,
  },
  autoSelectBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  autoSelectText: {
    fontSize: 10,
    color: Colors.cyan,
    fontWeight: '600' as const,
  },
  pastRoundCard: {
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  pastRoundHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  pastRoundNum: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  pastRoundPool: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  pastRoundNums: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  pastRoundBall: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,149,0,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,149,0,0.25)',
  },
  pastRoundBallText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: Colors.accent,
  },
  pastWinners: {
    gap: 4,
  },
  pastWinnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pastWinnerName: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600' as const,
  },
  pastWinnerAmount: {
    fontSize: 12,
    color: Colors.success,
    fontWeight: '700' as const,
    marginLeft: 'auto' as const,
  },
  resultBanner: {
    position: 'absolute',
    top: 100,
    left: 16,
    right: 16,
    borderRadius: 16,
    overflow: 'hidden',
    zIndex: 100,
  },
  resultBannerGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
  },
  resultBannerText: {
    fontSize: 15,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  gameModeSection: {
    marginBottom: 4,
  },
  gameModeScroll: {
    paddingHorizontal: 16,
    gap: 10,
    paddingVertical: 8,
  },
  gameModeCard: {
    width: 130,
    borderRadius: 16,
    backgroundColor: Colors.darkCard,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    overflow: 'hidden',
  },
  gameModeCardActive: {
    borderColor: 'transparent',
    borderWidth: 0,
  },
  gameModeGradient: {
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    gap: 6,
  },
  gameModeInner: {
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  gameModeNameActive: {
    fontSize: 14,
    fontWeight: '800' as const,
    color: '#FFF',
  },
  gameModeName: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.textSecondary,
  },
  gameModeDescActive: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '500' as const,
    textAlign: 'center' as const,
  },
  gameModeDesc: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '500' as const,
    textAlign: 'center' as const,
  },
});

const tickerStyles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  gradientBg: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(255,215,0,0.15)',
  },
  labelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingRight: 10,
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,215,0,0.2)',
    minWidth: 90,
  },
  labelText: {
    fontSize: 9,
    fontWeight: '800' as const,
    color: '#FFD700',
    letterSpacing: 1.2,
  },
  tickerTrack: {
    flex: 1,
    overflow: 'hidden',
  },
  tickerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  tickerAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.3)',
  },
  tickerName: {
    fontSize: 12,
    fontWeight: '700' as const,
    color: Colors.text,
    maxWidth: 70,
  },
  tickerWon: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  tickerAmountBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,215,0,0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  tickerAmount: {
    fontSize: 11,
    fontWeight: '800' as const,
    color: '#FFD700',
  },
  tickerMode: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  tickerSeparator: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: 'rgba(255,215,0,0.3)',
    marginLeft: 6,
  },
});
