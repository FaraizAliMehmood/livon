import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Animated, Modal, ScrollView, Image,
} from 'react-native';
import { History } from 'lucide-react-native';
import {
  createTeenPattiRound,
  getTeenPattiTimeRemaining,
  normalizeTeenPattiRound,
  TEEN_PATTI_ROUND_DURATION,
  type TeenPattiSyncedRound,
} from '../utils/teen-patti-engine';
import {
  loadTeenPattiHistory,
  saveTeenPattiHistory,
  type TeenPattiHistoryEntry,
} from '../utils/teen-patti-history';

export type { TeenPattiHistoryEntry };

type Suit = 'spades' | 'hearts' | 'clubs' | 'diamonds';
type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

interface Card {
  suit: Suit;
  rank: Rank;
  value: number;
}

type HandType = 'Trail' | 'Pure Sequence' | 'Colour' | 'Sequence' | 'Pair' | 'High Card';

interface PlayerHand {
  cards: Card[];
  handType: HandType;
  handScore: number;
}

interface GameRound {
  id: string;
  players: { A: PlayerHand; B: PlayerHand; C: PlayerHand };
  winner: 'A' | 'B' | 'C';
  status: 'betting' | 'revealing' | 'finished';
  timeRemaining: number;
  pots: { A: number; B: number; C: number };
}

export interface TeenPattiSettlePayload {
  roundId: string;
  totalBet: number;
  coinsWon: number;
  netCoins: number;
  winner: 'A' | 'B' | 'C';
}

export interface TeenPattiRoomSync {
  enabled: boolean;
  isRoundLeader: boolean;
  syncedRound: TeenPattiSyncedRound | null;
  onRoundCreated: (round: TeenPattiSyncedRound) => void;
  onWinBroadcast?: (coinsWon: number) => void;
}

interface TeenPattiGameProps {
  visible: boolean;
  onClose: () => void;
  userId?: string;
  userCoins: number;
  onCoinsChange: (delta: number) => void;
  onWin?: (coinsWon: number) => void;
  onRoundSettle?: (payload: TeenPattiSettlePayload) => Promise<void>;
  roomSync?: TeenPattiRoomSync;
  bottomInset?: number;
}

const SUIT_SYMBOLS: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  clubs: '♣',
  diamonds: '♦',
};

const SUIT_COLORS: Record<Suit, string> = {
  spades: '#1a1a2e',
  hearts: '#e74c3c',
  clubs: '#1a1a2e',
  diamonds: '#e74c3c',
};

const SUIT_ORDER: Record<Suit, number> = { spades: 4, hearts: 3, clubs: 2, diamonds: 1 };

const RANK_VALUES: Record<Rank, number> = {
  'A': 14, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7,
  '8': 8, '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13,
};

const BET_OPTIONS = [100, 1000, 10000, 100000];
const BET_LABELS = ['100', '1K', '10K', '100K'];
const REWARD_MULTIPLIER = 2.9;

const PLAYER_COLORS: Record<string, { bg: string; accent: string; label: string }> = {
  A: { bg: '#E8F4FD', accent: '#3498db', label: '#2980b9' },
  B: { bg: '#F3E5F5', accent: '#9b59b6', label: '#8e44ad' },
  C: { bg: '#FFF3E0', accent: '#e67e22', label: '#d35400' },
};

function createDeck(): Card[] {
  const suits: Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
  const ranks: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const deck: Card[] = [];
  for (const suit of suits) {
    for (const rank of ranks) {
      deck.push({ suit, rank, value: RANK_VALUES[rank] });
    }
  }
  return deck;
}

