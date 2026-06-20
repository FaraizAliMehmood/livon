import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  StatusBar, Dimensions, ScrollView, Share, Image, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ArrowLeft, Users, TrendingUp, Copy, ChevronDown, ChevronRight,
  Award, Layers, UserPlus, Share2,
  Zap, Crown, Star, Diamond, History,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { mockAgentStats, mockAgentDownlines } from '../mocks/data';
import FeatureGate from '../components/FeatureGate';
import type { AgentDownline } from '../types';
import type { RootStackParamList } from '../types/navigation';

const { width } = Dimensions.get('window');

const COMMISSION_RATES = [
  { level: 1, rate: 15, label: 'Direct' },
  { level: 2, rate: 10, label: 'Level 2' },
  { level: 3, rate: 7, label: 'Level 3' },
  { level: 4, rate: 5, label: 'Level 4' },
  { level: 5, rate: 4, label: 'Level 5' },
  { level: 6, rate: 3, label: 'Level 6' },
  { level: 7, rate: 2.5, label: 'Level 7' },
  { level: 8, rate: 2, label: 'Level 8' },
  { level: 9, rate: 1.5, label: 'Level 9' },
  { level: 10, rate: 1, label: 'Level 10' },
];

const AGENCY_COMMISSION_TIERS = [
  { minMembers: 1, maxMembers: 10, percent: 5, label: 'Starter', color: '#8E8E93' },
  { minMembers: 11, maxMembers: 30, percent: 8, label: 'Growing', color: '#C0C0C0' },
  { minMembers: 31, maxMembers: 60, percent: 12, label: 'Established', color: '#FFD700' },
  { minMembers: 61, maxMembers: 100, percent: 15, label: 'Premium', color: '#00D4FF' },
  { minMembers: 101, maxMembers: 999999, percent: 20, label: 'Elite', color: '#B388FF' },
];

const TIER_COLORS: Record<string, string[]> = {
  bronze: ['#CD7F32', '#A0522D'],
  silver: ['#C0C0C0', '#A8A8A8'],
  gold: ['#FFD700', '#FFA500'],
  diamond: ['#00D4FF', '#7B61FF'],
};

const TIER_LABELS: Record<string, string> = {
  bronze: 'Bronze Agent',
  silver: 'Silver Agent',
  gold: 'Gold Agent',
  diamond: 'Diamond Agent',
};

type AgentMLMNavigation = NativeStackNavigationProp<RootStackParamList, 'AgentMLM'>;

