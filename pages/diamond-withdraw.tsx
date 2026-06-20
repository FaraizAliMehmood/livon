import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  StatusBar, TextInput, Animated, Alert, Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ArrowLeft, DollarSign, CheckCircle, Clock,
  Shield, ChevronRight, Info, Banknote, ArrowDownRight,
  Wallet, TrendingDown, AlertTriangle,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { currentUser } from '../mocks/data';
import { useAdminSettings } from '../providers/AdminSettingsProvider';
import FeatureGate from '../components/FeatureGate';
import type { RootStackParamList } from '../types/navigation';

const { width } = Dimensions.get('window');

type DiamondWithdrawNavigation = NativeStackNavigationProp<RootStackParamList, 'DiamondWithdraw'>;

type WithdrawMethod = 'paypal' | 'bank' | 'usdt';

interface WithdrawHistory {
  id: string;
  diamonds: number;
  usdAmount: number;
  method: WithdrawMethod;
  status: 'pending' | 'approved' | 'completed' | 'rejected';
  timestamp: string;
}

const mockWithdrawHistory: WithdrawHistory[] = [
  { id: '1', diamonds: 2000, usdAmount: 17.10, method: 'paypal', status: 'completed', timestamp: '2 days ago' },
  { id: '2', diamonds: 5000, usdAmount: 42.75, method: 'bank', status: 'pending', timestamp: '5 days ago' },
  { id: '3', diamonds: 1000, usdAmount: 8.55, method: 'usdt', status: 'completed', timestamp: '1 week ago' },
];

const quickDiamondAmounts = [500, 1000, 2500, 5000, 10000, 25000];

