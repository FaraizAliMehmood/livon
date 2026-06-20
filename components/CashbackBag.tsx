import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Modal, Animated, Dimensions, FlatList, Image,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { X, Clock, Coins, Users, Sparkles } from 'lucide-react-native';
import Colors from '../constants/colors';
import { CashbackBag as CashbackBagType, CashbackParticipant } from '../types';
import { mockUsers, currentUser } from '../mocks/data';
import LevelBadge from './LevelBadge';

const { width } = Dimensions.get('window');

interface CashbackBagProps {
  visible: boolean;
  cashback: CashbackBagType | null;
  onClose: () => void;
  onJoin: () => void;
}

function CashbackBagComponent({ visible, cashback, onClose, onJoin }: CashbackBagProps) {
  const [timeLeft, setTimeLeft] = useState<number>(30);
  const [status, setStatus] = useState<'waiting' | 'opening' | 'opened'>('waiting');
  const [participants, setParticipants] = useState<CashbackParticipant[]>([]);
  const [myCoins, setMyCoins] = useState<number>(0);
  const [hasJoined, setHasJoined] = useState<boolean>(false);

  const bagScaleAnim = useRef(new Animated.Value(0.3)).current;
  const bagRotateAnim = useRef(new Animated.Value(0)).current;
  const coinRainAnims = useRef<Animated.Value[]>(
    Array.from({ length: 12 }, () => new Animated.Value(0))
  ).current;
  const coinXAnims = useRef<Animated.Value[]>(
    Array.from({ length: 12 }, () => new Animated.Value(0))
  ).current;
  const glowPulse = useRef(new Animated.Value(0)).current;
  const timerPulse = useRef(new Animated.Value(1)).current;
  const resultScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible || !cashback) return;
    setTimeLeft(cashback.timeRemaining);
    setStatus('waiting');
    setParticipants([]);
    setMyCoins(0);
    setHasJoined(false);

    bagScaleAnim.setValue(0.3);
    bagRotateAnim.setValue(0);
    resultScale.setValue(0);

    Animated.spring(bagScaleAnim, {
      toValue: 1,
      tension: 60,
      friction: 8,
      useNativeDriver: true,
    }).start();

    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, { toValue: 1, duration: 1200, useNativeDriver: true }),
        Animated.timing(glowPulse, { toValue: 0, duration: 1200, useNativeDriver: true }),
      ])
    );
    glowLoop.start();

    return () => {
      glowLoop.stop();
    };
  }, [visible, cashback]);

  useEffect(() => {
    if (!visible || status !== 'waiting') return;

    const timerLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(timerPulse, { toValue: 1.15, duration: 500, useNativeDriver: true }),
        Animated.timing(timerPulse, { toValue: 1, duration: 500, useNativeDriver: true }),
      ])
    );
    if (timeLeft <= 5) timerLoop.start();

    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          openBag();
          return 0;
        }

        if (prev % 3 === 0 && prev < 25) {
          const randomUser = mockUsers[Math.floor(Math.random() * mockUsers.length)];
          setParticipants(p => {
            if (p.some(pp => pp.userId === randomUser.id)) return p;
            return [...p, {
              userId: randomUser.id,
              userName: randomUser.name,
              userAvatar: randomUser.avatar,
              coinsReceived: 0,
            }];
          });
        }

        return prev - 1;
      });
    }, 1000);

    return () => {
      clearInterval(interval);
      timerLoop.stop();
    };
  }, [visible, status]);

  const openBag = useCallback(() => {
    setStatus('opening');
    console.log('Cashback bag opening!');

    Animated.sequence([
      Animated.timing(bagRotateAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.timing(bagScaleAnim, {
        toValue: 1.3,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(bagScaleAnim, {
        toValue: 0.5,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setStatus('opened');
      distributeCoinRain();
      distributeCoins();
    });
  }, []);

  const distributeCoinRain = useCallback(() => {
    coinRainAnims.forEach((anim, i) => {
      anim.setValue(-50);
      coinXAnims[i].setValue(Math.random() * (width - 80));
      Animated.timing(anim, {
        toValue: 500,
        duration: 1200 + Math.random() * 800,
        delay: i * 80,
        useNativeDriver: true,
      }).start();
    });
  }, []);

  const distributeCoins = useCallback(() => {
    if (!cashback) return;
    const totalCoins = cashback.totalCoins;
    const allParticipants = [...participants];

    if (hasJoined && !allParticipants.some(p => p.userId === currentUser.id)) {
      allParticipants.push({
        userId: currentUser.id,
        userName: currentUser.name,
        userAvatar: currentUser.avatar,
        coinsReceived: 0,
      });
    }

    if (allParticipants.length === 0) {
      allParticipants.push({
        userId: currentUser.id,
        userName: currentUser.name,
        userAvatar: currentUser.avatar,
        coinsReceived: 0,
      });
    }

    let remaining = totalCoins;
    const distributed = allParticipants.map((p, i) => {
      const isLast = i === allParticipants.length - 1;
      const share = isLast ? remaining : Math.floor(Math.random() * (remaining / (allParticipants.length - i) * 1.8)) + 1;
      remaining -= share;
      return { ...p, coinsReceived: Math.max(share, 1) };
    });

    distributed.sort((a, b) => b.coinsReceived - a.coinsReceived);
    setParticipants(distributed);

    const myShare = distributed.find(p => p.userId === currentUser.id);
    setMyCoins(myShare?.coinsReceived ?? 0);

    Animated.spring(resultScale, {
      toValue: 1,
      tension: 80,
      friction: 6,
      useNativeDriver: true,
    }).start();

    console.log('Coins distributed:', distributed);
  }, [cashback, participants, hasJoined]);

  const handleJoin = useCallback(() => {
    if (hasJoined || status !== 'waiting') return;
    setHasJoined(true);
    onJoin();
    setParticipants(prev => {
      if (prev.some(p => p.userId === currentUser.id)) return prev;
      return [...prev, {
        userId: currentUser.id,
        userName: currentUser.name,
        userAvatar: currentUser.avatar,
        coinsReceived: 0,
      }];
    });
    console.log('Joined cashback bag');
  }, [hasJoined, status, onJoin]);

  const bagRotation = bagRotateAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['0deg', '-15deg', '15deg'],
  });

  const renderParticipant = useCallback(({ item, index }: { item: CashbackParticipant; index: number }) => (
    <View style={[styles.participantRow, index === 0 && status === 'opened' && styles.participantTop]}>
      <View style={styles.participantLeft}>
        <Text style={[styles.participantRank, index < 3 && styles.participantRankGold]}>
          {status === 'opened' ? `#${index + 1}` : ''}
        </Text>
        <Image source={{ uri: item.userAvatar }} style={styles.participantAvatar} />
        <Text style={styles.participantName} numberOfLines={1}>{item.userName}</Text>
      </View>
      {status === 'opened' && (
        <View style={styles.coinsBadge}>
          <Text style={styles.coinsIcon}>💰</Text>
          <Text style={[styles.coinsAmount, index === 0 && styles.coinsAmountTop]}>
            +{item.coinsReceived.toLocaleString()}
          </Text>
        </View>
      )}
    </View>
  ), [status]);

  if (!cashback) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.container}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <X size={18} color="#FFF" />
          </TouchableOpacity>

          {status === 'opened' && coinRainAnims.map((anim, i) => (
            <Animated.View
              key={`coin_${i}`}
              style={[
                styles.fallingCoin,
                {
                  transform: [
                    { translateY: anim },
                    { translateX: coinXAnims[i] },
                  ],
                  opacity: anim.interpolate({
                    inputRange: [0, 400, 500],
                    outputRange: [1, 0.8, 0],
                  }),
                },
              ]}
            >
              <Text style={styles.coinEmoji}>🪙</Text>
            </Animated.View>
          ))}

          <LinearGradient
            colors={['#1A0A30', '#0D0D2B', '#1B0A28']}
            style={styles.card}
          >
            <View style={styles.senderInfo}>
              <Image source={{ uri: cashback.senderAvatar }} style={styles.senderAvatar} />
              <View style={styles.senderMeta}>
                <Text style={styles.senderName}>{cashback.senderName}</Text>
                <View style={styles.senderBadgeRow}>
                  <LevelBadge level={cashback.senderLevel} size="tiny" />
                  <View style={[styles.typeBadge, cashback.type === 'global' && styles.typeBadgeGlobal]}>
                    <Text style={styles.typeText}>
                      {cashback.type === 'global' ? '🌍 Global' : '📍 Local'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.roomTag}>
              <Text style={styles.roomTagText}>in {cashback.roomName}</Text>
            </View>

            <Animated.View style={[
              styles.bagCenter,
              {
                transform: [
                  { scale: bagScaleAnim },
                  { rotate: bagRotation },
                ],
              },
            ]}>
              <Animated.View style={[styles.bagGlow, {
                opacity: glowPulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.3, 0.8],
                }),
              }]} />
              {status === 'opened' ? (
                <View style={styles.openedBag}>
                  <Text style={styles.openedIcon}>✨</Text>
                </View>
              ) : (
                <View style={styles.bagIcon}>
                  <Text style={styles.bagEmoji}>💰</Text>
                </View>
              )}
            </Animated.View>

            <View style={styles.totalCoinsRow}>
              <Coins size={16} color="#FFD700" />
              <Text style={styles.totalCoinsText}>
                {cashback.totalCoins.toLocaleString()} Coins
              </Text>
            </View>

            {status === 'waiting' && (
              <>
                <Animated.View style={[styles.timerWrap, { transform: [{ scale: timerPulse }] }]}>
                  <Clock size={14} color={timeLeft <= 5 ? '#FF3B30' : '#FFD700'} />
                  <Text style={[styles.timerText, timeLeft <= 5 && styles.timerTextUrgent]}>
                    {timeLeft}s
                  </Text>
                </Animated.View>

                <TouchableOpacity
                  style={[styles.joinBtn, hasJoined && styles.joinBtnJoined]}
                  onPress={handleJoin}
                  disabled={hasJoined}
                  activeOpacity={0.7}
                >
                  <LinearGradient
                    colors={hasJoined ? ['#2A2A45', '#2A2A45'] : ['#FF2D55', '#FF6B8A']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.joinBtnGrad}
                  >
                    <Text style={styles.joinBtnText}>
                      {hasJoined ? '✓ Joined' : 'Open Cashback'}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </>
            )}

            {status === 'opening' && (
              <View style={styles.openingWrap}>
                <Text style={styles.openingText}>Opening...</Text>
                <Sparkles size={20} color="#FFD700" />
              </View>
            )}

            {status === 'opened' && (
              <Animated.View style={[styles.resultWrap, { transform: [{ scale: resultScale }] }]}>
                {myCoins > 0 ? (
                  <View style={styles.myRewardBox}>
                    <Text style={styles.youGotLabel}>You received</Text>
                    <View style={styles.myRewardRow}>
                      <Text style={styles.myRewardIcon}>💰</Text>
                      <Text style={styles.myRewardAmount}>+{myCoins.toLocaleString()}</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.missedBox}>
                    <Text style={styles.missedText}>Join next time!</Text>
                  </View>
                )}
              </Animated.View>
            )}

            <View style={styles.participantsSection}>
              <View style={styles.participantsHeader}>
                <Users size={12} color={Colors.textSecondary} />
                <Text style={styles.participantsTitle}>
                  Participants ({participants.length})
                </Text>
              </View>
              <FlatList
                data={participants}
                renderItem={renderParticipant}
                keyExtractor={item => item.userId}
                style={styles.participantsList}
                showsVerticalScrollIndicator={false}
              />
            </View>
          </LinearGradient>
        </View>
      </View>
    </Modal>
  );
}

