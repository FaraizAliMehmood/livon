import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  FlatList, Dimensions, StatusBar, Animated, Image, Alert, Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import {
  X, Heart, Share2, MoreHorizontal,
  Zap, Video, Phone, Swords, Gamepad2, Smile,
} from 'lucide-react-native';
import ChatInput from '../components/ChatInput';
import { getGiftSvgaUrl, getGiftSoundUrl } from '../lib/gift-assets';
import { mockStreams, mockChatMessages, currentUser, mockLevelUpEvents, mockUsers, mockViewersList } from '../mocks/data';
import GiftBox3D from '../components/GiftBox3D';
import UserProfilePopup from '../components/UserProfilePopup';
import GiftPanel from '../components/GiftPanel';
import LevelUpBanner from '../components/LevelUpBanner';
import LevelUpCelebration from '../components/LevelUpCelebration';
import GlobalGiftBanner from '../components/GlobalGiftBanner';
import CashbackBanner from '../components/CashbackBanner';
import CashbackBagComponent from '../components/CashbackBag';
import { ChatMessage, Gift as GiftType, LevelUpEvent, GlobalGiftHeadline, User, MuteRecord, BlacklistRecord, AdminRecord, CashbackBag, CashbackGift, EmojiSticker } from '../types';
import CallPanel from '../components/CallPanel';
import ModerationPanel, { AgentActivationPayload } from '../components/ModerationPanel';
import FeatureGate from '../components/FeatureGate';
import CoupleGiftBanner, { CoupleGiftData } from '../components/CoupleGiftBanner';
import { useZegoCloud } from '../providers/ZegoCloudProvider';
import TeenPattiGame from '../components/TeenPattiGame';
import Lucky7Game from '../components/Lucky7Game';
import TeenPattiWinBanner, { TeenPattiWinEvent } from '../components/TeenPattiWinBanner';
import GamePanel from '../components/GamePanel';
import FullScreenGiftAnimation from '../components/FullScreenGiftAnimation';
import EmojiPanel from '../components/EmojiPanel';
import EmojiPlayOverlay, { EmojiPlayEvent } from '../components/EmojiPlayOverlay';
import AudioPlayerPanel from '../components/AudioPlayerPanel';
import ShareToFriendModal from '../components/ShareToFriendModal';
import AvatarWithFrame from '../components/AvatarWithFrame';

import type { RootStackParamList } from '../types/navigation';


const { width, height } = Dimensions.get('window');

type StreamViewerNavigation = NativeStackNavigationProp<RootStackParamList, 'StreamViewer'>;
type StreamViewerRoute = RouteProp<RootStackParamList, 'StreamViewer'>;

