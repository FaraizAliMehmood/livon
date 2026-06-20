import React, { useState, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  StatusBar, FlatList, Alert, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useStripe } from '@stripe/stripe-react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import type { RootStackParamList } from '../types/navigation';
import {
  ArrowLeft, Coins, Diamond, ArrowUpRight, ArrowDownLeft,
  CreditCard, History, Wallet as WalletIcon, Send,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { topUpPackages } from '../mocks/data';
import { getCurrentUser, createTopUpIntent, confirmTopUp, fetchPaymentHistory } from '../lib/api';
import { useAuth } from '../providers/AuthProvider';
import { TopUpPackage, WalletTransaction } from '../types';
import FeatureGate from '../components/FeatureGate';

type WalletNavigation = NativeStackNavigationProp<RootStackParamList, 'Wallet'>;

export default function WalletScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<WalletNavigation>();
  const [activeTab, setActiveTab] = useState<'topup' | 'history'>('topup');
  const [selectedPackage, setSelectedPackage] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);
  const { user: authUser, token } = useAuth();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const { data: profileUser, refetch: refetchUser } = useQuery({
    queryKey: ['current-user', token],
    queryFn: getCurrentUser,
    enabled: !!token,
  });

  const user = profileUser ?? authUser;

  const {
    data: historyData,
    isLoading: isHistoryLoading,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ['payment-history', token],
    queryFn: () => fetchPaymentHistory(1, 50),
    enabled: !!token && activeTab === 'history',
  });

  const historyTransactions = useMemo<WalletTransaction[]>(
    () =>
      (historyData?.payments ?? []).map(p => ({
        id: p.id,
        type: 'topup' as const,
        amount: p.coins,
        description: `Coin Top Up • $${p.amount.toFixed(2)} ${p.currency.toUpperCase()}`,
        timestamp: new Date(p.createdAt).toLocaleString(),
        status:
          p.status === 'succeeded'
            ? ('completed' as const)
            : p.status === 'failed'
              ? ('failed' as const)
              : ('pending' as const),
      })),
    [historyData],
  );

  const handlePurchase = useCallback(async () => {
    if (!selectedPackage || isPaying) return;
    setIsPaying(true);
    try {
      const { clientSecret, paymentIntentId } = await createTopUpIntent(selectedPackage);

      const init = await initPaymentSheet({
        paymentIntentClientSecret: clientSecret,
        merchantDisplayName: 'Livon',
      });
      if (init.error) {
        throw new Error(init.error.message);
      }

      const result = await presentPaymentSheet();
      if (result.error) {
        if (result.error.code !== 'Canceled') {
          throw new Error(result.error.message);
        }
        return;
      }

      const confirmation = await confirmTopUp(paymentIntentId);
      await Promise.all([refetchUser(), refetchHistory()]);
      Alert.alert(
        'Purchase Successful',
        `${confirmation.coinsAdded.toLocaleString()} coins have been added to your wallet.`,
      );
      setSelectedPackage(null);
    } catch (error) {
      Alert.alert(
        'Payment Failed',
        error instanceof Error ? error.message : 'Something went wrong. Please try again.',
      );
    } finally {
      setIsPaying(false);
    }
  }, [selectedPackage, isPaying, initPaymentSheet, presentPaymentSheet, refetchUser, refetchHistory]);

  const renderPackage = useCallback(({ item }: { item: TopUpPackage }) => (
    <TouchableOpacity
      style={[styles.packageCard, selectedPackage === item.id && styles.packageCardSelected]}
      onPress={() => setSelectedPackage(item.id)}
      activeOpacity={0.8}
    >
      {item.isPopular && (
        <View style={styles.popularTag}>
          <Text style={styles.popularText}>BEST</Text>
        </View>
      )}
      <View style={styles.packageCoinRow}>
        <Text style={styles.packageCoinIcon}>💰</Text>
        <Text style={styles.packageCoins}>{item.coins.toLocaleString()}</Text>
      </View>
      <View style={[styles.packagePriceTag, selectedPackage === item.id && styles.packagePriceTagSelected]}>
        <Text style={[styles.packagePrice, selectedPackage === item.id && styles.packagePriceSelected]}>
          ${item.price}
        </Text>
      </View>
    </TouchableOpacity>
  ), [selectedPackage]);

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case 'topup': return <ArrowDownLeft size={16} color="#34C759" />;
      case 'gift_sent': return <ArrowUpRight size={16} color="#FF3B30" />;
      case 'gift_received': return <ArrowDownLeft size={16} color="#FFD700" />;
      case 'vip_purchase': return <Diamond size={16} color="#7B61FF" />;
      case 'withdrawal': return <ArrowUpRight size={16} color="#FF9500" />;
      default: return <Coins size={16} color={Colors.textSecondary} />;
    }
  };

  const renderTransaction = useCallback(({ item }: { item: WalletTransaction }) => (
    <View style={styles.txRow}>
      <View style={styles.txIconWrap}>
        {getTransactionIcon(item.type)}
      </View>
      <View style={styles.txInfo}>
        <Text style={styles.txDesc} numberOfLines={1}>{item.description}</Text>
        <Text style={styles.txTime}>{item.timestamp}</Text>
      </View>
      <View style={styles.txAmountWrap}>
        <Text style={[styles.txAmount, item.amount > 0 ? styles.txPositive : styles.txNegative]}>
          {item.amount > 0 ? '+' : ''}{item.amount.toLocaleString()}
        </Text>
        {item.status === 'pending' && (
          <View style={styles.pendingBadge}>
            <Text style={styles.pendingText}>Pending</Text>
          </View>
        )}
      </View>
    </View>
  ), []);

  return (
    <FeatureGate featureId="withdrawals" featureName="Wallet">
    <View style={styles.container}>
  
      <StatusBar barStyle="light-content" />

      <LinearGradient
        colors={['#1A0A30', '#0D0D2B', '#0B0B1A']}
        style={[styles.header, { paddingTop: insets.top }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <ArrowLeft size={22} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Wallet</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.balanceSection}>
          <View style={styles.balanceCard}>
            <View style={styles.balanceItem}>
              <View style={styles.balanceIconWrap}>
                <Text style={styles.balanceEmoji}>💰</Text>
              </View>
              <View>
                <Text style={styles.balanceLabel}>Coins</Text>
                <Text style={styles.balanceValue}>{(user?.coins ?? 0).toLocaleString()}</Text>
              </View>
            </View>
            <View style={styles.balanceDivider} />
            <View style={styles.balanceItem}>
              <View style={styles.balanceIconWrap}>
                <Text style={styles.balanceEmoji}>💎</Text>
              </View>
              <View>
                <Text style={styles.balanceLabel}>Diamonds</Text>
                <Text style={styles.balanceValue}>{(user?.diamonds ?? 0).toLocaleString()}</Text>
              </View>
            </View>
          </View>

          <View style={styles.quickActions}>
            <TouchableOpacity style={styles.quickAction}>
              <LinearGradient colors={['#FF2D55', '#FF6B8A']} style={styles.quickActionGrad}>
                <CreditCard size={18} color="#FFF" />
              </LinearGradient>
              <Text style={styles.quickActionText}>Top Up</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickAction} onPress={() => navigation.navigate('DiamondWithdraw')} testID="wallet-withdraw-quick-action">
              <LinearGradient colors={['#FFD700', '#FF9500']} style={styles.quickActionGrad}>
                <ArrowUpRight size={18} color="#FFF" />
              </LinearGradient>
              <Text style={styles.quickActionText}>Withdraw</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickAction} onPress={() => navigation.navigate('DiamondExchange')}>
              <LinearGradient colors={['#00B4D8', '#00D4FF']} style={styles.quickActionGrad}>
                <Diamond size={18} color="#FFF" />
              </LinearGradient>
              <Text style={styles.quickActionText}>Exchange</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickAction} onPress={() => navigation.navigate('AgentMLM')}>
              <LinearGradient colors={['#7B61FF', '#A594FF']} style={styles.quickActionGrad}>
                <WalletIcon size={18} color="#FFF" />
              </LinearGradient>
              <Text style={styles.quickActionText}>Agent</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.quickAction} onPress={() => navigation.navigate('CoinTransfer')} testID="wallet-sell-coins">
              <LinearGradient colors={['#34C759', '#00B86B']} style={styles.quickActionGrad}>
                <Send size={18} color="#FFF" />
              </LinearGradient>
              <Text style={styles.quickActionText}>Sell Coins</Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'topup' && styles.tabActive]}
          onPress={() => setActiveTab('topup')}
        >
          <CreditCard size={16} color={activeTab === 'topup' ? '#FF2D55' : Colors.textMuted} />
          <Text style={[styles.tabText, activeTab === 'topup' && styles.tabTextActive]}>Top Up</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'history' && styles.tabActive]}
          onPress={() => setActiveTab('history')}
          testID="wallet-tab-history"
        >
          <History size={16} color={activeTab === 'history' ? '#FF2D55' : Colors.textMuted} />
          <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>History</Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'topup' ? (
        <View style={styles.topUpSection}>
          <FlatList
            key="topup-grid"
            data={topUpPackages}
            renderItem={renderPackage}
            keyExtractor={item => item.id}
            numColumns={2}
            contentContainerStyle={styles.packageGrid}
            columnWrapperStyle={styles.packageRow}
            showsVerticalScrollIndicator={false}
            ListFooterComponent={
              <TouchableOpacity
                style={[styles.buyBtn, !selectedPackage && styles.buyBtnDisabled]}
                disabled={!selectedPackage || isPaying}
                activeOpacity={0.85}
                onPress={() => { void handlePurchase(); }}
                testID="wallet-purchase-now"
              >
                <LinearGradient
                  colors={selectedPackage ? ['#FF2D55', '#FF6B8A'] : ['#333', '#444']}
                  style={styles.buyGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  {isPaying ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Text style={styles.buyText}>Purchase Now</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            }
          />
        </View>
      ) : isHistoryLoading ? (
        <View style={styles.historyEmpty}>
          <ActivityIndicator color="#FF2D55" />
        </View>
      ) : (
        <FlatList
          data={historyTransactions}
          renderItem={renderTransaction}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.txList}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.historyEmpty}>
              <History size={32} color={Colors.textMuted} />
              <Text style={styles.historyEmptyText}>No payment history yet</Text>
            </View>
          }
        />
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
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  balanceSection: {
    paddingHorizontal: 16,
  },
  balanceCard: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
  },
  balanceItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  balanceIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceEmoji: {
    fontSize: 20,
  },
  balanceLabel: {
    color: Colors.textSecondary,
    fontSize: 11,
  },
  balanceValue: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800' as const,
  },
  balanceDivider: {
    width: 0.5,
    backgroundColor: Colors.darkBorder,
    marginHorizontal: 12,
  },
  quickActions: {
    flexDirection: 'row',
    gap: 12,
  },
  quickAction: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  quickActionGrad: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600' as const,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    paddingVertical: 14,
  },
  tab: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: Colors.darkCard,
  },
  tabActive: {
    backgroundColor: '#FF2D5518',
    borderWidth: 1,
    borderColor: '#FF2D5540',
  },
  tabText: {
    color: Colors.textMuted,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  tabTextActive: {
    color: '#FF2D55',
  },
  topUpSection: {
    flex: 1,
  },
  packageGrid: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
  packageRow: {
    gap: 12,
    marginBottom: 12,
  },
  packageCard: {
    flex: 1,
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.darkBorder,
    position: 'relative',
    overflow: 'hidden',
  },
  packageCardSelected: {
    borderColor: '#FF2D55',
    backgroundColor: '#FF2D5510',
  },
  popularTag: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#FF2D55',
    borderBottomLeftRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  popularText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800' as const,
  },
  packageCoinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  packageCoinIcon: {
    fontSize: 22,
  },
  packageCoins: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800' as const,
  },
  packagePriceTag: {
    backgroundColor: Colors.darkSurface,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 6,
    marginTop: 4,
  },
  packagePriceTagSelected: {
    backgroundColor: '#FF2D55',
  },
  packagePrice: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  packagePriceSelected: {
    color: '#FFF',
  },
  buyBtn: {
    borderRadius: 22,
    overflow: 'hidden',
    marginTop: 8,
    marginBottom: 100
  },
  buyBtnDisabled: {
    opacity: 0.5,
  },
  buyGradient: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  buyText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800' as const,
  },
  txList: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.darkBorder,
    gap: 12,
  },
  txIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txInfo: {
    flex: 1,
    gap: 2,
  },
  txDesc: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '500' as const,
  },
  txTime: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  txAmountWrap: {
    alignItems: 'flex-end',
    gap: 2,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '700' as const,
  },
  txPositive: {
    color: '#34C759',
  },
  txNegative: {
    color: '#FF3B30',
  },
  pendingBadge: {
    backgroundColor: '#FF950020',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  pendingText: {
    color: '#FF9500',
    fontSize: 9,
    fontWeight: '600' as const,
  },
  historyEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 10,
  },
  historyEmptyText: {
    color: Colors.textMuted,
    fontSize: 13,
  },

});