export default function DiamondWithdrawScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DiamondWithdrawNavigation>();
  const { settings } = useAdminSettings();
  const dws = settings.diamondWithdrawSettings;

  const rate = parseFloat(dws.diamondToUsdRate) || 0.01;
  const minDiamonds = parseInt(dws.minDiamonds, 10) || 500;
  const maxDaily = parseInt(dws.maxDailyDiamonds, 10) || 50000;
  const commissionPct = parseFloat(dws.commissionRate) || 5;
  const taxPct = parseFloat(dws.taxRate) || 10;
  const processingHours = parseInt(dws.processingTime, 10) || 24;

  const [diamondAmount, setDiamondAmount] = useState<string>('');
  const [selectedMethod, setSelectedMethod] = useState<WithdrawMethod>('paypal');
  const [accountInfo, setAccountInfo] = useState<string>('');
  const [showSuccess, setShowSuccess] = useState<boolean>(false);

  const pulseAnim = useRef(new Animated.Value(1)).current;
  const successAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 2500, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0, duration: 2500, useNativeDriver: true }),
      ])
    ).start();
  }, [glowAnim]);

  const numericDiamonds = parseInt(diamondAmount, 10) || 0;
  const grossUsd = numericDiamonds * rate;
  const commission = grossUsd * (commissionPct / 100);
  const tax = grossUsd * (taxPct / 100);
  const netUsd = grossUsd - commission - tax;

  const isValid = numericDiamonds >= minDiamonds
    && numericDiamonds <= currentUser.diamonds
    && numericDiamonds <= maxDaily
    && accountInfo.trim().length > 3
    && dws.enabled;

  const methodEnabled = useCallback((method: WithdrawMethod): boolean => {
    if (method === 'paypal') return dws.paypalEnabled;
    if (method === 'bank') return dws.bankEnabled;
    if (method === 'usdt') return dws.usdtEnabled;
    return false;
  }, [dws.paypalEnabled, dws.bankEnabled, dws.usdtEnabled]);

  const withdrawMethods: { id: WithdrawMethod; label: string; icon: string; desc: string }[] = [
    { id: 'paypal', label: 'PayPal', icon: '🅿️', desc: 'Email address' },
    { id: 'bank', label: 'Bank Transfer', icon: '🏦', desc: 'Account / IBAN' },
    { id: 'usdt', label: 'USDT (TRC20)', icon: '₮', desc: 'Wallet address' },
  ];

  const enabledMethods = withdrawMethods.filter(m => methodEnabled(m.id));

  useEffect(() => {
    if (enabledMethods.length > 0 && !methodEnabled(selectedMethod)) {
      setSelectedMethod(enabledMethods[0].id);
    }
  }, [dws.paypalEnabled, dws.bankEnabled, dws.usdtEnabled, enabledMethods, selectedMethod, methodEnabled]);

  const handleQuickAmount = useCallback((amount: number) => {
    setDiamondAmount(amount.toString());
    Animated.sequence([
      Animated.timing(pulseAnim, { toValue: 1.05, duration: 80, useNativeDriver: true }),
      Animated.timing(pulseAnim, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();
  }, [pulseAnim]);

  const handleWithdraw = useCallback(() => {
    if (!isValid) return;

    Alert.alert(
      'Confirm Withdrawal',
      `Convert 💎 ${numericDiamonds.toLocaleString()} diamonds to $${netUsd.toFixed(2)} USD?\n\nMethod: ${selectedMethod.toUpperCase()}\nProcessing: ~${processingHours}h`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: () => {
            setShowSuccess(true);
            Animated.timing(successAnim, { toValue: 1, duration: 400, useNativeDriver: true }).start();

            console.log('[DiamondWithdraw] Request submitted:', {
              diamonds: numericDiamonds,
              grossUsd,
              commission,
              tax,
              netUsd,
              method: selectedMethod,
              account: accountInfo,
            });

            setTimeout(() => {
              setShowSuccess(false);
              setDiamondAmount('');
              setAccountInfo('');
              successAnim.setValue(0);
            }, 3500);
          },
        },
      ]
    );
  }, [isValid, numericDiamonds, netUsd, selectedMethod, accountInfo, processingHours, grossUsd, commission, tax, successAnim]);

  const glowOpacity = glowAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.5, 1, 0.5],
  });

  const successScale = successAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.6, 1],
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return '#34C759';
      case 'approved': return '#0A84FF';
      case 'pending': return '#FF9500';
      case 'rejected': return '#FF3B30';
      default: return Colors.textMuted;
    }
  };

  const getMethodPlaceholder = () => {
    switch (selectedMethod) {
      case 'paypal': return 'PayPal email address';
      case 'bank': return 'Bank account / IBAN';
      case 'usdt': return 'USDT TRC20 wallet address';
      default: return 'Account info';
    }
  };

  return (
    <FeatureGate featureId="withdrawals" featureName="Diamond Withdrawal">
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />

        <LinearGradient
          colors={['#0D1117', '#161B22', '#0D1117']}
          style={[styles.header, { paddingTop: insets.top }]}
        >
          <View style={styles.headerRow}>
            <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} testID="diamond-withdraw-back">
              <ArrowLeft size={22} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Diamond Cashout</Text>
            <TouchableOpacity style={styles.infoBtn}>
              <Info size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.balanceCard}>
            <LinearGradient
              colors={['rgba(0,212,255,0.08)', 'rgba(52,199,89,0.06)', 'rgba(0,212,255,0.03)']}
              style={styles.balanceCardInner}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.balanceTop}>
                <View style={styles.balanceIconWrap}>
                  <Animated.View style={{ opacity: glowOpacity }}>
                    <Text style={styles.balanceDiamondEmoji}>💎</Text>
                  </Animated.View>
                </View>
                <View>
                  <Text style={styles.balanceLabel}>Available Diamonds</Text>
                  <Text style={styles.balanceAmount}>{currentUser.diamonds.toLocaleString()}</Text>
                </View>
              </View>
              <View style={styles.balanceDivider} />
              <View style={styles.balanceBottom}>
                <View style={styles.balanceBottomItem}>
                  <DollarSign size={14} color="#34C759" />
                  <Text style={styles.balanceUsdLabel}>Worth</Text>
                  <Text style={styles.balanceUsdValue}>${(currentUser.diamonds * rate).toFixed(2)}</Text>
                </View>
                <View style={styles.balanceBottomItem}>
                  <TrendingDown size={14} color="#FF9500" />
                  <Text style={styles.balanceUsdLabel}>Rate</Text>
                  <Text style={styles.balanceUsdValue}>1💎 = ${rate}</Text>
                </View>
              </View>
            </LinearGradient>
          </View>
        </LinearGradient>

        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
        >
          <View style={styles.convertCard}>
            <View style={styles.convertCardHeader}>
              <View style={styles.convertHeaderLeft}>
                <Banknote size={16} color="#34C759" />
                <Text style={styles.convertHeaderTitle}>Convert Diamonds to Cash</Text>
              </View>
              <View style={styles.minBadge}>
                <Text style={styles.minBadgeText}>Min: {minDiamonds}💎</Text>
              </View>
            </View>

            <Text style={styles.fieldLabel}>Diamond Amount</Text>
            <View style={styles.inputWrap}>
              <Text style={styles.inputPrefix}>💎</Text>
              <TextInput
                style={styles.input}
                value={diamondAmount}
                onChangeText={(text) => setDiamondAmount(text.replace(/[^0-9]/g, ''))}
                placeholder={`Min ${minDiamonds} diamonds`}
                placeholderTextColor={Colors.textMuted}
                keyboardType="number-pad"
                maxLength={6}
                testID="diamond-withdraw-amount"
              />
              <TouchableOpacity
                style={styles.maxBtn}
                onPress={() => setDiamondAmount(Math.min(currentUser.diamonds, maxDaily).toString())}
              >
                <Text style={styles.maxBtnText}>MAX</Text>
              </TouchableOpacity>
            </View>

            {numericDiamonds > currentUser.diamonds && (
              <View style={styles.errorRow}>
                <AlertTriangle size={12} color="#FF6B6B" />
                <Text style={styles.errorText}>Insufficient diamond balance</Text>
              </View>
            )}
            {numericDiamonds > maxDaily && numericDiamonds <= currentUser.diamonds && (
              <View style={styles.errorRow}>
                <AlertTriangle size={12} color="#FF6B6B" />
                <Text style={styles.errorText}>Daily limit: {maxDaily.toLocaleString()} diamonds</Text>
              </View>
            )}

            <View style={styles.quickGrid}>
              {quickDiamondAmounts.filter(a => a <= maxDaily).map((amount) => (
                <TouchableOpacity
                  key={amount}
                  style={[
                    styles.quickChip,
                    numericDiamonds === amount && styles.quickChipActive,
                  ]}
                  onPress={() => handleQuickAmount(amount)}
                >
                  <Text style={[
                    styles.quickChipText,
                    numericDiamonds === amount && styles.quickChipTextActive,
                  ]}>
                    {amount >= 1000 ? `${amount / 1000}K` : amount}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.divider} />

            <Animated.View style={[styles.breakdownSection, { transform: [{ scale: pulseAnim }] }]}>
              <Text style={styles.breakdownTitle}>Payout Breakdown</Text>

              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLabel}>Gross amount</Text>
                <Text style={styles.breakdownValue}>${grossUsd.toFixed(2)}</Text>
              </View>
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLabel}>Commission ({commissionPct}%)</Text>
                <Text style={styles.breakdownValueRed}>-${commission.toFixed(2)}</Text>
              </View>
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownLabel}>Tax ({taxPct}%)</Text>
                <Text style={styles.breakdownValueRed}>-${tax.toFixed(2)}</Text>
              </View>
              <View style={styles.breakdownDivider} />
              <View style={styles.breakdownRow}>
                <Text style={styles.breakdownTotalLabel}>You receive</Text>
                <Text style={styles.breakdownTotalValue}>${netUsd > 0 ? netUsd.toFixed(2) : '0.00'}</Text>
              </View>
            </Animated.View>

            <View style={styles.divider} />

            <Text style={styles.fieldLabel}>Withdrawal Method</Text>
            <View style={styles.methodGrid}>
              {enabledMethods.map((method) => {
                const isSelected = selectedMethod === method.id;
                return (
                  <TouchableOpacity
                    key={method.id}
                    style={[styles.methodCard, isSelected && styles.methodCardActive]}
                    onPress={() => setSelectedMethod(method.id)}
                    testID={`diamond-withdraw-method-${method.id}`}
                  >
                    <Text style={styles.methodIcon}>{method.icon}</Text>
                    <Text style={[styles.methodLabel, isSelected && styles.methodLabelActive]}>
                      {method.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Account / Address</Text>
            <TextInput
              style={styles.accountInput}
              value={accountInfo}
              onChangeText={setAccountInfo}
              placeholder={getMethodPlaceholder()}
              placeholderTextColor={Colors.textMuted}
              autoCapitalize="none"
              testID="diamond-withdraw-account"
            />

            <TouchableOpacity
              style={[styles.withdrawBtn, !isValid && styles.withdrawBtnDisabled]}
              disabled={!isValid}
              onPress={handleWithdraw}
              activeOpacity={0.85}
              testID="diamond-withdraw-submit"
            >
              <LinearGradient
                colors={isValid ? ['#34C759', '#30D158', '#28CD41'] : ['#2A2A3E', '#333']}
                style={styles.withdrawBtnGrad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <DollarSign size={18} color="#FFF" />
                <Text style={styles.withdrawBtnText}>Withdraw ${netUsd > 0 ? netUsd.toFixed(2) : '0.00'}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          <View style={styles.historySection}>
            <View style={styles.historySectionHeader}>
              <Text style={styles.sectionTitle}>Withdrawal History</Text>
              <TouchableOpacity style={styles.seeAllBtn}>
                <Text style={styles.seeAllText}>See All</Text>
                <ChevronRight size={14} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>

            {mockWithdrawHistory.map((item) => (
              <View key={item.id} style={styles.historyCard}>
                <View style={styles.historyLeft}>
                  <View style={[styles.historyIconWrap, { backgroundColor: getStatusColor(item.status) + '15' }]}>
                    {item.status === 'completed' ? (
                      <CheckCircle size={16} color={getStatusColor(item.status)} />
                    ) : item.status === 'pending' ? (
                      <Clock size={16} color={getStatusColor(item.status)} />
                    ) : (
                      <ArrowDownRight size={16} color={getStatusColor(item.status)} />
                    )}
                  </View>
                  <View style={styles.historyInfo}>
                    <Text style={styles.historyAmount}>
                      💎 {item.diamonds.toLocaleString()} → ${item.usdAmount.toFixed(2)}
                    </Text>
                    <Text style={styles.historyMeta}>
                      {item.method.toUpperCase()} · {item.timestamp}
                    </Text>
                  </View>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) + '18' }]}>
                  <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
                    {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.infoSection}>
            <View style={styles.infoCard}>
              <Shield size={18} color="#34C759" />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoCardTitle}>Secure Withdrawal</Text>
                <Text style={styles.infoCardDesc}>
                  All withdrawals are processed securely. Your diamonds are deducted immediately and funds are transferred within {processingHours} hours.
                </Text>
              </View>
            </View>
            <View style={styles.infoCard}>
              <Wallet size={18} color="#00D4FF" />
              <View style={{ flex: 1 }}>
                <Text style={styles.infoCardTitle}>Diamond to Cash Rate</Text>
                <Text style={styles.infoCardDesc}>
                  Current rate: 1 diamond = ${rate} USD. Commission: {commissionPct}% + Tax: {taxPct}%. Daily limit: {maxDaily.toLocaleString()} diamonds.
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>

        {showSuccess && (
          <Animated.View style={[styles.successOverlay, { opacity: successAnim, transform: [{ scale: successScale }] }]}>
            <LinearGradient
              colors={['rgba(52,199,89,0.95)', 'rgba(48,209,88,0.95)']}
              style={styles.successCard}
            >
              <CheckCircle size={48} color="#FFF" />
              <Text style={styles.successTitle}>Withdrawal Submitted!</Text>
              <Text style={styles.successAmount}>
                💎 {numericDiamonds.toLocaleString()} → ${netUsd.toFixed(2)} USD
              </Text>
              <View style={styles.successProcessing}>
                <Clock size={14} color="rgba(255,255,255,0.8)" />
                <Text style={styles.successProcessingText}>
                  Processing in ~{processingHours} hours
                </Text>
              </View>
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
    backgroundColor: '#0D1117',
  },
  header: {
    paddingBottom: 16,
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
  balanceCard: {
    marginHorizontal: 16,
  },
  balanceCardInner: {
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(0,212,255,0.12)',
  },
  balanceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  balanceIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0,212,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceDiamondEmoji: {
    fontSize: 24,
  },
  balanceLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '500' as const,
  },
  balanceAmount: {
    color: '#00D4FF',
    fontSize: 28,
    fontWeight: '900' as const,
    letterSpacing: -0.5,
  },
  balanceDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginVertical: 14,
  },
  balanceBottom: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  balanceBottomItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  balanceUsdLabel: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  balanceUsdValue: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '700' as const,
  },
  content: {
    flex: 1,
  },
  convertCard: {
    margin: 16,
    backgroundColor: '#161B22',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(52,199,89,0.1)',
  },
  convertCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  convertHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  convertHeaderTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700' as const,
  },
  minBadge: {
    backgroundColor: 'rgba(255,150,0,0.12)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  minBadgeText: {
    color: '#FF9500',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  fieldLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600' as const,
    marginBottom: 8,
    marginTop: 4,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 14,
    height: 52,
    gap: 10,
  },
  inputPrefix: {
    fontSize: 20,
  },
  input: {
    flex: 1,
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700' as const,
  },
  maxBtn: {
    backgroundColor: 'rgba(52,199,89,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  maxBtnText: {
    color: '#34C759',
    fontSize: 11,
    fontWeight: '800' as const,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 12,
    fontWeight: '500' as const,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  quickChip: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  quickChipActive: {
    backgroundColor: 'rgba(52,199,89,0.12)',
    borderColor: '#34C75950',
  },
  quickChipText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  quickChipTextActive: {
    color: '#34C759',
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginVertical: 18,
  },
  breakdownSection: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 14,
    padding: 16,
  },
  breakdownTitle: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700' as const,
    marginBottom: 12,
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  breakdownLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  breakdownValue: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  breakdownValueRed: {
    color: '#FF6B6B',
    fontSize: 13,
    fontWeight: '600' as const,
  },
  breakdownDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginVertical: 8,
  },
  breakdownTotalLabel: {
    color: '#34C759',
    fontSize: 15,
    fontWeight: '800' as const,
  },
  breakdownTotalValue: {
    color: '#34C759',
    fontSize: 18,
    fontWeight: '900' as const,
  },
  methodGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  methodCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    backgroundColor: 'rgba(255,255,255,0.03)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 4,
  },
  methodCardActive: {
    borderColor: '#34C75960',
    backgroundColor: 'rgba(52,199,89,0.08)',
  },
  methodIcon: {
    fontSize: 20,
  },
  methodLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600' as const,
  },
  methodLabelActive: {
    color: '#34C759',
  },
  accountInput: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    color: Colors.text,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 14,
    marginBottom: 16,
  },
  withdrawBtn: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  withdrawBtnDisabled: {
    opacity: 0.4,
  },
  withdrawBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  withdrawBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800' as const,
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
  sectionTitle: {
    color: Colors.text,
    fontSize: 17,
    fontWeight: '700' as const,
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
  historyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#161B22',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  historyIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyInfo: {
    flex: 1,
    gap: 2,
  },
  historyAmount: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  historyMeta: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700' as const,
    letterSpacing: 0.3,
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
    backgroundColor: '#161B22',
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
    width: width * 0.82,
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
  successProcessing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 4,
  },
  successProcessingText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '600' as const,
  },
});
