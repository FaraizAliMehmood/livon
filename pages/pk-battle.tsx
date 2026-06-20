import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, StatusBar,
  Dimensions, Animated, ScrollView, Modal, FlatList, TextInput, Platform,
  Image,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
  useMicrophonePermission,
} from 'react-native-vision-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import {
  X, Gift, Trophy,
  Users, Swords, VolumeX,
  Award, TrendingUp, Star, ChevronRight, Flame,
  UserPlus, Shuffle, Search, Send, Clock, Shield, Wifi,
  Smile, Mic, MicOff, Video, VideoOff, Diamond, History,
  StopCircle, Minus, FlipHorizontal, Camera as CameraIcon,
} from 'lucide-react-native';
import Colors from '../constants/colors';
import { getGiftSvgaUrl, getGiftSoundUrl } from '../lib/gift-assets';
import { mockPKBattle, mockPKPointsProfile, pkRewardTiers, mockUsers, mockChatMessages } from '../mocks/data';
import GiftPanel from '../components/GiftPanel';
import FullScreenGiftAnimation from '../components/FullScreenGiftAnimation';
import { Gift as GiftType, PKPointsProfile, PKRewardTier, PKTier, User, ChatMessage, PKMatchResult } from '../types';
import { currentUser } from '../mocks/data';
import FeatureGate from '../components/FeatureGate';
import AvatarWithFrame from '../components/AvatarWithFrame';
import { useZegoCloud } from '../providers/ZegoCloudProvider';
import type { RootStackParamList } from '../types/navigation';

type CameraFacing = 'front' | 'back';
type PKBattleNavigation = NativeStackNavigationProp<RootStackParamList, 'PKBattle'>;

const { width, height } = Dimensions.get('window');

type PKPhase = 'lobby' | 'matching' | 'battle';
type MatchMode = 'invite' | 'random';
type BattleResult = 'win' | 'loss' | 'draw' | null;

interface PKFriend {
  user: User;
  isOnline: boolean;
  pkWins: number;
  lastActive: string;
}

const mockPKFriends: PKFriend[] = mockUsers.map((u, i) => ({
  user: u,
  isOnline: i < 5,
  pkWins: Math.floor(Math.random() * 50) + 1,
  lastActive: ['Just now', '2m ago', '5m ago', '15m ago', '1h ago', '3h ago', 'Yesterday', '2d ago'][i],
}));

const COINS_PER_PK = 10000;
const POINTS_PER_WIN = 3;
const POINTS_PER_DRAW = 1;
const POINTS_TO_EARNING = 1000;
const DIAMONDS_PER_10_WINS = 100;

function getTierForPoints(points: number): PKRewardTier {
  let current = pkRewardTiers[0];
  for (const tier of pkRewardTiers) {
    if (points >= tier.minPoints) current = tier;
  }
  return current;
}

function getNextTier(currentTier: PKTier): PKRewardTier | null {
  const idx = pkRewardTiers.findIndex(t => t.tier === currentTier);
  if (idx < pkRewardTiers.length - 1) return pkRewardTiers[idx + 1];
  return null;
}

function formatTimeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function getRandomLossCoins(): number {
  const options = [500, 1000, 1500, 2000, 2500, 3000];
  return options[Math.floor(Math.random() * options.length)];
}

