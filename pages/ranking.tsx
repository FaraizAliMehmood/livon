import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  StatusBar, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ArrowLeft, TrendingUp, TrendingDown, Minus, Crown,
  Gift, Swords, Star,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { mockRankings } from '../mocks/data';
import { RankItem } from '../types';
import type { RootStackParamList } from '../types/navigation';

type RankingNavigation = NativeStackNavigationProp<RootStackParamList, 'Ranking'>;

const rankTabs = [
  { id: 'gifts', label: 'Gift Stars', icon: Gift },
  { id: 'pk', label: 'PK Ranking', icon: Swords },
  { id: 'wealth', label: 'Wealth', icon: Star },
];

export default function RankingScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<RankingNavigation>();
  const [activeTab, setActiveTab] = useState<string>('gifts');
  const [timePeriod, setTimePeriod] = useState<string>('weekly');

  const top3 = mockRankings.slice(0, 3);
  const restRankings = mockRankings.slice(3);

  const getChangeIcon = (change: string) => {
    if (change === 'up') return <TrendingUp size={12} color="#34C759" />;
    if (change === 'down') return <TrendingDown size={12} color="#FF3B30" />;
    return <Minus size={12} color={Colors.textMuted} />;
  };

  const renderRankItem = useCallback(({ item }: { item: RankItem }) => (
    <View style={styles.rankRow}>
      <Text style={styles.rankNum}>{item.rank}</Text>
      <Image source={{ uri: item.user.avatar }} style={styles.rankAvatar} />
      <View style={styles.rankInfo}>
        <View style={styles.rankNameRow}>
          <Text style={styles.rankName} numberOfLines={1}>{item.user.name}</Text>
          {item.user.isVip && (
            <View style={styles.vipTag}>
              <Text style={styles.vipTagText}>VIP</Text>
            </View>
          )}
        </View>
        <Text style={styles.rankLevel}>Lv. {item.user.level}</Text>
      </View>
      <View style={styles.rankScoreWrap}>
        <Text style={styles.rankScore}>{(item.score / 1000).toFixed(1)}K</Text>
        {getChangeIcon(item.change)}
      </View>
    </View>
  ), []);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <LinearGradient
        colors={['#2A0A40', '#1A0A30', '#0B0B1A']}
        style={[styles.header, { paddingTop: insets.top }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <ArrowLeft size={22} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Top Ranking</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.tabRow}>
          {rankTabs.map(tab => (
            <TouchableOpacity
              key={tab.id}
              style={[styles.rankTab, activeTab === tab.id && styles.rankTabActive]}
              onPress={() => setActiveTab(tab.id)}
            >
              <tab.icon size={14} color={activeTab === tab.id ? '#FFF' : Colors.textMuted} />
              <Text style={[styles.rankTabText, activeTab === tab.id && styles.rankTabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.timeTabs}>
          {['daily', 'weekly', 'monthly'].map(period => (
            <TouchableOpacity
              key={period}
              style={[styles.timeTab, timePeriod === period && styles.timeTabActive]}
              onPress={() => setTimePeriod(period)}
            >
              <Text style={[styles.timeTabText, timePeriod === period && styles.timeTabTextActive]}>
                {period.charAt(0).toUpperCase() + period.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.top3Section}>
          {top3[1] && (
            <View style={styles.top3Item}>
              <View style={[styles.top3AvatarWrap, { borderColor: '#C0C0C0' }]}>
                <Image source={{ uri: top3[1].user.avatar }} style={styles.top3AvatarSmall} />
                <View style={[styles.medalBadge, { backgroundColor: '#C0C0C0' }]}>
                  <Text style={styles.medalText}>2</Text>
                </View>
              </View>
              <Text style={styles.top3Name} numberOfLines={1}>{top3[1].user.name.split(' ')[0]}</Text>
              <Text style={styles.top3Score}>{(top3[1].score / 1000).toFixed(1)}K</Text>
            </View>
          )}
          {top3[0] && (
            <View style={[styles.top3Item, styles.top3First]}>
              <Crown size={24} color="#FFD700" fill="#FFD700" style={styles.crownIcon} />
              <View style={[styles.top3AvatarWrap, styles.top3AvatarLargeWrap, { borderColor: '#FFD700' }]}>
                <Image source={{ uri: top3[0].user.avatar }} style={styles.top3AvatarLarge} />
                <View style={[styles.medalBadge, styles.medalBadgeFirst, { backgroundColor: '#FFD700' }]}>
                  <Text style={[styles.medalText, { color: '#000' }]}>1</Text>
                </View>
              </View>
              <Text style={[styles.top3Name, styles.top3NameFirst]} numberOfLines={1}>{top3[0].user.name.split(' ')[0]}</Text>
              <Text style={[styles.top3Score, { color: '#FFD700' }]}>{(top3[0].score / 1000).toFixed(1)}K</Text>
            </View>
          )}
          {top3[2] && (
            <View style={styles.top3Item}>
              <View style={[styles.top3AvatarWrap, { borderColor: '#CD7F32' }]}>
                <Image source={{ uri: top3[2].user.avatar }} style={styles.top3AvatarSmall} />
                <View style={[styles.medalBadge, { backgroundColor: '#CD7F32' }]}>
                  <Text style={styles.medalText}>3</Text>
                </View>
              </View>
              <Text style={styles.top3Name} numberOfLines={1}>{top3[2].user.name.split(' ')[0]}</Text>
              <Text style={styles.top3Score}>{(top3[2].score / 1000).toFixed(1)}K</Text>
            </View>
          )}
        </View>
      </LinearGradient>

      <FlatList
        data={restRankings}
        renderItem={renderRankItem}
        keyExtractor={item => `rank_${item.rank}`}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark,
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
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  rankTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  rankTabActive: {
    backgroundColor: '#FF2D55',
  },
  rankTabText: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  rankTabTextActive: {
    color: '#FFF',
  },
  timeTabs: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginBottom: 16,
  },
  timeTab: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  timeTabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#FFD700',
  },
  timeTabText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '500' as const,
  },
  timeTabTextActive: {
    color: '#FFD700',
    fontWeight: '700' as const,
  },
  top3Section: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    gap: 16,
  },
  top3Item: {
    alignItems: 'center',
    flex: 1,
    gap: 4,
  },
  top3First: {
    marginBottom: 12,
  },
  crownIcon: {
    marginBottom: 4,
  },
  top3AvatarWrap: {
    position: 'relative',
    borderWidth: 3,
    borderRadius: 34,
    padding: 2,
  },
  top3AvatarLargeWrap: {
    borderRadius: 40,
    borderWidth: 3,
  },
  top3AvatarSmall: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  top3AvatarLarge: {
    width: 68,
    height: 68,
    borderRadius: 34,
  },
  medalBadge: {
    position: 'absolute',
    bottom: -6,
    alignSelf: 'center',
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#0B0B1A',
  },
  medalBadgeFirst: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  medalText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800' as const,
  },
  top3Name: {
    color: Colors.text,
    fontSize: 12,
    fontWeight: '600' as const,
    marginTop: 4,
  },
  top3NameFirst: {
    fontSize: 14,
    fontWeight: '800' as const,
  },
  top3Score: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '700' as const,
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 30,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.darkBorder,
    gap: 12,
  },
  rankNum: {
    width: 28,
    color: Colors.textMuted,
    fontSize: 15,
    fontWeight: '700' as const,
    textAlign: 'center',
  },
  rankAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  rankInfo: {
    flex: 1,
    gap: 2,
  },
  rankNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rankName: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  vipTag: {
    backgroundColor: '#FFD70030',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  vipTagText: {
    color: '#FFD700',
    fontSize: 8,
    fontWeight: '800' as const,
  },
  rankLevel: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  rankScoreWrap: {
    alignItems: 'flex-end',
    gap: 2,
  },
  rankScore: {
    color: '#FF9500',
    fontSize: 15,
    fontWeight: '700' as const,
  },
});
