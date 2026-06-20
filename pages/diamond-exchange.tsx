import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  StatusBar, Dimensions, TextInput, Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ArrowLeft, Diamond, ArrowDownUp, CheckCircle,
  TrendingUp, Clock, Zap, Shield, ChevronRight, Info,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { currentUser } from '../mocks/data';
import FeatureGate from '../components/FeatureGate';
import type { RootStackParamList } from '../types/navigation';

const { width } = Dimensions.get('window');

type DiamondExchangeNavigation = NativeStackNavigationProp<RootStackParamList, 'DiamondExchange'>;

const EXCHANGE_RATE = 10;
const MIN_COINS = 100;
const MAX_COINS = 1000000;

interface ExchangeTier {
  id: string;
  minCoins: number;
  maxCoins: number;
  rate: number;
  bonus: number;
  label: string;
  color: string;
  icon: string;
}

const exchangeTiers: ExchangeTier[] = [
  { id: '1', minCoins: 100, maxCoins: 4999, rate: 10, bonus: 0, label: 'Standard', color: '#8E8E93', icon: '🪙' },
  { id: '2', minCoins: 5000, maxCoins: 19999, rate: 10, bonus: 2, label: 'Silver', color: '#C0C0C0', icon: '🥈' },
  { id: '3', minCoins: 20000, maxCoins: 49999, rate: 10, bonus: 5, label: 'Gold', color: '#FFD700', icon: '🥇' },
  { id: '4', minCoins: 50000, maxCoins: 99999, rate: 10, bonus: 8, label: 'Platinum', color: '#00D4FF', icon: '💠' },
  { id: '5', minCoins: 100000, maxCoins: 1000000, rate: 10, bonus: 12, label: 'Diamond', color: '#B388FF', icon: '💎' },
];

const quickAmounts = [500, 1000, 5000, 10000, 50000, 100000];

interface RecentExchange {
  id: string;
  coins: number;
  diamonds: number;
  bonus: number;
  timestamp: string;
  tier: string;
}

const recentExchanges: RecentExchange[] = [
  { id: '1', coins: 50000, diamonds: 5400, bonus: 400, timestamp: '2 hours ago', tier: 'Gold' },
  { id: '2', coins: 10000, diamonds: 1020, bonus: 20, timestamp: '1 day ago', tier: 'Silver' },
  { id: '3', coins: 1000, diamonds: 100, bonus: 0, timestamp: '3 days ago', tier: 'Standard' },
];

export default function DiamondExchangeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DiamondExchangeNavigation>();
  const [coinAmount, setCoinAmount] = useState<string>('');
  const [showSuccess, setShowSuccess] = useState<boolean>(false);
  const [lastExchange, setLastExchange] = useState<{ coins: number; diamonds: number; bonus: number } | null>(null);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const successAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const diamondRotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(shimmerAnim, { toValue: 0, duration: 2000, useNativeDriver: true }),
      ])
    ).start();
  }, [shimmerAnim]);

  const numericAmount = parseInt(coinAmount) || 0;

  const getCurrentTier = useCallback((amount: number): ExchangeTier => {
    for (let i = exchangeTiers.length - 1; i >= 0; i--) {
      if (amount >= exchangeTiers[i].minCoins) return exchangeTiers[i];
    }
    return exchangeTiers[0];
  }, []);

  const currentTier = getCurrentTier(numericAmount);

  const calculateDiamonds = useCallback((amount: number): { base: number; bonus: number; total: number } => {
    const tier = getCurrentTier(amount);
    const base = Math.floor(amount / tier.rate);
    const bonus = Math.floor(base * (tier.bonus / 100));
    return { base, bonus, total: base + bonus };
  }, [getCurrentTier]);

  const diamondResult = calculateDiamonds(numericAmount);
  const isValidAmount = numericAmount >= MIN_COINS && numericAmount <= currentUser.coins;

  const handleQuickAmount = useCallback((amount: number) => {
    setCoinAmount(amount.toString());
    Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.05, duration: 100, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
  }, [pulseAnim]);

  const handleExchange = useCallback(() => {
    if (!isValidAmount) return;

    setLastExchange({
      coins: numericAmount,
      diamonds: diamondResult.total,
      bonus: diamondResult.bonus,
    });
    setShowSuccess(true);

    Animated.sequence([
      Animated.timing(diamondRotate, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(successAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
    ]).start();

    setTimeout(() => {
      setShowSuccess(false);
      setCoinAmount('');
      successAnim.setValue(0);
      diamondRotate.setValue(0);
    }, 3000);
  }, [isValidAmount, numericAmount, diamondResult, successAnim, diamondRotate]);

  const shimmerOpacity = shimmerAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.4, 1, 0.4],
  });

  const successScale = successAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 1],
  });

  const rotate = diamondRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <FeatureGate featureId="diamond_exchange" featureName="Diamond Exchange">
    <View style={styles.container}>
