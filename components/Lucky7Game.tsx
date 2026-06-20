import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import { Dice5, History, X } from 'lucide-react-native';

type BetSide = 'under' | 'seven' | 'over';

interface Lucky7GameProps {
  visible: boolean;
  onClose: () => void;
  userCoins: number;
  onCoinsChange: (delta: number) => void;
}

interface Lucky7Round {
  id: string;
  dice: [number, number];
  total: number;
  result: BetSide;
  betSide: BetSide;
  betAmount: number;
  payout: number;
  netCoins: number;
  playedAt: number;
}

const BET_AMOUNTS: number[] = [10, 50, 100, 500, 1000];
const SIDE_CONFIG: Record<BetSide, { title: string; subtitle: string; multiplier: number; colors: [string, string] }> = {
  under: { title: 'Under 7', subtitle: 'Total 2 - 6', multiplier: 2, colors: ['#2F80ED', '#00D4FF'] },
  seven: { title: 'Lucky 7', subtitle: 'Exact total 7', multiplier: 5, colors: ['#FFD700', '#FF9500'] },
  over: { title: 'Over 7', subtitle: 'Total 8 - 12', multiplier: 2, colors: ['#FF2D55', '#FF6B8A'] },
};

function getResult(total: number): BetSide {
  if (total < 7) return 'under';
  if (total > 7) return 'over';
  return 'seven';
}

function formatCoins(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return value.toString();
}

