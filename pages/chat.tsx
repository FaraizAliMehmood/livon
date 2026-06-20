import React, { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput,
  Platform, Alert, Animated, StatusBar, Modal, Image, Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import {
  ArrowLeft, Send, Coins, UserPlus, MoreVertical, Video,
  Gift, Smile, Shield, Radio, Headphones,
  Play, Users, Share2, X, ImageIcon, EyeOff, Flame, Lock,
} from 'lucide-react-native';
import { pick, types as DocumentTypes } from '@react-native-documents/picker';
import Colors from '../constants/colors';
import { PM_COST_NON_FRIEND, PM_IMAGE_COST, mockSharedBroadcasts } from '../mocks/data';
import {
  fetchConversationWithUser,
  markConversationRead,
  sendFriendRequest,
  uploadChatImage,
  viewChatImage,
  sendChatMessage,
} from '../lib/api';
import { connectSocket } from '../lib/socket';
import { useAuth } from '../providers/AuthProvider';
import { PrivateMessage, SharedBroadcast, EmojiSticker, User } from '../types';
import LinearGradient from 'react-native-linear-gradient';
import EmojiPanel from '../components/EmojiPanel';
import EmojiPlayOverlay, { EmojiPlayEvent } from '../components/EmojiPlayOverlay';
import type { RootStackParamList } from '../types/navigation';

type ChatNavigation = NativeStackNavigationProp<RootStackParamList, 'Chat'>;
type ChatRoute = RouteProp<RootStackParamList, 'Chat'>;

export default function ChatScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<ChatNavigation>();
  const route = useRoute<ChatRoute>();
  const { user: authUser, updateLocalUser } = useAuth();
  const userId = route.params?.userId ?? '';
  const isFriendParam = route.params?.isFriend ?? 'false';
  const flatListRef = useRef<FlatList>(null);
  const sendScaleAnim = useRef(new Animated.Value(1)).current;
  const conversationIdRef = useRef<string | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isFriend, setIsFriend] = useState<boolean>(isFriendParam === 'true');
  const [isOnline, setIsOnline] = useState<boolean>(false);
  const [messages, setMessages] = useState<PrivateMessage[]>([]);
  const [inputText, setInputText] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  const [showActions, setShowActions] = useState<boolean>(false);
  const [showShareBroadcast, setShowShareBroadcast] = useState<boolean>(false);
  const [showEmojiPanel, setShowEmojiPanel] = useState<boolean>(false);
  const [emojiPlayEvent, setEmojiPlayEvent] = useState<EmojiPlayEvent | null>(null);
  const [revealedImages, setRevealedImages] = useState<Record<string, boolean>>({});
  const [burnedImages, setBurnedImages] = useState<Record<string, boolean>>({});
  const [keyboardHeight, setKeyboardHeight] = useState<number>(0);
  const [inputBarHeight, setInputBarHeight] = useState<number>(72);
  const topAvatarRef = useRef<View>(null);
  const topAvatarCenterRef = useRef<{ x: number; y: number }>({ x: 60, y: 60 });

  const currentUserId = authUser?.id ?? '';
  const userCoins = authUser?.coins ?? 0;

  const applyCoinCost = useCallback((coinCost: number) => {
    if (coinCost > 0 && authUser) {
      void updateLocalUser({ coins: Math.max(0, authUser.coins - coinCost) });
    }
  }, [authUser, updateLocalUser]);

  const appendMessage = useCallback((message: PrivateMessage) => {
    setMessages(prev => {
      if (prev.some(m => m.id === message.id)) return prev;
      return [...prev, message];
    });
  }, []);

  useEffect(() => {
    conversationIdRef.current = conversationId;
  }, [conversationId]);

  useEffect(() => {
    const onShow = (e: { endCoordinates: { height: number } }) => {
      const height = e?.endCoordinates?.height ?? 0;
      setKeyboardHeight(height);
      setTimeout(() => flatListRef.current?.scrollToOffset({ offset: 0, animated: true }), 100);
    };
    const onHide = () => setKeyboardHeight(0);

    const showSub = Keyboard.addListener('keyboardDidShow', onShow);
    const hideSub = Keyboard.addListener('keyboardDidHide', onHide);

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const onInputBarContentLayout = useCallback((height: number) => {
    setInputBarHeight(height + 8);
  }, []);

  useEffect(() => {
    if (!userId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const { conversation: conv } = await fetchConversationWithUser(userId);
        if (cancelled) return;
        setConversationId(conv.id);
        setUser(conv.user);
        setIsFriend(conv.isFriend);
        setIsOnline(conv.isOnline);
        setMessages(conv.messages);
        await markConversationRead(conv.id);
      } catch (err) {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : 'Failed to load chat';
          Alert.alert('Error', message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!conversationId || !currentUserId) return;

    let socket: Awaited<ReturnType<typeof connectSocket>> | null = null;

    const onNewMessage = (event: { message: PrivateMessage; conversationId: string }) => {
      if (event.conversationId !== conversationIdRef.current) return;
      appendMessage(event.message);
    };

    const onUserOnline = ({ userId: onlineUserId }: { userId: string }) => {
      if (onlineUserId === userId) setIsOnline(true);
    };

    const onUserOffline = ({ userId: offlineUserId }: { userId: string }) => {
      if (offlineUserId === userId) setIsOnline(false);
    };

    (async () => {
      try {
        socket = await connectSocket();
        socket.emit('join_conversation', { conversationId }, () => {});
        socket.on('new_message', onNewMessage);
        socket.on('user_online', onUserOnline);
        socket.on('user_offline', onUserOffline);
      } catch (err) {
        console.log('[Chat] socket connect failed:', err);
      }
    })();

    return () => {
      if (socket) {
        socket.emit('leave_conversation', { conversationId });
        socket.off('new_message', onNewMessage);
        socket.off('user_online', onUserOnline);
        socket.off('user_offline', onUserOffline);
      }
    };
  }, [conversationId, currentUserId, userId, appendMessage]);

  const invertedMessages = useMemo(() => [...messages].reverse(), [messages]);

  const emitMessage = useCallback(async (payload: {
    receiverId: string;
    text?: string;
    type?: PrivateMessage['type'];
    imageUrl?: string;
    imageLevel?: PrivateMessage['imageLevel'];
    broadcast?: SharedBroadcast;
  }) => {
    const socketPayload = {
      receiverId: payload.receiverId,
      text: payload.text ?? '',
      type: payload.type ?? 'text',
      imageUrl: payload.imageUrl ?? '',
      imageLevel: payload.imageLevel ?? 'normal',
      broadcast: payload.broadcast,
    };

    try {
      const socket = await connectSocket();
      const ack = await new Promise<{
        ok: boolean;
        message?: PrivateMessage;
        coinCost?: number;
        error?: string;
        code?: string;
      }>((resolve) => {
        socket.emit('send_message', socketPayload, resolve);
      });

      if (ack?.ok && ack.message) {
        applyCoinCost(ack.coinCost ?? 0);
        appendMessage(ack.message);
        return ack.message;
      }

      throw new Error(ack?.error ?? 'Failed to send message');
    } catch {
      const result = await sendChatMessage(payload);
      applyCoinCost(result.coinCost);
      appendMessage(result.message);
      if (!conversationIdRef.current) {
        setConversationId(result.conversationId);
      }
      return result.message;
    }
  }, [appendMessage, applyCoinCost]);

  const handleSend = useCallback(async () => {
    if (!inputText.trim() || !userId || sending) return;

    if (!isFriend && userCoins < PM_COST_NON_FRIEND) {
      Alert.alert('Not Enough Coins', `You need ${PM_COST_NON_FRIEND} coins to send a message to non-friends. Top up your wallet!`);
      return;
    }

    Animated.sequence([
      Animated.timing(sendScaleAnim, { toValue: 0.85, duration: 80, useNativeDriver: true }),
      Animated.timing(sendScaleAnim, { toValue: 1, duration: 80, useNativeDriver: true }),
    ]).start();

    const text = inputText.trim();
    setInputText('');
    setSending(true);
    try {
      await emitMessage({ receiverId: userId, text, type: 'text' });
    } catch (err) {
      setInputText(text);
      const message = err instanceof Error ? err.message : 'Failed to send message';
      Alert.alert('Error', message);
    } finally {
      setSending(false);
    }
  }, [inputText, isFriend, userCoins, userId, sendScaleAnim, sending, emitMessage]);

  const handleEmojiSelect = useCallback(async (emoji: EmojiSticker) => {
    if (!userId || sending) return;

    if (!isFriend && userCoins < PM_COST_NON_FRIEND) {
      Alert.alert('Not Enough Coins', `You need ${PM_COST_NON_FRIEND} coins to send a message to non-friends. Top up your wallet!`);
      return;
    }

    setShowEmojiPanel(false);
    setEmojiPlayEvent({
      id: `ep_${Date.now()}`,
      emoji,
      avatarCenterX: topAvatarCenterRef.current.x,
      avatarCenterY: topAvatarCenterRef.current.y,
    });

    setSending(true);
    try {
      await emitMessage({ receiverId: userId, text: emoji.preview, type: 'text' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send emoji';
      Alert.alert('Error', message);
    } finally {
      setSending(false);
    }
  }, [userId, sending, isFriend, userCoins, emitMessage]);

  const handleSendImage = useCallback(async (uri: string) => {
    if (!userId || sending) return;
    const imageCost = isFriend ? 0 : PM_IMAGE_COST;
    if (imageCost > 0 && userCoins < imageCost) {
      Alert.alert('Not Enough Coins', `You need ${PM_IMAGE_COST} coins to send a picture.`);
      return;
    }

    setSending(true);
    try {
      const { imageUrl } = await uploadChatImage(uri);
      await emitMessage({
        receiverId: userId,
        type: 'image',
        imageUrl,
        imageLevel: 'normal',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send image';
      Alert.alert('Error', message);
    } finally {
      setSending(false);
    }
  }, [userCoins, userId, sending, isFriend, emitMessage]);

  const handlePickImage = useCallback(async () => {
    try {
      const [file] = await pick({ type: [DocumentTypes.images] });
      if (file?.uri) {
        await handleSendImage(file.uri);
      }
    } catch (e) {
      console.log('[Chat] image pick error', e);
    }
  }, [handleSendImage]);

  const handleRevealImage = useCallback(async (msgId: string, level: 'blur' | 'burn') => {
    setRevealedImages(prev => ({ ...prev, [msgId]: true }));
    try {
      await viewChatImage(msgId);
    } catch (err) {
      console.log('[Chat] view image failed:', err);
    }
    if (level === 'burn') {
      setTimeout(() => {
        setBurnedImages(prev => ({ ...prev, [msgId]: true }));
      }, 5000);
    }
  }, []);

  const handleShareBroadcast = useCallback(async (broadcast: SharedBroadcast) => {
    if (!userId || sending) return;

    setSending(true);
    try {
      await emitMessage({
        receiverId: userId,
        text: `Check out this ${broadcast.type} broadcast!`,
        type: 'broadcast',
        broadcast,
      });
      setShowShareBroadcast(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to share broadcast';
      Alert.alert('Error', message);
    } finally {
      setSending(false);
    }
  }, [userId, sending, emitMessage]);

  const handleOpenBroadcast = useCallback((broadcast: SharedBroadcast) => {
    if (broadcast.type === 'video') {
      navigation.navigate('StreamViewer', { id: broadcast.roomId });
    } else {
      navigation.navigate('AudioRoom', { id: broadcast.roomId });
    }
    console.log('Opening broadcast:', broadcast.title, broadcast.type);
  }, [navigation]);

  const handleAddFriend = useCallback(() => {
    Alert.alert(
      'Add Friend',
      `Send a friend request to ${user?.name}? Friends can message for free!`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add Friend',
          onPress: () => {
            void (async () => {
              try {
                await sendFriendRequest(userId);
                Alert.alert('Request Sent', 'Friend request sent! Once accepted, messaging will be free.');
              } catch (err) {
                const message = err instanceof Error ? err.message : 'Failed to send friend request';
                Alert.alert('Error', message);
              }
            })();
          },
        },
      ]
    );
  }, [user, userId]);

  const formatMsgTime = (ts: number) => {
    const date = new Date(ts);
    const hrs = date.getHours();
    const mins = date.getMinutes();
    const ampm = hrs >= 12 ? 'PM' : 'AM';
    return `${hrs % 12 || 12}:${mins < 10 ? '0' : ''}${mins} ${ampm}`;
  };

  const renderBroadcastCard = (broadcast: SharedBroadcast, _isMe: boolean) => (
    <TouchableOpacity
      style={styles.broadcastCard}
      activeOpacity={0.8}
      onPress={() => handleOpenBroadcast(broadcast)}
    >
      <Image source={{ uri: broadcast.thumbnail }} style={styles.broadcastThumb} />
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.85)']}
        style={styles.broadcastOverlay}
      />
      {broadcast.isLive && (
        <View style={styles.broadcastLiveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>LIVE</Text>
        </View>
      )}
      <View style={styles.broadcastTypeBadge}>
        {broadcast.type === 'video' ? (
          <Video size={10} color="#FFF" />
        ) : (
          <Headphones size={10} color="#FFF" />
        )}
        <Text style={styles.broadcastTypeText}>
          {broadcast.type === 'video' ? 'Video' : 'Audio'}
        </Text>
      </View>
      <View style={styles.broadcastInfo}>
        <Text style={styles.broadcastTitle} numberOfLines={1}>{broadcast.title}</Text>
        <View style={styles.broadcastMeta}>
          <Image source={{ uri: broadcast.hostAvatar }} style={styles.broadcastHostAvatar} />
          <Text style={styles.broadcastHostName} numberOfLines={1}>{broadcast.hostName}</Text>
          <View style={styles.broadcastViewers}>
            <Users size={9} color="rgba(255,255,255,0.7)" />
            <Text style={styles.broadcastViewerCount}>
              {broadcast.viewerCount >= 1000 ? `${(broadcast.viewerCount / 1000).toFixed(1)}K` : broadcast.viewerCount}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.broadcastPlayBtn}>
        <Play size={16} color="#FFF" fill="#FFF" />
      </View>
    </TouchableOpacity>
  );

  const renderMessage = ({ item, index }: { item: PrivateMessage; index: number }) => {
    const isMe = item.senderId === currentUserId;
    const olderMessage = invertedMessages[index + 1];
    const showTime = !olderMessage || (item.timestamp - olderMessage.timestamp > 300000);

    if (item.type === 'image' && item.imageUrl) {
      const level = item.imageLevel ?? 'normal';
      const revealed = revealedImages[item.id] === true;
      const burned = burnedImages[item.id] === true;
      return (
        <View>
          {showTime && (
            <Text style={styles.timeStamp}>{formatMsgTime(item.timestamp)}</Text>
          )}
          <View style={[styles.msgRow, isMe ? styles.msgRowRight : styles.msgRowLeft]}>
            {!isMe && (
              <Image source={{ uri: user?.avatar }} style={styles.msgAvatar} />
            )}
            <View style={{ maxWidth: '70%' }}>
              <Text style={[styles.imageLevelLabel, isMe ? { textAlign: 'right' as const } : { textAlign: 'left' as const }]}>
                {level === 'normal' && 'Picture'}
                {level === 'blur' && (isMe ? 'Blurred picture' : 'Tap to reveal')}
                {level === 'burn' && (isMe ? 'Burn after view' : revealed ? 'Burning…' : 'Tap to view once')}
              </Text>
              <View style={styles.imageMsgWrap}>
                {burned ? (
                  <View style={styles.imageBurned}>
                    <Flame size={28} color="#FF6B6B" />
                    <Text style={styles.imageBurnedText}>Picture burned</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => {
                      if (isMe) return;
                      if ((level === 'blur' || level === 'burn') && !revealed) {
                        handleRevealImage(item.id, level);
                      }
                    }}
                  >
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={styles.imageMsg}
                      blurRadius={!isMe && (level === 'blur' || level === 'burn') && !revealed ? 40 : 0}
                    />
                    {!isMe && (level === 'blur' || level === 'burn') && !revealed && (
                      <View style={styles.imageLockOverlay}>
                        <View style={styles.imageLockBadge}>
                          {level === 'burn' ? <Flame size={20} color="#FFF" /> : <EyeOff size={20} color="#FFF" />}
                          <Text style={styles.imageLockText}>
                            {level === 'burn' ? 'Tap to view once' : 'Tap to reveal'}
                          </Text>
                        </View>
                      </View>
                    )}
                    {isMe && level !== 'normal' && (
                      <View style={styles.imageLevelBadgeMe}>
                        {level === 'burn' ? <Flame size={11} color="#FFF" /> : <Lock size={11} color="#FFF" />}
                        <Text style={styles.imageLevelBadgeMeText}>
                          {level === 'burn' ? 'Burn' : 'Blur'}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </View>
      );
    }

    if (item.type === 'broadcast' && item.broadcast) {
      return (
        <View>
          {showTime && (
            <Text style={styles.timeStamp}>{formatMsgTime(item.timestamp)}</Text>
          )}
          <View style={[styles.msgRow, isMe ? styles.msgRowRight : styles.msgRowLeft]}>
            {!isMe && (
              <Image source={{ uri: user?.avatar }} style={styles.msgAvatar} />
            )}
            <View style={{ maxWidth: '75%' }}>
              <Text style={[styles.broadcastShareLabel, isMe ? { textAlign: 'right' as const } : { textAlign: 'left' as const }]}>
                {isMe ? 'You shared a broadcast' : `Shared a ${item.broadcast.type} broadcast`}
              </Text>
              {renderBroadcastCard(item.broadcast, isMe)}
            </View>
          </View>
        </View>
      );
    }

    return (
      <View>
        {showTime && (
          <Text style={styles.timeStamp}>{formatMsgTime(item.timestamp)}</Text>
        )}
        <View style={[styles.msgRow, isMe ? styles.msgRowRight : styles.msgRowLeft]}>
          {!isMe && (
            <Image source={{ uri: user?.avatar }} style={styles.msgAvatar} />
          )}
          <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
            <Text style={[styles.bubbleText, isMe ? styles.bubbleTextMe : styles.bubbleTextOther]}>
              {item.text}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>Loading chat...</Text>
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.container, styles.centered, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>Conversation not found</Text>
      </View>
    );
  }

  const inputBarBottomInset = Math.max(insets.bottom, 12) + keyboardHeight;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={[styles.topBar, { paddingTop: insets.top + 4 }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} testID="chat-back">
          <ArrowLeft size={22} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.topBarCenter}>
          <View
            ref={topAvatarRef}
            onLayout={() => {
              if (topAvatarRef.current) {
                (topAvatarRef.current as any).measureInWindow?.((x: number, y: number, w: number, h: number) => {
                  if (x !== undefined && y !== undefined) {
                    topAvatarCenterRef.current = { x: x + w / 2, y: y + h / 2 };
                    console.log('[Chat] User avatar center measured:', topAvatarCenterRef.current);
                  }
                });
              }
            }}
          >
            <Image source={{ uri: user.avatar }} style={styles.topAvatar} />
          </View>
          <View style={styles.topInfo}>
            <View style={styles.topNameRow}>
              <Text style={styles.topName} numberOfLines={1}>{user.name}</Text>
              {user.isVip && (
                <View style={styles.vipTag}>
                  <Text style={styles.vipTagText}>VIP</Text>
                </View>
              )}
            </View>
            <View style={styles.topStatusRow}>
              {/* <View style={[styles.statusDot, { backgroundColor: isOnline ? '#34C759' : Colors.textMuted }]} /> */}
              {isFriend ? (
                <View style={styles.friendIndicator}>
                  <Shield size={10} color={Colors.cyan} />
                  <Text style={styles.friendIndicatorText}>Friend</Text>
                </View>
              ) : (
                <View style={styles.paidIndicator}>
                  <Coins size={10} color="#FFD700" />
                  <Text style={styles.paidIndicatorText}>{PM_COST_NON_FRIEND}/msg</Text>
                </View>
              )}
            </View>
          </View>
        </View>
        <View style={styles.topActions}>
          {!isFriend && (
            <TouchableOpacity style={styles.addFriendBtn} onPress={handleAddFriend} testID="add-friend-btn">
              <UserPlus size={16} color={Colors.cyan} />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.topActionBtn} onPress={() => setShowActions(!showActions)}>
            <MoreVertical size={18} color={Colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      {!isFriend && (
        <View style={styles.costBanner}>
          <Coins size={14} color="#FFD700" />
          <Text style={styles.costBannerText}>
            {PM_COST_NON_FRIEND} coins per message • Add friend for free chat
          </Text>
          <TouchableOpacity style={styles.costBannerBtn} onPress={handleAddFriend}>
            <Text style={styles.costBannerBtnText}>Add</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        ref={flatListRef}
        style={styles.chatArea}
        data={invertedMessages}
        inverted
        renderItem={renderMessage}
        keyExtractor={item => item.id}
        contentContainerStyle={[
          styles.messagesList,
          { paddingTop: inputBarHeight + inputBarBottomInset + 8 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      />

      <View
        style={[styles.inputBar, styles.inputBarDocked, { paddingBottom: inputBarBottomInset }]}
      >
        <View onLayout={(e) => onInputBarContentLayout(e.nativeEvent.layout.height)}>
        <View style={styles.inputRow}>
          <TouchableOpacity style={styles.inputAction} onPress={() => setShowEmojiPanel(true)} testID="emoji-btn">
            <Smile size={22} color={showEmojiPanel ? '#FF6EC7' : Colors.textMuted} />
          </TouchableOpacity>
          <TextInput
            style={styles.textInput}
            placeholder={isFriend ? 'Message...' : `Message (${PM_COST_NON_FRIEND} coins)...`}
            placeholderTextColor={Colors.textMuted}
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={500}
            testID="chat-input"
          />
          <TouchableOpacity style={styles.inputAction} onPress={handlePickImage} testID="image-btn">
            <ImageIcon size={20} color="#34C759" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.inputAction} onPress={() => setShowShareBroadcast(true)}>
            <Radio size={20} color={Colors.cyan} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.inputAction}>
            <Gift size={20} color={Colors.textMuted} />
          </TouchableOpacity>
          <Animated.View style={{ transform: [{ scale: sendScaleAnim }] }}>
            <TouchableOpacity
              style={[styles.sendBtn, inputText.trim() ? styles.sendBtnActive : null]}
              onPress={() => { void handleSend(); }}
              disabled={!inputText.trim() || sending}
              testID="send-btn"
            >
              <Send size={18} color={inputText.trim() ? '#FFF' : Colors.textMuted} />
            </TouchableOpacity>
          </Animated.View>
        </View>
        {!isFriend && (
          <View style={styles.coinBalance}>
            <Coins size={11} color="#FFD700" />
            <Text style={styles.coinBalanceText}>{userCoins.toLocaleString()} coins</Text>
          </View>
        )}
        </View>
      </View>

      <EmojiPanel
        visible={showEmojiPanel}
        onClose={() => setShowEmojiPanel(false)}
        onEmojiSelect={handleEmojiSelect}
        bottomInset={insets.bottom}
      />

      <EmojiPlayOverlay
        event={emojiPlayEvent}
        onFinish={() => setEmojiPlayEvent(null)}
      />

      <Modal
        visible={showShareBroadcast}
        animationType="slide"
        transparent
        onRequestClose={() => setShowShareBroadcast(false)}
      >
        <View style={styles.shareModalOverlay}>
          <View style={[styles.shareModalContent, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.shareModalHandle} />
            <View style={styles.shareModalHeader}>
              <Text style={styles.shareModalTitle}>Share Broadcast</Text>
              <TouchableOpacity onPress={() => setShowShareBroadcast(false)}>
                <X size={22} color={Colors.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.shareModalSub}>Share a live audio or video broadcast</Text>
            <FlatList
              data={mockSharedBroadcasts}
              keyExtractor={item => item.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.shareBroadcastRow}
                  activeOpacity={0.7}
                  onPress={() => handleShareBroadcast(item)}
                >
                  <Image source={{ uri: item.thumbnail }} style={styles.shareBcThumb} />
                  {item.isLive && (
                    <View style={styles.shareBcLive}>
                      <View style={styles.shareBcLiveDot} />
                      <Text style={styles.shareBcLiveText}>LIVE</Text>
                    </View>
                  )}
                  <View style={styles.shareBcInfo}>
                    <Text style={styles.shareBcTitle} numberOfLines={1}>{item.title}</Text>
                    <View style={styles.shareBcMeta}>
                      <View style={[styles.shareBcTypePill, item.type === 'video' ? styles.shareBcVideo : styles.shareBcAudio]}>
                        {item.type === 'video' ? <Video size={10} color="#FFF" /> : <Headphones size={10} color="#FFF" />}
                        <Text style={styles.shareBcTypeText}>{item.type === 'video' ? 'Video' : 'Audio'}</Text>
                      </View>
                      <Text style={styles.shareBcHost}>{item.hostName}</Text>
                    </View>
                    <View style={styles.shareBcViewerRow}>
                      <Users size={10} color={Colors.textMuted} />
                      <Text style={styles.shareBcViewerText}>
                        {item.viewerCount >= 1000 ? `${(item.viewerCount / 1000).toFixed(1)}K` : item.viewerCount} watching
                      </Text>
                    </View>
                  </View>
                  <View style={styles.shareBcSendBtn}>
                    <Share2 size={16} color="#FFF" />
                  </View>
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 100,
    fontSize: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
    backgroundColor: Colors.darkCard,
    borderBottomWidth: 0.5,
    borderBottomColor: Colors.darkBorder,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginLeft: 4,
  },
  topAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
  },
  topInfo: {
    flex: 1,
    gap: 2,
  },
  topNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topName: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
    maxWidth: '70%' as const,
  },
  vipTag: {
    backgroundColor: '#FFD70020',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  vipTagText: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '800' as const,
  },
  topStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  friendIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 6,
    backgroundColor: Colors.cyan + '15',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  friendIndicatorText: {
    color: Colors.cyan,
    fontSize: 9,
    fontWeight: '600' as const,
  },
  paidIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginLeft: 6,
    backgroundColor: '#FFD70015',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  paidIndicatorText: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '600' as const,
  },
  topActions: {
    flexDirection: 'row',
    gap: 6,
  },
  addFriendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: Colors.cyan + '50',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  costBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: '#FFD70010',
    borderBottomWidth: 0.5,
    borderBottomColor: '#FFD70020',
  },
  costBannerText: {
    flex: 1,
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '500' as const,
  },
  costBannerBtn: {
    backgroundColor: Colors.cyan,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
  },
  costBannerBtnText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  chatArea: {
    flex: 1,
  },
  messagesList: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    paddingBottom: 8,
  },
  timeStamp: {
    textAlign: 'center',
    color: Colors.textMuted,
    fontSize: 11,
    marginVertical: 12,
  },
  msgRow: {
    flexDirection: 'row',
    marginBottom: 6,
    alignItems: 'flex-end',
  },
  msgRowLeft: {
    justifyContent: 'flex-start',
  },
  msgRowRight: {
    justifyContent: 'flex-end',
  },
  msgAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: 8,
  },
  bubble: {
    maxWidth: '75%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleMe: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: Colors.darkSurface,
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    fontSize: 14,
    lineHeight: 20,
  },
  bubbleTextMe: {
    color: '#FFF',
  },
  bubbleTextOther: {
    color: Colors.text,
  },
  inputBar: {
    backgroundColor: Colors.darkCard,
    paddingTop: 8,
    paddingHorizontal: 12,
    borderTopWidth: 0.5,
    borderTopColor: Colors.darkBorder,
  },
  inputBarDocked: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  inputAction: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textInput: {
    flex: 1,
    backgroundColor: Colors.darkSurface,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    color: Colors.text,
    fontSize: 14,
    maxHeight: 100,
    minHeight: 36,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnActive: {
    backgroundColor: Colors.primary,
  },
  coinBalance: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    justifyContent: 'center',
    marginTop: 6,
  },
  coinBalanceText: {
    color: '#FFD700',
    fontSize: 10,
    fontWeight: '500' as const,
  },
  broadcastCard: {
    width: 220,
    height: 140,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: Colors.darkSurface,
  },
  broadcastThumb: {
    width: '100%',
    height: '100%',
  },
  broadcastOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
  },
  broadcastLiveBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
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
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  broadcastTypeBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  broadcastTypeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '600' as const,
  },
  broadcastInfo: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 40,
  },
  broadcastTitle: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700' as const,
    marginBottom: 4,
  },
  broadcastMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  broadcastHostAvatar: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  broadcastHostName: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10,
    fontWeight: '500' as const,
    flex: 1,
  },
  broadcastViewers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  broadcastViewerCount: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 9,
    fontWeight: '500' as const,
  },
  broadcastPlayBtn: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,45,85,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  broadcastShareLabel: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '500' as const,
    marginBottom: 4,
  },
  shareModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  shareModalContent: {
    backgroundColor: Colors.darkCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '70%',
    paddingTop: 8,
  },
  shareModalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.darkBorder,
    alignSelf: 'center',
    marginBottom: 12,
  },
  shareModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 6,
  },
  shareModalTitle: {
    fontSize: 18,
    fontWeight: '700' as const,
    color: Colors.text,
  },
  shareModalSub: {
    color: Colors.textMuted,
    fontSize: 12,
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  shareBroadcastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.darkSurface,
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 10,
    gap: 12,
  },
  shareBcThumb: {
    width: 80,
    height: 80,
  },
  shareBcLive: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FF2D55',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  shareBcLiveDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFF',
  },
  shareBcLiveText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '800' as const,
  },
  shareBcInfo: {
    flex: 1,
    paddingVertical: 10,
    gap: 4,
  },
  shareBcTitle: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600' as const,
  },
  shareBcMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shareBcTypePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  shareBcVideo: {
    backgroundColor: '#0A84FF',
  },
  shareBcAudio: {
    backgroundColor: '#34C759',
  },
  shareBcTypeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '700' as const,
  },
  shareBcHost: {
    color: Colors.textSecondary,
    fontSize: 11,
  },
  shareBcViewerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  shareBcViewerText: {
    color: Colors.textMuted,
    fontSize: 10,
  },
  imageMsgWrap: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  imageMsg: {
    width: 220,
    height: 280,
    borderRadius: 14,
    backgroundColor: Colors.darkSurface,
  },
  imageLockOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderRadius: 14,
  },
  imageLockBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 22,
  },
  imageLockText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  imageLevelBadgeMe: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  imageLevelBadgeMeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  imageLevelLabel: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '500' as const,
    marginBottom: 4,
  },
  imageBurned: {
    width: 220,
    height: 280,
    borderRadius: 14,
    backgroundColor: Colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#FF6B6B40',
    borderStyle: 'dashed' as const,
  },
  imageBurnedText: {
    color: '#FF6B6B',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  shareBcSendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.cyan,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
});