export default function PKBattleScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<PKBattleNavigation>();
  const [pkPhase, setPkPhase] = useState<PKPhase>('lobby');
  const [matchMode, setMatchMode] = useState<MatchMode>('random');
  const [showInviteModal, setShowInviteModal] = useState<boolean>(false);
  const [friendSearch, setFriendSearch] = useState<string>('');
  const [selectedFriend, setSelectedFriend] = useState<PKFriend | null>(null);
  const [matchingDots, setMatchingDots] = useState<number>(0);
  const [inviteSent, setInviteSent] = useState<Set<string>>(new Set());
  const [showGifts, setShowGifts] = useState<boolean>(false);
  const [showPointsPanel, setShowPointsPanel] = useState<boolean>(false);
  const [showHistoryPanel, setShowHistoryPanel] = useState<boolean>(false);
  const [battle] = useState(mockPKBattle);
  const [pkProfile, setPkProfile] = useState<PKPointsProfile>(mockPKPointsProfile);
  const [mutedA, setMutedA] = useState<boolean>(false);
  const [mutedB, setMutedB] = useState<boolean>(false);
  const [timeLeft, setTimeLeft] = useState<number>(battle.timeRemaining);
  const [battleFinished, setBattleFinished] = useState<boolean>(false);
  const [battleResultType, setBattleResultType] = useState<BattleResult>(null);
  const [resultPointsA, setResultPointsA] = useState<number>(0);
  const [resultPointsB, setResultPointsB] = useState<number>(0);
  const [resultCoinsLostA, setResultCoinsLostA] = useState<number>(0);
  const [resultCoinsLostB, setResultCoinsLostB] = useState<number>(0);
  const [diamondBonusEarned, setDiamondBonusEarned] = useState<number>(0);
  const [chatMessages] = useState<ChatMessage[]>(mockChatMessages.slice(0, 8));
  const [chatInput, setChatInput] = useState<string>('');
  const [showEndConfirm, setShowEndConfirm] = useState<boolean>(false);
  const [followedA, setFollowedA] = useState<boolean>(false);
  const [followedB, setFollowedB] = useState<boolean>(false);

  const [pkBroadcastMode, setPkBroadcastMode] = useState<'video' | 'audio'>('video');
  const [isMicOn, setIsMicOn] = useState<boolean>(true);
  const [isVideoOn, setIsVideoOn] = useState<boolean>(true);
  const [facing, setFacing] = useState<CameraFacing>('front');
  const [_cameraReady, setCameraReady] = useState<boolean>(false);
  const { hasPermission: hasCameraPermission, requestPermission: requestCameraPermission } = useCameraPermission();
  const { requestPermission: requestMicPermission } = useMicrophonePermission();
  const cameraDevice = useCameraDevice(facing);

  const requestPermission = useCallback(async () => {
    await requestCameraPermission();
    await requestMicPermission();
  }, [requestCameraPermission, requestMicPermission]);
  const [showBroadcastSettings, setShowBroadcastSettings] = useState<boolean>(false);
  const broadcastSettingsAnim = useRef(new Animated.Value(0)).current;

  const { isConfigured: isZegoReady, requestToken, joinRoom, leaveRoom } = useZegoCloud();

  useEffect(() => {
    if (isZegoReady && pkPhase === 'battle') {
      const roomId = `pk_room_${Date.now()}`;
      console.log('[PK Battle] Initializing ZegoCloud for PK room:', roomId);
      joinRoom(roomId, 'pk_battle', 'host');
      void requestToken(roomId).then(token => {
        if (token) {
          console.log('[PK Battle] Token received, broadcast ready');
        }
      });
    }
    return () => {
      if (pkPhase !== 'battle') leaveRoom();
    };
  }, [isZegoReady, pkPhase, requestToken, joinRoom, leaveRoom]);

  const spectatorBadgeAnim = useRef(new Animated.Value(0)).current;
  const lobbyPulseAnim = useRef(new Animated.Value(0)).current;
  const matchingScaleAnim = useRef(new Animated.Value(0.8)).current;
  const matchingRotateAnim = useRef(new Animated.Value(0)).current;
  const matchingOpacityAnim = useRef(new Animated.Value(0)).current;
  const radarAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const resultSlideAnim = useRef(new Animated.Value(0)).current;
  const resultOpacityAnim = useRef(new Animated.Value(0)).current;
  const pointsCountAnim = useRef(new Animated.Value(0)).current;
  const winGlowAnim = useRef(new Animated.Value(0)).current;
  const confettiAnim1 = useRef(new Animated.Value(0)).current;
  const confettiAnim2 = useRef(new Animated.Value(0)).current;
  const confettiAnim3 = useRef(new Animated.Value(0)).current;
  const resultScaleAnim = useRef(new Animated.Value(0.3)).current;
  const drawPulseAnim = useRef(new Animated.Value(1)).current;
  const lossShakeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const total = battle.scoreA + battle.scoreB;
    const ratio = total > 0 ? battle.scoreA / total : 0.5;
    Animated.spring(progressAnim, {
      toValue: ratio,
      useNativeDriver: false,
      tension: 60,
      friction: 10,
    }).start();
  }, [battle.scoreA, battle.scoreB, progressAnim]);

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

  useEffect(() => {
    if (pkPhase !== 'battle') return;
    const spectatorPulse = Animated.loop(
      Animated.sequence([
        Animated.timing(spectatorBadgeAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
        Animated.timing(spectatorBadgeAnim, { toValue: 0.7, duration: 1000, useNativeDriver: true }),
      ])
    );
    spectatorPulse.start();
    return () => spectatorPulse.stop();
  }, [pkPhase, spectatorBadgeAnim]);

  useEffect(() => {
    if (pkPhase !== 'battle') return;
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          setTimeout(() => triggerBattleResult(), 500);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pkPhase]);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(lobbyPulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(lobbyPulseAnim, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [lobbyPulseAnim]);

  useEffect(() => {
    if (pkPhase !== 'matching') return;
    const dotsInterval = setInterval(() => {
      setMatchingDots(prev => (prev + 1) % 4);
    }, 500);

    Animated.parallel([
      Animated.spring(matchingScaleAnim, { toValue: 1, useNativeDriver: true, tension: 40, friction: 6 }),
      Animated.timing(matchingOpacityAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]).start();

    const rotate = Animated.loop(
      Animated.timing(matchingRotateAnim, { toValue: 1, duration: 3000, useNativeDriver: true })
    );
    rotate.start();

    const radar = Animated.loop(
      Animated.sequence([
        Animated.timing(radarAnim, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(radarAnim, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    radar.start();

    const matchTimeout = setTimeout(() => {
      setPkPhase('battle');
    }, 4000);

    return () => {
      clearInterval(dotsInterval);
      rotate.stop();
      radar.stop();
      clearTimeout(matchTimeout);
    };
  }, [pkPhase, matchingScaleAnim, matchingRotateAnim, matchingOpacityAnim, radarAnim]);

  const togglePkMic = useCallback(() => {
    setIsMicOn(prev => !prev);
    console.log('[PK Battle] Mic toggled:', !isMicOn);
  }, [isMicOn]);

  const togglePkVideo = useCallback(() => {
    setIsVideoOn(prev => !prev);
    console.log('[PK Battle] Video toggled:', !isVideoOn);
  }, [isVideoOn]);

  const toggleCameraFacing = useCallback(() => {
    setFacing(current => (current === 'back' ? 'front' : 'back'));
    console.log('[PK Battle] Camera flipped');
  }, []);

  const openBroadcastSettings = useCallback(() => {
    setShowBroadcastSettings(true);
    Animated.spring(broadcastSettingsAnim, { toValue: 1, useNativeDriver: true, tension: 80, friction: 10 }).start();
  }, [broadcastSettingsAnim]);

  const closeBroadcastSettings = useCallback(() => {
    Animated.timing(broadcastSettingsAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setShowBroadcastSettings(false);
    });
  }, [broadcastSettingsAnim]);

  const handleStartRandomPK = useCallback(() => {
    console.log('Starting random PK match, mode:', pkBroadcastMode);
    setMatchMode('random');
    setPkPhase('matching');
  }, [pkBroadcastMode]);

  const handleInviteFriend = useCallback((friend: PKFriend) => {
    console.log('Inviting friend for PK:', friend.user.name);
    setInviteSent(prev => new Set(prev).add(friend.user.id));
    setSelectedFriend(friend);
    setTimeout(() => {
      setShowInviteModal(false);
      setMatchMode('invite');
      setPkPhase('matching');
    }, 1200);
  }, []);

  const filteredFriends = mockPKFriends.filter(f =>
    f.user.name.toLowerCase().includes(friendSearch.toLowerCase())
  ).sort((a, b) => (b.isOnline ? 1 : 0) - (a.isOnline ? 1 : 0));

  const triggerBattleResult = useCallback(() => {
    let result: BattleResult;
    if (battle.scoreA > battle.scoreB) {
      result = 'win';
    } else if (battle.scoreA < battle.scoreB) {
      result = 'loss';
    } else {
      result = 'draw';
    }

    setBattleResultType(result);
    setBattleFinished(true);

    const randomLossCoins = getRandomLossCoins();

    let ptsA = 0;
    let ptsB = 0;
    let lossCoinsA = 0;
    let lossCoinsB = 0;
    let diamondBonus = 0;

    if (result === 'win') {
      ptsA = POINTS_PER_WIN;
      ptsB = 0;
      lossCoinsB = randomLossCoins;
      const newWins = pkProfile.totalWins + 1;
      if (newWins % 10 === 0) {
        diamondBonus = DIAMONDS_PER_10_WINS;
      }
    } else if (result === 'loss') {
      ptsA = 0;
      ptsB = POINTS_PER_WIN;
      lossCoinsA = randomLossCoins;
    } else {
      ptsA = POINTS_PER_DRAW;
      ptsB = POINTS_PER_DRAW;
    }

    setResultPointsA(ptsA);
    setResultPointsB(ptsB);
    setResultCoinsLostA(lossCoinsA);
    setResultCoinsLostB(lossCoinsB);
    setDiamondBonusEarned(diamondBonus);

    const newMatch: PKMatchResult = {
      id: `pm_${Date.now()}`,
      opponentName: battle.hostB.name,
      opponentAvatar: battle.hostB.avatar,
      result: result === 'win' ? 'win' : result === 'loss' ? 'loss' : 'draw',
      pointsEarned: ptsA,
      bonusEarned: ptsA > 0 ? ptsA * (pkProfile.bonusMultiplier - 1) : 0,
      coinsWagered: COINS_PER_PK,
      timestamp: Date.now(),
    };

    setPkProfile(prev => ({
      ...prev,
      totalPoints: prev.totalPoints + ptsA,
      totalWins: result === 'win' ? prev.totalWins + 1 : prev.totalWins,
      totalLosses: result === 'loss' ? prev.totalLosses + 1 : prev.totalLosses,
      totalDraws: result === 'draw' ? prev.totalDraws + 1 : prev.totalDraws,
      currentStreak: result === 'win' ? prev.currentStreak + 1 : 0,
      bestStreak: result === 'win' ? Math.max(prev.bestStreak, prev.currentStreak + 1) : prev.bestStreak,
      recentMatches: [newMatch, ...prev.recentMatches],
    }));

    Animated.parallel([
      Animated.spring(resultSlideAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 50,
        friction: 8,
      }),
      Animated.timing(resultOpacityAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.spring(resultScaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 80,
        friction: 6,
      }),
    ]).start();

    if (result === 'win') {
      const glow = Animated.loop(
        Animated.sequence([
          Animated.timing(winGlowAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
          Animated.timing(winGlowAnim, { toValue: 0.3, duration: 600, useNativeDriver: true }),
        ])
      );
      glow.start();

      Animated.stagger(200, [
        Animated.timing(confettiAnim1, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(confettiAnim2, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(confettiAnim3, { toValue: 1, duration: 1500, useNativeDriver: true }),
      ]).start();

      Animated.timing(pointsCountAnim, {
        toValue: POINTS_PER_WIN,
        duration: 1200,
        useNativeDriver: false,
      }).start();
    } else if (result === 'draw') {
      const drawPulse = Animated.loop(
        Animated.sequence([
          Animated.timing(drawPulseAnim, { toValue: 1.1, duration: 500, useNativeDriver: true }),
          Animated.timing(drawPulseAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        ])
      );
      drawPulse.start();
    } else {
      Animated.sequence([
        Animated.timing(lossShakeAnim, { toValue: 10, duration: 80, useNativeDriver: true }),
        Animated.timing(lossShakeAnim, { toValue: -10, duration: 80, useNativeDriver: true }),
        Animated.timing(lossShakeAnim, { toValue: 8, duration: 80, useNativeDriver: true }),
        Animated.timing(lossShakeAnim, { toValue: -8, duration: 80, useNativeDriver: true }),
        Animated.timing(lossShakeAnim, { toValue: 4, duration: 80, useNativeDriver: true }),
        Animated.timing(lossShakeAnim, { toValue: 0, duration: 80, useNativeDriver: true }),
      ]).start();
    }

    console.log('PK Result:', result, 'Points A:', ptsA, 'Points B:', ptsB, 'Loss coins:', randomLossCoins, 'Diamond bonus:', diamondBonus);
  }, [battle.scoreA, battle.scoreB, battle.hostB.name, battle.hostB.avatar, pkProfile.totalWins, pkProfile.bonusMultiplier, resultSlideAnim, resultOpacityAnim, resultScaleAnim, winGlowAnim, confettiAnim1, confettiAnim2, confettiAnim3, pointsCountAnim, drawPulseAnim, lossShakeAnim]);

  const handleEndPK = useCallback(() => {
    setShowEndConfirm(false);
    setTimeLeft(0);
    setTimeout(() => triggerBattleResult(), 300);
  }, [triggerBattleResult]);

  const handleCloseResult = useCallback(() => {
    setBattleFinished(false);
    setBattleResultType(null);
    resultSlideAnim.setValue(0);
    resultOpacityAnim.setValue(0);
    resultScaleAnim.setValue(0.3);
    winGlowAnim.setValue(0);
    confettiAnim1.setValue(0);
    confettiAnim2.setValue(0);
    confettiAnim3.setValue(0);
    pointsCountAnim.setValue(0);
    drawPulseAnim.setValue(1);
    lossShakeAnim.setValue(0);
    setPkPhase('lobby');
  }, [resultSlideAnim, resultOpacityAnim, resultScaleAnim, winGlowAnim, confettiAnim1, confettiAnim2, confettiAnim3, pointsCountAnim, drawPulseAnim, lossShakeAnim]);

  const formatTime = (seconds: number): string => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const [fullScreenGift, setFullScreenGift] = useState<{ icon: string; name: string; sender: string; count: number; pngUrl?: string; svgaUrl?: string; animationFileName?: string; soundUrl?: string } | null>(null);

  const handleSendGift = useCallback((gift: GiftType, count: number) => {
    console.log('PK gift:', gift.name, count);
    setShowGifts(false);
    const giftSvgaUrl = getGiftSvgaUrl(gift);
    const giftSoundUrl = getGiftSoundUrl(gift);
    setTimeout(() => {
      setFullScreenGift({ icon: gift.icon, name: gift.name, sender: currentUser.name, count, pngUrl: gift.pngUrl, svgaUrl: giftSvgaUrl, animationFileName: gift.animationFile?.fileName, soundUrl: giftSoundUrl });
      console.log('[PKBattle] Full-screen gift animation triggered:', gift.name, 'x', count);
    }, 350);
  }, []);

  const currentTierData = getTierForPoints(pkProfile.totalPoints);
  const nextTierData = getNextTier(currentTierData.tier);
  const tierProgress = nextTierData
    ? (pkProfile.totalPoints - currentTierData.minPoints) / (nextTierData.minPoints - currentTierData.minPoints)
    : 1;
  const earningsFromPoints = Math.floor(pkProfile.totalPoints / POINTS_TO_EARNING);
  const diamondsFromWins = Math.floor(pkProfile.totalWins / 10) * DIAMONDS_PER_10_WINS;
  const winsUntilNextDiamond = 10 - (pkProfile.totalWins % 10);

  const getResultGradient = (): readonly [string, string] => {
    if (battleResultType === 'win') return ['#1A3A1A', '#0A1A0A'] as const;
    if (battleResultType === 'loss') return ['#3A1A1A', '#1A0A0A'] as const;
    return ['#2A2A1A', '#1A1A0A'] as const;
  };

  const getResultTitle = (): string => {
    if (battleResultType === 'win') return 'VICTORY!';
    if (battleResultType === 'loss') return 'DEFEAT';
    return 'DRAW';
  };

  const getResultEmoji = (): string => {
    if (battleResultType === 'win') return '🏆';
    if (battleResultType === 'loss') return '💔';
    return '🤝';
  };

  const getResultColor = (): string => {
    if (battleResultType === 'win') return '#34C759';
    if (battleResultType === 'loss') return '#FF3B30';
    return '#FF9500';
  };

  const renderConfettiParticle = (anim: Animated.Value, xStart: number, color: string) => (
    <Animated.View
      style={[
        styles.confettiParticle,
        {
          backgroundColor: color,
          left: xStart,
          opacity: anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 0] }),
          transform: [
            { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-20, 200] }) },
            { rotate: anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '720deg'] }) },
            { scale: anim.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1.2, 0.5] }) },
          ],
        },
      ]}
    />
  );

  const renderPkCameraView = (side: 'left' | 'right') => {
    if (pkBroadcastMode === 'audio' || !isVideoOn) {
      return null;
    }
    if (side === 'right') return null;

    if (Platform.OS === 'web') {
      return (
        <View style={pkCameraStyles.webCameraWrap}>
          <CameraIcon size={24} color="rgba(255,255,255,0.4)" />
          <Text style={pkCameraStyles.webCameraLabel}>Video Live</Text>
          <View style={pkCameraStyles.webLiveBadge}>
            <View style={pkCameraStyles.webLiveDot} />
            <Text style={pkCameraStyles.webLiveText}>BROADCASTING</Text>
          </View>
        </View>
      );
    }

    if (!hasCameraPermission) {
      return (
        <View style={pkCameraStyles.webCameraWrap}>
          <CameraIcon size={24} color="rgba(255,255,255,0.4)" />
          <Text style={pkCameraStyles.webCameraLabel}>Camera needed</Text>
          <TouchableOpacity style={pkCameraStyles.permBtn} onPress={requestPermission}>
            <Text style={pkCameraStyles.permBtnText}>Grant</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (!cameraDevice) {
      return (
        <View style={pkCameraStyles.webCameraWrap}>
          <CameraIcon size={24} color="rgba(255,255,255,0.4)" />
          <Text style={pkCameraStyles.webCameraLabel}>No camera found</Text>
        </View>
      );
    }

    return (
      <Camera
        style={StyleSheet.absoluteFill}
        device={cameraDevice}
        isActive={pkPhase === 'battle' && isVideoOn}
        resizeMode="cover"
        onPreviewStarted={() => {
          setCameraReady(true);
          console.log('[PK Battle] Camera ready');
        }}
        onError={(error) => console.log('[PK Battle] Camera error:', error.message)}
      />
    );
  };

  const renderPkBroadcastControls = () => (
    <View style={pkCameraStyles.controlsRow}>
      <TouchableOpacity
        style={[pkCameraStyles.controlBtn, !isMicOn && pkCameraStyles.controlBtnOff]}
        onPress={togglePkMic}
        testID="pk-mic-toggle"
      >
        {isMicOn ? <Mic size={16} color="#FFF" /> : <MicOff size={16} color="#FF3B30" />}
      </TouchableOpacity>
      {pkBroadcastMode === 'video' && (
        <>
          <TouchableOpacity
            style={[pkCameraStyles.controlBtn, !isVideoOn && pkCameraStyles.controlBtnOff]}
            onPress={togglePkVideo}
            testID="pk-video-toggle"
          >
            {isVideoOn ? <Video size={16} color="#FFF" /> : <VideoOff size={16} color="#FF3B30" />}
          </TouchableOpacity>
          <TouchableOpacity
            style={pkCameraStyles.controlBtn}
            onPress={toggleCameraFacing}
            testID="pk-flip-cam"
          >
            <FlipHorizontal size={16} color="#FFF" />
          </TouchableOpacity>
        </>
      )}
    </View>
  );

  const renderBroadcastSettingsModal = () => (
    <Modal
      visible={showBroadcastSettings}
      transparent
      animationType="none"
      onRequestClose={closeBroadcastSettings}
    >
      <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={closeBroadcastSettings}>
        <Animated.View
          style={[
            pkCameraStyles.settingsPanel,
            {
              transform: [{
                translateY: broadcastSettingsAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [400, 0],
                }),
              }],
            },
          ]}
        >
          <TouchableOpacity activeOpacity={1} onPress={() => {}}>
            <View style={pkCameraStyles.settingsHandle} />
            <View style={pkCameraStyles.settingsHeader}>
              <Text style={pkCameraStyles.settingsTitle}>Broadcast Settings</Text>
              <TouchableOpacity onPress={closeBroadcastSettings}>
                <X size={20} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={pkCameraStyles.settingsLabel}>Broadcast Mode</Text>
            <View style={pkCameraStyles.modeRow}>
              <TouchableOpacity
                style={[pkCameraStyles.modeBtn, pkBroadcastMode === 'video' && pkCameraStyles.modeBtnActiveVideo]}
                onPress={() => { setPkBroadcastMode('video'); setIsVideoOn(true); console.log('[PK] Mode: video'); }}
                testID="pk-mode-video"
              >
                <LinearGradient
                  colors={pkBroadcastMode === 'video' ? ['#FF2D55', '#FF4757'] : ['transparent', 'transparent']}
                  style={pkCameraStyles.modeBtnGrad}
                >
                  <Video size={20} color={pkBroadcastMode === 'video' ? '#FFF' : Colors.textSecondary} />
                  <Text style={[pkCameraStyles.modeBtnLabel, pkBroadcastMode === 'video' && { color: '#FFF' }]}>Video Live</Text>
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity
                style={[pkCameraStyles.modeBtn, pkBroadcastMode === 'audio' && pkCameraStyles.modeBtnActiveAudio]}
                onPress={() => { setPkBroadcastMode('audio'); setIsVideoOn(false); console.log('[PK] Mode: audio'); }}
                testID="pk-mode-audio"
              >
                <LinearGradient
                  colors={pkBroadcastMode === 'audio' ? ['#7B2FFF', '#5B4CFF'] : ['transparent', 'transparent']}
                  style={pkCameraStyles.modeBtnGrad}
                >
                  <Mic size={20} color={pkBroadcastMode === 'audio' ? '#FFF' : Colors.textSecondary} />
                  <Text style={[pkCameraStyles.modeBtnLabel, pkBroadcastMode === 'audio' && { color: '#FFF' }]}>Audio Live</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>

            <Text style={pkCameraStyles.settingsLabel}>Controls</Text>
            <View style={pkCameraStyles.controlSettingsRow}>
              <TouchableOpacity
                style={[pkCameraStyles.controlSettingBtn, isMicOn && pkCameraStyles.controlSettingBtnOn]}
                onPress={togglePkMic}
              >
                {isMicOn ? <Mic size={18} color="#34C759" /> : <MicOff size={18} color="#FF3B30" />}
                <Text style={[pkCameraStyles.controlSettingLabel, isMicOn && { color: '#34C759' }]}>
                  {isMicOn ? 'Mic On' : 'Mic Off'}
                </Text>
              </TouchableOpacity>
              {pkBroadcastMode === 'video' && (
                <TouchableOpacity
                  style={[pkCameraStyles.controlSettingBtn, isVideoOn && pkCameraStyles.controlSettingBtnOn]}
                  onPress={togglePkVideo}
                >
                  {isVideoOn ? <Video size={18} color="#34C759" /> : <VideoOff size={18} color="#FF3B30" />}
                  <Text style={[pkCameraStyles.controlSettingLabel, isVideoOn && { color: '#34C759' }]}>
                    {isVideoOn ? 'Camera On' : 'Camera Off'}
                  </Text>
                </TouchableOpacity>
              )}
              {pkBroadcastMode === 'video' && (
                <TouchableOpacity
                  style={pkCameraStyles.controlSettingBtn}
                  onPress={toggleCameraFacing}
                >
                  <FlipHorizontal size={18} color="#5AC8FA" />
                  <Text style={[pkCameraStyles.controlSettingLabel, { color: '#5AC8FA' }]}>Flip</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={pkCameraStyles.statusRow}>
              <View style={[pkCameraStyles.statusBadge, { backgroundColor: isMicOn ? 'rgba(52,199,89,0.15)' : 'rgba(255,59,48,0.15)' }]}>
                {isMicOn ? <Mic size={12} color="#34C759" /> : <MicOff size={12} color="#FF3B30" />}
                <Text style={{ color: isMicOn ? '#34C759' : '#FF3B30', fontSize: 11, fontWeight: '600' as const }}>
                  {isMicOn ? 'Audio On' : 'Muted'}
                </Text>
              </View>
              <View style={[pkCameraStyles.statusBadge, { backgroundColor: isVideoOn ? 'rgba(52,199,89,0.15)' : 'rgba(255,59,48,0.15)' }]}>
                {isVideoOn ? <Video size={12} color="#34C759" /> : <VideoOff size={12} color="#FF3B30" />}
                <Text style={{ color: isVideoOn ? '#34C759' : '#FF3B30', fontSize: 11, fontWeight: '600' as const }}>
                  {isVideoOn ? 'Video On' : 'Video Off'}
                </Text>
              </View>
              <View style={pkCameraStyles.statusBadge}>
                <View style={pkCameraStyles.liveDotSmall} />
                <Text style={{ color: '#FF2D55', fontSize: 11, fontWeight: '700' as const }}>LIVE</Text>
              </View>
            </View>
          </TouchableOpacity>
        </Animated.View>
      </TouchableOpacity>
    </Modal>
  );

  const renderLobby = () => (
    <View style={styles.lobbyContainer}>
      <View style={[styles.lobbyHeader, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity style={styles.lobbyBackBtn} onPress={() => navigation.goBack()}>
          <X size={20} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.lobbyTitleWrap}>
          <Swords size={22} color="#FFD700" />
          <Text style={styles.lobbyTitle}>PK BATTLE</Text>
        </View>
        <TouchableOpacity style={styles.lobbyBackBtn} onPress={() => setShowHistoryPanel(true)} testID="pk-history-btn">
          <History size={20} color="#FFD700" />
        </TouchableOpacity>
      </View>

      <View style={styles.lobbyHeroSection}>
        <Animated.View style={[
          styles.lobbyHeroGlow,
          {
            opacity: lobbyPulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.7] }),
            transform: [{ scale: lobbyPulseAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.1] }) }],
          },
        ]}>
          <LinearGradient
            colors={['rgba(255,45,85,0.25)', 'rgba(255,215,0,0.15)', 'rgba(90,200,250,0.25)']}
            style={styles.lobbyHeroGlowInner}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
        </Animated.View>
        <View style={styles.lobbyHeroIcon}>
          <Swords size={48} color="#FFD700" />
        </View>
        <Text style={styles.lobbyHeroText}>Choose Your Battle Mode</Text>
        <Text style={styles.lobbyHeroSub}>Compete with friends or find a random opponent</Text>
      </View>

      <View style={styles.lobbyOptionsWrap}>
        <TouchableOpacity
          style={styles.lobbyOption}
          activeOpacity={0.8}
          onPress={() => setShowInviteModal(true)}
          testID="pk-invite-friend-btn"
        >
          <LinearGradient
            colors={['#1A2A4A', '#0F1A30']}
            style={styles.lobbyOptionGrad}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.lobbyOptionIconWrap}>
              <LinearGradient colors={['#0A84FF', '#5AC8FA']} style={styles.lobbyOptionIconBg}>
                <UserPlus size={26} color="#FFF" />
              </LinearGradient>
            </View>
            <View style={styles.lobbyOptionInfo}>
              <Text style={styles.lobbyOptionTitle}>Invite Friend</Text>
              <Text style={styles.lobbyOptionDesc}>Challenge a friend to PK battle</Text>
            </View>
            <View style={styles.lobbyOptionArrow}>
              <ChevronRight size={20} color={Colors.textSecondary} />
            </View>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.lobbyOption}
          activeOpacity={0.8}
          onPress={handleStartRandomPK}
          testID="pk-random-match-btn"
        >
          <LinearGradient
            colors={['#2A1A1A', '#301A0F']}
            style={styles.lobbyOptionGrad}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.lobbyOptionIconWrap}>
              <LinearGradient colors={['#FF2D55', '#FF6B8A']} style={styles.lobbyOptionIconBg}>
                <Shuffle size={26} color="#FFF" />
              </LinearGradient>
            </View>
            <View style={styles.lobbyOptionInfo}>
              <Text style={styles.lobbyOptionTitle}>Random PK</Text>
              <Text style={styles.lobbyOptionDesc}>Match with a random opponent</Text>
            </View>
            <View style={styles.lobbyOptionArrow}>
              <ChevronRight size={20} color={Colors.textSecondary} />
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </View>

      <View style={pkCameraStyles.lobbyBroadcastSection}>
        <Text style={pkCameraStyles.lobbyBroadcastTitle}>Broadcast Settings</Text>
        <View style={pkCameraStyles.lobbyModeRow}>
          <TouchableOpacity
            style={[pkCameraStyles.lobbyModeBtn, pkBroadcastMode === 'video' && pkCameraStyles.lobbyModeBtnActiveV]}
            onPress={() => { setPkBroadcastMode('video'); setIsVideoOn(true); }}
            testID="pk-lobby-video-mode"
          >
            <LinearGradient
              colors={pkBroadcastMode === 'video' ? ['#FF2D55', '#FF4757'] : ['rgba(255,255,255,0.06)', 'rgba(255,255,255,0.03)']}
              style={pkCameraStyles.lobbyModeBtnGrad}
            >
              <Video size={18} color={pkBroadcastMode === 'video' ? '#FFF' : Colors.textSecondary} />
              <View>
                <Text style={[pkCameraStyles.lobbyModeLabel, pkBroadcastMode === 'video' && { color: '#FFF' }]}>Video PK</Text>
                <Text style={pkCameraStyles.lobbyModeDesc}>Camera + Audio</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity
            style={[pkCameraStyles.lobbyModeBtn, pkBroadcastMode === 'audio' && pkCameraStyles.lobbyModeBtnActiveA]}
            onPress={() => { setPkBroadcastMode('audio'); setIsVideoOn(false); }}
            testID="pk-lobby-audio-mode"
          >
            <LinearGradient
              colors={pkBroadcastMode === 'audio' ? ['#7B2FFF', '#5B4CFF'] : ['rgba(255,255,255,0.06)', 'rgba(255,255,255,0.03)']}
              style={pkCameraStyles.lobbyModeBtnGrad}
            >
              <Mic size={18} color={pkBroadcastMode === 'audio' ? '#FFF' : Colors.textSecondary} />
              <View>
                <Text style={[pkCameraStyles.lobbyModeLabel, pkBroadcastMode === 'audio' && { color: '#FFF' }]}>Audio PK</Text>
                <Text style={pkCameraStyles.lobbyModeDesc}>Voice Only</Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </View>
        <View style={pkCameraStyles.lobbyStatusRow}>
          <View style={[pkCameraStyles.lobbyStatusChip, { backgroundColor: isMicOn ? 'rgba(52,199,89,0.12)' : 'rgba(255,59,48,0.12)' }]}>
            {isMicOn ? <Mic size={11} color="#34C759" /> : <MicOff size={11} color="#FF3B30" />}
            <Text style={{ color: isMicOn ? '#34C759' : '#FF3B30', fontSize: 10, fontWeight: '600' as const }}>Mic {isMicOn ? 'On' : 'Off'}</Text>
          </View>
          {pkBroadcastMode === 'video' && (
            <View style={[pkCameraStyles.lobbyStatusChip, { backgroundColor: isVideoOn ? 'rgba(52,199,89,0.12)' : 'rgba(255,59,48,0.12)' }]}>
              {isVideoOn ? <Video size={11} color="#34C759" /> : <VideoOff size={11} color="#FF3B30" />}
              <Text style={{ color: isVideoOn ? '#34C759' : '#FF3B30', fontSize: 10, fontWeight: '600' as const }}>Video {isVideoOn ? 'On' : 'Off'}</Text>
            </View>
          )}
          <View style={pkCameraStyles.lobbyStatusChip}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF2D55' }} />
            <Text style={{ color: '#FF2D55', fontSize: 10, fontWeight: '700' as const }}>Ready</Text>
          </View>
        </View>
      </View>

      <View style={styles.lobbyStatsSection}>
        <View style={styles.lobbyStatRow}>
          <View style={styles.lobbyStatItem}>
            <Trophy size={14} color="#FFD700" />
            <Text style={styles.lobbyStatValue}>{pkProfile.totalWins}</Text>
            <Text style={styles.lobbyStatLabel}>Wins</Text>
          </View>
          <View style={styles.lobbyStatDivider} />
          <View style={styles.lobbyStatItem}>
            <Flame size={14} color="#FF9500" />
            <Text style={styles.lobbyStatValue}>{pkProfile.currentStreak}</Text>
            <Text style={styles.lobbyStatLabel}>Streak</Text>
          </View>
          <View style={styles.lobbyStatDivider} />
          <View style={styles.lobbyStatItem}>
            <Star size={14} color={currentTierData.color} />
            <Text style={[styles.lobbyStatValue, { color: currentTierData.color }]}>{currentTierData.icon}</Text>
            <Text style={styles.lobbyStatLabel}>{currentTierData.label}</Text>
          </View>
          <View style={styles.lobbyStatDivider} />
          <View style={styles.lobbyStatItem}>
            <Diamond size={14} color="#B9F2FF" />
            <Text style={styles.lobbyStatValue}>{diamondsFromWins}</Text>
            <Text style={styles.lobbyStatLabel}>Diamonds</Text>
          </View>
        </View>

        <View style={styles.diamondProgressRow}>
          <Text style={styles.diamondProgressText}>
            {winsUntilNextDiamond} wins until +{DIAMONDS_PER_10_WINS} 💎
          </Text>
          <View style={styles.diamondProgressBar}>
            <View style={[styles.diamondProgressFill, { width: `${((10 - winsUntilNextDiamond) / 10) * 100}%` }]} />
          </View>
        </View>
      </View>

      <View style={styles.lobbyOnlinePK}>
        <View style={styles.lobbyOnlineHeader}>
          <Wifi size={12} color="#34C759" />
          <Text style={styles.lobbyOnlineTitle}>Online Players</Text>
          <View style={styles.lobbyOnlineCount}>
            <Text style={styles.lobbyOnlineCountText}>{mockPKFriends.filter(f => f.isOnline).length}</Text>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.lobbyOnlineList}>
          {mockPKFriends.filter(f => f.isOnline).map((friend) => (
            <TouchableOpacity
              key={friend.user.id}
              style={styles.lobbyOnlineItem}
              onPress={() => {
                setSelectedFriend(friend);
                setShowInviteModal(true);
              }}
            >
              <View style={styles.lobbyOnlineAvatarWrap}>
                <Image source={{ uri: friend.user.avatar }} style={styles.lobbyOnlineAvatar} />
                <View style={styles.lobbyOnlineDot} />
              </View>
              <Text style={styles.lobbyOnlineName} numberOfLines={1}>{friend.user.name.split(' ')[0]}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <Modal
        visible={showInviteModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowInviteModal(false)}
      >
        <View style={styles.inviteOverlay}>
          <View style={[styles.inviteContainer, { paddingBottom: insets.bottom + 16 }]}>
            <LinearGradient colors={['#1A1A2E', '#0F0F1E']} style={styles.inviteGrad}>
              <View style={styles.inviteHeader}>
                <Text style={styles.inviteTitle}>Invite to PK</Text>
                <TouchableOpacity onPress={() => setShowInviteModal(false)} style={styles.inviteCloseBtn}>
                  <X size={20} color="#FFF" />
                </TouchableOpacity>
              </View>

              <View style={styles.inviteSearchWrap}>
                <Search size={16} color={Colors.textMuted} />
                <TextInput
                  style={styles.inviteSearchInput}
                  placeholder="Search friends..."
                  placeholderTextColor={Colors.textMuted}
                  value={friendSearch}
                  onChangeText={setFriendSearch}
                />
              </View>

              <FlatList
                data={filteredFriends}
                keyExtractor={(item) => item.user.id}
                showsVerticalScrollIndicator={false}
                style={styles.inviteFriendList}
                renderItem={({ item }) => {
                  const isSent = inviteSent.has(item.user.id);
                  return (
                    <View style={styles.inviteFriendCard}>
                      <View style={styles.inviteFriendLeft}>
                        <View style={styles.inviteFriendAvatarWrap}>
                          <Image source={{ uri: item.user.avatar }} style={styles.inviteFriendAvatar} />
                          {item.isOnline && <View style={styles.inviteFriendOnline} />}
                        </View>
                        <View style={styles.inviteFriendInfo}>
                          <View style={styles.inviteFriendNameRow}>
                            <Text style={styles.inviteFriendName}>{item.user.name}</Text>
                            {item.user.isVip && (
                              <View style={styles.inviteFriendVip}>
                                <Text style={styles.inviteFriendVipText}>VIP</Text>
                              </View>
                            )}
                          </View>
                          <View style={styles.inviteFriendMeta}>
                            <Trophy size={10} color={Colors.textMuted} />
                            <Text style={styles.inviteFriendMetaText}>{item.pkWins} PK wins</Text>
                            <Text style={styles.inviteFriendMetaDot}>·</Text>
                            <Clock size={10} color={Colors.textMuted} />
                            <Text style={styles.inviteFriendMetaText}>{item.lastActive}</Text>
                          </View>
                        </View>
                      </View>
                      <TouchableOpacity
                        style={[
                          styles.inviteSendBtn,
                          !item.isOnline && styles.inviteSendBtnDisabled,
                          isSent && styles.inviteSentBtn,
                        ]}
                        onPress={() => !isSent && item.isOnline && handleInviteFriend(item)}
                        disabled={!item.isOnline || isSent}
                      >
                        {isSent ? (
                          <Text style={styles.inviteSentText}>Sent ✓</Text>
                        ) : (
                          <>
                            <Send size={14} color={item.isOnline ? '#FFF' : Colors.textMuted} />
                            <Text style={[
                              styles.inviteSendText,
                              !item.isOnline && { color: Colors.textMuted },
                            ]}>
                              {item.isOnline ? 'Invite' : 'Offline'}
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                  );
                }}
                ListEmptyComponent={
                  <View style={styles.inviteEmpty}>
                    <Users size={32} color={Colors.textMuted} />
                    <Text style={styles.inviteEmptyText}>No friends found</Text>
                  </View>
                }
              />
            </LinearGradient>
          </View>
        </View>
      </Modal>

      {renderHistoryPanel()}
    </View>
  );

  const renderMatching = () => {
    const spin = matchingRotateAnim.interpolate({
      inputRange: [0, 1],
      outputRange: ['0deg', '360deg'],
    });
    return (
      <View style={styles.matchingContainer}>
        <View style={[styles.matchingHeader, { paddingTop: insets.top + 12 }]}>
          <TouchableOpacity
            style={styles.matchingCancelBtn}
            onPress={() => {
              setPkPhase('lobby');
              matchingScaleAnim.setValue(0.8);
              matchingOpacityAnim.setValue(0);
            }}
          >
            <X size={20} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.matchingContent}>
          <Animated.View style={[
            styles.matchingRadarOuter,
            {
              opacity: radarAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.6, 0.2, 0] }),
              transform: [{ scale: radarAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 2.5] }) }],
            },
          ]}>
            <View style={styles.matchingRadarRing} />
          </Animated.View>

          <Animated.View style={[
            styles.matchingCenterCard,
            {
              transform: [{ scale: matchingScaleAnim }],
              opacity: matchingOpacityAnim,
            },
          ]}>
            <Animated.View style={[styles.matchingSpinBorder, { transform: [{ rotate: spin }] }]}>
              <LinearGradient
                colors={['#FF2D55', '#FFD700', '#5AC8FA', '#FF2D55']}
                style={styles.matchingSpinGrad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
            </Animated.View>
            <View style={styles.matchingInnerCircle}>
              <Swords size={40} color="#FFD700" />
            </View>
          </Animated.View>

          <Animated.View style={{ opacity: matchingOpacityAnim, marginTop: 30 }}>
            <Text style={styles.matchingTitle}>
              {matchMode === 'random' ? 'Finding Opponent' : `Waiting for ${selectedFriend?.user.name?.split(' ')[0] ?? 'Friend'}`}
              {'.'.repeat(matchingDots)}
            </Text>
            <Text style={styles.matchingSub}>
              {matchMode === 'random'
                ? 'Searching for a worthy challenger...'
                : 'Waiting for your friend to accept...'}
            </Text>
          </Animated.View>

          {matchMode === 'invite' && selectedFriend && (
            <Animated.View style={[styles.matchingFriendCard, { opacity: matchingOpacityAnim }]}>
              <Image source={{ uri: selectedFriend.user.avatar }} style={styles.matchingFriendAvatar} />
              <Text style={styles.matchingFriendName}>{selectedFriend.user.name}</Text>
              <View style={styles.matchingFriendBadge}>
                <Shield size={10} color="#FFD700" />
                <Text style={styles.matchingFriendLevel}>Lv. {selectedFriend.user.level}</Text>
              </View>
            </Animated.View>
          )}
        </View>
      </View>
    );
  };

  const mockTopGiftersA = mockUsers.slice(0, 3);
  const mockTopGiftersB = mockUsers.slice(3, 6);

  const renderPKChatMessage = useCallback(({ item }: { item: ChatMessage }) => {
    if (item.type === 'system') {
      return (
        <View style={styles.pkChatRow}>
          <View style={styles.pkSystemMsg}>
            <Text style={styles.pkSystemText}>{item.text}</Text>
          </View>
        </View>
      );
    }
    if (item.type === 'gift') {
      return (
        <View style={styles.pkChatRow}>
          <View style={styles.pkGiftMsg}>
            <Text style={styles.pkGiftMsgName}>{item.userName}</Text>
            <Text style={styles.pkGiftMsgText}> sent {item.giftName} x{item.giftCount}</Text>
          </View>
        </View>
      );
    }
    return (
      <View style={styles.pkChatRow}>
        <View style={styles.pkChatBubble}>
          <View style={styles.pkLvBadge}>
            <Text style={styles.pkLvText}>Lv {item.userLevel}</Text>
          </View>
          <Text style={styles.pkChatName}>{item.userName}:</Text>
          <Text style={styles.pkChatText}>{item.text}</Text>
        </View>
      </View>
    );
  }, []);

  const renderBattleResultOverlay = () => {
    if (!battleFinished || !battleResultType) return null;

    const resultColor = getResultColor();
    const gradColors = getResultGradient();

    return (
      <Animated.View
        style={[
          styles.resultOverlay,
          { opacity: resultOpacityAnim },
        ]}
      >
        {battleResultType === 'win' && (
          <View style={styles.confettiContainer}>
            {renderConfettiParticle(confettiAnim1, width * 0.15, '#FFD700')}
            {renderConfettiParticle(confettiAnim2, width * 0.45, '#FF2D55')}
            {renderConfettiParticle(confettiAnim3, width * 0.75, '#5AC8FA')}
            {renderConfettiParticle(confettiAnim1, width * 0.3, '#34C759')}
            {renderConfettiParticle(confettiAnim2, width * 0.6, '#FFD700')}
            {renderConfettiParticle(confettiAnim3, width * 0.85, '#FF6B8A')}
          </View>
        )}

        <Animated.View
          style={[
            styles.resultCard,
            {
              transform: [
                {
                  translateY: resultSlideAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [200, 0],
                  }),
                },
                { scale: resultScaleAnim },
                ...(battleResultType === 'loss' ? [{ translateX: lossShakeAnim }] : []),
              ],
            },
          ]}
        >
          <LinearGradient
            colors={[...gradColors]}
            style={styles.resultCardInner}
          >
            {battleResultType === 'win' && (
              <Animated.View style={[styles.resultGlowRing, { opacity: winGlowAnim }]}>
                <LinearGradient
                  colors={['rgba(255,215,0,0.3)', 'rgba(255,215,0,0)', 'rgba(52,199,89,0.2)']}
                  style={styles.resultGlowInner}
                />
              </Animated.View>
            )}

            <Animated.View style={battleResultType === 'draw' ? { transform: [{ scale: drawPulseAnim }] } : undefined}>
              <Text style={[styles.resultEmoji, { fontSize: 48 }]}>{getResultEmoji()}</Text>
            </Animated.View>

            <Text style={[styles.resultTitle, { color: resultColor }]}>
              {getResultTitle()}
            </Text>
            <Text style={styles.resultSubtitle}>
              {battle.hostA.name} vs {battle.hostB.name}
            </Text>

            <View style={styles.resultScoreRow}>
              <View style={styles.resultPlayerCol}>
                <Image source={{ uri: battle.hostA.avatar }} style={[styles.resultAvatar, battleResultType === 'win' && { borderColor: '#34C759' }]} />
                <Text style={styles.resultPlayerName} numberOfLines={1}>{battle.hostA.name}</Text>
                <Text style={[styles.resultPlayerScore, { color: '#FF2D55' }]}>
                  {battle.scoreA.toLocaleString()}
                </Text>
                <View style={[styles.resultPlayerBadge, { backgroundColor: battleResultType === 'win' ? 'rgba(52,199,89,0.2)' : battleResultType === 'draw' ? 'rgba(255,149,0,0.2)' : 'rgba(255,59,48,0.2)' }]}>
                  <Text style={[styles.resultPlayerBadgeText, { color: battleResultType === 'win' ? '#34C759' : battleResultType === 'draw' ? '#FF9500' : '#FF3B30' }]}>
                    {battleResultType === 'win' ? 'WINNER' : battleResultType === 'draw' ? 'DRAW' : 'LOST'}
                  </Text>
                </View>
              </View>
              <Text style={styles.resultVs}>VS</Text>
              <View style={styles.resultPlayerCol}>
                <Image source={{ uri: battle.hostB.avatar }} style={[styles.resultAvatar, battleResultType === 'loss' && { borderColor: '#34C759' }]} />
                <Text style={styles.resultPlayerName} numberOfLines={1}>{battle.hostB.name}</Text>
                <Text style={[styles.resultPlayerScore, { color: '#5AC8FA' }]}>
                  {battle.scoreB.toLocaleString()}
                </Text>
                <View style={[styles.resultPlayerBadge, { backgroundColor: battleResultType === 'loss' ? 'rgba(52,199,89,0.2)' : battleResultType === 'draw' ? 'rgba(255,149,0,0.2)' : 'rgba(255,59,48,0.2)' }]}>
                  <Text style={[styles.resultPlayerBadgeText, { color: battleResultType === 'loss' ? '#34C759' : battleResultType === 'draw' ? '#FF9500' : '#FF3B30' }]}>
                    {battleResultType === 'loss' ? 'WINNER' : battleResultType === 'draw' ? 'DRAW' : 'LOST'}
                  </Text>
                </View>
              </View>
            </View>

            <View style={styles.resultDivider} />

            <View style={styles.resultRewardsSection}>
              <View style={styles.resultRewardsSide}>
                <Text style={styles.resultRewardsLabel}>{battle.hostA.name}</Text>
                <View style={styles.resultRewardRow}>
                  <Star size={14} color="#FFD700" fill="#FFD700" />
                  <Text style={styles.resultRewardValue}>+{resultPointsA} pts</Text>
                </View>
                {resultCoinsLostA > 0 && (
                  <View style={styles.resultRewardRow}>
                    <Minus size={14} color="#FF3B30" />
                    <Text style={[styles.resultRewardValue, { color: '#FF3B30' }]}>-{resultCoinsLostA.toLocaleString()} coins</Text>
                  </View>
                )}
              </View>
              <View style={styles.resultRewardsDivider} />
              <View style={styles.resultRewardsSide}>
                <Text style={styles.resultRewardsLabel}>{battle.hostB.name}</Text>
                <View style={styles.resultRewardRow}>
                  <Star size={14} color="#FFD700" fill="#FFD700" />
                  <Text style={styles.resultRewardValue}>+{resultPointsB} pts</Text>
                </View>
                {resultCoinsLostB > 0 && (
                  <View style={styles.resultRewardRow}>
                    <Minus size={14} color="#FF3B30" />
                    <Text style={[styles.resultRewardValue, { color: '#FF3B30' }]}>-{resultCoinsLostB.toLocaleString()} coins</Text>
                  </View>
                )}
              </View>
            </View>

            {diamondBonusEarned > 0 && (
              <View style={styles.diamondBonusBanner}>
                <LinearGradient colors={['rgba(185,242,255,0.15)', 'rgba(185,242,255,0.05)']} style={styles.diamondBonusGrad}>
                  <Diamond size={18} color="#B9F2FF" />
                  <Text style={styles.diamondBonusText}>
                    +{diamondBonusEarned} Diamonds earned for {pkProfile.totalWins} PK wins!
                  </Text>
                </LinearGradient>
              </View>
            )}

            {battleResultType === 'win' && (
              <View style={styles.resultBonusBar}>
                <Text style={styles.resultBonusText}>
                  🎉 Tier bonus: x{currentTierData.bonusMultiplier} from {currentTierData.label}!
                </Text>
              </View>
            )}

            {battleResultType === 'draw' && (
              <View style={[styles.resultBonusBar, { borderColor: 'rgba(255,149,0,0.15)', backgroundColor: 'rgba(255,149,0,0.08)' }]}>
                <Text style={[styles.resultBonusText, { color: '#FF9500' }]}>
                  🤝 Both players earned {POINTS_PER_DRAW} point each
                </Text>
              </View>
            )}

            <View style={styles.resultButtonRow}>
              <TouchableOpacity
                style={styles.resultCloseBtn}
                onPress={handleCloseResult}
              >
                <Text style={styles.resultCloseBtnText}>Back to Lobby</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.resultRematchBtn}
                onPress={() => {
                  handleCloseResult();
                  setTimeout(() => handleStartRandomPK(), 300);
                }}
              >
                <Swords size={16} color="#FFF" />
                <Text style={styles.resultRematchText}>Rematch</Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </Animated.View>
      </Animated.View>
    );
  };

  const renderHistoryPanel = () => (
    <Modal
      visible={showHistoryPanel}
      animationType="slide"
      transparent
      onRequestClose={() => setShowHistoryPanel(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={[styles.historyPanelContainer, { paddingBottom: insets.bottom + 16 }]}>
          <LinearGradient colors={['#1A1A2E', '#0F0F1E']} style={styles.historyPanelGrad}>
            <View style={styles.historyPanelHeader}>
              <Text style={styles.historyPanelTitle}>PK History & Records</Text>
              <TouchableOpacity onPress={() => setShowHistoryPanel(false)} style={styles.historyPanelClose}>
                <X size={20} color="#FFF" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={styles.historyPanelScroll}>
              <View style={styles.historyOverviewCard}>
                <LinearGradient colors={['rgba(255,215,0,0.1)', 'rgba(0,0,0,0.2)']} style={styles.historyOverviewGrad}>
                  <View style={styles.historyOverviewRow}>
                    <View style={styles.historyOverviewItem}>
                      <Trophy size={20} color="#FFD700" />
                      <Text style={styles.historyOverviewValue}>{pkProfile.totalWins}</Text>
                      <Text style={styles.historyOverviewLabel}>Wins</Text>
                    </View>
                    <View style={styles.historyOverviewItem}>
                      <X size={20} color="#FF3B30" />
                      <Text style={styles.historyOverviewValue}>{pkProfile.totalLosses}</Text>
                      <Text style={styles.historyOverviewLabel}>Losses</Text>
                    </View>
                    <View style={styles.historyOverviewItem}>
                      <Minus size={20} color="#FF9500" />
                      <Text style={styles.historyOverviewValue}>{pkProfile.totalDraws}</Text>
                      <Text style={styles.historyOverviewLabel}>Draws</Text>
                    </View>
                    <View style={styles.historyOverviewItem}>
                      <Flame size={20} color="#FF6B8A" />
                      <Text style={styles.historyOverviewValue}>{pkProfile.bestStreak}</Text>
                      <Text style={styles.historyOverviewLabel}>Best Streak</Text>
                    </View>
                  </View>
                </LinearGradient>
              </View>

              <View style={styles.historyPointsCard}>
                <View style={styles.historyPointsRow}>
                  <View style={styles.historyPointsItem}>
                    <Star size={16} color="#FFD700" fill="#FFD700" />
                    <Text style={styles.historyPointsValue}>{pkProfile.totalPoints}</Text>
                    <Text style={styles.historyPointsLabel}>Total Points</Text>
                  </View>
                  <View style={styles.historyPointsDivider} />
                  <View style={styles.historyPointsItem}>
                    <Diamond size={16} color="#B9F2FF" />
                    <Text style={[styles.historyPointsValue, { color: '#B9F2FF' }]}>{diamondsFromWins}</Text>
                    <Text style={styles.historyPointsLabel}>Diamonds Earned</Text>
                  </View>
                  <View style={styles.historyPointsDivider} />
                  <View style={styles.historyPointsItem}>
                    <Award size={16} color={currentTierData.color} />
                    <Text style={[styles.historyPointsValue, { color: currentTierData.color }]}>{currentTierData.icon}</Text>
                    <Text style={styles.historyPointsLabel}>{currentTierData.label}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.historyRulesCard}>
                <Text style={styles.historyRulesTitle}>PK Rewards System</Text>
                <View style={styles.historyRuleRow}>
                  <View style={[styles.historyRuleDot, { backgroundColor: '#34C759' }]} />
                  <Text style={styles.historyRuleText}>Win: +{POINTS_PER_WIN} PK points, loser gets random coin deduction</Text>
                </View>
                <View style={styles.historyRuleRow}>
                  <View style={[styles.historyRuleDot, { backgroundColor: '#FF9500' }]} />
                  <Text style={styles.historyRuleText}>Draw: Both get +{POINTS_PER_DRAW} PK point</Text>
                </View>
                <View style={styles.historyRuleRow}>
                  <View style={[styles.historyRuleDot, { backgroundColor: '#FF3B30' }]} />
                  <Text style={styles.historyRuleText}>Loss: 0 points, random coins deducted from PK</Text>
                </View>
                <View style={styles.historyRuleRow}>
                  <View style={[styles.historyRuleDot, { backgroundColor: '#B9F2FF' }]} />
                  <Text style={styles.historyRuleText}>Every 10 PK wins = +{DIAMONDS_PER_10_WINS} diamonds to your account</Text>
                </View>
              </View>

              <Text style={styles.historyMatchesTitle}>Match History</Text>
              {pkProfile.recentMatches.map((match) => (
                <View key={match.id} style={styles.historyMatchCard}>
                  <Image source={{ uri: match.opponentAvatar }} style={styles.historyMatchAvatar} />
                  <View style={styles.historyMatchInfo}>
                    <Text style={styles.historyMatchName}>{match.opponentName}</Text>
                    <Text style={styles.historyMatchTime}>{formatTimeAgo(match.timestamp)}</Text>
                    <Text style={styles.historyMatchCoins}>{match.coinsWagered.toLocaleString()} coins wagered</Text>
                  </View>
                  <View style={styles.historyMatchResult}>
                    <View style={[
                      styles.historyMatchResultBadge,
                      {
                        backgroundColor: match.result === 'win' ? 'rgba(52,199,89,0.2)' :
                          match.result === 'loss' ? 'rgba(255,59,48,0.2)' : 'rgba(255,149,0,0.2)',
                      },
                    ]}>
                      <Text style={[
                        styles.historyMatchResultText,
                        {
                          color: match.result === 'win' ? '#34C759' :
                            match.result === 'loss' ? '#FF3B30' : '#FF9500',
                        },
                      ]}>
                        {match.result.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={[
                      styles.historyMatchPoints,
                      { color: match.pointsEarned > 0 ? '#34C759' : Colors.textMuted },
                    ]}>
                      {match.pointsEarned > 0 ? `+${match.pointsEarned}` : '0'} pts
                    </Text>
                    {match.bonusEarned > 0 && (
                      <Text style={styles.historyMatchBonus}>+{match.bonusEarned.toFixed(1)} bonus</Text>
                    )}
                  </View>
                </View>
              ))}

              <View style={{ height: 30 }} />
            </ScrollView>
          </LinearGradient>
        </View>
      </View>
    </Modal>
  );

  if (pkPhase === 'lobby') {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <LinearGradient colors={['#0A0A14', '#1A0A24']} style={StyleSheet.absoluteFill} />
        {renderLobby()}
      </View>
    );
  }

  if (pkPhase === 'matching') {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <LinearGradient colors={['#0A0A14', '#1A0A24']} style={StyleSheet.absoluteFill} />
        {renderMatching()}
      </View>
    );
  }

  return (
    <FeatureGate featureId="pk_battles" featureName="PK Battles">
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <View style={styles.pkBattleScreen}>
        <View style={[styles.pkTopHeader, { paddingTop: insets.top + 4 }]}>
          <View style={styles.pkHostInfoLeft}>
            <TouchableOpacity style={styles.pkHostAvatarWrap}>
              <AvatarWithFrame uri={battle.hostA.avatar} size={30} isCurrentUser={false} />
            </TouchableOpacity>
            <View style={styles.pkHostMeta}>
              <Text style={styles.pkHostName} numberOfLines={1}>{battle.hostA.name}</Text>
              <Text style={styles.pkHostFollowers}>❤️ {((battle.scoreA / 100) | 0).toLocaleString()}</Text>
            </View>
          </View>

          <View style={styles.pkTopCenter}>
            {mockUsers.slice(0, 3).map((u, i) => (
              <TouchableOpacity key={u.id} style={[styles.pkTopViewerChip, i > 0 && { marginLeft: -8 }]}>
                <Image source={{ uri: u.avatar }} style={styles.pkTopViewerAvatar} />
              </TouchableOpacity>
            ))}
            <View style={styles.pkViewerCountBadge}>
              <Text style={styles.pkViewerCountText}>12.2K</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.pkCloseBtn} onPress={() => navigation.goBack()} testID="pk-close-btn">
            <X size={18} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.pkSplitScreen}>
          <View style={styles.pkStreamLeft}>
            {pkBroadcastMode === 'video' && isVideoOn ? (
              renderPkCameraView('left') ?? (
                <Image source={{ uri: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=400&h=600&fit=crop' }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              )
            ) : (
              <View style={pkCameraStyles.audioModeBg}>
                <LinearGradient colors={['#1A0A24', '#0B0B1A']} style={StyleSheet.absoluteFill} />
                <View style={pkCameraStyles.audioModeContent}>
                  <Image source={{ uri: battle.hostA.avatar }} style={pkCameraStyles.audioAvatar} />
                  {isMicOn && <Animated.View style={[pkCameraStyles.audioWaveRing, { opacity: spectatorBadgeAnim }]} />}
                  <Text style={pkCameraStyles.audioName} numberOfLines={1}>{battle.hostA.name}</Text>
                  <View style={[pkCameraStyles.audioStatusBadge, { backgroundColor: isMicOn ? 'rgba(52,199,89,0.15)' : 'rgba(255,59,48,0.15)' }]}>
                    {isMicOn ? <Mic size={10} color="#34C759" /> : <MicOff size={10} color="#FF3B30" />}
                    <Text style={{ color: isMicOn ? '#34C759' : '#FF3B30', fontSize: 9, fontWeight: '700' as const }}>{isMicOn ? 'Live' : 'Muted'}</Text>
                  </View>
                </View>
              </View>
            )}
            <LinearGradient colors={['transparent', 'rgba(0,0,0,0.3)']} style={styles.pkStreamGradient} />

            {battle.winStreakA > 0 ? (
              <LinearGradient
                colors={['#F5D06A', '#D4A017', '#A67C00']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.pkStreakBadge, styles.pkStreakBadgeLeft]}
              >
                <Text style={styles.pkStreakLabelActive}>WIN</Text>
                <Text style={styles.pkStreakCountActive}> × {battle.winStreakA}</Text>
              </LinearGradient>
            ) : (
              <View style={[styles.pkStreakBadge, styles.pkStreakBadgeInactive, styles.pkStreakBadgeLeft]}>
                <Text style={styles.pkStreakLabel}>WIN</Text>
                <Text style={styles.pkStreakCount}> × {battle.winStreakA}</Text>
              </View>
            )}

            {!battleFinished && (
              <Animated.View style={[
                styles.spectatorStatusBadge,
                styles.spectatorStatusBadgeLeft,
                {
                  backgroundColor: battle.scoreA > battle.scoreB ? 'rgba(52,199,89,0.9)' : battle.scoreA === battle.scoreB ? 'rgba(255,149,0,0.9)' : 'rgba(255,59,48,0.9)',
                  opacity: spectatorBadgeAnim,
                },
              ]}>
                <Text style={styles.spectatorStatusEmoji}>
                  {battle.scoreA > battle.scoreB ? '🏆' : battle.scoreA === battle.scoreB ? '🤝' : '💔'}
                </Text>
                <Text style={styles.spectatorStatusText}>
                  {battle.scoreA > battle.scoreB ? 'WINNING' : battle.scoreA === battle.scoreB ? 'DRAW' : 'LOSING'}
                </Text>
              </Animated.View>
            )}
            {battleFinished && battleResultType && (
              <View style={[
                styles.spectatorFinalBadge,
                {
                  backgroundColor: battleResultType === 'win' ? 'rgba(52,199,89,0.95)' : battleResultType === 'draw' ? 'rgba(255,149,0,0.95)' : 'rgba(255,59,48,0.95)',
                },
              ]}>
                <Text style={styles.spectatorFinalEmoji}>
                  {battleResultType === 'win' ? '🏆' : battleResultType === 'draw' ? '🤝' : '💔'}
                </Text>
                <Text style={styles.spectatorFinalText}>
                  {battleResultType === 'win' ? 'WINNER!' : battleResultType === 'draw' ? 'DRAW' : 'LOST'}
                </Text>
              </View>
            )}
            <TouchableOpacity
              style={styles.pkMuteStreamBtn}
              onPress={() => setMutedA(prev => !prev)}
              testID="mute-btn-a"
            >
              {mutedA ? <VolumeX size={14} color="#FF3B30" /> : <Mic size={14} color="#FFF" />}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pkFollowBtn, followedA && styles.pkFollowBtnActive]}
              onPress={() => {
                setFollowedA(prev => !prev);
                console.log('Follow toggled for host A:', !followedA);
              }}
              testID="pk-follow-btn-a"
            >
              <UserPlus size={12} color={followedA ? '#34C759' : '#FFF'} />
              <Text style={[styles.pkFollowBtnText, followedA && styles.pkFollowBtnTextActive]}>
                {followedA ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.pkStreamRight}>
            {pkBroadcastMode === 'video' ? (
              <Image source={{ uri: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&h=600&fit=crop' }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <View style={pkCameraStyles.audioModeBg}>
                <LinearGradient colors={['#0B0B1A', '#0A1628']} style={StyleSheet.absoluteFill} />
                <View style={pkCameraStyles.audioModeContent}>
                  <Image source={{ uri: battle.hostB.avatar }} style={pkCameraStyles.audioAvatar} />
                  <Animated.View style={[pkCameraStyles.audioWaveRing, { opacity: spectatorBadgeAnim }]} />
                  <Text style={pkCameraStyles.audioName} numberOfLines={1}>{battle.hostB.name}</Text>
                  <View style={[pkCameraStyles.audioStatusBadge, { backgroundColor: 'rgba(52,199,89,0.15)' }]}>
                    <Mic size={10} color="#34C759" />
                    <Text style={{ color: '#34C759', fontSize: 9, fontWeight: '700' as const }}>Live</Text>
                  </View>
                </View>
              </View>
            )}
            <LinearGradient colors={['transparent', 'rgba(0,0,0,0.3)']} style={styles.pkStreamGradient} />

            {battle.winStreakB > 0 ? (
              <LinearGradient
                colors={['#F5D06A', '#D4A017', '#A67C00']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.pkStreakBadge, styles.pkStreakBadgeRight]}
              >
                <Text style={styles.pkStreakLabelActive}>WIN</Text>
                <Text style={styles.pkStreakCountActive}> × {battle.winStreakB}</Text>
              </LinearGradient>
            ) : (
              <View style={[styles.pkStreakBadge, styles.pkStreakBadgeInactive, styles.pkStreakBadgeRight]}>
                <Text style={styles.pkStreakLabel}>WIN</Text>
                <Text style={styles.pkStreakCount}> × {battle.winStreakB}</Text>
              </View>
            )}

            <View style={styles.pkBeautyBadge}>
              <Text style={styles.pkBeautyText}>Beauty</Text>
            </View>
            {/* {!battleFinished && (
              <Animated.View style={[
                styles.spectatorStatusBadge,
                styles.spectatorStatusBadgeRight,
                {
                  backgroundColor: battle.scoreB > battle.scoreA ? 'rgba(52,199,89,0.9)' : battle.scoreA === battle.scoreB ? 'rgba(255,149,0,0.9)' : 'rgba(255,59,48,0.9)',
                  opacity: spectatorBadgeAnim,
                },
              ]}>
                <Text style={styles.spectatorStatusEmoji}>
                  {battle.scoreB > battle.scoreA ? '🏆' : battle.scoreA === battle.scoreB ? '🤝' : '💔'}
                </Text>
                <Text style={styles.spectatorStatusText}>
                  {battle.scoreB > battle.scoreA ? 'WINNING' : battle.scoreA === battle.scoreB ? 'DRAW' : 'LOSING'}
                </Text>
              </Animated.View>
            )}
            {battleFinished && battleResultType && (
              <View style={[
                styles.spectatorFinalBadge,
                {
                  backgroundColor: battleResultType === 'loss' ? 'rgba(52,199,89,0.95)' : battleResultType === 'draw' ? 'rgba(255,149,0,0.95)' : 'rgba(255,59,48,0.95)',
                },
              ]}>
                <Text style={styles.spectatorFinalEmoji}>
                  {battleResultType === 'loss' ? '🏆' : battleResultType === 'draw' ? '🤝' : '💔'}
                </Text>
                <Text style={styles.spectatorFinalText}>
                  {battleResultType === 'loss' ? 'WINNER!' : battleResultType === 'draw' ? 'DRAW' : 'LOST'}
                </Text>
              </View>
            )} */}
            <TouchableOpacity
              style={[styles.pkMuteStreamBtn, { left: 8, right: undefined }]}
              onPress={() => setMutedB(prev => !prev)}
              testID="mute-btn-b"
            >
              {mutedB ? <VolumeX size={14} color="#FF3B30" /> : <Mic size={14} color="#FFF" />}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pkFollowBtn, styles.pkFollowBtnRight, followedB && styles.pkFollowBtnActive]}
              onPress={() => {
                setFollowedB(prev => !prev);
                console.log('Follow toggled for host B:', !followedB);
              }}
              testID="pk-follow-btn-b"
            >
              <UserPlus size={12} color={followedB ? '#34C759' : '#FFF'} />
              <Text style={[styles.pkFollowBtnText, followedB && styles.pkFollowBtnTextActive]}>
                {followedB ? 'Following' : 'Follow'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <LinearGradient
          colors={['#1A0A2E', '#3A0F5C', '#5C1A6B', '#7B1F5E']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.pkLowerArea}
        >
        <View style={styles.pkScoreBarSection}>
          <Text style={styles.pkScoreValueLeft}>{battle.scoreA.toLocaleString()}</Text>
          <View style={styles.pkScoreBarOuter}>
            <Animated.View style={[styles.pkScoreBarLeftFill, {
              width: progressAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            }]}>
              <LinearGradient colors={['#FF2D7A', '#FF5BA0', '#FF8FBE']} style={styles.pkScoreBarGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
            </Animated.View>
            <View style={styles.pkScoreBarRightFill}>
              <LinearGradient colors={['#5B6BFF', '#3A8FFF', '#2EC8FF']} style={styles.pkScoreBarGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
            </View>
          </View>
          <Text style={styles.pkScoreValueRight}>{battle.scoreB.toLocaleString()}</Text>
        </View>

        <View style={styles.pkGifterRow}>
          <View style={styles.pkGifterSideLeft}>
            {mockTopGiftersA.map((user, i) => (
              <View key={`left-${user.id}`} style={styles.pkGifterItem}>
                <View style={styles.pkGifterAvatarWrap}>
                  <Image source={{ uri: user.avatar }} style={styles.pkGifterAvatar} />
                  <View style={[styles.pkGifterRankBadge, {
                    backgroundColor: ['#FF2D55', '#FF6B8A', '#FF9BAD'][i],
                  }]}>
                    <Text style={styles.pkGifterRankText}>{i + 1}</Text>
                  </View>
                </View>
              </View>
            ))}
            {!battleFinished && (battle.scoreA > battle.scoreB || battle.scoreA === battle.scoreB) && (
              <TouchableOpacity
                style={styles.endPKSideBtn}
                onPress={() => setShowEndConfirm(true)}
                testID="pk-end-btn-left"
              >
                <StopCircle size={10} color="#FF3B30" />
                <Text style={styles.endPKSideBtnText}>End</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.pkCenterTimerArea}>
            <Animated.View style={[styles.pkCenterBadge, { transform: [{ scale: pulseAnim }] }]}>
              <LinearGradient
                colors={['#FFB347', '#FF2D7A', '#7B1FA2']}
                style={styles.pkCenterBadgeGrad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <Text style={styles.pkCenterBadgeLabel}>PK</Text>
                <View style={styles.pkCenterBadgeDot} />
                <Text style={styles.pkCenterBadgeTimer}>{formatTime(timeLeft)}</Text>
              </LinearGradient>
            </Animated.View>
          </View>

          <View style={styles.pkGifterSideRight}>
            {!battleFinished && (battle.scoreB > battle.scoreA || battle.scoreA === battle.scoreB) && (
              <TouchableOpacity
                style={[styles.endPKSideBtn, styles.endPKSideBtnRight]}
                onPress={() => setShowEndConfirm(true)}
                testID="pk-end-btn-right"
              >
                <StopCircle size={10} color="#FF3B30" />
                <Text style={styles.endPKSideBtnText}>End</Text>
              </TouchableOpacity>
            )}
            {mockTopGiftersB.map((user, i) => (
              <View key={`right-${user.id}`} style={styles.pkGifterItem}>
                <View style={styles.pkGifterAvatarWrap}>
                  <Image source={{ uri: user.avatar }} style={styles.pkGifterAvatar} />
                  <View style={[styles.pkGifterRankBadge, {
                    backgroundColor: ['#5AC8FA', '#80D8FF', '#B3E5FC'][i],
                  }]}>
                    <Text style={styles.pkGifterRankText}>{i + 1}</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.pkChatSection}>
          <FlatList
            data={chatMessages}
            renderItem={renderPKChatMessage}
            keyExtractor={item => item.id}
            style={styles.pkChatList}
            showsVerticalScrollIndicator={false}
          />
        </View>

        <View style={[styles.pkBottomBar, { paddingBottom: insets.bottom + 6 }]}>
          <View style={styles.pkInputRow}>
            <View style={styles.pkChatInputWrap}>
              <Smile size={18} color="#FFD700" style={{ marginRight: 6 }} />
              <TextInput
                style={styles.pkChatInput}
                placeholder="Type Comment..."
                placeholderTextColor="rgba(255,255,255,0.5)"
                value={chatInput}
                onChangeText={setChatInput}
              />
              <TouchableOpacity style={styles.pkSendBtn} onPress={openBroadcastSettings} testID="pk-broadcast-settings">
                <Video size={18} color="#FFF" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => setShowGifts(true)} testID="pk-gift-btn" activeOpacity={0.85}>
              <LinearGradient colors={['#FF2D7A', '#FFB347']} style={styles.pkGiftCircle} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <Gift size={20} color="#FFF" />
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowPointsPanel(true)} testID="pk-points-btn" activeOpacity={0.85} style={{ marginLeft: 4 }}>
              <LinearGradient colors={['#FFD700', '#FF8C00']} style={styles.pkAwardCircle} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <Award size={18} color="#FFF" />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
        </LinearGradient>
      </View>

      {renderPkBroadcastControls()}

      {renderBattleResultOverlay()}
      {renderBroadcastSettingsModal()}

      <Modal
        visible={showEndConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEndConfirm(false)}
      >
        <View style={styles.endConfirmOverlay}>
          <View style={styles.endConfirmCard}>
            <LinearGradient colors={['#1A1A2E', '#0F0F1E']} style={styles.endConfirmGrad}>
              <StopCircle size={36} color="#FF3B30" />
              <Text style={styles.endConfirmTitle}>End PK Battle?</Text>
              <Text style={styles.endConfirmDesc}>
                The battle will end immediately and results will be calculated based on current scores.
              </Text>
              <View style={styles.endConfirmBtnRow}>
                <TouchableOpacity style={styles.endConfirmCancelBtn} onPress={() => setShowEndConfirm(false)}>
                  <Text style={styles.endConfirmCancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.endConfirmEndBtn} onPress={handleEndPK}>
                  <Text style={styles.endConfirmEndText}>End PK</Text>
                </TouchableOpacity>
              </View>
            </LinearGradient>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showPointsPanel}
        animationType="slide"
        transparent
        onRequestClose={() => setShowPointsPanel(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.pointsPanelContainer, { paddingBottom: insets.bottom + 16 }]}>
            <LinearGradient colors={['#1A1A2E', '#0F0F1E']} style={styles.pointsPanelGrad}>
              <View style={styles.pointsPanelHeader}>
                <Text style={styles.pointsPanelTitle}>PK Points & Rewards</Text>
                <TouchableOpacity onPress={() => setShowPointsPanel(false)} style={styles.pointsPanelClose}>
                  <X size={20} color="#FFF" />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} style={styles.pointsPanelScroll}>
                <View style={styles.ppProfileCard}>
                  <LinearGradient
                    colors={[currentTierData.color + '25', 'transparent']}
                    style={styles.ppProfileGrad}
                  >
                    <View style={styles.ppTierRow}>
                      <Text style={styles.ppTierIcon}>{currentTierData.icon}</Text>
                      <View style={styles.ppTierInfo}>
                        <Text style={[styles.ppTierName, { color: currentTierData.color }]}>
                          {currentTierData.label} Tier
                        </Text>
                        <Text style={styles.ppTotalPoints}>{pkProfile.totalPoints} Points</Text>
                      </View>
                      <View style={styles.ppMultiplierBadge}>
                        <Text style={styles.ppMultiplierText}>x{currentTierData.bonusMultiplier}</Text>
                        <Text style={styles.ppMultiplierLabel}>Bonus</Text>
                      </View>
                    </View>

                    {nextTierData && (
                      <View style={styles.ppProgressSection}>
                        <View style={styles.ppProgressHeader}>
                          <Text style={styles.ppProgressLabel}>
                            Next: {nextTierData.icon} {nextTierData.label}
                          </Text>
                          <Text style={styles.ppProgressValue}>
                            {pkProfile.totalPoints}/{nextTierData.minPoints}
                          </Text>
                        </View>
                        <View style={styles.ppProgressBar}>
                          <View
                            style={[
                              styles.ppProgressFill,
                              {
                                width: `${Math.min(tierProgress * 100, 100)}%`,
                                backgroundColor: currentTierData.color,
                              },
                            ]}
                          />
                        </View>
                        <Text style={styles.ppProgressHint}>
                          {nextTierData.minPoints - pkProfile.totalPoints} points to next tier
                        </Text>
                      </View>
                    )}
                  </LinearGradient>
                </View>

                <View style={styles.ppStatsGrid}>
                  <View style={styles.ppStatCard}>
                    <Trophy size={16} color="#FFD700" />
                    <Text style={styles.ppStatValue}>{pkProfile.totalWins}</Text>
                    <Text style={styles.ppStatLabel}>Wins</Text>
                  </View>
                  <View style={styles.ppStatCard}>
                    <X size={16} color="#FF3B30" />
                    <Text style={styles.ppStatValue}>{pkProfile.totalLosses}</Text>
                    <Text style={styles.ppStatLabel}>Losses</Text>
                  </View>
                  <View style={styles.ppStatCard}>
                    <Flame size={16} color="#FF9500" />
                    <Text style={styles.ppStatValue}>{pkProfile.currentStreak}</Text>
                    <Text style={styles.ppStatLabel}>Streak</Text>
                  </View>
                  <View style={styles.ppStatCard}>
                    <Star size={16} color="#FFD700" />
                    <Text style={styles.ppStatValue}>{pkProfile.bestStreak}</Text>
                    <Text style={styles.ppStatLabel}>Best</Text>
                  </View>
                </View>

                <View style={styles.ppEarningsCard}>
                  <LinearGradient
                    colors={['rgba(185,242,255,0.12)', 'rgba(0,0,0,0.2)']}
                    style={styles.ppEarningsGrad}
                  >
                    <View style={styles.ppEarningsHeader}>
                      <Diamond size={18} color="#B9F2FF" />
                      <Text style={[styles.ppEarningsTitle, { color: '#B9F2FF' }]}>Diamond Rewards</Text>
                    </View>
                    <View style={styles.ppEarningsRow}>
                      <View style={styles.ppEarningsCol}>
                        <Text style={[styles.ppEarningsValue, { color: '#B9F2FF' }]}>{diamondsFromWins}</Text>
                        <Text style={styles.ppEarningsLabel}>Diamonds Earned</Text>
                      </View>
                      <View style={styles.ppEarningsArrow}>
                        <ChevronRight size={20} color={Colors.textSecondary} />
                      </View>
                      <View style={styles.ppEarningsCol}>
                        <Text style={styles.ppEarningsConverted}>{winsUntilNextDiamond}</Text>
                        <Text style={styles.ppEarningsLabel}>Wins to Next 💎</Text>
                      </View>
                    </View>
                    <Text style={styles.ppEarningsHint}>
                      Every 10 PK wins = +{DIAMONDS_PER_10_WINS} diamonds
                    </Text>
                  </LinearGradient>
                </View>

                <View style={styles.ppEarningsCard}>
                  <LinearGradient
                    colors={['rgba(52,199,89,0.15)', 'rgba(0,0,0,0.2)']}
                    style={styles.ppEarningsGrad}
                  >
                    <View style={styles.ppEarningsHeader}>
                      <TrendingUp size={18} color="#34C759" />
                      <Text style={styles.ppEarningsTitle}>Earnings from Points</Text>
                    </View>
                    <View style={styles.ppEarningsRow}>
                      <View style={styles.ppEarningsCol}>
                        <Text style={styles.ppEarningsValue}>{pkProfile.totalPoints}</Text>
                        <Text style={styles.ppEarningsLabel}>Total Points</Text>
                      </View>
                      <View style={styles.ppEarningsArrow}>
                        <ChevronRight size={20} color={Colors.textSecondary} />
                      </View>
                      <View style={styles.ppEarningsCol}>
                        <Text style={styles.ppEarningsConverted}>{earningsFromPoints}</Text>
                        <Text style={styles.ppEarningsLabel}>Earning Points</Text>
                      </View>
                    </View>
                    <Text style={styles.ppEarningsHint}>
                      1,000 PK points = 1 Earning point
                    </Text>
                  </LinearGradient>
                </View>

                <View style={styles.ppRulesCard}>
                  <Text style={styles.ppRulesTitle}>How PK Points Work</Text>
                  <View style={styles.ppRuleItem}>
                    <View style={[styles.ppRuleDot, { backgroundColor: '#34C759' }]} />
                    <Text style={styles.ppRuleText}>
                      Win a PK → earn <Text style={styles.ppRuleHighlight}>{POINTS_PER_WIN} points</Text>, loser gets random coins deducted
                    </Text>
                  </View>
                  <View style={styles.ppRuleItem}>
                    <View style={[styles.ppRuleDot, { backgroundColor: '#FF9500' }]} />
                    <Text style={styles.ppRuleText}>
                      Draw a PK → both earn <Text style={styles.ppRuleHighlight}>{POINTS_PER_DRAW} point</Text>
                    </Text>
                  </View>
                  <View style={styles.ppRuleItem}>
                    <View style={[styles.ppRuleDot, { backgroundColor: '#FF3B30' }]} />
                    <Text style={styles.ppRuleText}>
                      Lose a PK → <Text style={styles.ppRuleHighlight}>0 points</Text>, random coins deducted
                    </Text>
                  </View>
                  <View style={styles.ppRuleItem}>
                    <View style={[styles.ppRuleDot, { backgroundColor: '#B9F2FF' }]} />
                    <Text style={styles.ppRuleText}>
                      Every 10 wins = <Text style={styles.ppRuleHighlight}>+{DIAMONDS_PER_10_WINS} diamonds</Text> to your account
                    </Text>
                  </View>
                  <View style={styles.ppRuleItem}>
                    <View style={[styles.ppRuleDot, { backgroundColor: '#FFD700' }]} />
                    <Text style={styles.ppRuleText}>
                      Higher tier = <Text style={styles.ppRuleHighlight}>bigger bonus multiplier</Text> on every point earned
                    </Text>
                  </View>
                  <View style={styles.ppRuleItem}>
                    <View style={[styles.ppRuleDot, { backgroundColor: '#5AC8FA' }]} />
                    <Text style={styles.ppRuleText}>
                      1,000 points convert to <Text style={styles.ppRuleHighlight}>1 earning point</Text>
                    </Text>
                  </View>
                </View>

                <Text style={styles.ppTiersTitle}>Reward Tiers</Text>
                {pkRewardTiers.map((tier) => {
                  const isCurrentTier = tier.tier === currentTierData.tier;
                  const isUnlocked = pkProfile.totalPoints >= tier.minPoints;
                  return (
                    <View
                      key={tier.tier}
                      style={[
                        styles.ppTierCard,
                        isCurrentTier && { borderColor: tier.color, borderWidth: 1.5 },
                      ]}
                    >
                      <View style={styles.ppTierCardLeft}>
                        <Text style={styles.ppTierCardIcon}>{tier.icon}</Text>
                        <View>
                          <Text style={[
                            styles.ppTierCardName,
                            { color: isUnlocked ? tier.color : Colors.textMuted },
                          ]}>
                            {tier.label}
                          </Text>
                          <Text style={styles.ppTierCardReq}>{tier.minPoints}+ pts</Text>
                        </View>
                      </View>
                      <View style={styles.ppTierCardRight}>
                        <Text style={styles.ppTierCardMulti}>x{tier.bonusMultiplier}</Text>
                        {tier.awardBonus > 0 && (
                          <Text style={styles.ppTierCardAward}>
                            +{tier.awardBonus.toLocaleString()} 🪙
                          </Text>
                        )}
                      </View>
                      {isCurrentTier && (
                        <View style={[styles.ppTierCurrentBadge, { backgroundColor: tier.color }]}>
                          <Text style={styles.ppTierCurrentText}>CURRENT</Text>
                        </View>
                      )}
                    </View>
                  );
                })}

                <Text style={styles.ppHistoryTitle}>Recent Matches</Text>
                {pkProfile.recentMatches.slice(0, 6).map((match) => (
                  <View key={match.id} style={styles.ppMatchCard}>
                    <Image source={{ uri: match.opponentAvatar }} style={styles.ppMatchAvatar} />
                    <View style={styles.ppMatchInfo}>
                      <Text style={styles.ppMatchName}>{match.opponentName}</Text>
                      <Text style={styles.ppMatchTime}>{formatTimeAgo(match.timestamp)}</Text>
                    </View>
                    <View style={styles.ppMatchResult}>
                      <View style={[
                        styles.ppMatchResultBadge,
                        {
                          backgroundColor: match.result === 'win' ? 'rgba(52,199,89,0.2)' :
                            match.result === 'loss' ? 'rgba(255,59,48,0.2)' : 'rgba(255,149,0,0.2)',
                        },
                      ]}>
                        <Text style={[
                          styles.ppMatchResultText,
                          {
                            color: match.result === 'win' ? '#34C759' :
                              match.result === 'loss' ? '#FF3B30' : '#FF9500',
                          },
                        ]}>
                          {match.result.toUpperCase()}
                        </Text>
                      </View>
                      <Text style={[
                        styles.ppMatchPoints,
                        { color: match.pointsEarned > 0 ? '#34C759' : Colors.textMuted },
                      ]}>
                        {match.pointsEarned > 0 ? `+${match.pointsEarned}` : '0'} pts
                      </Text>
                    </View>
                  </View>
                ))}

                <TouchableOpacity
                  style={styles.viewAllHistoryBtn}
                  onPress={() => {
                    setShowPointsPanel(false);
                    setTimeout(() => setShowHistoryPanel(true), 300);
                  }}
                >
                  <Text style={styles.viewAllHistoryText}>View Full History</Text>
                  <ChevronRight size={16} color="#5AC8FA" />
                </TouchableOpacity>

                <View style={{ height: 30 }} />
              </ScrollView>
            </LinearGradient>
          </View>
        </View>
      </Modal>

      {renderHistoryPanel()}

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
    </View>
    </FeatureGate>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  confettiContainer: {
    ...StyleSheet.absoluteFill,
    zIndex: 101,
    pointerEvents: 'none',
  },
  confettiParticle: {
    position: 'absolute',
    top: 0,
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  pkBattleScreen: {
    flex: 1,
    backgroundColor: '#1A0A2E',
  },
  pkTopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingBottom: 6,
    zIndex: 20,
    backgroundColor: '#0F0518',
  },
  pkHostInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    paddingRight: 10,
    paddingLeft: 3,
    paddingVertical: 3,
    gap: 6,
    maxWidth: width * 0.42,
  },
  pkHostAvatarWrap: {
    position: 'relative',
  },
  pkHostMeta: {
    flex: 1,
  },
  pkHostName: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  pkHostFollowers: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 9,
  },
  pkTopCenter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pkTopViewerChip: {
    zIndex: 1,
  },
  pkTopViewerAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  pkViewerCountBadge: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginLeft: 6,
  },
  pkViewerCountText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '600' as const,
  },
  pkCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pkSplitScreen: {
    flexDirection: 'row',
    height: height * 0.42,
  },
  pkStreamLeft: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  pkStreamRight: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
    borderLeftWidth: 2,
    borderLeftColor: '#FFD700',
  },
  pkStreamGradient: {
    ...StyleSheet.absoluteFill,
    zIndex: 1,
  },
  pkBeautyBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    zIndex: 3,
  },
  pkBeautyText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '600' as const,
  },
  spectatorStatusBadge: {
    position: 'absolute',
    bottom: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    zIndex: 5,
  },
  spectatorStatusBadgeLeft: {
    left: 8,
  },
  spectatorStatusBadgeRight: {
    right: 8,
  },
  spectatorStatusEmoji: {
    fontSize: 14,
  },
  spectatorStatusText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  spectatorFinalBadge: {
    position: 'absolute',
    top: '40%',
    alignSelf: 'center',
    left: '15%',
    right: '15%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    zIndex: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  spectatorFinalEmoji: {
    fontSize: 20,
  },
  spectatorFinalText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '900' as const,
    letterSpacing: 1,
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  pkMuteStreamBtn: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 3,
  },
  pkLowerArea: {
    flex: 1,
  },
  pkScoreBarSection: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: 'transparent',
  },
  pkScoreValueLeft: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800' as const,
    width: 40,
    textAlign: 'center' as const,
  },
  pkScoreValueRight: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800' as const,
    width: 40,
    textAlign: 'center' as const,
  },
  pkScoreBarOuter: {
    flex: 1,
    height: 14,
    borderRadius: 7,
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  pkScoreBarLeftFill: {
    height: '100%',
    overflow: 'hidden',
  },
  pkScoreBarRightFill: {
    flex: 1,
    height: '100%',
    overflow: 'hidden',
  },
  pkScoreBarGrad: {
    flex: 1,
  },
  pkStreakBadge: {
    position: 'absolute',
    top: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    zIndex: 4,
  },
  pkStreakBadgeLeft: {
    left: 8,
  },
  pkStreakBadgeRight: {
    right: 8,
  },
  pkStreakBadgeInactive: {
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  pkStreakLabel: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  pkStreakCount: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  pkStreakLabelActive: {
    color: '#FFF8E0',
    fontSize: 11,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  pkStreakCountActive: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  pkGifterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'transparent',
  },
  pkGifterSideLeft: {
    flexDirection: 'row',
    gap: 6,
  },
  pkGifterSideRight: {
    flexDirection: 'row',
    gap: 6,
  },
  pkGifterItem: {
    position: 'relative',
  },
  pkGifterAvatarWrap: {
    position: 'relative',
  },
  pkGifterAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  pkGifterRankBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#0A0A14',
  },
  pkGifterRankText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '800' as const,
  },
  pkCenterTimerArea: {
    alignItems: 'center',
    gap: 4,
  },
  pkCenterBadge: {
    borderRadius: 22,
    overflow: 'hidden',
    shadowColor: '#FF2D7A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 10,
  },
  pkCenterBadgeGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  pkCenterBadgeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  pkCenterBadgeLabel: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '900' as const,
    letterSpacing: 1,
  },
  pkCenterBadgeTimer: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  endPKBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,59,48,0.15)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.3)',
  },
  endPKSideBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(255,59,48,0.18)',
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,59,48,0.35)',
    marginLeft: 4,
  },
  endPKSideBtnRight: {
    marginLeft: 0,
    marginRight: 4,
  },
  endPKSideBtnText: {
    color: '#FF3B30',
    fontSize: 9,
    fontWeight: '700' as const,
  },
  endPKBtnText: {
    color: '#FF3B30',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  pkChatSection: {
    flex: 1,
    paddingHorizontal: 12,
    backgroundColor: 'transparent',
  },
  pkChatList: {
    flex: 1,
  },
  pkChatRow: {
    marginBottom: 3,
  },
  pkChatBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
    maxWidth: width * 0.85,
    gap: 4,
    flexWrap: 'wrap',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  pkLvBadge: {
    backgroundColor: '#7B61FF',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  pkLvText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '700' as const,
  },
  pkChatName: {
    color: '#5AC8FA',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  pkChatText: {
    color: '#FFF',
    fontSize: 11,
  },
  pkSystemMsg: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pkSystemText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 10,
    fontStyle: 'italic' as const,
  },
  pkGiftMsg: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,45,85,0.15)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  pkGiftMsgName: {
    color: '#FF6B8A',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  pkGiftMsgText: {
    color: '#FFF',
    fontSize: 11,
  },
  pkBottomBar: {
    paddingHorizontal: 10,
    paddingTop: 8,
    backgroundColor: 'transparent',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  pkInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pkChatInputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  pkSendBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  pkGiftCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF2D7A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  pkAwardCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 6,
  },
  pkChatInput: {
    color: '#FFF',
    fontSize: 13,
    padding: 0,
    flex: 1,
  },
  pkEmojiBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pkActionCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  resultCard: {
    width: width * 0.9,
    borderRadius: 24,
    overflow: 'hidden',
  },
  resultCardInner: {
    padding: 24,
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    position: 'relative',
    overflow: 'hidden',
  },
  resultGlowRing: {
    position: 'absolute',
    top: -50,
    left: -50,
    right: -50,
    bottom: -50,
  },
  resultGlowInner: {
    flex: 1,
    borderRadius: 200,
  },
  resultEmoji: {
    marginBottom: 4,
  },
  resultTitle: {
    fontSize: 28,
    fontWeight: '900' as const,
    marginBottom: 4,
    letterSpacing: 2,
  },
  resultSubtitle: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginBottom: 16,
  },
  resultScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 16,
  },
  resultPlayerCol: {
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  resultPlayerName: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '600' as const,
    maxWidth: 80,
    textAlign: 'center' as const,
  },
  resultAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  resultPlayerScore: {
    fontSize: 16,
    fontWeight: '800' as const,
  },
  resultPlayerBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  resultPlayerBadgeText: {
    fontSize: 9,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  resultVs: {
    color: Colors.textMuted,
    fontSize: 18,
    fontWeight: '900' as const,
  },
  resultDivider: {
    width: '100%',
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginBottom: 14,
  },
  resultRewardsSection: {
    flexDirection: 'row',
    width: '100%',
    marginBottom: 14,
  },
  resultRewardsSide: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  resultRewardsLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600' as const,
    marginBottom: 2,
  },
  resultRewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resultRewardValue: {
    color: '#FFD700',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  resultRewardsDivider: {
    width: 1,
    height: '100%',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  diamondBonusBanner: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 10,
  },
  diamondBonusGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(185,242,255,0.2)',
  },
  diamondBonusText: {
    color: '#B9F2FF',
    fontSize: 12,
    fontWeight: '700' as const,
    flex: 1,
  },
  resultBonusBar: {
    width: '100%',
    backgroundColor: 'rgba(255,215,0,0.1)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.15)',
    marginBottom: 16,
  },
  resultBonusText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '600' as const,
    textAlign: 'center' as const,
  },
  resultButtonRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  resultCloseBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  resultCloseBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  resultRematchBtn: {
    flex: 1,
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  resultRematchText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  endConfirmOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  endConfirmCard: {
    width: width * 0.8,
    borderRadius: 20,
    overflow: 'hidden',
  },
  endConfirmGrad: {
    padding: 24,
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    gap: 12,
  },
  endConfirmTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  endConfirmDesc: {
    color: Colors.textSecondary,
    fontSize: 13,
    textAlign: 'center' as const,
    lineHeight: 18,
  },
  endConfirmBtnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  endConfirmCancelBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  endConfirmCancelText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  endConfirmEndBtn: {
    flex: 1,
    backgroundColor: '#FF3B30',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  endConfirmEndText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  pointsPanelContainer: {
    maxHeight: height * 0.85,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  pointsPanelGrad: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
  },
  pointsPanelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  pointsPanelTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  pointsPanelClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointsPanelScroll: {
    paddingHorizontal: 20,
  },
  ppProfileCard: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  ppProfileGrad: {
    padding: 16,
  },
  ppTierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  ppTierIcon: {
    fontSize: 36,
  },
  ppTierInfo: {
    flex: 1,
  },
  ppTierName: {
    fontSize: 16,
    fontWeight: '800' as const,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
  },
  ppTotalPoints: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '900' as const,
  },
  ppMultiplierBadge: {
    backgroundColor: 'rgba(52,199,89,0.15)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(52,199,89,0.2)',
  },
  ppMultiplierText: {
    color: '#34C759',
    fontSize: 18,
    fontWeight: '900' as const,
  },
  ppMultiplierLabel: {
    color: '#34C759',
    fontSize: 9,
    fontWeight: '600' as const,
    textTransform: 'uppercase' as const,
  },
  ppProgressSection: {
    gap: 4,
  },
  ppProgressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ppProgressLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  ppProgressValue: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '700' as const,
  },
  ppProgressBar: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  ppProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  ppProgressHint: {
    color: Colors.textMuted,
    fontSize: 10,
    textAlign: 'right' as const,
  },
  ppStatsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  ppStatCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  ppStatValue: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  ppStatLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600' as const,
  },
  ppEarningsCard: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(52,199,89,0.12)',
  },
  ppEarningsGrad: {
    padding: 16,
  },
  ppEarningsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  ppEarningsTitle: {
    color: '#34C759',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  ppEarningsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 8,
  },
  ppEarningsCol: {
    alignItems: 'center',
    gap: 2,
  },
  ppEarningsValue: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '900' as const,
  },
  ppEarningsConverted: {
    color: '#34C759',
    fontSize: 24,
    fontWeight: '900' as const,
  },
  ppEarningsLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600' as const,
  },
  ppEarningsArrow: {
    opacity: 0.5,
  },
  ppEarningsHint: {
    color: Colors.textMuted,
    fontSize: 10,
    textAlign: 'center' as const,
    fontStyle: 'italic' as const,
  },
  ppRulesCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  ppRulesTitle: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
    marginBottom: 12,
  },
  ppRuleItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  ppRuleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 5,
  },
  ppRuleText: {
    color: Colors.textSecondary,
    fontSize: 12,
    flex: 1,
    lineHeight: 18,
  },
  ppRuleHighlight: {
    color: '#FFF',
    fontWeight: '700' as const,
  },
  ppTiersTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
    marginBottom: 10,
  },
  ppTierCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    position: 'relative',
    overflow: 'hidden',
  },
  ppTierCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ppTierCardIcon: {
    fontSize: 24,
  },
  ppTierCardName: {
    fontSize: 14,
    fontWeight: '700' as const,
  },
  ppTierCardReq: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  ppTierCardRight: {
    alignItems: 'flex-end',
  },
  ppTierCardMulti: {
    color: '#34C759',
    fontSize: 15,
    fontWeight: '800' as const,
  },
  ppTierCardAward: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  ppTierCurrentBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    borderBottomLeftRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  ppTierCurrentText: {
    color: '#000',
    fontSize: 8,
    fontWeight: '800' as const,
  },
  ppHistoryTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
    marginTop: 12,
    marginBottom: 10,
  },
  ppMatchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  ppMatchAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  ppMatchInfo: {
    flex: 1,
    marginLeft: 10,
  },
  ppMatchName: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600' as const,
  },
  ppMatchTime: {
    color: Colors.textMuted,
    fontSize: 10,
  },
  ppMatchResult: {
    alignItems: 'flex-end',
    gap: 2,
  },
  ppMatchResultBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  ppMatchResultText: {
    fontSize: 10,
    fontWeight: '800' as const,
  },
  ppMatchPoints: {
    fontSize: 11,
    fontWeight: '700' as const,
  },
  viewAllHistoryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
    marginTop: 8,
  },
  viewAllHistoryText: {
    color: '#5AC8FA',
    fontSize: 13,
    fontWeight: '600' as const,
  },
  historyPanelContainer: {
    maxHeight: height * 0.9,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  historyPanelGrad: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
  },
  historyPanelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  historyPanelTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  historyPanelClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyPanelScroll: {
    paddingHorizontal: 20,
  },
  historyOverviewCard: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.15)',
  },
  historyOverviewGrad: {
    padding: 16,
  },
  historyOverviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  historyOverviewItem: {
    alignItems: 'center',
    gap: 4,
  },
  historyOverviewValue: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '900' as const,
  },
  historyOverviewLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600' as const,
  },
  historyPointsCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  historyPointsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  historyPointsItem: {
    alignItems: 'center',
    gap: 4,
  },
  historyPointsValue: {
    color: '#FFD700',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  historyPointsLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600' as const,
  },
  historyPointsDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  historyRulesCard: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  historyRulesTitle: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
    marginBottom: 10,
  },
  historyRuleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  historyRuleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 5,
  },
  historyRuleText: {
    color: Colors.textSecondary,
    fontSize: 12,
    flex: 1,
    lineHeight: 18,
  },
  historyMatchesTitle: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
    marginBottom: 10,
  },
  historyMatchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  historyMatchAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  historyMatchInfo: {
    flex: 1,
    marginLeft: 10,
  },
  historyMatchName: {
    color: '#FFF',
    fontSize: 13,
    fontWeight: '600' as const,
  },
  historyMatchTime: {
    color: Colors.textMuted,
    fontSize: 10,
  },
  historyMatchCoins: {
    color: Colors.textSecondary,
    fontSize: 10,
  },
  historyMatchResult: {
    alignItems: 'flex-end',
    gap: 2,
  },
  historyMatchResultBadge: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  historyMatchResultText: {
    fontSize: 10,
    fontWeight: '800' as const,
  },
  historyMatchPoints: {
    fontSize: 11,
    fontWeight: '700' as const,
  },
  historyMatchBonus: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '600' as const,
  },
  lobbyContainer: {
    flex: 1,
  },
  lobbyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  lobbyBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lobbyTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  lobbyTitle: {
    color: '#FFD700',
    fontSize: 20,
    fontWeight: '900' as const,
    letterSpacing: 2,
  },
  lobbyHeroSection: {
    alignItems: 'center',
    paddingVertical: 24,
    position: 'relative',
  },
  lobbyHeroGlow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    top: 0,
  },
  lobbyHeroGlowInner: {
    width: '100%',
    height: '100%',
    borderRadius: 100,
  },
  lobbyHeroIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,215,0,0.12)',
    borderWidth: 2,
    borderColor: 'rgba(255,215,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  lobbyHeroText: {
    color: '#FFF',
    fontSize: 22,
    fontWeight: '800' as const,
    marginBottom: 6,
  },
  lobbyHeroSub: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  lobbyOptionsWrap: {
    paddingHorizontal: 16,
    gap: 12,
    marginBottom: 20,
  },
  lobbyOption: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  lobbyOptionGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 14,
  },
  lobbyOptionIconWrap: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  lobbyOptionIconBg: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lobbyOptionInfo: {
    flex: 1,
  },
  lobbyOptionTitle: {
    color: '#FFF',
    fontSize: 17,
    fontWeight: '700' as const,
    marginBottom: 3,
  },
  lobbyOptionDesc: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  lobbyOptionArrow: {
    opacity: 0.6,
  },
  lobbyStatsSection: {
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  lobbyStatRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  lobbyStatItem: {
    alignItems: 'center',
    gap: 4,
  },
  lobbyStatValue: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800' as const,
  },
  lobbyStatLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600' as const,
  },
  lobbyStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  diamondProgressRow: {
    marginTop: 10,
    gap: 4,
  },
  diamondProgressText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600' as const,
    textAlign: 'center' as const,
  },
  diamondProgressBar: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  diamondProgressFill: {
    height: '100%',
    backgroundColor: '#B9F2FF',
    borderRadius: 2,
  },
  lobbyOnlinePK: {
    paddingHorizontal: 16,
  },
  lobbyOnlineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  lobbyOnlineTitle: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  lobbyOnlineCount: {
    backgroundColor: 'rgba(52,199,89,0.2)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  lobbyOnlineCountText: {
    color: '#34C759',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  lobbyOnlineList: {
    flexDirection: 'row',
  },
  lobbyOnlineItem: {
    alignItems: 'center',
    marginRight: 16,
    gap: 4,
  },
  lobbyOnlineAvatarWrap: {
    position: 'relative',
  },
  lobbyOnlineAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(52,199,89,0.4)',
  },
  lobbyOnlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#34C759',
    borderWidth: 2,
    borderColor: '#0A0A14',
  },
  lobbyOnlineName: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600' as const,
    maxWidth: 52,
    textAlign: 'center' as const,
  },
  inviteOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  inviteContainer: {
    maxHeight: height * 0.8,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  inviteGrad: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
  },
  inviteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  inviteTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  inviteCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inviteSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 12,
    marginHorizontal: 20,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  inviteSearchInput: {
    flex: 1,
    color: '#FFF',
    fontSize: 14,
    padding: 0,
  },
  inviteFriendList: {
    paddingHorizontal: 20,
    maxHeight: height * 0.55,
  },
  inviteFriendCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  inviteFriendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  inviteFriendAvatarWrap: {
    position: 'relative',
  },
  inviteFriendAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  inviteFriendOnline: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#34C759',
    borderWidth: 2,
    borderColor: '#1A1A2E',
  },
  inviteFriendInfo: {
    flex: 1,
  },
  inviteFriendNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  inviteFriendName: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  inviteFriendVip: {
    backgroundColor: 'rgba(255,215,0,0.2)',
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  inviteFriendVipText: {
    color: '#FFD700',
    fontSize: 9,
    fontWeight: '800' as const,
  },
  inviteFriendMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inviteFriendMetaText: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  inviteFriendMetaDot: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  inviteSendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  inviteSendBtnDisabled: {
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  inviteSentBtn: {
    backgroundColor: 'rgba(52,199,89,0.2)',
  },
  inviteSendText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  inviteSentText: {
    color: '#34C759',
    fontSize: 12,
    fontWeight: '700' as const,
  },
  inviteEmpty: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 8,
  },
  inviteEmptyText: {
    color: Colors.textMuted,
    fontSize: 14,
  },
  matchingContainer: {
    flex: 1,
  },
  matchingHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
  },
  matchingCancelBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  matchingContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 80,
  },
  matchingRadarOuter: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  matchingRadarRing: {
    width: '100%',
    height: '100%',
    borderRadius: 60,
    borderWidth: 2,
    borderColor: 'rgba(255,215,0,0.4)',
  },
  matchingCenterCard: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  matchingSpinBorder: {
    position: 'absolute',
    width: 124,
    height: 124,
    borderRadius: 62,
    overflow: 'hidden',
  },
  matchingSpinGrad: {
    width: '100%',
    height: '100%',
  },
  matchingInnerCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: '#0A0A14',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  matchingTitle: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '800' as const,
    textAlign: 'center' as const,
    marginBottom: 6,
  },
  matchingSub: {
    color: Colors.textSecondary,
    fontSize: 13,
    textAlign: 'center' as const,
  },
  matchingFriendCard: {
    alignItems: 'center',
    marginTop: 30,
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  matchingFriendAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: 'rgba(90,200,250,0.4)',
  },
  matchingFriendName: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '700' as const,
  },
  matchingFriendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,215,0,0.12)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  matchingFriendLevel: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  pkFollowBtn: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 5,
    zIndex: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  pkFollowBtnRight: {
    left: undefined,
    right: 8,
  },
  pkFollowBtnActive: {
    backgroundColor: 'rgba(52,199,89,0.2)',
    borderColor: 'rgba(52,199,89,0.4)',
  },
  pkFollowBtnText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  pkFollowBtnTextActive: {
    color: '#34C759',
  },
});