<StatusBar barStyle="light-content" />

      <LinearGradient
        colors={['#0A1628', '#0D1F3C', '#0A1628']}
        style={[styles.header, { paddingTop: insets.top }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <ArrowLeft size={22} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Diamond Exchange</Text>
          <TouchableOpacity style={styles.infoBtn}>
            <Info size={20} color={Colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={styles.balanceRow}>
          <View style={styles.balanceChip}>
            <Text style={styles.balanceEmoji}>💰</Text>
            <View>
              <Text style={styles.balanceChipLabel}>Coins</Text>
              <Text style={styles.balanceChipValue}>{currentUser.coins.toLocaleString()}</Text>
            </View>
          </View>
          <Animated.View style={{ opacity: shimmerOpacity }}>
            <ArrowDownUp size={20} color="#00D4FF" />
          </Animated.View>
          <View style={styles.balanceChip}>
            <Text style={styles.balanceEmoji}>💎</Text>
            <View>
              <Text style={styles.balanceChipLabel}>Diamonds</Text>
              <Text style={styles.balanceChipValue}>{currentUser.diamonds.toLocaleString()}</Text>
            </View>
          </View>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
      >
        <View style={styles.exchangeCard}>
          <View style={styles.exchangeCardHeader}>
            <View style={styles.rateTag}>
              <TrendingUp size={12} color="#00D4FF" />
              <Text style={styles.rateText}>1 💎 = {EXCHANGE_RATE} 💰</Text>
            </View>
            {currentTier.bonus > 0 && (
              <View style={[styles.bonusTag, { backgroundColor: currentTier.color + '20' }]}>
                <Zap size={10} color={currentTier.color} />
                <Text style={[styles.bonusTagText, { color: currentTier.color }]}>
                  +{currentTier.bonus}% Bonus
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.inputLabel}>Enter Coins Amount</Text>
          <View style={styles.inputContainer}>
            <Text style={styles.inputIcon}>💰</Text>
            <TextInput
              style={styles.input}
              value={coinAmount}
              onChangeText={(text) => setCoinAmount(text.replace(/[^0-9]/g, ''))}
              placeholder="Min 100 coins"
              placeholderTextColor={Colors.textMuted}
              keyboardType="number-pad"
              maxLength={7}
            />
            <TouchableOpacity
              style={styles.maxBtn}
              onPress={() => setCoinAmount(currentUser.coins.toString())}
            >
              <Text style={styles.maxBtnText}>MAX</Text>
            </TouchableOpacity>
          </View>

          {numericAmount > currentUser.coins && (
            <Text style={styles.errorText}>Insufficient coins balance</Text>
          )}

          <View style={styles.quickGrid}>
            {quickAmounts.map((amount) => (
              <TouchableOpacity
                key={amount}
                style={[
                  styles.quickChip,
                  numericAmount === amount && styles.quickChipActive,
                ]}
                onPress={() => handleQuickAmount(amount)}
              >
                <Text style={[
                  styles.quickChipText,
                  numericAmount === amount && styles.quickChipTextActive,
                ]}>
                  {amount >= 1000 ? `${amount / 1000}K` : amount}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.resultDivider} />

          <Animated.View style={[styles.resultSection, { transform: [{ scale: pulseAnim }] }]}>
            <Text style={styles.resultLabel}>You will receive</Text>
            <View style={styles.resultRow}>
              <Animated.View style={{ transform: [{ rotate }] }}>
                <Text style={styles.resultDiamondIcon}>💎</Text>
              </Animated.View>
              <Text style={styles.resultAmount}>
                {diamondResult.total.toLocaleString()}
              </Text>
            </View>
            {diamondResult.bonus > 0 && (
              <View style={styles.bonusBreakdown}>
                <Text style={styles.bonusBreakdownText}>
                  {diamondResult.base.toLocaleString()} base + {diamondResult.bonus.toLocaleString()} bonus
                </Text>
              </View>
            )}
          </Animated.View>

          <TouchableOpacity
            style={[styles.exchangeBtn, !isValidAmount && styles.exchangeBtnDisabled]}
            disabled={!isValidAmount}
            onPress={handleExchange}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={isValidAmount ? ['#00B4D8', '#00D4FF', '#48CAE4'] : ['#2A2A45', '#333']}
              style={styles.exchangeBtnGrad}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Diamond size={18} color="#FFF" />
              <Text style={styles.exchangeBtnText}>Exchange Now</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <View style={styles.tierSection}>
          <Text style={styles.sectionTitle}>Exchange Tiers</Text>
          <Text style={styles.sectionSub}>Exchange more to earn bonus diamonds</Text>

          {exchangeTiers.map((tier) => {
            const isActive = numericAmount >= tier.minCoins && numericAmount <= tier.maxCoins;
            return (
              <View
                key={tier.id}
                style={[
                  styles.tierCard,
                  isActive && { borderColor: tier.color + '60', borderWidth: 1.5 },
                ]}
              >
                <View style={styles.tierLeft}>
                  <Text style={styles.tierIcon}>{tier.icon}</Text>
                  <View>
                    <Text style={[styles.tierLabel, { color: tier.color }]}>{tier.label}</Text>
                    <Text style={styles.tierRange}>
                      {tier.minCoins >= 1000 ? `${(tier.minCoins / 1000).toFixed(0)}K` : tier.minCoins} - {tier.maxCoins >= 1000 ? `${(tier.maxCoins / 1000).toFixed(0)}K` : tier.maxCoins} coins
                    </Text>
                  </View>
                </View>
                <View style={styles.tierRight}>
                  {tier.bonus > 0 ? (
                    <View style={[styles.tierBonusBadge, { backgroundColor: tier.color + '20' }]}>
                      <Text style={[styles.tierBonusText, { color: tier.color }]}>+{tier.bonus}%</Text>
                    </View>
                  ) : (
                    <Text style={styles.tierNoBonus}>—</Text>
                  )}
                  {isActive && (
                    <View style={[styles.activeDot, { backgroundColor: tier.color }]} />
                  )}
                </View>
              </View>
            );
          })}
        </View>

        <View style={styles.historySection}>
          <View style={styles.historySectionHeader}>
            <Text style={styles.sectionTitle}>Recent Exchanges</Text>
            <TouchableOpacity style={styles.seeAllBtn}>
              <Text style={styles.seeAllText}>See All</Text>
              <ChevronRight size={14} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>

          {recentExchanges.map((exchange) => (
            <View key={exchange.id} style={styles.historyRow}>
              <View style={styles.historyIconWrap}>
                <ArrowDownUp size={14} color="#00D4FF" />
              </View>
              <View style={styles.historyInfo}>
                <Text style={styles.historyCoins}>
                  {exchange.coins.toLocaleString()} coins → {exchange.diamonds.toLocaleString()} 💎
                </Text>
                <Text style={styles.historyMeta}>
                  {exchange.timestamp} • {exchange.tier}
                  {exchange.bonus > 0 ? ` • +${exchange.bonus} bonus` : ''}
                </Text>
              </View>
              <CheckCircle size={16} color={Colors.success} />
            </View>
          ))}
        </View>

        <View style={styles.infoSection}>
          <View style={styles.infoCard}>
            <Shield size={18} color="#00D4FF" />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoCardTitle}>Secure Exchange</Text>
              <Text style={styles.infoCardDesc}>
                All exchanges are instant and secure. Diamonds can be used for VIP privileges, exclusive gifts, and more.
              </Text>
            </View>
          </View>
          <View style={styles.infoCard}>
            <Clock size={18} color="#FFD700" />
            <View style={{ flex: 1 }}>
              <Text style={styles.infoCardTitle}>Instant Conversion</Text>
              <Text style={styles.infoCardDesc}>
                Diamonds are credited to your account immediately after exchange. No waiting required.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {showSuccess && lastExchange && (
        <Animated.View style={[styles.successOverlay, { opacity: successAnim, transform: [{ scale: successScale }] }]}>
          <LinearGradient
            colors={['rgba(0,180,216,0.95)', 'rgba(0,212,255,0.95)']}
            style={styles.successCard}
          >
            <CheckCircle size={48} color="#FFF" />
            <Text style={styles.successTitle}>Exchange Successful!</Text>
            <Text style={styles.successAmount}>
              💰 {lastExchange.coins.toLocaleString()} → 💎 {lastExchange.diamonds.toLocaleString()}
            </Text>
            {lastExchange.bonus > 0 && (
              <View style={styles.successBonusBadge}>
                <Zap size={12} color="#FFD700" />
                <Text style={styles.successBonusText}>+{lastExchange.bonus} Bonus Diamonds</Text>
              </View>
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
    backgroundColor: '#0A1224',
  },
  header: {
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  infoBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    gap: 12,
  },
  balanceChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    padding: 12,
  },
  balanceEmoji: {
    fontSize: 22,
  },
  balanceChipLabel: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '500' as const,
  },
  balanceChipValue: {
    color: Colors.text,
    fontSize: 17,
    fontWeight: '800' as const,
  },
  content: {
    flex: 1,
  },
  exchangeCard: {
    margin: 16,
    backgroundColor: '#111D33',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(0,212,255,0.1)',
  },
  exchangeCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  rateTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(0,212,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  rateText: {
    color: '#00D4FF',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  bonusTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  bonusTagText: {
    fontSize: 11,
    fontWeight: '700' as const,
  },
  inputLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '500' as const,
    marginBottom: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 14,
    height: 52,
    gap: 10,
  },
  inputIcon: {
    fontSize: 20,
  },
  input: {
    flex: 1,
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700' as const,
  },
  maxBtn: {
    backgroundColor: 'rgba(0,212,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  maxBtnText: {
    color: '#00D4FF',
    fontSize: 11,
    fontWeight: '800' as const,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 12,
    marginTop: 6,
    fontWeight: '500' as const,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  quickChip: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  quickChipActive: {
    backgroundColor: 'rgba(0,212,255,0.12)',
    borderColor: '#00D4FF50',
  },
  quickChipText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  quickChipTextActive: {
    color: '#00D4FF',
  },
  resultDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginVertical: 18,
  },
  resultSection: {
    alignItems: 'center',
    marginBottom: 18,
  },
  resultLabel: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '500' as const,
    marginBottom: 8,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  resultDiamondIcon: {
    fontSize: 32,
  },
  resultAmount: {
    color: '#00D4FF',
    fontSize: 36,
    fontWeight: '900' as const,
  },
  bonusBreakdown: {
    backgroundColor: 'rgba(0,212,255,0.1)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    marginTop: 8,
  },
  bonusBreakdownText: {
    color: '#48CAE4',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  exchangeBtn: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  exchangeBtnDisabled: {
    opacity: 0.4,
  },
  exchangeBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  exchangeBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800' as const,
  },
  tierSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 17,
    fontWeight: '700' as const,
  },
  sectionSub: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 2,
    marginBottom: 14,
  },
  tierCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#111D33',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  tierLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tierIcon: {
    fontSize: 22,
  },
  tierLabel: {
    fontSize: 14,
    fontWeight: '700' as const,
  },
  tierRange: {
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  tierRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tierBonusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tierBonusText: {
    fontSize: 12,
    fontWeight: '800' as const,
  },
  tierNoBonus: {
    color: Colors.textMuted,
    fontSize: 14,
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  historySection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  historySectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '500' as const,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111D33',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    gap: 12,
  },
  historyIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(0,212,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyInfo: {
    flex: 1,
    gap: 2,
  },
  historyCoins: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  historyMeta: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  infoSection: {
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 20,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#111D33',
    borderRadius: 14,
    padding: 16,
  },
  infoCardTitle: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700' as const,
    marginBottom: 3,
  },
  infoCardDesc: {
    color: Colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  successOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  successCard: {
    width: width * 0.8,
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    gap: 12,
  },
  successTitle: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: '800' as const,
  },
  successAmount: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 16,
    fontWeight: '600' as const,
  },
  successBonusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,215,0,0.2)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 4,
  },
  successBonusText: {
    color: '#FFD700',
    fontSize: 13,
    fontWeight: '700' as const,
  },
});
