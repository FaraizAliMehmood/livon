import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  TrendingUp,
  Calendar,
  Award,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { mockGiftStats } from '../mocks/data';
import type { RootStackParamList } from '../types/navigation';

type GiftStatsNavigation = NativeStackNavigationProp<RootStackParamList, 'GiftStats'>;

const BAR_MAX_HEIGHT = 100;

export default function GiftStatsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<GiftStatsNavigation>();
  const [activeTab, setActiveTab] = useState<'weekly' | 'monthly'>('weekly');

  const sentAmount = activeTab === 'weekly' ? mockGiftStats.weekSent : mockGiftStats.monthSent;
  const receivedAmount = activeTab === 'weekly' ? mockGiftStats.weekReceived : mockGiftStats.monthReceived;
  const maxBar = Math.max(...mockGiftStats.weeklyHistory.map(d => Math.max(d.sent, d.received)));

  return (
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
          <Text style={styles.headerTitle}>Gift Statistics</Text>
          <View style={{ width: 40 }} />
        </View>
      </LinearGradient>

      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'weekly' && styles.tabActive]}
          onPress={() => setActiveTab('weekly')}
        >
          <Calendar size={14} color={activeTab === 'weekly' ? '#FF2D55' : Colors.textMuted} />
          <Text style={[styles.tabText, activeTab === 'weekly' && styles.tabTextActive]}>Weekly</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'monthly' && styles.tabActive]}
          onPress={() => setActiveTab('monthly')}
        >
          <TrendingUp size={14} color={activeTab === 'monthly' ? '#FF2D55' : Colors.textMuted} />
          <Text style={[styles.tabText, activeTab === 'monthly' && styles.tabTextActive]}>Monthly</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryCard}>
            <LinearGradient colors={['#FF2D55', '#FF6B8A']} style={styles.summaryGrad}>
              <View style={styles.summaryIconWrap}>
                <ArrowUpRight size={20} color="#FFF" />
              </View>
              <Text style={styles.summaryLabel}>Gifts Sent</Text>
              <Text style={styles.summaryValue}>{sentAmount.toLocaleString()}</Text>
              <Text style={styles.summaryUnit}>coins worth</Text>
            </LinearGradient>
          </View>
          <View style={styles.summaryCard}>
            <LinearGradient colors={['#34C759', '#30D5C8']} style={styles.summaryGrad}>
              <View style={styles.summaryIconWrap}>
                <ArrowDownLeft size={20} color="#FFF" />
              </View>
              <Text style={styles.summaryLabel}>Gifts Received</Text>
              <Text style={styles.summaryValue}>{receivedAmount.toLocaleString()}</Text>
              <Text style={styles.summaryUnit}>coins worth</Text>
            </LinearGradient>
          </View>
        </View>

        <View style={styles.chartSection}>
          <Text style={styles.sectionTitle}>Weekly Activity</Text>
          <View style={styles.chartContainer}>
            <View style={styles.chartLegend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#FF2D55' }]} />
                <Text style={styles.legendText}>Sent</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#34C759' }]} />
                <Text style={styles.legendText}>Received</Text>
              </View>
            </View>
            <View style={styles.barsContainer}>
              {mockGiftStats.weeklyHistory.map((day, idx) => {
                const sentHeight = maxBar > 0 ? (day.sent / maxBar) * BAR_MAX_HEIGHT : 4;
                const recvHeight = maxBar > 0 ? (day.received / maxBar) * BAR_MAX_HEIGHT : 4;
                return (
                  <View key={idx} style={styles.barGroup}>
                    <View style={styles.barPair}>
                      <View style={styles.barWrap}>
                        <LinearGradient
                          colors={['#FF2D55', '#FF6B8A']}
                          style={[styles.bar, { height: Math.max(4, sentHeight) }]}
                        />
                      </View>
                      <View style={styles.barWrap}>
                        <LinearGradient
                          colors={['#34C759', '#30D5C8']}
                          style={[styles.bar, { height: Math.max(4, recvHeight) }]}
                        />
                      </View>
                    </View>
                    <Text style={styles.barLabel}>{day.day}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.topGiftsSection}>
          <Text style={styles.sectionTitle}>Top Gifts Sent</Text>
          {mockGiftStats.topGiftsSent.map((item, idx) => (
            <View key={`sent_${idx}`} style={styles.topGiftRow}>
              <View style={styles.topGiftRank}>
                <Text style={styles.topGiftRankText}>#{idx + 1}</Text>
              </View>
              <Text style={styles.topGiftIcon}>{item.gift.icon}</Text>
              <View style={styles.topGiftInfo}>
                <Text style={styles.topGiftName}>{item.gift.name}</Text>
                <Text style={styles.topGiftPrice}>{item.gift.price} coins each</Text>
              </View>
              <View style={styles.topGiftCountWrap}>
                <Text style={styles.topGiftCount}>×{item.count}</Text>
                <Text style={styles.topGiftTotal}>{(item.gift.price * item.count).toLocaleString()}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.topGiftsSection}>
          <Text style={styles.sectionTitle}>Top Gifts Received</Text>
          {mockGiftStats.topGiftsReceived.map((item, idx) => (
            <View key={`recv_${idx}`} style={styles.topGiftRow}>
              <View style={[styles.topGiftRank, { backgroundColor: '#34C75920' }]}>
                <Text style={[styles.topGiftRankText, { color: '#34C759' }]}>#{idx + 1}</Text>
              </View>
              <Text style={styles.topGiftIcon}>{item.gift.icon}</Text>
              <View style={styles.topGiftInfo}>
                <Text style={styles.topGiftName}>{item.gift.name}</Text>
                <Text style={styles.topGiftPrice}>{item.gift.price} coins each</Text>
              </View>
              <View style={styles.topGiftCountWrap}>
                <Text style={[styles.topGiftCount, { color: '#34C759' }]}>×{item.count}</Text>
                <Text style={[styles.topGiftTotal, { color: '#34C759' }]}>
                  {(item.gift.price * item.count).toLocaleString()}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.netSection}>
          <LinearGradient colors={['#1A0A30', '#0D0D2B']} style={styles.netCard}>
            <Award size={24} color="#FFD700" />
            <Text style={styles.netTitle}>Net {activeTab === 'weekly' ? 'Weekly' : 'Monthly'} Balance</Text>
            <Text style={[styles.netValue, { color: receivedAmount > sentAmount ? '#34C759' : '#FF3B30' }]}>
              {receivedAmount > sentAmount ? '+' : ''}{(receivedAmount - sentAmount).toLocaleString()} coins
            </Text>
            <Text style={styles.netSubtext}>
              {receivedAmount > sentAmount
                ? 'Great! You received more than you sent'
                : 'You sent more than you received this period'}
            </Text>
          </LinearGradient>
        </View>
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
    paddingBottom: 12,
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
    fontWeight: '700',
    color: Colors.text,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    paddingVertical: 10,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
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
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#FF2D55',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
  },
  summaryGrad: {
    padding: 18,
    gap: 4,
    alignItems: 'center',
  },
  summaryIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  summaryLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    fontWeight: '500',
  },
  summaryValue: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '800',
  },
  summaryUnit: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
  },
  chartSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 12,
  },
  chartContainer: {
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    padding: 16,
  },
  chartLegend: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 14,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  barsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    height: 120,
    alignItems: 'flex-end',
  },
  barGroup: {
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  barPair: {
    flexDirection: 'row',
    gap: 3,
    alignItems: 'flex-end',
    height: BAR_MAX_HEIGHT,
  },
  barWrap: {
    width: 12,
    height: BAR_MAX_HEIGHT,
    justifyContent: 'flex-end',
  },
  bar: {
    borderRadius: 4,
    width: 12,
  },
  barLabel: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '500',
  },
  topGiftsSection: {
    marginBottom: 20,
  },
  topGiftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    padding: 12,
    marginBottom: 6,
    gap: 10,
  },
  topGiftRank: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#FF2D5520',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topGiftRankText: {
    color: '#FF2D55',
    fontSize: 11,
    fontWeight: '800',
  },
  topGiftIcon: {
    fontSize: 28,
  },
  topGiftInfo: {
    flex: 1,
    gap: 2,
  },
  topGiftName: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  topGiftPrice: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  topGiftCountWrap: {
    alignItems: 'flex-end',
    gap: 1,
  },
  topGiftCount: {
    color: '#FF2D55',
    fontSize: 15,
    fontWeight: '800',
  },
  topGiftTotal: {
    color: '#FF6B8A',
    fontSize: 11,
    fontWeight: '600',
  },
  netSection: {
    marginBottom: 20,
  },
  netCard: {
    borderRadius: 16,
    padding: 22,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  netTitle: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600',
  },
  netValue: {
    fontSize: 28,
    fontWeight: '900',
  },
  netSubtext: {
    color: Colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
});
