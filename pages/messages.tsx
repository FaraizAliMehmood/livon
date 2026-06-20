import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, StatusBar, TextInput,
  Animated, Alert, Modal, Image, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Search, UserPlus, X, Coins, Check, Users, Gift, Megaphone, Clock, Video,
  Headphones, Radio, Play,
} from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import Colors from '../constants/colors';
import {
  PM_COST_NON_FRIEND,
  mockSharedBroadcasts,
} from '../mocks/data';
import { PMConversation, FriendRequest } from '../types';
import {
  fetchUsers, fetchFriends, fetchFriendRequests, respondFriendRequest,
  sendFriendRequest as sendFriendRequestApi, type ApiUser, type ApiFriendRequestItem,
} from '../lib/api';
import { useAuth } from '../providers/AuthProvider';
import FeatureGate from '../components/FeatureGate';
import type { MainTabParamList, RootStackParamList } from '../types/navigation';

type MessagesNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Messages'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export default function MessagesScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<MessagesNavigation>();
  const { isAuthenticated, isInitialized } = useAuth();
  const [searchVisible, setSearchVisible] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendRequestsLoading, setFriendRequestsLoading] = useState<boolean>(true);
  const [showFriendRequests, setShowFriendRequests] = useState<boolean>(false);
  const [friends, setFriends] = useState<ApiUser[]>([]);
  const [friendsTotal, setFriendsTotal] = useState<number>(0);
  const [friendsLoading, setFriendsLoading] = useState<boolean>(true);
  const [otherUsers, setOtherUsers] = useState<ApiUser[]>([]);
  const [otherUsersTotal, setOtherUsersTotal] = useState<number>(0);
  const [otherUsersLoading, setOtherUsersLoading] = useState<boolean>(true);
  const [sentRequestUserIds, setSentRequestUserIds] = useState<Set<string>>(new Set());
  const [sendingRequestUserId, setSendingRequestUserId] = useState<string | null>(null);
  const [respondingRequestId, setRespondingRequestId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const searchAnim = useRef(new Animated.Value(0)).current;

  const mapApiFriendRequest = useCallback((row: ApiFriendRequestItem): FriendRequest => ({
    id: row.id,
    user: {
      id: row.user.id,
      name: row.user.name,
      avatar: row.user.avatar || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(row.user.name),
      level: row.user.level ?? 0,
      gender: row.user.gender ?? 'male',
      isVip: row.user.isVip ?? false,
      vipLevel: row.user.vipLevel ?? 0,
      coins: row.user.coins ?? 0,
      diamonds: row.user.diamonds ?? 0,
      followers: row.user.followers ?? 0,
      following: row.user.following ?? 0,
      friends: row.user.friends ?? 0,
      visitors: row.user.visitors ?? 0,
      bio: row.user.bio ?? '',
      specialId: row.user.specialId,
    },
    timestamp: new Date(row.createdAt).getTime(),
    status: 'pending',
  }), []);

  const loadFriendRequests = useCallback(async (options?: { showLoading?: boolean }) => {
    const showLoading = options?.showLoading ?? true;
    try {
      if (showLoading) setFriendRequestsLoading(true);
      const data = await fetchFriendRequests();
      setFriendRequests(data.friendRequests.map(mapApiFriendRequest));
    } catch (err) {
      console.error('Failed to load friend requests:', err);
      setFriendRequests([]);
    } finally {
      if (showLoading) setFriendRequestsLoading(false);
    }
  }, [mapApiFriendRequest]);

  const loadFriends = useCallback(async (options?: { showLoading?: boolean }) => {
    const showLoading = options?.showLoading ?? true;
    try {
      if (showLoading) setFriendsLoading(true);
      const data = await fetchFriends(0, 50);
      setFriends(data.friends);
      setFriendsTotal(data.total);
    } catch (err) {
      console.error('Failed to load friends:', err);
      setFriends([]);
      setFriendsTotal(0);
    } finally {
      if (showLoading) setFriendsLoading(false);
    }
  }, []);

  const loadOtherUsers = useCallback(async (options?: { showLoading?: boolean }) => {
    const showLoading = options?.showLoading ?? true;
    try {
      if (showLoading) setOtherUsersLoading(true);
      const data = await fetchUsers(0, 50);
      setOtherUsers(data.users);
      setOtherUsersTotal(data.total);
    } catch (err) {
      console.error('Failed to load users:', err);
      setOtherUsers([]);
      setOtherUsersTotal(0);
    } finally {
      if (showLoading) setOtherUsersLoading(false);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadFriends({ showLoading: false }),
        loadOtherUsers({ showLoading: false }),
        loadFriendRequests({ showLoading: false }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [loadFriends, loadOtherUsers, loadFriendRequests]);

  useEffect(() => {
    if (!isInitialized) return;

    if (!isAuthenticated) {
      setFriendRequests([]);
      setFriends([]);
      setFriendsTotal(0);
      setOtherUsers([]);
      setOtherUsersTotal(0);
      setFriendRequestsLoading(false);
      setFriendsLoading(false);
      setOtherUsersLoading(false);
      return;
    }

    loadFriendRequests();
    loadFriends();
    loadOtherUsers();
  }, [isInitialized, isAuthenticated, loadFriendRequests, loadFriends, loadOtherUsers]);

  useEffect(() => {
    if (showFriendRequests) {
      loadFriendRequests();
    }
  }, [showFriendRequests, loadFriendRequests]);

  const toggleSearch = useCallback(() => {
    if (searchVisible) {
      Animated.timing(searchAnim, { toValue: 0, duration: 200, useNativeDriver: false }).start(() => {
        setSearchVisible(false);
        setSearchQuery('');
      });
    } else {
      setSearchVisible(true);
      Animated.timing(searchAnim, { toValue: 1, duration: 200, useNativeDriver: false }).start();
    }
  }, [searchVisible, searchAnim]);

  const filteredFriends = (searchQuery
    ? friends.filter(u => u.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : friends
  );

  const friendIds = new Set(friends.map(u => u.id));

  const filteredOtherUsers = (searchQuery
    ? otherUsers.filter(u => u.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : otherUsers
  ).filter(u => !friendIds.has(u.id));

  const apiUserToConversation = useCallback((user: ApiUser, isFriend = false): PMConversation => ({
    id: `user_${user.id}`,
    user: {
      id: user.id,
      name: user.name,
      avatar: user.avatar || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(user.name),
      level: user.level ?? 0,
      gender: user.gender ?? 'male',
      isVip: user.isVip ?? false,
      vipLevel: user.vipLevel ?? 0,
      coins: user.coins ?? 0,
      diamonds: user.diamonds ?? 0,
      followers: user.followers ?? 0,
      following: user.following ?? 0,
      friends: user.friends ?? 0,
      visitors: user.visitors ?? 0,
      bio: user.bio ?? '',
      specialId: user.specialId,
    },
    lastMessage: user.bio?.trim() || 'Tap to start a conversation',
    lastMessageTime: Date.now(),
    unreadCount: 0,
    isOnline: false,
    isFriend,
    messages: [],
  }), []);

  const formatTime = (ts: number) => {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    const days = Math.floor(hrs / 24);
    return `${days}d`;
  };

  const handleAcceptFriend = useCallback(async (requestId: string) => {
    const req = friendRequests.find(r => r.id === requestId);
    if (!req || respondingRequestId) return;

    try {
      setRespondingRequestId(requestId);
      await respondFriendRequest(requestId, 'accept');
      setFriendRequests(prev => prev.filter(r => r.id !== requestId));
      await loadFriends({ showLoading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to accept friend request';
      Alert.alert('Error', message);
    } finally {
      setRespondingRequestId(null);
    }
  }, [friendRequests, respondingRequestId, loadFriends]);

  const handleRejectFriend = useCallback(async (requestId: string) => {
    if (respondingRequestId) return;

    try {
      setRespondingRequestId(requestId);
      await respondFriendRequest(requestId, 'reject');
      setFriendRequests(prev => prev.filter(r => r.id !== requestId));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to reject friend request';
      Alert.alert('Error', message);
    } finally {
      setRespondingRequestId(null);
    }
  }, [respondingRequestId]);

  const openChat = useCallback((conversation: PMConversation) => {
    if (!conversation.isFriend) {
      Alert.alert(
        'Private Message',
        `Sending messages to non-friends costs ${PM_COST_NON_FRIEND} coins per message. Add as friend for free messaging!`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: `Chat (${PM_COST_NON_FRIEND} coins/msg)`,
            onPress: () => {
              console.log('Opening paid chat with:', conversation.user.name);
              navigation.navigate('Chat', { userId: conversation.user.id, isFriend: 'false' });
            },
          },
        ]
      );
    } else {
      console.log('Opening free chat with:', conversation.user.name);
      navigation.navigate('Chat', { userId: conversation.user.id, isFriend: 'true' });
    }
  }, [navigation]);

  const sendFriendRequest = useCallback(async (userId: string) => {
    if (sendingRequestUserId === userId || sentRequestUserIds.has(userId)) return;

    try {
      setSendingRequestUserId(userId);
      await sendFriendRequestApi(userId);
      setSentRequestUserIds(prev => new Set(prev).add(userId));
      Alert.alert('Friend Request Sent', 'Your friend request has been sent!');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send friend request';
      Alert.alert('Error', message);
    } finally {
      setSendingRequestUserId(null);
    }
  }, [sendingRequestUserId, sentRequestUserIds]);

  const systemItems = [
    { id: 'sys_1', title: 'Followers', subtitle: '3 new', icon: Users, color: '#7B61FF' },
    { id: 'sys_2', title: 'Gifts', subtitle: 'New gift!', icon: Gift, color: '#FF2D55' },
    { id: 'sys_3', title: 'System', subtitle: 'Update', icon: Megaphone, color: '#FF9500' },
  ];

  const pendingCount = friendRequests.length;

  const searchBarHeight = searchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 48],
  });

  const renderConversation = ({ item }: { item: PMConversation }) => (
    <TouchableOpacity
      style={styles.messageRow}
      activeOpacity={0.7}
      onPress={() => openChat(item)}
      testID={`conversation-${item.id}`}
    >
      <View style={styles.avatarWrap}>
        <Image source={{ uri: item.user.avatar }} style={styles.avatar} />
        {item.isOnline && <View style={styles.onlineDot} />}
        {item.isFriend && (
          <View style={styles.friendBadge}>
            <Text style={styles.friendBadgeText}>F</Text>
          </View>
        )}
      </View>
      <View style={styles.messageInfo}>
        <View style={styles.nameRow}>
          <View style={styles.nameWithTag}>
            <Text style={styles.userName} numberOfLines={1}>{item.user.name}</Text>
            {item.isFriend ? (
              <View style={styles.freeTag}>
                <Text style={styles.freeTagText}>FREE</Text>
              </View>
            ) : (
              <View style={styles.coinTag}>
                <Coins size={10} color="#FFD700" />
                <Text style={styles.coinTagText}>{PM_COST_NON_FRIEND}</Text>
              </View>
            )}
          </View>
          <Text style={styles.timestamp}>{formatTime(item.lastMessageTime)}</Text>
        </View>
        <View style={styles.bottomRow}>
          <Text style={styles.lastMessage} numberOfLines={1}>{item.lastMessage}</Text>
          {item.unreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadText}>{item.unreadCount}</Text>
            </View>
          )}
        </View>
      </View>
      {!item.isFriend && !sentRequestUserIds.has(item.user.id) && (
        <TouchableOpacity
          style={styles.addFriendMini}
          onPress={() => sendFriendRequest(item.user.id)}
          disabled={sendingRequestUserId === item.user.id}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          {sendingRequestUserId === item.user.id ? (
            <ActivityIndicator size="small" color={Colors.cyan} />
          ) : (
            <UserPlus size={14} color={Colors.cyan} />
          )}
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );

  const renderSectionHeader = (title: string, count: number) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionCount}>{count}</Text>
    </View>
  );

  return (
    <FeatureGate featureId="messaging" featureName="Private Messages">
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle="light-content" />
        <View style={styles.header}>
          <Text style={styles.title}>Messages</Text>
          <View style={styles.headerRight}>
            <TouchableOpacity style={styles.iconBtn} onPress={toggleSearch} testID="search-btn">
              {searchVisible ? <X size={18} color={Colors.text} /> : <Search size={18} color={Colors.text} />}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => setShowFriendRequests(true)}
              testID="friend-requests-btn"
            >
              <UserPlus size={18} color={Colors.text} />
              {pendingCount > 0 && (
                <View style={styles.requestBadge}>
                  <Text style={styles.requestBadgeText}>{pendingCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <Animated.View style={[styles.searchWrap, { height: searchBarHeight, overflow: 'hidden' }]}>
          <View style={styles.searchBar}>
            <Search size={16} color={Colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search conversations..."
              placeholderTextColor={Colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus={searchVisible}
            />
          </View>
        </Animated.View>

        <FlatList
          data={[]}
          renderItem={() => null}
          keyExtractor={() => 'main'}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { void onRefresh(); }}
              tintColor={Colors.primary}
              colors={[Colors.primary]}
            />
          }
          ListHeaderComponent={
            <>
              <View style={styles.systemRow}>
                {systemItems.map(sys => (
                  <TouchableOpacity key={sys.id} style={styles.systemItem}>
                    <View style={[styles.systemIcon, { backgroundColor: sys.color + '18' }]}>
                      <sys.icon size={22} color={sys.color} />
                    </View>
                    <Text style={styles.systemTitle} numberOfLines={1}>{sys.title}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.liveBroadcastSection}>
                <View style={styles.liveBroadcastHeader}>
                  <Radio size={14} color={Colors.primary} />
                  <Text style={styles.liveBroadcastTitle}>Live Broadcasts</Text>
                  <View style={styles.liveBroadcastCount}>
                    <Text style={styles.liveBroadcastCountText}>
                      {mockSharedBroadcasts.filter(b => b.isLive).length}
                    </Text>
                  </View>
                </View>
                <FlatList
                  data={mockSharedBroadcasts}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={item => item.id}
                  contentContainerStyle={{ paddingLeft: 16, paddingRight: 8 }}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.broadcastCard}
                      activeOpacity={0.8}
                      onPress={() => {
                        if (item.type === 'video') {
                          navigation.navigate('StreamViewer', { id: item.roomId });
                        } else {
                          navigation.navigate('AudioRoom', { id: item.roomId });
                        }
                        console.log('Opening broadcast from inbox:', item.title);
                      }}
                    >
                      <Image source={{ uri: item.thumbnail }} style={styles.broadcastThumb} />
                      <LinearGradient
                        colors={['transparent', 'rgba(0,0,0,0.9)']}
                        style={styles.broadcastGrad}
                      />
                      {item.isLive && (
                        <View style={styles.broadcastLive}>
                          <View style={styles.broadcastLiveDot} />
                          <Text style={styles.broadcastLiveText}>LIVE</Text>
                        </View>
                      )}
                      <View style={styles.broadcastTypeChip}>
                        {item.type === 'video' ? (
                          <Video size={9} color="#FFF" />
                        ) : (
                          <Headphones size={9} color="#FFF" />
                        )}
                        <Text style={styles.broadcastTypeText}>
                          {item.type === 'video' ? 'Video' : 'Audio'}
                        </Text>
                      </View>
                      <View style={styles.broadcastBottom}>
                        <Text style={styles.broadcastName} numberOfLines={1}>{item.title}</Text>
                        <View style={styles.broadcastHostRow}>
                          <Image source={{ uri: item.hostAvatar }} style={styles.broadcastHostPic} />
                          <Text style={styles.broadcastHostLabel} numberOfLines={1}>{item.hostName}</Text>
                        </View>
                        <View style={styles.broadcastViewerRow}>
                          <Users size={9} color="rgba(255,255,255,0.6)" />
                          <Text style={styles.broadcastViewerText}>
                            {item.viewerCount >= 1000
                              ? `${(item.viewerCount / 1000).toFixed(1)}K`
                              : item.viewerCount}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.broadcastPlayBtn}>
                        <Play size={12} color="#FFF" fill="#FFF" />
                      </View>
                    </TouchableOpacity>
                  )}
                />
              </View>

              <View style={styles.coinNotice}>
                <Coins size={14} color="#FFD700" />
                <Text style={styles.coinNoticeText}>
                  Friends message free  •  Non-friends {PM_COST_NON_FRIEND} coins/msg
                </Text>
              </View>

              <>
                {renderSectionHeader('Friends', friendsLoading ? friendsTotal : filteredFriends.length)}
                {friendsLoading ? (
                  <View style={styles.othersLoading}>
                    <ActivityIndicator size="small" color={Colors.primary} />
                  </View>
                ) : friends.length === 0 ? (
                  <View style={styles.emptyFriends}>
                    <Text style={styles.emptyFriendsText}>You don't have friends.</Text>
                  </View>
                ) : (
                  filteredFriends.map(user => (
                    <React.Fragment key={user.id}>
                      {renderConversation({ item: apiUserToConversation(user, true) })}
                    </React.Fragment>
                  ))
                )}
              </>

              {(otherUsersLoading || filteredOtherUsers.length > 0) && (
                <>
                  {renderSectionHeader('Others', otherUsersLoading ? otherUsersTotal : filteredOtherUsers.length)}
                  {otherUsersLoading ? (
                    <View style={styles.othersLoading}>
                      <ActivityIndicator size="small" color={Colors.primary} />
                    </View>
                  ) : (
                    filteredOtherUsers.map(user => (
                      <React.Fragment key={user.id}>
                        {renderConversation({ item: apiUserToConversation(user) })}
                      </React.Fragment>
                    ))
                  )}
                </>
              )}
            </>
          }
        />

        <Modal
          visible={showFriendRequests}
          animationType="slide"
          transparent
          onRequestClose={() => setShowFriendRequests(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { paddingBottom: insets.bottom + 20 }]}>
              <View style={styles.modalHandle} />
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Friend Requests</Text>
                <TouchableOpacity onPress={() => setShowFriendRequests(false)} testID="close-requests">
                  <X size={22} color={Colors.text} />
                </TouchableOpacity>
              </View>

              {friendRequestsLoading ? (
                <View style={styles.emptyRequests}>
                  <ActivityIndicator size="large" color={Colors.primary} />
                </View>
              ) : friendRequests.length === 0 ? (
                <View style={styles.emptyRequests}>
                  <Users size={40} color={Colors.textMuted} />
                  <Text style={styles.emptyText}>No pending requests</Text>
                </View>
              ) : (
                <FlatList
                  data={friendRequests}
                  keyExtractor={item => item.id}
                  renderItem={({ item }) => (
                    <View style={styles.requestRow}>
                      <Image source={{ uri: item.user.avatar }} style={styles.requestAvatar} />
                      <View style={styles.requestInfo}>
                        <Text style={styles.requestName}>{item.user.name}</Text>
                        <View style={styles.requestMeta}>
                          <Clock size={11} color={Colors.textMuted} />
                          <Text style={styles.requestTime}>{formatTime(item.timestamp)}</Text>
                          <Text style={styles.requestLevel}>Lv.{item.user.level}</Text>
                        </View>
                      </View>
                      <View style={styles.requestActions}>
                        {respondingRequestId === item.id ? (
                          <ActivityIndicator size="small" color={Colors.primary} />
                        ) : (
                          <>
                            <TouchableOpacity
                              style={styles.acceptBtn}
                              onPress={() => handleAcceptFriend(item.id)}
                              disabled={respondingRequestId !== null}
                            >
                              <Check size={16} color="#FFF" />
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={styles.rejectBtn}
                              onPress={() => handleRejectFriend(item.id)}
                              disabled={respondingRequestId !== null}
                            >
                              <X size={16} color={Colors.textSecondary} />
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    </View>
                  )}
                />
              )}
            </View>
          </View>
        </Modal>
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '900' as const,
    color: Colors.text,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 10,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: Colors.primary,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '700' as const,
  },
  searchWrap: {
    paddingHorizontal: 16,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: Colors.text,
    fontSize: 14,
  },
  coinNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#FFD70010',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FFD70020',
  },
  coinNoticeText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '500' as const,
  },
  systemRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 16,
    marginBottom: 16,
    justifyContent: 'space-around',
  },
  systemItem: {
    alignItems: 'center',
    gap: 6,
  },
  systemIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  systemTitle: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '500' as const,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 6,
  },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.8,
  },
  sectionCount: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600' as const,
    backgroundColor: Colors.darkCard,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  othersLoading: {
    paddingVertical: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyFriends: {
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  emptyFriendsText: {
    color: '#FFF',
    fontSize: 14,
  },
  list: {
    paddingBottom: 20,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 13,
    height: 13,
    borderRadius: 6.5,
    backgroundColor: '#34C759',
    borderWidth: 2.5,
    borderColor: Colors.dark,
  },
  friendBadge: {
    position: 'absolute',
    top: -2,
    left: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.cyan,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.dark,
  },
  friendBadgeText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '900' as const,
  },
  messageInfo: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  nameWithTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  userName: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600' as const,
    maxWidth: '60%' as const,
  },
  freeTag: {
    backgroundColor: '#34C75920',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  freeTagText: {
    color: '#34C759',
    fontSize: 9,
    fontWeight: '700' as const,
  },
  coinTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#FFD70015',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  coinTagText: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '700' as const,
  },
  timestamp: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  lastMessage: {
    color: Colors.textSecondary,
    fontSize: 13,
    flex: 1,
    marginRight: 8,
  },
  unreadBadge: {
    backgroundColor: Colors.primary,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  addFriendMini: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.cyan + '40',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: Colors.darkCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '70%',
    paddingTop: 8,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.darkBorder,
    alignSelf: 'center',
    marginBottom: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.darkBorder,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  emptyRequests: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 14,
  },
  requestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.darkBorder,
  },
  requestAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  requestInfo: {
    flex: 1,
    gap: 4,
  },
  requestName: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600' as const,
  },
  requestMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  requestTime: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  requestLevel: {
    color: Colors.cyan,
    fontSize: 11,
    fontWeight: '600' as const,
    marginLeft: 6,
  },
  liveBroadcastSection: {
    marginBottom: 12,
  },
  liveBroadcastHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  liveBroadcastTitle: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  liveBroadcastCount: {
    backgroundColor: Colors.primary,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveBroadcastCountText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800' as const,
  },
  broadcastCard: {
    width: 148,
    height: 180,
    borderRadius: 14,
    overflow: 'hidden',
    marginRight: 10,
    backgroundColor: Colors.darkSurface,
  },
  broadcastThumb: {
    width: '100%',
    height: '100%',
  },
  broadcastGrad: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 100,
  },
  broadcastLive: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FF2D55',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  broadcastLiveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FFF',
  },
  broadcastLiveText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '900' as const,
    letterSpacing: 0.5,
  },
  broadcastTypeChip: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  broadcastTypeText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '600' as const,
  },
  broadcastBottom: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 36,
  },
  broadcastName: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700' as const,
    marginBottom: 3,
  },
  broadcastHostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  broadcastHostPic: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  broadcastHostLabel: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 9,
    fontWeight: '500' as const,
    flex: 1,
  },
  broadcastViewerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  broadcastViewerText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 9,
    fontWeight: '500' as const,
  },
  broadcastPlayBtn: {
    position: 'absolute',
    bottom: 10,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,45,85,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
  },
  acceptBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
