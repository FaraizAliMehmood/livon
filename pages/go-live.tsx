import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, StatusBar, ScrollView,
  Modal, Animated, Platform, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import {
  Camera as CameraIcon, Mic, Video, Sparkles, Palette, Music, FlipHorizontal,
  Settings, CalendarDays, Target, X, ChevronRight, Plus, Minus, Check, Users,
} from 'lucide-react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Colors from '../constants/colors';
import { currentUser } from '../mocks/data';
import { useZegoCloud } from '../providers/ZegoCloudProvider';
import BeautyFilterPanel from '../components/BeautyFilterPanel';
import FaceARFilterOverlay, { ARFilter } from '../components/FaceARFilterOverlay';
import DeepARFilterView from '../components/DeepARFilterView';
import FeatureGate from '../components/FeatureGate';
import type { MainTabParamList, RootStackParamList } from '../types/navigation';

type CameraFacing = 'front' | 'back';

type GoLiveNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'GoLive'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const modeOptions = [
  { id: 'video', label: 'Video', icon: Video },
  { id: 'audio', label: 'Audio', icon: Mic },
  { id: 'pk', label: 'PK Battle', icon: Sparkles },
];

type BroadcastType = 'video' | 'audio';

interface SeatOption {
  id: number;
  label: string;
  description: string;
  icon: string;
  gridCols: number;
}

const seatOptions: SeatOption[] = [
  { id: 1, label: '1 Seat', description: 'Solo broadcast', icon: '🎤', gridCols: 1 },
  { id: 3, label: '3 Seats', description: 'Small group', icon: '👥', gridCols: 3 },
  { id: 4, label: '4 Seats', description: 'Quad layout', icon: '🎭', gridCols: 2 },
  { id: 6, label: '6 Seats', description: 'Medium group', icon: '🎪', gridCols: 3 },
  { id: 9, label: '9 Seats', description: 'Large group', icon: '🏟️', gridCols: 3 },
  { id: 12, label: '12 Seats', description: 'Max capacity', icon: '🌐', gridCols: 4 },
];

