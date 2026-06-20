import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, FlatList,
  Animated, Modal, TextInput, Dimensions, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  ArrowLeft, Coins, Trophy, Flame, Clock, Check,
  TrendingUp, Zap, Star, CircleDot,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { currentUser } from '../mocks/data';
import { SportMatch, BetOutcome, PlacedBet } from '../types';
import FeatureGate from '../components/FeatureGate';
import { useAdminSettings } from '../providers/AdminSettingsProvider';
import type { RootStackParamList } from '../types/navigation';

type SportsBettingNavigation = NativeStackNavigationProp<RootStackParamList, 'SportsBetting'>;

const { width } = Dimensions.get('window');

const isImageUrl = (str: string): boolean => {
  if (!str) return false;
  return str.startsWith('http://') || str.startsWith('https://') || str.startsWith('data:');
};

const TeamLogo = React.memo(({ logo, size, color }: { logo: string; size: 'large' | 'small'; color: string }) => {
  const isUrl = isImageUrl(logo);
  if (size === 'large') {
    return isUrl ? (
      <Image source={{ uri: logo }} style={styles.teamLogoImg} />
    ) : (
      <Text style={styles.teamEmoji}>{logo}</Text>
    );
  }
  return isUrl ? (
    <Image source={{ uri: logo }} style={styles.matchTeamLogo} />
  ) : (
    <View style={[styles.teamDot, { backgroundColor: color }]} />
  );
});

