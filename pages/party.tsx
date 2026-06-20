import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, StatusBar, Image,
  ActivityIndicator, RefreshControl, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Plus, Lock, Users, Mic, Video as VideoIcon, Crown, Copy, LogIn, RefreshCw,
} from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import Colors from '../constants/colors';
import { PartyRoom } from '../types';
import FeatureGate from '../components/FeatureGate';
import JoinConferenceModal from '../components/JoinConferenceModal';
import CreateRoomModal from '../components/CreateRoomModal';
import { listPartyRooms, mapApiPartyRoomToPartyRoom } from '../lib/api';
import { copyText } from '../lib/clipboard';
import type { MainTabParamList, RootStackParamList } from '../types/navigation';

type PartyNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Party'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export default function PartyScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<PartyNavigation>();
  const [rooms, setRooms] = useState<PartyRoom[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [joinModalVisible, setJoinModalVisible] = useState(false);
  const [joinModalRoomId, setJoinModalRoomId] = useState('');
  const [createModalVisible, setCreateModalVisible] = useState(false);

  const loadRooms = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const data = await listPartyRooms({
        status: 'active',
        limit: 50,
      });
      setRooms(data.items.map(mapApiPartyRoomToPartyRoom));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load party rooms';
      setError(message);
      setRooms([]);
      console.log('[Party] Failed to load rooms:', message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadRooms();
    }, [loadRooms])
  );

  const openJoinModal = useCallback((roomId = '') => {
    setJoinModalRoomId(roomId);
    setJoinModalVisible(true);
  }, []);

  const handleJoinConference = useCallback((roomId: string) => {
    setJoinModalVisible(false);
    navigation.navigate('AudioRoom', { id: roomId });
  }, [navigation]);

  const handleCreateRoom = useCallback(() => {
    setCreateModalVisible(true);
  }, []);

  const handleCreateConference = useCallback((name: string) => {
    setCreateModalVisible(false);
    navigation.navigate('AudioRoom', {
      create: true,
      name,
      type: 'audio',
      isPrivate: false,
    });
  }, [navigation]);

  const handleCopyRoomId = useCallback((roomId: string) => {
    copyText(roomId, 'Room ID copied to clipboard');
  }, []);

  const handleRefresh = useCallback(() => {
    void loadRooms(true);
  }, [loadRooms]);

  const renderRoom = useCallback(({ item }: { item: PartyRoom }) => (
    <View style={styles.roomCard}>
      <LinearGradient
        colors={item.type === 'audio' ? ['#1B1B32', '#2A1A3E'] : ['#1B1B32', '#1A2A3E']}
        style={styles.roomGradient}
      >
        <TouchableOpacity onPress={() => openJoinModal(item.id)} activeOpacity={0.85}>
          <View style={styles.roomHeader}>
            <Image source={{ uri: item.coverImage }} style={styles.roomCover} />
            <View style={styles.roomInfo}>
              <View style={styles.roomNameRow}>
                <Text style={styles.roomName} numberOfLines={1}>{item.name}</Text>
                {item.isPrivate && <Lock size={12} color={Colors.accent} />}
              </View>
              <View style={styles.hostRow}>
                <Crown size={10} color="#FFD700" />
                <Text style={styles.hostName}>{item.host.name}</Text>
              </View>
              <View style={styles.roomMeta}>
                <View style={[styles.typeBadge, item.type === 'video' && styles.typeBadgeVideo]}>
                  {item.type === 'audio' ? <Mic size={10} color="#FFF" /> : <VideoIcon size={10} color="#FFF" />}
                  <Text style={styles.typeText}>{item.type === 'audio' ? 'Audio' : 'Video'}</Text>
                </View>
                <View style={styles.seatsBadge}>
                  <Text style={styles.seatsText}>
                    {item.memberCount}/{item.maxSeats} seats
                  </Text>
                </View>
              </View>
            </View>
          </View>
          <View style={styles.seatPreview}>
            {item.seats.filter(seat => seat.user).map((seat) => (
              <View key={seat.index} style={styles.seatDot}>
                <Image source={{ uri: seat.user!.avatar }} style={styles.seatAvatar} />
                {seat.isSpeaking && <View style={styles.speakingRing} />}
              </View>
            ))}
          </View>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.roomIdRow}
          onPress={() => handleCopyRoomId(item.id)}
          activeOpacity={0.7}
        >
          <Text style={styles.roomIdLabel}>Room ID</Text>
          <Text style={styles.roomIdText} numberOfLines={1} ellipsizeMode="middle">
            {item.id}
          </Text>
          <View style={styles.copyBtn}>
            <Copy size={11} color="#A594FF" />
          </View>
        </TouchableOpacity>
        <View style={styles.roomFooter}>
          <View style={styles.memberRow}>
            <Users size={12} color={Colors.textSecondary} />
            <Text style={styles.memberCount}>{item.memberCount} online</Text>
          </View>
          <TouchableOpacity style={styles.joinBtn} onPress={() => openJoinModal(item.id)}>
            <Text style={styles.joinText}>Join</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </View>
  ), [openJoinModal, handleCopyRoomId]);

  const listEmpty = useCallback(() => {
    if (loading) {
      return (
        <View style={styles.emptyState}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.emptyText}>Loading rooms...</Text>
        </View>
      );
    }

    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyTitle}>
          {error ? 'Could not load rooms' : 'No active rooms'}
        </Text>
        <Text style={styles.emptyText}>
          {error ?? 'Be the first to create a party room!'}
        </Text>
        {error && (
          <TouchableOpacity style={styles.retryBtn} onPress={() => { void loadRooms(); }}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }, [loading, error, loadRooms]);

  return (
    <FeatureGate featureId="party_rooms" featureName="Party Rooms">
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle="light-content" />
        <View style={styles.header}>
          <Text style={styles.title}>Party Rooms</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.refreshBtn}
              onPress={handleRefresh}
              disabled={refreshing}
              activeOpacity={0.7}
            >
              {refreshing ? (
                <ActivityIndicator size="small" color="#A594FF" />
              ) : (
                <RefreshCw size={16} color="#A594FF" />
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.joinByIdBtn} onPress={() => openJoinModal()}>
              <LogIn size={16} color="#A594FF" />
              <Text style={styles.joinByIdText}>Join</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.createBtn} onPress={handleCreateRoom}>
              <LinearGradient
                colors={[Colors.primary, '#7B61FF']}
                style={styles.createGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <Plus size={18} color="#FFF" />
                <Text style={styles.createText}>Create</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        <JoinConferenceModal
          visible={joinModalVisible}
          initialRoomId={joinModalRoomId}
          onClose={() => setJoinModalVisible(false)}
          onJoin={handleJoinConference}
        />

        <CreateRoomModal
          visible={createModalVisible}
          onClose={() => setCreateModalVisible(false)}
          onCreate={handleCreateConference}
        />

        <FlatList
          data={rooms}
          renderItem={renderRoom}
          keyExtractor={item => item.id}
          contentContainerStyle={[styles.list, rooms.length === 0 && styles.listEmptyContainer]}
          showsVerticalScrollIndicator={false}
          alwaysBounceVertical
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={Colors.primary}
              colors={[Colors.primary]}
            />
          }
          ListEmptyComponent={listEmpty}
        />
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.darkCard,
    borderWidth: 1,
    borderColor: 'rgba(165,148,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinByIdBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Colors.darkCard,
    borderWidth: 1,
    borderColor: 'rgba(165,148,255,0.3)',
  },
  joinByIdText: {
    color: '#A594FF',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  createBtn: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  createGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 6,
  },
  createText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  list: {
    paddingHorizontal: 16,
    gap: 12,
    paddingBottom: 20,
  },
  listEmptyContainer: {
    flexGrow: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingTop: 60,
  },
  emptyTitle: {
    color: Colors.text,
    fontSize: 17,
    fontWeight: '700' as const,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryBtn: {
    marginTop: 16,
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 16,
  },
  retryText: {
    color: '#FFF',
    fontWeight: '700' as const,
  },
  roomCard: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  roomGradient: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  roomHeader: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  roomCover: {
    width: 52,
    height: 52,
    borderRadius: 14,
  },
  roomInfo: {
    flex: 1,
  },
  roomNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  roomName: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
    flex: 1,
  },
  hostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  hostName: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  roomIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(123,97,255,0.12)',
    borderWidth: 0.5,
    borderColor: 'rgba(123,97,255,0.2)',
  },
  roomIdLabel: {
    color: '#A594FF',
    fontSize: 9,
    fontWeight: '700' as const,
    letterSpacing: 0.4,
  },
  roomIdText: {
    flex: 1,
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  copyBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(123,97,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roomMeta: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(123,97,255,0.3)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 4,
  },
  typeBadgeVideo: {
    backgroundColor: 'rgba(0,212,255,0.2)',
  },
  typeText: {
    color: '#A594FF',
    fontSize: 10,
    fontWeight: '600' as const,
  },
  seatsBadge: {
    backgroundColor: 'rgba(255,45,85,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  seatsText: {
    color: Colors.primaryLight,
    fontSize: 10,
    fontWeight: '600' as const,
  },
  seatPreview: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  seatDot: {
    position: 'relative',
  },
  seatAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#7B61FF',
  },
  emptySeat: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.darkCard,
    borderWidth: 1.5,
    borderColor: Colors.darkBorder,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakingRing: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#34C759',
  },
  roomFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  memberCount: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  joinBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 7,
    borderRadius: 14,
  },
  joinText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700' as const,
  },
});