export default function StreamViewerScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<StreamViewerNavigation>();
  const route = useRoute<StreamViewerRoute>();
  const id = route.params?.id ?? mockStreams[0]?.id ?? '';
  const [message, setMessage] = useState<string>('');
  const [keyboardHeight, setKeyboardHeight] = useState<number>(0);
  const [isChatInputFocused, setIsChatInputFocused] = useState<boolean>(false);
  const [showGifts, setShowGifts] = useState<boolean>(false);
  const [isFollowed, setIsFollowed] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(mockChatMessages);
  const heartAnim = useRef(new Animated.Value(0)).current;
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showUserPopup, setShowUserPopup] = useState<boolean>(false);
  const [giftTargetUser, setGiftTargetUser] = useState<User | null>(null);
  const [levelUpBanner, setLevelUpBanner] = useState<LevelUpEvent | null>(null);
  const [showLevelUpCelebration, setShowLevelUpCelebration] = useState<boolean>(false);
  const [celebrationUser, setCelebrationUser] = useState<LevelUpEvent | null>(null);
  const levelUpQueue = useRef<LevelUpEvent[]>([...mockLevelUpEvents]).current;
  const [showCallPanel, setShowCallPanel] = useState<boolean>(false);
  const [callType, setCallType] = useState<'video' | 'audio'>('video');
  const [showModeration, setShowModeration] = useState<boolean>(false);
  const [moderationTarget, setModerationTarget] = useState<User | null>(null);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [mutedUsers, setMutedUsers] = useState<MuteRecord[]>([]);
  const [blacklistedUsers, setBlacklistedUsers] = useState<BlacklistRecord[]>([]);
  const [agentActivatedUsers, setAgentActivatedUsers] = useState<Record<string, Partial<User>>>({});
  const [showCashbackBag, setShowCashbackBag] = useState<boolean>(false);
  const [activeCashback, setActiveCashback] = useState<CashbackBag | null>(null);
  const [showCoupleBanner, setShowCoupleBanner] = useState<boolean>(false);
  const [coupleGiftData, setCoupleGiftData] = useState<CoupleGiftData | null>(null);
  const [showTeenPatti, setShowTeenPatti] = useState<boolean>(false);
  const [showLucky7, setShowLucky7] = useState<boolean>(false);
  const [userCoins, setUserCoins] = useState<number>(50000);
  const [teenPattiWins, setTeenPattiWins] = useState<TeenPattiWinEvent[]>([]);
  const [gamePanelVisible, setGamePanelVisible] = useState<boolean>(false);
  const [fullScreenGift, setFullScreenGift] = useState<{ icon: string; name: string; sender: string; count: number; pngUrl?: string; svgaUrl?: string; animationFileName?: string; soundUrl?: string } | null>(null);
  const [showEmojiPanel, setShowEmojiPanel] = useState<boolean>(false);
  const [emojiPlayEvent, setEmojiPlayEvent] = useState<EmojiPlayEvent | null>(null);
  const [showAudioPlayer, setShowAudioPlayer] = useState<boolean>(false);
  const [hostMutedUsers, setHostMutedUsers] = useState<Record<string, boolean>>({});
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const hostAvatarRef = useRef<View>(null);

  const hostAvatarCenterRef = useRef<{ x: number; y: number }>({ x: width / 2, y: 120 });

  const { isConfigured: isZegoReady, requestToken, joinRoom, leaveRoom } = useZegoCloud();

  const stream = mockStreams.find(s => s.id === id) ?? mockStreams[0];
  const currentUserRole: 'host' | 'admin' | 'user' = (stream.host as unknown as User)?.id === currentUser.id ? 'host' : admins.some(a => a.userId === currentUser.id) ? 'admin' : 'user';

  useEffect(() => {
    if (isZegoReady && id) {
      console.log('[ZegoCloud] Stream viewer initialized securely, requesting token...');
      joinRoom(id, 'live_streaming', 'audience');
      void requestToken(id).then(token => {
        if (token) {
          console.log('[ZegoCloud] Stream viewer token received, expires:', token.expiresAt);
        }
      });
    } else {
      console.log('[ZegoCloud] Stream viewer: ZegoCloud not configured');
    }
    return () => {
      leaveRoom();
    };
  }, [isZegoReady, id, requestToken, joinRoom, leaveRoom]);

  useEffect(() => {
    const showNextBanner = () => {
      if (levelUpQueue.length > 0) {
        const event = levelUpQueue.shift();
        if (event) {
          setLevelUpBanner(event);
          const celebrationMsg: ChatMessage = {
            id: `c_lvl_${Date.now()}`,
            userId: event.userId,
            userName: event.userName,
            userLevel: event.newLevel,
            text: `🎉 ${event.userName} leveled up to Lv.${event.newLevel}! Congratulations! 🎉`,
            type: 'system',
            timestamp: Date.now(),
          };
          setChatMessages(prev => [...prev, celebrationMsg]);
        }
      }
    };

    const timer = setTimeout(showNextBanner, 2000);
    const interval = setInterval(showNextBanner, 8000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleKeyboardShow = (e: { endCoordinates: { height: number } }) => {
      setKeyboardHeight(e?.endCoordinates?.height ?? 0);
    };
    const handleKeyboardHide = () => {
      setKeyboardHeight(0);
    };

    const showSub = Keyboard.addListener('keyboardDidShow', handleKeyboardShow);
    const hideSub = Keyboard.addListener('keyboardDidHide', handleKeyboardHide);

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const animateHeart = useCallback(() => {
    heartAnim.setValue(0);
    Animated.sequence([
      Animated.spring(heartAnim, { toValue: 1, useNativeDriver: true, tension: 100, friction: 5 }),
      Animated.timing(heartAnim, { toValue: 0, duration: 500, delay: 300, useNativeDriver: true }),
    ]).start();
  }, [heartAnim]);

  const handleSendMessage = useCallback(() => {
    if (!message.trim()) return;
    const newMsg: ChatMessage = {
      id: `c_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userLevel: currentUser.level,
      text: message,
      type: 'message',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, newMsg]);
    setMessage('');
    setIsChatInputFocused(false);
    Keyboard.dismiss();
  }, [message]);

  const [_localHeadline, setLocalHeadline] = useState<GlobalGiftHeadline | null>(null);
  const localHeadlineTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleViewerTap = useCallback((user: User) => {
    setSelectedUser(user);
    setShowUserPopup(true);
    console.log('Viewer tapped:', user.name);
  }, []);

  const handleOpenModeration = useCallback((user: User) => {
    setShowUserPopup(false);
    setModerationTarget(user);
    setShowModeration(true);
    console.log('Open moderation for:', user.name);
  }, []);

  const handleMuteUser = useCallback((userId: string, duration: number, unit: 'minutes' | 'hours' | 'days') => {
    const multiplier = unit === 'minutes' ? 60000 : unit === 'hours' ? 3600000 : 86400000;
    const record: MuteRecord = {
      userId,
      mutedBy: currentUser.id,
      mutedByRole: currentUserRole,
      duration,
      unit,
      timestamp: Date.now(),
      expiresAt: Date.now() + duration * multiplier,
    };
    setMutedUsers(prev => [...prev.filter(m => m.userId !== userId), record]);
    const user = mockUsers.find(u => u.id === userId);
    const sysMsg: ChatMessage = {
      id: `c_mod_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `\ud83d\udd07 ${user?.name ?? 'User'} has been muted for ${duration} ${unit}`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
  }, [currentUserRole]);

  const handleKickUser = useCallback((userId: string) => {
    const user = mockUsers.find(u => u.id === userId);
    const sysMsg: ChatMessage = {
      id: `c_kick_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `\ud83d\udeab ${user?.name ?? 'User'} has been kicked from the stream`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
  }, []);

  const handleBlacklistUser = useCallback((userId: string) => {
    const user = mockUsers.find(u => u.id === userId);
    if (!user) return;
    setBlacklistedUsers(prev => [...prev, {
      userId,
      userName: user.name,
      userAvatar: user.avatar,
      blacklistedBy: currentUser.id,
      timestamp: Date.now(),
    }]);
    const sysMsg: ChatMessage = {
      id: `c_bl_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `\u26d4 ${user.name} has been blacklisted`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
  }, []);

  const handleRemoveBlacklist = useCallback((userId: string) => {
    setBlacklistedUsers(prev => prev.filter(b => b.userId !== userId));
  }, []);

  const handleMakeAdmin = useCallback((userId: string) => {
    const user = mockUsers.find(u => u.id === userId);
    if (!user) return;
    setAdmins(prev => [...prev, {
      userId,
      userName: user.name,
      userAvatar: user.avatar,
      assignedBy: currentUser.id,
      timestamp: Date.now(),
    }]);
    const sysMsg: ChatMessage = {
      id: `c_admin_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `\ud83d\udee1\ufe0f ${user.name} is now an admin`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
  }, []);

  const handleRemoveAdmin = useCallback((userId: string) => {
    setAdmins(prev => prev.filter(a => a.userId !== userId));
    const user = mockUsers.find(u => u.id === userId);
    const sysMsg: ChatMessage = {
      id: `c_radmin_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `\ud83d\udee1\ufe0f ${user?.name ?? 'User'} is no longer an admin`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
  }, []);

  const handleMakeHost = useCallback((userId: string) => {
    const user = mockUsers.find(u => u.id === userId);
    const sysMsg: ChatMessage = {
      id: `c_host_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `\ud83d\udc51 ${user?.name ?? 'User'} is now the host`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
  }, []);

  const handleToggleHostMute = useCallback((user: User) => {
    setHostMutedUsers(prev => {
      const next = { ...prev };
      if (next[user.id]) {
        delete next[user.id];
        console.log(`[StreamViewer] Host unmuted ${user.name}`);
        const sysMsg: ChatMessage = {
          id: `c_hmute_${Date.now()}`,
          userId: currentUser.id,
          userName: 'System',
          userLevel: 0,
          text: `\u{1F50A} ${user.name} has been unmuted by host`,
          type: 'system',
          timestamp: Date.now(),
        };
        setChatMessages(p => [...p, sysMsg]);
      } else {
        next[user.id] = true;
        console.log(`[StreamViewer] Host muted ${user.name}`);
        const sysMsg: ChatMessage = {
          id: `c_hmute_${Date.now()}`,
          userId: currentUser.id,
          userName: 'System',
          userLevel: 0,
          text: `\u{1F507} ${user.name} has been muted by host`,
          type: 'system',
          timestamp: Date.now(),
        };
        setChatMessages(p => [...p, sysMsg]);
      }
      return next;
    });
  }, []);

  const handleGiftFromPopup = useCallback((user: User) => {
    setShowUserPopup(false);
    setGiftTargetUser(user);
    setShowGifts(true);
    console.log('Opening gift panel for viewer:', user.name);
  }, []);

  const handleAgentActivateUser = useCallback((payload: AgentActivationPayload) => {
    const matchedUser = mockUsers.find(user => user.id === payload.userId) ?? ((stream.host as unknown as User).id === payload.userId ? (stream.host as unknown as User) : null);
    if (!matchedUser) {
      console.log('Agent activation failed, user not found:', payload.userId);
      return;
    }

    const currentCoins = agentActivatedUsers[payload.userId]?.coins ?? matchedUser.coins;
    const nextPartial: Partial<User> = {
      coins: currentCoins + payload.coinsAmount,
      isVip: payload.enableVip || matchedUser.isVip,
      vipLevel: payload.enableVip ? (matchedUser.vipLevel ?? 1) : matchedUser.vipLevel,
      frameUrl: payload.enableFrame ? 'https://images.unsplash.com/photo-1618005198919-d3d4b5a92eee?w=300&h=300&fit=crop' : matchedUser.frameUrl,
      entryEffect: payload.enableEntryEffect ? 'Golden Meteor Entry' : matchedUser.entryEffect,
    };

    setAgentActivatedUsers(prev => ({ ...prev, [payload.userId]: nextPartial }));

    if (selectedUser?.id === payload.userId) {
      setSelectedUser(prev => prev ? { ...prev, ...nextPartial } : prev);
    }
    if (moderationTarget?.id === payload.userId) {
      setModerationTarget(prev => prev ? { ...prev, ...nextPartial } : prev);
    }

    const sysMsg: ChatMessage = {
      id: `c_agent_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `✅ Agent activated ${matchedUser.name}: +${payload.coinsAmount} coins${payload.enableVip ? ', VIP' : ''}${payload.enableFrame ? ', Frame' : ''}${payload.enableEntryEffect ? ', Entry' : ''}`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
    console.log('Agent activation success in stream viewer:', payload);
  }, [agentActivatedUsers, moderationTarget?.id, selectedUser?.id, stream.host]);

  const handleCashbackBannerTap = useCallback((cashback: CashbackBag) => {
    setActiveCashback(cashback);
    setShowCashbackBag(true);
    console.log('Cashback banner tapped:', cashback.senderName);
  }, []);

  const handleSendCashback = useCallback((cashbackGift: CashbackGift) => {
    setShowGifts(false);
    const newCashback: CashbackBag = {
      id: `cb_${Date.now()}`,
      type: cashbackGift.type,
      senderName: currentUser.name,
      senderAvatar: currentUser.avatar,
      senderLevel: currentUser.level,
      senderId: currentUser.id,
      roomName: stream.title,
      roomId: stream.id,
      totalCoins: cashbackGift.coinPool,
      status: 'waiting',
      timeRemaining: 30,
      participants: [],
      createdAt: Date.now(),
    };
    setActiveCashback(newCashback);
    setShowCashbackBag(true);
    const sysMsg: ChatMessage = {
      id: `c_cb_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `💰 ${currentUser.name} dropped a ${cashbackGift.name}! ${cashbackGift.type === 'global' ? '🌍 All broadcasts can join!' : 'Join now!'}`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
    console.log('Cashback sent:', cashbackGift.name, cashbackGift.type);
  }, [stream]);

  const handleSendGift = useCallback((gift: GiftType, count: number) => {
    const targetName = giftTargetUser?.name ?? stream.host.name;
    console.log('Gift sent to', targetName, ':', gift.name, 'x', count);
    setShowGifts(false);
    setGiftTargetUser(null);
    const newMsg: ChatMessage = {
      id: `c_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userLevel: currentUser.level,
      text: '',
      type: 'gift',
      giftName: gift.name,
      giftCount: count,
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, newMsg]);

    const giftSvgaUrl = getGiftSvgaUrl(gift);
    const giftSoundUrl = getGiftSoundUrl(gift);
    console.log('[StreamViewer] Gift details - name:', gift.name, 'icon:', gift.icon, 'pngUrl:', gift.pngUrl, 'svgaUrl:', giftSvgaUrl, 'soundUrl:', giftSoundUrl, 'animationFile:', JSON.stringify(gift.animationFile));
    setTimeout(() => {
      console.log('[StreamViewer] Triggering full-screen gift animation NOW:', gift.name, 'x', count);
      setFullScreenGift({ icon: gift.icon, name: gift.name, sender: currentUser.name, count, pngUrl: gift.pngUrl, svgaUrl: giftSvgaUrl, animationFileName: gift.animationFile?.fileName, soundUrl: giftSoundUrl });
    }, 400);

    if (gift.category === 'luxury' && gift.price >= 500) {
      const headline: GlobalGiftHeadline = {
        id: `lgh_${Date.now()}`,
        senderName: currentUser.name,
        senderAvatar: currentUser.avatar,
        senderLevel: currentUser.level,
        receiverName: stream.host.name,
        receiverAvatar: stream.host.avatar,
        giftName: gift.name,
        giftIcon: gift.icon,
        giftPrice: gift.price,
        giftCount: count,
        roomName: stream.title,
        timestamp: Date.now(),
      };
      setLocalHeadline(headline);
      console.log('Luxury gift headline triggered:', headline.giftName);
      if (localHeadlineTimer.current) clearTimeout(localHeadlineTimer.current);
      localHeadlineTimer.current = setTimeout(() => setLocalHeadline(null), 6000);
    }

    const totalValue = gift.price * count;
    if (totalValue >= 1000 || gift.category === 'romantic') {
      const coupleData: CoupleGiftData = {
        id: `cg_${Date.now()}`,
        senderName: currentUser.name,
        senderAvatar: currentUser.avatar,
        receiverName: giftTargetUser?.name ?? stream.host.name,
        receiverAvatar: giftTargetUser?.avatar ?? stream.host.avatar,
        giftName: gift.name,
        giftIcon: gift.icon,
        giftCount: count,
        giftPrice: gift.price,
        totalValue,
      };
      setCoupleGiftData(coupleData);
      setShowCoupleBanner(true);
      console.log('Couple gift banner triggered:', coupleData.giftName, 'x', count, '=', totalValue);
    }
  }, [stream.host, stream.title, giftTargetUser]);

  const formatViewers = (count: number): string => {
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  const renderChatMessage = useCallback(({ item }: { item: ChatMessage }) => {
    if (item.type === 'join') {
      return (
        <View style={styles.chatRow}>
          <View style={styles.joinMsg}>
            <Text style={styles.joinText}>{item.userName} joined</Text>
          </View>
        </View>
      );
    }
    if (item.type === 'gift') {
      return (
        <View style={styles.chatRow}>
          <View style={styles.giftMsg}>
            <View style={styles.giftMsgLeft}>
              <Text style={styles.giftMsgName}>{item.userName}</Text>
              <Text style={styles.giftMsgText}>sent {item.giftName} x{item.giftCount}</Text>
            </View>
          </View>
        </View>
      );
    }
    if (item.type === 'system') {
      return (
        <View style={styles.chatRow}>
          <View style={styles.systemMsg}>
            <Text style={styles.systemText}>{item.text}</Text>
          </View>
        </View>
      );
    }
    return (
      <View style={styles.chatRow}>
        <View style={styles.chatBubble}>
          <View style={styles.lvBadge}>
            <Text style={styles.lvText}>Lv.{item.userLevel}</Text>
          </View>
          <Text style={styles.chatName}>{item.userName}</Text>
          <Text style={styles.chatText}>{item.text}</Text>
        </View>
      </View>
    );
  }, []);

  return (
    <FeatureGate featureId="live_streaming" featureName="Live Streaming">
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <Image
        source={{ uri: stream.thumbnail }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />
      <View style={styles.darkOverlay} />

      <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
        <View style={styles.hostInfo}>
          <TouchableOpacity
            style={styles.hostAvatarWrap}
            onPress={() => handleViewerTap(stream.host as unknown as User)}
            ref={hostAvatarRef as any}
            onLayout={() => {
              if (hostAvatarRef.current) {
                (hostAvatarRef.current as any).measureInWindow?.((x: number, y: number, w: number, h: number) => {
                  if (x !== undefined && y !== undefined) {
                    hostAvatarCenterRef.current = { x: x + w / 2, y: y + h / 2 };
                    console.log('[StreamViewer] Host avatar center measured:', hostAvatarCenterRef.current);
                  }
                });
              }
            }}
          >
            <AvatarWithFrame uri={stream.host.avatar} size={34} isCurrentUser={false} />
            <View style={styles.liveIndicator} />
          </TouchableOpacity>
          <View style={styles.hostMeta}>
            <Text style={styles.hostName} numberOfLines={1}>{stream.host.name}</Text>
            <Text style={styles.hostId}>ID:{stream.host.id?.slice(0, 8) ?? '25193435'}</Text>
          </View>
          <TouchableOpacity
            style={[styles.followBtn, isFollowed && styles.followedBtn]}
            onPress={() => setIsFollowed(!isFollowed)}
          >
            <Text style={styles.followText}>{isFollowed ? '✓' : '+'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.topRight}>
          <FlatList
            data={mockViewersList.slice(0, 3)}
            horizontal
            scrollEnabled={false}
            keyExtractor={(item) => item.user.id}
            contentContainerStyle={styles.topViewerAvatars}
            renderItem={({ item, index }) => (
              <TouchableOpacity
                onPress={() => handleViewerTap(item.user)}
                activeOpacity={0.7}
                style={[styles.topViewerChip, index > 0 && { marginLeft: -6 }]}
              >
                <Image source={{ uri: item.user.avatar }} style={styles.topViewerAvatar} />
              </TouchableOpacity>
            )}
          />
          <View style={styles.viewerBadge}>
            <Text style={styles.viewerCount}>{formatViewers(stream.viewerCount)}</Text>
          </View>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => navigation.goBack()}
          >
            <X size={18} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.likesRow}>
        <View style={styles.likesBadge}>
          <Text style={styles.likesIcon}>❤️</Text>
          <Text style={styles.likesText}>{formatViewers(stream.giftScore ?? 2250)}</Text>
        </View>
      </View>



  



      <View
        style={[
          styles.bottomSection,
          {
            // Move the whole bottom chat/action area above the soft keyboard
            // so the TextInput remains visible and the typed text/caret isn't clipped.
            paddingBottom: insets.bottom + 8 + (keyboardHeight || 0),
          },
        ]}
      >
        <FlatList
          data={chatMessages}
          renderItem={renderChatMessage}
          keyExtractor={item => item.id}
          style={styles.chatList}
          showsVerticalScrollIndicator={false}
          inverted={false}
        />

        {!stream.isPK && (
          <View style={styles.callJoinRow}>
            <TouchableOpacity
              style={styles.callJoinBtnStream}
              onPress={() => { setCallType('audio'); setShowCallPanel(true); }}
              activeOpacity={0.7}
              testID="join-audio-call-btn"
            >
              <LinearGradient
                colors={['#1B8A4E', '#34C759']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.callJoinGradStream}
              >
                <Phone size={14} color="#FFF" />
                <Text style={styles.callJoinTextStream}>Audio</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.callJoinBtnStream}
              onPress={() => { setCallType('video'); setShowCallPanel(true); }}
              activeOpacity={0.7}
              testID="join-video-call-btn"
            >
              <LinearGradient
                colors={['#0A5FCC', '#0A84FF']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.callJoinGradStream}
              >
                <Video size={14} color="#FFF" />
                <Text style={styles.callJoinTextStream}>Video</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        <View style={[styles.inputRow, isChatInputFocused && styles.inputRowExpanded]}>
          <View style={[styles.chatInputFlex, isChatInputFocused && styles.chatInputExpanded]}>
            <ChatInput
              value={message}
              onChangeText={setMessage}
              onSend={handleSendMessage}
              variant="stream"
              expanded={isChatInputFocused}
              onFocusChange={setIsChatInputFocused}
            />
          </View>
          {!isChatInputFocused && (
            <>
              <TouchableOpacity style={styles.actionBtn} onPress={() => setShowEmojiPanel(true)} testID="emoji-btn">
                <Smile size={20} color="#FFD700" />
              </TouchableOpacity>
              <GiftBox3D size={36} onPress={() => setShowGifts(true)} ribbonColor="#FFD700" />
              <TouchableOpacity style={styles.actionBtn} onPress={animateHeart}>
                <Heart size={20} color="#FF2D55" fill="#FF2D55" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn} onPress={() => setShowAudioPlayer(true)}>
                <MoreHorizontal size={20} color="#5AC8FA" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.actionBtn} onPress={() => setShowShareModal(true)} testID="share-broadcast-btn">
                <Share2 size={20} color="#00D4FF" />
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* {!stream.isPK && (
          <View style={styles.bottomPkLotteryRow}>
            <TouchableOpacity
              style={styles.bottomPkBtn}
              onPress={() => Alert.alert('PK Battle', 'PK Battle screen is not available yet.')}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#FF2D55', '#FF6B8A', '#FF2D55']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.bottomPkGrad}
              >
                <Swords size={14} color="#FFF" />
                <Text style={styles.bottomPkText}>PK</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.bottomGameBtn}
              onPress={() => setGamePanelVisible(true)}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#FFD700', '#FF9500', '#FFD700']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.bottomGameGrad}
              >
                <Gamepad2 size={14} color="#1a1a2e" />
                <Text style={styles.bottomGameText}>Games</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )} */}
      </View>

      <Animated.View style={[styles.floatingHeart, {
        opacity: heartAnim,
        transform: [{
          translateY: heartAnim.interpolate({
            inputRange: [0, 1],
            outputRange: [0, -80],
          }),
        }, {
          scale: heartAnim.interpolate({
            inputRange: [0, 0.5, 1],
            outputRange: [0.5, 1.3, 1],
          }),
        }],
      }]}>
        <Text style={styles.floatingHeartText}>❤️</Text>
      </Animated.View>

      <View style={[styles.levelUpBannerWrap, { top: insets.top + 52 }]}>
        <LevelUpBanner
          event={levelUpBanner}
          onFinish={() => setLevelUpBanner(null)}
        />
      </View>

      <View style={{ position: 'absolute', top: insets.top + 90, left: 0, right: 0, zIndex: 200 }}>
        <GlobalGiftBanner />
      </View>

      <View style={{ position: 'absolute', top: insets.top + 130, zIndex: 195 }}>
        <TeenPattiWinBanner wins={teenPattiWins} />
      </View>

      <View style={{ position: 'absolute', top: insets.top + 130, left: 0, right: 0, zIndex: 190 }}>
        <CashbackBanner onTap={handleCashbackBannerTap} />
      </View>

      <CashbackBagComponent
        visible={showCashbackBag}
        cashback={activeCashback}
        onClose={() => { setShowCashbackBag(false); setActiveCashback(null); }}
        onJoin={() => console.log('Joined cashback in stream viewer')}
      />

      <GiftPanel
        visible={showGifts}
        onClose={() => { setShowGifts(false); setGiftTargetUser(null); }}
        onSend={handleSendGift}
        onSendCashback={handleSendCashback}
      />

      <EmojiPanel
        visible={showEmojiPanel}
        onClose={() => setShowEmojiPanel(false)}
        onEmojiSelect={(emoji: EmojiSticker) => {
          const newMsg: ChatMessage = {
            id: `c_emoji_${Date.now()}`,
            userId: currentUser.id,
            userName: currentUser.name,
            userLevel: currentUser.level,
            text: emoji.preview,
            type: 'message',
            timestamp: Date.now(),
          };
          setChatMessages(prev => [...prev, newMsg]);
          setShowEmojiPanel(false);
          setEmojiPlayEvent({
            id: `ep_${Date.now()}`,
            emoji,
            avatarCenterX: hostAvatarCenterRef.current.x,
            avatarCenterY: hostAvatarCenterRef.current.y,
          });
          console.log('[StreamViewer] Emoji sent with avatar overlay:', emoji.name, emoji.preview);
        }}
        bottomInset={insets.bottom}
      />

      <UserProfilePopup
        visible={showUserPopup}
        user={selectedUser}
        onClose={() => { setShowUserPopup(false); setSelectedUser(null); }}
        onSendGift={handleGiftFromPopup}
        onModerate={(currentUserRole === 'host' || currentUserRole === 'admin') ? handleOpenModeration : undefined}
        onToggleMute={(currentUserRole === 'host' || currentUserRole === 'admin') && selectedUser && selectedUser.id !== (stream.host as unknown as User)?.id ? handleToggleHostMute : undefined}
        isMutedByHost={selectedUser ? (hostMutedUsers[selectedUser.id] ?? false) : false}
      />

      <ModerationPanel
        visible={showModeration}
        onClose={() => { setShowModeration(false); setModerationTarget(null); }}
        targetUser={moderationTarget}
        currentUserRole={currentUserRole}
        admins={admins}
        mutedUsers={mutedUsers}
        blacklistedUsers={blacklistedUsers}
        allUsers={[stream.host as unknown as User, ...mockUsers]}
        onMuteUser={handleMuteUser}
        onKickUser={handleKickUser}
        onBlacklistUser={handleBlacklistUser}
        onRemoveBlacklist={handleRemoveBlacklist}
        onMakeAdmin={handleMakeAdmin}
        onRemoveAdmin={handleRemoveAdmin}
        onMakeHost={handleMakeHost}
        onAgentActivateUser={handleAgentActivateUser}
      />

      <LevelUpCelebration
        visible={showLevelUpCelebration}
        userName={celebrationUser?.userName ?? ''}
        userAvatar={celebrationUser?.userAvatar ?? ''}
        oldLevel={celebrationUser?.oldLevel ?? 0}
        newLevel={celebrationUser?.newLevel ?? 0}
        onDismiss={() => { setShowLevelUpCelebration(false); setCelebrationUser(null); }}
      />

      <CoupleGiftBanner
        visible={showCoupleBanner}
        data={coupleGiftData}
        onDismiss={() => { setShowCoupleBanner(false); setCoupleGiftData(null); }}
      />

      {showTeenPatti && (
        <View style={styles.teenPattiOverlay}>
          <TouchableOpacity style={styles.teenPattiClose} onPress={() => setShowTeenPatti(false)}>
            <X size={20} color="#FFF" />
          </TouchableOpacity>
          <TeenPattiGame
            visible={showTeenPatti}
            onClose={() => setShowTeenPatti(false)}
            userCoins={userCoins}
            onCoinsChange={(delta) => setUserCoins(prev => prev + delta)}
            onWin={(coinsWon) => {
              setTeenPattiWins(prev => [...prev, {
                id: `tp_win_${Date.now()}`,
                userName: currentUser.name,
                userAvatar: currentUser.avatar,
                coinsWon,
                timestamp: Date.now(),
              }]);
            }}
          />
        </View>
      )}

      <EmojiPlayOverlay
        event={emojiPlayEvent}
        onFinish={() => setEmojiPlayEvent(null)}
      />

      <AudioPlayerPanel
        visible={showAudioPlayer}
        onClose={() => setShowAudioPlayer(false)}
      />

      <ShareToFriendModal
        visible={showShareModal}
        onClose={() => setShowShareModal(false)}
        broadcast={stream ? {
          id: `sb_${stream.id}`,
          type: 'video',
          title: stream.title,
          hostName: stream.host.name,
          hostAvatar: stream.host.avatar,
          thumbnail: stream.thumbnail,
          viewerCount: stream.viewerCount,
          isLive: stream.isLive,
          roomId: stream.id,
        } : null}
      />

      <FullScreenGiftAnimation
        visible={fullScreenGift !== null}
        giftIcon={fullScreenGift?.icon ?? ''}
        giftName={fullScreenGift?.name ?? ''}
        senderName={fullScreenGift?.sender ?? ''}
        count={fullScreenGift?.count ?? 1}
        pngUrl={fullScreenGift?.pngUrl}
        svgaUrl={fullScreenGift?.svgaUrl}
        animationFileName={fullScreenGift?.animationFileName}
        soundUrl={fullScreenGift?.soundUrl}
        onFinish={() => setFullScreenGift(null)}
      />

      <CallPanel
        visible={showCallPanel}
        onClose={() => setShowCallPanel(false)}
        callType={callType}
        participants={
          mockUsers.slice(0, 3).map((u, i) => ({
            user: u,
            isMuted: i === 1,
            isVideoOn: callType === 'video',
            isSpeaking: i === 0,
          }))
        }
        onUserTap={(user) => { setSelectedUser(user); setShowUserPopup(true); }}
        onGiftTap={handleGiftFromPopup}
      />

      <Lucky7Game
        visible={showLucky7}
        onClose={() => setShowLucky7(false)}
        userCoins={userCoins}
        onCoinsChange={(delta) => setUserCoins(prev => prev + delta)}
      />

      <GamePanel
        visible={gamePanelVisible}
        onClose={() => setGamePanelVisible(false)}
        onTeenPatti={() => setShowTeenPatti(true)}
        onLottery={() => Alert.alert('Lottery', 'Lottery screen is not available yet.')}
        onLucky7={() => setShowLucky7(true)}
        userCoins={userCoins}
        bottomInset={insets.bottom}
      />
    </View>
    </FeatureGate>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  darkOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    zIndex: 10,
  },
  hostInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 22,
    paddingRight: 3,
    paddingLeft: 3,
    paddingVertical: 3,
    gap: 6,
    maxWidth: width * 0.52,
  },
  hostAvatarWrap: {
    position: 'relative',
  },
  hostAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: '#FF2D55',
  },
  liveIndicator: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: '#34C759',
    borderWidth: 1.5,
    borderColor: '#000',
  },
  hostMeta: {
    flex: 1,
  },
  hostName: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  hostId: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
  },
  followBtn: {
    backgroundColor: '#FF2D55',
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followedBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  followText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  topViewerAvatars: {
    alignItems: 'center',
  },
  topViewerChip: {
    zIndex: 1,
  },
  topViewerAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  viewerBadge: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  viewerCount: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  likesRow: {
    paddingHorizontal: 12,
    marginTop: 4,
    zIndex: 10,
  },
  likesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 4,
  },
  likesIcon: {
    fontSize: 12,
  },
  likesText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  pkOverlay: {
    marginHorizontal: 12,
    marginTop: 12,
  },
  pkScoreBar: {
    flexDirection: 'row',
    height: 28,
    borderRadius: 14,
    overflow: 'hidden',
  },
  pkScoreLeft: {
    justifyContent: 'center',
    paddingLeft: 12,
  },
  pkScoreRight: {
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 12,
  },
  pkVs: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#1B1B32',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: -14,
    zIndex: 2,
  },
  pkScore: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800' as const,
  },
  pkStatus: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginTop: 4,
  },
  pkWin: {
    color: '#34C759',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  pkTimer: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  bottomPkLotteryRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: 8,
  },
  bottomPkBtn: {
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: '#FF2D55',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 5,
  },
  bottomPkGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 18,
  },
  bottomPkText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  bottomGameBtn: {
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 5,
  },
  bottomGameGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 18,
  },
  bottomGameText: {
    color: '#1a1a2e',
    fontSize: 13,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  teenPattiOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 300,
  },
  teenPattiClose: {
    position: 'absolute',
    top: -36,
    right: 12,
    zIndex: 310,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSection: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
  },
  chatList: {
    maxHeight: height * 0.35,
    marginBottom: 8,
  },
  chatRow: {
    marginBottom: 4,
  },
  chatBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 5,
    alignSelf: 'flex-start',
    maxWidth: width * 0.75,
    gap: 4,
    flexWrap: 'wrap',
  },
  lvBadge: {
    backgroundColor: '#7B61FF',
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  lvText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '700' as const,
  },
  chatName: {
    color: '#5AC8FA',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  chatText: {
    color: '#FFF',
    fontSize: 12,
  },
  joinMsg: {
    alignSelf: 'flex-start',
  },
  joinText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontStyle: 'italic' as const,
  },
  giftMsg: {
    backgroundColor: 'rgba(255,45,85,0.3)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  giftMsgLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  giftMsgName: {
    color: '#FF6B8A',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  giftMsgText: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  systemMsg: {
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  systemText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 11,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inputRowExpanded: {
    marginHorizontal: -12,
    gap: 0,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  chatInputFlex: {
    flex: 1,
  },
  chatInputExpanded: {
    flex: 1,
    width: '100%',
  },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingHeart: {
    position: 'absolute',
    right: 24,
    bottom: 120,
  },
  floatingHeartText: {
    fontSize: 36,
  },
  levelUpBannerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 50,
  },
  callJoinRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  callJoinBtnStream: {
    borderRadius: 18,
    overflow: 'hidden',
  },
  callJoinGradStream: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 18,
  },
  callJoinTextStream: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700' as const,
  },
});