export default function SportsBettingScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<SportsBettingNavigation>();
  const { sportsbook } = useAdminSettings();
  const [activeTabIndex, setActiveTabIndex] = useState<number>(0);
  const [selectedMatch, setSelectedMatch] = useState<SportMatch | null>(null);
  const [selectedOutcome, setSelectedOutcome] = useState<BetOutcome | null>(null);
  const [betAmount, setBetAmount] = useState<string>('');
  const [showBetModal, setShowBetModal] = useState<boolean>(false);
  const [placedBets, setPlacedBets] = useState<PlacedBet[]>([]);
  const [coins, setCoins] = useState<number>(currentUser.coins);
  const [showSuccess, setShowSuccess] = useState<boolean>(false);

  const enabledSports = useMemo(() => sportsbook.sports.filter(s => s.enabled), [sportsbook.sports]);

  const tabs = useMemo(() => [
    ...enabledSports.map(s => ({ key: s.id, label: s.name, icon: s.icon })),
    { key: 'my_bets', label: 'My Bets', icon: '🎫' },
  ], [enabledSports]);

  const safeTabIndex = useMemo(() => {
    if (activeTabIndex >= tabs.length) return Math.max(0, tabs.length - 1);
    return activeTabIndex;
  }, [activeTabIndex, tabs.length]);

  const activeTab = tabs[safeTabIndex]?.key ?? 'my_bets';

  useEffect(() => {
    if (activeTabIndex >= tabs.length && tabs.length > 0) {
      setActiveTabIndex(Math.max(0, tabs.length - 1));
    }
  }, [tabs.length, activeTabIndex]);

  const formatMatchTime = useCallback((timestamp: number, status: string): string => {
    if (status === 'finished') return 'FT';
    if (status === 'live') {
      const elapsed = Math.floor((Date.now() - timestamp) / 60000);
      return `${Math.min(elapsed, 90)}'`;
    }
    const d = new Date(timestamp);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const isTomorrow = d.toDateString() === tomorrow.toDateString();
    const timeStr = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
    if (isToday) return `Today, ${timeStr}`;
    if (isTomorrow) return `Tomorrow, ${timeStr}`;
    return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + `, ${timeStr}`;
  }, []);

  const resolveMatches = useMemo((): SportMatch[] => {
    const sportId = activeTab;
    if (sportId === 'my_bets') return [];
    const sportIcon = sportsbook.sports.find(s => s.id === sportId)?.icon ?? '⚽';
    return sportsbook.matches
      .filter(m => m.sportId === sportId)
      .map(m => {
        const teamA = sportsbook.teams.find(t => t.id === m.teamAId);
        const teamB = sportsbook.teams.find(t => t.id === m.teamBId);
        return {
          id: m.id,
          sport: m.sportId,
          league: m.league || 'League',
          leagueIcon: m.leagueIcon || sportIcon,
          teamA: {
            name: teamA?.name ?? 'TBD',
            shortName: teamA?.shortName ?? '???',
            logo: teamA?.logoUrl || sportIcon,
            color: teamA?.color ?? '#888',
          },
          teamB: {
            name: teamB?.name ?? 'TBD',
            shortName: teamB?.shortName ?? '???',
            logo: teamB?.logoUrl || sportIcon,
            color: teamB?.color ?? '#888',
          },
          scoreA: m.scoreA,
          scoreB: m.scoreB,
          odds: {
            home: parseFloat(m.oddsHome) || 1.5,
            draw: parseFloat(m.oddsDraw) || 3.5,
            away: parseFloat(m.oddsAway) || 4.0,
          },
          status: m.status,
          startTime: formatMatchTime(m.startTimestamp, m.status),
          startTimestamp: m.startTimestamp,
          isFeatured: m.isFeatured,
        } as SportMatch;
      });
  }, [activeTab, sportsbook, formatMatchTime]);

  const tabIndicator = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const successScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.15, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  const switchTab = useCallback((index: number) => {
    Animated.spring(tabIndicator, { toValue: index, useNativeDriver: true, tension: 80, friction: 12 }).start();
    setActiveTabIndex(index);
  }, [tabIndicator]);

  const openBetModal = useCallback((match: SportMatch, outcome: BetOutcome) => {
    setSelectedMatch(match);
    setSelectedOutcome(outcome);
    setBetAmount('');
    setShowBetModal(true);
  }, []);

  const placeBet = useCallback(() => {
    if (!selectedMatch || !selectedOutcome || !betAmount) return;
    const amount = parseInt(betAmount, 10);
    if (isNaN(amount) || amount <= 0 || amount > coins) return;

    const oddsValue = selectedOutcome === 'home' ? selectedMatch.odds.home
      : selectedOutcome === 'draw' ? selectedMatch.odds.draw
      : selectedMatch.odds.away;

    const newBet: PlacedBet = {
      id: `bet_${Date.now()}`,
      matchId: selectedMatch.id,
      match: selectedMatch,
      outcome: selectedOutcome,
      amount,
      potentialWin: Math.round(amount * oddsValue),
      status: 'pending',
      placedAt: Date.now(),
    };

    setPlacedBets(prev => [newBet, ...prev]);
    setCoins(prev => prev - amount);
    setShowBetModal(false);

    setShowSuccess(true);
    Animated.sequence([
      Animated.spring(successScale, { toValue: 1, useNativeDriver: true, tension: 100, friction: 8 }),
      Animated.delay(1500),
      Animated.timing(successScale, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start(() => setShowSuccess(false));
  }, [selectedMatch, selectedOutcome, betAmount, coins, successScale]);

  const getOddsLabel = useCallback((outcome: BetOutcome, match: SportMatch): string => {
    if (outcome === 'home') return match.teamA.shortName;
    if (outcome === 'away') return match.teamB.shortName;
    return 'Draw';
  }, []);

  const getOddsValue = useCallback((outcome: BetOutcome, match: SportMatch): number => {
    if (outcome === 'home') return match.odds.home;
    if (outcome === 'away') return match.odds.away;
    return match.odds.draw;
  }, []);

  const quickAmounts = [50, 100, 200, 500, 1000];

  const matches = resolveMatches;
  const featured = matches.filter(m => m.isFeatured);
  const liveMatches = matches.filter(m => m.status === 'live');
  const upcomingMatches = matches.filter(m => m.status === 'upcoming');
  const finishedMatches = matches.filter(m => m.status === 'finished');

  const tabCount = tabs.length;
  const useScrollableTabs = tabCount > 4;
  const tabWidth = useScrollableTabs ? 100 : (width - 32) / Math.max(tabCount, 1);
  const indicatorInputRange = tabCount > 0 ? tabs.map((_, i) => i) : [0];
  const indicatorOutputRange = tabCount > 0 ? tabs.map((_, i) => i * tabWidth) : [0];
  const indicatorTranslateX = tabIndicator.interpolate({
    inputRange: indicatorInputRange,
    outputRange: indicatorOutputRange,
  });

  const renderFeaturedCard = useCallback(({ item }: { item: SportMatch }) => (
    <TouchableOpacity
      style={styles.featuredCard}
      activeOpacity={0.85}
      testID={`featured-${item.id}`}
    >
      <LinearGradient
        colors={
          item.status === 'live'
            ? ['#FF2D55', '#FF6B3D']
            : ['#1A2A4A', '#0D1B2A']
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.featuredGradient}
      >
        {item.status === 'live' && (
          <View style={styles.liveTag}>
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <CircleDot size={10} color="#fff" />
            </Animated.View>
            <Text style={styles.liveTagText}>LIVE</Text>
          </View>
        )}
        <Text style={styles.featuredLeague}>{item.leagueIcon} {item.league}</Text>

        <View style={styles.featuredTeams}>
          <View style={styles.featuredTeam}>
            <View style={[styles.teamCircle, { backgroundColor: item.teamA.color + '40' }]}>
              <TeamLogo logo={item.teamA.logo} size="large" color={item.teamA.color} />
            </View>
            <Text style={styles.featuredTeamName} numberOfLines={1}>{item.teamA.shortName}</Text>
          </View>

          <View style={styles.featuredScore}>
            {item.status === 'live' || item.status === 'finished' ? (
              <Text style={styles.scoreText}>
                {item.scoreA ?? 0} - {item.scoreB ?? 0}
              </Text>
            ) : (
              <Text style={styles.vsText}>VS</Text>
            )}
            <Text style={styles.featuredTime}>{item.startTime}</Text>
          </View>

          <View style={styles.featuredTeam}>
            <View style={[styles.teamCircle, { backgroundColor: item.teamB.color + '40' }]}>
              <TeamLogo logo={item.teamB.logo} size="large" color={item.teamB.color} />
            </View>
            <Text style={styles.featuredTeamName} numberOfLines={1}>{item.teamB.shortName}</Text>
          </View>
        </View>

        {item.status !== 'finished' && (
          <View style={styles.featuredOdds}>
            {(['home', 'draw', 'away'] as BetOutcome[]).map(outcome => (
              <TouchableOpacity
                key={outcome}
                style={styles.featuredOddBtn}
                onPress={() => openBetModal(item, outcome)}
                activeOpacity={0.7}
              >
                <Text style={styles.featuredOddLabel}>{getOddsLabel(outcome, item)}</Text>
                <Text style={styles.featuredOddValue}>{getOddsValue(outcome, item).toFixed(2)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </LinearGradient>
    </TouchableOpacity>
  ), [openBetModal, getOddsLabel, getOddsValue, pulseAnim]);

  const renderMatchCard = useCallback(({ item }: { item: SportMatch }) => (
    <View style={styles.matchCard} testID={`match-${item.id}`}>
      <View style={styles.matchHeader}>
        <Text style={styles.matchLeague}>{item.leagueIcon} {item.league}</Text>
        <View style={[
          styles.statusBadge,
          item.status === 'live' ? styles.statusLive :
          item.status === 'finished' ? styles.statusFinished : styles.statusUpcoming,
        ]}>
          {item.status === 'live' && <CircleDot size={8} color="#FF2D55" />}
          <Text style={[
            styles.statusText,
            item.status === 'live' ? styles.statusTextLive :
            item.status === 'finished' ? styles.statusTextFinished : styles.statusTextUpcoming,
          ]}>
            {item.status === 'live' ? item.startTime : item.status === 'finished' ? 'Finished' : item.startTime}
          </Text>
        </View>
      </View>

      <View style={styles.matchTeams}>
        <View style={styles.matchTeamRow}>
          <TeamLogo logo={item.teamA.logo} size="small" color={item.teamA.color} />
          <Text style={styles.matchTeamName}>{item.teamA.name}</Text>
          {(item.status === 'live' || item.status === 'finished') && (
            <Text style={styles.matchScore}>{item.scoreA ?? 0}</Text>
          )}
        </View>
        <View style={styles.matchTeamRow}>
          <TeamLogo logo={item.teamB.logo} size="small" color={item.teamB.color} />
          <Text style={styles.matchTeamName}>{item.teamB.name}</Text>
          {(item.status === 'live' || item.status === 'finished') && (
            <Text style={styles.matchScore}>{item.scoreB ?? 0}</Text>
          )}
        </View>
      </View>

      {item.status !== 'finished' && (
        <View style={styles.oddsRow}>
          {(['home', 'draw', 'away'] as BetOutcome[]).map(outcome => (
            <TouchableOpacity
              key={outcome}
              style={styles.oddBtn}
              onPress={() => openBetModal(item, outcome)}
              activeOpacity={0.7}
            >
              <Text style={styles.oddLabel}>{getOddsLabel(outcome, item)}</Text>
              <Text style={styles.oddValue}>{getOddsValue(outcome, item).toFixed(2)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  ), [openBetModal, getOddsLabel, getOddsValue]);

  const renderBetCard = useCallback(({ item }: { item: PlacedBet }) => (
    <View style={styles.betCard} testID={`bet-${item.id}`}>
      <View style={styles.betCardHeader}>
        <Text style={styles.betMatchInfo}>
          {item.match.teamA.shortName} vs {item.match.teamB.shortName}
        </Text>
        <View style={[
          styles.betStatusBadge,
          item.status === 'won' ? styles.betWon :
          item.status === 'lost' ? styles.betLost : styles.betPending,
        ]}>
          <Text style={[
            styles.betStatusText,
            item.status === 'won' ? styles.betWonText :
            item.status === 'lost' ? styles.betLostText : styles.betPendingText,
          ]}>
            {item.status === 'won' ? '✓ Won' : item.status === 'lost' ? '✗ Lost' : '⏳ Pending'}
          </Text>
        </View>
      </View>
      <Text style={styles.betLeague}>{item.match.leagueIcon} {item.match.league}</Text>
      <View style={styles.betDetails}>
        <View style={styles.betDetailCol}>
          <Text style={styles.betDetailLabel}>Your Pick</Text>
          <Text style={styles.betDetailValue}>{getOddsLabel(item.outcome, item.match)}</Text>
        </View>
        <View style={styles.betDetailCol}>
          <Text style={styles.betDetailLabel}>Bet Amount</Text>
          <Text style={styles.betDetailValue}>{item.amount} 🪙</Text>
        </View>
        <View style={styles.betDetailCol}>
          <Text style={styles.betDetailLabel}>Potential Win</Text>
          <Text style={[styles.betDetailValue, { color: '#34C759' }]}>{item.potentialWin} 🪙</Text>
        </View>
      </View>
    </View>
  ), [getOddsLabel]);

  const noMatchesAvailable = matches.length === 0 && activeTab !== 'my_bets';

  return (
    <FeatureGate featureId="sports_betting" featureName="Sports Betting">
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={['#0A1628', '#0D1B2A', '#121E33']}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} testID="back-btn">
          <ArrowLeft size={22} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Zap size={18} color="#FFD700" />
          <Text style={styles.headerTitle}>Sports Betting</Text>
        </View>
        <View style={styles.coinBadge}>
          <Coins size={14} color="#FFD700" />
          <Text style={styles.coinText}>{coins.toLocaleString()}</Text>
        </View>
      </View>

      {tabs.length > 0 && (
        <View style={styles.tabWrapper}>
          <ScrollView
            horizontal={useScrollableTabs}
            scrollEnabled={useScrollableTabs}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.tabScrollContent, !useScrollableTabs && { flex: 1 }]}
          >
            <View style={styles.tabContainer}>
              <Animated.View
                style={[
                  styles.tabIndicator,
                  { width: tabWidth - 4, transform: [{ translateX: indicatorTranslateX }] },
                ]}
              />
              {tabs.map((tab, i) => (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.tab, { width: tabWidth }]}
                  onPress={() => switchTab(i)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.tabIcon}>{tab.icon}</Text>
                  <Text
                    style={[styles.tabLabel, safeTabIndex === i && styles.tabLabelActive]}
                    numberOfLines={1}
                  >
                    {tab.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>
      )}

      {activeTab === 'my_bets' ? (
        <FlatList
          data={placedBets}
          keyExtractor={item => item.id}
          renderItem={renderBetCard}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Trophy size={48} color={Colors.textMuted} />
              <Text style={styles.emptyTitle}>No Bets Yet</Text>
              <Text style={styles.emptySubtitle}>Place your first bet on a match!</Text>
            </View>
          }
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        >
          {noMatchesAvailable && (
            <View style={styles.emptyState}>
              <Star size={48} color={Colors.textMuted} />
              <Text style={styles.emptyTitle}>No Matches</Text>
              <Text style={styles.emptySubtitle}>No matches available for this sport yet.</Text>
            </View>
          )}

          {featured.length > 0 && (
            <>
              <View style={styles.sectionHeader}>
                <Star size={16} color="#FFD700" />
                <Text style={styles.sectionTitle}>Featured</Text>
              </View>
              <FlatList
                horizontal
                data={featured}
                keyExtractor={item => item.id}
                renderItem={renderFeaturedCard}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16 }}
                snapToInterval={width - 48}
                decelerationRate="fast"
              />
            </>
          )}

          {liveMatches.length > 0 && (
            <>
              <View style={styles.sectionHeader}>
                <Flame size={16} color="#FF2D55" />
                <Text style={styles.sectionTitle}>Live Now</Text>
                <View style={styles.liveCount}>
                  <Text style={styles.liveCountText}>{liveMatches.length}</Text>
                </View>
              </View>
              {liveMatches.map(match => (
                <View key={match.id} style={{ paddingHorizontal: 16 }}>
                  {renderMatchCard({ item: match })}
                </View>
              ))}
            </>
          )}

          {upcomingMatches.length > 0 && (
            <>
              <View style={styles.sectionHeader}>
                <Clock size={16} color="#0A84FF" />
                <Text style={styles.sectionTitle}>Upcoming</Text>
              </View>
              {upcomingMatches.map(match => (
                <View key={match.id} style={{ paddingHorizontal: 16 }}>
                  {renderMatchCard({ item: match })}
                </View>
              ))}
            </>
          )}

          {finishedMatches.length > 0 && (
            <>
              <View style={styles.sectionHeader}>
                <Check size={16} color={Colors.textMuted} />
                <Text style={styles.sectionTitle}>Finished</Text>
              </View>
              {finishedMatches.map(match => (
                <View key={match.id} style={{ paddingHorizontal: 16 }}>
                  {renderMatchCard({ item: match })}
                </View>
              ))}
            </>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      )}

      <Modal
        visible={showBetModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowBetModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowBetModal(false)}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}}>
            <View style={[styles.modalContent, { paddingBottom: insets.bottom + 16 }]}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>Place Your Bet</Text>

              {selectedMatch && selectedOutcome && (
                <>
                  <View style={styles.modalMatchInfo}>
                    <Text style={styles.modalMatchText}>
                      {selectedMatch.teamA.shortName} vs {selectedMatch.teamB.shortName}
                    </Text>
                    <Text style={styles.modalLeague}>
                      {selectedMatch.leagueIcon} {selectedMatch.league}
                    </Text>
                  </View>

                  <View style={styles.modalPickRow}>
                    <Text style={styles.modalPickLabel}>Your Pick:</Text>
                    <View style={styles.modalPickBadge}>
                      <Text style={styles.modalPickText}>
                        {getOddsLabel(selectedOutcome, selectedMatch)}
                      </Text>
                    </View>
                    <Text style={styles.modalOddsText}>
                      @ {getOddsValue(selectedOutcome, selectedMatch).toFixed(2)}
                    </Text>
                  </View>

                  <Text style={styles.modalAmountLabel}>Bet Amount (Coins)</Text>
                  <View style={styles.inputRow}>
                    <Coins size={18} color="#FFD700" />
                    <TextInput
                      style={styles.betInput}
                      placeholder="Enter amount"
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="number-pad"
                      value={betAmount}
                      onChangeText={setBetAmount}
                      testID="bet-amount-input"
                    />
                  </View>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickAmountsRow}>
                    {quickAmounts.map(amt => (
                      <TouchableOpacity
                        key={amt}
                        style={[
                          styles.quickAmountBtn,
                          betAmount === String(amt) && styles.quickAmountBtnActive,
                        ]}
                        onPress={() => setBetAmount(String(amt))}
                      >
                        <Text style={[
                          styles.quickAmountText,
                          betAmount === String(amt) && styles.quickAmountTextActive,
                        ]}>
                          {amt}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  {betAmount && parseInt(betAmount, 10) > 0 && (
                    <View style={styles.potentialWinRow}>
                      <Text style={styles.potentialLabel}>Potential Win:</Text>
                      <Text style={styles.potentialValue}>
                        {Math.round(parseInt(betAmount, 10) * getOddsValue(selectedOutcome, selectedMatch))} 🪙
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={[
                      styles.placeBetBtn,
                      (!betAmount || parseInt(betAmount, 10) <= 0 || parseInt(betAmount, 10) > coins) && styles.placeBetBtnDisabled,
                    ]}
                    onPress={placeBet}
                    disabled={!betAmount || parseInt(betAmount, 10) <= 0 || parseInt(betAmount, 10) > coins}
                    testID="place-bet-btn"
                  >
                    <LinearGradient
                      colors={['#00C853', '#00E676']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.placeBetGradient}
                    >
                      <TrendingUp size={18} color="#fff" />
                      <Text style={styles.placeBetText}>Place Bet</Text>
                    </LinearGradient>
                  </TouchableOpacity>

                  {betAmount && parseInt(betAmount, 10) > coins && (
                    <Text style={styles.insufficientText}>Insufficient coins!</Text>
                  )}
                </>
              )}
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {showSuccess && (
        <View style={styles.successOverlay} pointerEvents="none">
          <Animated.View style={[styles.successBubble, { transform: [{ scale: successScale }] }]}>
            <Check size={32} color="#fff" />
            <Text style={styles.successText}>Bet Placed!</Text>
          </Animated.View>
        </View>
      )}
    </View>
    </FeatureGate>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A1628',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700' as const,
    color: '#fff',
    letterSpacing: 0.5,
  },
  coinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,215,0,0.12)',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  coinText: {
    fontSize: 13,
    fontWeight: '700' as const,
    color: '#FFD700',
  },
  tabWrapper: {
    marginHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 14,
    marginBottom: 12,
    overflow: 'hidden',
  },
  tabScrollContent: {
    padding: 2,
  },
  tabContainer: {
    flexDirection: 'row',
    position: 'relative' as const,
  },
  tabIndicator: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    height: '100%',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 4,
    zIndex: 1,
  },
  tabIcon: {
    fontSize: 14,
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '600' as const,
    color: Colors.textMuted,
  },
  tabLabelActive: {
    color: '#fff',
  },
  listContent: {
    paddingBottom: 20,
    flexGrow: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 16,
    marginBottom: 10,
    gap: 6,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#fff',
    flex: 1,
  },
  liveCount: {
    backgroundColor: '#FF2D55',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  liveCountText: {
    fontSize: 11,
    fontWeight: '700' as const,
    color: '#fff',
  },
  featuredCard: {
    width: width - 64,
    marginRight: 12,
    borderRadius: 20,
    overflow: 'hidden',
  },
  featuredGradient: {
    padding: 18,
    borderRadius: 20,
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
    marginBottom: 8,
  },
  liveTagText: {
    fontSize: 10,
    fontWeight: '800' as const,
    color: '#fff',
    letterSpacing: 1,
  },
  featuredLeague: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    marginBottom: 12,
    fontWeight: '600' as const,
  },
  featuredTeams: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  featuredTeam: {
    alignItems: 'center',
    flex: 1,
  },
  teamCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    overflow: 'hidden',
  },
  teamEmoji: {
    fontSize: 26,
  },
  teamLogoImg: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  matchTeamLogo: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  featuredTeamName: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#fff',
  },
  featuredScore: {
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  scoreText: {
    fontSize: 28,
    fontWeight: '800' as const,
    color: '#fff',
    letterSpacing: 2,
  },
  vsText: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: 'rgba(255,255,255,0.5)',
  },
  featuredTime: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
  },
  featuredOdds: {
    flexDirection: 'row',
    gap: 8,
  },
  featuredOddBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
  },
  featuredOddLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: '600' as const,
  },
  featuredOddValue: {
    fontSize: 15,
    fontWeight: '800' as const,
    color: '#fff',
    marginTop: 2,
  },
  matchCard: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  matchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  matchLeague: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600' as const,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  statusLive: {
    backgroundColor: 'rgba(255,45,85,0.15)',
  },
  statusFinished: {
    backgroundColor: 'rgba(148,148,176,0.15)',
  },
  statusUpcoming: {
    backgroundColor: 'rgba(10,132,255,0.15)',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700' as const,
  },
  statusTextLive: {
    color: '#FF2D55',
  },
  statusTextFinished: {
    color: Colors.textMuted,
  },
  statusTextUpcoming: {
    color: '#0A84FF',
  },
  matchTeams: {
    gap: 8,
    marginBottom: 12,
  },
  matchTeamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  teamDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  matchTeamName: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600' as const,
    flex: 1,
  },
  matchScore: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: '#fff',
  },
  oddsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  oddBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  oddLabel: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '600' as const,
  },
  oddValue: {
    fontSize: 14,
    fontWeight: '800' as const,
    color: '#00E676',
    marginTop: 2,
  },
  betCard: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  betCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  betMatchInfo: {
    fontSize: 15,
    fontWeight: '700' as const,
    color: '#fff',
  },
  betStatusBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  betWon: {
    backgroundColor: 'rgba(52,199,89,0.15)',
  },
  betLost: {
    backgroundColor: 'rgba(255,59,48,0.15)',
  },
  betPending: {
    backgroundColor: 'rgba(255,159,10,0.15)',
  },
  betStatusText: {
    fontSize: 11,
    fontWeight: '700' as const,
  },
  betWonText: {
    color: '#34C759',
  },
  betLostText: {
    color: '#FF3B30',
  },
  betPendingText: {
    color: '#FF9F0A',
  },
  betLeague: {
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 10,
  },
  betDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  betDetailCol: {
    alignItems: 'center',
  },
  betDetailLabel: {
    fontSize: 10,
    color: Colors.textMuted,
    marginBottom: 2,
  },
  betDetailValue: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#fff',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 80,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: '#fff',
  },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textMuted,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#141E30',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800' as const,
    color: '#fff',
    textAlign: 'center' as const,
    marginBottom: 16,
  },
  modalMatchInfo: {
    alignItems: 'center',
    marginBottom: 16,
  },
  modalMatchText: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: '#fff',
  },
  modalLeague: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  modalPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
  },
  modalPickLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  modalPickBadge: {
    backgroundColor: 'rgba(0,230,118,0.15)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  modalPickText: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#00E676',
  },
  modalOddsText: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: '#FFD700',
  },
  modalAmountLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    paddingHorizontal: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  betInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700' as const,
    color: '#fff',
    paddingVertical: 14,
  },
  quickAmountsRow: {
    marginTop: 12,
    marginBottom: 16,
  },
  quickAmountBtn: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  quickAmountBtnActive: {
    backgroundColor: 'rgba(0,230,118,0.15)',
    borderColor: '#00E676',
  },
  quickAmountText: {
    fontSize: 14,
    fontWeight: '700' as const,
    color: Colors.textMuted,
  },
  quickAmountTextActive: {
    color: '#00E676',
  },
  potentialWinRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(52,199,89,0.08)',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  potentialLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  potentialValue: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: '#34C759',
  },
  placeBetBtn: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  placeBetBtnDisabled: {
    opacity: 0.4,
  },
  placeBetGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  placeBetText: {
    fontSize: 17,
    fontWeight: '800' as const,
    color: '#fff',
  },
  insufficientText: {
    fontSize: 12,
    color: '#FF3B30',
    textAlign: 'center' as const,
    marginTop: 8,
  },
  successOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  successBubble: {
    backgroundColor: '#00C853',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  successText: {
    fontSize: 18,
    fontWeight: '800' as const,
    color: '#fff',
  },
});
