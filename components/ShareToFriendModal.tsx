import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList, Modal, Alert, Image, ActivityIndicator,
} from 'react-native';
import { X, Send, Users, Video, Headphones, Check } from 'lucide-react-native';
import { LinearGradient } from 'react-native-linear-gradient';
import Colors from '../constants/colors';
import { SharedBroadcast, User } from '../types';
import { fetchFriends, mapApiUserToUser, sendChatMessage } from '../lib/api';

interface ShareToFriendModalProps {
  visible: boolean;
  onClose: () => void;
  broadcast: SharedBroadcast | null;
}

export default function ShareToFriendModal({ visible, onClose, broadcast }: ShareToFriendModalProps) {
  const [friends, setFriends] = useState<User[]>([]);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendsError, setFriendsError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string[]>([]);
  const [sendingId, setSendingId] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setSentTo([]);
      setSendingId(null);
      return;
    }

    let cancelled = false;
    setFriendsLoading(true);
    setFriendsError(null);

    void fetchFriends(0, 100)
      .then((data) => {
        if (cancelled) return;
        setFriends(data.friends.map(mapApiUserToUser));
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Failed to load friends';
        setFriendsError(message);
        setFriends([]);
      })
      .finally(() => {
        if (!cancelled) setFriendsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visible]);

  const handleSend = useCallback(async (userId: string, userName: string) => {
    if (!broadcast || sentTo.includes(userId) || sendingId) return;

    setSendingId(userId);
    try {
      await sendChatMessage({
        receiverId: userId,
        text: `Check out this ${broadcast.type} broadcast!`,
        type: 'broadcast',
        broadcast,
      });
      setSentTo(prev => [...prev, userId]);
      console.log(`[ShareToFriend] Shared broadcast "${broadcast.title}" to ${userName}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to share';
      Alert.alert('Share failed', message);
    } finally {
      setSendingId(null);
    }
  }, [sentTo, sendingId, broadcast]);

  const handleClose = useCallback(() => {
    if (sentTo.length > 0) {
      Alert.alert('Shared!', `Broadcast shared with ${sentTo.length} friend${sentTo.length > 1 ? 's' : ''}`);
    }
    setSentTo([]);
    setSendingId(null);
    onClose();
  }, [sentTo, onClose]);

  const renderContact = ({ item }: { item: User }) => {
    const isSent = sentTo.includes(item.id);
    const isSending = sendingId === item.id;
    const avatarUri = item.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(item.name)}`;

    return (
      <View style={styles.contactRow}>
        <Image source={{ uri: avatarUri }} style={styles.contactAvatar} />
        <View style={styles.contactInfo}>
          <Text style={styles.contactName} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.contactLevel}>Lv.{item.level}</Text>
        </View>
        <TouchableOpacity
          style={[
            styles.sendBtn,
            isSent && styles.sendBtnSent,
            isSending && styles.sendBtnSending,
          ]}
          onPress={() => { void handleSend(item.id, item.name); }}
          disabled={isSent || isSending}
          activeOpacity={0.7}
        >
          {isSent ? (
            <View style={styles.sentInner}>
              <Check size={14} color="#34C759" />
              <Text style={styles.sentText}>Sent</Text>
            </View>
          ) : isSending ? (
            <View style={styles.sentInner}>
              <ActivityIndicator size="small" color="#5AC8FA" />
            </View>
          ) : (
            <LinearGradient
              colors={['#0A84FF', '#5AC8FA']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.sendGrad}
            >
              <Send size={13} color="#FFF" />
              <Text style={styles.sendText}>Share</Text>
            </LinearGradient>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  if (!broadcast) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.title}>Share Broadcast</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeBtn}>
              <X size={20} color={Colors.text} />
            </TouchableOpacity>
          </View>

          <View style={styles.broadcastPreview}>
            <Image source={{ uri: broadcast.thumbnail }} style={styles.broadcastThumb} />
            <LinearGradient
              colors={['transparent', 'rgba(0,0,0,0.85)']}
              style={styles.broadcastGrad}
            />
            {broadcast.isLive && (
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>LIVE</Text>
              </View>
            )}
            <View style={styles.typeBadge}>
              {broadcast.type === 'video' ? (
                <Video size={10} color="#FFF" />
              ) : (
                <Headphones size={10} color="#FFF" />
              )}
              <Text style={styles.typeText}>
                {broadcast.type === 'video' ? 'Video' : 'Audio'}
              </Text>
            </View>
            <View style={styles.broadcastInfo}>
              <Text style={styles.broadcastTitle} numberOfLines={1}>{broadcast.title}</Text>
              <View style={styles.broadcastMeta}>
                <Image source={{ uri: broadcast.hostAvatar }} style={styles.hostPic} />
                <Text style={styles.hostName} numberOfLines={1}>{broadcast.hostName}</Text>
                <Users size={10} color="rgba(255,255,255,0.6)" />
                <Text style={styles.viewerText}>
                  {broadcast.viewerCount >= 1000 ? `${(broadcast.viewerCount / 1000).toFixed(1)}K` : broadcast.viewerCount}
                </Text>
              </View>
            </View>
          </View>

          <Text style={styles.sectionLabel}>Friends</Text>

          {friendsLoading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={Colors.primary} />
              <Text style={styles.loadingText}>Loading friends...</Text>
            </View>
          ) : friendsError ? (
            <View style={styles.emptyState}>
              <Text style={styles.errorText}>{friendsError}</Text>
            </View>
          ) : (
            <FlatList
              data={friends}
              keyExtractor={item => item.id}
              renderItem={renderContact}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listContent}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Users size={32} color={Colors.textMuted} />
                  <Text style={styles.emptyText}>You don&apos;t have friends yet</Text>
                  <Text style={styles.emptySubtext}>Add friends from Messages to share rooms with them</Text>
                </View>
              }
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: Colors.darkCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    paddingTop: 8,
    paddingBottom: 20,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.darkBorder,
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.darkBorder,
  },
  title: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  broadcastPreview: {
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 14,
    borderRadius: 16,
    overflow: 'hidden',
    height: 120,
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
    height: 80,
  },
  liveBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FF2D55',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FFF',
  },
  liveText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '900' as const,
    letterSpacing: 0.5,
  },
  typeBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  typeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '600' as const,
  },
  broadcastInfo: {
    position: 'absolute',
    bottom: 10,
    left: 12,
    right: 12,
  },
  broadcastTitle: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
    marginBottom: 4,
  },
  broadcastMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  hostPic: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  hostName: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11,
    fontWeight: '500' as const,
    flex: 1,
  },
  viewerText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 10,
    fontWeight: '500' as const,
  },
  sectionLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.8,
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  loadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    gap: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.darkBorder,
  },
  contactAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  contactInfo: {
    flex: 1,
    gap: 2,
  },
  contactName: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  contactLevel: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  sendBtn: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  sendBtnSent: {
    backgroundColor: 'rgba(52,199,89,0.1)',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(52,199,89,0.3)',
  },
  sendBtnSending: {
    opacity: 0.6,
  },
  sendGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 18,
  },
  sendText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  sentInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  sentText: {
    color: '#34C759',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 10,
    paddingHorizontal: 24,
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 14,
    fontWeight: '600' as const,
    textAlign: 'center',
  },
  emptySubtext: {
    color: Colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 13,
    textAlign: 'center',
  },
});