const pkCameraStyles = StyleSheet.create({
  webCameraWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    zIndex: 2,
  },
  webCameraLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 11,
    fontWeight: '600' as const,
  },
  webLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,45,85,0.2)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  webLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF2D55',
  },
  webLiveText: {
    color: '#FF2D55',
    fontSize: 9,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  permBtn: {
    backgroundColor: 'rgba(255,45,85,0.3)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginTop: 4,
  },
  permBtnText: {
    color: '#FF2D55',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  controlsRow: {
    position: 'absolute',
    left: 10,
    top: '50%',
    zIndex: 25,
    gap: 8,
  },
  controlBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  controlBtnOff: {
    backgroundColor: 'rgba(255,59,48,0.25)',
    borderColor: 'rgba(255,59,48,0.4)',
  },
  audioModeBg: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioModeContent: {
    alignItems: 'center',
    gap: 8,
    zIndex: 2,
  },
  audioAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#7B2FFF',
  },
  audioWaveRing: {
    position: 'absolute',
    top: -6,
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: 'rgba(123,47,255,0.3)',
  },
  audioName: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700' as const,
    maxWidth: 100,
    textAlign: 'center' as const,
  },
  audioStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  settingsPanel: {
    backgroundColor: '#141428',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingBottom: 30,
  },
  settingsHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 14,
  },
  settingsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  settingsTitle: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800' as const,
  },
  settingsLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600' as const,
    marginBottom: 10,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  modeBtn: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  modeBtnActiveVideo: {
    borderColor: '#FF2D55',
  },
  modeBtnActiveAudio: {
    borderColor: '#7B2FFF',
  },
  modeBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  modeBtnLabel: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  controlSettingsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  controlSettingBtn: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  controlSettingBtnOn: {
    backgroundColor: 'rgba(52,199,89,0.08)',
    borderColor: 'rgba(52,199,89,0.2)',
  },
  controlSettingLabel: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '600' as const,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  liveDotSmall: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF2D55',
  },
  lobbyBroadcastSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  lobbyBroadcastTitle: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700' as const,
    marginBottom: 10,
  },
  lobbyModeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  lobbyModeBtn: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  lobbyModeBtnActiveV: {
    borderColor: '#FF2D55',
  },
  lobbyModeBtnActiveA: {
    borderColor: '#7B2FFF',
  },
  lobbyModeBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
  },
  lobbyModeLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '700' as const,
  },
  lobbyModeDesc: {
    color: Colors.textMuted,
    fontSize: 10,
  },
  lobbyStatusRow: {
    flexDirection: 'row',
    gap: 8,
  },
  lobbyStatusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
});