function shuffleDeck(deck: Card[]): Card[] {
  const shuffled = [...deck];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function isTrail(cards: Card[]): boolean {
  return cards[0].value === cards[1].value && cards[1].value === cards[2].value;
}

function isSameColor(cards: Card[]): boolean {
  return cards[0].suit === cards[1].suit && cards[1].suit === cards[2].suit;
}

function isSequence(cards: Card[]): boolean {
  const vals = cards.map(c => c.value).sort((a, b) => a - b);
  if (vals[0] === 2 && vals[1] === 3 && vals[2] === 14) return true;
  return vals[2] - vals[1] === 1 && vals[1] - vals[0] === 1;
}

function isPair(cards: Card[]): boolean {
  return cards[0].value === cards[1].value || cards[1].value === cards[2].value || cards[0].value === cards[2].value;
}

function evaluateHand(cards: Card[]): { handType: HandType; handScore: number } {
  const sorted = [...cards].sort((a, b) => b.value - a.value);
  const highVal = sorted[0].value * 10000 + sorted[1].value * 100 + sorted[2].value;
  const suitBonus = Math.max(...sorted.map(c => SUIT_ORDER[c.suit])) * 0.01;

  if (isTrail(sorted)) return { handType: 'Trail', handScore: 6000000 + highVal + suitBonus };
  if (isSameColor(sorted) && isSequence(sorted)) return { handType: 'Pure Sequence', handScore: 5000000 + highVal + suitBonus };
  if (isSameColor(sorted)) return { handType: 'Colour', handScore: 4000000 + highVal + suitBonus };
  if (isSequence(sorted)) return { handType: 'Sequence', handScore: 3000000 + highVal + suitBonus };
  if (isPair(sorted)) {
    const pairVal = sorted[0].value === sorted[1].value ? sorted[0].value : sorted[1].value;
    return { handType: 'Pair', handScore: 2000000 + pairVal * 10000 + highVal + suitBonus };
  }
  return { handType: 'High Card', handScore: 1000000 + highVal + suitBonus };
}

function dealHands(): { A: PlayerHand; B: PlayerHand; C: PlayerHand } {
  const deck = shuffleDeck(createDeck());
  const deal = (start: number): PlayerHand => {
    const cards = [deck[start], deck[start + 1], deck[start + 2]];
    const { handType, handScore } = evaluateHand(cards);
    return { cards, handType, handScore };
  };
  return { A: deal(0), B: deal(3), C: deal(6) };
}

function determineWinner(players: { A: PlayerHand; B: PlayerHand; C: PlayerHand }): 'A' | 'B' | 'C' {
  const scores: { key: 'A' | 'B' | 'C'; score: number }[] = [
    { key: 'A', score: players.A.handScore },
    { key: 'B', score: players.B.handScore },
    { key: 'C', score: players.C.handScore },
  ];
  scores.sort((a, b) => b.score - a.score);
  return scores[0].key;
}

function formatPot(val: number): string {
  if (val >= 1000000) return (val / 1000000).toFixed(1) + 'M';
  if (val >= 1000) return (val / 1000).toFixed(1) + 'K';
  return val.toString();
}

const THRONE_IMAGES: Record<string, string> = {
  A: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/bed9t9sf5egxhld3002q5.png',
  B: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/fezzhns5ktftgbf00d5rr.png',
  C: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/siczn9xpd6a01yoj3qdjo.png',
};

const HAND_COLORS: Record<HandType, string> = {
  'Trail': '#e74c3c',
  'Pure Sequence': '#9b59b6',
  'Colour': '#2ecc71',
  'Sequence': '#3498db',
  'Pair': '#e67e22',
  'High Card': '#95a5a6',
};

export default function TeenPattiGame({ visible, onClose, userId, userCoins, onCoinsChange, onWin, onRoundSettle, roomSync, bottomInset = 0 }: TeenPattiGameProps) {
  const [round, setRound] = useState<GameRound | null>(null);
  const [selectedPlayers, setSelectedPlayers] = useState<Set<'A' | 'B' | 'C'>>(new Set());
  const [betsPlaced, setBetsPlaced] = useState<Map<'A' | 'B' | 'C', number>>(new Map());
  const [betCounts, setBetCounts] = useState<Map<'A' | 'B' | 'C', number>>(new Map());
  const [betAmount, setBetAmount] = useState<number>(100);
  const [roundCount, setRoundCount] = useState<number>(0);
  const [history, setHistory] = useState<TeenPattiHistoryEntry[]>([]);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [winAmount, setWinAmount] = useState<number>(0);
  const [showResult, setShowResult] = useState<boolean>(false);
  const [totalBetAmount, setTotalBetAmount] = useState<number>(0);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const syncedRoundRef = useRef<TeenPattiSyncedRound | null>(null);
  const activeRoundIdRef = useRef<string | null>(null);
  const [historyReady, setHistoryReady] = useState<boolean>(false);
  const revealCardsRef = useRef<() => void>(() => {});
  const cardFlipAnim = useRef(new Animated.Value(0)).current;
  const resultAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const clearRoundTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!userId) {
      setHistoryReady(true);
      return;
    }
    setHistoryReady(false);
    let cancelled = false;
    loadTeenPattiHistory(userId).then(stored => {
      if (cancelled) return;
      if (stored) {
        setHistory(prev => (prev.length > 0 ? prev : stored.entries));
        setRoundCount(prev => (prev > 0 ? prev : stored.roundCount));
      }
      setHistoryReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId || !historyReady) return;
    void saveTeenPattiHistory(userId, roundCount, history);
  }, [userId, roundCount, history, historyReady]);

  useEffect(() => {
    if (!visible) {
      clearRoundTimer();
      return;
    }
    if (roomSync?.enabled) {
      if (roomSync.isRoundLeader) {
        startNewRound();
      } else if (roomSync.syncedRound) {
        applySyncedRound(roomSync.syncedRound);
      }
    } else {
      startNewRound();
    }
    return () => {
      clearRoundTimer();
    };
  }, [visible]);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.05, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  const startRoundTimer = useCallback((syncedRound: TeenPattiSyncedRound) => {
    clearRoundTimer();
    timerRef.current = setInterval(() => {
      setRound(prev => {
        if (!prev) return prev;
        const remaining = getTeenPattiTimeRemaining(syncedRoundRef.current ?? syncedRound);
        if (remaining <= 0) {
          clearRoundTimer();
          setTimeout(() => revealCardsRef.current(), 100);
          return { ...prev, timeRemaining: 0, status: 'revealing' };
        }
        return { ...prev, timeRemaining: remaining };
      });
    }, 1000);
  }, [clearRoundTimer]);

  const resetRoundUiState = useCallback(() => {
    setSelectedPlayers(new Set());
    setBetsPlaced(new Map());
    setBetCounts(new Map());
    setShowResult(false);
    setWinAmount(0);
    setTotalBetAmount(0);
    cardFlipAnim.setValue(0);
    resultAnim.setValue(0);
  }, [cardFlipAnim, resultAnim]);

  const applySyncedRound = useCallback((payload: TeenPattiSyncedRound) => {
    const normalized = normalizeTeenPattiRound(payload);
    if (activeRoundIdRef.current === normalized.roundId) return;

    activeRoundIdRef.current = normalized.roundId;
    syncedRoundRef.current = normalized;
    resetRoundUiState();

    const newRound: GameRound = {
      id: normalized.roundId,
      players: normalized.players,
      winner: normalized.winner,
      status: 'betting',
      timeRemaining: getTeenPattiTimeRemaining(normalized),
      pots: normalized.pots,
    };
    setRound(newRound);
    setRoundCount(Math.max(0, normalized.roundNumber - 1));

    if (newRound.timeRemaining <= 0) {
      setTimeout(() => revealCardsRef.current(), 100);
      setRound(prev => (prev ? { ...prev, timeRemaining: 0, status: 'revealing' } : prev));
      return;
    }

    startRoundTimer(normalized);
  }, [resetRoundUiState, startRoundTimer]);

  useEffect(() => {
    if (!visible || !roomSync?.enabled || roomSync.isRoundLeader || !roomSync.syncedRound) return;
    applySyncedRound(roomSync.syncedRound);
  }, [visible, roomSync?.enabled, roomSync?.isRoundLeader, roomSync?.syncedRound, applySyncedRound]);

  const startNewRound = useCallback(() => {
    if (roomSync?.enabled && !roomSync.isRoundLeader) return;

    const nextRoundNumber = roundCount + 1;
    const payload = normalizeTeenPattiRound(createTeenPattiRound(nextRoundNumber));
    if (roomSync?.enabled && roomSync.isRoundLeader) {
      roomSync.onRoundCreated(payload);
    }
    applySyncedRound(payload);
  }, [roomSync, roundCount, applySyncedRound]);

  const revealCards = useCallback(() => {
    Animated.timing(cardFlipAnim, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start(() => {
      setRound(prev => {
        if (!prev) return prev;
        return { ...prev, status: 'finished' };
      });

      setTimeout(() => {
        setRound(prev => {
          if (!prev) return prev;

          void (async () => {
            const winnerBet = betsPlaced.get(prev.winner) ?? 0;
            const coinsWon = winnerBet > 0 ? Math.floor(winnerBet * REWARD_MULTIPLIER) : 0;
            const netCoins = coinsWon - totalBetAmount;
            const newEntry: TeenPattiHistoryEntry = {
              round: roundCount + 1,
              winner: prev.winner,
              bets: {
                A: betsPlaced.get('A') ?? 0,
                B: betsPlaced.get('B') ?? 0,
                C: betsPlaced.get('C') ?? 0,
              },
              totalBet: totalBetAmount,
              coinsWon,
              netCoins,
              playedAt: Date.now(),
              roundId: prev.id,
            };
            setHistory(h => [newEntry, ...h].slice(0, 50));
            setRoundCount(rc => rc + 1);

            if (betsPlaced.size > 0) {
              try {
                if (onRoundSettle) {
                  await onRoundSettle({
                    roundId: prev.id,
                    totalBet: totalBetAmount,
                    coinsWon,
                    netCoins,
                    winner: prev.winner,
                  });
                  if (coinsWon > 0) {
                    setWinAmount(coinsWon);
                    onWin?.(coinsWon);
                    roomSync?.onWinBroadcast?.(coinsWon);
                  } else {
                    setWinAmount(-totalBetAmount);
                  }
                } else if (coinsWon > 0) {
                  setWinAmount(coinsWon);
                  onCoinsChange(coinsWon);
                  onWin?.(coinsWon);
                  roomSync?.onWinBroadcast?.(coinsWon);
                } else {
                  setWinAmount(-totalBetAmount);
                }
              } catch (err) {
                console.log('[TeenPatti] Round settle failed:', err);
                setWinAmount(-totalBetAmount);
              }
            }

            setShowResult(true);
            Animated.spring(resultAnim, {
              toValue: 1,
              tension: 80,
              friction: 8,
              useNativeDriver: true,
            }).start();

            setTimeout(() => {
              if (!roomSync?.enabled || roomSync.isRoundLeader) {
                startNewRound();
              }
            }, 4000);
          })();

          return prev;
        });
      }, 1500);
    });
  }, [betsPlaced, totalBetAmount, roundCount, onCoinsChange, onWin, onRoundSettle, roomSync, startNewRound, resultAnim]);

  revealCardsRef.current = revealCards;

  const togglePlayerSelection = useCallback((player: 'A' | 'B' | 'C') => {
    if (betsPlaced.has(player) || !round || round.status !== 'betting') return;
    setSelectedPlayers(prev => {
      const next = new Set(prev);
      if (next.has(player)) {
        next.delete(player);
      } else {
        next.add(player);
      }
      return next;
    });
  }, [betsPlaced, round]);

  const placeBet = useCallback((player: 'A' | 'B' | 'C') => {
    if (!round || round.status !== 'betting') return;
    if (userCoins < betAmount) return;

    setBetsPlaced(prev => {
      const next = new Map(prev);
      const existing = next.get(player) ?? 0;
      next.set(player, existing + betAmount);
      return next;
    });
    setBetCounts(prev => {
      const next = new Map(prev);
      const existing = next.get(player) ?? 0;
      next.set(player, existing + 1);
      return next;
    });
    setTotalBetAmount(prev => prev + betAmount);
    onCoinsChange(-betAmount);

    setRound(prev => {
      if (!prev) return prev;
      const newPots = { ...prev.pots };
      newPots[player] += betAmount;
      return { ...prev, pots: newPots };
    });

    setSelectedPlayers(prev => {
      const next = new Set(prev);
      next.delete(player);
      return next;
    });

    console.log('[TeenPatti] Bet placed:', betAmount, 'on player', player, '| Total on player:', (betsPlaced.get(player) ?? 0) + betAmount);
  }, [betsPlaced, round, betAmount, userCoins, onCoinsChange]);

  const renderCard = useCallback((card: Card, revealed: boolean, index: number) => {
    const flipRotation = cardFlipAnim.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: ['0deg', '90deg', '0deg'],
    });

    if (!revealed) {
      return (
        <Animated.View
          key={index}
          style={[styles.card, styles.cardBack, { transform: [{ rotateY: flipRotation }] }]}
        >
          <Image source={{ uri: 'https://pub-e001eb4506b145aa938b5d3badbff6a5.r2.dev/attachments/dwdj92dxlu5z76lerj1mn.png' }} style={styles.cardBackImage} resizeMode="cover" />
        </Animated.View>
      );
    }

    return (
      <Animated.View
        key={index}
        style={[styles.card, styles.cardFront]}
      >
        <Text style={[styles.cardRank, { color: SUIT_COLORS[card.suit] }]}>{card.rank}</Text>
        <Text style={[styles.cardSuit, { color: SUIT_COLORS[card.suit] }]}>{SUIT_SYMBOLS[card.suit]}</Text>
      </Animated.View>
    );
  }, [cardFlipAnim]);

  const renderPlayerSection = useCallback((player: 'A' | 'B' | 'C', index: number) => {
    if (!round) return null;
    const hand = round.players[player];
    const isRevealed = round.status === 'finished';
    const isWinner = round.status === 'finished' && round.winner === player;
    const isSelected = selectedPlayers.has(player);
    const isBetPlaced = betsPlaced.has(player);
    const colors = PLAYER_COLORS[player];

    return (
      <TouchableOpacity
        key={player}
        style={[
          styles.playerSection,
          (isSelected || isBetPlaced) && styles.playerSelected,
          isWinner && styles.playerWinner,
          { borderColor: isWinner ? '#FFD700' : isBetPlaced ? '#2ecc71' : isSelected ? colors.accent : 'transparent' },
        ]}
        onPress={() => round.status === 'betting' ? placeBet(player) : undefined}
        activeOpacity={round.status !== 'betting' ? 1 : 0.7}
        disabled={round.status !== 'betting'}
      >
        <View style={styles.cardsRow}>
          {hand.cards.map((card, i) => renderCard(card, isRevealed, i))}
        </View>

        {isRevealed && (
          <View style={[styles.handTypeBadge, { backgroundColor: HAND_COLORS[hand.handType] }]}>
            <Text style={styles.handTypeText}>{hand.handType}</Text>
          </View>
        )}

        <View style={styles.chairContainer}>
          <Image
            source={{ uri: THRONE_IMAGES[player] }}
            style={styles.throneImage}
            resizeMode="contain"
          />
        </View>

        <View style={[styles.playerLabel, { backgroundColor: colors.accent }]}>
          <Text style={styles.playerLabelText}>{player}</Text>
        </View>

        <View style={[styles.potContainer, { backgroundColor: colors.bg }]}>
          <Text style={[styles.potText, { color: colors.label }]}>Pot:{formatPot(round.pots[player])}</Text>
        </View>

        {isBetPlaced && (
          <View style={styles.betPlacedBadge}>
            <Text style={styles.betPlacedText}>🪙 {formatPot(betsPlaced.get(player) ?? 0)} x{betCounts.get(player) ?? 0}</Text>
          </View>
        )}

        {isWinner && (
          <View style={styles.winnerBadge}>
            <Text style={styles.winnerBadgeText}>👑 WIN</Text>
          </View>
        )}

        {isWinner && betsPlaced.has(player) && betsPlaced.get(player) && (
          <View style={styles.winCoinsBadge}>
            <Text style={styles.winCoinsText}>🪙 +{formatPot(Math.floor((betsPlaced.get(player) ?? 0) * REWARD_MULTIPLIER))}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  }, [round, selectedPlayers, betsPlaced, betCounts, renderCard, togglePlayerSelection, placeBet]);

  const totalCoinsWon = history.reduce((sum, entry) => sum + entry.coinsWon, 0);
  const totalCoinsLost = history.reduce((sum, entry) => sum + Math.max(entry.totalBet - entry.coinsWon, 0), 0);
  const netHistoryCoins = totalCoinsWon - totalCoinsLost;

  const renderBetBar = useCallback(() => {
    return (
      <View style={styles.betBar}>
        <View style={styles.betCoinsRow}>
          <Text style={styles.betCoinsIcon}>❤️</Text>
          <Text style={styles.betCoinsText}>{formatPot(userCoins)}</Text>
          <Text style={styles.topUpText}>Top-up{'>'}</Text>
        </View>
        <View style={styles.betButtonsRow}>
          {BET_OPTIONS.map((opt, i) => (
            <TouchableOpacity
              key={opt}
              style={[
                styles.betButton,
                betAmount === opt && styles.betButtonActive,
              ]}
              onPress={() => setBetAmount(opt)}
              activeOpacity={0.7}
            >
              <Text style={styles.betButtonIcon}>🪙</Text>
              <Text style={[styles.betButtonText, betAmount === opt && styles.betButtonTextActive]}>
                {BET_LABELS[i]}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={styles.historyBtn} onPress={() => setShowHistory(true)}>
            <History size={18} color="#FFD700" />
          </TouchableOpacity>
        </View>
      </View>
    );
  }, [betAmount, userCoins]);

  const renderConfirmBet = useCallback(() => {
    if (selectedPlayers.size === 0 || !round || round.status !== 'betting') return null;

    const playersArray = Array.from(selectedPlayers);

    return (
      <Animated.View style={[styles.confirmOverlay, { transform: [{ scale: pulseAnim }] }]}>
        <View style={styles.confirmBetsContainer}>
          {playersArray.map(player => (
            <TouchableOpacity
              key={player}
              style={[styles.confirmBtn, { backgroundColor: PLAYER_COLORS[player].accent }]}
              onPress={() => placeBet(player)}
              activeOpacity={0.8}
            >
              <Text style={styles.confirmText}>
                Bet {formatPot(betAmount)} on {player}
              </Text>
            </TouchableOpacity>
          ))}
          {playersArray.length > 1 && (
            <TouchableOpacity
              style={[styles.confirmBtn, styles.confirmAllBtn]}
              onPress={() => {
                playersArray.forEach(p => placeBet(p));
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.confirmText}>
                Bet All ({formatPot(betAmount * playersArray.length)})
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </Animated.View>
    );
  }, [selectedPlayers, round, betAmount, placeBet, pulseAnim]);

  if (!visible) return null;

  if (roomSync?.enabled && !roomSync.isRoundLeader && !roomSync.syncedRound) {
    return (
      <View style={[styles.container, { paddingBottom: Math.max(bottomInset, 0) }]}>
        <View style={styles.headerBar}>
          <Text style={styles.gameTitle}>🃏 Teen Patti</Text>
        </View>
        <View style={styles.waitingWrap}>
          <Text style={styles.waitingTitle}>Waiting for host</Text>
          <Text style={styles.waitingText}>The room host will start the next round.</Text>
        </View>
      </View>
    );
  }

  if (!round) return null;

  return (
    <View style={[styles.container, { paddingBottom: Math.max(bottomInset, 0) }]}>
      <View style={styles.headerBar}>
        <View style={styles.headerLeft}>
          <Text style={styles.gameTitle}>🃏 Teen Patti</Text>
          <Text style={styles.roundInfo}>({roundCount}/3)</Text>
        </View>
        <View style={styles.headerRight}>
          <View style={[styles.statusBadge, round.status === 'betting' ? styles.statusPending : styles.statusRevealed]}>
            <Text style={styles.statusText}>
              {round.status === 'betting' ? 'Pending' : round.status === 'revealing' ? 'Revealing...' : 'Finished'}
            </Text>
          </View>
          <TouchableOpacity style={styles.moreBtn} onPress={() => setShowRules(true)}>
            <Text style={styles.moreBtnText}>More</Text>
          </TouchableOpacity>
        </View>
      </View>

      {round.status === 'betting' && (
        <View style={styles.rewardStrip}>
          <Text style={styles.rewardStripText}>
            🪙 Win reward +{BET_LABELS[BET_OPTIONS.indexOf(betAmount)] || '100'}
          </Text>
        </View>
      )}

      <View style={styles.gameFrame}>
        <View style={styles.frameDecor}>
          <View style={styles.timerOverlay}>
            {round.status === 'betting' && (
              <View style={styles.timerCircle}>
                <Text style={styles.timerText}>{round.timeRemaining}</Text>
              </View>
            )}
          </View>

          <View style={styles.playersRow}>
            {(['A', 'B', 'C'] as const).map((p, i) => renderPlayerSection(p, i))}
          </View>

          {renderConfirmBet()}
        </View>

        <TouchableOpacity style={styles.rulesTab} onPress={() => setShowRules(true)}>
          <Text style={styles.rulesTabText}>Rules</Text>
        </TouchableOpacity>
      </View>

      {renderBetBar()}

      {showResult && (
        <Animated.View style={[styles.resultOverlay, {
          opacity: resultAnim,
          transform: [{ scale: resultAnim.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }],
        }]}>
          {winAmount > 0 ? (
            <View style={styles.resultWin}>
              <Text style={styles.resultWinEmoji}>🎉</Text>
              <Text style={styles.resultWinText}>You Won!</Text>
              <Text style={styles.resultWinAmount}>+{formatPot(winAmount)} coins</Text>
              {betsPlaced.size > 1 && (
                <Text style={styles.resultMultiBet}>Bets on {betsPlaced.size} players</Text>
              )}
            </View>
          ) : winAmount < 0 ? (
            <View style={styles.resultLose}>
              <Text style={styles.resultLoseEmoji}>😢</Text>
              <Text style={styles.resultLoseText}>Better luck next time!</Text>
              {betsPlaced.size > 1 && (
                <Text style={styles.resultMultiBet}>Lost {formatPot(totalBetAmount)} on {betsPlaced.size} bets</Text>
              )}
            </View>
          ) : null}
        </Animated.View>
      )}

      <Modal visible={showRules} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingBottom: Math.max(bottomInset, 16) }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Rules</Text>
              <TouchableOpacity onPress={() => setShowRules(false)}>
                <Text style={styles.modalClose}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScroll}>
              <Text style={styles.ruleText}>
                {`1. At the start of each round, A, B and C will each be dealt a hand of 3 cards. Round length: ${TEEN_PATTI_ROUND_DURATION} seconds. The holder of the biggest hand is the winner.`}
              </Text>
              <Text style={styles.ruleText}>
                2. The game will start and you can make your chaal. You can send in increments of 100 beans, 1k beans, 10k beans or 100k beans. You can bet multiple times on any player within the time limit!
              </Text>
              <Text style={styles.ruleText}>
                3. You can bet on 1, 2, or all 3 players! Select multiple players and confirm each bet separately, or use "Bet All" to place all bets at once.
              </Text>
              <Text style={styles.ruleText}>
                4. At the end of the game, the hands of A, B and C will all be shown. If you have gifted the owner of the biggest hand, you will win a reward of 2.9x your chaal on that player.
              </Text>
              <Text style={styles.ruleText}>
                5. Hand Rankings (Biggest hand to smallest): {"Trail > Pure Sequence > Colour > Sequence > Pair > High Card"}
              </Text>
              <Text style={styles.ruleText}>
                6. What happens if there are 2 or more of the same hand. The hand starting from the bigger face value wins.
              </Text>
              <Text style={styles.ruleText}>
                7. What happens if there are 2 or more of the same hand AND value. Winner decided by suit (Order: Spades{'>'}Hearts{'>'}Clubs{'>'}Diamonds)
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={showHistory} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingBottom: Math.max(bottomInset, 16) }]}>
            <View style={styles.modalHeader}>
              <View style={styles.historyHeaderChairs}>
                {(['A', 'B', 'C'] as const).map(p => (
                  <View key={p} style={styles.historyChairCol}>
                    <Image
                      source={{ uri: THRONE_IMAGES[p] }}
                      style={styles.historyThroneImg}
                      resizeMode="contain"
                    />
                    <Text style={[styles.historyChairName, { color: PLAYER_COLORS[p].accent }]}>{p}</Text>
                  </View>
                ))}
              </View>
              <TouchableOpacity onPress={() => setShowHistory(false)}>
                <Text style={styles.modalClose}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScroll}>
              <View style={styles.historyStatsCard}>
                <View style={styles.historyStatItem}>
                  <Text style={styles.historyStatLabel}>Won</Text>
                  <Text style={styles.historyStatWin}>+{formatPot(totalCoinsWon)}</Text>
                </View>
                <View style={styles.historyStatDivider} />
                <View style={styles.historyStatItem}>
                  <Text style={styles.historyStatLabel}>Lost</Text>
                  <Text style={styles.historyStatLoss}>-{formatPot(totalCoinsLost)}</Text>
                </View>
                <View style={styles.historyStatDivider} />
                <View style={styles.historyStatItem}>
                  <Text style={styles.historyStatLabel}>Net</Text>
                  <Text style={[styles.historyStatNet, { color: netHistoryCoins >= 0 ? '#2ecc71' : '#ff6b6b' }]}>
                    {netHistoryCoins >= 0 ? '+' : ''}{formatPot(netHistoryCoins)}
                  </Text>
                </View>
              </View>

              {history.map((entry, idx) => (
                <View key={entry.roundId ?? `${entry.round}-${entry.playedAt}-${idx}`} style={styles.historyRecordCard}>
                  <View style={styles.historyRecordTop}>
                    <Text style={styles.historyRoundText}>Round #{entry.round}</Text>
                    <View style={[styles.historyResultPill, entry.netCoins >= 0 ? styles.historyResultWinPill : styles.historyResultLossPill]}>
                      <Text style={styles.historyResultPillText}>
                        {entry.netCoins >= 0 ? 'Won' : 'Lost'} {entry.netCoins >= 0 ? '+' : ''}{formatPot(entry.netCoins)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.historyBetSummaryRow}>
                    <Text style={styles.historySummaryText}>Bet 🪙 {formatPot(entry.totalBet)}</Text>
                    <Text style={styles.historySummaryText}>Reward 🪙 {formatPot(entry.coinsWon)}</Text>
                    <Text style={styles.historySummaryText}>Winner {entry.winner}</Text>
                  </View>
                  <View style={styles.historyRowCompact}>
                    {(['A', 'B', 'C'] as const).map(p => (
                      <View key={p} style={styles.historyCellCompact}>
                        <View style={[
                          styles.historyBadge,
                          entry.winner === p ? styles.historyWin : styles.historyFail,
                        ]}>
                          <Text style={[
                            styles.historyBadgeText,
                            { color: entry.winner === p ? '#FFF' : '#999' },
                          ]}>
                            {entry.winner === p ? 'Win' : 'Fail'}
                          </Text>
                        </View>
                        <Text style={[styles.historyBetText, entry.bets[p] > 0 && styles.historyBetTextActive]}>
                          🪙 {formatPot(entry.bets[p])}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
              {history.length === 0 && (
                <Text style={styles.noHistory}>No history yet</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1a1a2e',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    overflow: 'hidden',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#16213e',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  gameTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
  },
  roundInfo: {
    color: '#aaa',
    fontSize: 13,
  },
  rewardBadge: {
    backgroundColor: 'rgba(255, 165, 0, 0.2)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  rewardStrip: {
    backgroundColor: 'rgba(255, 165, 0, 0.12)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 165, 0, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    alignItems: 'center',
  },
  rewardStripText: {
    color: '#FFA500',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  rewardText: {
    color: '#FFA500',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusBadge: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  statusPending: {
    backgroundColor: 'rgba(149, 165, 166, 0.3)',
  },
  statusRevealed: {
    backgroundColor: 'rgba(46, 204, 113, 0.3)',
  },
  statusText: {
    color: '#ccc',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  moreBtn: {
    backgroundColor: 'rgba(255, 152, 0, 0.15)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  moreBtnText: {
    color: '#FF9800',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  gameFrame: {
    margin: 6,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  frameDecor: {
    backgroundColor: '#FCEABB',
    borderRadius: 12,
    borderWidth: 3,
    borderColor: '#C8963E',
    padding: 10,
    minHeight: 220,
  },
  timerOverlay: {
    position: 'absolute',
    top: 4,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  timerCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -4,
  },
  timerText: {
    color: '#FFD700',
    fontSize: 16,
    fontWeight: '800' as const,
  },
  playersRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 22,
  },
  playerSection: {
    flex: 1,
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'transparent',
    paddingTop: 8,
    paddingBottom: 6,
    backgroundColor: 'rgba(255,255,255,0.3)',
    overflow: 'hidden',
  },
  playerSelected: {
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  playerWinner: {
    backgroundColor: 'rgba(255, 215, 0, 0.3)',
  },
  cardsRow: {
    flexDirection: 'row',
    gap: 2,
    marginBottom: 4,
  },
  card: {
    width: 28,
    height: 40,
    borderRadius: 4,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBack: {
    backgroundColor: '#1a1a1a',
    borderColor: '#C8963E',
    overflow: 'hidden' as const,
  },
  cardBackImage: {
    width: '100%',
    height: '100%',
    borderRadius: 3,
  },
  cardFront: {
    backgroundColor: '#FFF',
    borderColor: '#ddd',
  },
  cardRank: {
    fontSize: 11,
    fontWeight: '800' as const,
    marginTop: -2,
  },
  cardSuit: {
    fontSize: 12,
    marginTop: -3,
  },
  handTypeBadge: {
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginBottom: 2,
  },
  handTypeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '700' as const,
  },
  chairContainer: {
    marginVertical: 2,
    alignItems: 'center',
  },
  throneImage: {
    width: 60,
    height: 60,
  },
  playerLabel: {
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 3,
    marginTop: 2,
  },
  playerLabelText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  potContainer: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginTop: 3,
    width: '90%' as any,
    alignItems: 'center',
  },
  potText: {
    fontSize: 11,
    fontWeight: '700' as const,
  },
  winnerBadge: {
    position: 'absolute',
    top: -8,
    right: -4,
    backgroundColor: '#FFD700',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  winnerBadgeText: {
    fontSize: 9,
    fontWeight: '800' as const,
    color: '#333',
  },
  winCoinsBadge: {
    backgroundColor: '#2ecc71',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#27ae60',
  },
  winCoinsText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800' as const,
    textAlign: 'center' as const,
  },
  rulesTab: {
    position: 'absolute',
    left: 0,
    bottom: 30,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 14,
    zIndex: 5,
  },
  rulesTabText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '600' as const,
    writingDirection: 'ltr',
  },
  betBar: {
    backgroundColor: '#16213e',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  betCoinsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  betCoinsIcon: {
    fontSize: 14,
  },
  betCoinsText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600' as const,
  },
  topUpText: {
    color: '#FF9500',
    fontSize: 12,
    fontWeight: '600' as const,
    marginLeft: 4,
  },
  betButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  betButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 20,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  betButtonActive: {
    backgroundColor: 'rgba(255, 165, 0, 0.2)',
    borderColor: '#FFA500',
  },
  betButtonDisabled: {
    opacity: 0.5,
  },
  betButtonIcon: {
    fontSize: 14,
  },
  betButtonText: {
    color: '#aaa',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  betButtonTextActive: {
    color: '#FFD700',
  },
  historyBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,215,0,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmOverlay: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  confirmBetsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  confirmBtn: {
    backgroundColor: '#e74c3c',
    borderRadius: 22,
    paddingVertical: 10,
    paddingHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  confirmAllBtn: {
    backgroundColor: '#e74c3c',
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  confirmText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '800' as const,
  },
  betPlacedBadge: {
    backgroundColor: '#2ecc71',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
    marginTop: 4,
    alignSelf: 'center',
  },
  betPlacedText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '700' as const,
  },
  resultMultiBet: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '600' as const,
    marginTop: 4,
  },
  resultOverlay: {
    position: 'absolute',
    top: '35%',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 30,
  },
  resultWin: {
    backgroundColor: 'rgba(46, 204, 113, 0.95)',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#2ecc71',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  },
  resultWinEmoji: {
    fontSize: 36,
  },
  resultWinText: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '800' as const,
    marginTop: 4,
  },
  resultWinAmount: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700' as const,
    marginTop: 2,
  },
  resultLose: {
    backgroundColor: 'rgba(231, 76, 60, 0.95)',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  resultLoseEmoji: {
    fontSize: 36,
  },
  resultLoseText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700' as const,
    marginTop: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a2e',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  modalTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700' as const,
  },
  modalClose: {
    color: '#FF9500',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  modalScroll: {
    padding: 16,
  },
  ruleText: {
    color: '#ccc',
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 16,
  },
  historyHeaderChairs: {
    flexDirection: 'row',
    gap: 30,
  },
  historyChairCol: {
    alignItems: 'center',
  },
  historyChairLabel: {
    fontSize: 22,
  },
  historyThroneImg: {
    width: 40,
    height: 40,
  },
  historyChairName: {
    fontSize: 13,
    fontWeight: '700' as const,
  },
  historyStatsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.18)',
    paddingVertical: 12,
    marginBottom: 14,
  },
  historyStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  historyStatLabel: {
    color: '#9aa0b4',
    fontSize: 11,
    fontWeight: '700' as const,
    marginBottom: 4,
  },
  historyStatWin: {
    color: '#2ecc71',
    fontSize: 16,
    fontWeight: '900' as const,
  },
  historyStatLoss: {
    color: '#ff6b6b',
    fontSize: 16,
    fontWeight: '900' as const,
  },
  historyStatNet: {
    fontSize: 16,
    fontWeight: '900' as const,
  },
  historyStatDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  historyRecordCard: {
    backgroundColor: 'rgba(255,255,255,0.055)',
    borderRadius: 16,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  historyRecordTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  historyRoundText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '800' as const,
  },
  historyResultPill: {
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  historyResultWinPill: {
    backgroundColor: 'rgba(46,204,113,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(46,204,113,0.45)',
  },
  historyResultLossPill: {
    backgroundColor: 'rgba(255,107,107,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,107,107,0.45)',
  },
  historyResultPillText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800' as const,
  },
  historyBetSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 10,
  },
  historySummaryText: {
    color: '#c8cbe0',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  historyRowCompact: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 6,
  },
  historyCell: {
    flex: 1,
    alignItems: 'center',
  },
  historyCellCompact: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  historyBadge: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  historyWin: {
    backgroundColor: '#e74c3c',
  },
  historyFail: {
    backgroundColor: 'rgba(149,165,166,0.3)',
  },
  historyBadgeText: {
    fontSize: 12,
    fontWeight: '700' as const,
  },
  historyBetText: {
    color: '#777d91',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  historyBetTextActive: {
    color: '#FFD700',
  },
  noHistory: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 30,
  },
  waitingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  waitingTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700' as const,
    marginBottom: 8,
  },
  waitingText: {
    color: '#aaa',
    fontSize: 14,
    textAlign: 'center',
  },
});
