
import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  FlatList, Dimensions, StatusBar, Animated, Image, ImageBackground, ActivityIndicator, Alert, AppState, Keyboard, BackHandler,
} from 'react-native';
import { useSafeAreaInsets, initialWindowMetrics } from 'react-native-safe-area-context';
import { useNavigation, useRoute, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import {
  X, Mic, MicOff, Gift, Users,
  Music, Crown, Plus, LogIn,
  Lock, Unlock, UserMinus, Share2, Gamepad2, Smile, Diamond, Copy, PhoneOff,
} from 'lucide-react-native';
import ChatInput from '../components/ChatInput';
import Colors from '../constants/colors';
import { mockPartyRooms, currentUser as mockCurrentUser, mockUsers } from '../mocks/data';
import GiftBox3D from '../components/GiftBox3D';
import GiftPanel from '../components/GiftPanel';
import UserProfilePopup from '../components/UserProfilePopup';
import GlobalGiftBanner from '../components/GlobalGiftBanner';
import CashbackBanner from '../components/CashbackBanner';
import CashbackBagComponent from '../components/CashbackBag';
import LevelBadge from '../components/LevelBadge';
import { ChatMessage, Seat, Gift as GiftType, User, GlobalGiftHeadline, MuteRecord, BlacklistRecord, AdminRecord, CashbackBag, CashbackGift, PartyRoom } from '../types';
import ModerationPanel, { AgentActivationPayload } from '../components/ModerationPanel';
import CoupleGiftBanner, { CoupleGiftData } from '../components/CoupleGiftBanner';
import { useZegoCloud } from '../providers/ZegoCloudProvider';
import { useAuth } from '../providers/AuthProvider';
import { useFrame } from '../providers/FrameProvider';
import ZegoPrebuiltAudioRoom from '../components/ZegoPrebuiltAudioRoom';
import {
  createPartyRoom,
  fetchPartyRoom,
  getCurrentUser,
  joinPartyRoom,
  kickPartyRoomMember,
  leavePartyRoom,
  listOwnedFrames,
  listOwnedEntries,
  listOwnedThemes,
  mapApiPartyRoomToPartyRoom,
  mapOwnedFrameToAvatarFrame,
  equipFrameOnProfile,
  equipEntryOnProfile,
  resolveEquippedThemeImageUrl,
  sendRoomGift as sendRoomGiftApi,
  settleTeenPattiRound as settleTeenPattiRoundApi,
} from '../lib/api';
import { getEquippedThemeUrl, setEquippedThemeUrl } from '../lib/equipped-theme-storage';
import { resolveMediaUrl } from '../lib/config';
import { copyText } from '../lib/clipboard';
import { getGiftSvgaUrl, getGiftSoundUrl } from '../lib/gift-assets';
import { setZegoMicEnabled } from '../utils/zego-media-control';
import {
  ensureMicrophonePermission,
  getMicrophonePermissionStatus,
  openAppSettings,
} from '../utils/zego-permissions';
import { sanitizeZegoId } from '../utils/zego-ids';
import { isZegoNativeModuleLinked } from '../utils/zego-native';
import {
  mapZegoMessageToChatMessage,
  resolveAppUserIdFromZegoUid,
  sendZegoRoomMessage,
  subscribeZegoRoomChat,
} from '../utils/zego-room-chat';
import {
  parseRoomGiftMessage,
  sendZegoRoomGift,
  type RoomGiftPayload,
} from '../utils/zego-room-gifts';
import {
  parseRoomEmojiMessage,
  sendZegoRoomEmoji,
  type RoomEmojiPayload,
} from '../utils/zego-room-emojis';
import {
  parseRoomFrameMessage,
  sendZegoRoomFrame,
} from '../utils/zego-room-frame';
import {
  parseRoomThemeMessage,
  sendZegoRoomTheme,
} from '../utils/zego-room-theme';
import {
  parseRoomEntryMessage,
  sendZegoRoomEntry,
  type RoomEntryPayload,
} from '../utils/zego-room-entry';
import {
  parseRoomKickMessage,
  sendZegoRoomKick,
} from '../utils/zego-room-kick';
import {
  parseRoomEndMessage,
  sendZegoRoomEnd,
} from '../utils/zego-room-end';
import {
  parseRoomTeenPattiMessage,
  sendZegoRoomTeenPattiRound,
  sendZegoRoomTeenPattiWin,
} from '../utils/zego-room-teen-patti';
import type { TeenPattiSyncedRound } from '../utils/teen-patti-engine';
import { normalizeTeenPattiRound } from '../utils/teen-patti-engine';
import TeenPattiGame, { type TeenPattiSettlePayload } from '../components/TeenPattiGame';
import Lucky7Game from '../components/Lucky7Game';
import TeenPattiWinBanner, { TeenPattiWinEvent } from '../components/TeenPattiWinBanner';
import TeenPattiResultBanner from '../components/TeenPattiResultBanner';
import GamePanel from '../components/GamePanel';
import EmojiPanel from '../components/EmojiPanel';
import SeatEmojiDisplay from '../components/SeatEmojiDisplay';
import AudioPlayerPanel from '../components/AudioPlayerPanel';
import ShareToFriendModal from '../components/ShareToFriendModal';
import { EmojiSticker } from '../types';
import AvatarWithFrame from '../components/AvatarWithFrame';
import FullScreenGiftAnimation from '../components/FullScreenGiftAnimation';
import EntryEffectAnimation from '../components/EntryEffectAnimation';
import type { JoinRegistrationData } from '../components/JoinRoomForm';
import type { RootStackParamList } from '../types/navigation';

type AudioRoomNavigation = NativeStackNavigationProp<RootStackParamList, 'AudioRoom'>;
type AudioRoomRoute = RouteProp<RootStackParamList, 'AudioRoom'>;

const { width, height: windowHeight } = Dimensions.get('window');

const formatDiamonds = (n: number): string => {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
};

function buildDefaultJoinData(user: User): JoinRegistrationData {
  return {
    nickname: user.name.split(' ')[0] || user.name,
    gender: user.gender,
    preferredSeat: 'auto',
    micEnabled: false,
    agreeRules: true,
  };
}

const SPEAKING_LEVEL_THRESHOLD = 5;
const SEAT_FRAME_COLORS = ['#FF2D55', '#FF6B8A'] as const;

function mergeRoomFrameUrls(room: PartyRoom, frameUrls: Record<string, string>): PartyRoom {
  const mergeUser = (user: User): User => {
    const frameUrl = frameUrls[user.id]?.trim() || user.frameUrl?.trim() || '';
    return frameUrl ? { ...user, frameUrl } : user;
  };

  return {
    ...room,
    host: room.host ? mergeUser(room.host) : room.host,
    seats: room.seats.map((seat) =>
      seat.user ? { ...seat, user: mergeUser(seat.user) } : seat,
    ),
  };
}

function mergeRoomThemeUrl(room: PartyRoom, themeUrl: string): PartyRoom {
  const trimmed = resolveMediaUrl(themeUrl);
  if (!trimmed) return room;

  return {
    ...room,
    host: room.host ? { ...room.host, themeUrl: trimmed } : room.host,
    seats: room.seats.map((seat, index) =>
      index === 0 && seat.user
        ? { ...seat, user: { ...seat.user, themeUrl: trimmed } }
        : seat,
    ),
  };
}

function SpeakingSeatRing({
  active,
  size,
  children,
}: {
  active: boolean;
  size: number;
  children: React.ReactNode;
}) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 350, useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 0, duration: 350, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, pulse]);

  const ringSize = size + 8;

  return (
    <Animated.View
      style={[
        styles.seatAvatarWrap,
        {
          width: ringSize,
          height: ringSize,
          borderRadius: ringSize / 2,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#34C759',
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 0 },
          elevation: active ? 8 : 0,
          borderWidth: active
            ? pulse.interpolate({ inputRange: [0, 1], outputRange: [2, 4] })
            : 2,
          borderColor: active
            ? pulse.interpolate({
              inputRange: [0, 1],
              outputRange: ['rgba(52,199,89,0.55)', '#34C759'],
            })
            : 'transparent',
          shadowOpacity: active
            ? pulse.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.9] })
            : 0,
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

interface SeatEmojiAnimation {
  id: string;
  emoji: EmojiSticker;
}

const SEAT_EMOJI_DURATION_MS = 4500;

function resolveSenderSeatIndex(
  senderUserId: string,
  seats: Seat[],
  fallbackSeatIndex?: number,
): number | null {
  const seatedMatch = seats.find(seat => seat.user?.id === senderUserId);
  if (seatedMatch) return seatedMatch.index;

  if (
    typeof fallbackSeatIndex === 'number'
    && fallbackSeatIndex >= 0
    && fallbackSeatIndex < seats.length
    && seats[fallbackSeatIndex]?.user?.id === senderUserId
  ) {
    return fallbackSeatIndex;
  }

  return null;
}

interface FloatingEmoji {
  id: string;
  emoji: string;
  seatIndex: number;
  animY: Animated.Value;
  animX: Animated.Value;
  opacity: Animated.Value;
  scale: Animated.Value;
  rotation: Animated.Value;
}

