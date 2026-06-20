import React, { useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Dimensions,
  ActivityIndicator, RefreshControl,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ChevronRight, Settings, Gift, Trophy, ShoppingBag, UserPlus,
  BarChart3, Backpack, HelpCircle, Building2, Crown, Info, Copy, Zap, Coins,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import LogoutButton from '../components/LogoutButton';
import { mockGiftStats } from '../mocks/data';
import { getCurrentUser, listOwnedFrames, mapOwnedFrameToAvatarFrame } from '../lib/api';
import { useAuth } from '../providers/AuthProvider';
import { useFrame } from '../providers/FrameProvider';
import LevelBadge from '../components/LevelBadge';
import AvatarWithFrame from '../components/AvatarWithFrame';
import EventsBanner from '../components/EventsBanner';
import type { MainTabParamList, RootStackParamList } from '../types/navigation';

type ProfileNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Profile'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const { width } = Dimensions.get('window');

type ProfileNavRoute =
  | 'Ranking'
  | 'VipStore'
  | 'AgentMLM'
  | 'SportsBetting'
  | 'GiftStats'
  | 'JoinAgency'
  | 'LevelList'
  | 'Wallet';

const quickActions: Array<{
  id: string;
  label: string;
  icon: typeof Gift;
  color: string;
  bg: string;
  route?: ProfileNavRoute;
}> = [
  { id: 'reward', label: 'Reward', icon: Gift, color: '#FF2D55', bg: '#FF2D5520' },
  { id: 'ranking', label: 'Ranking', icon: Trophy, color: '#FFD700', bg: '#FFD70020', route: 'Ranking' },
  { id: 'store', label: 'My Store', icon: ShoppingBag, color: '#0A84FF', bg: '#0A84FF20', route: 'VipStore' },
  { id: 'invite', label: 'Invite', icon: UserPlus, color: '#FF2D78', bg: '#FF2D7820', route: 'AgentMLM' },
];

const menuItems: Array<{
  id: string;
  label: string;
  icon: typeof Gift;
  color: string;
  route?: ProfileNavRoute;
}> = [
  { id: 'top-up', label: 'Top Up Coins', icon: Coins, color: '#FFD700', route: 'Wallet' },
  { id: 'sports-bet', label: 'Sports Bet', icon: Zap, color: '#00C853', route: 'SportsBetting' },
  { id: 'live-data', label: 'Live Data', icon: BarChart3, color: '#7B61FF' },
  { id: 'gift-stats', label: 'Gift Stats', icon: Gift, color: '#FF2D55', route: 'GiftStats' },
  { id: 'agent', label: 'Top Up Agent', icon: Building2, color: '#FF9500', route: 'AgentMLM' },
  { id: 'backpack', label: 'Backpack', icon: Backpack, color: '#30D5C8' },
  { id: 'help', label: 'Help', icon: HelpCircle, color: '#FF9500' },
  { id: 'agency', label: 'My Agency', icon: Building2, color: '#0A84FF', route: 'JoinAgency' },
  { id: 'level', label: 'Level', icon: Crown, color: '#FF2D55', route: 'LevelList' },
  { id: 'about', label: 'About Us', icon: Info, color: '#34C759' },
  { id: 'settings', label: 'Settings', icon: Settings, color: '#9494B0' },
];

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<ProfileNavigation>();
  const { user: authUser, token, updateLocalUser } = useAuth();
  const { equipFrame } = useFrame();

  const {
    data: profileUser,
    isLoading,
    isRefetching,
    refetch,
    error,
  } = useQuery({
    queryKey: ['current-user', token],
    queryFn: getCurrentUser,
    enabled: !!token,
  });

  const user = profileUser ?? authUser;

  useEffect(() => {
    if (!profileUser) return;
    void updateLocalUser({
      name: profileUser.name,
      avatar: profileUser.avatar,
      level: profileUser.level,
      gender: profileUser.gender,
      isVip: profileUser.isVip,
      vipLevel: profileUser.vipLevel,
      coins: profileUser.coins,
      diamonds: profileUser.diamonds,
      followers: profileUser.followers,
      following: profileUser.following,
      friends: profileUser.friends,
      visitors: profileUser.visitors,
      bio: profileUser.bio,
      frameUrl: profileUser.frameUrl,
    });
  }, [profileUser, updateLocalUser]);

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      void refetch();
    }, [token, refetch]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      void (async () => {
        try {
          const owned = await listOwnedFrames();
          const equippedItem = owned.items.find((item) => item.frameId === owned.equippedFrameId);
          const equipped = equippedItem
            ? mapOwnedFrameToAvatarFrame(equippedItem, owned.equippedFrameId)
            : null;
          if (equipped) {
            equipFrame(equipped);
            if (owned.frameUrl) {
              await updateLocalUser({ frameUrl: owned.frameUrl });
            }
          }
        } catch {
          // Keep showing cached frame if sync fails.
        }
      })();
    }, [token, equipFrame, updateLocalUser]),
  );

  const formatNumber = useCallback((num: number): string => {
    if (num >= 1000) return `${(num / 1000).toFixed(0)}K`;
    return num.toString();
  }, []);

  const handleNavigate = useCallback((route?: ProfileNavRoute) => {
    if (route) {
      navigation.navigate(route);
    }
  }, [navigation]);

  const stats = user
    ? [
        { label: 'Friends', value: formatNumber(user.friends) },
        { label: 'Follow', value: formatNumber(user.following) },
        { label: 'Followers', value: formatNumber(user.followers) },
        { label: 'Visitors', value: formatNumber(user.visitors) },
      ]
    : [];

  const genderSymbol = user?.gender === 'female' ? '♀' : '♂';
  const displayId = user?.specialId ?? user?.id ?? '';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient
        colors={['#1B1040', '#141428', '#0B0B1A']}
        style={[styles.headerBg, { paddingTop: insets.top }]}
      >
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>My Profile</Text>
          <TouchableOpacity style={styles.settingsBtn}>
            <Settings size={22} color={Colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.profileRow}>
          {isLoading && !user ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={Colors.text} />
            </View>
          ) : user ? (
            <>
              <View style={styles.avatarContainer}>
                <AvatarWithFrame uri={user.avatar} size={72} isCurrentUser frameSvgaUrl={user.frameUrl} />
                {user.isVip && (
                  <View style={styles.vipBadgeAvatar}>
                    <Text style={styles.vipBadgeText}>VIP</Text>
                  </View>
                )}
              </View>
              <View style={styles.profileInfo}>
                <Text style={styles.profileName}>{user.name}</Text>
                <View style={styles.badgeRow}>
                  <View style={styles.genderBadge}>
                    <Text style={styles.genderText}>{genderSymbol} {user.level}</Text>
                  </View>
                  <LevelBadge level={user.level} size="small" />
                </View>
                <TouchableOpacity style={styles.idRow}>
                  <Text style={styles.idText}>ID: {displayId}</Text>
                  <Copy size={12} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.editBtn}>
                <ChevronRight size={20} color={Colors.textSecondary} />
              </TouchableOpacity>
            </>
          ) : (
            <Text style={styles.errorText}>
              {error instanceof Error ? error.message : 'Unable to load profile'}
            </Text>
          )}
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => { void refetch(); }}
            tintColor={Colors.text}
          />
        }
      >
        <EventsBanner />

        <View style={styles.giftStatsCard}>
          <View style={styles.giftStatsHeader}>
            <Text style={styles.giftStatsTitle}>Gift Activity</Text>
            <TouchableOpacity onPress={() => navigation.navigate('GiftStats')}>
              <Text style={styles.giftStatsSeeAll}>See All</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.giftStatsGrid}>
            <View style={styles.giftStatItem}>
              <Text style={styles.giftStatIcon}>🎁</Text>
              <Text style={styles.giftStatVal}>{mockGiftStats.weekSent.toLocaleString()}</Text>
              <Text style={styles.giftStatLbl}>Week Sent</Text>
            </View>
            <View style={[styles.giftStatItem, styles.giftStatItemGreen]}>
              <Text style={styles.giftStatIcon}>💝</Text>
              <Text style={[styles.giftStatVal, { color: '#34C759' }]}>{mockGiftStats.weekReceived.toLocaleString()}</Text>
              <Text style={styles.giftStatLbl}>Week Recv</Text>
            </View>
            <View style={styles.giftStatItem}>
              <Text style={styles.giftStatIcon}>💰</Text>
              <Text style={[styles.giftStatVal, { color: '#FF9500' }]}>{mockGiftStats.monthSent.toLocaleString()}</Text>
              <Text style={styles.giftStatLbl}>Month Sent</Text>
            </View>
            <View style={[styles.giftStatItem, styles.giftStatItemGold]}>
              <Text style={styles.giftStatIcon}>🏆</Text>
              <Text style={[styles.giftStatVal, { color: '#FFD700' }]}>{mockGiftStats.monthReceived.toLocaleString()}</Text>
              <Text style={styles.giftStatLbl}>Month Recv</Text>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          {stats.map((stat, index) => (
            <TouchableOpacity key={stat.label} style={styles.statItem}>
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
              {index < stats.length - 1 && <View style={styles.statDivider} />}
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.coinCard}
          onPress={() => navigation.navigate('Wallet')}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={['#FF9500', '#FF6B00']}
            style={styles.coinGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.coinLeft}>
              <View style={styles.coinIconWrap}>
                <Text style={styles.coinEmoji}>⭐</Text>
              </View>
              <View>
                <Text style={styles.coinLabel}>Available My Coins</Text>
                <Text style={styles.coinValue}>{(user?.coins ?? 0).toFixed(2)}</Text>
              </View>
            </View>
            <ChevronRight size={22} color="#FFF" />
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.quickActionsGrid}>
          {quickActions.map(action => (
            <TouchableOpacity
              key={action.id}
              style={styles.quickAction}
              onPress={() => handleNavigate(action.route)}
            >
              <View style={[styles.quickActionIcon, { backgroundColor: action.bg }]}>
                <action.icon size={22} color={action.color} />
              </View>
              <Text style={styles.quickActionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.menuGrid}>
          {menuItems.map(item => (
            <TouchableOpacity
              key={item.id}
              style={styles.menuItem}
              onPress={() => handleNavigate(item.route)}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: item.color + '18' }]}>
                <item.icon size={20} color={item.color} />
              </View>
              <Text style={styles.menuLabel}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <LogoutButton />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark,
  },
  headerBg: {
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  settingsBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 8,
    marginTop: 4,
    minHeight: 150,
  },
  loadingRow: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
  },
  errorText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 24,
  },
  avatarContainer: {
    position: 'relative',
    overflow: 'visible',
    marginTop: 4,
  },
  vipBadgeAvatar: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#FFD700',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderWidth: 2,
    borderColor: Colors.dark,
  },
  vipBadgeText: {
    fontSize: 8,
    fontWeight: '800' as const,
    color: '#000',
  },
  profileInfo: {
    flex: 1,
    marginLeft: 14,
    marginTop: 28,
    gap: 4,
  },
  profileName: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  genderBadge: {
    backgroundColor: '#0A84FF40',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  genderText: {
    color: '#5AC8FA',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  idText: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  editBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    paddingVertical: 16,
    marginTop: 16,
    marginBottom: 12,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    position: 'relative',
  },
  statValue: {
    fontSize: 17,
    fontWeight: '800' as const,
    color: Colors.text,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statDivider: {
    position: 'absolute',
    right: 0,
    top: 4,
    bottom: 4,
    width: 0.5,
    backgroundColor: Colors.darkBorder,
  },
  coinCard: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  coinGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 18,
  },
  coinLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  coinIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coinEmoji: {
    fontSize: 22,
  },
  coinLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '500' as const,
  },
  coinValue: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: '900' as const,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 8,
    marginBottom: 12,
  },
  quickAction: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  quickActionIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionLabel: {
    color: Colors.text,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  menuItem: {
    width: (width - 48) / 4,
    alignItems: 'center',
    paddingVertical: 10,
    gap: 8,
  },
  menuIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '500' as const,
  },
  giftStatsCard: {
    backgroundColor: Colors.darkCard,
    borderRadius: 16,
    padding: 14,
    marginTop: 16,
    marginBottom: 4,
  },
  giftStatsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  giftStatsTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '700' as const,
  },
  giftStatsSeeAll: {
    color: '#FF2D55',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  giftStatsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  giftStatItem: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,45,85,0.06)',
    borderRadius: 12,
    paddingVertical: 10,
    borderWidth: 0.5,
    borderColor: 'rgba(255,45,85,0.12)',
  },
  giftStatItemGreen: {
    backgroundColor: 'rgba(52,199,89,0.06)',
    borderColor: 'rgba(52,199,89,0.12)',
  },
  giftStatItemGold: {
    backgroundColor: 'rgba(255,215,0,0.06)',
    borderColor: 'rgba(255,215,0,0.12)',
  },
  giftStatIcon: {
    fontSize: 16,
  },
  giftStatVal: {
    color: '#FF2D55',
    fontSize: 13,
    fontWeight: '800' as const,
  },
  giftStatLbl: {
    color: Colors.textMuted,
    fontSize: 9,
    fontWeight: '500' as const,
  },
});