export default function AgentMLMScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<AgentMLMNavigation>();
  const [activeTab, setActiveTab] = useState<'overview' | 'downlines' | 'commission'>('overview');
  const [expandedLevel, setExpandedLevel] = useState<number | null>(null);
  const [selectedDownlineLevel, setSelectedDownlineLevel] = useState<number>(0);

  const tierColors = TIER_COLORS[mockAgentStats.agentTier] ?? TIER_COLORS.bronze;

  const handleShare = useCallback(async () => {
    try {
      await Share.share({
        message: `Join me on the app! Use my referral code: ${mockAgentStats.referralCode} to get bonus coins!`,
      });
    } catch (e) {
      console.log('Share error:', e);
    }
  }, []);

  const handleCopyCode = useCallback(() => {
    Alert.alert('Referral Code', mockAgentStats.referralCode);
  }, []);

  const handleAgencyHistory = useCallback(() => {
    Alert.alert('Agency History', 'Agency history screen is not available yet.');
  }, []);

  const filteredDownlines = selectedDownlineLevel === 0
    ? mockAgentDownlines
    : mockAgentDownlines.filter(d => d.level === selectedDownlineLevel);

  const renderDownline = useCallback(({ item }: { item: AgentDownline }) => (
    <View style={styles.downlineCard}>
      <Image source={{ uri: item.user.avatar }} style={styles.downlineAvatar} />
      <View style={styles.downlineInfo}>
        <View style={styles.downlineNameRow}>
          <Text style={styles.downlineName}>{item.user.name}</Text>
          {item.isActive && <View style={styles.activeDot} />}
        </View>
        <Text style={styles.downlineMeta}>Lv.{item.level} Downline  •  Joined {item.joinDate}</Text>
        <View style={styles.downlineStatsRow}>
          <View style={styles.downlineStat}>
            <Text style={styles.downlineStatLabel}>Purchases</Text>
            <Text style={styles.downlineStatValue}>{item.totalPurchases.toLocaleString()}</Text>
          </View>
          <View style={styles.downlineStat}>
            <Text style={styles.downlineStatLabel}>Your Commission</Text>
            <Text style={[styles.downlineStatValue, { color: '#34C759' }]}>{item.commission.toLocaleString()}</Text>
          </View>
          <View style={styles.downlineStat}>
            <Text style={styles.downlineStatLabel}>Sub-team</Text>
            <Text style={styles.downlineStatValue}>{item.downlineCount}</Text>
          </View>
        </View>
      </View>
    </View>
  ), []);

  const renderOverview = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      <View style={styles.tierCard}>
        <LinearGradient
          colors={[tierColors[0] + '30', tierColors[1] + '10']}
          style={styles.tierGradient}
        >
          <View style={styles.tierIconWrap}>
            <LinearGradient colors={tierColors as [string, string]} style={styles.tierIconBg}>
              <Crown size={28} color="#FFF" />
            </LinearGradient>
          </View>
          <View style={styles.tierTextWrap}>
            <Text style={[styles.tierName, { color: tierColors[0] }]}>
              {TIER_LABELS[mockAgentStats.agentTier]}
            </Text>
            <Text style={styles.tierSubtext}>Manage your team & earn commissions</Text>
          </View>
        </LinearGradient>
      </View>

      <View style={styles.earningsGrid}>
        <View style={styles.earningCard}>
          <LinearGradient colors={['#00B4D8', '#00D4FF']} style={styles.earningGrad}>
            <Diamond size={18} color="#FFF" />
            <Text style={styles.earningLabel}>{'💎'} Total Diamonds</Text>
            <Text style={styles.earningValue}>{mockAgentStats.totalEarnings.toLocaleString()}</Text>
          </LinearGradient>
        </View>
        <View style={styles.earningCard}>
          <LinearGradient colors={['#7B61FF', '#A594FF']} style={styles.earningGrad}>
            <TrendingUp size={18} color="#FFF" />
            <Text style={styles.earningLabel}>{'💎'} This Month</Text>
            <Text style={styles.earningValue}>{mockAgentStats.monthlyEarnings.toLocaleString()}</Text>
          </LinearGradient>
        </View>
        <View style={styles.earningCard}>
          <LinearGradient colors={['#FF9500', '#FFBF00']} style={styles.earningGrad}>
            <Zap size={18} color="#FFF" />
            <Text style={styles.earningLabel}>{'💎'} This Week</Text>
            <Text style={styles.earningValue}>{mockAgentStats.weeklyEarnings.toLocaleString()}</Text>
          </LinearGradient>
        </View>
        <View style={styles.earningCard}>
          <LinearGradient colors={['#34C759', '#30D5C8']} style={styles.earningGrad}>
            <Users size={18} color="#FFF" />
            <Text style={styles.earningLabel}>Active Team</Text>
            <Text style={styles.earningValue}>{mockAgentStats.activeDownlines}/{mockAgentStats.totalDownlines}</Text>
          </LinearGradient>
        </View>
      </View>

      <View style={mlmStyles.commissionTierSection}>
        <Text style={styles.sectionTitle}>{'💎'} Commission Tiers (by Members)</Text>
        <Text style={mlmStyles.commissionSubtext}>More members = higher commission. All paid in {'💎'} diamonds.</Text>
        {AGENCY_COMMISSION_TIERS.map((tier, idx) => {
          const isActive = mockAgentStats.activeDownlines >= tier.minMembers && mockAgentStats.activeDownlines <= tier.maxMembers;
          return (
            <View key={idx} style={[mlmStyles.commTierCard, isActive && { borderColor: tier.color + '60', borderWidth: 1.5 }]}>
              <View style={mlmStyles.commTierLeft}>
                <View style={[mlmStyles.commTierDot, { backgroundColor: tier.color }]} />
                <View>
                  <Text style={[mlmStyles.commTierLabel, { color: tier.color }]}>{tier.label}</Text>
                  <Text style={mlmStyles.commTierRange}>
                    {tier.minMembers}{'–'}{tier.maxMembers === 999999 ? '∞' : tier.maxMembers} members
                  </Text>
                </View>
              </View>
              <View style={mlmStyles.commTierRight}>
                <View style={[mlmStyles.commTierBadge, { backgroundColor: tier.color + '20' }]}>
                  <Diamond size={10} color={tier.color} />
                  <Text style={[mlmStyles.commTierPercent, { color: tier.color }]}>{tier.percent}%</Text>
                </View>
                {isActive && <View style={[mlmStyles.commTierActiveDot, { backgroundColor: tier.color }]} />}
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.referralSection}>
        <Text style={styles.sectionTitle}>Your Referral Code</Text>
        <View style={styles.referralCard}>
          <View style={styles.codeBox}>
            <Text style={styles.codeText}>{mockAgentStats.referralCode}</Text>
          </View>
          <View style={styles.referralActions}>
            <TouchableOpacity style={styles.referralBtn} onPress={handleCopyCode}>
              <Copy size={16} color="#FFF" />
              <Text style={styles.referralBtnText}>Copy</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.referralBtn, styles.referralBtnShare]} onPress={handleShare}>
              <Share2 size={16} color="#FFF" />
              <Text style={styles.referralBtnText}>Share</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <View style={styles.levelBreakdownSection}>
        <Text style={styles.sectionTitle}>10-Level Earnings Breakdown</Text>
        {mockAgentStats.levelBreakdown.map((item) => {
          const rate = COMMISSION_RATES.find(r => r.level === item.level);
          const maxEarning = Math.max(...mockAgentStats.levelBreakdown.map(l => l.earnings));
          const barWidth = maxEarning > 0 ? (item.earnings / maxEarning) * 100 : 0;

          return (
            <TouchableOpacity
              key={item.level}
              style={styles.levelRow}
              onPress={() => setExpandedLevel(expandedLevel === item.level ? null : item.level)}
              activeOpacity={0.7}
            >
              <View style={styles.levelHeader}>
                <View style={styles.levelBadge}>
                  <Text style={styles.levelBadgeText}>L{item.level}</Text>
                </View>
                <View style={styles.levelInfoWrap}>
                  <View style={styles.levelNameRow}>
                    <Text style={styles.levelName}>{rate?.label ?? `Level ${item.level}`}</Text>
                    <Text style={styles.levelRate}>{rate?.rate ?? 0}%</Text>
                  </View>
                  <View style={styles.barBg}>
                    <LinearGradient
                      colors={item.level <= 3 ? ['#FF2D55', '#FF6B8A'] : item.level <= 6 ? ['#FF9500', '#FFBF00'] : ['#7B61FF', '#A594FF']}
                      style={[styles.barFill, { width: `${barWidth}%` }]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                    />
                  </View>
                </View>
                <View style={styles.levelEarningsWrap}>
                  <Text style={styles.levelEarnings}>{item.earnings.toLocaleString()}</Text>
                  <Text style={styles.levelCount}>{item.count} users</Text>
                </View>
                {expandedLevel === item.level ?
                  <ChevronDown size={14} color={Colors.textMuted} /> :
                  <ChevronRight size={14} color={Colors.textMuted} />
                }
              </View>
              {expandedLevel === item.level && (
                <View style={styles.levelExpanded}>
                  <Text style={styles.expandedText}>
                    You earn {rate?.rate ?? 0}% on every purchase made by your Level {item.level} downlines.
                    Currently {item.count} members generating {item.earnings.toLocaleString()} coins.
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.activationSection}>
        <Text style={styles.sectionTitle}>Activate Features</Text>
        {[
          { label: 'Animated Entry Effect', cost: 2000, icon: '✨' },
          { label: 'Premium Avatar Frame', cost: 3000, icon: '🖼️' },
          { label: 'VIP Entry Animation', cost: 5000, icon: '🎆' },
          { label: 'Special Badge', cost: 1500, icon: '🏅' },
        ].map((feat, idx) => (
          <View key={idx} style={styles.activationRow}>
            <Text style={styles.activationEmoji}>{feat.icon}</Text>
            <View style={styles.activationInfo}>
              <Text style={styles.activationLabel}>{feat.label}</Text>
              <Text style={styles.activationCost}>{feat.cost.toLocaleString()} coins</Text>
            </View>
            <TouchableOpacity style={styles.activateBtn}>
              <Text style={styles.activateBtnText}>Activate</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </ScrollView>
  );

  const renderDownlines = () => (
    <View style={styles.downlinesContainer}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.levelFilter} contentContainerStyle={styles.levelFilterContent}>
        <TouchableOpacity
          style={[styles.levelFilterBtn, selectedDownlineLevel === 0 && styles.levelFilterBtnActive]}
          onPress={() => setSelectedDownlineLevel(0)}
        >
          <Text style={[styles.levelFilterText, selectedDownlineLevel === 0 && styles.levelFilterTextActive]}>All</Text>
        </TouchableOpacity>
        {Array.from({ length: 10 }, (_, i) => (
          <TouchableOpacity
            key={i + 1}
            style={[styles.levelFilterBtn, selectedDownlineLevel === i + 1 && styles.levelFilterBtnActive]}
            onPress={() => setSelectedDownlineLevel(i + 1)}
          >
            <Text style={[styles.levelFilterText, selectedDownlineLevel === i + 1 && styles.levelFilterTextActive]}>L{i + 1}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <FlatList
        data={filteredDownlines}
        renderItem={renderDownline}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.downlineList}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );

  const renderCommission = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
      <View style={styles.commissionHeader}>
        <Text style={styles.commissionTitle}>Commission Structure</Text>
        <Text style={styles.commissionSubtitle}>Earn from 10 levels of referrals on every coin purchase</Text>
      </View>
      {COMMISSION_RATES.map((rate, idx) => (
        <View key={rate.level} style={styles.commissionRow}>
          <View style={[styles.commissionLevelIcon, {
            backgroundColor: idx < 3 ? '#FF2D5520' : idx < 6 ? '#FF950020' : '#7B61FF20',
          }]}>
            {idx === 0 ? <Star size={18} color="#FF2D55" /> :
             idx < 3 ? <Award size={18} color="#FF2D55" /> :
             idx < 6 ? <Layers size={18} color="#FF9500" /> :
             <Users size={18} color="#7B61FF" />}
          </View>
          <View style={styles.commissionInfo}>
            <Text style={styles.commissionLabel}>{rate.label}</Text>
            <Text style={styles.commissionDesc}>
              {rate.level === 1 ? 'People you directly invite' : `${rate.level} levels away from you`}
            </Text>
          </View>
          <View style={styles.commissionRateWrap}>
            <Text style={[styles.commissionRate, {
              color: idx < 3 ? '#FF2D55' : idx < 6 ? '#FF9500' : '#7B61FF',
            }]}>{rate.rate}%</Text>
          </View>
        </View>
      ))}

      <View style={styles.exampleCard}>
        <LinearGradient colors={['#1A0A30', '#0D0D2B']} style={styles.exampleGradient}>
          <Text style={styles.exampleTitle}>💡 Example Calculation</Text>
          <Text style={styles.exampleText}>
            If a Level 1 referral purchases 10,000 coins:{'\n'}
            Your commission: 10,000 × 15% = <Text style={{ color: '#34C759', fontWeight: '800' as const }}>1,500 coins</Text>{'\n\n'}
            If a Level 5 referral purchases 10,000 coins:{'\n'}
            Your commission: 10,000 × 4% = <Text style={{ color: '#34C759', fontWeight: '800' as const }}>400 coins</Text>
          </Text>
        </LinearGradient>
      </View>

      <TouchableOpacity style={styles.inviteBtn} onPress={handleShare}>
        <LinearGradient colors={['#FF2D55', '#FF6B8A']} style={styles.inviteGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          <UserPlus size={20} color="#FFF" />
          <Text style={styles.inviteBtnText}>Invite & Earn Now</Text>
        </LinearGradient>
      </TouchableOpacity>
    </ScrollView>
  );

  return (
    <FeatureGate featureId="agent_system" featureName="Agent MLM">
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
          <Text style={styles.headerTitle}>Top Up Agent</Text>
          <TouchableOpacity
            style={styles.historyBtn}
            onPress={handleAgencyHistory}
            testID="agency-history-btn"
          >
            <History size={20} color="#FFD700" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <View style={styles.tabRow}>
        {(['overview', 'downlines', 'commission'] as const).map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'overview' ? 'Overview' : tab === 'downlines' ? 'My Team' : 'Commission'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === 'overview' && renderOverview()}
      {activeTab === 'downlines' && renderDownlines()}
      {activeTab === 'commission' && renderCommission()}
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
  historyBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFD70015',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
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
    alignItems: 'center',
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
    fontSize: 13,
    fontWeight: '600' as const,
  },
  tabTextActive: {
    color: '#FF2D55',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  tierCard: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 8,
    marginBottom: 16,
  },
  tierGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    gap: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.2)',
  },
  tierIconWrap: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  tierIconBg: {
    width: 56,
    height: 56,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tierTextWrap: {
    flex: 1,
    gap: 2,
  },
  tierName: {
    fontSize: 18,
    fontWeight: '800' as const,
  },
  tierSubtext: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  earningsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 20,
  },
  earningCard: {
    width: (width - 42) / 2,
    borderRadius: 14,
    overflow: 'hidden',
  },
  earningGrad: {
    padding: 16,
    gap: 6,
  },
  earningLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 11,
    fontWeight: '500' as const,
  },
  earningValue: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '800' as const,
  },
  referralSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
    marginBottom: 12,
  },
  referralCard: {
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  codeBox: {
    backgroundColor: Colors.darkSurface,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.darkBorder,
    borderStyle: 'dashed',
  },
  codeText: {
    color: Colors.accent,
    fontSize: 22,
    fontWeight: '800' as const,
    letterSpacing: 2,
  },
  referralActions: {
    flexDirection: 'row',
    gap: 10,
  },
  referralBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FF2D55',
    borderRadius: 12,
    paddingVertical: 12,
  },
  referralBtnShare: {
    backgroundColor: '#7B61FF',
  },
  referralBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  levelBreakdownSection: {
    marginBottom: 20,
  },
  levelRow: {
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    padding: 12,
    marginBottom: 6,
  },
  levelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  levelBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: Colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelBadgeText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '700' as const,
  },
  levelInfoWrap: {
    flex: 1,
    gap: 4,
  },
  levelNameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  levelName: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  levelRate: {
    color: Colors.accent,
    fontSize: 12,
    fontWeight: '700' as const,
  },
  barBg: {
    height: 4,
    backgroundColor: Colors.darkSurface,
    borderRadius: 2,
    overflow: 'hidden',
  },
  barFill: {
    height: 4,
    borderRadius: 2,
  },
  levelEarningsWrap: {
    alignItems: 'flex-end',
    minWidth: 60,
  },
  levelEarnings: {
    color: '#34C759',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  levelCount: {
    color: Colors.textMuted,
    fontSize: 10,
  },
  levelExpanded: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 0.5,
    borderTopColor: Colors.darkBorder,
  },
  expandedText: {
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  activationSection: {
    marginBottom: 20,
  },
  activationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    gap: 12,
  },
  activationEmoji: {
    fontSize: 26,
  },
  activationInfo: {
    flex: 1,
    gap: 2,
  },
  activationLabel: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  activationCost: {
    color: Colors.accent,
    fontSize: 12,
    fontWeight: '500' as const,
  },
  activateBtn: {
    backgroundColor: '#FF2D5520',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  activateBtnText: {
    color: '#FF2D55',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  downlinesContainer: {
    flex: 1,
  },
  levelFilter: {
    maxHeight: 44,
    marginBottom: 6,
  },
  levelFilterContent: {
    paddingHorizontal: 16,
    gap: 6,
  },
  levelFilterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: Colors.darkCard,
  },
  levelFilterBtnActive: {
    backgroundColor: '#FF2D55',
  },
  levelFilterText: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  levelFilterTextActive: {
    color: '#FFF',
  },
  downlineList: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
  downlineCard: {
    flexDirection: 'row',
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    gap: 12,
  },
  downlineAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  downlineInfo: {
    flex: 1,
    gap: 4,
  },
  downlineNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  downlineName: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700' as const,
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#34C759',
  },
  downlineMeta: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  downlineStatsRow: {
    flexDirection: 'row',
    marginTop: 6,
    gap: 16,
  },
  downlineStat: {
    gap: 1,
  },
  downlineStatLabel: {
    color: Colors.textMuted,
    fontSize: 9,
  },
  downlineStatValue: {
    color: Colors.text,
    fontSize: 13,
    fontWeight: '700' as const,
  },
  commissionHeader: {
    marginTop: 8,
    marginBottom: 18,
    gap: 4,
  },
  commissionTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800' as const,
  },
  commissionSubtitle: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  commissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    gap: 12,
  },
  commissionLevelIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commissionInfo: {
    flex: 1,
    gap: 2,
  },
  commissionLabel: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  commissionDesc: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  commissionRateWrap: {
    backgroundColor: Colors.darkSurface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  commissionRate: {
    fontSize: 16,
    fontWeight: '800' as const,
  },
  exampleCard: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 12,
    marginBottom: 20,
  },
  exampleGradient: {
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.darkBorder,
  },
  exampleTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700' as const,
    marginBottom: 10,
  },
  exampleText: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
  },
  inviteBtn: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  inviteGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  inviteBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800' as const,
  },
});

const mlmStyles = StyleSheet.create({
  commissionTierSection: {
    marginBottom: 20,
  },
  commissionSubtext: {
    color: Colors.textMuted,
    fontSize: 12,
    marginBottom: 12,
  },
  commTierCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    padding: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  commTierLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  commTierDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  commTierLabel: {
    fontSize: 13,
    fontWeight: '700' as const,
  },
  commTierRange: {
    fontSize: 10,
    color: Colors.textMuted,
    marginTop: 1,
  },
  commTierRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  commTierBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  commTierPercent: {
    fontSize: 13,
    fontWeight: '800' as const,
  },
  commTierActiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