export default function AudioRoomScreen() {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0);
  const navigation = useNavigation<AudioRoomNavigation>();
  const route = useRoute<AudioRoomRoute>();
  const { user: authUser, updateLocalUser } = useAuth();
  const { equippedFrame, equipFrame } = useFrame();
  const currentUser: User = useMemo(() => {
    if (!authUser) return mockCurrentUser;
    return {
      id: authUser.id,
      name: authUser.name,
      avatar: authUser.avatar,
      level: authUser.level,
      gender: authUser.gender,
      isVip: authUser.isVip,
      vipLevel: authUser.vipLevel,
      coins: authUser.coins,
      diamonds: authUser.diamonds,
      followers: authUser.followers,
      following: authUser.following,
      friends: authUser.friends,
      visitors: authUser.visitors,
      bio: authUser.bio,
      frameUrl: authUser.frameUrl,
      themeUrl: authUser.themeUrl,
      entryEffect: authUser.entryEffect,
      isAgency: authUser.isAgency,
      agencyName: authUser.agencyName,
      specialId: authUser.specialId,
    };
  }, [authUser]);

  const createMode = route.params?.create === true;
  const paramId = route.params?.id;
  const createName = route.params?.name?.trim() ?? '';
  const createType = route.params?.type ?? 'audio';
  const createPrivate = route.params?.isPrivate ?? false;

  const [appliedRoomThemeUrl, setAppliedRoomThemeUrl] = useState('');
  const [remoteFrameUrls, setRemoteFrameUrls] = useState<Record<string, string>>({});
  const appliedRoomThemeUrlRef = useRef('');
  const lastBroadcastThemeUrlRef = useRef('');
  const lastBroadcastEntryUrlRef = useRef('');
  const hasBroadcastEntryRef = useRef(false);
  const authUserRef = useRef(authUser);
  authUserRef.current = authUser;
  const [room, setRoom] = useState<PartyRoom>(mockPartyRooms[0]);
  const [roomId, setRoomId] = useState<string | null>(paramId ?? null);
  const [roomLoading, setRoomLoading] = useState<boolean>(createMode || !!paramId);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [isApiRoom, setIsApiRoom] = useState<boolean>(false);
  const [zegoRole, setZegoRole] = useState<'host' | 'audience' | 'cohost'>('audience');
  const [message, setMessage] = useState<string>('');
  const [keyboardHeight, setKeyboardHeight] = useState<number>(0);
  const [isChatInputFocused, setIsChatInputFocused] = useState<boolean>(false);
  const [showGifts, setShowGifts] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [showUserPopup, setShowUserPopup] = useState<boolean>(false);
  const [giftTargetUser, setGiftTargetUser] = useState<User | null>(null);
  const [giftTargetUsers, setGiftTargetUsers] = useState<User[]>([]);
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
  const [userCoins, setUserCoins] = useState<number>(authUser?.coins ?? mockCurrentUser.coins);
  const [teenPattiWins, setTeenPattiWins] = useState<TeenPattiWinEvent[]>([]);
  const [teenPattiSyncedRound, setTeenPattiSyncedRound] = useState<TeenPattiSyncedRound | null>(null);
  const teenPattiRoundIdRef = useRef<string | null>(null);
  const [gamePanelVisible, setGamePanelVisible] = useState<boolean>(false);

  const [floatingEmojis, setFloatingEmojis] = useState<FloatingEmoji[]>([]);
  const [showEmojiPanel, setShowEmojiPanel] = useState<boolean>(false);
  const [seatEmojiAnimations, setSeatEmojiAnimations] = useState<Record<number, SeatEmojiAnimation>>({});
  const seatEmojiTimersRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const [showAudioPlayer, setShowAudioPlayer] = useState<boolean>(false);
  const [lockedSeats, setLockedSeats] = useState<Record<number, boolean>>({});
  const [hostMutedUsers, setHostMutedUsers] = useState<Record<string, boolean>>({});
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [fullScreenGift, setFullScreenGift] = useState<{ icon: string; name: string; sender: string; count: number; pngUrl?: string; svgaUrl?: string; animationFileName?: string; soundUrl?: string } | null>(null);
  const [entryEffectAnimation, setEntryEffectAnimation] = useState<{ userName: string; entryEffectUrl: string } | null>(null);
  const [seatActionIndex, setSeatActionIndex] = useState<number | null>(null);
  const [seatDiamonds, setSeatDiamonds] = useState<Record<string, number>>({});
  const [hasJoined, setHasJoined] = useState<boolean>(false);
  const [joinData, setJoinData] = useState<JoinRegistrationData | null>(null);
  const [micPermissionGranted, setMicPermissionGranted] = useState<boolean>(
    getMicrophonePermissionStatus() === 'authorized',
  );
  const [micPermissionBlocked, setMicPermissionBlocked] = useState<boolean>(
    getMicrophonePermissionStatus() === 'denied' || getMicrophonePermissionStatus() === 'restricted',
  );
  const [isLeaving, setIsLeaving] = useState<boolean>(false);
  const [speakingUserIds, setSpeakingUserIds] = useState<Record<string, boolean>>({});
  const hostSeatRef = useRef<View>(null);
  const hostSeatCenterRef = useRef<{ x: number; y: number }>({ x: width / 2, y: 280 });
  const chatListRef = useRef<FlatList>(null);
  const autoJoinRoomIdRef = useRef<string | null>(null);
  const roomSeatsRef = useRef(room.seats);
  const roomRef = useRef(room);
  const seenChatMessageIdsRef = useRef<Set<string>>(new Set());
  roomSeatsRef.current = room.seats;
  roomRef.current = room;

  const [_localHeadline, setLocalHeadline] = useState<GlobalGiftHeadline | null>(null);
  const localHeadlineTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshRoomTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshRoomMembersRef = useRef<(() => Promise<void>) | null>(null);
  const handleRoomClosedRef = useRef<((message: string) => void) | null>(null);
  const applyEmojiEffectsRef = useRef<(payload: RoomEmojiPayload, sender: { userId: string; userName: string; userLevel: number }, messageId: string) => void>(() => {});
  const syncEquippedFrameRef = useRef<() => Promise<void>>(async () => {});
  const syncEquippedEntryRef = useRef<() => Promise<void>>(async () => {});

  const { isConfigured: isZegoReady, requestToken, joinRoom, leaveRoom, updateRoomUserCount } = useZegoCloud();

  const applyUserFrameUrl = useCallback((userId: string, frameUrl: string) => {
    const trimmed = frameUrl.trim();
    if (!trimmed) return;

    setRemoteFrameUrls((prev) => ({ ...prev, [userId]: trimmed }));
    setRoom((prev) => ({
      ...prev,
      host: prev.host?.id === userId ? { ...prev.host, frameUrl: trimmed } : prev.host,
      seats: prev.seats.map((seat) =>
        seat.user?.id === userId ? { ...seat, user: { ...seat.user, frameUrl: trimmed } } : seat,
      ),
    }));
  }, []);

  const applyHostThemeUrl = useCallback((themeUrl: string) => {
    const trimmed = resolveMediaUrl(themeUrl);
    if (!trimmed || trimmed === appliedRoomThemeUrlRef.current) return;

    appliedRoomThemeUrlRef.current = trimmed;
    setAppliedRoomThemeUrl(trimmed);
    setRoom((prev) => mergeRoomThemeUrl(prev, trimmed));
  }, []);

  const resolveSeatFrameUrl = useCallback((user: User, isSelf: boolean) => {
    const remote = remoteFrameUrls[user.id]?.trim();
    if (remote) return remote;
    if (user.frameUrl?.trim()) return user.frameUrl.trim();
    if (isSelf) {
      return (
        equippedFrame?.animationFile?.url?.trim()
        || authUser?.frameUrl?.trim()
        || currentUser.frameUrl?.trim()
        || ''
      );
    }
    return '';
  }, [remoteFrameUrls, equippedFrame, authUser?.frameUrl, currentUser.frameUrl]);

  const syncEquippedFrame = useCallback(async () => {
    if (!authUser || !hasJoined) return;

    let frameUrl = '';
    let equippedFrameId: string | null = null;

    try {
      const owned = await listOwnedFrames();
      frameUrl = owned.frameUrl?.trim() || '';
      equippedFrameId = owned.equippedFrameId;

      if (equippedFrameId && !frameUrl) {
        const result = await equipFrameOnProfile(equippedFrameId);
        frameUrl = result.frameUrl?.trim() || '';
      }

      if (equippedFrameId && frameUrl) {
        const equippedItem = owned.items.find((item) => item.frameId === equippedFrameId);
        if (equippedItem) {
          equipFrame(mapOwnedFrameToAvatarFrame(equippedItem, equippedFrameId));
        }
        await updateLocalUser({ frameUrl });
      }
    } catch {
      // Fall back to local equipped frame below.
    }

    if (!frameUrl) {
      frameUrl = equippedFrame?.animationFile?.url?.trim() || authUser.frameUrl?.trim() || '';
    }

    if (!frameUrl) return;

    applyUserFrameUrl(currentUser.id, frameUrl);

    try {
      await sendZegoRoomFrame({ v: 1, userId: currentUser.id, frameUrl });
    } catch (err) {
      console.log('[AudioRoom] Frame broadcast failed:', err);
    }
  }, [
    authUser,
    hasJoined,
    equippedFrame,
    applyUserFrameUrl,
    currentUser.id,
    equipFrame,
    updateLocalUser,
  ]);

  syncEquippedFrameRef.current = syncEquippedFrame;

  const applyEntryEffect = useCallback((payload: RoomEntryPayload) => {
    const entryEffectUrl = resolveMediaUrl(payload.entryEffectUrl);
    if (!entryEffectUrl) return;

    setEntryEffectAnimation({
      userName: payload.userName?.trim() || 'Guest',
      entryEffectUrl,
    });
  }, []);

  const syncEquippedEntry = useCallback(async () => {
    if (!authUser || !hasJoined || hasBroadcastEntryRef.current) return;

    let entryEffectUrl = '';
    let equippedEntryId: string | null = null;

    try {
      const owned = await listOwnedEntries();
      entryEffectUrl = owned.entryEffectUrl?.trim() || '';
      equippedEntryId = owned.equippedEntryId;

      if (equippedEntryId && !entryEffectUrl) {
        const result = await equipEntryOnProfile(equippedEntryId);
        entryEffectUrl = result.entryEffectUrl?.trim() || '';
      }

      if (equippedEntryId && entryEffectUrl) {
        await updateLocalUser({
          entryEffectUrl,
          equippedEntryId,
        });
      }
    } catch {
      // Fall back to local equipped entry below.
    }

    if (!entryEffectUrl) {
      entryEffectUrl = authUser.entryEffectUrl?.trim() || '';
    }

    const resolved = resolveMediaUrl(entryEffectUrl);
    if (!resolved || resolved === lastBroadcastEntryUrlRef.current) return;

    lastBroadcastEntryUrlRef.current = resolved;
    hasBroadcastEntryRef.current = true;

    try {
      await sendZegoRoomEntry({
        v: 1,
        userId: currentUser.id,
        userName: currentUser.name,
        entryEffectUrl: resolved,
      });
    } catch (err) {
      hasBroadcastEntryRef.current = false;
      lastBroadcastEntryUrlRef.current = '';
      console.log('[AudioRoom] Entry effect broadcast failed:', err);
    }
  }, [
    authUser,
    hasJoined,
    currentUser.id,
    currentUser.name,
    updateLocalUser,
  ]);

  syncEquippedEntryRef.current = syncEquippedEntry;

  const refreshRoomMembers = useCallback(async () => {
    if (!roomId || !isApiRoom) return;
    try {
      const fetched = await fetchPartyRoom(roomId);
      if (fetched.status === 'ended') {
        handleRoomClosedRef.current?.('The host left. This room has ended.');
        return;
      }
      setRoom(mergeRoomThemeUrl(
        mergeRoomFrameUrls(mapApiPartyRoomToPartyRoom(fetched), remoteFrameUrls),
        appliedRoomThemeUrlRef.current,
      ));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Room refresh failed';
      console.log('[AudioRoom] Failed to refresh room members:', message);
    }
  }, [roomId, isApiRoom, remoteFrameUrls]);

  const applyPartyRoomFromApi = useCallback((doc: Parameters<typeof mapApiPartyRoomToPartyRoom>[0]) => {
    setRoom(mergeRoomThemeUrl(
      mergeRoomFrameUrls(mapApiPartyRoomToPartyRoom(doc), remoteFrameUrls),
      appliedRoomThemeUrlRef.current,
    ));
  }, [remoteFrameUrls]);

  refreshRoomMembersRef.current = refreshRoomMembers;

  const scheduleRoomMembersRefresh = useCallback(() => {
    if (refreshRoomTimerRef.current) {
      clearTimeout(refreshRoomTimerRef.current);
    }
    refreshRoomTimerRef.current = setTimeout(() => {
      void refreshRoomMembers();
    }, 400);
  }, [refreshRoomMembers]);

  const handleZegoUserCountChanged = useCallback((count: number) => {
    updateRoomUserCount(count);
    scheduleRoomMembersRefresh();
    void syncEquippedFrameRef.current();
  }, [updateRoomUserCount, scheduleRoomMembersRefresh]);

  useEffect(() => {
    if (!hasJoined || !isApiRoom || !roomId) return;

    void refreshRoomMembers();
    const interval = setInterval(() => {
      void refreshRoomMembers();
    }, 10000);

    return () => {
      clearInterval(interval);
      if (refreshRoomTimerRef.current) {
        clearTimeout(refreshRoomTimerRef.current);
      }
    };
  }, [hasJoined, isApiRoom, roomId, refreshRoomMembers]);

  const refreshMicPermission = useCallback(async () => {
    const result = await ensureMicrophonePermission();
    setMicPermissionGranted(result.granted);
    setMicPermissionBlocked(result.blocked);
    return result;
  }, []);

  useEffect(() => {
    void refreshMicPermission();
  }, [refreshMicPermission]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        const status = getMicrophonePermissionStatus();
        setMicPermissionGranted(status === 'authorized');
        setMicPermissionBlocked(status === 'denied' || status === 'restricted');
      }
    });
    return () => subscription.remove();
  }, []);

  const promptMicPermission = useCallback((blocked: boolean) => {
    if (blocked) {
      Alert.alert(
        'Microphone access blocked',
        'Allow microphone access in Settings to speak in this audio room.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Settings', onPress: openAppSettings },
        ],
      );
      return;
    }
    Alert.alert(
      'Microphone access needed',
      'Allow microphone access so others can hear you in the room.',
      [{ text: 'OK' }],
    );
  }, []);

  const handleRequestMicPermission = useCallback(async () => {
    const result = await refreshMicPermission();
    if (!result.granted) {
      promptMicPermission(result.blocked);
    }
    return result.granted;
  }, [refreshMicPermission, promptMicPermission]);

  useEffect(() => {
    let cancelled = false;

    async function initRoom() {
      setRoomLoading(true);
      setRoomError(null);

      try {
        if (createMode) {
          if (!createName) {
            setRoomError('Room name is required');
            return;
          }
          const created = await createPartyRoom({
            name: createName,
            type: createType,
            isPrivate: createPrivate,
          });
          if (cancelled) return;
          setRoom(mergeRoomThemeUrl(
            mergeRoomFrameUrls(mapApiPartyRoomToPartyRoom(created), remoteFrameUrls),
            appliedRoomThemeUrlRef.current,
          ));
          setRoomId(created.id);
          setIsApiRoom(true);
          setZegoRole('host');
          setIsMuted(false);
          setJoinData(buildDefaultJoinData(currentUser));
          setHasJoined(true);
          void refreshMicPermission();
          console.log('[AudioRoom] Created party room:', created.id);
          return;
        }

        if (paramId) {
          const fetched = await fetchPartyRoom(paramId);
          if (cancelled) return;
          setRoom(mergeRoomThemeUrl(
            mergeRoomFrameUrls(mapApiPartyRoomToPartyRoom(fetched), remoteFrameUrls),
            appliedRoomThemeUrlRef.current,
          ));
          setRoomId(fetched.id);
          setIsApiRoom(true);
          const isRoomHost = fetched.host?.id === currentUser.id;
          if (isRoomHost) {
            setZegoRole('host');
            setIsMuted(false);
            setJoinData(buildDefaultJoinData(currentUser));
            setHasJoined(true);
          } else {
            setZegoRole('audience');
          }
          console.log('[AudioRoom] Loaded party room:', fetched.id);
          return;
        }

        const mockRoom = mockPartyRooms.find(r => r.id === paramId) ?? mockPartyRooms[0];
        if (cancelled) return;
        setRoom(mockRoom);
        setRoomId(mockRoom.id);
        setZegoRole(mockRoom.host.id === currentUser.id ? 'host' : 'audience');
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Failed to load room';
        setRoomError(message);
        console.log('[AudioRoom] Room init failed:', message);
      } finally {
        if (!cancelled) {
          setRoomLoading(false);
        }
      }
    }

    void initRoom();
    return () => {
      cancelled = true;
    };
  }, [createMode, paramId, createName, createType, createPrivate, currentUser.id]);

  useEffect(() => {
    if (isZegoReady && roomId && hasJoined) {
      console.log('[ZegoCloud] Audio room initialized securely, requesting token...');
      joinRoom(roomId, 'audio_room', zegoRole);
      let frameBroadcastTimer: ReturnType<typeof setTimeout> | null = null;
      void requestToken(roomId).then((token) => {
        if (token) {
          console.log('[ZegoCloud] Audio room token received, expires:', token.expiresAt);
          frameBroadcastTimer = setTimeout(() => {
            void syncEquippedFrameRef.current();
            void syncEquippedEntryRef.current();
          }, 2000);
        }
      });
      return () => {
        if (frameBroadcastTimer) clearTimeout(frameBroadcastTimer);
        hasBroadcastEntryRef.current = false;
        lastBroadcastEntryUrlRef.current = '';
        leaveRoom();
      };
    } else if (!isZegoReady) {
      console.log('[ZegoCloud] Audio room: ZegoCloud not configured');
    }
    return () => {
      leaveRoom();
    };
  }, [isZegoReady, roomId, hasJoined, zegoRole, requestToken, joinRoom, leaveRoom]);

  const handleForcedLeave = useCallback(async () => {
    if (isLeaving) return;
    setIsLeaving(true);

    try {
      leaveRoom();
      if (roomId && isApiRoom) {
        await leavePartyRoom(roomId).catch(() => {});
      }
      navigation.goBack();
    } finally {
      setIsLeaving(false);
    }
  }, [roomId, isApiRoom, isLeaving, leaveRoom, navigation]);

  const handleRoomClosed = useCallback((message: string) => {
    if (isLeaving) return;
    Alert.alert(
      'Room closed',
      message,
      [{ text: 'OK', onPress: () => { void handleForcedLeave(); } }],
      { cancelable: false },
    );
  }, [handleForcedLeave, isLeaving]);

  handleRoomClosedRef.current = handleRoomClosed;

  const handleLeaveRoom = useCallback(async () => {
    if (isLeaving) return;
    setIsLeaving(true);

    const isHostLeaving = room.host?.id === currentUser.id || zegoRole === 'host';

    try {
      if (roomId && isApiRoom && hasJoined) {
        try {
          await leavePartyRoom(roomId);
          console.log('[AudioRoom] POST /api/party-rooms/:id/leave', roomId);

          if (isHostLeaving) {
            try {
              await sendZegoRoomEnd({
                v: 1,
                roomId,
                hostName: currentUser.name,
              });
              await new Promise((resolve) => setTimeout(resolve, 250));
            } catch (err) {
              console.log('[AudioRoom] Room end broadcast failed:', err);
            }
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Failed to leave room';
          console.log('[AudioRoom] Leave room API failed:', message);
          Alert.alert('Leave failed', message);
          return;
        }
      }
      leaveRoom();
      navigation.goBack();
    } finally {
      setIsLeaving(false);
    }
  }, [roomId, hasJoined, isApiRoom, isLeaving, leaveRoom, navigation, room.host?.id, currentUser.id, currentUser.name, zegoRole]);

  const handleToggleMic = useCallback(async () => {
    if (isMuted) {
      const result = await refreshMicPermission();
      if (!result.granted) {
        promptMicPermission(result.blocked);
        return;
      }
      setIsMuted(false);
      setZegoMicEnabled(currentUser.id, true);
      return;
    }
    setIsMuted(true);
    setZegoMicEnabled(currentUser.id, false);
  }, [isMuted, currentUser.id, refreshMicPermission, promptMicPermission]);

  const handleCopyRoomId = useCallback(() => {
    if (!roomId) return;
    copyText(roomId, 'Room ID copied to clipboard');
  }, [roomId]);

  const defaultBackgroundColors = ['#1A0A30', '#0D0D2B', '#0B0B1A'] as [string, string, string];
  const currentUserRole: 'host' | 'admin' | 'user' =
    room.host?.id === currentUser.id
      ? 'host'
      : (admins ?? []).some(a => a.userId === currentUser.id)
        ? 'admin'
        : 'user';
  const isRoomHost =
    zegoRole === 'host' ||
    currentUserRole === 'host' ||
    room.seats[0]?.user?.id === currentUser.id;

  const syncHostTheme = useCallback(async () => {
    if (!authUserRef.current || !isRoomHost) return;

    let resolved = resolveMediaUrl(await getEquippedThemeUrl());
    let equippedThemeId: string | null | undefined;

    try {
      const owned = await listOwnedThemes();
      const fromOwned = resolveEquippedThemeImageUrl({
        themeUrl: owned.themeUrl,
        equippedThemeId: owned.equippedThemeId,
        ownedItems: owned.items,
      });
      if (fromOwned) {
        resolved = fromOwned;
        equippedThemeId = owned.equippedThemeId;
      }
    } catch {
      // Fall back to profile below.
    }

    if (!resolved) {
      try {
        const me = await getCurrentUser();
        resolved = resolveEquippedThemeImageUrl({
          themeUrl: me.themeUrl,
          equippedThemeId: me.equippedThemeId,
        });
        equippedThemeId = me.equippedThemeId;
      } catch {
        // Keep stored URL if available.
      }
    }

    if (!resolved) return;

    applyHostThemeUrl(resolved);
    await setEquippedThemeUrl(resolved);

    const currentTheme = resolveMediaUrl(authUserRef.current.themeUrl);
    if (resolved !== currentTheme) {
      await updateLocalUser({
        themeUrl: resolved,
        equippedThemeId: equippedThemeId ?? undefined,
      });
    }

    if (!hasJoined || resolved === lastBroadcastThemeUrlRef.current) return;

    lastBroadcastThemeUrlRef.current = resolved;
    try {
      await sendZegoRoomTheme({ v: 1, userId: currentUser.id, themeUrl: resolved });
    } catch (err) {
      console.log('[AudioRoom] Theme broadcast failed:', err);
    }
  }, [isRoomHost, hasJoined, currentUser.id, updateLocalUser, applyHostThemeUrl]);

  useFocusEffect(
    useCallback(() => {
      void syncHostTheme();
      void syncEquippedFrame();
      void syncEquippedEntry();
    }, [syncHostTheme, syncEquippedFrame, syncEquippedEntry]),
  );

  useEffect(() => {
    if (!hasJoined) return;
    void syncEquippedFrame();
    void syncEquippedEntry();
  }, [hasJoined, syncEquippedFrame, syncEquippedEntry]);

  useEffect(() => {
    if (!hasJoined) return;
    void syncHostTheme();
  }, [hasJoined, syncHostTheme]);

  /** Host's equipped theme — visible to everyone in the room (host and guests). */
  const roomThemeUrl = useMemo(() => {
    const fromApplied = resolveMediaUrl(appliedRoomThemeUrl);
    if (fromApplied) return fromApplied;

    const fromHost = resolveMediaUrl(room.host?.themeUrl);
    if (fromHost) return fromHost;

    const fromHostSeat = resolveMediaUrl(room.seats[0]?.user?.themeUrl);
    if (fromHostSeat) return fromHostSeat;

    if (isRoomHost) {
      return resolveMediaUrl(authUser?.themeUrl ?? currentUser.themeUrl);
    }

    return '';
  }, [
    appliedRoomThemeUrl,
    room.host?.themeUrl,
    room.seats,
    isRoomHost,
    authUser?.themeUrl,
    currentUser.themeUrl,
  ]);

  const hostSeatUser = room.seats[0]?.user ?? null;
  const hostFrameUrl = useMemo(
    () => (hostSeatUser ? resolveSeatFrameUrl(hostSeatUser, hostSeatUser.id === currentUser.id) : ''),
    [hostSeatUser, resolveSeatFrameUrl, currentUser.id],
  );
  const isTeenPattiRoundLeader = currentUserRole === 'host';

  const handleTeenPattiRoundCreated = useCallback(async (round: TeenPattiSyncedRound) => {
    const normalized = normalizeTeenPattiRound(round);
    teenPattiRoundIdRef.current = normalized.roundId;
    setTeenPattiSyncedRound(normalized);
    if (!hasJoined) return;
    try {
      await sendZegoRoomTeenPattiRound(normalized);
    } catch (err) {
      console.log('[AudioRoom] Failed to broadcast Teen Patti round:', err);
    }
  }, [hasJoined]);

  const handleTeenPattiWinBroadcast = useCallback(async (coinsWon: number) => {
    if (!hasJoined || coinsWon <= 0) return;
    try {
      await sendZegoRoomTeenPattiWin({
        userId: currentUser.id,
        userName: currentUser.name,
        userAvatar: currentUser.avatar,
        coinsWon,
        timestamp: Date.now(),
      });
    } catch (err) {
      console.log('[AudioRoom] Failed to broadcast Teen Patti win:', err);
    }
  }, [hasJoined, currentUser.id, currentUser.name, currentUser.avatar]);

  const handleTeenPattiRoundSettle = useCallback(async (payload: TeenPattiSettlePayload) => {
    if (!authUser) {
      setUserCoins(prev => prev + payload.netCoins);
      return;
    }

    try {
      const result = await settleTeenPattiRoundApi({
        roundId: payload.roundId,
        roomId: roomId ?? undefined,
        totalBet: payload.totalBet,
        coinsWon: payload.coinsWon,
        winner: payload.winner,
      });
      await updateLocalUser({ coins: result.coins });
      setUserCoins(result.coins);
      console.log(
        '[AudioRoom] Teen Patti settled:',
        payload.roundId,
        'net:',
        result.netCoins,
        'balance:',
        result.coins,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to settle Teen Patti round';
      Alert.alert('Balance update failed', message);
      throw err;
    }
  }, [authUser, roomId, updateLocalUser]);

  useEffect(() => {
    setUserCoins(currentUser.coins);
  }, [currentUser.coins, currentUser.id]);

  const teenPattiRoomSync = useMemo(() => ({
    enabled: hasJoined,
    isRoundLeader: isTeenPattiRoundLeader,
    syncedRound: teenPattiSyncedRound,
    onRoundCreated: handleTeenPattiRoundCreated,
    onWinBroadcast: handleTeenPattiWinBroadcast,
  }), [
    hasJoined,
    isTeenPattiRoundLeader,
    teenPattiSyncedRound,
    handleTeenPattiRoundCreated,
    handleTeenPattiWinBroadcast,
  ]);

  const joinedMembers = useMemo(() => {
    if (room.members?.length) {
      return room.members;
    }
    const users: User[] = [];
    const seen = new Set<string>();
    if (room.host?.id) {
      users.push(room.host);
      seen.add(room.host.id);
    }
    for (const seat of room.seats) {
      if (seat.user && !seen.has(seat.user.id)) {
        users.push(seat.user);
        seen.add(seat.user.id);
      }
    }
    return users;
  }, [room.members, room.host, room.seats]);

  useEffect(() => {
    if (chatMessages.length > 0) {
      setTimeout(() => {
        chatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [chatMessages.length]);

  useEffect(() => {
    const handleKeyboardShow = (e: { endCoordinates: { height: number } }) => {
      setKeyboardHeight(e?.endCoordinates?.height ?? 0);
      chatListRef.current?.scrollToEnd({ animated: true });
    };
    const handleKeyboardHide = () => {
      setKeyboardHeight(0);
      setIsChatInputFocused(false);
    };

    const showSub = Keyboard.addListener('keyboardDidShow', handleKeyboardShow);
    const hideSub = Keyboard.addListener('keyboardDidHide', handleKeyboardHide);

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const dismissChatInput = useCallback(() => {
    Keyboard.dismiss();
    setIsChatInputFocused(false);
    setKeyboardHeight(0);
  }, []);

  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        if (isChatInputFocused || keyboardHeight > 0) {
          dismissChatInput();
          return true;
        }
        return false;
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
      return () => subscription.remove();
    }, [isChatInputFocused, keyboardHeight, dismissChatInput]),
  );

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (!isChatInputFocused && keyboardHeight <= 0) {
        return;
      }
      e.preventDefault();
      dismissChatInput();
    });
    return unsubscribe;
  }, [navigation, isChatInputFocused, keyboardHeight, dismissChatInput]);

  const handleSendMessage = useCallback(async () => {
    const text = message.trim();
    if (!text || !hasJoined) return;

    try {
      await sendZegoRoomMessage(text);
      setMessage('');
      setIsChatInputFocused(false);
      Keyboard.dismiss();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Could not send message';
      console.log('[AudioRoom] Zego chat send failed:', errorMessage);
      Alert.alert('Message failed', errorMessage);
    }
  }, [message, hasJoined]);

  const handleJoinRoom = useCallback(async (data: JoinRegistrationData) => {
    console.log('[AudioRoom] User registered & joined room:', data);
    setJoinData(data);

    let micAllowed = !data.micEnabled;
    if (data.micEnabled) {
      const result = await refreshMicPermission();
      micAllowed = result.granted;
      if (!micAllowed) {
        promptMicPermission(result.blocked);
      }
    }

    setIsMuted(!micAllowed);
    setZegoMicEnabled(currentUser.id, micAllowed);

    if (roomId && isApiRoom && zegoRole !== 'host') {
      try {
        const updated = await joinPartyRoom(roomId);
        applyPartyRoomFromApi(updated);
        setZegoRole('cohost');
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to join room';
        autoJoinRoomIdRef.current = null;
        Alert.alert('Join failed', message);
        return;
      }
    }

    setHasJoined(true);
    const welcomeMsg: ChatMessage = {
      id: `c_welcome_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `\uD83C\uDF89 Welcome ${data.nickname}! You\u2019re now in ${room.name}. Tap a seat to sit down and chat.`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, welcomeMsg]);
  }, [room.name, roomId, zegoRole, isApiRoom, currentUser, refreshMicPermission, promptMicPermission]);

  useEffect(() => {
    if (roomLoading || roomError || hasJoined || !roomId) return;
    if (autoJoinRoomIdRef.current === roomId) return;
    autoJoinRoomIdRef.current = roomId;
    void handleJoinRoom(buildDefaultJoinData(currentUser));
  }, [roomLoading, roomError, hasJoined, roomId, currentUser, handleJoinRoom]);

  useEffect(() => {
    if (!hasJoined || !isZegoNativeModuleLinked()) return;

    const callbackID = 'audio-room-sound-level';
    const ZegoUIKit = require('@zegocloud/zego-uikit-rn').default as {
      onSoundLevelUpdated: (id: string, cb?: (uid: string, level: number) => void) => void;
    };

    const resolveAppUserId = (zegoUid: string): string | null => {
      if (sanitizeZegoId(currentUser.id) === zegoUid) return currentUser.id;
      for (const seat of roomSeatsRef.current) {
        if (seat.user && sanitizeZegoId(seat.user.id) === zegoUid) {
          return seat.user.id;
        }
      }
      return null;
    };

    ZegoUIKit.onSoundLevelUpdated(callbackID, (zegoUid, soundLevel) => {
      const appUserId = resolveAppUserId(zegoUid);
      if (!appUserId) return;
      const speaking = soundLevel > SPEAKING_LEVEL_THRESHOLD;
      setSpeakingUserIds(prev => {
        if (!!prev[appUserId] === speaking) return prev;
        const next = { ...prev };
        if (speaking) {
          next[appUserId] = true;
        } else {
          delete next[appUserId];
        }
        return next;
      });
    });

    return () => {
      ZegoUIKit.onSoundLevelUpdated(callbackID);
      setSpeakingUserIds({});
    };
  }, [hasJoined, currentUser.id]);

  const applyGiftEffects = useCallback((
    payload: RoomGiftPayload,
    sender: { userId: string; userName: string; userLevel: number; userAvatar?: string },
    messageId: string,
  ) => {
    const activeRoom = roomRef.current;
    const recipients: User[] = payload.recipientIds
      .map(id => roomSeatsRef.current.find(s => s.user?.id === id)?.user)
      .filter((user): user is User => !!user);

    const newMsg: ChatMessage = {
      id: messageId,
      userId: sender.userId,
      userName: sender.userName,
      userLevel: sender.userLevel,
      text: '',
      type: 'gift',
      giftName: payload.giftLabel,
      giftCount: payload.count,
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev.slice(-99), newMsg]);

    const diamondsPerRecipient = payload.price * payload.count;
    if (recipients.length > 0) {
      setSeatDiamonds(prev => {
        const next = { ...prev };
        recipients.forEach(r => {
          next[r.id] = (next[r.id] ?? 0) + diamondsPerRecipient;
        });
        return next;
      });
    } else if (activeRoom.seats[0]?.user) {
      const hostId = activeRoom.seats[0].user.id;
      setSeatDiamonds(prev => ({ ...prev, [hostId]: (prev[hostId] ?? 0) + diamondsPerRecipient }));
    }

    if (payload.category === 'luxury' && payload.price >= 500) {
      const receiverUser = recipients[0] ?? activeRoom.seats[0]?.user;
      const headline: GlobalGiftHeadline = {
        id: `lgh_${messageId}`,
        senderName: sender.userName,
        senderAvatar: sender.userAvatar ?? '',
        senderLevel: sender.userLevel,
        receiverName: receiverUser?.name ?? activeRoom.name,
        receiverAvatar: receiverUser?.avatar ?? activeRoom.coverImage,
        giftName: payload.name,
        giftIcon: payload.icon,
        giftPrice: payload.price,
        giftCount: payload.count,
        roomName: activeRoom.name,
        timestamp: Date.now(),
      };
      setLocalHeadline(headline);
      if (localHeadlineTimer.current) clearTimeout(localHeadlineTimer.current);
      localHeadlineTimer.current = setTimeout(() => setLocalHeadline(null), 6000);
    }

    const totalValue = payload.price * payload.count * Math.max(1, recipients.length);
    if (totalValue >= 1000 || payload.category === 'romantic') {
      const receiverUser = recipients[0] ?? activeRoom.seats[0]?.user;
      const coupleData: CoupleGiftData = {
        id: `cg_${messageId}`,
        senderName: sender.userName,
        senderAvatar: sender.userAvatar ?? '',
        receiverName: receiverUser?.name ?? activeRoom.name,
        receiverAvatar: receiverUser?.avatar ?? activeRoom.coverImage,
        giftName: payload.name,
        giftIcon: payload.icon,
        giftCount: payload.count,
        giftPrice: payload.price,
        totalValue,
      };
      setCoupleGiftData(coupleData);
      setShowCoupleBanner(true);
    }

    setTimeout(() => {
      setFullScreenGift({
        icon: payload.icon,
        name: payload.name,
        sender: sender.userName,
        count: payload.count,
        pngUrl: payload.pngUrl,
        svgaUrl: payload.svgaUrl,
        animationFileName: payload.animationFileName,
        soundUrl: payload.soundUrl,
      });
    }, 400);
  }, []);

  useEffect(() => {
    if (!hasJoined) {
      seenChatMessageIdsRef.current.clear();
      return;
    }

    return subscribeZegoRoomChat((zegoMessages) => {
      const chatBatch: ChatMessage[] = [];

      for (const zegoMsg of zegoMessages) {
        if (!zegoMsg.messageID || seenChatMessageIdsRef.current.has(zegoMsg.messageID)) continue;

        const giftPayload = parseRoomGiftMessage(zegoMsg.message);
        if (giftPayload) {
          seenChatMessageIdsRef.current.add(zegoMsg.messageID);
          const appUserId = resolveAppUserIdFromZegoUid(
            zegoMsg.sender.userID,
            currentUser,
            roomSeatsRef.current,
          );
          const seatedUser = roomSeatsRef.current.find(s => s.user?.id === appUserId)?.user;
          applyGiftEffects(
            giftPayload,
            {
              userId: appUserId,
              userName: zegoMsg.sender.userName || seatedUser?.name || 'Guest',
              userLevel: seatedUser?.level ?? (appUserId === currentUser.id ? currentUser.level : 1),
              userAvatar: seatedUser?.avatar ?? (appUserId === currentUser.id ? currentUser.avatar : undefined),
            },
            zegoMsg.messageID,
          );
          continue;
        }

        const framePayload = parseRoomFrameMessage(zegoMsg.message);
        if (framePayload) {
          seenChatMessageIdsRef.current.add(zegoMsg.messageID);
          applyUserFrameUrl(framePayload.userId, framePayload.frameUrl);
          continue;
        }

        const themePayload = parseRoomThemeMessage(zegoMsg.message);
        if (themePayload) {
          seenChatMessageIdsRef.current.add(zegoMsg.messageID);
          const hostId =
            roomRef.current.host?.id ?? roomRef.current.seats[0]?.user?.id;
          if (hostId && themePayload.userId === hostId) {
            applyHostThemeUrl(themePayload.themeUrl);
          }
          continue;
        }

        const entryPayload = parseRoomEntryMessage(zegoMsg.message);
        if (entryPayload) {
          seenChatMessageIdsRef.current.add(zegoMsg.messageID);
          applyEntryEffect(entryPayload);
          continue;
        }

        const emojiPayload = parseRoomEmojiMessage(zegoMsg.message);
        if (emojiPayload) {
          seenChatMessageIdsRef.current.add(zegoMsg.messageID);
          const appUserId = resolveAppUserIdFromZegoUid(
            zegoMsg.sender.userID,
            currentUser,
            roomSeatsRef.current,
          );
          const seatedUser = roomSeatsRef.current.find(s => s.user?.id === appUserId)?.user;
          applyEmojiEffectsRef.current(
            emojiPayload,
            {
              userId: appUserId,
              userName: zegoMsg.sender.userName || seatedUser?.name || 'Guest',
              userLevel: seatedUser?.level ?? (appUserId === currentUser.id ? currentUser.level : 1),
            },
            zegoMsg.messageID,
          );
          continue;
        }

        const teenPattiPayload = parseRoomTeenPattiMessage(zegoMsg.message);
        if (teenPattiPayload) {
          seenChatMessageIdsRef.current.add(zegoMsg.messageID);
          if (teenPattiPayload.kind === 'round') {
            if (teenPattiPayload.roundId !== teenPattiRoundIdRef.current) {
              teenPattiRoundIdRef.current = teenPattiPayload.roundId;
              setTeenPattiSyncedRound(normalizeTeenPattiRound(teenPattiPayload));
            }
          } else if (teenPattiPayload.coinsWon > 0) {
            setTeenPattiWins(prev => [...prev, {
              id: `tp_win_${zegoMsg.messageID}`,
              userName: teenPattiPayload.userName,
              userAvatar: teenPattiPayload.userAvatar,
              coinsWon: teenPattiPayload.coinsWon,
              timestamp: teenPattiPayload.timestamp || Date.now(),
            }]);
          }
          continue;
        }

        const kickPayload = parseRoomKickMessage(zegoMsg.message);
        if (kickPayload) {
          seenChatMessageIdsRef.current.add(zegoMsg.messageID);
          const sysMsg: ChatMessage = {
            id: `c_kick_${zegoMsg.messageID}`,
            userId: currentUser.id,
            userName: 'System',
            userLevel: 0,
            text: `🚫 ${kickPayload.userName ?? 'A user'} has been removed from the room`,
            type: 'system',
            timestamp: Date.now(),
          };
          setChatMessages((prev) => [...prev, sysMsg]);

          if (kickPayload.userId === currentUser.id) {
            Alert.alert(
              'Removed from room',
              'The host removed you from this audio room.',
              [{ text: 'OK', onPress: () => { void handleForcedLeave(); } }],
              { cancelable: false },
            );
          } else {
            void refreshRoomMembersRef.current?.();
          }
          continue;
        }

        const endPayload = parseRoomEndMessage(zegoMsg.message);
        if (endPayload) {
          seenChatMessageIdsRef.current.add(zegoMsg.messageID);
          const hostName = endPayload.hostName ?? roomRef.current.host?.name ?? 'The host';
          const sysMsg: ChatMessage = {
            id: `c_end_${zegoMsg.messageID}`,
            userId: currentUser.id,
            userName: 'System',
            userLevel: 0,
            text: `👋 ${hostName} left. The room has ended.`,
            type: 'system',
            timestamp: Date.now(),
          };
          setChatMessages((prev) => [...prev, sysMsg]);

          if (roomRef.current.host?.id !== currentUser.id) {
            handleRoomClosedRef.current?.(`${hostName} left. This room has ended.`);
          }
          continue;
        }

        if (!zegoMsg.message?.trim()) continue;
        seenChatMessageIdsRef.current.add(zegoMsg.messageID);
        chatBatch.push(mapZegoMessageToChatMessage(zegoMsg, currentUser, roomSeatsRef.current));
      }

      if (chatBatch.length > 0) {
        setChatMessages(prev => [...prev, ...chatBatch].slice(-100));
      }
    });
  }, [hasJoined, currentUser, applyGiftEffects, handleForcedLeave, applyUserFrameUrl, applyHostThemeUrl, applyEntryEffect]);

  const handleSendGift = useCallback(async (gift: GiftType, count: number) => {
    const recipients: User[] = giftTargetUsers.length > 0
      ? giftTargetUsers
      : (giftTargetUser ? [giftTargetUser] : []);
    const targetName = recipients.length === 0
      ? 'Room'
      : recipients.length === 1
      ? recipients[0].name
      : `${recipients.length} recipients`;
    console.log('Gift sent to', targetName, ':', gift.name, 'x', count);
    const giftLabel = recipients.length > 1
      ? `${gift.name} (×${recipients.length} recipients)`
      : gift.name;
    const totalCost = gift.price * count;

    if (totalCost > currentUser.coins) {
      Alert.alert('Not enough coins', `You need ${totalCost.toLocaleString()} coins to send this gift.`);
      return;
    }

    const giftSvgaUrl = getGiftSvgaUrl(gift);
    const giftSoundUrl = getGiftSoundUrl(gift);

    const payload: RoomGiftPayload = {
      v: 1,
      giftId: gift.id,
      name: gift.name,
      icon: gift.icon,
      count,
      price: gift.price,
      category: gift.category,
      pngUrl: gift.pngUrl,
      svgaUrl: giftSvgaUrl,
      animationFileName: gift.animationFile?.fileName,
      soundUrl: giftSoundUrl,
      recipientIds: recipients.map(r => r.id),
      giftLabel,
    };

    setShowGifts(false);
    setGiftTargetUser(null);
    setGiftTargetUsers([]);

    if (authUser) {
      try {
        const result = await sendRoomGiftApi({
          giftId: gift.id,
          giftPrice: gift.price,
          count,
          receiverIds: recipients.map(r => r.id),
          roomId: roomId ?? undefined,
        });
        await updateLocalUser({ coins: result.coins });
        console.log('[AudioRoom] Gift charged via API:', totalCost, 'coins remaining:', result.coins);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Could not send gift';
        console.log('[AudioRoom] Gift API failed:', errorMessage);
        Alert.alert('Gift failed', errorMessage);
        return;
      }
    }

    try {
      await sendZegoRoomGift(payload);
      console.log('[AudioRoom] Gift broadcast via Zego:', gift.name, 'x', count, 'to', targetName);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Could not broadcast gift animation';
      console.log('[AudioRoom] Zego gift broadcast failed:', errorMessage);
      applyGiftEffects(
        payload,
        {
          userId: currentUser.id,
          userName: currentUser.name,
          userLevel: currentUser.level,
          userAvatar: currentUser.avatar,
        },
        `c_gift_${Date.now()}`,
      );
      if (hasJoined) {
        Alert.alert('Gift sent', 'Your gift was sent, but the animation may not show for everyone.');
      }
    }
  }, [giftTargetUser, giftTargetUsers, currentUser, applyGiftEffects, authUser, updateLocalUser, roomId, hasJoined]);

  const handleUserTap = useCallback((user: User) => {
    setSelectedUser(user);
    setShowUserPopup(true);
    console.log('User tapped:', user.name);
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
      text: `🔇 ${user?.name ?? 'User'} has been muted for ${duration} ${unit}`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
    console.log(`Muted user ${userId} for ${duration} ${unit}`);
  }, [currentUserRole]);

  const resolveRoomUser = useCallback((userId: string): User | undefined => {
    const activeRoom = roomRef.current;
    if (activeRoom.host?.id === userId) return activeRoom.host;
    const seated = roomSeatsRef.current.find((seat) => seat.user?.id === userId)?.user;
    if (seated) return seated;
    return activeRoom.members?.find((member) => member.id === userId)
      ?? mockUsers.find((user) => user.id === userId);
  }, []);

  const handleKickUser = useCallback(async (userId: string) => {
    if (currentUserRole !== 'host') {
      Alert.alert('Not allowed', 'Only the room host can remove users.');
      return;
    }
    if (userId === currentUser.id || userId === room.host.id) {
      return;
    }

    const user = resolveRoomUser(userId);
    const userName = user?.name ?? 'User';

    try {
      if (roomId && isApiRoom) {
        const updated = await kickPartyRoomMember(roomId, userId);
        applyPartyRoomFromApi(updated);
      } else {
        setRoom((prev) => ({
          ...prev,
          seats: prev.seats.map((seat) => (
            seat.user?.id === userId ? { ...seat, user: null } : seat
          )),
          members: prev.members?.filter((member) => member.id !== userId),
          memberCount: Math.max(0, (prev.memberCount ?? 1) - 1),
        }));
      }

      if (hasJoined) {
        await sendZegoRoomKick({ v: 1, userId, userName }).catch((err) => {
          console.log('[AudioRoom] Kick broadcast failed:', err);
        });
      }

      const sysMsg: ChatMessage = {
        id: `c_kick_${Date.now()}`,
        userId: currentUser.id,
        userName: 'System',
        userLevel: 0,
        text: `🚫 ${userName} has been removed from the room`,
        type: 'system',
        timestamp: Date.now(),
      };
      setChatMessages((prev) => [...prev, sysMsg]);
      setShowModeration(false);
      setModerationTarget(null);
      setShowUserPopup(false);
      setSelectedUser(null);
      console.log(`[AudioRoom] Kicked user ${userId}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to remove user';
      Alert.alert('Remove failed', message);
    }
  }, [
    currentUserRole,
    currentUser.id,
    room.host.id,
    roomId,
    isApiRoom,
    hasJoined,
    resolveRoomUser,
  ]);

  const handleKickUserConfirm = useCallback((user: User) => {
    Alert.alert(
      'Remove from room',
      `Remove ${user.name} from this audio room?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => { void handleKickUser(user.id); },
        },
      ],
    );
  }, [handleKickUser]);

  const handleBlacklistUser = useCallback((userId: string) => {
    const user = mockUsers.find(u => u.id === userId);
    if (!user) return;
    const record: BlacklistRecord = {
      userId,
      userName: user.name,
      userAvatar: user.avatar,
      blacklistedBy: currentUser.id,
      timestamp: Date.now(),
    };
    setBlacklistedUsers(prev => [...prev, record]);
    const sysMsg: ChatMessage = {
      id: `c_bl_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `⛔ ${user.name} has been blacklisted`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
    console.log(`Blacklisted user ${userId}`);
  }, []);

  const handleRemoveBlacklist = useCallback((userId: string) => {
    setBlacklistedUsers(prev => prev.filter(b => b.userId !== userId));
    console.log(`Removed blacklist for ${userId}`);
  }, []);

  const handleMakeAdmin = useCallback((userId: string) => {
    const user = mockUsers.find(u => u.id === userId);
    if (!user) return;
    const record: AdminRecord = {
      userId,
      userName: user.name,
      userAvatar: user.avatar,
      assignedBy: currentUser.id,
      timestamp: Date.now(),
    };
    setAdmins(prev => [...prev, record]);
    const sysMsg: ChatMessage = {
      id: `c_admin_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `🛡️ ${user.name} is now an admin`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
    console.log(`Made admin: ${userId}`);
  }, []);

  const handleRemoveAdmin = useCallback((userId: string) => {
    setAdmins(prev => prev.filter(a => a.userId !== userId));
    const user = mockUsers.find(u => u.id === userId);
    const sysMsg: ChatMessage = {
      id: `c_radmin_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `🛡️ ${user?.name ?? 'User'} is no longer an admin`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
    console.log(`Removed admin: ${userId}`);
  }, []);

  const handleMakeHost = useCallback((userId: string) => {
    const user = mockUsers.find(u => u.id === userId);
    const sysMsg: ChatMessage = {
      id: `c_host_${Date.now()}`,
      userId: currentUser.id,
      userName: 'System',
      userLevel: 0,
      text: `👑 ${user?.name ?? 'User'} is now the host`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
    console.log(`Host transferred to: ${userId}`);
  }, []);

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
      roomName: room.name,
      roomId: room.id,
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
      text: `\ud83d\udcb0 ${currentUser.name} dropped a ${cashbackGift.name}! ${cashbackGift.type === 'global' ? '\ud83c\udf0d All broadcasts can join!' : 'Join now!'}`,
      type: 'system',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, sysMsg]);
    console.log('Cashback sent:', cashbackGift.name, cashbackGift.type);
  }, [room]);

  const handleGiftFromPopup = useCallback((user: User) => {
    setShowUserPopup(false);
    setGiftTargetUser(user);
    setGiftTargetUsers([user]);
    setShowGifts(true);
    console.log('Opening gift panel for user:', user.name);
  }, []);

  const handleToggleGiftTarget = useCallback((user: User) => {
    setGiftTargetUsers(prev => {
      const targets = prev ?? [];
      const exists = targets.some(u => u.id === user.id);
      if (exists) {
        const next = targets.filter(u => u.id !== user.id);
        console.log('[AudioRoom] Removed gift target:', user.name, 'remaining:', next.length);
        return next;
      }
      const next = [...targets, user];
      console.log('[AudioRoom] Added gift target:', user.name, 'total:', next.length);
      return next;
    });
  }, []);

  const handleCloseUserPopup = useCallback(() => {
    setShowUserPopup(false);
    setSelectedUser(null);
  }, []);

  const handleChatUserTap = useCallback((userId: string, userName: string) => {
    const activeRoom = roomRef.current;
    const seatedUser = roomSeatsRef.current.find(s => s.user?.id === userId)?.user;
    const hostUser = activeRoom.host?.id === userId ? activeRoom.host : null;
    const knownUser = seatedUser ?? hostUser ?? mockUsers.find(u => u.id === userId);

    setSelectedUser(knownUser ?? {
      id: userId,
      name: userName,
      avatar: '',
      level: 1,
      gender: 'female',
      isVip: false,
      coins: 0,
      diamonds: 0,
      followers: 0,
      following: 0,
      friends: 0,
      visitors: 0,
      bio: '',
    });
    setShowUserPopup(true);
  }, []);

  const handleToggleHostMute = useCallback((user: User) => {
    setHostMutedUsers(prev => {
      const next = { ...prev };
      if (next[user.id]) {
        delete next[user.id];
        console.log(`[AudioRoom] Host unmuted ${user.name}`);
        const sysMsg: ChatMessage = {
          id: `c_hmute_${Date.now()}`,
          userId: currentUser.id,
          userName: 'System',
          userLevel: 0,
          text: `🔊 ${user.name} has been unmuted by host`,
          type: 'system',
          timestamp: Date.now(),
        };
        setChatMessages(p => [...p, sysMsg]);
      } else {
        next[user.id] = true;
        console.log(`[AudioRoom] Host muted ${user.name}`);
        const sysMsg: ChatMessage = {
          id: `c_hmute_${Date.now()}`,
          userId: currentUser.id,
          userName: 'System',
          userLevel: 0,
          text: `🔇 ${user.name} has been muted by host`,
          type: 'system',
          timestamp: Date.now(),
        };
        setChatMessages(p => [...p, sysMsg]);
      }
      return next;
    });
  }, []);

  const handleAgentActivateUser = useCallback((payload: AgentActivationPayload) => {
    const matchedUser = mockUsers.find(user => user.id === payload.userId) ?? (room.host.id === payload.userId ? room.host : null);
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
    console.log('Agent activation success in audio room:', payload);
  }, [agentActivatedUsers, moderationTarget?.id, room.host, selectedUser?.id]);

  const getSeatLayout = (maxSeats: number) => {
    if (maxSeats === 4) return { rows: [[0, 1], [2, 3]], columns: 2, size: 72 };
    if (maxSeats === 6) return { rows: [[0, 1, 2], [3, 4, 5]], columns: 3, size: 64 };
    return { rows: [[0, 1, 2], [3, 4, 5], [6, 7, 8]], columns: 3, size: 58 };
  };

  const layout = getSeatLayout(room.maxSeats);

  const getViewerCount = useCallback((userId: string) => {
    const hash = userId.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    return (hash % 80) + 5;
  }, []);

  const handleToggleSeatLock = useCallback((seatIndex: number) => {
    setLockedSeats(prev => {
      const next = { ...prev };
      if (next[seatIndex]) {
        delete next[seatIndex];
        console.log(`[AudioRoom] Seat ${seatIndex + 1} unlocked`);
        const sysMsg: ChatMessage = {
          id: `c_seat_${Date.now()}`,
          userId: currentUser.id,
          userName: 'System',
          userLevel: 0,
          text: `🔓 Seat ${seatIndex + 1} has been unlocked`,
          type: 'system',
          timestamp: Date.now(),
        };
        setChatMessages(p => [...p, sysMsg]);
      } else {
        next[seatIndex] = true;
        console.log(`[AudioRoom] Seat ${seatIndex + 1} locked`);
        const sysMsg: ChatMessage = {
          id: `c_seat_${Date.now()}`,
          userId: currentUser.id,
          userName: 'System',
          userLevel: 0,
          text: `🔒 Seat ${seatIndex + 1} has been locked`,
          type: 'system',
          timestamp: Date.now(),
        };
        setChatMessages(p => [...p, sysMsg]);
      }
      return next;
    });
    setSeatActionIndex(null);
  }, []);

  const handleRemoveFromSeat = useCallback((seatIndex: number) => {
    const seat = room.seats[seatIndex];
    if (seat?.user) {
      const sysMsg: ChatMessage = {
        id: `c_seatrem_${Date.now()}`,
        userId: currentUser.id,
        userName: 'System',
        userLevel: 0,
        text: `🪑 ${seat.user.name} was removed from Seat ${seatIndex + 1}`,
        type: 'system',
        timestamp: Date.now(),
      };
      setChatMessages(prev => [...prev, sysMsg]);
      console.log(`[AudioRoom] Removed ${seat.user.name} from seat ${seatIndex + 1}`);
    }
    setSeatActionIndex(null);
  }, [room.seats]);

  const handleSeatPress = useCallback((seat: Seat) => {
    const isLocked = lockedSeats[seat.index] ?? false;
    if (currentUserRole === 'host' || currentUserRole === 'admin') {
      if (seat.user) {
        handleUserTap(seat.user);
      } else {
        setSeatActionIndex(seat.index);
      }
    } else {
      if (seat.user) {
        handleUserTap(seat.user);
      } else if (isLocked) {
        console.log('[AudioRoom] Seat is locked, cannot join');
      }
    }
  }, [lockedSeats, currentUserRole, handleUserTap]);

  const handleSeatLongPress = useCallback((seat: Seat) => {
    if (currentUserRole === 'host' || currentUserRole === 'admin') {
      setSeatActionIndex(seat.index);
      console.log(`[AudioRoom] Seat action menu opened for seat ${seat.index + 1}`);
    }
  }, [currentUserRole]);

  const renderSeat = (seat: Seat, seatSize: number) => {
    const isHost = seat.index === 0 && seat.user;
    const isLocked = lockedSeats[seat.index] ?? false;
    const viewerCount = seat.user ? getViewerCount(seat.user.id) : 0;
    const isUserMutedByHost = seat.user ? (hostMutedUsers[seat.user.id] ?? false) : false;
    const isMicMuted = seat.user
      ? (seat.user.id === currentUser.id ? isMuted : (seat.isMuted ?? false))
      : false;
    const isSpeaking = !!(
      seat.user
      && speakingUserIds[seat.user.id]
      && !isUserMutedByHost
      && !isMicMuted
    );
    const showMuteControl = (currentUserRole === 'host' || currentUserRole === 'admin') && seat.user && seat.index !== 0;
    const seatFrameUrl = seat.user
      ? resolveSeatFrameUrl(seat.user, seat.user.id === currentUser.id)
      : '';
    const seatEmoji = seatEmojiAnimations[seat.index];
    return (
      <TouchableOpacity
        key={seat.index}
        style={[styles.seatContainer, { width: seatSize + 20 }]}
        onPress={() => handleSeatPress(seat)}
        onLongPress={() => handleSeatLongPress(seat)}
        activeOpacity={seat.user ? 0.7 : 0.6}
      >
        {seat.user ? (
          <View style={styles.seatUserWrap}>
            <View style={[styles.seatAvatarStack, { width: seatSize + 20 }]}>
              <SpeakingSeatRing active={isSpeaking} size={seatSize}>
                <AvatarWithFrame
                  uri={seat.user.avatar}
                  size={seatSize}
                  isCurrentUser={seat.user.id === currentUser.id}
                  frameSvgaUrl={seatFrameUrl}
                  frameColors={seatFrameUrl ? SEAT_FRAME_COLORS : undefined}
                />
                {isHost && (
                  <View style={styles.hostCrown}>
                    <Crown size={12} color="#FFD700" fill="#FFD700" />
                  </View>
                )}
                {showMuteControl ? (
                  <TouchableOpacity
                    style={[styles.mutedIconBtn, isUserMutedByHost && styles.mutedIconBtnActive]}
                    onPress={() => seat.user && handleToggleHostMute(seat.user)}
                    activeOpacity={0.6}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    {isUserMutedByHost ? (
                      <MicOff size={11} color="#FF3B30" />
                    ) : (
                      <Mic size={11} color="#34C759" />
                    )}
                  </TouchableOpacity>
                ) : isMicMuted || isUserMutedByHost ? (
                  <View style={styles.mutedIcon}>
                    <MicOff size={10} color="#FF3B30" />
                  </View>
                ) : null}
                <TouchableOpacity
                  style={styles.seatGiftBtn}
                  onPress={() => handleGiftFromPopup(seat.user!)}
                  hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                >
                  <Gift size={10} color="#FFF" />
                </TouchableOpacity>
                <View style={styles.seatViewerBadge}>
                  <Users size={7} color="#FFF" />
                  <Text style={styles.seatViewerText}>{viewerCount}</Text>
                </View>
              </SpeakingSeatRing>
              {seatEmoji && (
                <View style={styles.seatEmojiOverlay} pointerEvents="none">
                  <SeatEmojiDisplay
                    emoji={seatEmoji.emoji}
                    size={seatSize + 18}
                    onFinish={() => clearSeatEmojiAnimation(seat.index)}
                  />
                </View>
              )}
            </View>
            <TouchableOpacity onPress={() => seat.user && handleUserTap(seat.user)} activeOpacity={0.7}>
              <Text style={styles.seatName} numberOfLines={1}>{seat.user.name.split(' ')[0]}</Text>
            </TouchableOpacity>
            <LevelBadge level={seat.user.level} size="tiny" />
            <View style={styles.seatDiamondBadge}>
              <Diamond size={9} color="#5AC8FA" fill="#5AC8FA" />
              <Text style={styles.seatDiamondText}>{formatDiamonds(seatDiamonds[seat.user.id] ?? 0)}</Text>
            </View>
          </View>
        ) : isLocked ? (
          <View style={styles.emptySeatWrap}>
            <View style={[styles.lockedSeat, { width: seatSize, height: seatSize, borderRadius: seatSize / 2 }]}>
              <Lock size={18} color="#FF3B30" />
            </View>
            <Text style={styles.lockedSeatText}>Locked</Text>
          </View>
        ) : (
          <View style={styles.emptySeatWrap}>
            <View style={[styles.emptySeat, { width: seatSize, height: seatSize, borderRadius: seatSize / 2 }]}>
              <Plus size={18} color={Colors.textMuted} />
            </View>
            <Text style={styles.emptySeatText}>Seat {seat.index + 1}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderChatMsg = useCallback(({ item }: { item: ChatMessage }) => {
    if (item.type === 'join') {
      return (
        <TouchableOpacity
          style={styles.chatRow}
          onPress={() => handleChatUserTap(item.userId, item.userName)}
          activeOpacity={0.7}
        >
          <View style={styles.joinMsgBg}>
            <LogIn size={10} color="#5AC8FA" />
            <Text style={styles.chatJoin}>
              <Text style={styles.chatJoinName}>{item.userName}</Text>
              {' entered the room'}
            </Text>
            <View style={styles.chatJoinGiftBtn}>
              <Gift size={9} color="#FF2D55" />
            </View>
          </View>
        </TouchableOpacity>
      );
    }
    if (item.type === 'gift') {
      return (
        <View style={styles.chatRow}>
          <TouchableOpacity
            style={styles.giftMsgBg}
            onPress={() => handleChatUserTap(item.userId, item.userName)}
            activeOpacity={0.7}
          >
            <Text style={styles.chatGift}>
              <Text style={styles.chatGiftName}>{item.userName}</Text>
              {' sent '}
              <Text style={styles.chatGiftItem}>{item.giftName} x{item.giftCount}</Text>
            </Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (item.type === 'system') {
      return (
        <View style={styles.chatRow}>
          <View style={styles.systemMsgBg}>
            <Text style={styles.chatSystem}>{item.text}</Text>
          </View>
        </View>
      );
    }
    return (
      <View style={styles.chatRow}>
        <TouchableOpacity
          style={styles.chatMsgWrap}
          onPress={() => handleChatUserTap(item.userId, item.userName)}
          activeOpacity={0.7}
        >
          <LevelBadge level={item.userLevel} size="tiny" />
          <Text style={styles.chatMsg}>
            <Text style={styles.chatMsgName}>{item.userName}: </Text>
            {item.text}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }, [handleChatUserTap]);



  const spawnFloatingEmojis = useCallback((emoji: string) => {
    const totalSeats = room.maxSeats;
    const newEmojis: FloatingEmoji[] = [];
    for (let i = 0; i < totalSeats; i++) {
      const animY = new Animated.Value(0);
      const animX = new Animated.Value(0);
      const opacity = new Animated.Value(0);
      const scale = new Animated.Value(0.3);
      const rotation = new Animated.Value(0);
      const fe: FloatingEmoji = {
        id: `fe_${Date.now()}_${i}_${Math.random()}`,
        emoji,
        seatIndex: i,
        animY,
        animX,
        opacity,
        scale,
        rotation,
      };
      newEmojis.push(fe);

      const delay = i * 80 + Math.random() * 120;
      const driftX = (Math.random() - 0.5) * 60;

      setTimeout(() => {
        Animated.parallel([
          Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.spring(scale, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }),
          Animated.timing(animY, { toValue: -180, duration: 2200, useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(animX, { toValue: driftX, duration: 1100, useNativeDriver: true }),
            Animated.timing(animX, { toValue: driftX * 0.5, duration: 1100, useNativeDriver: true }),
          ]),
          Animated.timing(rotation, { toValue: (Math.random() - 0.5) * 0.6, duration: 2200, useNativeDriver: true }),
          Animated.sequence([
            Animated.delay(1400),
            Animated.timing(opacity, { toValue: 0, duration: 800, useNativeDriver: true }),
          ]),
        ]).start(() => {
          setFloatingEmojis(prev => prev.filter(e => e.id !== fe.id));
        });
      }, delay);
    }
    setFloatingEmojis(prev => [...prev, ...newEmojis]);
  }, [room.maxSeats]);



  const getSeatPosition = useCallback((seatIndex: number) => {
    const seatLayout = getSeatLayout(room.maxSeats);
    let rowIdx = 0;
    let colIdx = 0;
    for (let r = 0; r < seatLayout.rows.length; r++) {
      const ci = seatLayout.rows[r].indexOf(seatIndex);
      if (ci !== -1) {
        rowIdx = r;
        colIdx = ci;
        break;
      }
    }
    const cols = seatLayout.rows[rowIdx]?.length ?? 3;
    const seatW = seatLayout.size + 20 + 12;
    const totalRowW = cols * seatW - 12;
    const startX = (width - totalRowW) / 2;
    const x = startX + colIdx * seatW + seatW / 2;
    const rowHeight = seatLayout.size + 40;
    const y = rowIdx * (rowHeight + 16);
    return { x, y };
  }, [room.maxSeats]);

  const clearSeatEmojiAnimation = useCallback((seatIndex: number) => {
    setSeatEmojiAnimations(prev => {
      if (!prev[seatIndex]) return prev;
      const next = { ...prev };
      delete next[seatIndex];
      return next;
    });
    const timer = seatEmojiTimersRef.current[seatIndex];
    if (timer) {
      clearTimeout(timer);
      delete seatEmojiTimersRef.current[seatIndex];
    }
  }, []);

  const applyEmojiEffects = useCallback((
    payload: RoomEmojiPayload,
    sender: { userId: string; userName: string; userLevel: number },
    messageId: string,
  ) => {
    const hasSvga = Boolean(payload.svgaUrl?.trim());
    const emoji: EmojiSticker = {
      id: payload.emojiId,
      name: payload.name,
      preview: payload.preview,
      format: (payload.format as EmojiSticker['format']) || 'svga',
      setId: '',
      order: 0,
      svgaUrl: payload.svgaUrl,
      animationFile: payload.svgaUrl
        ? {
            format: 'svga',
            url: payload.svgaUrl,
            fileName: payload.animationFileName,
          }
        : undefined,
    };

    const newMsg: ChatMessage = {
      id: messageId,
      userId: sender.userId,
      userName: sender.userName,
      userLevel: sender.userLevel,
      text: hasSvga ? `✨ ${payload.name}` : payload.preview,
      type: 'message',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev.slice(-99), newMsg]);

    const senderUserId = sender.userId || payload.senderUserId;
    const senderSeatIndex = resolveSenderSeatIndex(
      senderUserId,
      roomSeatsRef.current,
      payload.seatIndex,
    );

    if (senderSeatIndex === null) {
      return;
    }

    setSeatEmojiAnimations(prev => ({
      ...prev,
      [senderSeatIndex]: { id: messageId, emoji },
    }));

    const existingTimer = seatEmojiTimersRef.current[senderSeatIndex];
    if (existingTimer) {
      clearTimeout(existingTimer);
    }
    seatEmojiTimersRef.current[senderSeatIndex] = setTimeout(
      () => clearSeatEmojiAnimation(senderSeatIndex),
      SEAT_EMOJI_DURATION_MS,
    );
  }, [clearSeatEmojiAnimation]);

  applyEmojiEffectsRef.current = applyEmojiEffects;

  const handleSendEmoji = useCallback(async (emoji: EmojiSticker) => {
    setShowEmojiPanel(false);

    const seatIndex = room.seats.findIndex(seat => seat.user?.id === currentUser.id);
    const payload: RoomEmojiPayload = {
      v: 1,
      emojiId: emoji.id,
      name: emoji.name,
      preview: emoji.preview,
      format: emoji.format,
      svgaUrl: emoji.svgaUrl || emoji.animationFile?.url,
      animationFileName: emoji.animationFile?.fileName,
      senderUserId: currentUser.id,
      seatIndex: seatIndex >= 0 ? seatIndex : -1,
    };

    const applyLocal = () => {
      applyEmojiEffects(payload, {
        userId: currentUser.id,
        userName: currentUser.name,
        userLevel: currentUser.level,
      }, `local_emoji_${Date.now()}`);
    };

    if (!hasJoined) {
      applyLocal();
      console.log('[AudioRoom] Emoji sent locally (not joined):', emoji.name, emoji.preview);
      return;
    }

    try {
      await sendZegoRoomEmoji(payload);
      console.log('[AudioRoom] Emoji broadcast via Zego:', emoji.name, emoji.preview);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Could not broadcast emoji animation';
      console.log('[AudioRoom] Zego emoji broadcast failed:', errorMessage);
      applyLocal();
    }
  }, [currentUser, room.seats, hasJoined, applyEmojiEffects]);

  return (
    <View style={[styles.container, roomThemeUrl ? styles.containerWithTheme : null]}>
      {roomLoading && (
        <View style={styles.roomStateOverlay}>
          <LinearGradient colors={['#1A0A30', '#0D0D2B', '#0B0B1A']} style={StyleSheet.absoluteFill} />
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>{createMode ? 'Creating room...' : 'Loading room...'}</Text>
        </View>
      )}

      {roomError && (
        <View style={styles.roomStateOverlay}>
          <LinearGradient colors={['#1A0A30', '#0D0D2B', '#0B0B1A']} style={StyleSheet.absoluteFill} />
          <Text style={styles.errorTitle}>Unable to open room</Text>
          <Text style={styles.errorMessage}>{roomError}</Text>
          <TouchableOpacity style={styles.errorBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.errorBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      )}

      <StatusBar barStyle="light-content" />
      {roomThemeUrl ? (
        <ImageBackground
          source={{ uri: roomThemeUrl }}
          style={[styles.roomBackground, { width, height: windowHeight }]}
          imageStyle={styles.roomBackgroundImage}
          resizeMode="cover"
          fadeDuration={0}
        >
          <View style={[StyleSheet.absoluteFill, styles.themeBackgroundOverlay]} />
        </ImageBackground>
      ) : (
        <View style={[styles.roomBackground, { width, height: windowHeight }]}>
          <LinearGradient
            colors={defaultBackgroundColors}
            style={StyleSheet.absoluteFill}
          />
        </View>
      )}

      <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
        <View style={styles.hostInfoBar}>
          {hostSeatUser && (
            <TouchableOpacity
              style={styles.hostAvatarWrap}
              onPress={() => handleUserTap(hostSeatUser)}
            >
              <AvatarWithFrame
                uri={hostSeatUser.avatar}
                size={32}
                isCurrentUser={hostSeatUser.id === currentUser.id}
                frameSvgaUrl={hostFrameUrl}
                frameColors={hostFrameUrl ? SEAT_FRAME_COLORS : undefined}
              />
              <View style={styles.liveIndicator} />
            </TouchableOpacity>
          )}
          <View style={styles.hostMetaTop}>
            <Text style={styles.hostNameTop} numberOfLines={1}>{room.name}</Text>
            <TouchableOpacity
              style={styles.roomIdRowTop}
              onPress={handleCopyRoomId}
              activeOpacity={0.7}
              hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
            >
              <Text style={styles.hostIdTop} numberOfLines={1} ellipsizeMode="middle">
                ID: {roomId ?? room.id}
              </Text>
              <Copy size={10} color="rgba(255,255,255,0.6)" />
            </TouchableOpacity>
          </View>
          <TouchableOpacity style={styles.followBtnTop}>
            <Text style={styles.followBtnText}>+</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.topActions}>
          {joinedMembers.length > 0 && (
            <FlatList
              data={joinedMembers}
              horizontal
              scrollEnabled={joinedMembers.length > 4}
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.topViewerAvatars}
              renderItem={({ item, index }) => (
                <TouchableOpacity
                  onPress={() => handleUserTap(item)}
                  activeOpacity={0.7}
                  style={[styles.topViewerChip, index > 0 && { marginLeft: -8 }]}
                >
                  <Image
                    source={{ uri: item.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(item.name)}` }}
                    style={[
                      styles.topViewerAvatar,
                      item.id === room.host?.id && styles.topViewerAvatarHost,
                    ]}
                  />
                </TouchableOpacity>
              )}
            />
          )}
          <View style={styles.memberBadge}>
            <Text style={styles.memberText}>{joinedMembers.length || room.memberCount}</Text>
          </View>
          <TouchableOpacity style={styles.closeBtn} onPress={() => { void handleLeaveRoom(); }}>
            <X size={18} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>

      {roomId && hasJoined && (
        <View style={styles.hiddenZego} pointerEvents="none">
          <ZegoPrebuiltAudioRoom
            audioOnly
            roomId={roomId}
            userId={currentUser.id}
            userName={joinData?.nickname?.trim() || currentUser.name}
            role={zegoRole}
            micEnabled={!isMuted}
            onMicChange={(enabled) => setIsMuted(!enabled)}
            onLeave={handleLeaveRoom}
            onUserCountChanged={handleZegoUserCountChanged}
          />
        </View>
      )}

      {!hasJoined && (
        <View style={styles.hostSection}>
          {room.seats[0]?.user ? (
            <TouchableOpacity
              style={styles.mainHostWrap}
              onPress={() => room.seats[0]?.user && handleUserTap(room.seats[0].user)}
              activeOpacity={0.7}
            >
              <View
                style={styles.mainHostGlow}
                ref={hostSeatRef}
                onLayout={() => {
                  if (hostSeatRef.current) {
                    (hostSeatRef.current as any).measureInWindow?.((x: number, y: number, w: number, h: number) => {
                      if (x !== undefined && y !== undefined) {
                        hostSeatCenterRef.current = { x: x + w / 2, y: y + h / 2 };
                      }
                    });
                  }
                }}
              >
                <Image source={{ uri: room.seats[0].user.avatar }} style={styles.mainHostAvatar} />
              </View>
              <View style={styles.mainHostInfo}>
                <Crown size={14} color="#FFD700" fill="#FFD700" />
                <Text style={styles.mainHostName}>{room.seats[0].user.name}</Text>
              </View>
              <View style={styles.mainHostDiamondBadge}>
                <Diamond size={11} color="#5AC8FA" fill="#5AC8FA" />
                <Text style={styles.mainHostDiamondText}>{formatDiamonds(seatDiamonds[room.seats[0].user.id] ?? 0)}</Text>
              </View>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      <Text style={styles.welcomeMsg}>{room.welcomeMessage}</Text>

      {(giftTargetUsers.length > 0 || giftTargetUser) && (
        <View style={styles.giftTargetBanner}>
          <LinearGradient colors={['#FF2D5530', '#FF950020']} style={styles.giftTargetGrad}>
            <Gift size={14} color="#FF2D55" />
            <Text style={styles.giftTargetText}>
              Sending gift to <Text style={styles.giftTargetName}>
                {giftTargetUsers.length > 1
                  ? `${giftTargetUsers.length} recipients`
                  : (giftTargetUsers[0]?.name ?? giftTargetUser?.name ?? '')}
              </Text>
            </Text>
            <TouchableOpacity onPress={() => { setGiftTargetUser(null); setGiftTargetUsers([]); }}>
              <X size={14} color={Colors.textMuted} />
            </TouchableOpacity>
          </LinearGradient>
        </View>
      )}

      <View style={styles.seatsSection}>
        {layout.rows.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.seatRow}>
            {row.map(seatIdx => {
              const seat = room.seats[seatIdx] ?? { index: seatIdx, user: null, isMuted: false, isSpeaking: false };
              return renderSeat(seat, layout.size);
            })}
          </View>
        ))}
      </View>

      <View style={styles.floatingEmojiContainer} pointerEvents="none">
        {floatingEmojis.map((fe) => {
          const pos = getSeatPosition(fe.seatIndex);
          const spin = fe.rotation.interpolate({
            inputRange: [-1, 1],
            outputRange: ['-30deg', '30deg'],
          });
          return (
            <Animated.View
              key={fe.id}
              style={[
                styles.floatingEmoji,
                {
                  left: pos.x - 28,
                  top: pos.y,
                  opacity: fe.opacity,
                  transform: [
                    { translateY: fe.animY },
                    { translateX: fe.animX },
                    { scale: fe.scale },
                    { rotate: spin },
                  ],
                },
              ]}
            >
              <Text style={styles.floatingEmojiText}>{fe.emoji}</Text>
            </Animated.View>
          );
        })}
      </View>

      <FlatList
        ref={chatListRef}
        data={chatMessages}
        renderItem={renderChatMsg}
        keyExtractor={item => item.id}
        style={styles.chatList}
        contentContainerStyle={styles.chatListContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => chatListRef.current?.scrollToEnd({ animated: true })}
      />

      {hasJoined && !micPermissionGranted && (
        <View style={[styles.micPermissionBanner, { bottom: bottomInset + 130 + keyboardHeight }]}>
          <LinearGradient colors={['#FF2D5540', '#7B61FF30']} style={styles.micPermissionGrad}>
            <MicOff size={18} color="#FF6B8A" />
            <View style={styles.micPermissionTextWrap}>
              <Text style={styles.micPermissionTitle}>Microphone access needed</Text>
              <Text style={styles.micPermissionSubtitle}>
                {micPermissionBlocked
                  ? 'Enable the mic in Settings to speak in this room.'
                  : 'Allow microphone access so others can hear you.'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.micPermissionBtn}
              onPress={() => {
                if (micPermissionBlocked) {
                  openAppSettings();
                } else {
                  void handleRequestMicPermission();
                }
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.micPermissionBtnText}>
                {micPermissionBlocked ? 'Settings' : 'Allow'}
              </Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>
      )}

      <View style={{ paddingBottom: keyboardHeight }}>
        {hasJoined && !isChatInputFocused && (
          <View style={styles.endCallRow}>
            <TouchableOpacity
              style={[styles.endCallBtn, isLeaving && styles.endCallBtnDisabled]}
              onPress={() => { void handleLeaveRoom(); }}
              activeOpacity={0.85}
              disabled={isLeaving}
              accessibilityLabel="Leave room"
              testID="end-call-btn"
            >
              <LinearGradient colors={['#FF2D55', '#FF4757']} style={styles.endCallBtnGrad}>
                {isLeaving ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <>
                    <PhoneOff size={18} color="#FFF" />
                    <Text style={styles.endCallBtnText}>End</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        <View style={[styles.bottomBar, { paddingBottom: bottomInset + 8 }]}>
          <View style={[styles.chatInputFlex, isChatInputFocused && styles.chatInputExpanded]}>
            <ChatInput
              value={message}
              onChangeText={setMessage}
              onSend={handleSendMessage}
              variant="audio"
              expanded={isChatInputFocused}
              onFocusChange={setIsChatInputFocused}
            />
          </View>
          {!isChatInputFocused && (
            <>
              <TouchableOpacity
                style={[styles.micBtn, !isMuted && styles.micBtnActive]}
                onPress={handleToggleMic}
              >
                {isMuted ? <MicOff size={20} color={Colors.textSecondary} /> : <Mic size={20} color="#FFF" />}
              </TouchableOpacity>
              <TouchableOpacity style={styles.bottomAction} onPress={() => setShowEmojiPanel(true)} testID="emoji-btn">
                <Smile size={20} color="#FFD700" />
              </TouchableOpacity>
              <GiftBox3D size={34} onPress={() => { setGiftTargetUser(null); setGiftTargetUsers([]); setShowGifts(true); }} ribbonColor="#FFD700" />
              <TouchableOpacity style={styles.bottomAction} onPress={() => setGamePanelVisible(true)} testID="game-btn">
                <Gamepad2 size={20} color="#FF6B8A" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.bottomAction} onPress={() => setShowAudioPlayer(true)}>
                <Music size={20} color="#5AC8FA" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.bottomAction} onPress={() => setShowShareModal(true)} testID="share-broadcast-btn">
                <Share2 size={20} color="#00D4FF" />
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>



      <GiftPanel
        visible={showGifts}
        onClose={() => { setShowGifts(false); setGiftTargetUser(null); setGiftTargetUsers([]); }}
        onSend={handleSendGift}
        onSendCashback={handleSendCashback}
        seats={room.seats}
        targetUsers={giftTargetUsers}
        onToggleTarget={handleToggleGiftTarget}
        hostId={room.host.id}
        userCoins={currentUser.coins}
      />

      <UserProfilePopup
        visible={showUserPopup}
        user={selectedUser}
        currentUserId={currentUser.id}
        onClose={handleCloseUserPopup}
        onSendGift={handleGiftFromPopup}
        onModerate={currentUserRole === 'host' ? handleOpenModeration : undefined}
        onKickUser={
          currentUserRole === 'host'
          && selectedUser
          && selectedUser.id !== currentUser.id
          && selectedUser.id !== room.host.id
            ? handleKickUserConfirm
            : undefined
        }
        onToggleMute={(currentUserRole === 'host' || currentUserRole === 'admin') && selectedUser && selectedUser.id !== room.host.id ? handleToggleHostMute : undefined}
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
        allUsers={[room.host, ...mockUsers]}
        onMuteUser={handleMuteUser}
        onKickUser={handleKickUser}
        onBlacklistUser={handleBlacklistUser}
        onRemoveBlacklist={handleRemoveBlacklist}
        onMakeAdmin={handleMakeAdmin}
        onRemoveAdmin={handleRemoveAdmin}
        onMakeHost={handleMakeHost}
        onAgentActivateUser={handleAgentActivateUser}
      />

      <View style={{ position: 'absolute', top: insets.top + 52, left: 0, right: 0, zIndex: 200 }}>
        <GlobalGiftBanner />
      </View>

      {!showTeenPatti && (
        <>
          <View style={{ position: 'absolute', top: insets.top + 96, left: 0, right: 0, zIndex: 195 }}>
            <TeenPattiWinBanner wins={teenPattiWins} />
          </View>

          <View style={{ position: 'absolute', top: insets.top + 134, left: 0, right: 0, zIndex: 185 }}>
            <TeenPattiResultBanner syncedRound={hasJoined ? teenPattiSyncedRound : null} />
          </View>
        </>
      )}

      <View style={{ position: 'absolute', top: insets.top + 96, left: 0, right: 0, zIndex: 190 }}>
        <CashbackBanner onTap={handleCashbackBannerTap} />
      </View>

      <CashbackBagComponent
        visible={showCashbackBag}
        cashback={activeCashback}
        onClose={() => { setShowCashbackBag(false); setActiveCashback(null); }}
        onJoin={() => console.log('Joined cashback in audio room')}
      />

      <CoupleGiftBanner
        visible={showCoupleBanner}
        data={coupleGiftData}
        onDismiss={() => { setShowCoupleBanner(false); setCoupleGiftData(null); }}
      />

      <EmojiPanel
        visible={showEmojiPanel}
        onClose={() => setShowEmojiPanel(false)}
        onEmojiSelect={handleSendEmoji}
        bottomInset={bottomInset}
      />

      <View
        style={[
          styles.teenPattiOverlay,
          !showTeenPatti && styles.teenPattiOverlayHidden,
        ]}
        pointerEvents={showTeenPatti ? 'auto' : 'none'}
      >
        {showTeenPatti && (
          <TouchableOpacity style={styles.teenPattiClose} onPress={() => setShowTeenPatti(false)}>
            <X size={20} color="#FFF" />
          </TouchableOpacity>
        )}
        <TeenPattiGame
          visible={showTeenPatti}
          onClose={() => setShowTeenPatti(false)}
          userId={currentUser.id}
          userCoins={userCoins}
          onCoinsChange={(delta) => setUserCoins(prev => prev + delta)}
          onRoundSettle={handleTeenPattiRoundSettle}
          roomSync={teenPattiRoomSync}
          bottomInset={bottomInset}
        />
      </View>

      {seatActionIndex !== null && (currentUserRole === 'host' || currentUserRole === 'admin') && (
        <TouchableOpacity
          style={styles.seatActionOverlay}
          activeOpacity={1}
          onPress={() => setSeatActionIndex(null)}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}}>
            <View style={styles.seatActionCard}>
              <Text style={styles.seatActionTitle}>Seat {seatActionIndex + 1}</Text>
              {room.seats[seatActionIndex]?.user ? (
                <>
                  <TouchableOpacity
                    style={styles.seatActionBtn}
                    onPress={() => handleRemoveFromSeat(seatActionIndex)}
                  >
                    <UserMinus size={18} color="#FF9500" />
                    <Text style={styles.seatActionBtnText}>Remove from Seat</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.seatActionBtn}
                    onPress={() => handleToggleSeatLock(seatActionIndex)}
                  >
                    {lockedSeats[seatActionIndex] ? (
                      <>
                        <Unlock size={18} color="#34C759" />
                        <Text style={styles.seatActionBtnText}>Unlock Seat</Text>
                      </>
                    ) : (
                      <>
                        <Lock size={18} color="#FF3B30" />
                        <Text style={styles.seatActionBtnText}>Lock Seat</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  style={styles.seatActionBtn}
                  onPress={() => handleToggleSeatLock(seatActionIndex)}
                >
                  {lockedSeats[seatActionIndex] ? (
                    <>
                      <Unlock size={18} color="#34C759" />
                      <Text style={styles.seatActionBtnText}>Unlock Seat</Text>
                    </>
                  ) : (
                    <>
                      <Lock size={18} color="#FF3B30" />
                      <Text style={styles.seatActionBtnText}>Lock Seat</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={styles.seatActionCancel}
                onPress={() => setSeatActionIndex(null)}
              >
                <Text style={styles.seatActionCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      )}

      <ShareToFriendModal
        visible={showShareModal}
        onClose={() => setShowShareModal(false)}
        broadcast={room ? {
          id: `sb_${room.id}`,
          type: 'audio',
          title: room.name,
          hostName: room.host.name,
          hostAvatar: room.host.avatar,
          thumbnail: room.coverImage,
          viewerCount: room.memberCount,
          isLive: true,
          roomId: room.id,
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

      <EntryEffectAnimation
        visible={entryEffectAnimation !== null}
        userName={entryEffectAnimation?.userName ?? 'Guest'}
        entryEffectUrl={entryEffectAnimation?.entryEffectUrl ?? ''}
        onFinish={() => setEntryEffectAnimation(null)}
      />

      <AudioPlayerPanel
        visible={showAudioPlayer}
        onClose={() => setShowAudioPlayer(false)}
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
        onLottery={() => navigation.navigate('Lottery')}
        onLucky7={() => setShowLucky7(true)}
        userCoins={userCoins}
        bottomInset={bottomInset}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.dark,
  },
  containerWithTheme: {
    backgroundColor: 'transparent',
  },
  roomBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 0,
  },
  roomBackgroundImage: {
    width,
    height: windowHeight,
  },
  themeBackgroundOverlay: {
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
  },
  centeredState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  loadingText: {
    marginTop: 16,
    color: Colors.textSecondary,
    fontSize: 14,
  },
  errorTitle: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700' as const,
    marginBottom: 8,
  },
  errorMessage: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  errorBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
  },
  errorBtnText: {
    color: '#FFF',
    fontWeight: '700' as const,
  },
  hiddenZego: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    overflow: 'hidden',
    left: -9999,
  },
  zegoPanelWrap: {
    width: width - 24,
    height: 360,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(123,97,255,0.35)',
    backgroundColor: '#0B0B1A',
  },
  zegoPanel: {
    flex: 1,
    width: '100%',
    height: 360,
    borderRadius: 16,
  },
  roomStateOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    zIndex: 999,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  hostInfoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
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
  hostAvatarTop: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: '#FFD700',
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
  hostMetaTop: {
    flex: 1,
  },
  hostNameTop: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  hostIdTop: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 9,
    flex: 1,
  },
  roomIdRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
    maxWidth: 140,
  },
  followBtnTop: {
    backgroundColor: '#FF2D55',
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  topActions: {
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
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  topViewerAvatarHost: {
    borderColor: '#FFD700',
    borderWidth: 2,
  },
  memberBadge: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  memberText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostSection: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  mainHostWrap: {
    alignItems: 'center',
    gap: 6,
  },
  mainHostGlow: {
    padding: 3,
    borderRadius: 42,
    borderWidth: 2,
    borderColor: '#FFD700',
  },
  mainHostAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
  },
  mainHostInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  mainHostName: {
    color: '#FFD700',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  welcomeMsg: {
    color: Colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
    paddingHorizontal: 40,
  },
  giftTargetBanner: {
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  giftTargetGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  giftTargetText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 12,
  },
  giftTargetName: {
    color: '#FF2D55',
    fontWeight: '700' as const,
  },
  seatsSection: {
    paddingHorizontal: 20,
    gap: 16,
    marginBottom: 8,
  },
  seatRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  seatContainer: {
    alignItems: 'center',
  },
  seatUserWrap: {
    alignItems: 'center',
    gap: 3,
  },
  seatAvatarStack: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatEmojiOverlay: {
    position: 'absolute',
    top: -10,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 30,
  },
  seatAvatarWrap: {
    position: 'relative',
    padding: 2,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  seatSpeaking: {
    borderColor: '#34C759',
  },
  seatAvatar: {
    borderWidth: 0,
  },
  hostCrown: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: Colors.dark,
    borderRadius: 10,
    padding: 2,
  },
  mutedIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: Colors.dark,
    borderRadius: 8,
    padding: 2,
  },
  mutedIconBtn: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(52,199,89,0.15)',
    borderWidth: 1.5,
    borderColor: 'rgba(52,199,89,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  mutedIconBtnActive: {
    backgroundColor: 'rgba(255,59,48,0.2)',
    borderColor: 'rgba(255,59,48,0.5)',
  },
  seatGiftBtn: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FF2D55',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.dark,
  },
  seatViewerBadge: {
    position: 'absolute',
    top: -6,
    left: -6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(0,0,0,0.85)',
    borderRadius: 9,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(90,200,250,0.5)',
    shadowColor: '#5AC8FA',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.4,
    shadowRadius: 3,
  },
  seatViewerText: {
    color: '#5AC8FA',
    fontSize: 9,
    fontWeight: '800' as const,
  },
  seatName: {
    color: Colors.text,
    fontSize: 10,
    fontWeight: '600' as const,
  },
  seatDiamondBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(90,200,250,0.15)',
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 0.5,
    borderColor: 'rgba(90,200,250,0.4)',
    marginTop: 1,
  },
  seatDiamondText: {
    color: '#5AC8FA',
    fontSize: 9,
    fontWeight: '800' as const,
  },
  mainHostDiamondBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(90,200,250,0.18)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 0.8,
    borderColor: 'rgba(90,200,250,0.5)',
    marginTop: 2,
  },
  mainHostDiamondText: {
    color: '#5AC8FA',
    fontSize: 11,
    fontWeight: '800' as const,
  },

  emptySeatWrap: {
    alignItems: 'center',
    gap: 3,
  },
  emptySeat: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1.5,
    borderColor: Colors.darkBorder,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySeatText: {
    color: Colors.textMuted,
    fontSize: 9,
  },
  floatingEmojiContainer: {
    ...StyleSheet.absoluteFill,
    zIndex: 300,
  },
  floatingEmoji: {
    position: 'absolute',
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingEmojiText: {
    fontSize: 48,
  },

  guestEntryTop: {
    paddingHorizontal: 10,
    gap: 2,
    marginTop: 2,
    zIndex: 50,
  },
  guestEntryBannerTop: {
    width: width * 0.48,
  },
  guestEntryInnerTop: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  guestEntryGradTop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(123,97,255,0.4)',
    gap: 4,
  },
  guestEntryAvatarTop: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#7B61FF',
  },
  guestEntryNameTop: {
    color: Colors.text,
    fontSize: 10,
    fontWeight: '700' as const,
    flex: 1,
  },
  guestEntryGiftBtnTop: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FF2D55',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatList: {
    flex: 1,
    paddingHorizontal: 12,
  },
  chatListContent: {
    paddingBottom: 4,
  },
  chatRow: {
    marginBottom: 3,
  },
  chatMsgWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 5,
    alignSelf: 'flex-start',
    maxWidth: '90%',
  },

  chatMsg: {
    color: Colors.text,
    fontSize: 13,
    flexShrink: 1,
  },
  chatMsgName: {
    color: '#5AC8FA',
    fontWeight: '600' as const,
  },
  joinMsgBg: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(90,200,250,0.08)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
    borderWidth: 0.5,
    borderColor: 'rgba(90,200,250,0.15)',
  },
  chatJoin: {
    color: Colors.textSecondary,
    fontSize: 12,
    flex: 1,
  },
  chatJoinName: {
    color: '#5AC8FA',
    fontWeight: '700' as const,
  },
  chatJoinGiftBtn: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255,45,85,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  systemMsgBg: {
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  chatSystem: {
    color: Colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
  },
  giftMsgBg: {
    backgroundColor: 'rgba(255,45,85,0.1)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
    borderWidth: 0.5,
    borderColor: 'rgba(255,45,85,0.2)',
  },
  chatGift: {
    color: '#FFD700',
    fontSize: 13,
  },
  chatGiftName: {
    color: '#FF6B8A',
    fontWeight: '700' as const,
  },
  chatGiftItem: {
    fontWeight: '700' as const,
  },
  micPermissionBanner: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 300,
  },
  micPermissionGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,107,138,0.35)',
  },
  micPermissionTextWrap: {
    flex: 1,
    gap: 2,
  },
  micPermissionTitle: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  micPermissionSubtitle: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 11,
    lineHeight: 15,
  },
  micPermissionBtn: {
    backgroundColor: '#FF2D55',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
  },
  micPermissionBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  endCallRow: {
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  endCallBtn: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  endCallBtnDisabled: {
    opacity: 0.7,
  },
  endCallBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 28,
    height: 44,
    borderRadius: 22,
    minWidth: 120,
  },
  endCallBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 10,
    gap: 8,
    borderTopWidth: 0.5,
    borderTopColor: Colors.darkBorder,
  },
  chatInputFlex: {
    flex: 1,
  },
  chatInputExpanded: {
    flex: 1,
    width: '100%',
  },
  bottomAction: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.darkBorder,
  },
  micBtnActive: {
    backgroundColor: '#34C759',
    borderColor: '#34C759',
  },
  teenPattiOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 300,
  },
  teenPattiOverlayHidden: {
    opacity: 0,
    height: 0,
    overflow: 'hidden',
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
  lockedSeat: {
    backgroundColor: 'rgba(255,59,48,0.1)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,59,48,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedSeatText: {
    color: '#FF3B30',
    fontSize: 9,
    fontWeight: '600' as const,
  },
  seatActionOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 400,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  seatActionCard: {
    backgroundColor: '#1C1835',
    borderRadius: 20,
    paddingVertical: 16,
    paddingHorizontal: 8,
    width: width * 0.7,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  seatActionTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
    textAlign: 'center',
    marginBottom: 14,
  },
  seatActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 12,
    marginHorizontal: 6,
    marginBottom: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  seatActionBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600' as const,
    flex: 1,
  },
  seatActionCancel: {
    marginTop: 6,
    paddingVertical: 12,
    alignItems: 'center',
  },
  seatActionCancelText: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600' as const,
  },
});
