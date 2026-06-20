import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, Dimensions, StatusBar, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Search, Bell, Swords, Trophy, Crown, Film, Gamepad2 } from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import Colors from '../constants/colors';
import { mockStreams, mockUsers } from '../mocks/data';
import StreamCard from '../components/StreamCard';
import { LiveStream } from '../types';
import FeatureGate from '../components/FeatureGate';
import TeenPattiGame from '../components/TeenPattiGame';
import Lucky7Game from '../components/Lucky7Game';
import GamePanel from '../components/GamePanel';
import type { MainTabParamList, RootStackParamList } from '../types/navigation';

type HomeNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const tabs = ['Explore', 'New', 'PK', 'Follow', 'Audio', 'Nearby'];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<HomeNavigation>();
  const [activeTab, setActiveTab] = useState<string>('Explore');
  const [teenPattiVisible, setTeenPattiVisible] = useState<boolean>(false);
  const [lucky7Visible, setLucky7Visible] = useState<boolean>(false);
  const [gamePanelVisible, setGamePanelVisible] = useState<boolean>(false);
  const [userCoins, setUserCoins] = useState<number>(5000);

  const filteredStreams = activeTab === 'PK'
    ? mockStreams.filter(s => s.isPK)
    : activeTab === 'New'
    ? mockStreams.slice(0, 6)
    : mockStreams;

  const handleStreamPress = useCallback((stream: LiveStream) => {
    navigation.navigate('StreamViewer', { id: stream.id });
  }, [navigation]);

  const renderStream = useCallback(({ item }: { item: LiveStream }) => (
    <StreamCard stream={item} onPress={() => handleStreamPress(item)} />
  ), [handleStreamPress]);

  const renderHeader = useCallback(() => (
    <View>
      <View style={styles.onlineRow}>
        <Text style={styles.onlineTitle}>Online Now</Text>
        <TouchableOpacity>
          <Text style={styles.seeAll}>See All</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={mockUsers}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.onlineList}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.onlineItem}>
            <View style={styles.onlineAvatarWrap}>
              <Image source={{ uri: item.avatar }} style={styles.onlineAvatar} />
              <View style={styles.onlineDot} />
            </View>
            <Text style={styles.onlineName} numberOfLines={1}>{item.name.split(' ')[0]}</Text>
          </TouchableOpacity>
        )}
      />

      <TouchableOpacity
        style={styles.gameBtn}
        activeOpacity={0.85}
        onPress={() => setGamePanelVisible(true)}
      >
        <LinearGradient
          colors={['#1A1A2E', '#16213E']}
          style={styles.gameBtnInner}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <LinearGradient colors={['#E94560', '#FF6B8A']} style={styles.gameBtnIcon}>
            <Gamepad2 size={20} color="#FFF" />
          </LinearGradient>
          <View style={styles.gameBtnTextWrap}>
            <Text style={styles.gameBtnTitle}>Game Zone</Text>
            <Text style={styles.gameBtnDesc}>Teen Patti, Lucky 7, Lottery</Text>
          </View>
          <View style={styles.gameBtnArrow}>
            <Text style={styles.gameBtnArrowText}>Play</Text>
          </View>
        </LinearGradient>
      </TouchableOpacity>

      <View style={styles.quickNav}>
        <TouchableOpacity style={styles.quickNavItem} onPress={() => navigation.navigate('Ranking')}>
          <LinearGradient colors={['#FFD700', '#FF9500']} style={styles.quickNavIcon}>
            <Trophy size={18} color="#FFF" />
          </LinearGradient>
          <Text style={styles.quickNavText}>Rankings</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickNavItem} onPress={() => navigation.navigate('VipStore')}>
          <LinearGradient colors={['#FF2D55', '#FF6B8A']} style={styles.quickNavIcon}>
            <Crown size={18} color="#FFF" />
          </LinearGradient>
          <Text style={styles.quickNavText}>VIP</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickNavItem} onPress={() => navigation.navigate('PKBattle')}>
          <LinearGradient colors={['#7B61FF', '#A594FF']} style={styles.quickNavIcon}>
            <Swords size={18} color="#FFF" />
          </LinearGradient>
          <Text style={styles.quickNavText}>PK Battle</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.quickNavItem} onPress={() => navigation.navigate('Status')}>
          <LinearGradient colors={['#00D4FF', '#30D5C8']} style={styles.quickNavIcon}>
            <Film size={18} color="#FFF" />
          </LinearGradient>
          <Text style={styles.quickNavText}>Status</Text>
        </TouchableOpacity>
      </View>
    </View>
  ), [navigation]);

  return (
    <FeatureGate featureId="live_streaming" featureName="Live Streaming">
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle="light-content" />
        <View style={styles.header}>
          <Text style={styles.logo}>StarLive</Text>
          <View style={styles.headerRight}>
            <TouchableOpacity style={styles.iconBtn}>
              <Search size={22} color={Colors.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn}>
              <Bell size={22} color={Colors.text} />
              <View style={styles.notifDot} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.tabRow}>
          <FlatList
            data={tabs}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={item => item}
            contentContainerStyle={styles.tabContent}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.tab, activeTab === item && styles.tabActive]}
                onPress={() => setActiveTab(item)}
              >
                <Text style={[styles.tabText, activeTab === item && styles.tabTextActive]}>{item}</Text>
                {activeTab === item && <View style={styles.tabIndicator} />}
              </TouchableOpacity>
            )}
          />
        </View>

        <FlatList
          key="streams-2-col"
          data={filteredStreams}
          renderItem={renderStream}
          keyExtractor={item => item.id}
          numColumns={2}
          ListHeaderComponent={activeTab === 'Explore' ? renderHeader : null}
          contentContainerStyle={styles.grid}
          columnWrapperStyle={styles.row}
          showsVerticalScrollIndicator={false}
        />
      </View>
      <TeenPattiGame
        visible={teenPattiVisible}
        onClose={() => setTeenPattiVisible(false)}
        userCoins={userCoins}
        onCoinsChange={(delta) => setUserCoins(prev => prev + delta)}
      />
      <Lucky7Game
        visible={lucky7Visible}
        onClose={() => setLucky7Visible(false)}
        userCoins={userCoins}
        onCoinsChange={(delta) => setUserCoins(prev => prev + delta)}
      />
      <GamePanel
        visible={gamePanelVisible}
        onClose={() => setGamePanelVisible(false)}
        onTeenPatti={() => setTeenPattiVisible(true)}
        onLottery={() => navigation.navigate('Lottery')}
        onLucky7={() => setLucky7Visible(true)}
        userCoins={userCoins}
      />
    </FeatureGate>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  logo: {
    fontSize: 26,
    fontWeight: '900' as const,
    color: Colors.primary,
    letterSpacing: -0.5,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 12,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: Colors.danger,
  },
  tabRow: {
    marginBottom: 4,
  },
  tabContent: {
    paddingHorizontal: 16,
    gap: 4,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    alignItems: 'center',
  },
  tabActive: {},
  tabText: {
    color: Colors.textMuted,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  tabTextActive: {
    color: Colors.text,
    fontWeight: '800' as const,
  },
  tabIndicator: {
    width: 18,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: Colors.primary,
    marginTop: 4,
  },
  onlineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  onlineTitle: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
  },
  seeAll: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  onlineList: {
    gap: 14,
    marginBottom: 14,
  },
  onlineItem: {
    alignItems: 'center',
    width: 60,
    gap: 4,
  },
  onlineAvatarWrap: {
    position: 'relative',
  },
  onlineAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#34C759',
    borderWidth: 2,
    borderColor: Colors.dark,
  },
  onlineName: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '500' as const,
  },
  gameBtn: {
    marginBottom: 14,
    borderRadius: 14,
    overflow: 'hidden',
  },
  gameBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(233, 69, 96, 0.2)',
    gap: 12,
  },
  gameBtnIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameBtnTextWrap: {
    flex: 1,
  },
  gameBtnTitle: {
    color: '#FFD700',
    fontSize: 15,
    fontWeight: '800' as const,
    letterSpacing: 0.3,
  },
  gameBtnDesc: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 11,
    fontWeight: '500' as const,
    marginTop: 2,
  },
  gameBtnArrow: {
    backgroundColor: 'rgba(233, 69, 96, 0.2)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
  },
  gameBtnArrowText: {
    color: '#E94560',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  quickNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  quickNavItem: {
    alignItems: 'center',
    gap: 6,
  },
  quickNavIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickNavText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600' as const,
  },
  grid: {
    paddingHorizontal: 16,
  },
  row: {
    justifyContent: 'space-between',
  },
});