export default React.memo(CashbackBagComponent);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: width * 0.88,
    maxHeight: '85%',
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    top: -12,
    right: -4,
    zIndex: 10,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallingCoin: {
    position: 'absolute',
    top: -30,
    zIndex: 50,
  },
  coinEmoji: {
    fontSize: 22,
  },
  card: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.25)',
    overflow: 'hidden',
  },
  senderInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  senderAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  senderMeta: {
    flex: 1,
    gap: 3,
  },
  senderName: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
  },
  senderBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  typeBadge: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  typeBadgeGlobal: {
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderWidth: 0.5,
    borderColor: 'rgba(255,215,0,0.3)',
  },
  typeText: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: '600' as const,
  },
  roomTag: {
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginBottom: 14,
  },
  roomTagText: {
    color: Colors.textSecondary,
    fontSize: 11,
  },
  bagCenter: {
    alignSelf: 'center',
    width: 90,
    height: 90,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  bagGlow: {
    ...StyleSheet.absoluteFill,
    borderRadius: 45,
    backgroundColor: '#FFD700',
  },
  bagIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,215,0,0.12)',
    borderWidth: 2,
    borderColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bagEmoji: {
    fontSize: 40,
  },
  openedBag: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(52,199,89,0.15)',
    borderWidth: 2,
    borderColor: '#34C759',
    alignItems: 'center',
    justifyContent: 'center',
  },
  openedIcon: {
    fontSize: 36,
  },
  totalCoinsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 10,
  },
  totalCoinsText: {
    color: '#FFD700',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  timerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 14,
  },
  timerText: {
    color: '#FFD700',
    fontSize: 24,
    fontWeight: '900' as const,
  },
  timerTextUrgent: {
    color: '#FF3B30',
  },
  joinBtn: {
    borderRadius: 22,
    overflow: 'hidden',
    marginBottom: 14,
  },
  joinBtnJoined: {
    opacity: 0.7,
  },
  joinBtnGrad: {
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 22,
  },
  joinBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700' as const,
  },
  openingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 14,
  },
  openingText: {
    color: '#FFD700',
    fontSize: 18,
    fontWeight: '700' as const,
  },
  resultWrap: {
    marginBottom: 14,
  },
  myRewardBox: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,215,0,0.1)',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.25)',
  },
  youGotLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginBottom: 4,
  },
  myRewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  myRewardIcon: {
    fontSize: 24,
  },
  myRewardAmount: {
    color: '#FFD700',
    fontSize: 28,
    fontWeight: '900' as const,
  },
  missedBox: {
    alignItems: 'center',
    padding: 14,
  },
  missedText: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  participantsSection: {
    maxHeight: 160,
  },
  participantsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  participantsTitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  participantsList: {
    maxHeight: 130,
  },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 10,
    marginBottom: 2,
  },
  participantTop: {
    backgroundColor: 'rgba(255,215,0,0.08)',
  },
  participantLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  participantRank: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '700' as const,
    width: 22,
  },
  participantRankGold: {
    color: '#FFD700',
  },
  participantAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  participantName: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600' as const,
    flex: 1,
  },
  coinsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  coinsIcon: {
    fontSize: 12,
  },
  coinsAmount: {
    color: '#34C759',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  coinsAmountTop: {
    color: '#FFD700',
    fontSize: 15,
    fontWeight: '800' as const,
  },
});