export default function Lucky7Game({ visible, onClose, userCoins, onCoinsChange }: Lucky7GameProps) {
  const [selectedSide, setSelectedSide] = useState<BetSide>('seven');
  const [betAmount, setBetAmount] = useState<number>(50);
  const [dice, setDice] = useState<[number, number]>([3, 4]);
  const [lastRound, setLastRound] = useState<Lucky7Round | null>(null);
  const [history, setHistory] = useState<Lucky7Round[]>([]);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const rollAnim = useRef(new Animated.Value(0)).current;

  const potentialWin = useMemo<number>(() => betAmount * SIDE_CONFIG[selectedSide].multiplier, [betAmount, selectedSide]);

  const rollDice = useCallback(() => {
    if (userCoins < betAmount) return;

    Animated.sequence([
      Animated.timing(rollAnim, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(rollAnim, { toValue: 0, duration: 180, useNativeDriver: true }),
    ]).start();

    const nextDice: [number, number] = [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];
    const total = nextDice[0] + nextDice[1];
    const result = getResult(total);
    const isWin = result === selectedSide;
    const payout = isWin ? betAmount * SIDE_CONFIG[selectedSide].multiplier : 0;
    const netCoins = payout - betAmount;
    const round: Lucky7Round = {
      id: `lucky7_${Date.now()}`,
      dice: nextDice,
      total,
      result,
      betSide: selectedSide,
      betAmount,
      payout,
      netCoins,
      playedAt: Date.now(),
    };

    setDice(nextDice);
    setLastRound(round);
    setHistory(prev => [round, ...prev].slice(0, 25));
    onCoinsChange(netCoins);
  }, [betAmount, onCoinsChange, rollAnim, selectedSide, userCoins]);

  if (!visible) return null;

  const rotate = rollAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '22deg'] });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <LinearGradient colors={['#061A2F', '#07111F', '#101827']} style={styles.container}>
        <View style={styles.header}>
          <View style={styles.headerTitleWrap}>
            <Dice5 size={24} color="#30D5C8" />
            <View>
              <Text style={styles.title}>Lucky 7</Text>
              <Text style={styles.subtitle}>English Dice Duel</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.iconButton} onPress={() => setShowHistory(true)}>
              <History size={18} color="#FFF" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconButton} onPress={onClose}>
              <X size={18} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.coinCard}>
          <Text style={styles.coinLabel}>Your Coins</Text>
          <Text style={styles.coinValue}>{formatCoins(userCoins)}</Text>
          <Text style={styles.coinHint}>Pick a side, choose coins, then roll.</Text>
        </View>

        <Animated.View style={[styles.diceStage, { transform: [{ rotate }, { scale: rollAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }]}> 
          <View style={styles.die}><Text style={styles.dieText}>{dice[0]}</Text></View>
          <View style={styles.totalPill}><Text style={styles.totalText}>{dice[0] + dice[1]}</Text></View>
          <View style={styles.die}><Text style={styles.dieText}>{dice[1]}</Text></View>
        </Animated.View>

        <View style={styles.sideGrid}>
          {(Object.keys(SIDE_CONFIG) as BetSide[]).map(side => {
            const config = SIDE_CONFIG[side];
            const selected = selectedSide === side;
            return (
              <TouchableOpacity key={side} activeOpacity={0.86} onPress={() => setSelectedSide(side)} style={[styles.sideCard, selected && styles.sideCardSelected]}>
                <LinearGradient colors={selected ? config.colors : ['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.04)']} style={styles.sideGradient}>
                  <Text style={styles.sideTitle}>{config.title}</Text>
                  <Text style={styles.sideSubtitle}>{config.subtitle}</Text>
                  <Text style={styles.multiplier}>{config.multiplier}x</Text>
                </LinearGradient>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>Bet Amount</Text>
        <View style={styles.betRow}>
          {BET_AMOUNTS.map(amount => (
            <TouchableOpacity key={amount} onPress={() => setBetAmount(amount)} style={[styles.betChip, betAmount === amount && styles.betChipActive]}>
              <Text style={[styles.betText, betAmount === amount && styles.betTextActive]}>{formatCoins(amount)}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity disabled={userCoins < betAmount} onPress={rollDice} style={[styles.rollButton, userCoins < betAmount && styles.rollButtonDisabled]}>
          <LinearGradient colors={userCoins < betAmount ? ['#4B5563', '#374151'] : ['#30D5C8', '#00A8FF']} style={styles.rollGradient}>
            <Text style={styles.rollText}>{userCoins < betAmount ? 'Not Enough Coins' : `Roll • Win ${formatCoins(potentialWin)}`}</Text>
          </LinearGradient>
        </TouchableOpacity>

        {lastRound && (
          <View style={[styles.resultCard, lastRound.netCoins >= 0 ? styles.resultWin : styles.resultLoss]}>
            <Text style={styles.resultTitle}>{lastRound.netCoins >= 0 ? 'You Won!' : 'Try Again'}</Text>
            <Text style={styles.resultText}>Dice total was {lastRound.total} • {SIDE_CONFIG[lastRound.result].title}</Text>
            <Text style={styles.resultCoins}>{lastRound.netCoins >= 0 ? '+' : ''}{formatCoins(lastRound.netCoins)} coins</Text>
          </View>
        )}

        <Modal visible={showHistory} transparent animationType="fade" onRequestClose={() => setShowHistory(false)}>
          <View style={styles.modalOverlay}>
            <View style={styles.historyModal}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Lucky 7 History</Text>
                <TouchableOpacity onPress={() => setShowHistory(false)}><Text style={styles.closeText}>Close</Text></TouchableOpacity>
              </View>
              <ScrollView>
                {history.length === 0 ? <Text style={styles.emptyText}>No rounds played yet.</Text> : history.map(item => (
                  <View key={item.id} style={styles.historyRow}>
                    <Text style={styles.historyMain}>{SIDE_CONFIG[item.betSide].title} • Dice {item.dice[0]} + {item.dice[1]} = {item.total}</Text>
                    <Text style={[styles.historyCoins, item.netCoins >= 0 ? styles.winText : styles.lossText]}>{item.netCoins >= 0 ? '+' : ''}{formatCoins(item.netCoins)}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </LinearGradient>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 54, paddingHorizontal: 18 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  headerTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { color: '#FFF', fontSize: 28, fontWeight: '900' as const, letterSpacing: 0.3 },
  subtitle: { color: 'rgba(255,255,255,0.55)', fontSize: 12, fontWeight: '700' as const, textTransform: 'uppercase' as const, letterSpacing: 1.4 },
  headerActions: { flexDirection: 'row', gap: 10 },
  iconButton: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  coinCard: { borderRadius: 22, padding: 18, backgroundColor: 'rgba(48,213,200,0.10)', borderWidth: 1, borderColor: 'rgba(48,213,200,0.24)', marginBottom: 22 },
  coinLabel: { color: 'rgba(255,255,255,0.55)', fontSize: 12, fontWeight: '700' as const },
  coinValue: { color: '#30D5C8', fontSize: 36, fontWeight: '900' as const, marginTop: 2 },
  coinHint: { color: 'rgba(255,255,255,0.65)', fontSize: 13, marginTop: 6 },
  diceStage: { height: 150, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.08)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginBottom: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  die: { width: 74, height: 74, borderRadius: 18, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#30D5C8', shadowOpacity: 0.35, shadowRadius: 18, elevation: 6 },
  dieText: { color: '#07111F', fontSize: 36, fontWeight: '900' as const },
  totalPill: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#FFD700', alignItems: 'center', justifyContent: 'center' },
  totalText: { color: '#111827', fontSize: 24, fontWeight: '900' as const },
  sideGrid: { flexDirection: 'row', gap: 9, marginBottom: 18 },
  sideCard: { flex: 1, borderRadius: 18, overflow: 'hidden', opacity: 0.86 },
  sideCardSelected: { opacity: 1, transform: [{ translateY: -3 }] },
  sideGradient: { minHeight: 112, padding: 12, justifyContent: 'space-between' },
  sideTitle: { color: '#FFF', fontSize: 15, fontWeight: '900' as const },
  sideSubtitle: { color: 'rgba(255,255,255,0.72)', fontSize: 11, fontWeight: '700' as const },
  multiplier: { color: '#FFF', fontSize: 22, fontWeight: '900' as const },
  sectionTitle: { color: '#FFF', fontSize: 16, fontWeight: '800' as const, marginBottom: 10 },
  betRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  betChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' },
  betChipActive: { backgroundColor: '#FFD700', borderColor: '#FFE68A' },
  betText: { color: '#FFF', fontWeight: '800' as const },
  betTextActive: { color: '#111827' },
  rollButton: { borderRadius: 22, overflow: 'hidden', marginBottom: 16 },
  rollButtonDisabled: { opacity: 0.6 },
  rollGradient: { paddingVertical: 17, alignItems: 'center' },
  rollText: { color: '#FFF', fontSize: 17, fontWeight: '900' as const },
  resultCard: { borderRadius: 18, padding: 16, borderWidth: 1 },
  resultWin: { backgroundColor: 'rgba(52,199,89,0.14)', borderColor: 'rgba(52,199,89,0.35)' },
  resultLoss: { backgroundColor: 'rgba(255,45,85,0.12)', borderColor: 'rgba(255,45,85,0.32)' },
  resultTitle: { color: '#FFF', fontSize: 18, fontWeight: '900' as const },
  resultText: { color: 'rgba(255,255,255,0.64)', marginTop: 4, fontWeight: '600' as const },
  resultCoins: { color: '#FFD700', fontSize: 24, fontWeight: '900' as const, marginTop: 6 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.62)', justifyContent: 'center', padding: 20 },
  historyModal: { maxHeight: '72%', borderRadius: 24, backgroundColor: '#101827', padding: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { color: '#FFF', fontSize: 18, fontWeight: '900' as const },
  closeText: { color: '#30D5C8', fontWeight: '800' as const },
  emptyText: { color: 'rgba(255,255,255,0.55)', textAlign: 'center', paddingVertical: 24 },
  historyRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.08)' },
  historyMain: { color: '#FFF', fontWeight: '700' as const, marginBottom: 4 },
  historyCoins: { fontWeight: '900' as const },
  winText: { color: '#34C759' },
  lossText: { color: '#FF2D55' },
});
