import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  Dimensions, StatusBar, Animated, Platform, Modal, ScrollView, Image,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useMicrophonePermission,
} from 'react-native-vision-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import LinearGradient from 'react-native-linear-gradient';
import {
  X, Heart, Share2, FlipHorizontal, Mic, MicOff,
  Video, VideoOff, Sparkles, Eye, Users, Gift,
  MessageCircle, Camera as CameraIcon, Shield, Crown, Plus, Lock,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { getGiftSvgaUrl, getGiftSoundUrl } from '../lib/gift-assets';
import { currentUser, mockUsers } from '../mocks/data';
import ChatInput from '../components/ChatInput';
import GiftPanel from '../components/GiftPanel';
import BeautyFilterPanel from '../components/BeautyFilterPanel';
import BeautyStickerOverlay, { ActiveSticker } from '../components/BeautyStickerOverlay';
import FaceARFilterOverlay, { ARFilter } from '../components/FaceARFilterOverlay';
import LevelBadge from '../components/LevelBadge';
import { ChatMessage, Gift as GiftType, User } from '../types';
import { useZegoCloud } from '../providers/ZegoCloudProvider';
import FullScreenGiftAnimation from '../components/FullScreenGiftAnimation';
import type { RootStackParamList } from '../types/navigation';

type CameraFacing = 'front' | 'back';
type LiveBroadcastNavigation = NativeStackNavigationProp<RootStackParamList, 'LiveBroadcast'>;
type LiveBroadcastRoute = RouteProp<RootStackParamList, 'LiveBroadcast'>;

const { width, height } = Dimensions.get('window');

interface RoomSeat {
  index: number;
  user: User | null;
  isMuted: boolean;
  isSpeaking: boolean;
  isLocked: boolean;
}

export default function LiveBroadcastScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<LiveBroadcastNavigation>();
  const route = useRoute<LiveBroadcastRoute>();

  const streamTitle = route.params?.title || 'My Live Stream';
  const broadcastType = (route.params?.type || 'video') as 'video' | 'audio';
  const seatCount = parseInt(route.params?.seats || '1', 10);
  const isRoomMode = seatCount > 1;

  const [facing, setFacing] = useState<CameraFacing>('front');
  const { hasPermission: hasCameraPermission, requestPermission: requestCameraPermission } = useCameraPermission();
  const { requestPermission: requestMicPermission } = useMicrophonePermission();
  const cameraDevice = useCameraDevice(facing);

  const requestPermission = useCallback(async () => {
    await requestCameraPermission();
    await requestMicPermission();
  }, [requestCameraPermission, requestMicPermission]);
  const [_cameraReady, setCameraReady] = useState<boolean>(false);
  const [isMicOn, setIsMicOn] = useState<boolean>(true);
  const [isVideoOn, setIsVideoOn] = useState<boolean>(broadcastType === 'video');
  const [_isLiveActive, setIsLiveActive] = useState<boolean>(true);
  const [viewerCount, setViewerCount] = useState<number>(0);
  const [likeCount, setLikeCount] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [message, setMessage] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [showGifts, setShowGifts] = useState<boolean>(false);
  const [showBeautyFilter, setShowBeautyFilter] = useState<boolean>(false);
  const [activeFilters, setActiveFilters] = useState<Record<string, number>>({});
  const [activeStickers, setActiveStickers] = useState<ActiveSticker[]>([]);
  const [activeARFilter, setActiveARFilter] = useState<ARFilter | null>(null);
  const [showEndConfirm, setShowEndConfirm] = useState<boolean>(false);
  const [diamonds, setDiamonds] = useState<number>(0);
  const [showChat, setShowChat] = useState<boolean>(true);
  const [fullScreenGift, setFullScreenGift] = useState<{ icon: string; name: string; sender: string; count: number; pngUrl?: string; svgaUrl?: string; animationFileName?: string; soundUrl?: string } | null>(null);

  const [seats, _setSeats] = useState<RoomSeat[]>(() => {
    const s: RoomSeat[] = [];
    for (let i = 0; i < seatCount; i++) {
      const assignUser = i === 0 ? currentUser : (i <= Math.min(3, Math.floor(seatCount / 2)) ? mockUsers[(i - 1) % mockUsers.length] : null);
      s.push({
        index: i,
        user: assignUser,
        isMuted: i === 0 ? !true : Math.random() > 0.6,
        isSpeaking: i === 0 ? true : Math.random() > 0.7,
        isLocked: false,
      });
    }
    return s;
  });

  const heartAnim = useRef(new Animated.Value(0)).current;
  const liveIndicatorAnim = useRef(new Animated.Value(1)).current;
  const viewerJoinAnim = useRef(new Animated.Value(0)).current;
  const hostGlowAnim = useRef(new Animated.Value(0.4)).current;
  const seatPulseAnims = useRef<Animated.Value[]>(
    Array.from({ length: seatCount }, () => new Animated.Value(1))
  ).current;

  const chatListRef = useRef<FlatList>(null);
  const { isConfigured: isZegoReady, requestToken, joinRoom, leaveRoom } = useZegoCloud();

  useEffect(() => {
    if (isZegoReady) {
      const roomId = `room_${currentUser.id}_${Date.now()}`;
      console.log('[Broadcast] Initializing ZegoCloud for room:', roomId);
      joinRoom(roomId, 'live_streaming', 'host');
      void requestToken(roomId).then(token => {
        if (token) {
          console.log('[Broadcast] Token received, broadcast ready');
        }
      });
    }
    return () => {
      leaveRoom();
    };
  }, [isZegoReady, requestToken, joinRoom, leaveRoom]);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(liveIndicatorAnim, { toValue: 0.3, duration: 800, useNativeDriver: true }),
        Animated.timing(liveIndicatorAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [liveIndicatorAnim]);

  useEffect(() => {
    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(hostGlowAnim, { toValue: 0.9, duration: 1500, useNativeDriver: true }),
        Animated.timing(hostGlowAnim, { toValue: 0.4, duration: 1500, useNativeDriver: true }),
      ])
    );
    glow.start();
    return () => glow.stop();
  }, [hostGlowAnim]);

  useEffect(() => {
    seatPulseAnims.forEach((anim, i) => {
      if (seats[i]?.isSpeaking && seats[i]?.user) {
        const p = Animated.loop(
          Animated.sequence([
            Animated.timing(anim, { toValue: 1.12, duration: 600 + i * 100, useNativeDriver: true }),
            Animated.timing(anim, { toValue: 1, duration: 600 + i * 100, useNativeDriver: true }),
          ])
        );
        p.start();
        return () => p.stop();
      }
    });
  }, [seats, seatPulseAnims]);

  useEffect(() => {
    const timer = setInterval(() => {
      setDuration(prev => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const viewerSim = setInterval(() => {
      setViewerCount(prev => {
        const change = Math.floor(Math.random() * 5) - 1;
        return Math.max(0, prev + change);
      });
    }, 3000);

    const initialViewers = setTimeout(() => {
      setViewerCount(Math.floor(Math.random() * 8) + 2);
      Animated.spring(viewerJoinAnim, { toValue: 1, useNativeDriver: true, tension: 80, friction: 8 }).start();
    }, 1500);

    return () => {
      clearInterval(viewerSim);
      clearTimeout(initialViewers);
    };
  }, [viewerJoinAnim]);

  useEffect(() => {
    const mockMsgs = [
      { delay: 2000, text: 'Welcome to the room! Have fun 🎉', userName: 'System', type: 'system' as const },
      { delay: 5000, text: 'Hi everyone! 🔥', userName: mockUsers[0].name, type: 'message' as const },
      { delay: 9000, text: 'Great room! ❤️', userName: mockUsers[1].name, type: 'message' as const },
      { delay: 13000, text: '🎁 sent Rose x1', userName: mockUsers[2].name, type: 'gift' as const },
      { delay: 18000, text: 'Hello hello, lets play games', userName: mockUsers[3].name, type: 'message' as const },
      { delay: 24000, text: 'Keep going! 💪', userName: mockUsers[4].name, type: 'message' as const },
    ];

    const timers = mockMsgs.map(msg =>
      setTimeout(() => {
        const newMsg: ChatMessage = {
          id: `c_sim_${Date.now()}_${Math.random()}`,
          userId: `u_sim_${Math.random()}`,
          userName: msg.userName,
          userLevel: Math.floor(Math.random() * 30) + 1,
          text: msg.text,
          type: msg.type,
          timestamp: Date.now(),
          giftName: msg.type === 'gift' ? 'Rose' : undefined,
          giftCount: msg.type === 'gift' ? 1 : undefined,
        };
        setChatMessages(prev => [...prev, newMsg]);
        if (msg.type === 'gift') {
          setDiamonds(prev => prev + 10);
        }
      }, msg.delay)
    );

    const likeSim = setInterval(() => {
      setLikeCount(prev => prev + Math.floor(Math.random() * 3));
    }, 5000);

    return () => {
      timers.forEach(clearTimeout);
      clearInterval(likeSim);
    };
  }, []);

  useEffect(() => {
    if (chatMessages.length > 0) {
      setTimeout(() => {
        chatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [chatMessages.length]);

  const formatDuration = useCallback((seconds: number): string => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }, []);

  const toggleCameraFacing = useCallback(() => {
    setFacing(current => (current === 'back' ? 'front' : 'back'));
    console.log('[Broadcast] Camera flipped');
  }, []);

  const toggleMic = useCallback(() => {
    setIsMicOn(prev => !prev);
    console.log('[Broadcast] Mic toggled');
  }, []);

  const toggleVideo = useCallback(() => {
    setIsVideoOn(prev => !prev);
    console.log('[Broadcast] Video toggled');
  }, []);

  const handleSendMessage = useCallback(() => {
    if (!message.trim()) return;
    const newMsg: ChatMessage = {
      id: `c_host_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userLevel: currentUser.level,
      text: message,
      type: 'message',
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, newMsg]);
    setMessage('');
    console.log('[Broadcast] Host message sent');
  }, [message]);

  const handleSendGift = useCallback((gift: GiftType, count: number) => {
    setShowGifts(false);
    setDiamonds(prev => prev + gift.price * count);
    const newMsg: ChatMessage = {
      id: `c_gift_${Date.now()}`,
      userId: 'viewer',
      userName: 'Viewer',
      userLevel: 5,
      text: '',
      type: 'gift',
      giftName: gift.name,
      giftCount: count,
      timestamp: Date.now(),
    };
    setChatMessages(prev => [...prev, newMsg]);

    const giftSvgaUrl = getGiftSvgaUrl(gift);
    const giftSoundUrl = getGiftSoundUrl(gift);
    console.log('[Broadcast] Gift details - name:', gift.name, 'icon:', gift.icon, 'pngUrl:', gift.pngUrl, 'svgaUrl:', giftSvgaUrl, 'soundUrl:', giftSoundUrl, 'animationFile:', JSON.stringify(gift.animationFile));
    setTimeout(() => {
      console.log('[Broadcast] Triggering full-screen gift animation NOW:', gift.name, 'x', count);
      setFullScreenGift({ icon: gift.icon, name: gift.name, sender: currentUser.name, count, pngUrl: gift.pngUrl, svgaUrl: giftSvgaUrl, animationFileName: gift.animationFile?.fileName, soundUrl: giftSoundUrl });
    }, 400);
  }, []);

  const endBroadcast = useCallback(() => {
    setIsLiveActive(false);
    console.log('[Broadcast] Stream ended. Duration:', formatDuration(duration), 'Viewers:', viewerCount, 'Diamonds:', diamonds);
    navigation.goBack();
  }, [duration, viewerCount, diamonds, formatDuration, navigation]);

  const animateHeart = useCallback(() => {
    setLikeCount(prev => prev + 1);
    heartAnim.setValue(0);
    Animated.sequence([
      Animated.spring(heartAnim, { toValue: 1, useNativeDriver: true, tension: 120, friction: 5 }),
      Animated.timing(heartAnim, { toValue: 0, duration: 600, delay: 200, useNativeDriver: true }),
    ]).start();
  }, [heartAnim]);

  const handleApplyFilters = useCallback((filters: Record<string, number>) => {
    setActiveFilters(filters);
    console.log('[Broadcast] Beauty filters applied:', filters);
  }, []);

  const handleStickersChange = useCallback((stickers: ActiveSticker[]) => {
    setActiveStickers(stickers);
    console.log('[Broadcast] Active stickers changed:', stickers.length);
  }, []);

  const activeFilterCount = Object.values(activeFilters).filter(v => v > 0).length + activeStickers.length + (activeARFilter ? 1 : 0);

  const getSeatLayout = useCallback((count: number) => {
    if (count <= 3) return { topRow: [1, 2].slice(0, count - 1), bottomRow: [] as number[], cols: count - 1, seatSize: 64 };
    if (count === 4) return { topRow: [1, 2], bottomRow: [3], cols: 2, seatSize: 62 };
    if (count === 6) return { topRow: [1, 2, 3], bottomRow: [4, 5], cols: 3, seatSize: 58 };
    if (count === 9) return { topRow: [1, 2, 3], bottomRow: [4, 5, 6], thirdRow: [7, 8], cols: 3, seatSize: 52 };
    if (count === 12) return { topRow: [1, 2, 3, 4], bottomRow: [5, 6, 7, 8], thirdRow: [9, 10, 11], cols: 4, seatSize: 48 };
    return { topRow: [1, 2], bottomRow: [] as number[], cols: 2, seatSize: 64 };
  }, []);

  const renderSeat = useCallback((seat: RoomSeat, seatSize: number) => {
    const isHost = seat.index === 0;
    if (isHost) return null;

    const pulseAnim = seatPulseAnims[seat.index] ?? new Animated.Value(1);

    if (seat.isLocked) {
      return (
        <View key={seat.index} style={[roomStyles.seatWrap, { width: seatSize + 24 }]}>
          <View style={[roomStyles.lockedSeat, { width: seatSize, height: seatSize, borderRadius: seatSize / 2 }]}>
            <Lock size={16} color="#FF3B30" />
          </View>
          <Text style={roomStyles.seatLabel}>Locked</Text>
        </View>
      );
    }

    if (!seat.user) {
      return (
        <View key={seat.index} style={[roomStyles.seatWrap, { width: seatSize + 24 }]}>
          <View style={[roomStyles.emptySeat, { width: seatSize, height: seatSize, borderRadius: seatSize / 2 }]}>
            <Plus size={18} color="rgba(255,255,255,0.3)" />
          </View>
          <Text style={roomStyles.seatLabel}>Seat {seat.index + 1}</Text>
        </View>
      );
    }

    return (
      <View key={seat.index} style={[roomStyles.seatWrap, { width: seatSize + 24 }]}>
        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
          <View style={[roomStyles.seatAvatarContainer, { width: seatSize + 8, height: seatSize + 8, borderRadius: (seatSize + 8) / 2 }]}>
            <LinearGradient
              colors={seat.isSpeaking ? ['#FF2D55', '#FF6B8A', '#FF9500'] : ['rgba(123,47,255,0.4)', 'rgba(90,200,250,0.3)']}
              style={[roomStyles.seatGlowRing, { width: seatSize + 8, height: seatSize + 8, borderRadius: (seatSize + 8) / 2 }]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <Image source={{ uri: seat.user.avatar }} style={[roomStyles.seatAvatar, { width: seatSize, height: seatSize, borderRadius: seatSize / 2 }]} />
          </View>
        </Animated.View>
        {seat.isMuted && (
          <View style={roomStyles.seatMutedBadge}>
            <MicOff size={8} color="#FF3B30" />
          </View>
        )}
        <Text style={roomStyles.seatName} numberOfLines={1}>{seat.user.name.split(' ')[0]}</Text>
        <LevelBadge level={seat.user.level} size="tiny" />
      </View>
    );
  }, [seatPulseAnims]);

  const renderRoomLayout = () => {
    const layout = getSeatLayout(seatCount);
    const hostSeat = seats[0];
    const hostSize = 76;

    return (
      <View style={roomStyles.roomContainer}>
        <LinearGradient
          colors={['#0D0520', '#150830', '#0A0618']}
          style={StyleSheet.absoluteFill}
        />

        <View style={roomStyles.particlesContainer} pointerEvents="none">
          {Array.from({ length: 20 }).map((_, i) => (
            <View
              key={i}
              style={[
                roomStyles.particle,
                {
                  left: `${(i * 17 + 5) % 100}%` as any,
                  top: `${(i * 23 + 10) % 80}%` as any,
                  width: (i % 3) + 1.5,
                  height: (i % 3) + 1.5,
                  borderRadius: ((i % 3) + 1.5) / 2,
                  opacity: 0.15 + (i % 5) * 0.08,
                },
              ]}
            />
          ))}
        </View>

        <View style={[roomStyles.topBar, { paddingTop: insets.top + 6 }]}>
          <View style={roomStyles.hostInfoBar}>
            {hostSeat?.user && (
              <Image source={{ uri: hostSeat.user.avatar }} style={roomStyles.topBarAvatar} />
            )}
            <View style={roomStyles.hostMetaTop}>
              <Text style={roomStyles.hostNameTop} numberOfLines={1}>{streamTitle}</Text>
              <Text style={roomStyles.hostIdTop}>ID: {currentUser.specialId?.slice(0, 8) ?? currentUser.id.slice(0, 8)}</Text>
            </View>
          </View>
          <View style={roomStyles.topActions}>
            <View style={roomStyles.viewerChip}>
              <Eye size={11} color="#FFF" />
              <Text style={roomStyles.viewerText}>{viewerCount}</Text>
            </View>
            <View style={roomStyles.diamondChip}>
              <Text style={roomStyles.diamondIcon}>💎</Text>
              <Text style={roomStyles.diamondText}>{diamonds}</Text>
            </View>
            <TouchableOpacity style={roomStyles.closeBtn} onPress={() => setShowEndConfirm(true)} testID="end-broadcast-btn">
              <X size={16} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={roomStyles.liveBadgeRow}>
          <View style={roomStyles.liveBadge}>
            <Animated.View style={[roomStyles.liveDot, { opacity: liveIndicatorAnim }]} />
            <Text style={roomStyles.liveText}>LIVE</Text>
            <Text style={roomStyles.durationText}>{formatDuration(duration)}</Text>
          </View>
          <View style={roomStyles.likesBadge}>
            <Text style={roomStyles.likesIcon}>❤️</Text>
            <Text style={roomStyles.likesText}>{likeCount}</Text>
          </View>
        </View>

        <ScrollView style={roomStyles.scrollContent} showsVerticalScrollIndicator={false} contentContainerStyle={roomStyles.scrollInner}>
          {hostSeat?.user && (
            <View style={roomStyles.hostSection}>
              <Animated.View style={[roomStyles.hostGlowOuter, { opacity: hostGlowAnim }]}>
                <LinearGradient
                  colors={['#7B2FFF', '#FF2D55', '#FF9500']}
                  style={roomStyles.hostGlowGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                />
              </Animated.View>
              <View style={roomStyles.hostAvatarRing}>
                <LinearGradient
                  colors={['#FF2D55', '#7B2FFF', '#00D4FF']}
                  style={[roomStyles.hostRingGrad, { width: hostSize + 10, height: hostSize + 10, borderRadius: (hostSize + 10) / 2 }]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                />
                <Image source={{ uri: hostSeat.user.avatar }} style={[roomStyles.hostAvatar, { width: hostSize, height: hostSize, borderRadius: hostSize / 2 }]} />
                <View style={roomStyles.hostCrown}>
                  <Crown size={14} color="#FFD700" fill="#FFD700" />
                </View>
              </View>
              <Text style={roomStyles.hostName}>{hostSeat.user.name}</Text>
              <View style={roomStyles.hostLevelRow}>
                <LevelBadge level={hostSeat.user.level} size="tiny" />
                {isMicOn ? (
                  <View style={roomStyles.micOnBadge}>
                    <Mic size={10} color="#34C759" />
                  </View>
                ) : (
                  <View style={roomStyles.micOffBadge}>
                    <MicOff size={10} color="#FF3B30" />
                  </View>
                )}
              </View>
            </View>
          )}

          <View style={roomStyles.seatsArea}>
            <View style={roomStyles.seatRow}>
              {layout.topRow.map(idx => renderSeat(seats[idx] ?? { index: idx, user: null, isMuted: false, isSpeaking: false, isLocked: false }, layout.seatSize))}
            </View>
            {layout.bottomRow.length > 0 && (
              <View style={roomStyles.seatRow}>
                {layout.bottomRow.map(idx => renderSeat(seats[idx] ?? { index: idx, user: null, isMuted: false, isSpeaking: false, isLocked: false }, layout.seatSize))}
              </View>
            )}
            {(layout as any).thirdRow && (layout as any).thirdRow.length > 0 && (
              <View style={roomStyles.seatRow}>
                {((layout as any).thirdRow as number[]).map(idx => renderSeat(seats[idx] ?? { index: idx, user: null, isMuted: false, isSpeaking: false, isLocked: false }, layout.seatSize))}
              </View>
            )}
          </View>

          <View style={roomStyles.welcomeSection}>
            <LinearGradient
              colors={['rgba(123,47,255,0.12)', 'rgba(255,45,85,0.08)', 'transparent']}
              style={roomStyles.welcomeGrad}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Text style={roomStyles.welcomeText}>Welcome to {streamTitle}. Try to be nice. Respectful.</Text>
              <Text style={roomStyles.welcomeSubtext}>Have fun 🎉</Text>
            </LinearGradient>
          </View>

          <View style={roomStyles.controlRow}>
            <TouchableOpacity style={roomStyles.controlBtn} onPress={toggleMic} testID="toggle-mic-btn">
              <LinearGradient
                colors={isMicOn ? ['rgba(52,199,89,0.2)', 'rgba(52,199,89,0.05)'] : ['rgba(255,59,48,0.2)', 'rgba(255,59,48,0.05)']}
                style={roomStyles.controlBtnGrad}
              >
                {isMicOn ? <Mic size={18} color="#34C759" /> : <MicOff size={18} color="#FF3B30" />}
              </LinearGradient>
              <Text style={[roomStyles.controlLabel, isMicOn ? { color: '#34C759' } : { color: '#FF3B30' }]}>
                {isMicOn ? 'Mic On' : 'Muted'}
              </Text>
            </TouchableOpacity>

            {broadcastType === 'video' && (
              <>
                <TouchableOpacity style={roomStyles.controlBtn} onPress={toggleVideo} testID="toggle-video-btn">
                  <LinearGradient
                    colors={isVideoOn ? ['rgba(10,132,255,0.2)', 'rgba(10,132,255,0.05)'] : ['rgba(255,59,48,0.2)', 'rgba(255,59,48,0.05)']}
                    style={roomStyles.controlBtnGrad}
                  >
                    {isVideoOn ? <Video size={18} color="#0A84FF" /> : <VideoOff size={18} color="#FF3B30" />}
                  </LinearGradient>
                  <Text style={[roomStyles.controlLabel, isVideoOn ? { color: '#0A84FF' } : { color: '#FF3B30' }]}>
                    {isVideoOn ? 'Video On' : 'Video Off'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={roomStyles.controlBtn} onPress={toggleCameraFacing} testID="flip-cam-btn">
                  <LinearGradient
                    colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.02)']}
                    style={roomStyles.controlBtnGrad}
                  >
                    <FlipHorizontal size={18} color="#FFF" />
                  </LinearGradient>
                  <Text style={roomStyles.controlLabel}>Flip</Text>
                </TouchableOpacity>
              </>
            )}

            <TouchableOpacity style={roomStyles.controlBtn} onPress={() => setShowBeautyFilter(true)} testID="beauty-btn">
              <LinearGradient
                colors={activeFilterCount > 0 ? ['rgba(255,45,85,0.2)', 'rgba(255,107,138,0.05)'] : ['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.02)']}
                style={roomStyles.controlBtnGrad}
              >
                <Sparkles size={18} color={activeFilterCount > 0 ? '#FF6B8A' : '#FFF'} />
                {activeFilterCount > 0 && (
                  <View style={roomStyles.filterCountBadge}>
                    <Text style={roomStyles.filterCountText}>{activeFilterCount}</Text>
                  </View>
                )}
              </LinearGradient>
              <Text style={[roomStyles.controlLabel, activeFilterCount > 0 && { color: '#FF6B8A' }]}>Beauty</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        <View style={roomStyles.chatSection}>
          <FlatList
            ref={chatListRef}
            data={chatMessages}
            renderItem={renderRoomChatMsg}
            keyExtractor={item => item.id}
            style={roomStyles.chatList}
            contentContainerStyle={roomStyles.chatListContent}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => chatListRef.current?.scrollToEnd({ animated: true })}
          />
        </View>

        <View style={[roomStyles.bottomBar, { paddingBottom: insets.bottom + 8 }]}>
          <View style={roomStyles.chatInputFlex}>
            <ChatInput
              value={message}
              onChangeText={setMessage}
              onSend={handleSendMessage}
              variant="audio"
              placeholder="Say something..."
            />
          </View>
          <TouchableOpacity style={roomStyles.actionBtn} onPress={animateHeart}>
            <Heart size={20} color="#FF2D55" fill="#FF2D55" />
          </TouchableOpacity>
          <TouchableOpacity style={roomStyles.actionBtn} onPress={() => setShowGifts(true)}>
            <Gift size={20} color="#FFD700" />
          </TouchableOpacity>
          <TouchableOpacity style={roomStyles.actionBtn} onPress={() => setShowShareModalFn(true)} testID="share-btn">
            <Share2 size={18} color="#00D4FF" />
          </TouchableOpacity>
        </View>

        <Animated.View style={[roomStyles.floatingHeart, {
          opacity: heartAnim,
          transform: [{
            translateY: heartAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -100] }),
          }, {
            scale: heartAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.4, 1.4, 1] }),
          }],
        }]}>
          <Text style={roomStyles.floatingHeartText}>❤️</Text>
        </Animated.View>
      </View>
    );
  };

  const renderRoomChatMsg = useCallback(({ item }: { item: ChatMessage }) => {
    if (item.type === 'system') {
      return (
        <View style={roomStyles.chatRow}>
          <View style={roomStyles.systemMsgBg}>
            <Text style={roomStyles.systemText}>{item.text}</Text>
          </View>
        </View>
      );
    }
    if (item.type === 'gift') {
      return (
        <View style={roomStyles.chatRow}>
          <View style={roomStyles.giftMsgBg}>
            <Text style={roomStyles.giftMsgName}>{item.userName}</Text>
            <Text style={roomStyles.giftMsgText}> sent {item.giftName} x{item.giftCount}</Text>
          </View>
        </View>
      );
    }
    return (
      <View style={roomStyles.chatRow}>
        <View style={roomStyles.chatBubble}>
          <LevelBadge level={item.userLevel} size="tiny" />
          <Text style={roomStyles.chatMsgText}>
            <Text style={roomStyles.chatMsgName}>{item.userName}: </Text>
            {item.text}
          </Text>
        </View>
      </View>
    );
  }, []);

  const renderBeautyOverlay = () => {
    if (activeFilterCount === 0) return null;
    const whitening = activeFilters['whitening'] ?? 0;
    const smoothing = activeFilters['smoothing'] ?? 0;
    const rosy = activeFilters['rosy'] ?? 0;

    return (
      <View style={soloStyles.beautyOverlay} pointerEvents="none">
        {whitening > 0 && (
          <View style={[soloStyles.beautyLayer, { backgroundColor: `rgba(255,255,255,${(whitening / 100) * 0.15})` }]} />
        )}
        {smoothing > 0 && (
          <View style={[soloStyles.beautyLayer, { backgroundColor: `rgba(255,228,225,${(smoothing / 100) * 0.08})` }]} />
        )}
        {rosy > 0 && (
          <LinearGradient
            colors={['transparent', `rgba(255,107,138,${(rosy / 100) * 0.12})`, 'transparent']}
            style={soloStyles.beautyLayer}
            start={{ x: 0, y: 0.3 }}
            end={{ x: 1, y: 0.7 }}
          />
        )}
      </View>
    );
  };

  const renderSoloChatMessage = useCallback(({ item }: { item: ChatMessage }) => {
    if (item.type === 'system') {
      return (
        <View style={soloStyles.chatRow}>
          <View style={soloStyles.systemMsg}>
            <Text style={soloStyles.systemText}>{item.text}</Text>
          </View>
        </View>
      );
    }
    if (item.type === 'gift') {
      return (
        <View style={soloStyles.chatRow}>
          <View style={soloStyles.giftMsg}>
            <Text style={soloStyles.giftMsgName}>{item.userName}</Text>
            <Text style={soloStyles.giftMsgText}> sent {item.giftName} x{item.giftCount}</Text>
          </View>
        </View>
      );
    }
    return (
      <View style={soloStyles.chatRow}>
        <View style={soloStyles.chatBubble}>
          <View style={soloStyles.lvBadge}>
            <Text style={soloStyles.lvText}>Lv.{item.userLevel}</Text>
          </View>
          <Text style={soloStyles.chatName}>{item.userName}</Text>
          <Text style={soloStyles.chatText}>{item.text}</Text>
        </View>
      </View>
    );
  }, []);

  const renderCameraView = () => {
    if (broadcastType === 'audio' || !isVideoOn) {
      return (
        <View style={soloStyles.audioModeBg}>
          <LinearGradient colors={['#1A0A24', '#0B0B1A', '#0A1628']} style={StyleSheet.absoluteFill} />
          <View style={soloStyles.audioModeContent}>
            <View style={soloStyles.audioAvatarWrap}>
              <Image source={{ uri: currentUser.avatar }} style={soloStyles.audioAvatar} />
              <View style={soloStyles.audioWaveRing1} />
              <View style={soloStyles.audioWaveRing2} />
              {isMicOn && (
                <Animated.View style={[soloStyles.audioWaveRing3, { opacity: liveIndicatorAnim }]} />
              )}
            </View>
            <Text style={soloStyles.audioHostName}>{currentUser.name}</Text>
            <View style={soloStyles.audioStatusRow}>
              {isMicOn ? (
                <View style={soloStyles.audioOnBadge}>
                  <Mic size={12} color="#34C759" />
                  <Text style={soloStyles.audioOnText}>Audio Live</Text>
                </View>
              ) : (
                <View style={soloStyles.audioOffBadge}>
                  <MicOff size={12} color="#FF3B30" />
                  <Text style={soloStyles.audioOffText}>Muted</Text>
                </View>
              )}
            </View>
          </View>
        </View>
      );
    }

    if (Platform.OS === 'web') {
      return (
        <View style={soloStyles.webCameraPlaceholder}>
          <LinearGradient colors={['#1A0A24', '#0B0B1A', '#0A1628']} style={StyleSheet.absoluteFill} />
          <View style={soloStyles.webCameraContent}>
            <View style={soloStyles.webCameraIconWrap}>
              <CameraIcon size={40} color={Colors.textMuted} />
            </View>
            <Text style={soloStyles.webCameraTitle}>Video Broadcast Active</Text>
            <Text style={soloStyles.webCameraSubtitle}>Camera preview available on mobile</Text>
            <View style={soloStyles.webLivePulse}>
              <Animated.View style={[soloStyles.webLiveDot, { opacity: liveIndicatorAnim }]} />
              <Text style={soloStyles.webLiveLabel}>BROADCASTING</Text>
            </View>
          </View>
          {renderBeautyOverlay()}
          <BeautyStickerOverlay stickers={activeStickers} visible={activeStickers.length > 0} />
          <FaceARFilterOverlay filter={activeARFilter} visible={activeARFilter !== null} />
        </View>
      );
    }

    if (!hasCameraPermission) {
      return (
        <View style={soloStyles.webCameraPlaceholder}>
          <LinearGradient colors={['#1A0A24', '#0B0B1A']} style={StyleSheet.absoluteFill} />
          <CameraIcon size={40} color={Colors.primaryLight} />
          <Text style={soloStyles.webCameraTitle}>Camera access needed</Text>
          <TouchableOpacity style={soloStyles.permissionBtn} onPress={requestPermission}>
            <LinearGradient colors={['#FF2D55', '#FF4757']} style={soloStyles.permissionBtnGrad}>
              <Text style={soloStyles.permissionBtnText}>Grant Permission</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      );
    }

    if (!cameraDevice) {
      return (
        <View style={soloStyles.webCameraPlaceholder}>
          <LinearGradient colors={['#1A0A24', '#0B0B1A']} style={StyleSheet.absoluteFill} />
          <CameraIcon size={40} color={Colors.textMuted} />
          <Text style={soloStyles.webCameraTitle}>No camera found</Text>
        </View>
      );
    }

    return (
      <View style={StyleSheet.absoluteFill}>
        <Camera
          style={StyleSheet.absoluteFill}
          device={cameraDevice}
          isActive={isVideoOn}
          resizeMode="cover"
          onPreviewStarted={() => {
            setCameraReady(true);
            console.log('[Broadcast] Camera ready');
          }}
          onError={(error) => console.log('[Broadcast] Camera error:', error.message)}
        />
        {renderBeautyOverlay()}
        <BeautyStickerOverlay stickers={activeStickers} visible={activeStickers.length > 0} />
        <FaceARFilterOverlay filter={activeARFilter} visible={activeARFilter !== null} />
      </View>
    );
  };

  const renderSoloLayout = () => (
    <View style={soloStyles.container}>
      {renderCameraView()}

      <View style={[soloStyles.topBar, { paddingTop: insets.top + 4 }]}>
        <View style={soloStyles.topLeft}>
          <View style={soloStyles.hostChip}>
            <Image source={{ uri: currentUser.avatar }} style={soloStyles.hostAvatar} />
            <View style={soloStyles.hostInfo}>
              <Text style={soloStyles.hostName} numberOfLines={1}>{currentUser.name}</Text>
              <Text style={soloStyles.hostId}>ID: {currentUser.specialId?.slice(0, 8) ?? currentUser.id.slice(0, 8)}</Text>
            </View>
          </View>
          <View style={soloStyles.liveBadge}>
            <Animated.View style={[soloStyles.liveDot, { opacity: liveIndicatorAnim }]} />
            <Text style={soloStyles.liveText}>LIVE</Text>
            <Text style={soloStyles.durationText}>{formatDuration(duration)}</Text>
          </View>
        </View>
        <View style={soloStyles.topRight}>
          <Animated.View style={[soloStyles.viewerChip, { transform: [{ scale: viewerJoinAnim.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }]}>
            <Eye size={12} color="#FFF" />
            <Text style={soloStyles.viewerText}>{viewerCount}</Text>
          </Animated.View>
          <View style={soloStyles.diamondChip}>
            <Text style={soloStyles.diamondIcon}>💎</Text>
            <Text style={soloStyles.diamondText}>{diamonds}</Text>
          </View>
          <TouchableOpacity style={soloStyles.closeBtn} onPress={() => setShowEndConfirm(true)} testID="end-broadcast-btn">
            <X size={18} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>

      {streamTitle ? (
        <View style={[soloStyles.titleBar, { top: insets.top + 52 }]}>
          <Text style={soloStyles.streamTitle} numberOfLines={1}>{streamTitle}</Text>
        </View>
      ) : null}

      <View style={soloStyles.sideControls}>
        {broadcastType === 'video' && (
          <TouchableOpacity style={soloStyles.sideBtn} onPress={toggleCameraFacing} testID="flip-cam-btn">
            <FlipHorizontal size={20} color="#FFF" />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[soloStyles.sideBtn, !isVideoOn && broadcastType === 'video' && soloStyles.sideBtnOff]}
          onPress={toggleVideo}
          testID="toggle-video-btn"
        >
          {isVideoOn ? <Video size={20} color="#FFF" /> : <VideoOff size={20} color="#FF3B30" />}
        </TouchableOpacity>
        <TouchableOpacity
          style={[soloStyles.sideBtn, !isMicOn && soloStyles.sideBtnOff]}
          onPress={toggleMic}
          testID="toggle-mic-btn"
        >
          {isMicOn ? <Mic size={20} color="#FFF" /> : <MicOff size={20} color="#FF3B30" />}
        </TouchableOpacity>
        <TouchableOpacity
          style={[soloStyles.sideBtn, activeFilterCount > 0 && soloStyles.sideBtnActive]}
          onPress={() => setShowBeautyFilter(true)}
          testID="beauty-btn"
        >
          <Sparkles size={20} color={activeFilterCount > 0 ? '#FF6B8A' : '#FFF'} />
          {activeFilterCount > 0 && (
            <View style={soloStyles.sideBtnBadge}>
              <Text style={soloStyles.sideBtnBadgeText}>{activeFilterCount}</Text>
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={soloStyles.sideBtn} onPress={() => setShowChat(!showChat)}>
          <MessageCircle size={20} color={showChat ? '#00D4FF' : '#FFF'} />
        </TouchableOpacity>
      </View>

      <View style={[soloStyles.bottomSection, { paddingBottom: insets.bottom + 8 }]}>
        {showChat && (
          <FlatList
            ref={chatListRef}
            data={chatMessages}
            renderItem={renderSoloChatMessage}
            keyExtractor={item => item.id}
            style={soloStyles.chatList}
            showsVerticalScrollIndicator={false}
          />
        )}
        <View style={soloStyles.statsRow}>
          <View style={soloStyles.statChip}>
            <Heart size={12} color="#FF2D55" fill="#FF2D55" />
            <Text style={soloStyles.statText}>{likeCount}</Text>
          </View>
          <View style={soloStyles.statChip}>
            <Users size={12} color="#5AC8FA" />
            <Text style={soloStyles.statText}>{seatCount} seat{seatCount > 1 ? 's' : ''}</Text>
          </View>
          <View style={soloStyles.statChip}>
            <Shield size={12} color="#34C759" />
            <Text style={soloStyles.statText}>{broadcastType === 'video' ? 'Video' : 'Audio'}</Text>
          </View>
        </View>
        <View style={soloStyles.inputRow}>
          <View style={soloStyles.chatInputFlex}>
            <ChatInput
              value={message}
              onChangeText={setMessage}
              onSend={handleSendMessage}
              variant="stream"
              placeholder="Say something to your viewers..."
            />
          </View>
          <TouchableOpacity style={soloStyles.actionBtn} onPress={animateHeart}>
            <Heart size={22} color="#FF2D55" fill="#FF2D55" />
          </TouchableOpacity>
          <TouchableOpacity style={soloStyles.actionBtn} onPress={() => setShowGifts(true)}>
            <Gift size={22} color="#FFD700" />
          </TouchableOpacity>
          <TouchableOpacity style={soloStyles.actionBtn} onPress={() => setShowShareModalFn(true)} testID="share-btn">
            <Share2 size={20} color="#00D4FF" />
          </TouchableOpacity>
        </View>
      </View>

      <Animated.View style={[soloStyles.floatingHeart, {
        opacity: heartAnim,
        transform: [{
          translateY: heartAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -100] }),
        }, {
          scale: heartAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.4, 1.4, 1] }),
        }],
      }]}>
        <Text style={soloStyles.floatingHeartText}>❤️</Text>
      </Animated.View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <StatusBar barStyle="light-content" />

      {isRoomMode ? renderRoomLayout() : renderSoloLayout()}

      <BeautyFilterPanel
        visible={showBeautyFilter}
        onClose={() => setShowBeautyFilter(false)}
        onApply={handleApplyFilters}
        onStickersChange={handleStickersChange}
        onARFilterChange={setActiveARFilter}
      />

      <GiftPanel
        visible={showGifts}
        onClose={() => setShowGifts(false)}
        onSend={handleSendGift}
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

      <Modal
        visible={showEndConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEndConfirm(false)}
      >
        <View style={endStyles.endOverlay}>
          <View style={endStyles.endPanel}>
            <Text style={endStyles.endTitle}>End Broadcast?</Text>
            <Text style={endStyles.endSubtitle}>Your live stream will end and viewers will be disconnected.</Text>
            <View style={endStyles.endStatsRow}>
              <View style={endStyles.endStatItem}>
                <Text style={endStyles.endStatValue}>{formatDuration(duration)}</Text>
                <Text style={endStyles.endStatLabel}>Duration</Text>
              </View>
              <View style={endStyles.endStatDivider} />
              <View style={endStyles.endStatItem}>
                <Text style={endStyles.endStatValue}>{viewerCount}</Text>
                <Text style={endStyles.endStatLabel}>Viewers</Text>
              </View>
              <View style={endStyles.endStatDivider} />
              <View style={endStyles.endStatItem}>
                <Text style={endStyles.endStatValue}>💎 {diamonds}</Text>
                <Text style={endStyles.endStatLabel}>Diamonds</Text>
              </View>
            </View>
            <View style={endStyles.endActions}>
              <TouchableOpacity style={endStyles.endCancelBtn} onPress={() => setShowEndConfirm(false)}>
                <Text style={endStyles.endCancelText}>Continue Streaming</Text>
              </TouchableOpacity>
              <TouchableOpacity style={endStyles.endConfirmBtn} onPress={endBroadcast}>
                <LinearGradient colors={['#FF3B30', '#FF2D55']} style={endStyles.endConfirmGrad}>
                  <Text style={endStyles.endConfirmText}>End Broadcast</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const setShowShareModalFn = (_v: boolean) => {
  console.log('[Broadcast] Share modal toggled');
};

const roomStyles = StyleSheet.create({
  roomContainer: {
    flex: 1,
  },
  particlesContainer: {
    ...StyleSheet.absoluteFill,
    zIndex: 1,
  },
  particle: {
    position: 'absolute',
    backgroundColor: '#FFF',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    zIndex: 20,
  },
  hostInfoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 22,
    paddingRight: 12,
    paddingLeft: 3,
    paddingVertical: 3,
    gap: 8,
    maxWidth: width * 0.5,
  },
  topBarAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: '#FF2D55',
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
    color: 'rgba(255,255,255,0.45)',
    fontSize: 9,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  viewerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  viewerText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  diamondChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 3,
  },
  diamondIcon: {
    fontSize: 11,
  },
  diamondText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginTop: 6,
    gap: 8,
    zIndex: 10,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,45,85,0.8)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFF',
  },
  liveText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '900' as const,
    letterSpacing: 0.8,
  },
  durationText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    fontWeight: '600' as const,
  },
  likesBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 4,
  },
  likesIcon: {
    fontSize: 11,
  },
  likesText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '600' as const,
  },
  scrollContent: {
    flex: 1,
    zIndex: 5,
  },
  scrollInner: {
    paddingBottom: 10,
  },
  hostSection: {
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 8,
    zIndex: 10,
  },
  hostGlowOuter: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: 'hidden',
    top: -12,
  },
  hostGlowGradient: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  hostAvatarRing: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  hostRingGrad: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostAvatar: {
    borderWidth: 3,
    borderColor: '#0D0520',
    zIndex: 2,
  },
  hostCrown: {
    position: 'absolute',
    top: -6,
    right: -4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 12,
    padding: 3,
    zIndex: 5,
  },
  hostName: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '800' as const,
    marginTop: 8,
    letterSpacing: 0.3,
  },
  hostLevelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  micOnBadge: {
    backgroundColor: 'rgba(52,199,89,0.15)',
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(52,199,89,0.3)',
  },
  micOffBadge: {
    backgroundColor: 'rgba(255,59,48,0.15)',
    borderRadius: 8,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.3)',
  },
  seatsArea: {
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 14,
    zIndex: 10,
  },
  seatRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  seatWrap: {
    alignItems: 'center',
    gap: 4,
  },
  seatAvatarContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  seatGlowRing: {
    position: 'absolute',
  },
  seatAvatar: {
    borderWidth: 2,
    borderColor: '#0D0520',
    zIndex: 2,
  },
  seatMutedBadge: {
    position: 'absolute',
    bottom: 16,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 8,
    padding: 3,
    zIndex: 5,
  },
  seatName: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 10,
    fontWeight: '600' as const,
    textAlign: 'center' as const,
    maxWidth: 70,
  },
  emptySeat: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.1)',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedSeat: {
    backgroundColor: 'rgba(255,59,48,0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,59,48,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatLabel: {
    color: 'rgba(255,255,255,0.35)',
    fontSize: 9,
    fontWeight: '500' as const,
  },
  welcomeSection: {
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 14,
    overflow: 'hidden',
    zIndex: 10,
  },
  welcomeGrad: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 0.5,
    borderColor: 'rgba(123,47,255,0.15)',
  },
  welcomeText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center' as const,
  },
  welcomeSubtext: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 11,
    textAlign: 'center' as const,
    marginTop: 2,
  },
  controlRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 16,
    paddingHorizontal: 16,
    zIndex: 10,
  },
  controlBtn: {
    alignItems: 'center',
    gap: 4,
  },
  controlBtnGrad: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  controlLabel: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: 9,
    fontWeight: '600' as const,
  },
  filterCountBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FF2D55',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterCountText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '800' as const,
  },
  chatSection: {
    maxHeight: height * 0.22,
    paddingHorizontal: 12,
    zIndex: 10,
  },
  chatList: {
    maxHeight: height * 0.2,
  },
  chatListContent: {
    paddingBottom: 4,
  },
  chatRow: {
    marginBottom: 3,
  },
  systemMsgBg: {
    alignSelf: 'flex-start',
  },
  systemText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 10,
    fontStyle: 'italic' as const,
  },
  giftMsgBg: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,45,85,0.25)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  giftMsgName: {
    color: '#FF6B8A',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  giftMsgText: {
    color: '#FFD700',
    fontSize: 11,
  },
  chatBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
    maxWidth: width * 0.75,
    gap: 4,
    flexWrap: 'wrap',
  },
  chatMsgText: {
    color: '#FFF',
    fontSize: 11,
  },
  chatMsgName: {
    color: '#5AC8FA',
    fontWeight: '600' as const,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
    zIndex: 20,
  },
  chatInputFlex: {
    flex: 1,
  },
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingHeart: {
    position: 'absolute',
    right: 50,
    bottom: 130,
    zIndex: 50,
  },
  floatingHeartText: {
    fontSize: 32,
  },
});

const soloStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 12,
    zIndex: 20,
  },
  topLeft: {
    gap: 6,
  },
  hostChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 22,
    paddingRight: 12,
    paddingLeft: 3,
    paddingVertical: 3,
    gap: 8,
  },
  hostAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FF2D55',
  },
  hostInfo: {
    maxWidth: 100,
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
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,45,85,0.85)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 5,
    alignSelf: 'flex-start',
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FFF',
  },
  liveText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '900' as const,
    letterSpacing: 1,
  },
  durationText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 10,
    fontWeight: '600' as const,
    marginLeft: 2,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  viewerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 4,
  },
  viewerText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  diamondChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 3,
  },
  diamondIcon: {
    fontSize: 11,
  },
  diamondText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBar: {
    position: 'absolute',
    left: 12,
    right: 80,
    zIndex: 15,
  },
  streamTitle: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    fontWeight: '600' as const,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: 'hidden',
  },
  sideControls: {
    position: 'absolute',
    right: 10,
    top: '35%',
    zIndex: 20,
    gap: 12,
  },
  sideBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  sideBtnOff: {
    backgroundColor: 'rgba(255,59,48,0.25)',
    borderColor: 'rgba(255,59,48,0.4)',
  },
  sideBtnActive: {
    backgroundColor: 'rgba(255,45,85,0.2)',
    borderColor: 'rgba(255,107,138,0.4)',
  },
  sideBtnBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FF2D55',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#000',
  },
  sideBtnBadgeText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '800' as const,
  },
  bottomSection: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    zIndex: 15,
  },
  chatList: {
    maxHeight: height * 0.3,
    marginBottom: 6,
  },
  chatRow: {
    marginBottom: 3,
  },
  chatBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 5,
    alignSelf: 'flex-start',
    maxWidth: width * 0.7,
    gap: 4,
    flexWrap: 'wrap',
  },
  lvBadge: {
    backgroundColor: '#7B61FF',
    borderRadius: 5,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  lvText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '700' as const,
  },
  chatName: {
    color: '#5AC8FA',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  chatText: {
    color: '#FFF',
    fontSize: 11,
  },
  systemMsg: {
    alignSelf: 'flex-start',
  },
  systemText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontStyle: 'italic' as const,
  },
  giftMsg: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,45,85,0.3)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  giftMsgName: {
    color: '#FF6B8A',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  giftMsgText: {
    color: '#FFD700',
    fontSize: 11,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 10,
    fontWeight: '600' as const,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chatInputFlex: {
    flex: 1,
  },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingHeart: {
    position: 'absolute',
    right: 50,
    bottom: 130,
    zIndex: 50,
  },
  floatingHeartText: {
    fontSize: 32,
  },
  beautyOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 5,
  },
  beautyLayer: {
    ...StyleSheet.absoluteFill,
  },
  audioModeBg: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioModeContent: {
    alignItems: 'center',
    gap: 16,
  },
  audioAvatarWrap: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#7B2FFF',
    zIndex: 5,
  },
  audioWaveRing1: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: 'rgba(123,47,255,0.3)',
  },
  audioWaveRing2: {
    position: 'absolute',
    width: 115,
    height: 115,
    borderRadius: 57.5,
    borderWidth: 1.5,
    borderColor: 'rgba(123,47,255,0.15)',
  },
  audioWaveRing3: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 1,
    borderColor: 'rgba(123,47,255,0.1)',
  },
  audioHostName: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '800' as const,
    letterSpacing: 0.3,
  },
  audioStatusRow: {
    marginTop: 4,
  },
  audioOnBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(52,199,89,0.15)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(52,199,89,0.3)',
  },
  audioOnText: {
    color: '#34C759',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  audioOffBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,59,48,0.15)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.3)',
  },
  audioOffText: {
    color: '#FF3B30',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  webCameraPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  webCameraContent: {
    alignItems: 'center',
    gap: 10,
  },
  webCameraIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 8,
  },
  webCameraTitle: {
    color: Colors.textSecondary,
    fontSize: 16,
    fontWeight: '700' as const,
  },
  webCameraSubtitle: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  webLivePulse: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    backgroundColor: 'rgba(255,45,85,0.15)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,45,85,0.3)',
  },
  webLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF2D55',
  },
  webLiveLabel: {
    color: '#FF2D55',
    fontSize: 12,
    fontWeight: '800' as const,
    letterSpacing: 1,
  },
  permissionBtn: {
    borderRadius: 20,
    overflow: 'hidden',
    marginTop: 4,
  },
  permissionBtnGrad: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  permissionBtnText: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '700' as const,
  },
});

const endStyles = StyleSheet.create({
  endOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  endPanel: {
    backgroundColor: '#141428',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  endTitle: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: '800' as const,
    marginBottom: 8,
  },
  endSubtitle: {
    color: Colors.textMuted,
    fontSize: 14,
    textAlign: 'center' as const,
    marginBottom: 20,
    lineHeight: 20,
  },
  endStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 24,
    width: '100%',
    justifyContent: 'space-around',
  },
  endStatItem: {
    alignItems: 'center',
    gap: 4,
  },
  endStatValue: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  endStatLabel: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600' as const,
  },
  endStatDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.darkBorder,
  },
  endActions: {
    width: '100%',
    gap: 10,
  },
  endCancelBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  endCancelText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
  },
  endConfirmBtn: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  endConfirmGrad: {
    paddingVertical: 14,
    alignItems: 'center',
    borderRadius: 16,
  },
  endConfirmText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
  },
});