const beautyOptions = [
  { id: 'filter', label: 'Filter', icon: Palette },
  { id: 'music', label: 'Music', icon: Music },
  { id: 'flip', label: 'Flip', icon: FlipHorizontal },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface GoalItem {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  rewardDescription: string;
  icon: string;
}

const defaultGoals: GoalItem[] = [
  { id: 'g1', title: 'Gift Goal', targetAmount: 5000, currentAmount: 0, rewardDescription: 'Unlock special dance!', icon: '🎁' },
  { id: 'g2', title: 'Viewer Goal', targetAmount: 100, currentAmount: 0, rewardDescription: 'Singing session!', icon: '👥' },
  { id: 'g3', title: 'Diamond Goal', targetAmount: 1000, currentAmount: 0, rewardDescription: 'Face reveal!', icon: '💎' },
];

export default function GoLiveScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<GoLiveNavigation>();
  const [selectedMode, setSelectedMode] = useState<string>('video');
  const [title, setTitle] = useState<string>('');
  const { isConfigured: isZegoReady } = useZegoCloud();
  const [showBeautyFilter, setShowBeautyFilter] = useState<boolean>(false);
  const [activeFilters, setActiveFilters] = useState<Record<string, number>>({});
  const [facing, setFacing] = useState<CameraFacing>('front');
  const { hasPermission: hasCameraPermission, requestPermission: requestCameraPermission } = useCameraPermission();
  const cameraDevice = useCameraDevice(facing);
  const requestPermission = useCallback(async () => {
    await requestCameraPermission();
  }, [requestCameraPermission]);
  const [cameraReady, setCameraReady] = useState<boolean>(false);
  const [activeARFilter, setActiveARFilter] = useState<ARFilter | null>(null);
  const [deepAREffectId, setDeepAREffectId] = useState<string | null>(null);

  const [broadcastType, setBroadcastType] = useState<BroadcastType>('video');
  const [selectedSeats, setSelectedSeats] = useState<number>(1);
  const [showSeatPicker, setShowSeatPicker] = useState<boolean>(false);
  const seatPickerAnim = useRef(new Animated.Value(0)).current;

  const [showGoalPanel, setShowGoalPanel] = useState<boolean>(false);
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [editingGoal, setEditingGoal] = useState<GoalItem | null>(null);
  const [goalTitle, setGoalTitle] = useState<string>('');
  const [goalTarget, setGoalTarget] = useState<string>('');
  const [goalReward, setGoalReward] = useState<string>('');
  const [goalIcon, setGoalIcon] = useState<string>('🎁');
  const [showGoalEditor, setShowGoalEditor] = useState<boolean>(false);

  const goalPanelAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const seatScaleAnim = useRef(new Animated.Value(1)).current;

  const activeFilterCount = Object.values(activeFilters).filter(v => v > 0).length + (activeARFilter ? 1 : 0) + (deepAREffectId ? 1 : 0);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [pulseAnim]);

  const openSeatPicker = useCallback(() => {
    setShowSeatPicker(true);
    Animated.spring(seatPickerAnim, { toValue: 1, useNativeDriver: true, tension: 80, friction: 10 }).start();
    console.log('[GoLive] Seat picker opened');
  }, [seatPickerAnim]);

  const closeSeatPicker = useCallback(() => {
    Animated.timing(seatPickerAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setShowSeatPicker(false);
    });
  }, [seatPickerAnim]);

  const selectSeat = useCallback((seatCount: number) => {
    setSelectedSeats(seatCount);
    Animated.sequence([
      Animated.timing(seatScaleAnim, { toValue: 0.95, duration: 80, useNativeDriver: true }),
      Animated.spring(seatScaleAnim, { toValue: 1, useNativeDriver: true, tension: 200, friction: 8 }),
    ]).start();
    console.log('[GoLive] Seats selected:', seatCount);
  }, [seatScaleAnim]);

  const currentSeatOption = seatOptions.find(s => s.id === selectedSeats) ?? seatOptions[0];

  const renderSeatGrid = useCallback((seatCount: number, size: number) => {
    const option = seatOptions.find(s => s.id === seatCount);
    if (!option) return null;
    const cols = option.gridCols;
    const rows = Math.ceil(seatCount / cols);
    const dotSize = Math.min(size / (cols + 1), 8);
    const gap = 2;
    return (
      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
        {Array.from({ length: rows }).map((_, row) => (
          <View key={row} style={{ flexDirection: 'row', gap }}>
            {Array.from({ length: Math.min(cols, seatCount - row * cols) }).map((_, col) => (
              <View
                key={col}
                style={{
                  width: dotSize,
                  height: dotSize,
                  borderRadius: dotSize / 2,
                  backgroundColor: 'rgba(255,255,255,0.6)',
                  margin: 1,
                }}
              />
            ))}
          </View>
        ))}
      </View>
    );
  }, []);

  const handleApplyFilters = useCallback((filters: Record<string, number>) => {
    setActiveFilters(filters);
    console.log('[GoLive] Beauty filters applied:', filters);
  }, []);

  const handleARFilterChange = useCallback((filter: ARFilter | null) => {
    setActiveARFilter(filter);
    console.log('[GoLive] AR filter changed:', filter?.name ?? 'none');
  }, []);

  const toggleCameraFacing = useCallback(() => {
    setFacing(current => (current === 'front' ? 'back' : 'front'));
    console.log('[GoLive] Camera flipped');
  }, []);

  const openGoalPanel = useCallback(() => {
    setShowGoalPanel(true);
    Animated.spring(goalPanelAnim, { toValue: 1, useNativeDriver: true, tension: 80, friction: 10 }).start();
    console.log('[GoLive] Goal panel opened');
  }, [goalPanelAnim]);

  const closeGoalPanel = useCallback(() => {
    Animated.timing(goalPanelAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setShowGoalPanel(false);
    });
  }, [goalPanelAnim]);

  const openGoalEditor = useCallback((goal?: GoalItem) => {
    if (goal) {
      setEditingGoal(goal);
      setGoalTitle(goal.title);
      setGoalTarget(goal.targetAmount.toString());
      setGoalReward(goal.rewardDescription);
      setGoalIcon(goal.icon);
    } else {
      setEditingGoal(null);
      setGoalTitle('');
      setGoalTarget('');
      setGoalReward('');
      setGoalIcon('🎁');
    }
    setShowGoalEditor(true);
  }, []);

  const saveGoal = useCallback(() => {
    const target = parseInt(goalTarget, 10);
    if (!goalTitle.trim() || isNaN(target) || target <= 0) return;
    
    if (editingGoal) {
      setGoals(prev => prev.map(g => g.id === editingGoal.id ? {
        ...g,
        title: goalTitle.trim(),
        targetAmount: target,
        rewardDescription: goalReward.trim(),
        icon: goalIcon,
      } : g));
    } else {
      const newGoal: GoalItem = {
        id: `goal_${Date.now()}`,
        title: goalTitle.trim(),
        targetAmount: target,
        currentAmount: 0,
        rewardDescription: goalReward.trim(),
        icon: goalIcon,
      };
      setGoals(prev => [...prev, newGoal]);
    }
    setShowGoalEditor(false);
    console.log('[GoLive] Goal saved:', goalTitle);
  }, [editingGoal, goalTitle, goalTarget, goalReward, goalIcon]);

  const removeGoal = useCallback((goalId: string) => {
    setGoals(prev => prev.filter(g => g.id !== goalId));
    console.log('[GoLive] Goal removed:', goalId);
  }, []);

  const addPresetGoal = useCallback((preset: GoalItem) => {
    setGoals(prev => [...prev, { ...preset, id: `goal_${Date.now()}` }]);
    console.log('[GoLive] Preset goal added:', preset.title);
  }, []);

  const goalIcons = ['🎁', '💎', '👥', '🏆', '🔥', '⭐', '🎯', '🎵', '💰', '🌟'];

  const renderBeautyOverlay = () => {
    const whitening = activeFilters['whitening'] ?? 0;
    const smoothing = activeFilters['smoothing'] ?? 0;
    const rosy = activeFilters['rosy'] ?? 0;
    const brightEyes = activeFilters['brightEyes'] ?? 0;
    const lipstick = activeFilters['lipstick'] ?? 0;
    const blush = activeFilters['blush'] ?? 0;
    const eyeshadow = activeFilters['eyeshadow'] ?? 0;
    const contour = activeFilters['contour'] ?? 0;

    const hasAny = activeFilterCount > 0;
    if (!hasAny) return null;

    return (
      <View style={styles.beautyOverlayContainer} pointerEvents="none">
        {whitening > 0 && (
          <View style={[
            styles.beautyLayer,
            { backgroundColor: `rgba(255,255,255,${(whitening / 100) * 0.18})` },
          ]} />
        )}
        {smoothing > 0 && (
          <View style={[
            styles.beautyLayer,
            { backgroundColor: `rgba(255,228,225,${(smoothing / 100) * 0.10})` },
          ]} />
        )}
        {rosy > 0 && (
          <LinearGradient
            colors={[
              'transparent',
              `rgba(255,107,138,${(rosy / 100) * 0.15})`,
              'transparent',
            ]}
            style={styles.beautyLayer}
            start={{ x: 0, y: 0.3 }}
            end={{ x: 1, y: 0.7 }}
          />
        )}
        {brightEyes > 0 && (
          <LinearGradient
            colors={[
              `rgba(135,206,235,${(brightEyes / 100) * 0.08})`,
              'transparent',
              'transparent',
            ]}
            style={styles.beautyLayer}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 0.6 }}
          />
        )}
        {lipstick > 0 && (
          <LinearGradient
            colors={[
              'transparent',
              'transparent',
              `rgba(255,45,85,${(lipstick / 100) * 0.10})`,
            ]}
            style={styles.beautyLayer}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
          />
        )}
        {blush > 0 && (
          <LinearGradient
            colors={[
              'transparent',
              `rgba(255,105,180,${(blush / 100) * 0.12})`,
              'transparent',
            ]}
            style={styles.beautyLayer}
            start={{ x: 0, y: 0.4 }}
            end={{ x: 1, y: 0.6 }}
          />
        )}
        {eyeshadow > 0 && (
          <LinearGradient
            colors={[
              `rgba(155,89,182,${(eyeshadow / 100) * 0.10})`,
              'transparent',
              'transparent',
            ]}
            style={styles.beautyLayer}
            start={{ x: 0.5, y: 0.1 }}
            end={{ x: 0.5, y: 0.5 }}
          />
        )}
        {contour > 0 && (
          <LinearGradient
            colors={[
              `rgba(210,105,30,${(contour / 100) * 0.08})`,
              'transparent',
              `rgba(210,105,30,${(contour / 100) * 0.06})`,
            ]}
            style={styles.beautyLayer}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
        )}
        {activeFilterCount > 0 && (
          <View style={styles.beautyActiveIndicator}>
            <Sparkles size={10} color="#FF6B8A" />
            <Text style={styles.beautyActiveText}>Beauty ON</Text>
          </View>
        )}
      </View>
    );
  };

  const renderCameraPreview = () => {
    if (deepAREffectId) {
      return (
        <View style={styles.cameraContainer}>
          <DeepARFilterView
            effectId={deepAREffectId}
            facing={facing === 'front' ? 'user' : 'environment'}
            onReady={() => console.log('[GoLive] DeepAR ready')}
            onError={(m) => console.log('[GoLive] DeepAR error:', m)}
          />
          <View style={styles.cameraOverlay}>
            <TouchableOpacity style={styles.flipBtn} onPress={toggleCameraFacing} testID="flip-camera-btn">
              <FlipHorizontal size={18} color="#FFF" />
            </TouchableOpacity>
            <View style={styles.cameraLiveBadge}>
              <View style={[styles.cameraLiveDot, { backgroundColor: '#FF2D55' }]} />
              <Text style={styles.cameraLiveText}>DEEPAR</Text>
            </View>
          </View>
        </View>
      );
    }

    if (Platform.OS === 'web') {
      return (
        <View style={styles.cameraPlaceholder}>
          <CameraIcon size={48} color={Colors.textMuted} />
          <Text style={styles.previewText}>Camera Preview</Text>
          <Text style={styles.previewSubtext}>Available on mobile device</Text>
          {renderBeautyOverlay()}
          <FaceARFilterOverlay filter={activeARFilter} visible={activeARFilter !== null} />
        </View>
      );
    }

    if (!hasCameraPermission) {
      return (
        <View style={styles.cameraPlaceholder}>
          <CameraIcon size={48} color={Colors.primaryLight} />
          <Text style={styles.previewText}>Camera access needed</Text>
          <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission} testID="camera-permission-btn">
            <LinearGradient colors={['#FF2D55', '#FF4757']} style={styles.permissionBtnGrad}>
              <Text style={styles.permissionBtnText}>Grant Permission</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      );
    }

    if (!cameraDevice) {
      return (
        <View style={styles.cameraPlaceholder}>
          <CameraIcon size={48} color={Colors.textMuted} />
          <Text style={styles.previewText}>No camera found</Text>
        </View>
      );
    }

    return (
      <View style={styles.cameraContainer}>
        <Camera
          style={styles.camera}
          device={cameraDevice}
          isActive
          resizeMode="cover"
          onPreviewStarted={() => {
            setCameraReady(true);
            console.log('[GoLive] Camera ready');
          }}
          onError={(error) => console.log('[GoLive] Camera error:', error.message)}
        />
        {renderBeautyOverlay()}
        <FaceARFilterOverlay filter={activeARFilter} visible={activeARFilter !== null} />
        <View style={styles.cameraOverlay}>
          <TouchableOpacity style={styles.flipBtn} onPress={toggleCameraFacing} testID="flip-camera-btn">
            <FlipHorizontal size={18} color="#FFF" />
          </TouchableOpacity>
          {cameraReady && (
            <View style={styles.cameraLiveBadge}>
              <View style={styles.cameraLiveDot} />
              <Text style={styles.cameraLiveText}>PREVIEW</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <FeatureGate featureId="go_live" featureName="Go Live">
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#0B0B1A', '#1A0A24', '#0B0B1A']} style={StyleSheet.absoluteFill} />

      <View style={styles.preview}>
        {renderCameraPreview()}
      </View>

      <ScrollView style={styles.controls} showsVerticalScrollIndicator={false}>
        <View style={styles.profileRow}>
          <Image source={{ uri: currentUser.avatar }} style={styles.avatar} />
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{currentUser.name}</Text>
            <LinearGradient colors={['#FF9500', '#FF6B00']} style={styles.levelBadge} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={styles.levelText}>Lv. {currentUser.level}</Text>
            </LinearGradient>
          </View>
        </View>

        <TextInput
          style={styles.titleInput}
          placeholder="Add a catchy title for your stream..."
          placeholderTextColor={Colors.textMuted}
          value={title}
          onChangeText={setTitle}
          maxLength={60}
        />

        <View style={styles.modeRow}>
          {modeOptions.map(mode => (
            <TouchableOpacity
              key={mode.id}
              style={[styles.modeBtn, selectedMode === mode.id && styles.modeBtnActive]}
              onPress={() => setSelectedMode(mode.id)}
            >
              <mode.icon size={20} color={selectedMode === mode.id ? '#FFF' : Colors.textSecondary} />
              <Text style={[styles.modeLabel, selectedMode === mode.id && styles.modeLabelActive]}>
                {mode.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.broadcastSection}>
          <Text style={styles.sectionLabel}>Broadcast Type</Text>
          <View style={styles.broadcastTypeRow}>
            <TouchableOpacity
              style={[styles.broadcastTypeBtn, broadcastType === 'video' && styles.broadcastTypeBtnActive]}
              onPress={() => { setBroadcastType('video'); console.log('[GoLive] Broadcast type: video'); }}
              testID="broadcast-video-btn"
            >
              <LinearGradient
                colors={broadcastType === 'video' ? ['#FF2D55', '#FF4757'] : ['transparent', 'transparent']}
                style={styles.broadcastTypeBtnInner}
              >
                <Video size={18} color={broadcastType === 'video' ? '#FFF' : Colors.textSecondary} />
                <Text style={[styles.broadcastTypeLabel, broadcastType === 'video' && styles.broadcastTypeLabelActive]}>Video Live</Text>
                {broadcastType === 'video' && <View style={styles.broadcastTypeDot} />}
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.broadcastTypeBtn, broadcastType === 'audio' && styles.broadcastTypeBtnActiveAudio]}
              onPress={() => { setBroadcastType('audio'); console.log('[GoLive] Broadcast type: audio'); }}
              testID="broadcast-audio-btn"
            >
              <LinearGradient
                colors={broadcastType === 'audio' ? ['#7B2FFF', '#5B4CFF'] : ['transparent', 'transparent']}
                style={styles.broadcastTypeBtnInner}
              >
                <Mic size={18} color={broadcastType === 'audio' ? '#FFF' : Colors.textSecondary} />
                <Text style={[styles.broadcastTypeLabel, broadcastType === 'audio' && styles.broadcastTypeLabelActive]}>Audio Live</Text>
                {broadcastType === 'audio' && <View style={styles.broadcastTypeDotAudio} />}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.broadcastSection}>
          <Text style={styles.sectionLabel}>Seat Layout</Text>
          <TouchableOpacity
            style={styles.seatPickerBtn}
            activeOpacity={0.85}
            onPress={openSeatPicker}
            testID="seat-picker-btn"
          >
            <LinearGradient
              colors={['#1A1A2E', '#1E1040']}
              style={styles.seatPickerBtnGrad}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <Animated.View style={[styles.seatPickerIconWrap, { transform: [{ scale: seatScaleAnim }] }]}>
                <LinearGradient
                  colors={broadcastType === 'video' ? ['#FF2D55', '#FF4757'] : ['#7B2FFF', '#5B4CFF']}
                  style={styles.seatPickerIcon}
                >
                  <Users size={18} color="#FFF" />
                </LinearGradient>
              </Animated.View>
              <View style={styles.seatPickerTextWrap}>
                <Text style={styles.seatPickerTitle}>{currentSeatOption.label}</Text>
                <Text style={styles.seatPickerDesc}>{currentSeatOption.description}</Text>
              </View>
              <View style={styles.seatPickerPreview}>
                {renderSeatGrid(selectedSeats, 30)}
              </View>
              <ChevronRight size={16} color={Colors.textMuted} />
            </LinearGradient>
          </TouchableOpacity>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.seatQuickRow}>
            {seatOptions.map((opt) => (
              <TouchableOpacity
                key={opt.id}
                style={[
                  styles.seatQuickChip,
                  selectedSeats === opt.id && (broadcastType === 'video' ? styles.seatQuickChipActiveVideo : styles.seatQuickChipActiveAudio),
                ]}
                onPress={() => selectSeat(opt.id)}
                testID={`seat-quick-${opt.id}`}
              >
                <Text style={styles.seatQuickIcon}>{opt.icon}</Text>
                <Text style={[
                  styles.seatQuickText,
                  selectedSeats === opt.id && styles.seatQuickTextActive,
                ]}>{opt.id}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.toolRow}>
          {beautyOptions.map(opt => (
            <TouchableOpacity
              key={opt.id}
              style={styles.toolBtn}
              onPress={
                opt.id === 'filter' ? () => setShowBeautyFilter(true)
                : opt.id === 'flip' ? toggleCameraFacing
                : undefined
              }
            >
              <View style={[
                styles.toolIconWrap,
                opt.id === 'filter' && activeFilterCount > 0 && styles.toolIconWrapActive,
              ]}>
                <opt.icon size={20} color={opt.id === 'filter' && activeFilterCount > 0 ? '#FF2D55' : Colors.text} />
                {opt.id === 'filter' && activeFilterCount > 0 && (
                  <View style={styles.filterBadge}>
                    <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
                  </View>
                )}
              </View>
              <Text style={[
                styles.toolLabel,
                opt.id === 'filter' && activeFilterCount > 0 && styles.toolLabelActive,
              ]}>{opt.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.goalLiveBtn}
          activeOpacity={0.85}
          onPress={openGoalPanel}
          testID="goal-live-btn"
        >
          <LinearGradient
            colors={['#1A1A2E', '#1E1040']}
            style={styles.goalLiveBtnGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
              <LinearGradient colors={['#FFD700', '#FF9500']} style={styles.goalLiveIcon}>
                <Target size={20} color="#FFF" />
              </LinearGradient>
            </Animated.View>
            <View style={styles.goalLiveTextWrap}>
              <Text style={styles.goalLiveTitle}>Goal Live</Text>
              <Text style={styles.goalLiveDesc}>
                {goals.length > 0 ? `${goals.length} goal${goals.length > 1 ? 's' : ''} set` : 'Set goals for your stream'}
              </Text>
            </View>
            <View style={styles.goalLiveCountWrap}>
              {goals.length > 0 && (
                <View style={styles.goalLiveCount}>
                  <Text style={styles.goalLiveCountText}>{goals.length}</Text>
                </View>
              )}
              <ChevronRight size={16} color={Colors.textMuted} />
            </View>
          </LinearGradient>
        </TouchableOpacity>

        {goals.length > 0 && (
          <View style={styles.goalPreviewRow}>
            {goals.slice(0, 3).map((goal) => (
              <View key={goal.id} style={styles.goalPreviewChip}>
                <Text style={styles.goalPreviewIcon}>{goal.icon}</Text>
                <Text style={styles.goalPreviewTitle} numberOfLines={1}>{goal.title}</Text>
              </View>
            ))}
            {goals.length > 3 && (
              <View style={styles.goalPreviewMore}>
                <Text style={styles.goalPreviewMoreText}>+{goals.length - 3}</Text>
              </View>
            )}
          </View>
        )}

        {!isZegoReady && (
          <View style={styles.zegoWarning}>
            <Text style={styles.zegoWarningText}>ZegoCloud not configured. Go to Admin Panel to set up your API keys.</Text>
          </View>
        )}

        {activeFilterCount > 0 && (
          <View style={styles.activeFilterBanner}>
            <Sparkles size={14} color="#FF6B8A" />
            <Text style={styles.activeFilterText}>
              {activeFilterCount} beauty filter{activeFilterCount > 1 ? 's' : ''} active
            </Text>
            <TouchableOpacity onPress={() => setShowBeautyFilter(true)}>
              <Text style={styles.editFilterText}>Edit</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          style={styles.scheduleBtn}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('LiveSchedule')}
          testID="go-to-schedule"
        >
          <LinearGradient
            colors={['#1A1A2E', '#16213E']}
            style={styles.scheduleBtnGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <CalendarDays size={18} color="#00D4FF" />
            <View style={styles.scheduleBtnTextWrap}>
              <Text style={styles.scheduleBtnTitle}>Schedule Live</Text>
              <Text style={styles.scheduleBtnDesc}>Set date, time & validity</Text>
            </View>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.goLiveBtn}
          activeOpacity={0.85}
          onPress={() => {
            if (selectedMode === 'pk') {
              console.log('[GoLive] Starting PK Battle:', { title, broadcastType, selectedSeats });
              navigation.navigate('PKBattle');
            } else {
              console.log('[GoLive] Starting broadcast:', { title, broadcastType, selectedSeats });
              navigation.navigate('LiveBroadcast', {
                title: title || 'My Live Stream',
                type: broadcastType,
                seats: selectedSeats.toString(),
              });
            }
          }}
          testID="go-live-start-btn"
        >
          <LinearGradient
            colors={selectedMode === 'pk' ? ['#FFD700', '#FF9500'] : ['#FF2D55', '#FF4757']}
            style={styles.goLiveGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            {selectedMode === 'pk' ? <Sparkles size={22} color="#FFF" /> : <CameraIcon size={22} color="#FFF" />}
            <Text style={styles.goLiveText}>{selectedMode === 'pk' ? 'Start PK Battle' : 'Go Live'}</Text>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

      <BeautyFilterPanel
        visible={showBeautyFilter}
        onClose={() => setShowBeautyFilter(false)}
        onApply={handleApplyFilters}
        onARFilterChange={handleARFilterChange}
        onDeepAREffectChange={(id) => { setDeepAREffectId(id); console.log('[GoLive] DeepAR effect:', id); }}
        selectedDeepAREffect={deepAREffectId}
      />

      <Modal
        visible={showGoalPanel}
        transparent
        animationType="none"
        onRequestClose={closeGoalPanel}
      >
        <TouchableOpacity style={styles.goalOverlay} activeOpacity={1} onPress={closeGoalPanel}>
          <Animated.View
            style={[
              styles.goalPanel,
              {
                transform: [{
                  translateY: goalPanelAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [600, 0],
                  }),
                }],
              },
            ]}
          >
            <TouchableOpacity activeOpacity={1} onPress={() => {}}>
              <View style={styles.goalPanelHandle} />
              <View style={styles.goalPanelHeader}>
                <View style={styles.goalPanelHeaderLeft}>
                  <Target size={20} color="#FFD700" />
                  <Text style={styles.goalPanelTitle}>Goal Live</Text>
                </View>
                <TouchableOpacity onPress={closeGoalPanel} style={styles.goalPanelClose}>
                  <X size={20} color={Colors.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={styles.goalPanelSubtitle}>
                Set goals to motivate your viewers! Goals appear on your live stream.
              </Text>

              {goals.length === 0 && (
                <View style={styles.goalEmptyState}>
                  <Text style={styles.goalEmptyIcon}>🎯</Text>
                  <Text style={styles.goalEmptyTitle}>No goals yet</Text>
                  <Text style={styles.goalEmptyDesc}>Add goals to engage your audience</Text>
                </View>
              )}

              {goals.map((goal) => (
                <View key={goal.id} style={styles.goalCard}>
                  <View style={styles.goalCardLeft}>
                    <Text style={styles.goalCardIcon}>{goal.icon}</Text>
                    <View style={styles.goalCardInfo}>
                      <Text style={styles.goalCardTitle}>{goal.title}</Text>
                      <Text style={styles.goalCardTarget}>Target: {goal.targetAmount.toLocaleString()}</Text>
                      {goal.rewardDescription ? (
                        <Text style={styles.goalCardReward}>🎁 {goal.rewardDescription}</Text>
                      ) : null}
                    </View>
                  </View>
                  <View style={styles.goalCardActions}>
                    <TouchableOpacity onPress={() => openGoalEditor(goal)} style={styles.goalEditBtn}>
                      <Text style={styles.goalEditBtnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => removeGoal(goal.id)} style={styles.goalRemoveBtn}>
                      <Minus size={14} color="#FF3B30" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

              {goals.length < 5 && (
                <>
                  <Text style={styles.presetLabel}>Quick Add</Text>
                  <View style={styles.presetRow}>
                    {defaultGoals.filter(dg => !goals.some(g => g.title === dg.title)).map((preset) => (
                      <TouchableOpacity
                        key={preset.id}
                        style={styles.presetChip}
                        onPress={() => addPresetGoal(preset)}
                      >
                        <Text style={styles.presetChipIcon}>{preset.icon}</Text>
                        <Text style={styles.presetChipText}>{preset.title}</Text>
                        <Plus size={12} color="#FFD700" />
                      </TouchableOpacity>
                    ))}
                  </View>
                </>
              )}

              <TouchableOpacity
                style={styles.addGoalBtn}
                onPress={() => openGoalEditor()}
                testID="add-custom-goal-btn"
              >
                <LinearGradient
                  colors={['#FFD700', '#FF9500']}
                  style={styles.addGoalGrad}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Plus size={18} color="#1A1A2E" />
                  <Text style={styles.addGoalText}>Custom Goal</Text>
                </LinearGradient>
              </TouchableOpacity>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={showSeatPicker}
        transparent
        animationType="none"
        onRequestClose={closeSeatPicker}
      >
        <TouchableOpacity style={styles.goalOverlay} activeOpacity={1} onPress={closeSeatPicker}>
          <Animated.View
            style={[
              styles.seatPanel,
              {
                transform: [{
                  translateY: seatPickerAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [600, 0],
                  }),
                }],
              },
            ]}
          >
            <TouchableOpacity activeOpacity={1} onPress={() => {}}>
              <View style={styles.goalPanelHandle} />
              <View style={styles.goalPanelHeader}>
                <View style={styles.goalPanelHeaderLeft}>
                  <Users size={20} color={broadcastType === 'video' ? '#FF2D55' : '#7B2FFF'} />
                  <Text style={styles.goalPanelTitle}>Select Seats</Text>
                </View>
                <TouchableOpacity onPress={closeSeatPicker} style={styles.goalPanelClose}>
                  <X size={20} color={Colors.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={styles.goalPanelSubtitle}>
                Choose how many seats for your {broadcastType === 'video' ? 'video' : 'audio'} broadcast. More seats = more co-hosts!
              </Text>

              <View style={styles.seatGridPicker}>
                {seatOptions.map((opt) => {
                  const isActive = selectedSeats === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      style={[
                        styles.seatGridItem,
                        isActive && (broadcastType === 'video' ? styles.seatGridItemActiveVideo : styles.seatGridItemActiveAudio),
                      ]}
                      onPress={() => { selectSeat(opt.id); closeSeatPicker(); }}
                      testID={`seat-grid-${opt.id}`}
                    >
                      <Text style={styles.seatGridItemEmoji}>{opt.icon}</Text>
                      <View style={styles.seatGridItemDotsWrap}>
                        {renderSeatGrid(opt.id, 36)}
                      </View>
                      <Text style={[
                        styles.seatGridItemLabel,
                        isActive && styles.seatGridItemLabelActive,
                      ]}>{opt.label}</Text>
                      <Text style={[
                        styles.seatGridItemDesc,
                        isActive && styles.seatGridItemDescActive,
                      ]}>{opt.description}</Text>
                      {isActive && (
                        <View style={[
                          styles.seatGridItemCheck,
                          broadcastType === 'audio' && { backgroundColor: '#7B2FFF' },
                        ]}>
                          <Check size={10} color="#FFF" />
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      <Modal
        visible={showGoalEditor}
        transparent
        animationType="slide"
        onRequestClose={() => setShowGoalEditor(false)}
      >
        <View style={styles.editorOverlay}>
          <View style={styles.editorPanel}>
            <View style={styles.editorHeader}>
              <Text style={styles.editorTitle}>
                {editingGoal ? 'Edit Goal' : 'New Goal'}
              </Text>
              <TouchableOpacity onPress={() => setShowGoalEditor(false)}>
                <X size={20} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.editorLabel}>Icon</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.iconRow}>
              {goalIcons.map((icon) => (
                <TouchableOpacity
                  key={icon}
                  style={[styles.iconOption, goalIcon === icon && styles.iconOptionActive]}
                  onPress={() => setGoalIcon(icon)}
                >
                  <Text style={styles.iconOptionText}>{icon}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.editorLabel}>Goal Name</Text>
            <TextInput
              style={styles.editorInput}
              placeholder="e.g. Gift Goal, Dance Goal..."
              placeholderTextColor={Colors.textMuted}
              value={goalTitle}
              onChangeText={setGoalTitle}
              maxLength={30}
            />

            <Text style={styles.editorLabel}>Target Amount</Text>
            <TextInput
              style={styles.editorInput}
              placeholder="e.g. 5000"
              placeholderTextColor={Colors.textMuted}
              value={goalTarget}
              onChangeText={setGoalTarget}
              keyboardType="numeric"
              maxLength={10}
            />

            <Text style={styles.editorLabel}>Reward (what you'll do when goal is reached)</Text>
            <TextInput
              style={styles.editorInput}
              placeholder="e.g. Sing a song, Face reveal..."
              placeholderTextColor={Colors.textMuted}
              value={goalReward}
              onChangeText={setGoalReward}
              maxLength={50}
            />

            <TouchableOpacity
              style={[styles.saveGoalBtn, (!goalTitle.trim() || !goalTarget.trim()) && { opacity: 0.4 }]}
              onPress={saveGoal}
              disabled={!goalTitle.trim() || !goalTarget.trim()}
              testID="save-goal-btn"
            >
              <LinearGradient colors={['#34C759', '#2E7D32']} style={styles.saveGoalGrad}>
                <Check size={18} color="#FFF" />
                <Text style={styles.saveGoalText}>{editingGoal ? 'Update Goal' : 'Add Goal'}</Text>
              </LinearGradient>
            </TouchableOpacity>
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
  preview: {
    height: 280,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: Colors.darkCard,
  },
  cameraContainer: {
    flex: 1,
    position: 'relative' as const,
  },
  camera: {
    flex: 1,
  },
  cameraOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  flipBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  cameraLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34C759',
  },
  cameraLiveText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700' as const,
    letterSpacing: 0.5,
  },
  cameraPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    position: 'relative' as const,
  },
  beautyOverlayContainer: {
    ...StyleSheet.absoluteFill,
    zIndex: 5,
    borderRadius: 20,
    overflow: 'hidden',
  },
  beautyLayer: {
    ...StyleSheet.absoluteFill,
  },
  beautyActiveIndicator: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  beautyActiveText: {
    color: '#FF6B8A',
    fontSize: 9,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  previewText: {
    color: Colors.textMuted,
    fontSize: 14,
  },
  previewSubtext: {
    color: Colors.textMuted,
    fontSize: 11,
    opacity: 0.6,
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
  controls: {
    flex: 1,
    paddingHorizontal: 16,
    marginTop: 20,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  profileInfo: {
    gap: 4,
  },
  profileName: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700' as const,
  },
  levelBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
    alignSelf: 'flex-start',
  },
  levelText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700' as const,
  },
  titleInput: {
    backgroundColor: Colors.darkCard,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: Colors.text,
    fontSize: 15,
    marginBottom: 20,
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: Colors.darkCard,
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  modeBtnActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  modeLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600' as const,
  },
  modeLabelActive: {
    color: '#FFF',
  },
  toolRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
  },
  toolBtn: {
    alignItems: 'center',
    gap: 6,
  },
  toolIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.darkCard,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  toolLabel: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '500' as const,
  },
  toolLabelActive: {
    color: '#FF6B8A',
  },
  toolIconWrapActive: {
    borderColor: '#FF2D5560',
    backgroundColor: '#FF2D5515',
  },
  filterBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FF2D55',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.darkCard,
  },
  filterBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800' as const,
  },
  goalLiveBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 12,
  },
  goalLiveBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,215,0,0.2)',
    gap: 12,
  },
  goalLiveIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalLiveTextWrap: {
    flex: 1,
  },
  goalLiveTitle: {
    color: '#FFD700',
    fontSize: 15,
    fontWeight: '800' as const,
    letterSpacing: 0.3,
  },
  goalLiveDesc: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '500' as const,
    marginTop: 2,
  },
  goalLiveCountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  goalLiveCount: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalLiveCountText: {
    color: '#1A1A2E',
    fontSize: 11,
    fontWeight: '800' as const,
  },
  goalPreviewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  goalPreviewChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,215,0,0.08)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    gap: 4,
    borderWidth: 0.5,
    borderColor: 'rgba(255,215,0,0.15)',
  },
  goalPreviewIcon: {
    fontSize: 12,
  },
  goalPreviewTitle: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '600' as const,
    maxWidth: 80,
  },
  goalPreviewMore: {
    backgroundColor: 'rgba(255,215,0,0.08)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 0.5,
    borderColor: 'rgba(255,215,0,0.15)',
  },
  goalPreviewMoreText: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '700' as const,
  },
  activeFilterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FF2D5512',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FF2D5525',
  },
  activeFilterText: {
    color: '#FF6B8A',
    fontSize: 13,
    fontWeight: '600' as const,
    flex: 1,
  },
  editFilterText: {
    color: '#FF2D55',
    fontSize: 13,
    fontWeight: '700' as const,
  },
  goLiveBtn: {
    borderRadius: 28,
    overflow: 'hidden',
    marginBottom: 40,
  },
  goLiveGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 16,
  },
  goLiveText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800' as const,
    letterSpacing: 0.5,
  },
  broadcastSection: {
    marginBottom: 18,
  },
  sectionLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '700' as const,
    marginBottom: 10,
    letterSpacing: 0.3,
  },
  broadcastTypeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  broadcastTypeBtn: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: Colors.darkBorder,
  },
  broadcastTypeBtnActive: {
    borderColor: '#FF2D55',
  },
  broadcastTypeBtnActiveAudio: {
    borderColor: '#7B2FFF',
  },
  broadcastTypeBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  broadcastTypeLabel: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  broadcastTypeLabelActive: {
    color: '#FFF',
  },
  broadcastTypeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFF',
  },
  broadcastTypeDotAudio: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFF',
  },
  seatPickerBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 10,
  },
  seatPickerBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(123,47,255,0.2)',
    gap: 12,
  },
  seatPickerIconWrap: {},
  seatPickerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatPickerTextWrap: {
    flex: 1,
  },
  seatPickerTitle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '800' as const,
  },
  seatPickerDesc: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '500' as const,
    marginTop: 2,
  },
  seatPickerPreview: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatQuickRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  seatQuickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.darkCard,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginRight: 8,
    borderWidth: 1.5,
    borderColor: Colors.darkBorder,
  },
  seatQuickChipActiveVideo: {
    borderColor: '#FF2D55',
    backgroundColor: 'rgba(255,45,85,0.12)',
  },
  seatQuickChipActiveAudio: {
    borderColor: '#7B2FFF',
    backgroundColor: 'rgba(123,47,255,0.12)',
  },
  seatQuickIcon: {
    fontSize: 14,
  },
  seatQuickText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  seatQuickTextActive: {
    color: '#FFF',
  },
  seatPanel: {
    backgroundColor: '#141428',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingBottom: 40,
    maxHeight: '80%',
  },
  seatGridPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
    marginBottom: 12,
  },
  seatGridItem: {
    width: '47%' as any,
    backgroundColor: Colors.darkSurface,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: Colors.darkBorder,
    gap: 6,
    position: 'relative' as const,
  },
  seatGridItemActiveVideo: {
    borderColor: '#FF2D55',
    backgroundColor: 'rgba(255,45,85,0.08)',
  },
  seatGridItemActiveAudio: {
    borderColor: '#7B2FFF',
    backgroundColor: 'rgba(123,47,255,0.08)',
  },
  seatGridItemEmoji: {
    fontSize: 22,
  },
  seatGridItemDotsWrap: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatGridItemLabel: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  seatGridItemLabelActive: {
    color: '#FFF',
  },
  seatGridItemDesc: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '500' as const,
  },
  seatGridItemDescActive: {
    color: 'rgba(255,255,255,0.5)',
  },
  seatGridItemCheck: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FF2D55',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scheduleBtn: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 14,
  },
  scheduleBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(0,212,255,0.15)',
    gap: 12,
  },
  scheduleBtnTextWrap: {
    flex: 1,
  },
  scheduleBtnTitle: {
    color: '#00D4FF',
    fontSize: 14,
    fontWeight: '700' as const,
  },
  scheduleBtnDesc: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 11,
    fontWeight: '500' as const,
    marginTop: 1,
  },
  zegoWarning: {
    backgroundColor: '#FF950015',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FF950030',
  },
  zegoWarningText: {
    fontSize: 12,
    color: '#FF9500',
    textAlign: 'center' as const,
    fontWeight: '600' as const,
  },
  goalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  goalPanel: {
    backgroundColor: '#141428',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingBottom: 40,
    maxHeight: '80%',
  },
  goalPanelHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.darkBorder,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  goalPanelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  goalPanelHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  goalPanelTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800' as const,
  },
  goalPanelClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalPanelSubtitle: {
    color: Colors.textMuted,
    fontSize: 13,
    marginBottom: 20,
    lineHeight: 18,
  },
  goalEmptyState: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 6,
  },
  goalEmptyIcon: {
    fontSize: 40,
    marginBottom: 4,
  },
  goalEmptyTitle: {
    color: Colors.textSecondary,
    fontSize: 16,
    fontWeight: '700' as const,
  },
  goalEmptyDesc: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  goalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.darkSurface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  goalCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  goalCardIcon: {
    fontSize: 28,
  },
  goalCardInfo: {
    flex: 1,
    gap: 2,
  },
  goalCardTitle: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700' as const,
  },
  goalCardTarget: {
    color: Colors.textSecondary,
    fontSize: 12,
  },
  goalCardReward: {
    color: '#FFD700',
    fontSize: 11,
    fontWeight: '500' as const,
    marginTop: 2,
  },
  goalCardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  goalEditBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,215,0,0.1)',
  },
  goalEditBtnText: {
    color: '#FFD700',
    fontSize: 12,
    fontWeight: '600' as const,
  },
  goalRemoveBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,59,48,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '700' as const,
    marginBottom: 10,
    marginTop: 6,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.darkSurface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  presetChipIcon: {
    fontSize: 14,
  },
  presetChipText: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600' as const,
  },
  addGoalBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 4,
  },
  addGoalGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  addGoalText: {
    color: '#1A1A2E',
    fontSize: 15,
    fontWeight: '800' as const,
  },
  editorOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  editorPanel: {
    backgroundColor: '#141428',
    borderRadius: 20,
    padding: 20,
  },
  editorHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  editorTitle: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '800' as const,
  },
  editorLabel: {
    color: Colors.textSecondary,
    fontSize: 12,
    fontWeight: '600' as const,
    marginBottom: 6,
    marginTop: 12,
  },
  iconRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  iconOption: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.darkSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  iconOptionActive: {
    borderColor: '#FFD700',
    backgroundColor: 'rgba(255,215,0,0.1)',
  },
  iconOptionText: {
    fontSize: 18,
  },
  editorInput: {
    backgroundColor: Colors.darkSurface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.text,
    fontSize: 14,
    borderWidth: 0.5,
    borderColor: Colors.darkBorder,
  },
  saveGoalBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 20,
  },
  saveGoalGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  saveGoalText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '800' as const,
  },
});
